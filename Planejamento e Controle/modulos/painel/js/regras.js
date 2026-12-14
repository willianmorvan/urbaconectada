/* =====================================================================
   PAINEL — REGRAS DE CADA TABELA (seguem o código M da BaseDashboard_v2,
   iguais às da versão Python)
   ===================================================================== */

/* ---------- arquivos e datas pelo nome ---------- */
// ordem dos arquivos: pelo nome (com as pastas por ano, fica igual à ordem da pasta única do PQ)
const chaveOrdem = caminho => [String(caminho).split(/[\\/]/).pop().toLowerCase(), String(caminho).toLowerCase()];
function compararOrdem(a, b){ const x = chaveOrdem(a), y = chaveOrdem(b); return x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : x[1] < y[1] ? -1 : x[1] > y[1] ? 1 : 0; }
const ehExcel = nome => /\.(xlsx|xlsm)$/i.test(nome) && nome.lastIndexOf(".") >= 0 && ["xlsx", "xlsm"].indexOf(nome.toLowerCase().split(".").pop()) >= 0;
const soDigitos = s => /^\d+$/.test(s);
// DataGerencial do M: dia = 1º caractere ("2" vira "01"), mês = caracteres 5-6, ano = 1-4. Devolve número de série ou null
function dataGerencial(nome){
  const ano = nome.slice(0, 4), mes6 = nome.slice(0, 6);
  const dia = mes6.slice(0, 1).split("2").join("01"), mes = mes6.slice(-2);
  if (!(soDigitos(dia) && soDigitos(mes) && soDigitos(ano)) || ano.length !== 4) return null;
  return montarSerial(+ano, +mes, +dia);
}
function entreDelimitadores(s, ini, fim){
  let p = s.indexOf(ini);
  if (p < 0) return "";
  p += ini.length;
  const q = s.indexOf(fim, p);
  return q < 0 ? s.slice(p) : s.slice(p, q);
}
const SIGLAS = { JAN: "01", FEV: "02", MAR: "03", ABR: "04", MAI: "05", JUN: "06", JUL: "07", AGO: "08", SET: "09", OUT: "10", NOV: "11", DEZ: "12" };
// "JAN-25" -> data (dia = 1º caractere do ano com "2" trocado, mês pela sigla, ano pelos 2 últimos)
function dataDoTextoCurva(texto, diaDois){
  if (texto == null || ehErro(texto)) return ERRO;
  const s = pyStr(texto), yy = s.slice(-2);
  return paraData(yy.slice(0, 1).split("2").join(diaDois) + "/" + (SIGLAS[s.slice(0, 3)] || s.slice(0, 3)) + "/" + yy);
}
function dataRelatorioCurva(nome){
  const v = dataDoTextoCurva(entreDelimitadores(nome, "- ", " -"), "1");
  return v == null || ehErro(v) ? null : v;
}
const dS = (a, m, d) => new D(montarSerial(a, m, d));
const D1999 = dS(1999, 1, 1);

/* ---------- fResumoCronograma2 e fResumoEconômico ---------- */
const COLUNAS_CRON = ["Nome da Origem", "ÚLTIMA ATUALIZAÇÃO", "MÊS RELATÓRIO", "OBRA", "EDT", "Id", "Responsável",
  "Localização", "%", "Nome", "Duração", "Início", "Término", "Início da Linha de Base", "Término da linha de base", "Predecessoras", "Sucessoras"];
function tipoCron(nome){
  if (["ÚLTIMA ATUALIZAÇÃO", "MÊS RELATÓRIO", "Início", "Término"].indexOf(nome) >= 0) return T_DATA;
  if (["Nome da Origem", "OBRA", "Responsável", "Nome", "Duração", "Início da Linha de Base", "Término da linha de base"].indexOf(nome) >= 0) return T_TEXTO;
  if (nome === "EDT" || nome === "Id") return T_INTEIRO;
  if (nome === "%") return T_NUMERO;
  return T_BRUTO;
}
// aba CRONOGRAMA, 16 colunas + Nome da Origem; aba vazia = 1 linha só com o nome
function blocoCron(src, nomeArq){
  const resto = COLUNAS_CRON.slice(1), idx = resto.map(c => src.idx(c)), tipos = resto.map(tipoCron);
  if (!src.rows.length) return [[nomeArq].concat(resto.map(() => null))];
  return src.rows.map(r => [nomeArq].concat(idx.map((i, k) => { const v = converter(i >= 0 ? r[i] : null, tipos[k]); return ehErro(v) ? null : v; })));
}
const COLUNAS_ECO = ["MÊS RELATÓRIO", "OBRA", "SEGMENTAÇÃO RELATÓRIO", "ORÇAMENTO VIABILIDADE", "ORÇAMENTO REAJUSTADO",
  "TENDÊNCIA DISCIPLINA", "INCORRIDO", "FORECAST", "DESVIO", "DISCIPLINA", "FINANCEIRO REAL", "META FINANCEIRA MÊS", "PESO URBA",
  "EV. FÍSICA DISCIPLINA", "ANDAMENTO FÍSICO  (REAL)", "ANDAMENTO FÍSICO  (PREVISTO)", "CLASSIFICAÇÃO", "EV. FORN. MATERIAIS", "AMP (%)",
  "Column20", "INDICADOR: DISCIPLINA", "INDICADOR: TIPO", "INDICADOR: UNIDADE", "INDICADOR: QUANTIDADE", "INDICADOR: R$/UNIDADE",
  "INDICADOR: %", "POC (%)"];
const COLUNAS_ECO_NOVO = COLUNAS_ECO.slice(0, -1).concat(["POC"]); COLUNAS_ECO_NOVO[0] = "MÊS";
const ECO_HIST_NUM = new Set(["ORÇAMENTO VIABILIDADE", "ORÇAMENTO REAJUSTADO", "TENDÊNCIA DISCIPLINA", "INCORRIDO", "FORECAST",
  "DESVIO", "FINANCEIRO REAL", "META FINANCEIRA MÊS", "PESO URBA", "EV. FÍSICA DISCIPLINA", "ANDAMENTO FÍSICO  (REAL)",
  "ANDAMENTO FÍSICO  (PREVISTO)", "EV. FORN. MATERIAIS", "AMP (%)"]);
