/* =====================================================================
   RATEIO BACKOFFICE — Calculadora: extração do SAP e análise de resquícios
   - Extração do fechamento: a usada no mês (banco: sap\aaaa-mm.json)
   - Extração mais recente: a última importada (banco: sap\atual.json)
   - Resquício: linhas lançadas depois do fechamento, fora a nota de débito
   ===================================================================== */
const chaveLinha = l => l.centro + "|" + l.classe + "|" + Math.round(l.valor * 100) + "|" + (l.entrada || "");

function linhasNovas(foto, atual, k){
  const per = +k.slice(5, 7), ano = +k.slice(0, 4), grupos = new Set(S.gruposNd);
  const conta = new Map();
  (foto ? foto.linhas : []).forEach(l => { if (grupos.has(grupoClasse(l.classe))) conta.set(chaveLinha(l), (conta.get(chaveLinha(l)) || 0) + 1); });
  const novas = [], doMes = [];
  atual.linhas.forEach(l => {
    if (l.periodo !== per || (l.exercicio && l.exercicio !== ano) || !grupos.has(grupoClasse(l.classe))) return;
    doMes.push(l);
    const c = chaveLinha(l), n = conta.get(c) || 0;
    if (n > 0) conta.set(c, n - 1); else novas.push(l);
  });
  return { novas, doMes };
}

/* ANÁLISE DE RESQUÍCIOS (Calculadora): para cada mês, compara a extração do
   fechamento com a extração mais recente. Linhas novas = lançadas depois
   do fechamento. As linhas da própria nota de débito ("Reclassificação …
   para ---->", "Rateio …", "Estorno rateio …") são separadas: não são
   resquício. Resquício = o resto das linhas novas. */
// texto da ND lançada pela controladoria: "ADM->UB08->E685->VIAGENS HOSPEDAGENS->URBACP3089" (vai para a empresa da obra).
// "ADM->UB08->0001->…" (empresa 0001, positivo) NÃO é a nossa nota: é o rateio da corporação entrando no centro = custo.
const ehLinhaDaNota = l => /RECLASSIFICA|^(ESTORNO )?(RATEIO|RESIQUIO|RESQUICIO) |^[A-Z]{2,6} ?-> ?[A-Z0-9]{3,5} ?-> ?[A-Z]{1,2}\d/.test(normalizar(l.texto));
// saldo de um mês nos centros (extração mais recente) — a mesma conta da Análise de resquícios
// saldo acumulado de janeiro até o mês k (um mês sozinho engana: a nota de resquícios lançada nele tira a sobra dos anteriores)
function saldoAteMes(atual, k){
  const ano = +k.slice(0, 4), p = +k.slice(5, 7), grupos = new Set(S.gruposNd), cs = {};
  atual.linhas.forEach(l => { if (l.periodo >= 1 && l.periodo <= p && (!l.exercicio || l.exercicio === ano) && grupos.has(grupoClasse(l.classe))) cs[l.centro] = (cs[l.centro] || 0) + l.valor; });
  return Object.values(cs).filter(v => Math.abs(v) >= 1).reduce((s, v) => s + v, 0);
}
// saldo de cada centro de janeiro até o mês k, na extração mais recente: o que ficou de custo no centro
function saldoPorCentro(atual, k){
  const ano = +k.slice(0, 4), p = +k.slice(5, 7), grupos = new Set(S.gruposNd), cs = {};
  atual.linhas.forEach(l => { if (l.periodo >= 1 && l.periodo <= p && (!l.exercicio || l.exercicio === ano) && grupos.has(grupoClasse(l.classe))) cs[l.centro] = (cs[l.centro] || 0) + l.valor; });
  return cs;
}
const ordemExport = nome => { const d = dataDoExport(nome); return d ? d.ordem : ""; };

/* NOTA DE RESQUÍCIOS JÁ FEITA: a nota de resquícios feita no mês m cobre o saldo dos períodos < m.
   Para o mês k, vale a primeira feita em m ≥ k (cobre os períodos < k). Procura no banco:
   arquivo com "Resquicios" no nome em notas\m.json (nota real carregada) ou notas\m-resiquios.json (exportada pela ferramenta).
   Em 2026 a única foi a de setembro (corrigiu jan–ago). */
async function notaResquiciosFeita(k){
  const ano = k.slice(0, 4), ks = Object.keys(S.meses).filter(m => m.slice(0, 4) === ano && m >= k).sort();
  for (const m of ks) {
    const n = await notaDoMes(m), ent = n ? Object.entries(n.notas).find(([nm]) => /RESQU|RESIQU/.test(normalizar(nm))) : null;
    let x = ent ? Object.assign({ arquivo: ent[0] }, ent[1]) : null;
    if (!x) { let g = null; try { g = await lerJson(await subdir(await dirBanco(false), "notas", false), m + "-resiquios.json"); } catch (e) {} if (g) x = Object.assign({ arquivo: "exportada pela ferramenta", daFerramenta: true }, g); }
    if (x) return { mes: m, arquivo: x.arquivo, em: x.em, daFerramenta: !!x.daFerramenta, valores: x.valores || null, pontes: x.pontes || null, porCentro: x.porCentro || {}, valor: -Object.values(x.porCentro || {}).reduce((s, v) => s + v, 0) };
  }
  return null;
}
const textoFeita = f => "Nota de resquícios feita em " + nomeMes(f.mes) + " · R$ " + fmtR(f.valor, 2) + (f.em ? " · " + new Date(f.em).toLocaleDateString("pt-BR") : "");
// formato curto para o mapa: 2,3 mil · -140 mil · 85
const fmtCurto = v => Math.abs(v) >= 1000 ? fmtR(v / 1000, Math.abs(v) < 10000 ? 1 : 0) + " mil" : fmtR(v, 0);

/* RESQUÍCIOS (como o Felipe faz): na extração mais recente, tudo o que ficou de saldo nos centros
   nos meses ANTERIORES ao mês em construção é resquício (centro zerado = sem resquício).
   Visual: total → de qual mês veio (barras) → quais centros (cartões) → lançamentos depois do fechamento. */
async function desenharResiquiosMes(){
  const k = S.mes, ano = +k.slice(0, 4), mAt = +k.slice(5, 7), atual = await sapAtual(), d = S.meses[k];
  if (!atual) return `<div class="alerta">Importe a extração do SAP mais recente em <b>Extração do SAP</b>.</div>`;
  if (d.semCusto) return `<div class="cards cards--3"><div class="card"><small>Resquícios para a nota de ${nomeMes(k)}</small><b>R$ 0,00</b><span>${nomeMes(k)} ainda não tem extração do SAP</span></div></div>
    <p class="explica">Os resquícios de ${nomeMes(k)} aparecem quando entrar a extração do SAP de ${nomeMes(k)}.</p>`;
  const grupos = new Set(S.gruposNd), meses = {};
  atual.linhas.forEach(l => {
    if ((l.exercicio && l.exercicio !== ano) || !(l.periodo >= 1 && l.periodo < mAt) || !grupos.has(grupoClasse(l.classe))) return;
    const m = meses[l.periodo] || (meses[l.periodo] = {});
    m[l.centro] = (m[l.centro] || 0) + l.valor;
  });
  const lista = Object.entries(meses).map(([p, cs]) => {
    const c = Object.entries(cs).filter(([, v]) => Math.abs(v) >= 1).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
    return { p: +p, c, total: c.reduce((s, [, v]) => s + v, 0) };
  }).filter(m => m.c.length).sort((a, b) => a.p - b.p);
  const total = lista.reduce((s, m) => s + m.total, 0), maior = Math.max(1, ...lista.map(m => Math.abs(m.total)));
  const centros = new Set(lista.flatMap(m => m.c.map(([cc]) => cc)));
  const nomeC = cc => ((S.cadastro.centros || {})[cc] || {}).descricao || (d.centros.find(x => x.centro === cc) || {}).denominacao || "";
  const feita = await notaResquiciosFeita(k);
  let h = (feita ? `<div class="conf-resumo ok"><b>Resquícios tratados</b><span>${esc(textoFeita(feita))} (${esc(feita.arquivo)}). Ela zerou o saldo de janeiro a ${MESES_LONGO[+feita.mes.slice(5, 7) - 2] ? MESES_LONGO[+feita.mes.slice(5, 7) - 2].toLowerCase() : "—"}; não há nova nota de resquícios para ${nomeMes(k)}.</span></div>` : "") +
    `<div class="cards cards--3"><div class="card ${!feita && Math.abs(total) >= 1 ? "w" : ""}"><small>${feita ? "Saldo antes da nota de resquícios" : "Resquícios para a nota de " + nomeMes(k)}</small><b>R$ ${fmtR(total, 2)}</b><span>${feita ? "tratado na nota de " + nomeMes(feita.mes) : "saldo que ficou nos centros nos meses anteriores"}</span></div>
    <div class="card"><small>De onde vieram</small><b>${lista.length} ${lista.length === 1 ? "mês" : "meses"} · ${centros.size} centros</b><span>${lista.map(m => MESES[m.p - 1]).join(", ") || "nenhum"}</span></div>
    <div class="card"><small>Extração usada</small><b>${esc(atual.data)}</b><span>a mais recente</span></div></div>
    <div class="seg-vista">${[["centro", "Por centro de custo"], ["mapa", "Mapa centro × mês"]].map(([v, t]) => `<button class="${(S.resVista || "centro") === v ? "on" : ""}" data-resvista="${v}">${t}</button>`).join("")}</div>`;
  if ((S.resVista || "centro") === "mapa") return h + blocoMapa(k, atual, d, nomeC, feita);
  return h + await blocoResqCentro(k, atual, d, nomeC, feita);
}
// botão "Montar nota de resquícios", ou o aviso de que ela já foi feita
const botaoMontarRes = feita => feita ? `<span class="chip chip--off" title="${esc(feita.arquivo)}">✓ ${esc(textoFeita(feita))}</span>` : `<button class="bt bt--forte" data-ir="op" data-ir-aba="notares">Montar nota de resquícios</button>`;

