/* =====================================================================
   RATEIO BACKOFFICE — montagem da nota de débito (mesma lógica das abas
   Resumo da Reclassificação):
   para cada centro, cada classe de custo do SAP no mês (só os grupos
   marcados, padrão 3102 e 311) é multiplicada pelo % de cada obra do
   centro (percentuais do mês). DE = centro; PARA = diagrama e operação da
   obra (ou a ordem, quando a obra é uma ordem de AT). Valor negativo:
   DE e PARA trocam de lado e o valor vai positivo.
   Colunas iguais às da Planilha ND (Fornecedor … Texto).
   ===================================================================== */
const COLUNAS_ND = ["Fornecedor", "Pedido", "Valor", "Data", "Vazio", "Data2", "Classe", "Empresa DE", "Divisão DE", "CC1", "Ordem1", "Diagrama1", "Op1",
  "Empresa PARA", "Divisão PARA", "CC2", "Ordem2", "Diagrama2", "Op2", "Texto"];

/* diagrama de cada obra pelo nome. A base não pode ter nome repetido (a aba Diagramas avisa e o cadastro
   não deixa gravar); se acontecer, vale a 1ª linha (igual ao PROCX), e a incluída/editada na ferramenta vale sobre ela. */
const manualDg = d => d.origem === "manual" || d.alterado;
function indiceDiagramas(){
  const porNome = {}, porCodigo = {};
  (S.cadastro.diagramas || []).forEach(d => {
    const n = normalizar(d.nome);
    if (d.nome && (!porNome[n] || (manualDg(d) && !manualDg(porNome[n])))) porNome[n] = d;
    if (d.codigo && !porCodigo[d.codigo]) porCodigo[d.codigo] = d;
  });
  // apelidos: nome que veio escrito errado da base → diagrama certo (ex.: "Botanic" → "Botanique")
  Object.entries(S.cadastro.aliasDiagramas || {}).forEach(([err, certo]) => { const d = porNome[normalizar(certo)]; if (d && !porNome[err]) porNome[err] = d; });
  return { porNome, porCodigo };
}