const ECO_HIST_ZERO = new Set([...ECO_HIST_NUM, "MÊS", "OBRA", "SEGMENTAÇÃO RELATÓRIO", "DISCIPLINA", "CLASSIFICAÇÃO"]);
const ECO_NOVO_NUM = new Set(["TENDÊNCIA DISCIPLINA", "INCORRIDO", "FORECAST", "DESVIO", "FINANCEIRO REAL", "META FINANCEIRA MÊS",
  "PESO URBA", "EV. FÍSICA DISCIPLINA", "ANDAMENTO FÍSICO  (REAL)", "ANDAMENTO FÍSICO  (PREVISTO)", "EV. FORN. MATERIAIS", "AMP (%)",
  "POC (%)", "ORÇAMENTO VIABILIDADE"]);
function tipoEcoHist(nome){
  if (nome === "MÊS") return T_DATA;
  if (["OBRA", "SEGMENTAÇÃO RELATÓRIO", "DISCIPLINA", "CLASSIFICAÇÃO"].indexOf(nome) >= 0) return T_TEXTO;
  return ECO_HIST_NUM.has(nome) ? T_NUMERO : T_BRUTO;
}
const nomeSaidaEco = (nome, ramoNovo) => nome === "MÊS" ? "MÊS RELATÓRIO" : ramoNovo && nome === "POC" ? "POC (%)" : nome;
const NB = " ";
const MAPA_DISC_PARES = [["REDE ELÉTRICA ", "REDE ELÉTRICA"], ["PAVIMENTAÇÃO ", "PAVIMENTAÇÃO"], ["DRENAGEM PROFUNDA ", "DRENAGEM PROFUNDA"],
  ["ABASTECIMENTO DE ÁGUA ", "ABASTECIMENTO DE ÁGUA"], ["ABASTECIMENTO DE ÁGUA - CP", "ABASTECIMENTO DE ÁGUA"],
  ["ÁREAS EDIFICÁVEIS ", "ÁREAS EDIFICÁVEIS"], ["OBRAS COMPLEMENTARES ", "OBRAS COMPLEMENTARES"], ["PRAÇAS ", "PRAÇAS"],
  ["PRAÇAS E ASSOCIAÇÃO ", "PRAÇAS"], ["ESGOTO SANITÁRIO ", "ESGOTO SANITÁRIO"], ["REDE DE ESGOTO SANITÁRIO", "ESGOTO SANITÁRIO"],
  ["SISTEMA DE ESGOTO SANITÁRIO", "ESGOTO SANITÁRIO"], ["TERRAPLENAGEM ", "TERRAPLENAGEM"], ["ARBORIZAÇÃO URBANA ", "ARBORIZAÇÃO URBANA"],
  ["PAISAGISMO (ARBORIZAÇÃO URBANA)", "ARBORIZAÇÃO URBANA"], ["SINALIZAÇÃO HORIZONTAL E VERTICAL", "SINALIZAÇÃO"], ["SINALIZAÇÃO VIÁRIA", "SINALIZAÇÃO"]];
// fLimpaTexto: tira caracteres de controle, espaços especiais e espaços repetidos
function limpaTexto(t){
  let s = "";
  for (const ch of t) { const o = ch.codePointAt(0); if (!(o < 32 || (o >= 127 && o <= 159))) s += ch; }
  s = s.split(NB).join(" ").split("​").join("").split("﻿").join("");
  while (s.indexOf("  ") >= 0) s = s.split("  ").join(" ");
  return s.replace(/^ +| +$/g, "");
}
const MAPA_DISC = {};
for (const [k, v] of MAPA_DISC_PARES) { const c = limpaTexto(k).toUpperCase(); if (!(c in MAPA_DISC)) MAPA_DISC[c] = v; }
function padronizarDisciplina(t){ const lt = limpaTexto(t), u = lt.toUpperCase(); return u in MAPA_DISC ? MAPA_DISC[u] : lt; }
const SUBST_DISC = [["REDE ELÉTRICA ", "REDE ELÉTRICA"], ["PAVIMENTAÇÃO ", "PAVIMENTAÇÃO"], ["DRENAGEM PROFUNDA ", "DRENAGEM PROFUNDA"],
  ["ABASTECIMENTO DE ÁGUA ", "ABASTECIMENTO DE ÁGUA"], ["ABASTECIMENTO DE ÁGUA - CP", "ABASTECIMENTO DE ÁGUA"],
  ["ÁREAS EDIFICÁVEIS ", "ÁREAS EDIFICÁVEIS"], ["OBRAS COMPLEMENTARES ", "OBRAS COMPLEMENTARES"], ["PRAÇAS" + NB, "PRAÇAS"],
  ["ESGOTO SANITÁRIO ", "ESGOTO SANITÁRIO"], ["REDE DE ESGOTO SANITÁRIO", "ESGOTO SANITÁRIO"], ["TERRAPLENAGEM ", "TERRAPLENAGEM"],
  ["ARBORIZAÇÃO URBANA ", "ARBORIZAÇÃO URBANA"], ["PAISAGISMO (ARBORIZAÇÃO URBANA)", "ARBORIZAÇÃO URBANA"],
  ["SINALIZAÇÃO HORIZONTAL E VERTICAL", "SINALIZAÇÃO"], ["SINALIZAÇÃO VIÁRIA", "SINALIZAÇÃO"], ["SINALIZAÇÃO ", "SINALIZAÇÃO"],
  ["TERRAPLENAGEM" + NB, "TERRAPLENAGEM"], ["REDE ELÉTRICA" + NB, "REDE ELÉTRICA"], ["PAVIMENTAÇÃO" + NB, "PAVIMENTAÇÃO"],
  ["DRENAGEM PROFUNDA" + NB, "DRENAGEM PROFUNDA"], ["ABASTECIMENTO DE ÁGUA" + NB, "ABASTECIMENTO DE ÁGUA"], ["ÁREAS EDIFICÁVEIS" + NB, "ÁREAS EDIFICÁVEIS"]];
