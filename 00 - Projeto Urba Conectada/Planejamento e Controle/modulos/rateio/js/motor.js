/* =====================================================================
   RATEIO BACKOFFICE — motor dos meses em aberto
   Jan–set vieram das Calculadoras (fechados, só leitura). Os meses seguintes
   até dezembro saem do PLANEJAMENTO DO ANO e ficam editáveis até "Fechar o mês":
   • Operacional: obras marcadas no mês (o X) e lotes → % de cada obra pelos lotes
   • Projetos, QAT, SSMA: obras marcadas no mês e pesos; o mesmo % vale para
     todos os centros da classificação
   • Pontuais: itens marcados no mês, distribuídos pelo saldo dos centros na
     ordem de destinos da etiqueta (transborda para o próximo; o que não
     couber fica "sem destino" e impede fechar o mês)
   • Centro com pontuais: itens primeiro; o restante segue a regra da
     classificação real do centro (PONTUAL → Operacional)
   Custo de cada centro = extração do SAP do mês (classes da nota); sem
   extração do mês ainda, fica o custo projetado.
   Limite de imobilizados e meta: editáveis em qualquer mês (também nos
   fechados, só para simulação: não mexem na nota).
   ===================================================================== */
const DESTINOS_PADRAO = { "Máquina": ["URBABH3037", "URBARP3037", "URBACP3037"], "Salário": ["URBACP3467"], "AT": [] };   // AT vazio = centros de QAT
const PONTES_PADRAO = ["URBARP3467", "URBACP3467"];
const CLASSIFICACOES = ["OPERACIONAL", "PROJETOS CPL", "QAT", "SSMA", "DESCONSIDERAR"];
const copia = o => JSON.parse(JSON.stringify(o));
const aberto = d => !!d && d.situacao !== "fechado";
const limiteDe = d => d.limiteImob != null ? d.limiteImob : S.cadastro.limiteImob != null ? S.cadastro.limiteImob : LIMITE_IMOBILIZADOS;
const pontesNd = () => S.cadastro.pontes && S.cadastro.pontes.length ? S.cadastro.pontes : PONTES_PADRAO;
// regra que vale para o restante do centro: PONTUAL n segue a classificação real (normalmente Operacional)
const regraDoCentro = c => { const cl = normalizar(c.classificacao); if (!/^PONTUAL/.test(cl)) return cl; const r = normalizar(c.classReal); return !r || /^PONTUAL/.test(r) ? "OPERACIONAL" : r; };

async function gravarMes(k){ delete S.meses[k].novo; await gravarJson(await subdir(await dirBanco(true), "meses", true), k + ".json", S.meses[k]); }

// lançamentos do mês para a nota: a extração do fechamento; mês em aberto usa a extração mais recente
async function sapParaNota(k){
  const f = await sapDoMes(k); if (f) return f;
  const a = await sapAtual(); if (!a) return null;
  const per = +k.slice(5, 7), ano = +k.slice(0, 4);
  const linhas = a.linhas.filter(l => l.periodo === per && (!l.exercicio || l.exercicio === ano));
  return linhas.length ? { mes: k, arquivo: a.arquivo, exportUsado: a.arquivo, linhas, provisoria: true } : null;
}

// regras de Projetos/QAT/SSMA de um mês lido da Calculadora: o % do primeiro centro de cada classificação
function regrasDoMes(d){
  if (d.regras) return copia(d.regras);
  const r = {};
  d.centros.forEach(c => {
    const cl = normalizar(c.classificacao);
    if (!cl || cl === "OPERACIONAL" || /^PONTUAL|DESCONSIDERAR/.test(cl) || r[cl]) return;
    const ps = d.percentuais.filter(p => p.centro === c.centro && Math.abs(p.porcentual) > 1e-9);
    if (ps.length) r[cl] = ps.map(p => ({ obra: p.projeto, peso: Math.round(p.porcentual * 1e6) / 1e4 }));
  });
  return r;
}
const custoProjetos = d => d.centros.filter(c => /PROJETO/.test(normalizar(c.classificacao))).reduce((s, c) => s + (c.custo || 0), 0);

/* =====================================================================
   PLANEJAMENTO DO ANO (banco: plano-aaaa.json) — o "X" da Calculadora
   • operacional: [{ obra, lotes, meses: {10: true, 11: true…} }]
   • classes.projetos / .at / .ssma: [{ obra, peso, meses }] (peso = participação; % = peso ÷ soma das marcadas)
   Os meses até dezembro existem a partir do plano (não copiam custo de ninguém): obras e regras saem do
   plano; o custo sai da extração do SAP do mês — sem extração, o mês fica "aguardando extração".
   Meses fechados mostram o que de fato foi para a nota (só leitura).
   ===================================================================== */
