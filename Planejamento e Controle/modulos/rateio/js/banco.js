/* =====================================================================
   RATEIO BACKOFFICE — Banco de dados\Planejamento e Controle\Rateio Backoffice
     meses\aaaa-mm.json   o mês (Calculadora: centros, critérios, obras, pontuais, percentuais)
     sap\aaaa-mm.json     extração usada no fechamento do mês (só os centros do backoffice, só o mês)
     sap\atual.json       última extração importada (centros do backoffice, ano todo)
     cadastro.json        diagramas (Diagramas0), descrições dos centros e escolhas (classes da nota)
   Nada roda sozinho: lê ao abrir a página e grava só quando você confirma.
   ===================================================================== */
const PASTA_BD = "Rateio Backoffice", PASTA_SECAO = "Planejamento e Controle";

// a pasta conectada pode ser o Banco de dados, a Planejamento e Controle dele ou a própria Rateio Backoffice
// a pasta achada fica guardada (a referência é "viva": arquivos novos aparecem nela); só leitura usa a guardada
let bancoAchado = null;
const subAchadas = new WeakMap();
// Abrir na hora (24/11/2026): enquanto a tela mostra só o retrato (última abertura), nada é gravado
const AVISO_RETRATO = "a tela ainda mostra os dados da última abertura. Aguarde o aviso “atualizando…” desaparecer (ou libere a pasta no aviso abaixo) e tente novamente";
async function dirBanco(criar){
  if (criar && S.soRetrato) throw new Error(AVISO_RETRATO);
  const bd = S.pastas.bd;
  if (!criar && bancoAchado && bancoAchado.bd === bd) return bancoAchado.h;
  const h = await (async () => {
    if (bd.name === PASTA_BD) return bd;
    if (bd.name === PASTA_SECAO) return bd.getDirectoryHandle(PASTA_BD, { create: !!criar });
    try { return await bd.getDirectoryHandle(PASTA_BD); } catch (e) {}   // estrutura antiga (Banco de dados\Rateio Backoffice)
    const secao = await bd.getDirectoryHandle(PASTA_SECAO, { create: !!criar });
    return secao.getDirectoryHandle(PASTA_BD, { create: !!criar });
  })();
  bancoAchado = { bd, h };
  return h;
}
async function subdir(dir, nome, criar){
  const m = subAchadas.get(dir);
  if (!criar && m && m[nome]) return m[nome];
  const h = await dir.getDirectoryHandle(nome, { create: !!criar });
  if (!subAchadas.has(dir)) subAchadas.set(dir, {});
  subAchadas.get(dir)[nome] = h;
  return h;
}
async function lerJson(dir, nome){
  try { const f = await (await dir.getFileHandle(nome)).getFile(); let t = await f.text(); if (t.charCodeAt(0) === 0xFEFF) t = t.slice(1); return JSON.parse(t); }
  catch (e) { return null; }
}
async function gravarJson(dir, nome, obj){
  if (S.soRetrato) throw new Error(AVISO_RETRATO);   // Abrir na hora (24/11/2026)
  const fh = await dir.getFileHandle(nome, { create: true });
  const w = await fh.createWritable(); await w.write(JSON.stringify(obj)); await w.close();
}

