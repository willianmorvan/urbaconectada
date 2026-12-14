/* =====================================================================
   COMUM — usado pela Central, pela Apuração e pelo Gerencial
   1) Leitor rápido de .xlsx: varre o texto da planilha sem montar o XML
      inteiro na memória (5 a 10 vezes mais rápido em arquivos grandes).
   2) Histórico de apuração em JSON (Apuracao_OBRA.json): leve, rápido e
      à prova de "abrir e salvar no Excel". O .xlsx antigo continua sendo lido.
   ===================================================================== */

/* ---------- 1) leitor rápido ---------- */
const ENT_XML = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
function desescXml(s){
  // regra do XML (igual ao leitor antigo): quebra de linha do Windows dentro do texto vira quebra simples
  if (s.indexOf("\r") >= 0) s = s.replace(/\r\n?/g, "\n");
  if (s.indexOf("&") < 0) return s;
  return s.replace(/&(#[xX][0-9a-fA-F]+|#\d+|\w+);/g, (m, e) => {
    if (e[0] === "#") { const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : +e.slice(1); return String.fromCodePoint(n); }
    return ENT_XML[e] != null ? ENT_XML[e] : m;
  });
}
// planilhas com prefixo de namespace (<x:row>) são raras: ficam com o leitor antigo
const xmlComPrefixo = txt => /<[A-Za-z]\w*:(?:sst|si|worksheet|sheetData|row)\b/.test(txt.slice(0, 4000));
// posição da próxima tag exatamente igual a "nome" (não pega <rPr> quando procura <r>)
function proximaTag(txt, nome, de, ate){
  const alvo = "<" + nome, n = alvo.length;
  for (let i = de;;) {
    const a = txt.indexOf(alvo, i);
    if (a < 0 || (ate >= 0 && a >= ate)) return -1;
    const c = txt.charCodeAt(a + n);
    if (c === 62 || c === 32 || c === 47 || c === 9 || c === 10 || c === 13) return a;   // > espaço / tab quebra
    i = a + n;
  }
}
function atributoXml(tag, nome){
  const k = tag.indexOf(" " + nome + '="');
  if (k < 0) return null;
  const ini = k + nome.length + 3;
  return tag.slice(ini, tag.indexOf('"', ini));
}
// texto de <si> / <is>: junta os <t>, menos os de leitura fonética (<rPh>)
function textoRicoXml(x){
  if (x.indexOf("<rPh") >= 0) x = x.replace(/<rPh\b[\s\S]*?<\/rPh>/g, "");
  let out = "";
  for (let i = 0;;) {
    const a = proximaTag(x, "t", i, -1);
    if (a < 0) break;
    const f = x.indexOf(">", a);
    if (x.charCodeAt(f - 1) === 47) { i = f + 1; continue; }          // <t/>
    const b = x.indexOf("</t>", f);
    out += desescXml(x.slice(f + 1, b));
    i = b + 4;
  }
  return out;
}
function lerCompartilhadasRapido(txt){
  const out = [];
  for (let i = 0;;) {
    const a = proximaTag(txt, "si", i, -1);
    if (a < 0) break;
    const f = txt.indexOf(">", a);
    if (txt.charCodeAt(f - 1) === 47) { out.push(""); i = f + 1; continue; }
    const b = txt.indexOf("</si>", f);
    out.push(textoRicoXml(txt.slice(f + 1, b)));
    i = b + 5;
  }
  return out;
}
function colunaDaRef(ref){
  let n = 0;
  for (let k = 0; k < ref.length; k++) { const c = ref.charCodeAt(k); if (c < 65 || c > 90) break; n = n * 26 + (c - 64); }
  return n - 1;
}
/* Varre as células de uma aba. Para cada célula chama
   cel(ri, ci, t, s, v, inl, f, fTipo, fSi): v = texto de <v> (ou null), inl = texto de <is> (ou null),
   f = texto de <f> (null sem fórmula; "" na fórmula compartilhada sem texto). Linha vazia: lin(ri). */