const TAB_RX = { projetos: /PROJETO/, at: /^Q?AT\b/, ssma: /SSMA/ };
const TAB_NOME = { op: "Operacional", projetos: "Projetos", at: "AT", ssma: "SSMA" };
// último mês lido da Calculadora (os meses da ferramenta têm origem.base)
const mesBase = () => Object.keys(S.meses).sort().filter(k => !S.meses[k].origem.base).pop();

function planoInicial(){
  const base = mesBase(), b = S.meses[base], futuros = {};
  for (let m = +base.slice(5, 7) + 1; m <= 12; m++) futuros[m] = true;
  const reg = regrasDoMes(b), classes = {};
  Object.keys(TAB_RX).forEach(t => {
    const cl = Object.keys(reg).find(x => TAB_RX[t].test(x));
    classes[t] = cl ? reg[cl].map(x => ({ obra: x.obra, peso: x.peso, meses: Object.assign({}, futuros) })) : [];
  });
  return { ano: +base.slice(0, 4), base, criadoEm: new Date().toISOString(),
    operacional: b.operacional.obras.map(o => ({ obra: o.nome, lotes: o.lotes, meses: o.entra ? Object.assign({}, futuros) : {} })), classes };
}

// ao abrir: lê o plano e monta os meses até dezembro (só na memória; grava quando você mexe)
async function prepararAno(){
  const base = mesBase(); if (!base) return;
  const ano = +base.slice(0, 4), b = S.meses[base];
  // Abrir na hora (24/11/2026): o plano já veio junto com abrirBanco (a troca do estado fica sem espera no meio)
  if (planoDoBanco !== undefined) { S.plano = planoDoBanco; planoDoBanco = undefined; }
  else try { S.plano = await lerJson(await dirBanco(false), "plano-" + ano + ".json"); } catch (e) { S.plano = null; }
  if (!S.plano) S.plano = planoInicial();
  separarPlano(S.plano);
  const marc = {}, cp = custoProjetos(b);
  b.pontuais.blocos.forEach(x => x.marcados.forEach(i => { marc[i.nome] = (marc[i.nome] || 0) + (i.valor || 0); }));
  // pontuais do mês novo = os do mês anterior (outubro gravado → novembro herda outubro)
  let ant = Object.entries(marc).map(([nome, valor]) => ({ nome, valor }));
  for (let m = +base.slice(5, 7) + 1; m <= 12; m++) {
    const k = chaveMes(ano, m);
    if (S.meses[k]) { ant = S.meses[k].pontuais.marcacao || ant; continue; }
    const d = copia(b);
    Object.assign(d, { mes: k, situacao: "aberto", origem: { arquivo: "Planejamento " + ano, base }, avisos: [], novo: true });
    delete d.conferenciaNaCarga; delete d.limiteImob; delete d.resumo.metaOriginal;
    d.pontuais.marcacao = copia(ant);
    d.resumo.fatorProjLanc = cp ? (b.resumo.projetosLanc || 0) / cp : 0;
    S.meses[k] = d;
  }
  for (const k of Object.keys(S.meses).sort()) if (aberto(S.meses[k])) await recalcularMes(k, false);
}

/* ---------- pontuais entre meses: o mês não editado segue o anterior ---------- */
const mesAnterior = k => { const ks = Object.keys(S.meses).sort(); return ks[ks.indexOf(k) - 1]; };
// marcação de um mês (fechado da Calculadora: vem dos blocos)
function marcacaoDe(m){
  if (m.pontuais.marcacao) return m.pontuais.marcacao.map(x => ({ nome: x.nome, valor: x.valor }));
  const marc = {};
  m.pontuais.blocos.forEach(x => x.marcados.forEach(i => { marc[i.nome] = (marc[i.nome] || 0) + (i.valor || 0); }));
  return Object.entries(marc).map(([nome, valor]) => ({ nome, valor }));
}
// mês em aberto sem edição própria copia os pontuais do mês anterior em aberto
function herdarPontuais(k){
  const d = S.meses[k], p = S.meses[mesAnterior(k)];
  if (d.pontuais.propria || !p || !aberto(p)) return;
  d.pontuais.marcacao = marcacaoDe(p);
}
function aplicarPlano(d){
  const P = S.plano; if (!P) return;
  const m = +d.mes.slice(5, 7);
  d.operacional.obras = P.operacional.map(r => ({ nome: r.obra, lotes: r.lotes, entra: !!r.meses[m] }));
  d.regras = {};
  d.centros.forEach(c => [c.classificacao, c.classReal].forEach(x => {
    const cl = normalizar(x), t = Object.keys(TAB_RX).find(t => TAB_RX[t].test(cl));
    if (t && !d.regras[cl]) d.regras[cl] = regraPlano(P, t, m);
  }));
}
/* AT e SSMA seguem o Operacional: as obras marcadas no mês, % pelos lotes (mexeu no Operacional, muda aqui).
   Projetos: as obras do Operacional levam uma parte fixa (pesoOpProjetos) dividida pelos lotes;
   o resto vai para as obras de projeto (classes.projetos, lista própria com pesos). */
