/* =====================================================================
   GOVERNANÇA DAS OBRAS (Planejamento e Controle) — 23/11/2026, pedido do Felipe (grupo 0c das pendências)
   Cuida da LISTA ÚNICA DE OBRAS sem mexer no código. Lê e grava, pela pasta conectada (UCPastas "comum"):
     Banco de dados\_Comum\comum_obra.json          → id, nome (oficial = NomeFiltroObra), nome_curto, sigla, municipio, uf,
                                                     latitude, longitude, lotes, ativa, situacao, observacao + datas
     Banco de dados\_Comum\comum_obra_apelido.json  → id, obra_id (vazio = nome ainda sem obra), apelido, sistema, de_onde_vem,
                                                     ignorar (true = "não é obra, não avisar"), + datas
   Regras:
     - nada é gravado sem "Conferir e salvar"; antes de gravar, a versão anterior vai para _Comum\_anteriores\;
     - se o arquivo mudou depois que a página abriu, não grava (pede para abrir de novo);
     - os "id" nunca mudam; obra não é apagada (muda a situação); outro nome pode ser apagado;
     - quem pode gravar: "Pode trabalhar" no submódulo planejamento_controle.governanca (Governança de acesso).
   Modo teste (só as conversas do Claude): sessionStorage "uc.acesso.teste" = <pasta> → lê e grava uma CÓPIA no armazenamento
   privado do navegador, igual ao acesso-login.js. Nunca mexe no Banco de dados.
   ===================================================================== */
/* 30/11/2026 — CADASTRO DA OBRA (pedido do Felipe; proposta em Banco de dados\_Comum\PROPOSTA - Cadastro da obra (onde nasce cada dado).md):
     Banco de dados\_Comum\comum_obra_campo.json → a LISTA DE CAMPOS (rótulo, grupo, tipo, unidade, dono, a quem pedir, ordem, ativo), editável na aba Campos
     Banco de dados\_Comum\comum_obra_ficha.json → um valor por obra e campo: obra_id, campo, valor, fonte, situacao ("ok" | "a conferir"),
                                                   valor_outro/fonte_outro (o que a outra planilha dizia, quando não bateu) + datas
   Cidade, UF, latitude, longitude e lotes também ficam copiados em comum_obra.json (as páginas antigas leem de lá): a tela copia ao mudar a ficha.
   Contas (aproveitamento, índice viário, R$/m²) são calculadas na tela, nunca gravadas. Datas da obra (TVO, entrega) são do Cronograma. */