/* MAPA CENTRO × MÊS: o saldo de cada centro em cada mês (custo − notas, extração mais recente), como a tabela
   dinâmica que o Felipe fazia. Cor: verde = zerado, laranja = sobrou custo, azul = saiu a mais. A nota de resquícios
   cai no mês em que foi feita (ex.: set negativo zera jan–ago); a coluna Saldo é o que sobra de verdade. */
function blocoMapa(k, atual, d, nomeC, feita){
  const ano = +k.slice(0, 4), mAt = +k.slice(5, 7), grupos = new Set(S.gruposNd), C = {}, ps = [];
  for (let p = 1; p < mAt; p++) ps.push(p);
  atual.linhas.forEach(l => {
    if ((l.exercicio && l.exercicio !== ano) || !(l.periodo >= 1 && l.periodo < mAt) || !grupos.has(grupoClasse(l.classe))) return;
    const c = C[l.centro] || (C[l.centro] = { v: {}, custo: {}, nota: {}, ls: {} });
    c.v[l.periodo] = (c.v[l.periodo] || 0) + l.valor;
    if (ehDaNota(l)) c.nota[l.periodo] = (c.nota[l.periodo] || 0) + l.valor; else c.custo[l.periodo] = (c.custo[l.periodo] || 0) + l.valor;
    (c.ls[l.periodo] || (c.ls[l.periodo] = [])).push(l);
  });
  const tot = c => ps.reduce((s, p) => s + (c.v[p] || 0), 0);
  let lista = Object.entries(C).sort((a, b) => Math.abs(tot(b[1])) - Math.abs(tot(a[1])));
  const comSaldo = lista.filter(([, c]) => Math.abs(tot(c)) >= 1).length;
  if (!S.mapaTodos) lista = lista.filter(([, c]) => Math.abs(tot(c)) >= 1);
  const maior = Math.max(1, ...Object.values(C).flatMap(c => ps.map(p => Math.abs(c.v[p] || 0))));
  const pRes = feita ? +feita.mes.slice(5, 7) : 0;
  const cel = (v, ativo, chave) => { const z = Math.abs(v || 0) < 1, a = Math.min(1, 0.18 + Math.abs(v || 0) / maior * 0.82);
    return `<button class="mp-c ${z ? "z" : v > 0 ? "p" : "n"} ${ativo ? "on" : ""}" ${chave ? `data-mapa="${chave}"` : ""} style="${z ? "" : `--a:${a.toFixed(2)}`}" title="R$ ${fmtR(v || 0, 2)}">${z ? "·" : fmtCurto(v)}</button>`; };
  const totMes = p => lista.reduce((s, [, c]) => s + (c.v[p] || 0), 0), totGeral = lista.reduce((s, [, c]) => s + tot(c), 0);
  let h = `<div class="bloco"><div class="bloco__cab"><h2>Mapa centro × mês</h2><span class="muted">Saldo de cada centro em cada mês (custo − notas). Clique na célula para ver as linhas.</span><span class="esp"></span>
      <label class="mp-op"><input type="checkbox" id="mapaTodos" ${S.mapaTodos ? "checked" : ""}> Mostrar os ${Object.keys(C).length - comSaldo} centros zerados</label>
      ${botoesExportar("expMapa", "Exportar", e => exportarMapa(k, ps, C, nomeC, e))}${botaoMontarRes(feita)}</div><div class="bloco__corpo">
    <div class="mp-leg"><span><i class="z"></i>zerado</span><span><i class="p"></i>sobrou custo</span><span><i class="n"></i>saiu a mais (nota)</span>${pRes && pRes < mAt ? `<span>▼ ${MESES[pRes - 1]} = mês da nota de resquícios (negativo = o que ela zerou)</span>` : ""}</div>
    <div class="mp" style="--n:${ps.length}"><div class="mp-l mp-cab"><span>Centro</span>${ps.map(p => `<span class="${p === pRes ? "res" : ""}">${p === pRes ? "▼ " : ""}${MESES[p - 1]}</span>`).join("")}<span>Saldo</span></div>` +
    lista.map(([cc, c]) => `<div class="mp-l"><span class="mp-cc" title="${esc(nomeC(cc))}"><b>${esc(cc)}</b><small class="umalinha">${esc(nomeC(cc))}</small></span>${ps.map(p => cel(c.v[p], S.mapaSel === cc + "|" + p, cc + "|" + p)).join("")}<b class="mp-t ${Math.abs(tot(c)) < 1 ? "z" : ""}">R$ ${fmtR(tot(c), 2)}</b></div>`).join("") +
    `<div class="mp-l mp-tot"><span>Total</span>${ps.map(p => `<span>${fmtCurto(totMes(p))}</span>`).join("")}<b>R$ ${fmtR(totGeral, 2)}</b></div></div>`;
  if (!lista.length) h += `<p class="muted">Todos os centros fecham em zero.</p>`;
  const [sc, sp] = String(S.mapaSel || "").split("|");
  if (sc && C[sc] && C[sc].ls[+sp]) {
    const c = C[sc], p = +sp, m = { custo: c.custo[p] || 0, nota: c.nota[p] || 0, sobra: c.v[p] || 0, ls: c.ls[p] };
    h += `<div class="res-linhas res-cc"><b>${esc(sc)} — ${MESES_LONGO[p - 1]}</b>${linhasDoMesCentro(m)}</div>`;
  }
  return h + `</div></div>`;
}
async function exportarMapa(k, ps, C, nomeC, email){
  const r2 = v => Math.round((v || 0) * 100) / 100, tot = c => ps.reduce((s, p) => s + (c.v[p] || 0), 0);
  const ls = Object.entries(C).sort((a, b) => Math.abs(tot(b[1])) - Math.abs(tot(a[1])));
  const grade = [["Centro", "Descrição"].concat(ps.map(p => MESES[p - 1]), ["Saldo"])].concat(
    ls.map(([cc, c]) => [cc, nomeC(cc)].concat(ps.map(p => r2(c.v[p])), [r2(tot(c))])),
    [["Total", ""].concat(ps.map(p => r2(ls.reduce((s, [, c]) => s + (c.v[p] || 0), 0))), [r2(ls.reduce((s, [, c]) => s + tot(c), 0))])]);
  const lanc = [CAB_EXT].concat(ls.flatMap(([, c]) => ps.flatMap(p => (c.ls[p] || []).map(linhaExt))));
  await entregar(await xlsxSimples("Mapa centro x mês", grade, [{ nome: "Lançamentos", linhas: lanc }]), "Mapa de resquícios - " + nomeMes(k) + ".xlsx", email);
}

/* RESQUÍCIO POR CENTRO: a conta de cada centro mês a mês (extração mais recente) até o saldo final,
   que deveria ser zero. Em cada mês: custo que entrou · notas lançadas no SAP (a ND do mês e a de
   resquícios caem no período do mês fechado) · o que as notas do banco previam tirar do centro.
   Saldo final = custo novo (entrou depois das notas) + diferença entre nota prevista e lançada. */