const SUBST_DISC_2 = [["ESGOTO SANITÁRIO" + NB, "ESGOTO SANITÁRIO"], ["TERRAPLENAGEM" + NB, "TERRAPLENAGEM"], ["ARBORIZAÇÃO URBANA" + NB, "ARBORIZAÇÃO URBANA"]];
// passos "Valor Substituído2" a "Valor Substituído27", na mesma ordem (alguns usam NBSP)
function substituicoesFinaisDisciplina(s){
  for (const [de, para] of SUBST_DISC) s = s.split(de).join(para);
  if (s === "") s = "OBRAS COMPLEMENTARES";
  for (const [de, para] of SUBST_DISC_2) s = s.split(de).join(para);
  return s;
}
const obraValida = v => !(ehErro(v) || v == null || v === "");
// fResumoEconômico: ramo até 03/2025 (colunas da amostra) ou a partir de 04/2025 (27 colunas fixas)
function blocoEco(ramoNovo, nomesFonte, colsEco, src){
  const pos = {}; colsEco.forEach((c, i) => pos[c] = i);
  let jObra = null; const plano = [];
  for (const nomeF of nomesFonte) {
    const nomeS = nomeSaidaEco(nomeF, ramoNovo);
    let tipo, zero;
    if (ramoNovo) { tipo = ECO_NOVO_NUM.has(nomeS) ? T_NUMERO : T_BRUTO; zero = false; }
    else { tipo = tipoEcoHist(nomeF); zero = ECO_HIST_ZERO.has(nomeF); }
    plano.push([src.idx(nomeF), pos[nomeS], tipo, zero]);
    if (nomeF === "OBRA") jObra = pos[nomeS];
  }
  if (jObra == null || !src.rows.length) return [];
  const jDisc = pos["DISCIPLINA"], jOrc = pos["ORÇAMENTO REAJUSTADO"], n = colsEco.length, res = [];
  for (const r of src.rows) {
    const lin = new Array(n).fill(null);
    for (const [iF, iS, tipo] of plano) lin[iS] = converter(iF >= 0 ? r[iF] : null, tipo);
    if (!obraValida(lin[jObra])) continue;
    if (!ramoNovo) {
      if (typeof lin[jDisc] === "string") lin[jDisc] = padronizarDisciplina(lin[jDisc]);
      for (const [, iS, , zero] of plano) if (zero && lin[iS] == null) lin[iS] = 0;
    }
    lin[jDisc] = paraTexto(lin[jDisc]);
    if (ehErro(lin[jOrc])) lin[jOrc] = 0;
    if (typeof lin[jDisc] === "string") lin[jDisc] = substituicoesFinaisDisciplina(lin[jDisc]);
    res.push(lin.map(v => ehErro(v) ? null : v));
  }
  return res;
}

/* ---------- demais tabelas ---------- */
function qualifica(chave, nome){
  if (chave === "CRH") return nome.slice(0, 4).split("Desv").join("2024") === "2024";
  if (chave === "CRA") { const dg = nome.slice(0, 4) !== "Desv" ? dataGerencial(nome) : null; return !!(dg && dg > dS(2024, 12, 1).n); }
  if (chave === "RISC") { const dg = nome.slice(0, 1) === "2" ? dataGerencial(nome) : null; return !!(dg && dg > dS(2025, 9, 30).n); }
  if (chave === "IND") { const dg = dataGerencial(nome); return !!(dg && dg > dS(2025, 3, 1).n); }
  if (chave === "FIS") { const dg = dataGerencial(nome); return !!(dg && dg >= dS(2025, 9, 1).n); }
  if (chave === "SEC" || chave === "IMO") { const dr = dataRelatorioCurva(nome); return dr != null && numDe(dr) > dS(2026, 4, 30).n; }
  if (chave === "INC") { const dr = dataRelatorioCurva(nome); return dr != null && numDe(dr) > dS(2025, 12, 31).n; }
  return true;
}
const ABA_DA_CHAVE = { CRH: ["(BI) CRONOGRAMA", true], CRA: ["(BI) CRONOGRAMA", true], RISC: ["RISCOS", true], DESV: ["DESVIOS", true],
  GANT: ["DATAS", true], IND: ["(BI) CONTROLE", true], FIS: ["%Fisico", false], SEC: ["DADOS OBRAS URBA (BI)", true],
  DAD: ["DADOS OBRAS URBA (BI)", true], DOB: ["DADOS OBRAS URBA (BI)", true], CUR: ["3. CURVAS OBRAS", true], MET: ["MetaEconomica", false],
  APO: ["APOIO (BI)", true], BPA: ["1. AMP (BI)", false], UVP: ["3.UNIDADE VP", true], UVT: ["3.UNIDADE VP", true],
  BPE: ["1. BP - Econômico26", false], INC: ["INCC", true], IMO: ["IMOBILIZADOS", true] };
const COLUNAS_INC = ["Mês Relatório", "Conexão BI", "ID", "EMPREENDIMENTOS", "DATA BASE", "VIABILIDADE", "VIAB. REAJUST.", "%",
  "REAJUSTAMENTO", "REAJ. ENCERRADO?", "CJI3/VIAB. (%)", "CONTADOR MESES (UNID)", "MÉDIA REAJ MENSAL (%)"];
const COLUNAS_IMO = ["MÊS RELATÓRIO", "OBRA", "CÓDIGO IMOBILIZADO", "CIDADE", "ESTADO", "DESCRIÇÃO BREVE", "DESCRIÇÃO IMOBILIZADO",
  "DEPRECIAÇÃO MENSAL (R$)", "DESCRIÇÃO IMOBILIZADO - XX", "DIAGRAMA", "OPERAÇÃO", "EMPRESA", "DIVISÃO"];
