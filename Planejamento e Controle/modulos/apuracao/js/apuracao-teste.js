
"use strict";
/* Melhorias do teste crítico de 04/12/2026 — PUBLICADO 04/12/2026 (melhorias de uso: seleção, pendências, avisos, listas de mês e categoria) */
/* =====================================================================
   CONFIGURAÇÃO
   ===================================================================== */
// Ao entrar pela Central, abre diretamente o fluxo de trabalho (sem a capa inicial).
// 04/12/2026 (item 9): abrir direto também segue o fluxo da Central (sem capa "Iniciar" e sem a tela inicial da obra).
const ENTRADA_CENTRAL = true;
const POR_PAGINA = 150;
const CHAVE_BASES = "apuracaoObras.bases.v1";
const MESES_ABR = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];

// cabeçalho da extração (normalizado) -> campo interno
const MAPA = {
  "CLASSE DE CUSTO":"ClasseCusto","EMPRESA":"Empresa","CENTRO":"Centro",
  "DESCRICAO DO PROJETO":"Projeto","DESCRICAO DO PEP SUPERIOR":"PEPSuperior","DESCRICAO DO PEP":"PEP",
  "DENOMINACAO DE OBJETO":"Objeto","TEXTO PARTIDA":"TextoPartida","DOC. COMPRAS":"DocCompras",
  "ITEM":"Item","MATERIAL":"Material","TEXTO BREVE MATERIAL":"TextoMaterial","UM":"UM",
  "QTD. TOTAL ENTRADA":"Quantidade","VALOR":"Valor","PERIODO":"Periodo","ANO":"Ano",
  "DATA DOC.":"DataDoc","DESCRICAO CLASSE CUSTO":"DescClasseCusto",
  "Nº DOC":"NumDoc","N° DOC":"NumDoc","NO DOC":"NumDoc",
  "FORNECEDOR":"Fornecedor","DESC. FORN":"DescFornecedor","FONTE":"Fonte",
  // colunas que só existem numa apuração já exportada
  "MES APURACAO":"MesApuracao","CATEGORIA":"Categoria","CONEXAO BI":"ConexaoBI","CHAVE":"ChaveArq",
  "CHAVE ORIGEM":"ChaveOrigem","PARTE":"Parte","VALOR ORIGINAL":"ValorOriginal","QTD ORIGINAL":"QtdOriginal",
  "OBSERVACAO":"Observacao","PROVISORIO":"Provisorio","VALOR ANTERIOR SAP":"ValorAntSAP","ALTERACAO SAP":"AltSAP","CATEGORIA AUTOMATICA":"CatAuto","OBRA / OUTROS":"ObraOutros","AVISO GERENCIAL VISTO":"AvisoVisto",
  "MARCA DO ANALISTA":"MarcaAnalista","TIPO DA LINHA":"TipoLinha"
};
const CAMPOS = ["Fonte","ClasseCusto","Empresa","Centro","Projeto","PEPSuperior","PEP","Objeto",
  "TextoPartida","DocCompras","Item","Material","TextoMaterial","UM","Quantidade","Valor","Periodo","Ano",
  "DataDoc","DescClasseCusto","NumDoc","Fornecedor","DescFornecedor","MesApuracao","Categoria","ConexaoBI",
  "ChaveArq","ChaveOrigem","Parte","ValorOriginal","QtdOriginal","Observacao","Provisorio","ValorAntSAP","AltSAP","CatAuto","ObraOutros","AvisoVisto","MarcaAnalista","TipoLinha"];
const NUMERICOS = ["Quantidade","Valor","ValorOriginal","QtdOriginal"];

// colunas do arquivo exportado (mesma ordem da versão Power Apps)
const SAIDA = [
  ["MesApuracao","Mês Apuração","texto"],["Categoria","Categoria","texto"],["ConexaoBI","Conexão BI","texto"],
  ["Fonte","Fonte","texto"],["ClasseCusto","Classe de Custo","texto"],["Empresa","Empresa","texto"],
  ["Centro","Centro","texto"],["Projeto","Descrição do Projeto","texto"],["PEPSuperior","Descrição do PEP Superior","texto"],
  ["PEP","Descrição do PEP","texto"],["Objeto","Denominação de Objeto","texto"],["TextoPartida","Texto Partida","texto"],
  ["DocCompras","Doc. compras","texto"],["Item","Item","texto"],["Material","Material","texto"],
  ["TextoMaterial","Texto Breve Material","texto"],["UM","UM","texto"],["Quantidade","Qtd. total entrada","numero"],
  ["Valor","Valor","numero"],["Periodo","Período","texto"],["Ano","Ano","texto"],["DataDoc","Data doc.","data"],
  ["DescClasseCusto","Descrição Classe Custo","texto"],["NumDoc","Nº Doc","texto"],["Fornecedor","Fornecedor","texto"],
  ["DescFornecedor","Desc. Forn","texto"],["Chave","Chave","texto"],["ChaveOrigem","Chave Origem","texto"],
  ["Parte","Parte","texto"],["ValorOriginal","Valor Original","numero"],["QtdOriginal","Qtd Original","numero"],
  ["Observacao","Observação","texto"],["Provisorio","Provisório","texto"],
  ["ValorAntSAP","Valor Anterior SAP","numero"],["AltSAP","Alteração SAP","texto"],["CatAuto","Categoria Automática","texto"],
  ["ObraOutros","Obra / Outros","texto"],
  ["AvisoVisto","Aviso Gerencial Visto","texto"],
  // anotação do analista na planilha (ex.: ANTIGO na Esmeraldas): só identifica a linha, não muda valor
  ["MarcaAnalista","Marca do Analista","texto"],
  // tipo escolhido na própria linha (vazio = segue o tipo da categoria no BD_Categorias)
  ["TipoLinha","Tipo da Linha","texto"]
];

// colunas mostradas na tela
const COLS = [
  {c:"LinhaOrigem",t:"Linha",f:"linha"},{c:"DataDoc",t:"Data doc.",f:"data"},{c:"NumDoc",t:"Nº Doc"},{c:"DocCompras",t:"Doc. compras"},{c:"Item",t:"Item"},
  {c:"Objeto",t:"Denominação de objeto",x:1},{c:"TextoPartida",t:"Texto partida",x:1},{c:"DescFornecedor",t:"Fornecedor",x:1},
  {c:"DescClasseCusto",t:"Classe de custo",x:1},{c:"Projeto",t:"Descrição do projeto",x:1},{c:"PEPSuperior",t:"Descrição do PEP superior",x:1},
  {c:"PEP",t:"Descrição do PEP",x:1},{c:"Material",t:"Material"},{c:"TextoMaterial",t:"Texto breve material",x:1},
  {c:"Quantidade",t:"Qtd.",f:"qtd"},{c:"Valor",t:"Valor",f:"valor"}
];

/* =====================================================================
   ESTADO
   ===================================================================== */
const S = {
  bases: { depara: [], cats: [], data: "", nomes: "" },
  regs: [], arquivo: "", revisao: false, obra: "",
  secao: "", busca: "", filtros: new Set(), pagina: 0,
  ord: { c: "LinhaOrigem", asc: true },
  sel: new Set(), alterado: false, modoPasta: false, apuData: null, obraAtual: null,
  meses: listaMeses(), catsObra: [], catsOutras: new Set(), notas: {},
  fixadas: new Set(), fixAssin: ""   // linhas editadas agora: continuam na lista até trocar o filtro (teste 04/12)
};
const $ = id => document.getElementById(id);

// meses da lista: 24 meses para trás até o mês atual + 1 (teste 04/12: antes ia 11 meses à frente)
function listaMeses(){
  const h = new Date(), r = [];
  for (let k = -24; k <= 1; k++) {
    const d = new Date(h.getFullYear(), h.getMonth() + k, 1);
    r.push(MESES_ABR[d.getMonth()] + "/" + String(d.getFullYear()).slice(-2));
  }
  return r;
}
// + os meses que já existem nos dados da obra (mesmo fora da janela), em ordem
function mesesDaObra(){
  const set = new Set(listaMeses());
  S.regs.forEach(r => (r.div || [r]).forEach(x => { if (x.mes) set.add(x.mes); }));
  const k = m => { const [a, b] = String(m).split("/"), i = MESES_ABR.indexOf(a); return i < 0 || !b ? 1e9 : (+b) * 12 + i; };
  return Array.from(set).sort((a, b) => k(a) - k(b));
}

/* =====================================================================
   UTILITÁRIOS
   ===================================================================== */
function normalizar(v){
  if (v == null || v === "") return "";        // caminho rápido: a maioria das células opcionais vem vazia
  return String(v).normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ").trim().toUpperCase();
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
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");   // 12.500 = doze mil e quinhentos
  const n = Number(t);
  if (isNaN(n)) return 0;
  return neg ? -n : n;
}
function iso(d){ return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0"); }
function serialParaISO(n){ return iso(new Date(Math.round((n - 25569) * 86400000))); }
function textoDataParaISO(t){
  const m = String(t).trim().match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})/);
  if (!m) return String(t).trim();
  return m[3] + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0");
}
function isoParaBR(t){ const m = String(t || "").match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + "/" + m[2] + "/" + m[1] : String(t || ""); }
function isoParaSerial(t){
  const m = String(t || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000 + 25569 : null;
}
function hash(s, semente){
  let h = semente >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h.toString(36);
}
const fmtValor = n => (Number(n) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtQtd = n => (Number(n) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 3 });
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c]));
const r2 = n => Math.round(n * 100) / 100;
// ETIQUETAS (coluna OBRA / OUTROS). "" = OBRA (padrão). A lista e se cada uma entra no Gerencial
// ficam no arquivo Etiquetas.xlsx da pasta Categorias; sem o arquivo valem OBRA (entra) e OUTROS (não entra).
const ETIQ_PADRAO = [{ nome: "OBRA", entra: true }, { nome: "OUTROS", entra: false }];
function valEtiq(v){
  const t = String(v == null ? "" : v).replace(/\s+/g, " ").trim().toUpperCase();
  const n = normalizar(t);
  if (!n) return "";
  if (n === "OBRA") return "OBRA";
  if (n === "OUTRO" || n === "OUTROS") return "OUTROS";
  const conhecida = listaEtiquetas().find(e => normalizar(e.nome) === n);
  return conhecida ? conhecida.nome : t;
}
function listaEtiquetas(){ return (S.bases.etiquetas && S.bases.etiquetas.length) ? S.bases.etiquetas : ETIQ_PADRAO; }
const rotEtiq = v => v || "(sem etiqueta)";
// a etiqueta é opcional: "" = sem etiqueta (método de cada analista)
function opcoesEtiq(atual, lista){
  const l = lista || listaEtiquetas();
  let h = '<option value=""' + (!atual ? " selected" : "") + ">(sem etiqueta)</option>" +
    l.map(e => '<option value="' + esc(e.nome) + '"' + (atual === e.nome ? " selected" : "") + ">" + esc(e.nome) + "</option>").join("");
  if (atual && !l.some(e => e.nome === atual)) h += '<option selected value="' + esc(atual) + '">' + esc(atual) + " (não cadastrada)</option>";
  return h;
}

function mensagem(tipo, texto){
  const d = document.createElement("div");
  d.className = "m-" + tipo; d.textContent = texto;
  $("msgs").appendChild(d);
  d.title = "Clique para fechar"; d.onclick = () => d.remove();
  setTimeout(() => d.remove(), tipo === "ok" ? 10000 : 30000);
}
function limparMensagens(){ $("msgs").innerHTML = ""; }
const espera = () => new Promise(r => setTimeout(r, 30));

/* =====================================================================
   LEITOR DE .XLSX (sem bibliotecas externas)
   ===================================================================== */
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
      let saida;
      if (e.metodo === 0) saida = dados;
      else if (e.metodo === 8) {
        if (typeof DecompressionStream === "undefined") throw new Error("navegador muito antigo. Use o Edge ou o Chrome atualizados.");
        const st = new Blob([dados]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
        saida = new Uint8Array(await new Response(st).arrayBuffer());
      } else throw new Error("compactação não suportada (método " + e.metodo + ").");
      return saida;
    }
  };
  return api;
}
const xml = s => new DOMParser().parseFromString(s, "application/xml");
const tags = (no, nome) => Array.from(no.getElementsByTagNameNS("*", nome));
const textoT = no => tags(no, "t").filter(t => !t.parentNode || t.parentNode.localName !== "rPh").map(t => t.textContent).join("");
function colunaParaIndice(ref){
  let n = 0;
  for (const ch of ref) { const c = ch.charCodeAt(0); if (c < 65 || c > 90) break; n = n * 26 + (c - 64); }
  return n - 1;
}
function resolverCaminho(base, alvo){
  if (alvo.startsWith("/")) return alvo.slice(1);
  const partes = base.split("/"); partes.pop();
  for (const p of alvo.split("/")) { if (p === "..") partes.pop(); else if (p !== ".") partes.push(p); }
  return partes.join("/");
}

async function abrirXlsx(buffer){
  const zip = await abrirZip(buffer);
  const wb = xml(await zip.texto("xl/workbook.xml"));
  const rels = xml(await zip.texto("xl/_rels/workbook.xml.rels") || "<r/>");
  const mapaRels = {};
  tags(rels, "Relationship").forEach(r => mapaRels[r.getAttribute("Id")] = r.getAttribute("Target"));
  let compart = [];
  const ssTxt = await zip.texto("xl/sharedStrings.xml");
  if (ssTxt) compart = xmlComPrefixo(ssTxt) ? tags(xml(ssTxt), "si").map(textoT) : lerCompartilhadasRapido(ssTxt);
  const estiloData = [];
  const stTxt = await zip.texto("xl/styles.xml");
  if (stTxt) {
    const st = xml(stTxt), fmts = {};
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
    caminho: resolverCaminho("xl/workbook.xml", mapaRels[s.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id") || s.getAttribute("r:id")] || "")
  }));
  // comFormulas: devolve também linhas.f[linha][coluna] = texto da fórmula (fórmulas compartilhadas já deslocadas)
  async function lerAba(aba, comFormulas){
    const txt = await zip.texto(aba.caminho) || "<x/>";
    if (!xmlComPrefixo(txt)) return lerAbaRapido(txt, comFormulas);
    const doc = xml(txt);
    const linhas = [], formulas = [], mestres = {};
    if (comFormulas) linhas.f = formulas;
    let seq = 0;
    for (const row of tags(doc, "row")) {
      const r = row.getAttribute("r"); const ri = r ? (+r - 1) : seq; seq = ri + 1;
      const vals = []; let ci = 0;
      for (const c of Array.from(row.children).filter(e => e.localName === "c")) {
        const ref = c.getAttribute("r"); if (ref) ci = colunaParaIndice(ref);
        const t = c.getAttribute("t");
        const vNo = Array.from(c.children).find(e => e.localName === "v");
        const v = vNo ? vNo.textContent : null;
        if (comFormulas) {
          const fNo = Array.from(c.children).find(e => e.localName === "f");
          if (fNo) {
            let f = fNo.textContent || "";
            if (fNo.getAttribute("t") === "shared") {
              const si = fNo.getAttribute("si");
              if (f) mestres[si] = { f, linha: ri + 1 };
              else if (mestres[si]) { const d = ri + 1 - mestres[si].linha; f = mestres[si].f.replace(/(\$?)([A-Z]{1,3})(\$?)(\d+)/g, (m, c1, col, c2, lin) => c2 === "$" ? m : c1 + col + c2 + (+lin + d)); }
            }
            (formulas[ri] = formulas[ri] || [])[ci] = f;
          }
        }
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
        vals[ci] = val; ci++;
      }
      linhas[ri] = vals;
    }
    return linhas;
  }
  // mesmo resultado do leitor acima, varrendo o texto (js/comum.js)
  function lerAbaRapido(txt, comFormulas){
    const linhas = [], formulas = [], mestres = {};
    if (comFormulas) linhas.f = formulas;
    let vals = null;
    varrerCelulas(txt, ri => { vals = linhas[ri] = []; }, (ri, ci, t, s, v, inl, f, fTipo, fSi) => {
      if (comFormulas && f != null) {
        if (fTipo === "shared") {
          if (f) mestres[fSi] = { f, linha: ri + 1 };
          else if (mestres[fSi]) { const d = ri + 1 - mestres[fSi].linha; f = mestres[fSi].f.replace(/(\$?)([A-Z]{1,3})(\$?)(\d+)/g, (m, c1, col, c2, lin) => c2 === "$" ? m : c1 + col + c2 + (+lin + d)); }
        }
        (formulas[ri] = formulas[ri] || [])[ci] = f;
      }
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
      vals[ci] = val;
    });
    return linhas;
  }
  return { abas, lerAba };
}

/* =====================================================================
   IDENTIFICA O TIPO DE CADA ARQUIVO
   ===================================================================== */
async function classificar(arquivo){
  // histórico novo (Apuracao_OBRA.json): já vem no formato de linhas, sem abrir Excel
  if (ehHistoricoJson(arquivo.name)) {
    const h = abrirHistoricoJson(await arquivo.text());
    return { tipo: "extracao", aba: "Apuracao", linhas: await h.lerAba(h.abas[0]), cab: 0, notas: h.historico.notas || null };
  }
  // extração grande já lida antes (mesmo nome, tamanho e data): pega pronta do navegador
  const grande = arquivo.size > CACHE_MIN && arquivo.name;
  const ass = grande ? arquivo.name + "|" + arquivo.size + "|" + arquivo.lastModified : "";
  if (grande) { const c = await cacheLer(arquivo.name); if (c && c.ass === ass) return c.info; }
  const info = await classificarXlsx(arquivo);
  if (grande && info.tipo === "extracao") cacheGravar(arquivo.name, { ass, info });   // sem esperar
  return info;
}
/* ---------- cache das extrações lidas (banco próprio no navegador, um registro por arquivo) ---------- */
const CACHE_MIN = 300 * 1024;
function bancoCache(){
  return new Promise((res, rej) => {
    const rq = indexedDB.open("apuracaoCache", 1);
    rq.onupgradeneeded = () => { if (!rq.result.objectStoreNames.contains("planilhas")) rq.result.createObjectStore("planilhas"); };
    rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error);
  });
}
async function cacheLer(nome){
  try { const db = await bancoCache(); return await new Promise(r => { const g = db.transaction("planilhas").objectStore("planilhas").get(nome); g.onsuccess = () => r(g.result || null); g.onerror = () => r(null); }); }
  catch (e) { return null; }
}
async function cacheGravar(nome, valor){
  try { const db = await bancoCache(); await new Promise(r => { const tx = db.transaction("planilhas", "readwrite"); tx.objectStore("planilhas").put(valor, nome); tx.oncomplete = r; tx.onerror = r; tx.onabort = r; }); }
  catch (e) { /* sem espaço ou navegador privado: só não guarda */ }
}
async function classificarXlsx(arquivo){
  const pasta = await abrirXlsx(await arquivo.arrayBuffer());
  for (const aba of pasta.abas) {
    const linhas = await pasta.lerAba(aba);
    const lim = Math.min(linhas.length, 40);
    for (let i = 0; i < lim; i++) {
      const l = linhas[i]; if (!l) continue;
      const nomes = l.map(normalizar);
      if (nomes.indexOf("FONTE") >= 0) return { tipo: "extracao", aba: aba.nome, linhas, cab: i };
      if (nomes.indexOf("CONEXAO BI") >= 0 && nomes.indexOf("CONEXAO GCP") >= 0) return { tipo: "depara", aba: aba.nome, linhas, cab: i };
      if (nomes.indexOf("CATEGORIA FINAL") >= 0 && nomes.indexOf("OBRA") >= 0) return { tipo: "categorias", aba: aba.nome, linhas, cab: i };
    }
  }
  return { tipo: "desconhecido" };
}

function lerDePara(info){
  const cab = info.linhas[info.cab].map(normalizar);
  const iObra = cab.indexOf("CONEXAO BI"), iProj = cab.indexOf("CONEXAO GCP"), iApr = cab.findIndex(c => c.replace(/\s/g, "") === "NOMEAPRESENTACAO");
  const out = [];
  for (let i = info.cab + 1; i < info.linhas.length; i++) {
    const l = info.linhas[i]; if (!l) continue;
    const obra = String(l[iObra] == null ? "" : l[iObra]).trim();
    const proj = String(l[iProj] == null ? "" : l[iProj]).trim();
    const apr = iApr >= 0 && l[iApr] != null ? String(l[iApr]).trim() : "";
    if (obra) out.push([obra, proj, apr]);
  }
  return out;
}
function lerCategorias(info){
  const cab = info.linhas[info.cab].map(normalizar);
  const iCat = cab.indexOf("CATEGORIA FINAL"), iObra = cab.indexOf("OBRA"), iOO = cab.indexOf("OBRA / OUTROS"), iTipo = cab.indexOf("TIPO");
  const iGrupo = cab.indexOf("GRUPO"), iOrdem = cab.indexOf("ORDEM");
  S.bdTemTipo = iTipo >= 0;
  const out = [];
  for (let i = info.cab + 1; i < info.linhas.length; i++) {
    const l = info.linhas[i]; if (!l) continue;
    const cat = String(l[iCat] == null ? "" : l[iCat]).trim();
    const obra = String(l[iObra] == null ? "" : l[iObra]).trim();
    // 3º item: etiqueta padrão da categoria ("" = OBRA)
    // 4º item: tipo de custo (coluna TIPO do BD_Categorias)
    // 5º e 6º: nível 1 do Resumo (coluna GRUPO, ex.: LOTEAMENTO / CONTRAPARTIDA) e posição na estrutura da obra (coluna ORDEM)
    const ordem = iOrdem >= 0 && l[iOrdem] !== "" && l[iOrdem] != null && isFinite(Number(l[iOrdem])) ? Number(l[iOrdem]) : null;
    if (cat && obra) out.push([cat, obra, iOO >= 0 ? valEtiq(l[iOO]) : "", iTipo >= 0 && l[iTipo] != null ? String(l[iTipo]).trim() : "",
      iGrupo >= 0 && l[iGrupo] != null ? String(l[iGrupo]).trim() : "", ordem]);
  }
  return out;
}

/* lê as linhas da extração (mesma regra e mesma Chave da versão Power Apps) */
function lerExtracao(info){
  const colunas = [];
  info.linhas[info.cab].forEach((c, j) => { const campo = MAPA[normalizar(c)]; if (campo) colunas.push({ j, campo, num: NUMERICOS.indexOf(campo) >= 0 }); });
  const revisao = colunas.some(c => c.campo === "ChaveArq");
  const recs = [], ocorr = {};
  const vazio = {}; CAMPOS.forEach(c => vazio[c] = NUMERICOS.indexOf(c) >= 0 ? 0 : "");
  for (let i = info.cab + 1; i < info.linhas.length; i++) {
    const lin = info.linhas[i];
    if (!lin || lin.every(c => c == null || String(c).trim() === "")) continue;
    const r = Object.assign({}, vazio);
    for (const col of colunas) {
      const v = lin[col.j];
      if (col.num) r[col.campo] = paraNumero(v);
      else if (col.campo === "DataDoc") r[col.campo] = v instanceof Date ? iso(v) : typeof v === "number" ? serialParaISO(v) : textoDataParaISO(v == null ? "" : v);
      else r[col.campo] = v == null ? "" : (v instanceof Date ? isoParaBR(iso(v)) : String(v).trim());
    }
    r.Fonte = normalizar(r.Fonte);
    r.LinhaOrigem = i + 1;
    if (r.ChaveArq !== "") r.Chave = r.ChaveArq;
    else {
      const base = [r.Fonte, r.NumDoc, r.DocCompras, r.Item, r.DataDoc, Number(r.Valor).toFixed(2),
        Number(r.Quantidade).toFixed(3), r.TextoPartida, r.ClasseCusto].join("|");
      ocorr[base] = (ocorr[base] || 0) + 1;
      r.Chave = hash(base, 2166136261) + hash(base, 374761393) + "-" + ocorr[base];
    }
    recs.push(r);
  }
  // junta as partes divididas (apuração revisada) na linha original
  const regs = [], porOrig = {};
  for (const r of recs) {
    if (r.ChaveOrigem && r.Parte) {
      let o = porOrig[r.ChaveOrigem];
      if (!o) {
        o = Object.assign({}, r, { Chave: r.ChaveOrigem, Valor: Number(r.ValorOriginal), Quantidade: Number(r.QtdOriginal) || 0,
          mes: "", cat: "", div: [], _somaQtd: 0 });
        porOrig[r.ChaveOrigem] = o; regs.push(o);
      }
      o._somaQtd += Number(r.Quantidade) || 0;
      o.div.push({ n: parseInt(r.Parte, 10) || o.div.length + 1, mes: r.MesApuracao, cat: r.Categoria, valor: r2(Number(r.Valor)), obs: r.Observacao || "", oo: valEtiq(r.ObraOutros), iVisto: normalizar(r.AvisoVisto) === "SIM", marca: r.MarcaAnalista || "", tipo: r.TipoLinha || "" });
      if (normalizar(r.Provisorio) === "SIM") o.prov = true;
      o.obs = "";
      if (r.AltSAP) { o.alterada = true; o.altNota = r.AltSAP; o.valorAnt = paraNumero(r.ValorAntSAP); }
    } else {
      regs.push(Object.assign(r, { mes: r.MesApuracao || "", cat: r.Categoria || "", div: null, obs: r.Observacao || "", prov: normalizar(r.Provisorio) === "SIM",
        alterada: !!r.AltSAP, altNota: r.AltSAP || "", valorAnt: r.AltSAP ? paraNumero(r.ValorAntSAP) : "", catAuto: normalizar(r.CatAuto) === "SIM", oo: valEtiq(r.ObraOutros), iVisto: normalizar(r.AvisoVisto) === "SIM", tipo: r.TipoLinha || "" }));
    }
  }
  for (const o of Object.values(porOrig)) {
    o.div.sort((a, b) => a.n - b.n);
    if (!o.Quantidade) o.Quantidade = Math.round(o._somaQtd * 1000) / 1000;
  }
  // o texto de busca de cada linha é montado só na 1ª pesquisa (buscaDe), não ao abrir a obra
  return { regs, revisao };
}
function buscaDe(r){
  if (r.busca == null) r.busca = normalizar([r.NumDoc, r.DocCompras, r.TextoPartida, r.DescFornecedor, r.Fornecedor, r.DescClasseCusto,
    r.ClasseCusto, r.PEP, r.PEPSuperior, r.Material, r.TextoMaterial, r.Objeto, isoParaBR(r.DataDoc)].join(" | "));
  return r.busca;
}

/* =====================================================================
   BASES (guardadas neste navegador)
   ===================================================================== */
