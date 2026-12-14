/* Melhorias do teste crítico de 04/12/2026 — PUBLICADO 04/12/2026.
   Base do Dashboard em até 60 segundos (atualização incremental, botão "Reler tudo") — PUBLICADO 09/12/2026 (conversa "Publicações"). */
/* =====================================================================
   BASE DO DASHBOARD — página do bloco (pastas, atualização, conferência, portfólio)
   Motor: valores/tabelas/regras/motor/gravar/fontes (iguais à versão Python).
   Nada roda com a página fechada: a página só lê/grava quando aberta e quando você clica.
   ===================================================================== */
// $ e esc vêm do gerencial/js/xlsx.js
// A BaseDashboard_v2.xlsx é gravada na pasta escolhida em "3. Onde salvar a base" (a que o Power BI lê: Pública › Planejamento e Controle),
// com cópia da anterior no Banco de dados antes de gravar por cima.
const NOME_BASE = "BaseDashboard_v2.xlsx", NOME_MODELO = "BaseDashboard_v2 (modelo).xlsx", NOME_CADASTRO = "Cadastro de Obras.xlsx";
const NOME_EQUIPE = "Planejamento e controle - Planejamento e Controle - Urba", NOME_DASH = "Dashboard Gestão de Obras";
const CAMINHO_BANCO = ["00 - Projeto Urba Conectada", "Banco de dados", "Planejamento e Controle", "Base do Dashboard"];
const PASTA_COPIAS = "copias da base", ARQ_ESTADO = "estado.json", ARQ_CONHEC_ULT = "conhecimento (última lida).json";
const MESES_PT = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const PORTFOLIO_FORA_OBRA = new Set(["vila america", "são roque"]);
const PORTFOLIO_FORA_EMPREENDIMENTO = new Set(["araucárias", "atlanta", "bem viver campos", "bem viver prudente", "essência urba prudente",
  "estilo urba prudente ", "estilo urba uberaba", "giardino bianco", "jd. bem viver", "jd. tulipas", "reserva macaúba", "reserva regatas",
  "residencial elvira", "smart urba uberaba", "urba uberaba (estilo/ess./viver)"]);

/* ---------------- pastas ---------------- */
/* 3 conexões:
     1. pasta da equipe → dentro: Dashboard Gestão de Obras (lê Gerenciais, Curva das Obras e Cadastro de Obras)
        e 00 - Projeto Urba Conectada › Banco de dados › Planejamento e Controle › Base do Dashboard (modelo, situação, cópias da base)
     2. base de conhecimento (só lê; pode pular)
     3. onde salvar a base → grava a BaseDashboard_v2.xlsx (a que o Power BI lê)
   Por baixo, o resto do código usa S.h.dash, S.h.banco e S.h.publica (= onde salvar). */
async function subpasta(h, nomes){ for (const n of nomes) h = await h.getDirectoryHandle(n); return h; }
const PASTAS = [
  { k: "equipe", nome: "1. Gerenciais e Curva das Obras (pasta da equipe)", obrig: true, modo: "readwrite",
    escolher: "OneDrive - MRV › " + NOME_EQUIPE + " (a pasta de cima, que tem dentro “" + NOME_DASH + "” e “00 - Projeto Urba Conectada”)",
    praque: "Desta pasta, a página lê todos os gerenciais, todas as Curvas das Obras e o Cadastro de Obras (não muda nada neles). No Banco de dados, dentro dela, a página guarda a situação e as cópias de segurança da base.",
    confere: async h => {
      let dash, banco;
      try { dash = await h.getDirectoryHandle(NOME_DASH); await dash.getDirectoryHandle("Gerenciais"); }
      catch (e) {
        if (h.name === NOME_DASH || /^00 - Projeto (Urba|Produção) Conectada$/.test(h.name)) return "a pasta escolhida foi “" + h.name + "”, que fica dentro da pasta da equipe. Clique em Trocar e escolha a pasta de cima: “" + NOME_EQUIPE + "”";
        return "esta não é a pasta da equipe (não tem “" + NOME_DASH + "” com Gerenciais dentro). Clique em Trocar e escolha “" + NOME_EQUIPE + "”";
      }
      try { banco = await subpasta(h, CAMINHO_BANCO); await banco.getFileHandle(NOME_MODELO); }
      catch (e) { return "o modelo da base não foi encontrado em " + CAMINHO_BANCO.join(" › ") + ". Avise o responsável pela ferramenta"; }
      S.h.dash = dash; S.h.banco = banco;
      return "";
    } },
  { k: "conhec", nome: "2. Base de conhecimento (pode pular)", obrig: false, modo: "read",
    escolher: "OneDrive - MRV › Shortcuts › BASE DE CONHECIMENTO DE OBRA - Geral",
    praque: "Desta pasta vêm as lições aprendidas (aba Base de conhecimento da base). Se não conectar, a base usa a última versão que já foi lida.",
    confere: async h => (await acharConhecimento(h)) ? "" : "o " + ARQ_CONHECIMENTO + " não foi encontrado nesta pasta. Clique em Trocar e escolha “BASE DE CONHECIMENTO DE OBRA - Geral”" },
  { k: "salvar", nome: "3. Onde salvar a base", obrig: true, modo: "readwrite",
    escolher: "OneDrive - MRV › Pública › Planejamento e Controle (a pasta onde está a " + NOME_BASE + " que o Power BI lê)",
    praque: "Aqui a página grava a " + NOME_BASE + ", por cima da anterior, e o Power BI passa a mostrar os números novos. Antes de gravar, ela guarda uma cópia da anterior no Banco de dados.",
    confere: async h => {
      if (h.name === NOME_EQUIPE || h.name === NOME_DASH || /^00 - Projeto (Urba|Produção) Conectada$/.test(h.name))
        return "a pasta escolhida foi “" + h.name + "”, que é da equipe, e não a do Power BI. Clique em Trocar e escolha Pública › Planejamento e Controle";
      S.h.publica = h;
      S.semBase = !(await lerArquivo(h, NOME_BASE));
      return "";
    } }];
const nomePasta = p => p.nome.replace(/^\d+\.\s*/, "");   // nome sem o número fixo (o número vem da posição na tela)
const S = { h: {}, est: {}, estado: null, base: null, cad: null, comparar: false, rodando: false, mesSel: "", soRetrato: false, kBase: null, kCad: null };
const temPasta = !!window.showDirectoryPicker;

function bancoPastas(){
  return new Promise((res, rej) => {
    const rq = indexedDB.open("apuracaoObras", 2);
    rq.onupgradeneeded = () => { const db = rq.result; if (!db.objectStoreNames.contains("pastas")) db.createObjectStore("pastas"); if (!db.objectStoreNames.contains("indice")) db.createObjectStore("indice"); };
    rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error);
  });
}
async function dbGet(k){ try { const db = await bancoPastas(); return await new Promise(r => { const g = db.transaction("pastas").objectStore("pastas").get(k); g.onsuccess = () => r(g.result || null); g.onerror = () => r(null); }); } catch (e) { return null; } }
async function dbPut(k, v){ try { const db = await bancoPastas(); await new Promise(r => { const tx = db.transaction("pastas", "readwrite"); tx.objectStore("pastas").put(v, k); tx.oncomplete = r; tx.onerror = r; }); } catch (e) {} }
async function permissao(h, modo, pedir){
  try { let p = await h.queryPermission({ mode: modo }); if (p !== "granted" && pedir) p = await h.requestPermission({ mode: modo }); return p; } catch (e) { return "denied"; }
}

function mensagem(tipo, texto){
  const d = document.createElement("div");
  d.className = "m-" + tipo; d.textContent = texto; d.title = "Clique para fechar"; d.onclick = () => d.remove();
  $("msgs").appendChild(d); setTimeout(() => d.remove(), tipo === "ok" ? 8000 : 25000);
}
function carregando(sim, txt){ $("carregando").hidden = !sim; if (txt) $("carregando").textContent = txt; }
function irPara(t){ document.body.className = "tela-" + t + (document.body.classList.contains("so-tabela") ? " so-tabela" : ""); window.scrollTo(0, 0); }

/* 25/11/2026: a pasta 1 é a pasta da equipe. Com o acesso-pastas.js, a linha antiga dela some e entra o bloco
   da pasta da equipe (Permitir / Conectar). Ela só volta se a pasta da equipe não tiver o Dashboard ("falta"). */
