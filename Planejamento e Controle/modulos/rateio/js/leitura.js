/* =====================================================================
   RATEIO BACKOFFICE — leitura das Calculadoras e da extração do SAP
   Usa abrirXlsx (gerencial/js/xlsx.js) e o leitor rápido (js/comum.js).
   As Calculadoras são lidas pelos valores já calculados no Excel
   (nada de fórmula é refeito aqui). As posições são achadas pelos
   rótulos (ex.: "QUANT. LOTES", "PONTUAL 1"), não por célula fixa.
   ===================================================================== */
const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const MESES_LONGO = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const RX_CENTRO = /^[A-Z0-9]{4}[A-Z]{2}\d{4}$/;
const chaveMes = (ano, m) => ano + "-" + String(m).padStart(2, "0");
const nomeMes = chave => MESES_LONGO[+chave.slice(5, 7) - 1] + " " + chave.slice(0, 4);

// datas do Excel chegam como meia-noite UTC: comparar sempre em UTC
const mesDaData = d => d instanceof Date ? { ano: d.getUTCFullYear(), m: d.getUTCMonth() + 1 } : null;
const col = letras => colunaParaIndice(letras);
const val = (L, ref) => { const m = ref.match(/^([A-Z]+)(\d+)$/); const ln = L[+m[2] - 1]; return ln ? ln[col(m[1])] : undefined; };
const num = v => typeof v === "number" ? v : paraNumero(v);
const txt = v => v == null ? "" : String(v).trim();

async function abrirAbas(arquivo){
  const x = await abrirXlsx(await arquivo.arrayBuffer());
  const abas = {};
  x.abas.forEach(a => abas[normalizar(a.nome)] = a);
  return { x, abas, ler: async nome => { const a = abas[normalizar(nome)]; return a ? await x.lerAba(a) : null; } };
}

// coluna (índice) cujo cabeçalho de data é o mês pedido, na linha ri
function colunaDoMes(L, ri, ano, m){
  const ln = L[ri] || [];
  for (let ci = 0; ci < ln.length; ci++) { const d = mesDaData(ln[ci]); if (d && d.ano === ano && d.m === m) return ci; }
  return -1;
}
// primeira linha (a partir de de) em que a coluna ci tem o texto pedido
function acharLinha(L, ci, rx, de, ate){
  for (let ri = de || 0; ri < Math.min(ate || L.length, L.length); ri++) { const v = (L[ri] || [])[ci]; if (v != null && rx.test(normalizar(v))) return ri; }
  return -1;
}

/* ---------------------------------------------------------------------
   CALCULADORA (um arquivo = um mês)
   --------------------------------------------------------------------- */
