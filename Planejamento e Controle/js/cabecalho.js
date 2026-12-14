/* =====================================================================
   CABEÇALHO ÚNICO DA PRODUÇÃO CONECTADA (09/12/2026) — PUBLICADO em 09/12/2026 (conversa "Publicações"):
   ligado em todas as páginas; ?cabecalho=0 desliga num navegador, ?cabecalho=1 liga de novo.
   (Texto abaixo é da fase de teste.)
   Pedido do Felipe: "O cabeçalho precisa ser padrão em todas as páginas e precisa ser melhor construído.
   Precisa ter um iconezinho levando até o início da Produção Conectada, outro levando até o início do módulo,
   e a opção de sair da conta."

   Como liga (enquanto está em teste):
   - Abrir qualquer tela com ?cabecalho=1 → liga neste navegador (fica guardado em localStorage "uc.cabecalho").
   - ?cabecalho=0 → desliga e volta o cabeçalho antigo. Sem ligar, NADA muda para quem usa.
   - Quem carrega este arquivo é o pre-carregar.js (só quando está ligado).

   O que faz:
   - Uma faixa verde única: logo (leva à tela inicial) · ícone Início · ícone Início do módulo ·
     trilha clicável (Produção Conectada › Central › Módulo › Tela) · etiqueta (EM TESTE…) ·
     espaço da página (ex.: pílula das pastas) · menu da conta (nome, Meu acesso, Sair da conta).
   - Tira o cabeçalho antigo da frente (.faixa-urba ou .topo-u), sem apagar: só esconde.
     O que a página tinha de extra ali (ex.: pílula das pastas) vem para a faixa nova.
   - Caminhos calculados a partir deste próprio arquivo: vale em qualquer profundidade de pasta.
   - Usa o login que já existe (UCAcesso.eu / sair / caminhoPainel). Não muda o acesso-login.js.
   - Classes com prefixo "ucc-" (não colide com .uca-btn do login nem com .ucx- da assistente).

   Cada página pode declarar os seus dados (sem mexer neste arquivo), de um destes jeitos:
     <meta name="uc-cabecalho" content='{"central":"Planejamento e Controle","modulo":"Rateio Backoffice","tela":"","situacao":"EM TESTE"}'>
     window.UC_CABECALHO = { modulo: "…", inicioModulo: "#btnInicio" };   (antes deste arquivo rodar)
   Sem declaração, ele lê do cabeçalho antigo da página e do nome das pastas.
   ===================================================================== */
