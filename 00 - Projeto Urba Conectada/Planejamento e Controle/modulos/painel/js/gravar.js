/* =====================================================================
   PAINEL — GRAVAÇÃO DA BASEDASHBOARD_V2 (sem Excel)
   Parte do modelo (cópia da v2 original), deixa só as abas que o Power BI lê
   e troca os dados das tabelas; o resto da planilha fica como estava.
   Mesmas regras da versão Python.
   ===================================================================== */

/* ---------- escrita do .zip (deflate do próprio navegador) ---------- */
const TAB_CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8){ let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = TAB_CRC[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
async function comprimir(u8){
  const st = new Blob([u8]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(st).arrayBuffer());
}
// partes = [[nome, Uint8Array]]; devolve um Blob .zip
async function montarZip(partes){
  const te = new TextEncoder(), pedacos = [], central = [];
  let pos = 0;
  const agora = new Date();
  const hora = (agora.getHours() << 11) | (agora.getMinutes() << 5) | (agora.getSeconds() >> 1);
  const data = ((agora.getFullYear() - 1980) << 9) | ((agora.getMonth() + 1) << 5) | agora.getDate();
  for (const [nome, dados] of partes) {
    const nb = te.encode(nome), crc = crc32(dados), comp = await comprimir(dados);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 8, true);
    lh.setUint16(10, hora, true); lh.setUint16(12, data, true); lh.setUint32(14, crc, true);
    lh.setUint32(18, comp.length, true); lh.setUint32(22, dados.length, true); lh.setUint16(26, nb.length, true); lh.setUint16(28, 0, true);
    pedacos.push(lh.buffer, nb, comp);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 8, true);
    ch.setUint16(12, hora, true); ch.setUint16(14, data, true); ch.setUint32(16, crc, true); ch.setUint32(20, comp.length, true);
    ch.setUint32(24, dados.length, true); ch.setUint16(28, nb.length, true); ch.setUint32(42, pos, true);
    central.push(ch.buffer, nb);
    pos += 30 + nb.length + comp.length;
  }
  const tamCentral = central.reduce((s, b) => s + (b.byteLength != null ? b.byteLength : b.length), 0);
  const fim = new DataView(new ArrayBuffer(22));
  fim.setUint32(0, 0x06054b50, true); fim.setUint16(8, partes.length, true); fim.setUint16(10, partes.length, true);
  fim.setUint32(12, tamCentral, true); fim.setUint32(16, pos, true);
  return new Blob(pedacos.concat(central, [fim.buffer]), { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

/* ---------- células ---------- */
const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function xmlTexto(s){
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, c => "_x" + c.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0") + "_");
}
function celulaXml(ref, v, estilo){
  const s = estilo ? ' s="' + estilo + '"' : "";
  if (v == null || ehErro(v)) return "";
  if (typeof v === "string") {
    if (v === "") return '<c r="' + ref + '"' + s + ' t="inlineStr"><is><t></t></is></c>';
    const sp = /^\s/.test(v) || /\s$/.test(v) || v.indexOf("\n") >= 0 ? ' xml:space="preserve"' : "";
    return '<c r="' + ref + '"' + s + ' t="inlineStr"><is><t' + sp + ">" + xmlTexto(v) + "</t></is></c>";
  }
  if (typeof v === "boolean") return '<c r="' + ref + '"' + s + ' t="b"><v>' + (v ? 1 : 0) + "</v></c>";
  const x = numDe(v);
  return '<c r="' + ref + '"' + s + "><v>" + (x === Math.trunc(x) && Math.abs(x) < 1e15 ? String(x) : reprPy(x)) + "</v></c>";
}
// repr() do Python para número: menor texto que volta ao mesmo valor; expoente fora de 1e-4 a 1e16
function reprPy(x){
  if (!isFinite(x)) return x > 0 ? "inf" : x < 0 ? "-inf" : "nan";
  const [m, e] = x.toExponential().split("e"), n = +e;
  if (n < -4 || n >= 16) return m + "e" + (n < 0 ? "-" : "+") + String(Math.abs(n)).padStart(2, "0");
  const s = String(x);
  return s.indexOf(".") < 0 ? s + ".0" : s;
}
const RE_REF_CEL = /^([A-Z]+)(\d+)$/;
// troca as células da tabela (colunas e linhas da tabela) pelos dados novos; o resto da aba fica igual
function reescreverAba(xmlAba, refTabela, tabelaNova, colsV2){
  const [a, b] = refTabela.split(":"), ma = RE_REF_CEL.exec(a), mb = RE_REF_CEL.exec(b);
  const c0 = colNum(ma[1]), l0 = +ma[2], c1 = colNum(mb[1]), l1 = +mb[2];
  const nNovo = Math.max(tabelaNova.rows.length, 1), l1Novo = l0 + nNovo, desloc = l1Novo - l1;
  const ini = xmlAba.indexOf("<sheetData"), fimTag = xmlAba.indexOf("</sheetData>");
  let corpo, fim;
  if (fimTag < 0) { fim = xmlAba.indexOf("/>", ini) + 2; corpo = ""; }
  else { corpo = xmlAba.slice(xmlAba.indexOf(">", ini) + 1, fimTag); fim = fimTag + "</sheetData>".length; }
  // aba que só tem a tabela (o comum): basta ler o cabeçalho e a 1ª linha de dados
  const md = /<dimension ref="([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?"/.exec(xmlAba);
  let soTabela = false;
  if (md && md[3]) { const dc0 = colNum(md[1]), dl0 = +md[2], dc1 = colNum(md[3]), dl1 = +md[4]; soTabela = dc0 >= c0 && dc1 <= c1 && dl0 >= l0 && dl1 <= l1; }
  let trecho = corpo;
  if (soTabela) { const corte = corpo.indexOf('<row r="' + (l0 + 2) + '"'); if (corte >= 0) trecho = corpo.slice(0, corte); }
  const linhas = new Map(), estiloCol = {};
  const ent = l => { if (!linhas.has(l)) linhas.set(l, ["", []]); return linhas.get(l); };
  for (const mrow of trecho.matchAll(/<row\b[^>]*?(?:\/>|>[\s\S]*?<\/row>)/g)) {
    const txt = mrow[0], cabRow = txt.slice(0, txt.indexOf(">") + 1);
    const mr = /\br="(\d+)"/.exec(cabRow);
    if (!mr) continue;
    const lin = +mr[1];
    const atr = cabRow.slice(4).replace(/>$/, "").replace(/\/$/, "").replace(/\s*\b(r|spans)="[^"]*"/g, "").trim();
    for (const mc of txt.matchAll(/<c\b[^>]*?(?:\/>|>[\s\S]*?<\/c>)/g)) {
      let cx = mc[0];
      const m2 = /\br="([A-Z]+)(\d+)"/.exec(cx);
      if (!m2) continue;
      const col = colNum(m2[1]), lc = +m2[2], dentro = c0 <= col && col <= c1;
      if (dentro && lc === l0 + 1) { const ms = /\bs="(\d+)"/.exec(cx.slice(0, cx.indexOf(">"))); estiloCol[col] = ms ? ms[1] : ""; }
      if (dentro && l0 < lc && lc <= l1) continue;                 // corpo antigo da tabela: sai
      let destino = lc;
      if (dentro && lc > l1) { destino = lc + desloc; cx = cx.replace('r="' + m2[1] + lc + '"', 'r="' + m2[1] + destino + '"'); }
      ent(destino)[1].push([col, cx]);
    }
    ent(lin)[0] = atr;
  }
  const posN = {}; tabelaNova.cols.forEach((c, i) => posN[c] = i);
  const mapa = colsV2.map(c => c in posN ? posN[c] : -1);
  const letras = colsV2.map((_, j) => colLetras(c0 + j)), estilos = colsV2.map((_, j) => estiloCol[c0 + j] || "");
  tabelaNova.rows.forEach((r, i) => {
    const lin = l0 + 1 + i, e = ent(lin);
    mapa.forEach((pn, j) => { if (pn >= 0) { const x = celulaXml(letras[j] + lin, r[pn], estilos[j]); if (x) e[1].push([c0 + j, x]); } });
  });
  const partes = [];
  let maxLin = 1, maxCol = c1;
  for (const lin of Array.from(linhas.keys()).sort((x, y) => x - y)) {
    const [atr, cels] = linhas.get(lin);
    if (lin > l1Novo && lin <= l1 && !cels.length) continue;        // linha que sobrou do corpo antigo, vazia: sai
    cels.sort((x, y) => x[0] - y[0]);
    if (cels.length) maxCol = Math.max(maxCol, cels[cels.length - 1][0]);
    maxLin = Math.max(maxLin, lin);
    partes.push('<row r="' + lin + '"' + (atr ? " " + atr : "") + ">" + cels.map(x => x[1]).join("") + "</row>");
  }
  let xml = xmlAba.slice(0, ini) + "<sheetData>" + partes.join("") + "</sheetData>" + xmlAba.slice(fim);
  xml = xml.replace(/<dimension ref="[^"]*"\/>/, '<dimension ref="A1:' + colLetras(maxCol) + maxLin + '"/>');
  return [xml, colLetras(c0) + l0 + ":" + colLetras(c1) + l1Novo];
}
// XML de uma aba nova: cabeçalho na linha 1 e os dados abaixo (datas com o formato de data da base)
function abaNovaXml(t, estData){
  const nc = Math.max(t.cols.length, 1), letras = Array.from({ length: nc }, (_, j) => colLetras(j + 1));
  const linhas = ['<row r="1">' + t.cols.map((c, j) => celulaXml(letras[j] + "1", String(c), "")).join("") + "</row>"];
  t.rows.forEach((r, i) => {
    const cel = [];
    r.slice(0, nc).forEach((v, j) => { const x = celulaXml(letras[j] + (i + 2), v, v instanceof D ? estData : ""); if (x) cel.push(x); });
    linhas.push('<row r="' + (i + 2) + '">' + cel.join("") + "</row>");
  });
  const ult = letras[letras.length - 1] + (t.rows.length + 1);
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<dimension ref="A1:' + ult + '"/><sheetViews><sheetView workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/><sheetData>' +
    linhas.join("") + "</sheetData></worksheet>";
}

/* ---------- a base ----------
   modelo = ArrayBuffer da cópia da v2; manuais = { aba: T } (Cadastro de Obras); novas = { aba: T } (abas simples);
   tabelasExtra = outras tabelas de saidas a trocar (ex.: dBaseConhecimento). Devolve um Blob. */
async function gravarBase(modelo, saidas, avisos, opcoes){
  opcoes = opcoes || {};
  const zip = await abrirZip(modelo), td = new TextDecoder("utf-8"), te = new TextEncoder();
  const partes = new Map();
  for (const n of zip.nomes) partes.set(n, await zip.bytes(n));
  const txt = n => td.decode(partes.get(n));
  let wb = txt("xl/workbook.xml"), rels = txt("xl/_rels/workbook.xml.rels"), ct = txt("[Content_Types].xml");
  const relAlvo = {};
  for (const m of rels.matchAll(/<Relationship [^>]*?Id="([^"]+)"[^>]*?Target="([^"]+)"/g)) relAlvo[m[1]] = m[2];
  for (const m of rels.matchAll(/<Relationship [^>]*?Target="([^"]+)"[^>]*?Id="([^"]+)"/g)) relAlvo[m[2]] = m[1];
  const abas = [];
  for (const m of wb.matchAll(/<sheet\b[^>]*\/>/g)) {
    const el = m[0], nome = desescXml(/\bname="([^"]*)"/.exec(el)[1]), rid = /\br:id="([^"]+)"/.exec(el)[1];
    abas.push({ nome, rid, parte: resolverAlvo("xl", relAlvo[rid]), el });
  }
  const manter = new Set(opcoes.soAbas || ABAS_V2), remover = new Set();
  const indiceAntigo = {}; abas.forEach((a, i) => indiceAntigo[a.nome] = i);
  const novosIndices = {}; let k = 0;
  for (const a of abas) if (manter.has(a.nome)) novosIndices[indiceAntigo[a.nome]] = k++;
  const relsDe = parte => { const i = parte.lastIndexOf("/"); return parte.slice(0, i) + "/_rels/" + parte.slice(i + 1) + ".rels"; };
  const dirDe = parte => parte.slice(0, parte.lastIndexOf("/"));
  function coletar(parte){
    remover.add(parte);
    const rp = relsDe(parte);
    if (!partes.has(rp)) return;
    remover.add(rp);
    for (const m of txt(rp).matchAll(/<Relationship [^>]*\/>/g)) {
      if (m[0].indexOf('TargetMode="External"') >= 0) continue;
      const alvo = resolverAlvo(dirDe(parte), /Target="([^"]+)"/.exec(m[0])[1]);
      if (partes.has(alvo) && !remover.has(alvo)) coletar(alvo);
    }
  }
  // 1. abas que saem
  for (const a of abas) if (!manter.has(a.nome)) {
    wb = wb.replace(a.el, "");
    rels = rels.replace(new RegExp('<Relationship [^>]*?Id="' + escRe(a.rid) + '"[^>]*\\/>'), "");
    coletar(a.parte);
  }
  // partes usadas por abas que ficam não podem sair (ex.: printerSettings compartilhado)
  for (const a of abas) if (manter.has(a.nome)) {
    const rp = relsDe(a.parte);
    if (partes.has(rp)) for (const m of txt(rp).matchAll(/Target="([^"]+)"/g)) remover.delete(resolverAlvo(dirDe(a.parte), m[1]));
  }
  // 2. nomes definidos: tira os das abas removidas e reindexa localSheetId
  const removidas = abas.filter(a => !manter.has(a.nome)).map(a => a.nome);
  wb = wb.replace(/<definedName\b[^>]*?(?:\/>|>[\s\S]*?<\/definedName>)/g, el => {
    const corpo = el.replace(/<[^>]+>/g, "");
    for (const n of removidas) if (corpo.indexOf("'" + n.replace(/'/g, "''") + "'!") >= 0 || corpo.indexOf(n + "!") >= 0) return "";
    const ml = /localSheetId="(\d+)"/.exec(el);
    if (ml) { const ant = +ml[1]; if (!(ant in novosIndices)) return ""; el = el.replace(ml[0], 'localSheetId="' + novosIndices[ant] + '"'); }
    return el;
  });
  wb = wb.replace(/<definedNames>\s*<\/definedNames>/, "").replace(/\bactiveTab="\d+"/, 'activeTab="0"').replace(/\bfirstSheet="\d+"/, 'firstSheet="0"');
  // 3. calcChain sai (o Excel refaz); [trash] do modelo também (sobra do Office, sem tipo no [Content_Types])
  rels = rels.replace(/<Relationship [^>]*calcChain[^>]*\/>/g, "");
  remover.add("xl/calcChain.xml");
  for (const n of partes.keys()) if (n.startsWith("[trash]/")) remover.add(n);
  // 4. conexões: fica só a da dBaseConhecimento
  if (partes.has("xl/connections.xml")) {
    const con = txt("xl/connections.xml").replace(/<connection\b[\s\S]*?<\/connection>/g, el => el.indexOf('name="Consulta - dBaseConhecimento"') >= 0 ? el : "");
    partes.set("xl/connections.xml", te.encode(con));
  }
  // 5. tabelas: as geradas e as fixas deixam de ser consultas (só a dBaseConhecimento continua)
  const mapaTab = {};
  for (const a of abas) {
    if (!manter.has(a.nome)) continue;
    const rp = relsDe(a.parte);
    if (!partes.has(rp)) continue;
    for (const m of txt(rp).matchAll(/<Relationship [^>]*\/>/g)) {
      if (m[0].indexOf('/table"') < 0) continue;
      const tp = resolverAlvo(dirDe(a.parte), /Target="([^"]+)"/.exec(m[0])[1]);
      let tx = txt(tp);
      const nomeTab = /<table\b[^>]*\bname="([^"]+)"/.exec(tx)[1];
      mapaTab[nomeTab] = [a.parte, tp];
      if (nomeTab === "dBaseConhecimento") continue;
      const trp = relsDe(tp);
      if (partes.has(trp)) { for (const mq of txt(trp).matchAll(/Target="([^"]+)"/g)) remover.add(resolverAlvo(dirDe(tp), mq[1])); remover.add(trp); }
      tx = tx.replace(/\s+tableType="queryTable"/g, "").replace(/\s+queryTableFieldId="\d+"/g, "");
      partes.set(tp, te.encode(tx));
    }
  }
  // 6. troca os dados das tabelas geradas
  for (const nomeTab of (opcoes.soAbas ? [] : TABELAS_V2).concat(opcoes.tabelasExtra || [])) {
    if (!saidas[nomeTab]) { avisos.push("Base: a tabela " + nomeTab + " não foi gerada; ficou a do modelo."); continue; }
    if (!mapaTab[nomeTab]) { avisos.push("Base: a tabela " + nomeTab + " não existe no modelo da base."); continue; }
    const [parteAba, tp] = mapaTab[nomeTab];
    let tx = txt(tp);
    const ref = /<table\b[^>]*\bref="([^"]+)"/.exec(tx)[1];
    const colsV2 = Array.from(tx.matchAll(/<tableColumn\b[^>]*\bname="([^"]*)"/g), m => m[1].replace(/&amp;/g, "&").replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/_x000a_/g, "\n").replace(/_x000A_/g, "\n"));
    const [novoXml, novoRef] = reescreverAba(txt(parteAba), ref, saidas[nomeTab], colsV2);
    partes.set(parteAba, te.encode(novoXml));
    partes.set(tp, te.encode(tx.split('ref="' + ref + '"').join('ref="' + novoRef + '"')));    // tabela e autoFilter
  }
  // 6b. abas simples que vêm do Cadastro de Obras (cabeçalho na linha 1, mesmas colunas da base)
  const parteDaAba = {}; abas.forEach(a => parteDaAba[a.nome] = a.parte);
  for (const [nomeAba, t] of Object.entries(opcoes.manuais || {})) {
    if (!parteDaAba[nomeAba]) { avisos.push("Base: a aba " + nomeAba + " não existe no modelo da base (cadastro não copiado)."); continue; }
    const xmlAba = txt(parteDaAba[nomeAba]);
    const md = /<dimension ref="[A-Z]+\d+(?::[A-Z]+(\d+))?"/.exec(xmlAba);
    const ult = md && md[1] ? +md[1] : 1;
    const [novoXml] = reescreverAba(xmlAba, "A1:" + colLetras(t.cols.length) + Math.max(ult, 2), t, t.cols.slice());
    partes.set(parteDaAba[nomeAba], te.encode(novoXml));
  }
  // 6c. abas novas (abas simples configuradas na tela): cabeçalho na linha 1, sem tabela (o Power BI lê a aba)
  const novas = opcoes.novas || {};
  if (Object.keys(novas).length) {
    const st = partes.has("xl/styles.xml") ? txt("xl/styles.xml") : "";
    let estData = "";
    const mx = /<cellXfs[^>]*>([\s\S]*?)<\/cellXfs>/.exec(st);
    if (mx) { const xfs = mx[1].match(/<xf\b[^>]*?(?:\/>|>[\s\S]*?<\/xf>)/g) || []; const i = xfs.findIndex(x => /\bnumFmtId="14"/.test(x)); if (i >= 0) estData = String(i); }
    let prox = Math.max(0, ...Array.from(wb.matchAll(/<sheet\b[^>]*\bsheetId="(\d+)"/g), m => +m[1]));
    let n = 0;
    for (const [nomeAba, t] of Object.entries(novas)) {
      n++;
      while (partes.has("xl/worksheets/aba_simples" + n + ".xml")) n++;
      const parte = "xl/worksheets/aba_simples" + n + ".xml";
      partes.set(parte, te.encode(abaNovaXml(t, estData)));
      prox++;
      const rid = "rIdAbaSimples" + prox, nomeXml = xmlTexto(nomeAba).replace(/"/g, "&quot;");
      wb = wb.replace("</sheets>", '<sheet name="' + nomeXml + '" sheetId="' + prox + '" r:id="' + rid + '"/></sheets>');
      rels = rels.replace("</Relationships>", '<Relationship Id="' + rid + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/' + parte.split("/").pop() + '"/></Relationships>');
      ct = ct.replace("</Types>", '<Override PartName="/' + parte + '" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>');
    }
  }
  // 6d. nomes ocultos das consultas (DadosExternos_*): só fica o da dBaseConhecimento, com o tamanho novo da tabela.
  //     Nome sem consulta ou com tamanho diferente da tabela faz o Excel "reparar" o arquivo e o Power BI
  //     não acha as tabelas ("A coluna 'Item' da tabela não foi encontrada") — correção de 31/10/2026.
  const nomesAbasWb = Array.from(wb.matchAll(/<sheet\b[^>]*\bname="([^"]*)"/g), m => desescXml(m[1]));
  const consulta = mapaTab.dBaseConhecimento;
  const abaConsulta = consulta ? (abas.find(a => a.parte === consulta[0]) || {}).nome : null;
  const refConsulta = consulta ? /<table\b[^>]*\bref="([^"]+)"/.exec(txt(consulta[1]))[1].replace(/([A-Z]+)(\d+)/g, "$$$1$$$2") : null;
  wb = wb.replace(/<definedName\b[^>]*\bname="DadosExternos_\d+"[^>]*>[\s\S]*?<\/definedName>/g, el => {
    const ml = /localSheetId="(\d+)"/.exec(el);
    if (!ml || !abaConsulta || nomesAbasWb[+ml[1]] !== abaConsulta) return "";
    return el.replace(/!([^<]*)<\/definedName>/, () => "!" + refConsulta + "</definedName>");
  });
  wb = wb.replace(/<definedNames>\s*<\/definedNames>/, "");
  // 7. limpa [Content_Types] e grava
  for (const p of remover) ct = ct.replace(new RegExp('<Override [^>]*PartName="/' + escRe(p) + '"[^>]*\\/>', "g"), "");
  partes.set("xl/workbook.xml", te.encode(wb));
  partes.set("xl/_rels/workbook.xml.rels", te.encode(rels));
  partes.set("[Content_Types].xml", te.encode(ct));
  const ordem = ["[Content_Types].xml"].concat(Array.from(partes.keys()).filter(n => n !== "[Content_Types].xml"));
  return montarZip(ordem.filter(n => !remover.has(n)).map(n => [n, partes.get(n)]));
}