const linhaEquipe = p => p.k !== "equipe" || !window.UCPastas || S.blocoEquipe === "falta" || S.est.equipe === "ok";
async function blocoEquipe(){
  if (!window.UCPastas || S.est.equipe === "ok") return;
  S.blocoEquipe = await UCPastas.bloco({ antes: $("listaPastas"), chaves: ["dashGerenciais", "dashCurva", "bancoDeDados"], usa: "Gerenciais, Curva das Obras e Banco de dados" });
  if (S.blocoEquipe === "falta") desenharPastas();
}
function desenharPastas(){
  const pend = PASTAS.filter(p => linhaEquipe(p) && S.h[p.k] && S.est[p.k] === "pedir");
  // 04/12/2026 (item 22): numeração pelos passos que aparecem na tela (sem a pasta da equipe, começava no 2)
  $("listaPastas").innerHTML = (pend.length > 1 ? '<div class="liberar-todas"><span>' + pend.length + ' pastas esperando liberação de acesso</span>' +
    '<button class="bt bt--forte" id="btnLiberarTodas">Liberar acesso a todas</button></div>' : "") + PASTAS.filter(linhaEquipe).map((p, i) => {
    const h = S.h[p.k], e = S.est[p.k] || "";
    const st = !temPasta ? "este navegador não permite conectar pastas (use o Edge atualizado)" : !h ? "não conectada" :
      e === "ok" ? "✓ conectada: " + h.name + (p.k === "salvar" && S.semBase ? " · atenção: esta pasta ainda não tem a " + NOME_BASE + " (confira se é a pasta do Power BI)" : "") : e === "pedir" ? h.name + " · clique em Liberar acesso" : h.name + " · " + e;
    return '<div class="pasta' + (e === "ok" ? " ok" + (p.k === "salvar" && S.semBase ? " aviso" : "") : h && e !== "pedir" ? " erro" : "") + (p.obrig ? "" : " opc") + '"><div><b>' + esc((i + 1) + ". " + nomePasta(p)) + "</b>" +
      '<span class="pasta__lin"><i>O que escolher:</i> ' + esc(p.escolher) + '</span><span class="pasta__lin"><i>Para quê:</i> ' + esc(p.praque) + "</span><em>" + esc(st) + "</em></div>" +
      '<button class="bt" data-con="' + p.k + '">' + (h ? "Trocar" : "Conectar") + "</button>" + (e === "pedir" ? '<button class="bt" data-lib="' + p.k + '">Liberar acesso</button>' : "") + "</div>";
  }).join("");
  $("listaPastas").querySelectorAll("[data-con]").forEach(b => b.onclick = () => conectar(b.dataset.con));
  $("listaPastas").querySelectorAll("[data-lib]").forEach(b => b.onclick = () => liberar(b.dataset.lib));
  if ($("btnLiberarTodas")) $("btnLiberarTodas").onclick = liberarTodas;
  $("btnContinuar").disabled = !PASTAS.every(p => !p.obrig || S.est[p.k] === "ok");
}
async function conferirPasta(p){
  const h = S.h[p.k];
  if (!h) { S.est[p.k] = ""; return; }
  if ((await permissao(h, p.modo, false)) !== "granted") { S.est[p.k] = "pedir"; return; }
  const erro = await p.confere(h);
  S.est[p.k] = erro || "ok";
}
async function conectar(k){
  const p = PASTAS.find(x => x.k === k);
  try {
    const h = await window.showDirectoryPicker({ id: "painel_" + k, mode: p.modo });
    S.h[k] = h; await conferirPasta(p);
    if (S.est[k] === "ok") await dbPut("painel_" + k, h); else mensagem("aviso", nomePasta(p) + ": " + S.est[k]);
  } catch (e) { if (e.name !== "AbortError") mensagem("erro", "Não foi possível conectar a pasta: " + e.message); }
  desenharPastas();
}
// botão "Trocar onde salvar" (detalhes e confirmação): escolhe a pasta 3 sem sair da página
async function trocarSalvar(){
  await conectar("salvar");
  if (S.est.salvar !== "ok") return irPara("conexao");
  desenharSituacao();
  lerBaseParaPortfolio().then(pintarPortfolio, () => {});
  mensagem("ok", "A base passa a ser salva em: " + S.h.publica.name);
}
async function liberar(k){ const p = PASTAS.find(x => x.k === k); if ((await permissao(S.h[k], p.modo, true)) === "granted") await conferirPasta(p); desenharPastas(); }
// um clique para todas as pastas já conectadas: o navegador mostra os pedidos um atrás do outro (se algum ficar, o botão continua para o resto)
async function liberarTodas(){
  for (const p of PASTAS.filter(x => S.h[x.k] && S.est[x.k] === "pedir"))
    if ((await permissao(S.h[p.k], p.modo, true)) === "granted") await conferirPasta(p);
  desenharPastas();
}

/* ---------------- arquivos ---------------- */
async function lerArquivo(dir, nome){ try { return await (await dir.getFileHandle(nome)).getFile(); } catch (e) { return null; } }
async function gravarArquivo(dir, nome, dados){ const fh = await dir.getFileHandle(nome, { create: true }); const w = await fh.createWritable(); await w.write(dados); await w.close(); }
async function lerJson(dir, nome){ const f = await lerArquivo(dir, nome); if (!f) return null; try { return JSON.parse(await f.text()); } catch (e) { return null; } }
const carimbo = () => { const d = new Date(), z = n => String(n).padStart(2, "0"); return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate()) + " " + z(d.getHours()) + z(d.getMinutes()); };
// fontes dos arquivos: Gerenciais (todos os anos) e Curva das Obras\<ano> a partir de 2025 (2024 fica só como histórico, como no Power Query)
async function fontesDosArquivos(){
  const dash = S.h.dash, ger = await dash.getDirectoryHandle("Gerenciais");
  let curva = null;
  try {
    const raiz = await dash.getDirectoryHandle("Curva das Obras"), anos = [];
    for await (const e of raiz.values()) if (e.kind === "directory" && /^\d{4}$/.test(e.name) && +e.name >= 2025) anos.push(e);
    anos.sort((a, b) => a.name < b.name ? -1 : 1);
    if (anos.length) curva = fonteJunta(anos.map(a => fonteDaPasta(a, "Curva das Obras/" + a.name)), "Curva das Obras");
  } catch (e) {}
  return { gerenciais: fonteDaPasta(ger, "Gerenciais"), curva };
}
// lista simples (nome + data) para saber o que chegou desde a última atualização
async function retratoArquivos(f){
  const r = {};
  for (const [k, fonte] of Object.entries(f)) if (fonte) for (const a of await fonte.listar()) if (!a.oculto && ehExcel(a.nome)) r[a.caminho] = a.mod;
  return r;
}

/* ---------------- cadastro (para o portfólio e a conferência) ---------------- */
const chaveObra = s => s == null ? "" : String(s).toLowerCase();
function linhaDe(t, col, obra){ const k = t.idx(col); if (k < 0) return -1; return t.rows.findIndex(r => chaveObra(r[k]) === chaveObra(obra)); }
function valorDe(t, i, col){ if (i < 0 || t.idx(col) < 0) return null; const v = t.rows[i][t.idx(col)]; return ehErro(v) ? null : v; }
// uma obra por Conexão BI (coluna Obra/Empreendimento), com os campos usados aqui
function obrasDoCadastro(tabs){
  const va = tabs["dValoresÁreas"], cri = tabs.dCRI, loc = tabs.dLocalizacaoObras, nomes = [], vistos = new Set();
  for (const [t, col] of [[loc, "Obra"], [va, "Obra"], [cri, "Empreendimento"]]) {
    const k = t.idx(col);
    for (const r of t.rows) { const o = r[k]; if (o != null && o !== "" && !vistos.has(chaveObra(o))) { vistos.add(chaveObra(o)); nomes.push(String(o)); } }
  }
  return nomes.map(o => {
    const iv = linhaDe(va, "Obra", o), ic = linhaDe(cri, "Empreendimento", o), il = linhaDe(loc, "Obra", o);
    let area = valorDe(va, iv, "ÁREA LOTEAMENTO REAL"); if (area == null) area = valorDe(va, iv, "ÁREA DO LOTEAMENTO");
    let data = valorDe(va, iv, "DATA FIM DE OBRA"); if (data == null) data = valorDe(cri, ic, "Tvo Contrato Cliente");
    return { conexao: o, empreendimento: il >= 0 ? String(valorDe(loc, il, "NomeFiltroObra") || "").trim() : "", tipo: String(valorDe(va, iv, "Tipo ") || ""),
      area: ehNum(area) ? numDe(area) : null, dataFim: ehNum(data) ? Math.floor(numDe(data)) : typeof data === "string" ? textoParaSerial(data.trim()) : null };
  });
}
async function lerCadastroAtual(){
  const f = await lerArquivo(S.h.dash, NOME_CADASTRO);
  if (!f) throw new Error("o " + NOME_CADASTRO + " não foi encontrado na pasta Dashboard Gestão de Obras");
  return lerCadastro(await f.arrayBuffer());
}