// abre o banco: meses e cadastro (as extrações do SAP são lidas só quando uma tela precisa)
// Abrir na hora (24/11/2026): lê primeiro tudo o que a tela e o plano do ano usam (meses, cadastro, plano,
// extração atual e as extrações dos meses em aberto) e só depois troca o estado de uma vez. Assim quem está
// olhando o retrato nunca vê a tela pela metade. antesDeTrocar (opcional) espera um momento seguro para a troca.
let planoDoBanco, bancoComFalha = false;
async function abrirBanco(antesDeTrocar){
  let raiz;
  try { raiz = await dirBanco(false); } catch (e) { return false; }
  const meses = {}, sapMes = {}; let falha = false;
  // tudo ao mesmo tempo: meses, cadastro e (já adiantando) a extração atual do SAP, que o cálculo do ano vai pedir
  const atual = lerSap("atual.json");
  const cad = lerJson(raiz, "cadastro.json"), modelo = raiz.getFileHandle("modelo-nd.xlsx").then(() => true, () => false);
  try {
    const dm = await subdir(raiz, "meses", false), nomes = [];
    for await (const e of dm.values()) if (e.kind === "file" && /^\d{4}-\d{2}\.json$/.test(e.name)) nomes.push(e.name);
    (await Promise.all(nomes.map(n => lerJson(dm, n)))).forEach(d => { if (d && d.mes) meses[d.mes] = d; else falha = true; });
  } catch (e) { falha = true; }
  // plano do ano (o mesmo arquivo que prepararAno lia)
  const base = Object.keys(meses).sort().filter(k => !(meses[k].origem || {}).base).pop();
  const plano = base ? lerJson(raiz, "plano-" + base.slice(0, 4) + ".json") : Promise.resolve(null);
  // extração dos meses em aberto e dos que o plano vai criar (sem arquivo = null, como antes)
  const ks = [];
  new Set(Object.keys(meses).map(k => +k.slice(0, 4))).forEach(a => { for (let m = 1; m <= 12; m++) { const k = chaveMes(a, m); if (!meses[k] || aberto(meses[k])) ks.push(k); } });
  (await Promise.all(ks.map(k => lerSap(k + ".json")))).forEach((v, i) => sapMes[ks[i]] = v);
  const cadastro = (await cad) || { diagramas: [], centros: {}, gruposNd: CLASSES_ND_PADRAO.slice() };
  const temModelo = await modelo, planoLido = await plano, sapAtualLido = await atual;
  if (antesDeTrocar && !Object.keys(meses).length) return false;   // com o retrato na tela: não troca por um banco vazio
  if (antesDeTrocar) await antesDeTrocar();
  // troca de uma vez (sem esperar nada no meio)
  S.meses = meses; S.sapMes = sapMes; S.sapAtual = sapAtualLido; S.notas = {};
  S.cadastro = cadastro;
  if (Array.isArray(S.cadastro.gruposNd)) S.gruposNd = S.cadastro.gruposNd;
  S.temModeloNd = temModelo;
  planoDoBanco = planoLido; bancoComFalha = falha;
  return Object.keys(S.meses).length > 0;
}

/* ---------- ABRIR NA HORA (24/11/2026) ----------
   O que foi lido por último (meses já montados com o plano, cadastro, plano, extrações dos meses e notas) fica
   guardado no navegador. Ao abrir, a tela aparece na hora com esse retrato; a leitura da pasta vem logo depois.
   A extração atual (grande) não entra no retrato: fica no cache do arquivo (UC.lerComCache) e é usada daí.
   Gravar nunca parte do retrato (dirBanco/gravarJson recusam enquanto S.soRetrato). */
const CH_RETRATO = "rateio:retrato", CH_SAP_ATUAL = "rateio:sapAtual";
function guardarRetrato(){
  if (!window.UC || !UC.cache) return;
  UC.cache.gravar(CH_RETRATO, { v: 1, em: new Date().toISOString(), meses: S.meses, cadastro: S.cadastro, gruposNd: S.gruposNd,
    temModeloNd: S.temModeloNd, plano: S.plano, sapMes: S.sapMes, notas: S.notas || {} });
}
async function usarRetrato(){
  if (!window.UC || !UC.cache) return false;
  const r = await UC.cache.ler(CH_RETRATO);
  if (!r || r.v !== 1 || !r.meses || !Object.keys(r.meses).length) return false;
  S.meses = r.meses; S.sapMes = r.sapMes || {}; S.notas = r.notas || {}; S.plano = r.plano || null;
  S.cadastro = r.cadastro || { diagramas: [], centros: {}, gruposNd: CLASSES_ND_PADRAO.slice() };
  S.gruposNd = Array.isArray(r.gruposNd) ? r.gruposNd : CLASSES_ND_PADRAO.slice();
  S.temModeloNd = !!r.temModeloNd;
  return true;
}
// extração atual da última leitura (sem conferir o arquivo): só para a tela do retrato
async function sapAtualDoRetrato(){
  if (!window.UC || !UC.cache || S.sapAtual !== undefined) return;
  const c = await UC.cache.ler(CH_SAP_ATUAL);
  if (c && c.v && S.soRetrato && S.sapAtual === undefined) S.sapAtual = c.v;
}
// leitura em andamento: quem pede o mesmo arquivo ao mesmo tempo espera a mesma leitura (o pré-carregamento não lê duas vezes)
const lendoSap = new Map();
function lerSap(nome){
  if (!lendoSap.has(nome)) lendoSap.set(nome, (async () => { try {
    const dir = await subdir(await dirBanco(false), "sap", false);
    // Abrir na hora (24/11/2026): a extração atual (grande) só é lida de novo quando o arquivo muda
    if (nome === "atual.json" && window.UC && UC.lerComCache) {
      const f = await (await dir.getFileHandle(nome)).getFile();
      return await UC.lerComCache(CH_SAP_ATUAL, f, async a => { let t = await a.text(); if (t.charCodeAt(0) === 0xFEFF) t = t.slice(1); return JSON.parse(t); });
    }
    return await lerJson(dir, nome); } catch (e) { return null; } finally { lendoSap.delete(nome); } })());
  return lendoSap.get(nome);
}
async function sapDoMes(k){
  if (k in S.sapMes) return S.sapMes[k];
  const memo = S.sapMes, v = await lerSap(k + ".json");
  if (!(k in memo)) memo[k] = v;
  return memo[k];
}
async function sapAtual(){
  if (S.sapAtual !== undefined) return S.sapAtual;
  const v = await lerSap("atual.json");
  if (S.sapAtual === undefined) S.sapAtual = v;
  return S.sapAtual;
}
async function salvarCadastro(){
  S.cadastro.gruposNd = S.gruposNd;
  await gravarJson(await dirBanco(true), "cadastro.json", S.cadastro);
}
const centrosBackoffice = () => { const s = new Set(); Object.values(S.meses).forEach(d => d.centros.forEach(c => s.add(c.centro))); return s; };
const enxugar = l => ({ centro: l.centro, classe: l.classe, descClasse: l.descClasse, valor: l.valor, periodo: l.periodo, exercicio: l.exercicio, doc: l.doc, texto: l.texto, usuario: l.usuario, entrada: l.entrada, lancamento: l.lancamento });

