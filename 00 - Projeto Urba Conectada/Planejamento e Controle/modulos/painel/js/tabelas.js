/* =====================================================================
   PAINEL — LEITURA DE .XLSX E MOTOR DE TABELAS
   Mesmo resultado do leitor e das operações da versão Python
   (que equivalem às etapas do Power Query). Usa abrirZip (gerencial/js/xlsx.js)
   e o leitor rápido de células (js/comum.js).
   ===================================================================== */
const RE_ESC_X = /_x([0-9A-Fa-f]{4})_/g;
const desescaparX = s => s.indexOf("_x") < 0 ? s : s.replace(RE_ESC_X, (m, h) => String.fromCharCode(parseInt(h, 16)));
const IDS_DATA = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 45, 46, 47, 50, 51, 52, 53, 54, 55, 56, 57, 58]);
function formatoEhData(codigo){
  let c = codigo.replace(/"[^"]*"/g, "").replace(/\\./g, "").replace(/\[(?![hms]\])[^\]]*\]/gi, "").toLowerCase();
  if (c.indexOf("general") >= 0 && !/[dmyhs]/.test(c.replace(/general/g, ""))) return false;
  return /[dmyhs]/.test(c);
}
const colNum = letras => { let n = 0; for (let i = 0; i < letras.length; i++) n = n * 26 + (letras.charCodeAt(i) - 64); return n; };
function colLetras(n){ let s = ""; while (n) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); } return s; }
function resolverAlvo(baseDir, alvo){
  if (alvo.startsWith("/")) return alvo.replace(/^\/+/, "");
  const res = [];
  for (const p of (baseDir ? baseDir + "/" + alvo : alvo).split("/")) { if (p === "..") res.pop(); else if (p && p !== ".") res.push(p); }
  return res.join("/");
}
const atrib = (tag, nome) => { const m = new RegExp("\\s" + nome + '="([^"]*)"').exec(tag); return m ? m[1] : null; };