async function lerCalculadora(arquivo){
  const wb = await abrirAbas(arquivo);
  const L = await wb.ler("Calculadora Oficial");
  if (!L) throw new Error("não foi encontrada a aba Calculadora Oficial");
  const ref = mesDaData(val(L, "A2"));
  if (!ref) throw new Error("a célula A2 (mês de referência) não tem data");
  const { ano, m } = ref;
  const avisos = [];
  const C = c => col(c);

  // centros de custo (B responsável, C centro, D denominação, F custo, G classificação real, H classificação)
  const centros = [];
  for (let ri = 1; ri < 60; ri++) {
    const ln = L[ri] || [], cc = txt(ln[C("C")]);
    if (!RX_CENTRO.test(cc)) continue;
    const custo = ln[C("F")];
    centros.push({ centro: cc, responsavel: txt(ln[C("B")]), denominacao: txt(ln[C("D")]), custo: typeof custo === "number" ? custo : null,
      classReal: txt(ln[C("G")]), classificacao: txt(ln[C("H")]) });
  }

  // critérios de rateio (K nome; L execução, M lançamentos, N concluídas, O DI/G&A; Q valor)
  const criterios = [];
  for (let ri = 1; ri < 12; ri++) {
    const ln = L[ri] || [], nome = txt(ln[C("K")]);
    if (!nome || /ANALISTAS|IMOBILIZADOS|PROJETOS PARA|OBRAS CONCL|RATEIO BACK|^META/i.test(normalizar(nome))) continue;
    if (normalizar(nome) === "CRITERIOS DE RATEIO") continue;
    criterios.push({ nome, execucao: num(ln[C("L")]), lancamentos: num(ln[C("M")]), concluidas: num(ln[C("N")]), diga: num(ln[C("O")]), valor: num(ln[C("Q")]) });
  }

  // quadro-resumo (K rótulo, N valor; meta em L e observação em M)
  const resumo = {};
  const rotulos = { analistas: /^ANALISTAS PLANEJAMENTO/, imobilizados: /^IMOBILIZADOS/, projetosLanc: /^PROJETOS PARA LANC/, obrasConcluidas: /^OBRAS CONCLUIDAS/, rateio: /^RATEIO BACKOFFICE/ };
  for (const [k, rx] of Object.entries(rotulos)) {
    const ri = acharLinha(L, C("K"), rx, 5, 30);
    resumo[k] = ri >= 0 ? num(L[ri][C("N")]) : null;
    if (ri < 0) avisos.push("quadro-resumo: não foi encontrada a linha " + k);
  }
  const rMeta = acharLinha(L, C("K"), /^META$/, 5, 30);
  resumo.meta = rMeta >= 0 ? num(L[rMeta][C("L")]) : null;
  resumo.metaObs = rMeta >= 0 ? txt(L[rMeta][C("M")]) : "";
  resumo.total = ["analistas", "imobilizados", "projetosLanc", "obrasConcluidas", "rateio"].reduce((s, k) => s + (resumo[k] || 0), 0);

  // operacional (S obra, T lotes, X no mês; R$/unidade e quantidade nas linhas de rótulo)
  const operacional = { obras: [], rsUnid: null, unidades: null, pool: null };
  const rCab = acharLinha(L, C("T"), /^QUANT\. LOTES$/, 0, 10);
  if (rCab < 0) avisos.push("operacional: não foi encontrado o cabeçalho QUANT. LOTES");
  else {
    const cM = colunaDoMes(L, rCab, ano, m);
    const rRs = acharLinha(L, C("T"), /^R\$ \/ UNIDADE$/, rCab, rCab + 40);
    const rQt = acharLinha(L, C("T"), /^QUANT\. UNIDADE$/, rCab, rCab + 40);
    const fim = rRs >= 0 ? rRs : rCab + 20;
    for (let ri = rCab + 1; ri < fim; ri++) {
      const ln = L[ri] || [], nome = txt(ln[C("S")]);
      if (!nome) continue;
      operacional.obras.push({ nome, lotes: num(ln[C("T")]), entra: cM >= 0 && normalizar(ln[cM]) === "X" });
    }
    if (cM < 0) avisos.push("operacional: não foi encontrada a coluna do mês no cabeçalho");
    else {
      operacional.rsUnid = rRs >= 0 ? num(L[rRs][cM]) : null;
      operacional.unidades = rQt >= 0 ? num(L[rQt][cM]) : null;
      if (operacional.rsUnid != null && operacional.unidades != null) operacional.pool = operacional.rsUnid * operacional.unidades;
    }
  }

  // pontuais: lista mestre (AJ tipo, AK classe, AL nome, AM valor, AN..AQ diagrama/op/empresa/divisão)
  const pontuais = { itens: [], blocos: [] };
  for (let ri = 3; ri < 80; ri++) {
    const ln = L[ri] || [], tipo = txt(ln[C("AJ")]), nome = txt(ln[C("AL")]);
    if (!tipo || !nome || !/^(SALARIO|MAQUINA|AT)$/.test(normalizar(tipo))) continue;
    pontuais.itens.push({ tipo, classe: txt(ln[C("AK")]), nome, valor: num(ln[C("AM")]),
      diagrama: txt(ln[C("AN")]), op: txt(ln[C("AO")]), empresa: txt(ln[C("AP")]), divisao: txt(ln[C("AQ")]) });
  }
  // blocos "PONTUAL n": centro (ao lado de "Centro:"), valores e a grade de X do mês
  for (let ri = 40; ri < L.length; ri++) {
    const rot = normalizar((L[ri] || [])[C("AL")]);
    if (!/^PONTUAL \d$/.test(rot)) continue;
    const b = { rotulo: rot, centro: "", valorCentro: null, pontuais: null, regra: null, marcados: [], rt: [] };
    for (let k = ri; k < ri + 8; k++) {
      const ln = L[k] || [];
      for (let ci = C("AL"); ci < C("BA"); ci++) {
        if (normalizar(ln[ci]) === "CENTRO:") b.centro = txt(ln[ci + 1]);
        if (normalizar(ln[ci]) === "VALOR CENTRO") { const v = L[k + 1] || []; b.valorCentro = num(v[ci]); b.pontuais = num(v[ci + 1]); b.regra = num(v[ci + 2]); }
      }
    }
    const rGrade = acharLinha(L, C("AL"), /^PONTUAIS$/, ri, ri + 12);
    if (rGrade >= 0) {
      const cM = colunaDoMes(L, rGrade, ano, m);
      const rRegra = acharLinha(L, C("AL"), /^SEGUE REGRA DE RATEIO/, rGrade, rGrade + 80);
      const fimItens = rRegra >= 0 ? rRegra : rGrade + 55;
      for (let k = rGrade + 1; k < fimItens; k++) {
        const ln = L[k] || [], nome = txt(ln[C("AL")]);
        if (nome && nome !== "0" && cM >= 0 && normalizar(ln[cM]) === "X") b.marcados.push({ nome, valor: num(ln[C("AM")]) });
      }
      if (rRegra >= 0) for (let k = rRegra + 1; k < rRegra + 25; k++) {
        const ln = L[k] || [], nome = txt(ln[C("AL")]);
        if (!nome || /^PONTUAIS$/i.test(nome)) break;
        if (cM >= 0 && normalizar(ln[cM]) === "RT") b.rt.push(nome);
      }
      if (cM < 0) avisos.push(rot + ": não foi encontrada a coluna do mês na grade");
    }
    pontuais.blocos.push(b);
  }

  // percentuais que foram para a Reclassificação (dResumoPorcentagens; nas versões antigas, fDadosResumo)
  const percentuais = [];
  const P = (await wb.ler("dResumoPorcentagens")) || (await wb.ler("fDadosResumo"));
  if (!P) avisos.push("não foi encontrada a aba dResumoPorcentagens");
  else {
    const cab = (P[0] || []).map(normalizar);
    const ix = n => cab.indexOf(n);
    const iProj = ix("PROJETO"), iPerc = ix("PORCENTUAL"), iCC = ix("CENTRO DE CUSTO"), iCl = ix("CLASSIFICACAO"), iSt = ix("STATUS");
    for (let ri = 1; ri < P.length; ri++) {
      const ln = P[ri] || [], p = ln[iPerc];
      if (typeof p !== "number" || !txt(ln[iProj])) continue;
      percentuais.push({ projeto: txt(ln[iProj]), porcentual: p, centro: txt(ln[iCC]), classificacao: txt(ln[iCl]), status: txt(ln[iSt]) });
    }
  }

  return { formato: "rateio-mes-1", mes: chaveMes(ano, m), situacao: "fechado",
    origem: { arquivo: arquivo.name, modificado: new Date(arquivo.lastModified).toISOString(), lidoEm: new Date().toISOString() },
    centros, criterios, resumo, operacional, pontuais, percentuais, avisos };
}