const ehObraOp = (P, nome) => P.operacional.some(r => normalizar(r.obra) === normalizar(nome));
function separarPlano(P){
  if (P.pesoOpProjetos != null) return;
  const pj = (P.classes || {}).projetos || [];
  P.pesoOpProjetos = Math.round(pj.filter(r => ehObraOp(P, r.obra)).reduce((s, r) => s + (+r.peso || 0), 0) * 1e4) / 1e4;
  P.classes = { projetos: pj.filter(r => !ehObraOp(P, r.obra)) };
}
function regraPlano(P, t, m){
  const ops = P.operacional.filter(r => r.meses[m] && +r.lotes > 0), L = ops.reduce((s, r) => s + +r.lotes, 0);
  if (t !== "projetos") return ops.map(r => ({ obra: r.obra, peso: +r.lotes }));
  return (L ? ops.map(r => ({ obra: r.obra, peso: (+P.pesoOpProjetos || 0) * r.lotes / L })) : [])
    .concat((P.classes.projetos || []).filter(r => r.meses[m] && +r.peso > 0).map(r => ({ obra: r.obra, peso: +r.peso })));
}
// Projetos: quanto do custo vai para as obras do Operacional (peso; o % é sobre a soma com as obras de projeto)
function editarParteOpProjetos(){
  formulario("Projetos · parte das obras do Operacional", [
    { id: "valor", rotulo: "Peso das obras do Operacional (dividido entre elas pelos lotes)", num: true },
    { dica: "As obras de projeto têm os próprios pesos. O % de cada uma é o peso ÷ soma de tudo no mês. Hoje: " + fmtR(somaPesosProjetos(), 2) + " das obras de projeto." }
  ], { valor: fmtR(S.plano.pesoOpProjetos || 0, 4) }, [
    { texto: "Cancelar", acao: () => {} },
    { texto: "Salvar", forte: true, acao: v => {
      const val = paraNumero(v.valor);
      if (isNaN(val) || val < 0) { mensagem("erro", "Informe o peso."); return false; }
      alterarPlano(P => P.pesoOpProjetos = val, "Planejamento gravado.");
    } }]);
}
const somaPesosProjetos = () => (S.plano.classes.projetos || []).reduce((s, r) => s + (+r.peso || 0), 0);
async function alterarPlano(fn, texto){
  try {
    fn(S.plano);
    S.plano.alteradoEm = new Date().toISOString();
    await gravarJson(await dirBanco(true), "plano-" + S.plano.ano + ".json", S.plano);
    for (const k of Object.keys(S.meses).filter(k => aberto(S.meses[k]))) await recalcularMes(k, !S.meses[k].novo);
    if (texto) mensagem("ok", texto);
  } catch (e) { mensagem("erro", "Não foi possível gravar o planejamento: " + e.message); }
  desenhar();
}
const linhasPlano = tab => tab === "op" ? S.plano.operacional : (S.plano.classes[tab] || (S.plano.classes[tab] = []));
const mesesAbertos = () => Object.keys(S.meses).sort().filter(k => aberto(S.meses[k])).map(k => +k.slice(5, 7));