const USA_AMOSTRA = new Set(["CRH", "RISC", "DESV", "DAD", "CUR", "BPE"]);
const CHAVES_G = ["CRH", "CRA", "RISC", "DESV", "GANT", "IND", "FIS"];
const CHAVES_C = ["SEC", "DAD", "DOB", "CUR", "MET", "APO", "BPA", "UVP", "UVT", "BPE", "INC", "IMO"];
const COLUNAS_DADOS_OBRAS = ["Mês", "ConexaoObra", "NÚM.", "ENGENHEIRO", "OBRAS", "LOTES", "ÁREA TOTAL (m²)", "ÁREA ÚTIL (m²)",
  "APROVEITAMENTO (%)", "CFO (R$)", "TIPOLOGIA", "F/A", "PRODUTO", "LANÇAMENTO", "ANO", "CUSTO CONTRAPARTIDA (R$)", "CUSTO LOTEAMENTO (R$)",
  "CUSTO CONTRAPARTIDA (R$/m²)", "CUSTO LOTEAMENTO (R$/m²)", "CUSTO TOTAL (R$/m²)", "STATUS", "ÁREA VIÁRIA (m²)", "ÍNDICE VIÁRIO (%)",
  "Latitude", "Longitude", "ÁREA DE PAVIMENTAÇÃO (m²)", "EXTENSÃO VIÁRIA (m)", "EXTENSÃO DE GUIAS (m)", "REDE DE ÁGUA (M)",
  "REDE DE ESGOTO (M)", "REDE DE DRENAGEM (M)", "POÇO (M3/H)", "RESERVATÓRIO (M3)", "Entrega"];
const COLUNAS_SEC = COLUNAS_DADOS_OBRAS.slice(0, 4).concat(["E-MAIL ENGENHEIRO"], COLUNAS_DADOS_OBRAS.slice(4),
  ["MÉDIA URBA APROVEITAMENTO (%)", "MÉDIA URBA ÍNDICE VIÁRIO (%)", "ANALISTA PLANEJAMENTO", "E-MAIL ANALISTA PLANEJAMENTO", "CIDADE",
   "ESTADO", "ORÇAMENTO VIABILIDADE", "TVO", "AT", "AUX./ANALI. ENGENHARIA", "E-MAIL AUX./ANALI. ENGENHARIA", "EMAIL AUX./ANALI. ENGENHARIA"]);