/* ---------------------------------------------------------------------
   CONFERÊNCIA de um mês lido: refaz as contas principais e compara
   com o que a própria Calculadora mostrou.
   --------------------------------------------------------------------- */
function conferirMes(d){
  const itens = [];
  const add = (nome, esperado, obtido, tol, obs) => {
    const ok = esperado != null && obtido != null && Math.abs(esperado - obtido) <= (tol || 0.01);
    itens.push({ nome, esperado, obtido, ok, obs: obs || "" });
  };
  const totalCentros = d.centros.reduce((s, c) => s + (c.custo || 0), 0);
  add("Custo dos centros = total do quadro", d.resumo.total, totalCentros, 1);
  const r = d.resumo;
  add("Rateio backoffice = custo − (analistas + imobilizados + projetos + obras concluídas)", r.rateio,
    totalCentros - (r.analistas || 0) - (r.imobilizados || 0) - (r.projetosLanc || 0) - (r.obrasConcluidas || 0), 1);
  const op = d.operacional, ativas = op.obras.filter(o => o.entra);
  const lotes = ativas.reduce((s, o) => s + o.lotes, 0);
  add("Lotes das obras marcadas = quantidade de unidades", op.unidades, lotes, 0.5);
  add("Custo a ratear do Operacional = rateio backoffice", r.rateio, op.pool, 1);

  // % do Operacional refeito pelos lotes x % que foi para a Reclassificação
  const percOp = {};
  d.percentuais.filter(p => normalizar(p.classificacao) === "OPERACIONAL").forEach(p => { if (!(p.projeto in percOp)) percOp[p.projeto] = p.porcentual; });
  let maiorDif = 0, comparadas = 0, semPar = [];
  ativas.forEach(o => {
    const calc = lotes ? o.lotes / lotes : 0;
    if (o.nome in percOp) { comparadas++; maiorDif = Math.max(maiorDif, Math.abs(calc - percOp[o.nome])); }
    else semPar.push(o.nome);
  });
  itens.push({ nome: "% de cada obra no Operacional (lotes) = % enviado à Reclassificação", esperado: comparadas, obtido: comparadas,
    ok: comparadas > 0 && maiorDif < 0.0001 && !semPar.length,
    obs: comparadas + " obras comparadas · maior diferença " + (maiorDif * 100).toFixed(4) + " p.p." + (semPar.length ? " · sem par: " + semPar.join(", ") : "") });

  d.pontuais.blocos.forEach(b => {
    const soma = b.marcados.reduce((s, i) => s + i.valor, 0);
    add(b.rotulo + " (" + b.centro + "): itens marcados = pontuais do bloco", b.pontuais, soma, 1, b.marcados.length + " itens");
    const cc = d.centros.find(c => c.centro === b.centro);
    if (cc) add(b.rotulo + ": valor do centro = custo do centro", cc.custo, b.valorCentro, 1);
  });
  return { itens, ok: itens.every(i => i.ok) };
}