async function blocoResqCentro(k, atual, d, nomeC, feita){
  const ano = +k.slice(0, 4), mAt = +k.slice(5, 7), grupos = new Set(S.gruposNd), C = {};
  const mm = (cc, p) => { const c = C[cc] || (C[cc] = {}); return c[p] || (c[p] = { custo: 0, nota: 0, prevMes: null, prevRes: null, ls: [] }); };
  atual.linhas.forEach(l => {
    if ((l.exercicio && l.exercicio !== ano) || !(l.periodo >= 1 && l.periodo < mAt) || !grupos.has(grupoClasse(l.classe))) return;
    const x = mm(l.centro, l.periodo); if (ehDaNota(l)) x.nota += l.valor; else x.custo += l.valor;
    if (l.centro === S.resCentro) x.ls.push(l);
  });
  // último mês fechado com extração do fechamento: no fechamento dele a nota do mês + a de resquícios zeraram tudo.
  // O que entrou no SAP depois dessa extração (em qualquer período até ele) é o que explica o resquício de hoje.
  let L = 0, foto = null;
  for (let p = mAt - 1; p >= 1 && !foto; p--) { const f = await sapDoMes(chaveMes(ano, p)); if (f && f.linhas && f.linhas.length) { foto = f; L = p; } }
  const dep = {};   // centro → { v, ls }
  if (foto) for (let p = 1; p <= L; p++) {
    if (!foto.linhas.some(l => l.periodo === p)) continue;   // a extração do fechamento não tem esse período: não dá para comparar
    linhasNovas(foto, atual, chaveMes(ano, p)).novas.filter(l => !ehDaNota(l)).forEach(l => { const x = dep[l.centro] || (dep[l.centro] = { v: 0, ls: [] }); x.v += l.valor; x.ls.push(l); });
  }
  // classe que nenhuma nota do ano tocou (ex.: 3109, 3121, 3126 marcadas depois na Operação): o custo dela nunca foi rateado,
  // então todo ele fica de resquício — não é erro da nota. Compara pelos 4 primeiros dígitos (3102 ≠ 3109).
  const cl4 = c => String(c || "").slice(0, 4), comNota = new Set(), jaDep = new Set(Object.values(dep).flatMap(x => x.ls));
  atual.linhas.forEach(l => { if ((!l.exercicio || l.exercicio === ano) && l.periodo >= 1 && l.periodo < mAt && ehDaNota(l)) comNota.add(cl4(l.classe)); });
  const nova = {};   // centro → { v, ls }
  atual.linhas.forEach(l => {
    if ((l.exercicio && l.exercicio !== ano) || !(l.periodo >= 1 && l.periodo < mAt) || !grupos.has(grupoClasse(l.classe))) return;
    if (ehDaNota(l) || jaDep.has(l) || comNota.has(cl4(l.classe))) return;
    const x = nova[l.centro] || (nova[l.centro] = { v: 0, ls: [] }); x.v += l.valor; x.ls.push(l);
  });
  // ONDE a nota não zerou (02/12/2026): por classe (a 3102 junta), custo × nota, já sem o que tem explicação (entrou depois / classe nova)
  const grpKey = cl => grupoClasse(cl) === "3102" ? "3102" : String(cl);
  const nomeCl = (g, l) => { const s = g === "3102" ? "Salários, encargos e benefícios" : String(l.descClasse || "").trim().toLowerCase().replace(/^./, x => x.toUpperCase()) || g; return g === "3102" ? s : s + " (" + g + ")"; };
  const CL = {};   // centro → classe → { nome, custo, nota }
  atual.linhas.forEach(l => {
    if ((l.exercicio && l.exercicio !== ano) || !(l.periodo >= 1 && l.periodo < mAt) || !grupos.has(grupoClasse(l.classe))) return;
    const g = grpKey(l.classe), cc = CL[l.centro] || (CL[l.centro] = {}), x = cc[g] || (cc[g] = { nome: nomeCl(g, l), custo: 0, nota: 0, ls: [] });
    if (ehDaNota(l)) x.nota += l.valor; else x.custo += l.valor;
    x.ls.push(l);
  });
  [dep, nova].forEach(m => Object.entries(m).forEach(([cc, o]) => o.ls.forEach(l => { const x = (CL[cc] || {})[grpKey(l.classe)]; if (x) x.custo -= l.valor; })));
  // o que a ferramenta PLANEJOU lançar no último mês fechado (nota do mês + nota de resquícios) × o que o SAP recebeu: linha que a nota da ferramenta não tem
  let plan = null;
  if (foto && L) {
    try {
      const kL = chaveMes(ano, L), nL = await notaDoMes(kL), P = {};
      const soma = vs => (vs || []).forEach(v => [[9, -1], [15, 1]].forEach(([i, s]) => { if (v[i]) { const ch = v[i] + "|" + grpKey(v[6]); P[ch] = (P[ch] || 0) + s * (+v[2] || 0); } }));
      let temRes = false;
      if (nL) Object.entries(nL.notas).filter(([nm], i, t) => nm !== NOTA_FERRAMENTA || t.length === 1).forEach(([nm, x]) => { if (/RESQU|RESIQU/.test(normalizar(nm))) temRes = true; soma(x.valores); });
      if (!temRes) { let rq = null; try { rq = await lerJson(await subdir(await dirBanco(false), "notas", false), kL + "-resiquios.json"); } catch (e) {} if (rq) soma(rq.valores); }
      if (Object.keys(P).length) { plan = { P, S: {} };
        atual.linhas.forEach(l => { if (l.periodo === L && (!l.exercicio || l.exercicio === ano) && grupos.has(grupoClasse(l.classe)) && ehDaNota(l)) { const ch = l.centro + "|" + grpKey(l.classe); plan.S[ch] = (plan.S[ch] || 0) + l.valor; } }); }
    } catch (e) { plan = null; }
  }
  const causasDe = cc => Object.entries(CL[cc] || {}).map(([g, x]) => {
    const r = x.custo + x.nota, p = plan ? (plan.P[cc + "|" + g] || 0) : null, s = plan ? (plan.S[cc + "|" + g] || 0) : null;
    return Object.assign({ g, res: r, plan: p, sap: s, naoGerou: plan && Math.abs(s - p) >= 10 }, x);
  }).filter(x => Math.abs(x.res) >= 10).sort((a, b) => Math.abs(b.res) - Math.abs(a.res));
  const lista = Object.entries(C).map(([cc, ms]) => {
    const meses = Object.entries(ms).map(([p, x]) => Object.assign({ p: +p, sobra: x.custo + x.nota }, x)).sort((a, b) => a.p - b.p);
    const fin = meses.reduce((s, m) => s + m.sobra, 0), depois = (dep[cc] || {}).v || 0, novo = (nova[cc] || {}).v || 0;
    return { cc, meses, fin, depois, novo, sem: fin - depois - novo, zero: Math.abs(fin) < 1 };
  }).filter(c => c.meses.some(m => Math.abs(m.custo) >= 1 || Math.abs(m.nota) >= 1))
    .sort((a, b) => a.zero - b.zero || Math.abs(b.fin) - Math.abs(a.fin));
  const abertos = lista.filter(c => !c.zero), T = abertos.reduce((t, c) => ({ fin: t.fin + c.fin, dep: t.dep + c.depois, novo: t.novo + c.novo, sem: t.sem + c.sem }), { fin: 0, dep: 0, novo: 0, sem: 0 });
  const mL = L ? MESES_LONGO[L - 1].toLowerCase() : "";
  // ORIGEM DAS LINHAS (02/12/2026, origem-nd.js): lê as Notas de Débito dos analistas do último mês fechado. Nunca bloqueia o cartão.
  let O = null; if (L && typeof origemNotas === "function") { try { O = await origemNotas(chaveMes(ano, L)); } catch (e) { O = null; } }
  // nota de resquícios já feita (em k ou depois): o saldo destes meses foi zerado por ela — nada a conferir aqui
  const mF = feita ? nomeMes(feita.mes) : "";
  let h = (feita ? `<div class="cards cards--3"><div class="card ok"><small>Tratado</small><b>R$ ${fmtR(feita.valor, 2)}</b><span>nota de resquícios de ${mF}</span></div>
    <div class="card"><small>Saldo de jan a ${MESES[mAt - 2] ? MESES[mAt - 2].toLowerCase() : "—"} antes dela</small><b>R$ ${fmtR(T.fin, 2)}</b><span>${abertos.length} centros com saldo</span></div>
    <div class="card ok"><small>${nomeMes(k)}</small><b>Nada a fazer</b><span>o resquício novo aparece no mês corrente</span></div></div>`
    : `<div class="cards cards--4"><div class="card ${abertos.length ? "w" : ""}"><small>Resquício hoje</small><b>R$ ${fmtR(T.fin, 2)}</b><span>${abertos.length} de ${lista.length} centros não estão zerados</span></div>
    <div class="card"><small>Entrou no SAP depois do fechamento de ${mL || "—"}</small><b>${foto ? "R$ " + fmtR(T.dep, 2) : "—"}</b><span>${foto ? "rateio da corporação, seguros e outros lançados depois da extração do fechamento" : "sem extração do fechamento para comparar"}</span></div>
    <div class="card"><small>Classe que nunca entrou na nota</small><b>R$ ${fmtR(T.novo, 2)}</b><span>${Math.abs(T.novo) >= 1 ? "classes marcadas no rateio que as notas do ano não tinham" : "todas as classes do rateio já estavam nas notas"}</span></div>
    <div class="card ${foto && abertos.some(c => Math.abs(c.sem) >= 10) ? "r" : "ok"}"><small>Diferença na nota</small><b>${foto ? "R$ " + fmtR(T.sem, 2) : "—"}</b><span>${foto && abertos.some(c => Math.abs(c.sem) >= 10) ? "parte do saldo não saiu da nota do mês (reclassificações de analistas e outras linhas): clique no centro para ver" : "linhas abaixo de R$ 10 que saíram da nota"}</span></div></div>`) +
    `<p class="explica">Saldo de cada centro de ${MESES_LONGO[0].toLowerCase()} a ${MESES_LONGO[mAt - 2] ? MESES_LONGO[mAt - 2].toLowerCase() : "—"}: custo que entrou no SAP menos o que as notas de débito tiraram. ${feita ? `Esse saldo foi zerado pela nota de resquícios de ${mF}.` : `Tudo o que sobra aqui entra na nota de resquícios de ${nomeMes(k)}. Clique no centro para ver de onde veio cada parte: custo que entrou no SAP <b>depois</b> da extração de ${mL || "último mês"}, reclassificações de analistas lançadas depois da nota do mês e outras linhas.`}</p>
    <div class="bloco"><div class="bloco__cab"><h2>Centros</h2><span class="muted">Clique no centro para ver de onde veio o saldo.</span><span class="esp"></span>
      <button class="bt" id="btnPdf" title="Abre a impressão: escolha Salvar como PDF.">PDF</button>
      ${botaoMontarRes(feita)}</div><div class="bloco__corpo"><div class="lista-diag res-centros">`;
  // sobra sem explicação menor que o mínimo de linha da nota (R$ 10): a linha saiu da nota de propósito — não é erro
  const MIN_LINHA = 10, pequeno = c => !feita && foto && Math.abs(c.sem) >= 1 && Math.abs(c.sem) < MIN_LINHA;
  // "Conferir" só quando a nota não zerou custo (possível erro); o resto é resquício com motivo conhecido
  const conferir = c => !feita && foto && Math.abs(c.sem) >= MIN_LINHA;
  const partes = c => [Math.abs(c.depois) >= 1 && `R$ ${fmtR(c.depois, 2)} entrou no SAP depois da extração de ${mL}`,
    Math.abs(c.novo) >= 1 && `R$ ${fmtR(c.novo, 2)} é de classe que a nota nunca teve`,
    pequeno(c) && `R$ ${fmtR(c.sem, 2)} são linhas menores que R$ ${MIN_LINHA}, deixadas fora da nota de propósito`].filter(Boolean);
  // frase simples de cada causa (classe onde a nota não zerou); "curta" é a versão do cartão
  const causaFrase = (x, curta) => {
    const colocou = x.nota > 1, nm = esc(x.nome);
    const efV = v => Math.abs(v) < 0.5 ? "não lançou nada" : v < 0 ? `tirou R$ ${fmtR(-v, 2)} do centro` : `colocou R$ ${fmtR(v, 2)} no centro`;
    if (x.naoGerou) { const dif = x.sap - x.plan;
      return curta ? `${nm}: ${dif > 0 ? "entraram" : "saíram"} R$ ${fmtR(Math.abs(dif), 2)} ${dif > 0 ? "no" : "do"} centro por uma nota que não saiu do Planejamento e Controle`
      : `Na classe <b>${nm}</b>, o SAP recebeu em ${mL} uma nota que <b>${efV(x.sap)}</b>. A nota do Planejamento e Controle (a que a ferramenta gerou) <b>${efV(x.plan)}</b> nessa classe. A diferença é de <b>R$ ${fmtR(Math.abs(dif), 2)}</b>: é uma linha que <b>não saiu da nota do Planejamento e Controle</b>.`; }
    if (curta) return colocou ? `${nm}: a nota colocou +R$ ${fmtR(x.nota, 2)} de custo em vez de tirar` : x.res > 0 ? `${nm}: faltou tirar R$ ${fmtR(x.res, 2)}` : `${nm}: a nota tirou R$ ${fmtR(-x.res, 2)} a mais`;
    let t = colocou ? `Na classe <b>${nm}</b> a nota lançou <b>+R$ ${fmtR(x.nota, 2)}</b>, ou seja, <b>colocou custo</b> no centro em vez de tirar${Math.abs(x.custo) < 1 ? "; o centro não tem custo nessa classe" : ` (o custo da classe é R$ ${fmtR(x.custo, 2)})`}.`
      : x.res > 0 ? `Na classe <b>${nm}</b> o custo é R$ ${fmtR(x.custo, 2)} e a nota tirou só R$ ${fmtR(-x.nota, 2)}: <b>faltou tirar R$ ${fmtR(x.res, 2)}</b>.`
      : `Na classe <b>${nm}</b> o custo é R$ ${fmtR(x.custo, 2)} e a nota tirou R$ ${fmtR(-x.nota, 2)}: <b>tirou R$ ${fmtR(-x.res, 2)} a mais</b>.`;
    return t;
  };
  // ORIGEM: linhas de nota de analista (pasta Reclassificações e NDs) que o SAP recebeu neste centro: mesmo centro + classe + valor
  const achadasDe = cc => !(O && O.ok) ? [] : origemLinhasDoCentro(O, cc).map(it => ({ it, sl: atual.linhas.find(l => l.periodo === L && l.centro === cc && String(l.classe) === String(it.lin.classe) && ehDaNota(l) && Math.abs(l.valor - it.lin.valor) < 0.015) })).filter(x => x.sl);
  const sinalR = v => (v < 0 ? "−" : "+") + "R$ " + fmtR(Math.abs(v), 2);
  const origemDe = (c, t) => {
    if (!foto || feita || (t !== "conferir" && t !== "resq")) return "";
    if (!O || !O.ok) { const a = origemAviso(O); return a ? `<p class="dica larga orig-av">${a}</p>` : ""; }
    const av = origemAviso(O), fim = av ? `<p class="dica larga orig-av">${av}</p>` : "";
    if (t === "resq") { const b = origemBlocoSobra(O, (dep[c.cc] || { ls: [] }).ls, c.cc); return b ? `<p class="dica larga"><b>De onde veio:</b></p>${b}${fim}` : fim; }
    const ach = achadasDe(c.cc);
    if (!ach.length) return `<p class="dica larga orig-av">Esta linha não foi encontrada nas notas de débito da pasta ${O.aaaamm}.</p>${fim}`;
    const cs = causasDe(c.cc);
    return `<p class="dica larga"><b>De onde veio:</b></p>` + ach.map(({ it, sl }) => {
      const x = cs.find(y => y.g === grpKey(it.lin.classe) && y.naoGerou), tot = ach.filter(a => grpKey(a.it.lin.classe) === grpKey(it.lin.classe)).reduce((s, a) => s + a.it.lin.valor, 0);
      const resto = x ? x.sap - tot : 0;
      // o cartão mostra o que o SAP somou na classe; a nota pode ser maior porque a sua própria nota também mexeu nessa classe
      const liquido = x && Math.abs(resto) >= 0.01 ? `<p class="dica larga">No SAP, as notas desta classe somam <b>${sinalR(x.sap)}</b>: <b>${sinalR(tot)}</b> desta nota e <b>${sinalR(resto)}</b> da nota do Planejamento e Controle${x.plan != null && Math.abs(resto - x.plan) < 0.05 ? "" : " (outras linhas)"}.</p>` : "";
      return origemBlocoNota(it, { descClasse: String(sl.descClasse || "").trim().toLowerCase().replace(/^./, y => y.toUpperCase()) }) + liquido;
    }).join("") + fim;
  };
  const origemCurta = c => { const ach = achadasDe(c.cc); return ach.length ? [...new Set(ach.map(a => (a.it.arq.nota ? "nota " + a.it.arq.nota : "nota de débito") + (a.it.arq.analista ? " (" + a.it.arq.analista + ")" : "")))].join(", ") : ""; };
  // a linha de fora da nota está TODA explicada por notas de outros analistas achadas na pasta? (diferença menor que R$ 1)
  const explicada = c => { const ach = achadasDe(c.cc); return ach.length > 0 && Math.abs(ach.reduce((s, a) => s + a.it.lin.valor, 0) - c.sem) < 1; };
  const daNota = c => (origemCurta(c).includes(", ") ? "das notas " : "da nota ") + origemCurta(c).replace(/(^|, )nota /g, "$1");
  const origemExplica = c => explicada(c) ? `todo o valor (R$ ${fmtR(c.sem, 2)}) veio ${daNota(c)}, que reclassificou custo para este centro.` : "";
  const mesFim = MESES_LONGO[mAt - 2] ? MESES_LONGO[mAt - 2].toLowerCase() : "—";
  const tipo = c => c.zero ? "zero" : feita ? "tratado" : conferir(c) ? "conferir" : "resq";
  const ETQ = { zero: "Zerado", tratado: "Tratado", conferir: "Resquício", resq: "Resquício" }, COR = { zero: "ok", tratado: "ok", conferir: "w", resq: "w" };
  // linha de nota de reclassificação (de analista do Planejamento e Controle) que explica todo o "fora da nota": etiqueta neutra
  const reclas = (c, t) => t === "conferir" && explicada(c);
  const etqDe = (c, t) => ETQ[t], corDe = (c, t) => COR[t];
  const notaSemNome = c => origemCurta(c).replace(/ \(.*?\)/g, "");
  // explicação aberta ao clicar na etiqueta (rateio.js → data-etq)
  S.resEtq = {};
  lista.forEach(c => {
    const t = tipo(c), cs = t === "conferir" ? causasDe(c.cc).slice(0, 4) : [];
    S.resEtq[c.cc] = { titulo: `${etqDe(c, t)} · ${c.cc}`, html:
      reclas(c, t) ? `<p class="dica larga"><b>Os R$ ${fmtR(c.fin, 2)} deste centro vão na nota de resquícios de ${nomeMes(k)}.</b> O saldo é formado por:</p>
        <div class="fora-cl larga"><div class="fora-cl__cab"><b>Saldo do centro</b><b>R$ ${fmtR(c.fin, 2)}</b></div>
          <div class="fora-ln"><span>Reclassificação</span><span>${esc(notaSemNome(c))}, lançada no SAP depois da nota do mês</span><b>R$ ${fmtR(c.sem, 2)}</b></div>
          <div class="fora-ln"><span>Entrou depois</span><span>custo lançado no SAP depois da extração de ${mL || "—"} (rateio da corporação, seguros, estornos…)</span><b>R$ ${fmtR(c.depois, 2)}</b></div>
          ${Math.abs(c.novo) >= 1 ? `<div class="fora-ln"><span>Classe nova</span><span>classe que a nota nunca teve</span><b>R$ ${fmtR(c.novo, 2)}</b></div>` : ""}</div>
        ${origemDe(c, t)}`
      : t === "zero" ? `<p class="dica larga"><b>Zerado:</b> o custo do centro de janeiro a ${mesFim} e as notas de débito se anulam. Nada a fazer.</p>`
      : t === "tratado" ? `<p class="dica larga"><b>Tratado:</b> o saldo de R$ ${fmtR(c.fin, 2)} deste centro já foi zerado pela nota de resquícios de ${mF}. Nada a fazer.</p>`
      : t === "resq" ? `<p class="dica larga"><b>Vai na próxima nota:</b> a nota do Planejamento e Controle de ${mL} está certa. Sobraram <b>R$ ${fmtR(c.fin, 2)}</b> no centro porque esse custo foi lançado no SAP <b>depois</b> que o Planejamento e Controle tirou a extração do fechamento, então a nota não tinha como identificá-lo. Ele entra automaticamente na nota de resquícios de ${nomeMes(k)}.</p>
        ${origemDe(c, t)}
        <div class="fora-cl larga"><div class="fora-cl__cab"><b>Sobra do centro</b><b>R$ ${fmtR(c.fin, 2)}</b></div>
          <div class="fora-ln"><span>Entrou depois</span><span>lançado no SAP depois da extração de ${mL || "—"} (rateio da corporação, seguros, estornos…)</span><b>R$ ${fmtR(c.depois, 2)}</b></div>
          ${Math.abs(c.novo) >= 1 ? `<div class="fora-ln"><span>Classe nova</span><span>classe que a nota nunca teve${(nova[c.cc] || { ls: [] }).ls.length ? " (" + [...new Set(nova[c.cc].ls.map(l => l.classe + " " + (l.descClasse || "")))].slice(0, 4).map(esc).join(", ") + ")" : ""}</span><b>R$ ${fmtR(c.novo, 2)}</b></div>` : ""}
          ${Math.abs(c.sem) >= 1 ? `<div class="fora-ln"><span>Linhas pequenas</span><span>menores que R$ ${MIN_LINHA}, deixadas fora da nota de propósito</span><b>R$ ${fmtR(c.sem, 2)}</b></div>` : ""}</div>`
      : `<p class="dica larga"><b>Linha de fora da nota:</b> depois da nota do Planejamento e Controle de ${mL}, este centro ainda ficou com <b>R$ ${fmtR(c.sem, 2)}</b> que não se explicam por custo lançado depois da extração. Isso acontece quando o SAP tem uma linha de <b>outra nota</b>, que não saiu da nota do Planejamento e Controle (a ferramenta compara o que ela gerou com o que o SAP recebeu). ${origemExplica(c) ? "<b>A nota do Planejamento e Controle está certa:</b> " + origemExplica(c) : ""}</p>
        ${cs.length ? `<p class="dica larga"><b>Onde aparece:</b></p>${cs.map(x => `<p class="dica larga">• ${causaFrase(x)}</p>`).join("")}` : `<p class="dica larga">Não há uma única classe como causa: a diferença está espalhada. Abra o centro e veja o mês a mês.</p>`}
        ${origemDe(c, t)}
        <p class="dica larga"><b>O que isso muda para o Planejamento e Controle:</b> o saldo inteiro do centro (R$ ${fmtR(c.fin, 2)}) entra na nota de resquícios de ${nomeMes(k)}, inclusive essa linha. ${Math.abs(c.depois) >= 1 ? `Desse saldo, R$ ${fmtR(c.depois, 2)} é custo que entrou depois da extração.` : ""}</p>
        <div class="fora-cl larga"><div class="fora-cl__cab"><b>Saldo do centro</b><b>R$ ${fmtR(c.fin, 2)}</b></div>
          <div class="fora-ln"><span>Entrou depois</span><span>custo lançado no SAP depois da extração do Planejamento e Controle</span><b>R$ ${fmtR(c.depois, 2)}</b></div>
          ${Math.abs(c.novo) >= 1 ? `<div class="fora-ln"><span>Classe nova</span><span>classe que a nota nunca teve</span><b>R$ ${fmtR(c.novo, 2)}</b></div>` : ""}
          <div class="fora-ln"><span>Linha de fora da nota</span><span>diferença que não saiu da nota do Planejamento e Controle</span><b>R$ ${fmtR(c.sem, 2)}</b></div></div>` };
  });
  const cartaoC = c => { const t = tipo(c), ps = partes(c), cs = t === "conferir" ? causasDe(c.cc) : [];
    const msg = c.zero ? "" : t === "tratado" ? `<small>Zerado na nota de resquícios de ${mF}. Nada a fazer.</small>`
      : t === "conferir" ? (explicada(c)
          ? `<small><b>Os R$ ${fmtR(c.fin, 2)} vão na nota de resquícios de ${nomeMes(k)}:</b></small><small>R$ ${fmtR(c.sem, 2)} de reclassificação (${esc(notaSemNome(c))}).</small>`
          : `<small><b>R$ ${fmtR(c.sem, 2)} deste saldo não saíram da nota do Planejamento e Controle.</b></small>` +
            (cs.length ? cs.slice(0, 2).map(x => `<small>${causaFrase(x, true)}</small>`).join("") : `<small>A diferença está espalhada em várias classes: clique para ver os detalhes.</small>`) +
            (origemCurta(c) ? `<small>De onde veio: ${esc(origemCurta(c))}.</small>` : "")) +
          (Math.abs(c.depois) >= 1 ? `<small>R$ ${fmtR(c.depois, 2)} entraram no SAP depois da extração de ${mL}.</small>` : "") + (explicada(c) ? "" : `<small class="acao">Os R$ ${fmtR(c.fin, 2)} vão na nota de resquícios de ${nomeMes(k)}.</small>`)
      : `<small><b>A nota do Planejamento e Controle está certa.</b> ${esc(ps.join("; ") || "Sobrou um valor pequeno")}.</small><small class="acao">Vai na nota de resquícios de ${nomeMes(k)}.</small>`;
    return `<button class="dg conf conf--${corDe(c, t)} ${S.resCentro === c.cc ? "on" : ""}" data-rcc="${esc(c.cc)}">
      <span class="etq etq--clic" data-etq="${esc(c.cc)}" title="Clique para ver o que é">${etqDe(c, t)} ⓘ</span><b>${esc(c.cc)} · R$ ${fmtR(c.fin, 2)}</b>
      <small class="umalinha" title="${esc(nomeC(c.cc))}">${esc(nomeC(c.cc))}</small>${msg}</button>`; };
  h += abertos.map(cartaoC).join("") || `<p class="muted">Todos os centros fecham em zero. Não há resquício.</p>`;
  const zs = lista.filter(c => c.zero);
  if (zs.length) h += S.resZeros ? zs.map(cartaoC).join("") : `<button class="chip" data-reszeros="1">Ver os ${zs.length} centros zerados</button>`;
  h += `</div>`;
  const c = lista.find(x => x.cc === S.resCentro);
  if (c) {
    const dl = (dep[c.cc] || { ls: [] }).ls;
    const resumo = (foto && !feita && !c.zero) ? `<div class="fora-cl larga"><div class="fora-cl__cab"><b>Saldo do centro</b><b>R$ ${fmtR(c.fin, 2)}</b></div>
      <div class="fora-ln"><span>Entrou depois</span><span>lançado no SAP depois da extração de ${mL || "—"}</span><b>R$ ${fmtR(c.depois, 2)}</b></div>
      ${Math.abs(c.novo) >= 1 ? `<div class="fora-ln"><span>Classe nova</span><span>classe que a nota nunca teve</span><b>R$ ${fmtR(c.novo, 2)}</b></div>` : ""}
      ${Math.abs(c.sem) >= 1 ? `<div class="fora-ln"><span>${conferir(c) ? "De outra nota" : "Linhas pequenas"}</span><span>${conferir(c) ? (origemCurta(c) ? esc(origemCurta(c)) : "linha que não saiu da nota do Planejamento e Controle") : "menores que R$ " + MIN_LINHA + ", deixadas fora da nota de propósito"}</span><b>R$ ${fmtR(c.sem, 2)}</b></div>` : ""}</div>` : "";
    h += `<div class="res-linhas res-cc"><b>${esc(c.cc)} — de onde vem o saldo de R$ ${fmtR(c.fin, 2)}</b>` + resumo +
      (foto && !feita ? linhasAgrupadas("Entrou no SAP depois do fechamento de " + mL, dl, c.depois) +
        (Math.abs(c.novo) >= 1 ? linhasAgrupadas("Classe que nunca entrou na nota", (nova[c.cc] || { ls: [] }).ls.map(l => Object.assign({}, l, { texto: l.classe + " · " + (l.descClasse || "") })), c.novo) : "") +
        `<p class="explica">${c.zero ? "O centro fecha em zero." : conferir(c)
          ? (explicada(c) ? `<b>A nota do Planejamento e Controle está certa.</b> ${origemExplica(c).replace(/^./, x => x.toUpperCase())}` : `<b>R$ ${fmtR(c.sem, 2)} deste saldo não saíram da nota do Planejamento e Controle.</b> ${causasDe(c.cc).slice(0, 4).map(x => causaFrase(x)).join(" ") || "A diferença está espalhada em várias classes."}`) + `${partes(c).length ? " O resto: " + esc(partes(c).join("; ")) + "." : ""} Tudo isso (R$ ${fmtR(c.fin, 2)}) vai na nota de resquícios de ${nomeMes(k)}.`
          : `<b>A nota do Planejamento e Controle está certa.</b> ${esc(partes(c).join("; ") || "Sobrou um valor pequeno")}. Esse saldo vai na nota de resquícios de ${nomeMes(k)}.`}</p>` + origemDe(c, tipo(c)) : "") +
      // o mês a mês fica escondido: só abre para quem quiser (02/12/2026); sem extração do fechamento para comparar, abre direto
      ((foto && !feita) ? `<button class="chip" data-resmeses="1">${S.resMeses ? "Esconder o mês a mês" : "Ver o mês a mês (de janeiro a " + mesFim + ")"}</button>` : "") +
      ((S.resMeses || !(foto && !feita)) ? `<p class="muted">Clique no mês com “Sobrou” diferente de zero para ver as linhas de custo e da nota lado a lado.</p><div class="res-cc__cab"><span>Mês</span><span>Custo que entrou</span><span>Nota de débito</span><span>Sobrou</span></div>` : "") +
      ((S.resMeses || !(foto && !feita)) ? c.meses.map(m => `<div class="${Math.abs(m.sobra) >= 1 ? "w" : ""} ${S.resCentroMes === m.p ? "on" : ""}" data-rccm="${m.p}" title="Clique para ver as linhas da nota e do custo"><span>${S.resCentroMes === m.p ? "▾" : "▸"} ${MESES_LONGO[m.p - 1]}</span><span>R$ ${fmtR(m.custo, 2)}</span><span>R$ ${fmtR(m.nota, 2)}</span><b>R$ ${fmtR(m.sobra, 2)}</b></div>` +
        (S.resCentroMes === m.p ? linhasDoMesCentro(m) : "")).join("") : "") +
      ((S.resMeses || !(foto && !feita)) ? `<div class="res-cc__tot"><span>Saldo final</span><span>R$ ${fmtR(c.meses.reduce((s, m) => s + m.custo, 0), 2)}</span><span>R$ ${fmtR(c.meses.reduce((s, m) => s + m.nota, 0), 2)}</span><b>R$ ${fmtR(c.fin, 2)}</b></div>
      <p class="muted">Em cada mês, a nota de débito inclui a nota de resquícios feita junto (ela tira o que sobrou dos meses anteriores), por isso um mês pode ficar negativo e os anteriores positivos.</p>` : "") + `</div>`;
  }
  return h + `</div></div>`;
}
function linhasAgrupadas(tit, ls, tot){
  const g = new Map(); ls.forEach(l => { const t = l.texto || l.descClasse, x = g.get(t) || g.set(t, { t, v: 0, n: 0, dt: l.entrada, p: l.periodo }).get(t); x.v += l.valor; x.n++; if (l.entrada > x.dt) x.dt = l.entrada; });
  const xs = [...g.values()].filter(x => Math.abs(x.v) >= 0.01).sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
  return `<div class="res-lado custo res-dep"><b>${tit} · R$ ${fmtR(tot, 2)}</b>` + (xs.length ? xs.slice(0, 30).map(x => `<div><span class="umalinha" title="${esc(x.t)}">${esc(x.t)}${x.n > 1 ? ` <small>(${x.n} linhas)</small>` : ""} <small>· período ${MESES[x.p - 1]}</small></span><span>${esc(fmtData(x.dt))}</span><b>R$ ${fmtR(x.v, 2)}</b></div>`).join("") : `<p class="muted">Nada entrou depois do fechamento.</p>`) + `</div>`;
}

