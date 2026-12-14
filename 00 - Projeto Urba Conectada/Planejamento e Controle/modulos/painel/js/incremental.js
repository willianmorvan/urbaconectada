/* Base do Dashboard em até 60 segundos (09/12/2026). PUBLICADO em 09/12/2026: carregado pela index.html depois do gravar.js.
   =====================================================================
   BASE DO DASHBOARD — ATUALIZAÇÃO INCREMENTAL
   Carregado DEPOIS de motor.js e gravar.js: troca algumas funções por versões que reaproveitam o que já foi feito.
   O resultado (linhas e abas da BaseDashboard_v2.xlsx) é o mesmo da atualização completa.

   Onde estava a demora (medido em 09/12/2026, com os 444 gerenciais já guardados no navegador):
     · Gravação da base: ~43 s de 59 s. A cada atualização o modelo (30 MB) era aberto inteiro, as ~510 mil linhas eram
       escritas célula a célula e ~300 MB de XML eram comprimidos de novo, mesmo as abas que não mudaram.
     · Juntar os gerenciais guardados: ~15 s (444 leituras separadas da memória do navegador).
   O que muda aqui:
     1. Modelo preparado uma vez só: as partes fixas da planilha ficam guardadas já comprimidas; só muda se o modelo mudar.
     2. Cada aba da base guarda uma "impressão digital" dos dados. Aba com os mesmos dados = reaproveita a aba já comprimida;
        só as abas que mudaram são escritas de novo.
     3. A memória dos gerenciais é lida de uma vez só; a lista de arquivos é feita uma vez por atualização (e em paralelo);
        as abas de amostra só são relidas quando o arquivo de amostra muda.
     4. Escrita das células com memória dos textos repetidos (mesmo resultado, menos trabalho).
   "Reler tudo" (opcoes.refazer) ignora toda essa memória e faz como antes.
   A memória fica no navegador (IndexedDB "painelBaseGravacao"), separada da que a página publicada usa.
   ===================================================================== */
const VERSAO_INCR = "inc-1 (09/12/2026)";

/* ---------- memória da gravação (banco próprio, para não mexer no da página publicada) ---------- */
const BANCO_GRAV = "painelBaseGravacao";
function abrirBancoGrav(){
  return new Promise((ok, erro) => {
    const r = indexedDB.open(BANCO_GRAV, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore("esqueleto"); r.result.createObjectStore("abas"); r.result.createObjectStore("meta"); };
    r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error);
  });
}
async function gravLer(loja, chave){ try { const b = await abrirBancoGrav(); const v = await idb(b, loja, "readonly", s => s.get(chave)); b.close(); return v || null; } catch (e) { return null; } }
async function gravPor(loja, chave, valor){ try { const b = await abrirBancoGrav(); await idb(b, loja, "readwrite", s => s.put(valor, chave)); b.close(); } catch (e) {} }
async function gravLimpar(){ try { const b = await abrirBancoGrav(); for (const l of ["esqueleto", "abas", "meta"]) await idb(b, l, "readwrite", s => s.clear()); b.close(); } catch (e) {} }

/* ---------- impressão digital de uma tabela (dois hashes de 32 bits sobre colunas e células) ---------- */
function hashTabela(t){
  let h1 = 0x811c9dc5 | 0, h2 = 0x9747b28c | 0;
  const mix = s => { for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619); h2 = Math.imul(h2 ^ c, 0x5bd1e995); h2 ^= h2 >>> 13; } };
  mix(JSON.stringify(t.cols)); mix("\u0004");
  for (const r of t.rows) {
    for (let j = 0; j < r.length; j++) {
      const v = r[j];
      if (v == null) mix("\u0001");
      else if (typeof v === "string") { mix("s"); mix(v); }
      else if (typeof v === "number") mix("n" + v);
      else if (typeof v === "boolean") mix(v ? "\u0005" : "\u0006");
      else if (v instanceof D) mix("d" + v.n);
      else if (v instanceof Erro) mix("e" + v.cod);
      else mix("o" + JSON.stringify(v));
      mix("\u0002");
    }
    mix("\u0003");
  }
  return (h1 >>> 0).toString(16).padStart(8, "0") + (h2 >>> 0).toString(16).padStart(8, "0") + ":" + t.rows.length + "x" + t.cols.length;
}

// impressão digital de um texto (para as chaves da memória)
function hashTexto(t){
  let h1 = 0x811c9dc5 | 0, h2 = 0x9747b28c | 0;
  for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619); h2 = Math.imul(h2 ^ c, 0x5bd1e995); h2 ^= h2 >>> 13; }
  return (h1 >>> 0).toString(16).padStart(8, "0") + (h2 >>> 0).toString(16).padStart(8, "0") + ":" + t.length;
}
/* De que arquivos vem cada tabela (segue o gerarTabelas): G = gerenciais, C = Curva das Obras. A chave de uma tabela é a lista dos
   arquivos que entraram nela (caminho + data + tamanho) + as amostras + o código das regras. Mesmos arquivos = mesmas linhas,
   sem precisar comparar as linhas. Tabela fora desta lista é comparada pelas linhas (hashTabela). */
