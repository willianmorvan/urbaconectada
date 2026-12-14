/* =====================================================================
   CARGA INICIAL DO BD (PROVISÓRIO) — Central
   Lê as planilhas de apuração dos analistas (todas as obras de uma vez)
   e grava:
     1) BD_Categorias (pasta Categorias): CATEGORIA FINAL | OBRA | OBRA / OUTROS | TIPO
     2) histórico já apurado de cada obra: Apuracao_OBRA.json (pasta Apurações; o .xlsx antigo vira Backup_…),
        no mesmo formato que a página de Apuração salva (mês, categoria, etiqueta por linha).
   Não inventa: o que não tiver correspondência segura vira pendência.
   Usa js/xlsx.js do módulo Gerencial para ler (inclusive fórmulas).
   ===================================================================== */
(function(){
const MESES_ABR = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
// código no fim do nome do arquivo -> obra (Conexão BI) e modelo
const CONEXAO_EXCEL = [
  ["STM", "SANTA MARIA", "Novo"], ["PQV", "PARQUE VITÓRIA", "Antigo"], ["ELD", "ELDORADO", "Antigo"],
  ["ESM", "ESMERALDAS", "Novo"], ["FIVE", "FIVE FUNADA", "Novo"], ["BEM VIVER", "BEM VIVER PRUDENTE", "Novo"],
  ["RMM", "RESERVA MONTE MOR", "Novo"],["JDM", "MANTIQUEIRA", "Novo"], ["FLO", "FLORATTA", "Novo"],
  ["VISTA", "VISTA DA SERRA", "Novo"], ["SURIB", "SMART URBA RIBEIRÃO", "Novo"], ["VOT", "RESERVA VOTORANTIM", "Novo"]
];
// cabeçalho (normalizado) -> campo, igual à página de Apuração
const MAPA = {
  "CLASSE DE CUSTO":"ClasseCusto","EMPRESA":"Empresa","CENTRO":"Centro","DESCRICAO DO PROJETO":"Projeto","DESCRICAO DO PEP SUPERIOR":"PEPSuperior",
  "DESCRICAO DO PEP":"PEP","DENOMINACAO DE OBJETO":"Objeto","TEXTO PARTIDA":"TextoPartida","DOC. COMPRAS":"DocCompras","ITEM":"Item",
  "MATERIAL":"Material","TEXTO BREVE MATERIAL":"TextoMaterial","UM":"UM","QTD. TOTAL ENTRADA":"Quantidade","VALOR":"Valor","PERIODO":"Periodo",
  "ANO":"Ano","DATA DOC.":"DataDoc","DESCRICAO CLASSE CUSTO":"DescClasseCusto","Nº DOC":"NumDoc","N° DOC":"NumDoc","NO DOC":"NumDoc",
  "FORNECEDOR":"Fornecedor","DESC. FORN":"DescFornecedor","FONTE":"Fonte"
};
// colunas do arquivo de apuração (mesma ordem da página de Apuração)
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
  ["ObraOutros","Obra / Outros","texto"],["AvisoVisto","Aviso Gerencial Visto","texto"],
  // anotação do analista na planilha (ex.: ANTIGO na Esmeraldas): só identifica a linha na Apuração
  ["MarcaAnalista","Marca do Analista","texto"]
];
const SAP = ["ClasseCusto","Empresa","Centro","Projeto","PEPSuperior","PEP","Objeto","TextoPartida","DocCompras","Item","Material","TextoMaterial","UM","Periodo","Ano","DataDoc","DescClasseCusto","NumDoc","Fornecedor","DescFornecedor"];

const chaveNome = v => String(v == null ? "" : v).replace(/\s+/g, " ").trim().toUpperCase();
const fmtV = n => (Number(n) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtN = n => (Number(n) || 0).toLocaleString("pt-BR");
const espera = () => new Promise(r => setTimeout(r, 20));
const iso = d => d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0");
const isoParaBR = t => { const m = String(t || "").match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + "/" + m[2] + "/" + m[1] : String(t || ""); };
function textoDataParaISO(t){ const m = String(t).trim().match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})/); return m ? m[3] + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0") : String(t).trim(); }
function isoParaSerial(t){ const m = String(t || "").match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000 + 25569 : null; }
function hash(s, semente){ let h = semente >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); }
const xmlEsc = s => String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c]));
const letra = i => indiceParaColuna(i);
const chaveMes = m => { const [a, b] = String(m).split("/"); const i = MESES_ABR.indexOf(a); return i < 0 ? 99999 : (2000 + (+b || 0)) * 12 + i; };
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
  return "?" + t;
}
function valEtiq(v){
  const t = chaveNome(v), n = normalizar(t);
  if (!n) return "";
  if (n === "OUTRO" || n === "OUTROS") return "OUTROS";
  return t;
}

/* ---------------- pastas (mesmo banco do navegador dos módulos) ---------------- */
const C = { pastas: {}, depara: [], apres: {}, bd: [], bdArq: null, etiq: null };
const DESC = { bases: ["Categorias", "BD_Categorias e De_Para_Empreendimentos (grava o BD)", "readwrite"],
  apuracoes: ["Apurações", "onde fica o histórico de cada obra, Apuracao_OBRA.json (grava o histórico)", "readwrite"],
  planilhas: ["Planilhas dos analistas", "uma planilha por obra; o código no fim do nome identifica a obra (ex.: 20260914 - CJI3 - VISTA.xlsx)", "read"] };
function banco(){
  return new Promise((res, rej) => {
    const rq = indexedDB.open("apuracaoObras", 2);
    rq.onupgradeneeded = () => { const db = rq.result; if (!db.objectStoreNames.contains("pastas")) db.createObjectStore("pastas"); if (!db.objectStoreNames.contains("indice")) db.createObjectStore("indice"); };
    rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error);
  });
}
async function dbGet(k){ try { const db = await banco(); return await new Promise(r => { const g = db.transaction("pastas").objectStore("pastas").get(k); g.onsuccess = () => r(g.result || null); g.onerror = () => r(null); }); } catch (e) { return null; } }
async function dbPut(k, v){ try { const db = await banco(); await new Promise(r => { const tx = db.transaction("pastas", "readwrite"); tx.objectStore("pastas").put(v, k); tx.oncomplete = r; tx.onerror = r; }); } catch (e) {} }
async function perm(h, modo, pedir){ try { let p = await h.queryPermission({ mode: modo }); if (p !== "granted" && pedir) p = await h.requestPermission({ mode: modo }); return p === "granted"; } catch (e) { return false; } }
async function desenharPastas(pedir){
  let ok = true;
  const h = [];
  for (const k of Object.keys(DESC)) {
    if (!C.pastas[k]) C.pastas[k] = await dbGet(k);
    // pasta da equipe (tela inicial › Pastas): Categorias e Apurações vêm de lá, sem pedir a pasta
    const daEquipe = { bases: "apuracaoCategorias", apuracoes: "apuracaoApuracoes" }[k];
    if (window.UCPastas && daEquipe && !(C.pastas[k] && await perm(C.pastas[k], DESC[k][2], false))) { const c = await UCPastas.pasta(daEquipe); if (c) C.pastas[k] = c; }
    const p = C.pastas[k], lib = p ? await perm(p, DESC[k][2], pedir) : false;
    if (!lib) ok = false;
    h.push('<div class="ci-pasta' + (lib ? " ok" : "") + '"><div><b>' + DESC[k][0] + "</b><span>" + DESC[k][1] + "</span><em>" + (!p ? "não conectada" : lib ? "✓ " + esc(p.name) : esc(p.name) + " · clique em Liberar") + "</em></div>" +
      '<button class="ci-bt" data-pasta="' + k + '">' + (p ? "Trocar" : "Conectar") + "</button>" + (p && !lib ? '<button class="ci-bt ci-bt--forte" data-lib="' + k + '">Liberar</button>' : "") + "</div>");
  }
  $("ciPastas").innerHTML = h.join("");
  $("ciLer").disabled = !ok;
  return ok;
}
async function conectar(k){
  // planilhas: a janela já abre dentro de "03 Custos CJI3 ME2L" quando a pasta da equipe está conectada
  const cji3 = k === "planilhas" && window.UCPastas ? await UCPastas.pasta("cji3") : null;
  try { const h = await window.showDirectoryPicker(cji3 ? { startIn: cji3, mode: DESC[k][2] } : { id: k, mode: DESC[k][2] }); C.pastas[k] = h; await dbPut(k, h); }
  catch (e) { if (e.name !== "AbortError") aviso("erro", "Não consegui conectar: " + e.message); }
  desenharPastas(false);
}
function aviso(tipo, txt){ $("ciMsg").innerHTML = '<div class="ci-' + tipo + '">' + esc(txt) + "</div>"; }