function montarNd(k, sap, opcoes){
  const d = S.meses[k], o = opcoes || {}, grupos = new Set(S.gruposNd);
  const idx = indiceDiagramas(), linhas = [], painel = [], semDiagrama = new Set();
  const porCentro = {};
  (sap ? sap.linhas : []).forEach(l => {
    if (!grupos.has(grupoClasse(l.classe))) return;
    const c = porCentro[l.centro] || (porCentro[l.centro] = {});
    c[l.classe] = (c[l.classe] || 0) + l.valor;
  });
  // regra por classificação: centro sem % próprio usa o % da sua classificação (QAT, SSMA, PROJETOS CPL, OPERACIONAL)
  const valido = p => typeof p.porcentual === "number" && Math.abs(p.porcentual) > 1e-9;
  // (vale o primeiro centro sem item pontual: o % de um centro com pontuais não é a regra, ex.: URBARP3037)
  const regra = {};
  [false, true].forEach(aceitaPont => d.centros.forEach(c => {
    const cl = normalizar(c.classificacao);
    if (!cl || /^PONTUAL|DESCONSIDERAR/.test(cl) || regra[cl]) return;
    const ps = d.percentuais.filter(p => p.centro === c.centro && valido(p));
    if (ps.length && (aceitaPont || !ps.some(p => p.status === "pontual"))) regra[cl] = ps;
  }));
  const [ano2, mes2] = [k.slice(2, 4), +k.slice(5, 7)];
  const ref = ABREV[mes2 - 1].toLowerCase() + "/" + ano2;
  // nota de resquícios: itens pontuais não recebem; o % deles volta para as obras da regra (proporcional)
  const nomesPont = o.semPontuais ? new Set(itensPontuais(d).map(i => normalizar(i.nome))) : null;
  const ehPont = p => p.status === "pontual" || nomesPont.has(normalizar(p.projeto));
  const tiraPont = ps => {
    const t = ps.reduce((s, p) => s + p.porcentual, 0), r = ps.filter(p => !ehPont(p)), tr = r.reduce((s, p) => s + p.porcentual, 0);
    return Math.abs(tr) > 1e-9 ? r.map(p => Object.assign({}, p, { porcentual: p.porcentual / tr * t })) : [];
  };
  d.centros.forEach(c => {
    let perc = d.percentuais.filter(p => p.centro === c.centro && valido(p)), pelaRegra = false;
    if (nomesPont) perc = tiraPont(perc);
    // centro PONTUAL n sem % (ex.: na nota de resquícios os pontuais saem): usa a regra da classificação real (normalmente Operacional)
    const rc = regra[normalizar(c.classificacao)] || regra[regraDoCentro(c)];
    if (!perc.length && rc) { perc = rc; pelaRegra = true; if (nomesPont) perc = tiraPont(perc); }
    const classes = porCentro[c.centro] || {};
    const totalSap = Object.values(classes).reduce((s, v) => s + v, 0);
    let transf = 0, n = 0;
    if (perc.length) {
      const dc = idx.porCodigo[c.centro] || {}, info = (S.cadastro.centros || {})[c.centro] || {};
      const empDe = dc.empresa || info.empresa || "", divDe = dc.divisao || info.divisao || "";
      // classes a lançar: uma linha por classe, ou o grupo 3102 todo numa classe só (opção)
      let itens = Object.entries(classes);
      // nota de resquícios (02/12/2026): depreciação (3117) que já fecha em zero no centro fica de fora.
      // No SAP a saída da depreciação cai na 3117010006, não na 3117010000: lançar de novo não zera a classe e só gera milhões de movimento.
      if (o.semPontuais) {
        const dep = itens.filter(([cl]) => String(cl).startsWith("3117"));
        if (dep.length && Math.abs(dep.reduce((s, [, v]) => s + v, 0)) < 1) itens = itens.filter(([cl]) => !String(cl).startsWith("3117"));
      }
      if (o.juntar3102) {
        const g = itens.filter(([cl]) => grupoClasse(cl) === "3102").reduce((s, [, v]) => s + v, 0);
        itens = itens.filter(([cl]) => grupoClasse(cl) !== "3102");
        if (Math.abs(g) > 0.005) itens.push([o.classe3102 || "3102010022", g]);
      }
      itens.forEach(([classe, valor]) => {
        if (Math.abs(valor) < 0.005) return;
        perc.forEach(p => {
          const v = valor * p.porcentual;
          if (Math.abs(v) < 0.005) return;
          if (o.minimo && Math.abs(v) < o.minimo) return;
          transf += v;
          const ob = idx.porNome[normalizar(p.projeto)];
          if (!ob) semDiagrama.add(p.projeto);
          const ehOrdem = ob && normalizar(ob.op) === "ORDEM";
          const lado = { empresa: ob ? ob.empresa : "", divisao: ob ? ob.divisao : "", ordem: ehOrdem ? ob.codigo : "", diagrama: ob && !ehOrdem ? ob.codigo : "", op: ob && !ehOrdem ? ob.op : "" };
          const neg = v < 0;
          const de = neg ? { empresa: lado.empresa, divisao: lado.divisao, cc: "", ordem: lado.ordem, diagrama: lado.diagrama, op: lado.op }
                         : { empresa: empDe, divisao: divDe, cc: c.centro, ordem: "", diagrama: "", op: "" };
          const para = neg ? { empresa: empDe, divisao: divDe, cc: c.centro, ordem: "", diagrama: "", op: "" }
                           : { empresa: lado.empresa, divisao: lado.divisao, cc: "", ordem: lado.ordem, diagrama: lado.diagrama, op: lado.op };
          const pct = (p.porcentual * 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "%";
          const pre = o.prefixo || "Rateio";
          const texto = neg ? "Estorno " + pre.toLowerCase() + " " + ref + " " + p.projeto + " p/ " + c.centro + " (" + pct + ")"
                            : pre + " " + ref + " " + c.centro + " p/ " + p.projeto + " (" + pct + ")";
          linhas.push({ centro: c.centro, obra: p.projeto, negativo: neg, semDiagrama: !ob,
            valores: ["", "", Math.abs(v), "", "", "", classe, de.empresa, de.divisao, de.cc, de.ordem, de.diagrama, de.op,
              para.empresa, para.divisao, para.cc, para.ordem, para.diagrama, para.op, texto] });
          n++;
        });
      });
    }
    if (perc.length || Math.abs(totalSap) > 0.005)
      painel.push({ centro: c.centro, classificacao: c.classificacao, sap: totalSap, transf, linhas: n, temPerc: perc.length > 0, pelaRegra });
  });
  const { pontes, semPonte } = aplicarPonte(linhas, idx, ref, o.prefixo || "Rateio");
  return { linhas, painel, semDiagrama: [...semDiagrama], pontes, semPonte };
}

/* CENTRO PONTE (no lugar da nota de reclassificação):
   linha com a divisão do DE igual à do PARA (coluna W = VERDADEIRO) não pode ir na nota de débito.
   1) a linha passa a sair do centro ponte (outra divisão) em vez do centro original;
   2) entra uma linha por classe: centro original → ponte, com a soma dessas linhas.
   Valor sempre positivo: quando a soma é negativa, os lados trocam (ponte → centro). */
function aplicarPonte(linhas, idx, ref, pre){
  const info = cc => { const x = idx.porCodigo[cc] || {}, s = (S.cadastro.centros || {})[cc] || {}; return { empresa: x.empresa || s.empresa || "", divisao: x.divisao || s.divisao || "" }; };
  const soma = {}, resumo = {};
  let semPonte = 0;
  linhas.slice().forEach(l => {
    const v = l.valores;
    if (!v[8] || v[8] !== v[14]) return;
    const P = pontesNd().find(p => p !== l.centro && info(p).divisao && info(p).divisao !== v[8]);
    if (!P) { l.semPonte = true; semPonte++; return; }
    const ip = info(P);
    if (l.negativo) { v[13] = ip.empresa; v[14] = ip.divisao; v[15] = P; } else { v[7] = ip.empresa; v[8] = ip.divisao; v[9] = P; }
    v[19] = v[19].replace(l.centro, l.centro + " via " + P);
    l.ponte = P;
    const ch = l.centro + "|" + v[6] + "|" + P, sv = l.negativo ? -v[2] : v[2];
    soma[ch] = (soma[ch] || 0) + sv;
    const r = resumo[l.centro + "|" + P] || (resumo[l.centro + "|" + P] = { centro: l.centro, ponte: P, divisao: v[l.negativo ? 8 : 14], valor: 0, obras: {} });
    r.valor += sv; r.obras[l.obra] = (r.obras[l.obra] || 0) + sv;
  });
  Object.entries(soma).forEach(([ch, s]) => {
    if (Math.abs(s) < 0.005) return;
    const [X, classe, P] = ch.split("|"), ix = info(X), ip = info(P), pos = s > 0;
    const de = pos ? [ix.empresa, ix.divisao, X] : [ip.empresa, ip.divisao, P], para = pos ? [ip.empresa, ip.divisao, P] : [ix.empresa, ix.divisao, X];
    linhas.push({ centro: X, obra: "Centro ponte " + P, negativo: !pos, ponteLinha: P,
      valores: ["", "", Math.abs(s), "", "", "", classe, de[0], de[1], de[2], "", "", "", para[0], para[1], para[2], "", "", "",
        (pos ? pre + " " + ref + " " + X + " p/ " + P : "Estorno " + pre.toLowerCase() + " " + ref + " " + P + " p/ " + X) + " (ponte: divisão igual à da obra)"] });
  });
  return { pontes: Object.values(resumo).map(r => Object.assign(r, { obras: Object.entries(r.obras).map(([nome, valor]) => ({ nome, valor })) })), semPonte };
}

// texto para colar na Planilha ND (Excel em português: vírgula decimal, sem cabeçalho)
function ndParaColar(nd){
  return nd.linhas.map(l => l.valores.map((v, i) => i === 2 ? v.toFixed(2).replace(".", ",") : String(v == null ? "" : v)).join("\t")).join("\r\n");
}

async function desenharNd(){
  const k = S.mes, d = S.meses[k];
  const sap = await sapParaNota(k);
  if (!sap) return `<div class="alerta">Ainda não há lançamentos de ${nomeMes(k)} no banco. Importe a extração do SAP do mês pelo botão <b>Importar extração do SAP</b>, no topo.</div>`;
  const nd = montarNd(k, sap, S.optNd);
  S.ndAtual = nd;
  const guardada = ((await notaDoMes(k)) || { notas: {} }).notas[NOTA_FERRAMENTA];
  const tot = nd.painel.reduce((a, p) => ({ sap: a.sap + p.sap, transf: a.transf + p.transf }), { sap: 0, transf: 0 });
  const div = nd.painel.filter(p => Math.round(p.sap) !== Math.round(p.transf));
  let h = await barraForaRateio(d) + `<div class="cards cards--4"><div class="card"><small>Linhas da nota</small><b>${fmtR(nd.linhas.length)}</b><span>${fmtR(nd.linhas.filter(l => l.negativo).length)} com valor negativo (lado trocado)</span></div>
    <div class="card"><small>Custo no SAP</small><b>R$ ${fmtR(tot.sap, 2)}</b><span>classes ${esc(S.gruposNd.join(" e "))} · ${esc(sap.exportUsado || sap.arquivo || "")}</span></div>
    <div class="card"><small>Transferido na nota</small><b>R$ ${fmtR(tot.transf, 2)}</b><span>soma das linhas</span></div>
    <div class="card ${div.length ? "r" : ""}"><small>Conferência por centro</small><b>${div.length ? div.length + (div.length === 1 ? " centro com diferença" : " centros com diferença") : "Sem diferenças"}</b><span>${div.length ? "valor do SAP diferente do valor transferido" : "valor do SAP igual ao valor transferido em todos os centros"}</span></div></div>`;
  // resumos para os times (logo abaixo dos cartões, à vista): quanto tinha nos centros e quanto caiu em cada obra
  h += `<div class="resumos-faixa"><b>Exportar resumos de ${esc(nomeMes(k))}</b>
    <span class="resumo-it"><span>Analistas<small>todos os centros</small></span>${botoesExportar("resAnalistas", "⇩ Exportar", e => exportarResumo(k, nd, "analistas", e))}</span>
    <span class="resumo-it"><span>Projetos<small>PROJETOS CPL</small></span>${botoesExportar("resProjetos", "⇩ Exportar", e => exportarResumo(k, nd, "projetos", e))}</span>
    <span class="resumo-it"><span>AT e SSMA<small>QAT + SSMA</small></span>${botoesExportar("resAtSsma", "⇩ Exportar", e => exportarResumo(k, nd, "at-ssma", e))}</span></div>`;
  if (sap.provisoria) h += `<div class="alerta">Mês em aberto: a nota usa os lançamentos de ${nomeMes(k)} da extração mais recente (${esc(sap.arquivo)}). Ao fechar o mês, essa extração fica sendo a do fechamento.</div>`;
  if (nd.semDiagrama.length) h += `<div class="alerta"><b>Sem diagrama cadastrado</b> (essas linhas saem sem o lado PARA). Clique para cadastrar:<div class="chips">${nd.semDiagrama.map(n => `<button class="chip" data-novo-diag="${esc(n)}">+ ${esc(n)}</button>`).join("")}</div></div>`;
  h += blocoPontes(nd, guardada);
  // classes que entram na nota (padrão 3102 e 311; as outras ficam disponíveis)
  const cs = new Set(d.centros.map(c => c.centro)), gr = {};
  // TESTE 04/12/2026: o texto ao lado do grupo era só a descrição da 1ª linha lida (ex.: 3102 "assistência médica", 311 "impostos"),
  // parecendo o nome do grupo. Agora: nome do grupo + as classes de maior valor, com a descrição do SAP.
  const NOME_GRUPO = { "3102": "pessoal: salários, encargos e benefícios", "311": "classes 3110 a 3119", "310": "classes 3100 a 3109 (sem a 3102)", "312": "classes 3120 a 3129" };
  sap.linhas.forEach(l => { if (!cs.has(l.centro)) return; const g = grupoClasse(l.classe), x = gr[g] || (gr[g] = { n: 0, v: 0, cl: {} }); x.n++; x.v += l.valor;
    const d = String(l.descClasse || l.classe || "").trim(); x.cl[d] = (x.cl[d] || 0) + l.valor; });
  const maiores = x => Object.entries(x.cl).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 3).map(([d]) => d.toLowerCase().replace(/^./, c => c.toUpperCase())).join(", ") + (Object.keys(x.cl).length > 3 ? "…" : "");
  // 04/12/2026: o aviso "Além do padrão…" saiu: o Felipe confirmou que 310 e 312 marcados está correto.
  h += `<div class="grupos-nd"><b>Classes que entram na nota</b> <span class="muted">(padrão: 3102 e 311; marque outra se precisar)</span>` +
    `<div class="grupos-lista">` +
    Object.keys(gr).sort().map(g => `<label class="grupo ${S.gruposNd.includes(g) ? "on" : ""}" title="${esc(Object.keys(gr[g].cl).sort().join("\n"))}"><input type="checkbox" data-grupo="${esc(g)}" ${S.gruposNd.includes(g) ? "checked" : ""}> <b>${esc(g)}</b>${NOME_GRUPO[g] ? ` <span>${esc(NOME_GRUPO[g])}</span>` : ""} <span>${fmtR(gr[g].n)} lanç. · R$ ${fmtR(gr[g].v)}</span> <em class="muted">maiores: ${esc(maiores(gr[g]))}</em></label>`).join("") + `</div></div>`;
  h += ndCorpo(nd, { id: "nd", titulo: "Nota de débito de " + nomeMes(k), exportar: e => exportarNd(k, nd, e) });
  return h;
}