// clique na bolinha: liga/desliga a obra no mês
function alternarPlano(tab, i, m){
  alterarPlano(P => { const r = linhasPlano(tab)[i]; if (r.meses[m]) delete r.meses[m]; else r.meses[m] = true; });
}
// obra no planejamento: lotes ou peso, e de qual mês até qual mês entra
function editarObraPlano(tab, nome){
  const ls = linhasPlano(tab), i = nome ? ls.findIndex(r => r.obra === nome) : -1, r = i >= 0 ? ls[i] : null, abs = mesesAbertos();
  const nomesM = abs.map(m => MESES_LONGO[m - 1]), on = r ? abs.filter(m => r.meses[m]) : abs;
  formulario(r ? r.obra : "Incluir obra · " + TAB_NOME[tab], [
    ...(r ? [] : [{ id: "obra", rotulo: "Obra (nome igual ao do diagrama)", larga: true, lista: "listaDiagramas" }]),
    tab === "op" ? { id: "valor", rotulo: "Lotes", num: true } : { id: "valor", rotulo: "Peso (participação; o % é o peso ÷ soma das obras do mês)", num: true },
    { id: "de", rotulo: "Entra de", opcoes: ["(nenhum mês)"].concat(nomesM) }, { id: "ate", rotulo: "Até", opcoes: nomesM },
    { dica: "Vale para os meses em aberto. Depois, é possível ligar e desligar mês a mês clicando nas bolinhas." }
  ], { valor: r ? fmtR(tab === "op" ? r.lotes : r.peso, tab === "op" ? 0 : 4) : "", de: on.length ? MESES_LONGO[on[0] - 1] : "(nenhum mês)", ate: MESES_LONGO[(on.length ? on[on.length - 1] : abs[abs.length - 1]) - 1] }, [
    ...(r ? [{ texto: "Tirar do planejamento", esquerda: true, acao: () => { if (!confirm("Tirar " + r.obra + " do planejamento de " + TAB_NOME[tab] + "?")) return false; alterarPlano(() => ls.splice(i, 1), "Obra retirada."); } }] : []),
    { texto: "Cancelar", acao: () => {} },
    { texto: "Salvar", forte: true, acao: v => {
      const val = paraNumero(v.valor);
      if (!r && !v.obra) { mensagem("erro", "Preencha o nome da obra."); return false; }
      if (!r && tab !== "op" && ehObraOp(S.plano, v.obra)) { mensagem("erro", "Essa obra já entra pelo Operacional (pelos lotes). Para mudar, altere no Operacional."); return false; }
      if (isNaN(val) || val <= 0) { mensagem("erro", tab === "op" ? "Informe os lotes." : "Informe o peso."); return false; }
      const de = MESES_LONGO.indexOf(v.de) + 1, ate = MESES_LONGO.indexOf(v.ate) + 1;
      alterarPlano(() => {
        const x = r || ls[ls.push({ obra: v.obra, meses: {} }) - 1];
        if (tab === "op") x.lotes = val; else x.peso = val;
        abs.forEach(m => { if (de && m >= de && m <= ate) x.meses[m] = true; else delete x.meses[m]; });
      }, "Planejamento gravado.");
    } }]);
}
// lê o X do Operacional (todos os meses) de uma Calculadora escolhida na hora
async function lerPlanoDaCalculadora(arquivo){
  carregando(true, "Lendo " + arquivo.name + "…");
  try {
    const wb = await abrirAbas(arquivo), L = await wb.ler("Calculadora Oficial");
    if (!L) throw new Error("não foi encontrada a aba Calculadora Oficial");
    const ref = mesDaData(val(L, "A2")), C = c => col(c);
    if (!ref) throw new Error("a célula A2 não tem data");
    const rCab = acharLinha(L, C("T"), /^QUANT\. LOTES$/, 0, 10);
    if (rCab < 0) throw new Error("não foi encontrado o cabeçalho QUANT. LOTES");
    const cols = {};
    for (let m = 1; m <= 12; m++) { const c = colunaDoMes(L, rCab, ref.ano, m); if (c >= 0) cols[m] = c; }
    const rRs = acharLinha(L, C("T"), /^R\$ \/ UNIDADE$/, rCab, rCab + 40), linhas = [];
    for (let ri = rCab + 1; ri < (rRs >= 0 ? rRs : rCab + 20); ri++) {
      const ln = L[ri] || [], nome = txt(ln[C("S")]);
      if (!nome) continue;
      const meses = {};
      Object.entries(cols).forEach(([m, c]) => { if (normalizar(ln[c]) === "X") meses[m] = true; });
      linhas.push({ obra: nome, lotes: num(ln[C("T")]), meses });
    }
    carregando(false);
    if (!linhas.length) throw new Error("nenhuma obra na lista do Operacional");
    const abs = mesesAbertos(), resumo = abs.map(m => MESES[m - 1] + ": " + linhas.filter(l => l.meses[m]).length + " obras").join(" · ");
    if (!confirm("Usar o planejamento do Operacional de " + arquivo.name + "?\n\n" + linhas.length + " obras na lista\nMeses em aberto: " + resumo + "\n\nSubstitui as obras, lotes e X do Operacional no planejamento.")) return;
    alterarPlano(P => P.operacional = linhas, "Planejamento do Operacional lido da Calculadora.");
  } catch (e) { carregando(false); mensagem("erro", "Não foi possível ler o planejamento: " + e.message); }
}