/* ---------------- bases: De-Para, BD atual, etiquetas ---------------- */
async function lerBases(){
  C.depara = []; C.apres = {}; C.bd = []; C.bdArq = null; C.bdCols = []; C.etiq = null;
  for await (const ent of C.pastas.bases.values()) {
    if (ent.kind !== "file" || !/\.xlsx$/i.test(ent.name) || /^~\$/.test(ent.name)) continue;
    const nome = ent.name.replace(/\s+/g, "_");
    if (/^de_?para/i.test(nome)) {
      const px = await abrirXlsx(await (await ent.getFile()).arrayBuffer());
      for (const aba of px.abas) {
        const L = await px.lerAba(aba);
        const i = L.findIndex(l => l && Array.from(l, normalizar).indexOf("CONEXAO BI") >= 0);
        if (i < 0) continue;
        const n = Array.from(L[i], normalizar), jB = n.indexOf("CONEXAO BI"), jG = n.indexOf("CONEXAO GCP"), jA = n.findIndex(x => x.replace(/\s/g, "") === "NOMEAPRESENTACAO");
        for (let k = i + 1; k < L.length; k++) {
          const l = L[k]; if (!l || !l[jB]) continue;
          const bi = String(l[jB]).trim(), gcp = l[jG] ? String(l[jG]).trim() : "", ap = jA >= 0 && l[jA] ? String(l[jA]).trim() : "";
          C.depara.push([bi, gcp]);
          if (ap) { const a = C.apres[normalizar(bi)] = C.apres[normalizar(bi)] || []; if (a.indexOf(ap) < 0) a.push(ap); }
        }
        break;
      }
    } else if (/^bd_categorias/i.test(nome)) {
      const px = await abrirXlsx(await (await ent.getFile()).arrayBuffer());
      const L = await px.lerAba(px.abas[0]);
      const i = L.findIndex(l => l && Array.from(l, normalizar).indexOf("CATEGORIA FINAL") >= 0);
      if (i < 0) continue;
      C.bdArq = ent; C.bdCols = Array.from(L[i], v => v == null ? "" : String(v).trim());
      const n = C.bdCols.map(normalizar);
      const j = { c: n.indexOf("CATEGORIA FINAL"), o: n.indexOf("OBRA"), e: n.indexOf("OBRA / OUTROS"), t: n.indexOf("TIPO") };
      for (let k = i + 1; k < L.length; k++) {
        const l = L[k]; if (!l || !l[j.c]) continue;
        const r = { cat: String(l[j.c]).trim(), obra: j.o >= 0 && l[j.o] ? String(l[j.o]).trim() : "", etq: j.e >= 0 ? valEtiq(l[j.e]) : "", tipo: j.t >= 0 && l[j.t] ? String(l[j.t]).trim() : "", extra: {} };
        C.bdCols.forEach((nome, x) => { if (nome && [j.c, j.o, j.e, j.t].indexOf(x) < 0) r.extra[nome] = l[x] == null ? "" : l[x]; });
        C.bd.push(r);
      }
    } else if (/^etiquetas/i.test(nome)) {
      const px = await abrirXlsx(await (await ent.getFile()).arrayBuffer());
      const L = await px.lerAba(px.abas[0]);
      const i = L.findIndex(l => l && Array.from(l, normalizar).indexOf("ETIQUETA") >= 0);
      if (i >= 0) { const jE = Array.from(L[i], normalizar).indexOf("ETIQUETA"); C.etiq = new Set(["OBRA"]); for (let k = i + 1; k < L.length; k++) if (L[k] && L[k][jE]) C.etiq.add(normalizar(L[k][jE])); }
    }
  }
  if (!C.etiq) C.etiq = new Set(["OBRA", "OUTROS"]);
  if (!C.depara.length) throw new Error("não encontrei o De_Para_Empreendimentos na pasta Categorias");
  if (!C.bdArq) throw new Error("não encontrei o BD_Categorias na pasta Categorias");
}
const apresentacao = o => (C.apres[normalizar(o)] || [o]).join(" / ");
const obraDoProjeto = p => { const x = C.depara.find(([, g]) => g && normalizar(g) === normalizar(p)); return x ? x[0] : ""; };
const obraNoBD = o => { const x = C.bd.find(r => normalizar(r.obra) === normalizar(o)); return x ? x.obra : o; };