/* CENTROS: SUBIU OU DESCEU (02/12/2026)
   Custo de cada centro no SAP (mesmas classes da nota) neste mês × o mês anterior com custo.
   Devolve { kAnt, linhas:[{ centro, desc, classif, ant, atu, df, pct, quando }] } ordenado pela maior mudança, ou null sem mês anterior.
   Usado pela tela da Operação e (depois) pelos resumos dos analistas. */
async function variacaoCentros(k, nd){
  const ks = Object.keys(S.meses).sort().filter(m => m < k && !S.meses[m].semCusto), kAnt = ks[ks.length - 1];
  if (!kAnt) return null;
  let sapA = null; try { sapA = await sapParaNota(kAnt); } catch (e) { sapA = null; }
  if (!sapA) return { kAnt, semExtracao: true, linhas: [] };
  const A = {}, B = {}, info = {};
  montarNd(kAnt, sapA, S.optNd).painel.forEach(p => { A[p.centro] = p.sap; info[p.centro] = p.classificacao; });
  nd.painel.forEach(p => { B[p.centro] = p.sap; info[p.centro] = p.classificacao || info[p.centro]; });
  const dAtual = S.meses[k];
  const linhas = [...new Set(Object.keys(A).concat(Object.keys(B)))].map(cc => {
    const ant = A[cc] || 0, atu = B[cc] || 0, df = atu - ant;
    return { centro: cc, desc: nomeCentro(dAtual, cc), classif: info[cc] || "", ant, atu, df, pct: Math.abs(ant) >= 0.005 ? df / ant : null,
      quando: Math.abs(ant) < 0.005 && Math.abs(atu) < 0.005 ? "zero" : Math.abs(ant) < 0.005 ? "novo" : Math.abs(atu) < 0.005 ? "zerou" : Math.abs(df) < 0.5 ? "igual" : df > 0 ? "subiu" : "desceu" };
  }).filter(x => x.quando !== "zero").sort((a, b) => Math.abs(b.df) - Math.abs(a.df));
  return { kAnt, linhas };
}