function salvarBases(){ try { localStorage.setItem(CHAVE_BASES, JSON.stringify(S.bases)); } catch (e) {} }
function carregarBasesSalvas(){
  try { const t = localStorage.getItem(CHAVE_BASES); if (t) S.bases = Object.assign(S.bases, JSON.parse(t)); } catch (e) {}
}
function obrasDisponiveis(){
  const vistas = {}, out = [];
  S.bases.depara.forEach(([o]) => { const k = normalizar(o); if (!vistas[k]) { vistas[k] = 1; out.push(o.trim()); } });
  return out.sort((a, b) => a.localeCompare(b, "pt-BR"));
}
/* ---------- ligação com o Gerencial da obra (Gerencial_OBRA.json, pasta Gerenciais) ---------- */
S.ger = null;
// 25/11/2026 (decisão do Felipe): a Apuração NÃO se liga ao Gerencial por enquanto. Para religar: true.
const LIGAR_GERENCIAL = false;
async function lerGerencialObra(pedir){
  S.ger = null; S.gerMotivo = "";
  if (!LIGAR_GERENCIAL) return;
  try {
    const h = await dbGet("pastas", "gerenciais");
    if (!h) { S.gerMotivo = "pasta Gerenciais ainda não conectada (página Gerencial)"; return; }
    if ((await permissao(h, "read", pedir)) !== "granted") { S.gerMotivo = "pasta Gerenciais sem permissão: clique em ↻ Atualizar"; return; }
    const nome = "Gerencial_" + String(S.obra).trim().replace(/\s+/g, "_").replace(/[\\\/:*?"<>|]/g, "") + ".json";
    let fh; try { fh = await h.getFileHandle(nome); } catch (e) { S.gerMotivo = "esta obra ainda não tem Gerencial (" + nome + ")"; return; }
    const d = JSON.parse(await (await fh.getFile()).text());
    const nos = d.nos || [], P = {}; nos.forEach(n => P[n.id] = n);
    const grupo = n => { let x = n; while (x && x.pai != null) { const pai = P[x.pai]; if (!pai) break; if (pai.pai == null) return x.id !== n.id ? x.nome : ""; x = pai; } return ""; };
    const itens = nos.filter(n => n.tipo === "item"), porNome = {};
    itens.forEach(n => { const k = normalizar(n.nome); (porNome[k] = porNome[k] || []).push(n); });
    const rot = {};
    for (const lista of Object.values(porNome)) {
      if (lista.length === 1) { rot[lista[0].id] = lista[0].nome.trim(); continue; }
      const conta = a => { const c = {}; a.forEach(([, r]) => c[normalizar(r)] = (c[normalizar(r)] || 0) + 1); return c; };
      const r1 = lista.map(n => [n, n.nome.trim() + (grupo(n) ? " · " + grupo(n).trim() : "")]);
      let c = conta(r1);
      const r2 = r1.map(([n, r]) => [n, c[normalizar(r)] > 1 && n.forn ? r + " · " + n.forn.trim() : r]);
      c = conta(r2);
      r2.forEach(([n, r]) => rot[n.id] = c[normalizar(r)] > 1 ? r + " · linha " + (n.linhaExcel || n.id) : r);
    }
    const lista = itens.map(n => ({ rot: rot[n.id], nome: n.nome.trim(), grupo: grupo(n), repetido: porNome[normalizar(n.nome)].length > 1 }));
    S.ger = { arquivo: nome, itens: lista, rotulos: new Set(lista.map(x => normalizar(x.rot))), vinc: new Set(Object.keys(d.vinculos || {})), porRot: new Map(lista.map(x => [normalizar(x.rot), x])) };
  } catch (e) { S.gerMotivo = "não foi possível ler o Gerencial: " + e.message; }
}
// categoria com ligação no Gerencial: é uma linha do Gerencial ou já foi ligada lá (1 linha, linha do mês, distribuir ou "não entra")
const ligadaGer = cat => !S.ger || !cat || S.ger.rotulos.has(normalizar(cat)) || S.ger.vinc.has(normalizar(cat));
const semLigacaoGer = l => !!S.ger && !!catDe(l) && !ligadaGer(catDe(l));
const avisoGer = l => semLigacaoGer(l) && !(l.p ? l.p.iVisto : l.r.iVisto);
function atualizarCatsObra(){
  const alvo = normalizar(S.obra);
  const lista = [], vistos = {};
  S.bases.cats.forEach(([c, o]) => { if (normalizar(o) === alvo && !vistos[c]) { vistos[c] = 1; lista.push(c); } });
  // mantém categorias já usadas na apuração, mesmo se saíram da base
  S.regs.forEach(r => {
    [r.cat].concat(r.div ? r.div.map(p => p.cat) : []).forEach(c => { if (c && !vistos[c]) { vistos[c] = 1; lista.push(c); } });
  });
  // linhas do Gerencial da obra também são categorias (nome · bloco quando o nome se repete)
  if (S.ger) S.ger.itens.forEach(x => { if (!lista.some(c => normalizar(c) === normalizar(x.rot))) lista.push(x.rot); });
  // teste 04/12 (item 7): primeiro as categorias da obra; as que só existem no BD para OUTRAS obras
  // (usadas aqui por rateio) vão para o fim, no grupo "Outras obras". Nada é removido.
  const daObra = new Set(), deOutras = new Set();
  S.bases.cats.forEach(([c, o]) => { if (normalizar(o) === alvo) daObra.add(normalizar(c)); else deOutras.add(normalizar(c)); });
  S.catsOutras = new Set(lista.filter(c => !daObra.has(normalizar(c)) && deOutras.has(normalizar(c))).map(normalizar));
  const ord = (a, b) => a.localeCompare(b, "pt-BR");
  S.catsObra = lista.filter(c => !S.catsOutras.has(normalizar(c))).sort(ord)
    .concat(lista.filter(c => S.catsOutras.has(normalizar(c))).sort(ord));
}
// opções de categoria: as da obra e, no fim, o grupo "Outras obras" (teste 04/12, item 7)
function opcoesCat(lista, atual){
  let h = '<option value=""></option>', achou = !atual, grupo = false;
  for (const v of lista) {
    if (!grupo && S.catsOutras.has(normalizar(v))) { grupo = true; h += '<optgroup label="Outras obras">'; }
    const s = v === atual; if (s) achou = true;
    h += "<option" + (s ? " selected" : "") + ">" + esc(v) + "</option>";
  }
  if (grupo) h += "</optgroup>";
  if (!achou) h += "<option selected>" + esc(atual) + "</option>";
  return h;
}
function detectarObra(){
  if (S.revisao) {
    const r = S.regs.find(x => x.ConexaoBI);
    if (r) return { obra: r.ConexaoBI.trim(), faltam: [] };
  }
  const mapa = {};
  S.bases.depara.forEach(([o, p]) => { if (p) mapa[normalizar(p)] = o.trim(); });
  const cont = {}, faltam = {};
  S.regs.forEach(r => {
    const o = mapa[normalizar(r.Projeto)];
    if (o) cont[o] = (cont[o] || 0) + 1;
    else if (r.Projeto) faltam[r.Projeto] = 1;
  });
  const obras = Object.keys(cont).sort((a, b) => cont[b] - cont[a]);
  return { obra: obras[0] || "", varias: obras.length > 1 ? obras : null, faltam: Object.keys(faltam) };
}

/* =====================================================================
   CARREGAR ARQUIVOS
   ===================================================================== */
async function processarArquivos(lista){
  if (!lista || !lista.length) return;
  if (S.alterado && !confirm("Há alterações não exportadas. Carregar outros arquivos vai descartá-las se for uma nova extração. Continuar?")) return;
  limparMensagens();
  $("carregando").style.display = "flex";
  await espera();
  let novaExt = null;
  try {
    for (const arq of Array.from(lista)) {
      let info;
      try { info = await classificar(arq); }
      catch (e) { mensagem("erro", arq.name + ": " + e.message); continue; }
      if (info.tipo === "depara") {
        S.bases.depara = lerDePara(info);
        S.bases.data = new Date().toLocaleString("pt-BR");
        mensagem("ok", "De-Para carregado: " + arq.name + " (" + S.bases.depara.length + " linhas).");
      } else if (info.tipo === "categorias") {
        S.bases.cats = lerCategorias(info);
        S.bases.data = new Date().toLocaleString("pt-BR");
        mensagem("ok", "Categorias carregadas: " + arq.name + " (" + S.bases.cats.length + " linhas).");
      } else if (info.tipo === "extracao") {
        if (novaExt) { mensagem("aviso", arq.name + " ignorado: selecione só uma extração por vez."); continue; }
        novaExt = { info, nome: arq.name };
      } else {
        mensagem("erro", arq.name + ": arquivo não reconhecido. A extração precisa ter a coluna Fonte; o De-Para, as colunas Conexão BI e Conexão GCP; o BD_Categorias, CATEGORIA FINAL e OBRA.");
      }
      await espera();
    }
    salvarBases();
    if (novaExt) {
      const lido = lerExtracao(novaExt.info);
      if (!lido.regs.length) { mensagem("erro", novaExt.nome + ": não há linhas abaixo do cabeçalho."); }
      else {
        S.regs = lido.regs; S.revisao = lido.revisao; S.arquivo = novaExt.nome; S.modoPasta = false; S.apuData = null;
        S.sel.clear(); S.pagina = 0; S.busca = ""; $("busca").value = ""; S.alterado = false; S.revisar = null; limparHistorico();
        const fontes = secoes();
        S.secao = fontes.indexOf("CJI3") >= 0 ? "CJI3" : fontes[0];
        const det = detectarObra();
        S.obra = det.obra;
        if (det.varias) mensagem("aviso", "A extração tem projetos de mais de uma obra (" + det.varias.join(", ") + "). Usei " + det.obra + ". Troque no campo Obra, se precisar.");
        if (det.faltam.length) { registrarSemCadastro(det.faltam); mensagem("aviso", "Projetos sem cadastro no De-Para: " + det.faltam.join("; ") + ". Clique em De-Para (barra de filtros) para cadastrar."); }
        if (!S.obra) mensagem("aviso", "Obra não identificada. Escolha no campo Obra, no topo.");
        mensagem("ok", (S.revisao ? "Apuração carregada para revisão: " : "Extração carregada: ") + novaExt.nome +
          " (" + S.regs.length + " lançamentos, aba " + novaExt.info.aba + ").");
      }
    }
    if (!S.bases.depara.length || !S.bases.cats.length) mensagem("aviso", "Faltam as bases: conecte a pasta Categorias ou selecione o De_Para_Empreendimentos.xlsx e o BD_Categorias.xlsx junto com a extração.");
  } finally {
    $("carregando").style.display = "none";
  }
  atualizarStatus();
  if (S.regs.length) { montarTela(true); setTimeout(() => alertarProvisorias("abertura"), 300); }
}
function secoes(){
  const f = {};
  S.regs.forEach(r => f[r.Fonte || "(SEM FONTE)"] = 1);
  return Object.keys(f).sort();
}
function atualizarStatus(){ /* o status das pastas aparece na tela de conexão */ }

/* =====================================================================
   TELA
   ===================================================================== */
function irPara(tela){ document.body.className = "tela-" + tela; window.scrollTo(0, 0); }
function montarTela(abrindo){
  if (abrindo) {
    S.foco = null; S.colFiltros = {}; S.objDispensado = false; zerarResumo();
    // obra nova sempre abre na Apuração, com o botão "Apuração" aceso
    S.vista = "apuracao"; $("telaEdicao").dataset.vista = "apuracao";
    document.querySelectorAll("#segVista button").forEach(b => b.classList.toggle("ativo", b.dataset.vista === "apuracao"));
    irPara(ENTRADA_CENTRAL ? "edicao" : "menu");
  }
  else if (!document.body.classList.contains("tela-edicao")) irPara("edicao");
  $("nomeObra").textContent = S.obra ? apresentacao(S.obra) : "(escolha a obra)";
  $("nomeObra").hidden = !S.modoPasta;
  $("selObra").hidden = S.modoPasta;
  $("btnTrocar").textContent = S.modoPasta ? "Trocar obra" : "Abrir outro arquivo";
  $("acoesBase").hidden = !S.modoPasta;
  $("tagRev").textContent = S.apuData ? "Última apuração " + new Date(S.apuData).toLocaleDateString("pt-BR") : (S.revisao ? "Modo revisão" : "Primeira apuração");
  // teste 04/12 (item 4): extração do SAP com mais de 30 dias
  const velha = textoExtVelha(S.modoPasta && S.obraAtual ? S.obraAtual.ultimaExt : 0);
  if ($("tagExtVelha")) { $("tagExtVelha").hidden = !velha; $("tagExtVelha").textContent = velha; $("tagExtVelha").title = velha; }
  if (abrindo && velha) mensagem("aviso", velha);
  if (abrindo) S.fixadas.clear();
  S.meses = mesesDaObra();   // teste 04/12 (item 8)
  const nNovas = S.regs.filter(r => r.nova).length;
  if (!nNovas) S.filtros.delete("novas");
  const obras = obrasDisponiveis();
  if (S.obra && obras.map(normalizar).indexOf(normalizar(S.obra)) < 0) obras.unshift(S.obra);
  $("selObra").innerHTML = '<option value="">(escolha a obra)</option>' +
    obras.map(o => '<option' + (normalizar(o) === normalizar(S.obra) ? " selected" : "") + ">" + esc(o) + "</option>").join("");
  atualizarCatsObra();
  posCategorias();
  montarLote();
  $("btnExportar").disabled = false; $("btnExcel").disabled = false;
  desenhar();
}
function montarLote(){
  $("loteMes").innerHTML = '<option value="">Mês…</option>' + S.meses.map(m => "<option>" + m + "</option>").join("") + '<option value="__L">(limpar mês)</option>';
  $("loteCat").innerHTML = '<option value="">Categoria final…</option>' + opcoesCat(S.catsObra, "").replace('<option value=""></option>', "") + '<option value="__L">(limpar categoria)</option>';
  $("loteOO").innerHTML = '<option value="">Etiqueta…</option>' + listaEtiquetas().map(e => '<option value="' + esc(e.nome) + '">' + esc(e.nome) + "</option>").join("") + '<option value="__L">(sem etiqueta)</option>';
}
function opcoes(lista, atual){
  let h = '<option value=""></option>';
  let achou = !atual;
  for (const v of lista) { const s = v === atual; if (s) achou = true; h += "<option" + (s ? " selected" : "") + ">" + esc(v) + "</option>"; }
  if (!achou) h += "<option selected>" + esc(atual) + "</option>";
  return h;
}

// cada linha da tela: {id, r, p} — p é a parte (quando a linha foi dividida)
function linhasDaSecao(secao){
  const out = [];
  S.regs.forEach((r, i) => {
    if ((r.Fonte || "(SEM FONTE)") !== secao) return;
    if (r.div) r.div.forEach(p => out.push({ id: i + "#" + p.n, i, r, p }));
    else out.push({ id: String(i), i, r, p: null });
  });
  return out;
}
const mesDe = l => l.p ? l.p.mes : l.r.mes;
const catDe = l => l.p ? l.p.cat : l.r.cat;
const valorDe = l => l.p ? l.p.valor : l.r.Valor;
const qtdDe = l => l.p ? (l.r.Valor ? Math.round(l.r.Quantidade * l.p.valor / l.r.Valor * 1000) / 1000 : 0) : l.r.Quantidade;
// PENDÊNCIA (regra única, teste 04/12/2026, item 3) — a mesma conta na tela inicial da obra, no filtro "Pendente"
// e no card "Pendências da apuração" do Resumo. Só conta o que ENTRA na apuração (não conta ME2L, FORA DA APURAÇÃO,
// ESTOQUE e LIXO) e cada linha conta uma vez só, mesmo com mais de um motivo. Motivos:
//   mes = sem mês · cat = sem categoria · auto = categoria AUTO a conferir · prov = provisório em aberto
//   semtipo = categoria sem denominação final (valor diferente de zero)
function motivosPendencia(r, p){
  const mes = p ? p.mes : r.mes, cat = p ? p.cat : r.cat;
  const tipo = (p ? p.tipo : r.tipo) || (cat ? tipoDe(cat, S.obra) : "");
  if (naoEntra(cat, tipo, r.Fonte || "(SEM FONTE)")) return [];
  const m = [];
  if (!mes) m.push("mes");
  if (!cat) m.push("cat");
  if (!p && r.catAuto) m.push("auto");
  if (r.prov) m.push("prov");
  if (cat && !tipo && Math.abs(Number(p ? p.valor : r.Valor) || 0) >= 0.005) m.push("semtipo");
  return m;
}
const pendente = l => motivosPendencia(l.r, l.p).length > 0;
// conta da obra toda (todas as abas/fontes que entram na apuração)
function contarPendencias(){
  let n = 0;
  S.regs.forEach(r => { if (r.div) r.div.forEach(p => { if (motivosPendencia(r, p).length) n++; }); else if (motivosPendencia(r, null).length) n++; });
  return n;
}
// guarda neste navegador a última conta de pendências de cada obra (só para a lista "Escolha a obra" não dizer "Em dia" à toa)
const CHAVE_PEND = "apuracaoObras.pendencias.v1";
function guardarPendObra(n){
  if (!S.obra || !S.modoPasta) return;
  try { const m = JSON.parse(localStorage.getItem(CHAVE_PEND) || "{}"); m[normalizar(S.obra)] = n; localStorage.setItem(CHAVE_PEND, JSON.stringify(m)); } catch (e) {}
}
function pendGuardada(obra){
  try { const v = JSON.parse(localStorage.getItem(CHAVE_PEND) || "{}")[normalizar(obra)]; return typeof v === "number" ? v : null; } catch (e) { return null; }
}
// extração do SAP com mais de 30 dias (teste 04/12, item 4)
const DIAS_EXT_VELHA = 30;
function textoExtVelha(data){
  if (!data) return "";
  const dias = (Date.now() - data) / 86400000;
  if (dias <= DIAS_EXT_VELHA) return "";
  return "Extração do SAP de " + new Date(data).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) + " — mais de " + DIAS_EXT_VELHA + " dias. Atualize.";
}
// linha que NÃO entra na apuração (todas as partes fora): ME2L, FORA DA APURAÇÃO, ESTOQUE, LIXO (teste 04/12, item 11)
function linhaForaDaApuracao(r){
  const fora = (cat, tipo) => !!naoEntra(cat, tipo || (cat ? tipoDe(cat, S.obra) : ""), r.Fonte || "(SEM FONTE)");
  return r.div && r.div.length ? r.div.every(p => fora(p.cat, p.tipo)) : fora(r.cat, r.tipo);
}
const obsDe = l => (l.p ? l.p.obs : l.r.obs) || "";
const ooDe = l => (l.p ? l.p.oo : l.r.oo) || "";
const marcaDe = l => (l.p && l.p.marca != null ? l.p.marca : l.r.MarcaAnalista) || "";   // anotação do analista (ex.: ANTIGO), por parte quando dividida
const ooMarca = l => { const v = ooDe(l); return v && normalizar(v) !== "OBRA" ? v : ""; };   // etiqueta mostrada na tela
// tipo da linha: o escolhido na própria linha; se não houver, o tipo da categoria (BD_Categorias)
const tipoProprio = l => (l.p ? l.p.tipo : l.r.tipo) || "";
const tipoLinhaDe = l => tipoProprio(l) || (catDe(l) ? tipoDe(catDe(l), S.obra) : "");
// tipos que a categoria já tem nesta obra: o do BD + os já escolhidos em linhas desta categoria
// (índice montado uma vez por desenho da tabela; desenhar() zera TIPOS_USADOS)
let TIPOS_USADOS = null;
function tiposDaCat(cat){
  if (!TIPOS_USADOS) {
    TIPOS_USADOS = new Map();
    S.regs.forEach(r => (r.div || [r]).forEach(x => {
      if (!x.tipo || !x.cat) return;
      const c = normalizar(x.cat), m = TIPOS_USADOS.get(c) || new Map();
      if (!m.has(normalizar(x.tipo))) m.set(normalizar(x.tipo), x.tipo);
      TIPOS_USADOS.set(c, m);
    }));
  }
  const m = new Map(), padrao = tipoDe(cat, S.obra);
  if (padrao) m.set(normalizar(padrao), padrao);
  (TIPOS_USADOS.get(normalizar(cat)) || new Map()).forEach((t, k) => { if (!m.has(k)) m.set(k, t); });
  return Array.from(m.values());
}

// filtros de situação (lado esquerdo da barra)
const SITUACOES = {
  todos:    { rot: "Tudo",          teste: () => true },
  apurado:  { rot: "Apurado",       teste: l => !pendente(l) },
  pend:     { rot: "Pendente",      teste: l => pendente(l) },
  mes:      { rot: "Sem mês",       teste: l => !mesDe(l) },
  cat:      { rot: "Sem categoria", teste: l => !catDe(l) },
  novas:    { rot: "Novas",         teste: l => !!l.r.nova },
  prov:     { rot: "Provisórias",   teste: l => !!l.r.prov },
  alt:      { rot: "Alteradas",     teste: l => !!l.r.alterada },
  auto:     { rot: "Categoria AUTO", teste: l => !l.p && !!l.r.catAuto },
  outros:   { rot: "Etiqueta ≠ OBRA", teste: l => !!ooMarca(l) },
  imp:      { rot: "Importadas",    teste: l => !!l.r.imp },
  semger:   { rot: "Sem ligação com o Gerencial", teste: l => semLigacaoGer(l) }
};
// linhas da aba atual, já com a busca e a revisão aplicadas (sem o filtro de situação)
function linhasBase(){
  const b = normalizar(S.busca);
  return linhasDaSecao(S.secao).filter(l => (!b || buscaDe(l.r).indexOf(b) >= 0 || normalizar(obsDe(l)).indexOf(b) >= 0) && (!S.revisar || S.revisar.has(l.id)) && (!S.foco || S.foco.ids.has(l.id) || S.foco.base.has(String(l.i))));
}
function desenharFiltrosAtivos(){
  const ativos = Array.from(S.filtros).filter(k => SITUACOES[k]);
  $("btnFiltros").innerHTML = "Filtros" + (ativos.length ? ' <b class="nf">' + ativos.length + "</b>" : "") + " ▾";
  $("btnFiltros").classList.toggle("ativo", !!ativos.length);
  $("filtrosAtivos").innerHTML = ativos.map(k => '<button class="chip-ativo" data-tira="' + k + '" title="Remover este filtro">' + esc(SITUACOES[k].rot) + " ✕</button>").join("");
  $("filtrosResumo").textContent = ativos.length ? ativos.length + " filtro(s) ligado(s)" : "nenhum filtro ligado";
}
function desenharSituacao(){
  const base = linhasBase(), temNovas = S.regs.some(r => r.nova), temProv = S.regs.some(r => r.prov), temAlt = S.regs.some(r => r.alterada), temAuto = S.regs.some(r => r.catAuto), temOutros = S.regs.some(r => (r.oo && r.oo !== "OBRA") || (r.div && r.div.some(p => p.oo && p.oo !== "OBRA"))), temImp = S.regs.some(r => r.imp);
  $("situacao").innerHTML = Object.keys(SITUACOES).filter(k => (k !== "novas" || temNovas) && (k !== "prov" || temProv) && (k !== "alt" || temAlt) && (k !== "auto" || temAuto) && (k !== "outros" || temOutros) && (k !== "imp" || temImp) && (k !== "semger" || !!S.ger)).map(k => {
    const n = k === "todos" ? base.length : base.filter(SITUACOES[k].teste).length;
    return '<button class="chip-sit chip-sit--' + k + ((k === "todos" ? !S.filtros.size : S.filtros.has(k)) ? " ativo" : "") + '" data-filtro="' + k + '" title="' + (k === "todos" ? "Mostrar todas as linhas" : "Clique para filtrar · segure Ctrl para combinar com outros filtros") + '">' +
      SITUACOES[k].rot + ' <span class="chip-sit__n">' + n.toLocaleString("pt-BR") + "</span></button>";
  }).join("");
  desenharFiltrosAtivos();
}
// clique simples: só aquele filtro · Ctrl+clique: liga/desliga somando aos outros · "Tudo" limpa
function aplicarFiltro(k, somar, alternar){
  if (k === "todos") S.filtros.clear();
  else if (somar) { S.filtros.has(k) ? S.filtros.delete(k) : S.filtros.add(k); }
  else if (alternar && S.filtros.size === 1 && S.filtros.has(k)) S.filtros.clear();
  else { S.filtros.clear(); S.filtros.add(k); }
  S.fixadas.clear();   // reaplicar o filtro solta as linhas fixadas (teste 04/12, item 6)
  S.pagina = 0; desenhar();
}
// teste 04/12 (item 6): "assinatura" da lista (aba, busca, filtros, filtros de coluna, revisão, foco).
// Quando ela muda, as linhas fixadas (editadas agora) são soltas e passam a seguir o filtro normal.
function assinaturaLista(){
  const cf = Object.keys(S.colFiltros || {}).sort().map(c => c + ":" + (S.colFiltros[c] ? S.colFiltros[c].size + ":" + Array.from(S.colFiltros[c]).slice(0, 30).join("¦") : ""));
  return [S.secao, S.busca, Array.from(S.filtros).sort().join(","), cf.join("|"), S.revisar ? "R" + S.revisar.size : "", S.foco ? "F" + (S.foco.ids ? S.foco.ids.size : 0) : ""].join("#");
}
function conferirFixadas(){
  const a = assinaturaLista();
  if (a !== S.fixAssin) { S.fixAssin = a; S.fixadas.clear(); }
}
function fixar(ids){ conferirFixadas(); (ids || []).forEach(id => S.fixadas.add(String(id))); }
function linhasFiltradas(exceto){
  const b = normalizar(S.busca);
  conferirFixadas();
  // vários filtros marcados (com Ctrl) mostram a soma: linha que atende a qualquer um deles
  // linha fixada (editada agora) continua na lista até o filtro ser trocado
  const testes = Array.from(S.filtros).map(k => SITUACOES[k]).filter(Boolean).map(f => f.teste);
  let ls = testes.length ? linhasBase().filter(l => S.fixadas.has(l.id) || testes.some(t => t(l))) : linhasBase();
  ls = aplicarFiltrosColuna(ls, exceto);
  const { c, asc } = S.ord, sinal = asc ? 1 : -1;
  const chave = l => c === "Valor" ? valorDe(l) : c === "Quantidade" ? qtdDe(l) : c === "mes" ? mesDe(l) : c === "cat" ? catDe(l) : c === "tipo" ? tipoLinhaDe(l) : c === "obs" ? obsDe(l) : l.r[c];
  ls.sort((a, z) => {
    const x = chave(a), y = chave(z);
    const d = (typeof x === "number" && typeof y === "number") ? x - y : String(x == null ? "" : x).localeCompare(String(y == null ? "" : y), "pt-BR", { numeric: true });
    if (d !== 0) return d * sinal;
    return a.r.LinhaOrigem - z.r.LinhaOrigem || (a.p ? a.p.n : 0) - (z.p ? z.p.n : 0);
  });
  return ls;
}

function desenhar(){
  // abas
  $("abas").innerHTML = secoes().map(f => {
    const n = linhasDaSecao(f).length;
    return '<button data-sec="' + esc(f) + '" class="aba' + (f === S.secao ? " ativo" : "") + '">' + esc(f) + " · " + n + "</button>";
  }).join("");
  const ls = linhasFiltradas();
  // teste 04/12 (item 1): a seleção só guarda linhas que continuam na lista (aba + busca + filtros).
  // Linha que saiu da lista sai da seleção, para "Aplicar" nunca mexer em linha escondida.
  // (A seleção vale para todas as páginas da mesma lista, porque "Selecionar todas" pega as páginas todas.)
  if (S.sel.size) {
    const naLista = new Set(ls.map(l => l.id));
    Array.from(S.sel).forEach(id => { if (!naLista.has(id)) S.sel.delete(id); });
  }
  const tot = ls.reduce((s, l) => s + (Number(valorDe(l)) || 0), 0);
  const semMes = ls.filter(l => !mesDe(l)).length, semCat = ls.filter(l => !catDe(l)).length;
  const nNovasVis = ls.filter(l => l.r.nova).length;
  const kpi = (cls, tit, val, sub, filtro) => '<div class="kpi ' + cls + (filtro && S.filtros.has(filtro) ? " ativo" : "") + '"' +
    (filtro ? ' data-filtro="' + filtro + '" role="button" title="' + (filtro === "todos" ? "Clique para ver todas as linhas (remove os filtros)" : S.filtros.has(filtro) ? "Clique para remover este filtro" : "Clique para ver só estas linhas · Ctrl para combinar") + '"' : "") +
    '><h3>' + tit + '</h3><div class="kpi__valor">' + val + '</div><div class="kpi__sub">' + sub + "</div></div>";
  // teste 04/12 (item 10): os 3 contadores filtram ao clicar (Lançamentos = tira os filtros)
  $("totais").innerHTML =
    kpi("kpi--neutro", "Lançamentos", ls.length.toLocaleString("pt-BR"), nNovasVis ? nNovasVis.toLocaleString("pt-BR") + (S.apuData ? " novos desde a última apuração" : " lançamentos novos") : esc(S.secao) + (S.filtros.size ? " · " + Array.from(S.filtros).map(k => SITUACOES[k].rot.toLowerCase()).join(" + ") : S.busca ? " · com busca" : ""), "todos") +
    kpi("kpi--neutro", "Valor total", "R$ " + fmtValor(tot), "soma das linhas exibidas") +
    kpi(semMes ? "kpi--urgente" : "kpi--positivo", "Sem mês", semMes.toLocaleString("pt-BR"), S.filtros.has("mes") ? "filtrando · clique para remover" : semMes ? "falta definir o mês · clique para filtrar" : "tudo com mês · clique para filtrar", "mes") +
    kpi(semCat ? "kpi--urgente" : "kpi--positivo", "Sem categoria", semCat.toLocaleString("pt-BR"), S.filtros.has("cat") ? "filtrando · clique para remover" : semCat ? "falta definir a categoria · clique para filtrar" : "tudo com categoria · clique para filtrar", "cat");
  desenharSituacao();
  // cabeçalho
  const seta = c => S.ord.c === c ? (S.ord.asc ? " ▲" : " ▼") : "";
  const todasMarcadas = ls.length > 0 && ls.every(l => S.sel.has(l.id));
  const cols = colunasVisiveis();
  // Tipo e Observação podem ser escondidos em "Colunas ▾" (Mês e Categoria ficam sempre)
  const verTipo = !S.colOcultas.has("tipo"), verObs = !S.colOcultas.has("obs");
  const tab = $("cab").closest("table");
  tab.classList.toggle("sem-tipo", !verTipo); tab.classList.toggle("sem-obs", !verObs);
  $("cab").innerHTML = '<th class="nosort fx fx1"><input type="checkbox" id="chkPag" title="Marcar esta página"></th>' +
    FIXAS.filter(([c]) => !S.colOcultas.has(c)).map(([c, t, f]) => thHtml(c, t, "fx " + f, false, seta)).join("") +
    cols.map(k => thHtml(k.c, k.t, (k.f === "valor" || k.f === "qtd" ? "num" : ""), true, seta)).join("");
  const nFC = Object.keys(S.colFiltros).length;
  $("pilColFiltros").hidden = !nFC;
  $("pilColFiltros").textContent = "✕ Limpar filtros de coluna (" + nFC + ")";
  // página
  const nPag = Math.max(1, Math.ceil(ls.length / POR_PAGINA));
  if (S.pagina >= nPag) S.pagina = nPag - 1;
  const pag = ls.slice(S.pagina * POR_PAGINA, (S.pagina + 1) * POR_PAGINA);
  $("chkPag").checked = pag.length > 0 && pag.every(l => S.sel.has(l.id));
  TIPOS_USADOS = null;
  const h = [];
  for (const l of pag) {
    const r = l.r, marc = S.sel.has(l.id);
    let tds = "";
    for (const k of cols) {
      let v;
      if (k.f === "linha") v = rotuloLinha(l.id);
      else if (k.f === "data") v = (r.alterada ? '<span class="tag-alt" title="Alterado no SAP: ' + esc(r.altNota || notaAlteracao(r)) + '">ALTERADA</span> ' : "") + (r.prov ? '<span class="tag-prov">PROVISÓRIO</span>' : isoParaBR(r[k.c]) + (r.nova && !l.p ? '<span class="tag-nova">NOVA</span>' : "")) +
        (marcaDe(l) ? ' <span class="tag-marca" title="Anotação do analista na planilha (só identifica a linha; não muda o valor)">' + esc(marcaDe(l)) + "</span>" : "");
      else if (k.f === "valor") v = fmtValor(valorDe(l)) + (l.p ? ' <span class="badge">[' + l.p.n + "/" + r.div.length + "]</span>" : "") +
        (r.alterada && !l.p ? '<span class="val-ant" title="' + esc(r.altNota || notaAlteracao(r)) + '">antes ' + fmtValor(r.valorAnt) + "</span>" : "");
      else if (k.f === "qtd") v = fmtQtd(qtdDe(l));
      else v = esc(r[k.c]);
      const nv = k.f === "valor" ? valorDe(l) : k.f === "qtd" ? qtdDe(l) : null;
      tds += '<td class="' + (k.f === "valor" || k.f === "qtd" ? "num" : k.x ? "txt" : k.f === "linha" ? "lin" : "") + '"' + (k.x ? ' title="' + esc(r[k.c]) + '"' : "") + (nv != null ? ' data-v="' + (Number(nv) || 0) + '"' : "") + ">" + v + "</td>";
    }
    const fix = S.fixadas.has(l.id) && (S.filtros.size || Object.keys(S.colFiltros).length);
    h.push('<tr data-id="' + l.id + '"' + (fix ? ' title="Editada agora: continua na lista até trocar o filtro"' : "") + ' class="' + (l.p ? "parte " : "") + (r.prov ? "prov " : "") + (marc ? "marcada " : "") + (fix ? "fixada " : "") + ((!mesDe(l) || !catDe(l) || (!l.p && r.catAuto)) ? "semmc " : "") + (S.revisar && S.revisar.has(l.id) ? "conflito" : "") + '">' +
      '<td class="fx fx1"><input type="checkbox" class="chk"' + (marc ? " checked" : "") + "></td>" +
      '<td class="mc fx fx2"><select data-k="mes">' + opcoes(S.meses, mesDe(l)) + "</select></td>" + (verTipo ? celTipo(l) : "") +
      '<td class="mc fx fx3' + (ooMarca(l) ? " outros" : "") + (avisoGer(l) ? " info" : "") + (!l.p && r.catAuto ? ' auto" title="Categoria preenchida automaticamente pela Denominação de objeto. Confira e confirme (✓ Confirmar categoria) ou troque."' : '"') + ">" +
        (!l.p && r.catAuto ? '<span class="tag-auto">AUTO</span>' : "") + (avisoGer(l) ? '<button class="tag-info" data-info="' + l.id + '" title="Clique: este custo não foi rastreado no Gerencial">i</button>' : "") + (ooMarca(l) ? '<span class="tag-outros" title="Etiqueta ' + esc(ooMarca(l)) + (etiqEntra(ooMarca(l)) ? " (entra no Gerencial)" : " (não entra no Gerencial)") + '">' + esc(ooMarca(l)) + "</span>" : "") + '<select data-k="cat">' + opcoesCat(catsParaLinha(l), catDe(l)) + '<option value="__novacat">+ Nova categoria…</option></select></td>' +
      (verObs ? '<td class="obs fx fx4"><input data-k="obs" value="' + esc(obsDe(l)) + '" placeholder="—" title="' + esc(obsDe(l)) + '"></td>' : "") + tds + "</tr>");
  }
  $("corpo").innerHTML = h.join("") || '<tr><td colspan="20" class="muted" style="padding:16px">Nenhuma linha com esses filtros.</td></tr>';
  const nFix = (S.filtros.size || Object.keys(S.colFiltros).length) ? ls.filter(l => S.fixadas.has(l.id)).length : 0;
  $("infoPag").textContent = (ls.length ? "Página " + (S.pagina + 1) + " de " + nPag + " · linhas " + (S.pagina * POR_PAGINA + 1) + "–" + (S.pagina * POR_PAGINA + pag.length) : "") +
    (nFix ? " · " + nFix + (nFix === 1 ? " linha editada continua" : " linhas editadas continuam") + " na lista até trocar o filtro" : "");
  $("pgAnt").disabled = S.pagina === 0;
  $("pgProx").disabled = S.pagina >= nPag - 1;
  atualizarLote(todasMarcadas);
  // guarda a conta de pendências da obra (para a lista "Escolha a obra"), 1 s depois da última mudança
  clearTimeout(T_PEND); T_PEND = setTimeout(() => guardarPendObra(contarPendencias()), 1000);
}
let T_PEND = null;
function atualizarLote(){
  const n = S.sel.size;
  $("qtdSel").textContent = n + (n === 1 ? " selecionada" : " selecionadas");
  $("btnAplMes").disabled = !n; $("btnAplCat").disabled = !n; $("btnAplOO").disabled = !n;
  const ids = Array.from(S.sel);
  const um = n === 1 ? ids[0] : null;
  $("btnDividir").disabled = !(um && um.indexOf("#") < 0 && Number(S.regs[+um].Valor) !== 0);
  const regsSel = new Set(ids.filter(x => x.indexOf("#") >= 0).map(x => x.split("#")[0]));
  $("btnDesfazer").disabled = !(regsSel.size === 1 && ids.every(x => x.split("#")[0] === Array.from(regsSel)[0]));
  const provSel = Array.from(new Set(ids.map(x => +x.split("#")[0]))).filter(i => S.regs[i] && S.regs[i].prov);
  $("btnEditProv").hidden = !(provSel.length === 1 && new Set(ids.map(x => x.split("#")[0])).size === 1);
  $("btnExcProv").hidden = !provSel.length;
  $("btnExcProv").textContent = provSel.length > 1 ? "Excluir " + provSel.length + " provisórias" : "Excluir provisória";
  const altSel = Array.from(new Set(ids.map(x => +x.split("#")[0]))).filter(i => S.regs[i] && S.regs[i].alterada).length;
  $("btnConferir").hidden = !altSel;
  $("btnConferir").textContent = altSel > 1 ? "✓ Conferir " + altSel + " alterações" : "✓ Conferir alteração";
  const autoSel = ids.filter(x => x.indexOf("#") < 0 && S.regs[+x] && S.regs[+x].catAuto).length;
  $("btnConfAuto").hidden = !autoSel;
  $("btnConfAuto").textContent = autoSel > 1 ? "✓ Confirmar " + autoSel + " categorias" : "✓ Confirmar categoria";
  // 1º clique seleciona as pendentes; se elas já estão todas marcadas, o próximo seleciona todas
  const ls = linhasFiltradas(), pend = ls.filter(pendente);
  const pendMarcadas = pend.length > 0 && pend.every(l => S.sel.has(l.id));
  $("btnSelTodas").textContent = (pendMarcadas || !pend.length) ? "Selecionar todas (" + ls.length + ")" : "Selecionar pendentes (" + pend.length + ")";
  // botão de aplicar fica em amarelo quando alguma linha selecionada já tem valor
  const temValor = campo => ids.some(id => { const a = alvo(id); return a && a[campo]; });
  $("btnAplMes").classList.toggle("aviso", n > 0 && temValor("mes"));
  $("btnAplCat").classList.toggle("aviso", n > 0 && temValor("cat"));
  $("btnAplMes").title = $("btnAplMes").classList.contains("aviso") ? "Atenção: há linhas selecionadas que já têm mês" : "";
  $("btnAplCat").title = $("btnAplCat").classList.contains("aviso") ? "Atenção: há linhas selecionadas que já têm categoria" : "";
  // revisão
  desenharFoco();
  $("pilRevisar").hidden = !S.revisar;
  if (S.revisar) $("pilRevisar").textContent = "Revisando " + S.revisar.size + " linha(s) · ✕ sair";
  atualizarHistorico();
}
// coluna Tipo: vale só para a linha. A lista mostra os tipos que a categoria já tem nesta obra
// (o do BD_Categorias + os já usados em linhas dela); "+ Outro tipo…" inclui um tipo novo para a categoria.
// denominações (tipos) das categorias desta obra
function tiposDaObra(){
  const m = new Map();
  S.catsObra.forEach(c => { const t = tipoDe(c, S.obra); if (t && !m.has(normalizar(t))) m.set(normalizar(t), t); });
  return Array.from(m.values()).sort((a, b) => a.localeCompare(b, "pt-BR"));
}
// categorias que a lista da linha mostra: se a linha já tem Denominação escolhida, só as dela (se não houver nenhuma, todas)
function catsParaLinha(l){
  const tp = tipoLinhaDe(l); if (!tp) return S.catsObra;   // a denominação mostrada na linha (escolhida ou da categoria atual)
  const n = normalizar(tp), f = S.catsObra.filter(c => normalizar(tipoDe(c, S.obra)) === n);
  return f.length ? f : S.catsObra;
}
function celTipo(l){
  const cat = catDe(l);
  // sem categoria ainda: a pessoa pode escolher a Denominação primeiro; a lista de categorias da linha passa a mostrar só as dela
  if (!cat) {
    const tp = tipoProprio(l);
    return '<td class="mc fx fxT tipo-cel' + (tp ? "" : " sem") + '" title="Escolha a denominação e depois só aparecem as categorias dela. Ou escolha a categoria, e a denominação é preenchida automaticamente.">' +
      '<select data-k="tipo">' + opcoes(tiposDaObra(), tp) + "</select></td>";
  }
  const t = tipoLinhaDe(l), padrao = tipoDe(cat, S.obra), proprio = !!tipoProprio(l) && normalizar(tipoProprio(l)) !== normalizar(padrao);
  const fora = TIPOS_NAO_ENTRAM.has(normalizar(t));
  const dica = !t ? "Categoria sem tipo: escolha ou inclua um tipo para a linha aparecer no grupo certo do Resumo."
    : "Tipo desta linha" + (proprio ? " (diferente do tipo padrão da categoria: " + (padrao || "sem tipo") + ")" : "") + ". Trocar aqui muda só esta linha.";
  return '<td class="mc fx fxT tipo-cel' + (t ? "" : " sem") + (fora ? " fora" : "") + (proprio ? " proprio" : "") + '" title="' + esc(dica) + '">' +
    '<select data-k="tipo">' + opcoes(tiposDaCat(cat).concat(tiposDaObra().filter(x => tiposDaCat(cat).map(normalizar).indexOf(normalizar(x)) < 0)), t) + '<option value="__novo">+ Outro tipo…</option></select></td>';
}
function rotuloLinha(id){
  if (id.indexOf("#") >= 0) { const [i, n] = id.split("#"); return S.regs[+i].LinhaOrigem + "." + n; }
  return String(S.regs[+id].LinhaOrigem);
}

/* =====================================================================
   DESFAZER / REFAZER (Ctrl+Z / Ctrl+Y)
   ===================================================================== */
const HIST = { pilha: [], refazer: [] };
const LIMITE_HIST = 50;
function fotografar(){
  return { lista: S.regs.slice(), est: S.regs.map(r => [r.mes, r.cat, r.div ? r.div.map(p => Object.assign({}, p)) : null, r.obs || "", r.prov ? [r.TextoPartida, r.Valor] : null, [!!r.alterada, r.valorAnt, r.altNota, r.divAjustada], [!!r.catAuto, !!r.semAuto], [r.oo || "", !!r.imp, !!r.iVisto], r.tipo || ""]) };
}
function restaurar(f){
  // linhas que chegaram depois (Atualizar) e não estavam na foto continuam no fim
  const naFoto = new Set(f.lista);
  const extras = S.regs.filter(r => !naFoto.has(r) && !r.prov);
  S.regs = f.lista.concat(extras);
  f.est.forEach((x, i) => {
    const r = S.regs[i]; if (!r) return;
    r.mes = x[0]; r.cat = x[1]; r.div = x[2] ? x[2].map(p => Object.assign({}, p)) : null; r.obs = x[3];
    if (x[4]) { r.TextoPartida = x[4][0]; r.Valor = x[4][1]; r.busca = normalizar(x[4][0]); }
    if (x[5]) { r.alterada = x[5][0]; r.valorAnt = x[5][1]; r.altNota = x[5][2]; r.divAjustada = x[5][3]; }
    if (x[6]) { r.catAuto = x[6][0]; r.semAuto = x[6][1]; }
    if (x[7]) { r.oo = x[7][0]; r.imp = x[7][1]; r.iVisto = x[7][2]; }
    r.tipo = x[8] || "";
  });
  S.sel.clear();
}
// chamar ANTES de cada alteração
function registrar(nome){
  HIST.pilha.push({ nome, foto: fotografar() });
  if (HIST.pilha.length > LIMITE_HIST) HIST.pilha.shift();
  HIST.refazer = [];
}
function limparHistorico(){ HIST.pilha = []; HIST.refazer = []; atualizarHistorico(); }
function atualizarHistorico(){
  const u = HIST.pilha[HIST.pilha.length - 1], r = HIST.refazer[HIST.refazer.length - 1];
  $("btnUndo").disabled = !u; $("btnRedo").disabled = !r;
  $("btnUndo").title = u ? "Desfazer: " + u.nome + " (Ctrl+Z)" : "Nada para desfazer";
  $("btnRedo").title = r ? "Refazer: " + r.nome + " (Ctrl+Y)" : "Nada para refazer";
}
function desfazerAcao(){
  const h = HIST.pilha.pop(); if (!h) return;
  HIST.refazer.push({ nome: h.nome, foto: fotografar() });
  restaurar(h.foto); posHistorico("Desfeito: " + h.nome);
}
function refazerAcao(){
  const h = HIST.refazer.pop(); if (!h) return;
  HIST.pilha.push({ nome: h.nome, foto: fotografar() });
  restaurar(h.foto); posHistorico("Refeito: " + h.nome);
}
function posHistorico(txt){
  if ($("telaEdicao").dataset.vista === "resumo") desenharResumo();
  // remove da seleção partes que deixaram de existir
  Array.from(S.sel).forEach(id => { if (!alvo(id)) S.sel.delete(id); });
  if (S.revisar) Array.from(S.revisar).forEach(id => { if (!alvo(id)) S.revisar.delete(id); });
  marcarAlterado(); atualizarCatsObra(); montarLote(); desenhar();
  mensagem("ok", txt);
}
function alvo(id){
  if (id.indexOf("#") >= 0) {
    const [i, n] = id.split("#");
    const r = S.regs[+i];
    return r && r.div ? r.div.find(p => p.n === +n) : null;
  }
  return S.regs[+id];
}
function marcarAlterado(){ S.alterado = true; }

/* =====================================================================
   DIVISÃO DE LANÇAMENTO
   ===================================================================== */
let DIV = null;
function abrirDivisao(){
  const i = +Array.from(S.sel)[0], r = S.regs[i];
  DIV = { i, valor: r2(Number(r.Valor)), partes: [] };
  for (let k = 0; k < 10; k++) DIV.partes.push({ cat: k === 0 ? r.cat : "", mes: r.mes, valor: "" });
  $("infoDiv").innerHTML = "<b>" + esc(r.NumDoc || r.DocCompras) + "</b> · " + esc(isoParaBR(r.DataDoc)) + " · " +
    esc(r.TextoPartida || r.TextoMaterial) + "<br>Valor original: <b>R$ " + fmtValor(DIV.valor) + "</b>";
  $("qtdPartes").innerHTML = Array.from({ length: 9 }, (_, k) => "<option" + (k === 0 ? " selected" : "") + ">" + (k + 2) + "</option>").join("");
  desenharPartes();
  $("dlgDiv").showModal();
}
function saldoDiv(k){
  let s = DIV.valor;
  for (let j = 0; j < k; j++) if (DIV.partes[j].valor !== "") s -= paraNumero(DIV.partes[j].valor);
  return r2(s);
}
function desenharPartes(){
  const k = +$("qtdPartes").value;
  let h = "";
  for (let j = 0; j < k; j++) {
    const p = DIV.partes[j];
    h += '<tr data-j="' + j + '"><td>Parte ' + (j + 1) + '</td><td><select data-k="cat">' + opcoesCat(S.catsObra, p.cat) + "</select></td>" +
      '<td><select data-k="mes">' + opcoes(S.meses, p.mes) + "</select></td>" +
      '<td><input data-k="valor" value="' + esc(p.valor) + '"></td><td><button class="btn btn--sec" data-saldo="' + j + '">Usar saldo</button></td></tr>';
  }
  $("corpoPartes").innerHTML = h;
  atualizarSaldoDiv();
}
function atualizarSaldoDiv(){
  const k = +$("qtdPartes").value;
  const saldo = saldoDiv(k);
  $("corpoPartes").querySelectorAll("input[data-k=valor]").forEach(inp => inp.placeholder = fmtValor(saldo));
  $("saldoDiv").textContent = "R$ " + fmtValor(saldo);
  $("saldoDiv").style.color = Math.abs(saldo) < 0.005 ? "var(--ok)" : "var(--alerta)";
  let okPartes = true;
  for (let j = 0; j < k; j++) {
    const p = DIV.partes[j];
    if (!p.cat || p.valor === "" || paraNumero(p.valor) === 0) okPartes = false;
  }
  $("divConfirmar").disabled = !(okPartes && Math.abs(saldo) < 0.005);
}
function confirmarDivisao(){
  const k = +$("qtdPartes").value, r = S.regs[DIV.i];
  registrar("divisão da linha " + r.LinhaOrigem + " em " + k + " partes");
  r.div = DIV.partes.slice(0, k).map((p, j) => ({ n: j + 1, cat: p.cat, mes: p.mes, valor: r2(paraNumero(p.valor)), oo: ooPadrao(p.cat) }));
  S.sel.clear(); marcarAlterado();
  $("dlgDiv").close(); DIV = null;
  atualizarCatsObra(); desenhar();
}

/* =====================================================================
   EXPORTAÇÃO (.xlsx gerado aqui mesmo)
   ===================================================================== */
function linhasExportacao(){
  const out = [];
  for (const r of S.regs) {
    const base = Object.assign({}, r, { ConexaoBI: S.obra });
    if (r.div) {
      for (const p of r.div) {
        out.push(Object.assign({}, base, {
          Chave: r.Chave + "#" + p.n + "/" + r.div.length, ChaveOrigem: r.Chave, Parte: p.n + "/" + r.div.length,
          ValorOriginal: Number(r.Valor), QtdOriginal: Number(r.Quantidade), Valor: p.valor,
          Quantidade: Number(r.Valor) ? Math.round(Number(r.Quantidade) * p.valor / Number(r.Valor) * 1000) / 1000 : 0,
          MesApuracao: p.mes || "", Categoria: p.cat || "", Observacao: p.obs || "", Provisorio: r.prov ? "Sim" : "",
          ObraOutros: p.oo || "", AvisoVisto: p.iVisto ? "Sim" : "", MarcaAnalista: p.marca != null ? p.marca : (r.MarcaAnalista || ""), TipoLinha: p.tipo || "",
          ValorAntSAP: r.alterada ? r.valorAnt : "", AltSAP: r.alterada ? (r.altNota || notaAlteracao(r)) : ""
        }));
      }
    } else {
      out.push(Object.assign(base, { MesApuracao: r.mes || "", Categoria: r.cat || "", ChaveOrigem: "", Parte: "", ValorOriginal: "", QtdOriginal: "",
        Observacao: r.obs || "", Provisorio: r.prov ? "Sim" : "",
        ValorAntSAP: r.alterada ? r.valorAnt : "", AltSAP: r.alterada ? (r.altNota || notaAlteracao(r)) : "", CatAuto: r.catAuto ? "Sim" : "",
        ObraOutros: r.oo || "", AvisoVisto: r.iVisto ? "Sim" : "", TipoLinha: r.tipo || "" }));
    }
  }
  return out;
}
function xmlEsc(s){
  return String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c]));
}
function letraColuna(i){ let s = ""; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }

