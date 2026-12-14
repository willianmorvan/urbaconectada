/* =====================================================================
   PAINEL — MONTAGEM DAS TABELAS DA BASE (gerenciais + Curva das Obras)
   Cada arquivo é lido uma vez; o resultado fica guardado no navegador
   (IndexedDB) e só é relido quando o arquivo muda.
   Uma "fonte" de arquivos é qualquer objeto com listar(): [{ caminho, nome, mod, oculto, ler() }].
   ===================================================================== */
const VERSAO_MOTOR = "1.0 (29/10/2026)";

/* ---------- fonte de arquivos: pasta escolhida no navegador ---------- */
// igual ao Folder.Files: inclui subpastas; "~$..." (arquivo de trava do Excel, oculto no Windows) fica marcado como oculto
function fonteDaPasta(dir, rotulo){
  return {
    rotulo: rotulo || dir.name,
    async listar(){
      const res = [];
      async function andar(d, cam){
        for await (const e of d.values()) {
          const c = cam + "/" + e.name;
          if (e.kind === "directory") await andar(e, c);
          else res.push({ caminho: c, nome: e.name, oculto: /^~\$/.test(e.name) || /^(desktop\.ini|thumbs\.db)$/i.test(e.name), handle: e });
        }
      }
      await andar(dir, dir.name);
      for (const a of res) { const f = await a.handle.getFile(); a.mod = f.lastModified + "|" + f.size; a.ler = async () => (await a.handle.getFile()).arrayBuffer(); }
      return res;
    }
  };
}
// várias fontes juntas (ex.: Curva das Obras\2025, \2026...)
function fonteJunta(fontes, rotulo){
  return { rotulo, async listar(){ let r = []; for (const f of fontes) r = r.concat(await f.listar()); return r; } };
}
const visiveis = arqs => arqs.filter(a => !a.oculto).sort((a, b) => compararOrdem(a.caminho, b.caminho));
// 1º arquivo da pasta (ocultos incluídos): o "Arquivo de Amostra" do Power Query
const primeiroArquivo = arqs => arqs.length ? arqs.slice().sort((a, b) => compararOrdem(a.caminho, b.caminho))[0] : null;

/* ---------- cache no navegador ---------- */
const BANCO_CACHE = "painelBaseCache";
function abrirBancoCache(){
  return new Promise((ok, erro) => {
    const r = indexedDB.open(BANCO_CACHE, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore("arquivos"); r.result.createObjectStore("meta"); };
    r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error);
  });
}
function idb(banco, loja, modo, f){
  return new Promise((ok, erro) => {
    const tx = banco.transaction(loja, modo), st = tx.objectStore(loja);
    let res; const req = f(st); if (req) req.onsuccess = () => res = req.result;
    tx.oncomplete = () => ok(res); tx.onerror = () => erro(tx.error); tx.onabort = () => erro(tx.error);
  });
}
// valores especiais viram objetos simples para guardar (e voltam ao ler)
const codificar = v => v instanceof D ? { d: v.n } : v instanceof Erro ? { e: v.cod } : v;
const decodificar = v => v !== null && typeof v === "object" ? ("d" in v ? new D(v.d) : new Erro(v.e)) : v;
const codLinhas = rows => rows.map(r => r.map(codificar));
const decLinhas = rows => rows.map(r => r.map(decodificar));
function codRes(res){ const o = {}; for (const k in res) o[k] = Array.isArray(res[k]) ? { linhas: codLinhas(res[k]) } : { cols: res[k].cols, linhas: codLinhas(res[k].rows) }; return o; }
function decRes(o){ const r = {}; for (const k in o) r[k] = o[k].cols ? { cols: o[k].cols, rows: decLinhas(o[k].linhas) } : decLinhas(o[k].linhas); return r; }

