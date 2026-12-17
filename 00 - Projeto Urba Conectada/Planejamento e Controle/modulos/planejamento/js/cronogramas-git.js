/* Exclusivo da demonstração. Só a origem escolhida fica salva neste navegador.
   O leitor do Planejamento recebe uma pasta virtual de consulta, sem escrita no Git ou no OneDrive. */
const CronogramasGit = (() => {
  "use strict";
  const REPO = "willianmorvan/urbaconectada";
  const API = "https://api.github.com/repos/" + REPO;
  const CAMINHO = "00 - Projeto Urba Conectada/Banco de dados/Cronograma";
  const BASE = CAMINHO.split("/").map(encodeURIComponent).join("/");
  const PADRAO = "main";
  const linkPasta = ref => "https://github.com/" + REPO + "/tree/" + encodeURIComponent(ref) + "/" + BASE;
  const CHAVE = "planejamento.git.branch.v1";
  const arvores = new Map();
  let ocupado = false, atual = "";

  function origem(entrada) {
    let ref = entrada.trim();
    if (ref.startsWith("https://")) {
      const u = new URL(ref);
      const partes = decodeURIComponent(u.pathname).replace(/\/$/, "").split("/");
      if (u.origin !== "https://github.com" || u.username || u.password ||
          partes.slice(1,4).join("/") !== REPO + "/tree" || partes.slice(5).join("/") !== CAMINHO) {
        throw new Error("Use o link da pasta Banco de dados › Cronograma deste projeto.");
      }
      ref = partes[4];
    }
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/.test(ref) || ref.includes("..")) {
      throw new Error("Informe o link da pasta Cronograma ou o nome da branch.");
    }
    return ref;
  }

  async function consultar(url, cache = "no-store") {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 20000);
    try {
      const r = await fetch(url, { cache, credentials: "omit", redirect: "error",
        referrerPolicy: "no-referrer", signal: ctl.signal });
      if (r.status === 429 || (r.status === 403 && r.headers.get("x-ratelimit-remaining") === "0"))
        throw new Error("Limite de consultas do GitHub atingido. Tente novamente mais tarde.");
      if (r.status === 404) throw new Error("Pasta ou arquivo indisponível no GitHub. Confira a branch e o acesso.");
      if (!r.ok) throw new Error("O GitHub retornou o erro " + r.status + ". Tente atualizar em instantes.");
      return await r.arrayBuffer();
    } catch (e) {
      if (e.name === "AbortError") throw new Error("O GitHub demorou para responder. Tente novamente.");
      if (e instanceof TypeError) throw new Error("Falha na conexão com o GitHub. Verifique a rede e tente novamente.");
      throw e;
    } finally { clearTimeout(timer); }
  }
  const decodificar = bytes => new TextDecoder().decode(bytes);
  const json = async (url, cache) => JSON.parse(decodificar(await consultar(url, cache)));
  function validarSha(sha) {
    if (!/^[a-f0-9]{40}$/.test(sha)) throw new Error("Versão inválida recebida do GitHub.");
    return sha;
  }

  // Cada endereço é construído aqui. Nenhuma URL recebida no JSON é executada.
  function arquivo(ref, pasta, nome, entrada) {
    const sha = validarSha(entrada.sha);
    const caminho = (pasta ? encodeURIComponent(pasta) + "/" : "") + encodeURIComponent(nome);
    const url = "https://raw.githubusercontent.com/" + REPO + "/" + ref + "/" + BASE + "/" + caminho + "?v=" + sha;
    async function texto() {
      let bytes;
      try {
        bytes = await consultar(url);
        // Uma publicação pode ter mudado entre a consulta ao índice e a leitura do conteúdo.
        const blob = new Blob(["blob " + bytes.byteLength + "\0", bytes]);
        const hash = new Uint8Array(await crypto.subtle.digest("SHA-1", await blob.arrayBuffer()));
        if (Array.from(hash, b => b.toString(16).padStart(2,"0")).join("") === sha) return decodificar(bytes);
      } catch (e) {
        if (navigator.onLine === false) throw e;
      }
      const b = await json(API + "/git/blobs/" + sha);
      if (b.sha !== sha || b.encoding !== "base64") throw new Error("Arquivo indisponível nessa versão.");
      return decodificar(Uint8Array.from(atob(b.content), c => c.charCodeAt(0)));
    }
    return { kind: "file", name: nome, git: true, sha,
      getFile: async () => ({ size: entrada.size, lastModified: sha, text: texto }) };
  }

  async function abrirPasta(ref) {
    const itens = await json(API + "/contents/" + BASE + "?ref=" + encodeURIComponent(ref));
    if (!Array.isArray(itens)) throw new Error("O GitHub não retornou uma lista de pastas.");
    const padrao = itens.find(f => f.type === "file" && f.name === ARQ_PADRAO);
    const pastas = itens.filter(f => f.type === "dir" && f.name && !/^[_.~$]/.test(f.name) && !/[\\/]/.test(f.name));
    const obras = await paralelo(pastas, async p => {
      const sha = validarSha(p.sha);
      if (!arvores.has(sha)) {
        const a = await json(API + "/git/trees/" + sha, "default");
        if (a.truncated || !Array.isArray(a.tree)) throw new Error("Lista de arquivos incompleta em " + p.name + ".");
        arvores.set(sha, a.tree.filter(f => f.type === "blob" && f.mode !== "120000" && /^\d{4}-\d{2}-\d{2}\.json$/i.test(f.path)));
      }
      const lista = arvores.get(sha).map(f => arquivo(ref, p.name, f.path, f));
      return { kind: "directory", name: p.name, values: () => lista.values() };
    });
    return { name: "Cronograma", git: true, values: () => obras.values(),
      async getFileHandle(nome) {
        if (!padrao || nome !== ARQ_PADRAO) throw new DOMException("Sem padrão", "NotFoundError");
        return arquivo(ref, "", nome, padrao);
      } };
  }

  function configurar(erro = "") {
    irPara("conexao");
    $("stPL").textContent = erro;
    $("btnLibPL").hidden = $("gitRef").value === linkPasta(PADRAO);
    $("btnContinuar").hidden = !S.pasta;
    $("gitRef").focus();
  }

  async function carregar(entrada, atualizar = false) {
    if (ocupado) return;
    ocupado = true;
    const anterior = { pasta: S.pasta, obras: S.obras, contratos: S.contratos, amp: S.amp };
    const config = CFG;
    const primeira = S.obras.find(o => o.pasta === S.obra)?.retratos[0]?.data;
    carregando(true, "Lendo cronogramas do GitHub…");
    try {
      const ref = origem(entrada);
      S.pasta = await abrirPasta(ref);
      if (ref !== atual) S.obras = [];
      const falhas = await lerTudo(true);
      if (!S.obras.length) throw new Error("A pasta não contém cronogramas com o nome AAAA-MM-DD.json dentro das obras.");
      if (falhas.length === S.obras.length) throw new Error("Falha na leitura dos cronogramas. " + falhas[0]);
      const obra = atualizar && S.vista === "obra" && S.obras.find(o => o.pasta === S.obra);
      irPara("pagina");
      if (obra && obra.retratos[0].cache) await abrirObra(obra.pasta, primeira === S.data ? null : S.data);
      else desenharGeral();
      atual = ref;
      $("gitRef").value = linkPasta(ref);
      $("btnPastas").title = "GitHub · " + ref + " · Banco de dados › Cronograma";
      try { localStorage.setItem(CHAVE, ref); }
      catch (_) { mensagem("aviso", "O navegador não conseguiu lembrar a pasta escolhida."); }
      if (atualizar && !falhas.length) mensagem("ok", "GitHub atualizado · " + S.obras.length + " obra(s).");
    } catch (e) {
      Object.assign(S, anterior);
      CFG = config;
      if (atualizar && anterior.pasta) mensagem("erro", "Mantida a última leitura. " + e.message);
      else configurar(e.message);
    } finally { ocupado = false; carregando(false); }
  }

  function iniciar() {
    const campo = $("gitRef");
    $("btnPL").onclick = () => carregar(campo.value);
    campo.onkeydown = e => { if (e.key === "Enter") carregar(campo.value); };
    campo.oninput = () => { $("btnLibPL").hidden = campo.value === linkPasta(PADRAO); };
    $("btnLibPL").onclick = () => {
      campo.value = linkPasta(PADRAO);
      return carregar(campo.value);
    };
    $("btnContinuar").onclick = () => irPara("pagina");
    $("btnPastas").onclick = () => { campo.value = linkPasta(atual || PADRAO); configurar(); };
    $("btnAtualizar").onclick = () => carregar(atual, true);
    try { atual = localStorage.getItem(CHAVE) || ""; } catch (_) {}
    const ref = new URLSearchParams(location.hash.slice(1)).get("ref");
    if (ref) history.replaceState(null, "", location.pathname + location.search);
    // A primeira visita já abre a pasta da main. Respeita um atalho ou uma escolha anterior.
    const escolhida = ref || atual || PADRAO;
    campo.value = linkPasta(escolhida);
    return carregar(campo.value);
  }

  document.addEventListener("DOMContentLoaded", () => {
    const faixa = document.body.firstElementChild;
    if (faixa && faixa.textContent.startsWith("AMBIENTE DE DEMONSTRAÇÃO"))
      faixa.textContent = "AMBIENTE DE DEMONSTRAÇÃO · Cronogramas do GitHub · Somente leitura";
  });
  return { iniciar };
})();