function montarArquivosXlsx(linhas){
  const nCol = SAIDA.length, ult = letraColuna(nCol - 1), nLin = linhas.length + 1;
  const txt = (ref, s, v) => '<c r="' + ref + '" s="' + s + '" t="inlineStr"><is><t xml:space="preserve">' + xmlEsc(v) + "</t></is></c>";
  const partes = [];
  partes.push('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<dimension ref="A1:' + ult + nLin + '"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
    '<sheetFormatPr defaultRowHeight="15"/><cols>' +
    SAIDA.map((c, j) => '<col min="' + (j + 1) + '" max="' + (j + 1) + '" width="' + (c[2] === "numero" ? 15 : c[2] === "data" ? 12 : Math.min(40, Math.max(12, c[1].length + 4))) + '" customWidth="1"/>').join("") +
    "</cols><sheetData>");
  partes.push('<row r="1">' + SAIDA.map((c, j) => txt(letraColuna(j) + "1", 4, c[1])).join("") + "</row>");
  const letras = SAIDA.map((_, j) => letraColuna(j));
  linhas.forEach((reg, k) => {
    const rn = k + 2;
    let h = '<row r="' + rn + '">';
    SAIDA.forEach(([campo, , tipo], j) => {
      const v = reg[campo], ref = letras[j] + rn;
      if (tipo === "numero") { if (v !== "" && v != null) h += '<c r="' + ref + '" s="2"><v>' + (Number(v) || 0) + "</v></c>"; }
      else if (tipo === "data") { const s = isoParaSerial(v); if (s != null) h += '<c r="' + ref + '" s="3"><v>' + s + "</v></c>"; else if (v) h += txt(ref, 1, v); }
      else if (v !== "" && v != null) h += txt(ref, 1, v);
    });
    partes.push(h + "</row>");
  });
  partes.push('</sheetData><tableParts count="1"><tablePart r:id="rId1"/></tableParts></worksheet>');

  const tabela = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<table xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" id="1" name="Apuracao" displayName="Apuracao" ref="A1:' + ult + nLin + '" totalsRowShown="0">' +
    '<autoFilter ref="A1:' + ult + nLin + '"/><tableColumns count="' + nCol + '">' +
    SAIDA.map((c, j) => '<tableColumn id="' + (j + 1) + '" name="' + xmlEsc(c[1]) + '"/>').join("") +
    '</tableColumns><tableStyleInfo name="TableStyleLight9" showFirstColumn="0" showLastColumn="0" showRowStripes="1" showColumnStripes="0"/></table>';
  const estilos = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts>' +
    '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
    '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
    '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    '<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
    '<xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
    '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
    '<xf numFmtId="49" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/></cellXfs>' +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  const ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
    '<Override PartName="/xl/tables/table1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml"/></Types>';
  const relsRaiz = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>';
  const wb = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<sheets><sheet name="Apuracao" sheetId="1" r:id="rId1"/></sheets></workbook>';
  const wbRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>';
  const shRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/table" Target="../tables/table1.xml"/></Relationships>';
  return [
    ["[Content_Types].xml", ct], ["_rels/.rels", relsRaiz], ["xl/workbook.xml", wb], ["xl/_rels/workbook.xml.rels", wbRels],
    ["xl/styles.xml", estilos], ["xl/worksheets/sheet1.xml", partes.join("")], ["xl/worksheets/_rels/sheet1.xml.rels", shRels],
    ["xl/tables/table1.xml", tabela]
  ];
}

