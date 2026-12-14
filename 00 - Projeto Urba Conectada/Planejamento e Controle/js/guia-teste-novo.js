/* =====================================================================
   GUIA DE TESTE (versão 3.5, 07/12/2026) — CÓPIA DE TESTE (guia-teste-novo.js). A oficial (guia-teste.js, 3.4) NÃO mudou.
   3.5 (07/12, pedido do Felipe: "quando alguém perguntar como fazer algo… sombreia e destaca o passo a passo certinho ensinando a pessoa"):
   - MODO ENSINAR, usado pela Assistente Urba. Mesmo visual do 🧪 (escurece, anel laranja, balão, lista dos passos), mas:
     · sem "Funcionou / Deu problema" no fim e sem mandar nada para a Gestão do Projeto (nunca muda status nem grava no backlog);
     · passo de clique que GRAVA (salvar, gravar, apagar, exportar, publicar, enviar, confirmar, importar, lançar…) vira
       "Só olhe: aqui você clicaria…": o lugar acende, mas o clique nele é BLOQUEADO pelo guia (não chega na página);
     · passo de conferir vira "👀 Veja aqui" com "Entendi, próximo ▶".
   - Como liga: (1) endereço com "ensinar=1" e os passos guardados pela assistente em localStorage "uc.assistente.ensinar"
     (vale 5 minutos e é apagado ao ler); ou (2) na mesma tela, UCGuiaEnsinar(tarefa, passos).
   - Sem "guia=1" nem "ensinar=1" o guia não faz nada sozinho (só deixa o UCGuiaEnsinar pronto).
   Publicação (só pela "Publicações", com OK do Felipe): esta cópia vai por cima do guia-teste.js.
   ---- versão 3.4 (03/12/2026) — PUBLICADA 03/12/2026 (Publicações, OK do Felipe).
   3.4 (03/12, pedido do Felipe depois do teste ao dar "Funcionou": "preciso ter a opção de voltar para onde eu estava, aqui dentro. E só fecha o guia"):
   - a janela do resultado tem "◀ Voltar para onde eu estava" (volta ao último passo, igual ao "Voltar aos passos" que sumia depois do clique);
     a frase "Pode fechar esta aba" saiu: a aba fica aberta.
   - "Fechar o guia" só fecha o guia (a tela fica como está).
   - se a Gestão do Projeto já foi fechada, a janela de falha também tem os botões Voltar e Fechar o guia.
   ---- versão 3.3 (04/12/2026) — PUBLICADA 03/12/2026 (Publicações, OK do Felipe).
   3.3 (04/12, pedido do Felipe depois do 2º teste: "precisa saber tudo sobre o módulo; abre um aviso antes"):
   - MAPA_TELAS: para cada tela, as janelas que ela abre sozinha (título, botão que fecha, se pede uma escolha).
     No começo do teste o guia avisa quais janelas esperar; quando uma aparece, sabe o nome dela e o botão certo.
   - passo de TEXTO também espera a janela fechar (antes só os passos com lugar na tela).
   - janela de escolha (ex.: "Escolha a obra") não é fechada pelo guia: a pessoa faz a escolha.
   ---- versão 3.2 (03/12/2026) — CÓPIA DE TESTE, ainda não publicada.
   3.2 (03/12, 2º teste do Felipe no navegador, com a pasta real): ao abrir a obra, a Apuração mostra sozinha a janela
   "Lançamentos alterados no SAP" (e outras, como "linhas provisórias"). O guia acendia a coluna que ficava ATRÁS dela.
   Agora: se uma janela está na frente do lugar do passo, o guia pede para fechá-la primeiro ("Antes, feche esta janela"),
   acende o botão de fechar dela (Entendi, Fechar…) e, quando ela fecha, volta sozinho para o passo. Não conta como erro.
   ---- versão 3.1 (03/12/2026) — PUBLICADA 03/12/2026 (Publicações, OK do Felipe).
   3.1 (03/12, teste do Felipe no navegador: "não está lendo a tela corretamente"):
   - passos de PREPARAÇÃO (opcional: escolher a obra, abrir a obra, cartão…) não pulam mais em 1,5 s:
     o guia espera a tela carregar, acende o lugar e pede o clique ("Antes do teste · Clique aqui");
     se a tela já está mais adiante (ex.: a obra abriu sozinha), vai direto para o passo que aparece na tela;
     sem nada da preparação na tela por 8 s, começa o teste.
   (A tela de Gestão do Projeto passa a abrir o módulo com origem=central, como a Central: sem a capa "Iniciar".)
   ---- versão 3 (02/12/2026) — PUBLICADA 02/12/2026 (Publicações, OK do Felipe).
   Pedido do Felipe: "capriche na experiência quando clicar no botão testar, tudo tem que ser claro o lugar que ela deve clicar,
   a ferramenta deve ser bem visual e intuitiva, induzindo onde ela precisa ver/clicar".
   Só liga com "guia=1" no endereço. Fora disso não faz nada. Tudo fica dentro de um Shadow DOM (a página não muda o visual do guia).
   O que mudou da v2:
   - tela de início no centro: o que foi pedido, o que deve acontecer, os passos numerados e um botão grande "Começar o teste";
   - em cada passo a tela escurece e só o lugar certo fica aceso, com anel laranja pulsando e uma mãozinha 👆 apontando;
   - balão colado no lugar, com seta: "Passo 2 de 5", "Clique aqui" / "Confira aqui" em letra grande e a dica;
   - clicou no lugar certo: anel verde + "✅ Isso!" e vai sozinho para o próximo; clicou fora: o balão balança e avisa;
   - passo de conferir: "✅ Está certo" / "❌ Não está" no próprio balão;
   - lista dos passos no canto (✓ feito, laranja = agora); fim com botões grandes Funcionou / Deu problema;
   - ao gravar os cliques, cada clique gravado pisca em verde.
   Passo: { tipo: "clique" | "ver" | "texto", sel: "seletor CSS", alvo: "texto do lugar", dica: "o que fazer", opcional: true|false }
   (sem tipo: "clique" se tiver sel/alvo, senão "texto").
   Conversa com a tela que abriu o teste (Gestão do Projeto) por postMessage (sem servidor):
     módulo → dono: {app:"pc-guia", tipo:"pronto"} · {tipo:"passos", id, passos} · {tipo:"resultado", id, resultado, comentario}
     dono → módulo: {app:"pc-guia", tipo:"iniciar", modo:"guiar"|"gravar", tarefa:{id, nome, como}, passos:[...]}
   ===================================================================== */