/* ---------- leitura de cada arquivo ---------- */
async function lerAmostras(arqs, chaves, rotulo, avisos){
  const prim = primeiroArquivo(arqs), res = {};
  if (!prim) return res;
  let p;
  try { p = await abrirPasta(await prim.ler()); }
  catch (e) { avisos.push("Não foi possível abrir o arquivo de amostra " + prim.caminho + ": " + e.message); return res; }
  for (const k of chaves) {
    if (!USA_AMOSTRA.has(k)) continue;
    const [aba, prom] = ABA_DA_CHAVE[k];
    const t = await tLerAba(p, aba, prom);
    if (t == null) { avisos.push("O arquivo de amostra (" + rotulo + ") não tem a aba " + aba); res[k] = []; }
    else res[k] = t.cols.slice();
  }
  return res;
}
// lê um gerencial uma vez e calcula as linhas dele em todas as tabelas
async function processarGerencial(arq, amostra, amostraEco, colsEco, avisos){
  const p = await abrirPasta(await arq.ler()), nome = arq.nome, res = {}, abas = {};
  const aba = async (n, prom = true) => { const k = n + "|" + prom; if (!(k in abas)) abas[k] = await tLerAba(p, n, prom); return abas[k]; };
  let src = await aba("CRONOGRAMA");
  if (src == null) avisos.push("Sem a aba CRONOGRAMA (não entrou na fResumoCronograma2): " + arq.caminho);
  else res.CRON = blocoCron(src, nome);
  const dg = dataGerencial(nome);
  if (dg != null) {
    const hist = dg < dS(2025, 4, 1).n, novo = dg > dS(2025, 3, 1).n;
    if (hist || novo) {
      src = await aba("(BI) CONTROLE");
      if (src == null) avisos.push("Sem a aba (BI) CONTROLE (não entrou na fResumoEconômico): " + arq.caminho);
      else {
        let linhas = [];
        if (hist) linhas = linhas.concat(blocoEco(false, amostraEco, colsEco, src));
        if (novo) linhas = linhas.concat(blocoEco(true, COLUNAS_ECO_NOVO, colsEco, src));
        res.ECO = linhas;
      }
    }
  }
  for (const k of CHAVES_G) {
    if (!qualifica(k, nome)) continue;
    const [nomeAba, prom] = ABA_DA_CHAVE[k];
    src = await aba(nomeAba, prom);
    if (src == null) { avisos.push("Sem a aba " + nomeAba + " (não entrou na tabela " + k + "): " + arq.caminho); continue; }
    const t = extrair(k, src, nome, amostra);
    res[k] = { cols: t.cols, rows: t.rows };
  }
  return res;
}
async function processarCurva(arq, amostra, avisos){
  const p = await abrirPasta(await arq.ler()), nome = arq.nome, res = {}, abas = {};
  for (const k of CHAVES_C) {
    if (!qualifica(k, nome)) continue;
    const [nomeAba, prom] = ABA_DA_CHAVE[k], ck = nomeAba + "|" + prom;
    if (!(ck in abas)) abas[ck] = await tLerAba(p, nomeAba, prom);
    const src = abas[ck];
    if (src == null) { avisos.push("Sem a aba " + nomeAba + " (não entrou na tabela " + k + "): " + arq.caminho); continue; }
    const t = extrair(k, src, nome, amostra);
    res[k] = { cols: t.cols, rows: t.rows };
  }
  return res;
}

/* ---------- todas as tabelas ----------
   fontes = { gerenciais, curva }; progresso(etapa, feitos, total, texto) */
