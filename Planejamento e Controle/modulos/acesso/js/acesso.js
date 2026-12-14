/* =====================================================================
   GOVERNANÇA DE ACESSO — painel (versão de verdade, 17/11/2026)
   Feito a partir do esboço "Esboços\Governança de acesso\governanca.js".
   As regras (quem pode o quê), a senha, a sessão e a gravação ficam em js\acesso-login.js (UCAcesso),
   o mesmo arquivo que as outras páginas vão usar. Aqui fica só a tela.
   Toda mudança grava em Banco de dados\_Comum\ na hora (com a versão anterior em _Comum\_anteriores)
   e entra no Histórico de acessos.
   ===================================================================== */
(function () {
  'use strict';
  const A = window.UCAcesso, R = A && A.regras, D = A && A.dados;
  const $ = s => document.querySelector(s);
  if (!A || !window.UCPastas) { document.getElementById('app').innerHTML = '<div class="vazio-grande">Faltam arquivos da página (acesso-pastas.js ou acesso-login.js). Abra pela Central do Planejamento e Controle.</div>'; return; }
  const esc = A.esc, PERFIS = A.PERFIS, SIT = A.SIT, NIVEL = A.NIVEL;
  const LOGO = '../../assets/urba-logo-branco.svg';

  let aba = 'inicio';
  let sel = null, rasc = null, rascPerfil = null, rascBase = '';  // pessoa aberta no editor
  let abertos = {};
  let filtroTxt = '', filtroSit = 'todos';
  let pedidoRasc = null;       // "pedir acesso" e cadastro
  let cad = null;              // cadastro em andamento { email, nome, erro }
  let reg = { mod: '', sub: '', pessoa: '', periodo: '30', busca: '' };
  let REG = null, regLendo = false;   // Registro de edições (lido na primeira vez que precisa)
  let ocupado = false;

  /* ---------- utilidades ---------- */
  const eu = () => A.eu();
  function dataBR(iso) { if (!iso) return ''; const d = new Date(iso); return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }
  function avisar(txt, ruim) { const a = $('#aviso'); a.textContent = txt; a.className = 'aviso' + (ruim ? ' ruim' : ''); a.hidden = false; clearTimeout(avisar.t); avisar.t = setTimeout(() => { a.hidden = true; }, ruim ? 6000 : 3800); }
  function primeiroNome(n) { return String(n || '').split(/[ ·]/)[0]; }
  function marcarIndeterminados() { document.querySelectorAll('input[data-ind]').forEach(i => { i.indeterminate = true; }); }
  function setOcupado(s) { ocupado = s; document.body.classList.toggle('ocupado', s); }

  /* Faz uma mudança: grava as tabelas (UCAcesso.alterar) e depois anota no Histórico o que fn deixou em H. */
  let H = [];
  async function fazer(tabelas, fn, okMsg, o) {
    if (ocupado) return false;
    setOcupado(true);
    try {
      await A.alterar(tabelas, DD => { H = []; return fn(DD); }, o);
      for (const h of H) { try { await A.anotar(h[0], h[1], h[2], h[3]); } catch (e) { avisar('Gravado, mas não consegui anotar no Histórico: ' + e.message, true); } }
      if (okMsg) avisar(typeof okMsg === 'function' ? okMsg() : okMsg);
      return true;
    } catch (e) { avisar(e.message, true); return false; }
    finally { setOcupado(false); render(); }
  }

  /* =====================================================================
     ENTRADA
     ===================================================================== */
  async function iniciar() {
    $('#app').innerHTML = '';
    await A.entrar({ cadastro: abrirCadastro });
    depoisDeEntrar();
  }
  function depoisDeEntrar() {
    aba = 'inicio'; sel = null; rasc = null; pedidoRasc = null; cad = null; REG = null; abertos = {};
    render();
    if (window.UC && UC.depoisDaTela) UC.depoisDaTela(() => { if (R.ehAprovador(eu() || {})) garantirReg(); });
  }
  function sair() { A.sair(); iniciar(); }

  /* ---------- cadastro (e-mail que ainda não está na lista) ---------- */
  function abrirCadastro(email) { cad = { email: email, nome: '', erro: '' }; pedidoRasc = { todos: false, mod: {} }; abertos = {}; renderCadastro(); }
  function camposSenha() {
    const min = +A.parametro('senha_minimo') || 8;
    return '<label class="campo"><span>Senha</span><input id="fNova" type="password" autocomplete="new-password" required><div class="dica" id="dNova">Mínimo de ' + min + ' caracteres, com letras e números.</div></label>' +
      '<label class="campo"><span>Confirme a senha</span><input id="fConf" type="password" autocomplete="new-password" required><div class="dica" id="dConf"></div></label>';
  }
  function renderCadastro() {
    const guardado = {}; ['fNome', 'fNova', 'fConf'].forEach(id => { const i = document.getElementById(id); if (i) guardado[id] = i.value; });
    const h = '<div class="marca"><span><img src="' + LOGO + '" alt="Urba"></span><b>PRODUÇÃO CONECTADA</b></div>' +
      '<h1>Primeiro acesso</h1><p class="sub">Não encontramos este e-mail. Faça o seu cadastro e escolha o que você precisa usar. O pedido vai para quem cuida de cada módulo aprovar.</p>' +
      '<div class="quem-email">✉ <b>' + esc(cad.email) + '</b><button type="button" class="link" data-a="cad-trocar">trocar</button></div>' +
      (cad.erro ? '<div class="erro">' + esc(cad.erro) + '</div>' : '') +
      '<form data-f="cadastro"><label class="campo"><span>Seu nome completo</span><input id="fNome" autocomplete="name" required value="' + esc(cad.nome) + '"></label>' + camposSenha() +
      '<div class="campo"><span>Quais módulos você precisa?</span><div class="dica">Marque o módulo inteiro ou abra (▸) para escolher só alguns submódulos. Ao lado, diga se você só precisa <b>ver</b> ou se vai <b>trabalhar</b> (editar).</div>' +
      htmlArvore(pedidoRasc, { modo: 'pedido' }) + '</div>' +
      '<div class="linha-botoes"><button class="btn">Cadastrar e enviar pedido</button></div></form>';
    $('#app').innerHTML = '<section class="entrada cheia"><div class="cartao-login largo">' + h + '</div></section>';
    Object.keys(guardado).forEach(id => { const i = document.getElementById(id); if (i) i.value = guardado[id]; });
    ligarSenhaAoVivo(); if (guardado.fNova !== undefined) $('#fNova').oninput();
    marcarIndeterminados();
    if (!guardado.fNome) $('#fNome').focus();
  }
  function ligarSenhaAoVivo() {
    const n = $('#fNova'), c = $('#fConf'); if (!n) return;
    const min = +A.parametro('senha_minimo') || 8;
    function ver() {
      const e = n.value ? A.regraSenha(n.value) : '';
      $('#dNova').className = 'dica ' + (n.value ? (e ? 'ruim' : 'ok') : '');
      $('#dNova').textContent = n.value ? (e || 'Senha boa ✓') : 'Mínimo de ' + min + ' caracteres, com letras e números.';
      $('#dConf').className = 'dica ' + (c.value ? (c.value === n.value ? 'ok' : 'ruim') : '');
      $('#dConf').textContent = c.value ? (c.value === n.value ? 'As duas senhas são iguais ✓' : 'As senhas não são iguais.') : '';
    }
    n.oninput = ver; c.oninput = ver;
  }
  async function enviarCadastro() {
    if (ocupado) return;
    const nome = $('#fNome').value.trim(), n = $('#fNova').value, c = $('#fConf').value;
    cad.nome = nome; cad.erro = '';
    if (nome.length < 5 || nome.indexOf(' ') < 0) cad.erro = 'Digite o nome completo (nome e sobrenome).';
    else if (A.regraSenha(n)) cad.erro = A.regraSenha(n);
    else if (n !== c) cad.erro = 'A confirmação não é igual à senha.';
    const lista = pedidosDoRascunho(pedidoRasc);
    if (!cad.erro && !lista.length) cad.erro = 'Marque pelo menos um módulo que você precisa.';
    if (cad.erro) return renderCadastro();
    setOcupado(true);
    try {
      const r = await A.resumoSenha(n), email = cad.email;
      await A.alterar(['usuario', 'pedido'], DD => {
        if (DD.usuario.some(u => u.email === email)) return 'Esse e-mail acabou de ser cadastrado. Volte e entre com ele.';
        const uid = A.maxId(DD.usuario) + 1;
        DD.usuario.push({ id: uid, email: email, nome: nome, perfil: 'usuario', situacao: 'pendente', senha_hash: r.hash, senha_sal: r.sal, senha_iter: r.iter, trocar_senha: false, ultimo_acesso: '' });
        let pid = A.maxId(DD.pedido);
        lista.forEach(p => DD.pedido.push({ id: ++pid, usuario_id: uid, tipo: 'modulo', modulo_id: p.modulo_id, submodulos: p.submodulos, nivel: p.nivel, situacao: 'aguardando', decidido_em: '', decidido_por: '', obs: '' }));
      }, { ator: email });
      try { await A.anotar('Cadastrou-se e pediu acesso', email, lista.map(R.descPedido).join(' · '), '', nome); } catch (e) { }
      const msg = '<b>Para quem foi:</b><br>' + lista.map(p => '• ' + esc(R.descPedido(p)) + ' → ' + esc(R.quemDecide(p.modulo_id))).join('<br>') +
        '<br><br>Assim que alguém aprovar, entre novamente com o seu e-mail e a sua senha.';
      cad = null; pedidoRasc = null; $('#app').innerHTML = '';
      setOcupado(false);
      await A.mostrarEnviado(msg, { cadastro: abrirCadastro });
      depoisDeEntrar();
    } catch (e) { setOcupado(false); cad.erro = e.message; renderCadastro(); }
  }

  /* pedido: rascunho da árvore → lista de pedidos (um por módulo e nível) */
  function pedidosDoRascunho(r) {
    const out = [];
    R.modsAtivos().forEach(m => {
      const x = r.mod[m.id]; if (!x) return;
      if (x.todos) { out.push({ modulo_id: m.id, submodulos: '*', nivel: x.todos }); return; }
      const por = {};
      Object.keys(x.subs).forEach(sid => { const n = x.subs[sid]; if (n) (por[n] = por[n] || []).push(sid); });
      ['editar', 'ver'].forEach(n => { if (por[n]) out.push({ modulo_id: m.id, submodulos: por[n], nivel: n }); });
    });
    return out;
  }

  /* =====================================================================
     ÁRVORE DE MÓDULOS (cadastro, "pedir mais" e editor) — o.modo: 'pedido' | 'editar'
     ===================================================================== */
  function selNivel(x, attrs, val, desab) {
    const v = val || R.padrao();
    return '<select class="niv niv-' + v + '" data-x="' + x + '"' + attrs + (desab ? ' disabled' : '') + ' title="Só ver = abre e consulta, mas não grava nada. Pode trabalhar = pode editar e gravar.">' +
      (v === 'misto' ? '<option value="misto" selected disabled>◐ Misto</option>' : '') +
      '<option value="editar"' + (v === 'editar' ? ' selected' : '') + '>' + NIVEL.editar + '</option>' +
      '<option value="ver"' + (v === 'ver' ? ' selected' : '') + '>' + NIVEL.ver + '</option></select>';
  }
  function htmlArvore(r, o) {
    const mods = R.modsAtivos(), ator = eu();
    const editavel = mid => o.modo === 'pedido' ? true : (!o.travaTudo && R.administra(ator, mid));
    const geralGlobal = o.modo === 'editar' && R.ehGeral(ator) && !o.travaTudo;
    const edits = mods.filter(m => editavel(m.id));
    const tOn = geralGlobal ? !!r.todos : (edits.length > 0 && edits.every(m => R.estadoMod(r, m.id) === 'sim'));
    const tPar = !tOn && edits.some(m => R.estadoMod(r, m.id) !== 'nao');
    const rot = o.travaTudo ? 'Acesso a tudo pelo perfil (pode trabalhar em tudo)' : (geralGlobal ? 'Todos os módulos <small>(inclui os que forem criados depois)</small>'
      : (o.modo === 'pedido' ? 'Todos os módulos' : 'Todos os módulos que você administra'));
    let h = '<div class="arvore" data-arv="' + o.modo + '">';
    h += '<div class="arv-todos"><label><input type="checkbox" data-x="todos"' + (tOn || o.travaTudo ? ' checked' : '') + (tPar ? ' data-ind="1"' : '') + (o.travaTudo || !edits.length ? ' disabled' : '') + '> ' + rot + '</label>' +
      (geralGlobal && r.todos ? selNivel('nivt', '', r.todos, false) : '') + '</div>';
    mods.forEach(m => {
      const subs = R.subsDe(m.id), x = r.mod[m.id] || null, ed = editavel(m.id);
      const st = o.travaTudo ? 'sim' : R.estadoMod(r, m.id);
      const bloqSub = o.travaTudo || !!r.todos || (x && x.admin) || !ed;
      const aberto = abertos[o.modo + m.id];
      const conta = o.travaTudo ? 'todos' : R.textoMod(r, m.id);
      h += '<div class="arv-mod' + (ed ? '' : ' trava') + '">';
      h += '<div class="arv-linha"><button type="button" class="seta' + (subs.length ? '' : ' vazia') + '" data-x="abrir" data-m="' + m.id + '" title="Ver submódulos">' + (aberto ? '▾' : '▸') + '</button>' +
        '<label><input type="checkbox" data-x="mod" data-m="' + m.id + '"' + (st === 'sim' ? ' checked' : '') + (st === 'parcial' ? ' data-ind="1"' : '') + (!ed || r.todos || o.travaTudo ? ' disabled' : '') + '> ' + esc(m.nome) + '</label>' +
        '<span class="conta-sub' + (st === 'sim' ? ' tudo' : '') + '">' + esc(conta || (subs.length ? '0 de ' + subs.length : '')) + '</span>';
      if (st !== 'nao' && !o.travaTudo) h += selNivel('nivm', ' data-m="' + m.id + '"', R.nivelMod(r, m.id), !ed || !!r.todos || (x && x.admin));
      if (o.modo === 'editar') {
        const podeAdm = ed && !o.travaTudo;
        h += '<label class="adm-tog' + (podeAdm ? '' : ' off') + '" title="Quem administra aprova pedidos deste módulo, trabalha nele inteiro e pode dar acesso a outras pessoas (inclusive nomear outro administrador do módulo).">' +
          '<input type="checkbox" data-x="adm" data-m="' + m.id + '"' + ((x && x.admin) || o.travaTudo ? ' checked' : '') + (podeAdm ? '' : ' disabled') + '> Administra</label>';
      }
      if (!ed && o.modo === 'editar' && !o.travaTudo) h += '<span class="motivo-trava">você não administra</span>';
      h += '</div>';
      if (aberto && subs.length) {
        const tSubOn = st === 'sim' && (o.travaTudo || !!r.todos || (x && (x.todos || x.admin)));
        h += '<div class="arv-subs"><label class="sub-todos"><input type="checkbox" data-x="modtodos" data-m="' + m.id + '"' + (tSubOn ? ' checked' : '') + (st === 'parcial' || (st === 'sim' && !tSubOn) ? ' data-ind="1"' : '') + (bloqSub ? ' disabled' : '') + '> Todos os submódulos de ' + esc(m.nome) + ' <small style="font-weight:400;color:#6b7671">(inclui os novos)</small></label>';
        subs.forEach(s => {
          const nv = o.travaTudo ? 'editar' : R.nivelSub(r, m.id, s.id);
          h += '<div class="sub-item"><label><input type="checkbox" data-x="sub" data-m="' + m.id + '" data-s="' + s.id + '"' + (nv ? ' checked' : '') + (bloqSub ? ' disabled' : '') + '> ' + esc(s.nome) + '</label>' +
            (nv && !o.travaTudo ? selNivel('nivs', ' data-m="' + m.id + '" data-s="' + s.id + '"', nv, !ed || !!r.todos || (x && x.admin)) : '') + '</div>';
        });
        h += '</div>';
      }
      h += '</div>';
    });
    return h + '</div>';
  }
  function acaoArvore(el, r, modo) {
    const x = el.getAttribute('data-x'), mid = el.getAttribute('data-m'), sid = el.getAttribute('data-s');
    if (x === 'abrir') { abertos[modo + mid] = !abertos[modo + mid]; return; }
    const on = el.checked, val = el.tagName === 'SELECT' ? el.value : null, ator = eu();
    const garante = id => r.mod[id] || (r.mod[id] = { admin: false, todos: false, subs: {} });
    const explicitar = (m, id) => { if (!m.todos) return; const t = m.todos; m.todos = false; R.subsDe(id).forEach(s => { m.subs[s.id] = R.maior(m.subs[s.id] || null, t); }); };
    const limpar = id => { const m = r.mod[id]; if (m && !m.admin && !m.todos && !Object.keys(m.subs).some(k => m.subs[k])) delete r.mod[id]; };
    const nivelAtual = id => { const n = R.nivelMod(r, id); return (n === 'ver' || n === 'editar') ? n : R.padrao(); };
    if (x === 'todos') {
      if (modo === 'editar' && R.ehGeral(ator)) { r.todos = on ? R.padrao() : false; return; }
      R.modsAtivos().forEach(m => { if (modo === 'pedido' || R.administra(ator, m.id)) { if (on) { const g = garante(m.id); if (!g.todos) { g.todos = nivelAtual(m.id); g.subs = {}; } } else delete r.mod[m.id]; } });
      return;
    }
    if (x === 'mod' || x === 'modtodos') { if (on) { const n0 = nivelAtual(mid), g2 = garante(mid); g2.todos = n0; g2.subs = {}; } else delete r.mod[mid]; return; }
    if (x === 'sub') {
      const nAntes = nivelAtual(mid), m = garante(mid);
      explicitar(m, mid);
      if (on) m.subs[sid] = nAntes; else delete m.subs[sid];
      limpar(mid); return;
    }
    if (x === 'adm') { const a = garante(mid); a.admin = on; if (on) { a.todos = 'editar'; a.subs = {}; } return; }
    if (x === 'nivt') { r.todos = val; return; }
    if (x === 'nivm') {
      const mm = garante(mid);
      if (mm.todos || !R.subsDe(mid).length) mm.todos = val;
      Object.keys(mm.subs).forEach(k => { if (mm.subs[k]) mm.subs[k] = val; });
      return;
    }
    if (x === 'nivs') { const ms = garante(mid); explicitar(ms, mid); ms.subs[sid] = val; }
  }
  function redesenharArvorePedido() {
    const keep = {}; ['fNome', 'fNova', 'fConf'].forEach(id => { const i = document.getElementById(id); if (i) keep[id] = i.value; });
    const arv = document.querySelector('.arvore[data-arv="pedido"]');
    if (arv) { const tmp = document.createElement('div'); tmp.innerHTML = htmlArvore(pedidoRasc, { modo: 'pedido' }); arv.replaceWith(tmp.firstChild); marcarIndeterminados(); }
    Object.keys(keep).forEach(id => { document.getElementById(id).value = keep[id]; });
  }

  /* =====================================================================
     PAINEL (depois do login)
     ===================================================================== */
  function pedidosParaMim() { const u = eu(); return D.pedido.filter(p => R.podeDecidir(u, p)); }
  function abasVisiveis() {
    const u = eu(), l = [['inicio', 'Minha tela inicial']];
    if (u.situacao === 'ativo' && R.ehAprovador(u)) {
      l.push(['pedidos', 'Pedidos', pedidosParaMim().length]);
      l.push(['pessoas', 'Pessoas e acessos']);
      l.push(['registro', 'Registro de edições']);
      l.push(['historico', 'Histórico de acessos']);
    }
    if (R.ehSuporte(u)) { l.push(['modulos', 'Módulos e submódulos']); l.push(['regras', 'Regras']); }
    l.push(['como', 'Como funciona']);
    return l;
  }
  function render() {
    if (cad) return renderCadastro();
    const u = eu();
    if (!u || u.situacao === 'bloqueado') { A.sair(); iniciar(); return; }
    const abas = abasVisiveis();
    if (!abas.some(a => a[0] === aba)) aba = 'inicio';
    const papel = R.ehGeral(u) ? PERFIS[u.perfil] : (R.ehAprovador(u) ? 'Administra: ' + R.modsQueAdministra(u).map(m => m.nome).join(', ') : PERFIS[u.perfil]);
    let h = '<header class="faixa-urba"><a class="faixa-urba__logo" href="https://www.urba.com.br" target="_blank" rel="noopener" title="Site da Urba"><img src="' + LOGO + '" alt="Urba"></a><span class="faixa-urba__sep"></span>' +
      '<span class="faixa-urba__trilha"><a href="../../../Produ%C3%A7%C3%A3o%20Conectada.html">PRODUÇÃO CONECTADA</a> › <a href="../../index.html">Planejamento e Controle</a> ›</span><span class="faixa-urba__nome">Governança de acesso</span><span class="faixa-urba__esp"></span>' +
      '<span class="eu">' + esc(primeiroNome(u.nome)) + ' · <b>' + esc(papel) + '</b></span>' +
      '<button class="faixa-btn" data-a="atualizar" title="Ler os acessos novamente (ver o que outras pessoas mudaram)">↻ Atualizar</button>' +
      '<button class="faixa-btn" data-a="sair">Sair</button><a class="faixa-urba__voltar" href="../../index.html" title="Voltar à Central">← Central</a></header>';
    h += '<nav class="abas">' + abas.map(a => '<button data-aba="' + a[0] + '" class="' + (aba === a[0] ? 'on' : '') + '">' + a[1] + (a[2] ? '<span class="cont">' + a[2] + '</span>' : '') + '</button>').join('') + '</nav>';
    h += '<main class="pagina">' + ({ inicio: abaInicio, pedidos: abaPedidos, pessoas: abaPessoas, registro: abaRegistro, historico: abaHistorico, modulos: abaModulos, regras: abaRegras, como: abaComo }[aba])() + '</main>';
    $('#app').innerHTML = h;
    marcarIndeterminados();
  }

  /* ---- Minha tela inicial ---- */
  function abaInicio() {
    const u = eu();
    let h = '';
    const meus = D.pedido.filter(p => p.usuario_id === u.id).sort((a, b) => b.id - a.id);
    if (u.situacao === 'pendente') h += '<div class="caixa"><h3>⏳ Seu cadastro está aguardando aprovação</h3><p class="sub" style="margin:0">Enquanto ninguém aprova, você ainda não vê nenhum módulo. Veja abaixo para quem o pedido foi.</p></div>';
    const mods = R.modsAtivos().filter(m => u.situacao === 'ativo' && R.usaModulo(u, m.id));
    h += '<h2>O que você vê na Produção Conectada</h2><p class="sub">Só aparecem os módulos e submódulos liberados para você. 👁 = só pode ver (não grava nada).</p>';
    if (mods.length) {
      h += '<div class="grade">' + mods.map(m => {
        const s = R.subsQueUsa(u, m.id), nv = R.nivelDe(u, m.id);
        return '<div class="area' + (R.administra(u, m.id) && !R.ehGeral(u) ? ' adm' : '') + '"><h3>' + esc(m.nome) + (nv === 'ver' ? ' <span class="chip so-ver">👁 Só ver</span>' : '') + '</h3>' +
          (s.length ? '<div class="subs-lista">' + s.map(x => '<span class="' + (x.nivel === 'ver' ? 'ver' : '') + '" title="' + (x.nivel === 'ver' ? 'Só ver' : 'Pode trabalhar') + '">' + (x.nivel === 'ver' && nv !== 'ver' ? '👁 ' : '') + esc(x.s.nome) + '</span>').join('') + '</div>' : '<div class="vazio">Sem submódulos ainda</div>') + '</div>';
      }).join('') + '</div>';
    } else h += '<div class="caixa vazio-grande">Nenhum módulo liberado ainda.</div>';

    h += '<div class="caixa" style="margin-top:18px"><h3>Pedir acesso a mais módulos</h3>';
    if (R.ehGeral(u)) h += '<p class="sub" style="margin:0">Você já tem acesso a tudo pelo seu perfil.</p>';
    else if (!pedidoRasc) h += '<button class="btn sec" data-a="pedir-abrir">+ Pedir acesso</button>';
    else h += '<p class="sub">Marque o que você precisa e diga se é só para ver ou para trabalhar. O pedido vai para quem administra cada módulo.</p>' + htmlArvore(pedidoRasc, { modo: 'pedido' }) +
      '<div class="linha-botoes" style="margin-top:12px"><button class="btn" data-a="pedir-enviar">Enviar pedido</button><button class="btn sec" data-a="pedir-cancelar">Cancelar</button></div>';
    h += '</div>';

    if (meus.length) {
      h += '<div class="caixa"><h3>Meus pedidos</h3><table class="tab"><tr><th>Quando</th><th>O quê</th><th>Quem decide</th><th>Situação</th></tr>' +
        meus.map(p => '<tr><td>' + dataBR(p.criado_em) + '</td><td>' + esc(p.tipo === 'senha' ? 'Troca de senha' : R.descPedido(p)) + '</td><td>' + esc(p.tipo === 'senha' ? 'a administração' : R.quemDecide(p.modulo_id)) +
          '</td><td><span class="chip ' + p.situacao + '">' + esc({ aguardando: 'Aguardando', aprovado: 'Aprovado', recusado: 'Recusado' }[p.situacao]) + '</span>' + (p.obs ? '<div class="dica">' + esc(p.obs) + '</div>' : '') + '</td></tr>').join('') + '</table></div>';
    }
    return h;
  }

  /* ---- Pedidos ---- */
  function abaPedidos() {
    const u = eu(), l = pedidosParaMim().sort((a, b) => a.id - b.id);
    let h = '<h2>Pedidos para você decidir</h2><p class="sub">' + (R.ehGeral(u) ? 'Você vê os pedidos de todos os módulos.' : 'Você vê os pedidos dos módulos que administra: ' + esc(R.modsQueAdministra(u).map(m => m.nome).join(', ')) + '.') +
      ' Para mudar de "trabalhar" para "só ver" (ou o contrário), use "Aprovar ajustando".</p>';
    if (!l.length) return h + '<div class="caixa vazio-grande">Nenhum pedido aguardando. 🎉</div>';
    h += '<div class="caixa">' + l.map(p => {
      const pu = R.usuario(p.usuario_id) || {};
      const oque = p.tipo === 'senha' ? '🔑 Pediu para trocar a senha' : 'Quer ' + (p.nivel === 'ver' ? '<b>só ver</b>' : '<b>trabalhar</b> em') + ' <b>' + esc(R.descPedido(p).replace(/ — (só ver|trabalhar)$/, '')) + '</b>';
      return '<div class="pedido"><div><div class="quem">' + esc(pu.nome) + ' <span class="chip ' + pu.situacao + '">' + esc(SIT[pu.situacao]) + '</span></div><div class="dica" style="margin:2px 0 0">' + esc(pu.email) + '</div>' +
        '<div class="oque">' + oque + '</div><div class="quando">Pedido em ' + dataBR(p.criado_em) + '</div></div>' +
        '<div class="acoes"><button class="btn peq" data-a="aprovar" data-p="' + p.id + '">' + (p.tipo === 'senha' ? 'Liberar nova senha' : 'Aprovar') + '</button>' +
        (p.tipo === 'modulo' ? '<button class="btn sec peq" data-a="ajustar" data-p="' + p.id + '">Aprovar ajustando</button>' : '') +
        '<button class="btn perigo peq" data-a="recusar" data-p="' + p.id + '">Recusar</button></div></div>';
    }).join('') + '</div>';
    return h;
  }
  function aprovar(pid) {
    let nome = '';
    return fazer(['pedido', 'usuario', 'permissao'], DD => {
      const ator = eu(), p = DD.pedido.find(x => x.id === pid);
      if (!p || p.situacao !== 'aguardando') return 'Este pedido já foi decidido por outra pessoa.';
      if (!R.podeDecidir(ator, p)) return 'Você não pode decidir este pedido.';
      const u = DD.usuario.find(x => x.id === p.usuario_id); if (!u) return 'Pessoa não encontrada.';
      nome = u.nome;
      if (p.tipo === 'senha') {
        u.senha_hash = ''; u.senha_sal = ''; u.senha_iter = 0; u.trocar_senha = true;
        H.push(['Liberou troca de senha', u.email, '', '']);
      } else {
        const nv = p.nivel || 'editar';
        const temAdm = DD.permissao.some(x => x.usuario_id === u.id && x.modulo_id === p.modulo_id && x.nivel === 'admin');
        let nid = A.maxId(DD.permissao);
        if (!temAdm) (p.submodulos === '*' ? ['*'] : p.submodulos).forEach(sid => {
          const ex = DD.permissao.find(x => x.usuario_id === u.id && x.modulo_id === p.modulo_id && x.submodulo_id === sid);
          if (ex) ex.nivel = R.maior(ex.nivel, nv);
          else DD.permissao.push({ id: ++nid, usuario_id: u.id, modulo_id: p.modulo_id, submodulo_id: sid, nivel: nv });
        });
        if (u.situacao === 'pendente') u.situacao = 'ativo';
        H.push(['Aprovou pedido', u.email, R.descPedido(p), p.modulo_id]);
      }
      p.situacao = 'aprovado'; p.decidido_em = A.agora(); p.decidido_por = ator.email;
    }, () => 'Aprovado: ' + nome);
  }
  function recusar(pid) {
    const motivo = prompt('Motivo da recusa (a pessoa vai ver). Pode deixar em branco:', '');
    if (motivo === null) return;
    return fazer(['pedido'], DD => {
      const ator = eu(), p = DD.pedido.find(x => x.id === pid);
      if (!p || p.situacao !== 'aguardando') return 'Este pedido já foi decidido por outra pessoa.';
      if (!R.podeDecidir(ator, p)) return 'Você não pode decidir este pedido.';
      const u = R.usuario(p.usuario_id) || {};
      p.situacao = 'recusado'; p.decidido_em = A.agora(); p.decidido_por = ator.email; p.obs = motivo;
      H.push(['Recusou pedido', u.email, (p.tipo === 'senha' ? 'troca de senha' : R.descPedido(p)) + (motivo ? ' — ' + motivo : ''), p.modulo_id]);
    }, 'Pedido recusado.');
  }

  /* ---- Pessoas e acessos ---- */
  function pessoasVisiveis() {
    return D.usuario.filter(u => {
      if (filtroSit !== 'todos' && u.situacao !== filtroSit) return false;
      if (filtroTxt && (u.nome + ' ' + u.email).toLowerCase().indexOf(filtroTxt.toLowerCase()) < 0) return false;
      return true;
    }).sort((a, b) => (a.situacao === 'pendente' ? 0 : 1) - (b.situacao === 'pendente' ? 0 : 1) || a.nome.localeCompare(b.nome));
  }
  function abaPessoas() {
    const lista = pessoasVisiveis(), ator = eu();
    let h = '<h2>Pessoas e acessos</h2><p class="sub">' + (R.ehGeral(ator) ? 'Você pode mudar o acesso de qualquer pessoa em toda a Produção Conectada.' : 'Você só muda os módulos que administra. O resto aparece apagado.') +
      ' Em cada módulo e submódulo marcado, escolha <b>' + NIVEL.ver + '</b> ou <b>' + NIVEL.editar + '</b>.</p>';
    h += '<div class="pessoas"><aside class="lista-p"><div class="topo-l"><input id="buscaP" placeholder="Buscar nome ou e-mail" value="' + esc(filtroTxt) + '">' +
      '<div class="filtros">' + [['todos', 'Todos'], ['pendente', 'Aguardando'], ['ativo', 'Ativos'], ['bloqueado', 'Bloqueados']].map(f => '<button data-fs="' + f[0] + '" class="' + (filtroSit === f[0] ? 'on' : '') + '">' + f[1] + '</button>').join('') + '</div>' +
      '<button class="btn sec peq" data-a="novo">+ Cadastrar pessoa</button></div><ul>' +
      (lista.length ? lista.map(u => {
        let tags = '<span class="chip ' + u.perfil + '">' + PERFIS[u.perfil] + '</span>';
        if (!R.ehGeral(u) && R.modsQueAdministra(u).length) tags += '<span class="chip adm-mod">Adm. módulo</span>';
        if (u.situacao !== 'ativo') tags += '<span class="chip ' + u.situacao + '">' + SIT[u.situacao] + '</span>';
        return '<li data-u="' + u.id + '" class="' + (sel === u.id ? 'on' : '') + '"><div class="n">' + esc(u.nome) + ' ' + tags + '</div><div class="e">' + esc(u.email) + '</div></li>';
      }).join('') : '<li style="cursor:default;color:#6b7671">Ninguém encontrado.</li>') + '</ul></aside>';
    h += '<section class="editor">' + (sel === 'novo' ? htmlNovo() : (sel ? htmlEditor() : '<div class="caixa vazio-grande">Escolha uma pessoa na lista para ver e mudar os acessos.</div>')) + '</section></div>';
    return h;
  }
  function htmlNovo() {
    return '<div class="caixa"><h3>Cadastrar pessoa</h3><p class="sub">Use para liberar o acesso antes da pessoa entrar. No primeiro acesso ela cria a própria senha.</p>' +
      '<label class="campo"><span>Nome completo</span><input id="nNome"></label><label class="campo"><span>E-mail da Urba</span><input id="nEmail" placeholder="nome.sobrenome@urba.com.br"></label>' +
      '<div class="linha-botoes"><button class="btn" data-a="novo-salvar">Cadastrar e escolher acessos</button><button class="btn sec" data-a="novo-cancelar">Cancelar</button></div></div>';
  }
  function copiaAcesso(a) { const r = { todos: a.todos, mod: {} }; Object.keys(a.mod).forEach(k => { const m = a.mod[k]; r.mod[k] = { admin: m.admin, todos: m.todos, subs: Object.assign({}, m.subs) }; }); return r; }
  function limpo(r) {
    const c = { todos: r.todos || false, mod: {} };
    Object.keys(r.mod).sort().forEach(k => { const m = r.mod[k], subs = {}; Object.keys(m.subs).sort().forEach(s => { if (m.subs[s]) subs[s] = m.subs[s]; }); c.mod[k] = { admin: !!m.admin, todos: m.todos || false, subs: subs }; });
    return c;
  }
  const fotoPessoa = id => { const u = R.usuario(id); return u ? JSON.stringify(limpo(R.lerAcesso(id))) + '|' + u.perfil + '|' + u.situacao : ''; };
  function abrirEditor(id) { sel = id; rasc = copiaAcesso(R.lerAcesso(id)); rascPerfil = R.usuario(id).perfil; rascBase = fotoPessoa(id); }
  function alterado() { if (!rasc || !sel || sel === 'novo') return false; const u = R.usuario(sel); return !!u && (JSON.stringify(limpo(rasc)) !== JSON.stringify(limpo(R.lerAcesso(sel))) || rascPerfil !== u.perfil); }
  function htmlEditor() {
    const u = R.usuario(sel), ator = eu(); if (!u) return '';
    const geralAlvo = rascPerfil === 'suporte' || rascPerfil === 'admin_geral';
    let h = '<div class="caixa"><div class="cab"><div><h3>' + esc(u.nome) + '</h3><div class="e">' + esc(u.email) + '</div><div class="chips">' +
      '<span class="chip ' + u.situacao + '">' + SIT[u.situacao] + '</span><span class="chip ' + u.perfil + '">' + PERFIS[u.perfil] + '</span>' +
      (u.ultimo_acesso ? '<span class="dica" style="margin:0">Último acesso: ' + dataBR(u.ultimo_acesso) + '</span>' : '<span class="dica" style="margin:0">' + (u.senha_hash ? 'Nunca entrou' : 'Ainda não criou a senha') + '</span>') + '</div></div>' +
      '<div class="linha-botoes" style="margin:0">';
    const nEd = REG ? REG.filter(e => e.usuario_id === u.id && R.administra(ator, e.modulo_id)).length : 0;
    if (nEd) h += '<button class="btn sec peq" data-a="ver-edicoes" title="Abre o Registro de edições só com esta pessoa">📝 ' + nEd + ' edições</button>';
    if (R.ehGeral(ator) && u.id !== ator.id && !(u.perfil === 'suporte' && !R.ehSuporte(ator))) {
      h += u.situacao === 'bloqueado' ? '<button class="btn sec peq" data-a="reativar">Reativar</button>' : '<button class="btn perigo peq" data-a="bloquear">Bloquear acesso</button>';
    }
    if (u.senha_hash && (R.ehGeral(ator) || R.modsQueAdministra(ator).some(m => R.usaModulo(u, m.id))) && !(u.perfil === 'suporte' && !R.ehSuporte(ator)))
      h += '<button class="btn sec peq" data-a="liberar-senha" title="Apaga a senha atual. No próximo acesso a pessoa cria outra.">Liberar nova senha</button>';
    h += '</div></div>';

    h += '<div class="perfil-linha"><b>Perfil:</b>';
    if (R.podeMudarPerfil(ator, u)) h += '<select id="selPerfil">' + R.perfisPermitidos(ator).map(p => '<option value="' + p + '"' + (rascPerfil === p ? ' selected' : '') + '>' + PERFIS[p] + '</option>').join('') + '</select>';
    else h += '<span class="chip ' + u.perfil + '">' + PERFIS[u.perfil] + '</span>';
    h += '<span class="dica">' + ({ suporte: 'Faz tudo, inclusive mudar módulos e regras.', admin_geral: 'Vê tudo, trabalha em tudo e dá acesso a qualquer pessoa, em todos os módulos.', usuario: 'Usa só o que estiver marcado abaixo (vendo ou trabalhando). Pode administrar módulos.' }[rascPerfil]) + '</span></div>';

    h += htmlArvore(rasc, { modo: 'editar', travaTudo: geralAlvo });
    h += '<div class="vai-ver"><b>Vai ver:</b> ' + esc(geralAlvo ? 'Tudo, podendo trabalhar (pelo perfil)' : R.resumoRasc(rasc)) + '</div>';
    const pend = D.pedido.filter(p => p.usuario_id === u.id && p.situacao === 'aguardando' && p.tipo === 'modulo');
    if (pend.length) h += '<div class="vai-ver"><b>Pediu e ainda espera:</b> ' + esc(pend.map(R.descPedido).join(' · ')) + '</div>';
    const alt = alterado();
    h += '<div class="barra-salvar"><span class="mud">' + (alt ? '● Há mudanças não salvas' : '') + '</span><button class="btn sec" data-a="desfazer"' + (alt ? '' : ' disabled') + '>Desfazer</button><button class="btn" data-a="salvar"' + (alt ? '' : ' disabled') + '>Salvar acessos</button></div></div>';
    return h;
  }
  async function salvarPessoa() {
    const uid = sel, draft = JSON.parse(JSON.stringify(rasc)), perf = rascPerfil, base = rascBase;
    let nome = '';
    const ok = await fazer(['usuario', 'permissao', 'pedido'], DD => {
      const u = DD.usuario.find(x => x.id === uid), ator = eu();
      if (!u) return 'Pessoa não encontrada.';
      if (fotoPessoa(uid) !== base) return 'Os acessos desta pessoa foram mudados por outra pessoa enquanto você editava. Abra a pessoa novamente, confira e refaça.';
      nome = u.nome;
      const antes = R.resumoAcesso(u), perfilAntes = u.perfil, geralAtor = R.ehGeral(ator);
      const editaveis = R.modsAtivos().filter(m => R.administra(ator, m.id)).map(m => m.id);
      if (perf !== u.perfil) {
        if (!R.podeMudarPerfil(ator, u)) return 'Você não pode mudar o perfil desta pessoa.';
        if (R.perfisPermitidos(ator).indexOf(perf) < 0) return 'Você não pode dar este perfil.';
        if (u.perfil === 'suporte' && perf !== 'suporte' && R.suportesAtivos() <= 1) return 'Precisa ficar pelo menos uma pessoa com perfil Suporte.';
        u.perfil = perf;
      }
      let nid = A.maxId(DD.permissao);
      DD.permissao = DD.permissao.filter(p => !(p.usuario_id === u.id && (editaveis.indexOf(p.modulo_id) >= 0 || (p.modulo_id === '*' && geralAtor))));
      const add = (m, s, n) => DD.permissao.push({ id: ++nid, usuario_id: u.id, modulo_id: m, submodulo_id: s, nivel: n });
      if (geralAtor && draft.todos) add('*', '*', draft.todos);
      editaveis.forEach(mid => {
        const m = draft.mod[mid]; if (!m) return;
        if (m.admin) { add(mid, '*', 'admin'); return; }
        if (m.todos) add(mid, '*', m.todos);
        Object.keys(m.subs).forEach(sid => { const n = m.subs[sid]; if (n && !(m.todos && R.maior(m.todos, n) === m.todos)) add(mid, sid, n); });
      });
      // quem estava esperando e ganhou acesso passa a ativo; pedidos atendidos são fechados
      const temAlgo = u.perfil !== 'usuario' || R.modsAtivos().some(m => R.usaModulo(u, m.id));
      if (u.situacao === 'pendente' && temAlgo) u.situacao = 'ativo';
      DD.pedido.forEach(p => {
        if (p.usuario_id === u.id && p.situacao === 'aguardando' && p.tipo === 'modulo' && editaveis.indexOf(p.modulo_id) >= 0 && R.usaModulo(u, p.modulo_id)) {
          p.situacao = 'aprovado'; p.decidido_em = A.agora(); p.decidido_por = ator.email; p.obs = 'Decidido pelo painel de pessoas';
        }
      });
      const depois = R.resumoAcesso(u);
      if (perfilAntes !== u.perfil) H.push(['Mudou o perfil', u.email, PERFIS[perfilAntes] + ' → ' + PERFIS[u.perfil], '']);
      if (antes !== depois) H.push(['Mudou acessos', u.email, 'Antes: ' + antes + ' | Depois: ' + depois, editaveis.length === 1 ? editaveis[0] : '']);
    }, () => 'Acessos salvos: ' + nome);
    if (ok && R.usuario(uid)) { abrirEditor(uid); render(); }
  }

  /* ---- Registro de edições ---- */
  async function garantirReg(forcar) {
    if (regLendo || (REG && !forcar)) return;
    regLendo = true;
    try { REG = await A.lerRegistro(''); } catch (e) { REG = []; avisar('Não consegui ler o Registro de edições: ' + e.message, true); }
    regLendo = false;
    if (eu() && !cad && (aba === 'registro' || aba === 'pessoas')) render();
  }
  function abaRegistro() {
    const u = eu();
    let h = '<h2>Registro de edições</h2><p class="sub">Quem editou o quê, organizado por módulo e submódulo. ' + (R.ehGeral(u) ? 'Você vê todos os módulos.' : 'Você vê os módulos que administra.') + ' Nada aqui pode ser apagado ou mudado. <button class="link" data-a="reg-ler">ler novamente</button></p>';
    if (!REG) { garantirReg(); return h + '<div class="lendo">Lendo o Registro de edições…</div>'; }
    const base = REG.filter(e => R.administra(u, e.modulo_id));
    const mods = R.modsAtivos().filter(m => R.administra(u, m.id));
    if (reg.mod && !mods.some(m => m.id === reg.mod)) reg.mod = '';
    const limite = reg.periodo === 'tudo' ? 0 : Date.now() - (+reg.periodo) * 86400000;
    const noPeriodo = base.filter(e => !limite || new Date(e.quando).getTime() >= limite);
    const l = noPeriodo.filter(e => {
      if (reg.mod && e.modulo_id !== reg.mod) return false;
      if (reg.sub && e.submodulo_id !== reg.sub) return false;
      if (reg.pessoa && String(e.usuario_id) !== reg.pessoa) return false;
      if (reg.busca && (e.acao + ' ' + e.o_que + ' ' + e.detalhe + ' ' + e.usuario_nome).toLowerCase().indexOf(reg.busca.toLowerCase()) < 0) return false;
      return true;
    }).sort((a, b) => (a.quando < b.quando ? 1 : -1));
    h += '<div class="reg-mods"><button class="reg-mod' + (!reg.mod ? ' on' : '') + '" data-rm=""><b>Todos</b><span>' + noPeriodo.length + ' edições</span></button>' +
      mods.map(m => { const n = noPeriodo.filter(e => e.modulo_id === m.id).length; return '<button class="reg-mod' + (reg.mod === m.id ? ' on' : '') + (n ? '' : ' zero') + '" data-rm="' + m.id + '"><b>' + esc(m.nome) + '</b><span>' + n + ' ' + (n === 1 ? 'edição' : 'edições') + '</span></button>'; }).join('') + '</div>';
    const subsOpt = reg.mod ? R.subsDe(reg.mod) : [];
    const pessoas = {}; base.forEach(e => { pessoas[e.usuario_id] = e.usuario_nome; });
    h += '<div class="reg-filtros">' +
      (reg.mod ? '<select id="regSub"><option value="">Todos os submódulos</option>' + subsOpt.map(s => '<option value="' + s.id + '"' + (reg.sub === s.id ? ' selected' : '') + '>' + esc(s.nome) + '</option>').join('') + '</select>' : '') +
      '<select id="regPessoa"><option value="">Todas as pessoas</option>' + Object.keys(pessoas).map(id => '<option value="' + id + '"' + (reg.pessoa === id ? ' selected' : '') + '>' + esc(pessoas[id]) + '</option>').join('') + '</select>' +
      '<select id="regPeriodo">' + [['7', 'Últimos 7 dias'], ['30', 'Últimos 30 dias'], ['90', 'Últimos 90 dias'], ['tudo', 'Tudo']].map(p => '<option value="' + p[0] + '"' + (reg.periodo === p[0] ? ' selected' : '') + '>' + p[1] + '</option>').join('') + '</select>' +
      '<input id="regBusca" placeholder="Buscar (obra, ação, pessoa…)" value="' + esc(reg.busca) + '">' +
      (reg.sub || reg.pessoa || reg.busca ? '<button class="link" data-a="reg-limpar">limpar filtros</button>' : '') + '</div>';
    if (!l.length) return h + '<div class="caixa vazio-grande">' + (REG.length ? 'Nenhuma edição com esses filtros.' : 'Ainda não há edições registradas. Elas aparecem aqui quando as páginas passarem a usar o login (cada "Salvar" vira uma linha).') + '</div>';
    const grupos = {}, ordemG = [];
    l.forEach(e => { const k = e.modulo_id + '|' + e.submodulo_id; if (!grupos[k]) { grupos[k] = []; ordemG.push(k); } grupos[k].push(e); });
    const ordemDe = (o, k) => (o ? o.ordem || 0 : 999);
    ordemG.sort((a, b) => { const pa = a.split('|'), pb = b.split('|'); return (ordemDe(R.modulo(pa[0])) - ordemDe(R.modulo(pb[0]))) || (ordemDe(R.sub(pa[1])) - ordemDe(R.sub(pb[1]))); });
    h += ordemG.map(k => {
      const p = k.split('|'), m = R.modulo(p[0]), s = R.sub(p[1]), es = grupos[k];
      const quem = {}; es.forEach(e => { quem[e.usuario_nome] = 1; });
      return '<div class="caixa reg-grupo"><div class="reg-cab"><h3>' + esc(m ? m.nome : p[0]) + ' › ' + esc(s ? s.nome : (p[1] || '(módulo inteiro)')) + '</h3><span class="dica" style="margin:0">' + es.length + ' ' + (es.length === 1 ? 'edição' : 'edições') + ' · ' + esc(Object.keys(quem).join(', ')) + '</span></div>' +
        '<table class="tab"><tr><th style="width:130px">Quando</th><th style="width:200px">Quem</th><th>O que fez</th><th>Onde</th><th>Detalhe</th></tr>' +
        es.map(e => '<tr><td style="white-space:nowrap">' + dataBR(e.quando) + '</td><td><b>' + esc(e.usuario_nome) + '</b><div class="dica" style="margin:0">' + esc(e.usuario_email) + '</div></td><td>' + esc(e.acao) + '</td><td>' + esc(e.o_que) + '</td><td>' + esc(e.detalhe) + '</td></tr>').join('') + '</table></div>';
    }).join('');
    return h;
  }

  /* ---- Histórico de acessos ---- */
  function abaHistorico() {
    const u = eu(), meus = R.modsQueAdministra(u).map(m => m.id);
    const l = D.historico.slice().sort((a, b) => b.id - a.id).filter(x => {
      if (R.ehGeral(u)) return true;
      if (x.modulo_id) return meus.indexOf(x.modulo_id) >= 0;
      const alvo = R.porEmail(x.alvo); return alvo && meus.some(mid => R.usaModulo(alvo, mid));
    }).slice(0, 300);
    return '<h2>Histórico de acessos</h2><p class="sub">Tudo o que mudou nos acessos e perfis: quem fez, quando e o quê. Nada é apagado. (As edições feitas dentro dos módulos ficam no "Registro de edições".) Mostra as 300 mais recentes.</p><div class="caixa"><table class="tab"><tr><th>Quando</th><th>Quem fez</th><th>O quê</th><th>Pessoa</th><th>Detalhe</th></tr>' +
      l.map(x => '<tr><td style="white-space:nowrap">' + dataBR(x.quando) + '</td><td>' + esc(x.quem) + '</td><td>' + esc(x.acao) + '</td><td>' + esc(x.alvo) + '</td><td>' + esc(x.detalhe) + '</td></tr>').join('') + '</table></div>';
  }

  /* ---- Módulos e submódulos (Suporte) ---- */
  function abaModulos() {
    let h = '<h2>Módulos e submódulos</h2><p class="sub">A lista que aparece nos acessos. Mude o nome, crie ou desligue sem alterar o código. Desligar não apaga: só esconde (e ninguém, fora Suporte e Administração geral, vê o que está desligado). Quem tem "todos" de um módulo recebe automaticamente os submódulos novos (com o mesmo nível).' +
      ' O <b>código</b> (cinza) é o que as páginas usam para perguntar o acesso: não muda quando o nome muda.</p>';
    h += D.modulo.slice().sort(R.ord).map(m => {
      const subs = D.submodulo.filter(s => s.modulo_id === m.id).sort(R.ord);
      return '<div class="cat-mod' + (m.ativo ? '' : ' inativo') + '"><div class="cm-top' + (m.ativo ? '' : ' inativo') + '"><b style="color:#195042">Módulo</b><input type="text" data-ren="m" data-id="' + esc(m.id) + '" value="' + esc(m.nome) + '"><code class="dica" style="margin:0">' + esc(m.id) + '</code>' +
        '<label class="tog"><input type="checkbox" data-atv="m" data-id="' + esc(m.id) + '"' + (m.ativo ? ' checked' : '') + '> ligado</label></div><div class="cm-subs">' +
        subs.map(s => '<div class="cm-sub' + (s.ativo ? '' : ' inativo') + '"><input type="text" data-ren="s" data-id="' + esc(s.id) + '" value="' + esc(s.nome) + '"><code class="dica" style="margin:0">' + esc(s.id.replace(m.id + '.', '')) + '</code><label class="tog"><input type="checkbox" data-atv="s" data-id="' + esc(s.id) + '"' + (s.ativo ? ' checked' : '') + '> ligado</label></div>').join('') +
        '<div><button class="link" data-a="novo-sub" data-m="' + esc(m.id) + '">+ submódulo</button></div></div></div>';
    }).join('');
    return h + '<button class="btn sec" data-a="novo-mod">+ Módulo novo</button>';
  }
  function idLivre(base, existe) { let id = base, n = 2; while (existe(id)) id = base + '_' + (n++); return id; }

  /* ---- Regras (Suporte) ---- */
  function abaRegras() {
    const P = k => A.parametro(k), padrao = R.padrao();
    return '<h2>Regras</h2><p class="sub">Valem para todo mundo. Alterar aqui não exige mudança no código.</p><div class="caixa" style="max-width:560px">' +
      '<label class="campo"><span>E-mails aceitos (domínio)</span><input id="rDom" value="' + esc(P('dominios')) + '"><div class="dica">Separe por vírgula. Ex.: urba.com.br, mrv.com.br</div></label>' +
      '<label class="campo"><span>Tamanho mínimo da senha</span><input id="rMin" type="number" min="6" max="30" value="' + esc(P('senha_minimo')) + '"></label>' +
      '<label class="campo"><span>“Manter conectado neste computador”: por quantos dias</span><input id="rDias" type="number" min="0" max="365" value="' + esc(A.diasManter()) + '"><div class="dica">A caixa vem marcada na tela de entrada. Quem marca não digita a senha novamente nesse tempo (o prazo renova a cada uso), até clicar em “Sair”. 0 = remove a caixa.</div></label>' +
      '<label class="campo"><span>Sem “manter conectado”: fica conectado por quantas horas</span><input id="rHoras" type="number" min="1" max="168" value="' + esc(P('horas_sessao')) + '"><div class="dica">Depois disso, pede a senha novamente.</div></label>' +
      '<label class="campo"><span>Quando marcar um módulo ou submódulo, começa como</span><select id="rNivel"><option value="ver"' + (padrao === 'ver' ? ' selected' : '') + '>' + NIVEL.ver + ' (mais seguro)</option><option value="editar"' + (padrao === 'editar' ? ' selected' : '') + '>' + NIVEL.editar + '</option></select><div class="dica">Dá para trocar em cada item depois. Vale para os pedidos e para o painel.</div></label>' +
      '<h3 style="margin:18px 0 4px">Aviso por e-mail</h3><div class="dica" style="margin-bottom:8px">Um fluxo do Power Automate verifica o histórico a cada 10 minutos. Pedido novo (acesso ou troca de senha) → e-mail para quem aprova. Acesso liberado, recusado ou mudado → e-mail para a pessoa, com cópia. Vários itens da mesma pessoa vão em um único e-mail.</div>' +
      '<label class="campo"><span>Situação do aviso</span><select id="rEmModo">' + [['valendo', 'Valendo (vai para as pessoas)'], ['teste', 'Teste (tudo só para o e-mail de teste)'], ['desligado', 'Desligado (não manda nada)']].map(o => '<option value="' + o[0] + '"' + ((P('email_aviso_modo') || 'teste') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></label>' +
      '<label class="campo"><span>Quem recebe os pedidos novos</span><input id="rEmPara" value="' + esc(P('email_aviso_pedidos_para') || '') + '"><div class="dica">Separe por vírgula.</div></label>' +
      '<label class="campo"><span>Em cópia quando a pessoa recebe o aviso</span><input id="rEmCopia" value="' + esc(P('email_aviso_copia') || '') + '"><div class="dica">Separe por vírgula. Vazio = sem cópia.</div></label>' +
      '<label class="campo"><span>E-mail de teste</span><input id="rEmTeste" value="' + esc(P('email_aviso_teste') || '') + '"><div class="dica">No modo teste, tudo vai só para cá, com [TESTE] no assunto.</div></label>' +
      '<label class="campo"><span>Como entrar (texto no fim do e-mail da pessoa)</span><textarea id="rEmComo" rows="3">' + esc(P('email_aviso_como_entrar') || '') + '</textarea></label>' +
      '<button class="btn" data-a="regras-salvar">Salvar regras</button></div>';
  }

  /* ---- Como funciona ---- */
  function abaComo() {
    return '<div class="como"><h2>Como funciona</h2>' +
      '<h3>1. Entrar</h3><p>A pessoa digita o e-mail da Urba. Se já tem senha, digita a senha. Se é a primeira vez, faz o cadastro: nome, senha, confirma a senha e marca os módulos que precisa (só ver ou trabalhar). ' +
      'A senha nunca é guardada: fica só um "resumo" dela que não é possível reverter (como uma impressão digital). Nem o Suporte consegue ver.</p>' +
      '<h3>2. Quem aprova</h3><table><tr><th>Perfil</th><th>O que pode</th></tr>' +
      '<tr><td><span class="chip suporte">Suporte</span> (Felipe)</td><td>Tudo. Também muda a lista de módulos, as regras e quem é Suporte. Precisa ter sempre pelo menos 1.</td></tr>' +
      '<tr><td><span class="chip admin_geral">Administração geral</span></td><td>Vê e trabalha em tudo. Aprova qualquer pedido, dá e tira acesso em todos os módulos, nomeia administradores de módulo e outros administradores gerais. Não altera quem é Suporte.</td></tr>' +
      '<tr><td><span class="chip adm-mod">Administra o módulo</span> (marcado por módulo)</td><td>Trabalha no módulo inteiro. Recebe e aprova os pedidos <b>daquele</b> módulo, dá e tira submódulos dele, decide quem só vê e quem trabalha, vê o Registro de edições do módulo e pode marcar outra pessoa como administradora do mesmo módulo. Não altera outros módulos nem perfis.</td></tr>' +
      '<tr><td><span class="chip usuario">Usuário</span></td><td>Usa só o que estiver marcado. Pode pedir mais acesso.</td></tr></table>' +
      '<h3>3. Só ver × Pode trabalhar</h3><p>Cada módulo e cada submódulo marcado tem a escolha <b>' + NIVEL.ver + '</b> (abre, consulta, filtra e exporta, mas os botões de gravar ficam escondidos) ou <b>' + NIVEL.editar + '</b> (pode editar e gravar). ' +
      'Ex.: o diretor vê todo o Planejamento e Controle em "Só ver"; o analista trabalha no Gerencial e só vê a Apuração. Se a escolha muda dentro do módulo, ele aparece como "◐ Misto".</p>' +
      '<h3>4. Caixinhas de "todos"</h3><p><b>Todos os módulos</b> marca tudo de uma vez e já inclui os módulos que forem criados depois. Dentro de cada módulo, <b>Todos os submódulos</b> faz o mesmo com os submódulos. ' +
      'Marcar um por um libera só aqueles (o que for criado depois não entra automaticamente).</p>' +
      '<h3>5. Registro de edições</h3><p>Toda vez que alguém grava algo dentro de um módulo (ex.: muda um valor no Gerencial), a página anota: quem, quando, em qual módulo e submódulo, o que fez e onde. ' +
      'A aba "Registro de edições" mostra isso organizado por módulo, com filtros por submódulo, pessoa e período. Quem administra um módulo vê o registro dele; Suporte e Administração geral veem todos.</p>' +
      '<h3>6. Esqueceu a senha</h3><p>"Esqueci a minha senha" manda um pedido. Quem administra libera; a senha antiga é apagada e a pessoa cria outra no próximo acesso. ' +
      'Se o único Suporte esquecer a senha, uma conversa do Claude limpa a senha dele (com cópia antes) e ele cria outra. Por isso vale ter uma 2ª pessoa como Administração geral.</p>' +
      '<h3>7. Onde ficam os dados</h3><p>Em <code>Banco de dados\\_Comum\\</code>: <code>comum_modulo</code>, <code>comum_submodulo</code>, <code>comum_usuario</code>, <code>comum_permissao</code> (nível <code>ver</code>, <code>editar</code> ou <code>admin</code>; <code>*</code> = todos, inclusive os novos), <code>comum_pedido_acesso</code>, <code>comum_acesso_historico</code>, <code>comum_acesso_parametro</code> ' +
      'e a pasta <code>Registro de edições</code> (um arquivo por mês, para não ficar pesado). Antes de cada gravação, a versão anterior vai para <code>_Comum\\_anteriores</code>. Se outra pessoa mudou os acessos ao mesmo tempo, a página lê novamente e avisa — nada é perdido. ' +
      'As mesmas tabelas servem quando a ferramenta for para o Azure.</p>' +
      '<h3>8. O limite (importante)</h3><div class="limite">Enquanto a Produção Conectada for páginas abertas da pasta do OneDrive, este login <b>organiza e registra</b> quem vê o quê, mas <b>não é um cofre</b>: quem tem a pasta compartilhada consegue abrir os arquivos direto pelo Explorer. ' +
      'Da mesma forma, o "Só ver" esconde os botões de gravar da ferramenta, e o Registro de edições anota o que foi gravado <b>pela ferramenta</b>; o que alguém alterar diretamente no arquivo, por fora, não aparece. ' +
      'É como a recepção de um prédio: controla quem entra pela porta da frente, mas não tranca as janelas. O cadeado de verdade vem com o Azure (login da conta Microsoft). Até lá, o importante é: <b>só compartilhar a pasta com quem deve ter acesso</b>.</div></div>';
  }

  /* =====================================================================
     EVENTOS
     ===================================================================== */
  document.addEventListener('submit', ev => { if (ev.target.getAttribute('data-f') === 'cadastro') { ev.preventDefault(); enviarCadastro(); } });

  document.addEventListener('change', ev => {
    const el = ev.target;
    if (el.closest && el.closest('.arvore') && el.hasAttribute('data-x')) {
      const modo = el.closest('.arvore').getAttribute('data-arv');
      if (modo === 'pedido') { acaoArvore(el, pedidoRasc, 'pedido'); redesenharArvorePedido(); }
      else { acaoArvore(el, rasc, 'editar'); render(); }
      return;
    }
    if (el.id === 'selPerfil') { rascPerfil = el.value; render(); return; }
    if (el.id === 'regSub') { reg.sub = el.value; render(); return; }
    if (el.id === 'regPessoa') { reg.pessoa = el.value; render(); return; }
    if (el.id === 'regPeriodo') { reg.periodo = el.value; render(); return; }
    if (el.hasAttribute && el.hasAttribute('data-ren')) {
      const tab = el.getAttribute('data-ren') === 'm' ? 'modulo' : 'submodulo', id = el.getAttribute('data-id'), novo = el.value.trim();
      const atual = D[tab].find(x => x.id === id);
      if (!novo || !atual) { if (atual) el.value = atual.nome; return; }
      if (novo === atual.nome) return;
      fazer([tab], DD => {
        const t = DD[tab].find(x => x.id === id); if (!t) return 'Não encontrei este item.';
        H.push(['Renomeou ' + (tab === 'modulo' ? 'módulo' : 'submódulo'), '', t.nome + ' → ' + novo, tab === 'modulo' ? id : t.modulo_id]); t.nome = novo;
      }, 'Nome salvo.');
      return;
    }
    if (el.hasAttribute && el.hasAttribute('data-atv')) {
      const tab = el.getAttribute('data-atv') === 'm' ? 'modulo' : 'submodulo', id = el.getAttribute('data-id'), on = el.checked;
      fazer([tab], DD => {
        const t = DD[tab].find(x => x.id === id); if (!t) return 'Não encontrei este item.';
        t.ativo = on; H.push([(on ? 'Ligou ' : 'Desligou ') + (tab === 'modulo' ? 'módulo' : 'submódulo'), '', t.nome, tab === 'modulo' ? id : t.modulo_id]);
      }, on ? 'Ligado.' : 'Desligado (só escondido; nada foi apagado).');
    }
  });

  document.addEventListener('input', ev => {
    const id = ev.target.id;
    if (id === 'buscaP' || id === 'regBusca') {
      if (id === 'buscaP') filtroTxt = ev.target.value; else reg.busca = ev.target.value;
      const pos = ev.target.selectionStart; render(); const b = document.getElementById(id); b.focus(); b.setSelectionRange(pos, pos);
    }
  });

  document.addEventListener('click', async ev => {
    const el = ev.target.closest('[data-a],[data-aba],[data-u],[data-fs],[data-rm],button[data-x="abrir"]');
    if (!el || !$('#app').contains(el)) return;
    if (el.matches('button[data-x="abrir"]')) {
      const modo = el.closest('.arvore').getAttribute('data-arv');
      acaoArvore(el, modo === 'pedido' ? pedidoRasc : rasc, modo);
      if (modo === 'pedido') redesenharArvorePedido(); else render();
      return;
    }
    if (ocupado) return;
    if (el.hasAttribute('data-aba')) { if (aba === 'pessoas' && alterado() && !confirm('Há mudanças não salvas. Sair mesmo assim?')) return; aba = el.getAttribute('data-aba'); pedidoRasc = null; if (aba === 'registro') REG = null; render(); return; }
    if (el.hasAttribute('data-fs')) { filtroSit = el.getAttribute('data-fs'); render(); return; }
    if (el.hasAttribute('data-rm')) { reg.mod = el.getAttribute('data-rm'); reg.sub = ''; render(); return; }
    if (el.hasAttribute('data-u')) { if (alterado() && !confirm('Há mudanças não salvas. Trocar de pessoa mesmo assim?')) return; abrirEditor(+el.getAttribute('data-u')); abertos = {}; render(); return; }
    const a = el.getAttribute('data-a'), pid = el.getAttribute('data-p') ? +el.getAttribute('data-p') : null;
    switch (a) {
      case 'cad-trocar': cad = null; pedidoRasc = null; iniciar(); break;
      case 'sair': if (alterado() && !confirm('Há mudanças não salvas. Sair mesmo assim?')) break; sair(); break;
      case 'atualizar':
        setOcupado(true);
        try { await A.carregar(); REG = null; if (sel && sel !== 'novo' && !alterado() && R.usuario(sel)) abrirEditor(sel); avisar('Acessos lidos novamente.'); }
        catch (e) { avisar('Não consegui ler: ' + e.message, true); }
        finally { setOcupado(false); render(); }
        break;
      case 'pedir-abrir': pedidoRasc = { todos: false, mod: {} }; abertos = {}; render(); break;
      case 'pedir-cancelar': pedidoRasc = null; render(); break;
      case 'pedir-enviar': {
        const lista = pedidosDoRascunho(pedidoRasc);
        if (!lista.length) { avisar('Marque pelo menos um módulo.', true); break; }
        const ok = await fazer(['pedido'], DD => {
          const u = eu(); let id = A.maxId(DD.pedido);
          lista.forEach(p => DD.pedido.push({ id: ++id, usuario_id: u.id, tipo: 'modulo', modulo_id: p.modulo_id, submodulos: p.submodulos, nivel: p.nivel, situacao: 'aguardando', decidido_em: '', decidido_por: '', obs: '' }));
          H.push(['Pediu acesso', u.email, lista.map(R.descPedido).join(' · '), '']);
        }, 'Pedido enviado.');
        if (ok) { pedidoRasc = null; render(); }
        break;
      }
      case 'aprovar': if (pid) await aprovar(pid); break;
      case 'recusar': if (pid) await recusar(pid); break;
      case 'ajustar': {
        const p = D.pedido.find(x => x.id === pid); if (!p) break;
        aba = 'pessoas'; abrirEditor(p.usuario_id); abertos = {};
        const m = rasc.mod[p.modulo_id] || (rasc.mod[p.modulo_id] = { admin: false, todos: false, subs: {} });
        if (!m.admin) { if (p.submodulos === '*') m.todos = R.maior(m.todos || null, p.nivel); else p.submodulos.forEach(s => { m.subs[s] = R.maior(m.subs[s] || null, p.nivel); }); }
        abertos['editar' + p.modulo_id] = true; render(); avisar('Ajuste (inclusive Só ver / Pode trabalhar) e clique em "Salvar acessos".');
        break;
      }
      case 'novo': sel = 'novo'; rasc = null; render(); break;
      case 'novo-cancelar': sel = null; render(); break;
      case 'novo-salvar': {
        const nn = $('#nNome').value.trim(), ne = $('#nEmail').value.trim().toLowerCase(), er = A.emailValido(ne);
        if (nn.length < 5 || nn.indexOf(' ') < 0) { avisar('Digite o nome completo (nome e sobrenome).', true); break; }
        if (er) { avisar(er, true); break; }
        const ok = await fazer(['usuario'], DD => {
          if (DD.usuario.some(u => u.email === ne)) return 'Esse e-mail já está cadastrado.';
          DD.usuario.push({ id: A.maxId(DD.usuario) + 1, email: ne, nome: nn, perfil: 'usuario', situacao: 'ativo', senha_hash: '', senha_sal: '', senha_iter: 0, trocar_senha: false, ultimo_acesso: '' });
          H.push(['Cadastrou pessoa', ne, nn, '']);
        }, 'Cadastrada. Agora marque os acessos e salve.');
        if (ok) { const nu = R.porEmail(ne); if (nu) { abrirEditor(nu.id); render(); } }
        break;
      }
      case 'salvar': await salvarPessoa(); break;
      case 'desfazer': abrirEditor(sel); render(); break;
      case 'ver-edicoes': reg = { mod: '', sub: '', pessoa: String(sel), periodo: 'tudo', busca: '' }; aba = 'registro'; render(); break;
      case 'reg-limpar': reg.sub = ''; reg.pessoa = ''; reg.busca = ''; render(); break;
      case 'reg-ler': REG = null; render(); break;
      case 'bloquear': {
        const ub = R.usuario(sel); if (!ub) break;
        if (!confirm('Bloquear o acesso de ' + ub.nome + '? Os acessos ficam guardados; é possível reativá-los depois.')) break;
        await fazer(['usuario'], DD => {
          const u = DD.usuario.find(x => x.id === ub.id); if (!u) return 'Pessoa não encontrada.';
          if (u.perfil === 'suporte' && R.suportesAtivos() <= 1) return 'Não dá para bloquear o único Suporte.';
          if (u.perfil === 'suporte' && !R.ehSuporte(eu())) return 'Só o Suporte bloqueia outro Suporte.';
          u.situacao = 'bloqueado'; H.push(['Bloqueou acesso', u.email, '', '']);
        }, 'Acesso bloqueado.');
        break;
      }
      case 'reativar': {
        const id = sel;
        await fazer(['usuario'], DD => { const u = DD.usuario.find(x => x.id === id); if (!u) return 'Pessoa não encontrada.'; u.situacao = 'ativo'; H.push(['Reativou acesso', u.email, '', '']); }, 'Acesso reativado.');
        break;
      }
      case 'liberar-senha': {
        const us = R.usuario(sel); if (!us) break;
        if (!confirm('Apagar a senha de ' + us.nome + '? No próximo acesso a pessoa cria outra.')) break;
        await fazer(['usuario'], DD => {
          const u = DD.usuario.find(x => x.id === us.id); if (!u) return 'Pessoa não encontrada.';
          u.senha_hash = ''; u.senha_sal = ''; u.senha_iter = 0; u.trocar_senha = true; H.push(['Liberou troca de senha', u.email, '', '']);
        }, 'Senha liberada para troca.');
        if (us.id === (eu() || {}).id) sair();
        break;
      }
      case 'novo-mod': {
        const nm = (prompt('Nome do módulo novo:') || '').trim(); if (!nm) break;
        await fazer(['modulo'], DD => {
          const id = idLivre(A.slug(nm), x => DD.modulo.some(m => m.id === x));
          DD.modulo.push({ id: id, nome: nm, ordem: DD.modulo.length + 1, ativo: true });
          H.push(['Criou módulo', '', nm + ' (código ' + id + ')', id]);
        }, 'Módulo criado.');
        break;
      }
      case 'novo-sub': {
        const mid = el.getAttribute('data-m'), mm = R.modulo(mid); if (!mm) break;
        const ns = (prompt('Nome do submódulo novo em ' + mm.nome + ':') || '').trim(); if (!ns) break;
        await fazer(['submodulo'], DD => {
          const id = idLivre(mid + '.' + A.slug(ns), x => DD.submodulo.some(s => s.id === x));
          DD.submodulo.push({ id: id, modulo_id: mid, nome: ns, ordem: DD.submodulo.filter(s => s.modulo_id === mid).length + 1, ativo: true });
          H.push(['Criou submódulo', '', mm.nome + ' › ' + ns + ' (código ' + id + ')', mid]);
        }, 'Submódulo criado.');
        break;
      }
      case 'regras-salvar': {
        const dom = $('#rDom').value.trim(), mn = Math.max(6, +$('#rMin').value || 8), hs = Math.max(1, +$('#rHoras').value || 12), dm = Math.min(365, Math.max(0, Math.floor(+$('#rDias').value) || 0)), nvp = $('#rNivel').value === 'editar' ? 'editar' : 'ver';
        if (!dom) { avisar('Informe pelo menos um domínio.', true); break; }
        const lst = id => ($(id) ? $(id).value : '').split(/[,;\s]+/).map(x => x.trim().toLowerCase()).filter(Boolean);
        const emModo = ['valendo', 'teste', 'desligado'].includes($('#rEmModo') && $('#rEmModo').value) ? $('#rEmModo').value : 'teste';
        const emPara = lst('#rEmPara'), emCopia = lst('#rEmCopia'), emTeste = lst('#rEmTeste'), emComo = ($('#rEmComo') ? $('#rEmComo').value : '').trim();
        const emRuim = emPara.concat(emCopia, emTeste).filter(x => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x));
        if (emRuim.length) { avisar('E-mail inválido no aviso por e-mail: ' + emRuim.join(', '), true); break; }
        if (emModo === 'teste' && !emTeste.length) { avisar('No modo teste, informe o e-mail de teste.', true); break; }
        if (emModo === 'valendo' && !emPara.length) { avisar('Informe quem recebe os pedidos novos.', true); break; }
        await fazer(['parametro'], DD => {
          const DESC = { dias_manter_conectado: 'Dias que a pessoa fica conectada quando marca "Manter conectado neste computador" (renova a cada uso; 0 = sem a caixa)' };
          const pr = (k, v) => { const r = DD.parametro.find(x => x.chave === k); if (r) r.valor = v; else DD.parametro.push({ id: A.maxId(DD.parametro) + 1, chave: k, valor: v, descricao: DESC[k] || '' }); };
          pr('dominios', dom); pr('senha_minimo', mn); pr('horas_sessao', hs); pr('dias_manter_conectado', dm); pr('nivel_padrao', nvp);
          pr('email_aviso_modo', emModo); pr('email_aviso_pedidos_para', emPara.join(', ')); pr('email_aviso_copia', emCopia.join(', ')); pr('email_aviso_teste', emTeste.join(', ')); if (emComo) pr('email_aviso_como_entrar', emComo);
          H.push(['Mudou regras', '', 'Domínios: ' + dom + ' · senha mín. ' + mn + ' · manter conectado: ' + (dm ? dm + ' dias' : 'desligado') + ' · sem manter: ' + hs + ' h · começa como: ' + NIVEL[nvp] + ' · aviso por e-mail: ' + emModo, '']);
        }, 'Regras salvas.');
        break;
      }
    }
  });

  // voltou para a aba do navegador: lê os acessos de novo, sem atrapalhar quem está editando
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible' || !eu() || cad || ocupado || alterado() || pedidoRasc) return;
    try { await A.carregar(); if (sel && sel !== 'novo' && R.usuario(sel)) abrirEditor(sel); render(); } catch (e) { }
  });

  iniciar();
})();