/* ---------------------------------------------------------------------
   EXTRAÇÃO DO SAP (EXPORT_*.xlsx, aba Data): uma linha por lançamento
   --------------------------------------------------------------------- */
async function lerExtracaoSap(arquivo, centrosDeInteresse){
  const wb = await abrirAbas(arquivo);
  const nomeAba = wb.x.abas[0] && wb.x.abas[0].nome;
  const L = await wb.ler(nomeAba);
  return lerLinhasSap(L, arquivo, nomeAba, centrosDeInteresse);
}
// extração usada no fechamento: aba fDadosSAP_GUI da Reclassificação do mês (colunas com os nomes da Power Query).
// Com comDiagramas, lê também a aba Diagramas0 (obra/centro → diagrama, operação, empresa, divisão).
async function lerExtracaoDaReclassificacao(arquivo, comDiagramas){
  const wb = await abrirAbas(arquivo);
  const L = await wb.ler("fDadosSAP_GUI");
  if (!L) throw new Error("não foi encontrada a aba fDadosSAP_GUI em " + arquivo.name);
  const r = lerLinhasSap(L, arquivo, "fDadosSAP_GUI", null);
  if (comDiagramas) r.diagramas = linhasDiagramas(await wb.ler("Diagramas0"), arquivo);
  return r;
}
// só a aba Diagramas0 (botão "Atualizar pela Reclassificação" da aba Diagramas)
async function lerDiagramas(arquivo){
  const wb = await abrirAbas(arquivo);
  return linhasDiagramas(await wb.ler("Diagramas0"), arquivo);
}
function linhasDiagramas(D, arquivo){
  if (!D) throw new Error("não foi encontrada a aba Diagramas0 em " + arquivo.name);
  // colunas achadas pelo cabeçalho (posição fixa trocava empresa e divisão quando a aba tinha coluna a mais)
  const cab = (D[0] || []).map(v => normalizar(txt(v)));
  const ix = (...rx) => { for (const r of rx) { const i = cab.findIndex(c => r.test(c)); if (i >= 0) return i; } return -1; };
  const I = { tipo: ix(/^TIPO/), centroLucro: ix(/CENTRO.*LUCRO/), codigo: ix(/^DIAGRAMA/, /DIAGRAMA|ORDEM/),
    op: ix(/^OP(ERACAO)?\.?$/, /OPERACAO/), segmentacao: ix(/SEGMENTA/), empresa: ix(/^EMPRESA/, /EMPRESA/), divisao: ix(/^DIVISAO/, /DIVISAO/),
    nome: ix(/^(NOME|OBRA|PROJETO|EMPREENDIMENTO)/, /NOME|OBRA/) };
  const faltam = ["nome", "codigo", "empresa", "divisao"].filter(k => I[k] < 0);
  if (faltam.length) throw new Error("na aba Diagramas0 não foi encontrada a coluna de " + faltam.join(", ") + ". Cabeçalho lido: " + (D[0] || []).map(txt).filter(Boolean).join(" | "));
  const c = (ln, k) => I[k] >= 0 ? txt(ln[I[k]]) : "";
  const out = [];
  for (let ri = 1; ri < D.length; ri++) {
    const ln = D[ri] || [], nome = c(ln, "nome"), codigo = c(ln, "codigo");
    if (!nome && !codigo) continue;
    out.push({ tipo: c(ln, "tipo"), centroLucro: c(ln, "centroLucro"), nome, codigo, op: c(ln, "op"), segmentacao: c(ln, "segmentacao"), empresa: c(ln, "empresa"), divisao: c(ln, "divisao") });
  }
  // conferência: o diagrama é número (ou centro de custo); se não for, o cabeçalho foi lido errado
  const bons = out.filter(d => /^\d{5,}$/.test(d.codigo) || RX_CENTRO.test(d.codigo)).length;
  if (out.length && bons < out.length / 2) throw new Error("a coluna lida como Diagrama não tem números de diagrama. Cabeçalho lido: " + (D[0] || []).map(txt).filter(Boolean).join(" | "));
  return out;
}
function lerLinhasSap(L, arquivo, nomeAba, centrosDeInteresse){
  if (!L || !L.length) throw new Error("planilha vazia");
  const cab = (L[0] || []).map(normalizar);
  // aceita os nomes do EXPORT e os nomes que a Power Query da Reclassificação usa
  const ix = (...nomes) => { for (const n of nomes) { const i = cab.indexOf(normalizar(n)); if (i >= 0) return i; } return -1; };
  const I = { centro: ix("Centro custo"), objeto: ix("Objeto"), descObj: ix("Denominação de objeto", "Denomin.objeto"), doc: ix("Nº documento"), classe: ix("Classe de custo", "Cl.custo"),
    descClasse: ix("Descr.classe custo"), valor: ix("Valor/MR"), texto: ix("Denominação"), periodo: ix("Período"), exercicio: ix("Exercício"),
    lancamento: ix("Data de lançamento", "Dt.lçto."), entrada: ix("Data de entrada", "Entrado em"), usuario: ix("Nome do usuário", "Usuário"), hora: ix("Hora do registro"), empresa: ix("Empresa", "Empr."), divisao: ix("Divisão", "Div") };
  // sem a coluna Período (planilhas mais antigas), o mês sai da data de lançamento
  const faltando = ["centro", "classe", "valor"].filter(k => I[k] < 0);
  if (I.periodo < 0 && I.lancamento < 0) faltando.push("período (ou data de lançamento)");
  if (faltando.length) throw new Error("faltam as colunas " + faltando.join(", ") + ". Colunas que existem: " + (L[0] || []).filter(v => v != null).map(String).slice(0, 30).join(", "));
  const filtro = centrosDeInteresse && centrosDeInteresse.size ? centrosDeInteresse : null;
  const linhas = [], descricoes = {};
  // período e exercício vêm como texto ("9", "2026"); se vierem como data, ficam de fora e aparecem no diagnóstico
  const inteiro = v => v instanceof Date ? NaN : parseInt(String(v == null ? "" : v).trim(), 10);
  const amostra = (L[1] || []).map((v, ci) => cab[ci] + " = " + (v instanceof Date ? "data " + v.toISOString().slice(0, 10) : typeof v + " " + String(v).slice(0, 20)));
  for (let ri = 1; ri < L.length; ri++) {
    const ln = L[ri]; if (!ln) continue;
    const cc = txt(ln[I.centro]); if (!cc) continue;
    if (I.descObj >= 0 && txt(ln[I.objeto]) === cc && !descricoes[cc]) descricoes[cc] = { descricao: txt(ln[I.descObj]), empresa: txt(ln[I.empresa]), divisao: txt(ln[I.divisao]) };
    if (filtro && !filtro.has(cc)) continue;
    const ent = ln[I.entrada], lc = I.lancamento >= 0 ? ln[I.lancamento] : null;
    const periodo = I.periodo >= 0 ? (inteiro(ln[I.periodo]) || 0) : (lc instanceof Date ? lc.getUTCMonth() + 1 : 0);
    const exercicio = I.exercicio >= 0 ? (inteiro(ln[I.exercicio]) || 0) : (lc instanceof Date ? lc.getUTCFullYear() : 0);
    linhas.push({ centro: cc, classe: txt(ln[I.classe]), descClasse: I.descClasse >= 0 ? txt(ln[I.descClasse]) : "", valor: num(ln[I.valor]), periodo, exercicio,
      doc: txt(ln[I.doc]), texto: txt(ln[I.texto]), usuario: txt(ln[I.usuario]),
      entrada: ent instanceof Date ? ent.toISOString().slice(0, 10) : txt(ent), lancamento: ln[I.lancamento] instanceof Date ? ln[I.lancamento].toISOString().slice(0, 10) : txt(ln[I.lancamento]) });
  }
  const porPeriodo = {};
  linhas.forEach(l => { const k = l.exercicio + "/" + l.periodo; porPeriodo[k] = (porPeriodo[k] || 0) + 1; });
  const iOrig = ix("Nome da Origem");   // na Reclassificação: nome do EXPORT que a Power Query leu
  const exportUsado = iOrig >= 0 ? txt((L[1] || [])[iOrig]) : "";
  return { arquivo: arquivo.name, exportUsado, modificado: new Date(arquivo.lastModified).toISOString(), linhas, descricoes,
    diagnostico: { abaLida: nomeAba, totalLinhas: L.length - 1, colunas: I, porPeriodo, amostra } };
}

// grupo da classe, igual à "Segmentacao Classe Custo" da Reclassificação:
// 3102… fica com 4 dígitos; as demais com 3 (311, 310, 312, 399 = 3999…, 910…)
const grupoClasse = classe => { const c = String(classe || ""); return c.startsWith("3102") ? "3102" : c.slice(0, 3); };
// grupos que entram na ND por padrão (célula H3 das abas Resumo: 3102 + 311). A escolha pode mudar na tela.
const CLASSES_ND_PADRAO = ["3102", "311"];

// soma por centro e período
function somarSap(sap, opcoes){
  const o = opcoes || {}, out = {};
  const grupos = o.grupos ? new Set(o.grupos) : null;
  sap.linhas.forEach(l => {
    if (grupos && !grupos.has(grupoClasse(l.classe))) return;
    if (o.semFechamento && l.classe.startsWith("3999")) return;
    if (o.semUsuario && l.usuario === o.semUsuario) return;
    const k = l.centro + "|" + l.periodo;
    out[k] = (out[k] || 0) + l.valor;
  });
  return out;
}