/* ---------- pontuais: distribui os itens marcados pelo saldo dos centros ---------- */
// centros da etiqueta (fixos): Máquina = 3037; Salário = CP3467; AT = centros de QAT, do maior custo para o menor
function principaisDe(d, tipo){
  if (tipo === "AT") return d.centros.filter(c => /^Q?AT\b/.test(normalizar(c.classificacao))).sort((a, b) => (b.custo || 0) - (a.custo || 0)).map(c => c.centro);
  return DESTINOS_PADRAO[tipo] || [];
}
// transbordo (editável): para onde vai o que não couber nos centros da etiqueta, em ordem.
// Cadastro antigo (S.cadastro.destinos = lista inteira) vira transbordo = o que não é centro da etiqueta.
function transbordoDe(d, tipo){
  if (S.cadastro.transbordo) return S.cadastro.transbordo[tipo] || [];
  const p = new Set(principaisDe(d, tipo));
  return ((S.cadastro.destinos || {})[tipo] || []).filter(cc => !p.has(cc));
}
function destinosDe(d, tipo){
  return [...new Set(principaisDe(d, tipo).concat(transbordoDe(d, tipo)))];
}
function distribuirPontuais(d){
  const itens = itensPontuais(d), saldo = {}, blocos = {}, semDestino = [];
  d.centros.forEach(c => saldo[c.centro] = Math.max(0, c.custo || 0));
  (d.pontuais.marcacao || []).slice().sort((a, b) => (b.valor || 0) - (a.valor || 0)).forEach(m => {
    const it = itens.find(i => normalizar(i.nome) === normalizar(m.nome)), tipo = tipoPontual(it ? it.tipo : "Salário");
    let falta = +m.valor || 0;
    for (const cc of destinosDe(d, tipo)) {
      if (falta < 0.005) break;
      const v = Math.min(falta, saldo[cc] || 0);
      if (v < 0.005) continue;
      saldo[cc] -= v; falta -= v;
      (blocos[cc] || (blocos[cc] = [])).push({ nome: m.nome, valor: v, tipo });
    }
    if (falta >= 0.005) semDestino.push({ nome: m.nome, valor: falta, tipo });
  });
  d.pontuais.blocos = Object.entries(blocos).map(([cc, ms]) => {
    const c = d.centros.find(x => x.centro === cc) || {}, s = ms.reduce((a, i) => a + i.valor, 0);
    return { rotulo: c.classificacao || "", centro: cc, valorCentro: c.custo || 0, pontuais: s, regra: (c.custo || 0) - s, marcados: ms, rt: [] };
  });
  d.pontuais.semDestino = semDestino;
}

/* ---------- recalcula um mês em aberto (custos, pontuais, %, quadro) e grava ---------- */
async function recalcularMes(k, gravar){
  const d = S.meses[k];
  if (!aberto(d)) return;
  herdarPontuais(k);
  aplicarPlano(d);
  const sap = await sapParaNota(k), grupos = new Set(S.gruposNd), cs = {};
  if (sap) sap.linhas.forEach(l => { if (grupos.has(grupoClasse(l.classe))) cs[l.centro] = (cs[l.centro] || 0) + l.valor; });
  d.centros.forEach(c => c.custo = cs[c.centro] || 0);
  d.semCusto = !sap;
  d.custoDe = sap ? "extração do SAP de " + nomeMes(k) : "aguardando a extração do SAP do mês";
  const op = d.operacional, ativas = op.obras.filter(o => o.entra && o.lotes > 0), L = ativas.reduce((s, o) => s + o.lotes, 0);
  const percOp = ativas.map(o => ({ projeto: o.nome, porcentual: o.lotes / L }));
  if (sap) distribuirPontuais(d); else { d.pontuais.blocos = []; d.pontuais.semDestino = []; }
  const regras = d.regras || {};
  const pct = cl => {
    if (cl === "OPERACIONAL") return percOp;
    const r = (regras[cl] || []).filter(x => +x.peso > 0), t = r.reduce((s, x) => s + +x.peso, 0);
    return t ? r.map(x => ({ projeto: x.obra, porcentual: +x.peso / t })) : [];
  };
  d.percentuais = [];
  d.centros.forEach(c => {
    const cl = normalizar(c.classificacao);
    if (!cl || cl === "DESCONSIDERAR") return;
    const b = d.pontuais.blocos.find(x => x.centro === c.centro), ct = c.custo || 0;
    let resto = 1;
    if (b && ct > 0) b.marcados.forEach(i => { const p = i.valor / ct; resto -= p; d.percentuais.push({ projeto: i.nome, porcentual: p, centro: c.centro, classificacao: c.classificacao, status: "pontual" }); });
    if (resto > 1e-9) pct(regraDoCentro(c)).forEach(p => d.percentuais.push({ projeto: p.projeto, porcentual: p.porcentual * resto, centro: c.centro, classificacao: c.classificacao, status: "" }));
  });
  const r = d.resumo, somaTipo = t => d.pontuais.blocos.reduce((s, b) => s + b.marcados.filter(i => normalizar(i.tipo) === t).reduce((a, i) => a + i.valor, 0), 0);
  r.total = d.centros.reduce((s, c) => s + (c.custo || 0), 0);
  r.analistas = somaTipo("SALARIO"); r.imobilizados = somaTipo("MAQUINA"); r.obrasConcluidas = somaTipo("AT");
  r.projetosLanc = custoProjetos(d) * (r.fatorProjLanc || 0);
  r.rateio = r.total - r.analistas - r.imobilizados - r.projetosLanc - r.obrasConcluidas;
  op.unidades = L; op.pool = r.rateio; op.rsUnid = L ? r.rateio / L : null;
  if (gravar !== false) await gravarMes(k);
}
async function alterarMes(k, fn, texto){
  try {
    fn(S.meses[k]); await recalcularMes(k);
    // os meses seguintes que ainda seguem o anterior recebem a mudança
    for (const x of Object.keys(S.meses).sort().filter(x => x > k && aberto(S.meses[x]))) await recalcularMes(x, !S.meses[x].novo);
    if (texto) mensagem("ok", texto);
  }
  catch (e) { mensagem("erro", "Não foi possível gravar: " + e.message); }
  desenhar();
}