/* ---------------- leitura de uma planilha ---------------- */
function codigoDoArquivo(nome){ const b = String(nome).replace(/\.[^.]+$/, ""), i = b.lastIndexOf("-"); return chaveNome(i >= 0 ? b.slice(i + 1) : ""); }
// RESUMO: marcação CATEGORIA (tipo) / ATIVIDADE (categoria). A atividade pertence à CATEGORIA anterior até a próxima CATEGORIA
// (o SUBTOTAL da coluna L soma essas linhas + a linha da próxima categoria). Depois da última CATEGORIA, só o que o SUBTOTAL dela cobre.
async function lerResumo(px){
  const aba = px.abas.find(a => chaveNome(a.nome) === "RESUMO");
  if (!aba) return { erro: "não tem a aba RESUMO" };
  const L = await px.lerAba(aba, true);
  const V = (l, j) => l && l[j] ? l[j].v : null;
  // coluna do nome da atividade: a do cabeçalho "ATIVIDADES" (em Bem Viver, Monte Mor e Votorantim a coluna B é
  // fornecedor/bloco e o nome está na C); sem esse cabeçalho, vale o 1º texto depois da marca
  let jNome = -1;
  for (let i = 0; i < Math.min(L.length, 10) && jNome < 0; i++) (L[i] || []).forEach((c, j) => { if (jNome < 0 && normalizar(c && c.v) === "ATIVIDADES") jNome = j; });
  const lin = [], semMarca = new Map();
  for (let i = 0; i < L.length; i++) {
    const l = L[i]; if (!l) continue;
    let m = -1;
    for (let j = 0; j < Math.min(l.length, 30); j++) { const v = normalizar(V(l, j)); if (v === "CATEGORIA" || v === "ATIVIDADE" || v === "OBRA") { m = j; break; } }
    if (m < 0) { for (let j = 0; j < Math.min(l.length, 6); j++) { const v = V(l, j); if (typeof v === "string" && v.trim()) { semMarca.set(chaveNome(v), i + 1); break; } } continue; }
    let nome = "";
    if (jNome > m) { const v = V(l, jNome); if (typeof v === "string") nome = v.trim(); }
    else for (let j = m + 1; j < Math.min(l.length, m + 6); j++) { const v = V(l, j); if (typeof v === "string" && v.trim()) { nome = v.trim(); break; } }
    const marca = normalizar(V(l, m)), ranges = [];
    let rangeL = null;
    if (marca === "CATEGORIA") l.forEach((c, j) => {
      if (!c || !c.f) return;
      for (const x of c.f.matchAll(/SUBTOTAL\(\s*(?:9|109)\s*,\s*\$?([A-Z]{1,3})\$?(\d+)\s*:\s*\$?[A-Z]{1,3}\$?(\d+)\s*\)/gi)) { ranges.push([+x[2], +x[3]]); if (letra(j) === "L") rangeL = [+x[2], +x[3]]; }
    });
    lin.push({ r: i + 1, marca, nome, ranges, rangeL });
  }
  const cats = lin.filter(x => x.marca === "CATEGORIA");
  if (!cats.length) return { erro: "a aba RESUMO não tem linhas marcadas como CATEGORIA" };
  const tipos = new Map(), semTipo = [], conflitos = [], avisos = [];
  for (const x of lin) {
    if (x.marca !== "ATIVIDADE" || !x.nome) continue;
    const ci = cats.filter(c => c.r < x.r).pop(), prox = cats.find(c => c.r > x.r);
    if (!ci) { semTipo.push({ nome: x.nome, linha: x.r, motivo: "sem linha CATEGORIA acima" }); continue; }
    if (!prox && !ci.ranges.some(([a, b]) => x.r >= a && x.r <= b)) { semTipo.push({ nome: x.nome, linha: x.r, motivo: "depois da última CATEGORIA (" + ci.nome + ", linha " + ci.r + ") e fora do SUBTOTAL dela" }); continue; }
    const tipo = ci.nome.replace(/\.+$/, "").trim();
    if (ci.rangeL && !(x.r >= ci.rangeL[0] && x.r <= ci.rangeL[1])) avisos.push({ nome: x.nome, linha: x.r, txt: "fora do SUBTOTAL da coluna L de " + tipo + " (linha " + ci.r + "); considerada do tipo " + tipo + " por estar abaixo dele" });
    const k = chaveNome(x.nome), ja = tipos.get(k);
    if (ja && chaveNome(ja.tipo) !== chaveNome(tipo)) { conflitos.push({ nome: x.nome, txt: "no RESUMO em " + ja.tipo + " (linha " + ja.linha + ") e " + tipo + " (linha " + x.r + ")" }); continue; }
    if (!ja) tipos.set(k, { nome: x.nome, tipo, linha: x.r });
  }
  conflitos.forEach(c => tipos.delete(chaveNome(c.nome)));
  return { aba: aba.nome, tipos, semTipo, conflitos, avisos, semMarca, nTipos: cats.length };
}
async function lerLancamentos(px, obra){
  let aba = null;
  for (const alvo of ["CJI3 - ACUMULADO", "CJI3"]) { aba = px.abas.find(a => chaveNome(a.nome) === alvo); if (aba) break; }
  if (!aba) return { erro: "não tem a aba CJI3 - ACUMULADO (nem CJI3)" };
  const fora = { outraObra: { n: 0, v: 0, proj: {} }, semProj: { n: 0, v: 0, proj: {} } };
  const cji3 = await lerAbaLanc(px, aba, obra, fora, "CJI3");
  if (cji3.erro) return cji3;
  // aba ME2L: o analista classifica à mão só o que entra no RESUMO (ESTOQUE, LIXO); as linhas em branco o SAP já traz
  const abaM = px.abas.find(a => chaveNome(a.nome) === "ME2L");
  const me2l = abaM ? await lerAbaLanc(px, abaM, obra, fora, "ME2L") : { linhas: [] };
  const comCat = me2l.erro ? [] : me2l.linhas.filter(r => r.cat);
  return { aba: aba.nome + (comCat.length ? " + ME2L" : ""), linhas: cji3.linhas.concat(comCat), me2l: comCat, me2lErro: me2l.erro || "", fora, temEtq: cji3.temEtq };
}
async function lerAbaLanc(px, aba, obra, fora, fontePadrao){
  const L = await px.lerAba(aba);
  let cab = -1, n = [];
  for (let i = 0; i < Math.min(L.length, 40); i++) { n = Array.from(L[i] || [], normalizar); if (n.indexOf("MES/ANO APURACAO") >= 0 && n.indexOf("CATEGORIA FINAL") >= 0 && n.indexOf("VALOR") >= 0) { cab = i; break; } }
  if (cab < 0) return { erro: "a aba " + aba.nome + " não tem os cabeçalhos MÊS/ANO APURAÇÃO, CATEGORIA FINAL e Valor" };
  const jMes = n.indexOf("MES/ANO APURACAO"), jCat = n.indexOf("CATEGORIA FINAL"), jEt = n.findIndex(x => x.replace(/\s/g, "") === "OBRA/OUTROS");
  const col = {};
  n.forEach((h, j) => { const c = MAPA[h]; if (c && col[c] == null) col[c] = j; });
  if (col.Valor == null || (fontePadrao === "CJI3" ? col.NumDoc == null : col.DocCompras == null)) return { erro: "a aba " + aba.nome + " não tem " + (fontePadrao === "CJI3" ? "Nº Doc" : "Doc. compras") + " e Valor" };
  // coluna de anotação ANTIGO / NOVO do analista (ex.: coluna AA da Esmeraldas, sem cabeçalho fixo): a que mais tem esses valores
  let jMarca = -1;
  const cont = {};
  for (let i = cab + 1; i < Math.min(L.length, cab + 6001); i++) (L[i] || []).forEach((v, j) => { const t = typeof v === "string" ? normalizar(v) : ""; if (t === "ANTIGO" || t === "NOVO") cont[j] = (cont[j] || 0) + 1; });
  const melhor = Object.keys(cont).sort((a, b) => cont[b] - cont[a])[0];
  if (melhor != null && cont[melhor] >= 5) jMarca = +melhor;
  const linhas = [];
  for (let i = cab + 1; i < L.length; i++) {
    const l = L[i]; if (!l) continue;
    if (!l.some(v => v != null && String(v).trim() !== "")) continue;
    const r = {};
    for (const c of SAP.concat(["Quantidade", "Valor", "Fonte"])) {
      const v = col[c] != null ? l[col[c]] : null;
      if (c === "Quantidade" || c === "Valor") r[c] = paraNumero(v);
      else if (c === "DataDoc") r[c] = v instanceof Date ? iso(v) : typeof v === "number" ? iso(new Date(Math.round((v - 25569) * 86400000))) : textoDataParaISO(v == null ? "" : v);
      else r[c] = v == null ? "" : (v instanceof Date ? isoParaBR(iso(v)) : String(v).trim());
    }
    if (!r.NumDoc && !r.DocCompras && !r.Valor && !r.TextoPartida) continue;
    r.Fonte = normalizar(r.Fonte) || fontePadrao;
    r.mes = mesDaPlanilha(l[jMes]); r.cat = l[jCat] == null ? "" : String(l[jCat]).trim(); r.oo = jEt >= 0 ? valEtiq(l[jEt]) : "";
    r.linha = i + 1; r.aba = fontePadrao;
    r.marca = jMarca >= 0 && normalizar(l[jMarca]) === "ANTIGO" ? "ANTIGO" : "";
    if (fontePadrao === "ME2L" && !r.cat) { linhas.push(r); continue; }   // sem categoria: não entra, nem conta como "fora"
    const ob = obraDoProjeto(r.Projeto);
    if (!ob) { fora.semProj.n++; fora.semProj.v += r.Valor; fora.semProj.proj[r.Projeto || "(vazio)"] = 1; continue; }
    if (normalizar(ob) !== normalizar(obra)) { fora.outraObra.n++; fora.outraObra.v += r.Valor; fora.outraObra.proj[r.Projeto + " → " + ob] = 1; continue; }
    linhas.push(r);
  }
  return { aba: aba.nome, linhas, temEtq: jEt >= 0 };
}
async function analisar(arquivo){
  const a = { arquivo: arquivo.name, data: arquivo.lastModified, codigo: codigoDoArquivo(arquivo.name), erros: [] };
  const cx = CONEXAO_EXCEL.find(([c]) => chaveNome(c) === a.codigo);
  if (!a.codigo || !cx) { a.erros.push("código \"" + a.codigo + "\" no fim do nome não está na tabela de obras"); return a; }
  a.modelo = cx[2];
  const naBase = C.depara.find(([o]) => normalizar(o) === normalizar(cx[1]));
  a.obra = naBase ? naBase[0] : cx[1];
  if (cx[2] !== "Novo") { a.erros.push(apresentacao(a.obra) + " usa o modelo antigo de planilha: fica fora desta carga"); return a; }
  if (!naBase) { a.erros.push("a obra " + cx[1] + " (código " + cx[0] + ") não está no De_Para_Empreendimentos (coluna Conexão BI)"); return a; }
  const px = await abrirXlsx(await arquivo.arrayBuffer());
  const lan = await lerLancamentos(px, a.obra); if (lan.erro) { a.erros.push(lan.erro); return a; }
  const res = await lerResumo(px); if (res.erro) { a.erros.push(res.erro); return a; }
  a.lan = lan; a.res = res;
  return a;
}