const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8){ let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
async function compactar(u8){
  if (typeof CompressionStream === "undefined") return null;
  try {
    const st = new Blob([u8]).stream().pipeThrough(new CompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(st).arrayBuffer());
  } catch (e) { return null; }
}
async function criarZip(arquivos){
  const te = new TextEncoder(), pedacos = [], central = [];
  let off = 0;
  const agora = new Date();
  const hora = (agora.getHours() << 11) | (agora.getMinutes() << 5) | (agora.getSeconds() >> 1);
  const dia = ((agora.getFullYear() - 1980) << 9) | ((agora.getMonth() + 1) << 5) | agora.getDate();
  for (const [nome, conteudo] of arquivos) {
    const n = te.encode(nome), bruto = typeof conteudo === "string" ? te.encode(conteudo) : conteudo, crc = crc32(bruto);
    const comp = await compactar(bruto);
    const metodo = comp ? 8 : 0, dados = comp || bruto;
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, metodo, true);
    lh.setUint16(10, hora, true); lh.setUint16(12, dia, true); lh.setUint32(14, crc, true);
    lh.setUint32(18, dados.length, true); lh.setUint32(22, bruto.length, true); lh.setUint16(26, n.length, true); lh.setUint16(28, 0, true);
    pedacos.push(new Uint8Array(lh.buffer), n, dados);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true);
    ch.setUint16(10, metodo, true); ch.setUint16(12, hora, true); ch.setUint16(14, dia, true); ch.setUint32(16, crc, true);
    ch.setUint32(20, dados.length, true); ch.setUint32(24, bruto.length, true); ch.setUint16(28, n.length, true);
    ch.setUint32(42, off, true);
    central.push(new Uint8Array(ch.buffer), n);
    off += 30 + n.length + dados.length;
  }
  const tamCentral = central.reduce((s, a) => s + a.length, 0);
  const fim = new DataView(new ArrayBuffer(22));
  fim.setUint32(0, 0x06054b50, true); fim.setUint16(8, arquivos.length, true); fim.setUint16(10, arquivos.length, true);
  fim.setUint32(12, tamCentral, true); fim.setUint32(16, off, true);
  return new Blob(pedacos.concat(central, [new Uint8Array(fim.buffer)]), { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
// o histórico da obra é Apuracao_OBRA.json (leve e rápido); o Excel sai pelo botão Exportar Excel
function nomeArquivo(){ return baseHistorico(S.obra) + ".json"; }
function historicoJson(linhas){
  const isoD = v => { const s = isoParaSerial(v); return s != null ? String(v).slice(0, 10) : v; };
  return montarHistoricoJson(S.obra, SAIDA.map(c => c[1]), linhas.map(reg => SAIDA.map(([campo, , tipo]) => {
    const v = reg[campo];
    if (v === "" || v == null) return null;
    if (tipo === "numero") return Number(v) || 0;
    return tipo === "data" ? isoD(v) : v;
  })), { notas: S.notas });
}
async function exportarExcel(){
  if (!S.regs.length) return;
  $("carregando").textContent = "Gerando o Excel…"; $("carregando").style.display = "flex";
  await espera();
  try {
    const linhas = linhasExportacao();
    const blob = await criarZip(montarArquivosXlsx(linhas));
    const nome = baseHistorico(S.obra) + "_" + carimboArquivo() + ".xlsx";
    const url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    mensagem("ok", "Excel " + nome + " baixado (" + linhas.length.toLocaleString("pt-BR") + " linhas), na pasta Downloads. É uma cópia para consulta: a apuração continua sendo salva pelo botão Salvar apuração.");
  } catch (e) { mensagem("erro", "Não foi possível gerar o Excel: " + e.message); }
  finally { $("carregando").style.display = "none"; $("carregando").textContent = "Lendo arquivos…"; }
}
// "Só ver" (Governança de acesso): quem só consulta não grava nada (25/11/2026)
const MOD_AC = "planejamento_controle", SUB_AC = "apuracao_custos";
function soVer(){
  if (!window.UCAcesso || !UCAcesso.podeEditar || UCAcesso.podeEditar(MOD_AC, SUB_AC)) return false;
  alert("Seu acesso à Apuração de Custos é só para consulta. Para salvar, peça acesso de edição ao Felipe.");
  return true;
}
/* linhas exatamente como iriam para o Apuracao_OBRA.json (mesma conversão de historicoJson + montarHistoricoJson), sem montar o texto todo */
function linhasNormalizadas(linhas){
  const isoD = v => { const s = isoParaSerial(v); return s != null ? String(v).slice(0, 10) : v; };
  const isoData = d => d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0");
  return linhas.map(reg => SAIDA.map(([campo, , tipo]) => {
    let v = reg[campo];
    if (v === "" || v == null) return null;
    if (tipo === "numero") v = Number(v) || 0;
    else if (tipo === "data") v = isoD(v);
    if (v == null || v === "") return null;
    if (v instanceof Date) return isoData(v);
    return typeof v === "number" ? (isFinite(v) ? v : null) : v;
  }));
}
async function salvarLeve(){
  const t0 = performance.now();
  const linhas = linhasExportacao();
  const pend = linhas.filter(l => !l.MesApuracao || !l.Categoria).length;
  if (pend && !confirm(pend + " linha(s) ainda estão sem mês ou sem categoria. Salvar mesmo assim?")) return;
  const tot = linhas.reduce((s, l) => s + (Number(l.Valor) || 0), 0);
  const resumo = " (" + linhas.length + " linhas, total R$ " + fmtValor(tot) + ")";
  try {
    const r = await ApuBanco.salvar(PASTAS.apuracoes, S.obra, SAIDA.map(c => c[1]), linhasNormalizadas(linhas), S.notas, APU_BL.base, mensagem);
    APU_BL.base = r.base;
    MEDIDAS.salvar = { msTela: Math.round(performance.now() - t0), msDiferenca: r.ms, ops: r.nOps || 0 };
    limparMensagens();
    S.alterado = false; S.apuData = Date.now(); $("tagRev").textContent = "Última apuração " + new Date(S.apuData).toLocaleDateString("pt-BR");
    if (r.nada) { mensagem("ok", "Nada mudou desde a última vez que a apuração foi salva" + resumo + "."); return; }
    const oque = [r.novas ? r.novas.toLocaleString("pt-BR") + " linha(s) nova(s)" : "", r.mudadas ? r.mudadas.toLocaleString("pt-BR") + " alterada(s)" : "", r.tiradas ? r.tiradas + " removida(s)" : ""].filter(Boolean).join(", ") || "notas do mês";
    mensagem("ok", "Apuração salva" + resumo + ": " + oque + ". Gravando na pasta…");
    // gravação em segundo plano: a tela já está livre
    r.envio.then(e => {
      MEDIDAS.salvar.msPasta = e.ms; MEDIDAS.salvar.bytes = e.bytes;
      limparMensagens();
      if (e.ok) mensagem("ok", "Apuração salva" + resumo + ": " + oque + ". Gravada na pasta em um arquivo pequeno (" + (e.bytes / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " KB): " + PASTAS.apuracoes.name + "\\_alteracoes\\" + r.nome.slice(0, 7) + "\\" + r.nome + ".");
      else mensagem("erro", "A apuração ficou guardada neste navegador, mas NÃO foi gravada na pasta (" + e.erro + "). Nova tentativa em 30 segundos. Não feche o navegador.");
    });
    if (window.UCAcesso && UCAcesso.registrar) { try { UCAcesso.registrar(MOD_AC, SUB_AC, "Salvou a apuração", apresentacao(S.obra), linhas.length + " linhas, total R$ " + fmtValor(tot) + " (" + oque + ")"); } catch (e) {} }
  } catch (e) {
    mensagem("erro", "Não foi possível salvar a apuração: " + e.message);
  }
}
async function exportar(){
  if (soVer()) return;
  if (!S.obra) { alert("Escolha a obra no topo antes de salvar."); return; }
  // pede a permissão da pasta logo no clique (o Edge só pergunta durante um clique)
  let naPasta = false;
  if (PASTAS.apuracoes) naPasta = (await permissao(PASTAS.apuracoes, "readwrite", true)) === "granted";
  // BANCO LEVE (07/12/2026): com a pasta, grava só o que mudou num arquivo pequeno (não substitui o trabalho de ninguém)
  if (naPasta && APU_BL.base && APU_BL.obra === S.obra) return salvarLeve();
  // não gravar por cima do trabalho de outra pessoa: o arquivo mudou depois que esta tela o leu? (25/11/2026)
  if (naPasta) {
    try {
      const modificado = (await (await PASTAS.apuracoes.getFileHandle(nomeArquivo())).getFile()).lastModified;
      if (modificado > (S.apuData || 0) + 10000 &&
        !confirm("Atenção: a apuração desta obra foi salva por outra pessoa (ou em outra janela) em " + new Date(modificado).toLocaleString("pt-BR") + ", depois de você abrir.\n\nSe continuar, o trabalho dela será SUBSTITUÍDO pelo que está nesta tela.\n\nSalvar mesmo assim? (Cancelar = feche a obra, abra novamente e refaça só o que faltar.)")) return;
    } catch (e) { /* o arquivo ainda não existe: primeiro salvamento */ }
  }
  const linhas = linhasExportacao();
  const pend = linhas.filter(l => !l.MesApuracao || !l.Categoria).length;
  if (pend && !confirm(pend + " linha(s) ainda estão sem mês ou sem categoria. Salvar mesmo assim?")) return;
  $("carregando").textContent = "Salvando a apuração…"; $("carregando").style.display = "flex";
  await espera();
  try {
    const blob = new Blob([historicoJson(linhas)], { type: "application/json" });
    const tot = linhas.reduce((s, l) => s + (Number(l.Valor) || 0), 0);
    const resumo = " (" + linhas.length + " linhas, total R$ " + fmtValor(tot) + ").";
    let gravou = false, erroPasta = "", bk = "";
    if (naPasta) {
      try { gravou = await gravarNaPasta(blob, nomeArquivo()); }
      catch (e) { erroPasta = /lock|modif|in use|NoModification|InvalidState/i.test(e.name + e.message) ? "o arquivo está em uso — feche-o e salve novamente" : e.message; }
      // 1º salvamento no formato novo: o Apuracao_OBRA.xlsx antigo vira Backup_…xlsx
      if (gravou) bk = await aposentarHistoricoXlsx(PASTAS.apuracoes, S.obra);
    }
    limparMensagens();
    if (gravou) {
      mensagem("ok", "Apuração salva em " + PASTAS.apuracoes.name + "\\" + nomeArquivo() + resumo + " O OneDrive envia para o SharePoint automaticamente." +
        (bk ? " O arquivo antigo em Excel foi guardado como " + bk + "." : ""));
      if (window.UCAcesso && UCAcesso.registrar) { try { await UCAcesso.registrar(MOD_AC, SUB_AC, "Salvou a apuração", apresentacao(S.obra), linhas.length + " linhas, total R$ " + fmtValor(tot)); } catch (e) {} }
      S.apuData = Date.now(); $("tagRev").textContent = "Última apuração " + new Date(S.apuData).toLocaleDateString("pt-BR");
    } else {
      const url = URL.createObjectURL(blob), a = document.createElement("a");
      a.href = url; a.download = nomeArquivo(); document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      if (erroPasta) mensagem("aviso", "Não foi possível salvar na pasta Apurações: " + erroPasta + ". O arquivo foi para Downloads.");
      mensagem("ok", "Arquivo " + nomeArquivo() + " baixado" + resumo + " Coloque-o na pasta Apurações e escolha \"Substituir\" se ele já existir.");
    }
    S.alterado = false;
  } catch (e) {
    mensagem("erro", "Não foi possível gerar o arquivo: " + e.message);
  } finally {
    $("carregando").style.display = "none"; $("carregando").textContent = "Lendo arquivos…";
  }
}

/* =====================================================================
   PASTAS CONECTADAS — Categorias, Extrações e Apurações
   O caminho de cada pasta fica guardado no Edge (IndexedDB).
   ===================================================================== */
const PASTAS = { bases: null, extracoes: null, apuracoes: null };
const MODO = { bases: "read", extracoes: "readwrite", apuracoes: "readwrite" };
const SUF = { bases: "PB", extracoes: "PE", apuracoes: "PA" };
const ESTADO = { bases: "", extracoes: "", apuracoes: "" }; // "" = não conectada, "ok", "pedir", "falta"
const temPasta = !!window.showDirectoryPicker;

function bancoPastas(){
  return new Promise((res, rej) => {
    const rq = indexedDB.open("apuracaoObras", 2);
    rq.onupgradeneeded = () => {
      const db = rq.result;
      if (!db.objectStoreNames.contains("pastas")) db.createObjectStore("pastas");
      if (!db.objectStoreNames.contains("indice")) db.createObjectStore("indice");
    };
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => rej(rq.error);
  });
}
async function dbGet(loja, chave){
  try { const db = await bancoPastas(); return await new Promise(r => { const g = db.transaction(loja).objectStore(loja).get(chave); g.onsuccess = () => r(g.result || null); g.onerror = () => r(null); }); }
  catch (e) { return null; }
}
async function dbPut(loja, chave, valor){
  try { const db = await bancoPastas(); await new Promise(r => { const tx = db.transaction(loja, "readwrite"); tx.objectStore(loja).put(valor, chave); tx.oncomplete = r; tx.onerror = r; }); }
  catch (e) {}
}
async function permissao(h, modo, pedir){
  try {
    let p = await h.queryPermission({ mode: modo });
    if (p !== "granted" && pedir) p = await h.requestPermission({ mode: modo });
    return p;
  } catch (e) { return "denied"; }
}
const todasOk = () => ESTADO.bases === "ok" && ESTADO.extracoes === "ok" && ESTADO.apuracoes === "ok";

function statusPastas(){
  for (const q of Object.keys(PASTAS)) {
    const suf = SUF[q], h = PASTAS[q], st = $("st" + suf);
    $("pt" + suf).className = "pt" + (ESTADO[q] === "ok" ? " ok" : "");
    st.className = "pasta__st" + (ESTADO[q] === "falta" ? " alerta" : "");
    if (!temPasta) st.textContent = "este navegador não permite conectar pastas (use o Edge atualizado)";
    else if (!h) { st.textContent = "não conectada"; st.className = "pasta__st muted"; }
    else if (ESTADO[q] === "ok") st.textContent = "✓ conectada: " + h.name;
    else if (ESTADO[q] === "pedir") st.textContent = h.name + " · clique em Liberar acesso";
    else if (ESTADO[q] === "falta") st.textContent = h.name + " · o BD_Categorias e o De_Para não foram encontrados nesta pasta";
    $("btn" + suf).textContent = h ? "Trocar" : "Conectar";
    $("btn" + suf).hidden = !temPasta;
    $("btnLib" + suf).hidden = ESTADO[q] !== "pedir";
  }
  $("btnContinuar").disabled = !todasOk();
}
async function verificarPastas(pedir){
  for (const q of Object.keys(PASTAS)) {
    if (!PASTAS[q]) { ESTADO[q] = ""; continue; }
    const p = await permissao(PASTAS[q], MODO[q], pedir);
    ESTADO[q] = p === "granted" ? "ok" : "pedir";
  }
}
// lê BD_Categorias e De_Para da pasta Categorias
async function lerBasesDaPasta(){
  if (!PASTAS.bases || ESTADO.bases !== "ok") return;
  let dep = false, cat = false, tip = false, etq = false;
  try {
    // Abrir na hora (24/11/2026): os arquivos são lidos ao mesmo tempo e, se não mudaram (tamanho|data),
    // vêm prontos do navegador (UC.lerComCache). O resultado é usado na mesma ordem de antes.
    const ents = [];
    for await (const ent of PASTAS.bases.values()) {
      if (ent.kind !== "file" || !/\.xlsx$/i.test(ent.name) || /^~\$/.test(ent.name)) continue;
      if (/^(tipo_categoria|etiquetas|bd_categorias|de_para)/i.test(ent.name)) ents.push(ent);
    }
    const lidos = await Promise.all(ents.map(ent => {
      const ler = /^tipo_categoria/i.test(ent.name) ? lerTipos : /^etiquetas/i.test(ent.name) ? lerEtiquetas : classificar;
      return ent.getFile()
        .then(f => window.UC && UC.lerComCache ? UC.lerComCache("apuracao:base:" + ent.name, f, ler) : ler(f))
        .then(v => ({ v }), e => ({ e }));
    }));
    for (let k = 0; k < ents.length; k++) {
      const ent = ents[k], r = lidos[k];
      if (/^tipo_categoria/i.test(ent.name)) {
        // um tipo_categoria com problema não pode travar as outras bases
        if (r.e) mensagem("aviso", "Não foi possível ler o " + ent.name + ": " + r.e.message + ". Os tipos ficam indisponíveis até corrigir o arquivo.");
        else { S.bases.tipos = r.v; S.arqBases.tipos = ent; tip = true; }
        continue;
      }
      if (/^etiquetas/i.test(ent.name)) {
        if (r.e) mensagem("aviso", "Não foi possível ler o " + ent.name + ": " + r.e.message + ". Valem as etiquetas padrão (OBRA e OUTROS).");
        else { S.bases.etiquetas = r.v; S.arqBases.etiq = ent; etq = true; }
        continue;
      }
      if (r.e) throw r.e;
      const info = r.v;
      if (info.tipo === "depara") { S.bases.depara = lerDePara(info); dep = true; S.arqBases.depara = ent; }
      if (info.tipo === "categorias") { S.bases.cats = lerCategorias(info); cat = true; S.arqBases.cats = ent; }
    }
    if (!tip) { S.arqBases.tipos = null; S.bases.tipos = []; }
    // o tipo gravado no BD_Categorias (coluna TIPO) vale antes do tipo_categoria
    S.bases.tipos = (S.bases.cats || []).filter(x => x[3]).map(x => ({ tipo: x[3], cat: x[0], obra: x[1], doBD: true }))
      .concat((S.bases.tipos || []).filter(t => !t.doBD));
    if (!etq) { S.arqBases.etiq = null; S.bases.etiquetas = []; }
    S.assBases = await assinaturaBases();
  } catch (e) { mensagem("aviso", "Não foi possível ler as bases da pasta Categorias: " + e.message); }
  if (dep || cat) { S.bases.data = new Date().toLocaleString("pt-BR"); salvarBases(); }
  if (!(dep && cat)) ESTADO.bases = "falta";
}
async function conectarPasta(q){
  try {
    const h = await window.showDirectoryPicker({ id: q, mode: MODO[q] });
    PASTAS[q] = h; await dbPut("pastas", q, h);
    ESTADO[q] = "ok";
    if (q === "bases") await lerBasesDaPasta();
  } catch (e) { if (e.name !== "AbortError") mensagem("erro", "Não foi possível conectar a pasta: " + e.message); }
  statusPastas();
}
async function liberarPasta(q){
  const p = await permissao(PASTAS[q], MODO[q], true);
  ESTADO[q] = p === "granted" ? "ok" : "pedir";
  const r = await reencontrarPastas(true); if (r) mensagem(r.tipo, r.txt);   // liberou, mas a pasta pode ter mudado de lugar
  if (ESTADO.bases === "ok") await lerBasesDaPasta();
  statusPastas();
}
async function gravarNaPasta(blob, nome){
  const fh = await PASTAS.apuracoes.getFileHandle(nome, { create: true });
  const w = await fh.createWritable();
  await w.write(blob); await w.close();
  return true;
}

/* ---------- pastas que mudaram de lugar (revisão 27/10/2026) ----------
   Guarda a Eco_Sistema achada e a pasta "de cima" escolhida em "Procurar as pastas". Se Categorias, Extrações ou Apurações
   sumirem (pasta movida), procura de novo: primeiro na Eco_Sistema guardada, depois dentro da pasta "de cima". */
const NOME_PASTA = { bases: "Categorias", extracoes: "Extrações", apuracoes: "Apurações" };
async function usarEco(achou){
  for (const q of Object.keys(PASTAS)) { PASTAS[q] = achou.pastas[q]; await dbPut("pastas", q, achou.pastas[q]); }
  await dbPut("pastas", "eco", achou.eco);
  await verificarPastas(false);
}
const mostrarProcura = (n, nome) => { $("carregando").textContent = "Procurando as pastas… " + n.toLocaleString("pt-BR") + " pastas olhadas (" + nome + ")"; };
async function reencontrarPastas(pedir){
  const sumiram = [];
  for (const q of Object.keys(PASTAS)) if (PASTAS[q] && !(await pastaExiste(PASTAS[q]))) sumiram.push(q);
  const faltam = Object.keys(PASTAS).filter(q => !PASTAS[q]);
  if (!sumiram.length && !faltam.length) return null;
  let achou = null;
  const eco = await dbGet("pastas", "eco");
  if (eco && await pastaExiste(eco) && (await permissao(eco, "readwrite", pedir)) === "granted") { try { const p = await subpastasEco(eco); if (p) achou = { eco, pastas: p }; } catch (e) {} }
  const raiz = achou ? null : await dbGet("pastas", "raiz");
  if (raiz && (await permissao(raiz, "readwrite", pedir)) === "granted") {
    const antes = $("carregando").style.display; $("carregando").style.display = "flex";
    try { achou = await acharEcoSistema(raiz, mostrarProcura); } finally { $("carregando").style.display = antes; $("carregando").textContent = "Lendo arquivos…"; }
  }
  if (!achou) return sumiram.length ? { tipo: "aviso", txt: "A(s) pasta(s) " + sumiram.map(q => NOME_PASTA[q]).join(", ") + " mudou(aram) de lugar. Clique em \"Procurar as pastas automaticamente\" ou em Trocar." } : null;
  await usarEco(achou);
  return { tipo: "ok", txt: "As pastas " + (sumiram.length ? "mudaram de lugar e foram encontradas de novo" : "foram encontradas") + " em " + achou.eco.name + " (Categorias, Extrações e Apurações)." };
}
async function procurarPastas(){
  let raiz;
  try { raiz = await window.showDirectoryPicker({ id: "raiz", mode: "readwrite" }); }
  catch (e) { if (e.name !== "AbortError") mensagem("erro", "Não foi possível abrir a pasta: " + e.message); return; }
  await dbPut("pastas", "raiz", raiz);
  $("carregando").style.display = "flex"; mostrarProcura(0, raiz.name); await espera();
  let achou = null;
  try { achou = await acharEcoSistema(raiz, mostrarProcura); }
  finally { $("carregando").style.display = "none"; $("carregando").textContent = "Lendo arquivos…"; }
  if (!achou) mensagem("erro", "Não foi encontrada, dentro de " + raiz.name + ", uma pasta com Categorias, Extrações e Apurações. Escolha a pasta 00 - Projeto Urba Conectada (ou uma acima dela); as pastas ficam em Banco de dados\\Planejamento e Controle\\Apuração de Custos.");
  else {
    await usarEco(achou); await lerBasesDaPasta();
    mensagem("ok", "Pastas encontradas em " + achou.eco.name + " (" + achou.olhadas.toLocaleString("pt-BR") + " pastas verificadas). Se ela mudar de lugar dentro de " + raiz.name + ", a ferramenta a encontra de novo automaticamente.");
  }
  statusPastas();
}

/* ---------- abertura ---------- */
// as 3 pastas dentro da pasta da equipe (acesso-pastas.js)
const PASTAS_EQUIPE = { bases: "apuracaoCategorias", extracoes: "apuracaoExtracoes", apuracoes: "apuracaoApuracoes" };
async function prepararAbertura(){
  if (!temPasta) { $("stAbertura").textContent = ""; return; }
  for (const q of Object.keys(PASTAS)) PASTAS[q] = await dbGet("pastas", q);
  await verificarPastas(false);
  // pasta da equipe (tela inicial › Pastas): o que não está liberado vem de lá, sem pedir pasta por pasta
  let sit = "";
  if (window.UCPastas) {
    await UCPastas.completar(PASTAS, ESTADO, PASTAS_EQUIPE);
    // 25/11/2026: a tela de conexão não pede mais pasta por pasta; mostra o bloco da pasta da equipe (Permitir / Conectar)
    const linhas = ["ptPB", "ptPE", "ptPA"].map(id => $(id) && $(id).closest(".pasta"));
    sit = await UCPastas.bloco({ antes: document.querySelector("#telaConexao .procura"), esconder: [document.querySelector("#telaConexao .procura"), ...linhas], chaves: Object.values(PASTAS_EQUIPE), usa: "Categorias, Extrações e Apurações" });
    UCPastas.faixa();
  }
  const conectadas = Object.values(PASTAS).filter(Boolean).length;
  $("stAbertura").textContent = conectadas === 3 && sit !== "pedir" ? "Pastas conectadas · tudo pronto"
    : sit === "pedir" ? "Pasta da equipe conectada · ao clicar em Iniciar, o Edge pede 1 clique em Permitir"
    : sit === "nada" ? "Primeiro acesso: conecte uma vez a pasta da equipe (clique em Iniciar)"
    : "Primeiro acesso: conecte as pastas";
}
async function iniciar(){
  $("btnIniciar").disabled = true;
  try {
    // pasta da equipe guardada, falta Permitir: libera aqui mesmo, dentro do clique de Iniciar (25/11/2026)
    if (temPasta && window.UCPastas && Object.values(ESTADO).some(e => e !== "ok") && (await UCPastas.situacao()) === "pedir" && (await UCPastas.permitir()) === "ok")
      await UCPastas.completar(PASTAS, ESTADO, PASTAS_EQUIPE);
    // libera primeiro (dentro do clique) e só então confere se alguma pasta mudou de lugar
    if (temPasta) { await verificarPastas(true); const r = await reencontrarPastas(true); if (r) mensagem(r.tipo, r.txt); }
    if (temPasta && Object.values(PASTAS).every(Boolean)) {
      await verificarPastas(true);           // pede a liberação dentro do clique, se o Edge exigir
      if (todasOk()) {
        // Abrir na hora (24/11/2026): a lista de obras da última vez aparece já; bases e pasta atualizam logo depois
        if (mostrarListaGuardada()) {
          await esperarPor((async () => {
            await lerBasesDaPasta();
            if (!$("dlgObra").open) return;            // a pessoa cancelou enquanto lia
            if (ESTADO.bases === "ok") { await abrirSeletorObra(); return; }
            $("dlgObra").close(); irPara("conexao"); statusPastas();
          })());
          return;
        }
        await lerBasesDaPasta();
        if (ESTADO.bases === "ok") { await abrirSeletorObra(); return; }
      }
    }
    irPara("conexao"); statusPastas();
  } finally { $("btnIniciar").disabled = false; }
}

/* ---------- obras disponíveis (pasta Extrações + pasta Apurações) ---------- */
function mapaProjetos(){
  const m = {};
  S.bases.depara.forEach(([o, p]) => { if (p) m[normalizar(p)] = o.trim(); });
  return m;
}
const slugObra = o => normalizar(String(o || "").trim().replace(/\s+/g, "_").replace(/[\\\/:*?"<>|]/g, ""));

/* ---------- extrações SAP_<OBRA>.xlsx já gravadas na pasta Extrações ----------
   (a coleta automática foi retirada em 30/10/2026 por causa do alerta da TI; os arquivos que ela gravou
   continuam valendo como extração comum.) Coleta_SAP_status.json diz o projeto de cada SAP_<OBRA>.xlsx e
   Projetos_SAP.json lista os projetos da Urba no SAP. A ferramenta grava Projetos_SAP_ignorados.json
   quando o analista escolhe não incluir um projeto novo. */
S.coleta = null; S.projSAP = []; S.projIgnorados = new Set();
const ARQ_IGNORADOS = "Projetos_SAP_ignorados.json";
async function lerJsonDaPasta(pasta, nome){
  try { const fh = await pasta.getFileHandle(nome); return JSON.parse(await (await fh.getFile()).text()); }
  catch (e) { return null; }
}
async function lerColetaSAP(){
  // os três ao mesmo tempo
  const [c, p, ig] = await Promise.all(["Coleta_SAP_status.json", "Projetos_SAP.json", ARQ_IGNORADOS].map(n => lerJsonDaPasta(PASTAS.extracoes, n)));
  S.coleta = c;
  S.projSAP = p && Array.isArray(p.projetos) ? p.projetos : [];
  S.projIgnorados = new Set(((ig && ig.projetos) || []).map(normalizar));
}
// empreendimentos que apareceram no SAP depois da 1ª coleta, fora do De-Para e não ignorados
function projetosNovosSAP(){
  const m = mapaProjetos();
  return S.projSAP.filter(p => p.novo && !m[normalizar(p.nome)] && !S.projIgnorados.has(normalizar(p.nome))).map(p => p.nome);
}
function textoColeta(){
  const c = S.coleta;
  if (!c || !c.ultima_ok && !c.ok) return "";
  const dt = t => t ? new Date(t).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }) : "";
  return '<div class="coleta">Arquivos SAP_<i>OBRA</i> da pasta Extrações: dados de <b>' + esc(dt(c.ok ? c.fim : c.ultima_ok)) + "</b></div>";
}

// lê (ou pega do índice guardado) cada extração da pasta Extrações
async function indexarExtracoes(progresso){
  const entradas = [];
  for await (const ent of PASTAS.extracoes.values()) {
    if (ent.kind === "file" && /\.xlsx$/i.test(ent.name) && !/^~\$/.test(ent.name)) entradas.push(ent);
  }
  // arquivos da coleta automática: os projetos vêm do status, sem abrir o .xlsx (lista de obras instantânea)
  const doColeta = {};
  if (S.coleta && S.coleta.obras) Object.values(S.coleta.obras).forEach(o => { if (o.arquivo && o.projetos) doColeta[o.arquivo] = o; });
  const lista = [];
  // dados dos arquivos e índices guardados: todos ao mesmo tempo (só o que não está no índice é lido um por um, com a barra)
  const arqs = await Promise.all(entradas.map(e => e.getFile()));
  const guardados = await Promise.all(arqs.map(f => doColeta[f.name] ? null : dbGet("indice", f.name + "|" + f.size + "|" + f.lastModified)));
  for (let k = 0; k < entradas.length; k++) {
    const ent = entradas[k], f = arqs[k];
    const col = doColeta[f.name];
    if (col) {
      const proj = {};
      Object.keys(col.projetos).forEach(nome => { proj[normalizar(nome)] = { n: col.projetos[nome], nome }; });
      lista.push({ handle: ent, nome: f.name, data: f.lastModified, ix: { ok: true, proj, n: col.linhas } });
      continue;
    }
    const assinatura = f.name + "|" + f.size + "|" + f.lastModified;
    let ix = guardados[k];
    if (!ix) {
      progresso(k + 1, entradas.length, f.name);
      await espera();
      try {
        const info = await classificar(f);
        if (info.tipo === "extracao") {
          const lido = lerExtracao(info);
          if (lido.revisao) ix = { ok: false };
          else {
            const proj = {};
            lido.regs.forEach(r => { const c = normalizar(r.Projeto); if (!proj[c]) proj[c] = { n: 0, nome: r.Projeto }; proj[c].n++; });
            ix = { ok: true, proj, n: lido.regs.length };
          }
        } else ix = { ok: false };
      } catch (e) { ix = { ok: false, erro: e.message }; }
      await dbPut("indice", assinatura, ix);
    }
    if (ix.ok) lista.push({ handle: ent, nome: f.name, data: f.lastModified, ix });
  }
  return lista;
}
async function listarObras(progresso){
  const mapa = mapaProjetos(), obras = {}, sem = {};
  const pegar = nome => { const c = normalizar(nome); return obras[c] || (obras[c] = { obra: nome, arquivos: [], n: 0, ultimaExt: 0, apu: null }); };
  await lerColetaSAP();
  const extracoes = await indexarExtracoes(progresso);
  for (const ex of extracoes) {
    const cont = {};
    for (const c of Object.keys(ex.ix.proj)) {
      const o = mapa[c];
      if (o) cont[o] = (cont[o] || 0) + ex.ix.proj[c].n;
      else if (ex.ix.proj[c].nome) sem[ex.ix.proj[c].nome] = 1;
    }
    const principal = Object.keys(cont).sort((a, b) => cont[b] - cont[a])[0] || "";
    for (const o of Object.keys(cont)) {
      const ob = pegar(o);
      ob.arquivos.push(Object.assign({}, ex, { principal }));
      ob.n += cont[o];
      ob.ultimaExt = Math.max(ob.ultimaExt, ex.data);
    }
  }
  const porSlug = {};
  // arquivos salvos com o nome antigo (ex.: Apuracao_JARDINS_DA_MANTIQUEIRA) continuam sendo achados pelo NomeApresentação
  (S.bases.depara || []).forEach(([o, , apr]) => { if (apr && !porSlug[slugObra(apr)]) porSlug[slugObra(apr)] = o.trim(); });
  obrasDisponiveis().forEach(o => porSlug[slugObra(o)] = o);
  const apus = [];
  for await (const ent of PASTAS.apuracoes.values()) { const m = ent.kind === "file" && ent.name.match(/^Apuracao_(.+)\.(xlsx|json)$/i); if (m) apus.push([ent, m]); }
  const fApus = await Promise.all(apus.map(([ent]) => ent.getFile()));   // datas de todos ao mesmo tempo
  for (let i = 0; i < apus.length; i++) {
    const [ent, m] = apus[i];
    const nome = porSlug[slugObra(m[1])] || m[1].replace(/_/g, " ");
    const f = fApus[i], ob = pegar(nome);
    // .json (formato novo) e .xlsx (antigo) da mesma obra: vale o mais recente
    if (!ob.apu || f.lastModified > ob.apu.data) ob.apu = { handle: ent, data: f.lastModified, nome: f.name };
  }
  // BANCO LEVE: data da última apuração também pelo banco novo (índice consolidado + alterações pendentes, sem abrir as fatias)
  try {
    const B = ApuBanco.banco(PASTAS.apuracoes, mensagem), ind = await B.indice(), nomes = await B.listarPendentes(ind);
    const datas = {};
    Object.keys(ind.grupos || {}).forEach(g => datas[g] = Date.parse(ind.grupos[g].ultima) || 0);
    for (const d of (await B.lerDocs(nomes)).filter(Boolean)) if (d.grupo) datas[d.grupo] = Math.max(datas[d.grupo] || 0, Date.parse(d.quando) || 0);
    Object.values(obras).forEach(ob => { const dt = datas[ApuBanco.slug(ob.obra)]; if (dt && (!ob.apu || dt > ob.apu.data)) ob.apu = Object.assign({}, ob.apu || {}, { data: dt, nome: "banco leve" }); });
  } catch (e) { console.warn("Banco leve: datas da lista", e); }
  return { obras: Object.values(obras).sort((a, b) => a.obra.localeCompare(b.obra, "pt-BR")), sem: Object.keys(sem) };
}

let LISTA_OBRAS = [];
/* ---------- Abrir na hora (24/11/2026) ----------
   A lista de obras da última leitura fica guardada neste navegador (UC.cache, chave "apuracao:retrato"; só nomes,
   quantidades e datas, sem os arquivos). Ao abrir, a lista aparece na hora; a leitura da pasta vem logo depois e
   atualiza a lista (mantém a obra marcada e a busca). "Abrir obra" só abre com a lista lida da pasta: se a leitura
   ainda está em andamento, espera por ela; se a pasta não está liberada, o próprio clique pede a liberação. */
const CH_RETRATO = "apuracao:retrato", V_RETRATO = 1;
let LISTA_REAL = false, AVISO_LISTA = "", ESPERA_LISTA = null;
function esperarPor(p){
  ESPERA_LISTA = p;
  const limpa = () => { if (ESPERA_LISTA === p) ESPERA_LISTA = null; };
  p.then(limpa, limpa);
  return p;
}
function guardarRetrato(){
  if (!window.UC || !UC.cache || !LISTA_REAL || !LISTA_OBRAS.length) return;
  UC.cache.gravar(CH_RETRATO, { v: V_RETRATO, em: Date.now(), aviso: AVISO_LISTA,
    obras: LISTA_OBRAS.map(o => ({ obra: o.obra, n: o.n, ultimaExt: o.ultimaExt,
      apu: o.apu ? { data: o.apu.data, nome: o.apu.nome } : null,
      arquivos: o.arquivos.map(a => ({ nome: a.nome, data: a.data })) })) });
}
async function usarRetrato(){
  if (!window.UC || !UC.cache) return false;
  const r = await UC.cache.ler(CH_RETRATO);
  if (!r || r.v !== V_RETRATO || !Array.isArray(r.obras) || !r.obras.length) return false;
  LISTA_OBRAS = r.obras; LISTA_REAL = false; AVISO_LISTA = r.aviso || "";
  return true;
}
const NOTA_LISTA = '<span class="muted" id="notaLista">atualizando…</span>';
function notaLista(txt){ const n = $("notaLista"); if (n) { if (txt == null) n.remove(); else n.textContent = txt; } }
function obraMarcada(){
  const inp = document.querySelector('#listaObras input[name=obra]:checked');
  return inp && LISTA_OBRAS[+inp.value] ? LISTA_OBRAS[+inp.value].obra : "";
}
function marcarObra(nome, rolar){
  if (!nome) return;
  const k = LISTA_OBRAS.findIndex(o => normalizar(o.obra) === normalizar(nome));
  const inp = k >= 0 ? document.querySelector('#listaObras input[value="' + k + '"]') : null;
  if (inp) { inp.checked = true; $("obraConfirmar").disabled = false; if (rolar) inp.scrollIntoView({ block: "nearest" }); }
}
// mostra na hora a lista que já se tem (guardada ou da última leitura); false = não há lista para mostrar
function mostrarListaGuardada(){
  if (!LISTA_OBRAS.length) return false;
  const aberta = $("dlgObra").open, sel = aberta ? obraMarcada() : "";
  if (!aberta) { $("dlgObra").showModal(); $("buscaObra").value = ""; }
  desenharListaObras(); marcarObra(sel);
  $("avisoObras").innerHTML = AVISO_LISTA + " " + NOTA_LISTA;
  return true;
}
// "Abrir obra" com a pasta ainda não liberada: o clique pede a liberação (como o Iniciar) e lê a lista de verdade
function liberarELerObras(){
  return esperarPor((async () => {
    if (temPasta) { await verificarPastas(true); const r = await reencontrarPastas(true); if (r) mensagem(r.tipo, r.txt); }
    if (temPasta && Object.values(PASTAS).every(Boolean)) {
      await verificarPastas(true);
      if (todasOk()) {
        await lerBasesDaPasta();
        if (ESTADO.bases === "ok") { await abrirSeletorObra(); return; }
      }
    }
    $("dlgObra").close(); irPara("conexao"); statusPastas();
  })());
}
function desenharListaObras(){
  const b = normalizar($("buscaObra").value);
  const itens = LISTA_OBRAS.filter(o => !b || normalizar(o.obra).indexOf(b) >= 0);
  if (!LISTA_OBRAS.length) {
    $("listaObras").innerHTML = '<div class="vazio">Nenhuma extração encontrada na pasta <b>' + esc(PASTAS.extracoes.name) +
      '</b>.<br>Clique em <b>+ Adicionar extração</b> para colocar a primeira.</div>';
  } else if (!itens.length) {
    $("listaObras").innerHTML = '<div class="vazio">Nenhuma obra com esse nome.</div>';
  } else {
    $("listaObras").innerHTML = itens.map(o => {
      const k = LISTA_OBRAS.indexOf(o);
      const partes = [];
      if (o.arquivos.length) partes.push(o.arquivos.length + (o.arquivos.length === 1 ? " extração" : " extrações") + ", a mais recente de " + new Date(o.ultimaExt).toLocaleDateString("pt-BR"));
      partes.push(o.apu ? "última apuração em " + new Date(o.apu.data).toLocaleDateString("pt-BR") : "ainda sem apuração");
      // teste 04/12 (item 4): "Em dia" só com extração de até 30 dias e sem pendência conhecida
      const velha = textoExtVelha(o.ultimaExt), pend = pendGuardada(o.obra);
      let chip = "";
      if (o.apu && o.ultimaExt > o.apu.data) chip = '<span class="chip novo">Extração nova</span>';
      else if (!o.apu) chip = '<span class="chip novo">Nova</span>';
      else if (velha) chip = '<span class="chip velho" title="' + esc(velha) + '">Extração antiga</span>';
      else if (pend) chip = '<span class="chip pend" title="Pendências da última vez que a obra foi aberta neste computador">' + pend.toLocaleString("pt-BR") + (pend === 1 ? " pendente" : " pendentes") + "</span>";
      else if (pend === 0) chip = '<span class="chip ok">Em dia</span>';
      else chip = '<span class="chip" title="Abra a obra para conferir as pendências">Apurada</span>';
      return '<label class="obra-item"><input type="radio" name="obra" value="' + k + '">' +
        '<span class="obra-item__txt"><span class="obra-item__nome">' + esc(apresentacao(o.obra)) + '</span><span class="obra-item__meta">' + esc(partes.join(" · ")) + "</span>" +
        (velha ? '<span class="obra-item__velho">' + esc(velha) + "</span>" : "") + "</span>" + chip + "</label>";
    }).join("");
  }
  $("obraConfirmar").disabled = !document.querySelector('#listaObras input[name=obra]:checked');
}
async function abrirSeletorObra(preSelecionar){
  // Abrir na hora (24/11/2026): se já há lista (guardada ou da última leitura), ela aparece já e a pasta atualiza por trás
  const t0 = performance.now();
  const jaTem = mostrarListaGuardada();
  if (jaTem) { if (preSelecionar) marcarObra(preSelecionar, true); }
  else {
    if (!$("dlgObra").open) $("dlgObra").showModal();
    $("buscaObra").value = "";
    $("avisoObras").textContent = "";
    $("obraConfirmar").disabled = true;
    $("listaObras").innerHTML = '<div class="vazio">Procurando as obras…</div>';
  }
  await esperarPor((async () => {
    let marcar = preSelecionar;
    try {
      const r = await listarObras((i, n, nome) => {
        if (jaTem) notaLista("atualizando… " + i + " de " + n);
        else $("listaObras").innerHTML = '<div class="vazio">Lendo extrações novas… ' + i + " de " + n + "<br><span class=\"muted\">" + esc(nome) + "</span></div>";
      });
      marcar = obraMarcada() || preSelecionar;      // a obra que a pessoa marcou enquanto lia continua marcada
      LISTA_OBRAS = r.obras; LISTA_REAL = true;
      registrarSemCadastro(r.sem);
      const novosSAP = projetosNovosSAP();
      registrarSemCadastro(novosSAP);
      const avisos = [];
      if (r.sem.length) avisos.push("<b>" + r.sem.length + " projeto(s) sem cadastro no De-Para</b> (as extrações deles não aparecem na lista): " + esc(r.sem.join("; ")) + ".");
      if (novosSAP.length) avisos.push("<b>" + novosSAP.length + " empreendimento(s) novo(s) no SAP</b>: " + esc(novosSAP.join("; ")) + ". Deseja incluir no De-Para?");
      AVISO_LISTA = textoColeta() + (avisos.length ? avisos.join(" ") + ' <button class="btn btn--laranja btn--peq" id="btnAvisoDP">Ver no De-Para</button>' : "");
      $("avisoObras").innerHTML = AVISO_LISTA;
      guardarRetrato();
      console.log("Apuração: lista de obras lida da pasta em " + Math.round(performance.now() - t0) + " ms (" + LISTA_OBRAS.length + " obras" + (jaTem ? "; a lista guardada já estava na tela" : "") + ")");
    } catch (e) {
      LISTA_OBRAS = []; LISTA_REAL = false;
      if (jaTem) $("avisoObras").textContent = "";
      mensagem("erro", "Não foi possível ler as pastas: " + e.message);
    }
    desenharListaObras();
    marcarObra(marcar, !!preSelecionar);
  })());
}

/* ---------- abre a obra: última apuração + linhas novas das extrações ---------- */
/* ---------- BANCO LEVE (07/12/2026, CÓPIA DE TESTE) ----------
   APU_BL guarda a "base" da obra aberta (como estava no banco): o Salvar compara com ela e grava só o que mudou.
   MEDIDAS: tempos medidos (abrir e salvar), também em window.MEDIDAS para o teste. */
let APU_BL = { obra: "", base: null, assinatura: "", doCache: false, aberto: 0 }, T_ABRIR = 0;
const MEDIDAS = window.MEDIDAS = {};
// depois que a tela apareceu: confere a pasta (alterações novas de outras pessoas, arquivo antigo gravado pela tela oficial)
// e, no computador do Felipe, consolida se houver muitas pendentes. Nada disso trava a tela.
function conferirEmSegundoPlano(obra){
  const vez = APU_BL;
  const rodar = async () => {
    try {
      const B = ApuBanco.banco(PASTAS.apuracoes, mensagem);
      await B.reenviar();
      if (vez !== APU_BL || S.obra !== obra) return;
      const leg = await ApuBanco.conferirLegado(PASTAS.apuracoes, obra, APU_BL.base, mensagem);
      const c = await ApuBanco.carregar(PASTAS.apuracoes, obra, false, mensagem);
      if (vez !== APU_BL || S.obra !== obra || !c) return;
      if (leg || c.assinatura !== APU_BL.assinatura) {
        const jaTinha = new Set((APU_BL.assinatura.split("|")[1] || "").split(","));
        const outros = c.pendentes.filter(p => !jaTinha.has(p.nome));
        if (!S.alterado) { mensagem("aviso", "Chegaram alterações novas desta obra" + (leg ? " (o arquivo antigo foi gravado pela tela oficial)" : outros.length ? " (" + outros.map(p => p.quem).join(", ") + ")" : "") + ". Abrindo novamente com elas…"); await abrirObra(S.obraAtual); return; }
        mensagem("aviso", "Outra pessoa gravou alterações nesta obra depois que você abriu. Ao salvar, só os campos que VOCÊ mudou serão gravados (os dela ficam). Para ver as dela, salve e abra a obra novamente.");
        APU_BL.assinatura = c.assinatura;
      }
      B.consolidarSePreciso().then(r => { if (r && !r.nada && !r.ocupado && !r.erro) console.log("Banco leve: consolidado automático", r); });
    } catch (e) { console.warn("Banco leve: conferência em segundo plano falhou", e); }
  };
  (window.UC && UC.depoisDaTela ? UC.depoisDaTela : f => setTimeout(f, 300))(rodar);
}
async function abrirObra(ob){
  T_ABRIR = performance.now();
  $("dlgObra").close();
  const passo = async txt => { $("carregando").textContent = "Abrindo " + ob.obra + "… " + txt; await espera(); };
  $("carregando").style.display = "flex";
  await passo("");
  try {
    let apuRegs = [];
    S.apuData = null; S.notas = {};
    // Abrir na hora (24/11/2026): a apuração salva e as extrações são lidas ao mesmo tempo (até 3 extrações por vez;
    // as que não mudaram já vêm prontas do navegador). A ordem das extrações continua a mesma (da mais antiga para a mais nova).
    const mapa = mapaProjetos(), alvo = normalizar(ob.obra);
    const arquivos = ob.arquivos.slice().sort((a, b) => a.data - b.data);
    S.lidos = new Set(arquivos.map(a => a.nome + "|" + a.data));
    const total = arquivos.length + 1;
    let feitos = 0;
    const contar = () => { feitos++; if (total > 1) $("carregando").textContent = "Abrindo " + ob.obra + "… lendo " + feitos + " de " + total + " arquivos"; };
    await passo(ob.apu ? "lendo a apuração salva" : arquivos.length === 1 ? "lendo " + arquivos[0].nome : "lendo " + total + " arquivos");
    // BANCO LEVE (07/12/2026): a apuração salva vem do consolidado fatiado + alterações pendentes.
    // 1º tenta só o cache do navegador (na hora); sem cache, lê a pasta. A conferência com a pasta roda depois, em segundo plano.
    const lerApu = async () => {
      const t = performance.now();
      let c = await ApuBanco.carregar(PASTAS.apuracoes, ob.obra, true, mensagem);
      if (!c) c = await ApuBanco.carregar(PASTAS.apuracoes, ob.obra, false, mensagem);
      contar();
      APU_BL = { obra: ob.obra, base: c ? c.base : null, assinatura: c ? c.assinatura : "", doCache: c ? c.doCache : false, aberto: Date.now() };
      MEDIDAS.abrirApuracao = { ms: Math.round(performance.now() - t), doCache: c ? c.doCache : false };
      if (!c || !c.info) return null;
      return { regs: lerExtracao(c.info).regs, data: c.data || Date.now(), notas: c.info.notas };
    };
    const lerArq = async a => {
      const info = await classificar(await a.handle.getFile());
      const r = info.tipo !== "extracao" ? null : { nome: a.nome, regs: lerExtracao(info).regs.filter(x => {
        const o = mapa[normalizar(x.Projeto)];
        return o ? normalizar(o) === alvo : normalizar(a.principal) === alvo;
      }) };
      contar(); return r;
    };
    const emParalelo = window.UC && UC.emParalelo ? UC.emParalelo
      : async (itens, n, fn) => { const out = []; for (let i = 0; i < itens.length; i++) out.push(await fn(itens[i], i)); return out; };
    const [apu, lidas] = await Promise.all([lerApu(), emParalelo(arquivos, 3, lerArq)]);
    if (apu) { apuRegs = apu.regs; S.apuData = apu.data; S.notas = Object.assign({}, apu.notas || {}); }
    const listas = lidas.filter(Boolean);
    await passo("juntando com o que já foi apurado");
    const { novas, alteradas } = mesclar(apuRegs, consolidar(listas), !!apu);
    S.regs = apuRegs.concat(novas);
    S.regs.forEach((r, i) => r.LinhaOrigem = i + 1);
    S.obra = ob.obra; S.obraAtual = ob; S.modoPasta = true; S.revisao = !!apu;
    await lerGerencialObra(false);
    S.arquivo = ob.obra; S.sel.clear(); S.pagina = 0; S.busca = ""; $("busca").value = "";
    S.filtros.clear();
    S.alterado = false; S.revisar = null; limparHistorico();
    const fontes = secoes();
    S.secao = fontes.indexOf("CJI3") >= 0 ? "CJI3" : fontes[0];
    if (!S.regs.length) {
      mensagem("aviso", "Nenhum lançamento encontrado para " + ob.obra + ".");
      irPara(ENTRADA_CENTRAL ? "selecao" : "abertura");
      if (ENTRADA_CENTRAL) setTimeout(() => abrirSeletorObra(), 0);
      return;
    }
    montarTela(true);
    MEDIDAS.abrirObra = { ms: Math.round(performance.now() - T_ABRIR), linhas: S.regs.length, doCache: APU_BL.doCache };
    console.log("Banco leve: obra " + ob.obra + " aberta em " + MEDIDAS.abrirObra.ms + " ms (apuração salva em " + MEDIDAS.abrirApuracao.ms + " ms, " + (APU_BL.doCache ? "do cache do navegador" : "lida da pasta") + ")");
    conferirEmSegundoPlano(ob.obra);
    if (alteradas.length) S.alterado = true;
    setTimeout(() => alertarAlteracoes(alteradas, "abertura", () => alertarProvisorias("abertura")), 300);
    const nNovas = novas.length;
    if (apu) mensagem("ok", ob.obra + " aberta: " + S.regs.length.toLocaleString("pt-BR") + " lançamentos" +
      (nNovas ? ", " + nNovas.toLocaleString("pt-BR") + " novos desde a última apuração (marcados como NOVA)" : "") +
      (alteradas.length ? ", " + alteradas.length + " com valor alterado no SAP (marcados como ALTERADA)" : "") +
      (nNovas || alteradas.length ? "." : ". Nenhum lançamento novo nas extrações."));
    else mensagem("ok", ob.obra + " aberta: " + S.regs.length.toLocaleString("pt-BR") + " lançamentos para a primeira apuração.");
  } catch (e) {
    mensagem("erro", "Não foi possível abrir a obra: " + e.message);
  } finally {
    $("carregando").style.display = "none"; $("carregando").textContent = "Lendo arquivos…";
  }
}

/* ---------- adiciona uma extração do SAP à pasta Extrações ---------- */
async function adicionarExtracao(f){
  try {
    const info = await classificar(f);
    if (info.tipo !== "extracao" || lerExtracao(info).revisao) { mensagem("erro", f.name + " não parece uma extração do SAP (precisa ter a coluna Fonte)."); return; }
    const p = await permissao(PASTAS.extracoes, "readwrite", true);
    if (p !== "granted") { mensagem("erro", "A pasta Extrações não está liberada para gravação."); return; }
    let existe = false;
    try { await PASTAS.extracoes.getFileHandle(f.name); existe = true; } catch (e) {}
    if (existe && !confirm("Já existe " + f.name + " na pasta Extrações. Substituir pelo arquivo novo?")) return;
    const fh = await PASTAS.extracoes.getFileHandle(f.name, { create: true });
    const w = await fh.createWritable(); await w.write(f); await w.close();
    mensagem("ok", f.name + " adicionada à pasta Extrações.");
    // descobre a obra da extração para já deixá-la marcada
    const mapa = mapaProjetos(), cont = {};
    lerExtracao(info).regs.forEach(r => { const o = mapa[normalizar(r.Projeto)]; if (o) cont[o] = (cont[o] || 0) + 1; });
    const principal = Object.keys(cont).sort((a, b) => cont[b] - cont[a])[0];
    if (document.body.classList.contains("tela-edicao") && S.modoPasta && !$("dlgObra").open) {
      if (principal && normalizar(principal) !== normalizar(S.obra)) {
        mensagem("aviso", "Essa extração é da obra " + principal + ", não de " + S.obra + ". Ela ficou na pasta e vai aparecer quando você abrir " + principal + ".");
        return;
      }
      await atualizarBase();
    } else await abrirSeletorObra(principal);
  } catch (e) { mensagem("erro", "Não foi possível adicionar a extração: " + e.message); }
}

/* ---------- atualizar a base sem sair da obra ---------- */
async function atualizarBase(){
  if (!S.modoPasta) return;
  const btn = $("btnAtualizar");
  btn.disabled = true; btn.classList.add("girando");
  try {
    await lerGerencialObra(true);
    for (const q of ["bases", "extracoes"]) {
      if (!PASTAS[q]) continue;
      ESTADO[q] = (await permissao(PASTAS[q], MODO[q], true)) === "granted" ? "ok" : "pedir";
    }
    if (ESTADO.extracoes !== "ok") { mensagem("erro", "A pasta Extrações não está liberada. Clique em Atualizar de novo e escolha Permitir."); return; }
    // 1) bases: categorias e de-para
    const nCatsAntes = S.catsObra.length;
    await lerBasesDaPasta();
    atualizarCatsObra(); montarLote();
    // 2) extrações: lê só os arquivos novos ou alterados desde que a obra foi aberta
    const r = await listarObras(() => {});
    LISTA_OBRAS = r.obras; LISTA_REAL = true; guardarRetrato();   // Abrir na hora (24/11/2026)
    registrarSemCadastro(r.sem);
    const ob = r.obras.find(o => normalizar(o.obra) === normalizar(S.obra));
    const mapa = mapaProjetos(), alvo = normalizar(S.obra), listas = [];
    S.lidos = S.lidos || new Set();
    const arquivos = ob ? ob.arquivos.filter(a => !S.lidos.has(a.nome + "|" + a.data)).sort((a, b) => a.data - b.data) : [];
    for (const a of arquivos) {
      S.lidos.add(a.nome + "|" + a.data);
      const info = await classificar(await a.handle.getFile());
      if (info.tipo !== "extracao") continue;
      listas.push({ nome: a.nome, regs: lerExtracao(info).regs.filter(x => {
        const o = mapa[normalizar(x.Projeto)];
        return o ? normalizar(o) === alvo : normalizar(a.principal) === alvo;
      }) });
      await espera();
    }
    const { novas, alteradas } = mesclar(S.regs, consolidar(listas), true);
    if (alteradas.length) { marcarAlterado(); limparHistorico(); }
    if (ob) S.obraAtual = ob;
    if (novas.length) {
      const base = S.regs.length;
      novas.forEach((x, i) => x.LinhaOrigem = base + i + 1);
      S.regs.push(...novas);
      marcarAlterado();
      const fontes = secoes();
      if (fontes.indexOf(S.secao) < 0) S.secao = fontes[0];
    }
    montarTela();
    const nCats = S.catsObra.length - nCatsAntes;
    let txt = arquivos.length
      ? (novas.length || alteradas.length
          ? [novas.length ? novas.length.toLocaleString("pt-BR") + " lançamento(s) novo(s) (NOVA)" : "", alteradas.length ? alteradas.length + " com valor alterado no SAP (ALTERADA)" : ""].filter(Boolean).join(" e ") + " em " + arquivos.map(a => a.nome).join(", ") + "."
          : "Li " + arquivos.map(a => a.nome).join(", ") + ", mas não há lançamentos novos nem alterados.")
      : "Nenhuma extração nova na pasta para " + S.obra + ".";
    if (nCats > 0) txt += " " + nCats + " categoria(s) nova(s) disponível(is).";
    if (S.semCadastro.size) txt += " Atenção: " + S.semCadastro.size + " projeto(s) sem cadastro no De-Para (botão De-Para).";
    mensagem(novas.length || alteradas.length ? "ok" : "aviso", txt + " O que você já fez foi mantido.");
    if (alteradas.length) alertarAlteracoes(alteradas, "extracao", () => alertarProvisorias("extracao", arquivos.map(a => a.nome)));
    else if (novas.length) alertarProvisorias("extracao", arquivos.map(a => a.nome));
    esconderFaixa();
  } catch (e) {
    mensagem("erro", "Não foi possível atualizar: " + e.message);
  } finally {
    btn.disabled = false; btn.classList.remove("girando");
  }
}

/* =====================================================================
   COLUNAS — ordem e visibilidade (por analista, guardadas no navegador),
   filtros por coluna (como no Excel) e categoria automática pela
   Denominação de objeto.
   ===================================================================== */
const CHAVE_COLS = "apuracaoObras.colunas.v1";
S.colFiltros = {};                 // campo -> Set dos valores marcados
S.colOrdem = null; S.colOcultas = new Set();
try {
  const t = JSON.parse(localStorage.getItem(CHAVE_COLS) || "null");
  if (t) { S.colOrdem = t.ordem || null; S.colOcultas = new Set(t.ocultas || []); }
} catch (e) {}
function salvarColunas(){ try { localStorage.setItem(CHAVE_COLS, JSON.stringify({ ordem: S.colOrdem, ocultas: Array.from(S.colOcultas) })); } catch (e) {} }
function colunasOrdenadas(){
  const porC = {}; COLS.forEach(k => porC[k.c] = k);
  const ordem = (S.colOrdem || []).filter(c => porC[c]);
  COLS.forEach(k => { if (ordem.indexOf(k.c) < 0) ordem.push(k.c); });   // colunas novas entram no fim
  return ordem.map(c => porC[c]);
}
const colunasVisiveis = () => colunasOrdenadas().filter(k => !S.colOcultas.has(k.c));
const FIXAS = [["mes", "Mês", "fx2"], ["tipo", "Denominação final", "fxT"], ["cat", "Categoria final", "fx3"], ["obs", "Observação", "fx4"]];
const TITULO_COL = c => { const f = FIXAS.find(x => x[0] === c); if (f) return f[1]; const k = COLS.find(x => x.c === c); return k ? k.t : c; };

// valor de uma coluna como aparece na tela (é o que o filtro lista)
function valorCol(l, c){
  if (c === "mes") return mesDe(l) || "";
  if (c === "cat") return catDe(l) || "";
  if (c === "tipo") return tipoLinhaDe(l);
  if (c === "obs") return obsDe(l);
  if (c === "Valor") return fmtValor(valorDe(l));
  if (c === "Quantidade") return fmtQtd(qtdDe(l));
  if (c === "DataDoc") return l.r.prov ? "PROVISÓRIO" : isoParaBR(l.r.DataDoc);
  if (c === "LinhaOrigem") return rotuloLinha(l.id);
  const v = l.r[c]; return v == null ? "" : String(v);
}
function aplicarFiltrosColuna(ls, exceto){
  const ks = Object.keys(S.colFiltros).filter(c => c !== exceto);
  return ks.length ? ls.filter(l => S.fixadas.has(l.id) || ks.every(c => S.colFiltros[c].has(valorCol(l, c)))) : ls;
}
function thHtml(c, t, cls, arrastavel, seta){
  const f = !!S.colFiltros[c];
  return '<th data-ord="' + c + '" data-col="' + c + '" class="' + cls + '"' + (arrastavel ? ' draggable="true" title="Clique para ordenar · arraste para mudar a coluna de lugar"' : ' title="Clique para ordenar"') +
    '><span class="th-in"><span class="th-rot">' + t + seta(c) + '</span><button class="th-filtro' + (f ? " ativo" : "") + '" data-fcol="' + c + '" title="Filtrar esta coluna">' + (f ? "▼" : "▾") + "</button></span></th>";
}

// ---------- filtro de uma coluna ----------
let FCOL = null;
function ordenarValores(c, vs){
  const num = c === "Valor" || c === "Quantidade";
  return vs.sort((a, b) => {
    if (a.v === "" || b.v === "") return (a.v === "" ? -1 : 0) + (b.v === "" ? 1 : 0);
    if (num) return paraNumero(a.v) - paraNumero(b.v);
    if (c === "mes") return chaveMes(a.v) - chaveMes(b.v);
    if (c === "DataDoc") return textoDataParaISO(a.v).localeCompare(textoDataParaISO(b.v));
    return a.v.localeCompare(b.v, "pt-BR", { numeric: true });
  });
}
function abrirFiltroCol(c, btn){
  const ls = linhasFiltradas(c);
  const cont = new Map();
  ls.forEach(l => { const v = valorCol(l, c); cont.set(v, (cont.get(v) || 0) + 1); });
  const atual = S.colFiltros[c];
  if (atual) atual.forEach(v => { if (!cont.has(v)) cont.set(v, 0); });
  const valores = ordenarValores(c, Array.from(cont.entries()).map(([v, n]) => ({ v, n })));
  FCOL = { c, valores, sel: new Set(atual ? Array.from(atual) : valores.map(x => x.v)) };
  $("fcTit").textContent = "Filtrar: " + TITULO_COL(c);
  $("fcBusca").value = "";
  desenharFiltroCol();
  const p = $("popCol"), r = btn.getBoundingClientRect();
  p.hidden = false;
  p.style.left = Math.max(8, Math.min(r.left - 10, window.innerWidth - p.offsetWidth - 8)) + "px";
  p.style.top = Math.min(r.bottom + 6, window.innerHeight - p.offsetHeight - 8) + "px";
  $("fcBusca").focus();
}
function visiveisFiltro(){ const b = normalizar($("fcBusca").value); return FCOL.valores.filter(x => !b || normalizar(x.v).indexOf(b) >= 0); }
function desenharFiltroCol(){
  const vis = visiveisFiltro(), tudo = vis.length && vis.every(x => FCOL.sel.has(x.v));
  $("fcLista").innerHTML = '<label class="tudo"><input type="checkbox" data-ftudo="1"' + (tudo ? " checked" : "") + "> (Selecionar tudo" + ($("fcBusca").value ? " o que foi encontrado" : "") + ")</label>" +
    vis.slice(0, 1500).map(x => '<label><input type="checkbox" data-fi="' + FCOL.valores.indexOf(x) + '"' + (FCOL.sel.has(x.v) ? " checked" : "") + "> <span>" +
      (x.v === "" ? '<i class="muted">(vazias)</i>' : esc(x.v)) + "</span><small>" + x.n + "</small></label>").join("") +
    (vis.length > 1500 ? '<div class="muted" style="padding:6px 10px">… mais ' + (vis.length - 1500) + " itens: refine a pesquisa</div>" : "") +
    (!vis.length ? '<div class="muted" style="padding:6px 10px">Nada encontrado.</div>' : "");
}
function okFiltroCol(){
  if (!FCOL) return;
  let sel = FCOL.sel;
  if ($("fcBusca").value) { const vis = new Set(visiveisFiltro().map(x => x.v)); sel = new Set(Array.from(sel).filter(v => vis.has(v))); }
  if (FCOL.valores.every(x => sel.has(x.v))) delete S.colFiltros[FCOL.c];
  else S.colFiltros[FCOL.c] = sel;
  $("popCol").hidden = true; FCOL = null; S.pagina = 0; desenhar();
}
function limparFiltroCol(c){ delete S.colFiltros[c]; $("popCol").hidden = true; FCOL = null; S.pagina = 0; desenhar(); }

// ---------- escolher e reordenar colunas ----------
function desenharPopColunas(){
  const cols = colunasOrdenadas();
  // fixas à esquerda: Mês e Categoria sempre aparecem; Tipo e Observação podem ser escondidos
  const fixas = '<div class="pc-sub">Fixas (à esquerda)</div>' +
    [["tipo", "Denominação final"], ["obs", "Observação"]].map(([c, t]) => '<div class="pc-item pc-item--fixa"><label><input type="checkbox" data-vis="' + c + '"' + (S.colOcultas.has(c) ? "" : " checked") + "> " + t + "</label></div>").join("") +
    '<div class="pc-sub">Do SAP</div>';
  $("pcLista").innerHTML = fixas + cols.map((k, i) => '<div class="pc-item" data-c="' + k.c + '"><label><input type="checkbox" data-vis="' + k.c + '"' + (S.colOcultas.has(k.c) ? "" : " checked") + "> " + esc(k.t) + "</label>" +
    '<span><button data-mov="-1" data-c="' + k.c + '"' + (i === 0 ? " disabled" : "") + ' title="Subir (vai para a esquerda)">↑</button><button data-mov="1" data-c="' + k.c + '"' + (i === cols.length - 1 ? " disabled" : "") + ' title="Descer (vai para a direita)">↓</button></span></div>').join("");
}
function moverColuna(c, para){
  const ordem = colunasOrdenadas().map(k => k.c);
  const de = ordem.indexOf(c); if (de < 0) return;
  ordem.splice(de, 1); ordem.splice(Math.max(0, Math.min(para, ordem.length)), 0, c);
  S.colOrdem = ordem; salvarColunas(); desenhar();
}

// ---------- categoria automática pela Denominação de objeto ----------
// padrão OBRA / OUTROS da categoria na obra aberta (cadastro de Categorias)
function ooPadrao(cat){
  if (!cat) return "";
  const c = normalizar(cat), o = normalizar(S.obra);
  const x = S.bases.cats.find(([k, ob]) => normalizar(k) === c && normalizar(ob) === o);
  return x ? (x[2] || "") : "";
}
function catsBDObra(){ return S.bases.cats.filter(([, o]) => normalizar(o) === normalizar(S.obra)).map(([c]) => c); }
function objetosDaObra(){
  const m = new Map();
  S.regs.forEach(r => { if (r.prov) return; const o = String(r.Objeto || "").trim(); if (o) m.set(normalizar(o), o.toUpperCase()); });
  return Array.from(m.values()).sort((a, b) => a.localeCompare(b, "pt-BR"));
}
// O que o analista JÁ fez (25/11/2026): para cada Denominação de objeto, a categoria que ele sempre usou nesta obra
// (pelo menos 2 casos e 90% das vezes a mesma). Vem das próprias linhas já apuradas, que são o histórico salvo no banco.
// Linhas com selo AUTO (ainda não confirmadas) e linhas divididas ou provisórias não entram, para a regra não se alimentar de si mesma.
function mapaObjetoHistorico(){
  const cont = new Map();
  S.regs.forEach(r => {
    if (r.prov || r.div || !r.cat || r.catAuto || !r.Objeto) return;
    const o = normalizar(r.Objeto), m = cont.get(o) || new Map();
    m.set(r.cat, (m.get(r.cat) || 0) + 1); cont.set(o, m);
  });
  const out = new Map();
  cont.forEach((m, o) => {
    let tot = 0, top = 0, topCat = "";
    m.forEach((n, c) => { tot += n; if (n > top) { top = n; topCat = c; } });
    if (tot >= 2 && top / tot >= 0.9) out.set(o, topCat);
  });
  return out;
}
function objetosFaltando(){
  const tem = new Set(catsBDObra().map(normalizar)), hist = mapaObjetoHistorico();
  return objetosDaObra().filter(o => !tem.has(normalizar(o)) && !hist.has(normalizar(o)));
}
// linha sem categoria: 1º cuja Denominação de objeto é uma categoria da obra; 2º a categoria que o histórico sempre usou para esse objeto → pré-seleciona e marca AUTO
function aplicarCatAuto(){
  const mapa = {}; catsBDObra().forEach(c => mapa[normalizar(c)] = c);
  const hist = mapaObjetoHistorico();
  let n = 0;
  S.regs.forEach(r => {
    if (r.prov || r.div || r.cat || r.semAuto || !r.Objeto) return;
    const c = mapa[normalizar(r.Objeto)] || hist.get(normalizar(r.Objeto));
    if (c) { r.cat = c; r.catAuto = true; n++; }
  });
  return n;
}
function avisoObjetos(){
  const f = S.arqBases.cats && !S.objDispensado ? objetosFaltando() : [];
  $("faixaObj").hidden = !f.length;
  if (f.length) $("faixaObjTxt").innerHTML = "<b>" + f.length + (f.length === 1 ? " denominação de objeto" : " denominações de objeto") + "</b> desta obra ainda não " + (f.length === 1 ? "é categoria" : "são categorias") + ": " +
    esc(f.slice(0, 4).join(", ")) + (f.length > 4 ? "…" : "") + ". Incluídas, elas já vêm pré-selecionadas nas linhas (selo AUTO).";
  $("faixaObjTxt").title = f.length ? $("faixaObjTxt").textContent + "\n\n" + f.join("\n") : "";
}
function posCategorias(){
  const n = aplicarCatAuto();
  if (n) { marcarAlterado(); mensagem("aviso", n + " linha(s) receberam a categoria automaticamente pela Denominação de objeto (selo AUTO). Confira e clique em ✓ Confirmar categoria."); }
  avisoObjetos();
  return n;
}
function confirmarAuto(){
  const idx = Array.from(new Set(Array.from(S.sel).filter(x => x.indexOf("#") < 0).map(Number))).filter(i => S.regs[i] && S.regs[i].catAuto);
  if (!idx.length) return;
  registrar("confirmar " + idx.length + " categoria(s) automática(s)");
  idx.forEach(i => S.regs[i].catAuto = false);
  marcarAlterado(); desenhar();
  mensagem("ok", idx.length + " categoria(s) automática(s) confirmada(s).");
}

/* =====================================================================
   LANÇAMENTOS ALTERADOS NO SAP
   Identificador estável da linha: CJI3 → Nº Doc · ME2L → Doc. compras + Item.
   Se uma linha já tratada volta com outro valor, o tratamento (mês, categoria,
   observação, divisão) é mantido, o valor é atualizado e a linha fica marcada
   como ALTERADA, guardando o valor anterior até o analista conferir.
   ===================================================================== */
const CAMPOS_SAP = ["Fonte","ClasseCusto","Empresa","Centro","Projeto","PEPSuperior","PEP","Objeto","TextoPartida","DocCompras","Item",
  "Material","TextoMaterial","UM","Quantidade","Valor","Periodo","Ano","DataDoc","DescClasseCusto","NumDoc","Fornecedor","DescFornecedor"];
function idLinha(r){
  if (r.prov) return "";
  if (r.NumDoc) return r.Fonte + "|N|" + normalizar(r.NumDoc);
  if (r.DocCompras) return r.Fonte + "|P|" + normalizar(r.DocCompras) + "|" + normalizar(r.Item);
  return "";
}
// várias extrações (da mais antiga para a mais recente): vale a versão mais recente de cada linha
function consolidar(listas){
  const porId = new Map(), porChave = new Map(), ordem = [];
  for (const l of listas) {
    const cont = {};
    l.regs.forEach(r => { const id = idLinha(r); if (id) cont[id] = (cont[id] || 0) + 1; });
    for (const r of l.regs) {
      r._arq = l.nome;
      const id = idLinha(r);
      if (id && cont[id] === 1) { r._id = id; if (!porId.has(id)) ordem.push("I" + id); porId.set(id, r); }
      else { r._id = ""; if (!porChave.has(r.Chave)) { porChave.set(r.Chave, r); ordem.push("C" + r.Chave); } }
    }
  }
  return ordem.map(k => k[0] === "C" ? porChave.get(k.slice(1)) : porId.get(k.slice(1)));
}
function notaAlteracao(r){
  if (!r.alterada) return "";
  return "R$ " + fmtValor(r.valorAnt) + " → R$ " + fmtValor(r.Valor) + (r.altArq ? " · " + r.altArq : "") + (r.altData ? " · " + r.altData : "") +
    (r.divAjustada ? " · divisão ajustada proporcionalmente" : "") + (r.divRevisar ? " · revise a divisão" : "");
}
// junta as extrações com o que já está tratado (base)
function mesclar(base, linhas, marcarNova){
  const porChave = new Map(base.map(r => [r.Chave, r]));
  const contId = {};
  base.forEach(r => { const id = idLinha(r); if (id) contId[id] = (contId[id] || 0) + 1; });
  const porId = new Map();
  base.forEach(r => { const id = idLinha(r); if (id && contId[id] === 1) porId.set(id, r); });
  const usados = new Set(), novas = [], alteradas = [];
  for (const L of linhas) {
    const A = porChave.get(L.Chave);
    if (A) { usados.add(A); continue; }
    const B = L._id ? porId.get(L._id) : null;
    if (B && !usados.has(B)) {
      usados.add(B);
      if (aplicarAlteracao(B, L)) alteradas.push(B);
      porChave.set(L.Chave, B);
      continue;
    }
    if (marcarNova) L.nova = true;
    novas.push(L); porChave.set(L.Chave, L);
  }
  return { novas, alteradas };
}
function aplicarAlteracao(A, L){
  const antes = Number(A.Valor) || 0, depois = Number(L.Valor) || 0;
  CAMPOS_SAP.forEach(c => A[c] = L[c]);
  A.Chave = L.Chave; A.busca = L.busca;
  if (Math.abs(antes - depois) <= 0.005) return false;     // mudou só texto/data: atualiza sem marcar
  if (A.valorAnt === undefined || A.valorAnt === "" || A.valorAnt === null) A.valorAnt = antes;   // valor da época do tratamento
  A.alterada = true; A.altArq = L._arq || ""; A.altData = new Date().toLocaleDateString("pt-BR");
  if (A.div && A.div.length) {
    if (antes) {
      let soma = 0;
      A.div.forEach((p, i) => {
        if (i < A.div.length - 1) { p.valor = r2(p.valor * depois / antes); soma += p.valor; }
        else p.valor = r2(depois - soma);
      });
      A.divAjustada = true;
    } else A.divRevisar = true;
  }
  if (Math.abs(Number(A.valorAnt) - depois) <= 0.005) {      // voltou ao valor que foi tratado
    A.alterada = false; A.valorAnt = ""; A.altNota = ""; A.divAjustada = false;
    return false;
  }
  A.altNota = notaAlteracao(A);
  return true;
}
function conferirAlteradas(){
  const idx = Array.from(new Set(Array.from(S.sel).map(x => +x.split("#")[0]))).filter(i => S.regs[i] && S.regs[i].alterada);
  if (!idx.length) return;
  registrar("conferir " + idx.length + " alteração(ões)");
  idx.forEach(i => { const r = S.regs[i]; r.alterada = false; r.valorAnt = ""; r.altNota = ""; r.divAjustada = false; r.divRevisar = false; });
  marcarAlterado(); desenhar();
  mensagem("ok", idx.length + " alteração(ões) conferida(s). O valor anterior deixa de aparecer.");
}
const docDe = r => r.NumDoc || ((r.DocCompras || "") + (r.Item ? " / " + r.Item : ""));
let ALT_DEPOIS = null;
function alertarAlteracoes(novasAgora, motivo, depois){
  // teste 04/12 (item 11): linha alterada que está FORA DA APURAÇÃO (ME2L, FORA DA APURAÇÃO, ESTOQUE, LIXO)
  // não abre a janela; aparece só num aviso discreto. A janela fica para as que entram no Total.
  const todas = S.regs.filter(r => r.alterada);
  const lista = todas.filter(r => !linhaForaDaApuracao(r));
  const nFora = todas.length - lista.length;
  if (nFora) mensagem("aviso", nFora + (nFora === 1 ? " lançamento fora da apuração mudou" : " lançamentos fora da apuração mudaram") + " de valor no SAP (não muda o Total). Para ver: Filtros › Alteradas.");
  if (novasAgora) novasAgora = novasAgora.filter(r => r && !linhaForaDaApuracao(r));
  if (!lista.length) { if (depois) depois(); return; }
  ALT_DEPOIS = depois || null;
  if ($("dlgAlt").open) $("dlgAlt").close();
  const n = lista.length, nAgora = novasAgora ? novasAgora.length : 0;
  $("altTexto").innerHTML = (motivo === "extracao" && nAgora
      ? "A extração nova trouxe <b>" + nAgora + (nAgora === 1 ? " lançamento" : " lançamentos") + " que já estavam tratados e mudaram de valor no SAP</b>. "
      : "Esta obra tem <b>" + n + (n === 1 ? " lançamento alterado" : " lançamentos alterados") + " no SAP</b> ainda não conferido(s). ") +
    "O mês, a categoria e a observação foram <b>mantidos</b>; o valor foi atualizado para o novo. Linhas divididas tiveram as partes ajustadas na mesma proporção. Confira e, se estiver tudo certo, selecione e clique em <b>✓ Conferir alteração</b>.";
  let tA = 0, tD = 0;
  $("altCorpo").innerHTML = lista.map(r => {
    const dif = (Number(r.Valor) || 0) - (Number(r.valorAnt) || 0); tA += Number(r.valorAnt) || 0; tD += Number(r.Valor) || 0;
    const mes = r.div ? r.div.map(p => p.mes || "—").join(", ") : r.mes || "—";
    const cat = r.div ? r.div.map(p => p.cat || "—").join(", ") : r.cat || "—";
    return "<tr><td>" + esc(docDe(r)) + '</td><td class="txt" style="max-width:200px">' + esc(r.TextoPartida || r.TextoMaterial) + "</td><td>" + esc(mes) + '</td><td class="txt" style="max-width:180px">' + esc(cat) +
      '</td><td class="num">' + fmtValor(r.valorAnt) + '</td><td class="num"><b>' + fmtValor(r.Valor) + '</b></td><td class="num ' + (dif < 0 ? "neg" : "pos") + '">' + (dif > 0 ? "+" : "") + fmtValor(dif) + "</td><td>" +
      (r.divAjustada ? "divisão ajustada (" + r.div.length + " partes)" : r.divRevisar ? "revise a divisão" : "") + "</td></tr>";
  }).join("");
  const dt = tD - tA;
  $("altTotal").textContent = "Antes R$ " + fmtValor(tA) + " · agora R$ " + fmtValor(tD) + " · diferença " + (dt > 0 ? "+" : "") + "R$ " + fmtValor(dt);
  $("dlgAlt").showModal();
}
function verAlteradas(){
  $("dlgAlt").close(); ALT_DEPOIS = null;
  const r = S.regs.find(x => x.alterada && !linhaForaDaApuracao(x)) || S.regs.find(x => x.alterada);
  if (r && !S.regs.some(x => x.alterada && !linhaForaDaApuracao(x) && x.Fonte === S.secao)) S.secao = r.Fonte;
  S.busca = ""; $("busca").value = ""; S.revisar = null;
  S.filtros = new Set(["alt"]); S.pagina = 0; S.sel.clear();
  abrirVista("apuracao");
}

/* =====================================================================
   CADASTRO DAS BASES (BD_Categorias e De_Para) — grava direto no Excel
   da pasta Categorias, acrescentando linhas no fim da tabela e mantendo
   o resto do arquivo (formatação, outras abas) como estava.
   ===================================================================== */
S.arqBases = { depara: null, cats: null, tipos: null, etiq: null };      // arquivos lidos na pasta Categorias
S.assBases = "";                                // assinatura (nome|tamanho|data) para saber se mudaram
S.semCadastro = new Map();                      // projetos do SAP sem cadastro no De-Para

function registrarSemCadastro(lista){
  (lista || []).forEach(p => { if (p && !mapaProjetos()[normalizar(p)]) S.semCadastro.set(normalizar(p), p); });
  // tira os que já foram cadastrados
  const m = mapaProjetos();
  Array.from(S.semCadastro.keys()).forEach(k => { if (m[k]) S.semCadastro.delete(k); });
  atualizarBotaoDP();
}
function atualizarBotaoDP(){
  const n = S.semCadastro.size;
  $("btnDP").innerHTML = "De-Para" + (n ? ' <span class="alerta-n">' + n + "</span>" : "");
  $("btnDP").title = n ? n + " projeto(s) do SAP sem cadastro no De-Para" : "Cadastrar nomes no De-Para";
}

// ---------- gravação no .xlsx ----------
function pastaDe(caminho){ return caminho.split("/").slice(0, -1).join("/"); }
// Reescreve as linhas de dados da tabela de um Excel (BD_Categorias, De_Para, tipo_categoria).
// achar(nomesNormalizados) diz qual linha é o cabeçalho; cabNovo cria o cabeçalho se o arquivo estiver vazio;
// transformar(linhasAtuais, colunas) devolve as linhas que devem ficar (objetos com as chaves = cabeçalho normalizado).
// Mantém: linhas acima do cabeçalho, o próprio cabeçalho, as outras abas, a formatação da tabela e o estilo das colunas.
async function reescreverTabelaXlsx(handle, achar, cabNovo, transformar, colsNovas){
  const f = await handle.getFile(), buf = await f.arrayBuffer();
  const zip = await abrirZip(buf), pasta = await abrirXlsx(buf);
  let alvo = null, criarCab = false;
  for (const aba of pasta.abas) {
    const linhas = await pasta.lerAba(aba);
    for (let i = 0; i < Math.min(linhas.length, 40); i++) {
      const l = linhas[i]; if (!l) continue;
      if (achar(l.map(normalizar))) { alvo = { aba, linhas, cab: i }; break; }
    }
    if (alvo) break;
  }
  if (!alvo) {
    const aba = pasta.abas[0], linhas = await pasta.lerAba(aba);
    const temDados = linhas.some(l => l && l.some(v => v != null && String(v).trim() !== ""));
    if (!cabNovo || temDados) throw new Error("cabeçalho esperado não encontrado em " + f.name);
    alvo = { aba, linhas: [cabNovo], cab: 0 }; criarCab = true;
  }
  const cols = [];
  alvo.linhas[alvo.cab].forEach((v, j) => { if (v != null && String(v).trim() !== "") cols.push({ j, nome: String(v), k: normalizar(v) }); });
  const jSet = new Set(cols.map(c => c.j));
  // colunas que ainda não existem no arquivo: entram depois da última (cabeçalho e tabela do Excel são estendidos)
  const criadas = [];
  for (const nome of (colsNovas || [])) {
    if (cols.some(c => c.k === normalizar(nome))) continue;
    const j = Math.max.apply(null, cols.map(c => c.j)) + 1;
    const c = { j, nome, k: normalizar(nome) }; cols.push(c); criadas.push(c);
  }
  const atuais = [];
  for (let i = alvo.cab + 1; i < alvo.linhas.length; i++) {
    const l = alvo.linhas[i];
    if (!l || !l.some(v => v != null && String(v).trim() !== "")) continue;
    l.forEach((v, j) => { if (v != null && String(v).trim() !== "" && !jSet.has(j)) throw new Error("há dados fora das colunas da tabela em " + f.name + " (linha " + (i + 1) + "). Abra o arquivo e confira."); });
    const o = {}; cols.forEach(c => o[c.k] = l[c.j] == null ? "" : l[c.j]);
    atuais.push(o);
  }
  const novas = transformar(atuais, cols);
  const cabR = alvo.cab + 1;                        // linha do cabeçalho (1, 2, ...)
  let folha = await zip.texto(alvo.aba.caminho);
  // estilo de cada coluna, pego da 1ª linha de dados
  const estilo = {};
  const prim = folha.match(new RegExp('<row\\b[^>]*\\br="' + (cabR + 1) + '"[^>]*>([\\s\\S]*?)</row>'));
  if (prim) for (const c of prim[1].matchAll(/<c\b([^>]*)>/g)) {
    const r = c[1].match(/\br="([A-Z]+)\d+"/), st = c[1].match(/\bs="(\d+)"/);
    if (r && st) estilo[r[1]] = st[1];
  }
  criadas.forEach(c => { const ant = letraColuna(c.j - 1); if (estilo[ant]) estilo[letraColuna(c.j)] = estilo[ant]; });
  if (criadas.length && !criarCab) {
    folha = folha.replace(new RegExp('(<row\\b[^>]*\\br="' + cabR + '"[^>]*>)([\\s\\S]*?)(</row>)'), (t, a, meio, z) => {
      const ult = [...meio.matchAll(/<c\b[^>]*\bs="(\d+)"/g)].pop();
      const st = ult ? ' s="' + ult[1] + '"' : "";
      return a.replace(/\sspans="[^"]*"/, "") + meio + criadas.map(c => '<c r="' + letraColuna(c.j) + cabR + '"' + st + ' t="inlineStr"><is><t xml:space="preserve">' + xmlEsc(c.nome) + "</t></is></c>").join("") + z;
    });
  }
  // tira as linhas de dados antigas (e, num arquivo vazio, qualquer linha)
  folha = folha.replace(/<row\b[^>]*\br="(\d+)"[^>]*?(\/>|>[\s\S]*?<\/row>)/g, (t, r) => (criarCab || +r > cabR) ? "" : t);
  const cel = (L, rn, v) => {
    if (v === "" || v == null) return "";
    const s = estilo[L] ? ' s="' + estilo[L] + '"' : "";
    if (typeof v === "number") return '<c r="' + L + rn + '"' + s + "><v>" + v + "</v></c>";
    if (v instanceof Date) v = isoParaBR(iso(v));
    return '<c r="' + L + rn + '"' + s + ' t="inlineStr"><is><t xml:space="preserve">' + xmlEsc(String(v)) + "</t></is></c>";
  };
  let xmlLinhas = criarCab ? '<row r="1">' + cols.map(c => cel(letraColuna(c.j), 1, c.nome)).join("") + "</row>" : "";
  novas.forEach((o, k) => {
    const rn = cabR + 1 + k;
    xmlLinhas += '<row r="' + rn + '">' + cols.map(c => cel(letraColuna(c.j), rn, o[c.k])).join("") + "</row>";
  });
  if (/<sheetData\s*\/>/.test(folha)) folha = folha.replace(/<sheetData\s*\/>/, "<sheetData>" + xmlLinhas + "</sheetData>");
  else folha = folha.replace("</sheetData>", xmlLinhas + "</sheetData>");
  const fim = cabR + Math.max(novas.length, 1);
  const ultCol = letraColuna(Math.max.apply(null, cols.map(c => c.j)));
  if (/<dimension\b[^>]*\/>/.test(folha)) folha = folha.replace(/<dimension\b[^>]*\/>/, '<dimension ref="A1:' + ultCol + fim + '"/>');
  folha = folha.replace(/(<autoFilter\b[^>]*\bref="[A-Z]+\d+:[A-Z]+)(\d+)"/, (t, a) => a + fim + '"');
  const alterados = {}; alterados[alvo.aba.caminho] = folha;
  // tabela do Excel ligada à aba
  const relsCam = pastaDe(alvo.aba.caminho) + "/_rels/" + alvo.aba.caminho.split("/").pop() + ".rels";
  const relsTxt = await zip.texto(relsCam);
  if (relsTxt) for (const r of tags(xml(relsTxt), "Relationship")) {
    if (!/\/table$/.test(r.getAttribute("Type") || "")) continue;
    const cam = resolverCaminho(alvo.aba.caminho, r.getAttribute("Target"));
    const t = await zip.texto(cam);
    if (t) {
      let tt = t.replace(/(\bref="[A-Z]+\d+:)([A-Z]+)(\d+)"/g, (x, a, col) => a + (criadas.length ? ultCol : col) + fim + '"');
      if (criadas.length) {
        let id = Math.max(0, ...[...tt.matchAll(/<tableColumn\b[^>]*\bid="(\d+)"/g)].map(m => +m[1]));
        const novasTc = criadas.map(c => '<tableColumn id="' + (++id) + '" name="' + xmlEsc(c.nome) + '"/>').join("");
        tt = tt.replace(/<tableColumns\b([^>]*)\bcount="(\d+)"/, (x, a, n) => "<tableColumns" + a + 'count="' + (+n + criadas.length) + '"').replace("</tableColumns>", novasTc + "</tableColumns>");
      }
      alterados[cam] = tt;
    }
  }
  // cálculo em cadeia (calcChain) é recriado pelo Excel; tirá-lo evita aviso de reparo
  const ignorar = new Set();
  const calc = zip.nomes.find(n => /^xl\/calcchain\.xml$/i.test(n.replace(/^\/+/, "")));
  if (calc) {
    ignorar.add(calc);
    const ct = await zip.texto("[Content_Types].xml");
    if (ct) alterados["[Content_Types].xml"] = ct.replace(/<Override[^>]*calcChain[^>]*\/>/i, "");
    const wr = await zip.texto("xl/_rels/workbook.xml.rels");
    if (wr) alterados["xl/_rels/workbook.xml.rels"] = wr.replace(/<Relationship[^>]*calcChain[^>]*\/>/i, "");
  }
  const arquivos = [];
  for (const nome of zip.nomes) {
    if (ignorar.has(nome)) continue;
    const chave = nome.replace(/^\/+/, "");
    arquivos.push([nome, alterados[chave] != null ? alterados[chave] : await zip.bytes(nome)]);
  }
  const blob = await criarZip(arquivos);
  const w = await handle.createWritable();
  await w.write(blob); await w.close();
  return novas.length;
}
// acrescenta linhas no fim da tabela
async function anexarLinhasXlsx(handle, cabecalhos, novas){
  await reescreverTabelaXlsx(handle, nomes => cabecalhos.every(c => nomes.indexOf(c) >= 0), null, d => d.concat(novas));
  return novas.length;
}
async function liberarGravacaoBases(){
  if (!PASTAS.bases) throw new Error("a pasta Categorias não está conectada");
  const p = await permissao(PASTAS.bases, "readwrite", true);
  if (p !== "granted") throw new Error("a pasta Categorias não foi liberada para gravação (clique em Permitir / Editar arquivos)");
}
function erroGravacao(e, nome){
  const txt = String(e && (e.name + " " + e.message));
  return /NoModification|InvalidState|lock|in use/i.test(txt) ? nome + " está aberto no Excel. Feche o arquivo e tente de novo." : e.message;
}

// ---------- tipos de categoria (tipo_categoria.xlsx, na pasta Categorias) ----------
const ACHAR_TIPOS = nomes => nomes.some(n => /TIPO/.test(n)) && nomes.some(n => /CATEGORIA/.test(n));
const CAB_TIPOS = ["TIPO", "CATEGORIA FINAL", "OBRA"];
function chavesTipos(cols){
  return {
    kT: (cols.find(c => /TIPO/.test(c.k)) || {}).k,
    kC: (cols.find(c => /CATEGORIA/.test(c.k)) || {}).k,
    kO: (cols.find(c => c.k === "OBRA") || {}).k || null
  };
}
async function lerTipos(f){
  const pasta = await abrirXlsx(await f.arrayBuffer());
  for (const aba of pasta.abas) {
    const linhas = await pasta.lerAba(aba);
    for (let i = 0; i < Math.min(linhas.length, 40); i++) {
      const l = linhas[i]; if (!l) continue;
      const nomes = l.map(normalizar);
      if (!ACHAR_TIPOS(nomes)) continue;
      const jT = nomes.findIndex(n => /TIPO/.test(n)), jC = nomes.findIndex(n => /CATEGORIA/.test(n)), jO = nomes.indexOf("OBRA");
      const out = [];
      for (let k = i + 1; k < linhas.length; k++) {
        const r = linhas[k]; if (!r) continue;
        const t = String(r[jT] == null ? "" : r[jT]).trim(), c = String(r[jC] == null ? "" : r[jC]).trim();
        // linha só com o TIPO (sem categoria) = tipo cadastrado que ainda não tem categoria
        if (t) out.push({ tipo: t, cat: c, obra: jO >= 0 ? String(r[jO] == null ? "" : r[jO]).trim() : "" });
      }
      return out;
    }
  }
  return [];   // arquivo ainda vazio: o cabeçalho é criado na primeira gravação
}
// tipo de uma categoria: primeiro o específico da obra, senão o que vale para todas as obras
// índice categoria → tipo, refeito só quando a lista de tipos é trocada (S.bases.tipos é sempre substituída, nunca alterada aos poucos).
// Antes cada consulta percorria a lista inteira normalizando textos: no Resumo de obra grande isso travava o navegador.
let TIPO_IDX = null, TIPO_IDX_DE = null, TIPO_CACHE = new Map();
function tipoDe(cat, obra){
  if (!cat) return "";
  if (TIPO_IDX_DE !== S.bases.tipos) {
    TIPO_IDX = new Map(); TIPO_CACHE = new Map(); TIPO_IDX_DE = S.bases.tipos;
    for (const t of S.bases.tipos || []) {
      const c = normalizar(t.cat), e = TIPO_IDX.get(c) || { porObra: new Map(), geral: "" };
      if (t.obra) { const o = normalizar(t.obra); if (!e.porObra.has(o)) e.porObra.set(o, t.tipo); }
      else if (!e.geral) e.geral = t.tipo;
      TIPO_IDX.set(c, e);
    }
  }
  const k = cat + "\u0001" + (obra || "");
  let r = TIPO_CACHE.get(k);
  if (r === undefined) {
    const e = TIPO_IDX.get(normalizar(cat));
    r = e ? (e.porObra.get(normalizar(obra || "")) || e.geral) : "";
    TIPO_CACHE.set(k, r);
  }
  return r;
}
function listaTipos(){
  const s = new Map();
  (S.bases.tipos || []).forEach(t => { const k = normalizar(t.tipo); if (!s.has(k)) s.set(k, t.tipo); });
  return Array.from(s.values()).sort((a, b) => a.localeCompare(b, "pt-BR"));
}
// tipos como ficarão depois de salvar (inclui os novos, tira os marcados para remover)
let TIPOS_NOVOS = [], TIPOS_REM = new Set();
function listaTiposAtual(){
  const m = new Map();
  listaTipos().forEach(t => { if (!TIPOS_REM.has(normalizar(t))) m.set(normalizar(t), t); });
  TIPOS_NOVOS.forEach(t => m.set(normalizar(t), t));
  return Array.from(m.values()).sort((a, b) => a.localeCompare(b, "pt-BR"));
}
const usoTipo = t => (S.bases.tipos || []).filter(x => x.cat && normalizar(x.tipo) === normalizar(t)).length;
function desenharTipos(){
  const semArq = !S.arqBases.tipos && !S.arqBases.cats;
  const existentes = listaTipos();
  $("tiposN").textContent = listaTiposAtual().length;
  let h = existentes.map(t => {
    const rem = TIPOS_REM.has(normalizar(t)), n = usoTipo(t);
    return '<span class="tipo-chip' + (rem ? " rem" : "") + '" title="' + n + ' categoria(s) com este tipo">' + esc(t) + ' <small>' + n + "</small>" +
      (semArq ? "" : rem ? '<button class="tipo-chip__b" data-tvolta="' + esc(t) + '" title="Manter este tipo">↺</button>' : '<button class="tipo-chip__b" data-trem="' + esc(t) + '" title="Remover este tipo">✕</button>') + "</span>";
  }).join("");
  h += TIPOS_NOVOS.map((t, i) => '<span class="tipo-chip novo">' + esc(t) + ' <small>novo</small><button class="tipo-chip__b" data-tcancel="' + i + '" title="Desistir deste tipo">✕</button></span>').join("");
  $("tiposLista").innerHTML = h || '<span class="muted">Nenhum tipo cadastrado ainda.</span>';
  $("tipoNovo").disabled = !S.arqBases.tipos; $("tipoAdd").disabled = !S.arqBases.tipos;
  $("dlTipos").innerHTML = listaTiposAtual().map(t => '<option value="' + esc(t) + '">').join("");
}
function adicionarTipo(){
  const t = $("tipoNovo").value.trim();
  if (!t) return;
  const k = normalizar(t);
  if (TIPOS_REM.has(k)) TIPOS_REM.delete(k);
  else if (listaTipos().some(x => normalizar(x) === k) || TIPOS_NOVOS.some(x => normalizar(x) === k)) { mensagem("aviso", "O tipo " + t + " já existe."); return; }
  else TIPOS_NOVOS.push(t);
  $("tipoNovo").value = "";
  desenharTipos(); previaCategorias();
}

// ---------- janela: Categorias e tipos ----------
let CAT_EXIST = [], CAT_CAIXAS = [{ c: "", t: "" }], CAT_ARQ = [], CAT_PREVIA = [];
// nome que aparece na tela (coluna NomeApresentação do De-Para); a obra continua identificada pela Conexão BI
function apresentacao(obra){
  const n = normalizar(obra), nomes = [];
  (S.bases.depara || []).forEach(([o, , a]) => { if (normalizar(o) === n && a && nomes.indexOf(a) < 0) nomes.push(a); });
  return nomes.length ? nomes.join(" / ") : obra;
}
function nomeObraNaBase(obra){
  const n = normalizar(obra);
  const ex = S.bases.cats.find(([, o]) => normalizar(o) === n);
  return ex ? ex[1] : obra;
}
/* ---------- etiquetas (Obra / Outros) ---------- */
async function lerEtiquetas(f){
  const pasta = await abrirXlsx(await f.arrayBuffer());
  for (const aba of pasta.abas) {
    const L = await pasta.lerAba(aba);
    for (let i = 0; i < Math.min(L.length, 20); i++) {
      const n = Array.from(L[i] || [], normalizar), jE = n.indexOf("ETIQUETA"), jG = n.findIndex(x => /GERENCIAL/.test(x));
      if (jE < 0) continue;
      const out = [];
      for (let k = i + 1; k < L.length; k++) {
        const l = L[k]; if (!l || l[jE] == null || !String(l[jE]).trim()) continue;
        const nome = String(l[jE]).replace(/\s+/g, " ").trim().toUpperCase();
        if (out.some(e => normalizar(e.nome) === normalizar(nome))) continue;
        out.push({ nome, entra: normalizar(nome) === "OBRA" ? true : jG >= 0 ? /^(SIM|S|X|1|TRUE|VERDADEIRO)$/.test(normalizar(l[jG])) : false });
      }
      if (!out.some(e => normalizar(e.nome) === "OBRA")) out.unshift({ nome: "OBRA", entra: true });
      return out;
    }
  }
  return [];
}
function etiqEntra(v){
  if (!v || normalizar(v) === "OBRA") return true;
  const e = listaEtiquetas().find(x => normalizar(x.nome) === normalizar(v));
  return e ? e.entra : false;
}
let ETQ = null;   // cópia em edição na janela Categorias
const etiqDialogo = () => (ETQ || listaEtiquetas()).filter(e => !e.remover);
function etiqMudou(){
  if (!ETQ) return false;
  const a = JSON.stringify(listaEtiquetas().map(e => [e.nome, !!e.entra]));
  const b = JSON.stringify(ETQ.filter(e => !e.remover).map(e => [e.nome, !!e.entra]));
  return a !== b;
}
function usoEtiqueta(nome){
  const c = S.regs.reduce((n, r) => n + (r.div ? r.div.filter(p => p.oo === nome).length : (r.oo === nome ? 1 : 0)), 0);
  const b = S.bases.cats.filter(x => x[2] === nome).length;
  return { linhas: c, cats: b };
}
function desenharEtiquetas(){
  $("etqLista").innerHTML = ETQ.map((e, i) => {
    const obra = normalizar(e.nome) === "OBRA", u = usoEtiqueta(e.nome);
    return '<span class="etq-chip' + (e.remover ? " rem" : e.novo ? " novo" : "") + (e.entra ? "" : " fora") + '" title="' + u.linhas + " linha(s) nesta apuração · " + u.cats + ' categoria(s) com esta etiqueta como padrão">' +
      "<b>" + esc(e.nome) + "</b>" +
      '<label class="etq-chip__g"><input type="checkbox" data-eg="' + i + '"' + (e.entra ? " checked" : "") + (obra || e.remover ? " disabled" : "") + "> entra no Gerencial</label>" +
      (obra ? "<small>padrão</small>" : e.remover ? '<button class="tipo-chip__b" data-ev="' + i + '" title="Manter">↺</button>' : '<button class="tipo-chip__b" data-er="' + i + '" title="Remover esta etiqueta">✕</button>') + "</span>";
  }).join("");
}
function adicionarEtiqueta(){
  const nome = $("etqNova").value.replace(/\s+/g, " ").trim().toUpperCase();
  if (!nome) return;
  const ja = ETQ.find(e => normalizar(e.nome) === normalizar(nome));
  if (ja) { if (ja.remover) ja.remover = false; else { mensagem("aviso", "A etiqueta " + nome + " já existe."); return; } }
  else ETQ.push({ nome, entra: $("etqNovaG").checked, novo: true });
  $("etqNova").value = ""; $("etqNovaG").checked = false;
  desenharEtiquetas(); desenharCatExist(); desenharCaixasCat(); previaCategorias();
}
// grava o Etiquetas.xlsx (cria o arquivo na pasta Categorias se ainda não existir)
async function salvarEtiquetas(){
  if (soVer()) return;
  const lista = ETQ.filter(e => !e.remover);
  const linhas = lista.map(e => [e.nome, e.entra ? "Sim" : "Não"]);
  const blob = await criarZip(xlsxSimples("Etiquetas", ["ETIQUETA", "ENTRA NO GERENCIAL"], linhas, [30, 22]));
  const fh = S.arqBases.etiq ? await PASTAS.bases.getFileHandle(S.arqBases.etiq.name) : await PASTAS.bases.getFileHandle("Etiquetas.xlsx", { create: true });
  const w = await fh.createWritable(); await w.write(blob); await w.close();
}
// planilha simples (uma aba, uma tabela) para as bases criadas pela ferramenta
function xlsxSimples(nomeTab, cab, linhas, larguras){
  const ult = letraColuna(cab.length - 1), nLin = linhas.length + 1;
  const txt = (ref, s, v) => '<c r="' + ref + '" s="' + s + '" t="inlineStr"><is><t xml:space="preserve">' + xmlEsc(v) + "</t></is></c>";
  const folha = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<dimension ref="A1:' + ult + nLin + '"/><sheetViews><sheetView workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>' +
    cab.map((c, j) => '<col min="' + (j + 1) + '" max="' + (j + 1) + '" width="' + ((larguras || [])[j] || 20) + '" customWidth="1"/>').join("") + "</cols><sheetData>" +
    '<row r="1">' + cab.map((c, j) => txt(letraColuna(j) + "1", 2, c)).join("") + "</row>" +
    linhas.map((l, k) => '<row r="' + (k + 2) + '">' + l.map((v, j) => txt(letraColuna(j) + (k + 2), 1, v)).join("") + "</row>").join("") +
    '</sheetData><tableParts count="1"><tablePart r:id="rId1"/></tableParts></worksheet>';
  const tabela = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<table xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" id="1" name="' + nomeTab + '" displayName="' + nomeTab + '" ref="A1:' + ult + nLin + '" totalsRowShown="0">' +
    '<autoFilter ref="A1:' + ult + nLin + '"/><tableColumns count="' + cab.length + '">' + cab.map((c, j) => '<tableColumn id="' + (j + 1) + '" name="' + xmlEsc(c) + '"/>').join("") +
    '</tableColumns><tableStyleInfo name="TableStyleLight9" showFirstColumn="0" showLastColumn="0" showRowStripes="1" showColumnStripes="0"/></table>';
  const estilos = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
    '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
    '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
    '<xf numFmtId="49" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  const base = montarArquivosXlsx([]).filter(([n]) => /Content_Types|_rels\/\.rels|workbook\.xml(\.rels)?$|sheet1\.xml\.rels/.test(n))
    .map(([n, c]) => [n, n === "xl/workbook.xml" ? c.replace('name="Apuracao"', 'name="' + nomeTab + '"') : c]);
  return base.concat([["xl/styles.xml", estilos], ["xl/worksheets/sheet1.xml", folha], ["xl/tables/table1.xml", tabela]]);
}
function abrirCategorias(){
  if (!S.arqBases.cats) { mensagem("erro", "O BD_Categorias não foi encontrado na pasta Categorias. Conecte a pasta na tela inicial."); return; }
  const obras = obrasDisponiveis();
  $("catObra").innerHTML = obras.map(o => '<option value="' + esc(o) + '"' + (normalizar(o) === normalizar(S.obra) ? " selected" : "") + ">" + esc(apresentacao(o)) + "</option>").join("");
  $("dlTipos").innerHTML = listaTipos().map(t => '<option value="' + esc(t) + '">').join("");
  $("dlGrupos").innerHTML = listaGrupos().map(g => '<option value="' + esc(g) + '">').join("");
  $("catAvisoTipo").textContent = S.arqBases.tipos ? "" : "Para definir tipos, coloque o arquivo tipo_categoria.xlsx na pasta Categorias e clique em ↻ Atualizar.";
  CAT_ARQ = []; CAT_CAIXAS = [{ c: "", t: "" }]; TIPOS_NOVOS = []; TIPOS_REM = new Set(); $("tipoNovo").value = "";
  ETQ = listaEtiquetas().map(e => Object.assign({}, e));
  montarCatExist(); desenharTipos(); desenharEtiquetas(); desenharCatExist(); desenharCaixasCat(); previaCategorias(); atualizarGrupoLote();
  $("dlgCat").showModal();
}
// grupos da obra (coluna GRUPO do BD_Categorias) + os dois de sempre
function listaGrupos(){
  const s = new Set(["LOTEAMENTO", "CONTRAPARTIDA"]);
  S.bases.cats.forEach(x => { if (x[4]) s.add(String(x[4]).toUpperCase()); });
  if (typeof CAT_EXIST !== "undefined") CAT_EXIST.forEach(x => { if (x.g && x.g.trim()) s.add(x.g.trim().toUpperCase()); });
  return Array.from(s);
}
function montarCatExist(){
  const o = $("catObra").value;
  CAT_EXIST = S.bases.cats.filter(([, ob]) => normalizar(ob) === normalizar(o))
    .map(([c, ob, oo, , gr]) => ({ c, o: ob, tipoOrig: tipoDe(c, ob), tipo: tipoDe(c, ob), ooOrig: oo || "", oo: oo || "", gOrig: gr || "", g: gr || "", remover: false }))
    .sort((a, b) => a.c.localeCompare(b.c, "pt-BR"));
}
function usoCategoria(c){ return S.regs.reduce((n, r) => n + (r.div ? r.div.filter(p => p.cat === c).length : (r.cat === c ? 1 : 0)), 0); }
function desenharCatExist(){
  const semArq = !S.arqBases.tipos && !S.arqBases.cats, obraAtual = normalizar($("catObra").value) === normalizar(S.obra);
  $("catExistN").textContent = CAT_EXIST.length;
  $("catExist").innerHTML = CAT_EXIST.length ? CAT_EXIST.map((x, i) => {
    const uso = obraAtual ? usoCategoria(x.c) : 0;
    return '<tr data-i="' + i + '" class="' + (x.remover ? "a-remover" : "") + '">' +
      '<td class="cat-nome">' + esc(x.c) + (uso ? ' <span class="muted">· usada em ' + uso + " linha(s)</span>" : "") + (x.remover ? ' <span class="sit-rem">será removida</span>' : "") + "</td>" +
      '<td><input class="campo' + (x.tipo && TIPOS_REM.has(normalizar(x.tipo)) ? " tipo-rem" : "") + '" data-k="tipo" list="dlTipos" value="' + esc(x.tipo) + '" placeholder="' + (semArq ? "sem arquivo de tipos" : "Escolha ou digite o tipo") + '"' + (semArq || x.remover ? " disabled" : "") + "></td>" +
      '<td><input class="campo" data-k="grupo" list="dlGrupos" value="' + esc(x.g) + '" placeholder="LOTEAMENTO, CONTRAPARTIDA…"' + (x.remover ? " disabled" : "") + "></td>" +
      '<td><select class="campo campo--oo' + (x.oo ? " outros" : "") + '" data-k="oo"' + (x.remover ? " disabled" : "") + ">" + opcoesEtiq(x.oo, etiqDialogo()) + "</select></td>" +
      "<td>" + (x.remover ? '<button class="btn btn--sec btn--peq" data-volta="' + i + '">Manter</button>' : '<button class="btn btn--sec btn--peq btn--rem" data-rem="' + i + '" title="Remover esta categoria do BD_Categorias">Remover</button>') + "</td></tr>";
  }).join("") : '<tr><td class="muted" colspan="5">Nenhuma categoria cadastrada ainda para esta obra.</td></tr>';
}
function desenharCaixasCat(){
  const semArq = !S.arqBases.tipos && !S.arqBases.cats;
  $("catCaixas").innerHTML = CAT_CAIXAS.map((v, i) =>
    '<div class="cat-caixa"><span class="cat-caixa__n">' + (i + 1) + "</span>" +
    '<input class="campo" data-i="' + i + '" data-k="c" value="' + esc(v.c) + '" placeholder="Nome da categoria (ex.: PAVIMENTAÇÃO - UNIQUE 2)">' +
    '<input class="campo cat-caixa__tipo" data-i="' + i + '" data-k="t" list="dlTipos" value="' + esc(v.t) + '" placeholder="Denominação final"' + (semArq ? " disabled" : "") + ">" +
    '<select class="campo campo--oo' + (v.oo ? " outros" : "") + '" data-i="' + i + '" data-k="oo" title="Etiqueta (Obra / Outros)">' + opcoesEtiq(v.oo, etiqDialogo()) + "</select>" +
    '<button class="btn btn--sec btn--x" data-rem="' + i + '" title="Remover esta caixa">✕</button></div>').join("");
}
function itensCategorias(){
  const obraSel = $("catObra").value;
  return CAT_CAIXAS.filter(x => x.c.trim()).map(x => [x.c.trim(), obraSel, x.t.trim(), x.oo || ""]).concat(CAT_ARQ);
}
function previaCategorias(){
  const existentes = new Set(S.bases.cats.map(([c, o]) => normalizar(c) + "|" + normalizar(o)));
  const vistos = new Set();
  CAT_PREVIA = itensCategorias().map(([c, o, t, oo]) => {
    const k = normalizar(c) + "|" + normalizar(o);
    const sit = existentes.has(k) ? "ja" : vistos.has(k) ? "rep" : "nova";
    vistos.add(k);
    return { c, o, t: t || "", oo: oo || "", sit };
  });
  const novas = CAT_PREVIA.filter(l => l.sit === "nova").length;
  const rem = CAT_EXIST.filter(x => x.remover).length;
  const mud = CAT_EXIST.filter(x => !x.remover && x.tipo.trim() !== x.tipoOrig).length;
  const mudOO = CAT_EXIST.filter(x => !x.remover && x.oo !== x.ooOrig).length;
  const mudG = CAT_EXIST.filter(x => !x.remover && x.g.trim().toUpperCase() !== x.gOrig.toUpperCase()).length;
  $("catPrevia").innerHTML = CAT_PREVIA.length ? '<table class="tab tab--mini"><thead><tr><th>Nova categoria</th><th>Tipo</th><th>Obra / Outros</th><th>Obra</th><th>Situação</th></tr></thead><tbody>' +
    CAT_PREVIA.map(l => "<tr><td>" + esc(l.c) + "</td><td>" + esc(l.t || "—") + "</td><td>" + (l.oo || "OBRA") + "</td><td>" + esc(l.o) + '</td><td class="sit-' + l.sit + '">' + (l.sit === "nova" ? "nova" : l.sit === "ja" ? "já existe (ignorada)" : "repetida (ignorada)") + "</td></tr>").join("") + "</tbody></table>" : "";
  const partes = [];
  if (novas) partes.push(novas + " nova(s)");
  if (rem) partes.push(rem + " para remover");
  if (mud) partes.push(mud + " tipo(s) alterado(s)");
  if (mudOO) partes.push(mudOO + " etiqueta(s) de categoria alterada(s)");
  if (mudG) partes.push(mudG + " grupo(s) alterado(s)");
  if (etiqMudou()) partes.push("lista de etiquetas alterada");
  if (TIPOS_NOVOS.length) partes.push(TIPOS_NOVOS.length + " tipo(s) novo(s)");
  if (TIPOS_REM.size) partes.push(TIPOS_REM.size + " tipo(s) para remover");
  $("catResumo").textContent = partes.join(" · ");
  $("catSalvar").disabled = !(novas || rem || mud || mudOO || mudG || etiqMudou() || TIPOS_NOVOS.length || TIPOS_REM.size);
}
async function lerArquivoCategorias(f){
  try {
    const pasta = await abrirXlsx(await f.arrayBuffer());
    const linhas = await pasta.lerAba(pasta.abas[0]);
    let jC = 0, jT = -1, jO = -1, jOO = -1, ini = 0;
    for (let i = 0; i < Math.min(linhas.length, 10); i++) {
      const l = linhas[i]; if (!l) continue;
      const nomes = l.map(normalizar), j = nomes.findIndex(n => /CATEGORIA/.test(n));
      if (j >= 0) { jC = j; jT = nomes.findIndex(n => /TIPO/.test(n)); jO = nomes.indexOf("OBRA"); jOO = nomes.findIndex(n => n.startsWith("OBRA /")); ini = i + 1; break; }
    }
    const obraSel = $("catObra").value;
    CAT_ARQ = [];
    for (let i = ini; i < linhas.length; i++) {
      const l = linhas[i]; if (!l) continue;
      const c = l[jC] == null ? "" : String(l[jC]).trim(); if (!c) continue;
      CAT_ARQ.push([c, jO >= 0 && l[jO] ? String(l[jO]).trim() : obraSel, jT >= 0 && l[jT] ? String(l[jT]).trim() : "", jOO >= 0 ? valEtiq(l[jOO]) : ""]);
    }
    if (!CAT_ARQ.length) mensagem("aviso", "Nenhuma categoria encontrada em " + f.name + ".");
    previaCategorias();
  } catch (e) { mensagem("erro", f.name + ": " + e.message); }
}
async function salvarCategorias(){
  if (soVer()) return;
  const novas = CAT_PREVIA.filter(l => l.sit === "nova");
  const remover = CAT_EXIST.filter(x => x.remover);
  const mudTipo = CAT_EXIST.filter(x => !x.remover && x.tipo.trim() !== x.tipoOrig);
  const mudOO = CAT_EXIST.filter(x => !x.remover && x.oo !== x.ooOrig);
  const mudG = CAT_EXIST.filter(x => !x.remover && x.g.trim().toUpperCase() !== x.gOrig.toUpperCase());
  const tiposNovos = novas.filter(l => l.t);
  const mudaTipos = TIPOS_NOVOS.length || TIPOS_REM.size;
  const mudaEtiq = etiqMudou();
  if (!novas.length && !remover.length && !mudTipo.length && !mudOO.length && !mudG.length && !mudaTipos && !mudaEtiq) return;
  if (mudaTipos && !S.arqBases.tipos) { mensagem("erro", "O tipo_categoria.xlsx não foi encontrado na pasta Categorias. Coloque o arquivo lá e clique em ↻ Atualizar."); return; }
  if (remover.length) {
    const usadas = remover.filter(x => normalizar(x.o) === normalizar(S.obra) && usoCategoria(x.c));
    let txt = "Remover " + remover.length + " categoria(s) do BD_Categorias?";
    if (usadas.length) txt += "\n\nAtenção: " + usadas.map(x => x.c + " (" + usoCategoria(x.c) + " linha(s))").join(", ") + " está(ão) em uso nesta apuração. As linhas continuam com o nome, mas a categoria deixa de aparecer nas listas.";
    if (!confirm(txt)) return;
  }
  const etqRem = ETQ ? ETQ.filter(e => e.remover) : [];
  if (etqRem.length) {
    const emUso = etqRem.map(e => [e.nome, usoEtiqueta(e.nome)]).filter(([, u]) => u.linhas || u.cats);
    let txt = "Remover " + etqRem.length + " etiqueta(s): " + etqRem.map(e => e.nome).join(", ") + "?";
    if (emUso.length) txt += "\n\nEm uso: " + emUso.map(([n, u]) => n + " (" + u.linhas + " linha(s), " + u.cats + " categoria(s))").join("; ") + ". Essas linhas e categorias continuam com o nome, que passa a aparecer como \"não cadastrada\" e NÃO entra no Gerencial.";
    if (!confirm(txt)) return;
  }
  if (TIPOS_REM.size) {
    const afetadas = (S.bases.tipos || []).filter(x => x.cat && TIPOS_REM.has(normalizar(x.tipo)));
    let txt = "Remover " + TIPOS_REM.size + " tipo(s) do tipo_categoria?";
    if (afetadas.length) txt += "\n\n" + afetadas.length + " categoria(s) ficam sem tipo: " + afetadas.slice(0, 8).map(x => x.cat).join(", ") + (afetadas.length > 8 ? "…" : "") + ". No Resumo elas aparecem em \"(sem tipo)\".";
    if (!confirm(txt)) return;
  }
  $("catSalvar").disabled = true;
  try {
    await liberarGravacaoBases();
    if (mudaEtiq) await salvarEtiquetas();
    if (novas.length || remover.length || mudOO.length || mudG.length || mudTipo.length || tiposNovos.length || (TIPOS_REM.size && S.bdTemTipo)) {
      const tipoK = new Map(mudTipo.map(x => [normalizar(x.c) + "|" + normalizar(x.o), x.tipo.trim()]));
      const remK = new Set(remover.map(x => normalizar(x.c) + "|" + normalizar(x.o)));
      const ooK = new Map(mudOO.map(x => [normalizar(x.c) + "|" + normalizar(x.o), x.oo]));
      const grK = new Map(mudG.map(x => [normalizar(x.c) + "|" + normalizar(x.o), x.g.trim().toUpperCase()]));
      const KOO = "OBRA / OUTROS";
      // a coluna OBRA / OUTROS é criada no BD_Categorias na primeira gravação; vazio = sem etiqueta
      await reescreverTabelaXlsx(S.arqBases.cats, nomes => nomes.indexOf("CATEGORIA FINAL") >= 0 && nomes.indexOf("OBRA") >= 0, null,
        d => d.filter(r => !remK.has(normalizar(r["CATEGORIA FINAL"]) + "|" + normalizar(r["OBRA"])))
              .map(r => { const k = normalizar(r["CATEGORIA FINAL"]) + "|" + normalizar(r["OBRA"]); if (ooK.has(k)) r[KOO] = ooK.get(k) || ""; if (grK.has(k)) r["GRUPO"] = grK.get(k); if (tipoK.has(k)) r["TIPO"] = tipoK.get(k); if (r["TIPO"] && TIPOS_REM.has(normalizar(r["TIPO"]))) r["TIPO"] = ""; return r; })
              .concat(novas.map(l => ({ "CATEGORIA FINAL": l.c.toUpperCase(), "OBRA": nomeObraNaBase(l.o), [KOO]: l.oo || "", "TIPO": l.t || "" }))), [KOO, "TIPO"].concat(grK.size ? ["GRUPO"] : []));
    }
    const mudancas = [];
    mudTipo.forEach(x => mudancas.push({ cat: x.c, obra: x.o, tipo: x.tipo.trim() }));
    tiposNovos.forEach(l => mudancas.push({ cat: l.c.toUpperCase(), obra: nomeObraNaBase(l.o), tipo: l.t }));
    remover.forEach(x => mudancas.push({ cat: x.c, obra: x.o, tipo: "", soComObra: true }));
    mudancas.forEach(m => { if (m.tipo && TIPOS_REM.has(normalizar(m.tipo))) m.tipo = ""; });
    if (S.arqBases.tipos && (mudancas.length || mudaTipos) && !S.bdTemTipo) {
      const tRem = TIPOS_REM, tNovos = TIPOS_NOVOS.slice();
      await reescreverTabelaXlsx(S.arqBases.tipos, ACHAR_TIPOS, CAB_TIPOS, (d, cols) => {
        const { kT, kC, kO } = chavesTipos(cols);
        let out = d.filter(r => !tRem.has(normalizar(r[kT])));
        // tipo novo: guardado numa linha só com o TIPO até ganhar categorias
        tNovos.forEach(t => {
          if (out.some(r => normalizar(r[kT]) === normalizar(t))) return;
          const nr = {}; cols.forEach(c => nr[c.k] = ""); nr[kT] = t; out.push(nr);
        });
        for (const m of mudancas) {
          if (m.soComObra && !kO) continue;   // sem coluna OBRA o tipo vale para todas as obras: não apaga
          const bate = r => normalizar(r[kC]) === normalizar(m.cat) && (!kO || normalizar(r[kO]) === normalizar(m.obra));
          out = out.filter(r => !bate(r));
          if (m.tipo) {
            // usa a linha "só tipo" (se houver) em vez de criar outra
            const vazia = out.find(r => normalizar(r[kT]) === normalizar(m.tipo) && !String(r[kC] || "").trim());
            const nr = vazia || {}; if (!vazia) { cols.forEach(c => nr[c.k] = ""); out.push(nr); }
            nr[kT] = m.tipo; nr[kC] = m.cat; if (kO) nr[kO] = m.obra;
          }
        }
        return out;
      });
    }
    $("dlgCat").close();
    await recarregarBases();
    const partes = [];
    if (novas.length) partes.push(novas.length + " categoria(s) incluída(s)");
    if (remover.length) partes.push(remover.length + " removida(s)");
    if (mudaEtiq) partes.push("etiquetas salvas no Etiquetas.xlsx");
    if (mudOO.length) partes.push(mudOO.length + " categoria(s) com etiqueta alterada (vale para as próximas escolhas; linhas já classificadas não mudam)");
    if (mudG.length) partes.push(mudG.length + " categoria(s) com grupo atualizado");
    if (mudTipo.length + tiposNovos.length) partes.push((mudTipo.length + tiposNovos.length) + " categoria(s) com tipo atualizado");
    if (TIPOS_NOVOS.length) partes.push(TIPOS_NOVOS.length + " tipo(s) criado(s)");
    if (TIPOS_REM.size) partes.push(TIPOS_REM.size + " tipo(s) removido(s)");
    mensagem("ok", partes.join(" · ") + ".");
    if ($("telaEdicao").dataset.vista === "resumo") desenharResumo();
  } catch (e) {
    mensagem("erro", "Não foi possível salvar: " + erroGravacao(e, "O arquivo"));
    $("catSalvar").disabled = false;
  }
}

// ---------- janela: De-Para ----------
let DP_LINHAS = [], DP_REM = new Set(), DP_IGN = new Set(), DP_DEPOIS = null;
const chaveDP = (obra, proj) => normalizar(obra) + "|" + normalizar(proj);
function abrirDePara(depois){
  if (!S.arqBases.depara) { mensagem("erro", "O De_Para_Empreendimentos não foi encontrado na pasta Categorias. Conecte a pasta na tela inicial."); return; }
  DP_DEPOIS = depois || null;
  DP_REM = new Set(); DP_IGN = new Set();
  registrarSemCadastro([]);
  const novosSAP = new Set(projetosNovosSAP().map(normalizar));
  DP_LINHAS = Array.from(S.semCadastro.values()).map(p => ({ proj: p, obra: sugerirObra(p), achado: true, novoSAP: novosSAP.has(normalizar(p)) }));
  if (!DP_LINHAS.length) DP_LINHAS.push({ proj: "", obra: "", achado: false });
  $("dlObras").innerHTML = obrasDisponiveis().map(o => '<option value="' + esc(o) + '">').join("");
  // busca pelo nome do projeto no SAP (lista da coleta automática), só os que ainda não estão no De-Para
  let dl = $("dlProjSAP");
  if (!dl) { dl = document.createElement("datalist"); dl.id = "dlProjSAP"; document.body.appendChild(dl); }
  const m = mapaProjetos();
  dl.innerHTML = S.projSAP.filter(p => !m[normalizar(p.nome)]).map(p => '<option value="' + esc(p.nome) + '" label="' +
    esc((p.linhas_cji3 ? Number(p.linhas_cji3).toLocaleString("pt-BR") + " lançamentos CJI3" : "só ME2L") + (p.ultima ? " · último em " + isoParaBR(p.ultima) : "")) + '">').join("");
  $("dpBusca").value = "";
  $("dpCadBox").open = false;
  desenharDePara(); desenharCadastrados();
  $("dlgDP").showModal();
}
// sugere a obra pelo nome do projeto (ex.: "CONTRAPARTIDA SANTA MARIA" → SANTA MARIA)
function sugerirObra(proj){
  const p = normalizar(proj);
  const obras = obrasDisponiveis().sort((a, b) => b.length - a.length);
  return obras.find(o => p.indexOf(normalizar(o)) >= 0) || "";
}
// projeto já cadastrado (desconsiderando os marcados para remover)
function cadastradoEm(proj){
  const k = normalizar(proj);
  const r = S.bases.depara.find(([o, p]) => p && normalizar(p) === k && !DP_REM.has(chaveDP(o, p)));
  return r ? r[0].trim() : "";
}
function desenharDePara(){
  const obrasN = new Set(obrasDisponiveis().map(normalizar));
  $("dpInfo").textContent = obrasDisponiveis().length + " obras e " + S.bases.depara.filter(([, p]) => p).length + " projetos cadastrados.";
  $("dpCorpo").innerHTML = DP_LINHAS.map((l, i) => {
    const ja = l.proj && cadastradoEm(l.proj);
    const nova = l.obra && !obrasN.has(normalizar(l.obra));
    return '<tr data-i="' + i + '"><td>' + (l.novoSAP ? '<span class="chip novo" title="Apareceu no SAP depois da primeira coleta automática">novo no SAP</span>' : l.achado ? '<span class="chip novo">da extração</span>' : "") + "</td>" +
      '<td><input class="campo" data-k="proj" value="' + esc(l.proj) + '" placeholder="Digite parte do nome no SAP…"' + (l.achado ? " readonly" : ' list="dlProjSAP"') + "></td>" +
      '<td><input class="campo" data-k="obra" list="dlObras" value="' + esc(l.obra) + '" placeholder="Escolha ou digite a obra"></td>' +
      '<td class="dp-sit">' + (ja ? '<span class="sit-ja">já cadastrado em ' + esc(ja) + "</span>" : nova ? '<span class="sit-nova">obra nova</span>' : "") + "</td>" +
      '<td>' + (l.novoSAP ? '<button class="btn btn--sec btn--peq" data-ign="' + i + '" title="Não incluir e não avisar mais deste projeto">Não incluir</button>'
        : '<button class="btn btn--sec btn--x" data-rem="' + i + '" title="Remover esta linha">✕</button>') + "</td></tr>";
  }).join("");
  const validas = DP_LINHAS.filter(l => l.proj.trim() && l.obra.trim() && !cadastradoEm(l.proj));
  const partes = [];
  if (validas.length) partes.push(validas.length + " ligação(ões) nova(s)");
  if (DP_REM.size) partes.push(DP_REM.size + " para remover");
  if (DP_IGN.size) partes.push(DP_IGN.size + " projeto(s) novo(s) sem incluir (não avisa mais)");
  $("dpResumo").textContent = partes.join(" · ");
  $("dpSalvar").disabled = !(validas.length || DP_REM.size || DP_IGN.size);
}
function desenharCadastrados(){
  const b = normalizar($("dpBusca").value);
  const lista = S.bases.depara.map(([o, p]) => ({ o: o.trim(), p, k: chaveDP(o, p) }))
    .filter(x => !b || normalizar(x.o + " " + x.p).indexOf(b) >= 0)
    .sort((a, z) => a.o.localeCompare(z.o, "pt-BR") || String(a.p).localeCompare(String(z.p), "pt-BR"));
  $("dpCadN").textContent = S.bases.depara.length;
  $("dpCad").innerHTML = lista.length ? lista.map(x => {
    const rem = DP_REM.has(x.k);
    return '<tr class="' + (rem ? "a-remover" : "") + '"><td>' + (x.p ? esc(x.p) : '<span class="muted">(sem projeto)</span>') + (rem ? ' <span class="sit-rem">será removida</span>' : "") + "</td><td>" + esc(x.o) + "</td>" +
      "<td>" + (rem ? '<button class="btn btn--sec btn--peq" data-volta="' + esc(x.k) + '">Manter</button>' : '<button class="btn btn--sec btn--peq btn--rem" data-remk="' + esc(x.k) + '">Remover</button>') + "</td></tr>";
  }).join("") : '<tr><td class="muted" colspan="3">Nada encontrado.</td></tr>';
}
async function salvarDePara(){
  if (soVer()) return;
  const vistos = new Set();
  const novas = DP_LINHAS.filter(l => {
    const k = normalizar(l.proj);
    if (!l.proj.trim() || !l.obra.trim() || cadastradoEm(l.proj) || vistos.has(k)) return false;
    vistos.add(k); return true;
  });
  if (!novas.length && !DP_REM.size && !DP_IGN.size) return;
  if (DP_REM.size && !confirm("Remover " + DP_REM.size + " ligação(ões) do De-Para? As extrações desses projetos deixam de aparecer na obra até serem cadastradas novamente.")) return;
  $("dpSalvar").disabled = true;
  try {
    if (DP_IGN.size) await gravarIgnorados(DP_IGN);
    if (!novas.length && !DP_REM.size) {
      $("dlgDP").close(); registrarSemCadastro([]);
      Array.from(DP_IGN).forEach(p => S.semCadastro.delete(normalizar(p))); atualizarBotaoDP();
      mensagem("ok", DP_IGN.size + " projeto(s) novo(s) do SAP ficaram fora do De-Para; a ferramenta não avisa mais deles.");
      if (DP_DEPOIS) await DP_DEPOIS();
      return;
    }
    await liberarGravacaoBases();
    const grafia = {}; obrasDisponiveis().forEach(o => grafia[normalizar(o)] = o);
    const rem = DP_REM;
    await reescreverTabelaXlsx(S.arqBases.depara, nomes => nomes.indexOf("CONEXAO BI") >= 0 && nomes.indexOf("CONEXAO GCP") >= 0, null,
      d => d.filter(r => !rem.has(chaveDP(String(r["CONEXAO BI"]), String(r["CONEXAO GCP"]))))
            .concat(novas.map(l => ({ "CONEXAO BI": grafia[normalizar(l.obra)] || l.obra.trim().toUpperCase(), "CONEXAO GCP": l.proj.trim() }))));
    $("dlgDP").close();
    await recarregarBases();
    registrarSemCadastro([]);
    if (DP_IGN.size) { Array.from(DP_IGN).forEach(p => S.semCadastro.delete(normalizar(p))); atualizarBotaoDP(); }
    const partes = [];
    if (novas.length) partes.push(novas.length + " ligação(ões) incluída(s)");
    if (rem.size) partes.push(rem.size + " removida(s)");
    mensagem("ok", partes.join(" · ") + " no " + S.arqBases.depara.name + ".");
    if (DP_DEPOIS) await DP_DEPOIS();
    else if (S.modoPasta && document.body.classList.contains("tela-edicao") && novas.length) { S.lidos = new Set(); await atualizarBase(); }
  } catch (e) {
    mensagem("erro", "Não foi possível salvar no De-Para: " + erroGravacao(e, S.arqBases.depara.name));
    $("dpSalvar").disabled = false;
  }
}
// guarda na pasta Extrações os projetos novos do SAP que o analista decidiu não incluir (vale para todos)
async function gravarIgnorados(lista){
  const p = await permissao(PASTAS.extracoes, "readwrite", true);
  if (p !== "granted") throw new Error("a pasta Extrações não está liberada para gravação");
  const atual = (await lerJsonDaPasta(PASTAS.extracoes, ARQ_IGNORADOS)) || { projetos: [] };
  const ja = new Set((atual.projetos || []).map(normalizar));
  Array.from(lista).forEach(x => { if (!ja.has(normalizar(x))) { atual.projetos.push(x); ja.add(normalizar(x)); } });
  atual.atualizado_em = new Date().toISOString();
  const fh = await PASTAS.extracoes.getFileHandle(ARQ_IGNORADOS, { create: true });
  const w = await fh.createWritable(); await w.write(JSON.stringify(atual, null, 1)); await w.close();
  S.projIgnorados = ja;
}
async function recarregarBases(){
  await lerBasesDaPasta();
  atualizarCatsObra();
  if (S.regs.length) { posCategorias(); montarLote(); desenhar(); }
}
// traz para as caixas de "Novas categorias" as denominações de objeto da obra que ainda não são categorias
function trazerObjetos(){
  if (normalizar($("catObra").value) !== normalizar(S.obra)) { $("catObra").value = S.obra; montarCatExist(); desenharCatExist(); }
  const f = objetosFaltando();
  const ja = new Set(CAT_CAIXAS.map(x => normalizar(x.c)));
  const novas = f.filter(o => !ja.has(normalizar(o)));
  if (!novas.length) { mensagem("aviso", "Todas as denominações de objeto desta obra já são categorias."); return; }
  CAT_CAIXAS = CAT_CAIXAS.filter(x => x.c.trim()).concat(novas.map(c => ({ c, t: "" })));
  desenharCaixasCat(); previaCategorias();
  mensagem("ok", novas.length + " denominação(ões) de objeto trazida(s) para as novas categorias. Defina o tipo, se quiser, e clique em Salvar.");
}

// ---------- verificar novidades na pasta (SÓ quando a pessoa clica em ⋯ → Verificar novidades) ----------
// 03/11/2026: a conferência automática (a cada 1 minuto e ao voltar para a aba) foi DESLIGADA a pedido do Felipe
// (regra da TI: nada vigiando pasta nem rodando sozinho). A função continua igual; só é chamada pelo botão.
let verificando = false;
async function assinaturaBases(){
  const partes = [];
  for await (const ent of PASTAS.bases.values()) {
    if (ent.kind !== "file" || !/^(bd_categorias|de_para|tipo_categoria).*\.xlsx$/i.test(ent.name)) continue;
    const f = await ent.getFile(); partes.push(f.name + "|" + f.size + "|" + f.lastModified);
  }
  return partes.sort().join(";");
}
async function verificarNovidades(){
  if (verificando) return;
  if (!S.modoPasta || !PASTAS.extracoes || !PASTAS.bases) { mensagem("aviso", "Conecte as pastas (⋯ → Trocar pastas) para verificar novidades."); return; }
  verificando = true;
  try {
    // clique da pessoa: pode pedir a liberação do acesso
    if ((await PASTAS.extracoes.requestPermission({ mode: "read" })) !== "granted") { mensagem("aviso", "Sem acesso à pasta Extrações."); return; }
    const novos = [], agora = Date.now();
    // arquivos da coleta automática: a obra de cada um vem do status da coleta (só avisa o da obra aberta)
    const col = await lerJsonDaPasta(PASTAS.extracoes, "Coleta_SAP_status.json");
    const doColeta = {};
    if (col && col.obras) Object.values(col.obras).forEach(o => { if (o.arquivo && o.projetos) doColeta[o.arquivo] = o; });
    let coletaDaObra = false;
    for await (const ent of PASTAS.extracoes.values()) {
      if (ent.kind !== "file" || !/\.xlsx$/i.test(ent.name) || /^~\$/.test(ent.name)) continue;
      const f = await ent.getFile();
      const ass = f.name + "|" + f.lastModified;
      if (S.lidos && S.lidos.has(ass)) continue;
      if (agora - f.lastModified < 5000) continue;          // OneDrive ainda copiando: confere na próxima
      const c = doColeta[f.name];
      if (c) {
        const mapa = mapaProjetos();
        if (Object.keys(c.projetos).some(p => normalizar(mapa[normalizar(p)] || "") === normalizar(S.obra))) coletaDaObra = true;
        continue;
      }
      const ix = await dbGet("indice", f.name + "|" + f.size + "|" + f.lastModified);
      if (ix) {
        if (!ix.ok) continue;
        const mapa = mapaProjetos();
        const daObra = Object.keys(ix.proj).some(c => normalizar(mapa[c] || "") === normalizar(S.obra));
        const semCad = Object.keys(ix.proj).filter(c => !mapa[c]).map(c => ix.proj[c].nome);
        if (!daObra && !semCad.length) continue;              // é de outra obra
      }
      novos.push(f.name);
    }
    let basesMudaram = false;
    if ((await PASTAS.bases.queryPermission({ mode: "read" })) === "granted") {
      const ass = await assinaturaBases();
      basesMudaram = !!S.assBases && ass !== S.assBases;
    }
    const partes = [];
    if (coletaDaObra) partes.push("<b>Dados novos do SAP para esta obra</b> (de " +
      esc(new Date(col.fim).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })) + ")");
    if (novos.length) partes.push("<b>Nova extração na pasta:</b> " + esc(novos.join(", ")));
    if (basesMudaram) partes.push("<b>As bases (categorias / de-para) foram alteradas</b>");
    if (partes.length) mostrarFaixa(partes.join(" · "));
    else mensagem("ok", "Nada novo: nenhuma extração nova na pasta e as bases não mudaram.");
  } catch (e) { mensagem("erro", "Não foi possível verificar a pasta: " + e.message); }
  finally { verificando = false; }
}
function mostrarFaixa(html){ $("faixaTxt").innerHTML = html; $("faixa").hidden = false; }
function esconderFaixa(){ $("faixa").hidden = true; }
$("btnVerificar").onclick = verificarNovidades;

/* =====================================================================
   MENU DA OBRA · APURAÇÃO / RESUMO
   ===================================================================== */
S.vista = "apuracao";   // o estado do Resumo (meses, fonte, níveis…) é zerado em zerarResumo(), no js/resumo.js

function desenharMenu(){
  $("menuObra").textContent = S.obra ? apresentacao(S.obra) : "(obra)";
  $("menuTag").textContent = S.apuData ? "Última apuração " + new Date(S.apuData).toLocaleDateString("pt-BR") : (S.revisao ? "Modo revisão" : "Primeira apuração");
  let n = 0;
  S.regs.forEach(r => { n += r.div ? r.div.length : 1; });
  const pend = contarPendencias();   // teste 04/12 (item 3): mesma regra do filtro "Pendente" e do Resumo
  const velha = textoExtVelha(S.modoPasta && S.obraAtual ? S.obraAtual.ultimaExt : 0);
  if ($("menuExtVelha")) { $("menuExtVelha").hidden = !velha; $("menuExtVelha").textContent = velha; }
  const nProv = S.regs.filter(r => r.prov).length;
  $("menuInfoApu").textContent = n.toLocaleString("pt-BR") + " lançamentos · " + (pend ? pend.toLocaleString("pt-BR") + " pendentes" : "tudo apurado") +
    (nProv ? " · " + nProv + (nProv === 1 ? " provisória" : " provisórias") : "") +
    (S.regs.some(r => r.alterada) ? " · " + S.regs.filter(r => r.alterada).length + " alterada(s)" : "");
  const meses = mesesResumo();
  $("menuInfoRes").textContent = meses.length ? meses.length + (meses.length === 1 ? " mês apurado" : " meses apurados") : "nenhum mês apurado ainda";
}
function abrirVista(v){
  if (v === "resumo" && S.foco) { voltarAoResumo(); return; }
  S.vista = v;
  $("telaEdicao").dataset.vista = v;
  document.querySelectorAll("#segVista button").forEach(b => b.classList.toggle("ativo", b.dataset.vista === v));
  irPara("edicao");
  if (v === "resumo") desenharResumo(); else desenhar();
}
// irPara("menu") também atualiza o menu
const irParaOriginal = irPara;
irPara = function(tela){ irParaOriginal(tela); if (tela === "menu") desenharMenu(); };

/* ---------- resumo: está em js/resumo.js ---------- */

/* ---------- linha provisória ---------- */
let PROV_EDIT = null, PROV_NOVA = null;
function abrirProvisoria(i){
  PROV_EDIT = i;
  const r = i != null ? S.regs[i] : null;
  $("provTitulo").textContent = r ? "Editar linha provisória" : "Nova linha provisória";
  $("provSalvar").textContent = r ? "Salvar" : "Incluir";
  $("provItem").value = r ? r.TextoPartida : "";
  $("provValor").value = r ? fmtValor(r.Valor) : "";
  $("provObs").value = r ? r.obs || "" : "";
  $("provMes").innerHTML = opcoes(S.meses, r ? r.mes : "");
  $("provCat").innerHTML = opcoesCat(S.catsObra, r ? r.cat : "");
  const dividida = !!(r && r.div);
  $("provMes").disabled = dividida; $("provCat").disabled = dividida;
  $("provDica").textContent = dividida ? "Esta linha está dividida: o mês e a categoria ficam em cada parte, na lista." :
    "Mês e categoria são opcionais aqui: é possível escolher ou trocar depois na própria linha, como nas demais.";
  $("dlgProv").showModal();
  $("provItem").focus();
}
function salvarProvisoria(){
  const item = $("provItem").value.trim(), txtV = $("provValor").value.trim(), obs = $("provObs").value.trim();
  const mes = $("provMes").value, cat = $("provCat").value;
  if (!item) { alert("Preencha o nome do item."); return; }
  if (!txtV || isNaN(paraNumero(txtV))) { alert("Preencha o valor."); return; }
  const valor = r2(paraNumero(txtV));
  if (PROV_EDIT != null) {
    const r = S.regs[PROV_EDIT];
    registrar("editar provisória \"" + r.TextoPartida + "\"");
    r.TextoPartida = item; r.Valor = valor; r.obs = obs; r.busca = normalizar(item + " PROVISORIO");
    if (!r.div) { r.mes = mes; r.cat = cat; r.oo = ooPadrao(cat); }
    if (r.div) {
      const soma = r.div.reduce((s, p) => s + p.valor, 0);
      if (Math.abs(soma - valor) > 0.005) { r.div = null; mensagem("aviso", "O valor mudou, então a divisão desta linha foi removida."); }
    }
  } else {
    registrar("incluir provisória \"" + item + "\"");
    const r = {};
    CAMPOS.forEach(c => r[c] = NUMERICOS.indexOf(c) >= 0 ? 0 : "");
    Object.assign(r, {
      Fonte: S.secao || "CJI3", TextoPartida: item, Valor: valor, Quantidade: 0, Projeto: "",
      Chave: "PROV-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      LinhaOrigem: S.regs.reduce((m, x) => Math.max(m, x.LinhaOrigem || 0), 0) + 1,
      mes, cat, oo: ooPadrao(cat), div: null, obs, prov: true, busca: normalizar(item + " PROVISORIO")
    });
    S.regs.push(r);
    S.sel.clear(); S.sel.add(String(S.regs.length - 1));
    PROV_NOVA = r;
  }
  $("dlgProv").close();
  marcarAlterado();
  if (PROV_NOVA) {
    // garante que a linha nova apareça: tira filtros que a esconderiam e vai para a página dela
    S.busca = ""; $("busca").value = ""; S.revisar = null;
    if (S.filtros.size && !Array.from(S.filtros).some(k => SITUACOES[k].teste({ r: PROV_NOVA, p: null }))) S.filtros.clear();
    const i = linhasFiltradas().findIndex(l => l.r === PROV_NOVA);
    if (i >= 0) S.pagina = Math.floor(i / POR_PAGINA);
  }
  desenhar();
  if (PROV_NOVA) {
    const tr = document.querySelector('#corpo tr[data-id="' + (S.regs.length - 1) + '"]');
    if (tr) tr.scrollIntoView({ block: "center" });
    PROV_NOVA = null;
  }
  mensagem("ok", PROV_EDIT != null ? "Linha provisória atualizada." : "Linha provisória incluída em " + (S.secao || "CJI3") + (mes && cat ? "." : ". Falta " + (!mes && !cat ? "mês e categoria" : !mes ? "o mês" : "a categoria") + ": escolha na linha (ela está selecionada)."));
}
function excluirProvisorias(){
  const idx = Array.from(new Set(Array.from(S.sel).map(x => +x.split("#")[0]))).filter(i => S.regs[i] && S.regs[i].prov);
  if (!idx.length) return;
  if (!confirm("Excluir " + (idx.length === 1 ? "a linha provisória \"" + S.regs[idx[0]].TextoPartida + "\"" : idx.length + " linhas provisórias") + "?")) return;
  registrar("excluir " + idx.length + " provisória(s)");
  const fora = new Set(idx.map(i => S.regs[i]));
  S.regs = S.regs.filter(r => !fora.has(r));
  S.sel.clear(); marcarAlterado(); desenhar();
  mensagem("ok", idx.length + " linha(s) provisória(s) excluída(s). Ctrl+Z desfaz.");
}

/* ---------- alerta de linhas provisórias ---------- */
function alertarProvisorias(motivo, arquivos){
  const provs = S.regs.filter(r => r.prov);
  if (!provs.length) return;
  if ($("dlgAlertaProv").open) $("dlgAlertaProv").close();
  const n = provs.length, tot = provs.reduce((s, r) => s + (Number(r.Valor) || 0), 0);
  const qtd = n === 1 ? "<b>1 linha provisória</b>" : "<b>" + n + " linhas provisórias</b>";
  $("alProvTexto").innerHTML = motivo === "extracao"
    ? "Chegou extração nova" + (arquivos && arquivos.length ? " (<b>" + esc(arquivos.join(", ")) + "</b>)" : "") + ". Esta obra tem " + qtd +
      ". Confira se algum desses valores já entrou como lançamento real e, se sim, <b>exclua a provisória</b> para não contar em dobro no resumo."
    : "Esta obra tem " + qtd + (n === 1 ? " lançada manualmente. Ela entra" : " lançadas manualmente. Elas entram") + " no resumo. Não esqueça de revisar ou excluir quando o valor real chegar.";
  $("alProvCorpo").innerHTML = provs.map(r => {
    const mes = r.div ? r.div.map(p => p.mes || "—").join(", ") : r.mes || "—";
    const cat = r.div ? r.div.map(p => p.cat || "—").join(", ") : r.cat || "—";
    return "<tr><td>" + esc(r.TextoPartida) + "</td><td>" + esc(r.Fonte) + "</td><td>" + esc(mes) + "</td><td>" + esc(cat) + '</td><td class="num">' + fmtValor(r.Valor) + '</td><td class="txt" style="max-width:220px">' + esc(r.obs || "") + "</td></tr>";
  }).join("");
  $("alProvTotal").textContent = "Total provisório: R$ " + fmtValor(tot);
  $("dlgAlertaProv").showModal();
}
function verProvisorias(){
  $("dlgAlertaProv").close();
  const r = S.regs.find(x => x.prov);
  if (r && !S.regs.some(x => x.prov && x.Fonte === S.secao)) S.secao = r.Fonte;
  S.busca = ""; $("busca").value = ""; S.revisar = null;
  S.filtros = new Set(["prov"]); S.pagina = 0;
  abrirVista("apuracao");
}

/* =====================================================================
   EVENTOS
   ===================================================================== */
$("arquivos").onchange = e => { processarArquivos(e.target.files).then(() => { e.target.value = ""; }); };
$("lnkAvulso").onclick = e => { e.preventDefault(); $("arquivos").click(); };
$("btnExportar").onclick = exportar;
$("btnExportar").addEventListener("click", limparSeletoresLote);   // teste 04/12 (item 2): ao salvar, a barra volta ao vazio
$("btnExcel").onclick = exportarExcel;
$("selObra").onchange = e => { S.obra = e.target.value; marcarAlterado(); atualizarCatsObra(); montarLote(); desenhar(); };

$("abas").onclick = e => { const b = e.target.closest("button[data-sec]"); if (!b) return; S.secao = b.dataset.sec; S.pagina = 0; desenhar(); };
let tBusca;
$("busca").oninput = e => { clearTimeout(tBusca); tBusca = setTimeout(() => { S.busca = e.target.value; S.pagina = 0; desenhar(); }, 250); };
$("btnFiltros").onclick = e => { e.stopPropagation(); $("popColunas").hidden = true; $("popFiltros").hidden = !$("popFiltros").hidden; };
$("popFiltros").addEventListener("click", e => e.stopPropagation());
$("filtrosLimpar").onclick = () => { S.filtros.clear(); S.pagina = 0; desenhar(); };
$("filtrosAtivos").onclick = e => { const b = e.target.closest("[data-tira]"); if (!b) return; S.filtros.delete(b.dataset.tira); S.pagina = 0; desenhar(); };
document.querySelectorAll("[data-fechar-info]").forEach(b => b.onclick = () => $("dlgInfoGer").close());
$("situacao").onclick = e => {
  const b = e.target.closest("button[data-filtro]"); if (!b) return;
  aplicarFiltro(b.dataset.filtro, e.ctrlKey || e.metaKey);
};
$("totais").onclick = e => {
  const c = e.target.closest(".kpi[data-filtro]"); if (!c) return;
  aplicarFiltro(c.dataset.filtro, e.ctrlKey || e.metaKey, true);
};
$("pgAnt").onclick = () => { S.pagina--; desenhar(); };
$("pgProx").onclick = () => { S.pagina++; desenhar(); };

$("cab").onclick = e => {
  if (e.target.id === "chkPag") {
    const ls = linhasFiltradas().slice(S.pagina * POR_PAGINA, (S.pagina + 1) * POR_PAGINA);
    ls.forEach(l => e.target.checked ? S.sel.add(l.id) : S.sel.delete(l.id));
    desenhar(); return;
  }
  const bf = e.target.closest("button[data-fcol]");
  if (bf) { e.stopPropagation(); $("popColunas").hidden = true; abrirFiltroCol(bf.dataset.fcol, bf); return; }
  const th = e.target.closest("th[data-ord]"); if (!th) return;
  const c = th.dataset.ord;
  S.ord = { c, asc: S.ord.c === c ? !S.ord.asc : true };
  desenhar();
};
let COL_ARRASTO = null;
$("cab").addEventListener("dragstart", e => {
  const th = e.target.closest("th[draggable]"); if (!th) return;
  COL_ARRASTO = th.dataset.col; th.classList.add("arrastando");
  e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", COL_ARRASTO); } catch (x) {}
});
$("cab").addEventListener("dragover", e => {
  const th = e.target.closest("th[draggable]"); if (!th || !COL_ARRASTO) return;
  e.preventDefault();
  document.querySelectorAll("#cab th.alvo-esq,#cab th.alvo-dir").forEach(x => x.classList.remove("alvo-esq", "alvo-dir"));
  const r = th.getBoundingClientRect();
  th.classList.add(e.clientX < r.left + r.width / 2 ? "alvo-esq" : "alvo-dir");
});
$("cab").addEventListener("drop", e => {
  const th = e.target.closest("th[draggable]"); if (!th || !COL_ARRASTO) return;
  e.preventDefault();
  const ordem = colunasOrdenadas().map(k => k.c).filter(c => c !== COL_ARRASTO);
  let pos = ordem.indexOf(th.dataset.col);
  if (pos < 0) { COL_ARRASTO = null; desenhar(); return; }
  const r = th.getBoundingClientRect();
  if (e.clientX >= r.left + r.width / 2) pos++;
  ordem.splice(pos, 0, COL_ARRASTO);
  S.colOrdem = ordem; salvarColunas(); COL_ARRASTO = null; desenhar();
});
$("cab").addEventListener("dragend", () => { COL_ARRASTO = null; document.querySelectorAll("#cab th").forEach(x => x.classList.remove("arrastando", "alvo-esq", "alvo-dir")); });
// janela do filtro de coluna
$("popCol").addEventListener("click", e => e.stopPropagation());
$("fcBusca").addEventListener("input", desenharFiltroCol);
$("fcBusca").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); okFiltroCol(); } if (e.key === "Escape") $("popCol").hidden = true; });
$("fcLista").addEventListener("change", e => {
  const i = e.target;
  if (i.dataset.ftudo) visiveisFiltro().forEach(x => i.checked ? FCOL.sel.add(x.v) : FCOL.sel.delete(x.v));
  else if (i.dataset.fi != null) { const v = FCOL.valores[+i.dataset.fi].v; i.checked ? FCOL.sel.add(v) : FCOL.sel.delete(v); }
  desenharFiltroCol();
});
$("fcOk").onclick = okFiltroCol;
$("fcLimpar").onclick = () => limparFiltroCol(FCOL.c);
$("popCol").querySelectorAll("[data-ordem]").forEach(b => b.onclick = () => { S.ord = { c: FCOL.c, asc: b.dataset.ordem === "asc" }; $("popCol").hidden = true; desenhar(); });
$("pilColFiltros").onclick = () => { S.colFiltros = {}; S.pagina = 0; desenhar(); };
// escolher e mover colunas
$("btnColunas").onclick = e => { e.stopPropagation(); $("popCol").hidden = true; desenharPopColunas(); $("popColunas").hidden = !$("popColunas").hidden; };
$("popColunas").addEventListener("click", e => {
  e.stopPropagation();
  const b = e.target.closest("button[data-mov]");
  if (b) { const ordem = colunasOrdenadas().map(k => k.c); moverColuna(b.dataset.c, ordem.indexOf(b.dataset.c) + (+b.dataset.mov)); desenharPopColunas(); }
});
$("popColunas").addEventListener("change", e => {
  const c = e.target.dataset.vis; if (!c) return;
  e.target.checked ? S.colOcultas.delete(c) : S.colOcultas.add(c);
  salvarColunas(); desenhar();
});
$("pcPadrao").onclick = () => { S.colOrdem = null; S.colOcultas = new Set(); salvarColunas(); desenharPopColunas(); desenhar(); };
// denominação de objeto → categorias
$("faixaObjBtn").onclick = () => { abrirCategorias(); trazerObjetos(); };
$("faixaObjX").onclick = () => { S.objDispensado = true; $("faixaObj").hidden = true; };
$("catObjetos").onclick = trazerObjetos;
$("btnConfAuto").onclick = confirmarAuto;
$("corpo").addEventListener("click", e => {
  const b = e.target.closest("button[data-info]"); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  const a = alvo(b.dataset.info); if (!a) return;
  $("infoGerTxt").innerHTML = "Este custo <b>não foi rastreado no Gerencial</b>, mas tinha recebido classificação na apuração: categoria <b>" + esc(a.cat) + "</b>." +
    "<br><br>Revise: escolha uma categoria que seja linha do Gerencial ou ligue esta categoria na página Gerencial (⇩ Trazer apuração → ligar). Enquanto isso, a classificação fica como está." +
    "<br><br><span class=\"muted\">O aviso some agora; para encontrar novamente estas linhas, use Filtros → <b>Sem ligação com o Gerencial</b>.</span>";
  a.iVisto = true; marcarSujoLinha(); $("dlgInfoGer").showModal(); desenhar();
});
function marcarSujoLinha(){ marcarAlterado(); }
// mesmo serviço em LOTEAMENTO e CONTRAPARTIDA: o projeto do SAP dá a pista; o analista decide
function avisarBloco(id, cat){
  if (!S.ger || !cat) return;
  const x = S.ger.porRot.get(normalizar(cat)); if (!x || !x.repetido) return;
  const r = S.regs[+String(id).split("#")[0]], proj = normalizar(r && r.Projeto);
  const projCP = /CONTRA ?PARTIDA/.test(proj), grupoCP = /CONTRA ?PARTIDA/.test(normalizar(x.grupo));
  if (proj && projCP !== grupoCP) mensagem("aviso", "Atenção: o projeto do SAP desta linha é \"" + r.Projeto + "\", mas a categoria escolhida está em " + (x.grupo || "outro bloco") + ". Confira se é loteamento ou contrapartida.");
}
$("corpo").addEventListener("change", e => {
  const tr = e.target.closest("tr[data-id]"); if (!tr) return;
  const id = tr.dataset.id;
  if (e.target.classList.contains("chk")) {
    e.target.checked ? S.sel.add(id) : S.sel.delete(id);
    tr.classList.toggle("marcada", e.target.checked);
    atualizarLote(); return;
  }
  const k = e.target.dataset.k; if (!k) return;
  fixar([id]);   // teste 04/12 (item 6): a linha editada continua na lista até trocar o filtro
  if (k === "tipo") { if (e.target.value === "__novo") abrirOutroTipo(id); else trocarTipoLinha(id, e.target.value); return; }
  if (k === "cat" && e.target.value === "__novacat") { abrirNovaCat(id); return; }
  registrar((k === "mes" ? "mês" : k === "cat" ? "categoria" : "observação") + " da linha " + rotuloLinha(id));
  alvo(id)[k] = e.target.value; alvo(id).iVisto = true;
  // categoria nova: o tipo volta a ser o padrão dela
  if (k === "cat") { alvo(id).oo = ooPadrao(e.target.value); alvo(id).tipo = ""; avisarBloco(id, e.target.value); }
  if (k === "cat" && id.indexOf("#") < 0) { const r = S.regs[+id]; if (r.catAuto) r.catAuto = false; if (!e.target.value) r.semAuto = true; }
  marcarAlterado();
  desenhar();
});
$("btnSelTodas").onclick = () => {
  const ls = linhasFiltradas(), pend = ls.filter(pendente);
  const pendMarcadas = pend.length > 0 && pend.every(l => S.sel.has(l.id));
  if (pendMarcadas || !pend.length) ls.forEach(l => S.sel.add(l.id));
  else pend.forEach(l => S.sel.add(l.id));
  desenhar();
};
$("btnLimparSel").onclick = () => { S.sel.clear(); desenhar(); };
$("confRevisar").onclick = () => {
  S.revisar = new Set(CONF.conflitos); S.pagina = 0;
  $("dlgConf").close(); CONF = null; desenhar();
  mensagem("aviso", "Mostrando só as linhas para revisar. Clique em \"✕ sair\" (na barra de filtros) para voltar a ver todas.");
};
$("confSoVazias").onclick = () => {
  const ok = CONF.ids.filter(id => CONF.conflitos.indexOf(id) < 0);
  $("dlgConf").close(); executarLote(CONF.campo, CONF.v, ok); CONF = null;
};
$("confConfirmar").onclick = () => {
  $("confTitulo").textContent = "Sobrescrever?";
  $("confPergunta").innerHTML = "Já existia " + NOME_CAMPO[CONF.campo] + " nas linhas <b>" + esc(listaLinhas(CONF.conflitos)) +
    "</b>.<br><br>Deseja mesmo sobrescrever com <b>" + esc(CONF.v || "(vazio)") + "</b>?";
  $("confEtapa1").hidden = true; $("confEtapa2").hidden = false;
  $("confRod1").hidden = true; $("confRod2").hidden = false;
};
$("confNao").onclick = () => { $("dlgConf").close(); CONF = null; };
$("confSim").onclick = () => { $("dlgConf").close(); executarLote(CONF.campo, CONF.v, CONF.ids); CONF = null; };
$("pilRevisar").onclick = () => { S.revisar = null; S.pagina = 0; desenhar(); };
$("loteMes").onchange = atualizarLote; $("loteCat").onchange = atualizarLote;
$("btnUndo").onclick = desfazerAcao;
$("btnRedo").onclick = refazerAcao;
document.addEventListener("keydown", e => {
  if (!document.body.classList.contains("tela-edicao") || $("telaEdicao").dataset.vista !== "apuracao" || document.querySelector("dialog[open]")) return;
  if (!(e.ctrlKey || e.metaKey)) return;
  const t = e.target, editando = t && (t.tagName === "INPUT" && t.type !== "checkbox" || t.tagName === "TEXTAREA");
  if (editando) return; // dentro da busca, Ctrl+Z desfaz o texto digitado
  const k = e.key.toLowerCase();
  if (k === "z" && !e.shiftKey) { e.preventDefault(); desfazerAcao(); }
  else if (k === "y" || (k === "z" && e.shiftKey)) { e.preventDefault(); refazerAcao(); }
});
let CONF = null;
const NOME_CAMPO = { mes: "mês", cat: "categoria", oo: "Obra / Outros" };
function aplicarLote(campo, valor){
  if (!valor) { alert("Escolha o " + NOME_CAMPO[campo] + " na lista ao lado do botão."); return; }
  if (campo === "oo") { executarLote("oo", valor === "__L" ? "" : valor, Array.from(S.sel).filter(id => alvo(id))); return; }
  const v = valor === "__L" ? "" : valor;
  const ids = Array.from(S.sel).filter(id => alvo(id));
  // categoria AUTO é sugestão: pode ser trocada sem perguntar
  const conflitos = ids.filter(id => { const a = alvo(id); return a[campo] && a[campo] !== v && !(campo === "cat" && a.catAuto); });
  if (!conflitos.length) { executarLote(campo, v, ids); return; }
  CONF = { campo, v, ids, conflitos };
  const nome = NOME_CAMPO[campo], ja = campo === "mes" ? "já têm mês definido" : "já têm categoria definida";
  $("confTitulo").textContent = "Atenção: revise antes de aplicar";
  $("confTexto").innerHTML = "<b>" + conflitos.length + " de " + ids.length + "</b> linha(s) selecionada(s) " + ja +
    (campo === "mes" ? ". O novo mês seria <b>" : ". A nova categoria seria <b>") + esc(v || "(vazio)") + "</b>. Confira as linhas abaixo:";
  $("confColAtual").textContent = (campo === "mes" ? "Mês" : "Categoria final") + " atual";
  $("confCorpo").innerHTML = conflitos.slice(0, 300).map(id => {
    const [i] = id.split("#"), r = S.regs[+i], a = alvo(id);
    const valor = id.indexOf("#") >= 0 ? a.valor : r.Valor;
    return "<tr><td>" + rotuloLinha(id) + "</td><td>" + isoParaBR(r.DataDoc) + "</td><td>" + esc(r.NumDoc) + '</td><td class="txt" style="max-width:220px">' +
      esc(r.TextoPartida || r.TextoMaterial) + '</td><td class="num">' + fmtValor(valor) + '</td><td class="atual">' + esc(a[campo]) + "</td></tr>";
  }).join("") + (conflitos.length > 300 ? '<tr><td colspan="6" class="muted">… e mais ' + (conflitos.length - 300) + " linhas</td></tr>" : "");
  $("confSoVazias").textContent = campo === "mes" ? "Aplicar só nas sem mês" : "Aplicar só nas sem categoria";
  $("confSoVazias").hidden = conflitos.length === ids.length;
  $("confEtapa1").hidden = false; $("confEtapa2").hidden = true;
  $("confRod1").hidden = false; $("confRod2").hidden = true;
  $("dlgConf").showModal();
}
function executarLote(campo, v, ids){
  if (!ids.length) return;
  registrar(campo === "oo" ? (v ? "etiqueta " + v : "remover etiqueta") + " em " + ids.length + " linha(s)" : (v ? NOME_CAMPO[campo] + " \"" + v + "\"" : "limpar " + NOME_CAMPO[campo]) + " em " + ids.length + " linha(s)");
  ids.forEach(id => { const a = alvo(id); if (a) { a[campo] = v; a.iVisto = true; if (campo === "cat") { a.oo = ooPadrao(v); a.tipo = ""; a.catAuto = false; if (!v) a.semAuto = true; } } });
  fixar(ids);          // teste 04/12 (item 6): as linhas continuam na lista (e selecionadas) até trocar o filtro
  limparSeletoresLote();   // teste 04/12 (item 2): mês, categoria e etiqueta da barra voltam ao vazio
  marcarAlterado(); desenhar();
}
function limparSeletoresLote(){ ["loteMes", "loteCat", "loteOO"].forEach(k => { if ($(k)) $(k).value = ""; }); }
// ---------- tipo da linha ----------
// "" = volta ao tipo padrão da categoria. Só muda a linha (nada é gravado no BD_Categorias).
function trocarTipoLinha(id, tipo){
  const l = linhaPorId(id), a = alvo(id); if (!a) { desenhar(); return; }
  if (!catDe(l)) {   // sem categoria: a denominação escolhida só filtra a lista de categorias da linha
    if (normalizar(tipo) === normalizar(a.tipo || "")) { desenhar(); return; }
    registrar("denominação da linha " + rotuloLinha(id));
    a.tipo = tipo || ""; marcarAlterado(); desenhar(); return;
  }
  const padrao = tipoDe(catDe(l), S.obra);
  const novo = normalizar(tipo) === normalizar(padrao) ? "" : tipo;   // igual ao padrão = segue a categoria
  if (normalizar(novo) === normalizar(a.tipo || "")) { desenhar(); return; }
  registrar("tipo da linha " + rotuloLinha(id));
  a.tipo = novo; a.iVisto = true;
  marcarAlterado(); desenhar();
  if (TIPOS_NAO_ENTRAM.has(normalizar(tipoLinhaDe(l)))) mensagem("aviso", "Linha " + rotuloLinha(id) + ": o tipo " + tipoLinhaDe(l) + " não entra na apuração final (sai do Total do Resumo).");
}
// ---------- nova categoria direto na linha (grava no BD_Categorias) ----------
let NC_ID = null;
function abrirNovaCat(id){
  if (soVer()) { desenhar(); return; }
  if (!S.arqBases.cats) { mensagem("erro", "O BD_Categorias não foi encontrado na pasta Categorias. Conecte a pasta na tela inicial."); desenhar(); return; }
  NC_ID = id;
  $("ncInfo").innerHTML = "Linha <b>" + esc(rotuloLinha(id)) + "</b> · obra <b>" + esc(apresentacao(S.obra)) + "</b>";
  $("ncLista").innerHTML = tiposDaObra().concat(listaTipos().filter(t => tiposDaObra().map(normalizar).indexOf(normalizar(t)) < 0)).map(t => '<option value="' + esc(t) + '">').join("");
  $("ncNome").value = ""; $("ncTipo").value = tipoProprio(linhaPorId(id)) || "";
  desenhar();   // o menu da linha volta a mostrar o valor atual
  $("dlgNovaCat").showModal(); $("ncNome").focus();
}
async function confirmarNovaCat(){
  const nome = $("ncNome").value.trim().toUpperCase(), tipo = $("ncTipo").value.trim();
  if (!nome) { $("ncNome").focus(); return; }
  if (!tipo && !confirm("Esta categoria ficará sem Denominação final e aparecerá em (sem tipo) no Resumo. Incluir mesmo assim?")) { $("ncTipo").focus(); return; }
  const id = NC_ID, o = S.obra;
  const jaTem = S.bases.cats.find(([c, ob]) => normalizar(c) === normalizar(nome) && normalizar(ob) === normalizar(o));
  if (!jaTem) {
    // mesma gravação da janela "Categorias": linha nova no BD_Categorias (e, se for o caso, no arquivo de tipos)
    $("catObra").innerHTML = obrasDisponiveis().map(x => '<option value="' + esc(x) + '"' + (normalizar(x) === normalizar(o) ? " selected" : "") + ">" + esc(apresentacao(x)) + "</option>").join("");
    CAT_ARQ = []; CAT_CAIXAS = [{ c: nome, t: igualTipo(tipo), oo: "" }]; TIPOS_NOVOS = []; TIPOS_REM = new Set();
    ETQ = listaEtiquetas().map(e => Object.assign({}, e));
    montarCatExist(); previaCategorias();
    await salvarCategorias();
    if (!S.bases.cats.some(([c, ob]) => normalizar(c) === normalizar(nome) && normalizar(ob) === normalizar(o))) return;   // não gravou: a mensagem de erro já apareceu e a janela continua aberta
  }
  NC_ID = null; $("dlgNovaCat").close();
  const a = alvo(id); if (!a) return;
  const nomeBd = (S.bases.cats.find(([c, ob]) => normalizar(c) === normalizar(nome) && normalizar(ob) === normalizar(o)) || [nome])[0];
  registrar("nova categoria " + nomeBd + " na linha " + rotuloLinha(id));
  a.cat = nomeBd; a.tipo = ""; a.oo = ooPadrao(nomeBd); a.iVisto = true;
  if (id.indexOf("#") < 0) S.regs[+id].catAuto = false;
  marcarAlterado(); atualizarCatsObra(); montarLote(); desenhar();
  mensagem("ok", jaTem ? "A categoria " + nomeBd + " já existia: foi usada na linha." : "Categoria " + nomeBd + " incluída no banco e usada na linha " + rotuloLinha(id) + ".");
}
const igualTipo = t => t ? (listaTipos().find(x => normalizar(x) === normalizar(t)) || t) : "";
$("ncOk").onclick = confirmarNovaCat;
$("ncCancelar").onclick = () => { NC_ID = null; $("dlgNovaCat").close(); };
$("ncNome").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); $("ncTipo").focus(); } });
$("ncTipo").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); confirmarNovaCat(); } });
let TIPO_ID = null;
function abrirOutroTipo(id){
  const cat = catDe(linhaPorId(id)); if (!cat) { desenhar(); return; }
  TIPO_ID = id;
  const ja = new Set(tiposDaCat(cat).map(normalizar));
  $("tipoInfo").innerHTML = "Linha <b>" + esc(rotuloLinha(id)) + "</b> · categoria <b>" + esc(cat) + "</b>";
  $("tipoLista").innerHTML = listaTipos().filter(t => !ja.has(normalizar(t))).map(t => '<option value="' + esc(t) + '">').join("");
  $("tipoNome").value = "";
  desenhar();   // o menu da linha volta a mostrar o tipo atual
  $("dlgTipo").showModal(); $("tipoNome").focus();
}
function confirmarOutroTipo(){
  const t = $("tipoNome").value.trim().toUpperCase();
  if (!t) { $("tipoNome").focus(); return; }
  const id = TIPO_ID; TIPO_ID = null;
  $("dlgTipo").close();
  // mesmo nome de um tipo já existente (sem diferença de acento/maiúscula) usa a grafia existente
  const igual = listaTipos().find(x => normalizar(x) === normalizar(t));
  trocarTipoLinha(id, igual || t);
}
$("tipoOk").onclick = confirmarOutroTipo;
$("tipoCancelar").onclick = () => { TIPO_ID = null; $("dlgTipo").close(); };
$("tipoNome").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); confirmarOutroTipo(); } });
function listaLinhas(ids){
  const rot = ids.map(rotuloLinha);
  return rot.length > 15 ? rot.slice(0, 15).join(", ") + " e mais " + (rot.length - 15) : rot.join(", ");
}
$("btnAplMes").onclick = () => aplicarLote("mes", $("loteMes").value);
$("btnAplCat").onclick = () => aplicarLote("cat", $("loteCat").value);
$("btnAplOO").onclick = () => aplicarLote("oo", $("loteOO").value);
$("btnDividir").onclick = abrirDivisao;
$("btnDesfazer").onclick = () => {
  const i = +Array.from(S.sel)[0].split("#")[0];
  if (!confirm("Remover a divisão e voltar ao lançamento original?")) return;
  registrar("remover divisão da linha " + S.regs[i].LinhaOrigem);
  S.regs[i].div = null; S.sel.clear(); marcarAlterado(); desenhar();
};