/* lado a lado: o custo que entrou no centro no mês × as linhas da nota de débito que tiram esse custo.
   Linhas iguais (mesmo texto/classe) são somadas; a nota mostra para qual empresa o custo foi (texto ADM->DE->PARA->…). */
function linhasDoMesCentro(m){
  const agrupa = ls => { const g = new Map(); ls.forEach(l => { const t = l.texto || l.descClasse, x = g.get(t) || g.set(t, { t, classe: l.descClasse, v: 0, n: 0, dt: l.entrada }).get(t); x.v += l.valor; x.n++; if (l.entrada > x.dt) x.dt = l.entrada; });
    return [...g.values()].filter(x => Math.abs(x.v) >= 0.01).sort((a, b) => Math.abs(b.v) - Math.abs(a.v)); };
  const nota = agrupa(m.ls.filter(ehDaNota)), custo = agrupa(m.ls.filter(l => !ehDaNota(l)));
  const col = (tit, cls, xs, tot) => `<div class="res-lado ${cls}"><b>${tit} · R$ ${fmtR(tot, 2)}</b>` +
    (xs.length ? xs.slice(0, 25).map(x => `<div><span class="umalinha" title="${esc(x.t)}">${esc(x.t)}${x.n > 1 ? ` <small>(${x.n} linhas)</small>` : ""}</span><span>${esc(fmtData(x.dt))}</span><b>R$ ${fmtR(x.v, 2)}</b></div>`).join("") +
      (xs.length > 25 ? `<p class="muted">Mostrando os 25 maiores de ${xs.length}.</p>` : "") : `<p class="muted">Nada.</p>`) + `</div>`;
  return `<div class="res-lados">${col("Custo que entrou", "custo", custo, m.custo)}${col("Nota de débito que tirou do centro", "nota", nota, m.nota)}
    <p class="res-lados__fim">Custo R$ ${fmtR(m.custo, 2)} + nota R$ ${fmtR(m.nota, 2)} = <b>sobrou R$ ${fmtR(m.sobra, 2)}</b>${Math.abs(m.sobra) < 1 ? " — a nota zerou o custo do mês." : ""}</p></div>`;
}