/* =====================================================================
   ATUALIZAÇÃO
   ===================================================================== */
const ETAPAS = [["ger", "Leitura dos gerenciais"], ["curva", "Leitura da Curva das Obras"], ["cad", "Cadastro de Obras"], ["conhec", "Base de conhecimento"],
  ["copia", "Cópia de segurança da base"], ["grava", "Gravação da base"], ["confere", "Conferência"]];
function etapa(k, sit){ S.etapas[k] = sit; desenharEtapas(); }
function desenharEtapas(){ $("etapas").innerHTML = ETAPAS.map(([k, t]) => '<li class="' + (S.etapas && S.etapas[k] || "") + '">' + esc(t) + "</li>").join(""); }
function progresso(fr, txt){ $("barraProg").hidden = false; $("barraProgI").style.width = Math.round(fr * 100) + "%"; $("progTxt").textContent = txt || ""; }

/* 09/12/2026 (publicado): atualização incremental (ver incremental.js).
   · a lista de arquivos é feita uma vez só (antes era feita de novo para o retrato);
   · Cadastro e base de conhecimento são lidos enquanto os gerenciais são juntados;
   · a cópia de segurança da base anterior é gravada enquanto a base nova é montada (e sempre antes de gravar por cima);
   · na gravação, só as abas cujos dados mudaram são escritas de novo.
   op.refazer = "Reler tudo": ignora a memória do navegador e faz tudo do zero. */
