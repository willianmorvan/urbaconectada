/* =====================================================================
   RATEIO BACKOFFICE — exporta a nota de débito no MODELO da controladoria
   Parte de uma Planilha ND sua (guardada no banco como modelo-nd.xlsx):
   • não mexe nas outras abas (POP Instruções, RECLASSIFICAÇÃO, …)
   • aba "Planilha ND": troca só as linhas de dados (da linha 4 em diante);
     as colunas de conferência (U a Z) recebem as mesmas fórmulas da linha 4
   • aba "Check Coletores": acrescenta os centros, diagramas e ordens que a
     nota usa e ainda não estão lá (A código, B OP, D empresa, E divisão,
     F empresa de novo — a nota procura a divisão na E e devolve a F)
   O Excel recalcula as fórmulas ao abrir.
   ===================================================================== */
const NOME_MODELO_ND = "modelo-nd.xlsx";
const LINHA_INICIAL_ND = 4;

/* ---------- zip (mesma técnica do Painel: deflate do próprio navegador) ---------- */
const TAB_CRC_ND = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32Nd(u8){ let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = TAB_CRC_ND[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
async function deflateNd(u8){ const st = new Blob([u8]).stream().pipeThrough(new CompressionStream("deflate-raw")); return new Uint8Array(await new Response(st).arrayBuffer()); }
async function zipNd(partes){
  const te = new TextEncoder(), pedacos = [], central = []; let pos = 0;
  const ag = new Date(), hora = (ag.getHours() << 11) | (ag.getMinutes() << 5) | (ag.getSeconds() >> 1), data = ((ag.getFullYear() - 1980) << 9) | ((ag.getMonth() + 1) << 5) | ag.getDate();
  for (const [nome, dados] of partes) {
    const nb = te.encode(nome), crc = crc32Nd(dados), comp = await deflateNd(dados);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 8, true);
    lh.setUint16(10, hora, true); lh.setUint16(12, data, true); lh.setUint32(14, crc, true);
    lh.setUint32(18, comp.length, true); lh.setUint32(22, dados.length, true); lh.setUint16(26, nb.length, true);
    pedacos.push(lh.buffer, nb, comp);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 8, true);
    ch.setUint16(12, hora, true); ch.setUint16(14, data, true); ch.setUint32(16, crc, true); ch.setUint32(20, comp.length, true);
    ch.setUint32(24, dados.length, true); ch.setUint16(28, nb.length, true); ch.setUint32(42, pos, true);
    central.push(ch.buffer, nb);
    pos += 30 + nb.length + comp.length;
  }
  const tam = central.reduce((s, b) => s + (b.byteLength != null ? b.byteLength : b.length), 0);
  const fim = new DataView(new ArrayBuffer(22));
  fim.setUint32(0, 0x06054b50, true); fim.setUint16(8, partes.length, true); fim.setUint16(10, partes.length, true);
  fim.setUint32(12, tam, true); fim.setUint32(16, pos, true);
  return new Blob(pedacos.concat(central, [fim.buffer]), { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

/* ---------- células ---------- */
const xmlEsc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ehNumeroTexto = v => typeof v === "string" && /^\d{1,15}$/.test(v);
function celula(ref, v, s, codigosNumero){
  const st = s ? ' s="' + s + '"' : "";
  if (v == null || v === "") return s ? '<c r="' + ref + '"' + st + "/>" : "";   // vazia mantém a cor da coluna
  if (typeof v === "number" || (codigosNumero && ehNumeroTexto(v))) return '<c r="' + ref + '"' + st + "><v>" + Number(v) + "</v></c>";
  return '<c r="' + ref + '"' + st + ' t="inlineStr"><is><t xml:space="preserve">' + xmlEsc(v) + "</t></is></c>";
}
const COLS_ND = "ABCDEFGHIJKLMNOPQRST".split(""), COLS_CHECK = "UVWXYZ".split("");

// estilos e fórmulas da linha-modelo (linha 4) da aba Planilha ND
function linhaModelo(xml){
  const m = xml.match(new RegExp('<row[^>]*\\sr="' + LINHA_INICIAL_ND + '"[^>]*>([\\s\\S]*?)</row>'));
  const est = {}, form = {}, val = {};
  if (!m) return { est, form, val };
  const re = /<c\s+r="([A-Z]+)\d+"([^>]*?)(\/>|>([\s\S]*?)<\/c>)/g; let c;
  while ((c = re.exec(m[1]))) {
    const s = (c[2].match(/\ss="(\d+)"/) || [])[1]; if (s) est[c[1]] = s;
    const corpo = c[4] || "", f = corpo.match(/<f\b[^>]*?>([\s\S]*?)<\/f>/);
    if (f && f[1]) { form[c[1]] = desescXml(f[1]); continue; }
    // fórmula compartilhada: a linha 4 só aponta (<f t="shared" si="n"/>); o texto está na célula-mestre — desloca até a linha 4
    const si = (corpo.match(/<f\b[^>]*\bt="shared"[^>]*\bsi="(\d+)"[^>]*\/>/) || corpo.match(/<f\b[^>]*\bsi="(\d+)"[^>]*\bt="shared"[^>]*\/>/) || [])[1];
    if (si != null) {
      const mm = xml.match(new RegExp('<c\\s+r="[A-Z]+(\\d+)"[^>]*[^/]>(?:(?!</c>)[\\s\\S])*?<f\\b[^>]*\\bsi="' + si + '"[^>]*[^/]>([^<]+)</f>'));
      if (mm) { form[c[1]] = deslocarLinhas(desescXml(mm[2]), LINHA_INICIAL_ND - +mm[1]); continue; }
    }
    // sem fórmula, mas com valor fixo (ex.: "-"): repete o valor em todas as linhas
    const v = corpo.match(/<v>([\s\S]*?)<\/v>/), t = (c[2].match(/\st="(\w+)"/) || [])[1];
    if (v) val[c[1]] = { t, v: v[1] };
  }
  return { est, form, val };
}
const linhasAte = (xml, ate) => { const out = []; const re = /<row[^>]*\sr="(\d+)"[^>]*?(\/>|>[\s\S]*?<\/row>)/g; let m; while ((m = re.exec(xml))) if (+m[1] <= ate) out.push(m[0]); return out.join(""); };
const ultimaLinha = xml => { let n = 0; const re = /<row[^>]*\sr="(\d+)"/g; let m; while ((m = re.exec(xml))) n = Math.max(n, +m[1]); return n; };
function trocarSheetData(xml, novo){
  if (/<sheetData\s*\/>/.test(xml)) return xml.replace(/<sheetData\s*\/>/, "<sheetData>" + novo + "</sheetData>");
  return xml.replace(/<sheetData>[\s\S]*<\/sheetData>/, "<sheetData>" + novo + "</sheetData>");
}
const ajustarFaixa = (xml, ult) => xml.replace(/(<dimension ref="[A-Z]+\d+:[A-Z]+)\d+"/, "$1" + ult + '"').replace(/(<autoFilter ref="[A-Z]+\d+:[A-Z]+)\d+"/, "$1" + ult + '"');

// estilo igual ao da célula, mas com formato "0" (diagrama 100000700553 não aparece como 1,00001E+11)
function estiloInteiro(st, base, cache){
  const k = base || "0";
  if (cache[k]) return cache[k];
  const m = st.xml.match(/<cellXfs[^>]*>([\s\S]*?)<\/cellXfs>/), xfs = m ? m[1].match(/<xf\b[^>]*?(\/>|>[\s\S]*?<\/xf>)/g) || [] : [];
  if (!xfs.length) return base;
  const xf = (xfs[+k] || xfs[0]).replace(/\s(numFmtId|applyNumberFormat)="\d+"/g, "").replace(/<xf\b/, '<xf numFmtId="1" applyNumberFormat="1"');
  st.xml = st.xml.replace(/(<cellXfs[^>]*count=")\d+"/, "$1" + (xfs.length + 1) + '"').replace("</cellXfs>", xf + "</cellXfs>");
  return cache[k] = String(xfs.length);
}

/* ---------- entregar o arquivo: baixar ou mandar por e-mail ----------
   E-mail: abre a janela "Compartilhar" do Windows com o arquivo (Outlook/Email).
   Se o navegador não oferecer, baixa o arquivo e abre um e-mail novo para anexar. */
async function entregar(blob, nome, email){
  if (email) {
    const f = new File([blob], nome, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [f] })) {
      try { await navigator.share({ files: [f], title: nome }); return; }
      catch (e) { if (e.name === "AbortError") return; }
    }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = nome;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  if (email) {
    location.href = "mailto:?subject=" + encodeURIComponent(nome.replace(/\.xlsx$/i, "")) + "&body=" + encodeURIComponent("Segue em anexo o arquivo " + nome + ".");
    mensagem("ok", "O arquivo foi baixado (pasta Downloads). Anexe-o ao e-mail que foi aberto.");
  }
}
// par de botões: Exportar + E-mail. A ação fica em S.exp[id](email)
const botoesExportar = (id, rotulo, acao, desligado) => { S.exp[id] = acao;
  return `<span class="bt-exp"><button class="bt bt--forte" data-exp="${id}" ${desligado ? "disabled" : ""}>${rotulo}</button><button class="bt" data-exp="${id}" data-email="1" title="Enviar por e-mail" ${desligado ? "disabled" : ""}>✉ E-mail</button></span>`; };

/* ---------- Excel simples (diagramas, extração): uma aba, cabeçalho em negrito ---------- */
async function xlsxSimples(nomeAba, linhas, outrasAbas){
  return xlsxAbas([{ nome: nomeAba, linhas }].concat(outrasAbas || []));
}
// várias abas: [{ nome, linhas }] — 1ª linha de cada aba é cabeçalho (verde, congelado, com filtro)
async function xlsxAbas(abas){
  const te = new TextEncoder(), cols = n => { let s = ""; n++; while (n) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = (n - 1 - r) / 26; } return s; };
  // aba da tabela dinâmica: sem estilo próprio, sem congelar e sem filtro (o Excel desenha a tabela)
  const folha = (linhas, ehPivo) => {
    if (ehPivo) return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols><col min="1" max="1" width="22" customWidth="1"/><col min="2" max="2" width="18" customWidth="1"/></cols><sheetData>' +
      linhas.map((ln, ri) => '<row r="' + (ri + 1) + '">' + ln.map((v, ci) => { const ref = cols(ci) + (ri + 1); return typeof v === "number" ? '<c r="' + ref + '"><v>' + v + "</v></c>" : '<c r="' + ref + '" t="inlineStr"><is><t>' + xmlEsc(v) + "</t></is></c>"; }).join("") + "</row>").join("") + "</sheetData></worksheet>";
    const corpo = linhas.map((ln, ri) => '<row r="' + (ri + 1) + '">' + ln.map((v, ci) => {
      if (v == null || v === "") return "";
      const ref = cols(ci) + (ri + 1), s = ri === 0 ? ' s="1"' : "";
      return typeof v === "number" ? '<c r="' + ref + '"' + s + "><v>" + v + "</v></c>" : '<c r="' + ref + '"' + s + ' t="inlineStr"><is><t xml:space="preserve">' + xmlEsc(v) + "</t></is></c>";
    }).join("") + "</row>").join("");
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetData>' + corpo + '</sheetData>' + (linhas.length ? '<autoFilter ref="A1:' + cols(Math.max(0, linhas[0].length - 1)) + linhas.length + '"/>' : "") + "</worksheet>";
  };
  const n = abas.length, idx = [...Array(n).keys()];
  // tabela dinâmica (uma por arquivo): aba com { pivo: { fonte: índice da aba de dados, linha: coluna das linhas, valor: coluna somada } }.
  // O Excel monta a tabela ao abrir (refreshOnLoad); a aba já vem preenchida com o mesmo resultado.
  const ip = abas.findIndex(a => a.pivo), R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  let pv = null;
  if (ip >= 0) {
    const { fonte, linha, valor } = abas[ip].pivo, dados = abas[fonte].linhas, cab = dados[0], corpo = dados.slice(1);
    const itens = [...new Set(corpo.map(l => String(l[linha] == null ? "" : l[linha])))].sort();
    const soma = {}; corpo.forEach(l => { const c = String(l[linha] == null ? "" : l[linha]); soma[c] = (soma[c] || 0) + (+l[valor] || 0); });
    const r2 = v => Math.round(v * 100) / 100, tot = r2(itens.reduce((s, c) => s + soma[c], 0));
    abas[ip].linhas = [["Rótulos de Linha", "Soma de " + cab[valor]]].concat(itens.map(c => [c, r2(soma[c])]), [["Total Geral", tot]]);
    const campo = (nm, ci) => {
      if (ci === linha) return '<cacheField name="' + xmlEsc(nm) + '" numFmtId="0"><sharedItems count="' + itens.length + '">' + itens.map(c => '<s v="' + xmlEsc(c) + '"/>').join("") + "</sharedItems></cacheField>";
      const nums = corpo.map(l => l[ci]).filter(v => typeof v === "number");
      if (nums.length && nums.length === corpo.filter(l => l[ci] != null && l[ci] !== "").length)
        return '<cacheField name="' + xmlEsc(nm) + '" numFmtId="0"><sharedItems containsSemiMixedTypes="0" containsString="0" containsNumber="1"' + (nums.every(Number.isInteger) ? ' containsInteger="1"' : "") + ' minValue="' + Math.min(...nums) + '" maxValue="' + Math.max(...nums) + '"' + (nums.length < corpo.length ? ' containsBlank="1"' : "") + "/></cacheField>";
      return '<cacheField name="' + xmlEsc(nm) + '" numFmtId="0"><sharedItems containsBlank="1"/></cacheField>';
    };
    pv = {
      cache: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><pivotCacheDefinition xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="' + R + '" saveData="0" refreshOnLoad="1" createdVersion="6" refreshedVersion="6" minRefreshableVersion="3" recordCount="0"><cacheSource type="worksheet"><worksheetSource ref="A1:' + cols(cab.length - 1) + dados.length + '" sheet="' + xmlEsc(String(abas[fonte].nome).slice(0, 31)) + '"/></cacheSource><cacheFields count="' + cab.length + '">' + cab.map(campo).join("") + "</cacheFields></pivotCacheDefinition>",
      tabela: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><pivotTableDefinition xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" name="TabelaDinamica1" cacheId="1" applyNumberFormats="0" applyBorderFormats="0" applyFontFormats="0" applyPatternFormats="0" applyAlignmentFormats="0" applyWidthHeightFormats="1" dataCaption="Valores" updatedVersion="6" minRefreshableVersion="3" useAutoFormatting="1" itemPrintTitles="1" createdVersion="6" indent="0" outline="1" outlineData="1"><location ref="A1:B' + (itens.length + 2) + '" firstHeaderRow="1" firstDataRow="1" firstDataCol="1"/><pivotFields count="' + cab.length + '">' +
        cab.map((nm, ci) => ci === linha ? '<pivotField axis="axisRow" showAll="0"><items count="' + (itens.length + 1) + '">' + itens.map((c, i) => '<item x="' + i + '"/>').join("") + '<item t="default"/></items></pivotField>' : ci === valor ? '<pivotField dataField="1" showAll="0"/>' : '<pivotField showAll="0"/>').join("") +
        '</pivotFields><rowFields count="1"><field x="' + linha + '"/></rowFields><rowItems count="' + (itens.length + 1) + '">' + itens.map((c, i) => i ? '<i><x v="' + i + '"/></i>' : "<i><x/></i>").join("") + '<i t="grand"><x/></i></rowItems><colItems count="1"><i/></colItems><dataFields count="1"><dataField name="Soma de ' + xmlEsc(cab[valor]) + '" fld="' + valor + '" baseField="0" baseItem="0" numFmtId="4"/></dataFields><pivotTableStyleInfo name="PivotStyleLight16" showRowHeaders="1" showColHeaders="1" showRowStripes="0" showColStripes="0" showLastColumn="1"/></pivotTableDefinition>'
    };
  }
  const CT = "application/vnd.openxmlformats-officedocument.spreadsheetml.";
  const p = [
    ["[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' + idx.map(i => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join("") +
      (pv ? '<Override PartName="/xl/pivotCache/pivotCacheDefinition1.xml" ContentType="' + CT + 'pivotCacheDefinition+xml"/><Override PartName="/xl/pivotTables/pivotTable1.xml" ContentType="' + CT + 'pivotTable+xml"/>' : "") + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
    ["_rels/.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ["xl/workbook.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + idx.map(i => '<sheet name="' + xmlEsc(String(abas[i].nome).slice(0, 31)) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join("") + '</sheets>' + (pv ? '<pivotCaches><pivotCache cacheId="1" r:id="rId' + (n + 2) + '"/></pivotCaches>' : "") + '</workbook>'],
    ["xl/_rels/workbook.xml.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + idx.map(i => '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join("") + '<Relationship Id="rId' + (n + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      (pv ? '<Relationship Id="rId' + (n + 2) + '" Type="' + R + '/pivotCacheDefinition" Target="pivotCache/pivotCacheDefinition1.xml"/>' : "") + '</Relationships>'],
    ["xl/styles.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF006B3F"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/></cellXfs></styleSheet>']
  ].concat(idx.map(i => ["xl/worksheets/sheet" + (i + 1) + ".xml", folha(abas[i].linhas, i === ip)]));
  if (pv) p.push(["xl/pivotCache/pivotCacheDefinition1.xml", pv.cache], ["xl/pivotTables/pivotTable1.xml", pv.tabela],
    ["xl/pivotTables/_rels/pivotTable1.xml.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' + R + '/pivotCacheDefinition" Target="../pivotCache/pivotCacheDefinition1.xml"/></Relationships>'],
    ["xl/worksheets/_rels/sheet" + (ip + 1) + ".xml.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' + R + '/pivotTable" Target="../pivotTables/pivotTable1.xml"/></Relationships>']);
  return zipNd(p.map(([nm, s]) => [nm, te.encode(s)]));
}

async function exportarDiagramas(email){
  const l = (S.cadastro.diagramas || []).slice().sort((a, b) => String(a.nome).localeCompare(String(b.nome), "pt-BR"));
  const linhas = [["Obra ou item", "Etiqueta", "Diagrama / ordem / centro", "Operação", "Empresa", "Divisão", "Origem"]].concat(
    l.map(d => [d.nome, etiquetaDiagrama(d), d.codigo, d.op, d.empresa, d.divisao, d.origem === "manual" ? "incluído na ferramenta" : d.alterado ? "editado na ferramenta" : "Diagramas0"]));
  await entregar(await xlsxSimples("Diagramas", linhas), "Diagramas - Rateio backoffice.xlsx", email);
}
// centros do mês com o custo (Visão do mês)
const nomeCentro = (d, cc) => ((S.cadastro.centros || {})[cc] || {}).descricao || (d.centros.find(x => x.centro === cc) || {}).denominacao || "";
async function exportarCentrosMes(k, email){
  const d = S.meses[k], pont = {};
  (d.pontuais.blocos || []).forEach(b => pont[b.centro] = (pont[b.centro] || 0) + (b.pontuais || 0));
  const cs = d.centros.slice().sort((a, b) => String(a.classificacao).localeCompare(String(b.classificacao)) || (b.custo || 0) - (a.custo || 0));
  const r2 = v => Math.round((v || 0) * 100) / 100;
  const linhas = [["Centro", "Descrição", "Classificação", "Custo do mês", "Itens pontuais", "Pela regra"]].concat(
    cs.map(c => [c.centro, nomeCentro(d, c.centro), c.classificacao || "", r2(c.custo), r2(pont[c.centro]), r2((c.custo || 0) - (pont[c.centro] || 0))]),
    [["Total", "", "", r2(cs.reduce((s, c) => s + (c.custo || 0), 0)), r2(Object.values(pont).reduce((s, v) => s + v, 0)), ""]]);
  // abas de apoio: os lançamentos que formam o custo da tela (com tabela dinâmica) e o que ficou de fora do rateio
  const abas = [], sap = d.semCusto ? null : await sapParaNota(k);
  if (sap) {
    const grupos = new Set(S.gruposNd), naTela = new Set(d.centros.map(c => c.centro)), ls = sap.linhas.filter(l => naTela.has(l.centro));
    const dentro = ls.filter(l => grupos.has(grupoClasse(l.classe))), fora = ls.filter(l => !grupos.has(grupoClasse(l.classe)));
    abas.push({ nome: "Tabela dinâmica", linhas: [], pivo: { fonte: 2, linha: 0, valor: 3 } }, { nome: "Lançamentos do rateio", linhas: [CAB_EXT].concat(dentro.map(linhaExt)) });
    if (fora.length) abas.push({ nome: "Fora do rateio", linhas: [CAB_EXT.concat(["O que é"])].concat(fora.map(l => linhaExt(l).concat([traduzirTexto(l.texto)]))) });
  }
  await entregar(await xlsxSimples("Centros " + nomeMes(k), linhas, abas), "Centros de custo - " + nomeMes(k) + ".xlsx", email);
}
const CAB_EXT = ["Centro", "Classe de custo", "Descrição da classe", "Valor", "Período", "Exercício", "Nº documento", "Texto", "Usuário", "Data de entrada", "Data de lançamento"];
const linhaExt = l => [l.centro, l.classe, l.descClasse, l.valor, l.periodo, l.exercicio, l.doc, l.texto, l.usuario, fmtData(l.entrada), fmtData(l.lancamento)];
// centros × meses do ano (Visão do ano): só meses com custo
async function exportarCentrosAno(ano, email){
  const ks = Object.keys(S.meses).sort().filter(k => k.slice(0, 4) === String(ano) && !S.meses[k].semCusto), C = {};
  ks.forEach(k => S.meses[k].centros.forEach(c => { const x = C[c.centro] || (C[c.centro] = { cl: "", nome: "", v: {} }); x.v[k] = (x.v[k] || 0) + (c.custo || 0); x.cl = c.classificacao || x.cl; x.nome = nomeCentro(S.meses[k], c.centro) || x.nome; }));
  const r2 = v => Math.round((v || 0) * 100) / 100, tot = x => ks.reduce((s, k) => s + (x.v[k] || 0), 0);
  const lista = Object.entries(C).sort((a, b) => String(a[1].cl).localeCompare(String(b[1].cl)) || tot(b[1]) - tot(a[1]));
  const linhas = [["Centro", "Descrição", "Classificação (último mês)"].concat(ks.map(k => MESES[+k.slice(5, 7) - 1] + (aberto(S.meses[k]) ? " (aberto)" : "")), ["Total do ano"])].concat(
    lista.map(([cc, x]) => [cc, x.nome, x.cl].concat(ks.map(k => r2(x.v[k])), [r2(tot(x))])),
    [["Total", "", ""].concat(ks.map(k => r2(lista.reduce((s, [, x]) => s + (x.v[k] || 0), 0))), [r2(lista.reduce((s, [, x]) => s + tot(x), 0))])],
    [[]],
    CAT_ANO.map(c => [c[1], "", "resumo do mês"].concat(ks.map(k => r2(S.meses[k].resumo[c[0]])), [r2(ks.reduce((s, k) => s + (S.meses[k].resumo[c[0]] || 0), 0))])));
  await entregar(await xlsxSimples("Centros " + ano, linhas), "Centros de custo - ano " + ano + ".xlsx", email);
}
// pop-up "Fora do rateio": as linhas que ficaram fora, como na extração do SAP + "O que é"; tabela dinâmica por classe
async function exportarForaRateio(k, email){
  const ls = (S.foraMes || []).slice().sort((a, b) => String(a.centro).localeCompare(String(b.centro)) || String(a.classe).localeCompare(String(b.classe)));
  if (!ls.length) { mensagem("aviso", "Nenhum lançamento fora do rateio em " + nomeMes(k) + "."); return; }
  const linhas = [CAB_EXT.concat(["O que é"])].concat(ls.map(l => linhaExt(l).concat([traduzirTexto(l.texto)])));
  await entregar(await xlsxSimples("Fora do rateio", linhas, [{ nome: "Tabela dinâmica", linhas: [], pivo: { fonte: 0, linha: 1, valor: 3 } }]), "Fora do rateio - " + nomeMes(k) + ".xlsx", email);
}
// botão do topo: a extração do SAP do mês escolhido, como veio (todas as classes, centros do backoffice)
async function exportarExtracaoMes(k, email){
  const sap = await sapParaNota(k);
  if (!sap) { mensagem("aviso", "Sem extração do SAP para " + nomeMes(k) + "."); return; }
  const cs = new Set(S.meses[k].centros.map(c => c.centro));
  await exportarExtracao(Object.assign({}, sap, { linhas: sap.linhas.filter(l => cs.has(l.centro)) }), nomeMes(k), email);
}
async function exportarExtracao(sap, rotulo, email){
  if (!sap) { mensagem("aviso", "Sem extração guardada."); return; }
  // coluna no fim diz se a linha entra no rateio (grupos 3102 e 311); 2ª aba = tabela dinâmica Centro × Soma de Valor
  const grupos = new Set(S.gruposNd);
  const linhas = [CAB_EXT.concat(["Entra no rateio"])].concat(sap.linhas.map(l => linhaExt(l).concat([grupos.has(grupoClasse(l.classe)) ? "Sim" : "Não"])));
  await entregar(await xlsxSimples("Extração", linhas, [{ nome: "Tabela dinâmica", linhas: [], pivo: { fonte: 0, linha: 0, valor: 3 } }]), "Extração SAP - " + rotulo + ".xlsx", email);
}

/* ---------- resumos da nota de débito (Operação) ----------
   qual: "analistas" (todos os centros), "projetos" (PROJETOS CPL), "at-ssma" (QAT + SSMA).
   Mesmos valores da nota da tela (montarNd com as opções da tela); linhas do centro ponte ficam de fora
   (são só passagem: o custo continua indo do centro original para a obra). */
const GRUPO_RESUMO = cl => { const n = normalizar(cl); return /^PROJETO/.test(n) ? "Projetos" : /QAT|^AT\b/.test(n) ? "AT" : /SSMA/.test(n) ? "SSMA" : /^PONTUAL/.test(n) ? "Pontuais" : /OPERACIONAL/.test(n) ? "Operacional" : (cl || "Sem classificação"); };
// centro × obra (classes somadas), com o lado da obra: diagrama/ordem, operação, empresa, divisão
function centroObra(nd, entra){
  const CO = {};
  nd.linhas.filter(l => !l.ponteLinha && entra(l.centro)).forEach(l => {
    const v = l.valores, o = l.negativo ? { emp: v[7], div: v[8], ordem: v[10], dg: v[11], op: v[12] } : { emp: v[13], div: v[14], ordem: v[16], dg: v[17], op: v[18] };
    const x = CO[l.centro + "|" + l.obra] || (CO[l.centro + "|" + l.obra] = Object.assign({ centro: l.centro, obra: l.obra, valor: 0, sem: l.semDiagrama }, o));
    x.valor += l.negativo ? -v[2] : v[2];
  });
  return Object.values(CO);
}
const RESUMOS = { analistas: { titulo: "Resumo do rateio", grupos: null }, projetos: { titulo: "Resumo Projetos", grupos: ["Projetos"] }, "at-ssma": { titulo: "Resumo AT e SSMA", grupos: ["AT", "SSMA"] } };
async function exportarResumo(k, nd, qual, email){
  const R = RESUMOS[qual], d = S.meses[k], r2 = v => Math.round((v || 0) * 100) / 100;
  const cl = {}; d.centros.forEach(c => cl[c.centro] = c.classificacao || "");
  const entra = cc => !R.grupos || R.grupos.includes(GRUPO_RESUMO(cl[cc]));
  const centros = nd.painel.filter(p => entra(p.centro) && (Math.abs(p.sap) >= 0.005 || Math.abs(p.transf) >= 0.005));
  if (!centros.length) { mensagem("aviso", "Nenhum centro de " + R.grupos.join(" e ") + " com custo em " + nomeMes(k) + "."); return; }
  const sapDe = {}; centros.forEach(p => sapDe[p.centro] = p.sap);
  const co = centroObra(nd, entra).sort((a, b) => a.centro.localeCompare(b.centro) || Math.abs(b.valor) - Math.abs(a.valor));
  const cod = x => x.sem ? "SEM DIAGRAMA CADASTRADO" : x.ordem || x.dg;
  // aba 1: centros (o quanto tinha × o quanto foi para as obras)
  const abaC = [["Centro", "Descrição", "Classificação", "Grupo", "Custo no centro", "Foi para as obras", "Ficou no centro", "Obras que receberam"]].concat(
    centros.sort((a, b) => GRUPO_RESUMO(a.classificacao).localeCompare(GRUPO_RESUMO(b.classificacao)) || b.sap - a.sap).map(p => [p.centro, nomeCentro(d, p.centro), p.classificacao || "", GRUPO_RESUMO(p.classificacao),
      r2(p.sap), r2(p.transf), r2(p.sap - p.transf), co.filter(x => x.centro === p.centro).length]),
    [["Total", "", "", "", r2(centros.reduce((s, p) => s + p.sap, 0)), r2(centros.reduce((s, p) => s + p.transf, 0)), r2(centros.reduce((s, p) => s + p.sap - p.transf, 0)), ""]]);
  // aba 2: obras (o quanto caiu em cada obra, com uma coluna por grupo de centro)
  const gs = [...new Set(centros.map(p => GRUPO_RESUMO(p.classificacao)))].sort(), OB = {};
  co.forEach(x => { const o = OB[x.obra] || (OB[x.obra] = { x, g: {}, t: 0 }), g = GRUPO_RESUMO(cl[x.centro]); o.g[g] = (o.g[g] || 0) + x.valor; o.t += x.valor; });
  const obras = Object.entries(OB).sort((a, b) => b[1].t - a[1].t);
  const abaO = [["Obra", "Diagrama / ordem", "Operação", "Empresa", "Divisão"].concat(gs.length > 1 ? gs : [], ["Total recebido"])].concat(
    obras.map(([nome, o]) => [nome, cod(o.x), o.x.op, o.x.emp, o.x.div].concat(gs.length > 1 ? gs.map(g => r2(o.g[g])) : [], [r2(o.t)])),
    [["Total", "", "", "", ""].concat(gs.length > 1 ? gs.map(g => r2(obras.reduce((s, [, o]) => s + (o.g[g] || 0), 0))) : [], [r2(obras.reduce((s, [, o]) => s + o.t, 0))])]);
  // aba 3: centro × obra (base da tabela dinâmica)
  const abaCO = [["Centro", "Descrição do centro", "Grupo", "Obra", "Diagrama / ordem", "Operação", "Empresa", "Divisão", "% do centro", "Valor"]].concat(
    co.map(x => [x.centro, nomeCentro(d, x.centro), GRUPO_RESUMO(cl[x.centro]), x.obra, cod(x), x.op, x.emp, x.div,
      Math.abs(sapDe[x.centro]) >= 0.005 ? Math.round(x.valor / sapDe[x.centro] * 10000) / 100 : "", r2(x.valor)]));
  const abas = [{ nome: "Centros", linhas: abaC }, { nome: "Obras", linhas: abaO }, { nome: "Centro x obra", linhas: abaCO }];
  // acumulado do ano por obra: cada mês recalculado com o cadastro de hoje (as notas antigas só guardam o total por centro)
  const ano = k.slice(0, 4), ks = Object.keys(S.meses).sort().filter(m => m.slice(0, 4) === ano && m <= k && !S.meses[m].semCusto), porMes = {};
  for (const m of ks) {
    try { const ndm = m === k ? nd : montarNd(m, await sapParaNota(m), S.optNd); porMes[m] = {}; centroObra(ndm, entra).forEach(x => porMes[m][x.obra] = (porMes[m][x.obra] || 0) + x.valor); }
    catch (e) { porMes[m] = null; }
  }
  const nomesAno = [...new Set(ks.flatMap(m => Object.keys(porMes[m] || {})))], totAno = o => ks.reduce((s, m) => s + ((porMes[m] || {})[o] || 0), 0);
  abas.push({ nome: "Acumulado do ano", linhas: [["Obra"].concat(ks.map(m => MESES[+m.slice(5, 7) - 1] + (aberto(S.meses[m]) ? " (aberto)" : "")), ["Total do ano"])].concat(
    nomesAno.sort((a, b) => totAno(b) - totAno(a)).map(o => [o].concat(ks.map(m => porMes[m] ? r2(porMes[m][o]) : "sem extração"), [r2(totAno(o))])),
    [["Total"].concat(ks.map(m => r2(Object.values(porMes[m] || {}).reduce((s, v) => s + v, 0))), [r2(nomesAno.reduce((s, o) => s + totAno(o), 0))])],
    [[]], [["Os meses anteriores foram recalculados com o cadastro, os % e as classes de hoje: podem diferir do que foi lançado no SAP."]]) });
  // comparação com o mês anterior
  const kAnt = ks[ks.indexOf(k) - 1];
  if (kAnt && porMes[kAnt]) {
    const A = porMes[kAnt], B = porMes[k] || {}, ns = [...new Set(Object.keys(A).concat(Object.keys(B)))];
    abas.push({ nome: "Comparação " + MESES[+kAnt.slice(5, 7) - 1] + " x " + MESES[+k.slice(5, 7) - 1], linhas: [["Obra", nomeMes(kAnt), nomeMes(k), "Diferença", "Variação %", "O que mudou"]].concat(
      ns.map(o => [o, r2(A[o]), r2(B[o]), r2((B[o] || 0) - (A[o] || 0))]).sort((a, b) => Math.abs(b[3]) - Math.abs(a[3])).map(([o, a, b, df]) =>
        [o, a, b, df, Math.abs(a) >= 0.005 ? Math.round(df / a * 10000) / 100 : "", !a ? "entrou neste mês" : !b ? "saiu neste mês" : Math.abs(df) < 0.005 ? "igual" : df > 0 ? "subiu" : "desceu"]),
      [["Total", r2(Object.values(A).reduce((s, v) => s + v, 0)), r2(Object.values(B).reduce((s, v) => s + v, 0)), r2(Object.values(B).reduce((s, v) => s + v, 0) - Object.values(A).reduce((s, v) => s + v, 0)), "", ""]]) });
  }
  // pontuais: valor fixo de cada item e em qual diagrama caiu
  const pts = new Map(itensPontuais(d).map(i => [normalizar(i.nome), i])), cp = co.filter(x => pts.has(normalizar(x.obra)));
  if (cp.length) abas.push({ nome: "Pontuais", linhas: [["Item pontual", "Tipo", "Valor fixo do mês", "Centro", "Diagrama / ordem", "Operação", "Empresa", "Divisão", "Valor recebido"]].concat(
    cp.sort((a, b) => a.obra.localeCompare(b.obra, "pt-BR") || b.valor - a.valor).map(x => { const i = pts.get(normalizar(x.obra)); return [x.obra, tipoPontual(i.tipo || ""), i.valor == null ? "" : r2(i.valor), x.centro, cod(x), x.op, x.emp, x.div, r2(x.valor)]; }),
    [["Total", "", "", "", "", "", "", "", r2(cp.reduce((s, x) => s + x.valor, 0))]]) });
  // resquícios: o que cada obra recebe na nota de resquícios do mês (separado do rateio do mês)
  const feita = await notaResquiciosFeita(k), atual = feita ? null : await sapAtual();
  let totResq = null, textoResq = "", resqCentros = null;
  const NOME_RESQ = "RESQUÍCIO " + MESES[+k.slice(5, 7) - 1] + " (nota separada)";
  if (feita) {
    // nota já feita: o detalhe por obra é reconstruído a partir da nota guardada (as linhas "Resquício … p/ obra" menos os "Estorno resquício …")
    const CR = {}, soma = (c, o, v, x) => { const q = CR[c + "|" + o] || (CR[c + "|" + o] = { centro: c, obra: o, valor: 0, emp: "", div: "", cod: "" }); q.valor += v; if (x) { q.emp = x[13] || x[7] || ""; q.div = x[14] || x[8] || ""; q.cod = x[16] || x[17] || ""; q.op = x[18] || ""; } };
    if (feita.mes === k && feita.valores) {
      feita.valores.forEach(v => {
        const t = String(v[19] || ""), val = +v[2] || 0; let m;
        // 3 formatos de texto: "Resquício mês CENTRO p/ OBRA - RATEIO n (x%)", "… CENTRO via PONTE p/ OBRA (x%)" e "Estorno resquício mês OBRA - RATEIO n p/ CENTRO"; a linha que só leva ao centro ponte fica de fora
        if ((m = /^Estorno resqu[ií]cio \S+ (.+?)(?: - rateio \d+)? p\/ (URBA\w+)/i.exec(t))) { if (!/^URBA[A-Z]{2}\d{4}\b/.test(m[1])) soma(m[2], m[1], -val, null); }
        else if ((m = /^Resqu[ií]cio \S+ (URBA\w+)(?: via URBA\w+)? p\/ (.+?)(?: - rateio \d+)?(?: \(\d[\d,.]*%\))?$/i.exec(t))) { if (!/^URBA[A-Z]{2}\d{4}\b/.test(m[2])) soma(m[1], m[2], val, v); }
      });
      const cr = Object.values(CR).filter(x => Math.abs(x.valor) >= 0.005 && entra(x.centro)).sort((a, b) => a.centro.localeCompare(b.centro) || Math.abs(b.valor) - Math.abs(a.valor));
      totResq = cr.reduce((s, x) => s + x.valor, 0); resqCentros = cr;
      textoResq = "Nota de resquícios de " + nomeMes(k) + " já feita e guardada" + (feita.em ? " em " + new Date(feita.em).toLocaleDateString("pt-BR") : "") + ". Ela corrige o saldo que ficou nos centros de janeiro a " + (MESES[+k.slice(5, 7) - 2] || "—").toLowerCase() + ".";
      abas.push({ nome: NOME_RESQ, linhas: [["Centro", "Obra", "Diagrama / ordem", "Operação", "Empresa", "Divisão", "Valor do resquício"]].concat(
        cr.map(x => [x.centro, x.obra, x.cod || "(sem diagrama)", x.op || "", x.emp, x.div, r2(x.valor)]),
        [["Total", "", "", "", "", "", r2(totResq)], [], [textoResq], ["Este valor é à parte do rateio do mês: é saldo de meses anteriores, que entra na nota de resquícios."], ["Quando a obra é de projeto, o valor passa pelo centro ponte e já está dividido entre as obras."]]) });
    } else abas.push({ nome: NOME_RESQ, linhas: [["Resquício"], [feita.mes === k ? "Nota de resquícios feita neste mês (" + (feita.arquivo || "") + "): o detalhe por obra está no Excel da nota." : "Os meses antes de " + nomeMes(k) + " já foram corrigidos pela nota de resquícios de " + nomeMes(feita.mes) + "."]] });
  }
  else if (atual) {
    const mAt = +k.slice(5, 7), cs = new Set(d.centros.map(c => c.centro));
    const lsR = atual.linhas.filter(l => cs.has(l.centro) && (!l.exercicio || l.exercicio === +ano) && l.periodo >= 1 && l.periodo < mAt);
    const cr = centroObra(montarNd(k, { linhas: lsR, arquivo: atual.arquivo }, Object.assign({}, S.optNd, { prefixo: "Resquício", semPontuais: true })), entra)
      .sort((a, b) => a.centro.localeCompare(b.centro) || Math.abs(b.valor) - Math.abs(a.valor));
    totResq = cr.reduce((s, x) => s + x.valor, 0); resqCentros = cr; textoResq = "Nota de resquícios de " + nomeMes(k) + " ainda não feita (valores previstos pela extração do SAP mais recente).";
    abas.push({ nome: NOME_RESQ, linhas: [["Centro", "Obra", "Diagrama / ordem", "Operação", "Empresa", "Divisão", "Valor do resquício"]].concat(
      cr.map(x => [x.centro, x.obra, cod(x), x.op, x.emp, x.div, r2(x.valor)]),
      [["Total", "", "", "", "", "", r2(cr.reduce((s, x) => s + x.valor, 0))]], [[]],
      [["Nota de resquícios de " + nomeMes(k) + " (saldo de jan a " + (MESES[mAt - 2] || "—").toLowerCase() + "), ainda não feita: valores pela extração do SAP mais recente. Itens pontuais não recebem."]]) });
  }
  // primeira aba: resumo da operação em linguagem simples (o analista abre e já entende o que é cada parte)
  const tSap = centros.reduce((s, p) => s + p.sap, 0), tTr = centros.reduce((s, p) => s + p.transf, 0), nomeResq = NOME_RESQ, nm = nomeMes(k);
  const moeda = v => "R$ " + fmtR(v, 2);
  const aRes = [[R.titulo + " - " + nm], [],
    ["1) RATEIO DO MÊS DE " + nm.toUpperCase()], ["Custo que estava nos centros", moeda(tSap)], ["Foi para as obras", moeda(tTr)], ["Ficou no centro", moeda(tSap - tTr)], ["Obras que receberam", obras.length], [],
    ["2) ATENÇÃO — RESQUÍCIO DE " + nm.toUpperCase() + " (à parte do rateio acima)"]];
  if (totResq != null) {
    aRes.push(["Total do resquício que as obras recebem", moeda(totResq)], [textoResq], ["É saldo de meses anteriores. NÃO está somado no rateio do mês acima."], ["Resquício por centro:"]);
    const PC = {}; (resqCentros || []).forEach(x => PC[x.centro] = (PC[x.centro] || 0) + x.valor);
    Object.entries(PC).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).forEach(([c, v]) => aRes.push(["   " + c, moeda(v)]));
    aRes.push(["Detalhe por obra: aba \"" + nomeResq + "\"."]);
  }
  else aRes.push([feita ? "Resquício de " + nm + ": veja a aba \"" + nomeResq + "\"." : "Sem resquício a mostrar neste resumo."]);
  aRes.push([], ["COMO LER AS ABAS"], ["Centros", "Quanto tinha em cada centro e quanto foi para as obras"], ["Obras", "Quanto caiu em cada obra neste mês"], ["Centro x obra", "De qual centro veio cada valor de cada obra"]);
  if (abas.some(a => a.nome === nomeResq)) aRes.push([nomeResq, "Resquício: saldo de meses anteriores, separado do rateio do mês"]);
  aRes.push(["Acumulado do ano", "Total por obra mês a mês no ano"]);
  abas.unshift({ nome: "Resumo da operação", linhas: aRes });
  await entregar(await xlsxAbas(abas), R.titulo + " - " + nomeMes(k) + ".xlsx", email);
}

/* ---------- guardar o modelo ---------- */
async function guardarModeloNd(arquivo){
  try {
    const buf = await arquivo.arrayBuffer(), x = await abrirXlsx(buf), nomes = x.abas.map(a => normalizar(a.nome));
    if (!nomes.includes("PLANILHA ND") || !nomes.includes("CHECK COLETORES")) throw new Error("o arquivo não tem as abas Planilha ND e Check Coletores");
    if (!confirm("Guardar " + arquivo.name + " como modelo da Planilha ND?\nA ferramenta vai usar esse arquivo (com as abas da controladoria) para gerar cada nota.")) return;
    const fh = await (await dirBanco(true)).getFileHandle(NOME_MODELO_ND, { create: true });
    const w = await fh.createWritable(); await w.write(buf); await w.close();
    S.temModeloNd = true;
    mensagem("ok", "Modelo guardado: " + arquivo.name);
  } catch (e) { mensagem("erro", "Não foi possível usar esse modelo: " + e.message); }
  desenhar();
}

/* ---------- exportar ---------- */
async function exportarNd(k, nd, email, resiquios){
  if (!nd || !nd.linhas.length) { mensagem("aviso", "A nota está vazia."); return; }
  carregando(true, "Montando o Excel da nota…");
  try {
    const buf = await (await (await (await dirBanco(false)).getFileHandle(NOME_MODELO_ND)).getFile()).arrayBuffer();
    const zip = await abrirZip(buf), x = await abrirXlsx(buf);
    const aND = x.abas.find(a => normalizar(a.nome) === "PLANILHA ND"), aCC = x.abas.find(a => normalizar(a.nome) === "CHECK COLETORES");
    const td = new TextDecoder(), te = new TextEncoder(), partes = new Map();
    for (const n of zip.nomes) partes.set(n, await zip.bytes(n));
    const nomeReal = caminho => zip.nomes.find(n => n.toLowerCase() === caminho.toLowerCase());
    const ler = c => td.decode(partes.get(nomeReal(c))), gravar = (c, s) => partes.set(nomeReal(c) || c, te.encode(s));

    // códigos numéricos: seguir o que a aba Check Coletores já usa
    const LC = await x.lerAba(aCC);
    const existentes = new Set(), numeros = LC.slice(1).some(l => l && typeof l[0] === "number");
    LC.slice(1).forEach(l => { if (l && l[0] != null) existentes.add(String(l[0]).trim()); });

    // 1) aba Planilha ND
    let xml = ler(aND.caminho);
    const mod = linhaModelo(xml);
    let corpo = linhasAte(xml, LINHA_INICIAL_ND - 1), r = LINHA_INICIAL_ND;
    const st = { xml: ler("xl/styles.xml") }, cacheEst = {};
    nd.linhas.forEach(l => {
      const v = l.valores.slice();
      v[2] = Math.round(v[2] * 100) / 100;
      if (ehNumeroTexto(v[6])) v[6] = Number(v[6]);
      let cel = COLS_ND.map((c, i) => {
        const nr = numeros && [10, 11, 12, 16, 17, 18].includes(i), longo = nr && [10, 11, 16, 17].includes(i) && ehNumeroTexto(v[i]);
        return celula(c + r, v[i], longo ? estiloInteiro(st, mod.est[c], cacheEst) : mod.est[c], nr);
      }).join("");
      // colunas de conferência (U–Z): fórmula da linha-modelo; sem fórmula, a célula sai vazia mas com o formato da coluna
      cel += COLS_CHECK.map(c => mod.form[c] ? '<c r="' + c + r + '"' + (mod.est[c] ? ' s="' + mod.est[c] + '"' : "") + "><f>" + xmlEsc(deslocarLinhas(mod.form[c], r - LINHA_INICIAL_ND)) + "</f></c>"
        : mod.val[c] ? '<c r="' + c + r + '"' + (mod.est[c] ? ' s="' + mod.est[c] + '"' : "") + (mod.val[c].t ? ' t="' + mod.val[c].t + '"' : "") + "><v>" + mod.val[c].v + "</v></c>"
        : mod.est[c] ? '<c r="' + c + r + '" s="' + mod.est[c] + '"/>' : "").join("");
      corpo += '<row r="' + r + '">' + cel + "</row>";
      r++;
    });
    const ultND = r - 1;
    gravar(aND.caminho, ajustarFaixa(trocarSheetData(xml, corpo), ultND));
    if (Object.keys(cacheEst).length) gravar("xl/styles.xml", st.xml);

    // 2) aba Check Coletores: acrescenta o que falta
    const novos = new Map();
    const idx = indiceDiagramas(), infoCentro = cc => { const d = idx.porCodigo[cc] || {}, s = (S.cadastro.centros || {})[cc] || {}; return { emp: d.empresa || s.empresa || "", div: d.divisao || s.divisao || "" }; };
    nd.linhas.forEach(l => {
      const v = l.valores;
      [[v[9], v[7], v[8]], [v[15], v[13], v[14]]].forEach(([cc, emp, div]) => { if (cc && !existentes.has(cc) && !novos.has(cc)) { const i = infoCentro(cc); novos.set(cc, [cc, "", "", emp || i.emp, div || i.div, emp || i.emp]); } });
      [[v[10], v[7], v[8]], [v[16], v[13], v[14]]].forEach(([ord, emp, div]) => { if (ord && !existentes.has(String(ord)) && !novos.has(String(ord))) novos.set(String(ord), [ord, "", "", emp, div, emp]); });
      [[v[11], v[12], v[7], v[8]], [v[17], v[18], v[13], v[14]]].forEach(([dg, op, emp, div]) => { if (dg && !existentes.has(String(dg)) && !novos.has(String(dg))) novos.set(String(dg), [dg, op, "", emp, div, emp]); });
    });
    // 2b) linhas que já estão no Check Coletores com empresa/divisão diferentes da nota (ex.: Solar das Acácias
    //     100000700553 repetido com E683/AG66/E683): corrige D, E e F de TODAS as linhas daquele código, senão a
    //     fórmula de conferência (pega a 1ª linha) acusa erro
    const certo = new Map();
    nd.linhas.forEach(l => { const v = l.valores;
      [[v[9], v[7], v[8]], [v[15], v[13], v[14]], [v[10], v[7], v[8]], [v[16], v[13], v[14]], [v[11], v[7], v[8]], [v[17], v[13], v[14]]]
        .forEach(([cod, emp, div]) => { if (cod && emp && div && !certo.has(String(cod).trim())) certo.set(String(cod).trim(), [emp, div]); }); });
    let xc = ler(aCC.caminho), corrigidas = 0;
    const ordemCol = c => c.split("").reduce((s, ch) => s * 26 + ch.charCodeAt(0) - 64, 0);
    xc = xc.replace(/<row r="(\d+)"([^>]*)>([\s\S]*?)<\/row>/g, (m, rn, at, inner) => {
      const lin = LC[+rn - 1], cod = lin && lin[0] != null ? String(lin[0]).trim() : "", ok = cod && +rn > 1 && certo.get(cod);
      if (!ok) return m;
      const [emp, div] = ok, quer = { D: emp, E: div, F: emp };
      if (["D", "E", "F"].every(c => String(lin["DEF".indexOf(c) + 3] == null ? "" : lin["DEF".indexOf(c) + 3]).trim() === quer[c])) return m;
      const cels = new Map();
      (inner.match(/<c r="[A-Z]+\d+"[^>]*?(?:\/>|>[\s\S]*?<\/c>)/g) || []).forEach(c => cels.set(c.match(/<c r="([A-Z]+)/)[1], c));
      ["D", "E", "F"].forEach(c => { const ant = cels.get(c), s = ant && (ant.match(/\ss="(\d+)"/) || [])[1]; cels.set(c, celula(c + rn, quer[c], s || null, false)); });
      corrigidas++;
      return '<row r="' + rn + '"' + at + ">" + [...cels.entries()].sort((a, b) => ordemCol(a[0]) - ordemCol(b[0])).map(e => e[1]).join("") + "</row>";
    });
    if (novos.size) {
      let rc = ultimaLinha(xc) + 1, add = "";
      novos.forEach(lin => { add += '<row r="' + rc + '">' + "ABCDEF".split("").map((c, i) => celula(c + rc, lin[i], null, numeros && i <= 1)).join("") + "</row>"; rc++; });
      xc = xc.replace(/<sheetData\s*\/>/, "<sheetData></sheetData>").replace("</sheetData>", add + "</sheetData>");
      xc = ajustarFaixa(xc, rc - 1);
    }
    if (novos.size || corrigidas) gravar(aCC.caminho, xc);

    // 3) tabelas da aba (se houver) acompanham o novo tamanho
    const relsND = aND.caminho.replace(/([^/]+)$/, "_rels/$1.rels");
    if (nomeReal(relsND)) {
      const rels = ler(relsND), alvos = [...rels.matchAll(/Target="([^"]*tables\/[^"]+)"/g)].map(m => resolverCaminho(aND.caminho, m[1]));
      alvos.forEach(t => { if (nomeReal(t)) gravar(t, ler(t).replace(/(\sref="[A-Z]+\d+:[A-Z]+)\d+"/g, "$1" + ultND + '"')); });
    }
    // 4) Excel recalcula ao abrir; a cadeia de cálculo antiga sai
    let wb = ler("xl/workbook.xml");
    wb = /<calcPr[^>]*\/>/.test(wb) ? wb.replace(/<calcPr([^>]*?)\s*\/>/, (m, a) => "<calcPr" + a.replace(/\sfullCalcOnLoad="[^"]*"/, "") + ' fullCalcOnLoad="1"/>') : wb.replace("</workbook>", '<calcPr fullCalcOnLoad="1"/></workbook>');
    gravar("xl/workbook.xml", wb);
    const cc = nomeReal("xl/calcChain.xml");
    if (cc) {
      partes.delete(cc);
      gravar("[Content_Types].xml", ler("[Content_Types].xml").replace(/<Override[^>]*calcChain[^>]*\/>/, ""));
      gravar("xl/_rels/workbook.xml.rels", ler("xl/_rels/workbook.xml.rels").replace(/<Relationship[^>]*calcChain[^>]*\/>/, ""));
    }

    const blob = await zipNd([...partes.entries()]);
    carregando(false);
    await entregar(blob, "Planilha ND - " + (resiquios ? "Resquícios" : "Rateio backoffice") + " - " + nomeMes(k) + ".xlsx", email);
    mensagem("ok", fmtR(nd.linhas.length) + " linhas exportadas" + (novos.size ? "; " + novos.size + " coletores novos no Check Coletores" : "") + (corrigidas ? "; " + corrigidas + " linhas do Check Coletores corrigidas (empresa/divisão)" : "") + ".");
    await guardarNotaExportada(k, nd, resiquios);
    if (typeof rpGerarBase === "function") await rpGerarBase(k, true, resiquios ? Math.round(centroObra(nd, () => true).reduce((s, x) => s + x.valor, 0) * 100) / 100 : undefined);   // 01/12/2026: gerou a nota → a base do Power BI do mês já vai para a pasta; 02/12: nota de resquícios → arquivo "- Resquicios" (valor = o que as obras recebem)
  } catch (e) { mensagem("erro", "Não foi possível exportar: " + e.message); }
  finally { carregando(false); }
}

/* a nota exportada fica guardada no banco, com todas as linhas (notas\aaaa-mm.json):
   não é preciso subir a nota depois; a Conferência no SAP usa. Exportar de novo substitui.
   As notas reais carregadas antes (jan–set) continuam guardadas ao lado.
   Nota de resquícios: arquivo próprio notas\aaaa-mm-resiquios.json. */
const NOTA_FERRAMENTA = "Exportada pela ferramenta";
async function guardarNotaExportada(k, nd, resiquios){
  try {
    const x = { porCentro: {}, linhas: nd.linhas.length, tipo: resiquios ? "Nota de resquícios" : "Planilha ND", em: new Date().toISOString(),
      pontes: nd.pontes || [], colunas: COLUNAS_ND, valores: nd.linhas.map(l => l.valores) };
    nd.linhas.forEach(l => { const v = l.valores[2], de = l.valores[9], para = l.valores[15];
      if (de) x.porCentro[de] = (x.porCentro[de] || 0) - v;
      if (para) x.porCentro[para] = (x.porCentro[para] || 0) + v; });
    if (resiquios) {
      await gravarJson(await subdir(await dirBanco(true), "notas", true), k + "-resiquios.json", Object.assign({ mes: k }, x));
      S.notaRes = S.notaRes || {}; S.notaRes[k] = x;
      mensagem("ok", "Nota de resquícios de " + nomeMes(k) + " guardada no banco de dados.");
      return;
    }
    const reg = (await notaDoMes(k)) || { mes: k, notas: {} };
    reg.notas[NOTA_FERRAMENTA] = x;
    await gravarJson(await subdir(await dirBanco(true), "notas", true), k + ".json", reg);
    S.notas[k] = reg;
    mensagem("ok", "Nota de " + nomeMes(k) + " guardada no banco de dados.");
  } catch (e) { mensagem("erro", "A nota foi exportada, mas não foi possível guardá-la para a conferência: " + e.message); }
}

/* apaga do banco a nota exportada pela ferramenta (teste): "mes" = nota de débito, "res" = nota de resquícios.
   As notas reais carregadas antes (jan–set) não são tocadas. Volta true se apagou alguma. */
async function apagarNotaGuardada(k, qual, semPerguntar){
  const nome = qual === "res" ? "nota de resquícios" : "nota de débito";
  if (!semPerguntar && !confirm("Apagar do banco a " + nome + " de " + nomeMes(k) + " exportada pela ferramenta?\n\nO Excel baixado não muda; só o registro (histórico, conferência) é removido. Se exportar novamente, ela volta.")) return false;
  try {
    const dir = await subdir(await dirBanco(true), "notas", true);
    if (qual === "res") {
      try { await dir.removeEntry(k + "-resiquios.json"); } catch (e) { return false; }
      if (S.notaRes) delete S.notaRes[k];
    } else {
      const reg = await notaDoMes(k);
      if (!reg || !reg.notas[NOTA_FERRAMENTA]) return false;
      delete reg.notas[NOTA_FERRAMENTA];
      if (Object.keys(reg.notas).length) await gravarJson(dir, k + ".json", reg); else await dir.removeEntry(k + ".json");
      S.notas[k] = Object.keys(reg.notas).length ? reg : null;
    }
    mensagem("ok", nome[0].toUpperCase() + nome.slice(1) + " de " + nomeMes(k) + " apagada do banco.");
    return true;
  } catch (e) { mensagem("erro", "Não foi possível apagar: " + e.message); return false; }
}