/* Notas do mês (Planilha ND e Nota de Reclassificação), banco: notas\aaaa-mm.json
   { mes, notas: { arquivo: { porCentro: {centro: efeito no centro}, linhas } } }
   Efeito no centro: centro no DE (CC1, coluna J) = sai do centro (−valor); no PARA (CC2, coluna P) = volta (+valor). */
async function notaDoMes(k){
  S.notas = S.notas || {};
  if (k in S.notas) return S.notas[k];
  try { S.notas[k] = await lerJson(await subdir(await dirBanco(false), "notas", false), k + ".json"); } catch (e) { S.notas[k] = null; }
  return S.notas[k];
}
// a nota real carregada vale sobre a exportada pela ferramenta (não soma as duas)
const efeitoNota = n => { const o = {}; if (n) Object.entries(n.notas).filter(([nm], i, t) => nm !== NOTA_FERRAMENTA || t.length === 1).map(([, x]) => x).forEach(x => Object.entries(x.porCentro).forEach(([c, v]) => o[c] = (o[c] || 0) + v)); return o; };

const fmtData = s => /^\d{4}-\d{2}-\d{2}/.test(String(s)) ? s.slice(8, 10) + "/" + s.slice(5, 7) + "/" + s.slice(0, 4) : s;

/* NOTA DE RESQUÍCIOS (Operação): o saldo que ficou nos centros nos meses anteriores ao mês aberto
   (extração mais recente, mesma conta da Análise de resquícios), rateado com o % do mês aberto.
   Mesmas regras da nota do mês (3102 numa classe, centro ponte, sem valor negativo). */