async function atualizar(semPerguntar, op){
  op = op && op.refazer ? op : {};
  if (S.rodando) return;
  if (S.soRetrato) return mensagem("aviso", "Aguarde a página terminar de ler a pasta (atualizando…) para atualizar a base.");   // Abrir na hora (24/11/2026)
  // pasta de salvar sem a base: confirma antes (evita gravar no lugar errado)
  if (semPerguntar !== true && !(await lerArquivo(S.h.publica, NOME_BASE)))
    return janela("Confirmar onde salvar", "<p>A pasta <b>" + esc(S.h.publica.name) + "</b> ainda não tem a <b>" + esc(NOME_BASE) + "</b>.</p><p>Se esta não é a pasta que o Power BI lê (Pública › Planejamento e Controle), clique em <b>Trocar onde salvar</b>.</p>",
      [{ t: "Trocar onde salvar", f: trocarSalvar }, { t: "Salvar aqui mesmo", forte: true, f: () => atualizar(true, op) }]);
  S.rodando = true; S.etapas = {}; desenharEtapas(); desenharSituacao();
  const t0 = Date.now(), avisos = [], problemas = [], info = [], tempos = {};
  const marca = (k, desde) => { tempos[k] = Math.round((Date.now() - desde) / 100) / 10; };
  let ok = false, saidas = null, resInfo = {}, retrato = {}, relGrav = {};
  // cronômetro ao vivo enquanto atualiza (cartão de tempo e linha de situação)
  const relogio = () => { const s = Math.floor((Date.now() - t0) / 1000), t = s < 60 ? s + " s" : Math.floor(s / 60) + " min " + String(s % 60).padStart(2, "0") + " s";
    $("kpiTempo").querySelector("b").textContent = t; $("kpiTempo").querySelector("span").textContent = "atualizando agora…"; $("sitTxt").textContent = "Atualizando a base… " + t; };
  relogio(); const idRelogio = setInterval(relogio, 1000);
  try {
    let tt = Date.now();
    const fontes = await fontesDosArquivos();
    // Cadastro de Obras e arquivo da base de conhecimento: começam a ser lidos já (o resultado só é usado depois)
    const cadP = lerCadastroAtual().then(c => ({ c }), e => ({ e }));
    const conhecP = (S.h.conhec && S.est.conhec === "ok")
      ? acharConhecimento(S.h.conhec).then(async fh => ({ t: await lerConhecimento(await (await fh.getFile()).arrayBuffer(), ARQ_CONHECIMENTO) }), e => ({ e }))
      : Promise.resolve(null);
    // cópia de segurança da base atual (as 3 últimas), no Banco de dados: começa já e é gravada ENQUANTO a base nova é montada (sempre antes de gravar por cima)
    const atual = await lerArquivo(S.h.publica, NOME_BASE);
    const copiaP = (async () => {
      if (!atual) return;
      const t1 = Date.now();
      const pc = await S.h.banco.getDirectoryHandle(PASTA_COPIAS, { create: true });
      await gravarArquivo(pc, "BaseDashboard_v2 " + carimbo() + ".xlsx", atual);
      const copias = [];
      for await (const e of pc.values()) if (e.kind === "file" && /^BaseDashboard_v2 \d{4}-\d{2}-\d{2} \d{4}\.xlsx$/.test(e.name)) copias.push(e.name);
      copias.sort();
      for (const n of copias.slice(0, -3)) { try { await pc.removeEntry(n); } catch (e) {} }
      marca("copia_de_seguranca", t1);
    })();
    copiaP.catch(() => {});
    etapa("ger", "rodando");
    const r = await gerarTabelas(fontes, { refazer: !!op.refazer }, avisos, (et, i, n, nome) => {
      if (et === "curva" && S.etapas.ger === "rodando") { etapa("ger", "ok"); etapa("curva", "rodando"); }
      progresso(et === "gerenciais" ? (n ? i / n : 0) * 0.6 : 0.6 + (n ? i / n : 0) * 0.15, (et === "gerenciais" ? "Gerenciais " : "Curva das Obras ") + (n ? i + " de " + n + " · " : "") + (nome || ""));
    });
    saidas = r.saidas; resInfo = Object.assign({}, r.info); delete resInfo.ms; tempos.partes_da_leitura_ms = r.info.ms; etapa("ger", "ok"); etapa("curva", fontes.curva ? "ok" : "erro");
    marca("gerenciais_e_curva", tt); tt = Date.now();
    retrato = await retratoArquivos(fontes);          // a mesma lista já feita acima (não lista a pasta de novo)
    // Cadastro de Obras (abas dValoresÁreas, dCRI, dLocalizacaoObras)
    etapa("cad", "rodando"); progresso(0.78, "Cadastro de Obras");
    let cad = null;
    const rc = await cadP;
    if (rc.c) { cad = rc.c; etapa("cad", "ok"); } else { avisos.push("Cadastro de Obras não usado (abas manuais ficaram como no modelo): " + rc.e.message); etapa("cad", "erro"); }
    // 09/12/2026: obra escrita sem acento no gerencial (ex.: "SOLAR DAS ACACIAS") recebe o nome do Cadastro ("Solar das Acácias"), para a conferência e o Power BI ligarem
    if (cad) { const ajustadas = acertarNomesPeloCadastro(saidas, cad, r.chaves); if (ajustadas.length) info.push("Nome da obra acertado pelo Cadastro de Obras (só acento ou maiúscula diferentes): " + ajustadas.join("; ") + "."); }
    // base de conhecimento: arquivo sincronizado; sem ele, a última lida
    etapa("conhec", "rodando"); progresso(0.8, "Base de conhecimento");
    let conhec = null;
    const rk = await conhecP;
    if (rk && rk.t) {
      try {
        conhec = rk.t;
        await gravarArquivo(S.h.banco, ARQ_CONHEC_ULT, JSON.stringify({ quando: new Date().toLocaleString("pt-BR"), cols: conhec.cols, rows: codLinhas(conhec.rows) }));
        info.push("Base de conhecimento lida do arquivo sincronizado.");
      } catch (e) { avisos.push("Base de conhecimento: não foi possível ler o arquivo sincronizado (" + e.message + ")."); }
    } else if (rk && rk.e) avisos.push("Base de conhecimento: não foi possível ler o arquivo sincronizado (" + rk.e.message + ").");
    else avisos.push("Base de conhecimento: a pasta da base de conhecimento não está conectada nesta máquina.");
    if (!conhec) {
      const u = await lerJson(S.h.banco, ARQ_CONHEC_ULT);
      if (u) { conhec = new T(u.cols, decLinhas(u.rows)); avisos.push("Base de conhecimento: usada a última versão lida (" + u.quando + ")."); }
    }
    if (conhec) saidas.dBaseConhecimento = conhec;
    etapa("conhec", conhec ? "ok" : "erro");
    marca("cadastro_e_conhecimento", tt); tt = Date.now();
    // gravação: só as abas que mudaram
    etapa("copia", "rodando"); etapa("grava", "rodando"); progresso(0.84, op.refazer ? "Montando a base inteira a partir do modelo…" : "Conferindo quais abas da base mudaram…");
    const modelo = await lerArquivo(S.h.banco, NOME_MODELO);
    if (!modelo) throw new Error("o " + NOME_MODELO + " não foi encontrado na pasta Base do Dashboard");
    const blob = await gravarBaseIncremental(modelo, saidas, avisos, { manuais: cad || undefined, tabelasExtra: conhec ? ["dBaseConhecimento"] : [],
      refazer: !!op.refazer, chaves: r.chaves, relatorio: relGrav, progresso: txt => progresso(0.88, txt) });
    marca("montagem_da_base", tt); tt = Date.now();
    try { await copiaP; etapa("copia", "ok"); }
    catch (e) { etapa("copia", "erro"); throw new Error("não foi possível guardar a cópia de segurança da base anterior (" + e.message + "). A base não foi gravada por cima."); }
    progresso(0.97, "Gravando a " + NOME_BASE + "…");
    try { await gravarArquivo(S.h.publica, NOME_BASE, blob); }
    catch (e) { throw new Error("não foi possível gravar a " + NOME_BASE + " (" + e.message + "). Se ela estiver aberta no Excel, feche-a e atualize novamente."); }
    marca("gravacao_do_arquivo", tt);
    etapa("grava", "ok"); S.semBase = false;
    // conferência
    etapa("confere", "rodando");
    const linhas = {}; for (const [nome] of SAIDAS) if (saidas[nome]) linhas[nome] = saidas[nome].rows.length;
    const antes = (S.estado && S.estado.linhas) || {};
    for (const [nome, aba] of SAIDAS) {
      const n = linhas[nome];
      if (TABELAS_V2.indexOf(nome) >= 0 && !n) problemas.push("A tabela " + nomeSimples(aba) + " saiu vazia.");
      if (antes[nome] && n != null && n < antes[nome] * 0.9) problemas.push("A tabela " + nomeSimples(aba) + " diminuiu de " + antes[nome] + " para " + n + " linhas.");
    }
    for (const a of avisos) (/^(NÃO FOI POSSÍVEL|Pasta|Base:|Cadastro|Não foi possível)/.test(a) ? problemas : info).push(a);
    const sem = cad ? obrasSemCadastro(saidas["fResumoEconômico"], cad) : [];
    if (sem.length) problemas.push("Obras nos gerenciais sem cadastro: " + sem.join(", ") + ".");
    const variacao = {}; for (const k in linhas) if (antes[k] != null && linhas[k] !== antes[k]) variacao[k] = linhas[k] - antes[k];
    etapa("confere", "ok");
    ok = true;
    S.estado = { versao: VERSAO_MOTOR, inicio: new Date(t0).toISOString(), fim: new Date().toISOString(), duracao: Math.round((Date.now() - t0) / 1000), ok: true,
      problemas, informacoes: info, linhas, variacao, info: resInfo, sem_cadastro: sem, arquivos: retrato, destino: S.h.publica.name + " › " + NOME_BASE,
      incremental: { versao: VERSAO_INCR, releuTudo: !!op.refazer, abas: relGrav.abas, abasEscritas: relGrav.escritas, abasReaproveitadas: relGrav.reaproveitadas,
        escritas: relGrav.escritasNomes, modeloPreparado: !!relGrav.modeloPreparado, compressao_ms: relGrav.msCompressao || 0, segundos: tempos } };
    await gravarArquivo(S.h.banco, ARQ_ESTADO, JSON.stringify(S.estado));
    // o portfólio passa a usar o que acabou de ser gerado
    S.base = { eco: saidas["fResumoEconômico"], cron: saidas.fResumoCronograma, amp: saidas.fBP_AMP_2025, arquivo: NOME_BASE };
    S.cad = cad;
  } catch (e) {
    problemas.push(e.message);
    Object.keys(S.etapas).forEach(k => { if (S.etapas[k] === "rodando") S.etapas[k] = "erro"; }); desenharEtapas();
    S.falha = { quando: new Date().toISOString(), problemas };
  }
  clearInterval(idRelogio);
  S.rodando = false;
  $("barraProg").hidden = true; $("progTxt").textContent = "";
  desenharSituacao(); desenharKpis(); pintarPortfolio();
  mostrarResultado(ok ? S.estado : { ok: false, problemas, inicio: new Date(t0).toISOString(), duracao: Math.round((Date.now() - t0) / 1000) });
}
// sem acento e em minúsculas: "SOLAR DAS ACACIAS" e "Solar das Acácias" viram a mesma chave
const chaveSemAcento = s => chaveObra(s).normalize("NFD").replace(/\p{M}/gu, "").replace(/\s+/g, " ").trim();
// troca, em todas as tabelas com coluna OBRA, o nome que só difere do Cadastro por acento/maiúscula/espaço pelo nome do Cadastro
// chaves (opcional) = chaves da memória das abas (incremental.js). A chave delas vem só dos arquivos lidos, e esta troca muda as linhas
// sem mudar os arquivos: a tabela em que algum nome foi trocado perde a chave e passa a ser comparada pelas linhas (hashTabela).
// Assim a aba antiga, ainda com o nome sem acento, não é reaproveitada; e, de uma vez para a outra, a aba já certa continua reaproveitada.
function acertarNomesPeloCadastro(saidas, cad, chaves){
  const oficial = new Map(); for (const o of obrasDoCadastro(cad)) { const k = chaveSemAcento(o.conexao); if (k && !oficial.has(k)) oficial.set(k, String(o.conexao)); }
  const trocas = new Map();
  for (const [nome, t] of Object.entries(saidas)) {
    if (!t || !t.idx) continue; const io = t.idx("OBRA"); if (io < 0) continue;
    let mudou = false;
    for (const r of t.rows) { const v = r[io]; if (typeof v !== "string" || !v.trim()) continue; const of = oficial.get(chaveSemAcento(v)); if (of && of !== v) { r[io] = of; trocas.set(v, of); mudou = true; } }
    if (mudou && chaves) delete chaves[nome];
  }
  return Array.from(trocas).map(([de, para]) => "“" + de + "” → “" + para + "”");
}
// OBRA dos gerenciais que não existe no Cadastro de Obras
function obrasSemCadastro(eco, cad){
  const chaves = new Set(obrasDoCadastro(cad).map(o => chaveObra(o.conexao))), io = eco.idx("OBRA"), obras = new Map();
  for (const r of eco.rows) { const o = r[io]; if (typeof o === "string" && o.trim() && o !== "OBRA" && !obras.has(chaveObra(o))) obras.set(chaveObra(o), o); }
  return Array.from(obras).filter(([k]) => !chaves.has(k)).map(([, o]) => o).sort((a, b) => a.localeCompare(b, "pt-BR"));
}