/* ---------------------------------------------------------------------
   CARGA INICIAL (uma vez): Calculadoras + extração de cada fechamento + diagramas
   --------------------------------------------------------------------- */
async function fazerCarga(){
  const falhas = [], meses = {}, fotos = {};
  let diagramas = null;
  carregando(true, "Lendo as Calculadoras…");
  try {
    const arqs = [];
    for await (const e of S.pastas.calc.values()) if (e.kind === "file" && /\.xlsx$/i.test(e.name) && !/^~\$/.test(e.name)) arqs.push(e);
    arqs.sort((a, b) => a.name.localeCompare(b.name, "pt-BR", { numeric: true }));
    for (const e of arqs) {
      if (/RESQU/i.test(normalizar(e.name))) continue;   // a Calculadora de resíquios é igual à do mês
      $("carregando").textContent = "Lendo " + e.name + "…";
      try { const d = await lerCalculadora(await e.getFile()); if (!meses[d.mes]) { d.conferencia = conferirMes(d); meses[d.mes] = d; } }
      catch (err) { falhas.push(e.name + ": " + err.message); }
    }
    const ks = Object.keys(meses).sort();
    for (const k of ks) {
      $("carregando").textContent = "Lendo a extração do fechamento de " + nomeMes(k) + " (arquivo grande)…";
      try {
        const h = await acharReclassificacao(k);
        if (!h) { falhas.push(nomeMes(k) + ": não foi encontrada a Reclassificação do mês"); continue; }
        const ultimo = k === ks[ks.length - 1];
        const r = await lerExtracaoDaReclassificacao(await h.getFile(), ultimo);
        const cs = new Set(meses[k].centros.map(c => c.centro)), per = +k.slice(5, 7), ano = +k.slice(0, 4);
        fotos[k] = { mes: k, arquivo: r.arquivo, exportUsado: r.exportUsado, linhas: r.linhas.filter(l => cs.has(l.centro) && l.periodo === per && (!l.exercicio || l.exercicio === ano)).map(enxugar) };
        if (ultimo) diagramas = r.diagramas;
      } catch (err) { falhas.push(nomeMes(k) + ": " + err.message); }
    }
  } finally { carregando(false); }
  S.carga = { meses, fotos, diagramas, falhas };
  desenharCarga();
}
async function gravarCarga(){
  const c = S.carga, ks = Object.keys(c.meses).sort();
  if (!confirm("Gravar no Banco de dados\\" + PASTA_SECAO + "\\" + PASTA_BD + ":\n• " + ks.length + " meses (" + ks.map(nomeMes).join(", ") + ")\n• a extração do SAP de cada fechamento\n• " + (c.diagramas ? c.diagramas.length : 0) + " diagramas\n\nSe algum mês já existir no banco, ele será substituído.")) return;
  if ((await permissao(S.pastas.bd, "readwrite", true)) !== "granted") { mensagem("erro", "Sem permissão de gravação na pasta Banco de dados."); return; }
  carregando(true, "Gravando no banco…");
  try {
    const raiz = await dirBanco(true), dm = await subdir(raiz, "meses", true), ds = await subdir(raiz, "sap", true);
    for (const k of ks) {
      const d = Object.assign({}, c.meses[k]); d.conferenciaNaCarga = d.conferencia; delete d.conferencia;
      await gravarJson(dm, k + ".json", d);
      if (c.fotos[k]) await gravarJson(ds, k + ".json", c.fotos[k]);
    }
    S.cadastro = S.cadastro || { centros: {} };
    if (c.diagramas) S.cadastro.diagramas = c.diagramas;
    S.cadastro.gruposNd = S.gruposNd;
    await gravarJson(raiz, "cadastro.json", S.cadastro);
    mensagem("ok", "Carga gravada no banco.");
    S.carga = null;
    await abrirBanco(); entrarNoMes(ks[ks.length - 1]);
  } catch (e) { mensagem("erro", "Falha ao gravar: " + e.message); }
  finally { carregando(false); }
}