async function blocoCentrosVariacao(k, nd){
  const v = await variacaoCentros(k, nd);
  if (!v) return "";
  const cab = `<div class="bloco"><div class="bloco__cab"><h2>Centros: subiu ou desceu</h2>`;
  if (v.semExtracao) return cab + `<span class="muted">sem extração do SAP de ${esc(nomeMes(v.kAnt))} para comparar</span></div></div>`;
  const L = v.linhas, sobe = L.filter(x => x.df >= 0.5).reduce((s, x) => s + x.df, 0), desce = L.filter(x => x.df <= -0.5).reduce((s, x) => s + x.df, 0);
  const totAnt = L.reduce((s, x) => s + x.ant, 0), totAtu = L.reduce((s, x) => s + x.atu, 0), liq = totAtu - totAnt;
  const todas = S.verTodas === "cc", mostrar = todas ? L : L.slice(0, 12), maior = Math.max(1, ...L.map(x => Math.abs(x.df)));
  const fmtP = p => p == null ? "—" : (p > 0 ? "+" : "") + (p * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%";
  const sinal = x => (x.df > 0 ? "+" : x.df < 0 ? "−" : "") + "R$ " + fmtR(Math.abs(x.df), 2);
  return cab + `<span class="muted">${esc(nomeMes(k))} comparado com ${esc(nomeMes(v.kAnt))} · custo no SAP, mesmas classes da nota</span></div><div class="bloco__corpo">
    <div class="cards cards--3 cards--mini"><div class="card"><small>Total em ${esc(nomeMes(v.kAnt))}</small><b>R$ ${fmtR(totAnt, 2)}</b><span>custo de todos os centros</span></div>
      <div class="card"><small>Total em ${esc(nomeMes(k))}</small><b>R$ ${fmtR(totAtu, 2)}</b><span>custo de todos os centros</span></div>
      <div class="card ${liq > 0.5 ? "r" : liq < -0.5 ? "ok" : ""}"><small>Diferença entre os meses</small><b>${liq > 0.5 ? "▲ +" : liq < -0.5 ? "▼ −" : ""}R$ ${fmtR(Math.abs(liq), 2)}</b><span>${fmtR(L.filter(x => x.df >= 0.5).length)} centros subiram (+R$ ${fmtR(sobe, 2)}) · ${fmtR(L.filter(x => x.df <= -0.5).length)} desceram (−R$ ${fmtR(Math.abs(desce), 2)})</span></div></div>
    <p class="explica">A diferença entre os meses é a soma de tudo: o que subiu menos o que desceu. Vermelho = o custo do centro aumentou; verde = diminuiu. Ordenado pela maior mudança.</p>` +
    mostrar.map(x => `<div class="var-cc var-cc--${x.df >= 0.5 ? "sobe" : x.df <= -0.5 ? "desce" : "igual"}"><span class="nm umalinha" title="${esc(x.desc)}"><b>${esc(x.centro)}</b> ${esc(x.desc)}<em>${esc(x.classif)}</em></span>
      <span class="de-para">R$ ${fmtR(x.ant, 2)} → R$ ${fmtR(x.atu, 2)}</span><span class="bv"><i style="width:${Math.abs(x.df) / maior * 100}%"></i></span>
      <b>${x.df >= 0.5 ? "▲" : x.df <= -0.5 ? "▼" : "•"} ${sinal(x)}</b><span class="pc">${x.quando === "novo" ? "novo no mês" : x.quando === "zerou" ? "zerou" : fmtP(x.pct)}</span></div>`).join("") +
    (L.length > 12 ? `<button class="chip" data-filtro-obras="cc">${todas ? "Mostrar só as 12 maiores mudanças" : "Ver todos (" + L.length + ")"}</button>` : "") + `</div></div>`;
}

/* registro do centro ponte: o que foi desviado neste mês (e o que ficou gravado na nota exportada) */
function blocoPontes(nd, guardada){
  const lista = nd.pontes || [], gr = guardada && guardada.pontes;
  let h = `<div class="bloco"><div class="bloco__cab"><h2>Centro ponte</h2><span class="muted">${lista.length ? "linhas com a mesma divisão no DE e no PARA passaram pelo ponte (no lugar da nota de reclassificação)" : "nenhuma linha com a mesma divisão no DE e no PARA neste mês"}</span><span class="esp"></span>
    <button class="bt" id="btnPontes">Centros ponte: ${esc(pontesNd().join(", "))}</button></div>`;
  if (!lista.length && !nd.semPonte) return h + `</div>`;
  h += `<div class="bloco__corpo">`;
  if (nd.semPonte) h += `<div class="alerta alerta--r">${nd.semPonte} linhas com a mesma divisão e sem centro ponte de outra divisão. Inclua outro centro ponte.</div>`;
  h += `<div class="lista-diag conf-centros">` + lista.map(p => `<details class="dg ponte"><summary><b>${esc(p.centro)} → ${esc(p.ponte)} · R$ ${fmtR(Math.abs(p.valor), 2)}</b>
      <small>divisão ${esc(p.divisao)} · ${p.obras.length} obras${p.valor < 0 ? " · estorno (lados trocados)" : ""}</small></summary>` +
    p.obras.sort((a, b) => Math.abs(b.valor) - Math.abs(a.valor)).map(o => `<div class="it-pont"><span title="${esc(o.nome)}">${esc(o.nome)}</span><b>R$ ${fmtR(Math.abs(o.valor), 2)}</b></div>`).join("") + `</details>`).join("") + `</div>`;
  if (gr) h += `<p class="muted">Gravado na nota exportada em ${esc(new Date(guardada.em).toLocaleString("pt-BR"))}: ${gr.length ? gr.map(p => esc(p.centro) + " → " + esc(p.ponte) + " R$ " + fmtR(Math.abs(p.valor), 2)).join(" · ") : "sem centro ponte"}.
    <button class="chip" data-apagar-nota="${guardada.tipo === "Nota de resquícios" ? "res" : "mes"}" title="Era só teste? Remove esta nota do histórico do banco.">Apagar do banco (era teste)</button></p>`;
  return h + `</div></div>`;
}
/* corpo da nota sem tabelão: centros em cartões; clique no centro mostra para quais obras vai
   (uma linha por obra, classes somadas). Sem centro escolhido: as obras que mais recebem na nota.
   As linhas completas (DE/PARA, classe a classe) ficam no Excel exportado. */
function ndCorpo(nd, opc){
  const comValor = nd.painel.filter(p => Math.abs(p.sap) >= 0.005 || Math.abs(p.transf) >= 0.005), zerados = nd.painel.filter(p => !comValor.includes(p));
  const nomeC = cc => ((S.cadastro.centros || {})[cc] || {}).descricao || "";
  let h = `<div class="bloco"><div class="bloco__cab"><h2>${esc(opc.titulo)}</h2><span class="muted">Grupo 3102 vai na classe 3102010022</span><span class="esp"></span>
      <label class="chk"><input type="checkbox" id="optMinimo" ${S.optNd.minimo ? "checked" : ""}> Excluir linhas abaixo de R$ 10</label>
      <button class="bt" id="btnModeloNd" title="Escolha uma Planilha ND do Planejamento e Controle (ex.: 7281441). Ela fica guardada no banco como modelo.">${S.temModeloNd ? "Trocar modelo" : "Escolher modelo da Planilha ND"}</button>
      ${botoesExportar(opc.id, "Exportar Excel da nota", opc.exportar, !S.temModeloNd)}</div><div class="bloco__corpo">
    <p class="explica">Clique no centro para ver para quais obras o custo dele vai. As linhas completas (DE/PARA, classe a classe) saem no Excel.</p>
    <div class="lista-diag conf-centros">` + comValor.map(p => {
      const ok = Math.round(p.sap) === Math.round(p.transf), st = ok ? "ok" : !p.temPerc ? "w" : "r";
      return `<button class="dg conf conf--${st} ${S.ndCentro === p.centro ? "on" : ""}" data-ndcentro="${esc(p.centro)}"><span class="etq">${ok ? "Confere" : !p.temPerc ? "Sem %" : "Diferença R$ " + fmtR(p.transf - p.sap, 2)}</span>
        <b>${esc(p.centro)} · R$ ${fmtR(p.sap, 2)}</b><small class="umalinha" title="${esc(nomeC(p.centro))}">${esc(nomeC(p.centro)) || "&nbsp;"}</small>
        <small>${esc(p.classificacao)}${p.pelaRegra ? " · % da regra" : ""} · ${fmtR(p.linhas)} linhas</small></button>`; }).join("") + `</div>` +
    (zerados.length ? `<details class="fora"><summary>Centros sem custo no mês (${zerados.length})</summary><div class="chips">${zerados.map(p => `<span class="chip chip--off">${esc(p.centro)}</span>`).join("")}</div></details>` : "") + `</div></div>`;
  // para onde vai: do centro escolhido ou da nota toda
  const ls = nd.linhas.filter(l => !l.ponteLinha && (!S.ndCentro || l.centro === S.ndCentro)), ob = {};
  ls.forEach(l => { const v = l.valores, o = ob[l.obra] || (ob[l.obra] = { v: 0, n: 0, dg: l.negativo ? v.slice(10, 13) : v.slice(16, 19), emp: l.negativo ? v.slice(7, 9) : v.slice(13, 15), sem: l.semDiagrama });
    o.v += l.negativo ? -v[2] : v[2]; o.n++; });
  const obras = Object.entries(ob).sort((a, b) => Math.abs(b[1].v) - Math.abs(a[1].v)), maior = Math.max(1, ...obras.map(([, o]) => Math.abs(o.v)));
  const todas = S.verTodas === "nd", mostrar = todas ? obras : obras.slice(0, 15);
  h += `<div class="bloco"><div class="bloco__cab"><h2>${S.ndCentro ? "Para onde vai o custo de " + esc(S.ndCentro) + ' <a href="#" id="ndTodos">ver a nota toda</a>' : "Obras que mais recebem na nota"}</h2><span class="muted">${obras.length} obras · ${fmtR(ls.length)} linhas</span></div><div class="bloco__corpo">` +
    mostrar.map(([nome, o]) => { const dg = o.dg.filter(Boolean);
      return `<div class="barra-obra barra-obra--nd"><span class="nm umalinha" title="${esc(nome)}">${esc(nome)}</span>
        <span class="dgi umalinha">${o.sem ? '<span class="fa fa--r">sem diagrama</span>' : esc(dg.join(" · ")) + " · " + esc(o.emp.filter(Boolean).join("/"))}</span>
        <span class="bv"><i style="width:${Math.abs(o.v) / maior * 100}%"></i></span><b>R$ ${fmtR(o.v, 2)}</b></div>`; }).join("") +
    (obras.length > 15 ? `<button class="chip" data-filtro-obras="nd">${todas ? "Mostrar só as 15 maiores" : "Ver todas (" + obras.length + ")"}</button>` : "") + `</div></div>`;
  return h;
}

function ligarNd(){
  const m = $("optMinimo");
  if (m) m.onchange = () => { S.optNd.minimo = m.checked ? 10 : 0; desenhar(); };
  document.querySelectorAll("[data-ndcentro]").forEach(b => b.onclick = () => { S.ndCentro = S.ndCentro === b.dataset.ndcentro ? "" : b.dataset.ndcentro; desenhar(); });
  const t = $("ndTodos"); if (t) t.onclick = e => { e.preventDefault(); S.ndCentro = ""; desenhar(); };
  const bm = $("btnModeloNd"); if (bm) bm.onclick = () => $("arqModeloNd").click();
  const bp = $("btnPontes"); if (bp) bp.onclick = editarPontes;
  document.querySelectorAll("[data-grupo]").forEach(cb => cb.onchange = async () => {
    const g = cb.dataset.grupo;
    S.gruposNd = cb.checked ? [...new Set(S.gruposNd.concat(g))] : S.gruposNd.filter(x => x !== g);
    try {
      await salvarCadastro();
      // as classes mudam o custo dos centros: recalcula os meses em aberto (Calculadora acompanha a nota)
      const abertos = Object.keys(S.meses).filter(k => aberto(S.meses[k]));
      for (const k of abertos) await recalcularMes(k, !S.meses[k].novo);
      mensagem("ok", "Classes da nota: " + S.gruposNd.join(", ") + ". " + (abertos.length ? "Meses em aberto recalculados (" + abertos.map(nomeMes).join(", ") + ")." : ""));
    } catch (e) { mensagem("erro", "Não foi possível guardar a escolha: " + e.message); }
    desenhar();
  });
}