$("qtdPartes").onchange = desenharPartes;
$("corpoPartes").addEventListener("input", e => {
  const tr = e.target.closest("tr[data-j]"); if (!tr || !e.target.dataset.k) return;
  DIV.partes[+tr.dataset.j][e.target.dataset.k] = e.target.value;
  atualizarSaldoDiv();
});
$("corpoPartes").addEventListener("change", e => {
  const tr = e.target.closest("tr[data-j]"); if (!tr || !e.target.dataset.k) return;
  DIV.partes[+tr.dataset.j][e.target.dataset.k] = e.target.value;
  atualizarSaldoDiv();
});
$("corpoPartes").addEventListener("click", e => {
  const b = e.target.closest("button[data-saldo]"); if (!b) return;
  const j = +b.dataset.saldo, k = +$("qtdPartes").value;
  DIV.partes[j].valor = "";
  let s = DIV.valor;
  for (let x = 0; x < k; x++) if (x !== j && DIV.partes[x].valor !== "") s -= paraNumero(DIV.partes[x].valor);
  DIV.partes[j].valor = fmtValor(r2(s)).replace(/\./g, "");
  desenharPartes();
});
$("divCancelar").onclick = () => { $("dlgDiv").close(); DIV = null; };
$("divConfirmar").onclick = confirmarDivisao;

