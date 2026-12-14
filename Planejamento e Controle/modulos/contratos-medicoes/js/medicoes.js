/* =====================================================================
   CONTRATOS E MEDIÇÕES (19/11/2026) — só leitura
   Lê a base de boletins de Banco de dados\Planejamento e Controle\Contratos e Medições\ (UCPastas "contratosMedicoes"):
     medicao_boletim.json      um registro por arquivo de boletim (obra_sigla, contratada, LOF, objeto, medição, bruto, FD, líquido…)
     medicao_disciplina.json   bruto / FD / líquido por disciplina
     medicao_item.json         itens medidos (só boletins em Excel) — lido só quando abre um contrato
     medicao_cruzamento.json   conferências: boletim × SAP (tipos sap_*), histórico diferente, boletim não achado
   e o cadastro único de obras (Banco de dados\_Comum: comum_obra + comum_obra_apelido) para mostrar o nome oficial.
   A base é montada pelo Claude (Esboços\Boletins - base 2026\). Esta página não grava nada.
   ===================================================================== */
(function () {
  "use strict";
  const $ = s => document.querySelector(s);
  const conteudo = $("#conteudo");
  const S = { aba: "resumo", ano: "", obra: "", busca: "", limite: {} };
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const N = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
  const R$ = v => v == null ? "—" : "R$ " + Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const mi = v => { const a = Math.abs(v || 0); return a >= 1e6 ? "R$ " + (v / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mi" : a >= 1e3 ? "R$ " + Math.round(v / 1e3).toLocaleString("pt-BR") + " mil" : R$(v); };
  const int = v => Number(v || 0).toLocaleString("pt-BR");
  const pct = (a, b) => b ? Math.round(100 * a / b) + "%" : "—";
  const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const mesTxt = s => s ? MESES[+s.slice(5, 7) - 1] + "/" + s.slice(2, 4) : "—";

  /* situação do boletim no SAP: vem do tipo gravado em medicao_cruzamento (sap_achado, sap_2026_achado…) */
  const SIT = {
    ok:    { nome: "Achado no SAP", cls: "s-ok" },
    aprox: { nome: "Achado com diferença pequena", cls: "s-aprox" },
    prev:  { nome: "Só a previsão do pedido", cls: "s-prev" },
    nao:   { nome: "Não achado no SAP", cls: "s-nao" },
    sem:   { nome: "Sem SAP lido no período", cls: "s-sem" }
  };
  const ORDEM_SIT = ["ok", "aprox", "prev", "nao", "sem"];
  function sitDoTipo(t) {
    const m = /^sap_(?:\d{4}_)?(achado_bruto|achado_aprox|achado|so_previsao|nao_achado|sem_sap_no_periodo|sem_apuracao)$/.exec(t || "");
    if (!m) return null;
    return { achado: "ok", achado_bruto: "ok", achado_aprox: "aprox", so_previsao: "prev", nao_achado: "nao", sem_sap_no_periodo: "sem", sem_apuracao: "sem" }[m[1]];
  }

  /* ---------- ler ---------- */
  async function lerJson(pasta, nome) { const f = await (await pasta.getFileHandle(nome)).getFile(); return { f, v: JSON.parse(await f.text()) }; }

  async function iniciar() {
    if (window.UCAcesso) { await UCAcesso.exigir({ modulo: "planejamento_controle", sub: "contratos_medicoes" }); UCAcesso.mostrarUsuario(); }
    // Abrir na hora (24/11/2026): com retrato, a tela aparece já; a pasta é lida em seguida
    const t0 = performance.now();
    let retrato = await usarRetrato();
    if (retrato) {
      try { mostrarBase(); desenhar(); console.log("Contratos e Medições: tela (retrato) em " + Math.round(performance.now() - t0) + " ms"); }
      catch (e) { console.warn("Contratos e Medições: retrato não serviu; lendo a pasta.", e); retrato = null; S.limite = {}; conteudo.innerHTML = `<div class="carregando">Lendo a base de boletins…</div>`; }
    }
    if (!window.UCPastas) return retrato ? undefined : falha("O arquivo acesso-pastas.js não foi encontrado. Abra a página pela Central do Planejamento e Controle.");
    const sit = await UCPastas.faixa();
    if (sit === "semNavegador") return retrato ? undefined : falha("Abra esta página no <b>Microsoft Edge</b>.");
    S.pasta = await UCPastas.pasta("contratosMedicoes");
    if (!S.pasta) {
      if (retrato) return;   // sem a pasta agora: fica com o retrato e o aviso da pasta embaixo
      if (sit === "ok") return falha("A pasta <b>Banco de dados › Planejamento e Controle › Contratos e Medições</b> não foi encontrada dentro da pasta da equipe.");
      return falha("Para ver os contratos e as medições, conecte a pasta da equipe no aviso <b>embaixo da tela</b> (vale para todas as páginas).");
    }
    try { await carregar(retrato); console.log("Contratos e Medições: pasta lida em " + Math.round(performance.now() - t0) + " ms" + (retrato ? " (tela já estava aberta pelo retrato)" : "")); }
    catch (e) { if (retrato) console.warn("Contratos e Medições: não foi possível ler a base; fica o retrato.", e); else falha("Não foi possível ler a base de boletins: " + esc(e.message)); }
  }
  function falha(html) { conteudo.innerHTML = `<div class="vazio">${html}</div>`; }

  /* ---------- Abrir na hora (24/11/2026) ----------
     O que foi lido por último (boletins, disciplinas, cruzamento e cadastro de obras, ~6 MB) fica guardado no navegador.
     Ao abrir, a tela aparece na hora com esse retrato; a pasta é lida logo depois e, se a base mudou, a tela é atualizada
     (sem atrapalhar quem está digitando na busca). Os itens (medicao_item.json) continuam lidos só ao abrir um contrato.
     Esta página não grava nada. */
  const CH_RETRATO = "contratosMedicoes:retrato", V_RETRATO = 1;
  const marca = f => f ? f.size + "|" + f.lastModified : "-";
  async function usarRetrato() {
    if (!window.UC || !UC.cache) return null;
    const r = await UC.cache.ler(CH_RETRATO);
    if (!r || r.v !== V_RETRATO || !Array.isArray(r.bolTodos) || !Array.isArray(r.disc) || !Array.isArray(r.cru)) return null;
    S.bolTodos = r.bolTodos; S.disc = r.disc; S.cru = r.cru; S.dataBase = r.dataBase;
    S.obras = Array.isArray(r.obras) ? r.obras : []; S.apelidos = Array.isArray(r.apelidos) ? r.apelidos : [];
    return r;
  }
  function guardarRetrato(k) {
    if (window.UC && UC.cache) UC.cache.gravar(CH_RETRATO, { v: V_RETRATO, k, bolTodos: S.bolTodos, disc: S.disc, cru: S.cru, dataBase: S.dataBase, obras: S.obras, apelidos: S.apelidos });
  }
  // prepara os dados, os filtros e o rodapé (o desenho da tela é chamado à parte)
  function mostrarBase() { preparar(); filtrosERodape(); }
  function filtrosERodape() {
    montarFiltros();
    $("#rodFonte").textContent = "Base de boletins atualizada em " + new Date(S.dataBase).toLocaleDateString("pt-BR");
  }
  // atualizar sozinho só quando a pessoa não está numa janela nem digitando (não perde o que ela faz)
  const podeRedesenhar = () => { const a = document.activeElement; return !document.querySelector("dialog[open]") && !(a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)); };
  function atualizarQuandoPuder() { if (!podeRedesenhar()) { setTimeout(atualizarQuandoPuder, 1000); return; } filtrosERodape(); desenhar(); }

  async function carregar(retrato) {
    const NOMES = ["medicao_boletim.json", "medicao_disciplina.json", "medicao_cruzamento.json"];
    const arquivo = (pasta, nome) => pasta.getFileHandle(nome).then(h => h.getFile());
    let pc = null; try { pc = await UCPastas.pasta("comum"); } catch (e) {}
    const [fs, fc] = await Promise.all([
      Promise.all(NOMES.map(n => arquivo(S.pasta, n))),
      pc ? Promise.all(["comum_obra.json", "comum_obra_apelido.json"].map(n => arquivo(pc, n).catch(() => null))) : [null, null]
    ]);
    const k = fs.concat(fc).map(marca).join(";");
    if (retrato && retrato.k === k) return;   // nada mudou na pasta desde o retrato: a tela já está certa
    const [b, d, c] = await Promise.all(fs.map(async f => JSON.parse(await f.text())));
    let obras = [], apelidos = [];
    try {
      if (fc[0]) { obras = JSON.parse(await fc[0].text()); if (fc[1]) apelidos = JSON.parse(await fc[1].text()); }
    } catch (e) { /* sem cadastro: mostra a sigla da pasta */ }
    S.bolTodos = b; S.disc = d; S.cru = c; S.dataBase = fs[0].lastModified;
    S.obras = obras; S.apelidos = apelidos;
    S.itens = null; S.itensDe = null;   // itens relidos ao abrir o próximo contrato
    if (retrato) { preparar(); atualizarQuandoPuder(); } else { mostrarBase(); desenhar(); }
    guardarRetrato(k);
  }

  /* ---------- preparar ---------- */
  function preparar() {
    // sigla da pasta -> obra do cadastro único (sigla ou apelido de qualquer sistema)
    const porChave = new Map();
    S.obras.forEach(o => { if (o.sigla) porChave.set(N(o.sigla), o); porChave.set(N(o.nome), o); });
    S.apelidos.forEach(a => { const o = S.obras.find(x => x.id === a.obra_id); if (o && !porChave.has(N(a.apelido))) porChave.set(N(a.apelido), o); });
    S.obraDaSigla = sig => porChave.get(N(sig)) || porChave.get(N(sig).replace(/\s+/g, "")) || null;
    S.nomeObra = sig => { const o = S.obraDaSigla(sig); return o ? (o.nome_curto || o.nome) : (sig || "Sem obra"); };

    S.sit = new Map(); S.sitTxt = new Map();
    S.cru.forEach(c => { const s = sitDoTipo(c.tipo); if (s && c.boletim_id) { S.sit.set(c.boletim_id, s); S.sitTxt.set(c.boletim_id, c.descricao || ""); } });
    S.discDe = new Map();
    S.disc.forEach(d => { if (!S.discDe.has(d.boletim_id)) S.discDe.set(d.boletim_id, []); S.discDe.get(d.boletim_id).push(d); });
    S.porId = new Map(S.bolTodos.map(b => [b.id, b]));

    // boletins com valor, sem repetidos (mesmo boletim em PDF e Excel ou em duas pastas)
    S.bol = S.bolTodos.filter(b => b.bruto != null && !b.duplicado_de);
    const contrato = b => {
      const lof = String(b.lof || "").replace(/\D/g, "").slice(0, 10);
      return [b.obra_sigla, lof || N(b.contratada).slice(0, 18), N(b.objeto).replace(/[^A-Z]/g, "").slice(0, 15)].join("|");
    };
    const C = new Map();
    S.bol.forEach(b => {
      const k = contrato(b); b._ct = k;
      if (!C.has(k)) C.set(k, { k, sigla: b.obra_sigla, contratada: b.contratada, objeto: b.objeto, lof: b.lof, valor: null, bms: [] });
      const c = C.get(k); c.bms.push(b);
      if (b.valor_contrato) c.valor = Math.max(c.valor || 0, b.valor_contrato);
      if (!c.contratada && b.contratada) c.contratada = b.contratada;
      if (!c.objeto && b.objeto) c.objeto = b.objeto;
    });
    S.contratos = [...C.values()];
    S.contratos.forEach(c => {
      c.bms.sort((a, b) => (a.medicao || 0) - (b.medicao || 0) || a.pasta_mes.localeCompare(b.pasta_mes));
      c.brutoTotal = c.bms.reduce((s, b) => s + (b.bruto || 0), 0);
      c.ultimo = c.bms.reduce((m, b) => b.pasta_mes > m ? b.pasta_mes : m, "");
    });
    S.anos = [...new Set(S.bolTodos.map(b => b.pasta_mes.slice(0, 4)))].sort();
  }
  const noFiltro = b => (!S.ano || b.pasta_mes.startsWith(S.ano)) && (!S.obra || S.nomeObra(b.obra_sigla) === S.obra);

  function montarFiltros() {
    $("#fAno").innerHTML = `<option value="">Todos</option>` + S.anos.map(a => `<option>${a}</option>`).join("");
    const obras = [...new Set(S.bolTodos.map(b => S.nomeObra(b.obra_sigla)))].sort((a, b) => a.localeCompare(b, "pt-BR"));
    $("#fObra").innerHTML = `<option value="">Todas</option>` + obras.map(o => `<option>${esc(o)}</option>`).join("");
    // Abrir na hora (24/11/2026): ao atualizar pela pasta, mantém o ano e a obra que a pessoa já escolheu
    $("#fAno").value = S.ano; if ($("#fAno").value !== S.ano) { S.ano = ""; $("#fAno").value = ""; }
    $("#fObra").value = S.obra; if ($("#fObra").value !== S.obra) { S.obra = ""; $("#fObra").value = ""; }
    $("#fAno").onchange = e => { S.ano = e.target.value; S.limite = {}; desenhar(); };
    $("#fObra").onchange = e => { S.obra = e.target.value; S.limite = {}; desenhar(); };
  }
  function irObra(nome) { S.obra = nome; $("#fObra").value = nome; S.limite = {}; desenhar(); }

  /* ---------- desenhar ---------- */
  function desenhar() {
    document.querySelectorAll("#abas button").forEach(b => b.classList.toggle("on", b.dataset.aba === S.aba));
    const f = { resumo: telaResumo, contratos: telaContratos, sap: telaSap, atencao: telaAtencao, arquivos: telaArquivos }[S.aba];
    conteudo.innerHTML = f();
    ligar();
  }
  const filtroTxt = () => [S.ano || "todos os anos", S.obra || "todas as obras"].join(" · ");

  function contagemSit(lista) {
    const c = { ok: 0, aprox: 0, prev: 0, nao: 0, sem: 0, fora: 0 };
    lista.forEach(b => { const s = S.sit.get(b.id); if (s) c[s]++; else c.fora++; });
    return c;
  }
  function pilha(c) {
    const tot = ORDEM_SIT.reduce((s, k) => s + c[k], 0) || 1;
    return `<div class="pilha">${ORDEM_SIT.map(k => c[k] ? `<i class="${SIT[k].cls}" style="width:${100 * c[k] / tot}%" title="${SIT[k].nome}: ${c[k]}"></i>` : "").join("")}</div>`;
  }
  const legenda = c => `<div class="legenda">${ORDEM_SIT.map(k => `<span class="${SIT[k].cls.replace("s-", "s-")}" style="background:none">${SIT[k].nome}: <b>${int(c[k])}</b></span>`).join("")}</div>`;

  function telaResumo() {
    const L = S.bol.filter(noFiltro);
    if (!L.length) return `<div class="vazio">Nenhum boletim com valor em <b>${esc(filtroTxt())}</b>.</div>`;
    const liq = L.reduce((s, b) => s + (b.liquido || 0), 0), bru = L.reduce((s, b) => s + (b.bruto || 0), 0);
    const cts = new Set(L.map(b => b._ct)), fornec = new Set(L.map(b => N(b.contratada)).filter(Boolean));
    const arqs = S.bolTodos.filter(noFiltro), lidos = arqs.filter(b => b.bruto != null).length;
    const c = contagemSit(L), conf = c.ok + c.aprox + c.prev + c.nao;
    // por mês (mês da pasta de medição)
    const pm = new Map(); L.forEach(b => pm.set(b.pasta_mes, (pm.get(b.pasta_mes) || 0) + (b.liquido || 0)));
    const meses = [...pm.keys()].sort(); const max = Math.max(...pm.values(), 1);
    const cols = meses.map(m => `<div class="c${m.endsWith("-01-01") ? " ano" : ""}" style="height:${Math.max(1, 100 * pm.get(m) / max)}%" data-dica="${mesTxt(m)}: ${R$(pm.get(m))}"></div>`).join("");
    const eixo = meses.map(m => `<span>${meses.length > 18 ? (m.slice(5, 7) === "01" ? m.slice(0, 4) : "") : mesTxt(m)}</span>`).join("");
    // por obra
    const po = new Map(); L.forEach(b => { const o = S.nomeObra(b.obra_sigla); po.set(o, (po.get(o) || 0) + (b.liquido || 0)); });
    const obras = [...po.entries()].sort((a, b) => b[1] - a[1]); const mo = obras.length ? obras[0][1] : 1;
    const rank = obras.slice(0, S.obra ? 1 : 14).map(([o, v]) => `<div class="l" data-obra="${esc(o)}" title="Ver só ${esc(o)}"><span class="nome">${esc(o)}</span><span class="barra"><i style="width:${100 * v / mo}%"></i></span><span class="v">${mi(v)}</span></div>`).join("");
    // maiores contratos do filtro
    const pc = new Map(); L.forEach(b => pc.set(b._ct, (pc.get(b._ct) || 0) + (b.liquido || 0)));
    const top = [...pc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => { const ct = S.contratos.find(x => x.k === k); return `<div class="it clic" data-ct="${esc(k)}"><span class="mes">${esc(S.nomeObra(ct.sigla))}</span><span class="t"><b>${esc(ct.contratada || "Contratada não lida")}</b><span>${esc(ct.objeto || "")}</span></span><span class="v">${mi(v)}</span></div>`; }).join("");
    return `
      <div class="kpis">
        <div class="kpi"><small>Valor líquido medido</small><b>${mi(liq)}</b><span>bruto ${mi(bru)} · FD ${mi(bru - liq)}</span></div>
        <div class="kpi"><small>Boletins com valor</small><b>${int(L.length)}</b><span>${int(lidos)} de ${int(arqs.length)} arquivos lidos (${pct(lidos, arqs.length)})</span></div>
        <div class="kpi"><small>Contratos</small><b>${int(cts.size)}</b><span>${int(fornec.size)} empresas contratadas</span></div>
        <div class="kpi lar"><small>Conferidos com o SAP</small><b>${pct(c.ok + c.aprox, conf)}</b><span>${int(c.ok + c.aprox)} de ${int(conf)} boletins com SAP lido</span></div>
      </div>
      <div class="grade">
        <div>
          <div class="bloco"><h3>Valor líquido medido por mês</h3><p class="sub">Mês da pasta de medição · ${esc(filtroTxt())}</p><div class="colunas">${cols}</div><div class="eixo${meses.length > 18 ? " longo" : ""}">${eixo}</div></div>
          <div class="bloco"><h3>Maiores contratos no período</h3><p class="sub">Clique para ver as medições do contrato</p><div class="lista">${top}</div></div>
        </div>
        <div>
          <div class="bloco"><h3>Por obra</h3><p class="sub">Valor líquido medido · clique para filtrar</p><div class="rank">${rank}</div></div>
          <div class="bloco"><h3>Boletim × SAP</h3><p class="sub">O valor do boletim foi lançado no SAP?</p>${pilha(c)}${legenda(c)}${c.fora ? `<p class="sub" style="margin-top:8px">${int(c.fora)} boletins ainda sem conferência (anos sem SAP lido).</p>` : ""}</div>
        </div>
      </div>`;
  }

  function telaContratos() {
    const L = S.bol.filter(noFiltro); const ks = new Set(L.map(b => b._ct));
    const q = N(S.busca);
    let cts = S.contratos.filter(c => ks.has(c.k) && (!q || N([c.contratada, c.objeto, c.lof, S.nomeObra(c.sigla)].join(" ")).includes(q)));
    cts.sort((a, b) => b.ultimo.localeCompare(a.ultimo) || b.brutoTotal - a.brutoTotal);
    const lim = S.limite.contratos || 60;
    const cards = cts.slice(0, lim).map(c => {
      const bms = c.bms.filter(noFiltro), liq = bms.reduce((s, b) => s + (b.liquido || 0), 0);
      const p = c.valor ? Math.min(100, 100 * c.brutoTotal / c.valor) : null;
      const pontos = c.bms.slice(-24).map(b => { const s = S.sit.get(b.id); return `<i class="${s ? SIT[s].cls : ""}" style="${s ? "" : "background:#e8e2db"}" title="Medição ${b.medicao || "?"} (${mesTxt(b.pasta_mes)}): ${s ? SIT[s].nome : "sem conferência"}"></i>`; }).join("");
      return `<div class="ct" data-ct="${esc(c.k)}"><div class="obra">${esc(S.nomeObra(c.sigla))}</div><h4 title="${esc(c.contratada)}">${esc(c.contratada || "Contratada não lida")}</h4><div class="obj" title="${esc(c.objeto)}">${esc(c.objeto || "—")}${c.lof ? " · LOF " + esc(c.lof) : ""}</div>
        <div class="nums"><span>${bms.length} medição${bms.length > 1 ? "ões" : ""} no período<br><b>${mi(liq)}</b></span><span style="text-align:right">${c.valor ? "contrato " + mi(c.valor) + "<br><b>" + Math.round(p) + "% medido</b>" : "valor do contrato<br>não lido"}</span></div>
        ${c.valor ? `<div class="prog"><i class="${p > 95 ? "alto" : ""}" style="width:${p}%"></i></div>` : ""}<div class="pontos">${pontos}</div></div>`;
    }).join("");
    return `<div class="busca"><input id="busca" placeholder="Procurar empresa, serviço, LOF ou obra…" value="${esc(S.busca)}"><span class="muted">${int(cts.length)} contratos · ${esc(filtroTxt())}</span></div>
      <div class="contratos">${cards || `<div class="vazio">Nenhum contrato encontrado.</div>`}</div>
      ${cts.length > lim ? `<div class="mais"><button class="bt" data-mais="contratos">Mostrar mais ${Math.min(60, cts.length - lim)}</button></div>` : ""}
      <p class="sub" style="color:var(--cinza);font-size:12px;margin-top:14px">“% medido” = soma do bruto dos boletins lidos ÷ valor do contrato no boletim. Os quadradinhos são as últimas medições, na cor da conferência com o SAP.</p>`;
  }

  function telaSap() {
    const L = S.bol.filter(noFiltro); const c = contagemSit(L);
    const po = new Map(); L.forEach(b => { const o = S.nomeObra(b.obra_sigla); if (!po.has(o)) po.set(o, []); po.get(o).push(b); });
    const linhas = [...po.entries()].sort((a, b) => a[0].localeCompare(b[0], "pt-BR")).map(([o, bs]) => {
      const cc = contagemSit(bs), nao = bs.filter(b => S.sit.get(b.id) === "nao").sort((a, b) => b.pasta_mes.localeCompare(a.pasta_mes));
      const tot = cc.ok + cc.aprox + cc.prev + cc.nao;
      const itens = nao.map(b => `<div class="it clic" data-ct="${esc(b._ct)}"><span class="mes">${mesTxt(b.pasta_mes)} · med. ${b.medicao || "?"}</span><span class="t"><b>${esc(b.contratada || "—")}</b><span>${esc((S.sitTxt.get(b.id) || "").replace(/^[^:]*:\s*/, ""))}</span></span><span class="v">${R$(b.liquido)}</span></div>`).join("");
      return `<details class="grupo"${S.obra ? " open" : ""}><summary><span style="min-width:150px">${esc(o)}</span><span style="flex:1;max-width:340px">${pilha(cc)}</span><span class="esp"></span><span class="mes">${tot ? pct(cc.ok + cc.aprox, tot) + " achados" : "sem SAP lido"} · ${int(cc.nao)} não achados</span></summary><div class="lista">${itens || `<p class="sub" style="padding:8px 0">Nenhum boletim “não achado”.</p>`}</div></details>`;
    }).join("");
    return `<div class="leitura"><p><b>Como ler:</b> para cada boletim, procuramos no SAP (apurações CJI3) um lançamento do <b>mesmo fornecedor</b> com o <b>mesmo valor líquido</b>, do mês anterior até 3 meses depois da pasta do boletim. Quase sempre ele entra no SAP no mês seguinte.</p>
      <p>“Não achado” não quer dizer erro: pode ser nome diferente no SAP, outra empresa pagando, ou lançamento dividido de outro jeito. É a lista para conferir.</p></div>
      <div class="bloco"><h3>Resultado · ${esc(filtroTxt())}</h3>${pilha(c)}${legenda(c)}${c.fora ? `<p class="sub" style="margin-top:8px">${int(c.fora)} boletins sem conferência (anos ou obras sem SAP lido).</p>` : ""}</div>
      <div class="bloco"><h3>Por obra</h3><p class="sub">Clique na obra para ver os boletins não achados</p>${linhas}</div>`;
  }

  function telaAtencao() {
    const L = new Set(S.bolTodos.filter(noFiltro).map(b => b.id));
    const hist = S.cru.filter(c => c.tipo === "historico_diferente" && L.has(c.boletim_id));
    const falta = S.cru.filter(c => c.tipo === "boletim_nao_achado" && L.has(c.boletim_id));
    const semForn = S.cru.filter(c => sitDoTipo(c.tipo) === "nao" && /fornecedor não aparece/.test(c.descricao || "") && L.has(c.boletim_id));
    const numDif = S.bolTodos.filter(b => L.has(b.id) && /nº da medição no nome/.test(b.obs || ""));
    const somaDif = S.bolTodos.filter(b => L.has(b.id) && /soma dos itens/.test(b.obs || ""));
    const item = (b, dir, txt) => b ? `<div class="it clic" data-ct="${esc(b._ct || "")}" data-arq="${b._ct ? "" : esc(b.arquivo)}"><span class="mes">${esc(S.nomeObra(b.obra_sigla))}<br>${mesTxt(b.pasta_mes)}</span><span class="t"><b>${esc(b.contratada || b.arquivo.split("\\").pop())}</b><span>${esc(txt)}</span></span><span class="v">${dir}</span></div>` : "";
    const bloco = (id, tit, sub, arr, fn) => {
      const lim = S.limite[id] || 12;
      return `<div class="bloco"><h3>${tit} <span class="chip neutro">${int(arr.length)}</span></h3><p class="sub">${sub}</p><div class="lista">${arr.slice(0, lim).map(fn).join("") || `<p class="sub">Nada neste filtro.</p>`}</div>${arr.length > lim ? `<div class="mais"><button class="bt" data-mais="${id}">Mostrar mais</button></div>` : ""}</div>`;
    };
    // agrupa fornecedores que não aparecem no SAP
    const gf = new Map(); semForn.forEach(c => { const b = S.porId.get(c.boletim_id); const k = S.nomeObra(b.obra_sigla) + " · " + (b.contratada || "—"); if (!gf.has(k)) gf.set(k, { b, n: 0, v: 0 }); const g = gf.get(k); g.n++; g.v += b.liquido || 0; });
    const forn = [...gf.entries()].sort((a, b) => b[1].n - a[1].n);
    return bloco("forn", "Fornecedor do boletim não aparece no SAP da obra", "O nome da empresa não aparece em nenhum lançamento do SAP daquela obra. Pode ser outra empresa pagando, nome diferente no SAP ou lançamento em outra obra.",
        forn, ([k, g]) => item(g.b, mi(g.v), g.n + " boletim(ns) sem lançamento do fornecedor"))
      + bloco("hist", "Medição antiga com valor diferente depois", "O “Relatório de medições” de um boletim posterior traz outro valor para uma medição antiga do mesmo contrato (FD redistribuído, correção ou erro de leitura).",
        hist, c => item(S.porId.get(c.boletim_id), (c.diferenca > 0 ? "+" : "") + R$(c.diferenca), "Medição " + c.medicao + ": boletim " + R$(c.valor_boletim) + " · depois " + R$(c.valor_outro)))
      + bloco("falta", "Medição sem boletim encontrado", "A medição aparece no histórico do contrato, mas não achamos o arquivo do boletim dela (pode faltar o arquivo, ou ele está escaneado).",
        falta, c => item(S.porId.get(c.boletim_id), R$(c.valor_outro), "Falta o boletim da medição " + c.medicao))
      + bloco("num", "Número da medição diferente no nome do arquivo", "O nome do arquivo diz uma medição e o boletim, outra. Vale conferir se o arquivo está com o nome certo.",
        numDif, b => item(b, R$(b.liquido), b.obs))
      + bloco("soma", "Excel com soma dos itens diferente do resumo", "Os itens medidos não somam o bruto da folha de resumo do próprio boletim.",
        somaDif, b => item(b, R$(b.bruto), b.obs));
  }

  function telaArquivos() {
    const A = S.bolTodos.filter(noFiltro);
    const pa = new Map(); A.forEach(b => { const a = b.pasta_mes.slice(0, 4); if (!pa.has(a)) pa.set(a, { tot: 0, lidos: 0, dup: 0, esc: 0, outro: 0 }); const g = pa.get(a); g.tot++; if (b.bruto != null) { g.lidos++; if (b.duplicado_de) g.dup++; } else if (/escaneado|não abre|erro ao abrir/i.test(b.obs || "")) g.esc++; else g.outro++; });
    const anos = [...pa.entries()].sort().map(([a, g]) => `<div class="it"><span class="mes"><b style="color:var(--verde);font-size:15px">${a}</b></span><span class="t"><b>${int(g.tot)} arquivos · ${int(g.lidos)} lidos (${pct(g.lidos, g.tot)})</b><span>${int(g.lidos - g.dup)} boletins únicos · ${int(g.dup)} repetidos · ${int(g.esc)} escaneados ou que não abrem · ${int(g.outro)} em outro modelo</span></span><span class="v"><div class="prog" style="width:140px"><i style="width:${100 * g.lidos / g.tot}%"></i></div></span></div>`).join("");
    const nl = A.filter(b => b.bruto == null).sort((a, b) => b.pasta_mes.localeCompare(a.pasta_mes) || a.obra_sigla.localeCompare(b.obra_sigla));
    const lim = S.limite.arq || 40;
    const lista = nl.slice(0, lim).map(b => `<div class="it"><span class="mes">${esc(S.nomeObra(b.obra_sigla))}<br>${mesTxt(b.pasta_mes)}</span><span class="t"><b><a href="${link(b.arquivo)}" target="_blank" rel="noopener" style="color:inherit">${esc(b.arquivo.split(/[\\|]/).pop())}</a></b><span>${esc(b.obs || "não lido")}</span></span><span class="v"><span class="chip neutro">${b.formato.toUpperCase()}</span></span></div>`).join("");
    const semObra = [...new Set(S.bolTodos.filter(b => !S.obraDaSigla(b.obra_sigla)).map(b => b.obra_sigla || "(sem sigla)"))].sort();
    return `<div class="bloco"><h3>O que foi lido da pasta Medições</h3><p class="sub">Cada arquivo de boletim (PDF ou Excel) · ${esc(filtroTxt())}</p><div class="lista">${anos}</div></div>
      ${semObra.length ? `<div class="leitura"><p><b>Pastas com sigla que ainda não está no cadastro único de obras:</b> ${semObra.map(esc).join(", ")}. Aparecem com a sigla da pasta. (Quem liga a sigla à obra é a conversa “Modelo de dados”.)</p></div>` : ""}
      <div class="bloco"><h3>Arquivos que ainda não conseguimos ler <span class="chip neutro">${int(nl.length)}</span></h3><p class="sub">Clique no nome para abrir o arquivo</p><div class="lista">${lista}</div>${nl.length > lim ? `<div class="mais"><button class="bt" data-mais="arq">Mostrar mais</button></div>` : ""}</div>`;
  }

  /* ---------- contrato (gaveta) ---------- */
  function link(arq) { const p = String(arq).split("|")[0].split("\\").map(encodeURIComponent).join("/"); return new URL("../../../../Medições/" + p, location.href).href; }
  async function abrirContrato(k) {
    const c = S.contratos.find(x => x.k === k); if (!c) return;
    if (!S.itens && S.pasta) { try { S.itens = (await lerJson(S.pasta, "medicao_item.json")).v; } catch (e) { S.itens = []; } S.itensDe = new Map(); S.itens.forEach(i => { if (!S.itensDe.has(i.boletim_id)) S.itensDe.set(i.boletim_id, []); S.itensDe.get(i.boletim_id).push(i); }); }
    const liq = c.bms.reduce((s, b) => s + (b.liquido || 0), 0), fd = c.bms.reduce((s, b) => s + (b.fd || 0), 0);
    const outros = new Map(); S.bolTodos.filter(b => b.duplicado_de && S.porId.get(b.duplicado_de) && S.porId.get(b.duplicado_de)._ct === k).forEach(b => { if (!outros.has(b.duplicado_de)) outros.set(b.duplicado_de, []); outros.get(b.duplicado_de).push(b); });
    const bms = [...c.bms].reverse().map(b => {
      const s = S.sit.get(b.id), ds = S.discDe.get(b.id) || [], its = ((S.itensDe && S.itensDe.get(b.id)) || []).filter(i => Math.abs(i.v_mes) > 0.005);
      const copias = (outros.get(b.id) || []).map(o => `<a href="${link(o.arquivo)}" target="_blank" rel="noopener">cópia ${o.formato.toUpperCase()}</a>`).join(" · ");
      return `<div class="bm"><div class="topo"><b>Medição ${b.medicao || "?"}</b><span class="mes">pasta ${mesTxt(b.pasta_mes)}${b.mes_ref ? " · ref. " + mesTxt(b.mes_ref) : ""}</span><span class="esp"></span>${s ? `<span class="chip ${SIT[s].cls}">${SIT[s].nome}</span>` : `<span class="chip neutro">sem conferência</span>`}</div>
        <div class="det">Bruto <span class="vl">${R$(b.bruto)}</span> · FD <span class="vl">${R$(b.fd)}</span> · Líquido <span class="vl" style="color:var(--verde)">${R$(b.liquido)}</span></div>
        ${ds.length > 1 ? `<div class="disc">${ds.map(d => `<span>${esc(d.disciplina)}: <b>${R$(d.liquido)}</b></span>`).join("")}</div>` : ""}
        ${its.length ? `<details class="det"><summary style="cursor:pointer">${its.length} itens medidos</summary>${its.map(i => `<div>${esc(i.item)} — ${Number(i.q_mes).toLocaleString("pt-BR")} ${esc(i.und)} × ${R$(i.preco)} = <b>${R$(i.v_mes)}</b></div>`).join("")}</details>` : ""}
        ${s ? `<div class="det">${esc((S.sitTxt.get(b.id) || "").replace(/^[^:]*:\s*/, ""))}</div>` : ""}
        <div class="det"><a href="${link(b.arquivo)}" target="_blank" rel="noopener">Abrir o boletim (${b.formato.toUpperCase()})</a>${copias ? " · " + copias : ""}${b.obs ? " · " + esc(b.obs) : ""}</div></div>`;
    }).join("");
    $("#gavetaConteudo").innerHTML = `<div class="obra">${esc(S.nomeObra(c.sigla))}</div><h2>${esc(c.contratada || "Contratada não lida")}</h2><div class="mes">${esc(c.objeto || "")}</div>
      <div class="meta"><div><small>Valor do contrato</small><b>${c.valor ? R$(c.valor) : "não lido"}</b></div><div><small>Medido (bruto)</small><b>${R$(c.brutoTotal)}</b>${c.valor ? `<div class="prog"><i style="width:${Math.min(100, 100 * c.brutoTotal / c.valor)}%"></i></div>` : ""}</div>
      <div><small>Líquido pago à contratada</small><b>${R$(liq)}</b></div><div><small>FD (material direto)</small><b>${R$(fd)}</b></div><div><small>LOF</small><b>${esc(c.lof || "—")}</b></div><div><small>Medições lidas</small><b>${c.bms.length}</b></div></div>
      ${bms}`;
    $("#gaveta").hidden = false;
  }

  /* ---------- exportar e e-mail ---------- */
  function exportar() {
    const L = S.bol.filter(noFiltro).sort((a, b) => a.pasta_mes.localeCompare(b.pasta_mes));
    const n = v => v == null ? "" : String(Number(v).toFixed(2)).replace(".", ",");
    const q = v => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
    const cab = ["Obra", "Contratada", "Objeto", "LOF", "Medição", "Mês da pasta", "Mês de referência", "Bruto", "FD", "Líquido", "Valor do contrato", "Conferência com o SAP", "Detalhe da conferência", "Arquivo"];
    const linhas = L.map(b => { const s = S.sit.get(b.id); return [S.nomeObra(b.obra_sigla), b.contratada, b.objeto, b.lof, b.medicao, b.pasta_mes.slice(0, 7), (b.mes_ref || "").slice(0, 7), n(b.bruto), n(b.fd), n(b.liquido), n(b.valor_contrato), s ? SIT[s].nome : "", (S.sitTxt.get(b.id) || "").replace(/^[^:]*:\s*/, ""), b.arquivo].map(q).join(";"); });
    const blob = new Blob(["\ufeff" + cab.map(q).join(";") + "\r\n" + linhas.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "Contratos e Medições - " + filtroTxt().replace(/[·/\\:]/g, "-") + ".csv"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function email() {
    const L = S.bol.filter(noFiltro), c = contagemSit(L), conf = c.ok + c.aprox + c.prev + c.nao;
    const liq = L.reduce((s, b) => s + (b.liquido || 0), 0);
    const corpo = ["Contratos e Medições — " + filtroTxt(), "",
      "Valor líquido medido: " + R$(liq), "Boletins com valor: " + int(L.length), "Contratos: " + int(new Set(L.map(b => b._ct)).size),
      "Conferidos com o SAP: " + int(c.ok + c.aprox) + " de " + int(conf) + " (" + pct(c.ok + c.aprox, conf) + ")", "Não achados no SAP: " + int(c.nao), "",
      "Fonte: boletins da pasta Medições, lidos pela Produção Conectada (página em teste)."].join("\n");
    location.href = "mailto:?subject=" + encodeURIComponent("Contratos e Medições — " + filtroTxt()) + "&body=" + encodeURIComponent(corpo);
  }

  /* ---------- eventos ---------- */
  function ligar() {
    conteudo.querySelectorAll("[data-obra]").forEach(e => e.onclick = () => irObra(e.dataset.obra));
    conteudo.querySelectorAll("[data-ct]").forEach(e => e.onclick = ev => { if (ev.target.closest("a")) return; if (e.dataset.ct) abrirContrato(e.dataset.ct); });
    conteudo.querySelectorAll("[data-mais]").forEach(e => e.onclick = () => { const k = e.dataset.mais; S.limite[k] = (S.limite[k] || (k === "contratos" ? 60 : k === "arq" ? 40 : 12)) + (k === "contratos" ? 60 : 40); desenhar(); });
    const bu = $("#busca"); if (bu) bu.oninput = () => { S.busca = bu.value; const p = bu.selectionStart; desenhar(); const n = $("#busca"); n.focus(); n.setSelectionRange(p, p); };
  }
  document.querySelectorAll("#abas button").forEach(b => b.onclick = () => { S.aba = b.dataset.aba; desenhar(); window.scrollTo(0, 0); });
  $("#btnInicio").onclick = () => { S.aba = "resumo"; desenhar(); };
  $("#btnExportar").onclick = () => S.bol && exportar();
  $("#btnEmail").onclick = () => S.bol && email();
  $("#btnAjuda").onclick = () => $("#dlgAjuda").showModal();
  $("#gaveta").addEventListener("click", e => { if (e.target.closest("[data-fechar]")) $("#gaveta").hidden = true; });
  document.addEventListener("keydown", e => { if (e.key === "Escape") $("#gaveta").hidden = true; });
  // dica das colunas do gráfico
  const dica = document.createElement("div"); dica.className = "dica"; dica.hidden = true; document.body.appendChild(dica);
  document.addEventListener("mousemove", e => { const t = e.target.closest("[data-dica]"); if (!t) { dica.hidden = true; return; } dica.textContent = t.dataset.dica; dica.hidden = false; dica.style.left = Math.min(e.clientX + 12, innerWidth - 290) + "px"; dica.style.top = (e.clientY + 14) + "px"; });

  iniciar();
})();