function varrerCelulas(txt, lin, cel){
  const ini = txt.indexOf("<sheetData");
  if (ini < 0) return;
  let fimSD = txt.indexOf("</sheetData>", ini);
  if (fimSD < 0) fimSD = txt.length;
  let seq = 0;
  for (let i = ini;;) {
    const a = proximaTag(txt, "row", i, fimSD);
    if (a < 0) break;
    const ft = txt.indexOf(">", a), tagRow = txt.slice(a, ft + 1);
    const rr = atributoXml(tagRow, "r");
    const ri = rr ? (+rr - 1) : seq; seq = ri + 1;
    lin(ri);
    if (txt.charCodeAt(ft - 1) === 47) { i = ft + 1; continue; }        // <row/>
    const fimRow = txt.indexOf("</row>", ft);
    let p = ft + 1, ci = 0;
    for (;;) {
      const c0 = proximaTag(txt, "c", p, fimRow);
      if (c0 < 0) break;
      const cf = txt.indexOf(">", c0), tagC = txt.slice(c0, cf + 1);
      const ref = atributoXml(tagC, "r"); if (ref) ci = colunaDaRef(ref);
      const t = atributoXml(tagC, "t"), s = atributoXml(tagC, "s");
      let v = null, inl = null, f = null, fTipo = null, fSi = null;
      if (txt.charCodeAt(cf - 1) === 47) p = cf + 1;                    // <c .../>
      else {
        const ce = txt.indexOf("</c>", cf), corpo = txt.slice(cf + 1, ce);
        p = ce + 4;
        const va = proximaTag(corpo, "v", 0, -1);
        if (va >= 0) {
          const vf = corpo.indexOf(">", va);
          if (corpo.charCodeAt(vf - 1) !== 47) v = desescXml(corpo.slice(vf + 1, corpo.indexOf("</v>", vf)));
          else v = "";
        }
        if (t === "inlineStr") { const ia = proximaTag(corpo, "is", 0, -1); inl = ia >= 0 ? textoRicoXml(corpo.slice(ia)) : ""; }
        const fa = proximaTag(corpo, "f", 0, -1);
        if (fa >= 0) {
          const ff = corpo.indexOf(">", fa), tagF = corpo.slice(fa, ff + 1);
          fTipo = atributoXml(tagF, "t"); fSi = atributoXml(tagF, "si");
          f = corpo.charCodeAt(ff - 1) === 47 ? "" : desescXml(corpo.slice(ff + 1, corpo.indexOf("</f>", ff)));
        }
      }
      cel(ri, ci, t, s, v, inl, f, fTipo, fSi);
      ci++;
    }
    i = fimRow + 6;
  }
}