/* ---------- fechar / reabrir ---------- */
async function fecharMes(k){
  const d = S.meses[k], sem = (d.pontuais.semDestino || []);
  if (sem.length) { mensagem("erro", "Não é possível fechar: itens pontuais sem destino (" + sem.map(i => i.nome + " R$ " + fmtR(i.valor, 2)).join("; ") + "). Ajuste os destinos ou os valores em Pontuais."); return; }
  const sap = await sapParaNota(k);
  if (!sap) { mensagem("erro", "Importe a extração do SAP de " + nomeMes(k) + " antes de fechar o mês."); return; }
  if (!((await notaDoMes(k)) || { notas: {} }).notas[NOTA_FERRAMENTA]) { mensagem("erro", "Exporte a nota de débito de " + nomeMes(k) + " (Operação → Nota de débito) antes de fechar o mês."); return; }
  if (!confirm("Fechar " + nomeMes(k) + "?\n\nA extração usada fica " + sap.arquivo + " e o mês não muda mais (obras, regras, pontuais e percentuais).")) return;
  try {
    await recalcularMes(k);
    const foto = { mes: k, arquivo: "Importada na ferramenta", exportUsado: sap.arquivo, linhas: sap.linhas };
    await gravarJson(await subdir(await dirBanco(true), "sap", true), k + ".json", foto);
    S.sapMes[k] = foto;
    Object.assign(d, { situacao: "fechado", fechadoEm: new Date().toISOString() });
    await gravarMes(k);
    mensagem("ok", nomeMes(k) + " fechado.");
  } catch (e) { mensagem("erro", "Não foi possível fechar: " + e.message); }
  desenhar();
}
async function reabrirMes(k){
  const d = S.meses[k];
  if (!confirm("Reabrir " + nomeMes(k) + "? O mês volta a ser editável e a extração do fechamento é descartada.")) return;
  try {
    d.situacao = "aberto"; delete d.fechadoEm;
    try { await (await subdir(await dirBanco(true), "sap", true)).removeEntry(k + ".json"); } catch (e) {}
    delete S.sapMes[k];
    await recalcularMes(k);
    mensagem("ok", nomeMes(k) + " reaberto.");
    // notas exportadas enquanto o mês estava fechado podem ter sido teste: pergunta se tira do histórico
    const temMes = ((await notaDoMes(k)) || { notas: {} }).notas[NOTA_FERRAMENTA];
    let temRes = false; try { await lerJson(await subdir(await dirBanco(false), "notas", false), k + "-resiquios.json"); temRes = true; } catch (e) {}
    if ((temMes || temRes) && confirm("Há nota exportada pela ferramenta guardada para " + nomeMes(k) + (temMes && temRes ? " (débito e resquícios)" : temRes ? " (resquícios)" : " (débito)") + ".\n\nApagar do banco (era teste)?\n\nOK = apaga do histórico · Cancelar = mantém")) {
      if (temMes) await apagarNotaGuardada(k, "mes", true);
      if (temRes) await apagarNotaGuardada(k, "res", true);
    }
  } catch (e) { mensagem("erro", e.message); }
  desenhar();
}

/* =====================================================================
   FORMULÁRIOS DE EDIÇÃO (usam o diálogo de cadastro)
   ===================================================================== */
// meta e limite de imobilizados: qualquer mês (simulação nos fechados)
function editarMetaLimite(){
  const k = S.mes, d = S.meses[k], r = d.resumo;
  // TESTE 04/12/2026: o 5º campo sem rótulo era a "dica" vazia (mês aberto e sem meta original) virando caixa de texto;
  // a dica só entra quando tem texto (e o formulario-teste também ignora dica vazia)
  const ajustada = r.metaOriginal != null && Math.abs(r.metaOriginal - r.meta) >= 0.005;
  const dica = (aberto(d) ? "" : "Mês fechado: a mudança é só para simulação; a nota e os percentuais não mudam. ") + (ajustada ? "Meta original da Calculadora: R$ " + fmtR(r.metaOriginal, 2) + "." : "");
  formulario("Meta e limite · " + nomeMes(k), [
    { id: "meta", rotulo: "Meta do mês (R$)", num: true }, { id: "metaObs", rotulo: "Observação da meta" },
    { id: "limite", rotulo: "Limite de imobilizados (R$)", num: true }, { id: "todos", rotulo: "Limite vale para", opcoes: ["Só este mês", "Este mês e os seguintes"] },
    ...(dica ? [{ dica }] : [])
  ], { meta: fmtR(r.meta, 2), metaObs: r.metaObs || "", limite: fmtR(limiteDe(d), 2), todos: "Só este mês" }, [
    ...(ajustada ? [{ texto: "Voltar à meta original", esquerda: true, acao: async () => { r.meta = r.metaOriginal; delete r.metaOriginal; await gravarMes(k); desenhar(); } }] : []),
    { texto: "Cancelar", acao: () => {} },
    { texto: "Salvar", forte: true, acao: async v => {
      const meta = paraNumero(v.meta), lim = paraNumero(v.limite);
      if (isNaN(meta) || isNaN(lim)) { mensagem("erro", "Valor inválido."); return false; }
      // TESTE 04/12/2026: voltou ao valor original → apaga o ajuste (não grava "original" igual à meta)
      const orig = r.metaOriginal != null ? r.metaOriginal : r.meta;
      if (Math.abs(meta - orig) < 0.005) delete r.metaOriginal;
      else if (r.metaOriginal == null) r.metaOriginal = r.meta;
      r.meta = meta; r.metaObs = v.metaObs;
      const ks = Object.keys(S.meses).sort().filter(x => v.todos === "Só este mês" ? x === k : x >= k);
      ks.forEach(x => S.meses[x].limiteImob = lim);
      try { for (const x of ks.includes(k) ? ks : ks.concat(k)) await gravarMes(x); mensagem("ok", "Meta e limite gravados."); } catch (e) { mensagem("erro", e.message); }
      desenhar();
    } }]);
}

