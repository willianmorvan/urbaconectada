/* =====================================================================
   BASE DO DASHBOARD — ABA "CADASTRO DE OBRAS" (PUBLICADA em 10/12/2026)
   Pedido do Felipe: ler o primeiro gerencial da obra, identificar sozinho os dados, deixar completar o que faltar,
   gravar no cadastro e permitir alterar o que já existe. Desenho aprovado: A3 (grava na planilha Cadastro de Obras.xlsx
   E na Governança, juntas), B1 (aba nova), C2 (endereço e coordenadas sugeridos pelo mapa, marcados para confirmar).
   MODO_TESTE = false grava no Cadastro de Obras.xlsx da pasta Dashboard Gestão de Obras e no _Comum (Governança), com cópia do anterior.
   Com MODO_TESTE = true tudo vai para a pasta de teste (Banco de dados › Planejamento e Controle › Base do Dashboard › Teste - Cadastro de Obras).
   ===================================================================== */
const MODO_TESTE = false;
const PASTA_TESTE = "Teste - Cadastro de Obras";
const CAMINHO_COMUM = ["00 - Projeto Urba Conectada", "Banco de dados", "_Comum"];
const ARQ_OBRA = "comum_obra.json", ARQ_FICHA = "comum_obra_ficha.json";
const FONTE_CAD = "Cadastro de Obras (módulo Cadastro, Base do Dashboard)";
const ESTADOS = { AC: "Acre", AL: "Alagoas", AP: "Amapá", AM: "Amazonas", BA: "Bahia", CE: "Ceará", DF: "Distrito Federal", ES: "Espírito Santo", GO: "Goiás", MA: "Maranhão",
  MT: "Mato Grosso", MS: "Mato Grosso do Sul", MG: "Minas Gerais", PA: "Pará", PB: "Paraíba", PR: "Paraná", PE: "Pernambuco", PI: "Piauí", RJ: "Rio de Janeiro", RN: "Rio Grande do Norte",
  RS: "Rio Grande do Sul", RO: "Rondônia", RR: "Roraima", SC: "Santa Catarina", SP: "São Paulo", SE: "Sergipe", TO: "Tocantins" };
const UF_DO_ESTADO = {}; for (const k in ESTADOS) UF_DO_ESTADO[chaveSemAcento(ESTADOS[k])] = k;

/* ---------- os campos: onde cada um vive no Cadastro (aba, coluna), de onde vem e como aparece na Governança ---------- */
// ger = vem do gerencial (aba OPR); mapa = sugerido pelo mapa; manual = só a pessoa sabe
// gov = id do campo na ficha da Governança (comum_obra_campo); ab = [[aba, coluna], ...] (a primeira é a de leitura)
const VA = "dValoresÁreas", CRI = "dCRI", LOC = "dLocalizacaoObras";
const CAMPOS = [
  { k: "nome", grupo: "Identificação", rot: "Nome oficial (como aparece nos filtros)", t: "texto", ab: [[LOC, "NomeFiltroObra"]], origem: "manual", dica: "Ex.: Residencial Buona Vita" },
  { k: "classificacao", grupo: "Identificação", rot: "Nova ou antiga", t: "sel", ops: ["Nova", "Antiga"], ab: [[LOC, "Classificação Novo/Antigo"]], gov: "classificacao", origem: "manual" },
  { k: "tipo", grupo: "Identificação", rot: "Tipo de loteamento", t: "sel", ops: ["Lot. Aberto", "Lot. Fechado"], ab: [[VA, "Tipo "]], origem: "manual" },
  { k: "cidade", grupo: "Dados que vêm do gerencial", rot: "Cidade", t: "texto", ab: [[LOC, "Cidade"]], gov: "cidade", origem: "ger" },
  { k: "uf", grupo: "Dados que vêm do gerencial", rot: "Estado (UF)", t: "uf", ab: [[LOC, "Estado"]], gov: "uf", origem: "ger" },
  { k: "lotes", grupo: "Dados que vêm do gerencial", rot: "Quantidade de lotes", t: "num", ab: [[VA, "LOTES"], [VA, "LOTES TOTAL"], [LOC, "Quantidade Lotes"]], gov: "lotes", origem: "ger" },
  { k: "area", grupo: "Dados que vêm do gerencial", rot: "Área do loteamento (m²)", t: "num", ab: [[VA, "ÁREA DO LOTEAMENTO"], [VA, "ÁREA LOTEAMENTO REAL"]], gov: "area_total", origem: "ger" },
  { k: "padrao", grupo: "Dados que vêm do gerencial", rot: "Área do lote padrão (m²)", t: "num", ab: [[VA, "ÁREA DO LOTE PADRÃO"]], origem: "ger" },
  { k: "fim", grupo: "Dados que vêm do gerencial", rot: "Data do contrato com o cliente (fim de obra)", t: "data", ab: [[VA, "DATA FIM DE OBRA"], [CRI, "Tvo Contrato Cliente"]], origem: "ger" },
  { k: "endereco", grupo: "Localização (o mapa sugere; confirme)", rot: "Endereço", t: "texto", ab: [[LOC, "Endereço"]], gov: "endereco", origem: "mapa", largo: true },
  { k: "cep", grupo: "Localização (o mapa sugere; confirme)", rot: "CEP", t: "texto", ab: [[LOC, "CEP"]], gov: "cep", origem: "mapa" },
  { k: "lat", grupo: "Localização (o mapa sugere; confirme)", rot: "Latitude", t: "num", ab: [[LOC, "Latitude"]], gov: "latitude", origem: "mapa" },
  { k: "lon", grupo: "Localização (o mapa sugere; confirme)", rot: "Longitude", t: "num", ab: [[LOC, "Longitude"]], gov: "longitude", origem: "mapa" },
  { k: "comercial", grupo: "Ligações com outros sistemas", rot: "Nome no Comercial", t: "texto", ab: [[LOC, "Comercial"]], gov: "nome_comercial", origem: "manual" },
  { k: "comercialProj", grupo: "Ligações com outros sistemas", rot: "Nome no Comercial por Projeto", t: "texto", ab: [[LOC, "Comercial por Projeto"]], gov: "nome_comercial_projeto", origem: "manual" },
  { k: "conexao", grupo: "Ligações com outros sistemas", rot: "Nome no Físico Geral (ConexãoFisicoGeral)", t: "texto", ab: [[LOC, "ConexãoFisicoGeral"]], origem: "manual" },
  { k: "codigo", grupo: "Ligações com outros sistemas", rot: "Código do Comercial", t: "texto", ab: [[LOC, "Código"]], gov: "codigo_comercial", origem: "manual" },
  { k: "lnkFoto", grupo: "Links e apresentação", rot: "Link da pasta do relatório fotográfico", t: "texto", ab: [[LOC, "Link Relatorio Fotográfico"]], gov: "link_relatorio_foto", origem: "manual", largo: true },
  { k: "lnkImg", grupo: "Links e apresentação", rot: "Link da imagem", t: "texto", ab: [[LOC, "Imagem"]], gov: "link_imagem", origem: "manual", largo: true },
  { k: "lnkLogo", grupo: "Links e apresentação", rot: "Link do logo", t: "texto", ab: [[LOC, "Logo"]], gov: "link_logo", origem: "manual", largo: true },
  { k: "lnkPlano", grupo: "Links e apresentação", rot: "Link do plano de obra", t: "texto", ab: [[LOC, "Plano de Obra"]], gov: "link_plano_obra", origem: "manual", largo: true },
  { k: "lnkFerr", grupo: "Links e apresentação", rot: "Link da imagem das ferramentas", t: "texto", ab: [[LOC, "Link Imagem Ferramentas"]], gov: "link_imagem_ferramentas", origem: "manual", largo: true },
  { k: "coment", grupo: "Links e apresentação", rot: "Texto de apresentação", t: "longo", ab: [[LOC, "Comentários"]], gov: "apresentacao", origem: "manual", largo: true },
  { k: "bp", grupo: "Financeiro e CRI (opcional)", rot: "BP 2024 (R$)", t: "num", ab: [[VA, "BP 2024"]], origem: "manual" },
  { k: "orc", grupo: "Financeiro e CRI (opcional)", rot: "Orçamento 2023 (R$)", t: "num", ab: [[VA, "Orc 2023"]], origem: "manual" },
  { k: "recompra", grupo: "Financeiro e CRI (opcional)", rot: "Recompra compulsória parcial (R$)", t: "num", ab: [[VA, "Recompra compulsória parcial"]], origem: "manual" },
  { k: "cri3", grupo: "Financeiro e CRI (opcional)", rot: "CRI III (data)", t: "data", ab: [[CRI, "CRI III"]], origem: "manual" },
  { k: "cri4", grupo: "Financeiro e CRI (opcional)", rot: "CRI IV (data)", t: "data", ab: [[CRI, "CRI IV"]], origem: "manual" },
  { k: "rec3", grupo: "Financeiro e CRI (opcional)", rot: "Recompra compulsória CRI III (R$)", t: "num", ab: [[CRI, "Recompra Compulsória Parcial CR III"]], origem: "manual" },
  { k: "rec4", grupo: "Financeiro e CRI (opcional)", rot: "Recompra compulsória CRI IV (R$)", t: "num", ab: [[CRI, "Recompra Compulsória Parcial CR IV"]], origem: "manual" },
  { k: "cri", grupo: "Financeiro e CRI (opcional)", rot: "CRI (data)", t: "data", ab: [[CRI, "CRI"]], origem: "manual" }];
