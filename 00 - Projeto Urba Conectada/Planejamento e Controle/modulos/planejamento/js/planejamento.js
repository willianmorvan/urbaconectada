/* =====================================================================
   PLANEJAMENTO — visão do cronograma de cada obra (só leitura)
   Dados: pasta Planejamento\<Obra>\<aaaa-mm-dd>.json, gravados pela macro
   do MS Project (macro-project\Publicador.bas) a cada "Salvar".
   aaaa-mm-dd = data de status do cronograma.
   ===================================================================== */
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const norm = s => String(s == null ? "" : s).normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
const DIA = 86400000;
const dt = s => s ? new Date(s + "T00:00:00") : null;
const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const somaDias = (s, n) => iso(new Date(dt(s).getTime() + n * DIA));
const difDias = (a, b) => a && b ? Math.round((dt(a) - dt(b)) / DIA) : null;
const fmtD = s => s ? s.slice(8, 10) + "/" + s.slice(5, 7) + "/" + s.slice(0, 4) : "—";
const fmtP = n => n == null ? "—" : Math.round(n) + "%";
const hoje = () => iso(new Date());

// nomes de marcos documentais e de aprovação (comparação sem acento, em maiúsculas)
const RX_DOC = /\bTVO\b|HABITE|AVCB|ACEITE|TERMO|LICEN|\bLO\b|LICENCA|APROVA|CONCESSION|ENERGIZ|CODAU|CAESB|SABESP|CEMIG|COPASA|CPFL|ENEL|EQUATORIAL|SANEAGO|DAE\b|SAAE|OUTORGA|REGISTRO|ALVARA|DECRETO|VISTORIA|RECEBIMENTO|DOACAO|AUTARQUIA|PREFEITURA/;
const RX_GRUPO_MARCOS = /^MARCOS?$|^MARCOS (DO|DA|DE) (EMPREENDIMENTO|OBRA|PROJETO)/;
const LIM_PDF = { proximas: 30, critico: 25, vencidas: 12 };

/* Padrões (24/11/2026, pedido do gestor): ficam em Banco de dados\Cronograma\_padrao_planejamento.json.
   Sem o arquivo, a página usa estes valores. */
const ARQ_PADRAO = "_padrao_planejamento.json";
const PADRAO = {
  titulo_relatorio: "Prazo da Obra",
  grupo_aprovacoes: { nome_padrao: "Aprovações · TVO e Habite-se", nomes_aceitos: ["Aprovações · TVO e Habite-se", "Aprovações TVO e Habite-se", "TVO e Habite-se", "TVOs e Habite-se", "TVO & Habite-se", "TVO"], aceitar_nomes_comecando_com: ["TVO", "Aprovações TVO"] },
  farol: { atencao_ate_dias: 30 },
  defasagem: { atencao_acima_dias: 31, alerta_acima_dias: 45 },
  contrato: { tolerancia_dias: 180, pasta: "Dashboard Gestão de Obras", arquivo: "Cadastro de Obras.xlsx", aba: "dCRI", coluna_obra: "Empreendimento", coluna_data: "Tvo Contrato Cliente",
    nomes_no_cadastro: {}, datas_manuais: {} },
  pdf: { linhas_caminho_critico: 10, linhas_atrasos: 10, linhas_documentos: 14 },
  amp: { aba: "1. AMP (BI)", linha_cabecalho: 2, meses_ritmo: 3 },
  ocultar_obras: { comecando_com: ["EAP"], nomes: [], juntar_copias_com_data: true }
};
let CFG = PADRAO;
function usarPadrao(c){
  c = c && typeof c === "object" ? c : {};
  const g = Object.assign({}, PADRAO.grupo_aprovacoes, c.grupo_aprovacoes || {});
  CFG = { titulo_relatorio: c.titulo_relatorio || PADRAO.titulo_relatorio, grupo_aprovacoes: g,
    farol: Object.assign({}, PADRAO.farol, c.farol || {}), defasagem: Object.assign({}, PADRAO.defasagem, c.defasagem || {}),
    contrato: Object.assign({}, PADRAO.contrato, c.contrato || {}), pdf: Object.assign({}, PADRAO.pdf, c.pdf || {}), amp: Object.assign({}, PADRAO.amp, c.amp || {}),
    ocultar_obras: Object.assign({}, PADRAO.ocultar_obras, c.ocultar_obras || {}) };
}
// 25/11/2026: tira da lista as pastas que não são obra (ex.: "EAP Macro…") e as cópias do mesmo cronograma com data no nome
// ("Parque Vista da Serra - 20261117"): fica só a de status mais recente, com o nome sem a data. Regras em _padrao_planejamento.json › ocultar_obras.
function filtrarObras(){
  const O = CFG.ocultar_obras || {}, nm = x => norm(x || "");
  const ini = (O.comecando_com || []).map(nm), exatos = (O.nomes || []).map(nm);
  let l = S.obras.filter(o => { const n = nm(o.nome), p = nm(o.pasta); return !ini.some(i => i && (n.startsWith(i) || p.startsWith(i))) && !exatos.includes(n) && !exatos.includes(p); });
  if (O.juntar_copias_com_data !== false) {
    const base = o => String(o.nome || o.pasta).replace(/\s*[-–_]\s*\d{8}\s*$/, "").trim();
    const st = o => { const r = o.retratos[0], d = (r.cache && r.cache.d) || r.resumo; return (d && d.dataStatus) || r.data || ""; };
    const grupos = {};
    l.forEach(o => { (grupos[nm(base(o))] = grupos[nm(base(o))] || []).push(o); });
    l = Object.values(grupos).map(g => { g.sort((a, b) => st(b).localeCompare(st(a))); if (g.length > 1) g[0].nome = base(g[0]); return g[0]; });
    l.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  }
  S.obras = l;
}

/* =====================================================================
   DATA DE CONTRATO (Etapa 2, 24/11/2026): Cadastro de Obras.xlsx › aba dCRI › "Tvo Contrato Cliente"
   (a mesma que o Painel usa no "TVO / Habite-se x Contrato"). Lido da pasta da equipe, sem mexer no arquivo.
   O nome da obra no cronograma é ligado ao do cadastro por: datas_manuais › nomes_no_cadastro › nome igual ›
   dLocalizacaoObras (NomeFiltroObra / ConexãoFisicoGeral → Obra) › um nome contido no outro (só se for único).
   ===================================================================== */