/* Pasta de trabalho aberta só para leitura (direto do zip) */
async function abrirPasta(buffer){
  const zip = await abrirZip(buffer);
  const wb = await zip.texto("xl/workbook.xml"), rels = await zip.texto("xl/_rels/workbook.xml.rels") || "";
  const alvo = {};
  for (const m of rels.matchAll(/<(?:\w+:)?Relationship\b[^>]*>/g)) alvo[atrib(m[0], "Id")] = atrib(m[0], "Target");
  const abas = new Map();
  for (const m of wb.matchAll(/<(?:\w+:)?sheet\b[^>]*>/g)) {
    const nome = desescXml(atrib(m[0], "name") || ""), rid = atrib(m[0], "r:id") || atrib(m[0], "[\\w]+:id");
    abas.set(nome, resolverAlvo("xl", alvo[rid] || ""));
  }
  let strs = null, estData = null;
  async function strings(){
    if (strs) return strs;
    const t = await zip.texto("xl/sharedStrings.xml");
    if (!t) return strs = [];
    if (!xmlComPrefixo(t)) return strs = lerCompartilhadasRapido(t).map(desescaparX);
    const doc = new DOMParser().parseFromString(t, "application/xml");
    return strs = Array.from(doc.getElementsByTagNameNS("*", "si")).map(si => {
      let s = ""; for (const f of si.children) { if (f.localName === "t") s += f.textContent; else if (f.localName === "r") for (const t2 of f.getElementsByTagNameNS("*", "t")) s += t2.textContent; }
      return desescaparX(s);
    });
  }
  async function estiloData(){
    if (estData) return estData;
    const st = await zip.texto("xl/styles.xml") || "";
    const fmts = {};
    // só o bloco <numFmts> (os formatos condicionais em <dxfs> também têm <numFmt> e não contam)
    const na = st.search(/<(?:\w+:)?numFmts\b/);
    if (na >= 0 && st.charAt(st.indexOf(">", na) - 1) !== "/") {
      const nb = st.indexOf("numFmts>", na + 8), blocoN = st.slice(na, nb < 0 ? st.length : nb);
      for (const m of blocoN.matchAll(/<(?:\w+:)?numFmt\b[^>]*>/g)) fmts[+atrib(m[0], "numFmtId")] = desescXml(atrib(m[0], "formatCode") || "");
    }
    estData = [];
    const xa = st.search(/<(?:\w+:)?cellXfs\b/);
    if (xa >= 0) {
      const xb = st.indexOf("cellXfs>", xa + 8), bloco = st.slice(xa, xb < 0 ? st.length : xb);
      for (const m of bloco.matchAll(/<(?:\w+:)?xf\b[^>]*>/g)) {
        const i = +(atrib(m[0], "numFmtId") || 0);
        estData.push(!(i in fmts) ? IDS_DATA.has(i) : formatoEhData(fmts[i]));
      }
    }
    return estData;
  }
  function valor(t, s, v, inl, ss, ed){
    if (t === "inlineStr") return inl != null ? desescaparX(inl) : null;
    if (t === "str" && (v == null || v === "")) return v === "" ? "" : null;   // fórmula que devolve "" (texto vazio)
    if (v == null) return null;
    if (t === "s") return ss[+v];
    if (t === "str") return desescaparX(v);
    if (t === "b") return v.trim() === "1";
    if (t === "e") return new Erro(v);
    if (t === "d") { const ms = Date.parse(v.replace("Z", "") + (/[T ]\d/.test(v) ? "Z" : "T00:00:00Z")); return isNaN(ms) ? v : new D(ms / DIA_MS + BASE_SERIAL); }
    const x = parseFloat(v), k = +(s || 0);
    return k < ed.length && ed[k] && x >= 0 && x <= 2958465 ? new D(x) : x;
  }
  /* células da aba: chama f(linha, coluna, valor) (linha e coluna começam em 1). faixa = [l0, c0, l1, c1] */
  async function varrer(nomeAba, f, faixa){
    const cam = abas.get(nomeAba);
    if (cam == null) return false;
    const txt = await zip.texto(cam) || "", ss = await strings(), ed = await estiloData();
    if (xmlComPrefixo(txt)) {
      const doc = new DOMParser().parseFromString(txt, "application/xml");
      for (const c of doc.getElementsByTagNameNS("*", "c")) {
        const m = /^([A-Z]+)(\d+)$/.exec(c.getAttribute("r") || ""); if (!m) continue;
        const lin = +m[2], col = colNum(m[1]);
        if (faixa && !(faixa[1] <= col && col <= faixa[3] && faixa[0] <= lin && lin <= faixa[2])) continue;
        let v = null, inl = null;
        for (const e of c.children) { if (e.localName === "v") v = e.textContent; else if (e.localName === "is") inl = Array.from(e.getElementsByTagNameNS("*", "t"), x => x.textContent).join(""); }
        f(lin, col, valor(c.getAttribute("t"), c.getAttribute("s"), v === "" && c.getAttribute("t") !== "str" ? null : v, inl, ss, ed));
      }
      return true;
    }
    // leitor rápido; células sem referência (r) ficam de fora, como no Python
    varrerCelulasRef(txt, (lin, col, t, s, v, inl) => {
      if (faixa && !(faixa[1] <= col && col <= faixa[3] && faixa[0] <= lin && lin <= faixa[2])) return;
      f(lin, col, valor(t, s, v === "" && t !== "str" ? null : v, inl, ss, ed));
    }, faixa);
    return true;
  }
  async function celulas(nomeAba, faixa){
    const cel = new Map();
    const ok = await varrer(nomeAba, (l, c, v) => cel.set(l * 20000 + c, v), faixa);
    return ok ? cel : null;
  }
  async function gradeFaixa(nomeAba, l0, c0, l1, c1){
    const g = Array.from({ length: l1 - l0 + 1 }, () => new Array(c1 - c0 + 1).fill(null));
    const ok = await varrer(nomeAba, (l, c, v) => { g[l - l0][c - c0] = v; }, [l0, c0, l1, c1]);
    return ok ? g : null;
  }
  return { abas, celulas, gradeFaixa, zip };
}
/* varre as células com referência (r="A1"); pula as linhas fora da faixa sem olhar as células */
function varrerCelulasRef(txt, cel, faixa){
  const ini = txt.indexOf("<sheetData");
  if (ini < 0) return;
  let fimSD = txt.indexOf("</sheetData>", ini);
  if (fimSD < 0) fimSD = txt.length;
  for (let i = ini;;) {
    const a = proximaTag(txt, "row", i, fimSD);
    if (a < 0) break;
    const ft = txt.indexOf(">", a);
    if (txt.charCodeAt(ft - 1) === 47) { i = ft + 1; continue; }
    const fimRow = txt.indexOf("</row>", ft);
    if (faixa) { const rr = +(atributoXml(txt.slice(a, ft + 1), "r") || 0); if (rr && (rr < faixa[0] || rr > faixa[2])) { i = fimRow + 6; continue; } }
    let p = ft + 1;
    for (;;) {
      const c0 = proximaTag(txt, "c", p, fimRow);
      if (c0 < 0) break;
      const cf = txt.indexOf(">", c0), tagC = txt.slice(c0, cf + 1);
      const ref = atributoXml(tagC, "r"), t = atributoXml(tagC, "t"), s = atributoXml(tagC, "s");
      let v = null, inl = null;
      if (txt.charCodeAt(cf - 1) === 47) p = cf + 1;
      else {
        const ce = txt.indexOf("</c>", cf), corpo = txt.slice(cf + 1, ce);
        p = ce + 4;
        const va = proximaTag(corpo, "v", 0, -1);
        if (va >= 0) { const vf = corpo.indexOf(">", va); v = corpo.charCodeAt(vf - 1) !== 47 ? desescXml(corpo.slice(vf + 1, corpo.indexOf("</v>", vf))) : ""; }
        if (t === "inlineStr") { const ia = proximaTag(corpo, "is", 0, -1); if (ia >= 0) inl = textoRicoXmlComFonetica(corpo.slice(ia)); }
      }
      const m = ref && /^([A-Z]+)(\d+)$/.exec(ref);
      if (m) cel(+m[2], colNum(m[1]), t, s, v, inl);
    }
    i = fimRow + 6;
  }
}
// texto do <is>: todos os <t>, como o Python (iter)
function textoRicoXmlComFonetica(x){
  let out = "";
  for (const m of x.matchAll(/<(?:\w+:)?t(?:\s[^>]*)?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?t>)/g)) out += m[1] ? desescXml(m[1]) : "";
  return out;
}
/* como o UsedRange do Excel: do 1º ao último canto usado (lista de linhas) */
function grade(cel){
  if (!cel || !cel.size) return [];
  let l0 = Infinity, l1 = -Infinity, c0 = Infinity, c1 = -Infinity;
  for (const k of cel.keys()) { const l = Math.floor(k / 20000), c = k % 20000; if (l < l0) l0 = l; if (l > l1) l1 = l; if (c < c0) c0 = c; if (c > c1) c1 = c; }
  const g = Array.from({ length: l1 - l0 + 1 }, () => new Array(c1 - c0 + 1).fill(null));
  for (const [k, v] of cel) g[Math.floor(k / 20000) - l0][k % 20000 - c0] = v;
  return g;
}

