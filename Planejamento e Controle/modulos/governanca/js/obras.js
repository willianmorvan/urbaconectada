/* =====================================================================
   GOVERNANÇA › OBRAS (EMPREENDIMENTOS) — 09/12/2026, pedido do Felipe ("módulo de governança totalmente confuso").
   UM lugar só para a lista única de obras (a raiz dos dados dos empreendimentos). Junta as telas antigas
   empreendimentos\index.html (ficha da obra) e avancado.html (nomes, nomes sem obra, cadastro, campos).

   Lê e grava, pela pasta conectada (UCPastas "comum"), os MESMOS arquivos e no MESMO formato:
     comum_obra.json          → id, nome (oficial = NomeFiltroObra do Power BI), nome_curto, sigla, municipio, uf, latitude,
                                longitude, lotes, ativa, situacao, observacao + datas
     comum_obra_apelido.json  → id, obra_id (vazio = nome ainda sem obra), apelido, sistema, de_onde_vem, ignorar + datas
     comum_obra_campo.json    → as informações da ficha (rótulo, grupo, tipo, unidade, dono, pedir_a, ordem, ativo)
     comum_obra_ficha.json    → um valor por obra e informação (valor, fonte, situacao "ok" | "a conferir", valor_outro/fonte_outro)
   Cidade, UF, latitude, longitude e lotes também são copiados para comum_obra.json (páginas antigas leem de lá).

   Telas (pelo endereço, depois do #):  (vazio) lista · #obra-<id> ficha da obra · #sem-obra · #informacoes · #como
   Gravar: uma mudança por vez, na hora. Antes: confere se ninguém mudou o arquivo, guarda a versão anterior em
   _Comum\_anteriores\ e registra no Registro de edições. Os "id" nunca mudam; obra não é apagada (muda a situação).
   Quem pode mudar: "Pode trabalhar" no submódulo planejamento_controle.governanca.
   Modo teste (só conversas do Claude): sessionStorage "uc.acesso.teste" → usa uma CÓPIA no armazenamento do navegador.
   Sem emoji na tela (regra 09/12): setas e marcas viram desenho pelo icones.js.
   ===================================================================== */