const DEPENDE = { fResumoCronograma2_1: "G", "fResumoEconômico": "G", fAdicaoPorcentoResumoCronograma: "G", fResumoCronograma: "G", fResumoRiscos: "G",
  fResumoDesvio: "G", fResumoDatasGantt: "G", dBaseIndicadores_Disciplina: "G", Fisico: "G", fBP_AMP_2025: "GC",
  fDadosObras__BI__SecundariaAdiçãoNomesAnalistas: "C", fDADOS_OBRAS_URBA__BI: "C", fDadosObras__BI: "C", Meta___Curva_2025: "C", Apoio_BI___Curva_2025: "C",
  Curva_das_Obras_2025: "C", fUnidadeVP_Mes: "C", fUnidadeVP_TRI: "C", fBP_Economico: "C", INCC_CurvaDasObras: "C", fImobilizados: "C" };
// se alguém mudar uma regra no código, a chave muda e todas as abas são escritas de novo
function assinaturaCodigo(){
  const nomes = ["blocoCron", "blocoEco", "extrair", "qualifica", "juntarPorArquivo", "finalFisico", "finalMeta", "finalApoio", "finalCurva", "finalBpa", "finalUvp", "finalBpe",
    "tCombinar", "tDistinct", "tFiltrarNaoNulo", "processarGerencial", "processarCurva", "celulaXml", "reescreverAbaPedacos", "reprPy", "xmlTexto", "abrirPasta", "tLerAba"];
  return hashTexto(nomes.map(n => typeof window[n] === "function" ? String(window[n]) : "-").join("\u0000") + JSON.stringify([COLUNAS_CRON, COLUNAS_ECO, typeof COLUNAS_ECO_NOVO !== "undefined" ? COLUNAS_ECO_NOVO : null]));
}

/* ---------- 4. escrita das células: mesmo texto do gravar.js, com memória dos textos repetidos ---------- */
const MEMO_TXT = new Map();
function celulaXml(ref, v, estilo){
  const s = estilo ? ' s="' + estilo + '"' : "";
  if (v == null || v instanceof Erro) return "";
  if (typeof v === "string") {
    let x = MEMO_TXT.get(v);
    if (x === undefined) {
      if (v === "") x = "<is><t></t></is>";
      else { const sp = /^\s/.test(v) || /\s$/.test(v) || v.indexOf("\n") >= 0 ? ' xml:space="preserve"' : ""; x = "<is><t" + sp + ">" + xmlTexto(v) + "</t></is>"; }
      if (MEMO_TXT.size < 400000) MEMO_TXT.set(v, x);
    }
    return '<c r="' + ref + '"' + s + ' t="inlineStr">' + x + "</c>";
  }
  if (typeof v === "boolean") return '<c r="' + ref + '"' + s + ' t="b"><v>' + (v ? 1 : 0) + "</v></c>";
  const n = v instanceof D ? v.n : v;
  return '<c r="' + ref + '"' + s + "><v>" + (n === Math.trunc(n) && Math.abs(n) < 1e15 ? String(n) : reprPy(n)) + "</v></c>";
}

/* ---------- 4. troca das linhas da tabela numa aba: mesmo resultado do reescreverAba do gravar.js ----------
   Devolve o XML em pedaços (lista de textos), para não montar um texto gigante. Caminho rápido quando a aba só tem a tabela
   (o comum): cada linha nova é escrita direto, sem passar pela lista de células de cada linha. */