window.addEventListener("beforeunload", e => { if (S.alterado) { e.preventDefault(); e.returnValue = ""; } });

$("btnIniciar").onclick = iniciar;
$("btnProcurar").onclick = procurarPastas;
$("btnPB").onclick = () => conectarPasta("bases");
$("btnPE").onclick = () => conectarPasta("extracoes");
$("btnPA").onclick = () => conectarPasta("apuracoes");
$("btnLibPB").onclick = () => liberarPasta("bases");
$("btnLibPE").onclick = () => liberarPasta("extracoes");
$("btnLibPA").onclick = () => liberarPasta("apuracoes");
$("btnContinuar").onclick = async () => { await lerBasesDaPasta(); statusPastas(); if (todasOk()) abrirSeletorObra(); };

$("buscaObra").oninput = desenharListaObras;
$("listaObras").addEventListener("change", () => { $("obraConfirmar").disabled = !document.querySelector('#listaObras input[name=obra]:checked'); });
$("listaObras").addEventListener("dblclick", e => { if (e.target.closest(".obra-item")) $("obraConfirmar").click(); });
$("obraConfirmar").onclick = async () => {
  const inp = document.querySelector('#listaObras input[name=obra]:checked');
  if (!inp) return;
  // Abrir na hora (24/11/2026): a lista na tela pode ser a guardada; a obra só abre com a lista lida da pasta
  if (ESPERA_LISTA || !LISTA_REAL) {
    const nome = LISTA_OBRAS[+inp.value].obra;
    $("obraConfirmar").disabled = true;
    try {
      if (!ESPERA_LISTA) await liberarELerObras();        // pasta ainda não liberada: este clique pede a liberação
      while (ESPERA_LISTA) await ESPERA_LISTA.catch(() => {});
    } catch (e) { mensagem("erro", "Não foi possível ler as pastas: " + e.message); }
    if (!$("dlgObra").open) return;
    const alvo = LISTA_REAL ? (obraMarcada() || nome) : "";
    const ob = alvo ? LISTA_OBRAS.find(o => normalizar(o.obra) === normalizar(alvo)) : null;
    if (!ob) {
      if (LISTA_REAL) mensagem("aviso", "Não foi possível encontrar " + apresentacao(nome) + " nas pastas agora. Escolha de novo na lista.");
      $("obraConfirmar").disabled = !document.querySelector('#listaObras input[name=obra]:checked');
      return;
    }
    abrirObra(ob);
    return;
  }
  abrirObra(LISTA_OBRAS[+inp.value]);
};
$("obraCancelar").onclick = () => {
  $("dlgObra").close();
  if (!S.regs.length) {
    if (ENTRADA_CENTRAL) window.location.href = "../../index.html";
    else irPara("abertura");
  }
};
$("btnAddExt").onclick = () => $("arqExt").click();
$("btnNovaExt").onclick = () => $("arqExt").click();
$("btnAtualizar").onclick = atualizarBase;
document.querySelectorAll("[data-ajuda]").forEach(b => b.onclick = () => { const d = $(b.dataset.ajuda); d.querySelector(".ajuda__busca").value = ""; buscarManual(d, ""); d.showModal(); d.querySelector(".ajuda__texto").scrollTop = 0; d.querySelector(".ajuda__busca").focus(); });
document.querySelectorAll("[data-fechar]").forEach(b => b.onclick = () => $(b.dataset.fechar).close());
document.querySelectorAll(".ajuda__indice").forEach(ind => ind.addEventListener("click", e => {
  const a = e.target.closest("a"); if (!a) return;
  e.preventDefault();
  const alvo = document.getElementById(a.getAttribute("href").slice(1));
  if (alvo) alvo.scrollIntoView({ block: "start" });
  ind.querySelectorAll("a").forEach(x => x.classList.toggle("ativo", x === a));
}));
$("alProvOk").onclick = () => $("dlgAlertaProv").close();
$("altOk").onclick = () => { $("dlgAlt").close(); const d = ALT_DEPOIS; ALT_DEPOIS = null; if (d) setTimeout(d, 150); };
$("altVer").onclick = verAlteradas;
$("btnConferir").onclick = conferirAlteradas;
$("alProvVer").onclick = verProvisorias;
document.querySelectorAll(".menu-card").forEach(b => b.onclick = () => abrirVista(b.dataset.vista));
$("segVista").onclick = e => { const b = e.target.closest("button[data-vista]"); if (b) abrirVista(b.dataset.vista); };
$("menuTrocar").onclick = e => { e.preventDefault(); if (S.modoPasta) abrirSeletorObra(); else $("arquivos").click(); };
// busca nos manuais: mostra só os tópicos que têm o termo e destaca as palavras
const LETRAS = { a: "aáàâãä", e: "eéèêë", i: "iíìîï", o: "oóòôõö", u: "uúùûü", c: "cç" };
function regexBusca(t){
  return new RegExp(Array.from(t).map(ch => { const l = ch.toLowerCase(); const g = LETRAS[normalizar(l).toLowerCase()];
    return g ? "[" + g + "]" : l.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }).join(""), "gi");
}
function buscarManual(dlg, termo){
  const secoes = dlg.querySelectorAll(".ajuda__texto section"), links = dlg.querySelectorAll(".ajuda__indice a");
  secoes.forEach(sec => { if (sec.dataset.orig == null) sec.dataset.orig = sec.innerHTML; sec.innerHTML = sec.dataset.orig; });
  const t = termo.trim();
  let n = 0;
  secoes.forEach((sec, i) => {
    const bate = !t || normalizar(sec.textContent).indexOf(normalizar(t)) >= 0;
    sec.hidden = !bate;
    if (links[i]) links[i].hidden = !bate;
    if (bate && t) {
      n++;
      const rx = regexBusca(t), passo = document.createTreeWalker(sec, NodeFilter.SHOW_TEXT), nos = [];
      while (passo.nextNode()) nos.push(passo.currentNode);
      nos.forEach(no => {
        if (!rx.test(no.nodeValue)) return; rx.lastIndex = 0;
        const frag = document.createElement("span");
        frag.innerHTML = esc(no.nodeValue).replace(regexBusca(esc(t)), m => "<mark>" + m + "</mark>");
        no.parentNode.replaceChild(frag, no);
      });
    }
  });
  dlg.querySelector(".ajuda__res").textContent = t ? (n ? n + " tópico(s) com \"" + t + "\"" : "Nada encontrado") : "";
  const prim = dlg.querySelector("mark"); if (prim) prim.scrollIntoView({ block: "center" }); else dlg.querySelector(".ajuda__texto").scrollTop = 0;
}
document.querySelectorAll(".ajuda__busca").forEach(inp => {
  let tm; inp.addEventListener("input", () => { clearTimeout(tm); tm = setTimeout(() => buscarManual(inp.closest("dialog"), inp.value), 200); });
});
$("pilFoco").onclick = e => { if (e.target.closest("[data-sair]")) { sairFoco(); return; } voltarAoResumo(); };
document.addEventListener("click", () => { $("popFiltros").hidden = true; $("popMeses").hidden = true; $("popCats").hidden = true; $("popCol").hidden = true; $("popColunas").hidden = true; });
$("btnProv").onclick = () => abrirProvisoria(null);
$("btnEditProv").onclick = () => abrirProvisoria(+Array.from(S.sel)[0].split("#")[0]);
$("btnExcProv").onclick = excluirProvisorias;
$("provCancelar").onclick = () => $("dlgProv").close();
$("provSalvar").onclick = salvarProvisoria;
$("faixaBtn").onclick = atualizarBase;
$("faixaX").onclick = esconderFaixa;
$("btnCats").onclick = abrirCategorias;
$("catObra").onchange = () => { montarCatExist(); desenharCatExist(); previaCategorias(); };
$("catExist").addEventListener("change", e => {
  const tr = e.target.closest("tr[data-i]"); if (!tr || e.target.dataset.k !== "oo") return;
  CAT_EXIST[+tr.dataset.i].oo = e.target.value; e.target.classList.toggle("outros", !!e.target.value); previaCategorias();
});
$("catExist").addEventListener("input", e => {
  const tr = e.target.closest("tr[data-i]"); if (!tr || (e.target.dataset.k !== "tipo" && e.target.dataset.k !== "grupo")) return;
  if (e.target.dataset.k === "grupo") CAT_EXIST[+tr.dataset.i].g = e.target.value; else CAT_EXIST[+tr.dataset.i].tipo = e.target.value;
  previaCategorias();
});
// Aplicar um grupo a todas as categorias de uma denominação final (ou a todas as da obra)
function atualizarGrupoLote(){
  const tipos = Array.from(new Set(CAT_EXIST.filter(x => !x.remover).map(x => x.tipo.trim()))).sort((a, b) => a.localeCompare(b, "pt-BR"));
  const sel = $("grLoteTipo"), v = sel.value;
  sel.innerHTML = '<option value="__todas">Todas as categorias da obra</option>' + tipos.map(t => '<option value="' + esc(t) + '">' + (t ? esc(t) : "(sem denominação)") + "</option>").join("");
  sel.value = tipos.indexOf(v) >= 0 || v === "__todas" ? v : "__todas";
}
$("grLoteTipo").addEventListener("mousedown", atualizarGrupoLote);
$("grLoteAplicar").onclick = () => {
  const g = $("grLoteGrupo").value.trim().toUpperCase(), t = $("grLoteTipo").value;
  if (!g) { mensagem("aviso", "Escolha ou digite o grupo (ex.: LOTEAMENTO)."); return; }
  const alvo = CAT_EXIST.filter(x => !x.remover && (t === "__todas" || x.tipo.trim() === t));
  if (!alvo.length) { mensagem("aviso", "Nenhuma categoria nessa denominação."); return; }
  alvo.forEach(x => x.g = g);
  desenharCatExist(); previaCategorias(); $("dlGrupos").innerHTML = listaGrupos().map(x => '<option value="' + esc(x) + '">').join("");
  mensagem("ok", g + " aplicado a " + alvo.length + " categoria(s). Clique em Salvar para gravar.");
};
$("catExist").addEventListener("click", e => {
  const b = e.target.closest("button[data-rem],button[data-volta]"); if (!b) return;
  const i = +(b.dataset.rem != null ? b.dataset.rem : b.dataset.volta);
  CAT_EXIST[i].remover = b.dataset.rem != null;
  if (CAT_EXIST[i].remover) { CAT_EXIST[i].tipo = CAT_EXIST[i].tipoOrig; CAT_EXIST[i].oo = CAT_EXIST[i].ooOrig; CAT_EXIST[i].g = CAT_EXIST[i].gOrig; }
  desenharCatExist(); previaCategorias();
});
$("catCaixas").addEventListener("input", e => {
  const i = e.target.dataset.i, k = e.target.dataset.k; if (i == null || !k) return;
  CAT_CAIXAS[+i][k] = e.target.value; if (k === "oo") e.target.classList.toggle("outros", !!e.target.value); previaCategorias();
});
$("catCaixas").addEventListener("keydown", e => {
  if (e.key !== "Enter" || e.target.dataset.i == null) return;
  e.preventDefault();
  const i = +e.target.dataset.i;
  if (i === CAT_CAIXAS.length - 1) { CAT_CAIXAS.push({ c: "", t: "" }); desenharCaixasCat(); }
  const prox = document.querySelector('#catCaixas input[data-k="c"][data-i="' + (i + 1) + '"]'); if (prox) prox.focus();
});
$("catCaixas").addEventListener("click", e => {
  const b = e.target.closest("button[data-rem]"); if (!b) return;
  CAT_CAIXAS.splice(+b.dataset.rem, 1); if (!CAT_CAIXAS.length) CAT_CAIXAS.push({ c: "", t: "" });
  desenharCaixasCat(); previaCategorias();
});
$("tipoAdd").onclick = adicionarTipo;
$("etqAdd").onclick = adicionarEtiqueta;
$("etqNova").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); adicionarEtiqueta(); } });
$("etqLista").addEventListener("change", e => { const i = e.target.dataset.eg; if (i == null) return; ETQ[+i].entra = e.target.checked; desenharEtiquetas(); previaCategorias(); });
$("etqLista").addEventListener("click", e => {
  const b = e.target.closest("button[data-er],button[data-ev]"); if (!b) return;
  const i = +(b.dataset.er != null ? b.dataset.er : b.dataset.ev);
  if (b.dataset.er != null && ETQ[i].novo) ETQ.splice(i, 1); else ETQ[i].remover = b.dataset.er != null;
  desenharEtiquetas(); desenharCatExist(); desenharCaixasCat(); previaCategorias();
});
$("tipoNovo").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); adicionarTipo(); } });
$("tiposLista").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.trem) TIPOS_REM.add(normalizar(b.dataset.trem));
  else if (b.dataset.tvolta) TIPOS_REM.delete(normalizar(b.dataset.tvolta));
  else if (b.dataset.tcancel != null) TIPOS_NOVOS.splice(+b.dataset.tcancel, 1);
  desenharTipos(); desenharCatExist(); previaCategorias();
});
$("catMais").onclick = () => { CAT_CAIXAS.push({ c: "", t: "" }); desenharCaixasCat(); const ins = document.querySelectorAll('#catCaixas input[data-k="c"]'); ins[ins.length - 1].focus(); };
$("catArquivo").onclick = () => $("arqCat").click();
$("arqCat").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) lerArquivoCategorias(f); };
$("catCancelar").onclick = () => $("dlgCat").close();
$("catSalvar").onclick = salvarCategorias;
$("btnDP").onclick = () => abrirDePara();
$("avisoObras").addEventListener("click", e => { if (e.target.id === "btnAvisoDP") abrirDePara(() => abrirSeletorObra()); });
$("dpCorpo").addEventListener("input", e => {
  const tr = e.target.closest("tr[data-i]"); if (!tr || !e.target.dataset.k) return;
  DP_LINHAS[+tr.dataset.i][e.target.dataset.k] = e.target.value;
  clearTimeout(window.tDP); window.tDP = setTimeout(() => { const foco = document.activeElement, k = foco && foco.dataset.k, i = foco && foco.closest("tr") && foco.closest("tr").dataset.i, pos = foco && foco.selectionStart;
    desenharDePara(); if (k) { const el = document.querySelector('#dpCorpo tr[data-i="' + i + '"] input[data-k="' + k + '"]'); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (x) {} } } }, 400);
});
$("dpCorpo").addEventListener("click", e => {
  const b = e.target.closest("button[data-rem],button[data-ign]"); if (!b) return;
  const i = +(b.dataset.rem != null ? b.dataset.rem : b.dataset.ign);
  if (b.dataset.ign != null) DP_IGN.add(DP_LINHAS[i].proj);
  DP_LINHAS.splice(i, 1); if (!DP_LINHAS.length) DP_LINHAS.push({ proj: "", obra: "", achado: false }); desenharDePara();
});
// escolheu um nome do SAP na busca: sugere a obra se ainda estiver vazia
$("dpCorpo").addEventListener("change", e => {
  const tr = e.target.closest("tr[data-i]"); if (!tr || e.target.dataset.k !== "proj") return;
  const l = DP_LINHAS[+tr.dataset.i];
  if (l && !l.obra.trim()) { l.obra = sugerirObra(l.proj); if (l.obra) desenharDePara(); }
});
$("dpMais").onclick = () => { DP_LINHAS.push({ proj: "", obra: "", achado: false }); desenharDePara(); const ins = document.querySelectorAll('#dpCorpo input[data-k="proj"]'); ins[ins.length - 1].focus(); };
$("dpBusca").oninput = desenharCadastrados;
$("dpCad").addEventListener("click", e => {
  const b = e.target.closest("button[data-remk],button[data-volta]"); if (!b) return;
  if (b.dataset.remk) DP_REM.add(b.dataset.remk); else DP_REM.delete(b.dataset.volta);
  desenharCadastrados(); desenharDePara();
});
$("dpCancelar").onclick = () => $("dlgDP").close();
$("dpSalvar").onclick = salvarDePara;
$("arqExt").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) adicionarExtracao(f); };
$("btnTrocar").onclick = () => {
  if (S.alterado && !confirm("Há alterações não salvas nesta obra. Trocar mesmo assim?")) return;
  if (S.modoPasta) abrirSeletorObra();
  else $("arquivos").click();
};

