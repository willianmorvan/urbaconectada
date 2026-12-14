"use strict";
/* =====================================================================
   EXPORTAR EXCEL (revisão 27/10/2026) — 3 abas com o visual Urba:
   1) Painel: indicadores, resumo Tipo × mês (com níveis recolhíveis do Excel), o que não entra e as notas do mês
   2) Dinâmica: tabela dinâmica pronta (linhas: grupo/tipo/categoria · colunas: competência · filtros: Entra na Apuração e Fonte)
   3) Dados: todas as linhas da apuração como Tabela do Excel (mesmas colunas de antes + Competência, Grupo, Tipo, Entra na Apuração)
   Monta o .xlsx à mão (sem biblioteca), como o resto da ferramenta. Usa criarZip, linhasExportacao, SAIDA… do apuracao.js
   e baseResumo, montarArvore, naoEntra, infoCat… do resumo.js.
   ===================================================================== */
const XL_VERDE = "FF006B3F", XL_VERDE2 = "FF079D56", XL_LARANJA = "FFFF8B22";
const xlCab = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS_MAIN = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const serialMes = m => { const [a, b] = String(m || "").split("/"), i = MESES_ABR.indexOf(a); return i < 0 || !b ? null : (Date.UTC(2000 + (+b), i, 1) - Date.UTC(1899, 11, 30)) / 86400000; };
const isoMes = m => { const [a, b] = String(m).split("/"), i = MESES_ABR.indexOf(a); return (2000 + (+b)) + "-" + String(i + 1).padStart(2, "0") + "-01T00:00:00"; };

// estilos (índices de cellXfs usados abaixo)
const XS = { txt: 1, num: 2, data: 3, cabDados: 4, comp: 5, titulo: 6, sub: 7, kpiRot: 8, kpiVal: 9, cabTab: 10, cabTabNum: 11,
  gRot: 12, gVal: 13, tRot: 14, tVal: 15, cRot: 16, cVal: 17, totRot: 18, totVal: 19, foraRot: 20, foraVal: 21, nota: 22,
  obra: 23, kpiPct: 24, secao: 25, kpiTxt: 26, notaMes: 27, dev: 28 };