// zip só para leitura: índice das entradas e leitura de uma entrada por vez (Curva das Obras tem ~7 MB e 36 abas)
function zipIndice(buffer){
  const v = new DataView(buffer), u8 = new Uint8Array(buffer), dec = new TextDecoder();
  let e = buffer.byteLength - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error("o arquivo não é um Excel (.xlsx) válido");
  let p = v.getUint32(e + 16, true); const n = v.getUint16(e + 10, true), ent = {};
  for (let i = 0; i < n; i++) {
    const ln = v.getUint16(p + 28, true), lx = v.getUint16(p + 30, true), lc = v.getUint16(p + 32, true);
    ent[dec.decode(u8.subarray(p + 46, p + 46 + ln))] = { met: v.getUint16(p + 10, true), tam: v.getUint32(p + 20, true), off: v.getUint32(p + 42, true) };
    p += 46 + ln + lx + lc;
  }
  return { tem: nome => !!ent[nome], texto: async nome => {
    const x = ent[nome]; if (!x) return "";
    const ini = x.off + 30 + v.getUint16(x.off + 26, true) + v.getUint16(x.off + 28, true), dados = u8.subarray(ini, ini + x.tam);
    if (x.met === 0) return dec.decode(dados);
    return new Response(new Blob([dados]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
  } };
}
// abas pedidas → linhas como objetos (cabeçalho na linha linhaCab, 1 = primeira); números das células com fórmula vêm do valor guardado
async function lerAbasXlsx(buffer, abas, linhaCab){
  const z = zipIndice(buffer);
  const xml = s => new DOMParser().parseFromString(s || "<x/>", "application/xml"), tg = (no, nm) => Array.from(no.getElementsByTagNameNS("*", nm));
  const alvo = {}; tg(xml(await z.texto("xl/_rels/workbook.xml.rels")), "Relationship").forEach(r => alvo[r.getAttribute("Id")] = r.getAttribute("Target"));
  const ss = tg(xml(await z.texto("xl/sharedStrings.xml")), "si").map(si => tg(si, "t").filter(t => !t.parentNode || t.parentNode.localName !== "rPh").map(x => x.textContent).join(""));
  const col = ref => { let c = 0; for (const ch of ref.replace(/\d+/g, "")) c = c * 26 + ch.charCodeAt(0) - 64; return c - 1; };
  const res = {};
  for (const sh of tg(xml(await z.texto("xl/workbook.xml")), "sheet")) {
    const nome = sh.getAttribute("name"); if (!abas.includes(nome)) continue;
    const rid = sh.getAttribute("r:id") || Array.from(sh.attributes).find(a => /:id$/.test(a.name)).value;
    const cam = ("xl/" + alvo[rid]).replace(/^xl\/\/?xl\//, "xl/").replace("xl//", "xl/");
    const linhas = tg(xml(await z.texto(cam)), "row").map(r => { const l = []; tg(r, "c").forEach(c => {
      const tp = c.getAttribute("t"), vv = tg(c, "v")[0], v = vv ? vv.textContent : null;
      l[col(c.getAttribute("r"))] = tp === "s" ? ss[+v] : tp === "inlineStr" ? tg(c, "t").map(x => x.textContent).join("") : tp === "str" || tp === "e" ? v : v == null ? null : +v; }); return l; });
    linhas.splice(0, (linhaCab || 1) - 1);
    const cab = (linhas.shift() || []).map(x => String(x == null ? "" : x).trim());
    res[nome] = linhas.map(l => { const o = {}; cab.forEach((h, i) => { if (h) o[h] = l[i] == null ? null : l[i]; }); return o; });
  }
  return res;
}
const serialParaIso = n => typeof n === "number" && n > 20000 && n < 80000 ? iso(new Date(Date.UTC(1899, 11, 30) + n * DIA + new Date().getTimezoneOffset() * 60000)) : null;
async function lerContratos(){
  const C = CFG.contrato;
  try {
    let pasta = S.pastaDash || null;
    if (!pasta && window.UCPastas && UCPastas.pasta) pasta = await UCPastas.pasta([C.pasta]);
    if (!pasta) { S.contratos = { erro: "pasta “" + C.pasta + "” não liberada" }; return; }
    const f = await (await pasta.getFileHandle(C.arquivo)).getFile();
    const abas = await lerAbasXlsx(await f.arrayBuffer(), [C.aba, "dLocalizacaoObras"]);
    const linhas = (abas[C.aba] || []).map(r => ({ nome: String(r[C.coluna_obra] || "").trim(), data: serialParaIso(r[C.coluna_data]) })).filter(r => r.nome);
    S.contratos = { linhas, loc: abas.dLocalizacaoObras || [], arquivo: C.arquivo, em: fmtD(iso(new Date(f.lastModified))) };
  } catch (e) { S.contratos = { erro: e.name === "NotFoundError" ? "“" + C.arquivo + "” não encontrado em “" + C.pasta + "”" : e.message }; }
}
/* =====================================================================
   AMP (Etapa 3, 24/11/2026): Dashboard Gestão de Obras › Curva das Obras › <ano> › arquivo do mês mais recente
   › aba "1. AMP (BI)" (a mesma que o Painel usa na fBP_AMP). Linhas Tipo AMP (realizado acumulado até o
   "Mês Relatório") e BP (previsto acumulado), uma coluna por mês. Lido só para consulta; fica guardado no navegador.
   ===================================================================== */
const MES_ABR = { JAN: 1, FEV: 2, MAR: 3, ABR: 4, MAI: 5, JUN: 6, JUL: 7, AGO: 8, SET: 9, OUT: 10, NOV: 11, DEZ: 12 };
const NOME_MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
function mesDoArquivoCurva(nome){ const m = /-\s*(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)\s*-\s*(\d{2})\b/i.exec(nome); return m ? (2000 + +m[2]) * 100 + MES_ABR[m[1].toUpperCase()] : 0; }
const ym = s => s ? s.slice(0, 7) : null;
const somaMes = (m, n) => { let a = +m.slice(0, 4), b = +m.slice(5, 7) - 1 + n; a += Math.floor(b / 12); b = ((b % 12) + 12) % 12; return a + "-" + String(b + 1).padStart(2, "0"); };
const fimDoMes = m => iso(new Date(+m.slice(0, 4), +m.slice(5, 7), 0));
const fmtMes = m => m ? NOME_MES[+m.slice(5, 7) - 1] + "/" + m.slice(2, 4) : "—";
const fmtPct1 = x => x == null ? "—" : (Math.round(x * 1000) / 10).toFixed(1).replace(".", ",") + "%";
async function lerAmp(){
  try {
    let pasta = S.pastaCurva || null;
    if (!pasta && window.UCPastas && UCPastas.pasta) pasta = await UCPastas.pasta("dashCurva");
    if (!pasta) { S.amp = { erro: "pasta “Curva das Obras” não liberada" }; return; }
    const anos = []; for await (const e of pasta.values()) if (e.kind === "directory" && /^\d{4}$/.test(e.name)) anos.push(e);
    anos.sort((a, b) => b.name.localeCompare(a.name));
    let arq = null;
    for (const a of anos) {
      const fs = []; for await (const f of a.values()) if (f.kind === "file" && /\.xlsx$/i.test(f.name) && !/^~\$/.test(f.name)) fs.push(f);
      if (!fs.length) continue;
      const meta = await Promise.all(fs.map(async f => ({ h: f, mes: mesDoArquivoCurva(f.name), lm: (await f.getFile()).lastModified })));
      meta.sort((x, y) => y.mes - x.mes || y.lm - x.lm); arq = meta[0].h; break;
    }
    if (!arq) { S.amp = { erro: "nenhuma Curva das Obras encontrada" }; return; }
    const f = await arq.getFile(), chave = "planejamento:amp:" + arq.name + "|" + f.size + "|" + f.lastModified, A = CFG.amp;
    let dados = window.UC && UC.cache ? await UC.cache.ler(chave) : null;
    if (!dados || !dados.linhas) {
      const abas = await lerAbasXlsx(await f.arrayBuffer(), [A.aba], +A.linha_cabecalho || 2);
      if (!abas[A.aba]) throw new Error("a Curva " + arq.name + " não tem a aba " + A.aba);
      const linhas = abas[A.aba].filter(r => r.Tipo === "AMP" || r.Tipo === "BP").map(r => {
        const m = {}; for (const k in r) if (/^\d{5}$/.test(k) && typeof r[k] === "number") m[ym(serialParaIso(+k))] = r[k];
        return { con: String(r["Conexão BI"] || "").trim(), obra: String(r.OBRA || "").trim(), tipo: r.Tipo, rel: ym(serialParaIso(r["Mês Relatório"])), m };
      });
      dados = { linhas, arquivo: arq.name };
      if (window.UC && UC.cache) UC.cache.gravar(chave, dados);
    }
    S.amp = dados;
  } catch (e) { S.amp = { erro: e.message }; }
}
// liga o nome do cronograma a linhas de outra base (Cadastro, Curva): de-para do padrão › nome igual › dLocalizacaoObras › nome contido (só se único)
function ligarObra(itens, nomesDe, obra){
  const C = CFG.contrato, K = S.contratos, igual = n => itens.filter(l => nomesDe(l).some(x => x && canon(x) === canon(n)));
  let r = [];
  const apel = Object.keys(C.nomes_no_cadastro || {}).find(k => canon(k) === canon(obra));
  if (apel) r = igual(C.nomes_no_cadastro[apel]);
  if (!r.length) r = igual(obra);
  if (!r.length && K && K.loc) for (const l of K.loc) if ([l.NomeFiltroObra, l["ConexãoFisicoGeral"], l.Obra].some(x => x && canon(x) === canon(obra))) { r = igual(l.Obra); if (r.length) break; }
  if (!r.length) {
    const ok = x => x && canon(x).length > 3 && (canon(obra).includes(canon(x)) || canon(x).includes(canon(obra)));
    const achados = new Set(); itens.forEach(l => nomesDe(l).forEach(x => { if (ok(x)) achados.add(canon(x)); }));
    if (achados.size === 1) { const n = [...achados][0]; r = itens.filter(l => nomesDe(l).some(x => x && canon(x) === n)); }
  }
  return r;
}
function ampDe(nomes){
  const K = S.amp;
  if (!K || !K.linhas) return { erro: K && K.erro ? K.erro : "Curva das Obras ainda não lida" };
  for (const n of [].concat(nomes).filter(Boolean)) {
    // várias "Conexão BI" podem ter a mesma OBRA (ex.: Five Funada, Estilo e Essência Urba Prudente): vale a que tem conexão = obra
    const r = ligarObra(K.linhas, l => [l.con, l.obra], n).sort((x, y) => (canon(y.con) === canon(y.obra)) - (canon(x.con) === canon(x.obra)));
    const a = r.find(l => l.tipo === "AMP"), b = r.find(l => l.tipo === "BP");
    if (!a) continue;
    const rel = a.rel || Object.keys(a.m).sort().pop(), real = Object.keys(a.m).filter(m => m <= rel).sort();
    const ult = real.filter(m => a.m[m] != null).pop();
    return { nome: a.con || a.obra, rel: ult, amp: a.m, bp: b ? b.m : {}, real: real.filter(m => a.m[m] != null), arquivo: K.arquivo, valor: ult ? a.m[ult] : null, bpValor: b && ult ? b.m[ult] : null };
  }
  return { erro: "obra não encontrada na aba " + CFG.amp.aba + " da Curva das Obras" };
}
// avanço físico previsto pelo cronograma vigente: atividades de obra (até o término de obra), peso = duração em dias
function curvaCronograma(d){
  const fim = d.finais.termino ? d.finais.termino.termino : d.projeto.termino;
  const T = d.ativas.filter(t => !t.resumo && !t.marco && t.inicio && t.termino && t.termino <= fim).map(t => { const a = dt(t.inicio).getTime(), b = dt(t.termino).getTime() + DIA; return { a, b, w: Math.max(1, (b - a) / DIA) }; });
  const W = T.reduce((s, t) => s + t.w, 0);
  return { fim, f: x => { if (!W) return 1; const X = dt(x).getTime(); let s = 0; for (const t of T) s += t.w * Math.min(1, Math.max(0, (X - t.a) / (t.b - t.a))); return s / W; } };
}
function projecaoAvanco(d, A){
  if (!A || A.erro || A.valor == null) return null;
  const base = A.rel, a0 = Math.min(1, A.valor), C = curvaCronograma(d), c0 = C.f(fimDoMes(base));
  const fimM = ym(C.fim), proj = [{ m: base, v: a0 }];
  if (fimM > base) for (let m = somaMes(base, 1); m <= fimM; m = somaMes(m, 1)) {
    const c = C.f(fimDoMes(m)), v = c0 >= 0.999 ? (m === fimM ? 1 : a0) : a0 + (1 - a0) * Math.max(0, (c - c0) / (1 - c0));
    proj.push({ m, v: Math.min(1, v) });
  }
  // ritmo real: média dos últimos N meses realizados
  const n = +CFG.amp.meses_ritmo || 3, ref = somaMes(base, -n), vRef = A.amp[ref];
  let ritmo = null;
  if (vRef != null && a0 < 1) {
    const passo = (a0 - vRef) / n;
    if (passo > 0.0005) { const faltam = Math.ceil((1 - a0) / passo); ritmo = { passo, fim: somaMes(base, faltam), meses: faltam, serie: Array.from({ length: Math.min(faltam, 120) + 1 }, (_, k) => ({ m: somaMes(base, k), v: Math.min(1, a0 + passo * k) })) }; }
    else ritmo = { passo: Math.max(0, passo), fim: null, meses: null, serie: [] };
  }
  return { base, a0, proj, fimCron: C.fim, ritmo };
}
function blocoAvanco(d, A, J){
  if (!A || A.erro) return bloco("Avanço físico (AMP)", "", '<p class="vazio">Sem AMP para esta obra: ' + esc(A ? A.erro : "") + ".</p>");
  const todos = Object.keys(A.amp).concat(Object.keys(A.bp)).sort();
  const ini = (A.real.find(m => A.amp[m] > 0) || todos[0]), fimProj = J ? J.proj[J.proj.length - 1].m : A.rel;
  let fim = [fimProj, J && J.ritmo && J.ritmo.fim ? J.ritmo.fim : null, A.rel].filter(Boolean).sort().pop();
  if (fim > somaMes(A.rel, 48)) fim = somaMes(A.rel, 48);
  const lista = []; for (let m = somaMes(ini, -1); m <= fim; m = somaMes(m, 1)) lista.push(m);
  const W = 1000, H = 250, L = 46, R = 14, Tp = 14, B = 34, n = Math.max(1, lista.length - 1);
  const x = m => (L + (lista.indexOf(m) / n) * (W - L - R)).toFixed(1), y = v => (Tp + (1 - v) * (H - Tp - B)).toFixed(1);
  const linha = (pts, cls) => pts.length > 1 ? '<polyline class="' + cls + '" points="' + pts.filter(p => lista.includes(p.m) && p.v != null).map(p => x(p.m) + "," + y(p.v)).join(" ") + '"/>' : "";
  let s = '<svg class="av" viewBox="0 0 ' + W + " " + H + '">';
  for (const v of [0, .25, .5, .75, 1]) s += '<line class="av__g" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text class="av__t" x="' + (L - 6) + '" y="' + (+y(v) + 4) + '" text-anchor="end">' + v * 100 + "%</text>";
  lista.forEach((m, i) => { if (m.slice(5) === "01" || i === 0) s += '<text class="av__t" x="' + x(m) + '" y="' + (H - 14) + '" text-anchor="middle">' + (m.slice(5) === "01" ? m.slice(0, 4) : fmtMes(m)) + "</text>"; });
  s += '<line class="av__hoje" x1="' + x(A.rel) + '" x2="' + x(A.rel) + '" y1="' + Tp + '" y2="' + (H - B) + '"/><text class="av__t av__t--h" x="' + x(A.rel) + '" y="' + (Tp - 3) + '" text-anchor="middle">AMP de ' + fmtMes(A.rel) + "</text>";
  s += linha(lista.map(m => ({ m, v: A.bp[m] })).filter(p => p.v != null), "av__bp");
  if (J && J.ritmo && J.ritmo.serie.length) s += linha(J.ritmo.serie, "av__rt");
  if (J) s += linha(J.proj, "av__pj");
  s += linha(A.real.map(m => ({ m, v: A.amp[m] })), "av__real");
  s += '<circle class="av__pt" cx="' + x(A.rel) + '" cy="' + y(Math.min(1, A.valor)) + '" r="5"/></svg>';
  const leg = '<div class="legenda"><span><i class="lg lg--real"></i>AMP realizada</span><span><i class="lg lg--bp"></i>previsto (BP)</span>' + (J ? '<span><i class="lg lg--pj"></i>projeção pelo cronograma vigente</span>' : "") + (J && J.ritmo && J.ritmo.serie.length ? '<span><i class="lg lg--rt"></i>no ritmo dos últimos ' + (+CFG.amp.meses_ritmo || 3) + " meses</span>" : "") + "</div>";
  let txt = "";
  if (J) {
    const dif = J.ritmo && J.ritmo.fim ? Math.round(difDias(fimDoMes(J.ritmo.fim), J.fimCron) / 30.4) : null;
    txt = '<div class="av__txt">Projeção pelo cronograma: <b>100% em ' + fmtD(J.fimCron) + "</b> (término de obra). " +
      (J.ritmo ? (J.ritmo.fim ? "No ritmo real dos últimos " + (+CFG.amp.meses_ritmo || 3) + " meses (" + fmtPct1(J.ritmo.passo).replace("%", "") + " ponto(s) por mês), chega a 100% em <b>" + fmtMes(J.ritmo.fim) + "</b>" +
        (dif == null ? "" : dif > 1 ? ' — <span class="crit">' + dif + " meses depois do cronograma</span>: o cronograma pede um ritmo maior que o atual." : dif < -1 ? " — " + (-dif) + " meses antes do cronograma." : " — em linha com o cronograma.") :
        "No ritmo dos últimos meses a AMP está parada: não é possível projetar o fim pelo ritmo real.") : "") + "</div>";
  }
  const desv = A.bpValor != null ? A.valor - A.bpValor : null;
  return bloco("Avanço físico (AMP) e projeção até o fim", "Curva das Obras " + fmtMes(A.rel) + " · “" + esc(A.nome) + "” · " + fmtPct1(A.valor) + " realizado" + (A.bpValor != null ? " × " + fmtPct1(A.bpValor) + " previsto (" + (desv >= 0 ? "+" : "−") + fmtPct1(Math.abs(desv)).replace("%", "") + " p.p.)" : ""),
    s + leg + txt, "bloco--avanco");
}
function cardAmp(A, p){
  if (!A || A.erro) return '<div class="card n"><small>AMP (avanço físico)</small><b>—</b><span>' + esc(A ? A.erro : "") + "<br>cronograma: " + fmtP(p.pct) + " concluído</span></div>";
  const desv = A.bpValor != null ? A.valor - A.bpValor : null, c = desv == null ? "" : desv >= -0.005 ? "" : desv >= -0.05 ? "w" : "r";
  return '<div class="card ' + c + '"><small>AMP real × previsto</small><b>' + fmtPct1(A.valor) + (A.bpValor != null ? ' <span class="card__x">× ' + fmtPct1(A.bpValor) + "</span>" : "") + "</b><span>Curva das Obras de " + fmtMes(A.rel) +
    (desv != null ? '<br><span class="fa fa--' + (c || "ok") + '">' + (Math.abs(desv) < 0.0005 ? "no previsto" : (desv > 0 ? "+" : "−") + fmtPct1(Math.abs(desv)).replace("%", "") + " p.p. " + (desv > 0 ? "à frente" : "abaixo")) + "</span>" : "") + "</span></div>";
}

function contratoDe(obra){
  const C = CFG.contrato, K = S.contratos;
  const man = Object.keys(C.datas_manuais || {}).find(k => canon(k) === canon(obra));
  if (man && C.datas_manuais[man]) return { data: C.datas_manuais[man], fonte: "data informada no arquivo de padrões" };
  if (!K || !K.linhas) return { data: null, fonte: K && K.erro ? "Cadastro de Obras: " + K.erro : "Cadastro de Obras ainda não lido" };
  const porNome = n => K.linhas.filter(l => canon(l.nome) === canon(n));
  let ach = [];
  const apel = Object.keys(C.nomes_no_cadastro || {}).find(k => canon(k) === canon(obra));
  if (apel) ach = porNome(C.nomes_no_cadastro[apel]);
  if (!ach.length) ach = porNome(obra);
  if (!ach.length) for (const r of K.loc) if ([r.NomeFiltroObra, r["ConexãoFisicoGeral"], r.Obra].some(x => x && canon(x) === canon(obra))) { ach = porNome(r.Obra); if (ach.length) break; }
  if (!ach.length) { const c = K.linhas.filter(l => canon(l.nome).length > 3 && (canon(obra).includes(canon(l.nome)) || canon(l.nome).includes(canon(obra)))); if (c.length === 1) ach = c; }
  if (!ach.length) return { data: null, fonte: "obra não encontrada na aba " + C.aba + " do Cadastro de Obras" };
  const l = ach[0];
  return { data: l.data, fonte: "Cadastro de Obras › " + C.aba + " › “" + l.nome + "”" + (l.data ? "" : " (sem data)") };
}
async function lerPadrao(){
  try {
    let t = await (await (await S.pasta.getFileHandle(ARQ_PADRAO)).getFile()).text();
    if (t.charCodeAt(0) === 0xFEFF) t = t.slice(1);
    usarPadrao(JSON.parse(t));
  } catch (e) { if (e.name !== "NotFoundError") mensagem("aviso", "Não foi possível ler " + ARQ_PADRAO + " (" + e.message + "). Usando o padrão."); usarPadrao(null); }
}
// nome comparável: sem acento, sem pontuação, "&" = "E"
const canon = s => norm(s).replace(/&/g, " E ").replace(/[^A-Z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
function ehGrupoAprovacoes(nome){
  const n = canon(nome), g = CFG.grupo_aprovacoes;
  if ((g.nomes_aceitos || []).some(x => canon(x) === n)) return true;
  return (g.aceitar_nomes_comecando_com || []).some(x => x && n.startsWith(canon(x)));
}

function mensagem(tipo, texto){
  const d = document.createElement("div");
  d.className = "m-" + tipo; d.textContent = texto; d.title = "Clique para fechar";
  d.onclick = () => d.remove();
  $("msgs").appendChild(d);
  setTimeout(() => d.remove(), tipo === "ok" ? 8000 : 25000);
}
function carregando(sim, txt){ $("carregando").hidden = !sim; if (txt) $("carregando").textContent = txt; }
function irPara(t){ document.body.className = "tela-" + t; window.scrollTo(0, 0); }

/* ---------------- estado ---------------- */
const S = { pasta: null, estado: "", obras: [], vista: "geral", obra: "", data: "", janela: 15, soRetrato: false, lendo: null, pastaNome: "", marcaMostrada: "", contratos: null, pastaDash: null, amp: null, pastaCurva: null };

/* =====================================================================
   PASTA (mesmo banco do navegador usado pela Apuração e pelo Gerencial)
   ===================================================================== */
const temPasta = !!window.showDirectoryPicker;
function bancoPastas(){
  return new Promise((res, rej) => {
    const rq = indexedDB.open("apuracaoObras", 2);
    rq.onupgradeneeded = () => {
      const db = rq.result;
      if (!db.objectStoreNames.contains("pastas")) db.createObjectStore("pastas");
      if (!db.objectStoreNames.contains("indice")) db.createObjectStore("indice");
    };
    rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error);
  });
}
async function dbGet(chave){ try { const db = await bancoPastas(); return await new Promise(r => { const g = db.transaction("pastas").objectStore("pastas").get(chave); g.onsuccess = () => r(g.result || null); g.onerror = () => r(null); }); } catch (e) { return null; } }
async function dbPut(chave, valor){ try { const db = await bancoPastas(); await new Promise(r => { const tx = db.transaction("pastas", "readwrite"); tx.objectStore("pastas").put(valor, chave); tx.oncomplete = r; tx.onerror = r; }); } catch (e) {} }
async function permissao(h, pedir){
  try { let p = await h.queryPermission({ mode: "read" }); if (p !== "granted" && pedir) p = await h.requestPermission({ mode: "read" }); return p; }
  catch (e) { return "denied"; }
}
function statusPasta(){
  const h = S.pasta;
  $("ptPL").className = "pasta" + (S.estado === "ok" ? " ok" : "");
  $("stPL").textContent = !temPasta ? "este navegador não permite conectar pastas (use o Edge atualizado)" : !h ? "não conectada" : S.estado === "ok" ? "✓ conectada: " + h.name : h.name + " · clique em Liberar acesso";
  $("btnPL").textContent = h ? "Trocar" : "Conectar";
  $("btnLibPL").hidden = S.estado !== "pedir";
  $("btnContinuar").disabled = S.estado !== "ok";
}
async function conectarPasta(){
  try {
    const h = await window.showDirectoryPicker({ id: "planejamento", mode: "read" });
    S.pasta = h; await dbPut("planejamento", h); S.estado = "ok";
  } catch (e) { if (e.name !== "AbortError") mensagem("erro", "Não foi possível conectar a pasta: " + e.message); }
  statusPasta();
}
async function liberarPasta(){ S.estado = (await permissao(S.pasta, true)) === "granted" ? "ok" : "pedir"; statusPasta(); }

/* =====================================================================
   LEITURA DOS CRONOGRAMAS PUBLICADOS
   ===================================================================== */
// várias obras ao mesmo tempo (pre-carregar.js); sem ele, uma por uma
const paralelo = (itens, fn) => window.UC ? UC.emParalelo(itens, 6, fn) : itens.reduce(async (ac, x, i) => { const l = await ac; l.push(await fn(x, i)); return l; }, Promise.resolve([]));
async function lerIndice(){
  const pastas = [];
  for await (const e of S.pasta.values()) if (e.kind === "directory" && !/^[_.~$]/.test(e.name)) pastas.push(e);
  const obras = (await paralelo(pastas, async e => {
    const retratos = [];
    try {
      for await (const f of e.values()) if (f.kind === "file" && /^\d{4}-\d{2}-\d{2}\.json$/i.test(f.name)) retratos.push({ data: f.name.slice(0, 10), h: f, pasta: e.name });
    } catch (err) { return null; }
    if (!retratos.length) return null;
    retratos.sort((a, b) => b.data.localeCompare(a.data));
    const antiga = S.obras.find(o => o.pasta === e.name);   // reaproveita o que já foi lido
    if (antiga) retratos.forEach(r => { const v = antiga.retratos.find(x => x.data === r.data); if (v && (!r.h.git || v.h?.sha === r.h.sha)) r.cache = v.cache; });
    return { pasta: e.name, nome: e.name, retratos: retratos };
  })).filter(Boolean);
  obras.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  S.obras = obras;
}
const chaveTexto = r => "planejamento:" + (S.pasta ? S.pasta.name : S.pastaNome) + "/" + r.pasta + "/" + r.data;
async function lerRetrato(r){
  // Abrir na hora (24/11/2026): só com o retrato (pasta ainda não lida) usa o texto que ficou guardado no navegador
  if (!r.h) {
    const c = window.UC ? await UC.cache.ler(chaveTexto(r)) : null;
    if (!c || typeof c.v !== "string") throw new Error("a pasta ainda não foi lida");
    let t = c.v; if (t.charCodeAt(0) === 0xFEFF) t = t.slice(1);
    const d0 = JSON.parse(t); preparar(d0); d0.marca = c.k;
    r.cache = { k: null, d: d0 };
    return d0;
  }
  const f = await r.h.getFile(), k = f.lastModified + "|" + f.size;
  if (r.cache && r.cache.k === k) return r.cache.d;
  // o texto fica guardado no navegador: reabrir a página não relê (nem baixa do OneDrive) o cronograma que não mudou
  // A demonstração guarda apenas a branch. O conteúdo do Git fica na memória da página.
  let txt = window.UC && !r.h.git ? await UC.lerComCache(chaveTexto(r), f, a => a.text()) : await f.text();
  if (txt.charCodeAt(0) === 0xFEFF) txt = txt.slice(1);
  const d = JSON.parse(txt);
  if (r.h.git && (!Array.isArray(d?.tarefas) || !d.projeto || d.dataStatus !== r.data))
    throw new Error("Conteúdo ou data de status incompatível com " + r.h.name);
  preparar(d);
  d.marca = f.size + "|" + f.lastModified;
  r.cache = { k: k, d: d };
  return d;
}
async function lerTudo(sil){
  if (!sil) carregando(true, "Lendo cronogramas…");
  try {
    await lerPadrao();
    await Promise.all([lerIndice(), lerContratos(), lerAmp()]);
    const falhas = (await paralelo(S.obras, async o => {
      try { const d = await lerRetrato(o.retratos[0]); if (d.obra) o.nome = d.obra; return null; }
      catch (e) { return o.pasta + " (" + e.message + ")"; }
    })).filter(Boolean);
    filtrarObras();
    if (falhas.length) mensagem("aviso", "Não foi possível ler: " + falhas.join("; "));
    return falhas;
  } finally { carregando(false); }
}

/* ---------- ABRIR NA HORA (24/11/2026) ----------
   Retrato pequeno: a lista de obras, as datas de status e o resumo da última publicação de cada uma (o que "Todas as obras" mostra).
   O cronograma inteiro de cada obra NÃO entra: o texto já fica no cache do navegador (UC.lerComCache, "planejamento:<pasta>/<obra>/<data>").
   Ao abrir, "Todas as obras" aparece na hora com o retrato; a leitura da pasta vem logo depois e atualiza. */
const CH_RETRATO = "planejamento:retrato";
const resumoFinal = t => t ? { termino: t.termino, terminoLB: t.terminoLB } : null;
function guardarRetrato(){
  if (!window.UC || !UC.cache || !S.pasta) return;
  const obras = S.obras.map(o => {
    const d = o.retratos[0].cache && o.retratos[0].cache.d;
    return { pasta: o.pasta, nome: o.nome, datas: o.retratos.map(r => r.data),
      resumo: d ? { obra: d.obra, dataStatus: d.dataStatus, projeto: { pct: d.projeto.pct, inicio: d.projeto.inicio, termino: d.projeto.termino, terminoLB: d.projeto.terminoLB },
        finais: { tvo: resumoFinal(d.finais.tvo), habite: resumoFinal(d.finais.habite) }, publicadoEm: d.publicadoEm, nomeAnalista: d.nomeAnalista, publicadoPor: d.publicadoPor } : null };
  });
  UC.cache.gravar(CH_RETRATO, { v: 1, pastaNome: S.pasta.name, obras, padrao: CFG, contratos: S.contratos && S.contratos.linhas ? S.contratos : null, amp: S.amp && S.amp.linhas ? S.amp : null });
}
async function usarRetrato(){
  if (!window.UC || !UC.cache) return false;
  const r = await UC.cache.ler(CH_RETRATO);
  if (!r || r.v !== 1 || !Array.isArray(r.obras)) return false;
  S.pastaNome = r.pastaNome || "";
  if (r.padrao) usarPadrao(r.padrao);
  if (r.contratos) S.contratos = r.contratos;
  if (r.amp) S.amp = r.amp;
  S.obras = r.obras.map(o => ({ pasta: o.pasta, nome: o.nome, retratos: (o.datas || []).map((data, i) => ({ data, pasta: o.pasta, resumo: i === 0 ? o.resumo : null })) })).filter(o => o.retratos.length);
  filtrarObras();
  return true;
}
// redesenhar sozinho só quando a pessoa não está numa janela nem escolhendo/digitando; senão tenta de novo daqui a pouco
const podeRedesenhar = () => { const a = document.activeElement; return !document.querySelector("dialog[open]") && !(a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)); };
function quandoPuder(fn){ if (podeRedesenhar()) fn(); else setTimeout(() => quandoPuder(fn), 800); }
// depois da leitura em segundo plano: "Todas as obras" redesenha; a obra aberta só redesenha se o cronograma dela mudou
async function depoisDaLeitura(){
  if (S.vista !== "obra") return desenharGeral();
  const o = S.obras.find(x => x.pasta === S.obra), r = o && o.retratos.find(x => x.data === S.data);
  if (!r) return desenharGeral();
  try { const f = await r.h.getFile(); if (f.size + "|" + f.lastModified === S.marcaMostrada) { preencherSeletores(); return; } } catch (e) {}
  abrirObra(S.obra, S.data);
}

/* ---------- preparar um retrato: índices, marcos, datas finais ---------- */
function preparar(d){
  d.tarefas = d.tarefas || [];
  d.projeto = d.projeto || {};
  d.colunasTela = d.colunasTela || [];
  d.porId = new Map(d.tarefas.map(t => [t.id, t]));
  d.ativas = d.tarefas.filter(t => t.ativa !== false);
  d.colResp = d.colunasTela.findIndex(c => /^RESPONSAVEL/.test(norm(c.titulo)));
  d.colNome = d.colunasTela.findIndex(c => /^NOME/.test(norm(c.titulo)) || norm(c.campo) === "NAME");
  d.marcos = acharMarcos(d);
  d.aprovacoes = acharAprovacoes(d);
  d.finais = {
    termino: acharTermino(d),
    tvo: acharTarefa(d, /ENTREGA.*CLIENTE.*\bTVO\b/),
    habite: acharTarefa(d, /ENTREGA.*CLIENTE.*HABITE/)
  };
}
// pai imediato (para dar contexto à atividade)
function contexto(d, t){ const p = d.porId.get(t.pai); return p && p.nivel > 0 ? p.nome : ""; }
function responsavel(d, t){ return d.colResp >= 0 && t.tela ? (t.tela[d.colResp] || "") : ""; }
function acharTarefa(d, rx){
  const c = d.ativas.filter(t => rx.test(norm(t.nome)) && t.termino);
  c.sort((a, b) => a.nivel - b.nivel);
  return c[0] || null;
}
function acharTermino(d){
  const exata = acharTarefa(d, /^TERMINO (DE |DA )?OBRA$/);
  if (exata) return exata;
  const c = d.ativas.filter(t => /^TERMINO (DE |DA )?OBRA\b/.test(norm(t.nome)) && t.termino);
  c.sort((a, b) => b.termino.localeCompare(a.termino));
  return c[0] || null;
}
function acharMarcos(d){
  const L = d.ativas;
  const i = L.findIndex(t => t.resumo && t.nivel <= 3 && RX_GRUPO_MARCOS.test(norm(t.nome)) && !/CONTRATU/.test(norm(t.nome)));
  let lista = [];
  if (i >= 0) {
    const g = L[i];
    for (let k = i + 1; k < L.length && L[k].nivel > g.nivel; k++) if (!L[k].resumo) lista.push(L[k]);
  }
  const doGrupo = lista.length > 0;
  if (!doGrupo) lista = L.filter(t => t.marco && !t.resumo && RX_DOC.test(norm(t.nome)));
  return {
    doGrupo: doGrupo,
    lista: lista.map(t => ({ t: t, doc: RX_DOC.test(norm(t.nome)), farol: difDias(t.termino, t.terminoLB), concluido: t.pct >= 100 }))
  };
}

// grupo "Aprovações · TVO e Habite-se" (PCP-MAN-002): um subgrupo por autarquia/concessionária (CEMIG, CODAU, CAESB, Prefeitura…)
// nomes aceitos em _padrao_planejamento.json (24/11/2026: antes só achava nome começando com "TVO")
function acharAprovacoes(d){
  const L = d.ativas;
  const i = L.findIndex(t => t.resumo && t.nivel <= 3 && ehGrupoAprovacoes(t.nome));
  if (i < 0) return null;
  const g = L[i], filhos = [];
  for (let k = i + 1; k < L.length && L[k].nivel > g.nivel; k++) if (L[k].nivel === g.nivel + 1) filhos.push(L[k]);
  return { grupo: g, filhos: filhos };
}

/* ---------- farol ---------- */
function classeFarol(f){ return f == null ? "n" : f <= 0 ? "ok" : f <= (+CFG.farol.atencao_ate_dias || 30) ? "w" : "r"; }
// farol em texto (24/11/2026, pedido do gestor): "121 dias de atraso", "26 dias adiantado", mantendo a cor
const dias = n => n === 1 ? "1 dia" : n + " dias";
function farolTexto(f){ return f == null ? "sem linha de base" : f === 0 ? "no prazo" : f > 0 ? dias(f) + " de atraso" : dias(-f) + " adiantado"; }
function farolHtml(f){ return '<span class="fa fa--' + classeFarol(f) + '">' + farolTexto(f) + "</span>"; }
// defasagem do status em relação ao dia em que a página/PDF foi gerado
function idadeClasse(n){ const D = CFG.defasagem; return n > (+D.alerta_acima_dias || 45) ? "r" : n > (+D.atencao_acima_dias || 31) ? "w" : ""; }
function idadeHtml(ds){
  const n = difDias(hoje(), ds);
  if (n == null) return "";
  return '<span class="selo-idade ' + idadeClasse(n) + '" title="Dias entre a data de status e hoje">' + (n <= 0 ? "status de hoje" : dias(n) + " de defasagem") + "</span>";
}
function defasagemHtml(ds){
  const n = difDias(hoje(), ds);
  if (n == null) return "Sem data de status";
  if (n <= 0) return 'Status de <b>' + fmtD(ds) + '</b>, a mesma data da geração';
  return 'Status de <b>' + fmtD(ds) + '</b>, com <span class="selo-idade ' + idadeClasse(n) + '">' + dias(n) + "</span> na data de geração (" + fmtD(hoje()) + ")";
}
function fmtPublicado(d){
  if (!d.publicadoEm) return "";
  const p = d.publicadoEm;
  return fmtD(p.slice(0, 10)) + " " + p.slice(11, 16) + (d.nomeAnalista || d.publicadoPor ? " por " + esc(d.nomeAnalista || d.publicadoPor) : "");
}

/* =====================================================================
   VISTA: TODAS AS OBRAS
   ===================================================================== */
function desenharGeral(){
  S.vista = "geral";
  $("barraObra").hidden = true;
  $("btnGeral").classList.add("bt--ativo");
  document.title = CFG.titulo_relatorio + " - Todas as obras - " + hoje();
  if (!S.obras.length) {
    $("conteudo").innerHTML = '<div class="bloco"><div class="bloco__corpo"><p class="vazio">Nenhum cronograma publicado nesta pasta ainda. Assim que um analista salvar um cronograma com a macro instalada, ele aparece aqui (use ↻ Atualizar).</p></div></div>';
    return;
  }
  let h = cabPdf("Todas as obras", S.obras.length + " cronogramas publicados") +
    '<div class="cab-rel"><h1><small>' + esc(CFG.titulo_relatorio.toUpperCase()) + '</small>Todas as obras</h1><div class="meta">' + S.obras.length + " cronogramas publicados · última publicação de cada obra · defasagem = dias entre a data de status e hoje (" + fmtD(hoje()) + ")</div></div>" +
    '<div class="bloco"><div class="bloco__corpo"><table class="tab tab--clic"><thead><tr><th>Obra</th><th>Data de status</th><th>Defasagem</th><th class="n">AMP real × previsto</th><th class="d">Término previsto</th><th class="n">Desvio término</th><th class="d">Entrega TVO</th><th class="n">Farol TVO</th><th class="d">Entrega Habite-se</th><th class="d">Contrato</th><th>Prazo do contrato</th><th>Publicado</th></tr></thead><tbody>';
  for (const o of S.obras) {
    const r = o.retratos[0], d = (r.cache && r.cache.d) || r.resumo;   // resumo = retrato guardado (Abrir na hora, 24/11/2026)
    if (!d) { h += '<tr><td><b>' + esc(o.nome) + '</b></td><td colspan="11" class="muted">não foi possível ler</td></tr>'; continue; }
    const p = d.projeto, ft = d.finais.tvo, fh = d.finais.habite, P = prazoContrato(d, [d.obra, o.nome, o.pasta]), AMPg = ampDe([d.obra, o.nome, o.pasta]);
    const chip = P.folga == null ? '<span class="muted">' + (P.c.data ? "sem entrega" : "sem contrato") + "</span>" : '<span class="fa fa--' + P.cls + '">' + (P.folga >= 0 ? dias(P.folga) + " antes" : P.folgaLim >= 0 ? dias(-P.folga) + " depois, na tolerância" : dias(-P.folgaLim) + " além do limite") + "</span>";
    h += '<tr data-obra="' + esc(o.pasta) + '"><td><b>' + esc(o.nome) + "</b></td><td class='d'>" + fmtD(d.dataStatus) + "</td><td>" + idadeHtml(d.dataStatus) +
      "</td><td class='n'>" + (AMPg.erro ? '<span class="muted" title="' + esc(AMPg.erro) + '">—</span>' : fmtPct1(AMPg.valor) + (AMPg.bpValor != null ? ' <span class="muted">× ' + fmtPct1(AMPg.bpValor) + "</span>" : "")) + "</td><td class='d'>" + fmtD(p.termino) + "</td><td class='n'>" + farolHtml(difDias(p.termino, p.terminoLB)) +
      "</td><td class='d'>" + (ft ? fmtD(ft.termino) : '<span class="muted">—</span>') + "</td><td class='n'>" + (ft ? farolHtml(difDias(ft.termino, ft.terminoLB)) : "") +
      "</td><td class='d'>" + (fh ? fmtD(fh.termino) : '<span class="muted">—</span>') + "</td><td class='d'>" + (P.c.data ? fmtD(P.c.data) : '<span class="muted">—</span>') + "</td><td>" + chip + "</td><td class='muted'>" + fmtPublicado(d) + "</td></tr>";
  }
  h += '</tbody></table><div class="legenda sem-pdf">Clique numa obra para abrir a visão completa. Desvio e farol comparam o previsto com a linha de base, em dias corridos.</div></div></div>';
  $("conteudo").innerHTML = h;
  $("conteudo").querySelectorAll("tr[data-obra]").forEach(tr => tr.onclick = () => abrirObra(tr.dataset.obra));
}

/* =====================================================================
   VISTA: UMA OBRA
   ===================================================================== */
async function abrirObra(pasta, data){
  const o = S.obras.find(x => x.pasta === pasta);
  if (!o) return;
  const r = (data && o.retratos.find(x => x.data === data)) || o.retratos[0];
  // Abrir na hora (24/11/2026): o que já está no navegador abre sem aviso; "Abrindo…" só se demorar de verdade
  const aviso = setTimeout(() => carregando(true, "Abrindo " + o.nome + "…"), 400);
  try {
    const d = await lerRetrato(r);
    const ex = await extrasDaObra(o, r);
    S.vista = "obra"; S.obra = o.pasta; S.data = r.data;
    preencherSeletores();
    desenharObra(d, o, ex);
    S.marcaMostrada = d.marca || "";
  } catch (e) {
    if (!r.h && S.lendo) { await S.lendo.catch(() => {}); clearTimeout(aviso); if (S.obras.some(x => x.pasta === pasta && x.retratos[0].h)) return abrirObra(pasta, data); }   // só retrato: espera a leitura da pasta e abre
    mensagem("erro", "Não foi possível abrir o cronograma de " + o.nome + " (" + r.data + "): " + e.message);
  }
  finally { clearTimeout(aviso); carregando(false); }
}
function preencherSeletores(){
  $("barraObra").hidden = false;
  $("btnGeral").classList.remove("bt--ativo");
  $("selObra").innerHTML = S.obras.map(o => '<option value="' + esc(o.pasta) + '"' + (o.pasta === S.obra ? " selected" : "") + ">" + esc(o.nome) + "</option>").join("");
  const o = S.obras.find(x => x.pasta === S.obra);
  $("selData").innerHTML = o.retratos.map((r, i) => '<option value="' + r.data + '"' + (r.data === S.data ? " selected" : "") + ">" + fmtD(r.data) + (i === 0 ? " (mais recente)" : "") + "</option>").join("");
  $("selJanela").value = String(S.janela);
}
function cabPdf(titulo, sub){
  // cabeçalho único do PDF (24/11/2026: o título da tela some na impressão, para não repetir)
  return '<div class="cab-pdf"><img src="assets/urba-logo-cor.svg" alt="Urba"><div>' + esc(CFG.titulo_relatorio.toUpperCase()) + '<b>' + esc(titulo) + "</b></div><span>" + sub + "<br>Gerado em " + fmtD(hoje()) + "</span></div>";
}
function card(rotulo, t, extra){
  if (!t) return '<div class="card n"><small>' + rotulo + '</small><b>—</b><span>não encontrado no cronograma</span></div>';
  const f = difDias(t.termino, t.terminoLB), c = classeFarol(f);
  return '<div class="card ' + (c === "ok" ? "" : c) + '"><small>' + rotulo + "</small><b>" + fmtD(t.termino) + "</b><span>Linha de base " + fmtD(t.terminoLB) + "<br>" + farolHtml(f) + (extra || "") + "</span></div>";
}
function bloco(titulo, info, corpo, classe){
  return '<section class="bloco ' + (classe || "") + '"><div class="bloco__cab"><h2>' + titulo + '</h2><span class="esp"></span><span class="muted">' + (info || "") + '</span></div><div class="bloco__corpo">' + corpo + "</div></section>";
}
function limitar(lista, n, linha){
  // na tela mostra tudo; no PDF corta em n linhas e avisa quantas ficaram de fora
  return lista.map((x, i) => linha(x).replace("<tr", "<tr" + (i >= n ? ' class="sem-pdf"' : ""))).join("") ;
}
function avisoCorte(total, n){ return total > n ? '<div class="mais so-pdf">+ ' + (total - n) + " linhas (veja a tela ou marque o cronograma completo)</div>" : ""; }

/* =====================================================================
   ETAPA 2 (24/11/2026, percepções do gestor): prazo do contrato, trilha de entrega,
   histórico da previsão e "o que mudou". Estrutura: 1 resumo · 2 aprovações · 3 crítico e atrasos · anexo.
   ===================================================================== */
const entregaPrevista = d => { const t = d.finais.habite || d.finais.tvo; return t && t.termino ? { t, data: t.termino, rot: d.finais.habite ? "Habite-se" : "TVO" } : null; };
const meses = n => { const m = Math.round(Math.abs(n) / 30.4 * 10) / 10; return String(m).replace(".", ",") + (m === 1 ? " mês" : " meses"); };
function prazoContrato(d, nomeObra){
  const nomes = [].concat(nomeObra).filter(Boolean);
  let c = contratoDe(nomes[0]);
  for (const n of nomes.slice(1)) if (!c.data) { const c2 = contratoDe(n); if (c2.data) c = c2; }
  const e = entregaPrevista(d), tol = +CFG.contrato.tolerancia_dias || 0;
  const lim = c.data ? somaDias(c.data, tol) : null, folga = e && c.data ? difDias(c.data, e.data) : null, folgaLim = e && lim ? difDias(lim, e.data) : null;
  let cls = "n", frase;
  if (!e) frase = "A entrega ao cliente (Habite-se ou TVO) não foi encontrada no cronograma.";
  else if (!c.data) frase = "Entrega prevista em " + fmtD(e.data) + ". Sem data de contrato para comparar (" + c.fonte + ").";
  else if (folga >= 0) { cls = "ok"; frase = "Sim. A entrega está prevista " + (folga === 0 ? "na data do contrato" : dias(folga) + " antes do contrato") + "."; }
  else if (folgaLim >= 0) { cls = "w"; frase = "Dentro da tolerância. A entrega está prevista " + dias(-folga) + " depois do contrato; sobram " + dias(folgaLim) + " até o limite de " + tol + " dias."; }
  else { cls = "r"; frase = "Não. A entrega está prevista " + dias(-folgaLim) + " depois do limite com tolerância (" + dias(-folga) + " depois do contrato)."; }
  return { e, c, tol, lim, folga, folgaLim, cls, frase };
}
function blocoVeredito(P){
  const val = (r, v, s) => '<div class="vd__it"><small>' + r + "</small><b>" + v + "</b>" + (s ? "<span>" + s + "</span>" : "") + "</div>";
  const fol = P.folga == null ? "—" : P.folga >= 0 ? "+" + dias(P.folga) : "−" + dias(-P.folga);
  // os números (contrato, previsão, folga) ficam nos cartões logo abaixo; aqui só a resposta
  void val; void fol;
  return '<section class="vd vd--' + P.cls + '"><div class="vd__q">Vamos entregar dentro do prazo do contrato do cliente?</div><div class="vd__r">' + esc(P.frase) + "</div>" +
    (P.c.data ? '<div class="vd__fonte">Contrato ' + fmtD(P.c.data) + " + tolerância de " + P.tol + " dias = limite " + fmtD(P.lim) + " · previsão de entrega " + (P.e ? fmtD(P.e.data) + " (pelo " + P.e.rot + ")" : "—") + " · data de contrato: " + esc(P.c.fonte) + "</div>" : "") + "</section>";
}
// tarefas dentro de um grupo (sub-árvore)
function subarvore(d, g){
  const L = d.ativas, i = L.indexOf(g), r = [];
  if (i < 0) return r;
  for (let k = i + 1; k < L.length && L[k].nivel > g.nivel; k++) r.push(L[k]);
  return r;
}
const maxPor = (lista, f) => lista.reduce((m, t) => !m || (f(t) || "") > (f(m) || "") ? t : m, null);
function trilhaEntrega(d, P){
  const st = d.dataStatus, A = d.aprovacoes, sub = A ? subarvore(d, A.grupo).filter(t => !t.resumo && t.termino) : [];
  let docs = sub.filter(t => /EMISS|TERMO DE|ACEITE|RECEBIMENTO DEFINITIVO/.test(norm(t.nome)) || (t.marco && /\bTVO\b|HABITE|AVCB/.test(norm(t.nome))));
  if (!docs.length && A) docs = A.filhos.filter(t => t.termino);
  docs.sort((a, b) => a.termino.localeCompare(b.termino) || a.id - b.id);
  const ehHab = t => /HABITE/.test(norm(t.nome)) || /HABITE/.test(norm(contexto(d, t)));
  const tvos = docs.filter(t => /\bTVO\b/.test(norm(t.nome)) && !ehHab(t));
  const tvo = maxPor(tvos, t => t.termino) || d.finais.tvo;
  const vist = maxPor(sub.filter(t => /VISTORIA/.test(norm(t.nome)) && !ehHab(t) && (!tvo || t.termino <= tvo.termino)), t => t.termino);
  const hab = d.finais.habite || maxPor(sub.filter(t => /HABITE/.test(norm(t.nome))), t => t.termino);
  const pts = [{ rot: "Data de status", data: st, tipo: "st" }];
  if (d.finais.termino) pts.push({ rot: "Término de obra", data: d.finais.termino.termino, t: d.finais.termino });
  if (vist) pts.push({ rot: "Vistorias", data: vist.termino, t: vist });
  if (tvo) pts.push({ rot: tvos.length > 1 ? "TVOs (" + tvos.length + ")" : "TVO", data: tvo.termino, t: tvo });
  if (hab) pts.push({ rot: "Habite-se", data: hab.termino, t: hab });
  if (P.e) { const ult = pts[pts.length - 1]; if (ult.data === P.e.data && ult.tipo !== "st") ult.rot += " = entrega"; else pts.push({ rot: "Entrega ao cliente", data: P.e.data, t: P.e.t }); }
  pts.sort((a, b) => a.data.localeCompare(b.data));
  // maior intervalo depois do término de obra = gargalo; "puxado por" = tarefa que termina por último antes da etapa
  let garg = null;
  for (let i = 1; i < pts.length; i++) {
    pts[i].gap = difDias(pts[i].data, pts[i - 1].data);
    if (pts[i - 1].tipo !== "st" && pts[i].gap > 0 && (!garg || pts[i].gap > garg.gap)) garg = pts[i];
  }
  if (garg) {
    const ant = pts[pts.indexOf(garg) - 1];
    const cand = (sub.length ? sub : d.ativas.filter(t => !t.resumo && t.termino)).filter(t => t.termino > ant.data && t.termino <= garg.data && t !== garg.t && !/^ENTREGA/.test(norm(t.nome)));
    // a própria emissão da etapa (mesma data) não explica o atraso: vale a última tarefa que termina antes dela
    garg.puxa = maxPor(cand.filter(t => t.termino < garg.data), t => t.termino) || maxPor(cand, t => t.termino);
  }
  return { pts, garg, docs };
}
function blocoTrilha(d, P, T){
  const pts = T.pts;
  if (pts.length < 2) return bloco("Painel de entrega", "", '<p class="vazio">As etapas de entrega (término de obra, TVO, Habite-se) não foram encontradas no cronograma.</p>');
  const datas = pts.map(p => p.data).concat(P.c.data ? [P.c.data, P.lim] : []).sort();
  const ini = dt(datas[0]).getTime(), fim = dt(datas[datas.length - 1]).getTime(), larg = Math.max(fim - ini, DIA);
  const pos = s => (3 + (dt(s).getTime() - ini) / larg * 94).toFixed(2);
  let x = '<div class="le">';
  for (let i = 1; i < pts.length; i++) {
    const a = pos(pts[i - 1].data), b = pos(pts[i].data), g = pts[i] === T.garg;
    x += '<span class="le__seg' + (g ? " le__seg--g" : "") + '" style="left:' + a + "%;width:" + (b - a).toFixed(2) + '%"></span>';
    if (g) x += '<span class="le__glab" style="left:' + ((+a + +b) / 2).toFixed(2) + '%">gargalo: ' + meses(pts[i].gap) + "</span>";
  }
  pts.forEach((p, i) => {
    const c = p.tipo === "st" ? "st" : p.t && p.t.pct >= 100 ? "c" : p.t ? classeFarol(difDias(p.t.termino, p.t.terminoLB)) : "n";
    x += '<span class="le__pt le__pt--' + c + '" style="left:' + pos(p.data) + '%"></span><span class="le__lab ' + (i % 2 ? "le__lab--b" : "le__lab--t") + '" style="left:' + pos(p.data) + '%"><b>' + esc(p.rot) + "</b>" + fmtD(p.data) + "</span>";
  });
  if (P.c.data) {
    x += '<span class="le__mk le__mk--c" style="left:' + pos(P.c.data) + '%"><i></i>contrato ' + fmtD(P.c.data) + "</span>";
    x += '<span class="le__mk le__mk--l" style="left:' + pos(P.lim) + '%"><i></i>limite c/ tolerância ' + fmtD(P.lim) + "</span>";
  }
  x += "</div>";
  let txt = "";
  if (T.garg) {
    const ant = pts[pts.indexOf(T.garg) - 1];
    txt = '<div class="le__txt"><b>Onde está o gargalo:</b> ' + meses(T.garg.gap) + " (" + dias(T.garg.gap) + ") entre <b>" + esc(ant.rot) + "</b> (" + fmtD(ant.data) + ") e <b>" + esc(T.garg.rot) + "</b> (" + fmtD(T.garg.data) + ")" +
      (T.garg.puxa ? ", puxado por <b>" + esc(T.garg.puxa.nome.trim()) + "</b> (" + fmtD(T.garg.puxa.termino) + (contexto(d, T.garg.puxa) ? " · " + esc(contexto(d, T.garg.puxa)) : "") + ")" : "") + ".</div>";
  }
  const fim2 = pts.find(p => p.tipo !== "st"), ult = pts[pts.length - 1];
  return bloco("Painel de entrega", fim2 && ult !== fim2 ? dias(difDias(ult.data, fim2.data)) + " (" + meses(difDias(ult.data, fim2.data)) + ") entre " + esc(fim2.rot) + " e " + esc(ult.rot) : "", x + txt +
    '<div class="legenda"><span><i class="l2"></i>etapa (cor do farol)</span><span><i class="l3"></i>data de status</span><span>▲ contrato e limite com tolerância</span></div>', "bloco--trilha");
}
function blocoDocumentos(d, T){
  const st = d.dataStatus, L = T.docs, n = +CFG.pdf.linhas_documentos || 14;
  if (!L.length) return "";
  const temResp = d.colResp >= 0;
  let ant = null;
  const linhas = limitar(L, n, t => {
    const s = t.pct >= 100 ? '<span class="sit sit--ini">✓ Concluído</span>' : t.termino < st ? '<span class="sit sit--atr">Vencido</span>' : t.inicio && t.inicio <= st ? '<span class="sit sit--and">Em andamento</span>' : '<span class="sit">A iniciar</span>';
    const gap = ant ? difDias(t.termino, ant.termino) : null; ant = t;
    return "<tr" + (T.garg && T.garg.puxa === t ? ' class="lin-garg"' : "") + "><td>" + esc(t.nome.trim()) + (contexto(d, t) ? '<span class="ctx">' + esc(contexto(d, t)) + "</span>" : "") + "</td>" + (temResp ? "<td>" + esc(responsavel(d, t)) + "</td>" : "") +
      '<td class="d">' + fmtD(t.terminoLB) + '</td><td class="d"><b>' + fmtD(t.termino) + '</b></td><td class="n">' + farolHtml(difDias(t.termino, t.terminoLB)) + '</td><td class="n">' + (gap == null ? "" : "+" + dias(gap)) + "</td><td>" + s + "</td></tr>";
  });
  return bloco("Documentos da entrega, em ordem de data", "emissões de TVO, termos e Habite-se dentro do grupo de aprovações · “depois da anterior” mostra onde o tempo se acumula",
    '<table class="tab"><thead><tr><th>Documento</th>' + (temResp ? "<th>Responsável</th>" : "") + '<th class="d">Linha de base</th><th class="d">Previsto</th><th class="n">Farol</th><th class="n">Depois da anterior</th><th>Situação</th></tr></thead><tbody>' + linhas + "</tbody></table>" + avisoCorte(L.length, n));
}
// histórico da previsão de entrega + retrato anterior (para "o que mudou")
async function extrasDaObra(o, r){
  const i = o.retratos.indexOf(r), lista = o.retratos.slice(i, i + 8), hist = [];
  let ant = null;
  for (const x of lista) {
    try {
      const d = await lerRetrato(x), e = entregaPrevista(d);
      hist.push({ data: x.data, entrega: e ? e.data : null, termino: d.finais.termino ? d.finais.termino.termino : null });
      if (x !== r && !ant) ant = d;
    } catch (err) {}
  }
  return { hist: hist.reverse(), ant };
}
function blocoHistorico(ex, P){
  const H = ex.hist.filter(h => h.entrega);
  if (H.length < 2) return bloco("Como a previsão de entrega mudou", "", '<p class="vazio">Só há ' + (H.length ? "uma publicação" : "nenhuma publicação com entrega") + ' deste cronograma. A partir da próxima, aparece aqui como a data de entrega foi mudando a cada status.</p>');
  const datas = H.map(h => h.entrega).concat(P.c.data ? [P.c.data] : []).sort(), lo = dt(datas[0]).getTime(), hi = Math.max(dt(datas[datas.length - 1]).getTime(), lo + DIA);
  const W = 100 / (H.length - 1 || 1), y = s => (88 - (dt(s).getTime() - lo) / (hi - lo) * 76).toFixed(1);
  let svg = '<svg class="hist" viewBox="-6 0 112 100" preserveAspectRatio="none">';
  if (P.c.data) svg += '<line x1="-6" x2="106" y1="' + y(P.c.data) + '" y2="' + y(P.c.data) + '" class="hist__c"/>';
  svg += '<polyline class="hist__l" points="' + H.map((h, k) => (k * W).toFixed(1) + "," + y(h.entrega)).join(" ") + '"/></svg>';
  const lin = H.map((h, k) => { const dv = k ? difDias(h.entrega, H[k - 1].entrega) : null;
    return "<tr><td class='d'>" + fmtD(h.data) + "</td><td class='d'><b>" + fmtD(h.entrega) + "</b></td><td class='n'>" + (dv == null ? "" : '<span class="fa fa--' + (dv > 0 ? "r" : dv < 0 ? "ok" : "n") + '">' + (dv > 0 ? "+" + dias(dv) : dv < 0 ? "−" + dias(-dv) : "sem mudança") + "</span>") + "</td></tr>"; }).join("");
  const tot = difDias(H[H.length - 1].entrega, H[0].entrega);
  return bloco("Como a previsão de entrega mudou", H.length + " publicações · " + (tot > 0 ? "atrasou " + dias(tot) : tot < 0 ? "adiantou " + dias(-tot) : "sem mudança") + " desde " + fmtD(H[0].data),
    '<div class="hist__wrap">' + svg + (P.c.data ? '<span class="hist__ct">linha tracejada = contrato ' + fmtD(P.c.data) + "</span>" : "") + '</div><table class="tab"><thead><tr><th class="d">Status de</th><th class="d">Entrega prevista</th><th class="n">Mudança</th></tr></thead><tbody>' + lin + "</tbody></table>");
}
function blocoMudou(d, ex){
  const A = ex.ant;
  if (!A) return bloco("O que mudou desde o status anterior", "", '<p class="vazio">Não há publicação anterior deste cronograma para comparar.</p>');
  const it = [];
  const muda = (rot, a, b) => { if (!a || !b || a === b) return; const dv = difDias(b, a); it.push((dv > 0 ? '<span class="crit">▲</span> ' : '<span class="ok-t">▼</span> ') + rot + ": " + fmtD(a) + " → <b>" + fmtD(b) + "</b> (" + (dv > 0 ? dias(dv) + " depois" : dias(-dv) + " antes") + ")"); };
  muda("Término de obra", A.finais.termino && A.finais.termino.termino, d.finais.termino && d.finais.termino.termino);
  const ea = entregaPrevista(A), ed = entregaPrevista(d); muda("Entrega prevista", ea && ea.data, ed && ed.data);
  const antes = new Map(A.marcos.lista.map(m => [norm(m.t.nome), m]));
  const novosC = d.marcos.lista.filter(m => m.concluido && antes.has(norm(m.t.nome)) && !antes.get(norm(m.t.nome)).concluido);
  if (novosC.length) it.push('<span class="ok-t">✓</span> ' + novosC.length + (novosC.length === 1 ? " marco concluído: " : " marcos concluídos: ") + novosC.slice(0, 4).map(m => esc(m.t.nome.trim())).join("; ") + (novosC.length > 4 ? "…" : ""));
  const venc = x => new Set(x.ativas.filter(t => !t.resumo && t.pct < 100 && t.termino && t.termino < x.dataStatus).map(t => t.id));
  const va = venc(A), novasV = d.ativas.filter(t => !t.resumo && t.pct < 100 && t.termino && t.termino < d.dataStatus && !va.has(t.id));
  if (novasV.length) it.push('<span class="crit">!</span> ' + novasV.length + (novasV.length === 1 ? " atividade passou do prazo sem terminar: " : " atividades passaram do prazo sem terminar, por exemplo: ") + novasV.slice(0, 3).map(t => esc(t.nome.trim())).join("; "));
  const crit = x => x.ativas.filter(t => !t.resumo && t.critica && t.pct < 100).length, ca = crit(A), cd = crit(d);
  if (ca !== cd) it.push("Atividades críticas em aberto: " + ca + " → <b>" + cd + "</b>");
  const pa = A.projeto.pct, pd = d.projeto.pct; if (pa != null && pd != null && Math.round(pa) !== Math.round(pd)) it.push("% concluído do cronograma: " + fmtP(pa) + " → <b>" + fmtP(pd) + "</b>");
  return bloco("O que mudou desde o status anterior", "comparado com o status de " + fmtD(A.dataStatus), it.length ? '<ul class="mudou">' + it.map(x => "<li>" + x + "</li>").join("") + "</ul>" : '<p class="vazio">Nada relevante mudou nas datas finais, marcos e prazos.</p>');
}
function cardContrato(P){
  if (!P.c.data) return '<div class="card n"><small>Data de contrato</small><b>—</b><span>' + esc(P.c.fonte) + "</span></div>";
  return '<div class="card"><small>Data de contrato (cliente)</small><b>' + fmtD(P.c.data) + "</b><span>+ " + P.tol + " dias de tolerância<br>limite " + fmtD(P.lim) + "</span></div>";
}
function cardFolga(P){
  if (P.folga == null) return '<div class="card n"><small>Folga até o contrato</small><b>—</b><span>sem contrato ou sem entrega</span></div>';
  const c = P.cls === "ok" ? "" : P.cls;
  return '<div class="card ' + c + '"><small>Folga até o contrato</small><b>' + (P.folga >= 0 ? "+" : "−") + dias(Math.abs(P.folga)) + "</b><span>" + (P.folgaLim >= 0 ? "+" : "−") + dias(Math.abs(P.folgaLim)) + " até o limite com tolerância</span></div>";
}
const GLOSSARIO = [
  ["Data de status", "Dia até o qual o cronograma foi atualizado pelo planejador. Tudo antes dela é realizado; depois, é previsão."],
  ["Defasagem", "Quantos dias se passaram entre a data de status e o dia em que este relatório foi gerado."],
  ["LB (linha de base)", "Datas aprovadas no início do planejamento, guardadas para comparar com o previsto de hoje."],
  ["Farol", "Diferença em dias corridos entre o término previsto e o término da linha de base. Verde: no prazo ou adiantado; laranja: até 30 dias de atraso; vermelho: mais de 30."],
  ["Caminho crítico", "Sequência de atividades sem folga: qualquer atraso nelas atrasa o fim do empreendimento."],
  ["TVO", "Termo de Verificação de Obras: documento em que a prefeitura ou a concessionária (água, esgoto, energia, meio ambiente) aceita a infraestrutura executada."],
  ["Habite-se / AVCB", "Habite-se: autorização da prefeitura para ocupar as áreas edificadas. AVCB: auto de vistoria do Corpo de Bombeiros, normalmente exigido antes do Habite-se."],
  ["Data de contrato e tolerância", "Data de entrega prometida ao cliente no contrato (Cadastro de Obras, aba dCRI) e o prazo extra de tolerância previsto em contrato (" + "180 dias, ajustável)."],
  ["Folga", "Dias entre a entrega prevista e a data de contrato. Positiva: entrega antes do contrato."]
];
function blocoGlossario(){
  return bloco("Glossário", "", '<dl class="gloss">' + GLOSSARIO.map(([a, b]) => "<dt>" + esc(a) + "</dt><dd>" + esc(b.replace("180 dias", (+CFG.contrato.tolerancia_dias || 0) + " dias")) + "</dd>").join("") + "</dl>");
}
const divisor = (n, t) => '<div class="divisor quebra"><span>' + n + "</span>" + t + "</div>";

function desenharObra(d, o, ex){
  ex = ex || { hist: [], ant: null };
  const st = d.dataStatus, lim = somaDias(st, S.janela), p = d.projeto;
  document.title = CFG.titulo_relatorio + " - " + (d.obra || o.nome) + " - status " + st;   // vira o nome do arquivo no "Salvar como PDF"
  const tarefas = d.ativas.filter(t => !t.resumo);
  const P = prazoContrato(d, [d.obra, o.nome, o.pasta]), T = trilhaEntrega(d, P);
  const AMP = ampDe([d.obra, o.nome, o.pasta]), J = AMP.erro ? null : projecaoAvanco(d, AMP);

  // próximas atividades: não concluídas que acontecem entre a data de status e o limite
  const proximas = tarefas.filter(t => t.pct < 100 && t.inicio && t.termino && t.inicio <= lim && t.termino >= st)
    .sort((a, b) => a.inicio.localeCompare(b.inicio) || a.id - b.id);
  const vencidas = tarefas.filter(t => t.pct < 100 && t.termino && t.termino < st).sort((a, b) => a.termino.localeCompare(b.termino));
  const critico = tarefas.filter(t => t.critica && t.pct < 100).sort((a, b) => (a.inicio || "").localeCompare(b.inicio || "") || a.id - b.id);

  const sit = t => t.inicio > st ? '<span class="sit sit--ini">A iniciar</span>' : t.pct > 0 ? '<span class="sit sit--and">Em andamento</span>' : '<span class="sit sit--nao">Deveria ter iniciado</span>';
  const ativ = t => "<td>" + esc(t.nome) + (contexto(d, t) ? '<span class="ctx">' + esc(contexto(d, t)) + "</span>" : "") + "</td>";
  const temResp = d.colResp >= 0;

  let h = cabPdf(d.obra || o.nome, "Data de status " + fmtD(st));
  h += '<div class="cab-rel"><h1><small>' + esc(CFG.titulo_relatorio.toUpperCase()) + '</small>' + esc(d.obra || o.nome) + '</h1><div class="meta">' + defasagemHtml(st) +
    "<br>Publicado " + fmtPublicado(d) + ' · <span class="muted">' + esc(d.arquivoProject || "") + "</span></div></div>";

  const thResp = temResp ? "<th>Responsável</th>" : "";
  const tdResp = t => temResp ? "<td>" + esc(responsavel(d, t)) + "</td>" : "";
  const nCrit = +CFG.pdf.linhas_caminho_critico || 10, nAtr = +CFG.pdf.linhas_atrasos || 10;

  /* ---------- PÁGINA 1 · RESUMO EXECUTIVO ---------- */
  h += blocoVeredito(P);
  h += '<div class="cards">' + card("Término de obra", d.finais.termino) +
    (P.e ? card("Previsão de entrega · " + P.e.rot, P.e.t) : '<div class="card n"><small>Previsão de entrega</small><b>—</b><span>não encontrada no cronograma</span></div>') +
    cardContrato(P) + cardFolga(P) + cardAmp(AMP, p) + "</div>";
  h += blocoTrilha(d, P, T);
  h += blocoAvanco(d, AMP, J);
  const com = String(p.comentario || "").trim();
  h += bloco("Leitura do planejador", "escrita pelo planejador no cronograma", com ? '<div class="comentario">' + esc(com) + "</div>" :
    '<p class="vazio">O planejador ainda não escreveu a leitura deste status.</p><p class="muted sem-pdf" style="font-size:11px">Onde escrever: no MS Project, linha 0 (tarefa de resumo do projeto) → duplo clique → aba Anotações. Veja o manual (?), item 6.</p>');
  h += '<div class="duas">' + blocoHistorico(ex, P) + blocoMudou(d, ex) + "</div>";

  /* ---------- PÁGINA 2 · APROVAÇÕES ---------- */
  h += divisor("Página 2", "Aprovações, documentos da entrega e marcos pendentes");
  h += blocoAprovacoes(d);
  h += blocoDocumentos(d, T);
  h += blocoMarcos(d, "pendentes");

  /* ---------- PÁGINA 3 · CAMINHO CRÍTICO E ATRASOS ---------- */
  h += divisor("Página 3", "Caminho crítico e atrasos");
  const tabCrit = critico.length ? '<table class="tab"><thead><tr><th class="d">Início</th><th class="d">Término</th><th>Atividade</th>' + thResp + '<th class="n">%</th><th class="n">Farol</th></tr></thead><tbody>' +
    limitar(critico, nCrit, t => '<tr><td class="d">' + fmtD(t.inicio) + '</td><td class="d">' + fmtD(t.termino) + "</td>" + ativ(t) + tdResp(t) + '<td class="n">' + fmtP(t.pct) + '</td><td class="n">' + farolHtml(difDias(t.termino, t.terminoLB)) + "</td></tr>") +
    "</tbody></table>" + avisoCorte(critico.length, nCrit) : '<p class="vazio">O Project não marcou nenhuma atividade aberta como crítica.</p>';
  h += bloco("Caminho crítico", critico.length + " atividade(s) crítica(s) em aberto · no PDF, as " + nCrit + " primeiras", tabCrit);
  const atrasos = tarefas.filter(t => t.pct < 100 && t.termino && t.terminoLB && difDias(t.termino, t.terminoLB) > 0)
    .sort((a, b) => difDias(b.termino, b.terminoLB) - difDias(a.termino, a.terminoLB) || (b.critica ? 1 : 0) - (a.critica ? 1 : 0));
  const tabAtr = atrasos.length ? '<table class="tab"><thead><tr><th>Atividade</th>' + thResp + '<th class="d">Linha de base</th><th class="d">Previsto</th><th class="n">%</th><th class="n">Atraso</th></tr></thead><tbody>' +
    limitar(atrasos, nAtr, t => "<tr>" + ativ(t) + tdResp(t) + '<td class="d">' + fmtD(t.terminoLB) + '</td><td class="d">' + fmtD(t.termino) + '</td><td class="n">' + fmtP(t.pct) + '</td><td class="n">' + farolHtml(difDias(t.termino, t.terminoLB)) + (t.critica ? ' <span class="crit" title="Caminho crítico">●</span>' : "") + "</td></tr>") +
    "</tbody></table>" + avisoCorte(atrasos.length, nAtr) : '<p class="vazio">Nenhuma atividade aberta atrasada em relação à linha de base.</p>';
  h += bloco("Maiores atrasos", atrasos.length + " atividade(s) abertas com previsto depois da linha de base · no PDF, as " + nAtr + " maiores · <span class='crit'>●</span> crítica", tabAtr);

  /* ---------- ANEXO ---------- */
  h += divisor("Anexo", "Próximas atividades, atualização pendente, marcos concluídos e glossário");
  const tabProx = proximas.length ? '<table class="tab"><thead><tr><th class="d">Início</th><th class="d">Término</th><th>Atividade</th>' + thResp + '<th class="n">%</th><th>Situação</th></tr></thead><tbody>' +
    proximas.map(t => '<tr><td class="d">' + fmtD(t.inicio) + '</td><td class="d">' + fmtD(t.termino) + "</td>" + ativ(t) + tdResp(t) + '<td class="n">' + fmtP(t.pct) + "</td><td>" + sit(t) + (t.critica ? ' <span class="crit" title="Caminho crítico">●</span>' : "") + "</td></tr>").join("") +
    "</tbody></table>" : '<p class="vazio">Nenhuma atividade aberta nesse período.</p>';
  h += bloco("Próximas atividades", "de " + fmtD(st) + " até " + fmtD(lim) + " · " + proximas.length + " atividade(s) · <span class='crit'>●</span> crítica", tabProx);
  if (vencidas.length) {
    const tabV = '<table class="tab"><thead><tr><th class="d">Término previsto</th><th>Atividade</th>' + thResp + '<th class="n">%</th></tr></thead><tbody>' +
      vencidas.map(t => '<tr><td class="d">' + fmtD(t.termino) + "</td>" + ativ(t) + tdResp(t) + '<td class="n">' + fmtP(t.pct) + "</td></tr>").join("") + "</tbody></table>";
    h += bloco("Atualização pendente: término já passou e não está em 100%", vencidas.length + " atividade(s) · normalmente o planejador ainda não atualizou", tabV);
  }
  h += blocoMarcos(d, "concluidos");
  h += blocoGlossario();

  // cronograma completo (colunas da tela)
  h += blocoCompleto(d);
  $("conteudo").innerHTML = h;
  const b = $("buscaFull");
  if (b) b.oninput = () => filtrarCompleto(b.value);
}

function blocoAprovacoes(d){
  const A = d.aprovacoes, padrao = CFG.grupo_aprovacoes.nome_padrao;
  // o bloco aparece sempre (24/11/2026, pedido do gestor); sem o grupo, avisa
  if (!A || !A.filhos.length)
    return bloco("Aprovações · TVO e Habite-se", "um item por órgão ou concessionária",
      '<div class="alerta"><b>Não estruturado no cronograma.</b> ' + (A ? 'O grupo "' + esc(A.grupo.nome) + '" existe, mas não tem subgrupos.' : "O grupo de aprovações não foi encontrado.") +
      ' Para aparecer aqui, o cronograma precisa do grupo <b>"' + esc(padrao) + '"</b> com um subgrupo por órgão ou concessionária (Prefeitura, Sabesp, Energisa, CETESB, Bombeiros…).</div>');
  const st = d.dataStatus;
  const linhas = A.filhos.map(t => {
    const f = difDias(t.termino, t.terminoLB);
    const s = t.pct >= 100 ? '<span class="sit sit--ini">✓ Concluído</span>' : t.termino && t.termino < st ? '<span class="sit sit--atr">Vencido</span>' : t.inicio && t.inicio <= st ? '<span class="sit sit--and">Em andamento</span>' : '<span class="sit">A iniciar</span>';
    return "<tr><td><b>" + esc(t.nome) + '</b></td><td class="d">' + fmtD(t.inicio) + '</td><td class="d">' + fmtD(t.terminoLB) + '</td><td class="d"><b>' + fmtD(t.termino) + '</b></td><td class="n">' + farolHtml(f) + '</td><td class="n">' + fmtP(t.pct) + "</td><td>" + s + (t.critica ? ' <span class="crit" title="Caminho crítico">●</span>' : "") + "</td></tr>";
  }).join("");
  const outroNome = canon(A.grupo.nome) !== canon(padrao) ? ' · no cronograma: "' + esc(A.grupo.nome) + '" (padrão: "' + esc(padrao) + '")' : "";
  return bloco("Aprovações · TVO e Habite-se", "um item por órgão ou concessionária · término = emissão prevista" + outroNome, '<table class="tab"><thead><tr><th>Órgão / concessionária</th><th class="d">Início</th><th class="d">Término linha de base</th><th class="d">Término previsto</th><th class="n">Farol</th><th class="n">%</th><th>Situação</th></tr></thead><tbody>' + linhas + "</tbody></table>");
}

function blocoMarcos(d, quais){
  // quais: "pendentes" (página 2) ou "concluidos" (anexo) — 24/11/2026
  const M = d.marcos.lista.filter(m => quais === "concluidos" ? m.concluido : quais === "pendentes" ? !m.concluido : true);
  const tit = quais === "concluidos" ? "Marcos concluídos" : quais === "pendentes" ? "Marcos pendentes" : "Marcos documentais e de obra";
  if (!d.marcos.lista.length) return bloco(tit, "", '<p class="vazio">Não foram encontrados o grupo "Marcos" nem marcos de documentos (TVO, Habite-se, aceites…) neste cronograma.</p>');
  if (!M.length) return bloco(tit, "", '<p class="vazio">' + (quais === "concluidos" ? "Nenhum marco concluído ainda." : "Todos os marcos estão concluídos.") + "</p>");
  // escala do trilho: da menor à maior data entre LB, previsto e data de status
  const datas = [d.dataStatus];
  M.forEach(m => { if (m.t.termino) datas.push(m.t.termino); if (m.t.terminoLB) datas.push(m.t.terminoLB); });
  datas.sort();
  const ini = dt(datas[0]).getTime(), fim = dt(datas[datas.length - 1]).getTime(), larg = Math.max(fim - ini, DIA);
  const pos = s => ((dt(s).getTime() - ini) / larg * 100).toFixed(2) + "%";
  const trilho = m => {
    const t = m.t, c = m.concluido ? "c" : classeFarol(m.farol);
    let x = '<div class="trilho"><span class="st" style="left:' + pos(d.dataStatus) + '" title="Data de status"></span>';
    if (t.terminoLB && t.termino) {
      const a = t.terminoLB < t.termino ? t.terminoLB : t.termino, b = t.terminoLB < t.termino ? t.termino : t.terminoLB;
      x += '<span class="ln' + (m.farol <= 0 ? " ok" : "") + '" style="left:' + pos(a) + ";width:calc(" + pos(b) + " - " + pos(a) + ')"></span>';
    }
    if (t.terminoLB) x += '<span class="lb" style="left:' + pos(t.terminoLB) + '" title="Linha de base ' + fmtD(t.terminoLB) + '"></span>';
    if (t.termino) x += '<span class="pv ' + c + '" style="left:' + pos(t.termino) + '" title="Previsto ' + fmtD(t.termino) + '"></span>';
    return x + "</div>";
  };
  // escala: um rótulo em cada virada de ano, na posição real
  const anoIni = new Date(ini).getFullYear(), anoFim = new Date(fim).getFullYear();
  let escala = "";
  for (let a = anoIni + 1; a <= anoFim; a++) escala += '<span style="left:' + pos(a + "-01-01") + '">' + a + "</span>";
  if (!escala) escala = '<span style="left:50%">' + anoIni + "</span>";
  const tabela = (lista, titulo) => !lista.length ? "" :
    '<table class="tab"><thead><tr><th style="width:34%">' + titulo + '</th><th><div class="escala">' + escala + '</div></th><th class="d">Linha de base</th><th class="d">Previsto</th><th class="n">Farol</th><th>Situação</th></tr></thead><tbody>' +
    lista.map(m => "<tr><td>" + esc(m.t.nome) + "</td><td>" + trilho(m) + '</td><td class="d">' + fmtD(m.t.terminoLB) + '</td><td class="d">' + fmtD(m.t.termino) + '</td><td class="n">' + farolHtml(m.farol) + "</td><td>" +
      (m.concluido ? '<span class="sit sit--ini">✓ Concluído</span>' : m.t.termino && m.t.termino < d.dataStatus ? '<span class="sit sit--atr">Vencido</span>' : '<span class="sit">Previsto</span>') + "</td></tr>").join("") + "</tbody></table>";
  const docs = M.filter(m => m.doc), obra = M.filter(m => !m.doc);
  const legenda = '<div class="legenda"><span><i class="l1"></i>linha de base</span><span><i class="l2"></i>previsto (cor do farol)</span><span><i class="l3"></i>data de status</span><span>Farol = quantos dias corridos o previsto está atrasado ou adiantado em relação à linha de base</span>' +
    (d.marcos.doGrupo ? "" : "<span>· sem grupo \"Marcos\": mostrando marcos com nome de documento/aprovação</span>") + "</div>";
  return bloco(tit, docs.length + " documentais/aprovações · " + obra.length + " de obra", tabela(docs, "Documentais e aprovações (TVO, Habite-se, concessionárias…)") + (docs.length && obra.length ? "<div style='height:8px'></div>" : "") + tabela(obra, "Marcos de obra") + legenda);
}

function blocoCompleto(d){
  const cols = d.colunasTela;
  if (!cols.length) return "";
  const iNome = d.colNome;
  const linhas = d.tarefas.filter(t => t.ativa !== false).map(t => "<tr" + (t.resumo ? ' class="rs"' : "") + ' data-b="' + esc(norm(t.nome)) + '">' + cols.map((c, j) => {
    const v = (t.tela || [])[j] || "";
    return j === iNome ? '<td style="padding-left:' + (8 + 14 * Math.max(0, t.nivel - 1)) + 'px">' + esc(String(v).trim()) + "</td>" : "<td>" + esc(v) + "</td>";
  }).join("") + "</tr>").join("");
  const pdf = $("chkCompleto").checked;
  return '<section class="bloco ' + (pdf ? "quebra" : "sem-pdf") + '"><div class="bloco__cab"><h2>Cronograma completo</h2><span class="muted">colunas da tela do analista (tabela "' + esc(d.tabelaTela || "") + '"' + (d.filtroTela ? ", filtro \"" + esc(d.filtroTela) + "\"" : "") + ") · " + d.ativas.length + ' linhas</span><span class="esp"></span><input type="search" id="buscaFull" class="so-tela" placeholder="Buscar atividade…"></div>' +
    '<div class="bloco__corpo wrap-full"><table class="tab tab--full"><thead><tr>' + cols.map(c => "<th>" + esc(c.titulo) + "</th>").join("") + "</tr></thead><tbody id=\"corpoFull\">" + linhas + "</tbody></table></div></section>";
}
function filtrarCompleto(txt){
  const q = norm(txt);
  document.querySelectorAll("#corpoFull tr").forEach(tr => tr.hidden = q && !tr.dataset.b.includes(q));
}

/* =====================================================================
   EVENTOS
   ===================================================================== */
function redesenhar(){
  if (S.vista === "obra") abrirObra(S.obra, S.data); else desenharGeral();
}
async function entrar(){
  // Abrir na hora (24/11/2026): com o retrato na tela, lê a pasta em segundo plano (sem "Lendo cronogramas…" cobrindo a página)
  const sil = !!S.soRetrato;
  irPara("pagina");
  const leitura = S.lendo = lerTudo(sil);
  let falhas;
  try { falhas = await leitura; }
  catch (e) { S.lendo = null; if (!sil) throw e; mensagem("erro", "Não foi possível ler a pasta Cronograma: " + e.message); return; }
  S.lendo = null; S.soRetrato = false;
  if (sil) quandoPuder(depoisDaLeitura);
  else if (S.vista === "obra" && S.obras.some(o => o.pasta === S.obra)) await abrirObra(S.obra, S.data); else desenharGeral();
  if (!falhas.length) guardarRetrato();
}

$("btnPL").onclick = conectarPasta;
$("btnLibPL").onclick = liberarPasta;
$("btnContinuar").onclick = entrar;
$("btnPastas").onclick = () => { irPara("conexao"); statusPasta(); };
$("btnGeral").onclick = () => desenharGeral();
$("btnAtualizar").onclick = async () => {
  if (S.estado !== "ok") { irPara("conexao"); statusPasta(); return; }   // Abrir na hora (24/11/2026): só com o retrato, sem acesso à pasta agora
  if (S.lendo) await S.lendo.catch(() => {});
  await lerTudo(); redesenhar(); mensagem("ok", "Pasta lida de novo: " + S.obras.length + " obra(s).");
};
$("selObra").onchange = e => abrirObra(e.target.value);
$("selData").onchange = e => abrirObra(S.obra, e.target.value);
$("selJanela").onchange = e => { S.janela = +e.target.value; redesenhar(); };
$("chkCompleto").onchange = () => { if (S.vista === "obra") redesenhar(); };
$("btnPdf").onclick = () => window.print();
document.querySelectorAll("[data-ajuda]").forEach(b => b.onclick = () => $(b.dataset.ajuda).showModal());
document.querySelectorAll("[data-fechar]").forEach(b => b.onclick = () => $(b.dataset.fechar).close());

(async function iniciar(){
    if (window.UCAcesso) { await UCAcesso.exigir({ modulo: "planejamento_controle", sub: "planejamento" }); UCAcesso.mostrarUsuario(); }  // login (Governança de acesso, 17/11/2026)
  if ($("gitRef")) {
    if (!window.UCDEMO || !window.UCAcesso || !window.UCPastas || typeof CronogramasGit === "undefined") {
      irPara("conexao");
      $("stPL").textContent = "Não foi possível iniciar a demonstração. Recarregue a página.";
      $("btnPL").disabled = true;
      return;
    }
    return CronogramasGit.iniciar();
  }
  statusPasta();
  if (!temPasta) return;
  // Abrir na hora (24/11/2026): pasta guardada e retrato lidos juntos; com retrato, "Todas as obras" aparece já com os dados
  const [h, retrato] = await Promise.all([dbGet("planejamento"), usarRetrato()]);
  if (retrato) { S.soRetrato = true; irPara("pagina"); desenharGeral(); }
  if (h) { S.pasta = h; S.estado = (await permissao(h, false)) === "granted" ? "ok" : "pedir"; }
  // pasta da equipe (tela inicial › Pastas): Banco de dados › Cronograma, sem pedir a pasta
  if (window.UCPastas) {
    const p = { pl: S.pasta }, e = { pl: S.estado }; await UCPastas.completar(p, e, { pl: "cronograma" }); S.pasta = p.pl; S.estado = e.pl;
    // 25/11/2026: a tela de conexão não pede mais a pasta Cronograma; mostra o bloco da pasta da equipe (Permitir / Conectar)
    if (S.estado !== "ok") await UCPastas.bloco({ antes: $("ptPL"), esconder: [$("ptPL")], chaves: ["cronograma"], usa: "Banco de dados › Cronograma" });
    UCPastas.faixa();
  }
  if (!S.pasta) { if (retrato) S.soRetrato = "semPasta"; return; }
  statusPasta();
  if (S.estado === "ok") entrar();
  else if (retrato) S.soRetrato = "semPasta";   // sem acesso agora: fica com o retrato e o aviso de pasta (UCPastas.faixa)
})();