// Inicialização: a Central elimina apenas as telas redundantes.
// Se o navegador pedir autorização de pastas, mantém-se o fluxo seguro já existente.
/* =====================================================================
   IMPORTAR APURAÇÃO ANTERIOR (planilha que os analistas já usam)
   Casa cada linha pelo Nº Doc (CJI3) e traz Mês, Categoria e OBRA / OUTROS.
   Não inventa nada: só aplica quando o Nº Doc é encontrado e o valor confere.
   ===================================================================== */
let IMPANT = null;
function mesDaPlanilha(v){
  if (v == null || v === "") return "";
  let d = null;
  if (v instanceof Date) d = v;
  else if (typeof v === "number" && v > 30000 && v < 80000) d = new Date(Math.round((v - 25569) * 86400000));
  if (d) { d = new Date(d.getTime() + 12 * 3600000); return MESES_ABR[d.getUTCMonth()] + "/" + String(d.getUTCFullYear()).slice(-2); }
  const t = String(v).trim();
  let m = t.match(/^([A-Za-zç]{3})[a-zç]*\/(\d{2}|\d{4})$/i);
  if (m) { const i = MESES_ABR.map(normalizar).indexOf(normalizar(m[1])); if (i >= 0) return MESES_ABR[i] + "/" + m[2].slice(-2); }
  m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return MESES_ABR[+m[2] - 1] + "/" + m[3].slice(-2);
  m = t.match(/^(\d{1,2})\/(\d{4})$/); if (m) return MESES_ABR[+m[1] - 1] + "/" + m[2].slice(-2);
  m = t.match(/^(\d{4})-(\d{2})/); if (m) return MESES_ABR[+m[2] - 1] + "/" + m[1].slice(-2);
  return "?" + t;
}
async function lerApuracaoAnterior(f){
  const pasta = await abrirXlsx(await f.arrayBuffer());
  const prio = a => ({ "CJI3 - ACUMULADO": 0, "CJI3": 1 })[chaveNome(a.nome)] ?? 2;
  for (const aba of pasta.abas.slice().sort((x, y) => prio(x) - prio(y))) {
    const L = await pasta.lerAba(aba);
    for (let i = 0; i < Math.min(L.length, 40); i++) {
      const n = Array.from(L[i] || [], normalizar);
      const jMes = n.findIndex(x => x === "MES/ANO APURACAO" || x === "MES APURACAO");
      const jCat = n.findIndex(x => x === "CATEGORIA FINAL" || x === "CATEGORIA");
      const jDoc = n.findIndex(x => x === "Nº DOC" || x === "N° DOC" || x === "NO DOC");
      if (jMes < 0 || jCat < 0 || jDoc < 0) continue;
      const jVal = n.indexOf("VALOR"), jOO = n.findIndex(x => x.startsWith("OBRA /")), jProj = n.indexOf("DESCRICAO DO PROJETO");
      const jTxt = n.indexOf("TEXTO PARTIDA"), jFonte = n.indexOf("FONTE");
      if (jVal < 0) throw new Error("coluna Valor não encontrada.");
      const linhas = [];
      for (let k = i + 1; k < L.length; k++) {
        const l = L[k]; if (!l) continue;
        const doc = l[jDoc] == null ? "" : String(l[jDoc]).trim();
        const mes = mesDaPlanilha(l[jMes]), cat = l[jCat] == null ? "" : String(l[jCat]).trim();
        const oo = jOO >= 0 && l[jOO] != null ? String(l[jOO]).trim() : "";
        const valor = paraNumero(l[jVal]);
        if (!doc && !mes && !cat && !valor) continue;
        linhas.push({ linha: k + 1, doc, mes, cat, oo: jOO >= 0 ? valEtiq(oo) : ooPadrao(cat), ooTxt: oo, valor, proj: jProj >= 0 && l[jProj] != null ? String(l[jProj]).trim() : "",
          txt: jTxt >= 0 && l[jTxt] != null ? String(l[jTxt]) : "", fonte: jFonte >= 0 ? normalizar(l[jFonte]) : "" });
      }
      return { aba: aba.nome, linhas, temOO: jOO >= 0, temProj: jProj >= 0 };
    }
  }
  throw new Error("planilha não reconhecida: são necessárias as colunas Nº Doc, Valor, MÊS/ANO APURAÇÃO e CATEGORIA FINAL.");
}
function analisarApuracaoAnterior(lido, nomeArq){
  const mapa = mapaProjetos(), alvoObra = normalizar(S.obra);
  const res = { arq: nomeArq, aba: lido.aba, aplicar: [], iguais: [], conflitos: [], naoAchou: [], valorDif: [], ambiguos: [], semDoc: [], outraObra: { n: 0, v: 0 }, semTrat: { n: 0, v: 0 }, mesRuim: [], catsNovas: new Set(), total: { n: 0, v: 0 } };
  // linhas da planilha desta obra
  const grupos = new Map();
  for (const x of lido.linhas) {
    if (lido.temProj && x.proj) {
      const o = mapa[normalizar(x.proj)];
      if (!o || normalizar(o) !== alvoObra) { res.outraObra.n++; res.outraObra.v += x.valor; continue; }
    }
    if (x.fonte && x.fonte !== "CJI3") { res.outraObra.n++; res.outraObra.v += x.valor; continue; }
    if (!x.mes && !x.cat && !x.oo) { res.semTrat.n++; res.semTrat.v += x.valor; continue; }
    res.total.n++; res.total.v += x.valor;
    if (x.mes && x.mes[0] === "?") { res.mesRuim.push(x); continue; }
    if (!x.doc) { res.semDoc.push(x); continue; }
    const k = normalizar(x.doc);
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(x);
  }
  // lançamentos CJI3 da apuração por Nº Doc
  const porDoc = new Map();
  S.regs.forEach((r, i) => { if (r.prov || r.Fonte !== "CJI3" || !r.NumDoc) return; const k = normalizar(r.NumDoc); if (!porDoc.has(k)) porDoc.set(k, []); porDoc.get(k).push(i); });
  const catsObra = new Set(catsBDObra().map(normalizar));
  const tratado = r => !!(r.mes || r.cat || (r.div && r.div.length) || r.oo);
  const igualA = (r, prop) => {
    if (prop.div) return !!r.div && r.div.length === prop.div.length && r.div.every((p, j) => p.mes === prop.div[j].mes && normalizar(p.cat) === normalizar(prop.div[j].cat) && Math.abs(p.valor - prop.div[j].valor) < 0.005 && (p.oo || "") === prop.div[j].oo);
    return !r.div && (r.mes || "") === prop.mes && normalizar(r.cat) === normalizar(prop.cat) && (r.oo || "") === prop.oo;
  };
  const propor = (i, G) => {
    const r = S.regs[i];
    let prop;
    if (G.length === 1) prop = { i, mes: G[0].mes, cat: G[0].cat, oo: G[0].oo, G };
    else {
      // mesma linha do SAP repartida em várias linhas na planilha = divisão (valores da planilha; centavos de arredondamento vão na última parte)
      const partes = G.map((x, j) => ({ n: j + 1, mes: x.mes, cat: x.cat, oo: x.oo, valor: r2(x.valor), obs: "" }));
      const soma = partes.slice(0, -1).reduce((a, p) => a + p.valor, 0);
      partes[partes.length - 1].valor = r2(Number(r.Valor) - soma);
      prop = { i, div: partes, G };
    }
    G.forEach(x => { if (x.cat && !catsObra.has(normalizar(x.cat))) res.catsNovas.add(x.cat); });
    if (igualA(r, prop)) res.iguais.push(prop);
    else if (tratado(r)) res.conflitos.push(prop);
    else res.aplicar.push(prop);
  };
  for (const [k, G] of grupos) {
    const somaG = G.reduce((a, x) => a + x.valor, 0);
    const R = porDoc.get(k) || [];
    if (!R.length) { res.naoAchou.push({ G, soma: somaG }); continue; }
    if (R.length === 1) {
      const r = S.regs[R[0]];
      if (Math.abs(somaG - Number(r.Valor)) > 0.01) { res.valorDif.push({ G, soma: somaG, r }); continue; }
      propor(R[0], G);
      continue;
    }
    // Nº Doc repetido na extração: casa linha a linha pelo valor exato
    const livres = R.slice(), pares = [];
    let ok = true;
    for (const x of G) {
      const j = livres.findIndex(i => Math.abs(Number(S.regs[i].Valor) - x.valor) < 0.005);
      if (j < 0) { ok = false; break; }
      pares.push([livres[j], x]); livres.splice(j, 1);
    }
    if (!ok) { res.ambiguos.push({ G, soma: somaG, n: R.length }); continue; }
    pares.forEach(([i, x]) => propor(i, [x]));
  }
  return res;
}
function linhaImp(x){
  return "<tr><td>" + x.linha + "</td><td>" + esc(x.doc) + '</td><td class="txt" style="max-width:240px">' + esc(x.txt) + "</td><td>" + esc(x.mes) + "</td><td>" + esc(x.cat) + "</td><td>" + esc(rotEtiq(x.oo)) + '</td><td class="num">' + fmtValor(x.valor) + "</td></tr>";
}
function desenharImpAnt(){
  const R = IMPANT.res, soma = l => l.reduce((a, p) => a + p.G.reduce((b, x) => b + x.valor, 0), 0);
  const somaG = l => l.reduce((a, p) => a + p.soma, 0);
  const substituir = $("impAntSubst").checked;
  const nApl = R.aplicar.length + (substituir ? R.conflitos.length : 0);
  const sec = (tit, cls, lista, linhas) => lista.length ? '<details class="imp-sec ' + cls + '"><summary>' + tit + '</summary><div class="previa"><table class="tab tab--mini"><thead><tr><th>Linha planilha</th><th>Nº Doc</th><th>Texto</th><th>Mês</th><th>Categoria</th><th>Obra/Outros</th><th class="num">Valor</th></tr></thead><tbody>' + linhas + "</tbody></table></div></details>" : "";
  const gl = l => l.slice(0, 300).map(p => (p.G || [p]).map(linhaImp).join("")).join("");
  $("impAntRes").innerHTML =
    "<p><b>" + esc(R.arq) + "</b> · aba " + esc(R.aba) + " · obra <b>" + esc(S.obra) + "</b>: " + R.total.n.toLocaleString("pt-BR") + " linhas tratadas (R$ " + fmtValor(R.total.v) + ").</p>" +
    '<div class="imp-kpis">' +
      '<div class="imp-kpi ok"><b>' + R.aplicar.length.toLocaleString("pt-BR") + "</b>serão preenchidas<small>R$ " + fmtValor(soma(R.aplicar)) + "</small></div>" +
      '<div class="imp-kpi"><b>' + R.iguais.length.toLocaleString("pt-BR") + "</b>já estão iguais<small>R$ " + fmtValor(soma(R.iguais)) + "</small></div>" +
      '<div class="imp-kpi' + (R.conflitos.length ? " w" : "") + '"><b>' + R.conflitos.length.toLocaleString("pt-BR") + "</b>já tratadas de outra forma<small>R$ " + fmtValor(soma(R.conflitos)) + "</small></div>" +
      '<div class="imp-kpi' + (R.naoAchou.length + R.valorDif.length + R.ambiguos.length + R.semDoc.length + R.mesRuim.length ? " dv" : "") + '"><b>' + (R.naoAchou.length + R.valorDif.length + R.ambiguos.length + R.semDoc.length + R.mesRuim.length).toLocaleString("pt-BR") + "</b>não aplicadas (ver abaixo)<small>R$ " + fmtValor(somaG(R.naoAchou) + somaG(R.valorDif) + somaG(R.ambiguos) + R.semDoc.reduce((a, x) => a + x.valor, 0) + R.mesRuim.reduce((a, x) => a + x.valor, 0)) + "</small></div>" +
    "</div>" +
    (R.conflitos.length ? '<label class="imp-subst"><input type="checkbox" id="impAntSubst2"' + (substituir ? " checked" : "") + "> Substituir também as " + R.conflitos.length + " linha(s) que já foram tratadas de outra forma na ferramenta (veja a lista abaixo)</label>" : "") +
    (R.catsNovas.size ? '<div class="alerta">⚠ ' + R.catsNovas.size + " categoria(s) da planilha não estão no BD_Categorias desta obra: <b>" + Array.from(R.catsNovas).map(esc).join("</b>, <b>") + "</b>. O nome é trazido igual à planilha (é o nome que o Gerencial usa). Para aparecerem na lista de categorias, cadastre em <b>Categorias</b>.</div>" : "") +
    '<p class="muted">Ficam de fora: ' + R.outraObra.n.toLocaleString("pt-BR") + " linha(s) de outras obras/fontes (R$ " + fmtValor(R.outraObra.v) + ") e " + R.semTrat.n.toLocaleString("pt-BR") + " linha(s) sem mês e sem categoria na planilha (R$ " + fmtValor(R.semTrat.v) + ").</p>" +
    sec("✓ Serão preenchidas (" + R.aplicar.length + ")", "", R.aplicar, gl(R.aplicar)) +
    sec("⚠ Já tratadas de outra forma na ferramenta (" + R.conflitos.length + ")", "w", R.conflitos, R.conflitos.slice(0, 300).map(p => {
      const r = S.regs[p.i]; const atual = r.div ? r.div.map(q => q.mes + " · " + q.cat + " · " + fmtValor(q.valor)).join(" | ") : (r.mes || "—") + " · " + (r.cat || "—") + (r.oo ? " · " + r.oo : "");
      return p.G.map(linhaImp).join("") + '<tr class="atual"><td colspan="7">Hoje na ferramenta: ' + esc(atual) + "</td></tr>";
    }).join("")) +
    sec("✕ Nº Doc não encontrado nas extrações desta obra (" + R.naoAchou.length + ")", "dv", R.naoAchou, gl(R.naoAchou)) +
    sec("✕ Valor diferente do SAP (" + R.valorDif.length + ")", "dv", R.valorDif, R.valorDif.slice(0, 300).map(p => p.G.map(linhaImp).join("") + '<tr class="atual"><td colspan="7">Na extração: R$ ' + fmtValor(p.r.Valor) + " · soma na planilha R$ " + fmtValor(p.soma) + "</td></tr>").join("")) +
    sec("✕ Nº Doc repetido na extração e valores não coincidem (" + R.ambiguos.length + ")", "dv", R.ambiguos, gl(R.ambiguos)) +
    sec("✕ Sem Nº Doc (" + R.semDoc.length + ")", "dv", R.semDoc, R.semDoc.map(linhaImp).join("")) +
    sec("✕ Mês ilegível (" + R.mesRuim.length + ")", "dv", R.mesRuim, R.mesRuim.map(linhaImp).join(""));
  const c2 = $("impAntSubst2"); if (c2) c2.onchange = () => { $("impAntSubst").checked = c2.checked; desenharImpAnt(); };
  $("impAntAplicar").disabled = !nApl;
  $("impAntAplicar").textContent = nApl ? "Aplicar em " + nApl.toLocaleString("pt-BR") + " linha(s)" : "Nada para aplicar";
}
function abrirImpAnt(){
  if (!S.regs.length) { mensagem("aviso", "Abra uma obra antes."); return; }
  IMPANT = null; $("impAntArq").value = ""; $("impAntRes").innerHTML = ""; $("impAntSubst").checked = false;
  $("impAntAplicar").disabled = true; $("impAntAplicar").textContent = "Aplicar";
  $("impAntObra").textContent = apresentacao(S.obra);
  $("dlgImpAnt").showModal();
}
async function escolherImpAnt(){
  const f = $("impAntArq").files[0]; if (!f) return;
  $("carregando").textContent = "Lendo " + f.name + "…"; $("carregando").style.display = "flex"; await espera();
  try { IMPANT = { res: analisarApuracaoAnterior(await lerApuracaoAnterior(f), f.name) }; desenharImpAnt(); }
  catch (e) { mensagem("erro", "Não foi possível ler a planilha: " + e.message); }
  finally { $("carregando").style.display = "none"; $("carregando").textContent = "Lendo arquivos…"; }
}
function aplicarImpAnt(){
  const R = IMPANT.res, lista = R.aplicar.concat($("impAntSubst").checked ? R.conflitos : []);
  if (!lista.length) return;
  registrar("importar apuração anterior (" + lista.length + " linhas)");
  S.regs.forEach(r => r.imp = false);
  for (const p of lista) {
    const r = S.regs[p.i];
    if (p.div) { r.div = p.div.map(q => Object.assign({}, q)); r.mes = ""; r.cat = ""; r.oo = ""; }
    else { r.div = null; r.mes = p.mes; r.cat = p.cat; r.oo = p.oo; }
    r.catAuto = false; r.imp = true; r.tipo = "";   // categoria vinda da planilha: tipo volta ao padrão dela
  }
  marcarAlterado(); atualizarCatsObra(); montarLote();
  $("dlgImpAnt").close();
  S.filtros.clear(); S.filtros.add("imp"); S.pagina = 0; desenhar();
  mensagem("ok", lista.length.toLocaleString("pt-BR") + " linha(s) preenchidas com o mês, a categoria e OBRA/OUTROS da planilha (filtro Importadas). Confira e clique em Salvar apuração. Ctrl+Z desfaz.");
}
$("btnImpAnt").onclick = abrirImpAnt;
$("impAntArq").onchange = escolherImpAnt;
$("impAntCancelar").onclick = () => $("dlgImpAnt").close();
$("impAntAplicar").onclick = aplicarImpAnt;