function estilosExcel(){
  const fontes = [
    '<font><sz val="11"/><name val="Calibri"/><family val="2"/></font>',                                   // 0
    '<font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font>',                               // 1
    '<font><b/><sz val="20"/><color rgb="' + XL_VERDE + '"/><name val="Calibri"/><family val="2"/></font>', // 2 título
    '<font><sz val="10"/><color rgb="FF7F7F7F"/><name val="Calibri"/><family val="2"/></font>',             // 3 subtítulo
    '<font><b/><sz val="9"/><color rgb="FF7F7F7F"/><name val="Calibri"/><family val="2"/></font>',          // 4 rótulo
    '<font><b/><sz val="16"/><color rgb="' + XL_VERDE + '"/><name val="Calibri"/><family val="2"/></font>', // 5 valor kpi
    '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>',          // 6 branco
    '<font><b/><sz val="11"/><color rgb="' + XL_VERDE + '"/><name val="Calibri"/><family val="2"/></font>', // 7 verde
    '<font><i/><sz val="11"/><color rgb="FF7F7F7F"/><name val="Calibri"/><family val="2"/></font>',          // 8 cinza itálico
    '<font><b/><sz val="13"/><color rgb="' + XL_VERDE + '"/><name val="Calibri"/><family val="2"/></font>', // 9 seção
    '<font><b/><sz val="14"/><color rgb="FF333333"/><name val="Calibri"/><family val="2"/></font>',          // 10 obra
    '<font><b/><sz val="10"/><color rgb="FF7A4D00"/><name val="Calibri"/><family val="2"/></font>'           // 11 em desenvolvimento
  ];
  const cor = c => '<fill><patternFill patternType="solid"><fgColor rgb="' + c + '"/><bgColor indexed="64"/></patternFill></fill>';
  const fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>',
    cor(XL_VERDE), cor("FFE4F1E9"), cor("FFF4FAF6"), cor("FFF7F7F7"), cor("FFFFE9A8")];
  const borders = ['<border><left/><right/><top/><bottom/><diagonal/></border>',
    '<border><left/><right/><top/><bottom style="medium"><color rgb="' + XL_LARANJA + '"/></bottom><diagonal/></border>',
    '<border><left/><right/><top/><bottom style="thin"><color rgb="FFE2E2E2"/></bottom><diagonal/></border>',
    '<border><left/><right/><top style="medium"><color rgb="' + XL_LARANJA + '"/></top><bottom/><diagonal/></border>'];
  const xf = (numFmt, font, fill, border, extra) => '<xf numFmtId="' + numFmt + '" fontId="' + font + '" fillId="' + fill + '" borderId="' + border + '" xfId="0"' +
    (numFmt ? ' applyNumberFormat="1"' : "") + (font ? ' applyFont="1"' : "") + (fill ? ' applyFill="1"' : "") + (border ? ' applyBorder="1"' : "") + (extra ? ' applyAlignment="1">' + extra + "</xf>" : "/>");
  const al = (h, ind, wrap, v) => '<alignment' + (h ? ' horizontal="' + h + '"' : "") + (ind ? ' indent="' + ind + '"' : "") + (wrap ? ' wrapText="1"' : "") + ' vertical="' + (v || "center") + '"/>';
  const xfs = [
    xf(0, 0, 0, 0),                              // 0
    xf(49, 0, 0, 0),                             // 1 txt
    xf(4, 0, 0, 0),                              // 2 num
    xf(164, 0, 0, 0),                            // 3 data
    xf(49, 6, 2, 0, al("left")),                 // 4 cabeçalho Dados
    xf(165, 0, 0, 0),                            // 5 competência
    xf(0, 2, 0, 0),                              // 6 título
    xf(0, 3, 0, 1),                              // 7 subtítulo (linha laranja embaixo)
    xf(0, 4, 0, 0, al("left", 0, true, "bottom")), // 8 rótulo kpi
    xf(4, 5, 0, 0, al("left")),                  // 9 valor kpi
    xf(49, 6, 2, 1, al("left")),                 // 10 cabeçalho tabela
    xf(49, 6, 2, 1, al("right")),                // 11 cabeçalho tabela (número)
    xf(49, 7, 3, 2, al("left")),                 // 12 grupo
    xf(4, 7, 3, 2, al("")),                      // 13 grupo valor
    xf(49, 1, 4, 2, al("left", 1)),              // 14 tipo
    xf(4, 1, 4, 2, al("")),                      // 15 tipo valor
    xf(49, 0, 0, 2, al("left", 2)),              // 16 categoria
    xf(4, 0, 0, 2, al("")),                      // 17 categoria valor
    xf(49, 6, 2, 3, al("left")),                 // 18 total
    xf(4, 6, 2, 3, al("")),                      // 19 total valor
    xf(49, 8, 5, 2, al("left", 1)),              // 20 não entra
    xf(4, 8, 5, 2, al("")),                      // 21 não entra valor
    xf(49, 0, 0, 2, al("left", 0, true, "top")), // 22 nota
    xf(0, 10, 0, 0),                             // 23 obra
    xf(166, 5, 0, 0, al("left")),                // 24 kpi %
    xf(0, 9, 0, 1),                              // 25 seção
    xf(49, 5, 0, 0, al("left")),                 // 26 kpi texto
    xf(49, 7, 0, 2, al("left", 0, false, "top")),// 27 mês da nota
    xf(49, 11, 6, 0, al("center"))               // 28 em desenvolvimento
  ];
  return xlCab + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<numFmts count="3"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="mmm/yy"/><numFmt numFmtId="166" formatCode="+0.0%;-0.0%;0.0%"/></numFmts>' +
    '<fonts count="' + fontes.length + '">' + fontes.join("") + "</fonts>" +
    '<fills count="' + fills.length + '">' + fills.join("") + "</fills>" +
    '<borders count="' + borders.length + '">' + borders.join("") + "</borders>" +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="' + xfs.length + '">' + xfs.join("") + "</cellXfs>" +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' + dxfsUrba() + "</styleSheet>";
}
// estilo próprio da tabela dinâmica (cores Urba): cabeçalho e total verde-escuro, tipo em verde-claro, filtros em laranja-claro
function dxfsUrba(){
  const solido = c => '<fill><patternFill patternType="solid"><fgColor rgb="' + c + '"/><bgColor rgb="' + c + '"/></patternFill></fill>';
  const dx = [
    '<dxf><font><color rgb="FF333333"/></font><border><bottom style="thin"><color rgb="FFE2E2E2"/></bottom><horizontal style="thin"><color rgb="FFE2E2E2"/></horizontal></border></dxf>', // 0 tabela
    '<dxf><font><b/><color rgb="FFFFFFFF"/></font>' + solido(XL_VERDE) + '<border><bottom style="medium"><color rgb="' + XL_LARANJA + '"/></bottom></border></dxf>',               // 1 cabeçalho
    '<dxf><font><b/><color rgb="FFFFFFFF"/></font>' + solido(XL_VERDE) + '<border><top style="medium"><color rgb="' + XL_LARANJA + '"/></top></border></dxf>',                    // 2 total geral
    '<dxf><font><b/><color rgb="' + XL_VERDE + '"/></font>' + solido("FFE4F1E9") + "</dxf>",                                                                                      // 3 tipo (subtítulo)
    '<dxf><font><b/><color rgb="' + XL_VERDE + '"/></font></dxf>',                                                                                                                  // 4 rótulo do filtro
    '<dxf><font><b/><color rgb="FF8A4B00"/></font>' + solido("FFFFF1E4") + "</dxf>",                                                                                              // 5 valor do filtro
    '<dxf><font><b/></font>' + solido("FFF3F8F5") + "</dxf>"                                                                                                                       // 6 coluna Total
  ];
  const el = [["wholeTable", 0], ["headerRow", 1], ["totalRow", 2], ["lastColumn", 6], ["firstHeaderCell", 1], ["lastHeaderCell", 1], ["lastTotalCell", 2], ["firstTotalCell", 2],
    ["firstSubtotalRow", 3], ["firstRowSubheading", 3], ["pageFieldLabels", 4], ["pageFieldValues", 5]];
  return '<dxfs count="' + dx.length + '">' + dx.join("") + "</dxfs>" +
    '<tableStyles count="1" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"><tableStyle name="Urba" table="0" count="' + el.length + '">' +
    el.map(([t, d]) => '<tableStyleElement type="' + t + '" dxfId="' + d + '"/>').join("") + "</tableStyle></tableStyles>";
}