(function(){
  const ARQ = { obra: "comum_obra.json", ap: "comum_obra_apelido.json", campo: "comum_obra_campo.json", ficha: "comum_obra_ficha.json" };
  const ESPELHO = { cidade: "municipio", uf: "uf", latitude: "latitude", longitude: "longitude", lotes: "lotes" };
  const MOD = "planejamento_controle", SUB = "governanca", TELA = "tela Obras";
  const CH_RETRATO = "governanca:retrato";   // o mesmo retrato da tela antiga (v2)
  const SITS = [["", "a confirmar", "Ainda não se sabe."], ["em execução", "em execução", "A obra está acontecendo."],
                ["fora de execução", "fora de execução", "A obra acabou ou parou."], ["não virou obra", "não virou obra", "O negócio não foi para frente."]];
  // de onde vem cada nome (o código fica no arquivo; aqui só o texto da tela)
  const SIST = {
    uso_interno: "Nome do dia a dia", apuracao_cji3: "Arquivo de apuração (CJI3)", sap_projeto: "SAP (projeto)", de_para_apuracao: "De-Para da apuração",
    power_bi_obra: "Power BI (obra)", power_bi_fisico: "Power BI (físico)", comercial: "Comercial (Power BI)", comercial_projeto: "Comercial (projeto)",
    cronograma: "Cronograma (pasta do Project)", gerencial: "Gerencial", projetos: "Análise de Projeto", meio_ambiente: "Meio Ambiente",
    curva_obras: "Curva das Obras"
  };
  const TIPOS = [["texto", "texto"], ["texto_longo", "texto longo"], ["numero", "número"], ["dinheiro", "dinheiro (R$)"], ["data", "data"], ["coordenada", "coordenada"], ["email", "e-mail"], ["link", "link"]];
  const GRUPO_TXT = {
    "Localização": ["Onde fica", ""],
    "Produto": ["O empreendimento", ""],
    "Comercial": ["Como o Comercial chama a obra", "Usado para ligar com o sistema do Comercial."],
    "Apresentação": ["Fotos, links e apresentação", ""],
    "Equipe": ["Quem cuida da obra", ""],
    "Projeto aprovado": ["Tamanho do projeto aprovado", "Números do projeto da prefeitura."],
    "Viabilidade (foto)": ["Números da viabilidade", "Como foi aprovado o negócio. Só muda se houver nova viabilidade aprovada."]
  };

  const S = { pasta: null, d: {}, marca: {}, pronto: false, semPasta: false, soLer: false, teste: false, busca: "", fSit: "*", pedir: null };
  const $ = s => document.querySelector(s);
  const tela = $("#tela");
  const esc = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = s => String(s == null ? "" : s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  const vazio = v => v == null || String(v).trim() === "";
  const clone = o => JSON.parse(JSON.stringify(o));
  const dois = n => String(n).padStart(2, "0");
  const hoje = () => { const d = new Date(); return d.getFullYear() + "-" + dois(d.getMonth() + 1) + "-" + dois(d.getDate()); };
  const erroV = m => Object.assign(new Error(m), { validacao: true });
  const sitTxt = v => vazio(v) ? "a confirmar" : v;
  const sistTxt = k => SIST[k] || k || "outro lugar";

  /* ---------- ler ---------- */
  async function lerJson(nome){ const f = await (await S.pasta.getFileHandle(nome)).getFile(); return { f, v: JSON.parse((await f.text()).replace(/^﻿/, "")) }; }
  const emTeste = () => { try { return !!sessionStorage.getItem("uc.acesso.teste"); } catch (e) { return false; } };
  async function pastaTeste(){
    let n = ""; try { n = sessionStorage.getItem("uc.acesso.teste") || ""; } catch (e) {}
    if (!n || !navigator.storage || !navigator.storage.getDirectory) return null;
    return (await navigator.storage.getDirectory()).getDirectoryHandle(n, { create: true });
  }
  async function iniciar(){
    if (window.UCAcesso) { await UCAcesso.exigir({ modulo: MOD, sub: SUB }); UCAcesso.mostrarUsuario(); S.soLer = !UCAcesso.podeEditar(MOD, SUB); }
    addEventListener("hashchange", () => { S.pedir = null; desenhar(true); });
    if (!emTeste()) await usarRetrato();
    S.pasta = await pastaTeste();
    if (S.pasta) S.teste = true;
    else {
      if (!window.UCPastas) return falha("Abra esta página pela Central do Planejamento e Controle.");
      const sit = await UCPastas.faixa();
      if (sit === "semNavegador") return falha("Abra esta página no <b>Microsoft Edge</b>.");
      S.pasta = await UCPastas.pasta("comum");
      if (!S.pasta) return falha(sit === "ok" ? "Não foi possível encontrar a pasta <b>Banco de dados › _Comum</b> dentro da pasta da equipe."
                                              : "Para ver as obras, conecte a pasta da equipe no aviso <b>embaixo da tela</b>.");
    }
    try { await carregar(); } catch (e) { falha("Não foi possível ler a lista de obras: " + esc(e.message)); }
  }
  function falha(h){ if (S.d.obra) { S.semPasta = true; desenhar(); return; } tela.innerHTML = `<p class="msg">${h}</p>`; }
  async function carregar(){
    const L = await Promise.all(Object.keys(ARQ).map(t => lerJson(ARQ[t])));
    Object.keys(ARQ).forEach((t, i) => { S.d[t] = L[i].v; S.marca[t] = L[i].f.lastModified; });
    S.pronto = true; S.semPasta = false;
    desenhar();
    if (!S.teste && window.UC && UC.cache) UC.cache.gravar(CH_RETRATO, { v: 2, obra: S.d.obra, ap: S.d.ap, campo: S.d.campo, ficha: S.d.ficha });
  }
  /* abrir na hora: mostra a última lista lida neste computador enquanto lê a pasta (nada pode ser mudado até terminar) */
  async function usarRetrato(){
    if (!window.UC || !UC.cache) return;
    try {
      const r = await UC.cache.ler(CH_RETRATO);
      if (!r || r.v !== 2 || !Array.isArray(r.obra) || !Array.isArray(r.ap) || !Array.isArray(r.campo) || !Array.isArray(r.ficha)) return;
      S.d = { obra: r.obra, ap: r.ap, campo: r.campo, ficha: r.ficha }; desenhar();
    } catch (e) { console.error(e); }
  }

  /* ---------- consultas ---------- */
  const obraDe = id => S.d.obra.find(o => o.id === id) || null;
  const obrasOrdem = () => S.d.obra.slice().sort((a, b) => String(a.nome || "").localeCompare(String(b.nome || ""), "pt-BR"));
  const campos = () => S.d.campo.filter(c => c.ativo !== false).sort((a, b) => (+a.ordem || 0) - (+b.ordem || 0));
  const campoDe = id => S.d.campo.find(c => c.id === id) || { id, rotulo: id, tipo: "texto" };
  let fRef = null, fMap = null;
  const fichaDe = (oid, cid) => {
    if (fRef !== S.d.ficha) { fRef = S.d.ficha; fMap = new Map(); S.d.ficha.forEach(f => fMap.set(f.obra_id + "|" + f.campo, f)); }
    return fMap.get(oid + "|" + cid) || null;
  };
  const valorDe = (oid, cid) => { const f = fichaDe(oid, cid); return f ? f.valor : null; };
  const nomesDa = oid => S.d.ap.filter(a => a.obra_id === oid);
  const pendentes = () => S.d.ap.filter(a => a.obra_id == null && !a.ignorar);
  const nConferir = oid => campos().filter(c => { const f = fichaDe(oid, c.id); return f && f.situacao === "a conferir"; }).length;
  const encerrada = o => o.situacao === "fora de execução" || o.situacao === "não virou obra";
  const sistemas = () => { const s = new Set(Object.keys(SIST)); S.d.ap.forEach(a => a.sistema && s.add(a.sistema)); return [...s]; };

  /* ---------- mostrar valores ---------- */
  const nf = (n, casas) => Number(n).toLocaleString("pt-BR", { maximumFractionDigits: casas == null ? 2 : casas });
  function mostrar(c, v){
    if (vazio(v)) return null;
    switch (c.tipo) {
      case "dinheiro": return isNaN(+v) ? String(v) : "R$ " + nf(v, 0);
      case "numero": return isNaN(+v) ? String(v) : nf(v) + (c.unidade && c.unidade !== "lotes" ? " " + c.unidade : "");
      case "coordenada": return String(v).replace(".", ",");
      case "data": { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v); return m ? m[3] + "/" + m[2] + "/" + m[1] : String(v); }
      default: return String(v);
    }
  }
  function mostrarHtml(c, v){
    const t = mostrar(c, v);
    if (t == null) return `<span class="val val--vazio">não informado</span>`;
    if (c.tipo === "link" && /^https?:\/\//i.test(v)) return `<span class="val"><a href="${esc(v)}" target="_blank" rel="noopener">abrir o link ↗</a></span>`;
    if (c.tipo === "email") return `<span class="val"><a href="mailto:${esc(v)}">${esc(t)}</a></span>`;
    return `<span class="val">${esc(t)}</span>`;
  }
  const fonteTxt = f => { const s = String(f || ""); if (/curva/i.test(s)) return "Curva das Obras"; if (/basedashboard|dlocaliza/i.test(s)) return "Base do Dashboard"; return s || "outra planilha"; };
  const podeMudar = () => !S.soLer && S.pronto;
  const btMudar = (attrs, txt) => podeMudar() ? `<button type="button" class="corr" ${attrs}>${txt || "Mudar"}</button>` : "";

  /* ---------- telas ---------- */
  function topo(){
    let h = "";
    if (S.teste) h += `<p class="soler">Modo teste: usando uma cópia dos dados.</p>`;
    if (!S.pronto) h += `<p class="soler">${S.semPasta ? "Mostrando a última lista lida neste computador. Para atualizar e mudar, conecte a pasta da equipe (aviso embaixo da tela)." : "Atualizando a lista… será possível mudar ao terminar."}</p>`;
    else if (S.soLer) h += `<p class="soler">Você pode ver, mas não mudar. Para mudar, peça acesso ao Felipe.</p>`;
    return h;
  }
  /* visual delicado (09/12/2026, pedido do Felipe: "muito grotesca, botões gigantes, sem identidade"):
     o título e a explicação de cada tela sobem para a faixa verde da Urba (mesma da Central), com a casinha laranja no canto. */
  function heroizar(){
    const velho = document.querySelector(".hero-o"); if (velho) velho.remove();
    const h1 = tela.querySelector("h1"); if (!h1) { document.body.classList.remove("com-hero"); return; }
    const hero = document.createElement("header"); hero.className = "hero-o";
    hero.innerHTML = `<svg class="canto" viewBox="0 0 400 400" aria-hidden="true"><path d="M170 22Q200 0 230 22L375 150Q390 163 390 185L390 350Q390 390 350 390L50 390Q10 390 10 350L10 185Q10 163 25 150Z"/></svg><div class="hero-o__in"></div>`;
    const dentro = hero.lastChild, v = tela.querySelector(":scope > .voltar");
    if (v) dentro.appendChild(v);
    const mover = [h1]; let n = h1.nextElementSibling;
    while (n && n.matches(".intro, .tambem, .passo")) { mover.push(n); n = n.nextElementSibling; }
    mover.forEach(e => dentro.appendChild(e));
    tela.before(hero); document.body.classList.add("com-hero");
  }
  function desenhar(trocouTela){
    if (!S.d.obra) return;
    const h = location.hash, m = /^#obra-(\d+)$/.exec(h);
    const foco = document.activeElement && document.activeElement.id === "busca" ? [document.activeElement.selectionStart, document.activeElement.selectionEnd] : null;
    if (m && obraDe(+m[1])) telaObra(+m[1]);
    else if (h === "#sem-obra") telaSemObra();
    else if (h === "#informacoes") telaInformacoes();
    else if (h === "#como") telaComo();
    else telaLista();
    heroizar();
    if (foco && $("#busca")) { const e = $("#busca"); e.focus(); try { e.setSelectionRange(foco[0], foco[1]); } catch (x) {} }
    if (trocouTela) window.scrollTo(0, 0);
  }
  const voltar = (txt) => `<a class="voltar" href="#">← ${txt || "Voltar para a lista de obras"}</a>`;

  /* ----- lista ----- */
  function telaLista(){
    const L = S.d.obra, pend = pendentes().length;
    const cont = { "*": L.length }; SITS.forEach(([v]) => cont[v] = L.filter(o => (vazio(o.situacao) ? "" : o.situacao) === v).length);
    tela.innerHTML = topo() + `
      <h1>Obras (empreendimentos)</h1>
      <p class="intro">Esta é a <b>lista única das obras</b> da Urba. Tudo o que as outras telas sabem de uma obra vem daqui:
        nome, endereço, lotes, equipe, projeto, viabilidade, situação e como ela é chamada no SAP, no Power BI e no Comercial.</p>
      <p class="passo"><b>Para ver ou corrigir qualquer informação de uma obra, clique no nome dela.</b></p>
      ${pend ? `<div class="alerta"><span><b>${pend} ${pend === 1 ? "nome vindo de outro sistema ainda não está ligado" : "nomes vindos de outros sistemas ainda não estão ligados"} a uma obra.</b>
        Enquanto isso, o que vier com ${pend === 1 ? "esse nome" : "esses nomes"} não entra nos números de nenhuma obra.</span><a class="bt bt--mini" href="#sem-obra">Ligar agora</a></div>` : ""}
      <div class="barra">
        <input class="busca" id="busca" type="search" placeholder="Procurar por nome, cidade, sigla ou nome no SAP…" value="${esc(S.busca)}" autocomplete="off" aria-label="Procurar obra"><button type="button" class="limpar" id="limpar"${S.busca ? "" : " hidden"}>Limpar a busca</button>
        ${podeMudar() ? `<button type="button" class="bt" id="btNova">+ Cadastrar obra nova</button>` : ""}
      </div>
      <div class="chips" role="group" aria-label="Filtrar pela situação">
        ${[["*", "todas"]].concat(SITS.map(s => [s[0], s[1]])).filter(([v]) => v === "*" || cont[v] || S.fSit === v).map(([v, t]) => `<button type="button" class="chip${S.fSit === v ? " ativo" : ""}" data-fsit="${esc(v)}">${esc(t)} <b>${cont[v]}</b></button>`).join("")}
      </div>
      <p class="conta" id="conta"></p>
      <div class="lista" id="lista"></div>
      <section class="cuidar" aria-label="Cuidar da lista">
        <h2>Cuidar da lista</h2><p class="dica">Para quem mantém o cadastro em dia. Mudar aqui precisa de acesso; quem não tem só consegue ver.</p>
        <div class="cuidar__grade">
          <a class="cartao" href="#sem-obra"><b>Nomes sem obra${pend ? ` <span class="n">${pend}</span>` : ""}</b><span>Nomes que chegaram do SAP, da apuração ou de planilhas e ainda não se sabe de qual obra são.</span></a>
          <a class="cartao" href="#informacoes"><b>Informações da ficha</b><span>Escolher quais informações cada obra tem (nome, grupo, ordem, a quem pedir).</span></a>
          <a class="cartao" href="#como"><b>Como funciona</b><span>De onde vêm os dados, onde ficam guardados e as regras.</span></a>
        </div>
      </section>`;
    pintarLista();
    $("#busca").oninput = e => { S.busca = e.target.value; $("#limpar").hidden = !S.busca; pintarLista(); };
    $("#limpar").onclick = () => { S.busca = ""; $("#busca").value = ""; $("#limpar").hidden = true; pintarLista(); $("#busca").focus(); };
    if ($("#btNova")) $("#btNova").onclick = abrirNovaObra;
    tela.querySelectorAll("[data-fsit]").forEach(b => b.onclick = () => { S.fSit = b.dataset.fsit; desenhar(); });
  }
  function pintarLista(){
    const b = norm(S.busca), porNome = {};
    if (b) S.d.ap.forEach(a => { if (a.obra_id != null && !porNome[a.obra_id] && norm(a.apelido).includes(b)) porNome[a.obra_id] = a; });
    const todas = obrasOrdem();
    const vis = todas.filter(o => {
      if (S.fSit !== "*" && (vazio(o.situacao) ? "" : o.situacao) !== S.fSit) return false;
      if (!b) return true;
      return norm([o.nome, o.nome_curto, o.sigla, valorDe(o.id, "cidade") || o.municipio, o.id].join(" ")).includes(b) || porNome[o.id];
    });
    $("#conta").textContent = vis.length === todas.length ? todas.length + " obras" : "Mostrando " + vis.length + " de " + todas.length + " obras" + (b ? " (filtradas pela busca)" : " (filtradas pela situação)");
    $("#lista").innerHTML = vis.map(o => {
      const cid = valorDe(o.id, "cidade") || o.municipio, uf = valorDe(o.id, "uf") || o.uf, lotes = valorDe(o.id, "lotes"), n = nConferir(o.id);
      const onde = [cid, uf].filter(x => !vazio(x)).join(" / ");
      const ach = b && porNome[o.id] && !norm([o.nome, o.nome_curto, o.sigla].join(" ")).includes(b) ? porNome[o.id] : null;
      return `<a class="obra" href="#obra-${o.id}"><span class="obra__ic" aria-hidden="true">${esc((o.sigla || "").slice(0, 5))}</span><div class="obra__tx"><b>${esc(o.nome || "(obra sem nome)")}${o.sigla ? ` <span class="sigla">${esc(o.sigla)}</span>` : ""}
          ${vazio(o.situacao) ? "" : `<span class="etq etq--sit${encerrada(o) ? " etq--fim" : ""}">${esc(o.situacao)}</span>`}${n ? `<span class="etq etq--falta">${n} ${n === 1 ? "dado com dúvida" : "dados com dúvida"}: abra para escolher</span>` : ""}</b>
        <small>${esc(onde || "cidade não informada")}${vazio(lotes) ? "" : " · " + nf(lotes, 0) + " lotes"}${ach ? ` · achada pelo nome “${esc(ach.apelido)}” (${esc(sistTxt(ach.sistema))})` : ""}</small></div><span class="seta">→</span></a>`;
    }).join("") || `<p class="msg">Nenhuma obra encontrada. Confira a escrita ou mude o filtro da situação.</p>`;
  }

  /* ----- ficha da obra (tudo dela num lugar só) ----- */
  function telaObra(oid){
    const o = obraDe(oid), v = id => valorDe(oid, id);
    const onde = [v("cidade") || o.municipio, v("uf") || o.uf].filter(x => !vazio(x)).join(" / ") || "não informado";
    const grupos = [];
    campos().forEach(c => { const g0 = c.grupo || "Outros"; let g = grupos.find(x => x.nome === g0); if (!g) grupos.push(g = { nome: g0, campos: [] }); g.campos.push(c); });
    const secoes = [["sec-nome", "Nome e sigla"], ["sec-sistemas", "Nomes nos outros sistemas"]].concat(grupos.map((g, i) => ["sec-g" + i, (GRUPO_TXT[g.nome] || [g.nome])[0]])).concat([["sec-contas", "Contas"]]);
    let h = topo() + voltar() + `
      <h1>${esc(o.nome || "(obra sem nome)")}</h1>
      ${tambem(o)}
      <p class="intro">Tudo desta obra está nesta página. Para corrigir uma informação, clique em <b>Mudar</b> ao lado dela.</p>
      <div class="resumo">
        <div><span>Cidade</span><b>${esc(onde)}</b></div>
        <div><span>Lotes</span><b>${vazio(v("lotes")) ? "—" : nf(v("lotes"), 0)}</b></div>
        <div><span>Situação</span><b>${esc(sitTxt(o.situacao))}</b>${btMudar('id="mudSit"', "Mudar a situação")}</div>
      </div>
      ${vazio(o.situacao) ? `<p class="dica">Situação “a confirmar” quer dizer que ninguém informou ainda se a obra está em execução, encerrada ou se não virou obra. Quem cuida da obra escolhe em “Mudar a situação”; as outras telas usam isso para separar as obras em andamento das encerradas.</p>` : ""}
      <nav class="ir" aria-label="Partes desta obra"><span>Ir para:</span>${secoes.map(([id, t]) => `<button type="button" data-ir="${id}">${esc(t)}</button>`).join("")}</nav>`;
    // nome e sigla
    const linhaObra = (k, rot, val, dica) => `<div class="linha"><span class="rot">${rot}${dica ? `<small>${dica}</small>` : ""}</span>${val}${btMudar(`data-obra="${k}"`)}</div>`;
    const txt = x => vazio(x) ? `<span class="val val--vazio">não informado</span>` : `<span class="val">${esc(x)}</span>`;
    h += `<section class="bloco" id="sec-nome"><h2>Nome e sigla</h2>
      ${linhaObra("nome", "Nome oficial", txt(o.nome), "Igual ao nome usado no Power BI.")}
      ${linhaObra("nome_curto", "Nome curto", txt(o.nome_curto), "Para telas com pouco espaço.")}
      ${linhaObra("sigla", "Sigla", txt(o.sigla), "Ex.: ASF, BOT.")}
      ${linhaObra("ativa", "Aparece nas listas das telas?", `<span class="val">${o.ativa === false ? "Não" : "Sim"}</span>`, "")}
      ${linhaObra("observacao", "Observação", txt(o.observacao), "")}
      <p class="rodinha">Nº da obra: ${o.id} (este número nunca muda).</p></section>`;
    // nomes nos outros sistemas
    const ns = nomesDa(oid).slice().sort((a, b) => sistTxt(a.sistema).localeCompare(sistTxt(b.sistema), "pt-BR") || String(a.apelido).localeCompare(String(b.apelido), "pt-BR"));
    h += `<section class="bloco" id="sec-sistemas"><h2>Nomes desta obra nos outros sistemas</h2>
      <p class="dica">Cada sistema escreve o nome da obra de um jeito (SAP, Power BI, Comercial, planilhas). Cada jeito fica guardado aqui, para as telas saberem que é a mesma obra.</p>
      ${ns.length ? `<div class="tab-nomes"><div class="tn tn--cab"><span>Sistema</span><span>Como aparece lá</span><span></span></div>` + ns.map(a => `<div class="tn">
        <span class="tn__sis">${esc(sistTxt(a.sistema))}${a.ignorar ? ` <small>(não é obra)</small>` : ""}</span>
        <span class="tn__nome"${a.de_onde_vem ? ` title="Onde aparece: ${esc(a.de_onde_vem)}"` : ""}><b>${esc(a.apelido)}</b></span>
        <span class="tn__bts">${btMudar(`data-ap="${a.id}"`)}${podeMudar() ? `<button type="button" class="corr corr--tirar" data-tirar="${a.id}">Tirar</button>` : ""}</span></div>`).join("") + `</div>`
      : `<p class="val--vazio">Nenhum outro nome guardado para esta obra.</p>`}
      ${podeMudar() ? `<button type="button" class="bt bt--sec" id="btNovoNome">+ Adicionar um nome de outro sistema</button>` : ""}</section>`;
    // ficha (grupos de informações)
    grupos.forEach((g, i) => {
      const [tit, dica] = GRUPO_TXT[g.nome] || [g.nome, ""];
      h += `<section class="bloco" id="sec-g${i}"><h2>${esc(tit)}</h2>${dica ? `<p class="dica">${esc(dica)}</p>` : ""}`;
      for (const c of g.campos) {
        const f = fichaDe(oid, c.id);
        h += `<div class="linha"><span class="rot">${esc(c.rotulo)}${vazio(f && f.valor) && c.pedir_a ? `<small>Quem informa: ${esc(c.pedir_a)}</small>` : ""}</span>${mostrarHtml(c, f && f.valor)}${btMudar(`data-c="${esc(c.id)}"`)}`;
        if (f && f.situacao === "a conferir") {
          h += `<div class="duvida"><p><b>Duas planilhas dizem coisas diferentes.</b> Qual está certo?</p>
            <button type="button" class="bt" data-esc="1" data-c="${esc(c.id)}"${podeMudar() ? "" : " disabled"}>${esc(mostrar(c, f.valor))} <small>(${esc(fonteTxt(f.fonte))})</small></button>
            <button type="button" class="bt" data-esc="2" data-c="${esc(c.id)}"${podeMudar() ? "" : " disabled"}>${esc(mostrar(c, f.valor_outro))} <small>(${esc(fonteTxt(f.fonte_outro))})</small></button>
            ${btMudar(`data-c="${esc(c.id)}"`, "Nenhum dos dois")}</div>`;
        }
        h += `</div>`;
      }
      h += `</section>`;
    });
    h += contas(oid);
    h += `<section class="bloco"><h2>O que falta preencher</h2><p class="dica">Monta um texto com o que está vazio ou em dúvida, separado por quem deve informar, para colar no e-mail ou no Teams.</p>
      <button type="button" class="bt bt--sec" id="btPedir">Montar o texto</button>${S.pedir ? `<pre class="pedir">${esc(S.pedir)}</pre>` : ""}</section>
      <p class="rodinha">TVO, entrega e andamento da obra vêm do <b>Cronograma</b> (não são digitados aqui).</p>`;
    tela.innerHTML = h;
    if ($("#mudSit")) $("#mudSit").onclick = () => abrirSituacao(oid);
    tela.querySelectorAll("[data-ir]").forEach(b => b.onclick = () => { const e = document.getElementById(b.dataset.ir); if (e) e.scrollIntoView({ behavior: "smooth", block: "start" }); });
    tela.querySelectorAll("[data-obra]").forEach(b => b.onclick = () => abrirObraCampo(oid, b.dataset.obra));
    tela.querySelectorAll("[data-ap]").forEach(b => b.onclick = () => abrirNome(oid, +b.dataset.ap));
    tela.querySelectorAll("[data-tirar]").forEach(b => b.onclick = () => tirarNome(+b.dataset.tirar));
    if ($("#btNovoNome")) $("#btNovoNome").onclick = () => abrirNome(oid, null);
    tela.querySelectorAll(".corr[data-c]").forEach(b => b.onclick = () => abrirCorrigir(oid, b.dataset.c));
    tela.querySelectorAll("[data-esc]").forEach(b => b.onclick = () => {
      const f = fichaDe(oid, b.dataset.c); if (!f) return;
      const um = b.dataset.esc === "1";
      salvarFicha(oid, [[b.dataset.c, um ? f.valor : f.valor_outro, um ? f.fonte : f.fonte_outro]]);
    });
    $("#btPedir").onclick = () => {
      S.pedir = textoPedir(oid);
      (navigator.clipboard ? navigator.clipboard.writeText(S.pedir) : Promise.reject()).then(() => aviso("Texto copiado. Cole no e-mail ou no Teams."), () => {});
      desenhar(); const p = tela.querySelector(".pedir"); if (p) p.scrollIntoView({ block: "center" });
    };
  }
  /* "também chamada de": junta nome curto, sigla e os nomes nos outros sistemas, para explicar que é a mesma obra */
  function tambem(o){
    const vistos = new Set([norm(o.nome)]), L = [];
    const add = (t, de) => { const k = norm(t); if (!k || vistos.has(k)) return; vistos.add(k); L.push(`<b>${esc(t)}</b> <small>(${esc(de)})</small>`); };
    if (o.nome_curto) add(o.nome_curto, "nome curto"); if (o.sigla) add(o.sigla, "sigla");
    nomesDa(o.id).filter(a => !a.ignorar).forEach(a => add(a.apelido, sistTxt(a.sistema)));
    if (!L.length) return "";
    const mais = L.length > 4 ? ` e mais ${L.length - 4}` : "";
    return `<p class="tambem">É a mesma obra que também aparece como: ${L.slice(0, 4).join(" · ")}${mais}. <button type="button" class="link" data-ir="sec-sistemas">ver todos os nomes</button></p>`;
  }
  function paraNumero(v){
    if (typeof v === "number") return v;
    let s = String(v == null ? "" : v).replace(/[R$\s%m²³]/g, "").trim(); if (!s) return null;
    if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
    const n = Number(s); return isFinite(n) ? n : NaN;
  }
  function contas(oid){
    const n = k => { const x = paraNumero(valorDe(oid, k)); return x == null || isNaN(x) ? null : x; };
    const at = n("area_total"), au = n("area_util"), av = n("area_viaria"), cc = n("custo_contrapartida"), cl = n("custo_loteamento");
    const div = (a, b) => a != null && b ? a / b : null;
    const L = [["Aproveitamento (área útil ÷ área total)", div(au, at), "%"], ["Índice viário (área viária ÷ área útil)", div(av, au), "%"], ["Custo da contrapartida por m² útil", div(cc, au), "R$"],
               ["Custo do loteamento por m² útil", div(cl, au), "R$"], ["Custo total por m² útil", cc == null && cl == null ? null : div((cc || 0) + (cl || 0), au), "R$"]];
    return `<section class="bloco" id="sec-contas"><h2>Contas</h2><p class="dica">Calculadas sozinhas a partir das informações acima. Não precisa digitar.</p>` +
      L.map(([r, v, u]) => `<div class="linha"><span class="rot">${r}</span><span class="val${v == null ? " val--vazio" : ""}">${v == null ? "falta informação para calcular" : u === "%" ? nf(v * 100, 1) + "%" : "R$ " + nf(v, 2)}</span></div>`).join("") + `</section>`;
  }
  function textoPedir(oid){
    const o = obraDe(oid), por = {};
    campos().forEach(k => { const f = fichaDe(oid, k.id); if (!f || vazio(f.valor)) (por[k.pedir_a || "Planejamento e Controle"] = por[k.pedir_a || "Planejamento e Controle"] || []).push(k.rotulo + (k.unidade ? " (" + k.unidade + ")" : "")); });
    const conf = campos().filter(k => { const f = fichaDe(oid, k.id); return f && f.situacao === "a conferir"; })
      .map(k => { const f = fichaDe(oid, k.id); return k.rotulo + ": " + f.valor + " (" + fonteTxt(f.fonte) + ") ou " + f.valor_outro + " (" + fonteTxt(f.fonte_outro) + ")?"; });
    const L = ["Dados que faltam no cadastro da obra " + o.nome + " (Produção Conectada › Obras):", ""];
    Object.keys(por).forEach(p => { L.push("Para " + p + ":"); por[p].forEach(x => L.push("- " + x)); L.push(""); });
    if (conf.length) { L.push("A confirmar (duas planilhas dizem coisas diferentes):"); conf.forEach(x => L.push("- " + x)); }
    if (L.length === 2) L.push("Nada faltando.");
    return L.join("\n").trim();
  }

  /* ----- nomes sem obra ----- */
  function sugerir(apelido){
    const n = norm(apelido), achou = new Map();
    const marca = (id, tam) => { if (id != null && (!achou.has(id) || achou.get(id) < tam)) achou.set(id, tam); };
    S.d.obra.forEach(o => [o.nome, o.nome_curto].forEach(x => { const k = norm(x); if (k.length >= 4 && n.includes(k)) marca(o.id, k.length); }));
    S.d.ap.forEach(a => { if (a.obra_id == null) return; const k = norm(a.apelido); if (k.length >= 4 && k !== n && n.includes(k)) marca(a.obra_id, k.length); });
    return [...achou.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]);
  }
  const opcoesObra = () => obrasOrdem().map(o => `<option value="${o.id}">${esc(o.nome || "(obra sem nome)")}</option>`).join("");
  function telaSemObra(){
    const L = pendentes(), ign = S.d.ap.filter(a => a.ignorar && a.obra_id == null);
    let h = topo() + voltar() + `<h1>Nomes sem obra</h1>
      <p class="intro">São nomes que chegaram de outro sistema (apuração, SAP, planilha de uma área) e ainda <b>não se sabe de qual obra são</b>.
        Enquanto não forem ligados, o que vier com esse nome não entra nos números de nenhuma obra.</p>
      <p class="passo"><b>Para cada nome: escolha a obra e clique em Ligar. Se não for uma obra (ex.: modelo de planilha), clique em "Não é obra".</b></p>`;
    if (!L.length) h += `<p class="msg">Nenhum nome sem obra. Está tudo ligado.</p>`;
    else h += `<div class="lista">` + L.map(a => {
      const sug = sugerir(a.apelido);
      return `<div class="sem"><div class="sem__txt"><b>${esc(a.apelido || "(sem texto)")}</b><small>Veio de: ${esc(sistTxt(a.sistema))}</small>${a.de_onde_vem ? `<details class="det"><summary>ver onde exatamente</summary>${esc(a.de_onde_vem)}</details>` : ""}
          ${sug.length && podeMudar() ? `<div class="sugere">Parece ser: ${sug.map(id => `<button type="button" class="bt bt--mini" data-liga="${a.id}" data-obra="${id}">${esc((obraDe(id) || {}).nome)}</button>`).join(" ")}</div>` : ""}</div>
        ${podeMudar() ? `<div class="sem__bts"><select data-sel="${a.id}" aria-label="Escolher a obra de ${esc(a.apelido)}"><option value="">Escolher a obra…</option>${opcoesObra()}</select>
          <button type="button" class="bt bt--mini" data-ligasel="${a.id}">Ligar</button>
          <button type="button" class="bt bt--mini bt--sec" data-naoobra="${a.id}">Não é obra</button>
          <button type="button" class="bt bt--mini bt--sec" data-obranova="${a.id}">É uma obra nova</button></div>` : ""}</div>`;
    }).join("") + `</div>`;
    if (ign.length) h += `<details class="ignorados"><summary>Nomes marcados como “não é obra” (${ign.length})</summary><ul>${ign.map(a => `<li><b>${esc(a.apelido)}</b> <small>· ${esc(sistTxt(a.sistema))}${a.de_onde_vem ? " · " + esc(a.de_onde_vem) : ""}</small>
      ${podeMudar() ? `<button type="button" class="corr" data-avisa="${a.id}">Voltar para a lista de nomes sem obra</button>` : ""}</li>`).join("")}</ul></details>`;
    tela.innerHTML = h;
    const ligar = (aid, oid) => {
      const a = S.d.ap.find(x => x.id === aid), o = obraDe(oid); if (!a || !o) return;
      salvar(["ap"], n => { const r = n.ap.find(x => x.id === aid); r.obra_id = oid; r.ignorar = false; carimbo(r); }, "Nome “" + a.apelido + "” ligado à obra " + o.nome, "Ligado a " + o.nome + ".");
    };
    tela.querySelectorAll("[data-liga]").forEach(b => b.onclick = () => ligar(+b.dataset.liga, +b.dataset.obra));
    tela.querySelectorAll("[data-ligasel]").forEach(b => b.onclick = () => {
      const s = tela.querySelector(`[data-sel="${b.dataset.ligasel}"]`);
      if (!s || !s.value) { aviso("Escolha a obra na lista ao lado antes de clicar em Ligar.", true); if (s) s.focus(); return; }
      ligar(+b.dataset.ligasel, +s.value);
    });
    tela.querySelectorAll("[data-naoobra]").forEach(b => b.onclick = () => {
      const a = S.d.ap.find(x => x.id === +b.dataset.naoobra); if (!a) return;
      salvar(["ap"], n => { const r = n.ap.find(x => x.id === a.id); r.ignorar = true; r.obra_id = null; carimbo(r); }, "Nome “" + a.apelido + "” marcado como não é obra", "Marcado como “não é obra”.");
    });
    tela.querySelectorAll("[data-obranova]").forEach(b => b.onclick = () => abrirNovaObra(+b.dataset.obranova));
    tela.querySelectorAll("[data-avisa]").forEach(b => b.onclick = () => {
      const a = S.d.ap.find(x => x.id === +b.dataset.avisa); if (!a) return;
      salvar(["ap"], n => { const r = n.ap.find(x => x.id === a.id); r.ignorar = false; carimbo(r); }, "Nome “" + a.apelido + "” voltou para nomes sem obra", "Voltou para a lista.");
    });
  }

  /* ----- informações da ficha (comum_obra_campo.json) ----- */
  function telaInformacoes(){
    const usos = {}; S.d.ficha.forEach(f => { if (!vazio(f.valor)) usos[f.campo] = (usos[f.campo] || 0) + 1; });
    const L = S.d.campo.slice().sort((a, b) => (+a.ordem || 0) - (+b.ordem || 0));
    let h = topo() + voltar() + `<h1>Informações da ficha</h1>
      <p class="intro">É a lista do que aparece na página de cada obra. Aqui dá para <b>mudar o nome de uma informação, o grupo, a ordem e a quem pedir</b>,
        esconder uma informação ou criar uma nova, sem mexer no código. Os valores de cada obra continuam guardados.</p>
      ${podeMudar() ? `<p><button type="button" class="bt" id="btNovaInfo">+ Criar uma informação nova</button></p>` : ""}
      <div class="tab-info"><div class="ti ti--cab"><span>Ordem</span><span>Informação</span><span>Grupo</span><span>Quem informa</span><span>Obras preenchidas</span><span></span></div>` +
      L.map(c => `<div class="ti${c.ativo === false ? " ti--off" : ""}"><span>${esc(c.ordem)}</span><span><b>${esc(c.rotulo)}</b>${c.ativo === false ? " <small>(escondida)</small>" : ""}${c.unidade ? ` <small>(${esc(c.unidade)})</small>` : ""}</span>
        <span>${esc(c.grupo || "Outros")}</span><span>${esc(c.pedir_a || "—")}</span><span>${usos[c.id] || 0} de ${S.d.obra.length}</span><span>${btMudar(`data-info="${esc(c.id)}"`)}</span></div>`).join("") + `</div>`;
    tela.innerHTML = h;
    if ($("#btNovaInfo")) $("#btNovaInfo").onclick = () => abrirInfo(null);
    tela.querySelectorAll("[data-info]").forEach(b => b.onclick = () => abrirInfo(b.dataset.info));
  }

  /* ----- como funciona ----- */
  function telaComo(){
    tela.innerHTML = topo() + voltar() + `<div class="bloco como"><h1>Como funciona</h1>
      <p class="intro">É como uma agenda de contatos: cada obra tem <b>um nome oficial</b> e <b>uma ficha</b>. Os outros nomes que cada sistema usa ficam guardados dentro da obra.
        Quando uma tela encontra um nome (por exemplo, no SAP), procura aqui para saber de qual obra é.</p>
      <h2>O que fica guardado e onde</h2>
      <ul>
        <li><b>A lista de obras</b> (nome oficial, nome curto, sigla, situação): Banco de dados › _Comum › comum_obra.json</li>
        <li><b>Os nomes nos outros sistemas</b> (SAP, Power BI, Comercial, planilhas): Banco de dados › _Comum › comum_obra_apelido.json</li>
        <li><b>A ficha de cada obra</b> (endereço, lotes, equipe, projeto, viabilidade): Banco de dados › _Comum › comum_obra_ficha.json</li>
        <li><b>Quais informações a ficha tem</b>: Banco de dados › _Comum › comum_obra_campo.json</li>
      </ul>
      <h2>Regras</h2>
      <ul>
        <li>Cada mudança é gravada na hora. Antes, a versão anterior fica guardada em <b>Banco de dados › _Comum › _anteriores</b>.</li>
        <li>Se outra pessoa mudou a lista enquanto a página estava aberta, nada é gravado: a tela se atualiza e é só fazer de novo.</li>
        <li>O número de cada obra <b>nunca muda</b>: as outras telas guardam esse número.</li>
        <li>Obra <b>não é apagada</b>: se acabou, use a situação “fora de execução”; se nunca aconteceu, “não virou obra”.</li>
        <li>O <b>nome oficial</b> tem que ser igual ao do Power BI. Outra forma de escrever vai em “Nomes nos outros sistemas”.</li>
        <li>TVO, entrega e andamento vêm do Cronograma, não daqui.</li>
        <li>Quem tem só “ver” consulta, mas não muda. Toda gravação fica no Registro de edições.</li>
      </ul></div>`;
  }

  /* ---------- janelas (dialog) ---------- */
  function janela(titulo, corpo, aoSalvar, txtOk){
    $("#dlgTitulo").textContent = titulo;
    $("#dlgCorpo").innerHTML = corpo;
    $("#dlgOk").textContent = txtOk || "Salvar";
    $("#dlgOk").disabled = false;
    $("#dlgForm").onsubmit = async ev => {
      ev.preventDefault();
      $("#dlgOk").disabled = true;
      let ok = false; try { ok = await aoSalvar(); } finally { $("#dlgOk").disabled = false; }
      if (ok) $("#dlg").close();
    };
    $("#dlgCancelar").onclick = () => $("#dlg").close();
    $("#dlg").showModal();
    setTimeout(() => { const e = $("#dlgCorpo").querySelector("input:not([type=radio]):not([type=checkbox]),textarea,select"); if (e) { e.focus(); if (e.select) e.select(); } }, 30);
  }
  const campoTxt = (id, rot, val, ajuda, extra) => `<label for="${id}">${rot}</label><input id="${id}" value="${esc(val == null ? "" : val)}" autocomplete="off"${extra || ""}>${ajuda ? `<p class="ajuda">${ajuda}</p>` : ""}`;
  const radios = (nome, ops, atual) => ops.map(([v, r, d]) => `<label class="opc"><input type="radio" name="${nome}" value="${esc(v)}"${v === atual ? " checked" : ""}> <b>${esc(r)}</b>${d ? ` <small>— ${esc(d)}</small>` : ""}</label>`).join("");
  const radioVal = nome => { const r = document.querySelector(`input[name="${nome}"]:checked`); return r ? r.value : null; };

  /* corrigir uma informação da ficha */
  function abrirCorrigir(oid, cid){
    const c = campoDe(cid), f = fichaDe(oid, cid), atual = f ? f.valor : null;
    const ehCoord = cid === "latitude" || cid === "longitude";
    let ajuda = "";
    if (ehCoord) ajuda = "Cole o link do Google Maps ou os dois números (latitude, longitude): a tela separa sozinha.";
    else if (c.tipo === "data") ajuda = "Escreva assim: 16/03/2018.";
    else if (["numero", "dinheiro"].includes(c.tipo)) ajuda = "Só o número. Ex.: 1.250 ou 1250,5.";
    const pre = atual == null ? "" : (mostrar(c, atual) || "").replace(/^R\$ /, "").replace(/ (m²|m³\/h|m³|m)$/, "");
    const inp = c.tipo === "texto_longo" ? `<textarea id="dlgValor" rows="5">${esc(atual)}</textarea>` : `<input id="dlgValor" value="${esc(pre)}" autocomplete="off">`;
    janela("Mudar: " + c.rotulo, `<p class="atual">Hoje está: <b>${esc(atual == null ? "não informado" : mostrar(c, atual))}</b></p><label for="dlgValor">Novo valor:</label>${inp}${ajuda ? `<p class="ajuda">${ajuda}</p>` : ""}`, async () => {
      const txt = $("#dlgValor").value.trim();
      if (ehCoord) {
        const nums = (txt.match(/-?\d+[.,]\d+/g) || []).map(x => +x.replace(",", "."));
        if (!txt && atual != null && !confirm("Apagar “" + c.rotulo + "” desta obra?")) return false;
        if (txt && !nums.length) { aviso("Não foram encontrados números. Cole o link do Google Maps ou escreva -22,71.", true); return false; }
        if (nums.length >= 2) return salvarFicha(oid, [["latitude", nums[0]], ["longitude", nums[1]]]);
        return salvarFicha(oid, [[cid, nums.length ? nums[0] : null]]);
      }
      if (txt === "" && atual != null && !confirm("Apagar “" + c.rotulo + "” desta obra?")) return false;
      let valor = txt === "" ? null : txt;
      if (valor != null && cid === "uf" && !/^[A-Za-z]{2}$/.test(valor)) { aviso("A UF tem duas letras, ex.: SP.", true); return false; }
      if (valor != null && ["numero", "dinheiro"].includes(c.tipo)) { const n = paraNumero(valor); if (n == null || isNaN(n)) { aviso("Escreva só o número.", true); return false; } valor = n; }
      if (valor != null && c.tipo === "data") {
        const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(valor);
        if (!m) { aviso("Escreva a data assim: 16/03/2018.", true); return false; }
        valor = m[3] + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0");
      }
      if (valor != null && c.tipo === "email") { valor = valor.toLowerCase(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(valor)) { aviso("Isso não parece um e-mail.", true); return false; } }
      if (valor != null && cid === "uf") valor = valor.toUpperCase();
      const ok = await salvarFicha(oid, [[cid, valor]]);
      if (ok && /endere|cep|bairro/i.test(cid + " " + c.rotulo)) aviso("Salvo. Se o endereço mudou, confira também o CEP e a localização no mapa (latitude e longitude).");
      return ok;
    });
  }

  /* situação */
  function abrirSituacao(oid){
    const o = obraDe(oid), atual = o.situacao || "";
    janela("Mudar: Situação", `<p>Escolha a situação de <b>${esc(o.nome)}</b>:</p>` + radios("sit", SITS, atual), async () => {
      const v = radioVal("sit"); if (v == null || v === atual) return true;
      return salvar(["obra"], n => { const r = n.obra.find(x => x.id === oid); r.situacao = v || null; carimbo(r); }, o.nome + " › Situação = " + sitTxt(v));
    });
  }

  /* nome oficial, nome curto, sigla, aparece nas listas, observação (comum_obra.json) */
  function abrirObraCampo(oid, k){
    const o = obraDe(oid);
    if (k === "ativa") return janela("Mudar: Aparece nas listas das telas?", `<p>Quando estiver <b>Não</b>, a obra some das listas de escolha das outras telas (os dados dela continuam guardados).</p>` +
      radios("ativa", [["sim", "Sim", "aparece nas listas"], ["nao", "Não", "não aparece nas listas"]], o.ativa === false ? "nao" : "sim"), async () => {
        const v = radioVal("ativa") === "sim"; if (v === (o.ativa !== false)) return true;
        return salvar(["obra"], n => { const r = n.obra.find(x => x.id === oid); r.ativa = v; carimbo(r); }, o.nome + " › Aparece nas listas = " + (v ? "sim" : "não"));
      });
    const ROT = { nome: "Nome oficial", nome_curto: "Nome curto", sigla: "Sigla", observacao: "Observação" };
    const AJ = { nome: "Tem que ser <b>igual ao nome usado no Power BI</b>. Se for só outra forma de escrever, use “Adicionar um nome de outro sistema”.",
                 nome_curto: "Para telas com pouco espaço. Pode deixar em branco.", sigla: "Letras curtas, ex.: ASF. Não pode repetir a sigla de outra obra.", observacao: "" };
    const corpo = k === "observacao" ? `<label for="dlgValor">Observação</label><textarea id="dlgValor" rows="4">${esc(o.observacao)}</textarea>` : campoTxt("dlgValor", ROT[k], o[k], AJ[k]);
    janela("Mudar: " + ROT[k], corpo, async () => {
      let v = $("#dlgValor").value.replace(/\s+/g, " ").trim();
      if (k === "sigla") v = v.toUpperCase();
      const novo = v === "" ? null : v;
      if (novo === (o[k] == null ? null : o[k])) return true;
      if (k === "nome" && !novo) { aviso("O nome oficial não pode ficar vazio.", true); return false; }
      if (k === "nome" && S.d.obra.some(x => x.id !== oid && norm(x.nome) === norm(novo))) { aviso("Já existe outra obra com esse nome oficial.", true); return false; }
      if (k === "sigla" && novo && S.d.obra.some(x => x.id !== oid && norm(x.sigla) === norm(novo))) { aviso("Essa sigla já é de outra obra.", true); return false; }
      return salvar(["obra"], n => { const r = n.obra.find(x => x.id === oid); r[k] = novo; carimbo(r); }, o.nome + " › " + ROT[k] + " = " + (novo == null ? "(apagado)" : novo));
    });
  }

  /* nome em outro sistema (comum_obra_apelido.json): adicionar, mudar, tirar */
  function abrirNome(oid, aid){
    const o = obraDe(oid), a = aid != null ? S.d.ap.find(x => x.id === aid) : null;
    const sis = sistemas().sort((x, y) => sistTxt(x).localeCompare(sistTxt(y), "pt-BR"));
    const atualSis = a ? a.sistema : "sap_projeto";
    janela((a ? "Mudar um nome de " : "Adicionar um nome de outro sistema a ") + o.nome,
      campoTxt("apNome", "Como o nome aparece no outro sistema", a ? a.apelido : "", "Escreva exatamente como aparece lá (maiúsculas e acentos não importam).") +
      `<label for="apSis">Em qual sistema ou planilha ele aparece?</label><select id="apSis">${sis.map(k => `<option value="${esc(k)}"${k === atualSis ? " selected" : ""}>${esc(sistTxt(k))}</option>`).join("")}</select>` +
      campoTxt("apDet", "Detalhe (opcional)", a ? a.de_onde_vem : "", "Onde exatamente: nome do arquivo, aba ou coluna."), async () => {
        const nome = $("#apNome").value.replace(/\s+/g, " ").trim(), sistema = $("#apSis").value, det = $("#apDet").value.replace(/\s+/g, " ").trim() || null;
        if (!nome) { aviso("Escreva o nome.", true); return false; }
        if (S.d.ap.some(x => x.id !== aid && x.obra_id === oid && x.sistema === sistema && norm(x.apelido) === norm(nome))) { aviso("Esse nome já está guardado nesta obra, para o mesmo sistema.", true); return false; }
        const outra = S.d.ap.find(x => x.id !== aid && x.obra_id != null && x.obra_id !== oid && x.sistema === sistema && norm(x.apelido) === norm(nome));
        if (outra && !confirm("Atenção: “" + nome + "” já está ligado à obra " + (obraDe(outra.obra_id) || {}).nome + " no mesmo sistema. Guardar mesmo assim?")) return false;
        if (a) return salvar(["ap"], n => { const r = n.ap.find(x => x.id === aid); r.apelido = nome; r.sistema = sistema; r.de_onde_vem = det; r.obra_id = oid; r.ignorar = false; carimbo(r); },
          "Nome “" + a.apelido + "” (" + o.nome + ") → “" + nome + "” · " + sistTxt(sistema));
        return salvar(["ap"], n => { const id = n.ap.reduce((m, r) => Math.max(m, +r.id || 0), 0) + 1; const r = { id, obra_id: oid, apelido: nome, sistema, de_onde_vem: det, ignorar: false }; carimbo(r, true); n.ap.push(r); },
          "Nome novo “" + nome + "” (" + sistTxt(sistema) + ") → " + o.nome);
      });
  }
  function tirarNome(aid){
    const a = S.d.ap.find(x => x.id === aid); if (!a) return;
    if (!confirm("Tirar o nome “" + a.apelido + "” (" + sistTxt(a.sistema) + ") desta obra?\n\nSe ele aparecer de novo em algum sistema, vai voltar como “nome sem obra”.")) return;
    salvar(["ap"], n => { n.ap = n.ap.filter(x => x.id !== aid); }, "Apagou o nome “" + a.apelido + "” (" + (obraDe(a.obra_id) || {}).nome + ")", "Nome tirado.");
  }

  /* obra nova */
  function abrirNovaObra(apId){   // apId: veio de "Nomes sem obra" (o nome fica ligado à obra nova)
    const apSem = typeof apId === "number" ? S.d.ap.find(x => x.id === apId) : null;
    janela("Cadastrar obra nova",
      `<p class="ajuda">Antes, procure na lista: a obra pode já estar cadastrada com outro nome.</p>` +
      (apSem ? `<p class="atual">O nome “<b>${esc(apSem.apelido)}</b>” (${esc(sistTxt(apSem.sistema))}) vai ficar ligado a esta obra.</p>` : "") +
      campoTxt("noNome", "Nome oficial (obrigatório)", "", "Igual ao nome usado no Power BI.") +
      campoTxt("noCidade", "Cidade", "", "") + campoTxt("noUf", "UF", "", "Duas letras, ex.: SP.", ' maxlength="2"') +
      `<p><b>Situação</b></p>` + radios("noSit", SITS, "") +
      `<p class="ajuda">Depois de salvar, a página da obra abre para completar o resto (sigla, lotes, equipe…).</p>`, async () => {
        const nome = $("#noNome").value.replace(/\s+/g, " ").trim(), cid = $("#noCidade").value.replace(/\s+/g, " ").trim(), uf = $("#noUf").value.trim().toUpperCase(), sit = radioVal("noSit") || "";
        if (!nome) { aviso("Escreva o nome oficial da obra.", true); return false; }
        const igual = S.d.obra.find(x => norm(x.nome) === norm(nome) || norm(x.nome_curto) === norm(nome));
        if (igual) { aviso("Essa obra já existe: " + igual.nome + ".", true); return false; }
        const ap = S.d.ap.find(x => x.obra_id != null && norm(x.apelido) === norm(nome));
        if (ap && !confirm("“" + nome + "” já é um dos nomes da obra " + (obraDe(ap.obra_id) || {}).nome + ". Cadastrar uma obra nova mesmo assim?")) return false;
        let novoId = null;
        const tiposN = ["obra"].concat(cid || uf ? ["ficha"] : []).concat(apSem ? ["ap"] : []);
        const ok = await salvar(tiposN, n => {
          novoId = n.obra.reduce((m, r) => Math.max(m, +r.id || 0), 0) + 1;
          const r = { id: novoId, nome, nome_curto: null, sigla: null, municipio: cid || null, uf: uf || null, latitude: null, longitude: null, lotes: null, ativa: true, situacao: sit || null, observacao: null };
          carimbo(r, true); n.obra.push(r);
          if (apSem) { const x = n.ap.find(y => y.id === apSem.id); if (x) { x.obra_id = novoId; x.ignorar = false; carimbo(x); } }
          [["cidade", cid], ["uf", uf]].forEach(([k, v]) => { if (!v) return; const f = { id: n.ficha.reduce((m, x) => Math.max(m, +x.id || 0), 0) + 1, obra_id: novoId, campo: k, valor: v, fonte: "Digitado na " + TELA, situacao: "ok", valor_outro: null, fonte_outro: null }; carimbo(f, true); n.ficha.push(f); });
        }, "Obra nova: " + nome + (apSem ? " (com o nome “" + apSem.apelido + "”)" : "") + (cid ? " · " + cid + (uf ? "/" + uf : "") : "") + " · situação " + sitTxt(sit), "Obra cadastrada.");
        if (ok && novoId) location.hash = "obra-" + novoId;
        return ok;
      });
  }

  /* informação da ficha (comum_obra_campo.json) */
  function abrirInfo(cid){
    const c = cid ? S.d.campo.find(x => x.id === cid) : null;
    const grupos = [...new Set(S.d.campo.map(x => x.grupo).filter(Boolean))];
    const maxOrdem = S.d.campo.reduce((m, x) => Math.max(m, +x.ordem || 0), 0);
    janela(c ? "Mudar a informação: " + c.rotulo : "Criar uma informação nova",
      campoTxt("inRot", "Nome que aparece na ficha", c ? c.rotulo : "", "") +
      campoTxt("inGrupo", "Grupo (parte da ficha onde ela aparece)", c ? c.grupo : "Outros", "Escolha um grupo que já existe ou escreva um novo.", ' list="inGrupos"') + `<datalist id="inGrupos">${grupos.map(g => `<option value="${esc(g)}">`).join("")}</datalist>` +
      `<label for="inTipo">Tipo de valor</label><select id="inTipo">${TIPOS.map(([v, t]) => `<option value="${v}"${v === (c ? c.tipo : "texto") ? " selected" : ""}>${t}</option>`).join("")}</select>` +
      campoTxt("inUni", "Unidade (opcional)", c ? c.unidade : "", "Ex.: m², lotes.") +
      campoTxt("inPedir", "Quem informa (a quem pedir quando estiver vazia)", c ? c.pedir_a : "Planejamento e Controle", "") +
      campoTxt("inOrdem", "Ordem na ficha", c ? c.ordem : maxOrdem + 1, "Número menor aparece antes.", ' inputmode="numeric"') +
      `<label class="opc"><input type="checkbox" id="inAtivo"${!c || c.ativo !== false ? " checked" : ""}> <b>Aparece na ficha das obras</b> <small>— desmarcado, ela fica escondida (os valores continuam guardados)</small></label>`, async () => {
        const rot = $("#inRot").value.replace(/\s+/g, " ").trim(), grupo = $("#inGrupo").value.replace(/\s+/g, " ").trim() || "Outros";
        const ordem = paraNumero($("#inOrdem").value);
        if (!rot) { aviso("Escreva o nome da informação.", true); return false; }
        if (ordem == null || isNaN(ordem)) { aviso("A ordem precisa ser um número.", true); return false; }
        const vals = { rotulo: rot, grupo, tipo: $("#inTipo").value, unidade: $("#inUni").value.trim() || null, pedir_a: $("#inPedir").value.trim() || null, ordem, ativo: $("#inAtivo").checked };
        if (c) return salvar(["campo"], n => { const r = n.campo.find(x => x.id === cid); Object.assign(r, vals); carimbo(r); }, "Informação da ficha “" + c.rotulo + "” mudada (" + rot + ", grupo " + grupo + ", ordem " + ordem + (vals.ativo ? "" : ", escondida") + ")");
        return salvar(["campo"], n => {
          const base = norm(rot).replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40) || "campo";
          let id = base, k = 2; while (n.campo.some(x => x.id === id)) id = base + "_" + k++;
          const r = Object.assign({ id }, vals, { dono: "Cadastro da obra (Planejamento e Controle)", de_onde_veio: "criado na " + TELA }); carimbo(r, true); n.campo.push(r);
        }, "Informação nova na ficha: " + rot + " (grupo " + grupo + ")", "Informação criada.");
      });
  }

  /* ---------- gravar ---------- */
  const assinatura = () => { const u = window.UCAcesso && UCAcesso.eu && UCAcesso.eu(); return ((u && (u.nome || u.email)) || "sem login") + " (" + TELA + ")"; };
  function carimbo(r, novo){ if (novo) r.criado_em = hoje(); r.alterado_em = hoje(); r.alterado_por = assinatura(); }
  async function escrever(fh, texto){ const w = await fh.createWritable(); await w.write(texto); await w.close(); }
  let gravando = false;
  /* grava uma mudança: tipos = arquivos que mudam; aplicar(n) muda a cópia n[tipo]; txt vai para o Registro de edições */
  async function salvar(tipos, aplicar, txt, msgOk){
    if (S.soLer) { aviso("Você pode ver, mas não mudar.", true); return false; }
    if (!S.pronto) { aviso("Aguarde a lista terminar de atualizar.", true); return false; }
    if (gravando) { aviso("Aguarde: ainda gravando a mudança anterior.", true); return false; }
    gravando = true;
    try {
      for (const t of tipos) {
        const f = await (await S.pasta.getFileHandle(ARQ[t])).getFile();
        if (f.lastModified !== S.marca[t]) { await carregar(); throw new Error("Outra pessoa mudou a lista agora há pouco. A tela foi atualizada: confira e faça de novo."); }
      }
      const n = {}; tipos.forEach(t => n[t] = clone(S.d[t]));
      aplicar(n);
      const d = new Date(), marca = hoje() + "_" + dois(d.getHours()) + dois(d.getMinutes()) + dois(d.getSeconds());
      const ant = await S.pasta.getDirectoryHandle("_anteriores", { create: true });
      for (const t of tipos) {
        const fh = await S.pasta.getFileHandle(ARQ[t]);
        await escrever(await ant.getFileHandle(ARQ[t].replace(/\.json$/, "") + "_" + marca + ".json", { create: true }), await (await fh.getFile()).text());
        await escrever(fh, JSON.stringify(n[t], null, 1) + "\n");
      }
      let reg = "";
      if (window.UCAcesso && UCAcesso.registrar) { try { reg = await UCAcesso.registrar(MOD, SUB, "Salvou", "Obras", String(txt).slice(0, 2000)); } catch (e) { reg = e.message; } }
      await carregar();
      aviso(reg ? "Salvo. Aviso: " + reg : (msgOk || "Salvo."), !!reg);
      return true;
    } catch (e) {
      if (!e.validacao) { try { await carregar(); } catch (e2) {} }
      aviso((e.validacao ? "" : "Não foi salvo: ") + e.message, true);
      return false;
    } finally { gravando = false; }
  }
  /* uma ou mais informações da ficha da obra (e a cópia em comum_obra.json para cidade, UF, coordenadas e lotes) */
  function salvarFicha(oid, mudas){
    const o = obraDe(oid), tipos = mudas.some(([cid]) => ESPELHO[cid]) ? ["ficha", "obra"] : ["ficha"];
    const txt = mudas.map(([cid, v]) => o.nome + " › " + campoDe(cid).rotulo + " = " + (v == null ? "(apagado)" : v)).join(" | ");
    return salvar(tipos, n => {
      const ob = n.obra && n.obra.find(x => x.id === oid);
      let mudouObra = false;
      for (const [cid, valor, fonte] of mudas) {
        let f = n.ficha.find(x => x.obra_id === oid && x.campo === cid);
        if (!f) {
          if (valor == null) continue;
          f = { id: n.ficha.reduce((m, r) => Math.max(m, +r.id || 0), 0) + 1, obra_id: oid, campo: cid, valor: null, fonte: null, situacao: "ok", valor_outro: null, fonte_outro: null };
          carimbo(f, true); n.ficha.push(f);
        }
        f.valor = valor; f.fonte = fonte || "Digitado na " + TELA; f.situacao = "ok"; f.valor_outro = null; f.fonte_outro = null; carimbo(f);
        if (ob && ESPELHO[cid] && ob[ESPELHO[cid]] !== valor) { ob[ESPELHO[cid]] = valor; mudouObra = true; }
      }
      if (mudouObra) carimbo(ob);
      n.ficha = n.ficha.filter(f => f.valor != null);
    }, txt);
  }

  let tAv = 0;
  function aviso(t, erro){ const a = $("#aviso"); a.textContent = t; a.classList.toggle("erro", !!erro); a.hidden = false; clearTimeout(tAv); tAv = setTimeout(() => a.hidden = true, erro ? 6000 : 3500); }

  iniciar();
})();
