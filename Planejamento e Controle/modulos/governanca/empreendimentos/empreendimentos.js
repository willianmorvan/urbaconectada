/* =====================================================================
   GOVERNANÇA › EMPREENDIMENTOS (Planejamento e Controle) — 30/11/2026, pedido do Felipe
   Tela simples: lista de obras → ficha da obra. Lê pela pasta conectada (UCPastas "comum"):
     comum_obra.json        → nome, situação (a lista)
     comum_obra_campo.json  → quais informações aparecem, em que grupo e ordem (muda em Governança › ajustes avançados › Campos)
     comum_obra_ficha.json  → o valor de cada informação de cada obra
   Corrigir: uma informação por vez, grava na hora. Antes de gravar: confere se ninguém mudou o arquivo, guarda a versão
   anterior em _Comum\_anteriores\ e registra no Registro de edições. Cidade, UF, latitude, longitude e lotes são
   copiados também para comum_obra.json (as páginas antigas leem de lá).
   Quem pode corrigir: "Pode trabalhar" no submódulo planejamento_controle.governanca.
   Modo teste (só conversas do Claude): sessionStorage "uc.acesso.teste" → usa uma CÓPIA no armazenamento do navegador.
   ===================================================================== */
(function(){
  const ARQ = { obra: "comum_obra.json", campo: "comum_obra_campo.json", ficha: "comum_obra_ficha.json" };
  const ESPELHO = { cidade: "municipio", uf: "uf", latitude: "latitude", longitude: "longitude", lotes: "lotes" };
  const MOD = "planejamento_controle", SUB = "governanca";
  const GRUPO_TXT = {   // título e explicação de cada grupo, em palavras simples
    "Localização": ["Onde fica", ""],
    "Produto": ["O empreendimento", ""],
    "Comercial": ["Como o Comercial chama a obra", "Usado para ligar com o sistema do Comercial."],
    "Apresentação": ["Fotos, links e apresentação", ""],
    "Equipe": ["Quem cuida da obra", ""],
    "Projeto aprovado": ["Tamanho do projeto aprovado", "Números do projeto da prefeitura."],
    "Viabilidade (foto)": ["Números da viabilidade", "Como foi aprovado o negócio. Só muda se houver nova viabilidade aprovada."]
  };
  const S = { pasta: null, d: {}, marca: {}, obraId: null, busca: "", soLer: false, teste: false };
  const $ = s => document.querySelector(s);
  const tela = $("#tela");
  const esc = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = s => String(s == null ? "" : s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  const vazio = v => v == null || String(v).trim() === "";
  const dois = n => String(n).padStart(2, "0");
  const hoje = () => { const d = new Date(); return d.getFullYear() + "-" + dois(d.getMonth() + 1) + "-" + dois(d.getDate()); };

  /* ---------- ler ---------- */
  async function lerJson(nome){ const f = await (await S.pasta.getFileHandle(nome)).getFile(); return { f, v: JSON.parse(await f.text()) }; }
  async function pastaTeste(){
    let n = ""; try { n = sessionStorage.getItem("uc.acesso.teste") || ""; } catch (e) {}
    if (!n || !navigator.storage || !navigator.storage.getDirectory) return null;
    return (await navigator.storage.getDirectory()).getDirectoryHandle(n, { create: true });
  }
  async function iniciar(){
    if (window.UCAcesso) { await UCAcesso.exigir({ modulo: MOD, sub: SUB }); UCAcesso.mostrarUsuario(); S.soLer = !UCAcesso.podeEditar(MOD, SUB); }
    S.pasta = await pastaTeste();
    if (S.pasta) S.teste = true;
    else {
      if (!window.UCPastas) return msg("Abra esta página pela Central do Planejamento e Controle.");
      const sit = await UCPastas.faixa();
      if (sit === "semNavegador") return msg("Abra esta página no <b>Microsoft Edge</b>.");
      S.pasta = await UCPastas.pasta("comum");
      if (!S.pasta) return msg("Para ver as obras, conecte a pasta da equipe no aviso <b>embaixo da tela</b>.");
    }
    try { await carregar(); } catch (e) { msg("Não consegui ler a lista de obras: " + esc(e.message)); }
    addEventListener("hashchange", desenhar);
  }
  function msg(h){ tela.innerHTML = `<p class="msg">${h}</p>`; }
  async function carregar(){
    for (const t in ARQ) { const { f, v } = await lerJson(ARQ[t]); S.d[t] = v; S.marca[t] = f.lastModified; }
    desenhar();
  }

  /* ---------- mostrar valores ---------- */
  const campos = () => S.d.campo.filter(c => c.ativo !== false).sort((a, b) => (a.ordem || 0) - (b.ordem || 0));
  const campoDe = id => S.d.campo.find(c => c.id === id) || { id, rotulo: id, tipo: "texto" };
  const fichaDe = (oid, cid) => S.d.ficha.find(f => f.obra_id === oid && f.campo === cid);
  const valorDe = (oid, cid) => { const f = fichaDe(oid, cid); return f ? f.valor : null; };
  const nf = (n, casas) => Number(n).toLocaleString("pt-BR", { maximumFractionDigits: casas == null ? 2 : casas });
  function mostrar(c, v){
    if (vazio(v)) return null;
    switch (c.tipo) {
      case "dinheiro": return "R$ " + nf(v, 0);
      case "numero": return nf(v) + (c.unidade && c.unidade !== "lotes" ? " " + c.unidade : "");
      case "coordenada": return String(v).replace(".", ",");
      case "data": { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v); return m ? m[3] + "/" + m[2] + "/" + m[1] : String(v); }
      default: return String(v);
    }
  }
  function mostrarHtml(c, v){
    const t = mostrar(c, v);
    if (t == null) return `<span class="val val--vazio">não informado</span>`;
    if (c.tipo === "link" && /^https?:\/\//i.test(v)) return `<span class="val"><a href="${esc(v)}" target="_blank" rel="noopener">abrir ↗</a></span>`;
    if (c.tipo === "email") return `<span class="val"><a href="mailto:${esc(v)}">${esc(t)}</a></span>`;
    return `<span class="val">${esc(t)}</span>`;
  }
  const fonteTxt = f => { const s = String(f || ""); if (/curva/i.test(s)) return "Curva das Obras"; if (/basedashboard|dlocaliza/i.test(s)) return "Base do Dashboard"; return s || "outra planilha"; };
  const nConferir = oid => S.d.ficha.filter(f => f.obra_id === oid && f.situacao === "a conferir").length;
  const encerrada = o => o.situacao === "fora de execução" || o.situacao === "não virou obra";

  /* ---------- telas ---------- */
  function desenhar(){
    const m = /^#obra-(\d+)$/.exec(location.hash);
    S.obraId = m ? +m[1] : null;
    if (S.obraId && S.d.obra.some(o => o.id === S.obraId)) desenharFicha(); else desenharLista();
  }

  function desenharLista(){
    const obras = S.d.obra.slice().sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    tela.innerHTML = `
      ${S.teste ? `<p class="soler">Modo teste: usando uma cópia dos dados.</p>` : ""}
      <h1>Empreendimentos</h1>
      <p class="intro">Clique em uma obra para ver todas as informações dela.</p>
      <input class="busca" id="busca" type="search" placeholder="Procurar obra ou cidade…" value="${esc(S.busca)}" autocomplete="off">
      <p class="conta" id="conta"></p>
      <div class="lista" id="lista"></div>`;
    const pintar = () => {
      const b = norm(S.busca);
      const vis = obras.filter(o => !b || norm(o.nome + " " + (o.nome_curto || "") + " " + (valorDe(o.id, "cidade") || "") + " " + (o.sigla || "")).includes(b));
      $("#conta").textContent = vis.length === obras.length ? obras.length + " obras" : vis.length + " de " + obras.length + " obras";
      $("#lista").innerHTML = vis.map(o => {
        const cid = valorDe(o.id, "cidade"), uf = valorDe(o.id, "uf"), lotes = valorDe(o.id, "lotes"), n = nConferir(o.id);
        const onde = [cid, uf].filter(x => !vazio(x)).join(" / ");
        return `<button class="obra" data-id="${o.id}"><div><b>${esc(o.nome)}${encerrada(o) ? `<span class="etq etq--fim">encerrada</span>` : ""}${n ? `<span class="etq etq--falta">${n} para conferir</span>` : ""}</b>
          <small>${esc(onde || "cidade não informada")}${vazio(lotes) ? "" : " · " + nf(lotes, 0) + " lotes"}</small></div><span class="seta">›</span></button>`;
      }).join("") || `<p class="msg">Nenhuma obra com esse nome.</p>`;
      document.querySelectorAll(".obra").forEach(bt => bt.onclick = () => { location.hash = "obra-" + bt.dataset.id; });
    };
    $("#busca").oninput = e => { S.busca = e.target.value; pintar(); };
    pintar();
    window.scrollTo(0, 0);
  }

  function desenharFicha(){
    const o = S.d.obra.find(x => x.id === S.obraId), oid = o.id;
    const v = id => valorDe(oid, id);
    const onde = [v("cidade"), v("uf")].filter(x => !vazio(x)).join(" / ") || "não informado";
    let h = `<button class="voltar" id="voltar">← Voltar para a lista</button>
      <h1>${esc(o.nome)}</h1>
      ${S.soLer ? `<p class="soler">Você pode ver, mas não corrigir. Para corrigir, peça acesso ao Felipe.</p>` : ""}
      <div class="resumo">
        <div><span>Cidade</span><b>${esc(onde)}</b></div>
        <div><span>Lotes</span><b>${vazio(v("lotes")) ? "—" : nf(v("lotes"), 0)}</b></div>
        <div><span>Situação</span><b>${esc(o.situacao || "a confirmar")}</b>${S.soLer ? "" : `<button class="corr" id="corrSit">Corrigir</button>`}</div>
      </div>`;
    const grupos = [];
    campos().forEach(c => { let g = grupos.find(x => x.nome === c.grupo); if (!g) grupos.push(g = { nome: c.grupo, campos: [] }); g.campos.push(c); });
    for (const g of grupos) {
      const [tit, dica] = GRUPO_TXT[g.nome] || [g.nome, ""];
      h += `<section class="bloco"><h2>${esc(tit)}</h2>${dica ? `<p class="dica">${esc(dica)}</p>` : ""}`;
      for (const c of g.campos) {
        const f = fichaDe(oid, c.id);
        h += `<div class="linha"><span class="rot">${esc(c.rotulo)}${c.tipo === "numero" && c.unidade && c.unidade !== "lotes" ? "" : ""}</span>${mostrarHtml(c, f && f.valor)}
          ${S.soLer ? "" : `<button class="corr" data-c="${esc(c.id)}">Corrigir</button>`}`;
        if (f && f.situacao === "a conferir") {
          h += `<div class="duvida"><p><b>As planilhas divergem.</b> Qual está certo?</p>
            <button class="bt" data-esc="1" data-c="${esc(c.id)}">${esc(mostrar(c, f.valor))} <small>(${esc(fonteTxt(f.fonte))})</small></button>
            <button class="bt" data-esc="2" data-c="${esc(c.id)}">${esc(mostrar(c, f.valor_outro))} <small>(${esc(fonteTxt(f.fonte_outro))})</small></button>
            ${S.soLer ? "" : `<button class="bt bt--sec" data-c="${esc(c.id)}" data-outro="1">Nenhum dos dois</button>`}</div>`;
        }
        h += `</div>`;
      }
      h += `</section>`;
    }
    tela.innerHTML = h;
    $("#voltar").onclick = () => { location.hash = ""; };
    if ($("#corrSit")) $("#corrSit").onclick = () => abrirSituacao(oid);
    tela.querySelectorAll(".corr[data-c], [data-outro]").forEach(b => b.onclick = () => abrirCorrigir(oid, b.dataset.c));
    tela.querySelectorAll("[data-esc]").forEach(b => b.onclick = () => {
      if (S.soLer) return aviso("Você pode ver, mas não corrigir.", true);
      const f = fichaDe(oid, b.dataset.c);
      const valor = b.dataset.esc === "1" ? f.valor : f.valor_outro, fonte = b.dataset.esc === "1" ? f.fonte : f.fonte_outro;
      gravar(oid, b.dataset.c, valor, fonte, "escolheu");
    });
  }

  /* ---------- corrigir ---------- */
  function abrirCorrigir(oid, cid){
    const c = campoDe(cid), f = fichaDe(oid, cid), atual = f ? f.valor : null;
    const ehCoord = cid === "latitude" || cid === "longitude";
    $("#dlgTitulo").textContent = "Corrigir: " + c.rotulo;
    let ajuda = "";
    if (ehCoord) ajuda = "Cole o link do Google Maps ou os dois números (latitude, longitude): a tela separa automaticamente.";
    else if (c.tipo === "data") ajuda = "Escreva assim: 16/03/2018.";
    else if (["numero", "dinheiro"].includes(c.tipo)) ajuda = "Só o número. Ex.: 1.250 ou 1250,5.";
    const inp = c.tipo === "texto_longo"
      ? `<textarea id="dlgValor" rows="5">${esc(atual)}</textarea>`
      : `<input id="dlgValor" value="${esc(atual == null ? "" : mostrar(c, atual).replace(/^R\$ /, "").replace(/ (m²|m³\/h|m³|m)$/, ""))}" autocomplete="off">`;
    $("#dlgCorpo").innerHTML = `<label for="dlgValor">Novo valor (deixe em branco para apagar):</label>${inp}${ajuda ? `<p class="ajuda">${ajuda}</p>` : ""}`;
    $("#dlgForm").onsubmit = ev => {
      ev.preventDefault();
      const txt = $("#dlgValor").value.trim();
      if (ehCoord) {
        const nums = (txt.match(/-?\d+[.,]\d+/g) || []).map(x => +x.replace(",", "."));
        if (txt && !nums.length) return aviso("Não encontrei números. Cole o link do Google Maps ou escreva -22,71.", true);
        if (nums.length >= 2) { $("#dlg").close(); return gravarVarios(oid, [["latitude", nums[0]], ["longitude", nums[1]]]); }
        $("#dlg").close(); return gravar(oid, cid, nums.length ? nums[0] : null, null, "corrigiu");
      }
      let valor = txt === "" ? null : txt;
      if (valor != null && ["numero", "dinheiro"].includes(c.tipo)) {
        const n = +valor.replace(/[R$\s]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
        if (isNaN(n)) return aviso("Escreva só o número.", true);
        valor = n;
      }
      if (valor != null && c.tipo === "data") {
        const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(valor);
        if (!m) return aviso("Escreva a data assim: 16/03/2018.", true);
        valor = m[3] + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0");
      }
      if (valor != null && c.tipo === "email") valor = valor.toLowerCase();
      $("#dlg").close();
      gravar(oid, cid, valor, null, "corrigiu");
    };
    $("#dlgCancelar").onclick = () => $("#dlg").close();
    $("#dlg").showModal();
    setTimeout(() => { const e = $("#dlgValor"); e.focus(); if (e.select) e.select(); }, 30);
  }

  /* ---------- situação da obra (grava em comum_obra.json) — 30/11/2026 ---------- */
  const SITS = [["", "a confirmar", "Ainda não sabemos."], ["em execução", "em execução", "A obra está acontecendo."], ["fora de execução", "fora de execução", "A obra acabou ou parou."], ["não virou obra", "não virou obra", "O negócio não foi para frente."]];
  function abrirSituacao(oid){
    const o = S.d.obra.find(x => x.id === oid), atual = o.situacao || "";
    $("#dlgTitulo").textContent = "Corrigir: Situação";
    $("#dlgCorpo").innerHTML = `<p>Escolha a situação de <b>${esc(o.nome)}</b>:</p>` + SITS.map(([v, r, d]) =>
      `<label class="opc"><input type="radio" name="sit" value="${esc(v)}"${v === atual ? " checked" : ""}> <b>${esc(r)}</b> <small>— ${esc(d)}</small></label>`).join("");
    $("#dlgForm").onsubmit = ev => {
      ev.preventDefault();
      const r = document.querySelector('input[name="sit"]:checked');
      $("#dlg").close();
      if (!r || r.value === atual) return;
      gravarSituacao(oid, r.value);
    };
    $("#dlgCancelar").onclick = () => $("#dlg").close();
    $("#dlg").showModal();
  }
  async function gravarSituacao(oid, valor){
    if (S.soLer) return aviso("Você pode ver, mas não corrigir.", true);
    const u = window.UCAcesso && UCAcesso.eu && UCAcesso.eu();
    const assinatura = ((u && (u.nome || u.email)) || "sem login") + " (tela Empreendimentos)";
    try {
      const fh = await S.pasta.getFileHandle(ARQ.obra), arq = await fh.getFile();
      if (arq.lastModified !== S.marca.obra) { await carregar(); throw new Error("Outra pessoa mudou os dados agora há pouco. A tela foi atualizada: confira e corrija novamente."); }
      const obra = S.d.obra.find(o => o.id === oid);
      obra.situacao = valor; obra.alterado_em = hoje(); obra.alterado_por = assinatura;
      const d = new Date(), carimbo = hoje() + "_" + dois(d.getHours()) + dois(d.getMinutes()) + dois(d.getSeconds());
      const ant = await S.pasta.getDirectoryHandle("_anteriores", { create: true });
      await escrever(await ant.getFileHandle("comum_obra_" + carimbo + ".json", { create: true }), await arq.text());
      await escrever(fh, JSON.stringify(S.d.obra, null, 1) + "\n");
      let reg = "";
      if (window.UCAcesso && UCAcesso.registrar) reg = await UCAcesso.registrar(MOD, SUB, "Salvou", "Empreendimentos", obra.nome + " › Situação = " + (valor || "a confirmar"));
      await carregar();
      aviso(reg ? "Salvo. Aviso: " + reg : "Salvo.", !!reg);
    } catch (e) {
      try { await carregar(); } catch (e2) {}
      aviso("Não salvei: " + e.message, true);
    }
  }

  const gravar = (oid, cid, valor, fonte, verbo) => gravarVarios(oid, [[cid, valor, fonte]], verbo);

  async function gravarVarios(oid, mudas, verbo){
    if (S.soLer) return aviso("Você pode ver, mas não corrigir.", true);
    const u = window.UCAcesso && UCAcesso.eu && UCAcesso.eu();
    const quem = (u && (u.nome || u.email)) || "sem login";
    const assinatura = quem + " (tela Empreendimentos)";
    try {
      // 1) ninguém mudou os arquivos desde que a página abriu?
      for (const t of ["ficha", "obra"]) {
        const f = await (await S.pasta.getFileHandle(ARQ[t])).getFile();
        if (f.lastModified !== S.marca[t]) { await carregar(); throw new Error("Outra pessoa mudou os dados agora há pouco. A tela foi atualizada: confira e corrija novamente."); }
      }
      const obra = S.d.obra.find(o => o.id === oid);
      let mudouObra = false; const txt = [];
      for (const [cid, valor, fonte] of mudas) {
        let f = fichaDe(oid, cid);
        if (!f) {
          if (valor == null) continue;
          f = { id: S.d.ficha.reduce((m, r) => Math.max(m, r.id), 0) + 1, obra_id: oid, campo: cid, valor: null, fonte: null, situacao: "ok", valor_outro: null, fonte_outro: null, criado_em: hoje() };
          S.d.ficha.push(f);
        }
        f.valor = valor; f.fonte = fonte || "Digitado na tela Empreendimentos"; f.situacao = "ok"; f.valor_outro = null; f.fonte_outro = null;
        f.alterado_em = hoje(); f.alterado_por = assinatura;
        if (ESPELHO[cid] && obra[ESPELHO[cid]] !== valor) { obra[ESPELHO[cid]] = valor; mudouObra = true; }
        txt.push(obra.nome + " › " + campoDe(cid).rotulo + " = " + (valor == null ? "(apagado)" : valor));
      }
      if (mudouObra) { obra.alterado_em = hoje(); obra.alterado_por = assinatura; }
      S.d.ficha = S.d.ficha.filter(f => f.valor != null);
      // 2) guarda a versão anterior e grava
      const d = new Date(), carimbo = hoje() + "_" + dois(d.getHours()) + dois(d.getMinutes()) + dois(d.getSeconds());
      const ant = await S.pasta.getDirectoryHandle("_anteriores", { create: true });
      for (const t of mudouObra ? ["ficha", "obra"] : ["ficha"]) {
        const fh = await S.pasta.getFileHandle(ARQ[t]);
        await escrever(await ant.getFileHandle(ARQ[t].replace(/\.json$/, "") + "_" + carimbo + ".json", { create: true }), await (await fh.getFile()).text());
        await escrever(fh, JSON.stringify(S.d[t], null, 1) + "\n");
      }
      let reg = "";
      if (window.UCAcesso && UCAcesso.registrar) reg = await UCAcesso.registrar(MOD, SUB, "Salvou", "Empreendimentos", txt.join(" | ").slice(0, 2000));
      await carregar();
      aviso(reg ? "Salvo. Aviso: " + reg : "Salvo.", !!reg);
    } catch (e) {
      try { await carregar(); } catch (e2) {}
      aviso("Não salvei: " + e.message, true);
    }
  }
  async function escrever(fh, texto){ const w = await fh.createWritable(); await w.write(texto); await w.close(); }

  let tAv = 0;
  function aviso(t, erro){ const a = $("#aviso"); a.textContent = t; a.classList.toggle("erro", !!erro); a.hidden = false; clearTimeout(tAv); tAv = setTimeout(() => a.hidden = true, 4500); }

  iniciar();
})();