// centro: mudar a classificação (mês em aberto) ou incluir centro novo vindo do SAP
async function editarCentro(cc){
  const k = S.mes, d = S.meses[k], c = cc ? d.centros.find(x => x.centro === cc) : null, atual = await sapAtual();
  const outros = atual && atual.outrosCentros ? Object.entries(atual.outrosCentros).filter(([x]) => !d.centros.some(y => y.centro === x)) : [];
  $("listaCentrosSap").innerHTML = outros.map(([x, i]) => `<option value="${esc(x)}">${esc(i.descricao || "")} · R$ ${fmtR(i.valor)}</option>`).join("");
  formulario(c ? c.centro + " · " + (((S.cadastro.centros || {})[c.centro] || {}).descricao || c.denominacao || "") : "Incluir centro", [
    ...(c ? [] : [{ id: "centro", rotulo: "Centro de custo (lista: centros da última extração que ainda não estão no rateio)", larga: true, lista: "listaCentrosSap" }]),
    { id: "classificacao", rotulo: "Classificação", opcoes: CLASSIFICACOES.concat(c && !CLASSIFICACOES.includes(normalizar(c.classificacao)) ? [c.classificacao] : []) },
    { id: "seguintes", rotulo: "Vale para", opcoes: ["Este mês e os seguintes em aberto", "Só este mês"] },
    { dica: c ? "" : "Depois de incluir, importe a extração do SAP de novo para trazer os lançamentos do centro." }
  ], { classificacao: c ? c.classificacao : "OPERACIONAL" }, [
    { texto: "Cancelar", acao: () => {} },
    { texto: "Salvar", forte: true, acao: async v => {
      const centro = c ? c.centro : normalizar(v.centro).replace(/\s/g, "");
      if (!RX_CENTRO.test(centro)) { mensagem("erro", "Centro inválido: " + v.centro); return false; }
      const ks = Object.keys(S.meses).sort().filter(x => aberto(S.meses[x]) && (v.seguintes === "Só este mês" ? x === k : x >= k));
      try {
        for (const x of ks) {
          const m = S.meses[x], e = m.centros.find(y => y.centro === centro);
          if (e) e.classificacao = v.classificacao;
          else m.centros.push({ centro, responsavel: "", denominacao: ((atual && atual.outrosCentros || {})[centro] || {}).descricao || "", custo: 0, classReal: v.classificacao, classificacao: v.classificacao, incluido: true });
          await recalcularMes(x);
        }
        mensagem("ok", c ? "Classificação gravada." : "Centro incluído: " + centro + ".");
      } catch (e) { mensagem("erro", e.message); }
      desenhar();
    } }]);
}