/* =====================================================================
   GERAR BD PELAS PLANILHAS DOS ANALISTAS
   Lê todas as planilhas de apuração de uma pasta (uma por obra, código
   da obra no fim do nome: "20260914 - CJI3 - VISTA.xlsx") e monta:
   categorias (BD_Categorias), etiqueta padrão e tipo de custo (aba RESUMO).
   Não inventa: o que não tiver correspondência segura vira pendência.
   ===================================================================== */
// código no nome do arquivo -> obra (Conexão BI do De-Para) e modelo da planilha
const CONEXAO_EXCEL = [
  ["STM", "SANTA MARIA", "Novo"], ["PQV", "PARQUE VITÓRIA", "Antigo"], ["ELD", "ELDORADO", "Antigo"],
  ["ESM", "ESMERALDAS", "Novo"], ["FIVE", "FIVE FUNADA", "Novo"], ["BEM VIVER", "BEM VIVER PRUDENTE", "Novo"],
  ["RMM", "MOINHO 1", "Novo"], ["JDM", "MANTIQUEIRA", "Novo"], ["FLO", "FLORATTA", "Novo"],
  ["VISTA", "VISTA DA SERRA", "Novo"], ["SURIB", "SMART URBA RIBEIRÃO", "Novo"], ["VOT", "RESERVA VOTORANTIM", "Novo"]
];
const chaveNome = v => String(v == null ? "" : v).replace(/\s+/g, " ").trim().toUpperCase();   // igual ao SUMIF do Excel (sem ignorar acento)
function codigoDoArquivo(nome){
  const base = String(nome).replace(/\.[^.]+$/, "");
  const i = base.lastIndexOf("-");
  return chaveNome(i >= 0 ? base.slice(i + 1) : "");
}
function conexaoDoCodigo(cod){
  const x = CONEXAO_EXCEL.find(([c]) => chaveNome(c) === cod);
  if (!x) return null;
  const naBase = obrasDisponiveis().find(o => normalizar(o) === normalizar(x[1]));
  return { codigo: x[0], obra: naBase || x[1], noDePara: !!naBase, modelo: x[2] };
}
let PASTA_PLAN = null;
async function pastaPlanilhas(trocar){
  if (!PASTA_PLAN) PASTA_PLAN = await dbGet("pastas", "planilhas");
  if (PASTA_PLAN && !trocar) {
    if ((await permissao(PASTA_PLAN, "read", true)) === "granted") return PASTA_PLAN;
  }
  // a janela já abre dentro de "03 Custos CJI3 ME2L" quando a pasta da equipe está conectada
  const cji3 = window.UCPastas ? await UCPastas.pasta("cji3") : null;
  const h = await window.showDirectoryPicker(cji3 ? { startIn: cji3, mode: "read" } : { id: "planilhas", mode: "read" });
  PASTA_PLAN = h; await dbPut("pastas", "planilhas", h);
  return h;
}
// aba de lançamentos: "CJI3 - ACUMULADO" ou, se não existir, "CJI3" (sempre conferindo os cabeçalhos)
async function lerLancamentosAnalista(pasta){
  const nomes = ["CJI3 - ACUMULADO", "CJI3"];
  for (const alvo of nomes) {
    const aba = pasta.abas.find(a => chaveNome(a.nome) === alvo);
    if (!aba) continue;
    const L = await pasta.lerAba(aba);
    for (let i = 0; i < Math.min(L.length, 40); i++) {
      const n = Array.from(L[i] || [], normalizar);
      const jMes = n.findIndex(x => x === "MES/ANO APURACAO"), jEt = n.findIndex(x => x.replace(/\s/g, "") === "OBRA/OUTROS"), jCat = n.indexOf("CATEGORIA FINAL");
      if (jMes < 0 || jCat < 0) continue;
      return { aba: aba.nome, L, cab: i, jMes, jEt, jCat };
    }
    return { erro: "a aba " + aba.nome + " não tem os cabeçalhos MÊS/ANO APURAÇÃO e CATEGORIA FINAL" };
  }
  return { erro: "não tem a aba CJI3 - ACUMULADO (nem CJI3)" };
}
// RESUMO: col. de marcação (CATEGORIA / ATIVIDADE) + nome à direita.
// Uma ATIVIDADE pertence à CATEGORIA (tipo) anterior mais próxima somente se algum SUBTOTAL dessa linha de CATEGORIA, em qualquer coluna, inclui a linha.
async function lerResumoAnalista(pasta){
  const aba = pasta.abas.find(a => chaveNome(a.nome) === "RESUMO");
  if (!aba) return { erro: "não tem a aba RESUMO" };
  const L = await pasta.lerAba(aba, true), F = L.f || [];
  const linhas = [], semMarca = new Map();
  for (let i = 0; i < L.length; i++) {
    const l = L[i]; if (!l) continue;
    let m = -1;
    for (let j = 0; j < Math.min(l.length, 30); j++) { const v = normalizar(l[j]); if (v === "CATEGORIA" || v === "ATIVIDADE" || v === "OBRA") { m = j; break; } }
    if (m < 0) { for (let j = 0; j < Math.min(l.length, 6); j++) if (typeof l[j] === "string" && l[j].trim()) { semMarca.set(chaveNome(l[j]), i + 1); break; } continue; }
    let nome = "";
    for (let j = m + 1; j < Math.min(l.length, m + 6); j++) { if (l[j] != null && typeof l[j] === "string" && l[j].trim()) { nome = l[j]; break; } }
    const tipoLinha = normalizar(l[m]), ranges = [];
    if (tipoLinha === "CATEGORIA") for (const f of (F[i] || [])) {
      if (!f) continue;
      for (const x of f.matchAll(/SUBTOTAL\(\s*(?:9|109)\s*,\s*\$?[A-Z]{1,3}\$?(\d+)\s*:\s*\$?[A-Z]{1,3}\$?(\d+)\s*\)/gi)) ranges.push([+x[1], +x[2]]);
    }
    linhas.push({ r: i + 1, tipoLinha, nome: String(nome).trim(), ranges, col: indiceParaLetra(m) });
  }
  if (!linhas.some(x => x.tipoLinha === "CATEGORIA")) return { erro: "a aba RESUMO não tem linhas marcadas como CATEGORIA" };
  const tipos = new Map(), semTipo = [], conflitos = [], vazias = [];
  let cat = null;
  for (const x of linhas) {
    if (x.tipoLinha === "CATEGORIA") { cat = x; continue; }
    if (x.tipoLinha !== "ATIVIDADE") continue;
    if (!x.nome) { vazias.push(x.r); continue; }
    const k = chaveNome(x.nome);
    const dentro = cat && cat.ranges.some(([a, b]) => x.r >= a && x.r <= b);
    if (!dentro) { semTipo.push({ nome: x.nome, linha: x.r, motivo: cat ? "fora dos subtotais de " + cat.nome + " (linha " + cat.r + ")" : "sem linha CATEGORIA acima" }); continue; }
    const tipo = cat.nome.replace(/\.+$/, "").trim();
    const ja = tipos.get(k);
    if (ja && chaveNome(ja.tipo) !== chaveNome(tipo)) { conflitos.push({ nome: x.nome, tipos: [ja.tipo + " (linha " + ja.linha + ")", tipo + " (linha " + x.r + ")"] }); ja.conflito = true; continue; }
    if (!ja) tipos.set(k, { nome: x.nome.trim(), tipo, linha: x.r, linhaCat: cat.r });
  }
  conflitos.forEach(c => tipos.delete(chaveNome(c.nome)));
  return { aba: aba.nome, tipos, semTipo, conflitos, vazias, semMarca, nCategorias: linhas.filter(x => x.tipoLinha === "CATEGORIA").length, marcaCol: (linhas[0] || {}).col };
}
function indiceParaLetra(i){ let s = ""; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
async function analisarPlanilhaAnalista(arquivo){
  const cod = codigoDoArquivo(arquivo.name);
  const r = { arquivo: arquivo.name, data: arquivo.lastModified, codigo: cod, erros: [], avisos: [] };
  const cx = conexaoDoCodigo(cod);
  if (!cod || !cx) { r.erros.push("código \"" + cod + "\" no fim do nome não está na tabela de obras"); return r; }
  Object.assign(r, cx);
  if (cx.modelo !== "Novo") { r.erros.push(apresentacao(cx.obra) + " usa o modelo antigo de planilha e fica fora desta importação"); r.antigo = true; return r; }
  if (!cx.noDePara) { r.erros.push("a obra " + cx.obra + " (código " + cx.codigo + ") não está no De_Para_Empreendimentos (coluna Conexão BI)"); return r; }
  const pasta = await abrirXlsx(await arquivo.arrayBuffer());
  const lan = await lerLancamentosAnalista(pasta);
  if (lan.erro) { r.erros.push(lan.erro); return r; }
  const res = await lerResumoAnalista(pasta);
  if (res.erro) { r.erros.push(res.erro); return r; }
  r.abaLanc = lan.aba; r.abaResumo = res.aba; r.resumo = res;
  // lançamentos: categoria, mês e etiqueta
  const cats = new Map(); let n = 0, semCat = 0, semMes = 0; const meses = new Set(), etqs = new Map();
  for (let i = lan.cab + 1; i < lan.L.length; i++) {
    const l = lan.L[i]; if (!l) continue;
    const cat = l[lan.jCat] == null ? "" : String(l[lan.jCat]).trim();
    const mes = mesDaPlanilha(l[lan.jMes]);
    const et = lan.jEt >= 0 ? valEtiq(l[lan.jEt]) : "";
    if (!cat && !mes && !et) continue;
    n++;
    if (!cat) { semCat++; continue; }
    if (!mes) semMes++; else meses.add(mes);
    const k = chaveNome(cat);
    const c = cats.get(k) || { nome: cat, n: 0, etq: new Map(), semEtq: 0 };
    c.n++;
    if (et) { c.etq.set(et, (c.etq.get(et) || 0) + 1); etqs.set(et, (etqs.get(et) || 0) + 1); } else c.semEtq++;
    cats.set(k, c);
  }
  r.nLanc = n; r.semCat = semCat; r.semMes = semMes; r.etqs = etqs;
  r.meses = Array.from(meses).filter(m => m[0] !== "?").sort((a, b) => chaveMes(a) - chaveMes(b));
  r.mesesRuins = Array.from(meses).filter(m => m[0] === "?");
  r.cats = cats;
  return r;
}
// junta lançamentos e RESUMO e compara com o BD atual
function planoBD(analises){
  const conhecidas = new Set(listaEtiquetas().map(e => normalizar(e.nome)));
  const plano = { obras: [], novasCats: [], preencherEtq: [], novosTipos: [], conflitos: [], etqDesconhecidas: new Map() };
  const porObra = new Map();
  for (const a of analises.filter(a => !a.erros.length)) {
    const ja = porObra.get(normalizar(a.obra));
    if (ja) { const [novo, velho] = a.data >= ja.data ? [a, ja] : [ja, a]; velho.erros.push("ignorado: existe arquivo mais recente da mesma obra (" + novo.arquivo + ")"); porObra.set(normalizar(a.obra), novo); }
    else porObra.set(normalizar(a.obra), a);
  }
  for (const a of porObra.values()) {
    const o = { a, novas: 0, existentes: 0, tipos: 0, tiposNovos: 0, semTipo: [], soResumo: 0, misturadas: [] };
    const bdObra = new Map(S.bases.cats.filter(([, ob]) => normalizar(ob) === normalizar(a.obra)).map(x => [chaveNome(x[0]), x]));
    // categorias = CATEGORIA FINAL usadas + ATIVIDADES do RESUMO (estrutura planejada da obra)
    const todas = new Map();
    a.cats.forEach((c, k) => todas.set(k, { nome: c.nome, c }));
    a.resumo.tipos.forEach((t, k) => { if (!todas.has(k)) { todas.set(k, { nome: t.nome, c: null }); o.soResumo++; } });
    for (const [k, x] of todas) {
      // etiqueta padrão: a única etiqueta usada na categoria; mais de uma = sem padrão (conflito)
      let etq = "";
      if (x.c && x.c.etq.size === 1) etq = Array.from(x.c.etq.keys())[0];
      else if (x.c && x.c.etq.size > 1) { o.misturadas.push({ nome: x.nome, det: Array.from(x.c.etq).map(([e, n]) => e + " " + n).join(" · ") + (x.c.semEtq ? " · sem etiqueta " + x.c.semEtq : "") }); }
      if (etq && !conhecidas.has(normalizar(etq))) { plano.etqDesconhecidas.set(etq, (plano.etqDesconhecidas.get(etq) || 0) + 1); etq = ""; }
      const t = a.resumo.tipos.get(k);
      const bd = bdObra.get(k);
      if (!bd) { plano.novasCats.push({ obra: a.obra, cat: x.nome, etq, origem: x.c ? "lançamentos" : "só no RESUMO" }); o.novas++; }
      else {
        o.existentes++;
        if (etq && !bd[2]) plano.preencherEtq.push({ obra: a.obra, cat: bd[0], etq });
        else if (etq && bd[2] && normalizar(bd[2]) !== normalizar(etq)) plano.conflitos.push({ obra: a.obra, cat: bd[0], txt: "etiqueta no BD " + bd[2] + " × planilha " + etq + " (mantido o BD)" });
      }
      if (t) {
        o.tipos++;
        const atual = tipoDe(bd ? bd[0] : x.nome, a.obra);
        if (!atual) { plano.novosTipos.push({ obra: a.obra, cat: bd ? bd[0] : x.nome.toUpperCase(), tipo: t.tipo }); o.tiposNovos++; }
        else if (normalizar(atual) !== normalizar(t.tipo)) plano.conflitos.push({ obra: a.obra, cat: x.nome, txt: "tipo no cadastro " + atual + " × RESUMO " + t.tipo + " (mantido o cadastro)" });
      } else if (x.c) o.semTipo.push(x.nome);
    }
    a.resumo.conflitos.forEach(c => plano.conflitos.push({ obra: a.obra, cat: c.nome, txt: "aparece em mais de um tipo no RESUMO: " + c.tipos.join(" e ") + " (sem tipo)" }));
    plano.obras.push(o);
  }
  return plano;
}
let GBD = null;
async function abrirGerarBD(trocar){
  if (!S.arqBases.cats) { mensagem("erro", "O BD_Categorias não foi encontrado na pasta Categorias. Conecte a pasta na tela inicial."); return; }
  let pasta;
  try { pasta = await pastaPlanilhas(trocar); } catch (e) { if (e.name !== "AbortError") mensagem("erro", "Não foi possível abrir a pasta: " + e.message); return; }
  $("carregando").textContent = "Lendo as planilhas dos analistas…"; $("carregando").style.display = "flex"; await espera();
  try {
    const analises = [];
    for await (const ent of pasta.values()) {
      if (ent.kind !== "file" || !/\.xls[xm]$/i.test(ent.name) || /^~\$/.test(ent.name)) continue;
      $("carregando").textContent = "Lendo " + ent.name + "…"; await espera();
      try { analises.push(await analisarPlanilhaAnalista(await ent.getFile())); }
      catch (e) { analises.push({ arquivo: ent.name, codigo: codigoDoArquivo(ent.name), erros: ["não foi possível ler: " + e.message], avisos: [] }); }
    }
    GBD = { pasta: pasta.name, analises, plano: planoBD(analises) };
    desenharGerarBD();
    $("dlgGBD").showModal();
  } catch (e) { mensagem("erro", "Não foi possível ler a pasta: " + e.message); }
  finally { $("carregando").style.display = "none"; $("carregando").textContent = "Lendo arquivos…"; }
}
function desenharGerarBD(){
  const P = GBD.plano, A = GBD.analises;
  const sec = (tit, cls, cab, linhas) => linhas.length ? '<details class="imp-sec ' + cls + '"><summary>' + tit + '</summary><div class="previa"><table class="tab tab--mini"><thead><tr>' + cab.map(c => "<th>" + c + "</th>").join("") + "</tr></thead><tbody>" + linhas.join("") + "</tbody></table></div></details>" : "";
  const tr = cols => "<tr>" + cols.map(c => "<td>" + c + "</td>").join("") + "</tr>";
  const ok = P.obras.map(o => tr([
    "<b>" + esc(apresentacao(o.a.obra)) + "</b><br><small class=\"muted\">" + esc(o.a.arquivo) + " · código " + esc(o.a.codigo) + "</small>",
    esc(o.a.abaLanc) + " / " + esc(o.a.abaResumo),
    o.a.nLanc.toLocaleString("pt-BR") + (o.a.semCat ? '<br><small class="w">' + o.a.semCat + " sem categoria</small>" : ""),
    (o.a.meses.length ? esc(o.a.meses[0]) + " a " + esc(o.a.meses[o.a.meses.length - 1]) : "—") + (o.a.semMes ? '<br><small class="w">' + o.a.semMes + " sem mês</small>" : ""),
    (o.novas + o.existentes) + " (" + o.novas + " novas" + (o.soResumo ? ", " + o.soResumo + " só no RESUMO" : "") + ")",
    o.tipos + " com tipo (" + o.tiposNovos + " novos)" + (o.semTipo.length ? '<br><small class="w">' + o.semTipo.length + " sem tipo seguro</small>" : ""),
    Array.from(o.a.etqs).map(([e, n]) => esc(e) + " " + n.toLocaleString("pt-BR")).join("<br>") || "—"
  ]));
  const ruins = A.filter(a => a.erros.length).map(a => tr([esc(a.arquivo), esc(a.codigo || "—"), esc(a.erros.join("; "))]));
  const semTipo = [];
  P.obras.forEach(o => {
    o.semTipo.forEach(n => { const st = o.a.resumo.semTipo.find(x => chaveNome(x.nome) === chaveNome(n)); const lm = o.a.resumo.semMarca.get(chaveNome(n)); semTipo.push(tr([esc(apresentacao(o.a.obra)), esc(n), st ? "RESUMO linha " + st.linha + ": " + esc(st.motivo) : lm ? "RESUMO linha " + lm + ": sem marcação CATEGORIA/ATIVIDADE (fora da estrutura de tipos)" : "não está no RESUMO"])); });
  });
  const mist = []; P.obras.forEach(o => o.misturadas.forEach(m => mist.push(tr([esc(apresentacao(o.a.obra)), esc(m.nome), esc(m.det)]))));
  const nGrava = P.novasCats.length + P.preencherEtq.length + P.novosTipos.length;
  $("gbdRes").innerHTML =
    '<p>Pasta <b>' + esc(GBD.pasta) + "</b> · " + A.length + " arquivo(s) · " + P.obras.length + " obra(s) prontas · " + ruins.length + ' com pendência. <a href="#" id="gbdTrocar">Trocar pasta</a></p>' +
    '<div class="imp-kpis">' +
      '<div class="imp-kpi ok"><b>' + P.novasCats.length + "</b>categorias novas</div>" +
      '<div class="imp-kpi ok"><b>' + P.novosTipos.length + "</b>tipos de custo a cadastrar</div>" +
      '<div class="imp-kpi"><b>' + P.preencherEtq.length + "</b>etiquetas padrão a preencher</div>" +
      '<div class="imp-kpi' + (P.conflitos.length + semTipo.length ? " w" : "") + '"><b>' + (P.conflitos.length + semTipo.length) + "</b>pendências (ver abaixo)</div>" +
    "</div>" +
    (ok.length ? '<div class="previa"><table class="tab tab--mini"><thead><tr><th>Obra identificada</th><th>Abas lidas</th><th class="num">Lançamentos</th><th>Meses</th><th>Categorias</th><th>Tipo (RESUMO)</th><th>Etiquetas</th></tr></thead><tbody>' + ok.join("") + "</tbody></table></div>" : "") +
    (P.etqDesconhecidas.size ? '<div class="alerta">⚠ Etiqueta(s) que não existem no cadastro: <b>' + Array.from(P.etqDesconhecidas.keys()).map(esc).join("</b>, <b>") + "</b>. Não foram usadas como padrão; cadastre em Etiquetas se forem válidas e gere novamente.</div>" : "") +
    sec("✕ Arquivos não importados (" + ruins.length + ")", "dv", ["Arquivo", "Código", "Motivo"], ruins) +
    sec("⚠ Categorias sem tipo seguro no RESUMO (" + semTipo.length + ")", "w", ["Obra", "Categoria", "Por quê"], semTipo) +
    sec("⚠ Conflitos (" + P.conflitos.length + ")", "w", ["Obra", "Categoria", "Conflito"], P.conflitos.map(c => tr([esc(apresentacao(c.obra)), esc(c.cat), esc(c.txt)]))) +
    sec("ℹ Categorias com etiquetas diferentes nas linhas (ficam sem etiqueta padrão) (" + mist.length + ")", "", ["Obra", "Categoria", "Linhas por etiqueta"], mist) +
    sec("✓ Categorias novas (" + P.novasCats.length + ")", "", ["Obra", "Categoria", "Etiqueta padrão", "Origem"], P.novasCats.map(c => tr([esc(apresentacao(c.obra)), esc(c.cat), esc(c.etq || "(sem etiqueta)"), esc(c.origem)]))) +
    sec("✓ Tipos de custo a cadastrar (" + P.novosTipos.length + ")", "", ["Obra", "Categoria", "Tipo"], P.novosTipos.map(c => tr([esc(apresentacao(c.obra)), esc(c.cat), esc(c.tipo)])));
  $("gbdTrocar").onclick = e => { e.preventDefault(); $("dlgGBD").close(); abrirGerarBD(true); };
  $("gbdGravar").disabled = !nGrava;
  $("gbdGravar").textContent = nGrava ? "Gravar no BD (" + nGrava + ")" : "Nada novo para gravar";
}
async function gravarGerarBD(){
  if (soVer()) return;
  const P = GBD.plano;
  $("gbdGravar").disabled = true;
  try {
    await liberarGravacaoBases();
    const KOO = "OBRA / OUTROS";
    if (P.novasCats.length || P.preencherEtq.length) {
      const preencher = new Map(P.preencherEtq.map(x => [normalizar(x.cat) + "|" + normalizar(x.obra), x.etq]));
      const existentes = new Set(S.bases.cats.map(([c, o]) => chaveNome(c) + "|" + normalizar(o)));
      const novas = P.novasCats.filter(x => !existentes.has(chaveNome(x.cat) + "|" + normalizar(x.obra)));
      await reescreverTabelaXlsx(S.arqBases.cats, nomes => nomes.indexOf("CATEGORIA FINAL") >= 0 && nomes.indexOf("OBRA") >= 0, null,
        d => d.map(r => { const k = normalizar(r["CATEGORIA FINAL"]) + "|" + normalizar(r["OBRA"]); if (preencher.has(k) && !String(r[KOO] || "").trim()) r[KOO] = preencher.get(k); return r; })
              .concat(novas.map(x => ({ "CATEGORIA FINAL": chaveNome(x.cat), "OBRA": nomeObraNaBase(x.obra), [KOO]: x.etq || "" }))), [KOO]);
    }
    if (P.novosTipos.length) {
      const linhas = P.novosTipos.map(x => ({ tipo: x.tipo, cat: chaveNome(x.cat), obra: nomeObraNaBase(x.obra) }));
      if (S.arqBases.tipos) {
        await reescreverTabelaXlsx(S.arqBases.tipos, ACHAR_TIPOS, CAB_TIPOS, (d, cols) => {
          const { kT, kC, kO } = chavesTipos(cols);
          const ja = new Set(d.map(r => normalizar(r[kC]) + "|" + normalizar(r[kO] || "")));
          return d.concat(linhas.filter(x => !ja.has(normalizar(x.cat) + "|" + normalizar(x.obra))).map(x => { const nr = {}; cols.forEach(c => nr[c.k] = ""); nr[kT] = x.tipo; nr[kC] = x.cat; nr[kO || "OBRA"] = x.obra; return nr; }));
        }, ["OBRA"]);
      } else {
        const fh = await PASTAS.bases.getFileHandle("tipo_categoria.xlsx", { create: true });
        const w = await fh.createWritable();
        await w.write(await criarZip(xlsxSimples("Tipos", CAB_TIPOS, linhas.map(x => [x.tipo, x.cat, x.obra]), [28, 50, 26])));
        await w.close();
      }
    }
    $("dlgGBD").close();
    await recarregarBases();
    mensagem("ok", "BD gerado: " + P.novasCats.length + " categoria(s) nova(s), " + P.novosTipos.length + " tipo(s) de custo, " + P.preencherEtq.length + " etiqueta(s) padrão preenchida(s). Pendências ficaram na lista (nada foi presumido).");
    if ($("dlgCat").open) { montarCatExist(); desenharCatExist(); previaCategorias(); }
  } catch (e) {
    mensagem("erro", "Não foi possível gravar: " + erroGravacao(e, "O BD_Categorias ou o tipo_categoria"));
    $("gbdGravar").disabled = false;
  }
}


async function iniciarEntradaCentral(){
  const carregando = $("carregando");
  // Abrir na hora (24/11/2026): com a lista de obras guardada já na tela, nada de "Preparando…": o resto roda por trás
  const comLista = $("dlgObra").open && LISTA_OBRAS.length > 0;
  if (!comLista) {
    carregando.textContent = "Preparando apuração de custos…";
    carregando.style.display = "flex";
  }
  try {
    // Não é possível solicitar acesso aos arquivos sem uma interação explícita do usuário.
    // Se o navegador já concedeu as permissões, entra diretamente na escolha de obra.
    // Pasta que mudou de lugar: procura de novo sem pedir nada (se precisar de permissão, a tela de conexão avisa).
    if (temPasta) { const r = await reencontrarPastas(false); if (r) mensagem(r.tipo, r.txt); }
    if (temPasta && Object.values(PASTAS).every(Boolean)) {
      await verificarPastas(false);
      if (todasOk()) {
        await lerBasesDaPasta();
        if (comLista && !$("dlgObra").open) return;     // a pessoa saiu da lista enquanto lia
        if (ESTADO.bases === "ok") {
          irPara("selecao");
          // A lista pode levar um tempo para ser indexada em bases SAP grandes.
          // Nesse momento, o diálogo de escolha de obra já é a tela de trabalho.
          carregando.style.display = "none";
          await abrirSeletorObra();
          return;
        }
      }
    }
    // Abrir na hora (24/11/2026): pasta não liberada agora → fica com a lista guardada na tela
    // (o aviso de pasta de sempre, UCPastas.faixa, já aparece embaixo); "Abrir obra" pede a liberação no clique.
    if (comLista) { notaLista(null); return; }
    // Primeiro acesso ou permissões expiradas: abrir direto na conexão,
    // sem voltar à tela de apresentação.
    irPara("conexao");
    statusPastas();
  } catch(e) {
    if (comLista) notaLista(null);
    else { irPara("conexao"); statusPastas(); }
    mensagem("erro", "Não foi possível iniciar automaticamente: " + e.message);
  } finally {
    if (!comLista) carregando.style.display = "none";
  }
}
async function inicializarModulo(){
    if (window.UCAcesso) { await UCAcesso.exigir({ modulo: "planejamento_controle", sub: "apuracao_custos" }); UCAcesso.mostrarUsuario(); if (UCAcesso.aplicar) UCAcesso.aplicar(MOD_AC, SUB_AC); }  // login (Governança de acesso, 17/11/2026)
  carregarBasesSalvas();
  // Abrir na hora (24/11/2026): a lista de obras da última vez vem do navegador; pela Central ela aparece já
  // (sem "Preparando…"); pelo botão Iniciar, aparece no clique. A pasta é lida logo em seguida e atualiza a lista.
  const t0 = performance.now();
  const comRetrato = temPasta && await usarRetrato();
  if (comRetrato && ENTRADA_CENTRAL) {
    irPara("selecao"); mostrarListaGuardada();
    console.log("Apuração: lista de obras (retrato) na tela em " + Math.round(performance.now() - t0) + " ms (" + LISTA_OBRAS.length + " obras)");
  }
  await esperarPor((async () => {
    try { await prepararAbertura(); }
    catch(e) { mensagem("aviso", "Não foi possível restaurar as pastas: " + e.message); }
    if (ENTRADA_CENTRAL) await iniciarEntradaCentral();
  })());
}
inicializarModulo();