/* ---------------- telas: situação, cartões, resultado ---------------- */
const dataHora = iso => { const d = new Date(iso), hoje = new Date(), z = n => String(n).padStart(2, "0"); const h = z(d.getHours()) + ":" + z(d.getMinutes()); return d.toDateString() === hoje.toDateString() ? "hoje, " + h : z(d.getDate()) + "/" + z(d.getMonth() + 1) + " " + h; };
function desenharSituacao(){
  const e = S.estado;
  $("sitPonto").className = "ponto" + (S.rodando ? " rodando" : e ? (e.problemas && e.problemas.length ? " prob" : " ok") : "");
  $("sitTxt").textContent = S.rodando ? "Atualizando a base…" : e ? "Base atualizada " + dataHora(e.fim) + " · " + Object.keys(e.linhas || {}).length + " tabelas · " +
    (e.problemas && e.problemas.length ? e.problemas.length + " ponto(s) para ver" : "tudo certo") : "A base ainda não foi atualizada por esta página";
  // Abrir na hora (24/11/2026): tela com o retrato; gravar só depois da leitura de verdade
  if (!S.rodando && S.soRetrato) $("sitTxt").textContent += S.soRetrato === "semPasta" ? " · sem acesso à pasta agora (botão Pastas)" : " · atualizando…";
  $("verResultado").hidden = S.rodando || !e;
  $("btnAtualizar").disabled = S.rodando || !!S.soRetrato;
  if ($("btnRelerTudo")) $("btnRelerTudo").disabled = S.rodando || !!S.soRetrato;
  $("detUltima").textContent = e ? "Última: " + dataHora(e.fim) + " · " + e.duracao + " s" : "";
  $("detDestino").innerHTML = '<div class="destino">' + esc(S.h.publica ? S.h.publica.name : "(pasta não escolhida)") + " › <b>" + esc(NOME_BASE) + "</b></div>" +
    '<div class="muted">Cópia da base anterior: Banco de dados › Base do Dashboard › ' + esc(PASTA_COPIAS) + ' (as 3 últimas).</div>' +
    '<button class="bt" id="btnTrocarSalvar" style="margin-top:6px">Trocar onde salvar</button>';
  $("btnTrocarSalvar").onclick = trocarSalvar;
  $("detLe").textContent = "Lê: Gerenciais (todos os anos), Curva das Obras (2025 em diante), Cadastro de Obras" + (S.h.conhec ? " e a base de conhecimento" : "") + ".";
}
async function desenharKpis(novos){
  const e = S.estado;
  const ger = e && e.info && e.info.gerenciais;
  $("kpiGer").querySelector("b").textContent = ger ? ger.total : "—";
  $("kpiGer").querySelector("span").textContent = "gerenciais lidos" + (ger ? "" : "");
  const sel = $("kpiGer").querySelector(".selo");
  if (novos != null) { S.novos = novos; }
  if (S.novos && S.novos.length) { sel.className = "selo w"; sel.innerHTML = S.novos.length + " novo(s) ou alterado(s) desde a última · <button id=\"btnVerNovos\">ver</button>"; $("btnVerNovos").onclick = verNovos; }
  else { sel.className = "selo"; sel.textContent = e ? "nenhum novo desde a última atualização" : ""; }
  $("kpiTempo").querySelector("b").textContent = e ? e.duracao + " s" : "—";
  $("kpiTempo").querySelector("span").textContent = "tempo da última atualização";
  const sem = e && e.sem_cadastro || [];
  $("kpiSemCad").querySelector("b").textContent = e ? sem.length : "—";
  const s3 = $("kpiSemCad").querySelector(".selo");
  s3.className = "selo" + (sem.length ? " w" : ""); s3.textContent = e ? (sem.length ? sem.slice(0, 3).join(", ") + (sem.length > 3 ? "…" : "") : "todas cadastradas") : "";
}
function verNovos(){
  janela("Arquivos novos ou alterados", "<p>Desde a última atualização da base:</p>" + S.novos.map(n => '<div class="cam">' + esc(n) + "</div>").join(""),
    [{ t: "Fechar" }, { t: "↻ Atualizar base", forte: true, f: atualizar }]);
}
/* 04/12/2026 (item 21): nomes internos de tabela (fResumoEconômico, dBaseConhecimento, fDadosObras (BI)…) viram
   palavras simples na tela: tira o f/d do começo e separa as palavras. O nome original fica no estado.json e no title. */
