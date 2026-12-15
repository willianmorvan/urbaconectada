/* =====================================================================
   ACESSO ÀS PASTAS — uma conexão só para toda a Produção Conectada (11/11/2026)
   A pessoa conecta UMA VEZ a pasta da equipe (no computador do Felipe: "Planejamento e controle - Planejamento e Controle - Urba";
   em outro computador o nome pode mudar — desde 13/11/2026 a pasta é reconhecida pelo que tem DENTRO, não pelo nome).
   Cada página acha a parte dela lá dentro, sem pedir pasta por pasta.
   - Guardada no navegador (IndexedDB "urbaConectadaPastas"), que é o mesmo para todas as páginas da Produção Conectada.
   - Quando o Edge é fechado e aberto de novo, ele pede 1 clique em "Permitir" (regra do Edge, até ir para o Azure).
   - OS CAMINHOS FICAM ESCRITOS SÓ AQUI (tela inicial, páginas e texto de instruções usam esta lista).
   Nada roda sozinho conferindo pasta: só lê quando a página abre ou quando a pessoa clica.
   Objeto: window.UCPastas. Não renomear o arquivo nem o objeto (as páginas dependem deles).
   ===================================================================== */
(function(){
  const P = window.UCPastas = {};
  const EQUIPE = P.EQUIPE = "Planejamento e controle - Planejamento e Controle - Urba";
  const PROJ = "00 - Projeto Urba Conectada", BD = [PROJ, "Banco de dados"];
  const PROJ_ANTIGO = "00 - Projeto Urba Conectada";   // nome da pasta até 25/11/2026: continua aceito (a pasta também é reconhecida pelo que tem dentro)

  /* ---------- caminhos dentro da pasta da equipe ---------- */
  P.CAMINHOS = {
    equipe:            [],
    bancoDeDados:      BD,
    apuracaoCategorias: [...BD, "Planejamento e Controle", "Apuração de Custos", "Categorias"],
    apuracaoExtracoes:  [...BD, "Planejamento e Controle", "Apuração de Custos", "Extrações"],
    apuracaoApuracoes:  [...BD, "Planejamento e Controle", "Apuração de Custos", "Apuracoes"],
    gerenciais:         [...BD, "Planejamento e Controle", "Gerencial", "Gerenciais"],
    rateio:             [...BD, "Planejamento e Controle", "Rateio Backoffice"],
    cronograma:         [...BD, "Cronograma"],
    simulador:          [...BD, "Orçamentos", "Simulador"],
    analiseProjeto:     [...BD, "Projetos Complementares", "Análise de Projeto"],
    gestaoAmbiental:    [...BD, "Meio Ambiente", "Gestão Ambiental"],   // Meio Ambiente › Gestão Ambiental (12/11/2026)
    relatorioFotografico: [...BD, "Produção", "Relatório Fotográfico"],  // Planejamento e Controle › Comercial (16/11/2026); os fluxos do Power Automate leem daqui: não mudar
    contratosMedicoes:  [...BD, "Planejamento e Controle", "Contratos e Medições"],   // base dos boletins de medição (19/11/2026)
    comum:              [...BD, "_Comum"],
    cji3:               ["03 Custos CJI3 ME2L"],
    medicoes:           ["Medições"],
    dashGerenciais:     ["Dashboard Gestão de Obras", "Gerenciais"],
    dashCurva:          ["Dashboard Gestão de Obras", "Curva das Obras"]
  };

  /* ---------- o que vem junto com a pasta da equipe (para a tela) ---------- */
  P.DENTRO = [
    { nome: "Banco de dados", cam: "bancoDeDados", usa: "todas as páginas" },
    { nome: "Gerenciais", cam: "dashGerenciais", usa: "Painel (Base do Dashboard)" },
    { nome: "Curva das Obras", cam: "dashCurva", usa: "Painel (Base do Dashboard)" },
    { nome: "Planilhas CJI3", cam: "cji3", usa: "Apuração e Carga inicial" },
    { nome: "Boletins de medição", cam: "medicoes", usa: "Contratos e Medições (a base é montada a partir desta pasta)" }
  ];
  /* ---------- pastas que ficam FORA da pasta da equipe (cada página pede na primeira vez) ---------- */
  P.FORA = [
    { nome: "Onde salvar a base do Power BI", usa: "Painel", opcional: false,
      caminho: ["MRV", "Pública", "Planejamento e Controle"], faz: "Grava a BaseDashboard_v2.xlsx, que o Power BI lê (antes guarda uma cópia da anterior)." },
    { nome: "Painel de Orçamentos", usa: "Simulador de Orçamentos", opcional: true,
      caminho: ["MRV", "Pública", "Orçamentos Urba", "Painel de Orçamentos"], faz: "Só lê os orçamentos em Excel (LandBank e Prospecção) para importar." },
    { nome: "Base de conhecimento", usa: "Painel", opcional: true,
      caminho: ["OneDrive - MRV", "Shortcuts", "BASE DE CONHECIMENTO DE OBRA - Geral"], faz: "Só lê as lições aprendidas. Sem ela, o Painel usa a última versão lida." },
    { nome: "Calculadoras e Reclassificações", usa: "Rateio (carga inicial, uma vez só)", opcional: true,
      caminho: ["MRV", "Pública", "Planejamento e Controle", "Calculadora Backoffice"], extra: "e Área de Trabalho › Reclassificação › 2026", faz: "Só na carga inicial do Rateio. Depois não é mais usada." }
  ];
  P.CAMINHO_EQUIPE = ["Explorador de Arquivos", "MRV (ícone de prédio)", EQUIPE];

  /* ---------- PASTA UNIVERSAL (13/11/2026) ----------
     O nome da pasta da equipe muda de computador para computador (o OneDrive/SharePoint sincroniza com outro nome).
     Por isso a ferramenta reconhece a pasta pelo que existe DENTRO dela, não pelo nome.
     EQUIPE acima é só o nome no computador do Felipe (usado como exemplo nos textos). */
  P.MARCAS = [
    { nome: PROJ + " › Banco de dados", obrigatoria: true },
    { nome: "03 Custos CJI3 ME2L" }, { nome: "Medições" }, { nome: "Dashboard Gestão de Obras" }
  ];
  // o que as pastas de FORA têm dentro (para reconhecer qualquer que seja o nome)
  const MARCAS_FORA = [
    { id: "powerbi", marcas: ["BaseDashboard_v2.xlsx", "Calculadora Backoffice", "Cronograma Obras"], mostra: "BaseDashboard_v2.xlsx ou a pasta Calculadora Backoffice" },
    { id: "orcamentos", marcas: ["Orçamentos LandBank", "Orçamentos Prospecção"], mostra: "as pastas Orçamentos LandBank e Orçamentos Prospecção" },
    { id: "conhecimento", marcas: ["Base_Conhecimento_Obra.xlsx"], mostra: "o arquivo Base_Conhecimento_Obra.xlsx" },
    { id: "calculadoras", marcas: [/calculadora de rateio backoffice/], mostra: "arquivos “Calculadora de rateio backoffice …”" }
  ];
  P.FORA.forEach((f, i) => Object.assign(f, MARCAS_FORA[i]));

  const norm = s => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  async function itens(h, max){ const l = []; try { for await (const e of h.values()) { l.push(e); if (max && l.length >= max) break; } } catch (e) {} return l; }
  // acha a subpasta pelo nome exato; se não achar, aceita diferença de acento, maiúscula ou espaço
  async function filho(h, nome){
    try { return await h.getDirectoryHandle(nome); } catch (e) {}
    const alvo = norm(nome);
    for (const e of await itens(h)) if (e.kind === "directory" && norm(e.name) === alvo) return e;
    throw new Error("falta " + nome);
  }
  const tem = async (h, nome) => { try { await filho(h, nome); return true; } catch (e) { return false; } };
  // "Banco de dados" de verdade: tem dentro pelo menos uma das áreas conhecidas
  const ehBanco = async h => (await tem(h, "Planejamento e Controle")) || (await tem(h, "Cronograma")) || (await tem(h, "_Comum")) || (await tem(h, "Orçamentos"));
  const ehProjeto = async h => { try { return await ehBanco(await filho(h, "Banco de dados")); } catch (e) { return false; } };
  // a pasta do projeto dentro da pasta da equipe: primeiro pelo nome, senão a subpasta que tem "Banco de dados"
  async function acharProjeto(h){
    for (const n of [PROJ, PROJ_ANTIGO]) { try { const p = await filho(h, n); if (await ehProjeto(p)) return p; } catch (e) {} }
    for (const e of await itens(h, 400)) if (e.kind === "directory" && await ehProjeto(e)) return e;
    return null;
  }
  // confere uma pasta: { proj, achou:[...], faltam:[...] } — proj = null quando não é a pasta da equipe
  async function reconhecer(h){
    const proj = await acharProjeto(h), achou = [], faltam = [];
    for (const m of P.MARCAS) {
      const ok = m.obrigatoria ? !!proj : await tem(h, m.nome);
      (ok ? achou : faltam).push(m.nome);
    }
    return { proj, achou, faltam };
  }
  P.ultimoAviso = "";

  /* ---------- guardar no navegador ---------- */
  let banco = null;
  const abrir = () => banco || (banco = new Promise((ok, erro) => {
    const r = indexedDB.open("urbaConectadaPastas", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("pastas");
    r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error);
  }));
  async function ler(k){ k = k || "equipe"; try { const db = await abrir(); return await new Promise(ok => { const g = db.transaction("pastas").objectStore("pastas").get(k); g.onsuccess = () => ok(g.result || null); g.onerror = () => ok(null); }); } catch (e) { return null; } }
  async function gravar(h, k){ k = k || "equipe"; const db = await abrir(); await new Promise((ok, erro) => { const t = db.transaction("pastas", "readwrite"); t.objectStore("pastas").put(h, k); t.oncomplete = ok; t.onerror = () => erro(t.error); }); }

  /* LIMITE DE TEMPO (23/11/2026): no Edge 158 a tela ficava parada em "Conferindo…" (no Chrome funcionava).
     O Edge às vezes não responde ao ler a memória do navegador ou ao perguntar se a pasta está liberada.
     Agora a página espera no máximo alguns segundos e segue: mostra o botão de Conectar/Permitir em vez de travar.
     P.travou fica com o texto do que o Edge não respondeu (a tela inicial mostra). */
  const LIMITE = 4000, TRAVOU = {};
  const limite = (p, ms) => Promise.race([p, new Promise(ok => setTimeout(() => ok(TRAVOU), ms || LIMITE))]);
  P.travou = "";

  /* AVISO DE PASTA LIBERADA (24/11/2026): quando a pasta é liberada num ponto da página (tela de entrada, faixa, quadro Pastas),
     as outras partes se atualizam sozinhas. Antes, o quadro Pastas da tela inicial continuava "falta Permitir" e a pessoa
     precisava atualizar a página. Quem quiser ouvir: window.addEventListener("ucpastas", fn). */
  P.avisar = () => { try { window.dispatchEvent(new Event("ucpastas")); } catch (e) {} };

  P.temNavegador = !!window.showDirectoryPicker;
  let H = null, lida = false;
  async function handle(){
    if (!lida) {
      const lendo = ler();
      const r = await limite(lendo);
      lida = true;
      if (r === TRAVOU) { P.travou = "O Edge não respondeu ao ler a pasta guardada."; lendo.then(h => { if (h && !H) { H = h; P.travou = ""; P.avisar(); } }); }
      else H = r;
    }
    return H;
  }

  /* situação: "ok" (liberada) · "pedir" (guardada, falta 1 clique) · "nada" (nunca conectada) · "semNavegador" */
  P.situacao = async () => {
    if (!P.temNavegador) return "semNavegador";
    const h = await handle(); if (!h) return "nada";
    try {
      const r = await limite(h.queryPermission({ mode: "readwrite" }));
      if (r === TRAVOU) { P.travou = "O Edge não respondeu se a pasta está liberada."; return "pedir"; }
      return r === "granted" ? "ok" : "pedir";
    } catch (e) { return "pedir"; }
  };
  P.nomeGuardado = async () => { const h = await handle(); return h ? h.name : ""; };

  /* Permitir: só funciona dentro de um clique da pessoa.
     24/11/2026: o Edge às vezes recusa SOZINHO, sem mostrar a janela (depois de o pedido ser fechado algumas vezes,
     ou quando a pasta guardada ficou velha). Por isso as telas mostram também "Escolher a pasta de novo" (P.conectar),
     que abre a janela do Windows e libera na hora. P.motivoPermitir guarda o que o Edge respondeu. */
  P.motivoPermitir = "";
  /* PERMITIR GERAL LIBERA TUDO (10/12/2026, pedido do Felipe): se a pessoa também conectou a "Pasta Pública" e/ou a
     "Base de conhecimento" (P.EXTRAS), o mesmo clique em Permitir pede a liberação delas. Quem não conectou, nada muda.
     Os pedidos são feitos todos juntos, logo no clique (o Edge só aceita pedido de permissão perto do clique da pessoa);
     ele mostra as janelas uma depois da outra. A resposta da pasta da equipe é a que vale para o retorno. */
  async function extrasParaPedir(){
    const l = [];
    for (const k of Object.keys(EX)) {
      try {
        const hx = await handleX(k); if (!hx) continue;
        if ((await limite(hx.queryPermission({ mode: EX[k].modo }), 1500)) !== "granted") l.push([k, hx]);
      } catch (e) {}
    }
    return l;
  }
  P.permitir = async () => {
    P.motivoPermitir = "";
    const h = await handle(); if (!h) return "nada";
    const extras = await extrasParaPedir().catch(() => []);
    try {
      const pedido = h.requestPermission({ mode: "readwrite" });
      // as extras são pedidas no mesmo instante; erro ou recusa delas não atrapalha a pasta da equipe
      const pedidosX = extras.map(([k, hx]) => { try { return Promise.resolve(hx.requestPermission({ mode: EX[k].modo })).then(r => { if (r === "granted") { cacheX.clear(); P.avisar(); } }, () => {}); } catch (e) { return null; } });
      const r = await limite(pedido, 20000);   // 20 s: dá tempo de a pessoa clicar na janela do Edge
      // espera as janelas das extras (várias telas recarregam a página logo depois do Permitir, o que fecharia essas janelas)
      if (pedidosX.length) await limite(Promise.all(pedidosX), 30000);
      if (r === TRAVOU) { P.motivoPermitir = "O Edge não mostrou a janela de permissão."; return "pedir"; }
      /* 29/11/2026: testado no Edge 158: a janela tem 2 botões e o PRETO (o que já vem marcado) é "Não Permitir"; o "Permitir" é o BRANCO.
         Quem clica no preto, aperta Enter ou clica fora recebe "prompt" de volta (não "denied"). Antes o texto dizia
         "recusou sem mostrar a janela", o que confundia: a janela tinha aparecido. */
      if (r === "prompt") P.motivoPermitir = "A janela do Edge fechou sem liberar. Clique em Permitir novamente e, na janela, escolha o botão BRANCO “Permitir” (o botão preto é “Não Permitir”).";
      else if (r !== "granted") P.motivoPermitir = "O Edge bloqueou a pasta (resposta: " + r + "). Clique em “Escolher a pasta novamente” e escolha a pasta da equipe.";
      else { P.travou = ""; P.avisar(); }
      return r === "granted" ? "ok" : "pedir";
    } catch (e) { P.motivoPermitir = "O Edge não aceitou a pasta guardada (" + (e.name || e.message) + ")."; return "pedir"; }
  };

  /* Conectar: abre a janela do Windows e confere se é a pasta da equipe. Devolve "" (deu certo) ou o texto do problema. */
  P.conectar = async () => {
    let h;
    try { h = await window.showDirectoryPicker({ id: "urbaPastaEquipe", mode: "readwrite" }); }
    catch (e) { return e.name === "AbortError" ? "cancelou" : "Não consegui abrir a pasta: " + e.message; }
    const r = await conferir(h); if (r.erro) return r.erro;
    H = r.pasta; lida = true; cache.clear(); projH = null; P.travou = "";
    // grava para as próximas vezes; se o Edge não responder, a pasta vale pelo menos até fechar a página
    if ((await limite(gravar(r.pasta).catch(() => TRAVOU))) === TRAVOU) P.travou = "Conectada, mas o Edge não guardou a pasta: ao abrir novamente, ele pode pedir para conectar outra vez.";
    P.ultimoAviso = r.aviso;
    P.avisar();
    return "";
  };
  const LISTA_MARCAS = () => P.MARCAS.map(m => "“" + m.nome + "”").join(", ");
  // devolve { pasta, aviso, erro }: reconhece pelo conteúdo, qualquer que seja o nome da pasta
  async function conferir(h){
    const falta = r => r.faltam.length ? "Conectada, mas não encontrei dentro dela: " + r.faltam.join(", ") + ". As páginas que usam essas pastas vão avisar." : "";
    let r = await reconhecer(h);
    if (r.proj) return { pasta: h, aviso: falta(r), erro: "" };
    // escolheu a própria pasta do projeto (comum quando só ela é compartilhada, com qualquer nome): vale. (13/11/2026)
    // As pastas de fora dela (CJI3, Medições, Dashboard) só fazem falta nas páginas que precisam delas — cada página avisa.
    if (await ehProjeto(h)) return { pasta: h, aviso: "Conectada à pasta do projeto “" + h.name + "”. As páginas que usam " + P.MARCAS.filter(m => !m.obrigatoria).map(m => m.nome).join(", ") + " vão avisar se precisarem delas.", erro: "" };
    // escolheu uma pasta de DENTRO do projeto? (não dá para subir sozinho: o Edge não deixa)
    const dentro = (await ehBanco(h)) || P.MARCAS.some(m => norm(m.nome) === norm(h.name)) || norm(h.name) === norm(PROJ) || norm(h.name) === norm(PROJ_ANTIGO);
    if (dentro) return { erro: "Você escolheu a pasta “" + h.name + "”, que fica DENTRO da pasta certa. Clique novamente e escolha a pasta de cima: a pasta do projeto (a que tem “Banco de dados” dentro) ou a pasta da equipe inteira." };
    // escolheu a pasta de cima (ex.: "MRV" ou "OneDrive - MRV")? procura a pasta da equipe um nível abaixo
    // (26/11/2026) raiz do OneDrive: pode ter muitas pastas; olha primeiro as que parecem do projeto
    const filhas = (await itens(h, 3000)).filter(e => e.kind === "directory");
    const prio = e => /planejamento|projeto|urba|produ[cç]ao|conectada/.test(norm(e.name)) ? 0 : 1;
    filhas.sort((a, b) => prio(a) - prio(b));
    for (const e of filhas) {
      r = await reconhecer(e);
      if (r.proj) return { pasta: e, aviso: "Você escolheu “" + h.name + "”; usei a pasta da equipe que está dentro dela: “" + e.name + "”. " + falta(r), erro: "" };
    }
    return { erro: "Você escolheu a pasta “" + h.name + "”, mas ela não parece a pasta certa. Escolha a pasta do projeto (“" + PROJ + "” ou o nome que ela tiver no seu computador: é a que tem “Banco de dados” dentro) ou a pasta da equipe inteira (a que tem dentro " + LISTA_MARCAS() + ")." };
  }
  // caminho → pasta. O 1º nome "00 - Projeto Urba Conectada" vale para a pasta do projeto, mesmo que tenha outro nome nesta máquina.
  let projH = null;
  async function subpasta(h, nomes){
    let i = 0;
    if (nomes[0] === PROJ || nomes[0] === PROJ_ANTIGO) {
      if (!projH || h !== H) { const p = (await ehProjeto(h)) ? h : await acharProjeto(h); if (!p) throw new Error("falta " + PROJ); if (h === H) projH = p; h = p; } else h = projH;
      i = 1;
    }
    for (; i < nomes.length; i++) h = await filho(h, nomes[i]);
    return h;
  }

  /* o que tem e o que falta dentro da pasta da equipe (para a tela): [{ nome, cam, usa, achou, onde }] */
  P.verificar = async () => {
    if ((await P.situacao()) !== "ok") return null;
    return Promise.all(P.DENTRO.map(async d => ({ ...d, achou: !!(await P.pasta(d.cam)), onde: P.CAMINHOS[d.cam].join(" › ") })));
  };
  /* texto simples do que está faltando para uma página: UCPastas.faltando(["gerenciais","cji3"]) → "" ou "Não achei: …" */
  P.faltando = async chaves => {
    if ((await P.situacao()) !== "ok") return "A pasta da equipe ainda não está conectada (ou falta 1 clique em Permitir).";
    const f = [];
    for (const c of chaves) if (!(await P.pasta(c))) f.push((P.CAMINHOS[c] || [c]).join(" › "));
    return f.length ? "Não encontrei dentro da pasta da equipe: " + f.join("; ") + "." : "";
  };

  /* pastas de FORA: reconhece pelo conteúdo. UCPastas.conferirFora("powerbi", pastaEscolhida) → { pasta, aviso, erro }
     ids: powerbi, orcamentos, conhecimento, calculadoras. Se a pessoa escolheu a pasta de cima, procura um nível abaixo. */
  P.conferirFora = async (id, h) => {
    const f = P.FORA.find(x => x.id === id); if (!f || !h) return { pasta: h || null, aviso: "", erro: h ? "" : "Nenhuma pasta escolhida." };
    const marca = async p => { const nomes = (await itens(p, 2000)).map(e => norm(e.name)); return f.marcas.some(m => m instanceof RegExp ? nomes.some(n => m.test(n)) : nomes.includes(norm(m))); };
    if (await marca(h)) return { pasta: h, aviso: "", erro: "" };
    for (const e of await itens(h, 400)) if (e.kind === "directory" && await marca(e))
      return { pasta: e, aviso: "Você escolheu “" + h.name + "”; usei “" + e.name + "”, que está dentro dela.", erro: "" };
    return { pasta: null, aviso: "", erro: "A pasta “" + h.name + "” não parece ser “" + f.nome + "”. Procuro uma pasta que tenha " + f.mostra + " (no computador do Felipe: " + f.caminho.join(" › ") + ")." };
  };

  /* a parte de cada página: UCPastas.pasta("gerenciais") → pasta pronta para usar, ou null (não conectada / falta Permitir / não existe) */
  const cache = new Map();
  P.pasta = async chave => {
    const cam = Array.isArray(chave) ? chave : P.CAMINHOS[chave]; if (!cam) return null;
    const k = cam.join("/"); if (cache.has(k)) return cache.get(k);
    if ((await P.situacao()) !== "ok") return null;
    const pr = subpasta(H, cam).catch(() => null);
    cache.set(k, pr); const r = await pr; if (!r) cache.delete(k); return r;
  };

  /* Para as páginas: completa as pastas que não estão liberadas com a parte certa da pasta da equipe.
     pastas = { chaveDaPagina: handle }, estado = { chaveDaPagina: "ok"|... }, mapa = { chaveDaPagina: "gerenciais" }
     Devolve a lista das chaves que vieram da pasta da equipe. */
  P.completar = async (pastas, estado, mapa) => {
    const usadas = [];
    await Promise.all(Object.keys(mapa).map(async q => {
      if (estado && estado[q] === "ok") return;
      const h = await P.pasta(mapa[q]);
      if (h) { pastas[q] = h; if (estado) estado[q] = "ok"; usadas.push(q); }
    }));
    return usadas;
  };

  /* ---------- aviso nas páginas (só aparece quando falta algo) ---------- */
  /* fixa embaixo da tela: aparece em qualquer página e em qualquer tela dela (algumas escondem o topo na tela de conexão) */
  const CSS = `.ucp-faixa{position:fixed;left:16px;right:16px;bottom:16px;z-index:9999;max-width:980px;margin:0 auto;display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;padding:12px 18px;background:#fff7ec;border:1px solid #f3d3a8;border-left:6px solid #F39530;border-radius:12px;box-shadow:0 6px 24px rgba(25,80,66,.22);font:14px/1.4 "Segoe UI",system-ui,sans-serif;color:#1d2a26}
  .ucp-faixa .ucp-x{background:transparent;color:#6b6b6b;padding:4px 8px;font-size:18px;line-height:1}
  .ucp-faixa b,.ucp-bloco b{color:#195042}.ucp-faixa .ucp-esp,.ucp-bloco .ucp-esp{flex:1}
  .ucp-faixa button,.ucp-bloco button{font:inherit;font-weight:600;border:0;border-radius:8px;padding:7px 14px;cursor:pointer;background:#195042;color:#fff;margin:0}
  .ucp-faixa button.ucp-sec,.ucp-bloco button.ucp-sec{background:#E5D9CF;color:#1d2a26}.ucp-faixa a,.ucp-bloco a{color:#2F6E5A;font-weight:600}
  .ucp-faixa .ucp-erro,.ucp-bloco .ucp-erro{flex-basis:100%;color:#8e2a1f}.ucp-bloco button:disabled{opacity:.6;cursor:wait}
  .ucp-bloco{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;margin:14px 0;padding:12px 16px;background:#fff7ec;border:1px solid #f3d3a8;border-left:6px solid #F39530;border-radius:10px;font:14px/1.45 "Segoe UI",system-ui,sans-serif;color:#1d2a26;text-align:left}
  .ucp-bloco.ucp-ok{background:#eef6f2;border-color:#cfe5da;border-left-color:#2F6E5A}.ucp-bloco>span:first-child{flex:1 1 320px}`;
  function estilo(){ if (document.getElementById("ucpEstilo")) return; const s = document.createElement("style"); s.id = "ucpEstilo"; s.textContent = CSS; document.head.appendChild(s); }
  // endereço da tela inicial, a partir de onde este arquivo está (…/Planejamento e Controle/js/acesso-pastas.js)
  /* PASSO A PASSO COM IMAGENS (25/11/2026) — usado na tela inicial e na tela de entrada.
     UCPastas.tutorial(aberto) devolve o HTML (um <details>). As imagens ficam em Planejamento e Controle/assets/tutorial/passo-N-*.svg;
     para usar prints reais, troque pelo mesmo nome com .png e ajuste a lista abaixo. */
  P.PASSOS = [
    { img: "passo-1-onedrive.svg", t: "Receba a pasta no seu OneDrive", d: "No convite que chegou por e-mail (ou no SharePoint), clique em <b>Adicionar atalho ao OneDrive</b>. Espere a pasta aparecer no Explorador de Arquivos." },
    { img: "passo-2-conectar.svg", t: "Abra no Edge e clique em Conectar", d: "Abra a Produção Conectada no <b>Microsoft Edge</b> e clique em <b>Conectar a pasta da equipe</b>." },
    { img: "passo-3-escolher.svg", t: "Escolha a pasta compartilhada", d: "Na janela do Windows, abra o seu OneDrive e clique <b>uma vez</b> na pasta compartilhada que você recebeu (a que tem <b>Banco de dados</b> dentro; ex.: <b>00 - Projeto Urba Conectada</b>) e depois em <b>Selecionar pasta</b>. <b>Não escolha a raiz do OneDrive</b>: o Edge bloqueia." },
    { img: "passo-4-permitir.svg", t: "Clique em Exibir arquivos / Permitir", d: "O Edge pergunta se pode editar os arquivos. Clique no botão <b>branco “Permitir”</b>. <b>Cuidado:</b> o botão <b>preto</b> (o que já vem marcado) é <b>“Não Permitir”</b>. Feito isso, todas as páginas a que você tem acesso já abrem." }
  ];
  P.tutorial = aberto => {
    const s = document.querySelector('script[src*="acesso-pastas.js"]');
    const base = s ? s.src.replace(/js\/acesso-pastas\.js.*$/, "assets/tutorial/") : "";
    if (!document.getElementById("ucpTutEstilo")) {
      const st = document.createElement("style"); st.id = "ucpTutEstilo";
      st.textContent = ".ucp-tut{margin:18px 0 16px;background:#fff;border:1px solid #EFE7DE;border-left:7px solid #F39530;border-radius:14px;padding:14px 18px;font-family:inherit;color:#24352F}" +
        ".ucp-tut>summary{cursor:pointer;font-weight:700;font-size:16px;color:#195042}" +
        ".ucp-tut .tp{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;margin-top:12px}" +
        ".ucp-tut .tp>div{background:#FAF7F3;border:1px solid #EFE7DE;border-radius:10px;overflow:hidden}" +
        ".ucp-tut .tp img{display:block;width:100%;height:auto;background:#F3ECE4}" +
        ".ucp-tut .tp h4{margin:10px 12px 4px;font-size:14.5px;color:#195042}.ucp-tut .tp h4 i{font-style:normal;background:#195042;color:#fff;border-radius:100px;padding:1px 8px;margin-right:6px;font-size:12px}" +
        ".ucp-tut .tp p{margin:0 12px 12px;font-size:13px;line-height:1.5;color:#4a5a53}" +
        ".ucp-tut .nota{margin:12px 0 0;font-size:12.5px;color:#6B7A73}";
      document.head.appendChild(st);
    }
    return '<details class="ucp-tut"' + (aberto ? " open" : "") + '><summary>Como conectar as pastas — passo a passo (leva 1 minuto)</summary><div class="tp">' +
      P.PASSOS.map((p, i) => '<div><img src="' + base + p.img + '" alt="Passo ' + (i + 1) + ': ' + p.t.replace(/"/g, "") + '" loading="lazy"><h4><i>' + (i + 1) + '</i>' + p.t + '</h4><p>' + p.d + '</p></div>').join("") +
      '</div><p class="nota">Você só faz isso <b>uma vez</b> por computador. Se o Edge for fechado e aberto novamente, ele pede só 1 clique em <b>Permitir</b>. O que você vê dentro da ferramenta depende do acesso que o Felipe liberou para você.</p></details>';
  };
  P.caminhoTelaInicial = () => { const s = document.querySelector('script[src*="acesso-pastas.js"]'); if (!s) return ""; const u = s.src.replace(/Planejamento(%20| )e(%20| )Controle\/js\/acesso-pastas\.js.*$/, ""); return u === s.src ? "" : u + "Produ%C3%A7%C3%A3o%20Conectada.html#pastas"; };

  /* UCPastas.faixa(): mostra o aviso fixo embaixo da tela quando a pasta da equipe não está liberada.
     Ao Permitir ou Conectar, a página é aberta de novo (assim cada página segue sozinha, já com tudo liberado). */
  const blocoNaTela = () => [...document.querySelectorAll(".ucp-bloco")].some(b => b.offsetParent);
  P.faixa = async () => {
    const s = await P.situacao();
    if (s === "ok" || s === "semNavegador") return s;
    if (blocoNaTela() || document.getElementById("ucpFaixa")) return s;   // a tela de conexão da página já mostra o bloco (25/11/2026)
    estilo();
    const d = document.createElement("div"); d.className = "ucp-faixa"; d.id = "ucpFaixa";
    const ini = P.caminhoTelaInicial();
    d.innerHTML = s === "pedir"
      ? `<span>🔒 <b>Pasta da equipe</b> conectada · o Edge pede <b>1 clique</b> para liberar (vale para todas as páginas). Na janela do Edge, escolha o botão <b>branco “Permitir”</b> (o preto é “Não Permitir”).</span><span class="ucp-esp"></span><button type="button" id="ucpPermitir">Permitir</button><button type="button" class="ucp-sec" id="ucpConectar" title="Use se a janela do Edge não aparecer">Escolher a pasta novamente</button>`
      : `<span>📁 Conecte <b>uma vez</b> a pasta da equipe e todas as páginas passam a encontrar as pastas automaticamente.</span><span class="ucp-esp"></span>${ini ? `<a href="${ini}">Ver o passo a passo</a>` : ""}<button type="button" id="ucpConectar">Conectar a pasta da equipe</button>`;
    d.insertAdjacentHTML("beforeend", '<button type="button" class="ucp-x" title="Fechar este aviso">×</button>');
    d.querySelector(".ucp-x").onclick = () => d.remove();
    document.body.appendChild(d);
    // liberada em outro ponto da página (ex.: tela de entrada): o aviso some sozinho
    window.addEventListener("ucpastas", async () => { if ((await P.situacao()) === "ok") d.remove(); });
    const erro = t => { let e = d.querySelector(".ucp-erro"); if (!e) { e = document.createElement("span"); e.className = "ucp-erro"; d.appendChild(e); } e.textContent = t; };
    const b1 = d.querySelector("#ucpPermitir"), b2 = d.querySelector("#ucpConectar");
    if (b1) b1.onclick = async () => { if ((await P.permitir()) === "ok") location.reload(); else erro((P.motivoPermitir ? P.motivoPermitir + " " : "O Edge não liberou. ") + "Clique em “Escolher a pasta novamente” e escolha a pasta da equipe: a liberação é imediata."); };
    if (b2) b2.onclick = async () => { const r = await P.conectar(); if (!r) location.reload(); else if (r !== "cancelou") erro(r); };
    return s;
  };

  /* ---------- BLOCO "PASTA DA EQUIPE" nas telas de conexão das páginas (25/11/2026) ----------
     Problema: cada página ainda tinha a tela antiga "conectar pasta" (escolher pasta por pasta). Ao reabrir o Edge
     (pasta da equipe guardada, falta Permitir), a página caía nessa tela e parecia pedir para conectar tudo de novo.
     Agora as linhas das pastas que ficam DENTRO da pasta da equipe somem e, no lugar delas, aparece este bloco
     (Permitir / Conectar a pasta da equipe). As linhas antigas só voltam se a pasta da equipe estiver liberada
     e mesmo assim faltar a parte desta página (ex.: conectou só a pasta do projeto e a página usa o Dashboard).
     UCPastas.bloco({ antes: elemento, esconder: [elementos], chaves: ["cronograma"], usa: "texto" })
     Devolve "ok" · "falta" · "pedir" · "nada" · "semNavegador". Depois de liberar, a página é aberta de novo. */
  const escH = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  P.bloco = async o => {
    if (!o || !o.antes || !o.antes.parentNode || !P.temNavegador) return P.temNavegador ? "" : "semNavegador";
    estilo();
    const pai = o.antes.parentNode;
    let d = [...pai.children].find(e => e.classList.contains("ucp-bloco"));
    if (!d) { d = document.createElement("div"); d.className = "ucp-bloco"; pai.insertBefore(d, o.antes); }
    const esconder = (o.esconder || []).filter(Boolean);
    esconder.forEach(e => { e.style.display = "none"; });
    const s = await P.situacao();
    const falta = s === "ok" ? await P.faltando(o.chaves || []) : "";
    if (falta) esconder.forEach(e => { e.style.display = ""; });   // sem a parte desta página na pasta da equipe: volta o jeito antigo
    const ini = P.caminhoTelaInicial(), usa = o.usa ? " (daqui vem: " + escH(o.usa) + ")" : "";
    const fim = s === "ok" && !falta ? "ok" : falta ? "falta" : s;
    d.className = "ucp-bloco" + (fim === "ok" ? " ucp-ok" : "");
    d.innerHTML = fim === "ok" ? `<span>✓ <b>Pasta da equipe liberada.</b> Esta página encontra as pastas automaticamente${usa}.</span>`
      : fim === "falta" ? `<span>⚠ <b>Pasta da equipe liberada</b>, mas falta uma parte. ${escH(falta)} Escolha a pasta da equipe inteira ou use as linhas abaixo.</span><button type="button" class="ucp-sec" data-ucp="conectar">Escolher a pasta novamente</button>`
      : s === "pedir" ? `<span>🔒 <b>Não precisa escolher pasta aqui.</b> A pasta da equipe já está conectada${usa}. O Edge só pede <b>1 clique</b> para liberar: na janela dele, escolha o botão <b>branco “Permitir”</b> (o preto é “Não Permitir”).</span><button type="button" data-ucp="permitir">Permitir</button><button type="button" class="ucp-sec" data-ucp="conectar" title="Use se a janela do Edge não aparecer">Escolher a pasta novamente</button>`
      : `<span>📁 <b>Não precisa escolher pasta por pasta.</b> Conecte <b>uma vez</b> a pasta da equipe${usa} e todas as páginas passam a encontrar as pastas automaticamente.</span>${ini ? `<a href="${ini}">Ver o passo a passo</a>` : ""}<button type="button" data-ucp="conectar">Conectar a pasta da equipe</button>`;
    const erro = t => { let e = d.querySelector(".ucp-erro"); if (!e) { e = document.createElement("span"); e.className = "ucp-erro"; d.appendChild(e); } e.textContent = t; };
    d.querySelectorAll("[data-ucp]").forEach(b => b.onclick = async () => {
      b.disabled = true;
      try {
        if (b.dataset.ucp === "permitir") {
          if ((await P.permitir()) === "ok") return location.reload();
          erro((P.motivoPermitir ? P.motivoPermitir + " " : "O Edge não liberou. ") + "Clique em “Escolher a pasta novamente” e escolha a pasta da equipe: a liberação é imediata.");
        } else { const r = await P.conectar(); if (!r) return location.reload(); if (r !== "cancelou") erro(r); }
      } finally { b.disabled = false; }
    });
    // a faixa de baixo faz o mesmo: com o bloco na tela, ela sai
    if (d.offsetParent) { const f = document.getElementById("ucpFaixa"); if (f) f.remove(); }
    return fim;
  };

  /* ---------- CONEXÕES EXTRAS (26/11/2026): "Pasta Pública" e "Base de conhecimento" ----------
     Pedido do Felipe: as pastas que ficam FORA da pasta da equipe deixam de ser pedidas módulo por módulo.
     Duas conexões a mais, feitas na tela inicial › Pastas (junto com a da equipe), valem para Painel, Simulador e Rateio:
       "publica"       → OneDrive - MRV › Pública (dentro dela: Planejamento e Controle e Orçamentos Urba)
       "conhecimento"  → OneDrive - MRV › Shortcuts › BASE DE CONHECIMENTO DE OBRA - Geral
     Mesma lógica da pasta da equipe: guardada no navegador, 1 clique em Permitir ao reabrir o Edge, reconhecida pelo que tem dentro.
     Páginas: UCPastas.pastaFora("powerbi" | "orcamentos" | "calculadoras" | "conhecimento") → pasta pronta ou null.
     Opcionais: sem elas, cada página continua pedindo a sua pasta como antes. */
  const EX = P.EXTRAS = {
    publica:      { nome: "Pasta Pública", modo: "readwrite", picker: "urbaPastaPublica", caminho: ["OneDrive - MRV", "Pública"],
                    usa: "Painel (onde salvar a base do Power BI), Simulador de Orçamentos e Rateio (calculadoras)",
                    dentro: ["Planejamento e Controle", "Orçamentos Urba"] },
    conhecimento: { nome: "Base de conhecimento", modo: "read", picker: "urbaPastaConhecimento", caminho: ["OneDrive - MRV", "Shortcuts", "BASE DE CONHECIMENTO DE OBRA - Geral"],
                    usa: "Painel (lições aprendidas; sem ela o Painel usa a última versão lida)", dentro: ["Base_Conhecimento_Obra.xlsx"] }
  };
  const HX = {}, lidaX = {};
  async function handleX(k){
    if (!lidaX[k]) { const r = await limite(ler(k)); lidaX[k] = true; if (r !== TRAVOU) HX[k] = r; }
    return HX[k] || null;
  }
  P.situacaoX = async k => {
    if (!P.temNavegador) return "semNavegador";
    const h = await handleX(k); if (!h) return "nada";
    try { const r = await limite(h.queryPermission({ mode: EX[k].modo })); return r === "granted" ? "ok" : "pedir"; } catch (e) { return "pedir"; }
  };
  P.nomeGuardadoX = async k => { const h = await handleX(k); return h ? h.name : ""; };
  P.permitirX = async k => {
    const h = await handleX(k); if (!h) return "nada";
    try { const r = await limite(h.requestPermission({ mode: EX[k].modo }), 20000); if (r === "granted") { cacheX.clear(); P.avisar(); return "ok"; } return "pedir"; } catch (e) { return "pedir"; }
  };
  async function conferirX(k, h){
    if (k === "conhecimento") {
      const r = await P.conferirFora("conhecimento", h);
      return r.pasta ? { pasta: r.pasta, aviso: r.aviso, erro: "" } : { erro: "Você escolheu “" + h.name + "”, mas não foi possível encontrar o Base_Conhecimento_Obra.xlsx. Escolha “BASE DE CONHECIMENTO DE OBRA - Geral” (em OneDrive - MRV › Shortcuts)." };
    }
    const nomes = (await itens(h, 2000)).map(e => norm(e.name));
    if (EX.publica.dentro.some(n => nomes.includes(norm(n)))) return { pasta: h, aviso: "", erro: "" };
    for (const f of P.FORA) if (f.id !== "conhecimento") { const r = await P.conferirFora(f.id, h); if (r.pasta) return { pasta: h, aviso: "Conectada a “" + h.name + "”, que é uma pasta de DENTRO da Pública. Só a parte dela funciona; para ter tudo, escolha a pasta Pública.", erro: "" }; }
    return { erro: "Você escolheu “" + h.name + "”, mas ela não parece a pasta Pública (a que tem dentro “Planejamento e Controle” e “Orçamentos Urba”). Escolha OneDrive - MRV › Pública." };
  }
  P.conectarX = async k => {
    let h;
    try { h = await window.showDirectoryPicker({ id: EX[k].picker, mode: EX[k].modo }); }
    catch (e) { return e.name === "AbortError" ? "cancelou" : "Não consegui abrir a pasta: " + e.message; }
    const r = await conferirX(k, h); if (r.erro) return r.erro;
    HX[k] = r.pasta; lidaX[k] = true; cacheX.clear();
    await limite(gravar(r.pasta, k).catch(() => TRAVOU));
    P.ultimoAvisoX = r.aviso || ""; P.avisar();
    return "";
  };
  const cacheX = new Map();
  const CAND = {
    powerbi:      [["Planejamento e Controle"], []],
    orcamentos:   [["Orçamentos Urba", "Painel de Orçamentos"], ["Painel de Orçamentos"], []],
    calculadoras: [["Planejamento e Controle", "Calculadora Backoffice"], ["Calculadora Backoffice"], []],
    conhecimento: [[]]
  };
  P.pastaFora = async id => {
    if (cacheX.has(id)) return cacheX.get(id);
    const k = id === "conhecimento" ? "conhecimento" : "publica";
    if (!CAND[id] || (await P.situacaoX(k)) !== "ok") return null;
    let achada = null;
    for (const c of CAND[id]) {
      try { let d = HX[k]; for (const n of c) d = await filho(d, n); const r = await P.conferirFora(id, d); if (r.pasta) { achada = r.pasta; break; } } catch (e) {}
    }
    if (achada) cacheX.set(id, achada);
    return achada;
  };
  /* para as páginas: completa as pastas de fora que a página ainda não tem. mapa = { chaveDaPagina: "powerbi" | ... }.
     Devolve a lista das chaves preenchidas (a página então confere cada uma, como faz com a pasta que a pessoa escolheu). */
  P.completarFora = async (pastas, estado, mapa) => {
    const usadas = [];
    await Promise.all(Object.keys(mapa).map(async q => {
      if (estado && estado[q] === "ok") return;
      const h = await P.pastaFora(mapa[q]);
      if (h) { pastas[q] = h; usadas.push(q); }
    }));
    return usadas;
  };

  /* ---------- texto pronto para mandar a outra pessoa ---------- */
  P.instrucoes = () => [
    "Como conectar as pastas da Produção Conectada (uma vez só)",
    "",
    "1. Abra a Produção Conectada no Microsoft Edge (o atalho Produção Conectada.html).",
    "2. Na seção \"Pastas\", clique em \"Conectar a pasta da equipe\".",
    "3. Na janela que abrir, abra o seu OneDrive da empresa. NÃO escolha a raiz do OneDrive (o Edge bloqueia: \"contém arquivos de sistema\").",
    "4. Clique UMA VEZ na pasta compartilhada que você recebeu (não entre nela) e clique em \"Selecionar pasta\". Pode ser uma destas duas:",
    "   a) a pasta do projeto, \"" + PROJ + "\" (ou como ela aparecer para você, ex.: \"Planejamento e Controle - Urba - " + PROJ + "\"): é a que tem \"Banco de dados\" dentro;",
    "   b) a pasta da equipe inteira (no computador do Felipe: \"" + EQUIPE + "\"), para quem usa também o Painel e a Apuração.",
    "   A página confere sozinha se é a pasta certa.",
    "5. Clique em \"Exibir arquivos\" / \"Permitir\".",
    "6. O quadro fica verde (Conectada). A partir daí, todas as páginas funcionam.",
    "",
    "7. (Opcional, para Painel, Simulador e Rateio) Na mesma seção, conecte também a \"Pasta Pública\" (OneDrive - MRV › Pública) e a \"Base de conhecimento\" (OneDrive - MRV › Shortcuts › BASE DE CONHECIMENTO DE OBRA - Geral). Assim, essas páginas não pedem a pasta novamente.",
    "",
    "Atenção: não escolha \"Banco de dados\" nem uma pasta de dentro dele.",
    "Se não aparecer \"MRV\" ou a pasta da equipe: peça o link da pasta ao Felipe e use \"Sincronizar\" no SharePoint.",
    "Quando o Edge for fechado e aberto novamente, ele pede só um clique em \"Permitir\". Esse mesmo clique libera também a Pasta Pública e a Base de conhecimento, se você tiver conectado (o Edge mostra uma janela para cada pasta: clique no botão branco \"Permitir\" em todas)."
  ].join("\n");
})();

/* Exclusivo da cópia de demonstração. */
(function(){
 const P=window.UCPastas,D=window.UCDEMO;if(!P||!D)return;
 P.temNavegador=true;P.situacao=async()=>{await D.ready;return 'ok';};
 P.nomeGuardado=async()=> 'Base fictícia da demonstração';
 P.conectar=async()=>{try{await D.ready;P.avisar();return '';}catch(e){return e.message;}};
 P.permitir=async()=>{await D.ready;return 'ok';};
 P.pasta=async chave=>{const cam=Array.isArray(chave)?chave:P.CAMINHOS[chave];return cam?D.folder(await D.ready,cam):null;};
 P.situacaoX=async()=> 'nada';P.conectarX=async()=> 'Pastas externas desativadas na demonstração.';
 P.permitirX=async()=> 'nada';P.pastaFora=async()=>null;
 P.tutorial=()=>'<p style="font-weight:600;color:#195042">Demonstração: banco fictício no navegador, sem conexão ao OneDrive.</p>';
 P.instrucoes=()=> 'Ambiente de demonstração. Nenhuma pasta corporativa deve ser conectada.';
})();