/* ---------------- plano: BD e histórico ---------------- */
function linhasApuracao(a){
  // linhas do SAP com o mesmo Nº Doc e os mesmos dados (só valor diferente) = lançamento repartido pelo analista → divisão
  const grupos = new Map(), ordem = [];
  for (const r of a.lan.linhas) {
    const k = r.NumDoc ? normalizar(r.NumDoc) + "|" + SAP.filter(c => c !== "NumDoc").map(c => normalizar(r[c])).join("|") : "#" + r.aba + r.linha;
    if (!grupos.has(k)) { grupos.set(k, []); ordem.push(k); }
    grupos.get(k).push(r);
  }
  const out = [], ocorr = {}; let nDiv = 0;
  const chaveDe = r => {
    const base = [r.Fonte, r.NumDoc, r.DocCompras, r.Item, r.DataDoc, Number(r.Valor).toFixed(2), Number(r.Quantidade).toFixed(3), r.TextoPartida, r.ClasseCusto].join("|");
    ocorr[base] = (ocorr[base] || 0) + 1;
    return hash(base, 2166136261) + hash(base, 374761393) + "-" + ocorr[base];
  };
  for (const k of ordem) {
    const G = grupos.get(k);
    if (G.length === 1) {
      const r = G[0];
      out.push(Object.assign({}, r, { ConexaoBI: a.obra, MesApuracao: r.mes, Categoria: r.cat, ObraOutros: r.oo, MarcaAnalista: r.marca || "", Chave: chaveDe(r), ChaveOrigem: "", Parte: "", ValorOriginal: "", QtdOriginal: "" }));
      continue;
    }
    nDiv++;
    const tot = G.reduce((s, x) => s + x.Valor, 0), qt = G.reduce((s, x) => s + x.Quantidade, 0);
    const orig = Object.assign({}, G[0], { Valor: Math.round(tot * 100) / 100, Quantidade: Math.round(qt * 1000) / 1000 });
    const ch = chaveDe(orig);
    G.forEach((x, j) => out.push(Object.assign({}, x, { ConexaoBI: a.obra, MesApuracao: x.mes, Categoria: x.cat, ObraOutros: x.oo, MarcaAnalista: x.marca || "", Chave: ch + "#" + (j + 1) + "/" + G.length, ChaveOrigem: ch,
      Parte: (j + 1) + "/" + G.length, ValorOriginal: orig.Valor, QtdOriginal: orig.Quantidade, Valor: Math.round(x.Valor * 100) / 100 })));
  }
  return { linhas: out, nDiv };
}
function montarPlano(analises){
  const P = { obras: [], novas: [], preencher: [], conflitos: [], semTipo: [], avisos: [], misturadas: [], etqDesc: new Map() };
  const porObra = new Map();
  for (const a of analises.filter(x => !x.erros.length)) {
    const ja = porObra.get(normalizar(a.obra));
    if (ja) { const [novo, velho] = a.data >= ja.data ? [a, ja] : [ja, a]; velho.erros.push("ignorado: há arquivo mais recente da mesma obra (" + novo.arquivo + ")"); porObra.set(normalizar(a.obra), novo); }
    else porObra.set(normalizar(a.obra), a);
  }
  const bdK = new Map(C.bd.map(r => [chaveNome(r.cat) + "|" + normalizar(r.obra), r]));
  for (const a of porObra.values()) {
    const o = { a, cats: 0, novas: 0, comTipo: 0, semTipo: 0, apu: linhasApuracao(a) };
    const cats = new Map();
    for (const r of a.lan.linhas) {
      if (!r.cat) continue;
      const k = chaveNome(r.cat), c = cats.get(k) || { nome: r.cat, n: 0, etq: new Map(), semEtq: 0 };
      c.n++; if (r.oo) c.etq.set(r.oo, (c.etq.get(r.oo) || 0) + 1); else c.semEtq++;
      cats.set(k, c);
    }
    a.res.tipos.forEach((t, k) => { if (!cats.has(k)) cats.set(k, { nome: t.nome, n: 0, etq: new Map(), semEtq: 0, soResumo: true }); });
    for (const [k, c] of cats) {
      o.cats++;
      let etq = "";
      if (c.etq.size === 1) etq = Array.from(c.etq.keys())[0];
      else if (c.etq.size > 1) P.misturadas.push({ obra: a.obra, cat: c.nome, txt: Array.from(c.etq).map(([e, n]) => e + " " + fmtN(n)).join(" · ") + (c.semEtq ? " · sem etiqueta " + fmtN(c.semEtq) : "") });
      if (etq && !C.etiq.has(normalizar(etq))) { P.etqDesc.set(etq, (P.etqDesc.get(etq) || 0) + c.n); etq = ""; }
      const t = a.res.tipos.get(k), tipo = t ? t.tipo : "";
      if (tipo) o.comTipo++;
      else if (!c.soResumo) {
        o.semTipo++;
        const st = a.res.semTipo.find(x => chaveNome(x.nome) === k), sm = a.res.semMarca.get(k);
        P.semTipo.push({ obra: a.obra, cat: c.nome, txt: st ? "RESUMO linha " + st.linha + ": " + st.motivo : sm ? "RESUMO linha " + sm + ": sem marcação CATEGORIA/ATIVIDADE" : "não está no RESUMO" });
      }
      const bd = bdK.get(k + "|" + normalizar(a.obra));
      if (!bd) { P.novas.push({ obra: a.obra, cat: c.nome.replace(/\s+/g, " ").trim(), etq, tipo, origem: c.soResumo ? "só no RESUMO" : fmtN(c.n) + " lançamento(s)" }); o.novas++; continue; }
      const ch = {};
      if (etq && !bd.etq) ch.etq = etq; else if (etq && bd.etq && normalizar(bd.etq) !== normalizar(etq)) P.conflitos.push({ obra: a.obra, cat: bd.cat, txt: "etiqueta no BD " + bd.etq + " × planilha " + etq + " (mantido o BD)" });
      if (tipo && !bd.tipo) ch.tipo = tipo; else if (tipo && bd.tipo && normalizar(bd.tipo) !== normalizar(tipo)) P.conflitos.push({ obra: a.obra, cat: bd.cat, txt: "tipo no BD " + bd.tipo + " × RESUMO " + tipo + " (mantido o BD)" });
      if (ch.etq || ch.tipo) P.preencher.push({ bd, ch });
    }
    a.res.conflitos.forEach(c => P.conflitos.push({ obra: a.obra, cat: c.nome, txt: c.txt + " (fica sem tipo)" }));
    a.res.avisos.forEach(c => P.avisos.push({ obra: a.obra, cat: c.nome, txt: "RESUMO linha " + c.linha + ": " + c.txt }));
    P.obras.push(o);
  }
  return P;
}