const GRUPOS = Array.from(new Set(CAMPOS.map(c => c.grupo)));
const MINIMO = ["nome", "cidade", "uf", "lotes", "area", "fim"];     // o que a obra precisa ter para entrar na base sem aviso

const CD = { tabs: null, obras: [], sel: null, form: null, ger: null, novos: null, lidos: new Map(), pasta: null, pend: new Set(), orig: null, comum: null };

/* ---------- pequenas ferramentas ---------- */
const cdNorm = s => chaveSemAcento(s);
const cdColuna = (t, nome) => { let i = t.cols.indexOf(nome); if (i < 0) i = t.cols.findIndex(c => String(c).trim() === String(nome).trim()); return i; };
const cdVazio = v => v == null || v === "" || ehErro(v);
function cdTitulo(s){
  const peq = new Set(["de", "da", "das", "do", "dos", "e"]);
  return String(s).trim().toLowerCase().split(/\s+/).map((p, i) => i && peq.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)).join(" ");
}
function cdNumero(v){
  if (cdVazio(v)) return null;
  if (ehNum(v)) return numDe(v);
  let s = String(v).replace(/[^\d.,-]/g, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", "."); else if ((s.match(/\./g) || []).length > 1) s = s.replace(/\./g, "");
  const n = parseFloat(s); return isNaN(n) ? null : n;
}
function cdData(v){
  if (cdVazio(v)) return null;
  if (v instanceof D) return v;
  if (typeof v === "number") return new D(Math.floor(v));
  const s = String(v).trim(); if (!s || s === "-") return null;
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s) || /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  let x = null;
  if (m) x = /^\d{4}/.test(s) ? montarSerial(+m[1], +m[2], +m[3]) : montarSerial(+m[3], +m[2], +m[1]);
  else { const k = textoParaSerial(s); x = k == null ? null : k; }
  return x == null ? null : new D(Math.floor(x));
}
const cdDataTxt = v => v instanceof D || typeof v === "number" ? fmtData(v) : "";
const cdIso = v => { const d = v instanceof D ? v : null; if (!d) return ""; const x = serialParaDate(d.n); return x.getUTCFullYear() + "-" + z2(x.getUTCMonth() + 1) + "-" + z2(x.getUTCDate()); };
const cdFmtNum = n => n == null ? "" : String(n);

/* =====================================================================
   1) LER O GERENCIAL: aba OPR, bloco "DADOS GERAIS"
   ===================================================================== */
const ROTULOS_OPR = { "cidade/estado": "cidadeUf", "area do loteamento": "area", "area do lote padrao": "padrao", "total de unidades": "lotes",
  "data do contrato com o cliente": "fim", "previsao de entrega para o cliente": "entrega" };
async function cdLerGerencial(buffer, nomeArq){
  const p = await abrirPasta(buffer);
  const cel = await p.celulas("OPR");
  if (cel == null) throw new Error("o arquivo não tem a aba OPR (onde ficam os dados gerais da obra). Não parece um gerencial.");
  const g = grade(cel), r = { arquivo: nomeArq, nome: null, achou: {} };
  const rot = s => cdNorm(s).replace(/\s+/g, " ").trim();
  for (let i = 0; i < g.length; i++) {
    const lin = g[i];
    for (let j = 0; j < lin.length; j++) {
      const v = lin[j]; if (typeof v !== "string") continue;
      const k = rot(v);
      if (k === "projeto" && !r.nome) { const baixo = (g[i + 1] || []).find(x => typeof x === "string" && x.trim()); if (baixo) r.nome = baixo.trim(); }
      if (!r.nome && /^dados gerais - /.test(k)) r.nome = v.replace(/^\s*dados gerais\s*-\s*/i, "").trim();
      const campo = ROTULOS_OPR[k];
      if (campo && !(campo in r.achou)) { const valor = lin.slice(j + 1).find(x => !cdVazio(x)); r.achou[campo] = valor == null ? null : valor; }
    }
  }
  if (!r.nome) throw new Error("não achei o nome da obra na aba OPR");
  const a = r.achou, dados = {};
  if (typeof a.cidadeUf === "string" && a.cidadeUf.trim()) {
    const partes = a.cidadeUf.split("/").map(x => x.trim());
    const uf = partes.length > 1 ? partes[partes.length - 1].toUpperCase().replace(/[^A-Z]/g, "") : "";
    dados.cidade = cdTitulo(partes.slice(0, partes.length > 1 ? -1 : 1).join("/"));
    if (ESTADOS[uf]) dados.uf = uf;
  }
  const n = { area: cdNumero(a.area), padrao: cdNumero(a.padrao), lotes: cdNumero(a.lotes) };
  for (const k in n) if (n[k] != null) dados[k] = n[k];
  const fim = cdData(a.fim); if (fim) dados.fim = fim;
  r.dados = dados; r.entrega = cdData(a.entrega);
  return r;
}
// o nome da obra no gerencial → a chave do cadastro (a coluna Obra), sem diferença de acento ou maiúscula
function cdObraDoCadastro(nome){ const k = cdNorm(nome); return CD.obras.find(o => cdNorm(o.obra) === k) || null; }