async function desenharNotaResiquios(){
  const k = S.mes, d = S.meses[k], atual = await sapAtual(), ano = +k.slice(0, 4), mAt = +k.slice(5, 7);
  if (!atual) return `<div class="alerta">Importe a extração do SAP mais recente (botão no topo).</div>`;
  // mês ainda sem extração própria (ex.: novembro em outubro): não tem nota de resquícios ainda
  if (d.semCusto) return `<div class="cards cards--3"><div class="card"><small>Resquício dos meses anteriores</small><b>R$ 0,00</b><span>${nomeMes(k)} ainda não tem extração do SAP</span></div>
    <div class="card"><small>Transferido na nota</small><b>R$ 0,00</b><span>nada a lançar</span></div><div class="card"><small>Gravada no banco</small><b>—</b><span></span></div></div>
    <p class="explica">A nota de resquícios de ${nomeMes(k)} é montada quando entrar a extração do SAP de ${nomeMes(k)} (no fechamento do mês anterior), junto com a nota de débito do mês.</p>`;
  // já feita (neste mês ou numa posterior que cobriu estes meses): não deixa montar de novo
  const feita = await notaResquiciosFeita(k);
  if (feita) return `<div class="conf-resumo ok"><b>Nota de resquícios já feita</b><span>${esc(textoFeita(feita))} (${esc(feita.arquivo)}).
      ${feita.mes === k ? "" : `Ela cobriu os meses antes de ${nomeMes(feita.mes)}, inclusive os de ${nomeMes(k)}.`} Não é possível montar outra para ${nomeMes(k)}.</span></div>
    <div class="cards cards--3"><div class="card ok"><small>Nota de resquícios</small><b>${nomeMes(feita.mes)}</b><span>${feita.em ? "gravada em " + new Date(feita.em).toLocaleDateString("pt-BR") : "carregada no banco"}</span></div>
      <div class="card"><small>Tirou dos centros</small><b>R$ ${fmtR(feita.valor, 2)}</b><span>saldo dos meses anteriores</span></div>
      <div class="card"><small>Resquício novo</small><b>${feita.mes === k ? "próximo mês" : "mês corrente"}</b><span>o que entrar depois aparece na Análise de resquícios</span></div></div>
    ${feita.mes === k && feita.daFerramenta ? `<p class="muted">Era só teste? <button class="chip" data-apagar-nota="res">Apagar do banco (era teste)</button> — assim, o Planejamento e Controle pode montá-la novamente.</p>` : ""}`;
  const cs = new Set(d.centros.map(c => c.centro));
  const linhas = atual.linhas.filter(l => cs.has(l.centro) && (!l.exercicio || l.exercicio === ano) && l.periodo >= 1 && l.periodo < mAt);
  const nd = montarNd(k, { linhas, arquivo: atual.arquivo }, Object.assign({}, S.optNd, { prefixo: "Resquício", semPontuais: true }));
  S.ndRes = nd;
  let guardada = null;
  try { guardada = await lerJson(await subdir(await dirBanco(false), "notas", false), k + "-resiquios.json"); } catch (e) {}
  const tot = nd.painel.reduce((a, p) => ({ sap: a.sap + p.sap, transf: a.transf + p.transf }), { sap: 0, transf: 0 });
  let h = `<div class="cards cards--3"><div class="card w"><small>Resquício dos meses anteriores</small><b>R$ ${fmtR(tot.sap, 2)}</b><span>saldo nos centros de jan a ${MESES[mAt - 2] ? MESES[mAt - 2].toLowerCase() : "—"} · extração ${esc(atual.data)}</span></div>
    <div class="card"><small>Transferido na nota</small><b>R$ ${fmtR(tot.transf, 2)}</b><span>${fmtR(nd.linhas.length)} linhas · % de ${nomeMes(k)}</span></div>
    <div class="card"><small>Gravada no banco</small><b>${guardada ? esc(new Date(guardada.em).toLocaleDateString("pt-BR")) : "Ainda não"}</b><span>${guardada ? "R$ " + fmtR(guardada.valores.reduce((s, v) => s + v[2], 0), 2) + " · grava ao exportar" : "grava ao exportar"}</span></div></div>
    <p class="explica">O que entra: o saldo que ficou nos centros nos meses anteriores a ${nomeMes(k)} (veja a <b>Análise de resquícios</b>), rateado com os percentuais de ${nomeMes(k)}. <b>Os diagramas dos itens pontuais não recebem</b>: a parte deles vai para as obras da regra do centro, na mesma proporção. Se a nota de um mês anterior ainda não foi lançada no SAP, o custo daquele mês aparece aqui inteiro.</p>`;
  if (nd.semDiagrama.length) h += `<div class="alerta"><b>Sem diagrama cadastrado</b>:<div class="chips">${nd.semDiagrama.map(n => `<button class="chip" data-novo-diag="${esc(n)}">+ ${esc(n)}</button>`).join("")}</div></div>`;
  if (!linhas.length) return h + `<p class="muted">Sem resquício: todos os centros estão zerados nos meses anteriores.</p>`;
  return h + blocoPontes(nd, guardada && { em: guardada.em, pontes: guardada.pontes, tipo: "Nota de resquícios" }) + ndCorpo(nd, { id: "ndres", titulo: "Nota de resquícios · " + nomeMes(k), exportar: e => exportarNd(k, nd, e, true) });
}

