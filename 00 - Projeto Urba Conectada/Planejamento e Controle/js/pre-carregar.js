/* =====================================================================
   PRÉ-CARREGAR — usado por TODAS as páginas da Produção Conectada
   Regra: tudo parece instantâneo. O que a pessoa pode precisar é lido ANTES do clique,
   em segundo plano, depois que a tela já apareceu.
   1) Páginas dos cartões e links: carregadas ao passar o mouse (e, com a página parada, as dos cartões).
   2) UC.ocioso(fn): roda fn quando o navegador estiver livre (não atrasa a tela).
   3) UC.cache / UC.lerComCache: guarda no navegador (IndexedDB "urbaConectadaCache") o que já foi
      lido de um arquivo, com a chave tamanho|data de modificação. Arquivo mudou = lê de novo.
   4) UC.emParalelo: lê vários arquivos ao mesmo tempo (em vez de um por um).
   Não muda nada na tela nem nos resultados. Página nova: incluir este arquivo (ver AVISOS).
   ===================================================================== */
(function(){
  const UC = window.UC = window.UC || {};

  /* ---------- Assistente Urba (publicado 09/12/2026): botão flutuante em todas as páginas ----------
     Carrega, nesta ordem, os ícones próprios (icones.js, 09/12/2026: troca todo emoji por desenho nosso), o guia de teste 3.5 (desde 29/11 carregava só com guia=1; agora vem sempre, mas só age com guia=1 ou ensinar=1),
     o conhecimento, o aprender, o ensinar e o assistente.
     O caminho vem deste próprio arquivo, então vale em qualquer profundidade de página. Se algo falhar, a página segue normal. */
  try {
    const base = document.currentScript.src, fila = ["icones.js", "guia-teste.js", "assistente-conhecimento.js", "assistente-aprender.js", "assistente-ensinar.js", "assistente.js"];
    /* CABEÇALHO ÚNICO (PUBLICADO em 09/12/2026): carrega sempre. ?cabecalho=0 desliga neste navegador (volta o antigo); ?cabecalho=1 liga de novo. */
    let cab = true;
    try {
      const q = new URLSearchParams(location.search).get("cabecalho");
      if (q === "1") localStorage.removeItem("uc.cabecalho");
      if (q === "0") localStorage.setItem("uc.cabecalho", "0");
      cab = localStorage.getItem("uc.cabecalho") !== "0";
    } catch (e) {}
    if (cab) fila.splice(1, 0, "cabecalho.js");
    if (!window.__ucAssistenteCarregando) {
      window.__ucAssistenteCarregando = true;
      const ja = n => Array.prototype.some.call(document.scripts, x => (x.src || "").split("?")[0].endsWith("/" + n));
      fila.forEach(n => { if (ja(n)) return; const s = document.createElement("script"); s.src = new URL(n, base).href; s.async = false; document.head.appendChild(s); });
    }
  } catch (e) {}

  /* ---------- 2) quando o navegador estiver livre ---------- */
  UC.ocioso = (fn, prazo) => window.requestIdleCallback ? requestIdleCallback(() => fn(), { timeout: prazo || 2000 }) : setTimeout(fn, 150);
  // depois que a tela foi desenhada (2 quadros) e o navegador está livre
  // (aba do navegador em segundo plano não desenha quadros: o relógio garante que roda do mesmo jeito)
  UC.depoisDaTela = fn => {
    let foi = false; const vai = () => { if (!foi) { foi = true; UC.ocioso(fn); } };
    requestAnimationFrame(() => setTimeout(vai, 0)); setTimeout(vai, 400);
  };

  /* ---------- 3) cache no navegador ---------- */
  let banco = null;
  const abrir = () => banco || (banco = new Promise((ok, erro) => {
    const r = indexedDB.open("urbaConectadaCache", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("itens");
    r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error);
  }));
  UC.cache = {
    async ler(chave){
      try { const db = await abrir(); return await new Promise(ok => { const g = db.transaction("itens").objectStore("itens").get(chave); g.onsuccess = () => ok(g.result === undefined ? null : g.result); g.onerror = () => ok(null); }); }
      catch (e) { return null; }
    },
    async gravar(chave, valor){
      try { const db = await abrir(); await new Promise(ok => { const tx = db.transaction("itens", "readwrite"); tx.objectStore("itens").put(valor, chave); tx.oncomplete = ok; tx.onerror = ok; tx.onabort = ok; }); }
      catch (e) {}
    }
  };
  const marca = f => f.size + "|" + f.lastModified;
  /* lê o arquivo (File) com ler(arquivo) só se ele mudou desde a última vez; senão devolve o guardado.
     O valor guardado precisa ser "clonável" (objetos simples, listas, números, textos, datas). */
  UC.lerComCache = async (chave, arquivo, ler) => {
    const k = marca(arquivo), c = await UC.cache.ler(chave);
    if (c && c.k === k) return c.v;
    const v = await ler(arquivo);
    UC.cache.gravar(chave, { k, v });          // grava sem esperar
    return v;
  };
  // só consulta: o que está guardado para este arquivo (ou null)
  UC.doCache = async (chave, arquivo) => { const c = await UC.cache.ler(chave); return c && c.k === marca(arquivo) ? c.v : null; };

  /* ---------- 4) vários ao mesmo tempo (no máximo n de cada vez), resultado na mesma ordem ---------- */
  UC.emParalelo = async (itens, n, fn) => {
    const res = new Array(itens.length); let i = 0;
    const trab = async () => { while (i < itens.length) { const k = i++; res[k] = await fn(itens[k], k); } };
    await Promise.all(Array.from({ length: Math.min(n, itens.length) }, trab));
    return res;
  };

  /* ---------- 1) páginas dos links ---------- */
  const feitos = new Set(), http = /^https?:$/.test(location.protocol);
  function dica(url, como){
    if (feitos.has(url)) return; feitos.add(url);
    if (performance.getEntriesByName(url).length) return;      // esta página já usa (já está no navegador)
    const l = document.createElement("link"); l.rel = "prefetch"; l.href = url; if (como) l.as = como;
    document.head.appendChild(l);
  }
  // a página e o que ela usa (scripts, estilos, imagens) ficam prontos no navegador
  UC.preCarregarPagina = async href => {
    let u; try { u = new URL(href, location.href); } catch (e) { return; }
    u.hash = ""; const url = u.href;
    if (feitos.has(url) || u.origin !== location.origin || !/\.html?$/i.test(u.pathname)) return;
    if (!http) { dica(url, "document"); return; }      // aberto pelo arquivo (file://): só a dica ao navegador
    feitos.add(url);
    try {
      const txt = await (await fetch(url)).text();
      const doc = new DOMParser().parseFromString(txt, "text/html");
      doc.querySelectorAll("script[src],link[rel~=stylesheet][href],link[rel~=icon][href],img[src]").forEach(e => {
        const a = e.getAttribute("src") || e.getAttribute("href");
        try { dica(new URL(a, url).href, e.tagName === "SCRIPT" ? "script" : e.tagName === "IMG" ? "image" : e.rel === "stylesheet" ? "style" : "image"); } catch (_) {}
      });
    } catch (e) {}
  };
  const linkLocal = a => a && a.href && !a.target && a.origin === location.origin && /\.html?$/i.test(a.pathname) && a.pathname !== location.pathname;
  const aoChegar = ev => { const a = ev.target.closest && ev.target.closest("a[href]"); if (linkLocal(a)) UC.preCarregarPagina(a.href); };
  ["pointerover", "focusin", "touchstart"].forEach(t => document.addEventListener(t, aoChegar, { passive: true, capture: true }));
  // com a página parada: as páginas dos cartões (o próximo clique mais provável)
  const cartoes = () => UC.depoisDaTela(() => document.querySelectorAll("a.cartao[href], a.mod[href], .faixa-urba a[href], a.voltar-u[href]").forEach(a => { if (linkLocal(a)) UC.preCarregarPagina(a.href); }));
  if (document.readyState === "complete") cartoes(); else addEventListener("load", cartoes);
})();