// células
const cT = (ref, s, v) => v === "" || v == null ? (s ? '<c r="' + ref + '" s="' + s + '"/>' : "") : '<c r="' + ref + '" s="' + s + '" t="inlineStr"><is><t xml:space="preserve">' + xmlEsc(v) + "</t></is></c>";
const cN = (ref, s, v) => v === "" || v == null || !isFinite(Number(v)) ? (s ? '<c r="' + ref + '" s="' + s + '"/>' : "") : '<c r="' + ref + '" s="' + s + '"><v>' + Number(v) + "</v></c>";
const linhaXml = (n, cels, attrs) => '<row r="' + n + '"' + (attrs || "") + ">" + cels.join("") + "</row>";

/* ---------- aba Dados ---------- */
const XL_EXTRAS = [["Competencia", "Competência", "comp"], ["Grupo", "Grupo", "texto"], ["Tipo", "Tipo", "texto"], ["EntraApuracao", "Entra na Apuração", "texto"], ["MotivoFora", "Motivo (não entra)", "texto"]];
function linhasDados(){
  return linhasExportacao().map(l => {
    const cat = l.Categoria || "", tipo = cat ? l.TipoLinha || tipoDe(cat, S.obra) || "" : "", fonte = normalizar(l.Fonte);
    const motivo = naoEntra(cat, tipo || SEM_TIPO, fonte);
    return Object.assign(l, { Competencia: serialMes(l.MesApuracao), Grupo: cat ? infoCat(cat).grupo : "", Tipo: tipo, EntraApuracao: motivo ? "Não" : "Sim", MotivoFora: motivo });
  });
}
function abaDados(linhas, cols){
  const nCol = cols.length, ult = letraColuna(nCol - 1), nLin = linhas.length + 1, letras = cols.map((_, j) => letraColuna(j));
  const p = [xlCab + "<worksheet " + NS_MAIN + '><sheetPr><tabColor rgb="FF7F7F7F"/></sheetPr><dimension ref="A1:' + ult + nLin + '"/>' +
    '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
    '<sheetFormatPr defaultRowHeight="15"/><cols>' + cols.map((c, j) => '<col min="' + (j + 1) + '" max="' + (j + 1) + '" width="' + (c[2] === "numero" ? 15 : c[2] === "data" || c[2] === "comp" ? 12 : Math.min(40, Math.max(12, c[1].length + 4))) + '" customWidth="1"/>').join("") + "</cols><sheetData>"];
  p.push(linhaXml(1, cols.map((c, j) => cT(letras[j] + "1", XS.cabDados, c[1])), ' ht="20" customHeight="1"'));
  linhas.forEach((reg, k) => {
    const rn = k + 2, cels = [];
    cols.forEach(([campo, , tipo], j) => {
      const v = reg[campo], ref = letras[j] + rn;
      if (tipo === "numero") { if (v !== "" && v != null) cels.push(cN(ref, XS.num, Number(v) || 0)); }
      else if (tipo === "data") { const s = isoParaSerial(v); if (s != null) cels.push(cN(ref, XS.data, s)); else if (v) cels.push(cT(ref, XS.txt, v)); }
      else if (tipo === "comp") { if (v != null) cels.push(cN(ref, XS.comp, v)); }
      else if (v !== "" && v != null) cels.push(cT(ref, XS.txt, v));
    });
    p.push(linhaXml(rn, cels));
  });
  p.push('</sheetData><pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><tableParts count="1"><tablePart r:id="rId1"/></tableParts></worksheet>');
  const tabela = xlCab + '<table xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" id="1" name="Apuracao" displayName="Apuracao" ref="A1:' + ult + nLin + '" totalsRowShown="0">' +
    '<autoFilter ref="A1:' + ult + nLin + '"/><tableColumns count="' + nCol + '">' + cols.map((c, j) => '<tableColumn id="' + (j + 1) + '" name="' + xmlEsc(c[1]) + '"/>').join("") +
    '</tableColumns><tableStyleInfo name="TableStyleLight1" showFirstColumn="0" showLastColumn="0" showRowStripes="1" showColumnStripes="0"/></table>';
  return { folha: p.join(""), tabela, ref: "A1:" + ult + nLin };
}