/* ---------------- ME2L classificado num histórico que já existe ----------------
   Não substitui nada: acha a mesma linha ME2L (Doc. compras + Item) e, se estiver sem categoria, preenche mês e categoria
   da planilha. Linha já classificada na ferramenta fica como está. Pedido que ainda não está no histórico entra como linha nova. */
const chaveME2L = r => normalizar(r.DocCompras) + "|" + (normalizar(r.Item).replace(/^0+/, "") || "0");
async function planoME2L(o){
  const P = o.a.lan.me2l, m = { preencher: [], incluir: [], jaTinha: 0, sobra: 0, cab: null, L: null, vPlan: 0, vApu: 0 };
  if (!P.length) return m;
  const px = await abrirPlanilhaOuHistorico(o.hist.arquivo);   // histórico atual: .json (novo) ou .xlsx (antigo)
  const L = await px.lerAba(px.abas[0]);
  const cab = Array.from(L[0] || [], v => v == null ? "" : String(v).trim()), n = cab.map(normalizar);
  const j = { mes: n.indexOf("MES APURACAO"), cat: n.indexOf("CATEGORIA"), fonte: n.indexOf("FONTE"), doc: n.indexOf("DOC. COMPRAS"), item: n.indexOf("ITEM"), valor: n.indexOf("VALOR"), prov: n.indexOf("PROVISORIO") };
  if (Object.values(j).some(x => x < 0)) throw new Error(o.arqApu + " não tem as colunas esperadas (Mês Apuração, Categoria, Fonte, Doc. compras, Item, Valor, Provisório)");
  const apu = new Map();
  for (let i = 1; i < L.length; i++) {
    const l = L[i]; if (!l || normalizar(l[j.fonte]) !== "ME2L" || normalizar(l[j.prov]) === "SIM") continue;
    const k = chaveME2L({ DocCompras: l[j.doc], Item: l[j.item] });
    if (!apu.has(k)) apu.set(k, []);
    apu.get(k).push(i);
  }
  const plan = new Map();
  P.forEach(r => { const k = chaveME2L(r); if (!plan.has(k)) plan.set(k, []); plan.get(k).push(r); });
  for (const [k, rs] of plan) {
    const idx = apu.get(k) || [];
    if (!idx.length) { rs.forEach(r => m.incluir.push(r)); continue; }
    const livres = idx.filter(i => !String(L[i][j.cat] || "").trim());
    m.jaTinha += idx.length - livres.length;
    // primeiro as de mesmo valor, depois na ordem
    const resto = [];
    rs.forEach(r => { const p = livres.findIndex(i => Math.abs((Number(L[i][j.valor]) || 0) - r.Valor) < 0.005); if (p >= 0) m.preencher.push([livres.splice(p, 1)[0], r]); else resto.push(r); });
    resto.forEach(r => { if (livres.length) m.preencher.push([livres.shift(), r]); else m.sobra++; });
  }
  m.preencher.forEach(([i, r]) => { m.vPlan += r.Valor; m.vApu += Number(L[i][j.valor]) || 0; });
  m.cab = cab; m.L = L; m.j = j; m.notas = px.historico ? px.historico.notas || null : null;
  return m;
}
/* ---------------- marca ANTIGO do analista num histórico que já existe ----------------
   Acha a mesma linha CJI3 (Nº Doc, data, valor, texto e classe de custo) e grava "ANTIGO" na coluna Marca do Analista.
   Não muda mês, categoria nem valor. */
const dataChave = v => v instanceof Date ? iso(v) : typeof v === "number" ? iso(new Date(Math.round((v - 25569) * 86400000))) : /^\d{4}-\d{2}-\d{2}/.test(String(v || "")) ? String(v).slice(0, 10) : textoDataParaISO(v == null ? "" : v);
const chaveMarca = (doc, data, valor, texto, classe) => [normalizar(doc), dataChave(data), (Number(valor) || 0).toFixed(2), normalizar(texto), normalizar(classe)].join("|");
async function planoMarcas(o){
  const plan = o.a.lan.linhas.filter(r => r.marca && r.aba === "CJI3");
  if (!plan.length) return null;
  const px = await abrirPlanilhaOuHistorico(o.hist.arquivo);
  const L = await px.lerAba(px.abas[0]);
  const cab = Array.from(L[0] || [], v => v == null ? "" : String(v).trim()), col = {};
  cab.map(normalizar).forEach((h, x) => { const c = MAPA[h] || (h === "MARCA DO ANALISTA" ? "MarcaAnalista" : null); if (c && col[c] == null) col[c] = x; });
  if (col.NumDoc == null || col.Valor == null || col.Fonte == null) throw new Error(o.arqApu + " não tem as colunas Nº Doc, Valor e Fonte");
  const falta = new Map();
  plan.forEach(r => { const k = chaveMarca(r.NumDoc, r.DataDoc, r.Valor, r.TextoPartida, r.ClasseCusto); falta.set(k, (falta.get(k) || 0) + 1); });
  const m = { marcar: [], jaTinha: 0, nPlan: plan.length, cab, L, notas: px.historico ? px.historico.notas || null : null };
  for (let i = 1; i < L.length; i++) {
    const l = L[i]; if (!l || normalizar(l[col.Fonte]) !== "CJI3") continue;
    const k = chaveMarca(l[col.NumDoc], col.DataDoc != null ? l[col.DataDoc] : "", l[col.Valor], col.TextoPartida != null ? l[col.TextoPartida] : "", col.ClasseCusto != null ? l[col.ClasseCusto] : "");
    if (!falta.get(k)) continue;
    falta.set(k, falta.get(k) - 1);
    if (col.MarcaAnalista != null && normalizar(l[col.MarcaAnalista]) === "ANTIGO") m.jaTinha++; else m.marcar.push(i);
  }
  m.semPar = Array.from(falta.values()).reduce((s, n) => s + n, 0);
  return m;
}
// regrava um histórico que já existe: ME2L classificado (o.m2) e marca ANTIGO (o.m3). As notas do mês são mantidas.
async function gravarME2L(o){
  const base = o.m2 && o.m2.L ? o.m2 : o.m3, L = base.L, cab = base.cab.slice();
  const marcar = o.m3 ? o.m3.marcar : [];
  let jMarca = cab.findIndex(c => normalizar(c) === "MARCA DO ANALISTA");
  if (marcar.length && jMarca < 0) { cab.push("Marca do Analista"); jMarca = cab.length - 1; }
  const m = o.m2 && o.m2.L ? o.m2 : { preencher: [], incluir: [], j: {} }, j = m.j;
  const TIPO = {}; SAIDA.forEach(([, rot, t]) => TIPO[normalizar(rot)] = t);
  const tipos = cab.map(c => TIPO[normalizar(c)] || "texto");
  const linhas = L.slice(1).filter(l => l && l.some(v => v != null && v !== "")).map(l => cab.map((c, x) => {
    const v = l[x];
    if (v == null) return "";
    if (tipos[x] === "data") return v instanceof Date ? iso(v) : typeof v === "number" ? iso(new Date(Math.round((v - 25569) * 86400000))) : textoDataParaISO(v);
    return v instanceof Date ? isoParaBR(iso(v)) : v;
  }));
  // as linhas de L e de "linhas" andam juntas só se não houver linha vazia no meio: confere antes de mexer
  if (linhas.length !== L.length - 1) throw new Error(o.arqApu + " tem linhas vazias no meio; abra e salve pela Apuração antes de continuar");
  m.preencher.forEach(([i, r]) => { linhas[i - 1][j.mes] = r.mes; linhas[i - 1][j.cat] = r.cat; });
  marcar.forEach(i => { linhas[i - 1][jMarca] = "ANTIGO"; });
  const ocorr = {};
  m.incluir.forEach(r => {
    const base = [r.Fonte, r.NumDoc, r.DocCompras, r.Item, r.DataDoc, Number(r.Valor).toFixed(2), Number(r.Quantidade).toFixed(3), r.TextoPartida, r.ClasseCusto].join("|");
    ocorr[base] = (ocorr[base] || 0) + 1;
    const x = Object.assign({}, r, { ConexaoBI: o.a.obra, MesApuracao: r.mes, Categoria: r.cat, ObraOutros: r.oo, Chave: hash(base, 2166136261) + hash(base, 374761393) + "-me2l" + ocorr[base] });
    const campo = {}; SAIDA.forEach(([k, rot]) => campo[normalizar(rot)] = k);
    linhas.push(cab.map(c => { const k = campo[normalizar(c)]; return k && x[k] != null ? x[k] : ""; }));
  });
  await gravarArquivo(C.pastas.apuracoes, o.arqApu, new Blob([montarHistoricoJson(o.a.obra, cab, linhas, { notas: base.notas })], { type: "application/json" }));
}
// antes de regravar: guarda o histórico atual como Backup_… (o .xlsx antigo sai da pasta depois que o .json é gravado)
async function guardarHistoricoAtual(o, feitos){
  if (!o.hist || !ehHistoricoJson(o.hist.nome)) return;
  const bk = "Backup_" + o.hist.nome.replace(/\.json$/i, "") + "_" + carimbo() + ".json";
  await copiar(C.pastas.apuracoes, o.hist.nome, bk); feitos.push("backup: " + bk);
}
async function finalizarHistorico(o, feitos){
  const bk = await aposentarHistoricoXlsx(C.pastas.apuracoes, o.a.obra);
  if (bk) feitos.push("Excel antigo guardado como " + bk);
}