/* ---------------- motor de tabelas ---------------- */
class T {
  constructor(cols, rows){ this.cols = cols ? cols.slice() : []; this.rows = rows || []; }
  idx(nome){ return this.cols.indexOf(nome); }
  copia(){ return new T(this.cols, this.rows.map(r => r.slice())); }
}
// nomes como o Power Query (PromoteAllScalars): vazio = ColumnN; repetido ganha _1, _2...
function nomesCabecalho(valores){
  const usados = new Set(), res = [];
  valores.forEach((x, i) => {
    let nome = x == null || ehErro(x) ? "" : String(paraTexto(x));
    if (nome === "") nome = "Column" + (i + 1);
    const base = nome; let k = 0;
    while (usados.has(nome)) { k++; nome = base + "_" + k; }
    usados.add(nome); res.push(nome);
  });
  return res;
}
async function tLerAba(pasta, nomeAba, promover){
  const cel = await pasta.celulas(nomeAba);
  if (cel == null) return null;
  const g = grade(cel);
  if (!g.length || (g.length === 1 && g[0].length === 1 && g[0][0] == null)) return new T();
  if (promover) return new T(nomesCabecalho(g[0]), g.slice(1));
  return new T(g[0].map((_, i) => "Column" + (i + 1)), g);
}
function tPromover(t){ if (!t.rows.length || !t.cols.length) return; t.cols = nomesCabecalho(t.rows[0]); t.rows = t.rows.slice(1); }
function tExpandir(src, nomeArq, nomes, comOrigem = true){
  nomes = Array.from(nomes);
  const cols = (comOrigem ? ["Nome da Origem"] : []).concat(nomes);
  if (!cols.length) return new T();
  const idx = nomes.map(n => src.idx(n)), out = new T(cols);
  if (!src.rows.length) { out.rows.push((comOrigem ? [nomeArq] : []).concat(nomes.map(() => null))); return out; }
  for (const r of src.rows) out.rows.push((comOrigem ? [nomeArq] : []).concat(idx.map(i => i >= 0 ? r[i] : null)));
  return out;
}
function tConv(t, nome, tipo){ const c = t.idx(nome); if (c < 0) return; for (const r of t.rows) r[c] = converter(r[c], tipo); }
function tConvVarios(t, pares){ for (let i = 0; i < pares.length; i += 2) tConv(t, pares[i], pares[i + 1]); }
function tTrocarErro(t, nome, valor){ const c = t.idx(nome); if (c < 0) return; for (const r of t.rows) if (ehErro(r[c])) r[c] = valor; }
function tTrocarTexto(t, nome, de, para){ const c = t.idx(nome); if (c < 0) return; for (const r of t.rows) if (typeof r[c] === "string") r[c] = r[c].split(de).join(para); }
function tTrocarValor(t, nome, de, para){ const c = t.idx(nome); if (c < 0) return; for (const r of t.rows) if (mesmoValor(r[c], de)) r[c] = para; }
function tFiltrarNaoNulo(t, nome, tambemVazio){
  const c = t.idx(nome);
  if (c < 0) { t.rows = []; return; }
  t.rows = t.rows.filter(r => { const v = r[c]; if (ehErro(v)) return true; if (v == null) return false; if (tambemVazio && v === "") return false; return true; });
}
function tFiltrarFora(t, nome, lista){ const c = t.idx(nome); if (c < 0) return; t.rows = t.rows.filter(r => !lista.some(x => mesmoValor(r[c], x))); }
function tFiltrarDentro(t, nome, lista){ const c = t.idx(nome); if (c < 0) { t.rows = []; return; } t.rows = t.rows.filter(r => lista.some(x => mesmoValor(r[c], x))); }
function tFiltrarData(t, nome, op, limite){
  const c = t.idx(nome);
  if (c < 0) { t.rows = []; return; }
  const lim = numDe(limite);
  t.rows = t.rows.filter(r => {
    const v = r[c];
    if (ehErro(v)) return true;
    if (v == null || typeof v === "string" || typeof v === "boolean") return false;
    const x = numDe(v);
    return (op === "<" && x < lim) || (op === ">" && x > lim) || (op === ">=" && x >= lim);
  });
}
function tRemoverErros(t, nomes){ const cs = nomes.map(n => t.idx(n)).filter(c => c >= 0); if (!cs.length) return; t.rows = t.rows.filter(r => !cs.some(c => ehErro(r[c]))); }
function tRemoverCols(t, nomes){
  const tirar = new Set(nomes), manter = [];
  t.cols.forEach((c, i) => { if (!tirar.has(c)) manter.push(i); });
  if (manter.length === t.cols.length) return;
  t.cols = manter.map(i => t.cols[i]); t.rows = t.rows.map(r => manter.map(i => r[i]));
}
function tRenomear(t, de, para){ const c = t.idx(de); if (c >= 0) t.cols[c] = para; }
function tAddCol(t, nome, valor = null){ t.cols.push(nome); for (const r of t.rows) r.push(valor); }
function tDuplicar(t, nome, novo){ const c = t.idx(nome); if (c < 0) return; t.cols.push(novo); for (const r of t.rows) r.push(r[c]); }
function tCombinar(a, b){
  if (!a.cols.length) return b.copia();
  if (!b.cols.length) return a.copia();
  const cols = a.cols.concat(b.cols.filter(c => a.cols.indexOf(c) < 0));
  const posB = cols.map(c => b.idx(c)), extra = cols.length - a.cols.length;
  const rows = a.rows.map(r => r.concat(new Array(extra).fill(null)));
  for (const r of b.rows) rows.push(posB.map(i => i >= 0 ? r[i] : null));
  return new T(cols, rows);
}
// Table.UnpivotOtherColumns: valor nulo não gera linha; erro numa coluna fixa = linha inteira de erro
function tDesdinamizar(t, fixas, nomeAtr, nomeVal){
  if (!t.cols.length) return new T();
  const fx = new Set(fixas), idxF = [], outras = [];
  t.cols.forEach((c, i) => (fx.has(c) ? idxF : outras).push(i));
  const cols = idxF.map(i => t.cols[i]).concat([nomeAtr, nomeVal]), out = new T(cols), n = cols.length;
  for (const r of t.rows) {
    const erroLinha = idxF.some(i => ehErro(r[i])), chave = idxF.map(i => r[i]);
    for (const i of outras) {
      const v = r[i];
      if (v == null) continue;
      out.rows.push(erroLinha ? new Array(n).fill(ERRO) : chave.concat([t.cols[i], v]));
    }
  }
  return out;
}
function chaveTipada(v){
  if (ehErro(v)) return "E";
  if (v == null) return "N";
  if (typeof v === "string") return "S" + v;
  if (v instanceof D) return "D" + v.n;
  if (typeof v === "boolean") return "B" + v;
  return "F" + v;
}
function tDistinct(t){
  const vistos = new Set();
  t.rows = t.rows.filter(r => { const k = r.map(chaveTipada).join("\u0001"); if (vistos.has(k)) return false; vistos.add(k); return true; });
}
// Text.Proper: inicial maiúscula em cada palavra (hífen, parêntese etc. começam palavra)
const RE_DIGITO_PY = /[\p{Nd}²³¹⁰-⁹₀-₉]/u;
function properPQ(s){
  let res = "", inicio = true;
  for (const ch of s) {
    if (ch.toUpperCase() !== ch.toLowerCase()) { res += inicio ? ch.toUpperCase() : ch.toLowerCase(); inicio = false; }
    else if (RE_DIGITO_PY.test(ch)) { res += ch; inicio = false; }
    else { res += ch; inicio = true; }
  }
  return res;
}
function tProper(t, nome){ const c = t.idx(nome); if (c < 0) return; for (const r of t.rows) if (typeof r[c] === "string") r[c] = properPQ(r[c]); }
// Table.CombineColumns (CombineTextByDelimiter): a nova fica no lugar da primeira delas
function tJuntarColunas(t, nomes, sep, novo){
  const idx = nomes.map(n => t.idx(n));
  if (idx.some(i => i < 0)) return;
  const pos = Math.min(...idx);
  for (const r of t.rows) {
    const partes = []; let erro = false;
    for (const i of idx) { const v = r[i]; if (ehErro(v)) erro = true; else if (v != null) { if (typeof v !== "string") erro = true; else partes.push(v); } }
    r[pos] = erro ? ERRO : partes.join(sep);
  }
  t.cols[pos] = novo;
  const tirar = idx.filter(i => i !== pos).sort((a, b) => b - a);
  for (const i of tirar) { t.cols.splice(i, 1); for (const r of t.rows) r.splice(i, 1); }
}
const listaColunas = (ini, fim, pular = 0) => { const r = []; for (let i = ini; i <= fim; i++) if (i !== pular) r.push("Column" + i); return r; };