/* ---------- aba Painel ---------- */
function abaPainel(B){
  const meses = mesesResumo(B.dentro), nM = meses.length, comGrupo = B.dentro.some(x => x.grupo);
  const arv = montarArvore(B.dentro, comGrupo, m => m || null);
  const colTot = letraColuna(nM + 1), L = j => letraColuna(j);
  const rows = [], merges = [];
  let r = 1;
  const geradoEm = new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
  rows.push(linhaXml(r++, [cT("A1", XS.titulo, "Urba · Apuração de custos")], ' ht="30" customHeight="1"'));
  rows.push(linhaXml(r++, [cT("A2", XS.obra, apresentacao(S.obra))], ' ht="21" customHeight="1"'));
  const sub = "Gerado em " + geradoEm + " · Fonte " + (B.fonte === "todos" ? "todas (menos ME2L)" : B.fonte) + " · " + (S.resProv ? "com provisórios" : "sem provisórios") + " · valores em R$ · FORA DA APURAÇÃO, ESTOQUE, LIXO e ME2L não somam no total";
  rows.push(linhaXml(r++, [cT("A3", XS.sub, sub)].concat(Array.from({ length: Math.max(nM + 1, 7) }, (_, j) => cT(L(j + 1) + "3", XS.sub, "")))));
  r++;
  // indicadores
  const somaV = xs => xs.reduce((s, x) => s + x.valor, 0);
  const total = somaV(B.dentro.filter(x => x.mes)), comValor = meses.filter(m => B.dentro.some(x => x.mes === m && x.valor));
  const ref = S.resRef && meses.indexOf(S.resRef) >= 0 ? S.resRef : comValor[comValor.length - 1] || meses[nM - 1] || "";
  const ant = ref ? mesComparacao(ref, B.dentro) : "", vRef = somaV(B.dentro.filter(x => x.mes === ref)), vAnt = somaV(B.dentro.filter(x => x.mes === ant));
  const vFora = somaV(B.foraTodos.filter(x => x.mes));
  rows.push(linhaXml(r, [cT("A" + r, XS.kpiRot, "APURADO (TODOS OS MESES)"), cT("C" + r, XS.kpiRot, "MÊS DE REFERÊNCIA · " + (ref || "—")), cT("E" + r, XS.kpiRot, "VARIAÇÃO VS " + (ant || "MÊS ANTERIOR")), cT("G" + r, XS.kpiRot, "NÃO ENTRA NA APURAÇÃO (INFORMATIVO)")], ' ht="18" customHeight="1"')); r++;
  rows.push(linhaXml(r, [cN("A" + r, XS.kpiVal, r2(total)), cN("C" + r, XS.kpiVal, r2(vRef)), vAnt ? cN("E" + r, XS.kpiPct, (vRef - vAnt) / Math.abs(vAnt)) : cT("E" + r, XS.kpiTxt, "—"), cN("G" + r, XS.kpiVal, r2(vFora))], ' ht="26" customHeight="1"')); r++;
  rows.push(linhaXml(r, [cT("E" + r, XS.sub, "R$ " + (vRef - vAnt >= 0 ? "+" : "") + fmtValor(vRef - vAnt))])); r += 2;
  // cada indicador ocupa duas colunas (o valor em fonte grande não cabe numa coluna de mês)
  [r - 4, r - 3].forEach(n => ["C", "E", "G"].forEach(c => merges.push(c + n + ":" + String.fromCharCode(c.charCodeAt(0) + 1) + n)));
  merges.push("E" + (r - 2) + ":F" + (r - 2));
  // tabela tipo × mês
  rows.push(linhaXml(r, [cT("A" + r, XS.secao, "Resumo da apuração por " + (comGrupo ? "grupo, tipo" : "tipo") + " e mês")].concat(Array.from({ length: nM + 1 }, (_, j) => cT(L(j + 1) + r, XS.secao, ""))), ' ht="20" customHeight="1"')); r++;
  const rCab = r;
  rows.push(linhaXml(r, [cT("A" + r, XS.cabTab, comGrupo ? "Grupo / tipo / categoria" : "Tipo / categoria")].concat(meses.map((m, j) => cT(L(j + 1) + r, XS.cabTabNum, m)), [cT(colTot + r, XS.cabTabNum, "Total")]), ' ht="20" customHeight="1"')); r++;
  const vals = (n, s) => meses.map((m, j) => cN(L(j + 1) + r, s, r2(n.v[m] || 0) || "")).concat([cN(colTot + r, s, r2(n.tot))]);
  const nivelMax = comGrupo ? 2 : 1;
  const desce = (n, nivelVis) => {
    const sRot = nivelVis === 0 ? XS.gRot : (comGrupo ? (nivelVis === 1 ? XS.tRot : XS.cRot) : (nivelVis === 1 ? XS.cRot : XS.gRot));
    const sVal = nivelVis === 0 ? XS.gVal : (comGrupo ? (nivelVis === 1 ? XS.tVal : XS.cVal) : (nivelVis === 1 ? XS.cVal : XS.gVal));
    rows.push(linhaXml(r, [cT("A" + r, sRot, n.nome || SEM_GRUPO)].concat(vals(n, sVal)), nivelVis ? ' outlineLevel="' + nivelVis + '"' : "")); r++;
    (n.lista || []).forEach(f => desce(f, nivelVis + 1));
  };
  arv.forEach(g => comGrupo ? desce(g, 0) : g.lista.forEach(t => desce(t, 0)));
  const totM = {}; arv.forEach(g => meses.forEach(m => totM[m] = (totM[m] || 0) + (g.v[m] || 0)));
  rows.push(linhaXml(r, [cT("A" + r, XS.totRot, "Total da apuração")].concat(meses.map((m, j) => cN(L(j + 1) + r, XS.totVal, r2(totM[m] || 0))), [cN(colTot + r, XS.totVal, r2(total))]), ' ht="20" customHeight="1"')); r += 2;
  // não entra (informativo)
  const fora = B.foraTodos.map(x => Object.assign({}, x, { grupo: "", tipo: x.fora }));
  const arvF = montarArvore(fora, false, m => m || null);
  if (arvF.length && arvF[0].lista.length) {
    rows.push(linhaXml(r, [cT("A" + r, XS.secao, "Não entra na apuração (informativo · não soma no total)")].concat(Array.from({ length: nM + 1 }, (_, j) => cT(L(j + 1) + r, XS.secao, ""))), ' ht="20" customHeight="1"')); r++;
    arvF[0].lista.forEach(t => {
      rows.push(linhaXml(r, [cT("A" + r, XS.foraRot, t.nome)].concat(meses.map((m, j) => cN(L(j + 1) + r, XS.foraVal, r2(t.v[m] || 0) || "")), [cN(colTot + r, XS.foraVal, r2(t.tot))]))); r++;
    });
    r++;
  }
  // notas do mês
  const notas = Object.keys(S.notas || {}).filter(k => String(S.notas[k] || "").trim()).sort((a, b) => chaveMes(a) - chaveMes(b));
  rows.push(linhaXml(r, [cT("A" + r, XS.secao, "Notas do analista por mês")].concat(Array.from({ length: Math.max(nM + 1, 7) }, (_, j) => cT(L(j + 1) + r, XS.secao, ""))), ' ht="20" customHeight="1"')); r++;
  if (notas.length) notas.forEach(m => {
    const fim = L(Math.max(nM + 1, 7));
    rows.push(linhaXml(r, [cT("A" + r, XS.notaMes, m), cT("B" + r, XS.nota, String(S.notas[m]).trim())], ' ht="' + Math.min(160, 18 + 15 * Math.ceil(String(S.notas[m]).length / 120)) + '" customHeight="1"'));
    merges.push("B" + r + ":" + fim + r); r++;
  });
  else { rows.push(linhaXml(r, [cT("A" + r, XS.foraRot, "Nenhuma nota registrada. Escreva no painel do Resumo (Completo) e salve a apuração.")])); r++; }
  r++;
  rows.push(linhaXml(r, [cT("A" + r, XS.secao, "Orçado × realizado")].concat(Array.from({ length: 6 }, (_, j) => cT(L(j + 1) + r, XS.secao, ""))))); r++;
  rows.push(linhaXml(r, [cT("A" + r, XS.dev, "EM DESENVOLVIMENTO"), cT("B" + r, XS.foraRot, "Disponível quando o orçamento estiver ligado ao Gerencial. Nenhum valor é mostrado até existir o dado real.")])); r++;
  const larg = '<cols><col min="1" max="1" width="52" customWidth="1"/>' + (nM ? '<col min="2" max="' + (nM + 1) + '" width="14.5" customWidth="1"/>' : "") + '<col min="' + (nM + 2) + '" max="' + (nM + 2) + '" width="17" customWidth="1"/>' +
    (nM + 3 <= 8 ? '<col min="' + (nM + 3) + '" max="8" width="14.5" customWidth="1"/>' : "") + "</cols>";
  const folha = xlCab + "<worksheet " + NS_MAIN + '><sheetPr><tabColor rgb="' + XL_VERDE + '"/><outlinePr summaryBelow="0" summaryRight="0"/></sheetPr>' +
    '<dimension ref="A1:' + colTot + r + '"/><sheetViews><sheetView showGridLines="0" tabSelected="1" workbookViewId="0" zoomScale="90" zoomScaleNormal="90"><pane xSplit="1" ySplit="' + rCab + '" topLeftCell="B' + (rCab + 1) + '" activePane="bottomRight" state="frozen"/><selection pane="bottomRight" activeCell="B' + (rCab + 1) + '" sqref="B' + (rCab + 1) + '"/></sheetView></sheetViews>' +
    '<sheetFormatPr defaultRowHeight="16" outlineLevelRow="' + nivelMax + '"/>' + larg + "<sheetData>" + rows.join("") + "</sheetData>" +
    (merges.length ? '<mergeCells count="' + merges.length + '">' + merges.map(m => '<mergeCell ref="' + m + '"/>').join("") + "</mergeCells>" : "") +
    '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToHeight="0"/></worksheet>';
  return folha;
}