/* ---------------- tela ---------------- */
let CI = null;
async function lerTudo(){
  $("ciRes").innerHTML = ""; $("ciGravar").disabled = true;
  if (!(await desenharPastas(true))) { aviso("erro", "Conecte e libere as três pastas."); return; }
  try {
    $("ciLer").disabled = true;
    aviso("info", "Lendo as bases da pasta Categorias…"); await espera();
    await lerBases();
    const analises = [];
    for await (const ent of C.pastas.planilhas.values()) {
      if (ent.kind !== "file" || !/\.xls[xm]$/i.test(ent.name) || /^~\$/.test(ent.name)) continue;
      aviso("info", "Lendo " + ent.name + "…"); await espera();
      try { analises.push(await analisar(await ent.getFile())); }
      catch (e) { analises.push({ arquivo: ent.name, codigo: codigoDoArquivo(ent.name), erros: ["não consegui ler: " + e.message] }); }
    }
    if (!analises.length) { aviso("erro", "Nenhuma planilha .xlsx na pasta " + C.pastas.planilhas.name + "."); return; }
    const plano = montarPlano(analises);
    // apurações que já existem
    for (const o of plano.obras) {
      o.arqApu = baseHistorico(o.a.obra) + ".json";                 // grava sempre no formato novo
      o.hist = await acharHistorico(C.pastas.apuracoes, o.a.obra);  // o que existe hoje (.json ou .xlsx, o mais recente)
      o.existe = !!o.hist;
      if (o.existe && o.a.lan.me2l.length) { aviso("info", "Conferindo o ME2L no histórico de " + apresentacao(o.a.obra) + "…"); await espera(); o.m2 = await planoME2L(o); }
      if (o.existe && o.a.lan.linhas.some(r => r.marca)) { aviso("info", "Conferindo as linhas ANTIGO de " + apresentacao(o.a.obra) + "…"); await espera(); o.m3 = await planoMarcas(o); }
    }
    CI = { analises, plano };
    $("ciMsg").innerHTML = "";
    desenharResumo();
  } catch (e) { aviso("erro", "Não consegui ler: " + e.message); }
  finally { $("ciLer").disabled = false; }
}
const mudaME2L = o => !!(o.m2 && (o.m2.preencher.length || o.m2.incluir.length)) || !!(o.m3 && o.m3.marcar.length);
function textoME2L(o){
  const m = o.m2 || { preencher: [], incluir: [], jaTinha: 0, sobra: 0 }, p = [];
  if (o.m3) {
    if (o.m3.marcar.length) p.push(fmtN(o.m3.marcar.length) + " linha(s) recebem a etiqueta ANTIGO (anotação do analista; valores não mudam)");
    if (o.m3.jaTinha) p.push(fmtN(o.m3.jaTinha) + " linha(s) ANTIGO já marcadas: mantidas");
    if (o.m3.semPar) p.push('<span class="w">' + fmtN(o.m3.semPar) + " linha(s) ANTIGO da planilha sem linha igual no histórico (não marcadas)</span>");
  }
  if (m.preencher.length) p.push(fmtN(m.preencher.length) + " linha(s) ME2L recebem mês e categoria" + (Math.abs(m.vPlan - m.vApu) >= 0.01 ? ' <span class="w">(valor no SAP hoje R$ ' + fmtV(m.vApu) + " × planilha R$ " + fmtV(m.vPlan) + ")</span>" : ""));
  if (m.incluir.length) p.push(fmtN(m.incluir.length) + " linha(s) ME2L incluídas (pedido ainda não estava no histórico)");
  if (m.jaTinha) p.push(fmtN(m.jaTinha) + " ME2L já classificada(s) na ferramenta: mantidas");
  if (m.sobra) p.push('<span class="w">' + fmtN(m.sobra) + " ME2L da planilha sem linha livre correspondente (não aplicadas)</span>");
  return p.length ? "<br><small>" + p.join("<br>") + "</small>" : "";
}
function desenharResumo(){
  const P = CI.plano, subst = $("ciSubst") ? $("ciSubst").checked : false;
  const tr = cs => "<tr>" + cs.map(c => "<td>" + c + "</td>").join("") + "</tr>";
  const sec = (tit, cls, cab, linhas) => linhas.length ? '<details class="ci-sec ' + cls + '"><summary>' + tit + '</summary><div class="ci-tabw"><table class="ci-tab"><thead><tr>' + cab.map(c => "<th>" + c + "</th>").join("") + "</tr></thead><tbody>" + linhas.join("") + "</tbody></table></div></details>" : "";
  const obras = P.obras.map(o => {
    const L = o.a.lan.linhas, apur = L.filter(r => r.mes && r.cat).length, meses = Array.from(new Set(L.map(r => r.mes).filter(m => m && m[0] !== "?"))).sort((x, y) => chaveMes(x) - chaveMes(y));
    const ruins = L.filter(r => r.mes && r.mes[0] === "?").length, fo = o.a.lan.fora;
    return tr([
      "<b>" + esc(apresentacao(o.a.obra)) + "</b><br><small>" + esc(o.a.arquivo) + " · código " + esc(o.a.codigo) + "</small>",
      esc(o.a.lan.aba) + " / " + esc(o.a.res.aba),
      fmtN(L.length) + "<br><small>" + fmtN(apur) + " com mês e categoria" + (o.apu.nDiv ? " · " + o.apu.nDiv + " divididos" : "") + "</small>" +
        (fo.outraObra.n + fo.semProj.n ? '<br><small class="w">' + fmtN(fo.outraObra.n + fo.semProj.n) + " de outros projetos (fora)</small>" : "") + (ruins ? '<br><small class="w">' + ruins + " com mês ilegível</small>" : ""),
      meses.length ? meses[0] + " a " + meses[meses.length - 1] : "—",
      o.cats + " (" + o.novas + " novas)<br><small>" + o.comTipo + " com tipo" + (o.semTipo ? ' · <span class="w">' + o.semTipo + " sem tipo</span>" : "") + "</small>",
      (o.existe ? (subst ? '<span class="w">substituir</span> (backup do atual)' : "já existe: <b>mantido</b>" + textoME2L(o)) : "<b>será criado</b>") +
        (o.a.lan.me2l.length && (!o.existe || subst) ? "<br><small>inclui " + fmtN(o.a.lan.me2l.length) + " linha(s) ME2L classificadas (R$ " + fmtV(o.a.lan.me2l.reduce((s, r) => s + r.Valor, 0)) + ")</small>" : "")
    ]);
  });
  const ruins = CI.analises.filter(a => a.erros.length).map(a => tr([esc(a.arquivo), esc(a.codigo || "—"), esc(a.erros.join("; "))]));
  const ln = l => l.map(x => tr([esc(apresentacao(x.obra)), esc(x.cat), esc(x.txt)]));
  const fora = []; P.obras.forEach(o => { const f = o.a.lan.fora; [["outraObra", "de outra obra"], ["semProj", "projeto sem cadastro no De-Para"]].forEach(([k, t]) => { if (f[k].n) fora.push(tr([esc(apresentacao(o.a.obra)), t + ": " + fmtN(f[k].n) + " linha(s), R$ " + fmtV(f[k].v), esc(Object.keys(f[k].proj).join("; "))])); }); });
  const nApu = P.obras.filter(o => !o.existe || subst || mudaME2L(o)).length;
  const nBD = P.novas.length + P.preencher.length;
  $("ciRes").innerHTML =
    '<div class="ci-kpis"><div><b>' + P.obras.length + "</b>obra(s) prontas</div><div><b>" + P.novas.length + "</b>categorias novas no BD</div><div><b>" + P.preencher.length + "</b>categorias completadas (tipo/etiqueta)</div><div><b>" + nApu + "</b>histórico(s) de apuração a gravar</div><div class=\"" + (ruins.length + P.semTipo.length + P.conflitos.length ? "w" : "") + '"><b>' + (ruins.length + P.semTipo.length + P.conflitos.length) + "</b>pendências</div></div>" +
    '<div class="ci-tabw"><table class="ci-tab"><thead><tr><th>Obra identificada</th><th>Abas</th><th>Lançamentos</th><th>Meses</th><th>Categorias</th><th>Histórico (Apuracao_OBRA)</th></tr></thead><tbody>' + (obras.join("") || '<tr><td colspan="6">Nenhuma obra pronta.</td></tr>') + "</tbody></table></div>" +
    (P.obras.some(o => o.existe) ? '<label class="ci-subst"><input type="checkbox" id="ciSubst"' + (subst ? " checked" : "") + "> Substituir também os históricos que já existem na pasta Apurações (o arquivo atual é guardado antes como Backup_…)</label>" : "") +
    (P.etqDesc.size ? '<div class="ci-alerta">⚠ Etiqueta(s) que não estão no cadastro de etiquetas: <b>' + Array.from(P.etqDesc.keys()).map(esc).join(", ") + "</b>. Nas linhas elas são mantidas; como padrão de categoria não foram usadas.</div>" : "") +
    sec("✕ Arquivos não carregados (" + ruins.length + ")", "dv", ["Arquivo", "Código", "Motivo"], ruins) +
    sec("⚠ Categorias sem tipo seguro (" + P.semTipo.length + ")", "w", ["Obra", "Categoria", "Por quê"], ln(P.semTipo)) +
    sec("⚠ Conflitos (" + P.conflitos.length + ")", "w", ["Obra", "Categoria", "Conflito"], ln(P.conflitos)) +
    sec("ℹ Erros de preenchimento do RESUMO considerados pela posição (" + P.avisos.length + ")", "", ["Obra", "Categoria", "Aviso"], ln(P.avisos)) +
    sec("ℹ Categorias com etiquetas diferentes (sem etiqueta padrão) (" + P.misturadas.length + ")", "", ["Obra", "Categoria", "Linhas por etiqueta"], ln(P.misturadas)) +
    sec("ℹ Linhas de outros projetos (não entram) (" + fora.length + ")", "", ["Obra", "Situação", "Projetos"], fora) +
    sec("✓ Categorias novas no BD (" + P.novas.length + ")", "", ["Obra", "Categoria", "Etiqueta", "Tipo", "Origem"], P.novas.map(x => tr([esc(apresentacao(x.obra)), esc(x.cat), esc(x.etq || "(sem etiqueta)"), esc(x.tipo || "—"), esc(x.origem)])));
  const cb = $("ciSubst"); if (cb) cb.onchange = desenharResumo;
  $("ciGravar").disabled = !(nBD || nApu);
  $("ciGravar").textContent = nBD || nApu ? "Gravar BD e históricos" : "Nada novo para gravar";
}

