/* =====================================================================
   GERENCIAL — leitura de .xlsx sem bibliotecas (mesma base da Apuração)
   Além dos valores, lê o texto das fórmulas (inclusive fórmulas
   compartilhadas), para reconhecer SUBTOTAL e forecast.
   ===================================================================== */
const $ = id => document.getElementById(id);
function normalizar(v){
  return String(v == null ? "" : v).normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[\s ]+/g, " ").trim().toUpperCase();
}
function paraNumero(v){
  if (typeof v === "number") return v;
  if (v == null) return 0;
  let t = String(v).trim().replace(/\s/g, "");
  if (t === "") return 0;
  let neg = false;
  if (t.endsWith("-")) { neg = true; t = t.slice(0, -1); }
  t = t.replace(/^R\$/i, "");
  if (t.indexOf(",") >= 0) t = t.replace(/\./g, "").replace(",", ".");
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
  const n = Number(t);
  if (isNaN(n)) return 0;
  return neg ? -n : n;
}
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c]));
const r2 = n => Math.round(n * 100) / 100;

async function abrirZip(buffer){
  const u8 = new Uint8Array(buffer), dv = new DataView(buffer);
  let fim = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { fim = i; break; }
  }
  if (fim < 0) throw new Error("não parece ser um Excel .xlsx válido. Se for .xls antigo, abra no Excel e salve como .xlsx.");
  const total = dv.getUint16(fim + 10, true);
  let p = dv.getUint32(fim + 16, true);
  const ent = {}, nomes = [], td = new TextDecoder("utf-8");
  for (let k = 0; k < total; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const metodo = dv.getUint16(p + 10, true), tam = dv.getUint32(p + 20, true);
    const nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
    const off = dv.getUint32(p + 42, true);
    const nome = td.decode(u8.subarray(p + 46, p + 46 + nl)).replace(/^\/+/, "");
    ent[nome.toLowerCase()] = { metodo, tam, off }; nomes.push(nome);
    p += 46 + nl + el + cl;
  }
  const api = {
    nomes,
    async texto(n){ const b = await api.bytes(n); return b == null ? null : td.decode(b); },
    async bytes(n){
      const e = ent[n.replace(/^\/+/, "").toLowerCase()];
      if (!e) return null;
      const ini = e.off + 30 + dv.getUint16(e.off + 26, true) + dv.getUint16(e.off + 28, true);
      const dados = u8.subarray(ini, ini + e.tam);
      if (e.metodo === 0) return dados;
      if (e.metodo === 8) {
        if (typeof DecompressionStream === "undefined") throw new Error("navegador muito antigo. Use o Edge ou o Chrome atualizados.");
        const st = new Blob([dados]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
        return new Uint8Array(await new Response(st).arrayBuffer());
      }
      throw new Error("compactação não suportada (método " + e.metodo + ").");
    }
  };
  return api;
}
const xmlDoc = s => new DOMParser().parseFromString(s, "application/xml");
const tags = (no, nome) => Array.from(no.getElementsByTagNameNS("*", nome));
const textoT = no => tags(no, "t").filter(t => !t.parentNode || t.parentNode.localName !== "rPh").map(t => t.textContent).join("");
function colunaParaIndice(ref){
  let n = 0;
  for (const ch of ref) { const c = ch.charCodeAt(0); if (c < 65 || c > 90) break; n = n * 26 + (c - 64); }
  return n - 1;
}
function indiceParaColuna(i){ let s = ""; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
function linhaDaRef(ref){ const m = String(ref).match(/\d+/); return m ? +m[0] : 0; }
function resolverCaminho(base, alvo){
  if (alvo.startsWith("/")) return alvo.slice(1);
  const partes = base.split("/"); partes.pop();
  for (const p of alvo.split("/")) { if (p === "..") partes.pop(); else if (p !== ".") partes.push(p); }
  return partes.join("/");
}
// fórmula compartilhada: desloca as linhas relativas (sem $) da fórmula mestre
function deslocarLinhas(f, dLinha){
  if (!dLinha) return f;
  return f.replace(/(\$?)([A-Z]{1,3})(\$?)(\d+)/g, (m, c1, col, c2, lin) => c2 === "$" ? m : c1 + col + c2 + (+lin + dLinha));
}

async function abrirXlsx(buffer){
  const zip = await abrirZip(buffer);
  const wb = xmlDoc(await zip.texto("xl/workbook.xml"));
  const rels = xmlDoc(await zip.texto("xl/_rels/workbook.xml.rels") || "<r/>");
  const mapaRels = {};
  tags(rels, "Relationship").forEach(r => mapaRels[r.getAttribute("Id")] = r.getAttribute("Target"));
  let compart = [];
  const ssTxt = await zip.texto("xl/sharedStrings.xml");
  if (ssTxt) compart = xmlComPrefixo(ssTxt) ? tags(xmlDoc(ssTxt), "si").map(textoT) : lerCompartilhadasRapido(ssTxt);
  const estiloData = [];
  const stTxt = await zip.texto("xl/styles.xml");
  if (stTxt) {
    const st = xmlDoc(stTxt), fmts = {};
    tags(st, "numFmt").forEach(f => fmts[f.getAttribute("numFmtId")] = f.getAttribute("formatCode") || "");
    const ehData = id => {
      id = +id;
      if ((id >= 14 && id <= 22) || (id >= 27 && id <= 36) || (id >= 45 && id <= 47) || (id >= 50 && id <= 58)) return true;
      const f = (fmts[id] || "").replace(/\[[^\]]*\]/g, "").replace(/"[^"]*"/g, "").replace(/\\./g, "");
      return /[dy]/i.test(f);
    };
    const xfs = tags(st, "cellXfs")[0];
    if (xfs) tags(xfs, "xf").forEach((xf, i) => estiloData[i] = ehData(xf.getAttribute("numFmtId") || 0));
  }
  const abas = tags(wb, "sheet").map(s => ({
    nome: s.getAttribute("name"),
    estado: s.getAttribute("state") || "visible",
    caminho: resolverCaminho("xl/workbook.xml", mapaRels[s.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id") || s.getAttribute("r:id")] || "")
  }));
  // cada célula: { v: valor (número, texto, Date), f: texto da fórmula ou "" }
  async function lerAba(aba, comFormulas){
    const txt = await zip.texto(aba.caminho) || "<x/>";
    if (!xmlComPrefixo(txt)) return lerAbaRapido(txt, comFormulas);
    const doc = xmlDoc(txt);
    const linhas = [], mestres = {};
    let seq = 0;
    for (const row of tags(doc, "row")) {
      const r = row.getAttribute("r"); const ri = r ? (+r - 1) : seq; seq = ri + 1;
      const vals = []; let ci = 0;
      for (const c of Array.from(row.children).filter(e => e.localName === "c")) {
        const ref = c.getAttribute("r"); if (ref) ci = colunaParaIndice(ref);
        const t = c.getAttribute("t");
        let vNo = null, fNo = null;
        for (const e of c.children) { if (e.localName === "v") vNo = e; else if (e.localName === "f") fNo = e; }
        const v = vNo ? vNo.textContent : null;
        let val = null;
        if (t === "s") val = v != null ? compart[+v] : null;
        else if (t === "inlineStr") val = textoT(c);
        else if (t === "str" || t === "e") val = v;
        else if (t === "b") val = v === "1";
        else if (v != null && v !== "") {
          const n = parseFloat(v);
          val = estiloData[+(c.getAttribute("s") || 0)] ? new Date(Math.round((n - 25569) * 86400000)) : n;
        }
        if (typeof val === "string" && val.trim() === "") val = null;
        if (comFormulas) {
          let f = "";
          if (fNo) {
            f = fNo.textContent || "";
            if (fNo.getAttribute("t") === "shared") {
              const si = fNo.getAttribute("si");
              if (f) mestres[si] = { f, linha: ri + 1 };
              else if (mestres[si]) f = deslocarLinhas(mestres[si].f, ri + 1 - mestres[si].linha);
              else f = "?";
            }
            if (f && f[0] !== "=") f = "=" + f;
          }
          vals[ci] = { v: val, f };
        } else vals[ci] = val;
        ci++;
      }
      linhas[ri] = vals;
    }
    return linhas;
  }
  // mesmo resultado do leitor acima, varrendo o texto (js/comum.js)
  function lerAbaRapido(txt, comFormulas){
    const linhas = [], mestres = {};
    let vals = null;
    varrerCelulas(txt, ri => { vals = linhas[ri] = []; }, (ri, ci, t, s, v, inl, fx, fTipo, fSi) => {
      let val = null;
      if (t === "s") val = v != null ? compart[+v] : null;
      else if (t === "inlineStr") val = inl;
      else if (t === "str" || t === "e") val = v;
      else if (t === "b") val = v === "1";
      else if (v != null && v !== "") {
        const n = parseFloat(v);
        val = estiloData[+(s || 0)] ? new Date(Math.round((n - 25569) * 86400000)) : n;
      }
      if (typeof val === "string" && val.trim() === "") val = null;
      if (comFormulas) {
        let f = "";
        if (fx != null) {
          f = fx;
          if (fTipo === "shared") {
            if (f) mestres[fSi] = { f, linha: ri + 1 };
            else if (mestres[fSi]) f = deslocarLinhas(mestres[fSi].f, ri + 1 - mestres[fSi].linha);
            else f = "?";
          }
          if (f && f[0] !== "=") f = "=" + f;
        }
        vals[ci] = { v: val, f };
      } else vals[ci] = val;
    });
    return linhas;
  }
  return { abas, lerAba };
}