/* ---------- aba Dinâmica (tabela dinâmica) ---------- */
function partesDinamica(linhas, cols, refDados){
  const idx = nome => cols.findIndex(c => c[0] === nome);
  const iComp = idx("Competencia"), iGrupo = idx("Grupo"), iTipo = idx("Tipo"), iCat = idx("Categoria"), iEntra = idx("EntraApuracao"), iFonte = idx("Fonte"), iValor = idx("Valor");
  const comGrupo = linhas.some(l => l.Grupo);
  const eixos = [iComp, iGrupo, iTipo, iCat, iEntra, iFonte];
  // itens únicos dos campos usados (na ordem: textos em ordem alfabética, datas em ordem cronológica)
  const unicos = {};
  eixos.forEach(j => {
    const campo = cols[j][0], s = new Set(); let vazio = false;
    linhas.forEach(l => { const v = l[campo]; if (v === "" || v == null) vazio = true; else s.add(v); });
    const lista = Array.from(s).sort((a, b) => typeof a === "number" ? a - b : String(a).localeCompare(String(b), "pt-BR"));
    unicos[j] = { lista, vazio };
  });
  const dataIso = n => new Date(Date.UTC(1899, 11, 30) + n * 86400000).toISOString().slice(0, 19);
  const cacheFields = cols.map(([campo, nome, tipo], j) => {
    if (j === iComp) {
      const u = unicos[j], ds = u.lista;
      // atenção: com linhas sem mês (vazio) o Excel não aceita containsSemiMixedTypes="0" e recusa abrir o arquivo
      return '<cacheField name="' + xmlEsc(nome) + '" numFmtId="165"><sharedItems' + (u.vazio ? "" : ' containsSemiMixedTypes="0"') + ' containsNonDate="0" containsDate="1" containsString="0"' + (u.vazio ? ' containsBlank="1"' : "") +
        (ds.length ? ' minDate="' + dataIso(ds[0]) + '" maxDate="' + dataIso(ds[ds.length - 1] + 1) + '"' : "") + ' count="' + (ds.length + (u.vazio ? 1 : 0)) + '">' + ds.map(d => '<d v="' + dataIso(d) + '"/>').join("") + (u.vazio ? "<m/>" : "") + "</sharedItems></cacheField>";
    }
    if (eixos.indexOf(j) >= 0) {
      const u = unicos[j];
      if (!u.lista.length) return '<cacheField name="' + xmlEsc(nome) + '" numFmtId="0"><sharedItems containsNonDate="0" containsString="0" containsBlank="1" count="1"><m/></sharedItems></cacheField>';
      return '<cacheField name="' + xmlEsc(nome) + '" numFmtId="0"><sharedItems' + (u.vazio ? ' containsBlank="1"' : "") + ' count="' + (u.lista.length + (u.vazio ? 1 : 0)) + '">' + u.lista.map(v => '<s v="' + xmlEsc(v) + '"/>').join("") + (u.vazio ? "<m/>" : "") + "</sharedItems></cacheField>";
    }
    if (j === iValor) {
      let mn = 0, mx = 0; linhas.forEach((l, k) => { const v = Number(l.Valor) || 0; if (!k || v < mn) mn = v; if (!k || v > mx) mx = v; });
      return '<cacheField name="' + xmlEsc(nome) + '" numFmtId="4"><sharedItems containsSemiMixedTypes="0" containsString="0" containsNumber="1" minValue="' + mn + '" maxValue="' + mx + '"/></cacheField>';
    }
    return '<cacheField name="' + xmlEsc(nome) + '" numFmtId="0"><sharedItems/></cacheField>';
  });
  const cacheDef = xlCab + '<pivotCacheDefinition xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" saveData="0" refreshOnLoad="1" createdVersion="6" refreshedVersion="6" minRefreshableVersion="3" recordCount="0">' +
    '<cacheSource type="worksheet"><worksheetSource ref="' + refDados + '" sheet="Dados"/></cacheSource><cacheFields count="' + cols.length + '">' + cacheFields.join("") + "</cacheFields></pivotCacheDefinition>";
  const nItens = j => unicos[j].lista.length + (unicos[j].vazio ? 1 : 0);
  // na competência, o item "(vazio)" (linhas sem mês) fica escondido: o total bate com o Resumo; dá para mostrar no filtro da coluna
  const itens = j => '<items count="' + (nItens(j) + 1) + '">' + Array.from({ length: nItens(j) }, (_, k) => '<item x="' + k + '"' + (j === iComp && unicos[j].vazio && k === unicos[j].lista.length ? ' h="1"' : "") + "/>").join("") + '<item t="default"/></items>';
  const rowF = (comGrupo ? [iGrupo] : []).concat([iTipo, iCat]);
  const pivotFields = cols.map((c, j) => {
    if (rowF.indexOf(j) >= 0) return '<pivotField axis="axisRow" showAll="0" outline="1" compact="1" subtotalTop="1">' + itens(j) + "</pivotField>";
    if (j === iComp) return '<pivotField axis="axisCol" numFmtId="165" showAll="0">' + itens(j) + "</pivotField>";
    if (j === iEntra || j === iFonte) return '<pivotField axis="axisPage" showAll="0">' + itens(j) + "</pivotField>";
    if (j === iValor) return '<pivotField dataField="1" numFmtId="4" showAll="0"/>';
    return '<pivotField showAll="0"/>';
  });
  const kSim = unicos[iEntra].lista.indexOf("Sim"), kCji3 = unicos[iFonte].lista.indexOf("CJI3");
  const pageFields = '<pageFields count="2"><pageField fld="' + iEntra + '"' + (kSim >= 0 ? ' item="' + kSim + '"' : "") + ' hier="-1"/><pageField fld="' + iFonte + '"' + (kCji3 >= 0 ? ' item="' + kCji3 + '"' : "") + ' hier="-1"/></pageFields>';
  const tabela = xlCab + '<pivotTableDefinition xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" name="DinamicaApuracao" cacheId="1" applyNumberFormats="0" applyBorderFormats="0" applyFontFormats="0" applyPatternFormats="0" applyAlignmentFormats="0" applyWidthHeightFormats="1" dataCaption="Valores" updatedVersion="6" minRefreshableVersion="3" useAutoFormatting="1" itemPrintTitles="1" createdVersion="6" indent="0" outline="1" outlineData="1" multipleFieldFilters="0" rowHeaderCaption="' + (comGrupo ? "Grupo / tipo / categoria" : "Tipo / categoria") + '" colHeaderCaption="Competência">' +
    '<location ref="A7:B8" firstHeaderRow="1" firstDataRow="2" firstDataCol="1" rowPageCount="2" colPageCount="1"/>' +
    '<pivotFields count="' + cols.length + '">' + pivotFields.join("") + "</pivotFields>" +
    '<rowFields count="' + rowF.length + '">' + rowF.map(j => '<field x="' + j + '"/>').join("") + "</rowFields>" +
    '<colFields count="1"><field x="' + iComp + '"/></colFields>' + pageFields +
    '<dataFields count="1"><dataField name="Valor (R$)" fld="' + iValor + '" baseField="0" baseItem="0" numFmtId="4"/></dataFields>' +
    '<pivotTableStyleInfo name="Urba" showRowHeaders="1" showColHeaders="1" showRowStripes="0" showColStripes="0" showLastColumn="1"/></pivotTableDefinition>';
  const folha = xlCab + "<worksheet " + NS_MAIN + '><sheetPr><tabColor rgb="' + XL_LARANJA + '"/></sheetPr><dimension ref="A1:B8"/>' +
    '<sheetViews><sheetView showGridLines="0" workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols><col min="1" max="1" width="50" customWidth="1"/><col min="2" max="40" width="14" customWidth="1"/></cols><sheetData>' +
    linhaXml(1, [cT("A1", XS.titulo, "Tabela dinâmica da apuração")], ' ht="30" customHeight="1"') +
    linhaXml(2, [cT("A2", XS.sub, "Filtros prontos: Entra na Apuração = Sim e Fonte = CJI3 (a apuração final). Lançamentos sem mês ficam escondidos (filtro de Competência → (vazio)). Dados → Atualizar tudo relê a aba Dados.")]) +
    "</sheetData>" + '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/></worksheet>';
  return { cacheDef, tabela, folha };
}