(function(){
  "use strict";
  if (window.__pcGuia) return; window.__pcGuia = true;
  let q; try { q = new URLSearchParams(location.search); } catch (e) { return; }
  const comGuia = !!q.get("guia"), comEnsinar = !!q.get("ensinar");
  let ensinar = false; // 3.5: modo ensinar (assistente)

  const APP = "pc-guia", dono = window.opener || (window.parent !== window ? window.parent : null);
  let modo = null, tarefa = null, passos = [], i = -1, alvoEl = null, gravados = [], pronto = null, fim = false, desde = 0, problemaDoPasso = "";
  let acertou = false, erroAte = 0, lado = null, assinatura = "", rolou = -1, pulouPrep = false;
  let bloqueio = null, fecharEl = null; // janela da página na frente do lugar do passo (3.2) e o botão que fecha ela
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").toLowerCase().trim();
  const enviar = m => { try { if (dono && !dono.closed) { dono.postMessage(Object.assign({ app: APP }, m), "*"); return true; } } catch (e) {} return false; };
  const tipoDe = p => p.tipo || ((p.sel || p.alvo) ? "clique" : "texto");
  const reais = () => passos.filter(p => !p.opcional);
  const numDo = k => passos.slice(0, k).filter(x => !x.opcional).length; // quantos passos "de verdade" antes do k
  /* 3.5: passo que grava de verdade (no modo ensinar só é mostrado, com o clique bloqueado) */
  const RISCO = /(salv|grav|regrav|apag|exclu|delet|remov|export|public|envi[ao]|enviar|confirm|lanc|fechar o mes|importar|substitu|aprovar|baixar|descart|limpar)/;
  const arriscado = p => p.grava === true || RISCO.test(norm((p.dica || "") + " " + (p.alvo || "")));
  function prepararEnsino(lista){
    return (Array.isArray(lista) ? lista : []).map(p => {
      if (tipoDe(p) === "clique" && arriscado(p)) return Object.assign({}, p, { tipo: "ver", soMostrar: true, dica: "Só olhe, não precisa clicar: aqui você clicaria. " + (p.dica || ("Clique em “" + (p.alvo || "") + "”")) });
      return p;
    });
  }

  /* 3.3 — o que cada tela abre sozinha (lido do código dos módulos). Chave: pasta/arquivo.html.
     id = id da janela (<dialog>); titulo = o que ela diz; fechar = id do botão que fecha;
     escolha = pede uma escolha (o guia não fecha); sozinha = abre sem a pessoa clicar (o guia avisa no começo). */
  // Conferido no código em 04/12 (ids das janelas e dos botões que fecham). Sem "fechar", o guia usa a busca genérica (Entendi, Cancelar, Fechar, X).
  const MAPA_TELAS = {
    "apuracao/index.html": [
      { id: "dlgObra", titulo: "Escolha a obra", escolha: true, sozinha: true }, // abre sozinha ao carregar a obra; não se fecha, escolhe-se a obra
      { id: "dlgAlt", titulo: "⚠ Lançamentos alterados no SAP", fechar: "altOk", sozinha: true }, // ~300 ms depois de abrir a obra
      { id: "dlgAlertaProv", titulo: "⚠ Atenção: existem linhas provisórias", fechar: "alProvOk", sozinha: true }, // depois do dlgAlt
      { id: "dlgInfoGer", fechar: null }, // ⓘ de uma linha (clique)
      { id: "dlgConf", fechar: "confRevisar" }, // Aplicar mês/categoria com valor já preenchido
      { id: "dlgDiv", fechar: "divCancelar" },
      { id: "dlgProv", fechar: "provCancelar" },
      { id: "dlgNovaCat", fechar: "ncCancelar" },
      { id: "dlgTipo", fechar: "tipoCancelar" },
      { id: "dlgCat", fechar: "catCancelar" },
      { id: "dlgDP", fechar: "dpCancelar" },
      { id: "dlgImpAnt", fechar: "impAntCancelar" },
      { id: "dlgOrg", fechar: "orgCancelar" }
    ],
    "gerencial/index.html": [
      { id: "dlgImp", fechar: "impCancelar" },
      { id: "dlgApu", fechar: "apuVoltar" },
      { id: "dlgDist", fechar: "distCancelar" },
      { id: "dlgItem", fechar: "itCancelar" },
      { id: "dlgFc", fechar: "fcCancelar" }
    ],
    "comercial/index.html": [
      { id: "dlgSalvar" }, // "Conferir e salvar" (botão Conferir e salvar); fecha em Voltar
      { id: "dlgModo" } // "Passar para valendo?"; fecha em Continuar em teste
    ],
    "governanca/empreendimentos/index.html": [
      { id: "dlg", fechar: "dlgCancelar" } // "Corrigir: <campo>"
    ],
    "governanca/index.html": [
      { id: "dlg", fechar: "dlgCancelar" } // tela Obras (09/12/2026), mesma janela
    ],
    "painel/index.html": [
      { id: "dlg" } // janela genérica: resultado da atualização, confirmar onde salvar, arquivos novos, fora da tabela; fecha em Fechar
    ],
    "rateio/index.html": [
      { id: "dlgCad" }, // janela reaproveitada: meta, centros, pontuais, etc.
      { id: "dlgPont" } // itens pontuais
    ]
  };
  function telaDoMapa(){
    try { return MAPA_TELAS[decodeURIComponent(location.pathname).split("/").slice(-2).join("/")] || []; } catch (e) { return []; }
  }
  function cfgJanela(j){ return j && j.id ? telaDoMapa().find(x => x.id === j.id) || null : null; }
  function tituloJanela(j){
    const c = cfgJanela(j); if (c && c.titulo) return c.titulo;
    const h = j && j.querySelector ? j.querySelector(".dlg__cab,h1,h2,h3,h4,[role=heading]") : null;
    return h ? textoDe(h) : "";
  }
  function avisoJanelas(){
    const l = telaDoMapa().filter(x => x.sozinha), sub = '<p class="sub">Se a tela pedir login ou a pasta da equipe, faça isso antes. O guia não mexe nisso.</p>';
    if (!l.length) return sub;
    return '<div class="aviso">Esta tela <b>abre sozinha</b> ' + (l.length === 1 ? "uma janela" : l.length + " janelas") + ": " +
      l.map(x => "“" + esc(x.titulo) + "”").join(", ") + ". Quando uma aparecer, o guia avisa e mostra o que fazer (fechar ou escolher). Não é erro do teste.</div>" + sub;
  }

  /* ---------- visual (isolado da página) ---------- */
  const ESTILO = `
  :host{all:initial}
  *{box-sizing:border-box;font-family:"Segoe UI",system-ui,-apple-system,sans-serif}
  #foco{position:fixed;z-index:2147483640;pointer-events:none;border-radius:10px;display:none;box-shadow:0 0 0 9999px rgba(12,22,19,.62);transition:left .25s ease,top .25s ease,width .25s ease,height .25s ease}
  #anel{position:fixed;z-index:2147483641;pointer-events:none;border:4px solid #F39530;border-radius:12px;display:none;transition:left .25s ease,top .25s ease,width .25s ease,height .25s ease,border-color .2s}
  #anel::after{content:"";position:absolute;inset:-5px;border:4px solid #F39530;border-radius:15px;animation:onda 1.4s ease-out infinite}
  @keyframes onda{0%{opacity:.9;transform:scale(1)}100%{opacity:0;transform:scale(1.18)}}
  #anel.certo{border-color:#2e9e63}#anel.certo::after{border-color:#2e9e63}
  #mao{position:fixed;z-index:2147483643;pointer-events:none;font-size:36px;line-height:1;display:none;filter:drop-shadow(0 3px 4px rgba(0,0,0,.45));animation:toque 1s ease-in-out infinite}
  @keyframes toque{0%,100%{transform:translate(0,0)}50%{transform:translate(-5px,-9px)}}
  #balao{position:fixed;z-index:2147483647;display:none;width:350px;max-width:calc(100vw - 24px);background:#fff;color:#1d2a26;border-radius:14px;
    box-shadow:0 14px 44px rgba(0,0,0,.42);padding:14px 16px 12px;border-top:6px solid #F39530}
  #balao.verde{border-top-color:#2e9e63}
  #balao .seta{position:absolute;width:18px;height:18px;background:#fff;transform:rotate(45deg);display:none}
  #balao.treme{animation:treme .45s}
  @keyframes treme{20%,60%{transform:translateX(-7px)}40%,80%{transform:translateX(7px)}}
  .chip{display:inline-block;background:#fff1e0;color:#8a4b00;font-size:11px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;border-radius:999px;padding:3px 10px}
  .chip.verde{background:#e3f4ea;color:#1f6b45}
  .acao{font-size:21px;font-weight:800;color:#195042;margin:9px 0 3px;line-height:1.2}
  .acao.verde{color:#1f7a4c}
  .dica{font-size:15px;line-height:1.45;color:#1d2a26;margin:0}
  .sub{font-size:12.5px;color:#5d6662;margin:8px 0 0;line-height:1.4}
  .aviso{font-size:13px;line-height:1.4;color:#8a4b00;background:#fff4e5;border-radius:9px;padding:8px 10px;margin:10px 0 0}
  .aviso.erro{color:#8a2323;background:#fdecec}
  .lin{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;align-items:center}
  .esp{flex:1}
  .bt{font-size:14px;font-weight:700;border:1px solid #e0d7cb;border-radius:10px;padding:8px 14px;cursor:pointer;background:#fff;color:#195042;line-height:1.2}
  .bt:hover{border-color:#2F6E5A}
  .bt:focus-visible{outline:3px solid #F39530;outline-offset:2px}
  .bt.forte{background:#195042;color:#fff;border-color:#195042}
  .bt.forte:hover{background:#0f3d31}
  .bt.ok{background:#2e9e63;color:#fff;border-color:#2e9e63}
  .bt.erro{background:#fff;color:#a33a3a;border-color:#e6b9b9}
  .bt.grande{font-size:16px;padding:12px 22px;border-radius:12px}
  .bt.leve{border:0;background:none;color:#6b6b6b;font-weight:600;padding:6px 8px}
  .bt:disabled{opacity:.45;cursor:default}
  #centro{position:fixed;z-index:2147483646;inset:0;display:none;align-items:center;justify-content:center;background:rgba(12,22,19,.62);padding:16px}
  #centro .card{background:#fff;color:#1d2a26;width:540px;max-width:100%;max-height:calc(100vh - 32px);overflow:auto;border-radius:18px;box-shadow:0 22px 60px rgba(0,0,0,.45);padding:22px 24px 20px;border-top:8px solid #195042}
  .card h2{margin:8px 0 4px;font-size:22px;line-height:1.25;color:#195042}
  .rot{font-size:11.5px;font-weight:800;color:#6b6b6b;text-transform:uppercase;letter-spacing:.06em;margin:16px 0 5px}
  .txt{font-size:15px;line-height:1.45;margin:0}
  .esperado{background:#f3f8f5;border-left:4px solid #2e9e63;border-radius:8px;padding:9px 12px;font-size:14.5px;line-height:1.45}
  ol.passos{list-style:none;margin:2px 0 0;padding:0;counter-reset:n}
  ol.passos li{counter-increment:n;display:flex;gap:10px;align-items:flex-start;padding:7px 0;font-size:14.5px;line-height:1.4;border-bottom:1px dashed #ece6dd}
  ol.passos li::before{content:counter(n);flex:0 0 26px;height:26px;border-radius:50%;background:#195042;color:#fff;font-size:12.5px;font-weight:800;display:grid;place-items:center}
  .como{display:flex;gap:10px;align-items:flex-start;background:#fff7ec;border-radius:12px;padding:11px 13px;margin-top:14px;font-size:13.5px;line-height:1.45;color:#5a3a12}
  .como b{color:#8a4b00}
  .grande-ico{font-size:44px;line-height:1;margin:2px 0 4px}
  textarea,input{font-size:14px;width:100%;border:1px solid #d9d0c4;border-radius:10px;padding:8px 10px;color:#1d2a26;background:#fff;resize:vertical}
  textarea:focus,input:focus{outline:3px solid rgba(243,149,48,.45);border-color:#F39530}
  #pn{position:fixed;z-index:2147483644;top:14px;right:14px;width:290px;max-width:calc(100vw - 28px);background:#fff;color:#1d2a26;border-radius:12px;box-shadow:0 8px 28px rgba(0,0,0,.35);font-size:13px;overflow:hidden;display:none}
  #pn.esq{right:auto;left:14px}
  #pn .cab{background:#195042;color:#fff;padding:8px 10px;display:flex;gap:6px;align-items:center}
  #pn .cab .t{flex:1;min-width:0}
  #pn .cab small{display:block;font-size:11px;opacity:.8}
  #pn .cab b{display:block;font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #pn .cab button{background:rgba(255,255,255,.18);color:#fff;border:0;border-radius:6px;cursor:pointer;padding:3px 8px;font-size:13px}
  #pn .cab button.parar{background:#fff;color:#195042;font-weight:700;padding:3px 10px}#pn .cab button.parar:hover{background:#F39530;color:#fff}
  #pn .barra{height:6px;background:#ece4db}
  #pn .barra i{display:block;height:100%;background:#F39530;transition:width .3s}
  #pn ol{list-style:none;margin:0;padding:6px 10px 10px;max-height:42vh;overflow:auto}
  #pn li{display:flex;gap:8px;padding:5px 0;font-size:12.5px;line-height:1.35;color:#8a918e;align-items:flex-start}
  #pn li .n{flex:0 0 20px;height:20px;border-radius:50%;border:2px solid #cfc7bc;display:grid;place-items:center;font-size:10.5px;font-weight:800}
  #pn li.feito{color:#2e7d4f}#pn li.feito .n{background:#2e9e63;border-color:#2e9e63;color:#fff}
  #pn li.agora{color:#1d2a26;font-weight:700}#pn li.agora .n{border-color:#F39530;background:#F39530;color:#fff}
  #pn .corpo{padding:10px 12px;max-height:60vh;overflow:auto;display:none}
  #pn.gravando .corpo{display:block}#pn.gravando ol,#pn.gravando .barra{display:none}
  #pn.min ol,#pn.min .corpo,#pn.min .barra{display:none!important}
  #pn .corpo ol{display:block;list-style:decimal;padding-left:18px;max-height:none}
  #pn .corpo li{display:list-item;color:#1d2a26;font-size:12px}
  #pn .corpo li input{width:calc(100% - 26px);padding:4px 6px;font-size:12px}
  #pn .corpo .x{border:0;background:none;color:#b55;cursor:pointer}
  #pn .corpo .txt{font-size:12.5px}
  @media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}`;
  let host, raiz, foco, anel, mao, balao, centro, painel;
  function montar(){
    if (host) return;
    host = document.createElement("div"); host.id = "pcg-host";
    host.style.cssText = "all:initial;position:fixed;top:0;left:0;width:0;height:0;z-index:2147483647";
    raiz = host.attachShadow({ mode: "open" }); if (window.UCIcones) UCIcones.observar(raiz);  // ícones próprios dentro da caixa do guia
    raiz.innerHTML = "<style>" + ESTILO + '</style><div id="foco"></div><div id="anel"></div><div id="mao">👆</div>' +
      '<div id="balao" role="dialog" aria-live="polite"><div class="seta" id="seta"></div><div id="bc"></div></div>' +
      '<div id="centro" role="dialog" aria-modal="true"><div class="card" id="cc"></div></div>' +
      '<div id="pn"><div class="cab"><div class="t"><small id="sub">🧪 Teste</small><b id="tit"></b></div>' +
      '<button id="lado" title="Mudar a lista de lado">⇆</button><button id="min" title="Recolher / abrir a lista">–</button><button id="parar" class="parar" title="Parar e fechar o guia (tecla Esc)">Parar</button></div>' +
      '<div class="barra"><i id="prog" style="width:0"></i></div><ol id="lista"></ol><div class="corpo" id="corpo"></div></div>';
    document.documentElement.appendChild(host);
    // clique no guia não chega à página (senão a página fecha menus abertos, como o "Filtros ▾" da Apuração)
    ["click", "mousedown", "mouseup", "pointerdown", "pointerup", "touchstart"].forEach(ev => host.addEventListener(ev, e => e.stopPropagation()));
    foco = raiz.getElementById("foco"); anel = raiz.getElementById("anel"); mao = raiz.getElementById("mao");
    balao = raiz.getElementById("balao"); centro = raiz.getElementById("centro"); painel = raiz.getElementById("pn");
    raiz.getElementById("lado").onclick = () => painel.classList.toggle("esq");
    raiz.getElementById("min").onclick = () => painel.classList.toggle("min");
    raiz.getElementById("parar").onclick = parar;
  }
  const $g = id => raiz.getElementById(id);
  const dentroDoGuia = el => !!(host && el && (el === host || host.contains(el)));
  const titulo = (sub, t) => { montar(); $g("sub").textContent = sub; $g("tit").textContent = t; $g("tit").title = t; };
  function mostrarCentro(h){ montar(); esconderDestaque(); painel.style.display = "none"; $g("cc").innerHTML = h; centro.style.display = "flex"; const b = $g("cc").querySelector(".bt.forte,.bt.ok,textarea"); if (b) setTimeout(() => b.focus(), 60); }
  function esconderCentro(){ if (centro) centro.style.display = "none"; }
  /* 10/12/2026 (Felipe: "se eu estiver no meio do passo a passo, como faço para parar"): botão Parar no painel e tecla Esc.
     Fecha o guia e deixa a tela como está. No 🧪 não manda resultado (é só abrir o teste de novo). */
  function parar(){ fim = true; modo = null; ensinar = false; alvoEl = null; acertou = false; esconderDestaque(); esconderCentro(); if (painel) painel.style.display = "none"; }
  document.addEventListener("keydown", ev => { if (ev.key !== "Escape" || !host) return; const ativo = modo === "guiar" || (centro && centro.style.display === "flex"); if (ativo) { ev.preventDefault(); ev.stopPropagation(); parar(); } }, true);
  function esconderDestaque(){ [foco, anel, mao, balao].forEach(e => { if (e) e.style.display = "none"; }); }
  const nomeTela = () => (document.title.split("|")[0].trim() || "módulo");

  /* ---------- achar o lugar na tela ---------- */
  function visivel(el){
    if (!el || !el.getClientRects || !el.getClientRects().length) return false;
    const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false;
    const s = getComputedStyle(el); return s.visibility !== "hidden" && s.display !== "none" && +s.opacity !== 0;
  }
  const CLICA = "button,a,[role=button],[role=tab],[onclick],input,select,textarea,label,summary,option";
  const textoDe = el => (el.innerText || el.value || el.getAttribute("aria-label") || el.title || "").replace(/\s+/g, " ").trim();
  const linha1 = el => (String(el.innerText || "").split("\n").map(s => s.trim()).filter(Boolean)[0]) || textoDe(el);
  const nota = (t, n) => t === n ? 3 : (t.startsWith(n) && t.length <= n.length + 25 ? 2 : (t.includes(n) && t.length <= n.length + 15 ? 1 : 0));
  function achar(p){
    if (p.sel) { try { const l = [...document.querySelectorAll(p.sel)].filter(e => visivel(e) && !dentroDoGuia(e)); if (l.length) return l[0]; } catch (e) {} }
    if (p.alvo) {
      const n = norm(p.alvo); let melhor = null, maior = -1;
      document.querySelectorAll(CLICA + ",li,td,th,span,div,h1,h2,h3,h4,p").forEach(el => {
        if (dentroDoGuia(el) || !visivel(el)) return;
        const t = norm(textoDe(el)); if (!t) return;
        let v = Math.max(nota(t, n), nota(norm(linha1(el)), n));
        if (!v) return; if (el.matches(CLICA)) v += 2;
        if (v > maior || (v === maior && melhor && melhor.contains(el))) { melhor = el; maior = v; }
      });
      return melhor;
    }
    return null;
  }

  /* ---------- lista dos passos no canto ---------- */
  function desenharLista(){
    montar(); painel.classList.remove("gravando"); painel.style.display = "block";
    titulo("🧪 Teste · " + nomeTela(), tarefa.nome);
    const rs = reais(), atual = i >= 0 && i < passos.length ? numDo(i) : rs.length;
    $g("prog").style.width = Math.round(Math.min(atual, rs.length) / Math.max(rs.length, 1) * 100) + "%";
    $g("lista").innerHTML = rs.map((p, k) => '<li class="' + (k < atual ? "feito" : (k === atual && passos[i] && !passos[i].opcional ? "agora" : "")) + '"><span class="n">' + (k < atual ? "✓" : k + 1) + "</span><span>" + esc(p.dica || p.alvo || "") + "</span></li>").join("");
  }

  /* ---------- balão + luz no lugar ---------- */
  function conteudoBalao(){
    const p = passos[i]; if (!p) return "";
    const tp = tipoDe(p), n = reais().length, k = numDo(i), achou = !!alvoEl, demorou = Date.now() - desde > 2500;
    const chip = p.opcional ? '<span class="chip">Preparando a tela</span>' : '<span class="chip">Passo ' + (k + 1) + " de " + n + "</span>";
    if (bloqueio) { // 3.2/3.3: janela da página na frente do lugar (ou cobrindo a tela)
      const nb = fecharEl ? linha1(fecharEl) : "", tj = tituloJanela(bloqueio), cj = cfgJanela(bloqueio);
      const quem = tj ? "A janela “" + esc(tj) + "”" : "Uma janela";
      return '<span class="chip">' + (p.opcional ? "Antes do teste" : "Passo " + (k + 1) + " de " + n) + ' · uma janela abriu</span>' +
        '<div class="acao">🪟 ' + (fecharEl ? "Antes, feche esta janela" : "Antes, faça o que ela pede") + "</div>" +
        '<p class="dica">' + quem + " abriu sozinha e está na frente do que vamos testar. " +
        (fecharEl ? "Leia o aviso, se quiser, e clique em <b>“" + esc(nb) + "”</b>." : (cj && cj.escolha ? "Faça a escolha que ela pede." : "Feche a janela ou faça o que ela pede.")) + "</p>" +
        '<p class="sub">Isto não é erro do teste. Quando a janela fechar, o guia volta sozinho para o passo.</p>';
    }
    const volta = k > 0 ? '<button class="bt leve" data-b="volta">◀ Voltar</button>' : "";
    if (acertou && p.opcional) return '<span class="chip verde">Antes do teste</span><div class="acao verde">✅ Correto.</div><p class="dica">Esperando a tela…</p>';
    if (acertou) return '<span class="chip verde">Passo ' + (k + 1) + " de " + n + '</span><div class="acao verde">✅ Correto.</div><p class="dica">Indo para o próximo passo…</p>';
    if (p.opcional) {
      const pre = '<span class="chip">Antes do teste · preparar a tela</span>';
      if (achou) return pre + '<div class="acao">👆 Clique aqui</div><p class="dica">' + esc(p.dica || ("Clique em “" + p.alvo + "”")) + "</p>" +
        (Date.now() < erroAte ? '<div class="aviso erro">Esse não é o lugar. Clique no que está aceso, com a borda laranja.</div>' : '<p class="sub">Isto só deixa a tela pronta. O teste começa logo depois.</p>') +
        '<div class="lin"><span class="esp"></span><button class="bt leve" data-b="prep">Já está pronta, começar o teste ▶</button></div>';
      return pre + '<div class="acao">⏳ Esperando a tela carregar…</div><p class="dica">Próximo: ' + esc(p.dica || p.alvo || "arrumar a tela") + "</p>" +
        '<p class="sub">Assim que aparecer, o lugar fica aceso.</p><div class="lin"><span class="esp"></span><button class="bt leve" data-b="prep">Começar o teste ▶</button></div>';
    }
    if (tp === "texto") return chip + '<div class="acao">📝 Faça isto</div><p class="dica">' + esc(p.dica) + '</p><div class="lin"><button class="bt forte" data-b="prox">' + (k === n - 1 ? "Feito, terminar ▶" : "Feito, próximo ▶") + "</button>" + volta + "</div>";
    if (tp === "ver" && ensinar) return chip + '<div class="acao">' + (p.soMostrar ? "✋ Só olhe aqui" : (achou ? "👀 Veja aqui" : "👀 Veja na tela")) + '</div><p class="dica">' + esc(p.dica || p.alvo) + "</p>" +
      (p.soMostrar ? '<p class="sub">Este botão grava de verdade. No modo ensinar o clique nele fica bloqueado.</p>' : "") +
      (achou || p.soMostrar ? "" : '<div class="aviso">Não achei o lugar exato. Procure na tela.</div>') +
      '<div class="lin"><button class="bt forte" data-b="certo">' + (k === n - 1 ? "Entendi, terminar ▶" : "Entendi, próximo ▶") + '</button><span class="esp"></span>' + volta + "</div>";
    if (tp === "ver") return chip + '<div class="acao">' + (achou ? "👀 Confira aqui" : "👀 Confira na tela") + '</div><p class="dica">' + esc(p.dica || p.alvo) + "</p>" +
      (achou ? "" : '<div class="aviso">Não achei o lugar exato. Olhe a tela e responda.</div>') +
      '<div class="lin"><button class="bt ok" data-b="certo">✅ Está certo</button><button class="bt erro" data-b="errado">❌ Não está</button><span class="esp"></span>' + volta + "</div>";
    // clique
    if (achou) return chip + '<div class="acao">👆 Clique aqui</div><p class="dica">' + esc(p.dica || ("Clique em “" + p.alvo + "”")) + "</p>" +
      (Date.now() < erroAte ? '<div class="aviso erro">Esse não é o lugar. Clique no que está aceso, com a borda laranja.</div>' : '<p class="sub">O guia segue sozinho quando você clicar no lugar aceso.</p>') +
      '<div class="lin">' + volta + '<span class="esp"></span><button class="bt leve" data-b="prox">Pular este passo</button></div>';
    return chip + '<div class="acao">' + (demorou ? "🔎 Este lugar não foi encontrado" : "🔎 Procurando o lugar…") + '</div><p class="dica">' + esc(p.dica || ("Clique em “" + p.alvo + "”")) + "</p>" +
      (demorou ? '<div class="aviso">Ele pode estar em um menu fechado, em outra aba da tela ou mais abaixo. Se você já fez este passo, clique em <b>Pular</b>.</div>' : "") +
      '<div class="lin">' + volta + '<span class="esp"></span><button class="bt" data-b="prox">Pular ▶</button></div>';
  }
  function ligarBalao(){
    const p = passos[i], k = numDo(i);
    balao.querySelectorAll("[data-b]").forEach(b => b.onclick = () => {
      const a = b.dataset.b;
      if (a === "volta") { let j = i - 1; while (j > 0 && passos[j].opcional) j--; ir(j); }
      else if (a === "prox" || a === "certo") ir(i + 1);
      else if (a === "prep") { pulouPrep = true; ir(fimPrep(i)); }
      else if (a === "errado") { problemaDoPasso = "Passo " + (k + 1) + " (" + (p.dica || p.alvo) + "): "; final(true); }
    });
  }
  function atualizarBalao(forcar){
    if (modo !== "guiar" || fim || i < 0 || i >= passos.length) return;
    const p = passos[i], sig = [i, !!alvoEl, acertou, Date.now() < erroAte, Date.now() - desde > 2500, !!bloqueio, !!fecharEl].join("|");
    if (sig !== assinatura || forcar) { assinatura = sig; $g("bc").innerHTML = conteudoBalao(); ligarBalao(); }
    balao.classList.toggle("verde", acertou);
    posicionar();
  }
  function posicionar(){
    if (!balao || modo !== "guiar" || fim || i < 0 || i >= passos.length) return;
    const p = passos[i], tp = bloqueio ? (fecharEl ? "clique" : "ver") : tipoDe(p), seta = $g("seta");
    balao.style.display = "block";
    const temAlvo = alvoEl && document.contains(alvoEl) && visivel(alvoEl) && tp !== "texto";
    if (!temAlvo) {
      foco.style.display = tp === "texto" || p.opcional ? "none" : "block";
      if (foco.style.display === "block") Object.assign(foco.style, { left: "50%", top: "-40px", width: "0px", height: "0px" }); // tela escura, sem buraco
      anel.style.display = "none"; mao.style.display = "none"; seta.style.display = "none";
      const bw = balao.offsetWidth, bh = balao.offsetHeight;
      Object.assign(balao.style, { left: Math.max(12, (innerWidth - bw) / 2) + "px", top: Math.max(12, innerHeight - bh - 28) + "px" });
      return;
    }
    const r = alvoEl.getBoundingClientRect(), pad = 6;
    const L = Math.max(2, r.left - pad), T = Math.max(2, r.top - pad), W = Math.min(innerWidth - 2, r.right + pad) - L, H = Math.min(innerHeight - 2, r.bottom + pad) - T;
    Object.assign(foco.style, { display: "block", left: L + "px", top: T + "px", width: W + "px", height: H + "px" });
    Object.assign(anel.style, { display: "block", left: (L - 2) + "px", top: (T - 2) + "px", width: (W + 4) + "px", height: (H + 4) + "px" });
    anel.classList.toggle("certo", acertou);
    // mãozinha só nos passos de clique, apontando para o canto de baixo do lugar
    if (tp === "clique" && !acertou) Object.assign(mao.style, { display: "block", left: Math.min(innerWidth - 44, Math.max(4, r.left + Math.min(r.width * .7, r.width - 12) - 10)) + "px", top: Math.min(innerHeight - 44, r.bottom - 8) + "px" });
    else mao.style.display = "none";
    // balão: embaixo, em cima, ao lado — o que couber; seta apontando para o lugar
    const bw = balao.offsetWidth, bh = balao.offsetHeight, m = 22, maoH = tp === "clique" ? 26 : 0;
    let top, left, l;
    if (r.bottom + m + maoH + bh < innerHeight - 8) { top = r.bottom + m + maoH; l = "cima"; }
    else if (r.top - m - bh > 8) { top = r.top - m - bh; l = "baixo"; }
    else if (r.right + m + bw < innerWidth - 8) { left = r.right + m; l = "esq"; }
    else { left = Math.max(8, r.left - m - bw); l = "dir"; }
    if (l === "cima" || l === "baixo") left = Math.min(innerWidth - bw - 12, Math.max(12, r.left + r.width / 2 - bw / 2));
    else top = Math.min(innerHeight - bh - 8, Math.max(8, r.top + r.height / 2 - bh / 2));
    Object.assign(balao.style, { left: left + "px", top: top + "px" });
    seta.style.display = "block";
    if (l === "cima" || l === "baixo") {
      Object.assign(seta.style, { left: Math.min(bw - 30, Math.max(14, r.left + r.width / 2 - left - 9)) + "px", top: l === "cima" ? "-9px" : "auto", bottom: l === "baixo" ? "-9px" : "auto", right: "auto" });
      seta.style.background = l === "cima" ? "#F39530" : "#fff";
      if (acertou && l === "cima") seta.style.background = "#2e9e63";
    } else {
      Object.assign(seta.style, { top: Math.min(bh - 30, Math.max(14, r.top + r.height / 2 - top - 9)) + "px", left: l === "esq" ? "-9px" : "auto", right: l === "dir" ? "-9px" : "auto", bottom: "auto", background: "#fff" });
    }
    // a lista do canto vai para o lado que não tapa o lugar nem o balão (uma vez por passo, para não ficar pulando)
    if (lado !== i) { lado = i; escolherLadoPainel(r, { left, top, right: left + bw, bottom: top + bh }); }
  }
  function escolherLadoPainel(rAlvo, rBalao){
    if (!painel || painel.style.display === "none") return;
    const w = painel.offsetWidth, h = painel.offsetHeight, toca = (a, b) => a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom;
    const dir = { left: innerWidth - 14 - w, right: innerWidth - 14, top: 14, bottom: 14 + h }, esq = { left: 14, right: 14 + w, top: 14, bottom: 14 + h };
    const custo = c => (toca(c, rAlvo) ? 2 : 0) + (toca(c, rBalao) ? 1 : 0);
    const cd = custo(dir), ce = custo(esq);
    painel.classList.toggle("esq", ce < cd);
    painel.classList.toggle("min", Math.min(cd, ce) > 0); // se tapa de qualquer jeito, recolhe a lista (fica só o título)
  }
  /* preparação = sequência de passos "opcional" seguidos; fimPrep(k) = o 1º passo de verdade depois dela */
  function fimPrep(k){ let j = k; while (j < passos.length && passos[j].opcional) j++; return j; }
  function iniPrep(k){ let j = k; while (j > 0 && passos[j - 1].opcional) j--; return j; }
  const acharUtil = q => q && tipoDe(q) !== "texto" && (q.sel || q.alvo) ? achar(q) : null;
  /* em que passo da preparação a tela está agora? (03/12) — o 1º, a partir do atual, que aparece na tela;
     se a tela já passou da preparação, o 1º passo de verdade; senão, um passo de antes (a pessoa voltou). -1 = nada na tela ainda */
  function passoDaTela(){
    const ini = iniPrep(i), f = fimPrep(i);
    for (let k = i; k < f; k++) if (acharUtil(passos[k])) return k;
    if (f < passos.length && acharUtil(passos[f])) return f;
    for (let k = i - 1; k >= ini; k--) if (acharUtil(passos[k])) return k;
    return -1;
  }
  /* janela por cima da página (<dialog> aberto com showModal, ex.: "Escolha a obra" da Apuração): ela fica numa camada acima de tudo
     e trava o resto da tela. O guia entra dentro dela para continuar visível e clicável; quando ela fecha, volta para a página. (03/12) */
  function camadaDoGuia(){
    if (!host) return;
    let pai = document.documentElement;
    try { const ab = [...document.querySelectorAll("dialog[open]")].filter(x => x.matches(":modal")); if (ab.length) pai = ab[ab.length - 1]; } catch (e) {}
    if (host.parentNode !== pai) pai.appendChild(host);
  }
  /* 3.2: a página abriu uma janela (aviso, alerta) que fica NA FRENTE do lugar do passo? Devolve a janela, ou null.
     - <dialog> aberto com showModal (as janelas da Apuração) que não contém o lugar;
     - ou, no meio do lugar, outra coisa por cima que é uma janela (role=dialog, aria-modal, .modal, .overlay…). */
  const JANELA = "dialog,[role=dialog],[role=alertdialog],[aria-modal=true],.modal,.overlay,.dlg,.popup";
  function janelaNaFrente(el){
    try { // 3.3: a janela modal de cima cobre a tela; o passo (mesmo de texto, sem lugar) só segue depois que ela fecha
      const ab = [...document.querySelectorAll("dialog[open]")].filter(x => x.matches(":modal") && visivel(x));
      const topo = ab[ab.length - 1];
      if (topo && !(el && topo.contains(el))) return topo;
    } catch (e) {}
    if (!el || !document.contains(el)) return null;
    const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return null; // fora da tela: o guia rola até ele
    const cima = (document.elementsFromPoint(x, y) || []).find(e => !dentroDoGuia(e));
    if (!cima || cima === el || el.contains(cima) || cima.contains(el)) return null;
    const j = cima.closest(JANELA);
    return j && !j.contains(el) && visivel(j) ? j : null;
  }
  const FECHA = /^(entendi|ok|fechar|cancelar|voltar|agora nao|depois|continuar|×|✕|✖|x)$/;
  function botaoFechar(j){
    const c = cfgJanela(j);
    if (c && c.fechar) { const b = document.getElementById(c.fechar); if (b && visivel(b) && !dentroDoGuia(b)) return b; }
    if (c && c.escolha) return null; // janela de escolha ("Escolha a obra"): não se fecha, a pessoa faz a escolha
    const bs = [...j.querySelectorAll("button,[role=button],a")].filter(b => visivel(b) && !dentroDoGuia(b));
    const pelo = re => bs.find(b => re.test(norm(textoDe(b))) || re.test(norm(b.getAttribute("aria-label") || b.title || "")));
    return pelo(/^(entendi|ok)$/) || pelo(/^(fechar|×|✕|✖|x)$/) || pelo(FECHA) || null;
  }
  let semNadaDesde = 0;
  setInterval(() => {
    camadaDoGuia();
    if (modo !== "guiar" || fim || i < 0 || i >= passos.length) return;
    const p = passos[i];
    if (p.opcional && !acertou) {
      const k = passoDaTela();
      if (k >= 0 && k !== i) { semNadaDesde = 0; ir(k); return; }
      // nada da preparação na tela: se o 1º passo de verdade não tem lugar para achar (só texto), começa o teste em 8 s;
      // se tem, espera ele aparecer (a tela pode demorar a carregar) — o botão "Começar o teste" fica no balão
      const f = fimPrep(i), real = passos[f];
      if (k < 0 && (!real || !(tipoDe(real) !== "texto" && (real.sel || real.alvo)))) {
        if (!semNadaDesde) semNadaDesde = Date.now();
        if (Date.now() - semNadaDesde > 8000) { semNadaDesde = 0; ir(f); return; }
      } else semNadaDesde = 0;
    } else if (!acertou && !pulouPrep && i > 0 && passos[i - 1].opcional && !acharUtil(p)) {
      // 1º passo de verdade ainda não está na tela, mas a preparação está (ex.: a obra ainda não foi aberta): volta para ela
      const ini = iniPrep(i - 1);
      for (let k = ini; k < i; k++) if (acharUtil(passos[k])) { ir(k); return; }
    }
    // 3.2/3.3: janela da página na frente (no lugar do passo, ou cobrindo a tela num passo de texto) → pede para fechar; quando fecha, volta
    const el = tipoDe(p) !== "texto" ? achar(p) : null;
    const j = !acertou && (el || tipoDe(p) === "texto") ? janelaNaFrente(el) : null; // passo com lugar que ainda não apareceu: espera, não bloqueia
    if (j) {
      if (bloqueio !== j || (fecharEl && !document.contains(fecharEl))) { bloqueio = j; fecharEl = botaoFechar(j); alvoEl = fecharEl || j; lado = null; }
      atualizarBalao(); return;
    }
    if (bloqueio) { bloqueio = null; fecharEl = null; alvoEl = null; rolou = -1; lado = null; }
    if (tipoDe(p) !== "texto" && el !== alvoEl && !acertou) {
      alvoEl = el;
      if (el && rolou !== i) { rolou = i; try { el.scrollIntoView({ block: "center", inline: "nearest", behavior: "smooth" }); } catch (e) {} }
    }
    atualizarBalao();
  }, 300);
  let quadro = 0;
  const reposicionar = () => { cancelAnimationFrame(quadro); quadro = requestAnimationFrame(posicionar); };
  window.addEventListener("scroll", reposicionar, true); window.addEventListener("resize", reposicionar);

  /* ---------- GUIAR ---------- */
  function inicio(){
    fim = false; i = -1; alvoEl = null; problemaDoPasso = ""; acertou = false; pulouPrep = false;
    montar(); esconderDestaque(); painel.style.display = "none";
    const vis = reais();
    if (ensinar) { // 3.5
      mostrarCentro('<span class="chip">📘 Aprender · ' + esc(nomeTela()) + "</span><h2>" + esc(tarefa.nome) + "</h2>" +
        (tarefa.como ? '<div class="rot">O que você vai ver</div><div class="esperado">' + esc(tarefa.como) + "</div>" : "") +
        '<div class="rot">Passo a passo · ' + vis.length + " passo" + (vis.length === 1 ? "" : "s") + '</div><ol class="passos">' + vis.map(p => "<li>" + esc(p.dica || p.alvo || "") + "</li>").join("") + "</ol>" +
        '<div class="como"><span style="font-size:22px">💡</span><div>A tela vai <b>escurecer</b> e só o lugar certo fica <b>aceso, com borda laranja</b>. Faça o que o balão pede. ' +
        "<b>Nada é gravado por este guia:</b> quando um passo salvaria algo, eu só mostro onde fica e o clique fica bloqueado.</div></div>" +
        '<div class="lin"><button class="bt forte grande" id="ir">Começar ▶</button><span class="esp"></span><button class="bt leve" id="sairE">Fechar</button></div>');
      const b = $g("ir"); if (b) b.onclick = () => { esconderCentro(); ir(0); };
      $g("sairE").onclick = () => { esconderCentro(); modo = null; };
      return;
    }
    mostrarCentro('<span class="chip">🧪 Teste · ' + esc(nomeTela()) + "</span><h2>" + esc(tarefa.nome) + "</h2>" +
      (tarefa.como ? '<div class="rot">O que deve acontecer</div><div class="esperado">' + esc(tarefa.como) + "</div>" : "") +
      avisoJanelas() +
      (passos.length
        ? '<div class="rot">Como vamos testar · ' + vis.length + " passo" + (vis.length === 1 ? "" : "s") + '</div><ol class="passos">' + vis.map(p => "<li>" + esc(p.dica || p.alvo || "") + "</li>").join("") + "</ol>" +
          '<div class="como"><span style="font-size:22px">💡</span><div>A tela vai <b>escurecer</b> e só o lugar certo fica <b>aceso, com borda laranja</b> e uma mão 👆 apontando. ' +
          "Faça o que o balão pede. Quando você clica no lugar certo, o guia vai <b>sozinho</b> para o próximo passo.</div></div>" +
          '<div class="lin"><button class="bt forte grande" id="ir">Começar o teste ▶</button><span class="esp"></span><button class="bt leve" id="olhar">Só olhar a tela</button></div>'
        : '<div class="aviso">Esta tarefa ainda não tem o passo a passo. Confira na tela o que está em “O que deve acontecer” e informe o resultado.</div>' +
          '<div class="lin"><button class="bt forte grande" id="olharSem">Conferir na tela ▶</button></div>'));
    const b = $g("ir"); if (b) b.onclick = () => { esconderCentro(); ir(0); };
    const o = $g("olhar"); if (o) o.onclick = () => { esconderCentro(); painelVoltar(); };
    const s = $g("olharSem"); if (s) s.onclick = () => { esconderCentro(); painelVoltar(true); };
  }
  function painelVoltar(semPassos){
    montar(); painel.style.display = "block"; painel.classList.add("gravando");
    titulo("🧪 Teste · " + nomeTela(), tarefa.nome);
    $g("corpo").innerHTML = (semPassos ? '<p class="txt">Confira na tela e depois informe o resultado.</p><div class="lin"><button class="bt ok" id="res">Dar o resultado ▶</button></div>'
      : '<p class="txt">Olhe a tela à vontade.</p><div class="lin"><button class="bt forte" id="res">▶ Voltar ao teste</button></div>');
    $g("res").onclick = () => { painel.classList.remove("gravando"); semPassos ? final(false) : inicio(); };
  }
  function ir(n){
    i = n; alvoEl = null; desde = Date.now(); acertou = false; erroAte = 0; lado = null; assinatura = ""; semNadaDesde = 0; bloqueio = null; fecharEl = null;
    if (i >= passos.length) return final(false);
    if (i < 0) return inicio();
    esconderCentro(); desenharLista(); atualizarBalao(true);
  }
  function avancouPeloClique(e){
    if (modo !== "guiar" || fim || i < 0 || dentroDoGuia(e.target) || acertou || bloqueio) return; // janela na frente: o clique é para fechá-la, não conta
    const p = passos[i]; if (!p || tipoDe(p) !== "clique") return;
    if (alvoEl && (alvoEl === e.target || alvoEl.contains(e.target))) {
      acertou = true; mao.style.display = "none"; atualizarBalao(true);
      const n = i + 1; setTimeout(() => { if (i === n - 1) ir(n); }, 700);
    } else if (alvoEl && !p.opcional) { // na preparação não reclama (a pessoa pode usar a busca da obra, rolar a lista…)
      erroAte = Date.now() + 2600; atualizarBalao(true);
      balao.classList.remove("treme"); void balao.offsetWidth; balao.classList.add("treme");
    }
  }
  /* 3.5: no modo ensinar, o clique no botão que grava não chega na página */
  const bloquearGravacao = e => {
    if (!ensinar || modo !== "guiar" || fim || i < 0 || i >= passos.length || dentroDoGuia(e.target)) return;
    const p = passos[i]; if (!p || !p.soMostrar || !alvoEl) return;
    if (alvoEl === e.target || alvoEl.contains(e.target)) {
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.type === "click") { erroAte = Date.now() + 2600; atualizarBalao(true); if (balao) { balao.classList.remove("treme"); void balao.offsetWidth; balao.classList.add("treme"); } }
    }
  };
  ["pointerdown", "mousedown", "mouseup", "click", "dblclick", "submit"].forEach(t => document.addEventListener(t, bloquearGravacao, true));
  document.addEventListener("keydown", ev => { if (ev.key === "Enter" || ev.key === " ") bloquearGravacao(ev); }, true);
  document.addEventListener("click", avancouPeloClique, true);
  document.addEventListener("change", e => { if (e.target && e.target.tagName === "SELECT") avancouPeloClique(e); }, true);

  function resultadoHtml(pre){
    return '<div class="rot">Seu comentário <span style="text-transform:none;letter-spacing:0;font-weight:600">(obrigatório se houver problema)</span></div>' +
      '<textarea id="com" rows="3" placeholder="O que você viu">' + esc(pre || "") + "</textarea>" +
      '<div class="lin"><button class="bt ok grande" id="okb">✅ Funcionou</button><button class="bt erro grande" id="errob">❌ Deu problema</button></div>';
  }
  function ligarResultado(){
    const ok = $g("okb"); if (!ok) return;
    const mandar = r => {
      const com = $g("com").value.replace(/\s+/g, " ").trim();
      if (r === "Deu problema" && (!com || com === problemaDoPasso.trim())) { const t = $g("com"); t.focus(); t.placeholder = "Escreva aqui o que deu problema"; t.style.borderColor = "#a33a3a"; return; }
      const foi = enviar({ tipo: "resultado", id: tarefa.id, resultado: r, comentario: com });
      const acoes = '<div class="lin" style="margin-top:6px"><button class="bt forte" id="volta">◀ Voltar para onde eu estava</button><span class="esp"></span>' + (foi ? '<button class="bt" id="denovo">Testar de novo</button>' : "") + '<button class="bt leve" id="sair">Fechar o guia</button></div>';
      mostrarCentro(foi
        ? '<div class="grande-ico">' + (r === "Funcionou" ? "✅" : "📝") + '</div><h2>' + (r === "Funcionou" ? "Teste anotado: funcionou" : "Problema anotado") + "</h2>" +
          '<p class="txt">O resultado foi para a <b>Gestão do Projeto</b>' + (r === "Funcionou" ? " e a tarefa passa para <b>Pronto</b>." : " e a tarefa volta para <b>Em andamento</b>.") + "</p>" +
          '<p class="sub">Você pode voltar para onde estava e olhar a tela de novo, ou fechar o guia. Se a Gestão do Projeto mostrar um aviso vermelho, o resultado não foi gravado: leia o motivo lá.</p>' + acoes
        : '<div class="grande-ico">⚠️</div><h2>Não foi possível enviar o resultado</h2><p class="txt">A tela da Gestão do Projeto foi fechada. Abra-a novamente e anote o resultado pelo botão 🧪.</p>' + acoes);
      const v = $g("volta"); if (v) v.onclick = voltarAoLugar;
      const d = $g("denovo"); if (d) d.onclick = inicio;
      const s = $g("sair"); if (s) s.onclick = () => { esconderCentro(); modo = null; };
    };
    ok.onclick = () => mandar("Funcionou");
    $g("errob").onclick = () => mandar("Deu problema");
  }
  function final(jaComProblema){
    fim = true; alvoEl = null; acertou = false; esconderDestaque();
    if (ensinar) { // 3.5: sem resultado, nada vai para a Gestão do Projeto
      if (painel) painel.style.display = "none";
      mostrarCentro('<div class="grande-ico">🎓</div><h2>Este é o caminho.</h2><p class="txt">Agora, faça de verdade quando precisar. Se tiver dúvida, pergunte novamente à assistente.</p>' +
        '<div class="lin"><button class="bt forte" id="denovoE">↺ Ver novamente</button><span class="esp"></span><button class="bt leve" id="sairE">Fechar</button></div>');
      $g("denovoE").onclick = inicio; $g("sairE").onclick = () => { esconderCentro(); modo = null; ensinar = false; };
      return;
    }
    mostrarCentro((jaComProblema
        ? '<span class="chip">Algo não ficou certo</span><h2>Conte o que você viu</h2><p class="txt">Complete o comentário e clique em <b>Deu problema</b>.</p>'
        : '<span class="chip verde">' + (passos.length ? "Passos concluídos" : "Informe o resultado") + '</span><h2>O resultado foi o esperado?</h2>') +
      (tarefa.como ? '<div class="rot">O que deveria acontecer</div><div class="esperado">' + esc(tarefa.como) + "</div>" : "") +
      resultadoHtml(jaComProblema ? problemaDoPasso : "") +
      (passos.length ? '<div class="lin" style="margin-top:6px"><button class="bt leve" id="volta">◀ Voltar aos passos</button></div>' : ""));
    const v = $g("volta"); if (v) v.onclick = () => { fim = false; problemaDoPasso = ""; ir(Math.max(0, Math.min(i, passos.length - 1))); };
    ligarResultado();
    if (jaComProblema) { const t = $g("com"); t.focus(); t.setSelectionRange(t.value.length, t.value.length); }
  }
  function voltarAoLugar(){ // 3.4: volta para onde a pessoa estava (último passo, igual ao "Voltar aos passos"); sem passos, volta ao painel
    fim = false; problemaDoPasso = "";
    if (passos.length) return ir(Math.max(0, Math.min(i, passos.length - 1)));
    esconderCentro(); painelVoltar(true);
  }

  /* ---------- GRAVAR (cada clique vira um passo) ---------- */
  function seletor(el, temAlvo){
    const unico = s => { try { return document.querySelectorAll(s).length === 1; } catch (e) { return false; } };
    if (el.id && unico("#" + CSS.escape(el.id))) return "#" + CSS.escape(el.id);
    for (const a of ["data-vista", "data-aba", "data-acao", "data-filtro", "data-painel", "data-nivel", "data-col", "name", "aria-label"]) {
      const v = el.getAttribute(a); if (!v) continue;
      let s = el.tagName.toLowerCase() + "[" + a + '="' + CSS.escape(v) + '"]'; if (unico(s)) return s;
      const pai = el.parentElement && el.parentElement.closest("[id]");
      if (pai) { s = "#" + CSS.escape(pai.id) + " " + s; if (unico(s)) return s; }
    }
    if (temAlvo) return "";
    const partes = []; let e = el;
    while (e && e !== document.body && partes.length < 6) {
      if (e.id && unico("#" + CSS.escape(e.id))) { partes.unshift("#" + CSS.escape(e.id)); break; }
      const irmaos = e.parentElement ? [...e.parentElement.children].filter(x => x.tagName === e.tagName) : [];
      partes.unshift(e.tagName.toLowerCase() + (irmaos.length > 1 ? ":nth-of-type(" + (irmaos.indexOf(e) + 1) + ")" : ""));
      e = e.parentElement;
    }
    return partes.join(" > ");
  }
  let piscaT = 0;
  function piscarGravado(el){
    try {
      const r = el.getBoundingClientRect();
      Object.assign(anel.style, { display: "block", left: (r.left - 6) + "px", top: (r.top - 6) + "px", width: (r.width + 12) + "px", height: (r.height + 12) + "px" });
      anel.classList.add("certo"); clearTimeout(piscaT); piscaT = setTimeout(() => { anel.style.display = "none"; anel.classList.remove("certo"); }, 700);
    } catch (x) {}
  }
  function gravarClique(e){
    if (modo !== "gravar" || dentroDoGuia(e.target)) return;
    try {
      const el = (e.target.closest && e.target.closest(CLICA)) || e.target;
      let alvo = /^(SELECT|INPUT|TEXTAREA)$/.test(el.tagName) ? "" : linha1(el); if (alvo.length > 60) alvo = alvo.slice(0, 60).trim();
      const p = { tipo: "clique", sel: seletor(el, !!alvo), alvo, dica: alvo ? "Clique em “" + alvo + "”" : "Clique no lugar marcado" };
      if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") p.dica = "Clique no campo" + (el.placeholder ? " “" + el.placeholder + "”" : "") + " e escreva";
      if (el.tagName === "SELECT") p.dica = "Escolha uma opção na lista";
      const u = gravados[gravados.length - 1];
      if (u && u.sel === p.sel && u.alvo === p.alvo) return;
      if (!p.sel && !p.alvo) return;
      gravados.push(p); piscarGravado(el); listaGravados();
    } catch (x) {}
  }
  document.addEventListener("click", gravarClique, true);
  function listaGravados(){
    montar(); esconderCentro(); painel.style.display = "block"; painel.classList.add("gravando"); painel.classList.remove("min");
    titulo("🎥 Gravando o passo a passo", tarefa.nome);
    $g("corpo").innerHTML = '<p class="txt">Faça o teste normalmente. <b>Cada clique vira um passo</b> (pisca em verde). Mude o texto se quiser deixar mais claro.</p>' +
      (gravados.length ? "<ol>" + gravados.map((p, k) => '<li><input data-k="' + k + '" value="' + esc(p.dica) + '"><button class="x" data-x="' + k + '" title="Tirar este passo">✕</button></li>').join("") + "</ol>"
        : '<div class="aviso">Nenhum clique gravado ainda.</div>') +
      '<p class="txt" style="margin-top:8px"><b>Passo de conferir</b> (sem clique)</p><div class="lin" style="margin-top:4px"><input id="txt" placeholder="Ex.: veja se o total bate com o SAP"><button class="bt" id="add">+ Incluir</button></div>' +
      '<div class="lin"><button class="bt forte" id="fimg"' + (gravados.length ? "" : " disabled") + '>Concluir e enviar</button><button class="bt leve" id="cancela">Cancelar</button></div>';
    raiz.querySelectorAll("input[data-k]").forEach(inp => inp.onchange = () => { gravados[+inp.dataset.k].dica = inp.value.trim() || gravados[+inp.dataset.k].dica; });
    raiz.querySelectorAll("[data-x]").forEach(b => b.onclick = () => { gravados.splice(+b.dataset.x, 1); listaGravados(); });
    $g("add").onclick = () => { const t = $g("txt").value.trim(); if (!t) return; gravados.push({ tipo: "ver", dica: t }); listaGravados(); };
    $g("cancela").onclick = () => { gravados = []; modo = "guiar"; inicio(); };
    $g("fimg").onclick = () => {
      const foi = enviar({ tipo: "passos", id: tarefa.id, passos: gravados });
      if (!foi) { $g("corpo").innerHTML = '<div class="aviso erro">A tela da Gestão do Projeto foi fechada, então não consegui enviar o passo a passo. Abra-a e grave de novo.</div>'; return; }
      passos = gravados; gravados = []; modo = "guiar";
      mostrarCentro('<div class="grande-ico">🎬</div><h2>Passo a passo gravado</h2><p class="txt">Foram ' + passos.length + ' passo(s), enviados para a Gestão do Projeto.</p>' +
        '<div class="lin"><button class="bt forte grande" id="ver">Ver o guia agora ▶</button></div>');
      $g("ver").onclick = inicio;
    };
  }

  /* ---------- conversa com a tela que abriu o teste ---------- */
  window.addEventListener("message", e => {
    const m = e.data; if (!m || m.app !== APP || m.tipo !== "iniciar") return;
    if (dono && e.source !== dono) return;
    clearInterval(pronto); pronto = null;
    tarefa = m.tarefa || { id: 0, nome: "Teste" }; passos = Array.isArray(m.passos) ? m.passos : []; gravados = [];
    ensinar = m.modo === "ensinar"; if (ensinar) passos = prepararEnsino(passos);
    modo = m.modo === "gravar" ? "gravar" : "guiar";
    const comecar = () => { montar(); modo === "gravar" ? listaGravados() : inicio(); };
    document.body ? comecar() : document.addEventListener("DOMContentLoaded", comecar);
  });
  /* 3.5: começar o modo ensinar (assistente) — na mesma tela, ou ao chegar com ensinar=1 */
  function comecarEnsino(t, lista){
    tarefa = Object.assign({ id: 0, nome: "Passo a passo" }, t || {}); passos = prepararEnsino(lista); gravados = [];
    ensinar = true; modo = "guiar";
    const vai = () => { montar(); inicio(); };
    document.body ? vai() : document.addEventListener("DOMContentLoaded", vai);
    return true;
  }
  window.UCGuiaEnsinar = comecarEnsino;
  if (comEnsinar) {
    let pac = null; try { pac = JSON.parse(localStorage.getItem("uc.assistente.ensinar") || "null"); localStorage.removeItem("uc.assistente.ensinar"); } catch (e) {}
    if (pac && Array.isArray(pac.passos) && Date.now() - (pac.quando || 0) < 5 * 60 * 1000) comecarEnsino(pac.tarefa, pac.passos);
    return;
  }
  if (!comGuia) return;
  (function avisarPronto(){
    if (!dono) {
      const sem = () => { montar(); mostrarCentro('<div class="grande-ico">🧪</div><h2>Modo de teste</h2><p class="txt">Esta tela foi aberta em modo de teste, mas não pelo botão 🧪 da <b>Gestão do Projeto</b>. Abra o teste por lá.</p><div class="lin"><button class="bt" id="sair">Fechar</button></div>'); $g("sair").onclick = esconderCentro; };
      document.body ? sem() : document.addEventListener("DOMContentLoaded", sem); return;
    }
    let n = 0; enviar({ tipo: "pronto" });
    pronto = setInterval(() => { if (++n > 150 || !enviar({ tipo: "pronto" })) { clearInterval(pronto); pronto = null; } }, 600);
  })();
})();