(function () {
  'use strict';
  if (window.UCCabecalho) return;

  /* ---------- liga / desliga ---------- */
  const CH = 'uc.cabecalho';
  try {
    const q = new URLSearchParams(location.search).get('cabecalho');
    // PUBLICADO em 09/12/2026: ligado para todos. ?cabecalho=0 desliga neste navegador (volta o antigo); ?cabecalho=1 liga de novo.
    if (q === '1') localStorage.removeItem(CH);
    if (q === '0') localStorage.setItem(CH, '0');
    if (localStorage.getItem(CH) === '0') return;
  } catch (e) { }

  /* ---------- caminhos ---------- */
  const eu = document.currentScript && document.currentScript.src;
  const BASE = eu ? new URL('../../', eu) : new URL('./', location.href);      // pasta "00 - Projeto Urba Conectada"
  const url = rel => new URL(rel, BASE).href;
  const INICIO = url('Produ%C3%A7%C3%A3o%20Conectada.html');
  const LOGO = url('Planejamento%20e%20Controle/assets/urba-logo-branco.svg');
  const PAINEL_ACESSO = url('Planejamento%20e%20Controle/modulos/acesso/index.html');
  const semBarra = s => s.replace(/\/+$/, '');
  const dec = s => { try { return decodeURIComponent(s); } catch (e) { return s; } };
  // pedaços do endereço depois da pasta do projeto, ex.: ["Planejamento e Controle","modulos","rateio","index-teste.html"]
  const PARTES = (() => {
    const b = dec(semBarra(BASE.pathname)), p = dec(location.pathname);
    return p.toLowerCase().indexOf(b.toLowerCase()) === 0 ? p.slice(b.length).split('/').filter(Boolean) : [];
  })();
  const arquivo = (PARTES[PARTES.length - 1] || '').toLowerCase();
  const NA_INICIAL = PARTES.length === 1 && /\.html?$/i.test(arquivo);
  const AREA = PARTES.length > 1 ? PARTES[0] : '';
  const NO_MODULO = PARTES.length > 3 && PARTES[1] === 'modulos';
  const MODULO_PASTA = NO_MODULO ? PARTES[2] : '';
  const parte = s => encodeURIComponent(s);
  const CENTRAL = AREA ? url(parte(AREA) + '/index.html') : '';
  const INICIO_MODULO = NO_MODULO ? url(parte(AREA) + '/modulos/' + parte(MODULO_PASTA) + '/index.html') : '';
  const NA_CENTRAL = !!AREA && PARTES.length === 2 && /^index(-teste)?\.html?$/.test(arquivo);
  // na página de entrada do módulo (index.html ou a cópia index-teste.html)
  const NA_ENTRADA_MODULO = NO_MODULO && PARTES.length === 4 && /^index(-[\w-]+)?\.html?$/.test(arquivo);

  /* ---------- ícones (mesmo traço do icones.js; os que ainda não existem lá estão aqui) ---------- */
  const PROPRIOS = {
    casa: '<path d="M2.4 7.3L8 2.5l5.6 4.8M3.9 6.1v6.7q0 1 1 1h2.2V10.3h1.8v3.5h2.2q1 0 1-1V6.1"/>',
    modulo: '<rect x="2" y="2" width="5" height="5" rx="1.3"/><rect x="9" y="2" width="5" height="5" rx="1.3"/><rect x="2" y="9" width="5" height="5" rx="1.3"/><rect x="9" y="9" width="5" height="5" rx="1.3"/>',
    usuario: '<circle cx="8" cy="5.5" r="2.8"/><path d="M2.7 14q.5-4.4 5.3-4.4t5.3 4.4"/>',
    sair: '<path d="M6.6 2.5H4.1q-1.3 0-1.3 1.3v8.4q0 1.3 1.3 1.3h2.5M10.3 5l3 3-3 3M13.2 8H6.3"/>',
    'chev-b': '<path d="M4.5 6.2L8 9.8l3.5-3.6"/>',
    'chev-d': '<path d="M6.2 4.5L9.8 8l-3.6 3.5"/>',
    cadeado: '<rect x="2.8" y="7.2" width="10.4" height="7" rx="1.6"/><path d="M5.2 7.2V5.4a2.8 2.8 0 0 1 5.6 0v1.8M8 10v1.4"/>',
    desfazer: '<path d="M5.6 3.4L2.6 6.4l3 3M2.9 6.4h6.4a3.7 3.7 0 0 1 0 7.4H7"/>'
  };
  const ic = nome => '<svg class="ucc-i" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' + (PROPRIOS[nome] || '') + '</svg>';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const limpa = s => String(s || '').replace(/[←→›»·]/g, ' ').replace(/\s+/g, ' ').trim();

  /* ---------- estilo ---------- */
  function estilo() {
    if (document.getElementById('ucc-estilo')) return;
    const st = document.createElement('style'); st.id = 'ucc-estilo';
    st.textContent = `
.ucc{flex:none;position:relative;z-index:60;height:48px;box-sizing:border-box;background:#195042;color:#fff;border-bottom:2px solid #F39530;display:flex;align-items:center;gap:10px;padding:0 16px;font-family:'Averta Std','Averta','Segoe UI',Arial,sans-serif;font-size:13px;line-height:1.2;-webkit-font-smoothing:antialiased}
.ucc *{box-sizing:border-box}
.ucc a{color:inherit;text-decoration:none}
.ucc .ucc-i{width:16px;height:16px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;overflow:visible}
.ucc-logo{display:flex;align-items:center;gap:9px;padding-right:4px;white-space:nowrap}
.ucc-logo img{height:20px;width:auto;display:block}
.ucc-logo span{font-size:11px;font-weight:700;letter-spacing:.09em;color:#CFE0D3}
.ucc-sep{width:1px;height:22px;background:rgba(255,255,255,.22);flex:none}
.ucc-ic{width:32px;height:32px;border-radius:9px;display:inline-flex;align-items:center;justify-content:center;color:#CFE0D3;background:transparent;border:0;cursor:pointer;flex:none;transition:background .15s,color .15s}
.ucc-ic:hover,.ucc-ic:focus-visible{background:rgba(255,255,255,.12);color:#fff;outline:none}
.ucc-trilha{display:flex;align-items:center;gap:4px;min-width:0;overflow:hidden;white-space:nowrap;color:#9FC2B2;font-size:12.5px}
.ucc-trilha a,.ucc-trilha button{color:#9FC2B2;background:none;border:0;padding:3px 4px;border-radius:6px;font:inherit;cursor:pointer;overflow:hidden;text-overflow:ellipsis}
.ucc-trilha a:hover,.ucc-trilha button:hover{color:#fff;background:rgba(255,255,255,.08)}
.ucc-trilha .ucc-atual{color:#fff;font-weight:600;font-size:14px;overflow:hidden;text-overflow:ellipsis;padding:3px 4px}
.ucc-trilha .ucc-i{width:12px;height:12px;opacity:.55}
.ucc-tag{font-size:10px;font-weight:700;letter-spacing:.08em;border-radius:100px;padding:2px 9px;border:1px solid #9FC2B2;color:#CFE0D3;white-space:nowrap;flex:none}
.ucc-tag--teste{border-color:#F39530;color:#F8C27E}
.ucc-esp{flex:1;min-width:8px}
.ucc-extra{display:flex;align-items:center;gap:8px;flex:none}
.ucc-conta{position:relative;flex:none}
.ucc-conta-bt{display:flex;align-items:center;gap:7px;height:34px;padding:0 10px 0 6px;border-radius:100px;border:1px solid rgba(255,255,255,.28);background:transparent;color:#fff;font:inherit;font-size:12.5px;cursor:pointer}
.ucc-conta-bt:hover,.ucc-conta-bt[aria-expanded="true"]{background:rgba(255,255,255,.1)}
.ucc-av{width:24px;height:24px;border-radius:50%;background:#F39530;color:#1d2a26;font-weight:700;font-size:11px;display:inline-flex;align-items:center;justify-content:center;flex:none}
.ucc-menu{position:absolute;right:0;top:calc(100% + 8px);min-width:240px;background:#fff;color:#1d2a26;border-radius:12px;box-shadow:0 12px 32px rgba(0,0,0,.22);padding:6px;display:none;z-index:2147483000}
.ucc-menu.aberto{display:block}
.ucc-menu .ucc-quem{padding:10px 12px 10px;border-bottom:1px solid #eee6dd;margin-bottom:4px}
.ucc-menu .ucc-quem b{display:block;font-size:13.5px;color:#195042}
.ucc-menu .ucc-quem small{display:block;font-size:11.5px;color:#6b746f;margin-top:2px;overflow:hidden;text-overflow:ellipsis}
.ucc-menu a,.ucc-menu button{display:flex;align-items:center;gap:10px;width:100%;padding:9px 12px;border:0;background:none;border-radius:8px;font:inherit;font-size:13px;color:#1d2a26;text-align:left;cursor:pointer}
.ucc-menu a:hover,.ucc-menu button:hover{background:#FAF7F3}
.ucc-menu .ucc-i{color:#2F6E5A}
.ucc-menu .ucc-sair{color:#9b2c1f}.ucc-menu .ucc-sair .ucc-i{color:#9b2c1f}
.ucc-menu .ucc-linha{height:1px;background:#eee6dd;margin:4px 6px}
.ucc-menu .ucc-pq{font-size:11.5px;color:#6b746f}
body.ucc-on .ucc-velho{display:none!important}
body.ucc-on .uca-eu{display:none!important}
@media (max-width:760px){
 .ucc{padding:0 10px;gap:6px}
 .ucc-logo span,.ucc-tag,.ucc-conta-bt .ucc-nome,.ucc-conta-bt>.ucc-i{display:none}
 .ucc-trilha .ucc-meio{display:none}
 .ucc-conta-bt{padding:0 4px;border:0}
 .ucc-extra .pilula-u{display:none}
}
@media print{.ucc{display:none!important}}`;
    (document.head || document.documentElement).appendChild(st);
  }

  /* ---------- dados da página ---------- */
  function declarados() {
    let d = {};
    const m = document.querySelector('meta[name="uc-cabecalho"]');
    if (m) { try { d = JSON.parse(m.getAttribute('content') || '{}'); } catch (e) { } }
    if (window.UC_CABECALHO && typeof window.UC_CABECALHO === 'object') d = Object.assign({}, d, window.UC_CABECALHO);
    return d;
  }
  function dadosDaPagina(velho) {
    const d = declarados(), r = { central: d.central, modulo: d.modulo, tela: d.tela, situacao: d.situacao, inicioModulo: d.inicioModulo };
    if (velho && velho.classList.contains('faixa-urba')) {
      const tr = velho.querySelector('.faixa-urba__trilha');
      const itens = tr ? Array.prototype.filter.call(tr.querySelectorAll('a, .faixa-urba__nome, b, strong'), x => limpa(x.textContent)) : [];
      const textos = itens.map(x => limpa(x.textContent));
      // trilha antiga que já começa pelo nome da ferramenta (ex.: Obras, Relacionamento com Cliente): o cabeçalho novo já mostra esse início
      while (textos.length && /^produção conectada$/i.test(textos[0])) textos.shift();
      if (!r.central && textos.length) r.central = textos[0];
      if (!r.modulo && textos.length > 1) r.modulo = textos[1];
      if (!r.tela && textos.length > 2) r.tela = textos.slice(2).join(' · ');
      if (!r.modulo && textos.length === 1 && NO_MODULO) r.modulo = textos[0];
      const bt = velho.querySelector('button.faixa-urba__nome');
      if (!r.inicioModulo && bt) r._botaoInicio = bt;
      const tag = velho.querySelector('.faixa-urba__tag');
      if (!r.situacao && tag) r.situacao = limpa(tag.textContent);
    }
    if (!r.central && AREA) {
      const tr = document.querySelector('.hero-c .trilha b');
      r.central = tr ? limpa(tr.textContent) : AREA;
    }
    if (!r.modulo && NO_MODULO) {
      const t = limpa((document.title || '').split(/\s[—–-]\s|\|/)[0]);
      r.modulo = t || MODULO_PASTA;
    }
    if (!r.situacao && /-teste\.html?$/.test(arquivo)) r.situacao = 'EM TESTE';
    return r;
  }

  /* ---------- montar ---------- */
  let faixa = null, dados = null;
  function montar() {
    if (faixa || !document.body) return;
    estilo();
    const velho = document.querySelector('.faixa-urba') || document.querySelector('.topo-u');
    dados = dadosDaPagina(velho);

    faixa = document.createElement('header');
    faixa.className = 'ucc'; faixa.setAttribute('role', 'banner'); faixa.id = 'ucCabecalho';

    const html = [];
    html.push('<a class="ucc-logo" href="' + INICIO + '" title="Início da Produção Conectada"><img src="' + LOGO + '" alt="Urba"><span>PRODUÇÃO CONECTADA</span></a>');
    html.push('<span class="ucc-sep"></span>');
    if (!NA_INICIAL) html.push('<a class="ucc-ic" data-ucc="inicio" href="' + INICIO + '" title="Início da Produção Conectada" aria-label="Início da Produção Conectada">' + ic('casa') + '</a>');
    if (NO_MODULO) html.push('<a class="ucc-ic" data-ucc="modulo" href="' + INICIO_MODULO + '" title="Início do módulo ' + esc(dados.modulo) + '" aria-label="Início do módulo">' + ic('modulo') + '</a>');
    else if (AREA && !NA_CENTRAL) html.push('<a class="ucc-ic" data-ucc="modulo" href="' + CENTRAL + '" title="Central ' + esc(dados.central) + '" aria-label="Central">' + ic('modulo') + '</a>');

    // trilha
    const t = [], sep = ic('chev-d');
    if (NA_INICIAL) t.push('<span class="ucc-atual">Início</span>');
    else {
      t.push('<a class="ucc-meio" href="' + INICIO + '">Produção Conectada</a>');
      if (AREA) {
        if (NA_CENTRAL) t.push('<span class="ucc-meio">' + sep + '</span><span class="ucc-atual">' + esc(dados.central) + '</span>');
        else t.push('<span class="ucc-meio">' + sep + '</span><a class="ucc-meio" data-ucc="central" href="' + CENTRAL + '">' + esc(dados.central) + '</a>');
      }
      if (NO_MODULO) {
        if (dados.tela) t.push('<span class="ucc-meio">' + sep + '</span><a class="ucc-meio" data-ucc="modulo-trilha" href="' + INICIO_MODULO + '">' + esc(dados.modulo) + '</a><span class="ucc-meio">' + sep + '</span><span class="ucc-atual">' + esc(dados.tela) + '</span>');
        else t.push('<span class="ucc-meio">' + sep + '</span><button type="button" class="ucc-atual" data-ucc="modulo-trilha" title="Voltar ao início do módulo">' + esc(dados.modulo) + '</button>');
      } else if (AREA && !NA_CENTRAL) {
        t.push('<span class="ucc-meio">' + sep + '</span><span class="ucc-atual">' + esc(dados.tela || limpa((document.title || '').split(/\s[—–-]\s|\|/)[0])) + '</span>');
      }
    }
    html.push('<nav class="ucc-trilha" aria-label="Onde você está">' + t.join('') + '</nav>');
    if (dados.situacao) html.push('<span class="ucc-tag' + (/teste/i.test(dados.situacao) ? ' ucc-tag--teste' : '') + '">' + esc(dados.situacao.toUpperCase()) + '</span>');
    html.push('<span class="ucc-esp"></span><span class="ucc-extra"></span><span class="ucc-conta"></span>');
    faixa.innerHTML = html.join('');

    // início do módulo: na própria entrada do módulo, volta à primeira tela dele (sem recarregar quando a página tem o botão)
    const irInicioModulo = ev => {
      if (dados.inicioModulo) { const b = document.querySelector(dados.inicioModulo); if (b) { ev.preventDefault(); b.click(); return; } }
      if (NA_ENTRADA_MODULO) {
        ev.preventDefault();
        if (dados._botaoInicio) { dados._botaoInicio.click(); return; }
        location.href = location.pathname + location.search;       // a própria entrada (mantém a cópia de teste)
        return;
      }
      if (ev.currentTarget.tagName === 'BUTTON') location.href = INICIO_MODULO;
    };
    faixa.querySelectorAll('[data-ucc="modulo"],[data-ucc="modulo-trilha"]').forEach(a => { if (NO_MODULO) a.addEventListener('click', irInicioModulo); });

    // traz o que a página tinha de extra no cabeçalho antigo (ex.: pílula das pastas, "Uso interno")
    const extra = faixa.querySelector('.ucc-extra');
    if (velho) {
      const caixa = velho.classList.contains('topo-u') ? (velho.querySelector('.dir') || velho) : velho;
      Array.prototype.slice.call(caixa.children).forEach(x => {
        if (x.matches('.logo, .voltar-u, .uca-eu, [class^="faixa-urba__"], [class*=" faixa-urba__"], .dir')) return;
        extra.appendChild(x);
      });
      velho.classList.add('ucc-velho');
    }

    if (velho) velho.parentNode.insertBefore(faixa, velho);
    else document.body.insertBefore(faixa, document.body.firstChild);
    document.body.classList.add('ucc-on');
    conta();
  }

  /* ---------- menu da conta ---------- */
  function usuario() { try { return window.UCAcesso && UCAcesso.eu ? UCAcesso.eu() : null; } catch (e) { return null; } }
  function conta() {
    if (!faixa) return;
    const caixa = faixa.querySelector('.ucc-conta'), u = usuario();
    const chave = u ? String(u.id) : '';
    if (caixa.getAttribute('data-quem') === chave) return;
    caixa.setAttribute('data-quem', chave);
    if (!u) { caixa.innerHTML = ''; return; }
    const nome = String(u.nome || u.email || ''), primeiro = nome.split(' ')[0];
    const iniciais = nome.split(' ').filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase();
    let painel = PAINEL_ACESSO; try { painel = (UCAcesso.caminhoPainel && UCAcesso.caminhoPainel()) || PAINEL_ACESSO; } catch (e) { }
    caixa.innerHTML =
      '<button type="button" class="ucc-conta-bt" aria-haspopup="menu" aria-expanded="false" title="Sua conta">' +
        '<span class="ucc-av">' + esc(iniciais || '?') + '</span><span class="ucc-nome">' + esc(primeiro) + '</span>' + ic('chev-b') + '</button>' +
      '<div class="ucc-menu" role="menu">' +
        '<div class="ucc-quem"><b>' + esc(nome) + '</b><small>' + esc(u.email || '') + '</small></div>' +
        '<a role="menuitem" href="' + esc(painel) + '" data-ucc="meu-acesso">' + ic('cadeado') + 'Meu acesso</a>' +
        '<a role="menuitem" href="' + INICIO + '">' + ic('casa') + 'Início da Produção Conectada</a>' +
        '<div class="ucc-linha"></div>' +
        '<button type="button" role="menuitem" class="ucc-sair" data-ucc="sair">' + ic('sair') + 'Sair da conta</button>' +
      '</div>';
    const bt = caixa.querySelector('.ucc-conta-bt'), menu = caixa.querySelector('.ucc-menu');
    const abrir = sim => { menu.classList.toggle('aberto', sim); bt.setAttribute('aria-expanded', sim ? 'true' : 'false'); };
    bt.addEventListener('click', ev => { ev.stopPropagation(); abrir(!menu.classList.contains('aberto')); });
    document.addEventListener('click', ev => { if (!caixa.contains(ev.target)) abrir(false); });
    document.addEventListener('keydown', ev => { if (ev.key === 'Escape') abrir(false); });
    caixa.querySelector('[data-ucc="sair"]').addEventListener('click', () => {
      try { UCAcesso.sair(); } catch (e) { }
      location.reload();
    });
  }

  /* o login chama UCAcesso.mostrarUsuario() depois de entrar: aproveitamos a mesma hora para mostrar a conta */
  function ligarAoLogin() {
    const A = window.UCAcesso;
    if (!A || !A.mostrarUsuario || A.mostrarUsuario.__ucc) return;
    const orig = A.mostrarUsuario;
    A.mostrarUsuario = function () { const r = orig.apply(this, arguments); try { montar(); conta(); } catch (e) { } return r; };
    A.mostrarUsuario.__ucc = true;
  }

  window.UCCabecalho = { montar, conta, dados: () => dados, ligado: true };
  ligarAoLogin();
  const pronto = () => { try { ligarAoLogin(); montar(); conta(); } catch (e) { console.warn('cabecalho', e); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pronto); else pronto();
  addEventListener('load', pronto);
  addEventListener('storage', ev => { if (ev.key === 'uc.acesso.sessao') { try { conta(); } catch (e) { } } });
})();