/* CONFERÊNCIA DA NOTA NO SAP (Operação): a nota do mês foi lançada certo?
   Tudo o que entrou no SAP depois da extração do fechamento é separado em duas partes:
   • linhas da nota de débito (texto "Reclassificação…/Rateio…" ou usuário que lança as NDs)
   • outros lançamentos (custo novo = resquício)
   Centro certo = a parte da nota (ou o total) bate com o valor que a nota tira do centro. */
const ehDaNota = l => ehLinhaDaNota(l) || l.usuario === USUARIO_ND;
async function desenharConferenciaNota(){
  const k = S.mes, d = S.meses[k], foto = await sapDoMes(k), atual = await sapAtual();
  if (!foto) return `<div class="alerta">Sem extração do fechamento de ${nomeMes(k)}.</div>`;
  if (!atual) return `<div class="alerta">Importe uma extração do SAP tirada depois do lançamento da nota (botão <b>Importar extração do SAP</b>, no topo).</div>`;
  const notas = await notaDoMes(k), ef = efeitoNota(notas);
  // a nota de resquícios feita neste mês é lançada no SAP junto com a nota do mês (mesmo período): entra na nota esperada.
  // Se ela já veio dentro do arquivo de notas do mês (nota real carregada), ef já a contém.
  const res = await notaResquiciosFeita(k), resAqui = res && res.mes === k ? res : null, resDepois = res && res.mes > k ? res : null;
  const efRes = resAqui && resAqui.daFerramenta ? resAqui.porCentro : {};
  const oF = ordemExport(foto.exportUsado), oA = ordemExport(atual.arquivo);
  const semNova = foto.exportUsado === atual.arquivo || (oF && oA && oA <= oF);
  const { novas } = linhasNovas(foto, atual, k);
  const cs = {}, pega = cc => cs[cc] || (cs[cc] = { nota: 0, sapNota: 0, outros: 0, linhas: [] });
  if (notas) Object.entries(ef).forEach(([cc, v]) => pega(cc).nota += v);
  else montarNd(k, foto, S.optNd).painel.forEach(p => { if (Math.abs(p.transf) > 0.005) pega(p.centro).nota -= p.transf; });
  Object.entries(efRes).forEach(([cc, v]) => { if (Math.abs(v) > 0.005) { const c = pega(cc); c.nota += v; c.resq = v; } });
  const saldoCC = saldoPorCentro(atual, k);
  // o saldo de janeiro até k é tratado pela primeira nota de resquícios feita DEPOIS de k (ela cobre os períodos anteriores ao mês dela)
  const prox = Object.keys(S.meses).filter(m => m.slice(0, 4) === k.slice(0, 4) && m > k).sort()[0];
  const resPos = prox ? await notaResquiciosFeita(prox) : null;
  // centro com saldo mas sem nota nem lançamento no mês também aparece (o que ficou nele precisa ser visto)
  if (!semNova) Object.entries(saldoCC).forEach(([cc, v]) => { if (Math.abs(v) >= 1 && !cs[cc]) { pega(cc).semNota = true; } });
  novas.forEach(l => { const c = pega(l.centro); if (ehDaNota(l)) c.sapNota += l.valor; else c.outros += l.valor; c.linhas.push(l); });
  const lista = Object.entries(cs).filter(([, c]) => c.semNota || Math.abs(c.nota) >= 1 || Math.abs(c.sapNota + c.outros) >= 1).map(([cc, c]) => {
    const tudo = c.sapNota + c.outros;
    // texto da nota não reconhecido mas o total bate: considera tudo como nota
    if (Math.abs(c.sapNota - c.nota) >= 1 && Math.abs(tudo - c.nota) < 1) { c.sapNota = tudo; c.outros = 0; }
    c.dif = c.sapNota - c.nota;
    c.st = semNova ? "n" : c.semNota ? "z" : Math.abs(c.dif) < 1 ? "ok" : Math.abs(tudo) < 1 ? "w" : "r";
    return [cc, c];
  }).sort((a, b) => ({ r: 0, w: 1, ok: 2, z: 3, n: 4 })[a[1].st] - ({ r: 0, w: 1, ok: 2, z: 3, n: 4 })[b[1].st] || Math.abs(b[1].nota) - Math.abs(a[1].nota));
  const T = lista.reduce((t, [, c]) => ({ nota: t.nota + c.nota, sapNota: t.sapNota + c.sapNota, outros: t.outros + c.outros }), { nota: 0, sapNota: 0, outros: 0 });
  const n = st => lista.filter(([, c]) => c.st === st).length, saldo = saldoAteMes(atual, k);
  // nota de resquícios lançada neste mês: tirou a sobra de janeiro até o mês anterior
  const mesesAte = MESES[0].toLowerCase() + " a " + MESES[+k.slice(5, 7) - 1].toLowerCase();
  const nomeC = cc => ((S.cadastro.centros || {})[cc] || {}).descricao || (d.centros.find(x => x.centro === cc) || {}).denominacao || "";
  // saldo do centro (janeiro até o mês) em destaque, e quem trata esse saldo
  const saldoLinha = cc => {
    const v = saldoCC[cc] || 0, ate = mesesAte;
    if (Math.abs(v) < 1) return `<small class="saldo saldo--zero">Saldo do centro (${ate}): <b>R$ 0,00</b> · zerado</small>`;
    const cab = `Saldo do centro (${ate}): <b>R$ ${fmtR(v, 2)}</b> · `;
    if (!resPos) return `<small class="saldo saldo--aberto">${cab}ainda não tratado: vai na nota de resquícios do mês seguinte</small>`;
    // a nota de resquícios do mês m cobre janeiro até m-1 de uma vez: só dá para comparar o centro quando m-1 é este mês
    const mP = +resPos.mes.slice(5, 7), mAqui = +k.slice(5, 7), tr = (resPos.porCentro || {})[cc] || 0;
    if (mP - 1 !== mAqui) return `<small class="saldo saldo--tratado">${cab}tratado junto com os outros meses na nota de resquícios de ${nomeMes(resPos.mes)} (ela cobre ${MESES[0].toLowerCase()} a ${MESES[mP - 2].toLowerCase()})</small>`;
    const sobra = v + tr;
    return Math.abs(sobra) < 1 ? `<small class="saldo saldo--tratado">${cab}tratado na nota de resquícios de ${nomeMes(resPos.mes)} (R$ ${fmtR(-tr, 2)})</small>`
      : `<small class="saldo saldo--aberto">${cab}a nota de resquícios de ${nomeMes(resPos.mes)} tirou R$ ${fmtR(-tr, 2)}; <b>sobraram R$ ${fmtR(sobra, 2)}</b></small>`;
  };
  const ST = { ok: "Nota lançada corretamente", w: "Nota não lançada", r: "Valor diferente", n: "Aguardando extração", z: "Sem nota no mês" };
  const fonte = !notas ? "montada pela ferramenta" : Object.keys(notas.notas).map(x => x === NOTA_FERRAMENTA ? "exportada pela ferramenta" : x).join(", ");
  const tudoCerto = !semNova && n("r") === 0 && n("w") === 0, comNota = lista.length - n("z");
  let h = `<div class="conf-resumo ${semNova ? "n" : tudoCerto ? "ok" : "r"}"><b>${semNova ? "Aguardando uma extração tirada depois do lançamento da nota" : tudoCerto ? "A nota de " + nomeMes(k) + " está lançada corretamente no SAP" : n("ok") + " de " + comNota + " centros com a nota lançada corretamente"}</b>
    <span>${semNova ? `A extração mais recente (${esc(atual.arquivo)}) é a mesma do fechamento. Depois que a controladoria lançar a nota, tire uma extração nova e importe pelo botão do topo.`
      : `Depois do fechamento entraram no SAP R$ ${fmtR(-T.sapNota, 2)} da nota de débito${Math.abs(T.outros) >= 1 ? ` e R$ ${fmtR(T.outros, 2)} de outros lançamentos (custo novo nos centros = resquício, não é erro da nota)` : ""}.`}</span></div>
    <div class="cards cards--3"><div class="card"><small>Nota de débito do mês${Object.keys(efRes).length ? " + resquícios" : ""}</small><b>R$ ${fmtR(-T.nota, 2)}</b><span>o que a nota tira dos centros · ${esc(fonte)}${Object.keys(efRes).length ? " + nota de resquícios de " + nomeMes(k) : ""}</span></div>
    <div class="card ${!semNova && Math.abs(T.sapNota - T.nota) >= 1 ? "r" : ""}"><small>Nota lançada no SAP</small><b>${semNova ? "—" : "R$ " + fmtR(-T.sapNota, 2)}</b><span>${semNova ? "" : Math.abs(T.sapNota - T.nota) < 1 ? "igual à nota" : "diferença de R$ " + fmtR(T.sapNota - T.nota, 2)}</span></div>
    <div class="card ${!semNova && !resDepois && Math.abs(saldo) >= 1 ? "w" : ""}"><small>Resquício de ${mesesAte}</small><b>${semNova ? "—" : "R$ " + fmtR(saldo, 2)}</b><span>${semNova ? "" : `saldo hoje nos centros somando ${mesesAte} · R$ ${fmtR(T.outros, 2)} entraram depois do fechamento de ${nomeMes(k)}`}</span></div></div>` +
    (!semNova && resAqui ? `<p class="explica">${nomeMes(k)} isoladamente fica negativo no SAP: a nota de resquícios (R$ ${fmtR(Math.abs(resAqui.valor), 2)}), lançada em ${nomeMes(k)}, tirou o que tinha sobrado nos meses anteriores. Por isso o resquício é olhado somando o ano.</p>`
      : !semNova && resDepois ? `<p class="explica">Esse saldo já foi tratado: a nota de resquícios de ${nomeMes(resDepois.mes)} (R$ ${fmtR(Math.abs(resDepois.valor), 2)}) tirou a sobra de ${MESES[0].toLowerCase()} até ${MESES[+resDepois.mes.slice(5, 7) - 2].toLowerCase()}. Ela foi lançada no período de ${nomeMes(resDepois.mes)}, por isso não aparece aqui. O que ainda está pendente fica na Análise de resquícios do mês corrente.</p>` : "");
  h += `<div class="bloco"><div class="bloco__cab"><h2>Centros</h2><span class="muted">Clique no centro para ver o que entrou no SAP · extração ${esc(atual.data)}</span></div><div class="bloco__corpo">
    <div class="chips chips--filtro">${["", "r", "w", "ok"].map(s => `<button class="chip ${(S.confSt || "") === s ? "on" : ""}" data-confst="${s}">${s ? ST[s] : "Todos"} (${s ? n(s) : lista.length})</button>`).join("")}</div>
    <div class="lista-diag conf-centros">` + lista.filter(([, c]) => !S.confSt || c.st === S.confSt).map(([cc, c]) =>
      `<button class="dg conf conf--${c.st} ${S.centroAberto === cc ? "on" : ""}" data-resc="${esc(cc)}"><span class="etq">${ST[c.st]}</span><b>${esc(cc)}</b><small class="umalinha" title="${esc(nomeC(cc))}">${esc(nomeC(cc))}</small>
        <small>Nota R$ ${fmtR(-c.nota, 2)}${semNova ? "" : " · lançada R$ " + fmtR(-c.sapNota, 2)}${c.st === "r" ? " · <b>dif. R$ " + fmtR(c.dif, 2) + "</b>" : ""}${!semNova && Math.abs(c.outros) >= 1 ? " · outros R$ " + fmtR(c.outros, 2) : ""}</small>
        ${c.resq ? `<small>Nota do mês R$ ${fmtR(-(c.nota - c.resq), 2)} + resquícios R$ ${fmtR(-c.resq, 2)}</small>` : ""}
        ${semNova ? "" : saldoLinha(cc)}</button>`).join("") + `</div>`;
  const ab = S.centroAberto && cs[S.centroAberto];
  if (ab && !semNova) {
    const ls = ab.linhas.slice().sort((a, b) => Math.abs(b.valor) - Math.abs(a.valor));
    h += `<div class="res-linhas"><b>${esc(S.centroAberto)} — entrou no SAP depois do fechamento de ${nomeMes(k)} (${ls.length} lançamentos)</b>` +
      (ls.length ? ls.slice(0, 40).map(l => `<div><span>${esc(fmtData(l.entrada))}</span><span class="umalinha" title="${esc(l.texto || l.descClasse)}">${ehDaNota(l) ? '<span class="fa fa--ok">nota</span> ' : '<span class="fa fa--w">outro</span> '}${esc(l.texto || l.descClasse)}</span><span>${esc(l.usuario)}</span><b>R$ ${fmtR(l.valor, 2)}</b></div>`).join("") +
        (ls.length > 40 ? `<p class="muted">Mostrando os 40 maiores.</p>` : "")
        : '<p class="muted">Nada entrou no SAP para este centro depois do fechamento: a nota ainda não foi lançada nele.</p>') + `</div>`;
  }
  return h + `</div></div>`;
}