function tiposDadosObras(t){
  tConvVarios(t, ["Mês", T_DATA, "LOTES", T_INTEIRO, "ÁREA TOTAL (m²)", T_NUMERO, "ÁREA ÚTIL (m²)", T_NUMERO, "APROVEITAMENTO (%)", T_NUMERO,
    "CFO (R$)", T_NUMERO, "TIPOLOGIA", T_TEXTO, "LANÇAMENTO", T_DATA, "ANO", T_INTEIRO, "CUSTO CONTRAPARTIDA (R$)", T_NUMERO,
    "CUSTO LOTEAMENTO (R$)", T_NUMERO, "CUSTO CONTRAPARTIDA (R$/m²)", T_NUMERO, "CUSTO LOTEAMENTO (R$/m²)", T_NUMERO,
    "CUSTO TOTAL (R$/m²)", T_NUMERO, "STATUS", T_TEXTO, "ÁREA VIÁRIA (m²)", T_NUMERO, "ÍNDICE VIÁRIO (%)", T_NUMERO]);
}
// passos do M de cada arquivo (até o expandir e os passos linha a linha)
function extrair(chave, src, nomeArq, amostra){
  let t;
  switch (chave) {
    case "CRH":
      t = tExpandir(src, nomeArq, amostra.CRH);
      tConvVarios(t, ["Nome da Origem", T_TEXTO, "ITEM", T_TEXTO, "DATA PREVISTA", T_DATA, "OBRA", T_TEXTO, "SEGMENTAÇÃO RELATÓRIO", T_TEXTO]);
      tConvVarios(t, ["Nome da Origem", T_TEXTO, "MÊS", T_TEXTO, "ITEM", T_TEXTO, "DATA BASELINE", T_TEXTO, "DATA PREVISTA", T_TEXTO, "OBRA", T_TEXTO, "SEGMENTAÇÃO RELATÓRIO", T_TEXTO]);
      tFiltrarNaoNulo(t, "MÊS", true);
      tTrocarErro(t, "FAROL", 0); tTrocarErro(t, "DATA BASELINE", D1999);
      tRenomear(t, "MÊS", "MÊS RELATÓRIO");
      tConvVarios(t, ["FAROL", T_INTEIRO, "MÊS RELATÓRIO", T_DATA, "DATA BASELINE", T_DATA, "DATA PREVISTA", T_DATA]);
      tTrocarErro(t, "FAROL", 0); tTrocarErro(t, "DATA BASELINE", D1999); tTrocarErro(t, "MÊS RELATÓRIO", D1999);
      tDuplicar(t, "SEGMENTAÇÃO RELATÓRIO", "%");
      tTrocarTexto(t, "%", "Financeiro", "0");
      tTrocarValor(t, "%", "", "0");
      return t;
    case "CRA":
      t = tExpandir(src, nomeArq, ["MÊS", "OBRA", "SEGMENTAÇÃO RELATÓRIO", "ITEM", "DATA BASELINE", "DATA PREVISTA", "FAROL", "%"]);
      tConvVarios(t, ["Nome da Origem", T_TEXTO, "ITEM", T_TEXTO, "DATA PREVISTA", T_DATA, "OBRA", T_TEXTO, "SEGMENTAÇÃO RELATÓRIO", T_TEXTO, "%", T_TEXTO]);
      tTrocarValor(t, "%", null, 0); tTrocarErro(t, "%", 0);
      tConvVarios(t, ["Nome da Origem", T_TEXTO, "MÊS", T_TEXTO, "ITEM", T_TEXTO, "DATA BASELINE", T_TEXTO, "DATA PREVISTA", T_TEXTO, "OBRA", T_TEXTO, "SEGMENTAÇÃO RELATÓRIO", T_TEXTO]);
      tFiltrarNaoNulo(t, "MÊS", true);
      tTrocarErro(t, "FAROL", 0); tTrocarErro(t, "DATA BASELINE", D1999);
      tRenomear(t, "MÊS", "MÊS RELATÓRIO");
      tConvVarios(t, ["FAROL", T_INTEIRO, "MÊS RELATÓRIO", T_DATA, "DATA BASELINE", T_DATA, "DATA PREVISTA", T_DATA]);
      tTrocarErro(t, "FAROL", 0); tTrocarErro(t, "DATA BASELINE", D1999); tTrocarErro(t, "MÊS RELATÓRIO", D1999);
      return t;
    case "RISC":
      t = tExpandir(src, nomeArq, amostra.RISC);
      tRemoverErros(t, ["MELHOR\nCENÁRIO (R$)"]);
      tFiltrarNaoNulo(t, "OBRA");
      tConv(t, "DATA\nPREVISTA", T_DATA);
      return t;
    case "DESV":
      t = tExpandir(src, nomeArq, amostra.DESV);
      tConvVarios(t, ["Nome da Origem", T_TEXTO, "MÊS RELATÓRIO", T_DATA, "OBRA", T_TEXTO, "SEGMENTAÇÃO RELATÓRIO", T_TEXTO, "DISCIPLINA", T_TEXTO,
        "NATUREZA", T_TEXTO, "INTERFACE PRINCIPAL", T_TEXTO, "DESCRIÇÃO", T_TEXTO]);
      tFiltrarNaoNulo(t, "DISCIPLINA");
      return t;
    case "GANT":
      return tExpandir(src, nomeArq, ["MÊS", "OBRA", "SEGMENTAÇÃO RELATÓRIO", "DISCIPLINA", "TIPO", "INÍCIO", "TÉRMINO", "Indice", "Column8", "ÍNDICE", "Column1"]);
    case "IND":
      return tExpandir(src, nomeArq, ["INDICADOR: DISCIPLINA", "INDICADOR: TIPO"], false);
    case "FIS":
      return tExpandir(src, nomeArq, listaColunas(1, 87), false);
    case "SEC":
      t = tExpandir(src, nomeArq, COLUNAS_SEC);
      tAddCol(t, "DataRelatorio", dataRelatorioCurva(nomeArq));
      tConv(t, "E-MAIL AUX./ANALI. ENGENHARIA", T_TEXTO);
      tJuntarColunas(t, ["EMAIL AUX./ANALI. ENGENHARIA", "E-MAIL AUX./ANALI. ENGENHARIA"], "", "E-MAIL AUX./ANALI. ENGENHARIA");
      tFiltrarNaoNulo(t, "Mês", true);
      tiposDadosObras(t);
      tProper(t, "OBRAS");
      return t;
    case "DAD":
      t = tExpandir(src, nomeArq, amostra.DAD);
      tConvVarios(t, ["Nome da Origem", T_TEXTO, "Mês", T_DATA, "ConexaoObra", T_TEXTO, "NÚM.", T_INTEIRO, "ENGENHEIRO", T_TEXTO, "OBRAS", T_TEXTO,
        "LOTES", T_INTEIRO, "TIPOLOGIA", T_TEXTO, "F/A", T_TEXTO, "PRODUTO", T_TEXTO, "LANÇAMENTO", T_DATA, "ANO", T_INTEIRO,
        "CUSTO CONTRAPARTIDA (R$)", T_NUMERO, "CUSTO LOTEAMENTO (R$)", T_NUMERO, "CUSTO CONTRAPARTIDA (R$/m²)", T_NUMERO,
        "CUSTO LOTEAMENTO (R$/m²)", T_NUMERO, "CUSTO TOTAL (R$/m²)", T_NUMERO, "STATUS", T_TEXTO, "ÁREA VIÁRIA (m²)", T_NUMERO,
        "ÍNDICE VIÁRIO (%)", T_NUMERO, "Latitude", T_NUMERO, "Longitude", T_NUMERO, "ÁREA DE PAVIMENTAÇÃO (m²)", T_NUMERO,
        "EXTENSÃO VIÁRIA (m)", T_NUMERO, "EXTENSÃO DE GUIAS (m)", T_NUMERO, "REDE DE ÁGUA (M)", T_NUMERO, "REDE DE ESGOTO (M)", T_NUMERO,
        "REDE DE DRENAGEM (M)", T_NUMERO, "POÇO (M3/H)", T_INTEIRO, "RESERVATÓRIO (M3)", T_INTEIRO]);
      tFiltrarData(t, "Mês", "<", dS(2026, 4, 30));
      return t;
    case "DOB":
      t = tExpandir(src, nomeArq, COLUNAS_DADOS_OBRAS);
      tFiltrarNaoNulo(t, "Mês", true);
      tiposDadosObras(t);
      tProper(t, "OBRAS");
      tFiltrarData(t, "Mês", "<", dS(2026, 4, 30));
      return t;
    case "CUR":
      t = tExpandir(src, nomeArq, amostra.CUR);
      tFiltrarNaoNulo(t, "Column3");
      tRemoverCols(t, ["Nome da Origem"]);
      return t;
    case "MET":
      t = tExpandir(src, nomeArq, listaColunas(1, 29, 17));
      tConvVarios(t, ["Nome da Origem", T_TEXTO, "Column2", T_TEXTO, "Column3", T_TEXTO, "Column4", T_TEXTO]);
      tRemoverCols(t, ["Nome da Origem"]);
      tFiltrarNaoNulo(t, "Column2");
      return t;
    case "APO":
      t = tExpandir(src, nomeArq, listaColunas(1, 4).concat(["Mês Referência"], listaColunas(6, 137)));
      tRemoverCols(t, ["Nome da Origem"]);
      tFiltrarNaoNulo(t, "Column3");
      return t;
    case "BPA":
      t = tExpandir(src, nomeArq, listaColunas(1, 77));
      tConvVarios(t, ["Nome da Origem", T_TEXTO, "Column2", T_TEXTO, "Column3", T_TEXTO, "Column4", T_TEXTO]);
      tRemoverCols(t, ["Nome da Origem"]);
      tFiltrarNaoNulo(t, "Column1");
      return t;
    case "UVP":
      t = tExpandir(src, nomeArq, ["VP OBRAS"].concat(listaColunas(2, 39, 27)));
      tAddCol(t, "Texto Entre os Delimitadores", entreDelimitadores(nomeArq, " - ", " - "));
      tFiltrarNaoNulo(t, "VP OBRAS");
      tRemoverCols(t, ["Nome da Origem"]);
      return t;
    case "UVT": {
      t = tExpandir(src, nomeArq, ["VP OBRAS", "Column4", "Column5", "Column6", "Column7"]);
      tFiltrarDentro(t, "VP OBRAS", ["Trimestre", "VP 24", "VP 25", "VP 26", "VP 26 (BP)"]);
      tAddCol(t, "Texto Entre os Delimitadores", entreDelimitadores(nomeArq, " - ", " - "));
      tRemoverCols(t, ["Nome da Origem"]);
      [["Column4", "1T"], ["Column5", "2T"], ["Column6", "3T"], ["Column7", "4T"]].forEach(([a, b]) => tRenomear(t, a, b));
      tFiltrarFora(t, "VP OBRAS", ["Trimestre"]);
      tConvVarios(t, ["1T", T_NUMERO, "2T", T_NUMERO, "3T", T_NUMERO, "4T", T_NUMERO]);
      const c = t.idx("Texto Entre os Delimitadores");
      for (const r of t.rows) r[c] = dataDoTextoCurva(r[c], "01");
      t.cols[c] = "Data Curva das Obras";
      const res = tDesdinamizar(t, ["VP OBRAS", "Data Curva das Obras"], "Atributo", "Valor");
      tRenomear(res, "Data Curva das Obras", "Mês Relatório");
      tRenomear(res, "Atributo", "Trimestre");
      tConv(res, "VP OBRAS", T_TEXTO);
      tTrocarValor(res, "Valor", 0.016222024862333845, 0.0193);
      return res;
    }
    case "INC":       // INCC_CurvaDasObras: aba INCC da Curva das Obras (relatórios de 2026 em diante)
      t = tExpandir(src, nomeArq, COLUNAS_INC);
      tConvVarios(t, ["Nome da Origem", T_TEXTO, "Mês Relatório", T_DATA, "Conexão BI", T_TEXTO, "ID", T_INTEIRO, "EMPREENDIMENTOS", T_TEXTO,
        "VIAB. REAJUST.", T_NUMERO, "%", T_NUMERO, "REAJUSTAMENTO", T_NUMERO, "REAJ. ENCERRADO?", T_TEXTO, "CONTADOR MESES (UNID)", T_INTEIRO,
        "MÉDIA REAJ MENSAL (%)", T_NUMERO]);
      tFiltrarNaoNulo(t, "Mês Relatório");
      tTrocarErro(t, "CJI3/VIAB. (%)", 0); tTrocarErro(t, "MÉDIA REAJ MENSAL (%)", 0);
      tConv(t, "VIABILIDADE", T_NUMERO); tTrocarErro(t, "VIABILIDADE", 0);
      tConv(t, "CJI3/VIAB. (%)", T_NUMERO);
      return t;
    case "IMO":       // fImobilizados: aba IMOBILIZADOS da Curva das Obras (relatórios após 04/2026)
      t = tExpandir(src, nomeArq, COLUNAS_IMO);
      tConvVarios(t, ["Nome da Origem", T_TEXTO, "MÊS RELATÓRIO", T_DATA, "OBRA", T_TEXTO, "CÓDIGO IMOBILIZADO", T_INTEIRO, "CIDADE", T_TEXTO,
        "ESTADO", T_TEXTO, "DESCRIÇÃO BREVE", T_TEXTO, "DESCRIÇÃO IMOBILIZADO", T_TEXTO, "DEPRECIAÇÃO MENSAL (R$)", T_NUMERO,
        "DESCRIÇÃO IMOBILIZADO - XX", T_TEXTO, "DIAGRAMA", T_INTEIRO, "OPERAÇÃO", T_INTEIRO, "EMPRESA", T_TEXTO, "DIVISÃO", T_TEXTO]);
      tFiltrarNaoNulo(t, "MÊS RELATÓRIO");
      return t;
    case "BPE":
      t = tExpandir(src, nomeArq, amostra.BPE);
      tConvVarios(t, ["Nome da Origem", T_TEXTO, "Column2", T_TEXTO, "Column3", T_TEXTO]);
      tRemoverCols(t, ["Nome da Origem"]);
      return t;
  }
  throw new Error("regra desconhecida: " + chave);
}