/* =====================================================================
   2) O CADASTRO: ler as 3 abas, montar uma ficha por obra, gravar de volta
   ===================================================================== */
const cdChaveAba = aba => aba === CRI ? "Empreendimento" : "Obra";
function cdFicha(tabs, obra){
  const f = { obra, existe: {} }, k = cdNorm(obra);
  for (const aba of [LOC, VA, CRI]) {
    const t = tabs[aba], ic = cdColuna(t, cdChaveAba(aba));
    const i = t.rows.findIndex(r => !cdVazio(r[ic]) && cdNorm(r[ic]) === k); f.existe[aba] = i >= 0;
  }
  for (const c of CAMPOS) {
    const [aba, col] = c.ab[0], t = tabs[aba], ic = cdColuna(t, cdChaveAba(aba)), ia = cdColuna(t, col);
    const row = t.rows.find(r => !cdVazio(r[ic]) && cdNorm(r[ic]) === k);
    let v = row && ia >= 0 ? row[ia] : null;
    if (cdVazio(v) || v === "-") v = null;
    if (c.t === "num") v = v != null && Number(cdNumero(v)) >= 1e29 ? null : cdNumero(v);
    else if (c.t === "data") v = cdData(v);
    else if (c.t === "uf") v = v == null ? null : (ESTADOS[String(v).toUpperCase()] ? String(v).toUpperCase() : UF_DO_ESTADO[cdNorm(v)] || null);
    else v = v == null ? null : String(v);
    f[c.k] = v;
  }
  return f;
}
function cdListaObras(tabs){
  const nomes = [], vistos = new Set();
  for (const [aba, col] of [[LOC, "Obra"], [VA, "Obra"], [CRI, "Empreendimento"]]) {
    const t = tabs[aba], ic = cdColuna(t, col);
    for (const r of t.rows) { const o = r[ic]; if (!cdVazio(o) && !vistos.has(cdNorm(o))) { vistos.add(cdNorm(o)); nomes.push(String(o).trim()); } }
  }
  return nomes.map(o => cdFicha(tabs, o)).sort((a, b) => a.obra.localeCompare(b.obra, "pt-BR"));
}
// campos que faltam para a obra entrar na base sem aviso
const cdFalta = f => MINIMO.filter(k => f[k] == null || f[k] === "").map(k => CAMPOS.find(c => c.k === k).rot);

/* grava os valores do formulário nas linhas das 3 abas (acha a linha da obra ou cria) */
function cdAplicar(tabs, obra, valores, so){
  const k = cdNorm(obra), mudou = new Set(), contagem = [];
  const linha = aba => {
    const t = tabs[aba], ic = cdColuna(t, cdChaveAba(aba));
    let r = t.rows.find(x => !cdVazio(x[ic]) && cdNorm(x[ic]) === k);
    if (!r) { r = new Array(t.cols.length).fill(null); r[ic] = obra; t.rows.push(r); mudou.add(aba); contagem.push("linha nova em " + aba); }
    return r;
  };
  for (const c of CAMPOS) {
    if (so && !so.has(c.k)) continue;
    const v = valores[c.k];
    for (const [aba, col] of c.ab) {
      if (aba === CRI && c.k !== "fim" && cdVazio(v) && !tabs[CRI].rows.some(x => cdNorm(x[cdColuna(tabs[CRI], "Empreendimento")]) === k)) continue;   // sem linha no CRI e sem valor: não cria só por isso
      const t = tabs[aba], ia = cdColuna(t, col); if (ia < 0) continue;
      const r = linha(aba);
      const novo = c.t === "uf" ? (v ? ESTADOS[v] : null) : (v === "" ? null : v);
      const velho = r[ia];
      const igual = (cdVazio(velho) && cdVazio(novo)) || (velho === "-" && cdVazio(novo)) || (!cdVazio(velho) && !cdVazio(novo) && (ehNum(velho) && ehNum(novo) ? numDe(velho) === numDe(novo) : String(velho) === String(novo)));
      if (igual) continue;
      r[ia] = c.t === "data" && novo ? new D(numDe(novo)) : novo; mudou.add(aba);
    }
  }
  return mudou;
}

/* escrever as 3 abas de volta no .xlsx. Só as células que mudaram são trocadas (e as linhas novas acrescentadas no fim):
   as outras células do arquivo ficam exatamente como estavam, com os estilos delas. orig = cópia das abas como foram lidas. */