function reescreverAbaPedacos(xmlAba, refTabela, tabelaNova, colsV2){
  const [a, b] = refTabela.split(":"), ma = RE_REF_CEL.exec(a), mb = RE_REF_CEL.exec(b);
  const c0 = colNum(ma[1]), l0 = +ma[2], c1 = colNum(mb[1]), l1 = +mb[2];
  const nNovo = Math.max(tabelaNova.rows.length, 1), l1Novo = l0 + nNovo, desloc = l1Novo - l1;
  const ini = xmlAba.indexOf("<sheetData"), fimTag = xmlAba.indexOf("</sheetData>");
  let corpo, fim;
  if (fimTag < 0) { fim = xmlAba.indexOf("/>", ini) + 2; corpo = ""; }
  else { corpo = xmlAba.slice(xmlAba.indexOf(">", ini) + 1, fimTag); fim = fimTag + "</sheetData>".length; }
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
      if (dentro && l0 < lc && lc <= l1) continue;
      let destino = lc;
      if (dentro && lc > l1) { destino = lc + desloc; cx = cx.replace('r="' + m2[1] + lc + '"', 'r="' + m2[1] + destino + '"'); }
      ent(destino)[1].push([col, cx]);
    }
    ent(lin)[0] = atr;
  }
  const posN = {}; tabelaNova.cols.forEach((c, i) => posN[c] = i);
  const mapa = colsV2.map(c => c in posN ? posN[c] : -1);
  const letras = colsV2.map((_, j) => colLetras(c0 + j)), estilos = colsV2.map((_, j) => estiloCol[c0 + j] || "");
  const rows = tabelaNova.rows, chaves = Array.from(linhas.keys()).sort((x, y) => x - y);
  const rapido = soTabela && rows.length > 0 && chaves.every(l => l <= l0 + 1);
  const saida = [];
  let maxLin = 1, maxCol = c1, bloco = [];
  const emitir = lin => {
    const [atr, cels] = linhas.get(lin);
    if (lin > l1Novo && lin <= l1 && !cels.length) return;
    cels.sort((x, y) => x[0] - y[0]);
    if (cels.length) maxCol = Math.max(maxCol, cels[cels.length - 1][0]);
    maxLin = Math.max(maxLin, lin);
    bloco.push('<row r="' + lin + '"' + (atr ? " " + atr : "") + ">" + cels.map(x => x[1]).join("") + "</row>");
  };
  const fecharBloco = () => { if (bloco.length) { saida.push(bloco.join("")); bloco = []; } };
  if (!rapido) {
    rows.forEach((r, i) => {
      const lin = l0 + 1 + i, e = ent(lin);
      mapa.forEach((pn, j) => { if (pn >= 0) { const x = celulaXml(letras[j] + lin, r[pn], estilos[j]); if (x) e[1].push([c0 + j, x]); } });
    });
    for (const lin of Array.from(linhas.keys()).sort((x, y) => x - y)) { emitir(lin); if (bloco.length >= 4000) fecharBloco(); }
  } else {
    for (const lin of chaves) if (lin < l0 + 1) emitir(lin);
    const nc = mapa.length;
    for (let i = 0; i < rows.length; i++) {
      const lin = l0 + 1 + i, r = rows[i];
      if (linhas.has(lin)) {
        const e = linhas.get(lin);
        for (let j = 0; j < nc; j++) { const pn = mapa[j]; if (pn >= 0) { const x = celulaXml(letras[j] + lin, r[pn], estilos[j]); if (x) e[1].push([c0 + j, x]); } }
        emitir(lin);
      } else {
        let s = '<row r="' + lin + '">', ult = -1;
        for (let j = 0; j < nc; j++) { const pn = mapa[j]; if (pn < 0) continue; const x = celulaXml(letras[j] + lin, r[pn], estilos[j]); if (x) { s += x; ult = j; } }
        if (ult >= 0) { const cc = c0 + ult; if (cc > maxCol) maxCol = cc; }
        if (lin > maxLin) maxLin = lin;
        bloco.push(s + "</row>");
      }
      if (bloco.length >= 4000) fecharBloco();
    }
  }
  fecharBloco();
  // a <dimension> fica antes do <sheetData> (ordem do formato); o texto das células nunca tem "<" sem escape
  const antes = xmlAba.slice(0, ini).replace(/<dimension ref="[^"]*"\/>/, '<dimension ref="A1:' + colLetras(maxCol) + maxLin + '"/>');
  let depois = xmlAba.slice(fim);
  if (antes === xmlAba.slice(0, ini) && !/<dimension ref="[^"]*"\/>/.test(xmlAba.slice(0, ini))) depois = depois.replace(/<dimension ref="[^"]*"\/>/, '<dimension ref="A1:' + colLetras(maxCol) + maxLin + '"/>');
  return [[antes, "<sheetData>"].concat(saida, ["</sheetData>", depois]), colLetras(c0) + l0 + ":" + colLetras(c1) + l1Novo];
}
function reescreverAba(xmlAba, refTabela, tabelaNova, colsV2){ const [p, r] = reescreverAbaPedacos(xmlAba, refTabela, tabelaNova, colsV2); return [p.join(""), r]; }
// comprime uma parte que vem em pedaços de texto (crc e compressão andando juntos, sem juntar tudo num texto só)
function crcAcum(c, u8){ for (let i = 0; i < u8.length; i++) c = TAB_CRC[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return c; }
async function prontoDePedacos(pedacos){
  const te = new TextEncoder(), cs = new CompressionStream("deflate-raw"), w = cs.writable.getWriter();
  const saida = new Response(cs.readable).arrayBuffer();
  let crc = 0xFFFFFFFF, size = 0;
  for (const p of pedacos) { const u = te.encode(p); crc = crcAcum(crc, u); size += u.length; await w.write(u); }
  await w.close();
  return { comp: new Uint8Array(await saida), crc: (crc ^ 0xFFFFFFFF) >>> 0, size };
}

/* ---------- 3. lista de arquivos: uma vez por atualização e em paralelo ---------- */
function fonteDaPasta(dir, rotulo){
  let lista = null;
  return {
    rotulo: rotulo || dir.name,
    async listar(){
      if (lista) return lista;
      const res = [];
      async function andar(d, cam){
        for await (const e of d.values()) {
          const c = cam + "/" + e.name;
          if (e.kind === "directory") await andar(e, c);
          else res.push({ caminho: c, nome: e.name, oculto: /^~\$/.test(e.name) || /^(desktop\.ini|thumbs\.db)$/i.test(e.name), handle: e });
        }
      }
      await andar(dir, dir.name);
      let i = 0;
      const trab = async () => { while (i < res.length) { const a = res[i++]; const f = await a.handle.getFile(); a.mod = f.lastModified + "|" + f.size; a.ler = async () => (await a.handle.getFile()).arrayBuffer(); } };
      await Promise.all(Array.from({ length: 12 }, trab));
      return (lista = res);
    }
  };
}

/* ---------- 3. memória dos gerenciais lida de uma vez (uma transação só) ---------- */
function lerCacheVarios(banco, caminhos){
  const quer = new Set(caminhos), res = new Map();
  return new Promise((ok, erro) => {
    const tx = banco.transaction("arquivos", "readonly"), cur = tx.objectStore("arquivos").openCursor();
    cur.onsuccess = () => { const c = cur.result; if (!c) return; if (quer.has(c.key)) res.set(c.key, c.value); c.continue(); };
    tx.oncomplete = () => ok(res); tx.onerror = () => erro(tx.error); tx.onabort = () => erro(tx.error);
  });
}
// amostras: só relê o arquivo de amostra quando ele muda (guarda também os avisos que a leitura deu)
async function lerAmostrasMemo(meta, chaveMeta, arqs, chaves, rotulo, avisos, refazer){
  const prim = primeiroArquivo(arqs);
  const k = VERSAO_MOTOR + "|" + (prim ? prim.caminho + "|" + prim.mod : "") + "|" + chaves.join(",") + "|" + rotulo;
  const m = meta[chaveMeta];
  if (!refazer && m && m.k === k) { for (const a of m.avisos) avisos.push(a); return JSON.parse(JSON.stringify(m.v)); }
  const av = [], v = await lerAmostras(arqs, chaves, rotulo, av);
  for (const a of av) avisos.push(a);
  meta[chaveMeta] = { k, v, avisos: av };
  return v;
}

/* ---------- todas as tabelas (mesmas regras do motor.js; só a leitura da memória mudou) ---------- */
async function gerarTabelas(fontes, opcoes, avisos, progresso){
  opcoes = opcoes || {};
  const banco = await abrirBancoCache();
  const meta = opcoes.refazer ? {} : (await idb(banco, "meta", "readonly", s => s.get("meta")) || {});
  const saidas = {}, info = {}, ms = {};
  let chaveC = null;
  let tq = Date.now();
  const passo = k => { ms[k] = (ms[k] || 0) + Date.now() - tq; tq = Date.now(); };   // tempo de cada parte (vai no estado.json)
  const avisa = progresso || (() => {});
  const gravarCache = (c, d) => idb(banco, "arquivos", "readwrite", s => s.put(d, c));

  // ---------- gerenciais ----------
  avisa("gerenciais", 0, 0, "listando os gerenciais…");
  const todosG = await fontes.gerenciais.listar(), arqs = visiveis(todosG);
  const amostra = await lerAmostrasMemo(meta, "amostraG", todosG, CHAVES_G, "gerenciais", avisos, opcoes.refazer);
  let amostraEco = [];
  const arqEco = arqs.find(a => { const dg = ehExcel(a.nome) ? dataGerencial(a.nome) : null; return dg && dg < dS(2025, 4, 1).n; });
  if (arqEco) {
    const kE = VERSAO_MOTOR + "|" + arqEco.caminho + "|" + arqEco.mod;
    if (!opcoes.refazer && meta.amostraEco && meta.amostraEco.k === kE) amostraEco = meta.amostraEco.v.slice();
    else { const t = await tLerAba(await abrirPasta(await arqEco.ler()), "(BI) CONTROLE", true); amostraEco = t ? t.cols.slice() : []; meta.amostraEco = { k: kE, v: amostraEco.slice() }; }
  }
  const colsEco = COLUNAS_ECO.slice();
  for (const n of amostraEco) { const ns = nomeSaidaEco(n, false); if (colsEco.indexOf(ns) < 0) colsEco.push(ns); }
  passo("lista_e_amostras");
  const assinaturaG = JSON.stringify([VERSAO_MOTOR, amostra, amostraEco]);
  const metaGOk = meta.assinaturaG === assinaturaG;
  const porTabela = {}; ["CRON", "ECO"].concat(CHAVES_G).forEach(k => porTabela[k] = []);
  let lidos = 0, t0 = Date.now();
  const incG = [], incC = [];
  avisa("gerenciais", 0, arqs.length, "lendo a memória dos gerenciais…");
  const guardados = opcoes.refazer || !metaGOk ? new Map() : await lerCacheVarios(banco, arqs.map(a => a.caminho));
  passo("memoria_gerenciais");
  for (let i = 0; i < arqs.length; i++) {
    const a = arqs[i];
    if (!ehExcel(a.nome)) { avisos.push("Arquivo ignorado (não é Excel): " + a.caminho); continue; }
    const dados = guardados.get(a.caminho);
    let res;
    if (!dados || dados.mod !== a.mod) {
      avisa("gerenciais", i + 1, arqs.length, a.nome);
      try { res = await processarGerencial(a, amostra, amostraEco, colsEco, avisos); }
      catch (e) { avisos.push("NÃO FOI POSSÍVEL LER (ficou de fora desta vez): " + a.caminho + " | Motivo: " + e.message); continue; }
      await gravarCache(a.caminho, { mod: a.mod, res: codRes(res) });
      lidos++;
    } else res = decRes(dados.res);
    for (const k in res) porTabela[k].push([a.caminho, res[k]]);
    incG.push(a.caminho + "|" + a.mod);
  }
  guardados.clear();
  passo("gerenciais_novos_e_decodificar");
  info.gerenciais = { total: arqs.length, lidos, segundos: Math.round((Date.now() - t0) / 1000) };
  meta.assinaturaG = assinaturaG;

  avisa("gerenciais", arqs.length, arqs.length, "juntando os gerenciais…");
  const porOrdem = l => l.slice().sort((a, b) => compararOrdem(a[0], b[0]));
  const cron = new T(COLUNAS_CRON);
  for (const [, linhas] of porOrdem(porTabela.CRON)) for (const r of linhas) cron.rows.push(r);
  saidas.fResumoCronograma2_1 = cron;
  const eco = new T(colsEco);
  for (const [, linhas] of porOrdem(porTabela.ECO)) for (const r of linhas) eco.rows.push(r);
  saidas["fResumoEconômico"] = eco;
  const junta = (lista, k) => juntarPorArquivo(lista[k].map(([c, x]) => [c, new T(x.cols, x.rows.map(r => r.slice()))]));
  const cra = junta(porTabela, "CRA");
  saidas.fAdicaoPorcentoResumoCronograma = cra;
  saidas.fResumoCronograma = tCombinar(junta(porTabela, "CRH"), cra);
  saidas.fResumoRiscos = junta(porTabela, "RISC");
  saidas.fResumoDesvio = junta(porTabela, "DESV");
  saidas.fResumoDatasGantt = junta(porTabela, "GANT");
  const ind = junta(porTabela, "IND");
  tDistinct(ind);
  tFiltrarNaoNulo(ind, "INDICADOR: DISCIPLINA", true);
  saidas.dBaseIndicadores_Disciplina = ind;
  const fisico = finalFisico(junta(porTabela, "FIS"));
  saidas.Fisico = fisico;
  passo("juntar_gerenciais");

  // ---------- Curva das Obras ----------
  if (!fontes.curva) avisos.push("Pasta da Curva das Obras não encontrada (tabelas da Curva não foram geradas).");
  else {
    avisa("curva", 0, 0, "listando a Curva das Obras…");
    const todosC = await fontes.curva.listar(), arqsC = visiveis(todosC);
    const amostraC = await lerAmostrasMemo(meta, "amostraC", todosC, CHAVES_C, "Curva 2025", avisos, opcoes.refazer);
    const assinaturaC = JSON.stringify([VERSAO_MOTOR, amostraC, CHAVES_C]);
    const metaCOk = meta.assinaturaC === assinaturaC;
    const porC = {}; CHAVES_C.forEach(k => porC[k] = []);
    lidos = 0; t0 = Date.now();
    const guardC = opcoes.refazer || !metaCOk ? new Map() : await lerCacheVarios(banco, arqsC.map(a => a.caminho));
    passo("memoria_curva");
    for (let i = 0; i < arqsC.length; i++) {
      const a = arqsC[i];
      if (!ehExcel(a.nome)) { avisos.push("Arquivo ignorado na Curva 2025 (não é Excel): " + a.caminho); continue; }
      const dados = guardC.get(a.caminho);
      let res;
      if (!dados || dados.mod !== a.mod) {
        avisa("curva", i + 1, arqsC.length, a.nome);
        try { res = await processarCurva(a, amostraC, avisos); }
        catch (e) { avisos.push("NÃO FOI POSSÍVEL LER (ficou de fora desta vez): " + a.caminho + " | Motivo: " + e.message); continue; }
        await gravarCache(a.caminho, { mod: a.mod, res: codRes(res) });
        lidos++;
      } else res = decRes(dados.res);
      for (const k in res) porC[k].push([a.caminho, res[k]]);
      incC.push(a.caminho + "|" + a.mod);
    }
    passo("curva_novos_e_decodificar");
    chaveC = hashTexto(JSON.stringify([assinaturaC, incC]));
    info.curva = { total: arqsC.length, lidos, segundos: Math.round((Date.now() - t0) / 1000) };
    meta.assinaturaC = assinaturaC;
    const sec = junta(porC, "SEC");
    saidas.fDadosObras__BI__SecundariaAdiçãoNomesAnalistas = sec;
    saidas.fDADOS_OBRAS_URBA__BI = tCombinar(junta(porC, "DAD"), sec);
    saidas.fDadosObras__BI = tCombinar(junta(porC, "DOB"), sec);
    const metaT = finalMeta(junta(porC, "MET")), apoioT = finalApoio(junta(porC, "APO"));
    saidas.Meta___Curva_2025 = metaT;
    saidas.Apoio_BI___Curva_2025 = apoioT;
    saidas.Curva_das_Obras_2025 = finalCurva(junta(porC, "CUR"), metaT, apoioT);
    saidas.fBP_AMP_2025 = finalBpa(junta(porC, "BPA"), fisico);
    saidas.fUnidadeVP_Mes = finalUvp(junta(porC, "UVP"));
    saidas.fUnidadeVP_TRI = junta(porC, "UVT");
    saidas.fBP_Economico = finalBpe(junta(porC, "BPE"));
    saidas.INCC_CurvaDasObras = junta(porC, "INC");
    saidas.fImobilizados = junta(porC, "IMO");
    passo("juntar_curva");
  }
  info.ms = ms;
  // chave de cada tabela (ver DEPENDE)
  const cod = assinaturaCodigo(), chaveG = hashTexto(JSON.stringify([assinaturaG, incG]));
  const chaves = {};
  for (const n in saidas) { const d = DEPENDE[n]; if (d) chaves[n] = cod + "|" + (d.indexOf("G") >= 0 ? "G" + chaveG : "") + (d.indexOf("C") >= 0 ? "C" + (chaveC || "sem") : ""); }
  await idb(banco, "meta", "readwrite", s => s.put(meta, "meta"));
  banco.close();
  return { saidas, info, chaves };
}

/* ---------- .zip com partes já comprimidas ----------
   partes = [[nome, Uint8Array | { comp, crc, size }]] (as que vêm como bytes são comprimidas aqui, em paralelo) */
async function prontoParaZip(dados){ return { comp: await comprimir(dados), crc: crc32(dados), size: dados.length }; }
async function montarZipPronto(partes){
  const prontas = await Promise.all(partes.map(([, d]) => d instanceof Uint8Array ? prontoParaZip(d) : d));
  const te = new TextEncoder(), pedacos = [], central = [];
  let pos = 0;
  const agora = new Date();
  const hora = (agora.getHours() << 11) | (agora.getMinutes() << 5) | (agora.getSeconds() >> 1);
  const data = ((agora.getFullYear() - 1980) << 9) | ((agora.getMonth() + 1) << 5) | agora.getDate();
  partes.forEach(([nome], i) => {
    const { comp, crc, size } = prontas[i], nb = te.encode(nome);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 8, true);
    lh.setUint16(10, hora, true); lh.setUint16(12, data, true); lh.setUint32(14, crc, true);
    lh.setUint32(18, comp.length, true); lh.setUint32(22, size, true); lh.setUint16(26, nb.length, true); lh.setUint16(28, 0, true);
    pedacos.push(lh.buffer, nb, comp);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 8, true);
    ch.setUint16(12, hora, true); ch.setUint16(14, data, true); ch.setUint32(16, crc, true); ch.setUint32(20, comp.length, true);
    ch.setUint32(24, size, true); ch.setUint16(28, nb.length, true); ch.setUint32(42, pos, true);
    central.push(ch.buffer, nb);
    pos += 30 + nb.length + comp.length;
  });
  const tamCentral = central.reduce((s, b) => s + (b.byteLength != null ? b.byteLength : b.length), 0);
  const fim = new DataView(new ArrayBuffer(22));
  fim.setUint32(0, 0x06054b50, true); fim.setUint16(8, partes.length, true); fim.setUint16(10, partes.length, true);
  fim.setUint32(12, tamCentral, true); fim.setUint32(16, pos, true);
  return new Blob(pedacos.concat(central, [fim.buffer]), { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

/* ---------- 1. modelo preparado uma vez (passos 1 a 5 e a limpeza do [Content_Types] do gravar.js) ---------- */
async function prepararEsqueleto(modelo, opcoes){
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
  for (const a of abas) if (!manter.has(a.nome)) {
    wb = wb.replace(a.el, "");
    rels = rels.replace(new RegExp('<Relationship [^>]*?Id="' + escRe(a.rid) + '"[^>]*\\/>'), "");
    coletar(a.parte);
  }
  for (const a of abas) if (manter.has(a.nome)) {
    const rp = relsDe(a.parte);
    if (partes.has(rp)) for (const m of txt(rp).matchAll(/Target="([^"]+)"/g)) remover.delete(resolverAlvo(dirDe(a.parte), m[1]));
  }
  const removidas = abas.filter(a => !manter.has(a.nome)).map(a => a.nome);
  wb = wb.replace(/<definedName\b[^>]*?(?:\/>|>[\s\S]*?<\/definedName>)/g, el => {
    const corpo = el.replace(/<[^>]+>/g, "");
    for (const n of removidas) if (corpo.indexOf("'" + n.replace(/'/g, "''") + "'!") >= 0 || corpo.indexOf(n + "!") >= 0) return "";
    const ml = /localSheetId="(\d+)"/.exec(el);
    if (ml) { const ant = +ml[1]; if (!(ant in novosIndices)) return ""; el = el.replace(ml[0], 'localSheetId="' + novosIndices[ant] + '"'); }
    return el;
  });
  wb = wb.replace(/<definedNames>\s*<\/definedNames>/, "").replace(/\bactiveTab="\d+"/, 'activeTab="0"').replace(/\bfirstSheet="\d+"/, 'firstSheet="0"');
  rels = rels.replace(/<Relationship [^>]*calcChain[^>]*\/>/g, "");
  remover.add("xl/calcChain.xml");
  for (const n of partes.keys()) if (n.startsWith("[trash]/")) remover.add(n);
  if (partes.has("xl/connections.xml")) {
    const con = txt("xl/connections.xml").replace(/<connection\b[\s\S]*?<\/connection>/g, el => el.indexOf('name="Consulta - dBaseConhecimento"') >= 0 ? el : "");
    partes.set("xl/connections.xml", te.encode(con));
  }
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
  // limpeza do [Content_Types] (no gravar.js é o passo 7; as partes que saem são as mesmas, então pode vir antes)
  for (const p of remover) ct = ct.replace(new RegExp('<Override [^>]*PartName="/' + escRe(p) + '"[^>]*\\/>', "g"), "");
  // partes que a gravação pode trocar ficam em texto; as outras já ficam comprimidas
  const parteDaAba = {}; abas.forEach(a => parteDaAba[a.nome] = a.parte);
  const tocadas = new Set(["xl/workbook.xml", "xl/_rels/workbook.xml.rels", "[Content_Types].xml", "xl/styles.xml"]);
  for (const nt in mapaTab) { tocadas.add(mapaTab[nt][0]); tocadas.add(mapaTab[nt][1]); }
  for (const a of ABAS_CADASTRO) if (parteDaAba[a]) tocadas.add(parteDaAba[a]);
  // abas só com a tabela: guarda só o cabeçalho e a 1ª linha (o resto é trocado em toda gravação; o resultado é o mesmo)
  const alvo = new Set((opcoes.soAbas ? [] : TABELAS_V2).concat(opcoes.tabelasExtra || []));
  const porAba = {}; for (const nt of alvo) if (mapaTab[nt]) (porAba[mapaTab[nt][0]] = porAba[mapaTab[nt][0]] || []).push(nt);
  for (const [parte, tabs] of Object.entries(porAba)) {
    if (tabs.length !== 1 || remover.has(parte)) continue;
    const xml = txt(parte), ref = /<table\b[^>]*\bref="([^"]+)"/.exec(txt(mapaTab[tabs[0]][1]))[1];
    const [a, b] = ref.split(":"), ma = RE_REF_CEL.exec(a), mb = RE_REF_CEL.exec(b);
    const c0 = colNum(ma[1]), l0 = +ma[2], c1 = colNum(mb[1]), l1 = +mb[2];
    const md = /<dimension ref="([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?"/.exec(xml);
    if (!(md && md[3] && colNum(md[1]) >= c0 && colNum(md[3]) <= c1 && +md[2] >= l0 && +md[4] <= l1)) continue;
    const ini = xml.indexOf("<sheetData"), fimTag = xml.indexOf("</sheetData>");
    if (ini < 0 || fimTag < 0) continue;
    const corte = xml.indexOf('<row r="' + (l0 + 2) + '"', ini);
    if (corte < 0 || corte > fimTag) continue;
    partes.set(parte, te.encode(xml.slice(0, corte) + xml.slice(fimTag)));
  }
  const ordem = Array.from(partes.keys()).filter(n => !remover.has(n) && n !== "[Content_Types].xml");
  const texto = {}, prontas = {};
  await Promise.all(ordem.map(async n => { if (tocadas.has(n)) texto[n] = td.decode(partes.get(n)); else prontas[n] = await prontoParaZip(partes.get(n)); }));
  return { ordem, texto, prontas, wb, rels, ct, mapaTab, parteDaAba, abasPartes: abas.map(a => [a.nome, a.parte]), remover: Array.from(remover) };
}

/* ---------- 2. gravação: só as abas cujos dados mudaram são escritas de novo ----------
   modeloArq = File do modelo; o resto como gravarBase. Devolve um Blob. Em opcoes.relatorio vem quantas abas foram
   reaproveitadas e quantas foram escritas. opcoes.refazer = não usa a memória. */
async function gravarBaseIncremental(modeloArq, saidas, avisos, opcoes){
  opcoes = opcoes || {};
  const rel = opcoes.relatorio || {}, te = new TextEncoder(), avisaG = opcoes.progresso || (() => {});
  if (opcoes.refazer) await gravLimpar();
  const kEsq = JSON.stringify([VERSAO_INCR, VERSAO_MOTOR, modeloArq.size, modeloArq.lastModified, opcoes.soAbas || null, opcoes.tabelasExtra || []]);
  let esq = await gravLer("esqueleto", "atual");
  if (!esq || esq.k !== kEsq) {
    avisaG("Preparando o modelo da base (só na primeira vez ou quando o modelo muda)…");
    esq = await prepararEsqueleto(await modeloArq.arrayBuffer(), opcoes);
    esq.k = kEsq;
    await gravPor("esqueleto", "atual", esq);
    rel.modeloPreparado = true;
  }
  const texto = Object.assign({}, esq.texto), txt = n => texto[n];
  let wb = esq.wb, rels = esq.rels, ct = esq.ct;
  const { mapaTab, parteDaAba } = esq, removerSet = new Set(esq.remover);
  // 6 e 6b: o que vai em cada aba (na mesma ordem do gravar.js)
  const plano = new Map(), novoTp = {};
  for (const nomeTab of (opcoes.soAbas ? [] : TABELAS_V2).concat(opcoes.tabelasExtra || [])) {
    if (!saidas[nomeTab]) { avisos.push("Base: a tabela " + nomeTab + " não foi gerada; ficou a do modelo."); continue; }
    if (!mapaTab[nomeTab]) { avisos.push("Base: a tabela " + nomeTab + " não existe no modelo da base."); continue; }
    const [parteAba, tp] = mapaTab[nomeTab];
    if (!plano.has(parteAba)) plano.set(parteAba, []);
    plano.get(parteAba).push({ tab: nomeTab, tp, dados: saidas[nomeTab] });
  }
  for (const [nomeAba, t] of Object.entries(opcoes.manuais || {})) {
    if (!parteDaAba[nomeAba]) { avisos.push("Base: a aba " + nomeAba + " não existe no modelo da base (cadastro não copiado)."); continue; }
    const p = parteDaAba[nomeAba];
    if (!plano.has(p)) plano.set(p, []);
    plano.get(p).push({ manual: nomeAba, dados: t });
  }
  const prontasAba = {};
  rel.abas = plano.size; rel.escritas = 0; rel.reaproveitadas = 0; rel.escritasNomes = [];
  let feitas = 0;
  for (const [parte, ops] of plano) {
    feitas++;
    const chave = kEsq + "|" + parte + "|" + ops.map(o => (o.tab || "M:" + o.manual) + "#" + ((o.tab && (opcoes.chaves || {})[o.tab]) || hashTabela(o.dados))).join("|");
    const guard = opcoes.refazer ? null : await gravLer("abas", parte);
    if (guard && guard.k === chave) {
      prontasAba[parte] = guard.pronta;
      for (const o of ops) if (o.tab) { const [ref, novoRef] = guard.refs[o.tab]; novoTp[o.tp] = txt(o.tp).split('ref="' + ref + '"').join('ref="' + novoRef + '"'); }
      rel.reaproveitadas++;
      continue;
    }
    avisaG("Escrevendo a aba " + ops.map(o => o.tab || o.manual).join(", ") + " (" + feitas + " de " + plano.size + ")…");
    const tAba = Date.now();
    let pedacos = [txt(parte)];
    const refs = {};
    for (const o of ops) {
      const xml = pedacos.length === 1 ? pedacos[0] : pedacos.join("");
      pedacos = null;
      if (o.tab) {
        const tx = txt(o.tp);
        const ref = /<table\b[^>]*\bref="([^"]+)"/.exec(tx)[1];
        const colsV2 = Array.from(tx.matchAll(/<tableColumn\b[^>]*\bname="([^"]*)"/g), m => m[1].replace(/&amp;/g, "&").replace(/&lt;/g, "<")
          .replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/_x000a_/g, "\n").replace(/_x000A_/g, "\n"));
        const [p, novoRef] = reescreverAbaPedacos(xml, ref, o.dados, colsV2);
        pedacos = p; refs[o.tab] = [ref, novoRef];
        novoTp[o.tp] = tx.split('ref="' + ref + '"').join('ref="' + novoRef + '"');
      } else {
        const md = /<dimension ref="[A-Z]+\d+(?::[A-Z]+(\d+))?"/.exec(xml);
        const ult = md && md[1] ? +md[1] : 1;
        pedacos = reescreverAbaPedacos(xml, "A1:" + colLetras(o.dados.cols.length) + Math.max(ult, 2), o.dados, o.dados.cols.slice())[0];
      }
    }
    const tComp = Date.now();
    const pronta = await prontoDePedacos(pedacos);
    pedacos = null;
    rel.msCompressao = (rel.msCompressao || 0) + Date.now() - tComp;
    prontasAba[parte] = pronta;
    await gravPor("abas", parte, { k: chave, pronta, refs });
    rel.escritas++; rel.escritasNomes.push(ops.map(o => o.tab || o.manual).join(", ") + " (" + Math.round((Date.now() - tAba) / 100) / 10 + " s)");
  }
  for (const tp in novoTp) texto[tp] = novoTp[tp];
  // 6c. abas novas (igual ao gravar.js)
  const novas = opcoes.novas || {}, extras = [];
  if (Object.keys(novas).length) {
    const st = texto["xl/styles.xml"] || "";
    let estData = "";
    const mx = /<cellXfs[^>]*>([\s\S]*?)<\/cellXfs>/.exec(st);
    if (mx) { const xfs = mx[1].match(/<xf\b[^>]*?(?:\/>|>[\s\S]*?<\/xf>)/g) || []; const i = xfs.findIndex(x => /\bnumFmtId="14"/.test(x)); if (i >= 0) estData = String(i); }
    let prox = Math.max(0, ...Array.from(wb.matchAll(/<sheet\b[^>]*\bsheetId="(\d+)"/g), m => +m[1]));
    let n = 0;
    const existe = p => esq.ordem.indexOf(p) >= 0 || extras.some(x => x[0] === p);
    for (const [nomeAba, t] of Object.entries(novas)) {
      n++;
      while (existe("xl/worksheets/aba_simples" + n + ".xml")) n++;
      const parte = "xl/worksheets/aba_simples" + n + ".xml";
      extras.push([parte, te.encode(abaNovaXml(t, estData))]);
      prox++;
      const rid = "rIdAbaSimples" + prox, nomeXml = xmlTexto(nomeAba).replace(/"/g, "&quot;");
      wb = wb.replace("</sheets>", '<sheet name="' + nomeXml + '" sheetId="' + prox + '" r:id="' + rid + '"/></sheets>');
      rels = rels.replace("</Relationships>", '<Relationship Id="' + rid + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/' + parte.split("/").pop() + '"/></Relationships>');
      ct = ct.replace("</Types>", '<Override PartName="/' + parte + '" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>');
    }
  }
  // 6d. nomes ocultos das consultas (igual ao gravar.js)
  const nomesAbasWb = Array.from(wb.matchAll(/<sheet\b[^>]*\bname="([^"]*)"/g), m => desescXml(m[1]));
  const consulta = mapaTab.dBaseConhecimento;
  const abaConsulta = consulta ? ((esq.abasPartes.find(a => a[1] === consulta[0]) || [])[0] || null) : null;
  const refConsulta = consulta ? /<table\b[^>]*\bref="([^"]+)"/.exec(texto[consulta[1]])[1].replace(/([A-Z]+)(\d+)/g, "$$$1$$$2") : null;
  wb = wb.replace(/<definedName\b[^>]*\bname="DadosExternos_\d+"[^>]*>[\s\S]*?<\/definedName>/g, el => {
    const ml = /localSheetId="(\d+)"/.exec(el);
    if (!ml || !abaConsulta || nomesAbasWb[+ml[1]] !== abaConsulta) return "";
    return el.replace(/!([^<]*)<\/definedName>/, () => "!" + refConsulta + "</definedName>");
  });
  wb = wb.replace(/<definedNames>\s*<\/definedNames>/, "");
  texto["xl/workbook.xml"] = wb; texto["xl/_rels/workbook.xml.rels"] = rels;
  // 7. junta tudo (a ordem das partes é a mesma do gravar.js)
  avisaG("Juntando as partes da base…");
  const lista = [["[Content_Types].xml", te.encode(ct)]];
  for (const n of esq.ordem) {
    if (removerSet.has(n)) continue;
    lista.push([n, prontasAba[n] || esq.prontas[n] || te.encode(texto[n])]);
  }
  for (const x of extras) lista.push(x);
  return montarZipPronto(lista);
}