// destinos dos pontuais: centros da etiqueta já definidos; você escolhe só o transbordo (em ordem)
function editarDestinos(){
  const d = S.meses[S.mes], TIPOS = [["Máquina", "Máquina (equipamentos)"], ["Salário", "Salário"], ["AT", "AT"]];
  const tb = {}; TIPOS.forEach(([t]) => tb[t] = transbordoDe(d, t).slice());
  const nomeC = cc => ((S.cadastro.centros || {})[cc] || {}).descricao || (d.centros.find(x => x.centro === cc) || {}).denominacao || "";
  const desenha = () => {
    $("cadCorpo").innerHTML = `<p class="dica larga">O item vai primeiro para os <b>centros da etiqueta</b>, pelo saldo de cada um. O que não couber vai para o <b>transbordo</b>, na ordem. Se nada tiver saldo, o item fica "sem destino" e o mês não fecha.</p>` +
      TIPOS.map(([t, rot]) => {
        const pr = principaisDe(d, t), usados = new Set(pr.concat(tb[t]));
        return `<div class="dest-bloco larga"><h3>${rot}</h3>
          <div class="dest-lin"><small>Centros da etiqueta${t === "AT" ? " (QAT, do maior custo para o menor)" : ""}</small><div class="chips">${pr.map(cc => `<span class="chip chip--off" title="${esc(nomeC(cc))}">${esc(cc)}</span>`).join("") || `<span class="muted">nenhum</span>`}</div></div>
          <div class="dest-lin"><small>Transbordo, nesta ordem</small><div class="chips">${tb[t].map((cc, i) => `<button class="chip on" data-tb-del="${t}|${i}" title="${esc(nomeC(cc))} · clique para tirar">${i + 1}. ${esc(cc)} ✕</button>`).join("")}
            <select class="dest-add" data-tb-add="${t}"><option value="">+ adicionar centro</option>${d.centros.filter(c => !usados.has(c.centro)).map(c => `<option value="${esc(c.centro)}">${esc(c.centro)} · ${esc(nomeC(c.centro))}</option>`).join("")}</select></div></div></div>`;
      }).join("");
    $("cadCorpo").querySelectorAll("[data-tb-del]").forEach(b => b.onclick = () => { const [t, i] = b.dataset.tbDel.split("|"); tb[t].splice(+i, 1); desenha(); });
    $("cadCorpo").querySelectorAll("[data-tb-add]").forEach(s => s.onchange = () => { if (s.value) { tb[s.dataset.tbAdd].push(s.value); desenha(); } });
  };
  $("cadTitulo").textContent = "Destinos dos itens pontuais";
  desenha();
  $("cadRod").innerHTML = `<button class="bt" id="btnTbCancelar">Cancelar</button><button class="bt bt--forte" id="btnTbSalvar">Salvar</button>`;
  $("btnTbCancelar").onclick = () => $("dlgCad").close();
  $("btnTbSalvar").onclick = async () => {
    $("dlgCad").close();
    S.cadastro.transbordo = tb; delete S.cadastro.destinos;
    if (await gravarCadastro("Transbordo gravado.")) for (const x of Object.keys(S.meses).filter(x => aberto(S.meses[x]))) await recalcularMes(x);
    desenhar();
  };
  $("dlgCad").showModal();
}

// centros ponte (nota sem linha de divisão igual)
function editarPontes(){
  formulario("Centros ponte", [
    { dica: "Quando a divisão do centro (DE) é a mesma da obra (PARA), a linha não pode ir na nota de débito (coluna W = VERDADEIRO). A ferramenta passa esse valor do centro para um centro ponte de outra divisão e, do ponte, para a obra. Usa o primeiro da lista cuja divisão é diferente." },
    { id: "pontes", rotulo: "Centros ponte, em ordem (separados por vírgula)", larga: true }
  ], { pontes: pontesNd().join(", ") }, [
    { texto: "Cancelar", acao: () => {} },
    { texto: "Salvar", forte: true, acao: async v => { S.cadastro.pontes = v.pontes.split(/[,;\s]+/).map(x => normalizar(x)).filter(Boolean); await gravarCadastro("Centros ponte gravados."); desenhar(); } }]);
}

// marcação do item pontual no mês em aberto
function editarMarcacao(nome){
  const k = S.mes, d = S.meses[k], m = (d.pontuais.marcacao || []).find(x => normalizar(x.nome) === normalizar(nome));
  const it = itensPontuais(d).find(i => normalizar(i.nome) === normalizar(nome)) || {};
  formulario(nome + " · " + nomeMes(k), [
    { id: "marcado", rotulo: "Entra em " + nomeMes(k), opcoes: ["Sim", "Não"] }, { id: "valor", rotulo: "Valor no mês (R$)", num: true },
    { dica: "O valor é distribuído pelos centros de destino da etiqueta " + esc(tipoPontual(it.tipo || "")) + " (" + esc(destinosDe(d, tipoPontual(it.tipo || "Salário")).join(" → ") || "nenhum") + "), pelo saldo de cada um." }
  ], { marcado: m ? "Sim" : "Não", valor: fmtR(m ? m.valor : it.valor, 2) }, [
    { texto: "Editar cadastro do item", esquerda: true, acao: () => { setTimeout(() => abrirFormPontual(nome), 0); } },
    { texto: "Cancelar", acao: () => {} },
    { texto: "Salvar", forte: true, acao: v => {
      const valor = paraNumero(v.valor);
      if (v.marcado === "Sim" && (isNaN(valor) || valor <= 0)) { mensagem("erro", "Informe o valor do mês."); return false; }
      alterarMes(k, d => {
        d.pontuais.marcacao = (d.pontuais.marcacao || []).filter(x => normalizar(x.nome) !== normalizar(nome));
        if (v.marcado === "Sim") d.pontuais.marcacao.push({ nome, valor });
        d.pontuais.propria = true;
      }, "Pontuais de " + nomeMes(k) + " recalculados.");
    } }]);
}