function nomeSimples(aba){
  const s = String(aba == null ? "" : aba);
  if (/^dBaseConhecimento$/i.test(s)) return "Base de conhecimento";
  if (!/^[fd][A-ZÀ-Ú%]/.test(s)) return s;
  return s.slice(1).replace(/_+/g, " ").replace(/([a-zà-ú])([A-ZÀ-Ú])/g, "$1 $2").replace(/([A-Za-zÀ-ú])(\d)/g, "$1 $2").replace(/\s+/g, " ").trim();
}
// troca, dentro de um texto (avisos do motor), as palavras que são nomes internos de tabela
const semTermoTecnico = t => String(t).replace(/(^|[\s(“"])([fd][A-ZÀ-Ú][A-Za-zÀ-ú0-9_]*(?: \(BI\))?)/g, (m, a, n) => a + nomeSimples(n));
function mostrarResultado(e){
  const nomeAba = {}; SAIDAS.forEach(([n, a]) => nomeAba[n] = a);
  let h = '<p class="muted" style="margin-top:0">' + (e.fim ? dataHora(e.fim) + " · " : "") + (e.duracao != null ? e.duracao + " s" : "") + "</p>";
  /* 04/12/2026 (item 19): a mensagem diz se entrou algo novo. Quantos gerenciais e arquivos da Curva foram lidos de
     novo (os outros vêm da memória do navegador): 0 + 0 = nada novo nos gerenciais nem na Curva. A base continua sendo regravada
     porque o Cadastro de Obras e a base de conhecimento são sempre lidos de novo e podem ter mudado sem a página saber. */
  const gi = e.info && e.info.gerenciais, ci = e.info && e.info.curva;
  const nG = gi ? gi.lidos : null, nC = ci ? ci.lidos : null, nadaNovo = nG === 0 && (nC == null || nC === 0);
  const novos = [nG ? nG + (nG === 1 ? " gerencial novo ou alterado" : " gerenciais novos ou alterados") : "", nC ? nC + (nC === 1 ? " arquivo da Curva novo ou alterado" : " arquivos da Curva novos ou alterados") : ""].filter(Boolean).join(" e ");
  const frase = nadaNovo ? "<b>Nada novo desde a última atualização:</b> a " + esc(NOME_BASE) + " foi regravada com os mesmos dados dos gerenciais e da Curva (o Cadastro de Obras e a base de conhecimento foram lidos novamente)."
    : novos ? "A " + esc(NOME_BASE) + " foi gravada com " + novos + "." : "A " + esc(NOME_BASE) + " foi gravada.";
  if (e.ok && !(e.problemas || []).length) h += '<div class="caixa-ok">' + (nadaNovo ? frase : "<b>Tudo certo.</b> " + frase + " Em seguida, atualize o Power BI como de costume.") + "</div>";
  else h += '<div class="caixa-prob"><b>' + (e.ok ? "Base salva, com pontos para ver:" : "A base NÃO foi gravada:") + "</b><ul>" + (e.problemas || []).map(p => "<li>" + esc(semTermoTecnico(p)) + "</li>").join("") + "</ul>" + (e.ok ? '<div class="muted">' + frase + "</div>" : "") + "</div>";
  if (e.ok) {
    h += "<div>Salva em:</div><div class=\"cam\">" + esc(e.destino || NOME_BASE) + "</div>";
    if (gi) h += '<div class="muted">gerenciais lidos de novo nesta execução: ' + gi.lidos + " de " + gi.total + " (" + gi.segundos + " s; os outros vêm da memória do navegador)" +
      (ci ? "<br>arquivos da Curva lidos de novo nesta execução: " + ci.lidos + " de " + ci.total + " (" + ci.segundos + " s)" : "") +
      (e.incremental && e.incremental.abas ? "<br>abas da base escritas de novo: " + e.incremental.abasEscritas + " de " + e.incremental.abas +
        (!e.incremental.abasEscritas ? " (nenhuma mudou; todas foram reaproveitadas da última gravação)" : e.incremental.abasReaproveitadas ? " (as outras " + e.incremental.abasReaproveitadas + " não mudaram e foram reaproveitadas)" : "") : "") +
      (e.incremental && e.incremental.releuTudo ? "<br>Feita com “Reler tudo”: nada veio da memória do navegador." : "") + "</div>";
    const v = Object.entries(e.variacao || {});
    if (v.length) h += '<div style="margin-top:8px">Linhas novas desde a atualização anterior:</div><div class="linhas-novas">' + v.map(([k, n]) => '<span title="aba ' + esc(nomeAba[k] || k) + '">' + esc(nomeSimples(nomeAba[k] || k)) + "</span><b>" + (n > 0 ? "+" : "") + n + "</b>").join("") + "</div>";
    if ((e.informacoes || []).length) h += '<details style="margin-top:8px"><summary class="muted">Informações (' + e.informacoes.length + ")</summary><ul>" + e.informacoes.map(x => "<li>" + esc(semTermoTecnico(x)) + "</li>").join("") + "</ul></details>";
  }
  const botoesRes = [{ t: "Fechar", forte: !(e.sem_cadastro || []).length }];
  if ((e.sem_cadastro || []).length && typeof cdIrCadastrar === "function") botoesRes.push({ t: "Cadastrar as obras sem cadastro", forte: true, f: cdIrCadastrar });
  janela("Resultado da atualização", h, botoesRes);
}
function janela(titulo, html, botoes){
  $("dlgTit").textContent = titulo; $("dlgCorpo").innerHTML = html; $("dlgRod").innerHTML = "";
  for (const b of botoes || []) {
    const el = document.createElement("button"); el.className = "bt" + (b.forte ? " bt--forte" : ""); el.textContent = b.t;
    el.onclick = () => { $("dlg").close(); if (b.f) b.f(); }; $("dlgRod").appendChild(el);
  }
  $("dlg").showModal();
}

/* =====================================================================
   PORTFÓLIO (mesmas regras das medidas do Power BI)
   ===================================================================== */
/* Telas: as abas da base (e as do Cadastro) ficam guardadas no navegador (pre-carregar.js), com a chave tamanho|data do arquivo.
   Abrir a página não relê os 27 MB; base nova = lê de novo. A geração da base (atualizar) não usa este cache. */
const ABAS_TELA = { eco: "fResumoEconômico", cron: "fResumoCronograma", amp: "fCurva_Obras2025", dados: "fDadosObras (BI)", vp: "fUnidadeVP" };
const codT = t => t ? { cols: t.cols, linhas: codLinhas(t.rows) } : null;
const decT = o => o ? new T(o.cols, decLinhas(o.linhas)) : null;
const comCache = (chave, f, ler) => window.UC ? UC.lerComCache(chave, f, ler) : ler(f);
async function lerBaseParaPortfolio(){
  const f = await lerArquivo(S.h.publica, NOME_BASE);
  if (!f) { S.base = null; S.kBase = null; return; }
  const kf = f.size + "|" + f.lastModified;
  if (S.base && S.base.extra && S.kBase === kf) return;   // Abrir na hora (24/11/2026): é a mesma base que já está na tela (retrato)
  const t = await comCache("painel:" + NOME_BASE, f, async a => {
    const p = await abrirPasta(await a.arrayBuffer()), o = {};
    for (const k in ABAS_TELA) o[k] = codT(await tLerAba(p, ABAS_TELA[k], true));
    return o;
  });
  // extra = abas da Gestão de Obras (já prontas para a 2ª aba)
  S.base = { eco: decT(t.eco), cron: decT(t.cron), amp: decT(t.amp), arquivo: f.name, extra: { dados: decT(t.dados), vp: decT(t.vp) } };
  S.kBase = kf;
}
async function lerCadastroParaTela(){
  const f = await lerArquivo(S.h.dash, NOME_CADASTRO);
  if (!f) throw new Error("o " + NOME_CADASTRO + " não foi encontrado na pasta Dashboard Gestão de Obras");
  const kf = f.size + "|" + f.lastModified;
  if (S.cad && S.kCad === kf) return S.cad;                // Abrir na hora (24/11/2026): mesmo Cadastro do retrato
  const t = await comCache("painel:" + NOME_CADASTRO, f, async a => { const c = await lerCadastro(await a.arrayBuffer()), o = {}; for (const k in c) o[k] = codT(c[k]); return o; });
  const res = {}; for (const k in t) res[k] = decT(t[k]);
  S.kCad = kf;
  return res;
}

/* ---------- ABRIR NA HORA (24/11/2026) ----------
   Retrato pequeno (situação da última atualização + arquivos novos) fica no navegador.
   A base e o Cadastro NÃO entram no retrato: vêm do cache que já existe (UC.lerComCache, chaves "painel:<arquivo>").
   Ao abrir, a tela aparece com isso; a leitura da pasta vem logo depois e atualiza. Gravar a base só depois da leitura de verdade. */
const CH_RETRATO = "painel:retrato";
function guardarRetrato(){ if (window.UC && UC.cache) UC.cache.gravar(CH_RETRATO, { v: 1, estado: S.estado, novos: S.novos || [] }); }
async function usarRetrato(){
  if (!window.UC || !UC.cache) return false;
  const r = await UC.cache.ler(CH_RETRATO); if (!r || r.v !== 1) return false;
  try {
    const [b, c] = await Promise.all([UC.cache.ler("painel:" + NOME_BASE), UC.cache.ler("painel:" + NOME_CADASTRO)]);
    if (!b || !b.v) return false;          // sem a base guardada o portfólio ficaria vazio: abre como antes
    S.estado = r.estado || null; S.novos = r.novos || [];
    if (b && b.v) { const t = b.v; S.base = { eco: decT(t.eco), cron: decT(t.cron), amp: decT(t.amp), arquivo: NOME_BASE, extra: { dados: decT(t.dados), vp: decT(t.vp) } }; S.kBase = b.k; }
    if (c && c.v) { const res = {}; for (const k in c.v) res[k] = decT(c.v[k]); S.cad = res; S.kCad = c.k; }
    return true;
  } catch (e) { S.base = S.cad = S.estado = null; S.kBase = S.kCad = null; return false; }
}
// redesenhar sozinho só quando a pessoa não está numa janela nem escolhendo/digitando; senão tenta de novo daqui a pouco
const podeRedesenhar = () => { const a = document.activeElement; return !document.querySelector("dialog[open]") && !(a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)); };
function quandoPuder(fn){ if (podeRedesenhar()) fn(); else setTimeout(() => quandoPuder(fn), 800); }
function mesDe(v){
  if (v == null) return null;
  let x = null;
  if (ehNum(v) && typeof v !== "boolean") x = numDe(v); else if (typeof v === "string") x = textoParaSerial(v.trim());
  if (x == null) return null;
  const d = serialParaDate(x); return d.getUTCFullYear() * 100 + d.getUTCMonth() + 1;
}
const nomeMes = m => MESES_PT[m % 100 - 1].replace(/^./, c => c.toUpperCase()) + " / " + Math.floor(m / 100);
function calcularPortfolio(alvoTxt, comparar){
  const b = S.base;
  if (!b || !b.eco) return { erro: "A base ainda não foi gerada." };
  const { eco, cron, amp } = b, ie = c => eco.idx(c);
  const meses = new Set();
  for (const r of eco.rows) { const m = mesDe(r[ie("MÊS RELATÓRIO")]); if (m && typeof r[ie("OBRA")] === "string") meses.add(m); }
  const lista = Array.from(meses).sort((a, b2) => b2 - a);
  if (!lista.length) return { erro: "A base não tem meses de gerencial." };
  const alvo = alvoTxt ? +alvoTxt : lista[0], anterior = lista.find(m => m < alvo) || null;
  function somaEco(m){
    const res = new Map();
    for (const r of eco.rows) {
      const o = r[ie("OBRA")];
      if (typeof o !== "string" || mesDe(r[ie("MÊS RELATÓRIO")]) !== m) continue;
      const k = chaveObra(o);
      if (!res.has(k)) res.set(k, { obra: o, viab: 0, tend: 0, desv: 0, temTend: false, temViab: false });
      const x = res.get(k);
      for (const [col, key, flag] of [["ORÇAMENTO VIABILIDADE", "viab", "temViab"], ["TENDÊNCIA DISCIPLINA", "tend", "temTend"], ["DESVIO", "desv", null]]) {
        const v = r[ie(col)];
        if (ehNum(v) && typeof v !== "boolean") { x[key] += numDe(v); if (flag) x[flag] = true; }
      }
    }
    return res;
  }
  const atual = somaEco(alvo), ant = comparar && anterior ? somaEco(anterior) : new Map();
  // AMP: fBP/AMP 2025, Tipo AMP, Mês Relatório = mês e Atributo no mesmo mês
  const ampObra = new Map();
  if (amp) { const ia = c => amp.idx(c);
    for (const r of amp.rows) {
      if (r[ia("Tipo")] !== "AMP" || mesDe(r[ia("Mês Relatório")]) !== alvo || mesDe(r[ia("Atributo")]) !== alvo) continue;
      const v = r[ia("Valor")]; if (ehNum(v)) { const k = chaveObra(r[ia("Conexão BI")]); ampObra.set(k, (ampObra.get(k) || 0) + numDe(v)); }
    } }
  // Entrega: maior data entre Habite-se e TVO (ou Entrega de Obra para Cliente), no mês
  const datas = new Map(), itemDif = new Set();
  if (cron) { const ic = c => cron.idx(c);
    const itens = { "entrega de obra para cliente - habite-se": "hab", "entrega de obra para cliente - tvo": "tvo", "entrega de obra para cliente": "ent" };
    for (const r of cron.rows) {
      let txt = r[ic("ITEM")];
      if (typeof txt !== "string" || mesDe(r[ic("MÊS RELATÓRIO")]) !== alvo) continue;
      txt = txt.split("ENTREGA DE OBRA PARA O CLIENTE").join("Entrega de Obra para Cliente");
      const it = itens[txt.toLowerCase()];
      if (!it) { if (txt.toLowerCase().replace(/\s+/g, " ").startsWith("entrega de obra para o cliente")) itemDif.add(chaveObra(r[ic("OBRA")])); continue; }
      const v = r[ic("DATA PREVISTA")];
      if (ehNum(v) && numDe(v) > 0) { const k = chaveObra(r[ic("OBRA")]); if (!datas.has(k)) datas.set(k, {}); const x = datas.get(k); x[it] = Math.max(x[it] || 0, numDe(v)); }
    } }
  const obras = new Map(); if (S.cad) for (const o of obrasDoCadastro(S.cad)) obras.set(chaveObra(o.conexao), o);
  const linhas = [], ocultas = [];
  const ordem = Array.from(atual).sort((a, b2) => { const na = ((obras.get(a[0]) || {}).empreendimento || a[1].obra).toLowerCase(), nb = ((obras.get(b2[0]) || {}).empreendimento || b2[1].obra).toLowerCase(); return na < nb ? -1 : na > nb ? 1 : 0; });
  for (const [k, x] of ordem) {
    const o = obras.get(k) || {}, emp = o.empreendimento || "", nome = emp || x.obra, a = ampObra.get(k);
    let motivo = null;
    if (PORTFOLIO_FORA_OBRA.has(k)) motivo = "fora do portfólio no Power BI";
    else if (PORTFOLIO_FORA_EMPREENDIMENTO.has(emp.toLowerCase()) || !emp) motivo = emp ? "fora do portfólio no Power BI" : "sem cadastro";
    else if (!a) motivo = "sem AMP no mês";
    else if (!x.temTend) motivo = "sem tendência no mês";
    if (motivo) { ocultas.push({ empreendimento: nome, motivo }); continue; }
    const dt = datas.get(k) || {}, tvo = dt.tvo || dt.ent;
    const entrega = Math.max(0, ...[dt.hab, tvo].filter(Boolean)) || null;
    let farol = null;
    if (entrega && o.dataFim) {
      const lim = serialParaDate(o.dataFim + 180), en = serialParaDate(entrega);
      farol = (lim.getUTCFullYear() * 12 + lim.getUTCMonth()) - (en.getUTCFullYear() * 12 + en.getUTCMonth()) || 1;
    }
    const lin = { empreendimento: nome, conexao: x.obra, amp: a, viab: x.temViab && x.viab ? x.viab : null, tend: x.tend, desv: x.temViab ? x.desv : null,
      entrega: entrega ? fmtData(new D(entrega)) : null, farol, rm2: o.area ? x.tend / o.area : 0, area: o.area, tipo: o.tipo || "", avisoEntrega: !entrega && itemDif.has(k) };
    if (comparar) { const y = ant.get(k); lin.tendAnt = y && y.temTend ? y.tend : null; lin.desvAnt = y && y.temViab ? y.desv : null; }
    linhas.push(lin);
  }
  return { meses: lista, mes: alvo, anterior, linhas, ocultas, arquivo: b.arquivo };
}
const nf = (v, d = 2) => v == null ? "" : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
// 04/12/2026 (item 20): sem "-R$ 0,00" (o sinal só aparece se o número arredondado não for zero)
const comSinal = (v, txt) => (v < 0 && /[1-9]/.test(txt) ? "-" : "") + "R$ " + txt;
const km = v => { if (v == null) return ""; const a = Math.abs(v); return a >= 1e6 ? comSinal(v, nf(a / 1e6)) + " M" : a >= 1e3 ? comSinal(v, nf(a / 1e3)) + " K" : comSinal(v, nf(a)); };
const mi = v => v == null ? "" : comSinal(v, nf(Math.abs(v) / 1e6)) + " M";
/* Coluna "Variação da tendência no mês" (era "Desvio (Mês)", mesmo nome da medida do Power BI): soma da coluna DESVIO do gerencial,
   que é a tendência do mês menos a tendência do mês anterior. Zero = a tendência não mudou no mês (não é Tendência − Viabilidade). */
const DICA_VAR = "Quanto a tendência subiu (+) ou desceu (−) em relação ao gerencial do mês anterior. Vem da coluna DESVIO do gerencial (medida Desvio (Mês) do Power BI). Zero = a tendência não mudou no mês. Não é Tendência − Viabilidade.";
const corDesvio = t => !/[1-9]/.test(t) ? "" : t.indexOf("-") >= 0 ? "pos" : "neg";   // teste 04/12: zero fica sem cor (tendência não mudou)
function pintarPortfolio(){
  const p = calcularPortfolio(S.mesSel, S.comparar), cmp = S.comparar;
  if (p.erro) { $("tabPort").innerHTML = '<div class="vazio-tab">' + esc(p.erro) + "</div>"; $("rodEsq").textContent = ""; $("rodDir").textContent = ""; return; }
  $("fMes").innerHTML = p.meses.map(m => '<option value="' + m + '"' + (m === p.mes ? " selected" : "") + ">" + esc(nomeMes(m)) + "</option>").join("");
  const se = $("fEmp").value, st = $("fTipo").value;
  $("fEmp").innerHTML = '<option value="">Todos</option>' + Array.from(new Set(p.linhas.map(l => l.empreendimento))).sort((a, b) => a.localeCompare(b, "pt-BR")).map(x => "<option" + (x === se ? " selected" : "") + ">" + esc(x) + "</option>").join("");
  $("fTipo").innerHTML = '<option value="">Todos</option>' + Array.from(new Set(p.linhas.map(l => l.tipo).filter(Boolean))).sort().map(x => "<option" + (x === st ? " selected" : "") + ">" + esc(x) + "</option>").join("");
  const L = p.linhas.filter(l => (!$("fEmp").value || l.empreendimento === $("fEmp").value) && (!$("fTipo").value || l.tipo === $("fTipo").value));
  const far = v => v == null ? "" : '<span class="far" style="background:' + (v >= 6 ? "var(--ok)" : v > 0 ? "var(--atencao)" : "var(--ruim)") + '"></span>' + v;
  let h = "<table><thead><tr><th>Empreendimento</th><th>AMP</th><th>Viabilidade</th><th>Tendência (Mês)</th>" + (cmp ? "<th>Tendência (mês ant.)</th><th>Δ Tendência</th>" : "") +
    '<th title="' + esc(DICA_VAR) + '">Variação da tendência no mês ⓘ</th>' + (cmp ? '<th title="' + esc(DICA_VAR) + '">Variação no mês anterior</th>' : "") + "<th>Entrega</th><th>Farol (meses)</th><th>R$/m² (Tendência)</th><th>Tipo</th></tr></thead><tbody>";
  for (const l of L) {
    const dv = mi(l.desv); let dt = cmp && l.tendAnt != null ? l.tend - l.tendAnt : null; if (dt != null && Math.abs(dt) < 0.5) dt = 0;
    h += '<tr><td title="Conexão BI: ' + esc(l.conexao) + '">' + esc(l.empreendimento) + '</td><td><div class="amp">' + (l.amp != null ? nf(l.amp * 100) + "%" : "") +
      '<span><i style="width:' + Math.min(100, (l.amp || 0) * 100) + '%"></i></span></div></td><td>' + km(l.viab) + "</td><td>" + km(l.tend) + "</td>" +
      (cmp ? "<td>" + km(l.tendAnt) + '</td><td class="' + (dt > 0 ? "neg" : dt < 0 ? "pos" : "") + '">' + (dt == null ? "" : km(dt)) + "</td>" : "") +
      '<td class="' + (dv ? corDesvio(dv) : "") + '">' + dv + "</td>" + (cmp ? "<td>" + mi(l.desvAnt) + "</td>" : "") +
      "<td>" + esc(l.entrega || "") + (l.avisoEntrega ? ' <span title="O item de entrega no cronograma está escrito diferente do que o Power BI procura">⚠</span>' : "") + "</td><td>" + far(l.farol) + "</td><td>" + nf(l.rm2) + "</td><td>" +
      (l.tipo ? '<span class="tag">' + esc(l.tipo) + "</span>" : "") + "</td></tr>";
  }
  h += "</tbody>";
  if (!$("fEmp").value) {
    const t = { viab: 0, tend: 0, desv: 0, area: 0, ta: 0, da: 0 };
    L.forEach(l => { t.viab += l.viab || 0; t.tend += l.tend || 0; t.desv += l.desv || 0; t.area += l.area || 0; t.ta += l.tendAnt || 0; t.da += l.desvAnt || 0; });
    const dv = mi(t.desv);
    h += "<tfoot><tr><td>Total portfólio</td><td>—</td><td>" + km(t.viab) + "</td><td>" + km(t.tend) + "</td>" + (cmp ? "<td>" + km(t.ta) + "</td><td>" + km(t.tend - t.ta) + "</td>" : "") +
      '<td class="' + corDesvio(dv) + '">' + dv + "</td>" + (cmp ? "<td>" + mi(t.da) + "</td>" : "") + "<td></td><td></td><td>" + nf(t.area ? t.tend / t.area : 0) + "</td><td></td></tr></tfoot>";
  }
  $("tabPort").innerHTML = L.length ? h + "</table>" : '<div class="vazio-tab">Nenhum empreendimento com estes filtros.</div>';
  caber();
  $("rodEsq").innerHTML = L.length + " empreendimento(s) · " + esc(nomeMes(p.mes)) + (cmp && p.anterior ? " comparado com " + esc(nomeMes(p.anterior)) : "") +
    (p.ocultas.length ? ' · <a id="verOc">' + p.ocultas.length + " fora da tabela (mesmos filtros do Power BI)</a>" : "");
  $("rodDir").textContent = "Base: " + p.arquivo + (S.cad ? "" : " · sem Cadastro de Obras");
  const vo = $("verOc");
  if (vo) vo.onclick = () => janela("Fora da tabela", "<p>Ficam de fora pelos mesmos filtros da tabela do Power BI.</p>" + p.ocultas.map(o => '<div class="alerta">' + esc(o.empreendimento) + " — " + esc(o.motivo) + "</div>").join(""), [{ t: "Fechar", forte: true }]);
}
// encolhe as linhas (e, se precisar, as colunas) da tabela até ela caber inteira na tela
function caber(){
  const tb = $("tabPort"); tb.classList.remove("c1", "c2", "c3", "e");
  const cabe = () => tb.scrollHeight <= tb.clientHeight + 1 && tb.scrollWidth <= tb.clientWidth + 1;
  for (const e of [false, true]) { tb.classList.toggle("e", e); for (const c of ["", "c1", "c2", "c3"]) { tb.classList.remove("c1", "c2", "c3"); if (c) tb.classList.add(c); if (cabe()) return; } }
}

/* =====================================================================
   ENTRADA E EVENTOS
   ===================================================================== */
async function entrar(){
  // Abrir na hora (24/11/2026): com o retrato na tela, lê a pasta em segundo plano (sem "Carregando" cobrindo a página)
  const sil = !!S.soRetrato;
  if (sil) { S.soRetrato = true; desenharSituacao(); }
  irPara("pagina"); desenharEtapas();
  if (!sil) carregando(true, "Lendo a situação da base…");
  let semErro = true;
  // os três ao mesmo tempo: a situação aparece assim que chega; o portfólio completa depois
  const base = lerBaseParaPortfolio();
  base.catch(() => {});
  try {
    const [est, cad] = await Promise.all([lerJson(S.h.banco, ARQ_ESTADO), lerCadastroParaTela().catch(e => { semErro = false; mensagem("aviso", "Cadastro de Obras: " + e.message); return null; })]);
    S.estado = est; S.cad = cad;
    desenharSituacao(); desenharKpis();
    if (!sil) carregando(true, "Lendo a base para o portfólio…");
    await base;
  } catch (e) { semErro = false; mensagem("erro", "Não foi possível ler a base: " + e.message); }
  carregando(false);
  S.soRetrato = false; desenharSituacao();
  const pintar = () => { pintarPortfolio(); if (sil && !$("pgObras").hidden && typeof goAbrir === "function") goAbrir(); };
  if (sil) quandoPuder(pintar); else pintar();
  // 2ª aba (Gestão de Obras) desenhada escondida, para abrir na hora
  if (window.UC && typeof goPreparar === "function") UC.depoisDaTela(goPreparar);
  // o que chegou desde a última atualização (confere só agora, ao abrir)
  try {
    const atual = await retratoArquivos(await fontesDosArquivos()), antes = (S.estado && S.estado.arquivos) || null;
    desenharKpis(antes ? Object.keys(atual).filter(c => antes[c] !== atual[c]).map(c => c.split("/").pop()) : []);
  } catch (e) {}
  if (semErro) guardarRetrato();
}
$("btnContinuar").onclick = entrar;
$("btnPastas").onclick = async () => { irPara("conexao"); for (const p of PASTAS) await conferirPasta(p); desenharPastas(); blocoEquipe(); };
$("btnAtualizar").onclick = atualizar;
$("btnRelerTudo").onclick = () => janela("Reler tudo", "<p>A página vai ignorar a memória do navegador: lê de novo <b>todos</b> os gerenciais e a Curva das Obras e escreve <b>todas</b> as abas da base. Demora alguns minutos.</p><p>Use se desconfiar de algum número. No dia a dia, o <b>Atualizar base</b> normal já lê só o que mudou.</p>",
  [{ t: "Cancelar" }, { t: "Reler tudo", forte: true, f: () => atualizar(false, { refazer: true }) }]);
$("btnDetalhes").onclick = () => { $("detalhes").hidden = !$("detalhes").hidden; $("btnDetalhes").textContent = $("detalhes").hidden ? "▾" : "▴"; caber(); };
$("verResultado").onclick = () => S.estado && mostrarResultado(S.estado);
$("btnSoTabela").onclick = () => { document.body.classList.toggle("so-tabela"); const on = document.body.classList.contains("so-tabela"); $("btnSoTabela").classList.toggle("on", on); $("btnSoTabela").textContent = on ? "↩ Mostrar os cartões" : "⛶ Só a tabela"; caber(); };
$("btnComparar").onclick = () => { S.comparar = !S.comparar; $("btnComparar").classList.toggle("on", S.comparar); pintarPortfolio(); };
$("fMes").onchange = () => { S.mesSel = $("fMes").value; pintarPortfolio(); };
$("fEmp").onchange = pintarPortfolio; $("fTipo").onchange = pintarPortfolio;
window.addEventListener("resize", () => { if (document.body.classList.contains("tela-pagina")) caber(); });
document.querySelectorAll("[data-ajuda]").forEach(b => b.onclick = () => $(b.dataset.ajuda).showModal());
document.querySelectorAll("[data-fechar]").forEach(b => b.onclick = () => $(b.dataset.fechar).close());

(async function iniciar(){
    if (window.UCAcesso) { await UCAcesso.exigir({ modulo: "planejamento_controle", sub: "base_dashboard" }); UCAcesso.mostrarUsuario(); }  // login (Governança de acesso, 17/11/2026)
  if (window.PAINEL_TESTE) {        // só no teste (pastas simuladas); ?conexao = fica na tela de conexão
    S.h = await window.PAINEL_TESTE(); for (const p of PASTAS) await conferirPasta(p); desenharPastas();
    return /conexao/.test(location.search) ? undefined : entrar();
  }
  desenharPastas();
  if (!temPasta) return;
  // Abrir na hora (24/11/2026): pastas guardadas e retrato lidos juntos; com retrato, a página aparece já com os dados
  const [hs, retrato] = await Promise.all([Promise.all(PASTAS.map(p => dbGet("painel_" + p.k))), usarRetrato()]);
  PASTAS.forEach((p, i) => S.h[p.k] = hs[i]);
  if (retrato) {
    S.soRetrato = true; irPara("pagina"); desenharEtapas(); desenharSituacao(); desenharKpis(); pintarPortfolio();
    if (window.UC && typeof goPreparar === "function") UC.depoisDaTela(goPreparar);
  }
  await Promise.all(PASTAS.map(p => conferirPasta(p)));
  // pasta da equipe (tela inicial › Pastas): a pasta 1 é a mesma, sem pedir de novo
  if (window.UCPastas) {
    if (S.est.equipe !== "ok") { const h = await UCPastas.pasta("equipe"); if (h) { S.h.equipe = h; await conferirPasta(PASTAS.find(p => p.k === "equipe")); } }
    // 26/11/2026: pastas de fora (Pública › Planejamento e Controle e Base de conhecimento) vêm das conexões da tela inicial › Pastas
    if (UCPastas.completarFora) {
      const ks = await UCPastas.completarFora(S.h, S.est, { salvar: "powerbi", conhec: "conhecimento" });
      for (const k of ks) await conferirPasta(PASTAS.find(p => p.k === k));
    }
    await blocoEquipe();
    UCPastas.faixa();
  }
  desenharPastas();
  if (PASTAS.every(p => !p.obrig || S.est[p.k] === "ok")) entrar();
  else if (retrato) { S.soRetrato = "semPasta"; desenharSituacao(); }   // sem a pasta agora: fica com o retrato e o aviso de pasta (UCPastas.faixa)
})();