/* ---------- montagem final (depois de juntar todos os arquivos) ---------- */
// Table.Combine das tabelas de cada arquivo, na ordem do Folder.Files (lista de [caminho, T])
function juntarPorArquivo(lista){
  const ordem = lista.slice().sort((a, b) => compararOrdem(a[0], b[0]));
  const cols = [], vistos = new Set();
  for (const [, t] of ordem) for (const c of t.cols) if (!vistos.has(c)) { vistos.add(c); cols.push(c); }
  if (!cols.length) return new T();
  const pos = {}; cols.forEach((c, i) => pos[c] = i);
  const n = cols.length, rows = [];
  for (const [, t] of ordem) {
    if (t.cols.length === n && t.cols.every((c, i) => c === cols[i])) { for (const r of t.rows) rows.push(r.slice()); continue; }
    const mapa = t.cols.map(c => pos[c]);
    for (const r of t.rows) { const lin = new Array(n).fill(null); mapa.forEach((i, k) => lin[i] = r[k]); rows.push(lin); }
  }
  return new T(cols, rows);
}
function finalFisico(fis){
  const t = fis.copia();
  tPromover(t);
  tFiltrarNaoNulo(t, "Obra");
  tFiltrarFora(t, "Obra", ["Obra"]);
  const r = tDesdinamizar(t, ["Mês Relatório", "Obra", "DISCIPLINA"], "Atributo", "Valor");
  tConv(r, "Valor", T_NUMERO);
  tFiltrarNaoNulo(r, "Valor", true);
  tConvVarios(r, ["Atributo", T_DATA, "DISCIPLINA", T_TEXTO, "Obra", T_TEXTO, "Mês Relatório", T_DATA]);
  tRemoverErros(r, ["Mês Relatório", "Obra", "DISCIPLINA", "Atributo", "Valor"]);
  tFiltrarFora(r, "Valor", [0]);
  tRenomear(r, "Obra", "Conexão BI");
  tRenomear(r, "DISCIPLINA", "Tipo");
  return r;
}
function finalMeta(met){
  const t = met.copia();
  tPromover(t);
  const pares = ["Mês Relatório", T_DATA, "Conexão BI", T_TEXTO, "Tipo", T_TEXTO, "OBRAS", T_TEXTO];
  for (let m = 1; m <= 12; m++) pares.push("01/" + z2(m) + "/2025", T_NUMERO);
  tConvVarios(t, pares);
  const r = tDesdinamizar(t, ["Mês Relatório", "Conexão BI", "Tipo", "OBRAS"], "Atributo", "Valor");
  tRemoverErros(r, ["Valor"]); tRemoverErros(r, ["Conexão BI"]);
  return r;
}
function finalApoio(apo){
  const t = apo.copia();
  tPromover(t);
  tConvVarios(t, ["Mês Relatório", T_DATA, "Conexão BI", T_TEXTO, "Tipo", T_TEXTO, "OBRAS", T_TEXTO, "Têndência", T_INTEIRO, "Acumulado", T_INTEIRO, "Saldo", T_INTEIRO]);
  tRemoverCols(t, ["Têndência", "Acumulado", "Saldo"]);
  const r = tDesdinamizar(t, ["Mês Relatório", "Conexão BI", "Tipo", "OBRAS"], "Atributo", "Valor");
  tRemoverErros(r, ["Conexão BI"]);
  tConvVarios(r, ["Valor", T_NUMERO, "Atributo", T_DATA]);
  tRemoverErros(r, ["Atributo"]);
  return r;
}
const OBRAS_FORA_CURVA = ["SANTA IRIA", "RESERVA REGATAS", "SU DUNLOP", "VILA AMÉRICA", "SU DUNLOP 2", "SMART URBA PROFETA",
  "RESERVA ITAPEVA", "RESIDENCIAL ELVIRA", "RECANTO DO MOINHO - FASE 1", "SOLAR DAS ÁGUAS", "ALTO SÃO FERNANDO", "JARDIM SÃO ROQUE",
  "PARQUE VITÓRIA", "BUONA VITA", "JARDINS DA MANTIQUEIRA", "RESIDENCIAL PROGRESSO", "ELDORADO1 - ESTILO", "ELDORADO2 - UP",
  "ELDORADO3 - VIVER", "SMART URBA RESERVA", "SMART URBA ESMERALDAS", "RESERVA MONTE MOR", "RESERVA FLORATTA",
  "SMART URBA RIBEIRÃO MÓDULO 1-25", "BEM VIVER PRUDENTE", "VERDADEIRO", "ESCLUSIVE CUIABÁ", "BOTANIQUE CUIABÁ", "ELDORADO2 - ESSÊNCIA", "FIVE FUNADA"];