async function gerarTabelas(fontes, opcoes, avisos, progresso){
  opcoes = opcoes || {};
  const banco = await abrirBancoCache();
  const meta = opcoes.refazer ? {} : (await idb(banco, "meta", "readonly", s => s.get("meta")) || {});
  const saidas = {}, info = {};
  const avisa = progresso || (() => {});
  const lerCache = c => idb(banco, "arquivos", "readonly", s => s.get(c));
  const gravarCache = (c, d) => idb(banco, "arquivos", "readwrite", s => s.put(d, c));

  // ---------- gerenciais ----------
  avisa("gerenciais", 0, 0, "listando os gerenciais…");
  const todosG = await fontes.gerenciais.listar(), arqs = visiveis(todosG);
  const amostra = await lerAmostras(todosG, CHAVES_G, "gerenciais", avisos);
  // amostra do fResumoEconômico: 1º arquivo histórico (antes de 04/2025), aba (BI) CONTROLE
  let amostraEco = [];
  const arqEco = arqs.find(a => { const dg = ehExcel(a.nome) ? dataGerencial(a.nome) : null; return dg && dg < dS(2025, 4, 1).n; });
  if (arqEco) { const t = await tLerAba(await abrirPasta(await arqEco.ler()), "(BI) CONTROLE", true); amostraEco = t ? t.cols.slice() : []; }
  const colsEco = COLUNAS_ECO.slice();
  for (const n of amostraEco) { const ns = nomeSaidaEco(n, false); if (colsEco.indexOf(ns) < 0) colsEco.push(ns); }
  const assinaturaG = JSON.stringify([VERSAO_MOTOR, amostra, amostraEco]);
  const metaGOk = meta.assinaturaG === assinaturaG;
  const porTabela = {}; ["CRON", "ECO"].concat(CHAVES_G).forEach(k => porTabela[k] = []);
  let lidos = 0, t0 = Date.now();
  for (let i = 0; i < arqs.length; i++) {
    const a = arqs[i];
    if (!ehExcel(a.nome)) { avisos.push("Arquivo ignorado (não é Excel): " + a.caminho); continue; }
    let dados = opcoes.refazer || !metaGOk ? null : await lerCache(a.caminho);
    let res;
    if (!dados || dados.mod !== a.mod) {
      avisa("gerenciais", i + 1, arqs.length, a.nome);
      try { res = await processarGerencial(a, amostra, amostraEco, colsEco, avisos); }
      catch (e) { avisos.push("NÃO FOI POSSÍVEL LER (ficou de fora desta vez): " + a.caminho + " | Motivo: " + e.message); continue; }
      await gravarCache(a.caminho, { mod: a.mod, res: codRes(res) });
      lidos++;
    } else res = decRes(dados.res);
    for (const k in res) porTabela[k].push([a.caminho, res[k]]);
  }
  info.gerenciais = { total: arqs.length, lidos, segundos: Math.round((Date.now() - t0) / 1000) };
  meta.assinaturaG = assinaturaG;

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

  // ---------- Curva das Obras ----------
  if (!fontes.curva) avisos.push("Pasta da Curva das Obras não encontrada (tabelas da Curva não foram geradas).");
  else {
    avisa("curva", 0, 0, "listando a Curva das Obras…");
    const todosC = await fontes.curva.listar(), arqsC = visiveis(todosC);
    const amostraC = await lerAmostras(todosC, CHAVES_C, "Curva 2025", avisos);
    const assinaturaC = JSON.stringify([VERSAO_MOTOR, amostraC, CHAVES_C]);      // tabela nova da Curva = relê a Curva
    const metaCOk = meta.assinaturaC === assinaturaC;
    const porC = {}; CHAVES_C.forEach(k => porC[k] = []);
    lidos = 0; t0 = Date.now();
    for (let i = 0; i < arqsC.length; i++) {
      const a = arqsC[i];
      if (!ehExcel(a.nome)) { avisos.push("Arquivo ignorado na Curva 2025 (não é Excel): " + a.caminho); continue; }
      let dados = opcoes.refazer || !metaCOk ? null : await lerCache(a.caminho);
      let res;
      if (!dados || dados.mod !== a.mod) {
        avisa("curva", i + 1, arqsC.length, a.nome);
        try { res = await processarCurva(a, amostraC, avisos); }
        catch (e) { avisos.push("NÃO FOI POSSÍVEL LER (ficou de fora desta vez): " + a.caminho + " | Motivo: " + e.message); continue; }
        await gravarCache(a.caminho, { mod: a.mod, res: codRes(res) });
        lidos++;
      } else res = decRes(dados.res);
      for (const k in res) porC[k].push([a.caminho, res[k]]);
    }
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
  }
  await idb(banco, "meta", "readwrite", s => s.put(meta, "meta"));
  banco.close();
  return { saidas, info };
}