/* ---------------- gravação ---------------- */
function xlsxTabela(nomeAba, nomeTab, cab, linhas, tipos){
  const ult = letra(cab.length - 1), nLin = linhas.length + 1;
  const txt = (ref, s, v) => '<c r="' + ref + '" s="' + s + '" t="inlineStr"><is><t xml:space="preserve">' + xmlEsc(v) + "</t></is></c>";
  const p = ['<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><dimension ref="A1:' + ult + nLin + '"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>' +
    cab.map((c, j) => '<col min="' + (j + 1) + '" max="' + (j + 1) + '" width="' + Math.min(48, Math.max(12, String(c).length + 6)) + '" customWidth="1"/>').join("") + "</cols><sheetData>",
    '<row r="1">' + cab.map((c, j) => txt(letra(j) + "1", 4, c)).join("") + "</row>"];
  linhas.forEach((l, k) => {
    const rn = k + 2; let h = '<row r="' + rn + '">';
    l.forEach((v, j) => {
      const ref = letra(j) + rn, t = tipos ? tipos[j] : "texto";
      if (v === "" || v == null) return;
      if (t === "numero") h += '<c r="' + ref + '" s="2"><v>' + (Number(v) || 0) + "</v></c>";
      else if (t === "data") { const s = isoParaSerial(v); h += s != null ? '<c r="' + ref + '" s="3"><v>' + s + "</v></c>" : txt(ref, 1, v); }
      else h += txt(ref, 1, v);
    });
    p.push(h + "</row>");
  });
  p.push('</sheetData><tableParts count="1"><tablePart r:id="rId1"/></tableParts></worksheet>');
  const tabela = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<table xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" id="1" name="' + nomeTab + '" displayName="' + nomeTab + '" ref="A1:' + ult + nLin + '" totalsRowShown="0"><autoFilter ref="A1:' + ult + nLin + '"/><tableColumns count="' + cab.length + '">' +
    cab.map((c, j) => '<tableColumn id="' + (j + 1) + '" name="' + xmlEsc(c) + '"/>').join("") + '</tableColumns><tableStyleInfo name="TableStyleLight9" showFirstColumn="0" showLastColumn="0" showRowStripes="1" showColumnStripes="0"/></table>';
  const estilos = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="49" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  const ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/tables/table1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml"/></Types>';
  const R = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">';
  return [["[Content_Types].xml", ct], ["_rels/.rels", R + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ["xl/workbook.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="' + xmlEsc(nomeAba) + '" sheetId="1" r:id="rId1"/></sheets></workbook>'],
    ["xl/_rels/workbook.xml.rels", R + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
    ["xl/styles.xml", estilos], ["xl/worksheets/sheet1.xml", p.join("")],
    ["xl/worksheets/_rels/sheet1.xml.rels", R + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/table" Target="../tables/table1.xml"/></Relationships>'],
    ["xl/tables/table1.xml", tabela]];
}
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = u8 => { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
async function compactar(u8){ try { return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer()); } catch (e) { return null; } }
async function criarZip(arquivos){
  const te = new TextEncoder(), ped = [], cen = []; let off = 0;
  const ag = new Date(), hora = (ag.getHours() << 11) | (ag.getMinutes() << 5) | (ag.getSeconds() >> 1), dia = ((ag.getFullYear() - 1980) << 9) | ((ag.getMonth() + 1) << 5) | ag.getDate();
  for (const [nome, cont] of arquivos) {
    const n = te.encode(nome), bruto = typeof cont === "string" ? te.encode(cont) : cont, crc = crc32(bruto), comp = await compactar(bruto), met = comp ? 8 : 0, dados = comp || bruto;
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, met, true); lh.setUint16(10, hora, true); lh.setUint16(12, dia, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, dados.length, true); lh.setUint32(22, bruto.length, true); lh.setUint16(26, n.length, true);
    ped.push(new Uint8Array(lh.buffer), n, dados);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, met, true); ch.setUint16(12, hora, true); ch.setUint16(14, dia, true);
    ch.setUint32(16, crc, true); ch.setUint32(20, dados.length, true); ch.setUint32(24, bruto.length, true); ch.setUint16(28, n.length, true); ch.setUint32(42, off, true);
    cen.push(new Uint8Array(ch.buffer), n); off += 30 + n.length + dados.length;
  }
  const tc = cen.reduce((s, a) => s + a.length, 0), fim = new DataView(new ArrayBuffer(22));
  fim.setUint32(0, 0x06054b50, true); fim.setUint16(8, arquivos.length, true); fim.setUint16(10, arquivos.length, true); fim.setUint32(12, tc, true); fim.setUint32(16, off, true);
  return new Blob(ped.concat(cen, [new Uint8Array(fim.buffer)]), { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
async function gravarArquivo(pasta, nome, blob){ const fh = await pasta.getFileHandle(nome, { create: true }); const w = await fh.createWritable(); await w.write(blob); await w.close(); }
async function copiar(pasta, de, para){ const f = await (await pasta.getFileHandle(de)).getFile(); await gravarArquivo(pasta, para, f); }
const carimbo = () => { const d = new Date(), z = n => String(n).padStart(2, "0"); return d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + "_" + z(d.getHours()) + z(d.getMinutes()); };
async function gravar(){
  const P = CI.plano, subst = $("ciSubst") ? $("ciSubst").checked : false;
  if (!confirm("Gravar agora?\n\n• BD_Categorias: " + P.novas.length + " categoria(s) nova(s) e " + P.preencher.length + " completada(s). Uma cópia do BD atual é guardada antes (backup_BD_Categorias_…).\n• Históricos de apuração: " + P.obras.filter(o => !o.existe || subst || mudaME2L(o)).length + " arquivo(s)" +
    (P.obras.some(o => o.existe && !subst && mudaME2L(o)) ? " (nos que já existem, só o ME2L classificado e a marca ANTIGO são completados; cópia de segurança antes)" : "") + ".")) return;
  $("ciGravar").disabled = true;
  const feitos = [];
  try {
    if (!(await perm(C.pastas.bases, "readwrite", true)) || !(await perm(C.pastas.apuracoes, "readwrite", true))) throw new Error("as pastas Categorias e Apurações precisam estar liberadas para gravação");
    // 1) BD_Categorias: mantém tudo o que existe, completa vazios e acrescenta as novas
    if (P.novas.length || P.preencher.length) {
      const bk = "backup_BD_Categorias_" + carimbo() + ".xlsx";
      await copiar(C.pastas.bases, C.bdArq.name, bk); feitos.push("backup do BD: " + bk);
      P.preencher.forEach(({ bd, ch }) => { if (ch.etq) bd.etq = ch.etq; if (ch.tipo) bd.tipo = ch.tipo; });
      const extras = C.bdCols.filter(c => c && ["CATEGORIA FINAL", "OBRA", "OBRA / OUTROS", "TIPO"].indexOf(normalizar(c)) < 0);
      const cab = ["CATEGORIA FINAL", "OBRA", "OBRA / OUTROS", "TIPO"].concat(extras);
      const linhas = C.bd.map(r => [r.cat, r.obra, r.etq, r.tipo].concat(extras.map(e => r.extra[e] == null ? "" : r.extra[e])))
        .concat(P.novas.map(x => [x.cat, obraNoBD(x.obra), x.etq, x.tipo].concat(extras.map(() => ""))));
      await gravarArquivo(C.pastas.bases, C.bdArq.name, await criarZip(xlsxTabela("BD", "Categoria", cab, linhas)));
      feitos.push("BD_Categorias: " + P.novas.length + " nova(s), " + P.preencher.length + " completada(s)");
    }
    // 2) histórico de apuração por obra
    for (const o of P.obras) {
      if (o.existe && !subst) {
        if (!mudaME2L(o)) continue;
        await guardarHistoricoAtual(o, feitos);
        await gravarME2L(o);
        feitos.push(o.arqApu + ": " + [o.m2 ? "ME2L " + fmtN(o.m2.preencher.length) + " classificada(s), " + fmtN(o.m2.incluir.length) + " incluída(s)" : "", o.m3 && o.m3.marcar.length ? fmtN(o.m3.marcar.length) + " marcada(s) ANTIGO" : ""].filter(Boolean).join(" · "));
        await finalizarHistorico(o, feitos);
        continue;
      }
      if (o.existe) await guardarHistoricoAtual(o, feitos);
      const linhas = o.apu.linhas.map(r => SAIDA.map(([c]) => r[c] == null ? "" : r[c]));
      await gravarArquivo(C.pastas.apuracoes, o.arqApu, new Blob([montarHistoricoJson(o.a.obra, SAIDA.map(c => c[1]), linhas)], { type: "application/json" }));
      feitos.push(o.arqApu + ": " + fmtN(o.apu.linhas.length) + " linha(s)");
      await finalizarHistorico(o, feitos);
    }
    aviso("ok", "Gravado. " + feitos.join(" · "));
    $("ciRes").innerHTML = '<div class="ci-ok">✓ ' + feitos.map(esc).join("<br>✓ ") + "</div><p>A Apuração já pode ser aberta: cada obra abre com o histórico já apurado e as extrações novas entram como NOVA.</p>";
  } catch (e) {
    aviso("erro", "Não consegui gravar: " + (/NoModification|InvalidState|lock/i.test(e.name + e.message) ? "algum arquivo está aberto no Excel. Feche-o e tente novamente." : e.message) + (feitos.length ? " · Já feito: " + feitos.join(" · ") : ""));
    $("ciGravar").disabled = false;
  }
}

/* ---------------- eventos ---------------- */
$("btnCarga").onclick = () => { $("ciRes").innerHTML = ""; $("ciMsg").innerHTML = ""; $("ciGravar").disabled = true; desenharPastas(false); $("dlgCarga").showModal(); };
$("ciPastas").addEventListener("click", async e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.pasta) conectar(b.dataset.pasta);
  if (b.dataset.lib) { await perm(C.pastas[b.dataset.lib], DESC[b.dataset.lib][2], true); desenharPastas(false); }
});
$("ciLer").onclick = lerTudo;
$("ciGravar").onclick = gravar;
$("ciFechar").onclick = () => $("dlgCarga").close();
if (!window.showDirectoryPicker) $("btnCarga").title = "Abra no Edge atualizado para usar a carga inicial";
// para conferência/testes
window.__cargaInicial = { C, lerBases, analisar, montarPlano, lerResumo, linhasApuracao, planoME2L, planoMarcas, gravarME2L, guardarHistoricoAtual, finalizarHistorico, get CI(){ return CI; } };
})();