function finalCurva(cur, meta, apoio){
  const t = cur.copia();
  tPromover(t);
  tFiltrarFora(t, "Tipo", ["Tipo"]);
  tRemoverCols(t, ["Têndência", "Acumulado", "Saldo"]);
  const u = tDesdinamizar(t, ["Mês Relatório", "Conexão BI", "Tipo", "OBRAS"], "Atributo", "Valor");
  const v = tCombinar(u, meta);
  tFiltrarFora(v, "Atributo", ["Ano 2023", "Ano 2024", "Ano 2025", "Column107"]);
  const r = tCombinar(v, apoio);
  tRemoverErros(r, ["Conexão BI"]);
  tFiltrarNaoNulo(r, "Valor", true);
  tFiltrarFora(r, "Valor", OBRAS_FORA_CURVA);
  tConv(r, "Valor", T_NUMERO);
  tFiltrarFora(r, "Atributo", ["Ano 2021", "Ano 2022", "Ano 2023", "Ano 2024", "Ano 2025", "Column141"]);
  tConv(r, "Atributo", T_DATA);
  return r;
}
function finalBpa(bpa, fisico){
  const t = bpa.copia();
  tPromover(t);
  tFiltrarFora(t, "Mês Relatório", ["Mês Relatório"]);
  tConv(t, "Mês Relatório", T_DATA);
  tRemoverCols(t, ["Tendência Engenharia"]);
  const u = tDesdinamizar(t, ["Mês Relatório", "Conexão BI", "Tipo", "OBRA"], "Atributo", "Valor");
  const c = u.idx("Atributo");
  if (c >= 0) u.rows = u.rows.filter(r => String(r[c]).slice(0, 6) !== "Column");
  tConv(u, "Valor", T_TEXTO);
  tTrocarTexto(u, "Valor", "NA", "0");
  tTrocarTexto(u, "Valor", "Em concepção", "0");
  tConv(u, "Valor", T_NUMERO);
  tRemoverErros(u, ["OBRA"]);
  return tCombinar(u, fisico);
}
function finalUvp(uvp){
  const t = uvp.copia();
  tPromover(t);
  tRenomear(t, "JAN-25", "Texto Entre os Delimitadores");
  tRenomear(t, "OBRA", "VP OBRAS");
  tFiltrarFora(t, "VP OBRAS", ["Trimestre", "VP 24", "VP 25", "VP 26", "VP2025"]);
  const r = tDesdinamizar(t, ["VP OBRAS", "Texto Entre os Delimitadores"], "Mês VP", "Valor");
  tTrocarErro(r, "Valor", 0);
  tTrocarValor(r, "Valor", null, 0);
  tRenomear(r, "VP OBRAS", "Tipo");
  const c = r.idx("Texto Entre os Delimitadores");
  if (c >= 0) { for (const lin of r.rows) lin[c] = dataDoTextoCurva(lin[c], "1"); r.cols[c] = "Mês relatório"; }
  tConvVarios(r, ["Tipo", T_TEXTO, "Mês relatório", T_DATA, "Mês VP", T_DATA, "Valor", T_NUMERO]);
  tRemoverErros(r, ["Valor"]);
  tTrocarValor(r, "Valor", null, 0);
  tRemoverErros(r, ["Mês VP"]);
  return r;
}
// linhas que o PQ tira da fBP_Economico (títulos, totais e valores soltos na coluna OBRAS)
const FORA_BPE = ["15059505,550000001", "21407237,136146963", "21985904,449671", "22304000", "22393867", "23960891,859999999", "24908000",
  "25770969", "27860618,629999999", "31514724,140000001", "33960249,161092058", "39064071,060000002", "40478836,340000004", "46136000",
  "52747922,68", "66803340,33440765", "71196847,740353122", "9714000", "ACUMULADO", "CONTÁBIL ACUMULADO", "CONTÁBIL MENSAL", "OBRAS", "OBRAS BP", "Têndência"];