const cdIgualCel = (a, b) => (cdVazio(a) && cdVazio(b)) || (!cdVazio(a) && !cdVazio(b) && (ehNum(a) && ehNum(b) ? numDe(a) === numDe(b) : String(a) === String(b)));
const cdTipoCel = v => v instanceof D ? "d" : typeof v === "number" ? "n" : "t";
async function cdEscreverXlsx(bufferOriginal, tabs, abasMudadas, orig){
  const zip = await abrirZip(bufferOriginal), td = new TextDecoder("utf-8"), te = new TextEncoder();
  const wb = await zip.texto("xl/workbook.xml"), rels = await zip.texto("xl/_rels/workbook.xml.rels");
  const alvo = {}; for (const m of rels.matchAll(/<Relationship\b[^>]*>/g)) alvo[atrib(m[0], "Id")] = atrib(m[0], "Target");
  const partes = new Map(); for (const n of zip.nomes) partes.set(n, await zip.bytes(n));
  let wbNovo = wb;
  for (const m of wb.matchAll(/<sheet\b[^>]*\/>/g)) {
    const nome = desescXml(atrib(m[0], "name") || ""); if (!abasMudadas.has(nome)) continue;
    const parte = resolverAlvo("xl", alvo[atrib(m[0], "r:id")]), t = tabs[nome], o = orig[nome];
    let xml = td.decode(partes.get(parte));
    const ini = xml.indexOf("<sheetData"), fimTag = xml.indexOf("</sheetData>") + "</sheetData>".length;
    const corpo = xml.slice(xml.indexOf(">", ini) + 1, xml.indexOf("</sheetData>"));
    // linhas e células como estão
    const linhas = new Map();
    for (const mrow of corpo.matchAll(/<row\b[^>]*?(?:\/>|>[\s\S]*?<\/row>)/g)) {
      const txt = mrow[0], cab = txt.slice(0, txt.indexOf(">") + 1), mr = /\br="(\d+)"/.exec(cab); if (!mr) continue;
      const cels = new Map();
      for (const mc of txt.matchAll(/<c\b[^>]*?(?:\/>|>[\s\S]*?<\/c>)/g)) { const cr = RE_REF_CEL.exec(atrib(mc[0], "r") || ""); if (cr) cels.set(colNum(cr[1]), mc[0]); }
      linhas.set(+mr[1], { atr: cab.slice(4).replace(/>$/, "").replace(/\/$/, "").replace(/\s*\b(r|spans)="[^"]*"/g, "").trim(), cels });
    }
    const estCel = x => { const ab = x.slice(0, x.indexOf(">")); return atrib(ab, "s") || ""; };
    // estilo por coluna e tipo de valor (o da última linha com esse tipo); datas sem estilo na coluna usam o de qualquer coluna de data da aba
    const est = {}, estData = { v: "" };
    o.rows.forEach((r, i) => { const l = linhas.get(i + 2); if (l) r.forEach((v, j) => { const x = l.cels.get(j + 1); if (x && !cdVazio(v)) { (est[j] = est[j] || {})[cdTipoCel(v)] = estCel(x); if (v instanceof D) estData.v = estCel(x); } }); });
    const letras = t.cols.map((_, j) => colLetras(j + 1));
    t.rows.forEach((r, i) => {
      const num = i + 2, orow = i < o.rows.length ? o.rows[i] : null;
      let l = linhas.get(num); if (!l) { l = { atr: "", cels: new Map() }; linhas.set(num, l); }
      r.slice(0, t.cols.length).forEach((v, j) => {
        if (orow && cdIgualCel(v, orow[j])) return;                               // não mudou: a célula fica como está
        const antigo = l.cels.get(j + 1);
        if (cdVazio(v)) { l.cels.delete(j + 1); return; }
        const estilo = antigo ? estCel(antigo) : ((est[j] || {})[cdTipoCel(v)] || (v instanceof D ? estData.v : ""));
        const x = celulaXml(letras[j] + num, v, estilo); if (x) l.cels.set(j + 1, x);
      });
    });
    const saida = []; let ultLin = 1, ultCol = t.cols.length;
    for (const num of Array.from(linhas.keys()).sort((x, y) => x - y)) {
      const l = linhas.get(num), cs = Array.from(l.cels.keys()).sort((x, y) => x - y);
      if (cs.length) ultCol = Math.max(ultCol, cs[cs.length - 1]); ultLin = Math.max(ultLin, num);
      saida.push('<row r="' + num + '"' + (l.atr ? " " + l.atr : "") + ">" + cs.map(c => l.cels.get(c)).join("") + "</row>");
    }
    const ult = colLetras(ultCol) + ultLin, filtro = "A1:" + colLetras(t.cols.length) + (t.rows.length + 1);
    xml = xml.slice(0, ini) + "<sheetData>" + saida.join("") + "</sheetData>" + xml.slice(fimTag);
    xml = xml.replace(/<dimension ref="[^"]*"\/>/, '<dimension ref="A1:' + ult + '"/>').replace(/<autoFilter ref="[^"]*"/, '<autoFilter ref="' + filtro + '"');
    partes.set(parte, te.encode(xml));
    const nomeEsc = nome.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    wbNovo = wbNovo.replace(new RegExp("('?" + nomeEsc + "'?!\\$A\\$1:\\$)([A-Z]+)(\\$)\\d+"), (x, a, col, b) => a + col + b + (t.rows.length + 1));
  }
  partes.set("xl/workbook.xml", te.encode(wbNovo));
  return montarZip(Array.from(partes));
}

/* =====================================================================
   3) ONDE LER E ONDE GRAVAR (cópia de teste ou o cadastro de verdade)
   ===================================================================== */
async function cdPastas(){
  if (CD.pasta) return CD.pasta;
  const p = { dirCad: S.h.dash, dirComum: null, teste: MODO_TESTE, aviso: "" };
  let comumReal = null;
  if (S.h.equipe) { try { comumReal = await subpasta(S.h.equipe, CAMINHO_COMUM); } catch (e) {} }
  if (MODO_TESTE) {
    const base = await S.h.banco.getDirectoryHandle(PASTA_TESTE, { create: true });
    p.dirCad = base;
    if (!(await lerArquivo(base, NOME_CADASTRO))) { const real = await lerArquivo(S.h.dash, NOME_CADASTRO); if (!real) throw new Error("o " + NOME_CADASTRO + " não foi encontrado em " + NOME_DASH); await gravarArquivo(base, NOME_CADASTRO, real); }
    const c = await base.getDirectoryHandle("_Comum", { create: true });
    if (comumReal) { for (const n of [ARQ_OBRA, ARQ_FICHA]) if (!(await lerArquivo(c, n))) { const real = await lerArquivo(comumReal, n); if (real) await gravarArquivo(c, n, real); } p.dirComum = c; }
    else p.aviso = "A pasta da equipe não está liberada para a Governança: nesta sessão só a planilha será gravada.";
  } else p.dirComum = comumReal;
  if (!p.dirComum && !p.aviso) p.aviso = "Não achei a pasta _Comum (Governança): só a planilha será gravada.";
  return CD.pasta = p;
}
async function cdLerJson(dir, nome){ const f = await lerArquivo(dir, nome); return f ? JSON.parse((await f.text()).replace(/^﻿/, "")) : []; }
const cdGravarJson = (dir, nome, dados) => gravarArquivo(dir, nome, new Blob([JSON.stringify(dados, null, 1)], { type: "application/json" }));

async function cdCarregar(){
  const p = await cdPastas();
  const f = await lerArquivo(p.dirCad, NOME_CADASTRO);
  CD.tabs = await lerCadastro(await f.arrayBuffer());
  CD.obras = cdListaObras(CD.tabs);
  CD.tabsOrig = {}; for (const a in CD.tabs) CD.tabsOrig[a] = new T(CD.tabs[a].cols, CD.tabs[a].rows.map(r => r.slice()));
  CD.bufferCad = await f.arrayBuffer();
  CD.gov = p.dirComum ? await cdLerJson(p.dirComum, ARQ_OBRA).catch(() => []) : [];
}

/* =====================================================================
   4) GRAVAR: planilha + Governança (juntas)
   ===================================================================== */
const hojeIso = () => { const d = new Date(); return d.getFullYear() + "-" + z2(d.getMonth() + 1) + "-" + z2(d.getDate()); };
const GOV_NUM = new Set(["lotes", "area_total", "latitude", "longitude"]);
async function cdGravarGovernanca(p, f, valores, pendentes){
  if (!p.dirComum) return "Governança não gravada: " + p.aviso;
  const obras = await cdLerJson(p.dirComum, ARQ_OBRA), ficha = await cdLerJson(p.dirComum, ARQ_FICHA), hoje = hojeIso(), quem = "Cadastro de Obras (módulo Cadastro" + (MODO_TESTE ? ", TESTE" : "") + ")";
  const kObra = cdNorm(f.obra), kNome = cdNorm(valores.nome || "");
  let o = obras.find(x => cdNorm(x.nome_curto || "") === kObra) || (kNome && obras.find(x => cdNorm(x.nome || "") === kNome));
  let nova = false;
  if (!o) { nova = true; o = { id: obras.reduce((m, x) => Math.max(m, x.id), 0) + 1, nome: valores.nome || f.obra, nome_curto: f.obra, sigla: null, municipio: null, uf: null, latitude: null, longitude: null, lotes: null, ativa: true, situacao: null, observacao: null, criado_em: hoje }; obras.push(o); }
  if (valores.nome && (nova || (CD.orig && CD.orig.nome && valores.nome !== CD.orig.nome))) o.nome = valores.nome;   // o nome oficial da Governança só muda quando a pessoa mudou
  if (valores.cidade) o.municipio = valores.cidade;
  if (valores.uf) o.uf = valores.uf;
  if (valores.lotes != null) o.lotes = valores.lotes;
  if (valores.lat != null && !pendentes.has("lat")) o.latitude = valores.lat;
  if (valores.lon != null && !pendentes.has("lon")) o.longitude = valores.lon;
  o.alterado_em = hoje; o.alterado_por = quem;
  let n = 0, aConferir = 0;
  for (const c of CAMPOS) {
    if (!c.gov) continue;
    const v = valores[c.k]; if (cdVazio(v)) continue;
    const pend = pendentes.has(c.k), val = GOV_NUM.has(c.gov) ? cdNumero(v) : String(v);
    let linha = ficha.find(x => x.obra_id === o.id && x.campo === c.gov);
    if (!linha) { linha = { id: ficha.reduce((m, x) => Math.max(m, x.id), 0) + 1, obra_id: o.id, campo: c.gov, valor: null, fonte: null, situacao: "ok", valor_outro: null, fonte_outro: null, criado_em: hoje }; ficha.push(linha); }
    if (String(linha.valor) === String(val) && linha.situacao === (pend ? "a conferir" : "ok")) continue;
    linha.valor = val; linha.fonte = c.origem === "ger" ? "Gerencial › OPR (" + (f.arquivoGer || "") + ")" : c.origem === "mapa" && pend ? "Mapa (OpenStreetMap), sugerido: confirmar" : FONTE_CAD;
    linha.situacao = pend ? "a conferir" : "ok"; linha.alterado_em = hoje; linha.alterado_por = quem; n++; if (pend) aConferir++;
  }
  // versão anterior guardada em _anteriores (como a tela Obras da Governança faz) antes de gravar por cima
  const ant = await p.dirComum.getDirectoryHandle("_anteriores", { create: true }), d = new Date(), marca = hoje + "_" + z2(d.getHours()) + z2(d.getMinutes()) + z2(d.getSeconds());
  for (const [arq, dados] of [[ARQ_OBRA, null], [ARQ_FICHA, null]]) { const atual = await lerArquivo(p.dirComum, arq); if (atual) await gravarArquivo(ant, arq.replace(/\.json$/, "") + "_" + marca + ".json", atual); }
  await cdGravarJson(p.dirComum, ARQ_OBRA, obras); await cdGravarJson(p.dirComum, ARQ_FICHA, ficha);
  // Registro de edições da Governança (só fora do teste)
  if (!p.teste && window.UCAcesso && UCAcesso.registrar) { try { await UCAcesso.registrar("planejamento_controle", "base_dashboard", "Salvou", "Cadastro de Obras", (nova ? "Obra nova: " : "Obra alterada: ") + f.obra + " (" + n + " campos da ficha)"); } catch (e) {} }
  return "Governança: obra " + (nova ? "nova (nº " + o.id + ")" : "nº " + o.id + " atualizada") + ", " + n + " campo(s) da ficha" + (aConferir ? " (" + aConferir + " marcado(s) “a conferir”)" : "") + ".";
}
async function cdSalvar(){
  const f = CD.form, v = cdLerFormulario(); f.obra = $("cd_obra").value.trim();
  if (!f.obra) return mensagem("aviso", "Falta o nome da obra (como está no gerencial).");
  const pend = new Set(Array.from(CD.pend).filter(k => !cdVazio(v[k])));
  // sugestões do mapa ainda não confirmadas não entram na planilha (só na Governança, como "a conferir")
  const so = new Set(CAMPOS.map(c => c.k).filter(k => !pend.has(k)));
  const antes = CD.tabs[LOC].rows.length + "|" + CD.tabs[VA].rows.length + "|" + CD.tabs[CRI].rows.length;
  const nova = !CD.obras.some(o => cdNorm(o.obra) === cdNorm(f.obra));
  const mudou = cdAplicar(CD.tabs, f.obra, v, so), depois = CD.tabs[LOC].rows.length + "|" + CD.tabs[VA].rows.length + "|" + CD.tabs[CRI].rows.length;
  if (!mudou.size && !nova) { mensagem("aviso", "Nada mudou nesta obra: não há o que gravar."); return; }
  const faltam = MINIMO.filter(k => cdVazio(v[k])).map(k => CAMPOS.find(c => c.k === k).rot);
  carregando(true, "Gravando o cadastro…");
  try {
    const p = await cdPastas();
    const blob = await cdEscreverXlsx(CD.bufferCad, CD.tabs, mudou, CD.tabsOrig);
    // cópia de segurança do cadastro anterior (só quando grava no de verdade)
    if (!p.teste) { const pc = await S.h.banco.getDirectoryHandle(PASTA_COPIAS, { create: true }); await gravarArquivo(pc, "Cadastro de Obras " + carimbo() + ".xlsx", new Blob([CD.bufferCad])); }
    await gravarArquivo(p.dirCad, NOME_CADASTRO, blob);
    const g = await cdGravarGovernanca(p, Object.assign({ arquivoGer: CD.ger && CD.ger.arquivo }, f), v, pend);
    await cdCarregar();
    CD.pend = new Set(); CD.sel = f.obra; CD.ger = CD.ger && cdNorm(CD.ger.nome) === cdNorm(f.obra) ? CD.ger : null;
    cdDesenharLista(); cdAbrirObra(f.obra);
    janela("Cadastro gravado", "<div class=\"caixa-ok\"><b>" + esc(f.obra) + "</b> " + (nova ? "entrou no cadastro" : "foi atualizada") + ". Na próxima atualização da base ela já vem com estes dados.</div>" +
      "<p>Planilha: " + esc(Array.from(mudou).join(", ")) + " (" + esc(antes === depois ? "linha existente alterada" : "linha nova acrescentada") + ").</p><p>" + esc(g) + "</p>" +
      (pend.size ? "<p class=\"muted\">Ficaram para confirmar (não foram para a planilha): " + esc(Array.from(pend).map(k => CAMPOS.find(c => c.k === k).rot).join(", ")) + ".</p>" : "") +
      (faltam.length ? "<p class=\"muted\">Ainda falta: " + esc(faltam.join(", ")) + ".</p>" : "") +
      "<p>Salvei em:</p><div class=\"cam\">" + esc((p.teste ? PASTA_TESTE + " › " : "Dashboard Gestão de Obras › ") + NOME_CADASTRO) + "</div>" +
      (p.teste ? "<p class=\"muted\">É a cópia de teste: o Cadastro de Obras real não foi alterado.</p>" : ""), [{ t: "Fechar", forte: true }]);
  } catch (e) { mensagem("erro", "Não foi possível gravar: " + e.message); await cdCarregar().catch(() => {}); cdDesenharLista(); }
  carregando(false);
}

/* =====================================================================
   5) O MAPA: sugere cidade-centro, CEP e endereço (a pessoa confirma)
   ===================================================================== */
async function cdSugerirMapa(){
  const cidade = $("cd_cidade").value.trim(), uf = $("cd_uf").value;
  if (!cidade || !uf) return mensagem("aviso", "Preencha a cidade e o estado antes de pedir a sugestão do mapa.");
  const b = $("cdMapa"); b.disabled = true; b.textContent = "Consultando o mapa…";
  try {
    // só o nome da cidade e do estado saem desta máquina (nada do nome da obra nem de valores)
    const url = "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&addressdetails=1&accept-language=pt-BR&countrycodes=br&city=" + encodeURIComponent(cidade) + "&state=" + encodeURIComponent(ESTADOS[uf]);
    const r = await fetch(url, { headers: { Accept: "application/json" } });
    if (!r.ok) throw new Error("o serviço de mapas respondeu " + r.status);
    const j = await r.json();
    if (!j.length) throw new Error("o mapa não achou “" + cidade + " - " + uf + "”");
    const a = j[0], ad = a.address || {};
    const sug = { lat: Number(Number(a.lat).toFixed(6)), lon: Number(Number(a.lon).toFixed(6)), cep: ad.postcode || "" };
    let n = 0;
    for (const [k, id, val] of [["lat", "cd_lat", sug.lat], ["lon", "cd_lon", sug.lon], ["cep", "cd_cep", sug.cep]]) {
      const el = $(id); if (!val || el.value.trim()) continue;          // não escreve por cima do que já está preenchido
      el.value = val; CD.pend.add(k); n++; cdMarcarPend();
    }
    mensagem(n ? "ok" : "aviso", n ? "O mapa sugeriu " + n + " campo(s) (centro da cidade). Confira no mapa e confirme; o endereço você digita." : "Os campos de localização já estavam preenchidos: nada foi trocado.");
    $("cdVerMapa").href = "https://www.openstreetmap.org/?mlat=" + sug.lat + "&mlon=" + sug.lon + "#map=14/" + sug.lat + "/" + sug.lon; $("cdVerMapa").hidden = false;
  } catch (e) { mensagem("erro", "Não consegui consultar o mapa: " + e.message + ". Preencha à mão."); }
  b.disabled = false; b.textContent = "Sugerir pelo mapa";
}
function cdMarcarPend(){
  for (const c of CAMPOS.filter(x => x.origem === "mapa")) { const el = $("cd_" + c.k); if (el) el.parentElement.classList.toggle("cd-pend", CD.pend.has(c.k)); }
  const n = Array.from(CD.pend).filter(k => !cdVazio($("cd_" + k).value)).length;
  $("cdConfirmarBox").hidden = !n; $("cdConfirmarTxt").textContent = n + " campo(s) sugerido(s) pelo mapa, ainda sem confirmar";
}

/* =====================================================================
   6) TELA
   ===================================================================== */
function cdCampoHtml(c){
  const id = "cd_" + c.k, ph = c.dica ? ' placeholder="' + esc(c.dica) + '"' : "";
  let ent;
  if (c.t === "sel") ent = '<select id="' + id + '"><option value=""></option>' + c.ops.map(o => '<option>' + esc(o) + "</option>").join("") + "</select>";
  else if (c.t === "uf") ent = '<select id="' + id + '"><option value=""></option>' + Object.keys(ESTADOS).map(u => '<option value="' + u + '">' + u + " · " + esc(ESTADOS[u]) + "</option>").join("") + "</select>";
  else if (c.t === "longo") ent = '<textarea id="' + id + '" rows="4"></textarea>';
  else if (c.t === "data") ent = '<input id="' + id + '" type="date">';
  else ent = '<input id="' + id + '" type="' + (c.t === "num" ? "text" : "text") + '" inputmode="' + (c.t === "num" ? "decimal" : "text") + '"' + ph + ">";
  const sel = { ger: '<i class="cd-tag cd-tag--g" title="Preenchido pelo gerencial">do gerencial</i>', mapa: '<i class="cd-tag cd-tag--m" title="Sugerido pelo mapa: confirme">mapa</i>', manual: "" }[c.origem];
  return '<label class="cd-c' + (c.largo ? " cd-c--l" : "") + '">' + esc(c.rot) + " " + sel + ent + '<small class="cd-dif" id="dif_' + c.k + '"></small></label>';
}
function cdMontarFormulario(){
  let h = "";
  for (const g of GRUPOS) {
    const campos = CAMPOS.filter(c => c.grupo === g), opc = /opcional/.test(g);
    const miolo = '<div class="cd-grade">' + campos.map(cdCampoHtml).join("") + "</div>" +
      (/Localização/.test(g) ? '<div class="cd-mapa"><button class="bt" id="cdMapa" type="button">Sugerir pelo mapa</button><a id="cdVerMapa" class="link" target="_blank" rel="noopener" hidden>ver no mapa ↗</a>' +
        '<span class="muted">O mapa só recebe a cidade e o estado e devolve o centro da cidade (e o CEP, quando ele tem). O endereço e o ponto exato do loteamento você ajusta.</span>' +
        '<label id="cdConfirmarBox" class="cd-conf" hidden><input type="checkbox" id="cdConfirmar"> <b>Confirmo estes dados</b> <span id="cdConfirmarTxt"></span></label></div>' : "");
    h += opc || /Links|Ligações/.test(g) ? '<details class="cd-sec"><summary>' + esc(g) + "</summary>" + miolo + "</details>" : '<section class="cd-sec"><h4>' + esc(g) + "</h4>" + miolo + "</section>";
  }
  $("cdForm").innerHTML = '<div class="cd-chave"><label class="cd-c cd-c--l">Nome da obra como está no gerencial (é a chave do cadastro)<input id="cd_obra" type="text" placeholder="Ex.: Buona Vita"></label></div>' + h;
  $("cdMapa").onclick = cdSugerirMapa;
  $("cdConfirmar").onchange = () => { if ($("cdConfirmar").checked) { CD.pend.clear(); cdMarcarPend(); } };
  for (const c of CAMPOS.filter(x => x.origem === "mapa")) $("cd_" + c.k).addEventListener("input", () => { if (CD.pend.has(c.k)) { CD.pend.delete(c.k); cdMarcarPend(); } });
}
function cdPreencher(f){
  $("cd_obra").value = f.obra || ""; $("cd_obra").disabled = !!f.existe && !!(f.existe[LOC] || f.existe[VA] || f.existe[CRI]);
  for (const c of CAMPOS) {
    const el = $("cd_" + c.k), v = f[c.k];
    el.value = v == null ? "" : c.t === "data" ? cdIso(v) : c.t === "num" ? cdFmtNum(v) : v;
    $("dif_" + c.k).innerHTML = "";
  }
  CD.pend = new Set(f.pend || []); cdMarcarPend();
}
function cdLerFormulario(){
  const v = {};
  for (const c of CAMPOS) {
    const raw = $("cd_" + c.k).value.trim();
    v[c.k] = raw === "" ? null : c.t === "num" ? cdNumero(raw) : c.t === "data" ? cdData(raw) : raw;
  }
  return v;
}
function cdDesenharLista(){
  const q = cdNorm($("cdBusca").value || ""), el = $("cdLista");
  const itens = CD.obras.filter(o => !q || cdNorm(o.obra + " " + (o.nome || "")).includes(q));
  el.innerHTML = itens.map(o => { const falta = cdFalta(o).length; return '<button class="cd-item' + (CD.sel === o.obra ? " on" : "") + '" data-o="' + esc(o.obra) + '"><b>' + esc(o.obra) + "</b><span>" + esc((o.cidade || "—") + (o.uf ? " · " + o.uf : "")) + "</span>" +
    (falta ? '<em title="Falta: ' + esc(cdFalta(o).join(", ")) + '">' + falta + " a preencher</em>" : "") + "</button>"; }).join("") || '<div class="muted" style="padding:10px">Nenhuma obra encontrada.</div>';
  el.querySelectorAll("[data-o]").forEach(b => b.onclick = () => cdAbrirObra(b.dataset.o));
  $("cdTotal").textContent = CD.obras.length + " obras no cadastro";
}
function cdAbrirObra(nome, gerencial){
  const f = cdFicha(CD.tabs, nome); f.arquivoGer = null;
  CD.sel = nome; CD.form = f; CD.orig = Object.assign({}, f);
  $("cdVazio").hidden = true; $("cdForm").hidden = false; $("cdRodape").hidden = false;
  $("cdTitulo").textContent = nome; $("cdSub").textContent = "Obra já cadastrada: altere o que precisar e grave.";
  cdPreencher(f); if (gerencial) cdUsarGerencial(gerencial, true);
  cdDesenharLista();
}
function cdNovaObra(gerencial){
  const f = { obra: gerencial ? gerencial.nome : "", existe: {} }; for (const c of CAMPOS) f[c.k] = null;
  CD.sel = null; CD.form = f; CD.orig = Object.assign({}, f);
  $("cdVazio").hidden = true; $("cdForm").hidden = false; $("cdRodape").hidden = false;
  $("cdTitulo").textContent = gerencial ? gerencial.nome : "Obra nova"; $("cdSub").textContent = "Obra nova: o que vem do gerencial já está preenchido; complete o que faltar.";
  cdPreencher(f); $("cd_obra").disabled = false;
  if (gerencial) {
    f.obra = gerencial.nome; $("cd_nome").value = gerencial.nome; cdUsarGerencial(gerencial, false);
    const gv = (CD.gov || []).find(x => cdNorm(x.nome_curto || "") === cdNorm(gerencial.nome));
    if (gv) {      // a obra já existe na Governança: traz o nome oficial e as coordenadas de lá
      $("cd_nome").value = gv.nome || gerencial.nome; if (gv.latitude != null) $("cd_lat").value = gv.latitude; if (gv.longitude != null) $("cd_lon").value = gv.longitude;
      $("cdGerInfo").innerHTML += "<br>Esta obra já existe na Governança (nº " + gv.id + "): o nome oficial e as coordenadas vieram de lá.";
      CD.orig.nome = $("cd_nome").value;
    }
  }
  cdDesenharLista();
}
// põe no formulário o que o gerencial trouxe; em obra que já existe só marca o que está diferente (a pessoa escolhe)
function cdUsarGerencial(g, existente){
  CD.ger = g; CD.form.arquivoGer = g.arquivo;
  let n = 0;
  for (const c of CAMPOS.filter(x => x.origem === "ger")) {
    const novo = g.dados[c.k]; if (novo == null) continue;
    const el = $("cd_" + c.k), atual = $("cd_" + c.k).value.trim(), novoTxt = c.t === "data" ? cdIso(novo) : c.t === "num" ? cdFmtNum(novo) : String(novo);
    if (!existente || atual === "") { el.value = novoTxt; el.parentElement.classList.add("cd-novo"); n++; }
    else if (cdNorm(atual) !== cdNorm(novoTxt) && Number(atual.replace(",", ".")) !== Number(novoTxt)) {
      const dif = $("dif_" + c.k); dif.innerHTML = 'O gerencial diz <b>' + esc(c.t === "data" ? fmtData(novo) : novoTxt) + '</b>. <button type="button" class="link" data-usar="' + c.k + '">usar este</button>';
      dif.querySelector("[data-usar]").onclick = () => { el.value = novoTxt; dif.innerHTML = ""; el.parentElement.classList.add("cd-novo"); };
      n++;
    }
  }
  const prev = g.entrega ? " · previsão de entrega para o cliente no gerencial: " + fmtData(g.entrega) : "";
  $("cdGerInfo").hidden = false; $("cdGerInfo").innerHTML = "Lido do gerencial <b>" + esc(g.arquivo) + "</b>: " + n + " dado(s) " + (existente ? "para conferir" : "preenchido(s)") + prev;
}

/* ---------- gerenciais: arrastar/escolher um arquivo ou procurar obras novas na pasta ---------- */
async function cdTratarArquivo(file){
  try {
    carregando(true, "Lendo o gerencial " + file.name + "…");
    const g = await cdLerGerencial(await file.arrayBuffer(), file.name);
    const ja = cdObraDoCadastro(g.nome);
    if (ja) cdAbrirObra(ja.obra, g); else cdNovaObra(g);
  } catch (e) { mensagem("erro", "Não consegui ler " + file.name + ": " + e.message); }
  carregando(false);
}
const cdNomeNoArquivo = n => cdNorm(n.replace(/^\d{6}\s*-\s*/, "").replace(/gerencial/i, "").replace(/\(BI\)/i, "").replace(/\.xlsx?$/i, "")).trim();
async function cdProcurarNovas(){
  if (!S.h.dash) return mensagem("aviso", "A pasta da equipe ainda não está conectada.");
  $("cdNovasBtn").disabled = true; const bar = $("cdNovasTxt"); bar.textContent = "Procurando os gerenciais…";
  try {
    const ger = await S.h.dash.getDirectoryHandle("Gerenciais"), arqs = [];
    const andar = async d => { for await (const e of d.values()) { if (e.kind === "directory") await andar(e); else if (/^\d{6}\s*-\s*GERENCIAL.*\.xlsx$/i.test(e.name) && !/^~\$/.test(e.name)) arqs.push(e); } };
    await andar(ger);
    // o primeiro gerencial de cada obra (menor mês no nome do arquivo)
    const grupos = new Map();
    for (const e of arqs) { const k = cdNomeNoArquivo(e.name), m = e.name.slice(0, 6); if (!grupos.has(k) || m < grupos.get(k).name.slice(0, 6)) grupos.set(k, e); }
    const jaTem = nome => CD.obras.some(o => { const a = cdNorm(o.obra + " " + (o.nome || "")); return a.includes(nome) || nome.includes(cdNorm(o.obra)); });
    const candidatos = Array.from(grupos).filter(([k]) => !jaTem(k)), novos = [], ja = [];
    let i = 0;
    for (const [k, e] of candidatos) {
      bar.textContent = "Lendo " + (++i) + " de " + candidatos.length + " · " + e.name;
      try {
        const f = await e.getFile(), c = f.lastModified + "|" + f.size + "|" + f.name;
        let g = CD.lidos.get(c); if (!g) { g = await cdLerGerencial(await f.arrayBuffer(), f.name); CD.lidos.set(c, g); }
        (cdObraDoCadastro(g.nome) ? ja : novos).push(g);
      } catch (er) { /* arquivo sem OPR: ignora */ }
    }
    CD.novos = novos;
    bar.textContent = "Gerenciais da pasta: " + grupos.size + " obras · " + novos.length + " sem cadastro";
    cdDesenharNovas();
  } catch (e) { bar.textContent = ""; mensagem("erro", "Não consegui procurar na pasta: " + e.message); }
  $("cdNovasBtn").disabled = false;
}
function cdDesenharNovas(){
  const n = CD.novos || [], el = $("cdNovas");
  el.hidden = !n.length;
  el.innerHTML = n.length ? "<h5>Obras nos gerenciais que ainda não estão no cadastro</h5>" + n.map((g, i) => '<button class="cd-item cd-item--nova" data-n="' + i + '"><b>' + esc(g.nome) + "</b><span>" + esc(g.arquivo) + "</span><em>cadastrar</em></button>").join("") : "";
  el.querySelectorAll("[data-n]").forEach(b => b.onclick = () => cdNovaObra(n[+b.dataset.n]));
}

let cdPronto = false;
async function cdAbrir(){
  if (!cdPronto) {
    cdPronto = true;
    cdMontarFormulario();
    $("cdBusca").oninput = cdDesenharLista;
    $("cdNovaBtn").onclick = () => cdNovaObra(null);
    $("cdNovasBtn").onclick = cdProcurarNovas;
    $("cdSalvar").onclick = cdSalvar;
    $("cdCancelar").onclick = () => { $("cdForm").hidden = true; $("cdRodape").hidden = true; $("cdVazio").hidden = false; $("cdTitulo").textContent = "Cadastro de Obras"; $("cdSub").textContent = ""; $("cdGerInfo").hidden = true; CD.sel = null; cdDesenharLista(); };
    $("cdArq").onchange = () => { for (const f of $("cdArq").files) cdTratarArquivo(f); $("cdArq").value = ""; };
    const zona = $("cdZona");
    ["dragenter", "dragover"].forEach(ev => zona.addEventListener(ev, e => { e.preventDefault(); zona.classList.add("on"); }));
    ["dragleave", "drop"].forEach(ev => zona.addEventListener(ev, e => { e.preventDefault(); zona.classList.remove("on"); }));
    zona.addEventListener("drop", e => { const fs = Array.from(e.dataTransfer.files).filter(f => /\.xlsx$/i.test(f.name)); if (!fs.length) return mensagem("aviso", "Solte um gerencial em .xlsx."); cdTratarArquivo(fs[0]); });
    if ($("cdRefazer")) {
      $("cdRefazer").onclick = async () => {
      if (!MODO_TESTE) return;
      if (!confirm("Apagar as mudanças de teste e copiar de novo o Cadastro de Obras e a Governança reais?")) return;
      const base = await S.h.banco.getDirectoryHandle(PASTA_TESTE, { create: true });
      try { await base.removeEntry(NOME_CADASTRO); } catch (e) {} try { await base.removeEntry("_Comum", { recursive: true }); } catch (e) {}
      CD.pasta = null; await cdCarregar(); cdDesenharLista(); mensagem("ok", "Cópia de teste refeita a partir do cadastro real.");
    };
    }
  }
  if (!S.h.dash || !S.h.banco) return mensagem("aviso", "Conecte as pastas da página primeiro.");
  try { carregando(true, "Lendo o cadastro…"); await cdCarregar(); const p = await cdPastas(); $("cdOnde").textContent = (p.teste ? "CÓPIA DE TESTE · " + PASTA_TESTE + " › " : "") + NOME_CADASTRO + (p.dirComum ? " + Governança (_Comum)" : "") + (p.aviso ? " · " + p.aviso : ""); cdDesenharLista(); }
  catch (e) { mensagem("erro", "Não foi possível ler o cadastro: " + e.message); }
  carregando(false);
}

/* liga a aba nova ao seletor de abas da página */
const _goAbaOriginal = goAba;
goAba = function(a){ _goAbaOriginal(a); $("pgCadastro").hidden = a !== "cadastro"; if (a === "cadastro") CD.abrindo = cdAbrir(); };

/* atalho (10/12/2026): o aviso "obras sem cadastro" (cartão e janela do resultado) leva para esta aba e já procura as obras novas */
async function cdIrCadastrar(){ goAba("cadastro"); try { await CD.abrindo; } catch (e) {} if (!$("cdNovasBtn").disabled) cdProcurarNovas(); }
$("kpiSemCad").style.cursor = "pointer"; $("kpiSemCad").title = "Clique para cadastrar as obras sem cadastro";
$("kpiSemCad").onclick = () => { if (S.estado && (S.estado.sem_cadastro || []).length) cdIrCadastrar(); };