/* ---------- montar o arquivo ---------- */
function montarExcelCompleto(){
  const B = baseResumo();
  // na aba Dados a coluna Tipo já é o tipo final da linha; "Tipo da Linha" (só o escolhido à mão) ficaria repetida
  const linhas = linhasDados(), cols = SAIDA.filter(c => c[0] !== "TipoLinha").concat(XL_EXTRAS);
  const dados = abaDados(linhas, cols), painel = abaPainel(B), din = partesDinamica(linhas, cols, dados.ref);
  const ct = xlCab + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    ["sheet1", "sheet2", "sheet3"].map(s => '<Override PartName="/xl/worksheets/' + s + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join("") +
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
    '<Override PartName="/xl/tables/table1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml"/>' +
    '<Override PartName="/xl/pivotTables/pivotTable1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.pivotTable+xml"/>' +
    '<Override PartName="/xl/pivotCache/pivotCacheDefinition1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.pivotCacheDefinition+xml"/>' +
    '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>';
  const relsRaiz = xlCab + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>';
  const agora = new Date().toISOString().replace(/\.\d+Z$/, "Z");
  const core = xlCab + '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
    "<dc:title>Apuração " + xmlEsc(apresentacao(S.obra)) + "</dc:title><dc:creator>Urba · Ferramenta de apuração</dc:creator>" +
    '<dcterms:created xsi:type="dcterms:W3CDTF">' + agora + '</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">' + agora + "</dcterms:modified></cp:coreProperties>";
  const wb = xlCab + "<workbook " + NS_MAIN + '><bookViews><workbookView activeTab="0"/></bookViews><sheets>' +
    '<sheet name="Painel" sheetId="1" r:id="rId1"/><sheet name="Dinâmica" sheetId="2" r:id="rId2"/><sheet name="Dados" sheetId="3" r:id="rId3"/></sheets>' +
    '<calcPr calcId="191029"/><pivotCaches><pivotCache cacheId="1" r:id="rId5"/></pivotCaches></workbook>';
  const wbRels = xlCab + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>' +
    '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/>' +
    '<Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
    '<Relationship Id="rId5" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/pivotCacheDefinition" Target="pivotCache/pivotCacheDefinition1.xml"/></Relationships>';
  const rel = (tipo, alvo) => xlCab + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/' + tipo + '" Target="' + alvo + '"/></Relationships>';
  return { linhas: linhas.length, arquivos: [
    ["[Content_Types].xml", ct], ["_rels/.rels", relsRaiz], ["docProps/core.xml", core],
    ["xl/workbook.xml", wb], ["xl/_rels/workbook.xml.rels", wbRels], ["xl/styles.xml", estilosExcel()],
    ["xl/worksheets/sheet1.xml", painel],
    ["xl/worksheets/sheet2.xml", din.folha], ["xl/worksheets/_rels/sheet2.xml.rels", rel("pivotTable", "../pivotTables/pivotTable1.xml")],
    ["xl/worksheets/sheet3.xml", dados.folha], ["xl/worksheets/_rels/sheet3.xml.rels", rel("table", "../tables/table1.xml")],
    ["xl/tables/table1.xml", dados.tabela],
    ["xl/pivotTables/pivotTable1.xml", din.tabela], ["xl/pivotTables/_rels/pivotTable1.xml.rels", rel("pivotCacheDefinition", "../pivotCache/pivotCacheDefinition1.xml")],
    ["xl/pivotCache/pivotCacheDefinition1.xml", din.cacheDef]
  ] };
}
async function exportarExcelCompleto(){
  if (!S.regs.length) return;
  $("carregando").textContent = "Gerando o Excel…"; $("carregando").style.display = "flex";
  await espera();
  try {
    const x = montarExcelCompleto();
    const blob = await criarZip(x.arquivos);
    const nome = baseHistorico(S.obra) + "_" + carimboArquivo() + ".xlsx";
    const url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    mensagem("ok", "Excel " + nome + " baixado (" + x.linhas.toLocaleString("pt-BR") + " linhas), na pasta Downloads: abas Painel, Dinâmica e Dados. É uma cópia para consulta: a apuração continua sendo salva pelo botão Salvar apuração.");
  } catch (e) { mensagem("erro", "Não foi possível gerar o Excel: " + e.message); }
  finally { $("carregando").style.display = "none"; $("carregando").textContent = "Lendo arquivos…"; }
}
$("btnExcel").onclick = exportarExcelCompleto;