const ehNumPuro = v => typeof v === "number" || v instanceof D;
// fBP_Economico: aba "1. BP - Econômico26", só o mês de relatório mais recente, meses em linhas
function finalBpe(bpe){
  const t = bpe.copia();
  tPromover(t);
  const io = t.idx("OBRAS"), im = t.idx("Mês Relatório");
  if (io < 0 || im < 0) return new T(["Mês Relatório", "Nome obra 2", "OBRAS", "Atributo", "Valor", "Valor real"]);
  t.rows = t.rows.filter(r => r[io] != null && !FORA_BPE.some(x => mesmoValor(r[io], x)) && r[im] != null);
  const meses = t.rows.filter(r => ehNumPuro(r[im])).map(r => numDe(r[im]));
  if (meses.length) { const ult = Math.max(...meses); t.rows = t.rows.filter(r => ehNumPuro(r[im]) && numDe(r[im]) === ult); }
  tRemoverCols(t, ["Têndência", "ANO 2026", "Column6"]);
  const r = tDesdinamizar(t, ["Mês Relatório", "Nome obra 2", "OBRAS"], "Atributo", "Valor");
  const iv = r.idx("Valor");
  r.cols.push("Valor real");                      // na base é a coluna calculada =[Valor]*1000
  for (const lin of r.rows) { const v = lin[iv]; lin.push(ehNumPuro(v) ? numDe(v) * 1000 : (v != null ? ERRO : null)); }
  return r;
}

/* saídas: nome da tabela na v2 -> aba na v2, grupo (G = gerenciais, C = Curva das Obras) */
const SAIDAS = [["fResumoEconômico", "fResumoEconômico", "G"], ["fResumoCronograma2_1", "fResumoCronograma2", "G"],
  ["fResumoCronograma", "fResumoCronograma", "G"], ["fAdicaoPorcentoResumoCronograma", "fAdicaoPorcentoResumoCronograma", "G"],
  ["fResumoRiscos", "fResumoRiscos", "G"], ["fResumoDesvio", "fResumoDesvios", "G"], ["fResumoDatasGantt", "fResumoDatasGantt", "G"],
  ["dBaseIndicadores_Disciplina", "dBaseIndicadores_Disciplina", "G"], ["Fisico", "%Fisico", "G"],
  ["fDADOS_OBRAS_URBA__BI", "fDADOS OBRAS URBA (BI)", "C"], ["fDadosObras__BI", "fDadosObras (BI)", "C"],
  ["fDadosObras__BI__SecundariaAdiçãoNomesAnalistas", "fDadosObras (BI)_SecundariaAdiç", "C"], ["Curva_das_Obras_2025", "Curva das Obras 2025_New", "C"],
  ["Meta___Curva_2025", "Meta", "C"], ["Apoio_BI___Curva_2025", "Apoio BI", "C"], ["fBP_AMP_2025", "fCurva_Obras2025", "C"],
  ["fUnidadeVP_Mes", "fUnidadeVP", "C"], ["fUnidadeVP_TRI", "fUnidadeVP_TRI", "C"], ["fBP_Economico", "fBP_Economico", "C"],
  ["INCC_CurvaDasObras", "INCC_Curvadasobras", "C"], ["fImobilizados", "fImobilizados", "C"]];
// o que vai para a base oficial (só o que o Power BI lê)
const TABELAS_V2 = ["fResumoEconômico", "fResumoCronograma2_1", "fResumoCronograma", "fResumoRiscos", "fResumoDesvio", "fResumoDatasGantt",
  "dBaseIndicadores_Disciplina", "fDADOS_OBRAS_URBA__BI", "fDadosObras__BI", "Curva_das_Obras_2025", "fBP_AMP_2025", "fUnidadeVP_Mes",
  "fUnidadeVP_TRI", "fBP_Economico", "INCC_CurvaDasObras", "fImobilizados"];
const ABAS_V2 = ["fResumoEconômico", "fResumoCronograma2", "fResumoCronograma", "fResumoRiscos", "fResumoDesvios", "fResumoDatasGantt",
  "dBaseIndicadores_Disciplina", "fDADOS OBRAS URBA (BI)", "fDadosObras (BI)", "Curva das Obras 2025_New", "fCurva_Obras2025", "fUnidadeVP",
  "fUnidadeVP_TRI", "dCRI", "dLocalizacaoObras", "dValoresÁreas", "DataATTSuprimentos", "fMÉDIA URBA INDICADORES (BI)", "fBP_AMP24",
  "fCurva_Obras", "dBaseConhecimento", "fBP_Economico", "INCC_Curvadasobras", "fImobilizados"];