/* ---------------------------------------------------------------------
   IMPORTAR EXTRAÇÃO DO SAP (botão; escolhe o arquivo na hora, sem pasta conectada)
   --------------------------------------------------------------------- */
async function importarExtracao(arquivo){
  carregando(true, "Lendo " + arquivo.name + "…");
  try {
    const r = await lerExtracaoSap(arquivo, null), cs = centrosBackoffice();
    const dt = dataDoExport(arquivo.name);
    const atual = { arquivo: arquivo.name, data: dt ? dt.texto : new Date(arquivo.lastModified).toLocaleString("pt-BR"), importadoEm: new Date().toISOString(),
      linhas: r.linhas.filter(l => cs.has(l.centro)).map(enxugar), outrosCentros: {} };
    // centros que vieram na extração mas não estão no rateio: só o resumo (para o botão Incluir centro)
    r.linhas.forEach(l => { if (cs.has(l.centro) || !RX_CENTRO.test(l.centro)) return;
      const o = atual.outrosCentros[l.centro] || (atual.outrosCentros[l.centro] = { descricao: (r.descricoes[l.centro] || {}).descricao || "", valor: 0, n: 0 });
      o.valor += l.valor; o.n++; });
    // descrições dos centros vêm do SAP
    S.cadastro.centros = S.cadastro.centros || {};
    Object.entries(r.descricoes).forEach(([cc, x]) => { if (cs.has(cc)) S.cadastro.centros[cc] = x; });
    if (!confirm("Guardar no banco a extração " + arquivo.name + " (" + fmtR(atual.linhas.length) + " lançamentos dos centros do backoffice)?")) return;
    const raiz = await dirBanco(true);
    await gravarJson(await subdir(raiz, "sap", true), "atual.json", atual);
    await salvarCadastro();
    S.sapAtual = atual;
    // meses em aberto passam a usar os custos da extração nova
    for (const k of Object.keys(S.meses).filter(k => aberto(S.meses[k]))) await recalcularMes(k);
    mensagem("ok", "Extração guardada: " + atual.data + ".");
  } catch (e) { mensagem("erro", "Não foi possível importar: " + e.message); }
  finally { carregando(false); desenhar(); }
}
function dataDoExport(nome){
  const m = String(nome).match(/EXPORT_(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})/i);
  return m ? { ordem: m[1] + m[2] + m[3] + m[4] + m[5], texto: m[3] + "/" + m[2] + "/" + m[1] + " às " + m[4] + ":" + m[5] } : null;
}

// Reclassificação usada em cada mês: janeiro é a da Bruna; os demais, "Reclassificacao Backoffice" + mês
const ABREV = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
function ehReclassDoMes(nome, m){
  const n = normalizar(nome).replace(/\.XLSX$/, "");
  if (m === 1) return n === "RECLASSIFICACAO BACKOFFICEJAN - BRUNA";
  return n === "RECLASSIFICACAO BACKOFFICE" + normalizar(ABREV[m - 1]);
}
async function acharReclassificacao(chave){
  const m = +chave.slice(5, 7);
  for await (const e of S.pastas.rec.values()) {
    if (e.kind !== "directory") continue;
    const mm = e.name.match(/^\s*(\d{1,2})\s*-/);
    if (!mm || +mm[1] !== m) continue;
    for await (const f of e.values()) if (f.kind === "file" && ehReclassDoMes(f.name, m)) return f;
  }
  return null;
}