/* ---------- 2) histórico em JSON ---------- */
const FORMATO_HISTORICO = "apuracao-historico-1";
// nome do arquivo do histórico da obra, sem extensão
const baseHistorico = obra => "Apuracao_" + String(obra || "OBRA").trim().replace(/\s+/g, "_").replace(/[\\\/:*?"<>|]/g, "");
/* ---------- achar as pastas sozinha (revisão 27/10/2026) ----------
   O navegador não enxerga o disco: a pessoa escolhe UMA pasta "de cima" (ex.: o OneDrive) e a ferramenta procura lá dentro
   a pasta que tem Categorias, Extrações e Apurações (a Eco_Sistema). Se a pasta mudar de lugar dentro dela, acha de novo. */
const NOME_SUBPASTA = { bases: /^categorias$/i, extracoes: /^extra(ç|c)(õ|o)es$/i, apuracoes: /^apura(ç|c)(õ|o)es$/i, gerenciais: /^gerenciais$/i };
// a pasta ainda existe? (pasta movida ou apagada dá NotFoundError; sem permissão não dá para saber, então conta como existente)
async function pastaExiste(h){
  if (!h) return false;
  try { await h.values().next(); return true; } catch (e) { return e.name !== "NotFoundError"; }
}
// subpastas conhecidas de uma pasta (Categorias, Extrações, Apurações e Gerenciais)
async function subpastasEco(dir){
  const r = {};
  for await (const e of dir.values()) {
    if (e.kind !== "directory") continue;
    for (const q of Object.keys(NOME_SUBPASTA)) if (!r[q] && NOME_SUBPASTA[q].test(e.name)) r[q] = e;
  }
  return r.bases && r.extracoes && r.apuracoes ? r : null;
}
// procura em largura (as pastas mais perto primeiro), até 8 níveis e 6.000 pastas; ignora pastas de sistema e backups
async function acharEcoSistema(raiz, progresso){
  const fila = [[raiz, 0]], pula = /^(\.|~|\$|node_modules$|_backup$|appdata$|backup)/i;
  let olhadas = 0;
  while (fila.length && olhadas < 6000) {
    const [dir, nivel] = fila.shift(); olhadas++;
    if (progresso && olhadas % 50 === 0) progresso(olhadas, dir.name);
    let achou = null;
    try { achou = await subpastasEco(dir); } catch (e) { continue; }
    if (achou) return { eco: dir, pastas: achou, olhadas };
    if (nivel >= 8) continue;
    try { for await (const e of dir.values()) if (e.kind === "directory" && !pula.test(e.name)) fila.push([e, nivel + 1]); } catch (e) {}
  }
  return null;
}
// colunas = rótulos do cabeçalho; linhas = arrays na mesma ordem (número, texto ou data)
// extras (opcional): { notas: { "Ago/26": "texto do analista" } } — notas do mês do Resumo, guardadas junto com a apuração
function montarHistoricoJson(obra, colunas, linhas, extras){
  const isoData = d => d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0");
  const lin = linhas.map(l => colunas.map((_, j) => {
    const v = l[j];
    if (v == null || v === "") return null;
    if (v instanceof Date) return isoData(v);
    return typeof v === "number" ? (isFinite(v) ? v : null) : v;
  }));
  const d = { formato: FORMATO_HISTORICO, obra: obra, salvoEm: new Date().toISOString(), colunas: colunas, linhas: lin };
  const notas = extras && extras.notas ? Object.keys(extras.notas).filter(k => String(extras.notas[k] || "").trim()) : [];
  if (notas.length) { d.notas = {}; notas.forEach(k => d.notas[k] = String(extras.notas[k]).trim()); }
  return JSON.stringify(d);
}
// mesma "forma" do leitor de .xlsx ({ abas, lerAba }) para quem já lê o histórico por ele
function abrirHistoricoJson(texto){
  const d = JSON.parse(texto.charCodeAt(0) === 0xFEFF ? texto.slice(1) : texto);
  if (!d || !Array.isArray(d.colunas) || !Array.isArray(d.linhas)) throw new Error("arquivo JSON não é um histórico de apuração");
  const linhas = [d.colunas.slice()].concat(d.linhas);
  return { abas: [{ nome: "Apuracao", estado: "visible", caminho: "" }], historico: d,
    lerAba: async (aba, comFormulas) => comFormulas ? linhas.map(l => l.map(v => ({ v: v, f: "" }))) : linhas };
}
const ehHistoricoJson = nome => /\.json$/i.test(String(nome || ""));
// abre .json (histórico novo) ou .xlsx (qualquer outro), conforme o nome
async function abrirPlanilhaOuHistorico(arquivo){
  if (ehHistoricoJson(arquivo.name)) return abrirHistoricoJson(await arquivo.text());
  return abrirXlsx(await arquivo.arrayBuffer());
}
// na pasta Apurações, o histórico mais recente da obra entre .json e .xlsx
async function acharHistorico(pasta, obra){
  const base = baseHistorico(obra);
  let melhor = null;
  for (const ext of [".json", ".xlsx"]) {
    try {
      const fh = await pasta.getFileHandle(base + ext), f = await fh.getFile();
      if (!melhor || f.lastModified > melhor.data) melhor = { handle: fh, arquivo: f, nome: f.name, data: f.lastModified };
    } catch (e) {}
  }
  return melhor;
}
const carimboArquivo = () => { const d = new Date(), z = n => String(n).padStart(2, "0"); return d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + "_" + z(d.getHours()) + z(d.getMinutes()); };
// depois de gravar o .json: o .xlsx antigo vira Backup_Apuracao_OBRA_<data>.xlsx (some da pasta de trabalho)
async function aposentarHistoricoXlsx(pasta, obra){
  const base = baseHistorico(obra);
  let fh;
  try { fh = await pasta.getFileHandle(base + ".xlsx"); } catch (e) { return ""; }
  try {
    const bk = "Backup_" + base + "_" + carimboArquivo() + ".xlsx";
    const novo = await pasta.getFileHandle(bk, { create: true }), w = await novo.createWritable();
    await w.write(await fh.getFile()); await w.close();
    await pasta.removeEntry(base + ".xlsx");
    return bk;
  } catch (e) { return ""; }   // aberto no Excel, por exemplo: o .json é mais novo e vale do mesmo jeito
}