(function(){
  const ARQ = { obra: "comum_obra.json", ap: "comum_obra_apelido.json", campo: "comum_obra_campo.json", ficha: "comum_obra_ficha.json" };
  const NOME_ARQ = { obra: "Obras", ap: "Outros nomes", campo: "Campos do cadastro", ficha: "Cadastro das obras" };
  const ESPELHO = { cidade: "municipio", uf: "uf", latitude: "latitude", longitude: "longitude", lotes: "lotes" };   // ficha → comum_obra
  const CAMPOS_CAMPO = ["rotulo", "grupo", "tipo", "unidade", "dono", "pedir_a", "ordem", "ativo"];
  const TIPOS = [["texto", "texto"], ["texto_longo", "texto longo"], ["numero", "número"], ["dinheiro", "dinheiro (R$)"], ["data", "data"], ["coordenada", "coordenada"], ["email", "e-mail"], ["link", "link"]];
  const MOD = "planejamento_controle", SUB = "governanca";
  // situação da obra (combinada com o Felipe em 13/11/2026). Vazio = a confirmar.
  const SITS = [["", "a confirmar"], ["em execução", "em execução"], ["fora de execução", "fora de execução"], ["não virou obra", "não virou obra"]];
  // de onde vem cada outro nome (o código fica no arquivo; aqui só o texto que aparece na tela)
  const SIST = {
    uso_interno: "Nome do dia a dia", apuracao_cji3: "Arquivo de apuração (CJI3)", sap_projeto: "SAP (projeto)", de_para_apuracao: "De-Para da apuração",
    power_bi_obra: "Power BI (obra)", power_bi_fisico: "Power BI (físico)", comercial: "Comercial (Power BI)", comercial_projeto: "Comercial (projeto)",
    cronograma: "Cronograma (pasta do Project)", gerencial: "Gerencial", projetos: "Análise de Projeto", meio_ambiente: "Meio Ambiente",
    curva_obras: "Curva das Obras"
  };
  const CAMPOS_OBRA = ["nome", "nome_curto", "sigla", "situacao", "ativa", "observacao", "municipio", "uf", "latitude", "longitude", "lotes"];   // os 5 últimos: cópia do Cadastro (30/11/2026)
  const CAMPOS_AP = ["apelido", "obra_id", "sistema", "de_onde_vem", "ignorar"];
  const ROT = { nome: "nome oficial", nome_curto: "nome curto", sigla: "sigla", situacao: "situação", ativa: "ativa", observacao: "observação",
                municipio: "cidade (cópia do cadastro)", uf: "UF (cópia do cadastro)", latitude: "latitude (cópia do cadastro)", longitude: "longitude (cópia do cadastro)", lotes: "lotes (cópia do cadastro)",
                apelido: "nome", obra_id: "obra", sistema: "de onde vem", de_onde_vem: "detalhe", ignorar: "não é obra" };

  const S = { pasta: null, orig: {}, dados: {}, marca: {}, aba: "obras", fSit: null, fBusca: "", nObra: "", nSist: "", nBusca: "",
              erros: [], ruins: new Set(), soVer: false, teste: false,
              retrato: false, semPasta: false,
              cObra: null, cFiltro: "todas", pedirTxt: "" };   // aba Cadastro (30/11/2026)   // Abrir na hora (24/11/2026): retrato = só a última leitura guardada no navegador (nada se muda nem grava)
  const travado = () => S.soVer || S.retrato;
  const $ = s => document.querySelector(s);
  const conteudo = $("#conteudo");
  const esc = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clone = o => JSON.parse(JSON.stringify(o));
  const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const dois = n => String(n).padStart(2, "0");
  const iso = d => d.getFullYear() + "-" + dois(d.getMonth() + 1) + "-" + dois(d.getDate());
  const hoje = () => iso(new Date());
  const norm = s => String(s == null ? "" : s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  const vazio = v => v == null || String(v).trim() === "";
  const proxId = (...listas) => listas.flat().reduce((m, r) => Math.max(m, +r.id || 0), 0) + 1;
  const sitTxt = v => vazio(v) ? "a confirmar" : v;
  const sitCls = v => "sit--" + norm(sitTxt(v)).replace(/ /g, "-");
  const sistTxt = k => SIST[k] || k || "—";

  /* ---------- ler ---------- */
  async function lerJson(pasta, nome){ const f = await (await pasta.getFileHandle(nome)).getFile(); return { f, v: JSON.parse(await f.text()) }; }
  async function pastaTeste(){
    let n = ""; try { n = sessionStorage.getItem("uc.acesso.teste") || ""; } catch (e) {}
    if (!n || !navigator.storage || !navigator.storage.getDirectory) return null;
    return (await navigator.storage.getDirectory()).getDirectoryHandle(n, { create: true });
  }

  async function iniciar(){
    if (window.UCAcesso) {   // login (Governança de acesso, 17/11/2026)
      await UCAcesso.exigir({ modulo: MOD, sub: SUB }); UCAcesso.mostrarUsuario();
      S.soVer = !UCAcesso.podeEditar(MOD, SUB);
    }
    if (!emTeste()) await usarRetrato();   // Abrir na hora (24/11/2026): mostra já a última lista lida; a pasta atualiza logo depois
    S.pasta = await pastaTeste();
    if (S.pasta) S.teste = true;
    else {
      if (!window.UCPastas) return falha("Não encontrei o arquivo acesso-pastas.js. Abra a página pela Central do Planejamento e Controle.");
      const sit = await UCPastas.faixa();
      if (sit === "semNavegador") return falha("Abra esta página no <b>Microsoft Edge</b>. Este navegador não deixa a página gravar na pasta.");
      S.pasta = await UCPastas.pasta("comum");
      if (!S.pasta) {
        if (sit === "ok") return falha("Não foi possível encontrar a pasta <b>Banco de dados › _Comum</b> dentro da pasta da equipe.");
        return falha("Para ver e mudar a lista de obras, conecte a pasta da equipe no aviso <b>embaixo da tela</b> (vale para todas as páginas).");
      }
    }
    try { await carregar(); } catch (e) { falha("Não consegui ler a lista de obras: " + esc(e.message)); }
  }
  // com retrato na tela: continua mostrando a lista (só ver) e a faixa de pasta embaixo avisa o que falta
  function falha(html){ if (S.retrato) { S.semPasta = true; desenhar(); return; } conteudo.innerHTML = `<div class="vazio">${html}</div>`; }

  async function carregar(){
    const L = await Promise.all(Object.keys(ARQ).map(t => lerJson(S.pasta, ARQ[t])));   // os dois arquivos ao mesmo tempo
    Object.keys(ARQ).forEach((t, i) => { const { f, v } = L[i]; S.marca[t] = f.lastModified; S.orig[t] = v; S.dados[t] = clone(v); });
    S.erros = []; S.ruins = new Set();
    const vinhaDoRetrato = S.retrato; S.retrato = false; S.semPasta = false;
    if (vinhaDoRetrato) redesenharSemAtrapalhar(); else desenhar();
    if (!S.teste) guardarRetrato();
  }

  /* ---------- Abrir na hora (24/11/2026) ----------
     Guarda no navegador só a lista lida da pasta (sem marca de data). Enquanto a tela mostra o retrato, nada pode ser mudado
     nem salvo; a conferência "o arquivo mudou?" usa sempre a leitura de verdade (S.marca, preenchida só em carregar). */
  const CH_RETRATO = "governanca:retrato";
  function emTeste(){ try { return !!sessionStorage.getItem("uc.acesso.teste"); } catch (e) { return false; } }
  function guardarRetrato(){ if (window.UC && UC.cache) UC.cache.gravar(CH_RETRATO, { v: 2, obra: S.orig.obra, ap: S.orig.ap, campo: S.orig.campo, ficha: S.orig.ficha }); }
  async function usarRetrato(){
    if (!window.UC || !UC.cache) return;
    const r = await UC.cache.ler(CH_RETRATO);
    if (!r || r.v !== 2 || !Array.isArray(r.obra) || !Array.isArray(r.ap) || !Array.isArray(r.campo) || !Array.isArray(r.ficha)) return;
    S.orig = { obra: r.obra, ap: r.ap, campo: r.campo, ficha: r.ficha }; S.dados = clone(S.orig); S.retrato = true;
    try { desenhar(); } catch (e) { console.error(e); }
  }
  // troca o retrato pela leitura de verdade sem tirar a pessoa do que está fazendo (busca com foco continua com o cursor no lugar)
  function redesenharSemAtrapalhar(){
    const a = document.activeElement, busca = a && (a.id === "fBusca" || a.id === "nBusca") ? a.id : "";
    if (!busca && a && conteudo.contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) {
      a.addEventListener("blur", () => setTimeout(desenhar, 0), { once: true }); return;
    }
    const ini = busca ? a.selectionStart : 0, fim = busca ? a.selectionEnd : 0;
    desenhar();
    if (busca) { const e = document.getElementById(busca); if (e) { e.focus(); try { e.setSelectionRange(ini, fim); } catch (x) {} } }
  }

  /* ---------- consultas ---------- */
  const obra = id => S.dados.obra.find(o => o.id === id) || null;
  const nomeObra = id => { if (id == null) return "sem obra"; const o = obra(id) || S.orig.obra.find(x => x.id === id); return o ? (o.nome || "(obra nova sem nome)") : "obra " + id; };
  const vivos = () => S.dados.ap.filter(a => !a._apagar);
  const pendentes = () => vivos().filter(a => a.obra_id == null && !a.ignorar);
  const obrasOrdem = () => S.dados.obra.slice().sort((a, b) => String(a.nome || "").localeCompare(String(b.nome || ""), "pt-BR"));
  function contaNomes(){ const c = {}; vivos().forEach(a => { if (a.obra_id != null) c[a.obra_id] = (c[a.obra_id] || 0) + 1; }); return c; }
  const _idx = new WeakMap();   // índice por id (o cadastro tem ~1.400 linhas)
  const origDe = (t, id) => { const L = S.orig[t]; if (!L) return null; let m = _idx.get(L); if (!m) { m = new Map(L.map(x => [x.id, x])); _idx.set(L, m); } return m.get(id) || null; };
  function linhaMudou(t, r){ const o = origDe(t, r.id); if (!o) return "nova"; if (r._apagar) return "apagar"; return igual(limpar(t, r), limpar(t, o)) ? "" : "mudou"; }

  /* sugestão de obra para um nome sem obra: o nome oficial, o nome curto ou outro nome já ligado aparece dentro dele */
  function sugerir(apelido){
    const n = norm(apelido), achou = new Map();
    const marca = (id, tam) => { if (id != null && (!achou.has(id) || achou.get(id) < tam)) achou.set(id, tam); };
    S.dados.obra.forEach(o => [o.nome, o.nome_curto].forEach(x => { const k = norm(x); if (k.length >= 4 && n.includes(k)) marca(o.id, k.length); }));
    vivos().forEach(a => { if (a.obra_id == null) return; const k = norm(a.apelido); if (k.length >= 4 && k !== n && n.includes(k)) marca(a.obra_id, k.length); });
    return [...achou.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]);
  }

  /* ---------- desenhar ---------- */
  function desenhar(){
    document.querySelectorAll("#abas button").forEach(b => {
      b.classList.toggle("ativa", b.dataset.aba === S.aba);
      if (b.dataset.aba === "alerta") { const n = pendentes().length; b.innerHTML = "Nomes sem obra" + (n ? ` <span class="n">${n}</span>` : ""); }
      if (b.dataset.aba === "cadastro") { const n = fichas().filter(f => f.situacao === "a conferir").length; b.innerHTML = "Cadastro" + (n ? ` <span class="n">${n}</span>` : ""); }
    });
    let h = "";
    if (S.retrato && S.aba !== "como") h += S.semPasta   // Abrir na hora (24/11/2026)
      ? `<div class="muted" style="margin:0 0 8px">Mostrando a última lista lida neste computador. Para atualizar e mudar, conecte a pasta da equipe (aviso embaixo da tela).</div>`
      : `<div class="muted" style="margin:0 0 8px">⟳ atualizando… (será possível alterar ao terminar)</div>`;
    if (S.soVer && S.aba !== "como") h += `<div class="soVer">👁 Você está em <b>Só ver</b>: é possível consultar a lista, mas não para mudar. Para mudar, peça "Pode trabalhar" em Governança.</div>`;
    if (S.aba === "obras") h += telaObras();
    else if (S.aba === "nomes") h += telaNomes();
    else if (S.aba === "alerta") h += telaAlerta();
    else if (S.aba === "cadastro") h += telaCadastro();
    else if (S.aba === "campos") h += telaCampos();
    else h += telaComo();
    conteudo.innerHTML = h;
    marcarErros();
    barra();
  }
  const dis = () => travado() ? " disabled" : "";
  const inp = (t, r, k, extra) => `<input type="text" data-t="${t}" data-id="${r.id}" data-k="${k}" value="${esc(r[k])}"${extra || ""}${dis()}>`;

  /* ----- aba Obras ----- */
  function telaObras(){
    const L = S.dados.obra, cont = { todas: L.length };
    SITS.forEach(([v]) => cont[v] = L.filter(o => (vazio(o.situacao) ? "" : o.situacao) === v).length);
    const pend = pendentes().length;
    let h = `<h2>Obras</h2><p class="intro">A lista única. O <b>nome oficial</b> tem que ser igual ao do Power BI (BaseDashboard_v2 › dLocalizacaoObras › NomeFiltroObra).
      Clique na caixa de uma situação para filtrar. Obra não é apagada: se acabou ou não aconteceu, mude a <b>situação</b>.</p>`;
    if (pend) h += `<div class="alerta">⚠ <b>${pend} ${pend === 1 ? "nome ainda não está ligado" : "nomes ainda não estão ligados"} a nenhuma obra.</b> Enquanto isso, ${pend === 1 ? "ele não entra" : "eles não entram"} nos números da obra. <button type="button" class="bt bt--mini bt--forte" data-acao="irAlerta">Resolver</button></div>`;
    h += `<div class="resumo">` +
      `<button type="button" data-fsit="*" class="${S.fSit == null ? "ativo" : ""}"><b>${cont.todas}</b><span>todas as obras</span></button>` +
      SITS.map(([v, txt]) => `<button type="button" data-fsit="${esc(v)}" class="${S.fSit === v ? "ativo" : ""}${v === "" ? " r--confirmar" : ""}"><b>${cont[v]}</b><span>${txt}</span></button>`).join("") + `</div>`;
    h += `<div class="filtros"><input type="search" id="fBusca" placeholder="Procurar obra, sigla, cidade ou outro nome…" value="${esc(S.fBusca)}">
      <span class="conta" id="fConta"></span><span class="esp"></span>${travado() ? "" : `<button type="button" class="bt" data-acao="novaObra" data-uc-editar>+ Nova obra</button>`}</div>`;
    h += `<div class="tab-wrap"><table class="ed"><thead><tr><th>Nº</th><th>Nome oficial</th><th>Nome curto</th><th>Sigla</th><th>Cidade</th><th>Situação</th><th>Ativa</th><th>Outros nomes</th><th>Observação</th></tr></thead>
      <tbody id="tbObras">${linhasObras()}</tbody></table></div>`;
    return h;
  }
  function filtroObras(){
    const b = norm(S.fBusca), porObra = {};
    if (b) vivos().forEach(a => { if (a.obra_id != null && norm(a.apelido).includes(b)) porObra[a.obra_id] = true; });
    return obrasOrdem().filter(o => {
      if (S.fSit != null && (vazio(o.situacao) ? "" : o.situacao) !== S.fSit && !(!origDe("obra", o.id))) return false;
      if (!b) return true;
      return [o.nome, o.nome_curto, o.sigla, o.municipio, o.uf, o.id].some(x => norm(x).includes(b)) || porObra[o.id];
    });
  }
  function linhasObras(){
    const c = contaNomes(), L = filtroObras();
    setTimeout(() => { const e = $("#fConta"); if (e) e.textContent = L.length === S.dados.obra.length ? "" : L.length + " de " + S.dados.obra.length; });
    if (!L.length) return `<tr><td colspan="9" class="muted" style="padding:16px">Nenhuma obra com esse filtro.</td></tr>`;
    return L.map(o => {
      const m = linhaMudou("obra", o), n = c[o.id] || 0;
      return `<tr class="${m}" data-linha="obra:${o.id}">
        <td class="id">${o.id}</td>
        <td class="nome-of">${inp("obra", o, "nome", ' placeholder="nome oficial"')}</td>
        <td class="w-curto">${inp("obra", o, "nome_curto")}</td>
        <td class="w-sigla">${inp("obra", o, "sigla")}</td>
        <td class="muted">${esc([o.municipio, o.uf].filter(Boolean).join("/") || "—")}</td>
        <td class="w-sit"><select class="sit ${sitCls(o.situacao)}" data-t="obra" data-id="${o.id}" data-k="situacao"${dis()}>${SITS.map(([v, txt]) => `<option value="${esc(v)}"${(vazio(o.situacao) ? "" : o.situacao) === v ? " selected" : ""}>${txt}</option>`).join("")}</select></td>
        <td class="cx"><label class="liga" title="Ativa = aparece nas listas das páginas"><input type="checkbox" data-t="obra" data-id="${o.id}" data-k="ativa"${o.ativa !== false ? " checked" : ""}${dis()}><span></span></label></td>
        <td class="cx">${n ? `<button type="button" class="chip" data-vernomes="${o.id}" title="Ver os outros nomes desta obra">${n} ${n === 1 ? "nome" : "nomes"}</button>` : `<span class="chip chip--zero">nenhum</span>`}</td>
        <td class="w-obs">${inp("obra", o, "observacao", ` title="${esc(o.observacao)}"`)}</td></tr>`;
    }).join("");
  }

  /* ----- aba Outros nomes ----- */
  function opcoesObra(sel, comSem){
    return (comSem ? `<option value=""${sel == null ? " selected" : ""}>— sem obra —</option>` : "") +
      obrasOrdem().map(o => `<option value="${o.id}"${o.id === sel ? " selected" : ""}>${esc(o.nome || "(obra nova sem nome)")}</option>`).join("");
  }
  function sistemas(){ const s = new Set(Object.keys(SIST)); S.dados.ap.forEach(a => a.sistema && s.add(a.sistema)); return [...s]; }
  function telaNomes(){
    let h = `<h2>Outros nomes</h2><p class="intro">Cada nome que aparece em outro lugar (SAP, apuração, Cronograma, planilhas das áreas) aponta para uma obra da lista.
      Assim as páginas sabem que, por exemplo, <b>MM</b> e <b>RESERVA MONTE MOR II</b> são a mesma obra. Marque <b>Não é obra</b> para nomes que não são obra (ex.: modelo de EAP), e eles param de aparecer no alerta.</p>`;
    h += `<div class="filtros">
      <select id="nObra"><option value="">Todas as obras</option><option value="sem"${S.nObra === "sem" ? " selected" : ""}>— sem obra —</option>${obrasOrdem().map(o => `<option value="${o.id}"${String(o.id) === S.nObra ? " selected" : ""}>${esc(o.nome || "(obra nova)")}</option>`).join("")}</select>
      <select id="nSist"><option value="">Todos os lugares</option>${sistemas().map(k => `<option value="${esc(k)}"${k === S.nSist ? " selected" : ""}>${esc(sistTxt(k))}</option>`).join("")}</select>
      <input type="search" id="nBusca" placeholder="Procurar nome…" value="${esc(S.nBusca)}">
      <span class="conta" id="nConta"></span><span class="esp"></span>${travado() ? "" : `<button type="button" class="bt" data-acao="novoNome" data-uc-editar>+ Novo nome</button>`}</div>`;
    h += `<div class="tab-wrap"><table class="ed"><thead><tr><th>Nº</th><th>Outro nome</th><th>Obra</th><th>De onde vem</th><th>Detalhe</th><th>Não é obra</th><th></th></tr></thead>
      <tbody id="tbNomes">${linhasNomes()}</tbody></table></div>`;
    return h;
  }
  function filtroNomes(){
    const b = norm(S.nBusca);
    return S.dados.ap.filter(a => {
      if (S.nObra === "sem" && a.obra_id != null) return false;
      if (S.nObra && S.nObra !== "sem" && String(a.obra_id) !== S.nObra && origDe("ap", a.id)) return false;
      if (S.nSist && a.sistema !== S.nSist && origDe("ap", a.id)) return false;
      return !b || norm(a.apelido).includes(b) || norm(a.de_onde_vem).includes(b) || !origDe("ap", a.id);
    }).sort((a, b2) => (origDe("ap", a.id) ? 0 : 1) - (origDe("ap", b2.id) ? 0 : 1) || norm(a.apelido).localeCompare(norm(b2.apelido)));
  }
  function linhasNomes(){
    const L = filtroNomes();
    setTimeout(() => { const e = $("#nConta"); if (e) e.textContent = L.length + (L.length === 1 ? " nome" : " nomes"); });
    if (!L.length) return `<tr><td colspan="7" class="muted" style="padding:16px">Nenhum nome com esse filtro.</td></tr>`;
    return L.map(a => {
      const m = linhaMudou("ap", a), ap = !!a._apagar, d = ap ? " disabled" : dis();
      return `<tr class="${m}" data-linha="ap:${a.id}">
        <td class="id">${a.id}</td>
        <td class="w-nome"><input type="text" data-t="ap" data-id="${a.id}" data-k="apelido" value="${esc(a.apelido)}" placeholder="nome como aparece"${d}></td>
        <td><select data-t="ap" data-id="${a.id}" data-k="obra_id"${d}>${opcoesObra(a.obra_id, true)}</select></td>
        <td><select data-t="ap" data-id="${a.id}" data-k="sistema"${d}>${sistemas().map(k => `<option value="${esc(k)}"${k === a.sistema ? " selected" : ""}>${esc(sistTxt(k))}</option>`).join("")}</select></td>
        <td class="w-det"><input type="text" data-t="ap" data-id="${a.id}" data-k="de_onde_vem" value="${esc(a.de_onde_vem)}" title="${esc(a.de_onde_vem)}"${d}></td>
        <td class="cx"><label class="liga" title="Não é obra: não aparece no alerta de nome sem obra"><input type="checkbox" data-t="ap" data-id="${a.id}" data-k="ignorar"${a.ignorar ? " checked" : ""}${d}><span></span></label></td>
        <td class="cx">${travado() ? "" : ap ? `<button type="button" class="bt bt--mini bt--sec" data-volta="${a.id}">voltar</button>` : `<button type="button" class="bt--icone" data-apaga="${a.id}" title="Apagar este nome">🗑</button>`}</td></tr>`;
    }).join("");
  }

  /* ----- aba Nomes sem obra (o alerta de nome desconhecido) ----- */
  function telaAlerta(){
    // mostra os que estavam sem obra quando a página abriu (para ver o que já foi resolvido) e os novos sem obra
    const L = S.dados.ap.filter(a => { const o = origDe("ap", a.id); return (o && o.obra_id == null && !o.ignorar) || (a.obra_id == null && !a.ignorar && !a._apagar); });
    const falta = pendentes().length;
    let h = `<h2>Nomes sem obra</h2><p class="intro">São nomes que apareceram em algum lugar (apuração, SAP, planilha de uma área) e ainda <b>não se sabe a que obra pertencem</b>.
      Enquanto não forem ligados, o que vier com esse nome não entra nos números de nenhuma obra. Escolha a obra, ou marque <b>Não é obra</b>.</p>`;
    if (!L.length) h += `<div class="nota">✓ Nenhum nome sem obra. Tudo ligado.</div>`;
    else {
      h += falta ? `<div class="alerta">⚠ Falta resolver <b>${falta}</b>. Depois clique em <b>Conferir e salvar</b>.</div>` : `<div class="nota">✓ Todos resolvidos. Falta clicar em <b>Conferir e salvar</b>.</div>`;
      h += `<div class="desc">` + L.map(a => {
        const ok = a.obra_id != null || a.ignorar || a._apagar;
        const sug = !ok ? sugerir(a.apelido) : [];
        const res = a._apagar ? "vai ser apagado" : a.ignorar ? "marcado como <b>não é obra</b>" : a.obra_id != null ? "ligado a <b>" + esc(nomeObra(a.obra_id)) + "</b>" : "";
        return `<div class="desc__item${ok ? " resolvido" : ""}">
          <div><div class="desc__nome">${ok ? "✓ " : "⚠ "}${esc(a.apelido || "(sem texto)")}</div>
            <div class="desc__onde">${esc(sistTxt(a.sistema))}${a.de_onde_vem ? " · " + esc(a.de_onde_vem) : ""}</div>
            ${ok ? `<div class="sugere">${res}</div>` : sug.length ? `<div class="sugere">Parece ser:${sug.map(id => `<button type="button" data-liga="${a.id}" data-obra="${id}"${dis()}>${esc(nomeObra(id))}</button>`).join("")}</div>` : ""}</div>
          <div class="desc__acoes">${travado() ? "" : ok
            ? (origDe("ap", a.id) ? `<button type="button" class="bt bt--mini bt--sec" data-desfaz="${a.id}">desfazer</button>` : "")
            : `<select data-t="ap" data-id="${a.id}" data-k="obra_id"><option value="">Escolher a obra…</option>${opcoesObra(null, false)}</select>
               <button type="button" class="bt bt--mini bt--sec" data-naoobra="${a.id}">Não é obra</button>`}</div></div>`;
      }).join("") + `</div>`;
    }
    const ign = S.dados.ap.filter(a => a.ignorar && !a._apagar && (origDe("ap", a.id) || {}).ignorar);
    if (ign.length) h += `<details class="ignorados"><summary>Marcados como “não é obra” (${ign.length})</summary><ul>${ign.map(a => `<li><b>${esc(a.apelido)}</b> <span class="muted">· ${esc(sistTxt(a.sistema))}${a.de_onde_vem ? " · " + esc(a.de_onde_vem) : ""}</span>
      ${travado() ? "" : `<button type="button" class="bt bt--mini bt--sec" data-avisa="${a.id}">voltar a avisar</button>`}</li>`).join("")}</ul></details>`;
    return h;
  }

  /* ----- aba Como funciona ----- */
  function telaComo(){
    return `<div class="como"><h2>Como funciona</h2>
      <p class="intro">É como uma agenda de contatos: cada obra tem <b>um nome oficial</b>, e os apelidos que cada área usa ficam guardados embaixo dele.
        Quando uma página encontra um nome, procura aqui para saber de qual obra é.</p>
      <table class="simples"><thead><tr><th>Parte</th><th>O que é</th><th>Onde fica</th></tr></thead><tbody>
        <tr><td><b>Obras</b></td><td>Uma linha por obra. Nome oficial = o mesmo do Power BI (NomeFiltroObra). Situação: em execução, fora de execução, não virou obra ou a confirmar.</td><td>Banco de dados › _Comum › comum_obra.json</td></tr>
        <tr><td><b>Outros nomes</b></td><td>Cada nome usado no SAP, nas apurações, no Cronograma e nas planilhas das áreas, apontando para a obra.</td><td>Banco de dados › _Comum › comum_obra_apelido.json</td></tr>
        <tr><td><b>Nomes sem obra</b></td><td>Nomes que ainda não estão ligados a nenhuma obra. Aparecem com ⚠ até alguém escolher a obra ou marcar “não é obra”.</td><td>os mesmos outros nomes, com a obra vazia</td></tr>
      </tbody></table>
      <h3>Regras</h3><ul>
        <li>Nada é gravado sem <b>Conferir e salvar</b>. Antes de gravar, a versão anterior fica guardada em <b>Banco de dados › _Comum › _anteriores</b>.</li>
        <li>Se outra pessoa salvou a lista depois que você abriu a página, nada é gravado: abra novamente (F5) e refaça.</li>
        <li>O número (Nº) de cada obra e de cada nome <b>nunca muda</b>. As outras páginas guardam esse número.</li>
        <li>Obra <b>não é apagada</b>: se acabou, use “fora de execução”; se nunca aconteceu, “não virou obra”.</li>
        <li>Mudou o <b>nome oficial</b>? Ele precisa continuar igual ao do Power BI. Se o Power BI mudou, mude aqui também.</li>
        <li>Quem só tem “Só ver” na Governança consulta, mas não muda nada. Toda gravação fica no Registro de edições.</li>
      </ul></div>`;
  }

  /* ===================== CADASTRO DA OBRA (30/11/2026) ===================== */
  const fichas = () => (S.dados.ficha || []).filter(f => !f._apagar);
  const camposAtivos = () => (S.dados.campo || []).filter(c => c.ativo !== false).sort((a, b) => (+a.ordem || 0) - (+b.ordem || 0));
  const campoDe = k => (S.dados.campo || []).find(c => c.id === k) || { id: k, rotulo: k, tipo: "texto" };
  let fRef = null, fLen = -1, fMap = null;
  const fichaDe = (oid, k) => {
    const L = S.dados.ficha || [];
    if (fRef !== L || fLen !== L.length) { fRef = L; fLen = L.length; fMap = new Map(); L.forEach(f => { if (!f._apagar) fMap.set(f.obra_id + "|" + f.campo, f); }); }
    return fMap.get(oid + "|" + k) || null;
  };
  const temValor = f => !!f && !vazio(f.valor);
  const fonteCurta = s => !s ? "" : /BaseDashboard/i.test(s) ? "BaseDashboard" : /Curva/i.test(s) ? "Curva das Obras" : s;
  function contaObra(oid){
    let falta = 0, conf = 0;
    camposAtivos().forEach(c => { const f = fichaDe(oid, c.id); if (!temValor(f)) falta++; else if (f.situacao === "a conferir") conf++; });
    return { falta, conf };
  }
  // número digitado: aceita "1.234,56" (jeito brasileiro) e "1234.56"
  function paraNumero(v){
    if (typeof v === "number") return v;
    let s = String(v == null ? "" : v).replace(/[R$\s%m²³]/g, "").trim(); if (!s) return null;
    if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
    const n = Number(s); return isFinite(n) ? n : NaN;
  }
  const fmt = (n, casas) => n == null || isNaN(n) ? "—" : n.toLocaleString("pt-BR", { maximumFractionDigits: casas == null ? 2 : casas });
  function valorNum(oid, k){ const f = fichaDe(oid, k); if (!temValor(f)) return null; const n = paraNumero(f.valor); return isNaN(n) ? null : n; }
  // copia cidade, UF, latitude, longitude e lotes para comum_obra.json (as páginas antigas leem de lá)
  function espelhar(oid, ...so){   // so = campos que a pessoa mexeu (só esses são copiados)
    const o = obra(oid); if (!o) return;
    for (const k in ESPELHO) {
      if (!so.includes(k)) continue;
      const f = fichaDe(oid, k); let v = temValor(f) ? f.valor : null;
      if (v != null && ["latitude", "longitude", "lotes"].includes(k)) { const n = paraNumero(v); v = isNaN(n) ? o[ESPELHO[k]] : n; }
      if (v != null && k === "uf") v = String(v).trim().toUpperCase();
      if (v != null && typeof v === "string") v = v.replace(/\s+/g, " ").trim();
      const atual = o[ESPELHO[k]], orig = (origDe("obra", oid) || {})[ESPELHO[k]];
      if (!igual(atual, v)) o[ESPELHO[k]] = (v == null && orig != null && !temValor(f)) ? orig : v;
    }
  }
  function novaFicha(oid, k){
    const id = proxId(S.dados.ficha, S.orig.ficha);
    const f = { id, obra_id: oid, campo: k, valor: null, fonte: "digitado na tela Governança", situacao: "ok", valor_outro: null, fonte_outro: null, criado_em: null, alterado_em: null, alterado_por: null };
    S.dados.ficha.push(f); return f;
  }

  function telaCadastro(){
    if (!S.dados.ficha || !S.dados.campo) return `<div class="vazio">Lendo o cadastro…</div>`;
    const L = obrasOrdem().map(o => Object.assign({ o }, contaObra(o.id)));
    const totConf = L.reduce((s, x) => s + x.conf, 0), comFalta = L.filter(x => x.falta).length;
    const vis = L.filter(x => S.cFiltro === "conf" ? x.conf : S.cFiltro === "falta" ? x.falta : true);
    if (S.cObra == null || !obra(S.cObra)) S.cObra = (L.find(x => x.conf) || L[0] || {}).o ? (L.find(x => x.conf) || L[0]).o.id : null;
    let h = `<h2>Cadastro das obras</h2><p class="intro">Tudo o que descreve o empreendimento e <b>não nasce dentro de uma área</b>: localização, lotes, produto, equipe,
      dados do projeto aprovado e a foto da viabilidade. Nasce aqui, uma vez, e as outras áreas leem daqui. As datas (TVO, entrega) continuam vindo do Cronograma.</p>`;
    h += `<div class="resumo">
      <button type="button" data-cfiltro="todas" class="${S.cFiltro === "todas" ? "ativo" : ""}"><b>${L.length}</b><span>obras</span></button>
      <button type="button" data-cfiltro="conf" class="r--confirmar ${S.cFiltro === "conf" ? "ativo" : ""}"><b>${totConf}</b><span>dados a conferir (planilhas divergentes)</span></button>
      <button type="button" data-cfiltro="falta" class="${S.cFiltro === "falta" ? "ativo" : ""}"><b>${comFalta}</b><span>obras com dado faltando</span></button></div>`;
    h += `<div class="cad-obras">${vis.map(x => `<button type="button" class="cad-ob${x.o.id === S.cObra ? " ativa" : ""}" data-cobra="${x.o.id}">
      <span>${esc(x.o.nome || "(obra nova)")}</span>${x.conf ? `<i class="b b--conf" title="a conferir">⚠ ${x.conf}</i>` : ""}${x.falta ? `<i class="b" title="campos vazios">${x.falta} vazios</i>` : `<i class="b b--ok">✓</i>`}</button>`).join("") || `<span class="muted">Nenhuma obra com esse filtro.</span>`}</div>`;
    if (S.cObra != null) h += fichaObra(S.cObra);
    return h;
  }
  function fichaObra(oid){
    const o = obra(oid), c = contaObra(oid), grupos = [];
    camposAtivos().forEach(k => { let g = grupos.find(x => x.nome === (k.grupo || "Outros")); if (!g) grupos.push(g = { nome: k.grupo || "Outros", L: [] }); g.L.push(k); });
    let h = `<div class="ficha"><div class="ficha__cab"><div><h3>${esc(o.nome)}</h3><span class="muted">${c.falta} ${c.falta === 1 ? "campo vazio" : "campos vazios"} · ${c.conf} a conferir</span></div>
      <span class="esp"></span><button type="button" class="bt" data-acao="pedir">📋 O que pedir para completar</button></div>`;
    if (S.pedirTxt) h += `<div class="nota"><b>Copiado.</b> Cole no e-mail ou no Teams:<pre class="pedir">${esc(S.pedirTxt)}</pre></div>`;
    grupos.forEach(g => {
      h += `<h4 class="ficha__grupo">${esc(g.nome)} <span class="muted">· nasce em: ${esc((g.L[0].dono || "").split(" —")[0])}</span></h4><div class="ficha__grade">`;
      g.L.forEach(k => h += campoFicha(oid, k));
      h += `</div>`;
    });
    h += contas(oid);
    h += `<p class="muted" style="margin-top:14px">TVO, entrega e status da obra vêm do <b>Cronograma</b> (não são digitados aqui).</p></div>`;
    return h;
  }
  function campoFicha(oid, k){
    const f = fichaDe(oid, k.id), v = f ? f.valor : "", conf = f && f.situacao === "a conferir";
    const at = f ? `data-t="ficha" data-id="${f.id}" data-k="valor"` : `data-novo="${oid}|${esc(k.id)}"`;
    const ph = k.tipo === "coordenada" ? ` placeholder="ou cole o link do Google Maps"` : k.tipo === "data" ? ` placeholder="AAAA-MM-DD"` : "";
    const ctl = k.tipo === "texto_longo" ? `<textarea ${at} rows="3"${dis()}>${esc(v)}</textarea>` : `<input type="text" ${at} value="${esc(v)}"${ph}${dis()}>`;
    const abrir = k.tipo === "link" && temValor(f) && /^https?:/i.test(f.valor) ? ` <a href="${esc(f.valor)}" target="_blank" rel="noopener">abrir ↗</a>` : "";
    const mudou = f && linhaMudou("ficha", f);
    return `<div class="fc${temValor(f) ? "" : " fc--vazio"}${conf ? " fc--conf" : ""}${mudou ? " fc--mudou" : ""}${k.tipo === "texto_longo" ? " fc--largo" : ""}">
      <span class="fc__rot">${esc(k.rotulo)}${k.unidade ? ` <small>(${esc(k.unidade)})</small>` : ""}</span>${ctl}
      <small class="fc__fonte">${temValor(f) ? "fonte: " + esc(fonteCurta(f.fonte)) : "vazio · pedir a: " + esc(k.pedir_a || "—")}${abrir}</small>
      ${conf ? `<div class="fc__conf">As planilhas divergem. Qual vale?
        <button type="button" data-usar="${f.id}" data-qual="este"${dis()}>${esc(f.valor)} <small>${esc(fonteCurta(f.fonte))}</small></button>
        <button type="button" data-usar="${f.id}" data-qual="outro"${dis()}>${esc(f.valor_outro)} <small>${esc(fonteCurta(f.fonte_outro))}</small></button></div>` : ""}</div>`;
  }
  function contas(oid){
    const n = k => valorNum(oid, k), at = n("area_total"), au = n("area_util"), av = n("area_viaria"), cc = n("custo_contrapartida"), cl = n("custo_loteamento");
    const div = (a, b) => a != null && b ? a / b : null;
    const L = [["Aproveitamento", div(au, at), "%"], ["Índice viário", div(av, au), "%"], ["Custo da contrapartida por m² útil", div(cc, au), "R$"],
               ["Custo do loteamento por m² útil", div(cl, au), "R$"], ["Custo total por m² útil", div((cc || 0) + (cl || 0), au), "R$"]];
    return `<h4 class="ficha__grupo">Contas <span class="muted">· calculadas automaticamente, sem digitação</span></h4><div class="ficha__grade">${L.map(([r, v, u]) =>
      `<div class="fc fc--conta"><span class="fc__rot">${r}</span><b>${v == null ? "—" : u === "%" ? fmt(v * 100, 1) + "%" : "R$ " + fmt(v, 2)}</b></div>`).join("")}</div>`;
  }
  function textoPedir(oid){
    const o = obra(oid), por = {};
    camposAtivos().forEach(k => { const f = fichaDe(oid, k.id); if (!temValor(f)) (por[k.pedir_a || "—"] = por[k.pedir_a || "—"] || []).push(k.rotulo + (k.unidade ? " (" + k.unidade + ")" : "")); });
    const conf = camposAtivos().filter(k => { const f = fichaDe(oid, k.id); return f && f.situacao === "a conferir"; })
      .map(k => { const f = fichaDe(oid, k.id); return k.rotulo + ": " + f.valor + " (" + fonteCurta(f.fonte) + ") ou " + f.valor_outro + " (" + fonteCurta(f.fonte_outro) + ")?"; });
    const L = ["Dados que faltam no cadastro da obra " + o.nome + " (Produção Conectada › Governança):", ""];
    Object.keys(por).forEach(p => { L.push("Para " + p + ":"); por[p].forEach(x => L.push("- " + x)); L.push(""); });
    if (conf.length) { L.push("A confirmar (as planilhas divergem):"); conf.forEach(x => L.push("- " + x)); }
    if (L.length === 2) L.push("Nada faltando. ✓");
    return L.join("\n").trim();
  }

  /* ----- aba Campos: a lista de campos do cadastro (sem mexer no código) ----- */
  function telaCampos(){
    if (!S.dados.campo) return `<div class="vazio">Lendo os campos…</div>`;
    const usos = {}; fichas().forEach(f => { if (temValor(f)) usos[f.campo] = (usos[f.campo] || 0) + 1; });
    const L = S.dados.campo.slice().sort((a, b) => (+a.ordem || 0) - (+b.ordem || 0));
    let h = `<h2>Campos do cadastro</h2><p class="intro">A lista do que cada obra tem no Cadastro. Dá para <b>mudar o nome, o grupo, a ordem, a quem pedir</b>, desligar um campo
      ou criar um novo, sem alterar o código. O código (1ª coluna) nunca muda: as páginas procuram o campo por ele.</p>`;
    h += `<div class="filtros"><span class="esp"></span>${travado() ? "" : `<button type="button" class="bt" data-acao="novoCampo" data-uc-editar>+ Novo campo</button>`}</div>`;
    h += `<div class="tab-wrap"><table class="ed"><thead><tr><th>Código</th><th>Nome na tela</th><th>Grupo</th><th>Tipo</th><th>Unidade</th><th>Nasce em</th><th>Pedir a</th><th>Ordem</th><th>Ativo</th><th>Obras com valor</th></tr></thead><tbody>` +
      L.map(c => `<tr class="${linhaMudou("campo", c)}" data-linha="campo:${c.id}">
        <td class="id">${origDe("campo", c.id) ? esc(c.id) : "(novo)"}</td>
        <td class="w-nome">${inp("campo", c, "rotulo")}</td><td class="w-curto">${inp("campo", c, "grupo")}</td>
        <td><select data-t="campo" data-id="${esc(c.id)}" data-k="tipo"${dis()}>${TIPOS.map(([v, t]) => `<option value="${v}"${v === c.tipo ? " selected" : ""}>${t}</option>`).join("")}</select></td>
        <td class="w-sigla">${inp("campo", c, "unidade")}</td><td class="w-curto">${inp("campo", c, "dono")}</td><td class="w-curto">${inp("campo", c, "pedir_a")}</td>
        <td class="w-sigla">${inp("campo", c, "ordem")}</td>
        <td class="cx"><label class="liga"><input type="checkbox" data-t="campo" data-id="${esc(c.id)}" data-k="ativo"${c.ativo !== false ? " checked" : ""}${dis()}><span></span></label></td>
        <td class="cx">${usos[c.id] || 0}</td></tr>`).join("") + `</tbody></table></div>`;
    return h;
  }
  const slug = s => norm(s).replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40) || "campo";

  /* ---------- erros e barra ---------- */
  function marcarErros(){ S.ruins.forEach(k => { const [t, id, c] = k.split(":"); const e = conteudo.querySelector(`[data-t="${t}"][data-id="${id}"][data-k="${c}"]`); if (e) e.classList.add("erro"); }); }
  function barra(){
    const n = mudancas().length;
    $("#barraSalvar").hidden = !n || travado();
    $("#bsTexto").innerHTML = `<b>${n} ${n === 1 ? "alteração" : "alterações"}</b> ainda não ${n === 1 ? "salva" : "salvas"}.`;
  }

  /* ---------- o que mudou ---------- */
  const mostra = (k, v) => k === "obra_id" ? nomeObra(v) : k === "situacao" ? sitTxt(v) : (k === "ativa" || k === "ignorar" || k === "ativo") ? (v ? "sim" : "não") : k === "sistema" ? sistTxt(v) : (vazio(v) ? "(vazio)" : String(v));
  function mudancas(){
    const L = [];
    for (const r of S.dados.obra) {
      const o = origDe("obra", r.id);
      if (!o) { L.push({ t: "obra", txt: `Obra nova (Nº ${r.id}): ${r.nome || "(sem nome)"} — situação ${sitTxt(r.situacao)}` }); continue; }
      const a = limpar("obra", r), b = limpar("obra", o);
      CAMPOS_OBRA.forEach(k => { if (!igual(a[k], b[k])) L.push({ t: "obra", txt: `${b.nome}: ${ROT[k]} “${mostra(k, b[k])}” → “${mostra(k, a[k])}”`, oficial: k === "nome" }); });
    }
    for (const r of S.dados.ap) {
      const o = origDe("ap", r.id);
      if (!o) { if (!r._apagar) L.push({ t: "ap", txt: `Nome novo: “${r.apelido || "(vazio)"}” → ${nomeObra(r.obra_id)}${r.ignorar ? " (não é obra)" : ""}` }); continue; }
      if (r._apagar) { L.push({ t: "ap", txt: `Apagar o nome “${o.apelido}” (${nomeObra(o.obra_id)})` }); continue; }
      const a = limpar("ap", r), b = limpar("ap", o);
      CAMPOS_AP.forEach(k => { if (!igual(a[k], b[k])) L.push({ t: "ap", txt: `“${b.apelido}”: ${ROT[k]} “${mostra(k, b[k])}” → “${mostra(k, a[k])}”` }); });
    }
    for (const r of (S.dados.campo || [])) {   // aba Campos (30/11/2026)
      const o = origDe("campo", r.id);
      if (!o) { L.push({ t: "campo", txt: `Campo novo: ${r.rotulo || "(sem nome)"} (grupo ${r.grupo || "—"})` }); continue; }
      const a = limpar("campo", r), b = limpar("campo", o);
      CAMPOS_CAMPO.forEach(k => { if (!igual(a[k], b[k])) L.push({ t: "campo", txt: `Campo “${b.rotulo}”: ${k === "pedir_a" ? "pedir a" : k} “${mostra(k, b[k])}” → “${mostra(k, a[k])}”` }); });
    }
    for (const r of (S.dados.ficha || [])) {   // aba Cadastro (30/11/2026)
      const o = origDe("ficha", r.id), a = limpar("ficha", r), rot = nomeObra(r.obra_id) + ": " + campoDe(r.campo).rotulo;
      if (!o) { if (a.valor != null) L.push({ t: "ficha", txt: `${rot} → “${a.valor}”` }); continue; }
      const b = limpar("ficha", o);
      if (a.valor == null) { if (b.valor != null) L.push({ t: "ficha", txt: `${rot}: apagar “${b.valor}”` }); continue; }
      if (!igual(a.valor, b.valor)) L.push({ t: "ficha", txt: `${rot}: “${b.valor ?? "(vazio)"}” → “${a.valor}”${b.situacao === "a conferir" ? " (conferido)" : ""}` });
      else if (a.situacao !== b.situacao) L.push({ t: "ficha", txt: `${rot}: conferido, fica “${a.valor}”` });
    }
    return L;
  }
  function validar(){
    S.erros = []; S.ruins = new Set();
    const err = (msg, t, id, k) => { S.erros.push({ msg }); if (t) S.ruins.add(t + ":" + id + ":" + k); };
    const nomes = {}, siglas = {};
    S.dados.obra.forEach(o => {
      if (vazio(o.nome)) err(`A obra Nº ${o.id} está sem nome oficial.`, "obra", o.id, "nome");
      else { const k = norm(o.nome); if (nomes[k] != null) { err(`Duas obras com o mesmo nome oficial: “${o.nome}” (Nº ${nomes[k]} e Nº ${o.id}).`, "obra", o.id, "nome"); } else nomes[k] = o.id; }
      if (!vazio(o.sigla)) { const k = norm(o.sigla); if (siglas[k] != null) err(`A sigla “${o.sigla}” está em duas obras (Nº ${siglas[k]} e Nº ${o.id}).`, "obra", o.id, "sigla"); else siglas[k] = o.id; }
    });
    const vistos = {};
    vivos().forEach(a => {
      if (vazio(a.apelido)) { err(`O nome Nº ${a.id} está vazio.`, "ap", a.id, "apelido"); return; }
      const k = norm(a.apelido) + "|" + a.sistema + "|" + a.obra_id, mexeu = linhaMudou("ap", a);
      if (vistos[k] && (mexeu || vistos[k].mexeu)) err(`O nome “${a.apelido}” já existe para ${nomeObra(a.obra_id)} (mesmo lugar). Apague um deles.`, "ap", a.id, "apelido");
      else vistos[k] = { id: a.id, mexeu };
      if (a.obra_id != null && !obra(a.obra_id)) err(`O nome “${a.apelido}” aponta para uma obra que não existe (Nº ${a.obra_id}).`, "ap", a.id, "obra_id");
    });
    (S.dados.campo || []).forEach(c => {   // 30/11/2026
      if (vazio(c.rotulo)) err(`Um campo do cadastro está sem nome.`, "campo", c.id, "rotulo");
      if (isNaN(paraNumero(c.ordem)) || paraNumero(c.ordem) == null) err(`O campo “${c.rotulo || c.id}” está com a ordem inválida (use um número).`, "campo", c.id, "ordem");
    });
    (S.dados.ficha || []).forEach(f => {
      if (!linhaMudou("ficha", f)) return;
      const r = limpar("ficha", f), c = campoDe(f.campo), nome = nomeObra(f.obra_id) + " › " + c.rotulo; if (r.valor == null) return;
      if (["numero", "dinheiro", "coordenada"].includes(c.tipo) && typeof r.valor !== "number") err(`${nome}: “${f.valor}” não é um número.`, "ficha", f.id, "valor");
      else if (c.tipo === "coordenada" && Math.abs(r.valor) > 180) err(`${nome}: coordenada fora do mapa.`, "ficha", f.id, "valor");
      if (c.tipo === "email" && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(r.valor)) err(`${nome}: “${f.valor}” não é um e-mail.`, "ficha", f.id, "valor");
      if (c.tipo === "data" && !/^\d{4}-\d{2}-\d{2}$/.test(r.valor)) err(`${nome}: “${f.valor}” não é uma data (use dd/mm/aaaa).`, "ficha", f.id, "valor");
    });
    return S.erros;
  }

  /* ---------- eventos ---------- */
  function valorDe(el){
    const k = el.dataset.k;
    if (el.type === "checkbox") return el.checked;
    if (k === "obra_id") return el.value === "" ? null : +el.value;
    if (k === "situacao") return el.value === "" ? null : el.value;
    return el.value;
  }
  function pegar(el){ const L = S.dados[el.dataset.t]; return L ? L.find(r => String(r.id) === el.dataset.id) : null; }
  conteudo.addEventListener("input", ev => {
    const el = ev.target;
    if (el.id === "fBusca") { S.fBusca = el.value; $("#tbObras").innerHTML = linhasObras(); marcarErros(); return; }
    if (el.id === "nBusca") { S.nBusca = el.value; $("#tbNomes").innerHTML = linhasNomes(); marcarErros(); return; }
    if (el.dataset.novo && !travado()) {   // campo do cadastro que ainda não tinha valor: cria a linha na hora (30/11/2026)
      const [oid, k] = el.dataset.novo.split("|"), f = novaFicha(+oid, k);
      delete el.dataset.novo; el.dataset.t = "ficha"; el.dataset.id = String(f.id); el.dataset.k = "valor";
    }
    if (!el.dataset.k || !/^(INPUT|TEXTAREA)$/.test(el.tagName) || el.type === "checkbox" || travado()) return;
    const r = pegar(el); if (!r) return;
    r[el.dataset.k] = el.value; el.classList.remove("erro");
    if (el.dataset.t === "ficha") {
      // colou um link do Google Maps (ou "lat, long") numa coordenada: separa os dois números
      const m = campoDe(r.campo).tipo === "coordenada" && /(-?\d{1,3}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})/.exec(el.value);
      if (m) {
        const lat = r.campo === "longitude" ? fichaDe(r.obra_id, "latitude") || novaFicha(r.obra_id, "latitude") : r;
        const lon = r.campo === "longitude" ? r : fichaDe(r.obra_id, "longitude") || novaFicha(r.obra_id, "longitude");
        lat.valor = m[1]; lon.valor = m[2]; lat.situacao = lon.situacao = "ok"; lat.fonte = lon.fonte = "digitado na tela Governança (link do mapa)";
        espelhar(r.obra_id, "latitude", "longitude"); desenhar(); return aviso("Latitude e longitude separadas a partir do link.");
      }
      if (r.situacao === "a conferir" && !igual(limpar("ficha", r).valor, limpar("ficha", origDe("ficha", r.id) || {}).valor)) { r.situacao = "ok"; r.valor_outro = null; r.fonte_outro = null; }
      if (!/^digitado/.test(r.fonte || "")) r.fonte = "digitado na tela Governança";
      espelhar(r.obra_id, r.campo);
      const box = el.closest(".fc"); if (box) box.classList.toggle("fc--mudou", !!linhaMudou("ficha", r));
    }
    const tr = el.closest("tr"); if (tr && !tr.classList.contains("nova")) tr.className = linhaMudou(el.dataset.t, r);
    barra();
  });
  conteudo.addEventListener("change", ev => {
    const el = ev.target;
    if (el.id === "nObra") { S.nObra = el.value; return desenhar(); }
    if (el.id === "nSist") { S.nSist = el.value; return desenhar(); }
    if (!el.dataset.k || (el.tagName === "INPUT" && el.type !== "checkbox") || travado()) return;
    const r = pegar(el); if (!r) return;
    r[el.dataset.k] = valorDe(el);
    if (el.dataset.k === "ignorar" && r.ignorar && r.obra_id != null) { r.obra_id = null; aviso("Marcado como “não é obra”: o nome saiu da obra."); }
    if (el.dataset.k === "obra_id" && r.obra_id != null) r.ignorar = false;
    desenhar();
  });
  conteudo.addEventListener("click", ev => {
    const b = ev.target.closest("button"); if (!b) return;
    const d = b.dataset, ap = id => S.dados.ap.find(a => String(a.id) === String(id));
    if (d.fsit != null) { S.fSit = d.fsit === "*" ? null : d.fsit; return desenhar(); }
    if (d.acao === "irAlerta") { S.aba = "alerta"; return desenhar(); }
    if (d.vernomes) { S.aba = "nomes"; S.nObra = d.vernomes; S.nSist = ""; S.nBusca = ""; return desenhar(); }
    if (d.cobra) { S.cObra = +d.cobra; S.pedirTxt = ""; desenhar(); const f = conteudo.querySelector(".ficha"); if (f) f.scrollIntoView({ block: "start", behavior: "smooth" }); return; }
    if (d.cfiltro) { S.cFiltro = d.cfiltro; return desenhar(); }
    if (d.acao === "pedir") {
      S.pedirTxt = textoPedir(S.cObra);
      (navigator.clipboard ? navigator.clipboard.writeText(S.pedirTxt) : Promise.reject()).catch(() => {});
      return desenhar();
    }
    if (travado()) return;
    if (d.usar) {   // "a conferir": escolhe qual planilha vale
      const f = S.dados.ficha.find(x => String(x.id) === d.usar); if (!f) return;
      if (d.qual === "outro") { const v = f.valor_outro, fo = f.fonte_outro; f.valor_outro = f.valor; f.fonte_outro = f.fonte; f.valor = v; f.fonte = fo; }
      f.situacao = "ok"; f.valor_outro = null; f.fonte_outro = null;
      espelhar(f.obra_id, f.campo); return desenhar();
    }
    if (d.acao === "novoCampo") {
      let n = 1; while ((S.dados.campo || []).some(c => c.id === "novo_" + n)) n++;
      const ordem = (S.dados.campo || []).reduce((m, c) => Math.max(m, +c.ordem || 0), 0) + 1;
      S.dados.campo.push({ id: "novo_" + n, grupo: "Outros", rotulo: "", tipo: "texto", unidade: null, dono: "Cadastro da obra (Planejamento e Controle)", pedir_a: "Planejamento e Controle", ordem, ativo: true, de_onde_veio: "criado na tela Governança", criado_em: null, alterado_em: null, alterado_por: null });
      desenhar(); const e = conteudo.querySelector(`[data-t="campo"][data-id="novo_${n}"][data-k="rotulo"]`); if (e) { e.scrollIntoView({ block: "center" }); e.focus(); }
      return;
    }
    if (d.acao === "novaObra") {
      const id = proxId(S.dados.obra, S.orig.obra);
      S.dados.obra.push({ id, nome: "", nome_curto: null, sigla: null, municipio: null, uf: null, latitude: null, longitude: null, lotes: null, ativa: true, situacao: null, observacao: null, criado_em: null, alterado_em: null, alterado_por: null });
      S.fSit = null; S.fBusca = ""; desenhar();
      const e = conteudo.querySelector(`[data-t="obra"][data-id="${id}"][data-k="nome"]`); if (e) { e.scrollIntoView({ block: "center" }); e.focus(); }
      return aviso("Obra nova no fim da lista: escreva o nome oficial (igual ao do Power BI).");
    }
    if (d.acao === "novoNome") {
      const id = proxId(S.dados.ap, S.orig.ap), oid = S.nObra && S.nObra !== "sem" ? +S.nObra : null;
      S.dados.ap.push({ id, obra_id: oid, apelido: "", sistema: S.nSist || "uso_interno", de_onde_vem: "", ignorar: false, criado_em: null, alterado_em: null, alterado_por: null });
      S.nBusca = ""; desenhar();
      const e = conteudo.querySelector(`[data-t="ap"][data-id="${id}"][data-k="apelido"]`); if (e) { e.scrollIntoView({ block: "center" }); e.focus(); }
      return;
    }
    if (d.apaga) {
      const a = ap(d.apaga); if (!a) return;
      if (!origDe("ap", a.id)) S.dados.ap = S.dados.ap.filter(x => x !== a); else a._apagar = true;
      return desenhar();
    }
    if (d.volta) { const a = ap(d.volta); if (a) delete a._apagar; return desenhar(); }
    if (d.liga) { const a = ap(d.liga); if (a) { a.obra_id = +d.obra; a.ignorar = false; } return desenhar(); }
    if (d.naoobra) { const a = ap(d.naoobra); if (a) { a.ignorar = true; a.obra_id = null; } return desenhar(); }
    if (d.avisa) { const a = ap(d.avisa); if (a) a.ignorar = false; S.aba = "alerta"; return desenhar(); }
    if (d.desfaz) { const i = S.dados.ap.findIndex(a => String(a.id) === d.desfaz), o = origDe("ap", +d.desfaz); if (i >= 0 && o) S.dados.ap[i] = clone(o); return desenhar(); }
  });
  $("#abas").addEventListener("click", ev => { const b = ev.target.closest("button[data-aba]"); if (!b || !S.dados.obra) return; S.aba = b.dataset.aba; desenhar(); });
  $("#btAjuda").onclick = () => { if (!S.dados.obra) return; S.aba = "como"; desenhar(); };
  document.querySelectorAll("[data-fechar]").forEach(b => b.onclick = () => b.closest("dialog").close());
  $("#btDesfazer").onclick = () => { if (S.retrato) return; if (!confirm("Desfazer todas as alterações que ainda não foram salvas?")) return; for (const t in ARQ) S.dados[t] = clone(S.orig[t]); S.erros = []; S.ruins = new Set(); desenhar(); };
  addEventListener("beforeunload", ev => { if (S.dados.obra && mudancas().length) { ev.preventDefault(); ev.returnValue = ""; } });

  let tAviso = 0;
  function aviso(txt, erro){ const a = $("#avisoFlutua"); a.textContent = txt; a.classList.toggle("erro", !!erro); a.hidden = false; clearTimeout(tAviso); tAviso = setTimeout(() => a.hidden = true, 3600); }

  /* ---------- conferir e salvar ---------- */
  const eu = () => (window.UCAcesso && UCAcesso.eu && UCAcesso.eu()) || null;
  $("#btRever").onclick = () => {
    if (S.retrato) return aviso("Atualizando a lista… aguarde o término para salvar.", true);   // Abrir na hora: nunca a partir do retrato
    const L = mudancas(); validar(); marcarErros();
    let h = "";
    if (S.erros.length) h += `<div class="erro-lista"><b>Corrija antes de salvar:</b><ul>${S.erros.map(e => "<li>" + esc(e.msg) + "</li>").join("")}</ul></div>`;
    if (L.some(m => m.oficial)) h += `<div class="alerta" style="margin:0 0 10px">Você mudou um <b>nome oficial</b>. Ele precisa ficar igual ao do Power BI (NomeFiltroObra). Se quiser apenas guardar outra forma de escrever, use <b>Outros nomes</b>.</div>`;
    for (const t of ["obra", "ap", "campo", "ficha"]) { const x = L.filter(m => m.t === t); if (x.length) h += `<h4>${NOME_ARQ[t]} (${x.length})</h4><ul>${x.map(m => "<li>" + esc(m.txt) + "</li>").join("")}</ul>`; }
    h += `<p class="muted">Vale imediatamente para todas as páginas que leem a lista. A versão anterior fica guardada em Banco de dados › _Comum › _anteriores.</p>`;
    $("#dsCorpo").innerHTML = h;
    const u = eu();
    $("#quemRot").hidden = !!u;
    if (!u) { try { $("#quem").value = localStorage.getItem("governanca.quem") || ""; } catch (e) {} }
    $("#btSalvar").disabled = !!S.erros.length;
    $("#dlgSalvar").showModal();
  };

  $("#btSalvar").onclick = async () => {
    const u = eu(), quem = u ? (u.nome || u.email) : $("#quem").value.trim();
    if (S.retrato || !S.pasta) { aviso("Atualizando a lista… aguarde o término para salvar.", true); return; }   // Abrir na hora (24/11/2026)
    if (!quem) { $("#quem").focus(); aviso("Escreva quem está alterando.", true); return; }
    if (!u) { try { localStorage.setItem("governanca.quem", quem); } catch (e) {} }
    if (validar().length) return;
    const bt = $("#btSalvar"); bt.disabled = true; bt.textContent = "Salvando…";
    try {
      // campo novo ganha o código definitivo (tirado do nome) antes de gravar; depois disso o código nunca muda
      (S.dados.campo || []).filter(c => !origDe("campo", c.id)).forEach(c => {
        let id = slug(c.rotulo), n = 2; while (S.dados.campo.some(x => x !== c && x.id === id)) id = slug(c.rotulo) + "_" + n++;
        S.dados.ficha.forEach(f => { if (f.campo === c.id) f.campo = id; }); c.id = id;
      });
      const resumo = mudancas();
      const tipos = Object.keys(ARQ).filter(t => resumo.some(m => m.t === t));
      // 1) ninguém mudou os arquivos desde que a página abriu?
      for (const t of tipos) {
        const f = await (await S.pasta.getFileHandle(ARQ[t])).getFile();
        if (S.marca[t] == null || f.lastModified !== S.marca[t]) throw new Error("A lista (" + NOME_ARQ[t] + ") foi mudada por outra pessoa (ou pelo OneDrive) depois que você abriu a página. Nada foi gravado. Abra a página novamente (F5) e refaça a alteração.");
      }
      // 2) guarda a versão anterior e grava
      const d = new Date(), carimbo = iso(d) + "_" + dois(d.getHours()) + dois(d.getMinutes()) + dois(d.getSeconds());
      const assinatura = quem + " (tela Governança)";
      for (const t of tipos) {
        const fh = await S.pasta.getFileHandle(ARQ[t]);
        const antes = await (await fh.getFile()).text();
        if (antes) await escrever(await (await S.pasta.getDirectoryHandle("_anteriores", { create: true })).getFileHandle(ARQ[t].replace(/\.json$/, "") + "_" + carimbo + ".json", { create: true }), antes);
        // linha que não mudou vai exatamente como estava; a que mudou (ou é nova) ganha a data e quem alterou
        const lista = S.dados[t].filter(r => !r._apagar && !(t === "ficha" && limpar(t, r).valor == null)).map(r0 => {
          const o = origDe(t, r0.id), r = limpar(t, r0);
          if (o && igual(limpar(t, o), r)) return o;
          r.alterado_em = hoje(); r.alterado_por = assinatura; if (!o) r.criado_em = hoje();
          return r;
        });
        await escrever(fh, JSON.stringify(lista, null, 1) + "\n");
      }
      // 3) Registro de edições (Governança de acesso)
      let reg = "";
      if (window.UCAcesso && UCAcesso.registrar) reg = await UCAcesso.registrar(MOD, SUB, "Salvou", "Lista única de obras", resumo.map(m => m.txt).join(" | ").slice(0, 2000));
      $("#dlgSalvar").close();
      await carregar();
      aviso(reg ? "Salvo. Aviso: " + reg : "Salvo. " + resumo.length + (resumo.length === 1 ? " alteração gravada." : " alterações gravadas."), !!reg);
    } catch (e) {
      aviso(e.message.length > 160 ? "Não salvei: veja a mensagem na tela." : "Não salvei: " + e.message, true);
      $("#dsCorpo").insertAdjacentHTML("afterbegin", `<div class="erro-lista">${esc(e.message)}</div>`);
    } finally { bt.disabled = false; bt.textContent = "Salvar"; }
  };

  async function escrever(fh, texto){ const w = await fh.createWritable(); await w.write(texto); await w.close(); }
  // tira espaços sobrando; texto vazio = null nos campos opcionais; sigla em maiúsculas; tira marcas só da tela (_apagar)
  function limpar(t, r0){
    const r = clone(r0); delete r._apagar;
    for (const k in r) if (typeof r[k] === "string") { r[k] = r[k].replace(/\s+/g, " ").trim(); if (r[k] === "" && !["nome", "apelido"].includes(k)) r[k] = null; }
    if (t === "obra" && r.sigla) r.sigla = r.sigla.toUpperCase();
    if (t === "ap" && typeof r.ignorar !== "boolean") r.ignorar = !!r.ignorar;
    if (t === "campo" && r.ordem != null) { const n = paraNumero(r.ordem); if (!isNaN(n) && n != null) r.ordem = n; }
    if (t === "ficha" && r.valor != null) {   // número vira número; data dd/mm/aaaa vira AAAA-MM-DD; e-mail em minúsculas
      const tipo = campoDe(r.campo).tipo;
      if (["numero", "dinheiro", "coordenada"].includes(tipo)) { const n = paraNumero(r.valor); if (n != null && !isNaN(n)) r.valor = n; }
      if (tipo === "data" && typeof r.valor === "string") { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(r.valor); if (m) r.valor = m[3] + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0"); }
      if (tipo === "email" && typeof r.valor === "string") r.valor = r.valor.toLowerCase();
    }
    return r;
  }

  iniciar();
})();
