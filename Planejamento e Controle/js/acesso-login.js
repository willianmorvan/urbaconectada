/* =====================================================================
   ACESSO-LOGIN — login próprio da Produção Conectada (17/11/2026)
   Feito a partir do esboço "Esboços\Governança de acesso" (as regras são as mesmas).
   - Dados em Banco de dados\_Comum\ (lidos e gravados pela pasta da equipe, UCPastas "comum"):
     comum_modulo, comum_submodulo, comum_usuario, comum_permissao, comum_pedido_acesso,
     comum_acesso_historico, comum_acesso_parametro e a pasta "Registro de edições"
     (comum_registro_edicao_AAAA-MM.json, um arquivo por mês).
   - Antes de gravar: confere se o arquivo mudou desde que foi lido e guarda a versão anterior
     em _Comum\_anteriores\ (o mesmo jeito da tela Comercial).
   - A senha nunca é guardada: só um resumo PBKDF2-SHA256 com sal (não dá para voltar à senha).
   - Sessão no navegador (localStorage "uc.acesso.sessao"), vale para todas as páginas.
     23/11/2026: caixinha "Manter conectado neste computador" (marcada por padrão) → dura dias_manter_conectado
     (parâmetro, padrão 30, muda na aba Regras do painel; 0 = sem a caixinha) e renova a cada uso; sem marcar → horas_sessao.
     O e-mail usado fica lembrado (localStorage "uc.acesso.ultimoEmail"); formulários com autocomplete username/current-password.
   LIMITE: enquanto a ferramenta for página aberta da pasta do OneDrive, o login organiza e registra,
   mas não tranca (quem tem a pasta abre os arquivos pelo Explorer). Cadeado de verdade só com o Azure.

   Para as páginas (precisa do acesso-pastas.js antes deste arquivo):
     await UCAcesso.exigir({ modulo: "planejamento_controle", sub: "gerencial" })  → pede o login e confere o acesso
     UCAcesso.nivel(modulo, sub)       → null (não vê) · "ver" (só ver) · "editar" (pode trabalhar) · "misto" (só módulo)
     UCAcesso.podeVer / podeEditar(modulo, sub)
     await UCAcesso.registrar(modulo, sub, acao, onde, detalhe)  → "" (gravou) ou o texto do problema
     UCAcesso.aplicar(modulo, sub)     → esconde [data-uc-editar] quando for "Só ver"
     UCAcesso.filtrar()                → esconde [data-uc-modulo][data-uc-sub] sem acesso (Centrais e tela inicial)
     UCAcesso.mostrarUsuario()         → nome + "Sair" na faixa Urba
   Módulo e submódulo podem ir pelo código (id) ou pelo nome (sem diferença de acento/maiúscula).
   Objeto: window.UCAcesso. Não renomear o arquivo nem o objeto (as páginas vão depender deles).
   ===================================================================== */
(function () {
  'use strict';
  const A = window.UCAcesso = {};

  const ARQ = A.ARQ = {
    modulo: 'comum_modulo.json', submodulo: 'comum_submodulo.json', usuario: 'comum_usuario.json',
    permissao: 'comum_permissao.json', pedido: 'comum_pedido_acesso.json',
    historico: 'comum_acesso_historico.json', parametro: 'comum_acesso_parametro.json'
  };
  const PASTA_REG = A.PASTA_REG = 'Registro de edições';
  const CH_SESSAO = 'uc.acesso.sessao';
  A.PERFIS = { suporte: 'Suporte', admin_geral: 'Administração geral', usuario: 'Usuário' };
  A.SIT = { pendente: 'Aguardando aprovação', ativo: 'Ativo', bloqueado: 'Bloqueado' };
  A.NIVEL = { ver: '👁 Só ver', editar: '✎ Pode trabalhar' };

  const D = A.dados = { modulo: [], submodulo: [], usuario: [], permissao: [], pedido: [], historico: [], parametro: [] };
  const MARCA = {};
  let pastaFixa = null, pastaC = null, euId = null, carregado = false;

  /* ---------- utilidades ---------- */
  const esc = A.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const agora = A.agora = () => new Date().toISOString();
  const dois = n => String(n).padStart(2, '0');
  const norm = A.norm = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  A.slug = s => norm(s).replace(/ /g, '_') || 'item';
  A.maxId = l => l.reduce((m, r) => (typeof r.id === 'number' && r.id > m ? r.id : m), 0);
  function erro(codigo, texto) { const e = new Error(texto); e.codigo = codigo; return e; }
  const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s); };
  const deB64 = t => { const s = atob(t), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };

  /* ---------- parâmetros (comum_acesso_parametro: linhas chave/valor) ---------- */
  A.par = k => { const r = D.parametro.find(x => x.chave === k); return r ? r.valor : null; };
  /* dias_manter_conectado: "Manter conectado neste computador" (23/11/2026). 0 = opção desligada (só vale horas_sessao). */
  const PADRAO_PAR = { dominios: 'urba.com.br', senha_minimo: 8, horas_sessao: 12, dias_manter_conectado: 30, nivel_padrao: 'ver', senha_iteracoes: 150000 };
  A.diasManter = () => { const v = A.parametro('dias_manter_conectado'); const n = Math.floor(+v); return isFinite(n) && n > 0 ? Math.min(n, 365) : 0; };
  A.parametro = k => { const v = A.par(k); return v == null || v === '' ? PADRAO_PAR[k] : v; };

  /* =====================================================================
     LER E GRAVAR (pasta _Comum)
     ===================================================================== */
  async function pastaComum() {
    if (pastaFixa) return pastaFixa;
    if (pastaC) return pastaC;
    if (!window.UCPastas) throw erro('pasta', 'Falta o arquivo acesso-pastas.js nesta página.');
    pastaC = await UCPastas.pasta('comum');
    if (!pastaC) throw erro('pasta', 'A pasta da equipe não está liberada.');
    return pastaC;
  }
  /* Só para teste: usar outra pasta no lugar de Banco de dados\_Comum (ex.: uma cópia dos dados) */
  A.usarPasta = h => { pastaFixa = h; pastaC = null; carregado = false; };
  /* MODO TESTE (só as conversas do Claude usam): se a aba do navegador tiver sessionStorage "uc.acesso.teste" = <nome>,
     os dados vêm de uma CÓPIA guardada no armazenamento privado do navegador (pasta <nome>), nunca do Banco de dados.
     Aparece a etiqueta laranja "MODO TESTE". Fechar a aba desliga. */
  let modoTeste = false;
  async function ligarTeste() {
    let n = ''; try { n = sessionStorage.getItem('uc.acesso.teste') || ''; } catch (e) { }
    if (!n || pastaFixa || !navigator.storage || !navigator.storage.getDirectory) return;
    pastaFixa = await (await navigator.storage.getDirectory()).getDirectoryHandle(n, { create: true });
    modoTeste = true;
    const e = document.createElement('div');
    e.textContent = 'MODO TESTE · cópia dos dados (' + n + '), não é o Banco de dados';
    e.style.cssText = 'position:fixed;left:10px;bottom:10px;z-index:10001;background:#F39530;color:#fff;font:700 11px/1 Segoe UI,Arial,sans-serif;letter-spacing:.04em;padding:6px 10px;border-radius:100px;pointer-events:none';
    document.body.appendChild(e);
  }
  A.modoTeste = () => modoTeste;

  const marcaDe = f => f.lastModified + '|' + f.size;
  async function lerArq(pasta, nome) {
    let f;
    try { f = await (await pasta.getFileHandle(nome)).getFile(); }
    catch (e) { if (e.name === 'NotFoundError') return { marca: null, v: [] }; throw e; }
    const t = (await f.text()).replace(/^﻿/, '');
    return { marca: marcaDe(f), v: t.trim() ? JSON.parse(t) : [] };
  }
  async function marcaAtual(pasta, nome) { try { return marcaDe(await (await pasta.getFileHandle(nome)).getFile()); } catch (e) { if (e.name === 'NotFoundError') return null; throw e; } }
  const textoTabela = l => '[\n' + l.map(r => ' ' + JSON.stringify(r)).join(',\n') + (l.length ? '\n' : '') + ']\n';
  async function escrever(fh, texto) { const w = await fh.createWritable(); await w.write(texto); await w.close(); }
  function carimboArq() { const d = new Date(); return d.getFullYear() + '-' + dois(d.getMonth() + 1) + '-' + dois(d.getDate()) + '_' + dois(d.getHours()) + dois(d.getMinutes()) + dois(d.getSeconds()); }

  A.carregar = async () => {
    const pasta = await pastaComum();
    const tabs = Object.keys(ARQ);
    const r = await Promise.all(tabs.map(t => lerArq(pasta, ARQ[t])));
    tabs.forEach((t, i) => { D[t] = Array.isArray(r[i].v) ? r[i].v : []; MARCA[t] = r[i].marca; });
    if (!MARCA.usuario || !D.usuario.length) throw erro('naoMontado', 'Não foi possível encontrar a lista de pessoas do login (Banco de dados › _Comum › comum_usuario.json).');
    carregado = true;
    if (!pastaFixa) guardarRetrato();
    return D;
  };

  /* ABRIR NA HORA (24/11/2026, pedido do Felipe: "nada de tela de carregamento").
     A lista de acessos lida por último fica guardada no navegador (UC.cache "uc.acesso.retrato").
     Ao abrir uma página, a entrada usa essa lista e a página aparece na hora; logo depois a lista de verdade é lida da pasta.
     Se a pessoa perdeu o acesso ou a sessão caiu, a página abre de novo e pede a entrada. Gravar sempre confere o arquivo (MARCA). */
  const CH_RETRATO = 'uc.acesso.retrato';
  function guardarRetrato() { if (window.UC && UC.cache) UC.cache.gravar(CH_RETRATO, { D: JSON.parse(JSON.stringify(D)), MARCA: Object.assign({}, MARCA) }); }
  async function usarRetrato() {
    if (carregado || pastaFixa || !window.UC || !UC.cache) return false;
    const r = await UC.cache.ler(CH_RETRATO);
    if (!r || !r.D || !Array.isArray(r.D.usuario) || !r.D.usuario.length) return false;
    Object.keys(D).forEach(t => { D[t] = Array.isArray(r.D[t]) ? r.D[t] : []; });
    Object.assign(MARCA, r.MARCA || {});
    return true;
  }
  function conferirDepois(o) {
    const vai = async () => {
      try { await A.carregar(); } catch (e) { return; }      // sem a pasta agora: fica com a lista guardada
      const u = lerSessao();
      if (!u || u.id !== euId || (o.modulo && !A.podeVer(o.modulo, o.sub))) location.reload();
      else try { window.dispatchEvent(new Event('ucacesso')); } catch (e) { }   // lista nova: quem quiser redesenha
    };
    if (window.UC && UC.depoisDaTela) UC.depoisDaTela(vai); else setTimeout(vai, 300);
  }
  A.carregado = () => carregado;

  /* Muda uma ou mais tabelas com segurança.
     fn(D) muda os dados (procurando tudo pelo id) ou devolve um texto de erro (nada é gravado).
     Se alguém gravou a tabela depois da leitura: lê de novo e repete fn uma vez (o.semRepetir = não repete: pede para refazer).
     Antes de gravar, a versão anterior vai para _Comum\_anteriores (o.semCopia = sem cópia, para coisas pequenas como "último acesso"). */
  A.alterar = async (tabelas, fn, o) => {
    o = o || {};
    const pasta = await pastaComum();
    for (let vez = 0; vez < 2; vez++) {
      const antes = {}; tabelas.forEach(t => { antes[t] = JSON.stringify(D[t]); });
      let r;
      try { r = fn(D); } catch (e) { tabelas.forEach(t => { D[t] = JSON.parse(antes[t]); }); throw e; }
      if (typeof r === 'string' && r) { tabelas.forEach(t => { D[t] = JSON.parse(antes[t]); }); throw erro('regra', r); }
      const mudou = tabelas.filter(t => JSON.stringify(D[t]) !== antes[t]);
      if (!mudou.length) return '';
      let conflito = false;
      for (const t of tabelas) if ((await marcaAtual(pasta, ARQ[t])) !== MARCA[t]) conflito = true;
      if (conflito) {
        await A.carregar();
        if (o.semRepetir || vez) throw erro('conflito', 'Outra pessoa mudou os acessos enquanto esta tela estava aberta. Os dados foram lidos novamente: confira e repita a operação.');
        continue;
      }
      const quando = agora(), ator = o.ator || (A.eu() ? A.eu().email : '(sem login)');
      const carimbo = carimboArq();
      for (const t of mudou) {
        const velhos = {}; JSON.parse(antes[t]).forEach(x => { velhos[String(x.id)] = JSON.stringify(x); });
        D[t].forEach(x => {
          const v = velhos[String(x.id)];
          if (v === JSON.stringify(x)) return;
          if (!v && !x.criado_em) x.criado_em = quando;
          x.alterado_em = quando; x.alterado_por = ator;
        });
        const fh = await pasta.getFileHandle(ARQ[t], { create: true });
        if (!o.semCopia) {
          const velho = await (await fh.getFile()).text();
          if (velho.trim()) await escrever(await (await pasta.getDirectoryHandle('_anteriores', { create: true })).getFileHandle(ARQ[t].replace(/\.json$/, '') + '_' + carimbo + '.json', { create: true }), velho);
        }
        await escrever(fh, textoTabela(D[t]));
        MARCA[t] = await marcaAtual(pasta, ARQ[t]);
      }
      return '';
    }
  };

  /* Histórico de acessos: só acrescenta (lê o arquivo na hora, junta a linha nova e grava). Nunca apaga. */
  A.anotar = async (acao, alvo, detalhe, modulo_id, quem) => {
    const pasta = await pastaComum();
    const u = A.eu(), q = agora();
    const r = await lerArq(pasta, ARQ.historico);
    const l = Array.isArray(r.v) ? r.v : [];
    l.push({ id: A.maxId(l) + 1, quando: q, quem: quem || (u ? u.nome : '(entrada)'), quem_email: u ? u.email : '', acao: acao, alvo: alvo || '', modulo_id: modulo_id || '', detalhe: detalhe || '', criado_em: q, alterado_em: q, alterado_por: u ? u.email : (quem || '') });
    await escrever(await pasta.getFileHandle(ARQ.historico, { create: true }), textoTabela(l));
    D.historico = l; MARCA.historico = await marcaAtual(pasta, ARQ.historico);
  };

  /* =====================================================================
     REGRAS (as mesmas do esboço)
     ===================================================================== */
  const ord = (a, b) => (a.ordem || 0) - (b.ordem || 0);
  const maior = (a, b) => (a === 'editar' || b === 'editar') ? 'editar' : (a || b || null);
  const R = A.regras = {};
  R.ord = ord; R.maior = maior;
  R.padrao = () => A.parametro('nivel_padrao') === 'editar' ? 'editar' : 'ver';
  R.usuario = id => D.usuario.find(u => u.id === id);
  R.porEmail = e => D.usuario.find(u => u.email === String(e || '').toLowerCase());
  R.modulo = id => D.modulo.find(m => m.id === id);
  R.sub = id => D.submodulo.find(s => s.id === id);
  R.modsAtivos = () => D.modulo.filter(m => m.ativo).sort(ord);
  R.subsDe = mid => D.submodulo.filter(s => s.modulo_id === mid && s.ativo).sort(ord);

  R.ehGeral = u => !!u && u.situacao === 'ativo' && (u.perfil === 'suporte' || u.perfil === 'admin_geral');
  R.ehSuporte = u => !!u && u.situacao === 'ativo' && u.perfil === 'suporte';
  R.administra = (u, mid) => {
    if (!u || u.situacao !== 'ativo') return false;
    if (R.ehGeral(u)) return true;
    return D.permissao.some(p => p.usuario_id === u.id && p.modulo_id === mid && p.nivel === 'admin');
  };
  R.modsQueAdministra = u => R.modsAtivos().filter(m => R.administra(u, m.id));
  R.ehAprovador = u => R.modsQueAdministra(u).length > 0;

  /* acesso lido das permissões: todos = false|'ver'|'editar'; mod[mid] = {admin, todos:false|nivel, subs:{sid:nivel}} */
  R.lerAcesso = uid => {
    const a = { todos: false, mod: {} };
    D.permissao.forEach(p => {
      if (p.usuario_id !== uid) return;
      if (p.modulo_id === '*') { a.todos = maior(a.todos || null, p.nivel === 'admin' ? 'editar' : p.nivel); return; }
      const m = a.mod[p.modulo_id] || (a.mod[p.modulo_id] = { admin: false, todos: false, subs: {} });
      if (p.nivel === 'admin') { m.admin = true; m.todos = 'editar'; }
      else if (p.submodulo_id === '*') m.todos = maior(m.todos || null, p.nivel);
      else m.subs[p.submodulo_id] = maior(m.subs[p.submodulo_id] || null, p.nivel);
    });
    return a;
  };
  R.nivelSub = (r, mid, sid) => {
    const m = r.mod[mid];
    return maior(maior(r.todos || null, m && m.admin ? 'editar' : null), maior(m && m.todos || null, m && m.subs[sid] || null));
  };
  R.nivelMod = (r, mid) => {
    const subs = R.subsDe(mid), m = r.mod[mid];
    if (!subs.length) return maior(r.todos || null, m ? (m.admin ? 'editar' : (m.todos || null)) : null);
    const k = {}; subs.forEach(s => { const n = R.nivelSub(r, mid, s.id); if (n) k[n] = 1; });
    const l = Object.keys(k); return !l.length ? null : (l.length > 1 ? 'misto' : l[0]);
  };
  R.estadoMod = (r, mid) => {
    if (r.todos) return 'sim';
    const m = r.mod[mid]; if (!m) return 'nao';
    if (m.todos || m.admin) return 'sim';
    const subs = R.subsDe(mid), n = subs.filter(s => m.subs[s.id]).length;
    if (!n) return 'nao';
    return n >= subs.length ? 'sim' : 'parcial';
  };
  /* nível de uma pessoa (null = não vê). Módulo ou submódulo desligado: ninguém vê, menos Suporte e Adm. geral. */
  R.nivelDe = (u, mid, sid) => {
    if (!u || u.situacao !== 'ativo') return null;
    if (R.ehGeral(u)) return 'editar';
    const m = R.modulo(mid); if (!m || !m.ativo) return null;
    if (sid) { const s = R.sub(sid); if (s && !s.ativo) return null; }
    const a = R.lerAcesso(u.id);
    return sid ? R.nivelSub(a, mid, sid) : R.nivelMod(a, mid);
  };
  R.subsQueUsa = (u, mid) => R.subsDe(mid).map(s => ({ s: s, nivel: R.nivelDe(u, mid, s.id) })).filter(x => x.nivel);
  R.usaModulo = (u, mid) => {
    if (R.ehGeral(u)) return true;
    if (!u) return false;
    const a = R.lerAcesso(u.id);
    return !!a.todos || R.estadoMod(a, mid) !== 'nao';
  };
  R.textoMod = (r, mid) => {
    const n = R.subsDe(mid).length, m = r.mod[mid], nv = R.nivelMod(r, mid);
    const suf = nv === 'ver' ? ', só ver' : (nv === 'misto' ? ', parte só ver' : '');
    if (r.todos) return 'todos' + suf;
    if (!m) return '';
    if (m.admin) return 'administra, todos';
    if (m.todos) return (n ? 'todos, inclui novos' : 'liberado') + suf;
    if (R.estadoMod(r, mid) === 'nao') return '';
    const k = R.subsDe(mid).filter(s => m.subs[s.id]).length;
    return k + ' de ' + n + suf;
  };
  R.resumoRasc = r => {
    if (r.todos) return 'Todos os módulos' + (r.todos === 'ver' ? ' (só ver)' : '');
    const p = R.modsAtivos().map(m => { const t = R.textoMod(r, m.id); return t ? m.nome + ': ' + t : ''; }).filter(Boolean);
    return p.length ? p.join(' · ') : 'Nada (não vê nenhum módulo)';
  };
  R.resumoAcesso = u => R.ehGeral(u) ? 'Tudo (pelo perfil ' + A.PERFIS[u.perfil] + ')' : R.resumoRasc(R.lerAcesso(u.id));
  R.quemDecide = mid => {
    const adm = D.usuario.filter(u => u.situacao === 'ativo' && !R.ehGeral(u) && R.administra(u, mid)).map(u => u.nome);
    return (adm.length ? adm.join(', ') + ' (administração do módulo) ou ' : '') + 'a administração geral';
  };
  R.podeDecidir = (ator, p) => {
    if (p.situacao !== 'aguardando') return false;
    if (p.tipo === 'modulo') return R.administra(ator, p.modulo_id);
    const alvo = R.usuario(p.usuario_id);
    if (alvo && alvo.perfil === 'suporte' && !R.ehSuporte(ator)) return false;
    if (R.ehGeral(ator)) return true;
    return R.modsQueAdministra(ator).some(m => alvo && R.usaModulo(alvo, m.id));
  };
  R.podeMudarPerfil = (ator, alvo) => {
    if (!R.ehGeral(ator)) return false;
    if (alvo.perfil === 'suporte' && !R.ehSuporte(ator)) return false;
    return true;
  };
  R.perfisPermitidos = ator => R.ehSuporte(ator) ? ['usuario', 'admin_geral', 'suporte'] : ['usuario', 'admin_geral'];
  R.suportesAtivos = () => D.usuario.filter(u => u.perfil === 'suporte' && u.situacao === 'ativo').length;
  R.descPedido = p => {
    const m = R.modulo(p.modulo_id); if (!m) return '';
    const nv = p.nivel === 'ver' ? ' — só ver' : ' — trabalhar';
    if (p.submodulos === '*') return m.nome + ' (todos)' + nv;
    return m.nome + ': ' + (p.submodulos || []).map(id => { const s = R.sub(id); return s ? s.nome : '?'; }).join(', ') + nv;
  };

  /* ---------- senha ---------- */
  A.resumoSenha = (senha, salB64, iter) => {
    if (!window.crypto || !crypto.subtle) return Promise.reject(new Error('Este navegador não tem a proteção de senha. Abra no Microsoft Edge.'));
    const sal = salB64 ? deB64(salB64) : crypto.getRandomValues(new Uint8Array(16));
    iter = iter || +A.parametro('senha_iteracoes') || 150000;
    return crypto.subtle.importKey('raw', new TextEncoder().encode(senha), 'PBKDF2', false, ['deriveBits'])
      .then(k => crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: iter }, k, 256))
      .then(bits => ({ hash: b64(new Uint8Array(bits)), sal: b64(sal), iter: iter }));
  };
  A.regraSenha = s => {
    const min = +A.parametro('senha_minimo') || 8;
    if (s.length < min) return 'Mínimo de ' + min + ' caracteres.';
    if (!/[a-zA-Z]/.test(s) || !/[0-9]/.test(s)) return 'Use letras e números.';
    return '';
  };
  A.dominios = () => String(A.parametro('dominios') || '').split(/[;,\s]+/).filter(Boolean).map(x => x.toLowerCase().replace(/^@/, ''));
  A.emailValido = e => {
    const m = /^[a-z0-9._%+-]+@([a-z0-9.-]+\.[a-z]{2,})$/.exec(e);
    if (!m) return 'Digite um e-mail completo (ex.: nome.sobrenome@urba.com.br).';
    if (A.dominios().indexOf(m[1]) < 0) return 'Use o seu e-mail da Urba (@' + A.dominios().join(' ou @') + ').';
    return '';
  };

  /* =====================================================================
     SESSÃO
     ===================================================================== */
  const marcaSenha = u => String(u.senha_hash || '').slice(-12);
  /* "Manter conectado": vale dias_manter_conectado e RENOVA a cada uso (quem usa sempre não digita de novo).
     Sem marcar: vale horas_sessao. Em qualquer caso a sessão cai se a senha mudar, se a pessoa for bloqueada ou se clicar em "Sair". */
  const validade = manter => manter && A.diasManter() ? A.diasManter() * 86400000 : (+A.parametro('horas_sessao') || 12) * 3600000;
  function gravarSessao(u, manter) {
    try { localStorage.setItem(CH_SESSAO, JSON.stringify({ id: u.id, email: u.email, m: marcaSenha(u), manter: !!manter, ate: Date.now() + validade(manter) })); } catch (e) { }
  }
  function lerSessao() {
    try {
      const s = JSON.parse(localStorage.getItem(CH_SESSAO));
      if (!s || !(s.ate > Date.now())) return null;
      const u = D.usuario.find(x => x.id === s.id && x.email === s.email);
      if (!u || u.situacao === 'bloqueado' || !u.senha_hash || marcaSenha(u) !== s.m) return null;
      if (s.manter) { if (!A.diasManter()) return null; gravarSessao(u, true); }  // renova; se a opção foi desligada nas Regras, pede a senha
      return u;
    } catch (e) { return null; }
  }
  A.eu = () => (euId == null ? null : (D.usuario.find(u => u.id === euId) || null));
  /* último e-mail usado neste computador (para já vir preenchido) */
  const CH_ULTIMO = 'uc.acesso.ultimoEmail';
  const ultimoEmail = () => { try { return localStorage.getItem(CH_ULTIMO) || ''; } catch (e) { return ''; } };
  async function abrirSessao(u, comoEntrou, manter) {
    euId = u.id;
    gravarSessao(u, manter);
    try { localStorage.setItem(CH_ULTIMO, u.email); } catch (e) { }
    // último acesso e histórico: se não der para gravar agora, não atrapalha a entrada
    try { await A.alterar(['usuario'], DD => { const x = DD.usuario.find(y => y.id === u.id); if (x) x.ultimo_acesso = agora(); }, { semCopia: true, ator: u.email }); } catch (e) { }
    try { await A.anotar(comoEntrou || 'Entrou', u.email, ''); } catch (e) { }
  }
  A.sair = () => { euId = null; try { localStorage.removeItem(CH_SESSAO); } catch (e) { } };

  /* =====================================================================
     NÍVEL, REGISTRO E AJUDAS PARA AS PÁGINAS
     ===================================================================== */
  function acharMod(x) { if (!x) return null; return D.modulo.find(m => m.id === x) || D.modulo.find(m => norm(m.nome) === norm(x)) || D.modulo.find(m => m.id === A.slug(x)) || null; }
  function acharSub(m, x) { if (!m || !x) return null; return D.submodulo.find(s => s.modulo_id === m.id && (s.id === x || s.id === m.id + '.' + x || norm(s.nome) === norm(x))) || null; }
  A.achar = (modulo, sub) => { const m = acharMod(modulo); return { m: m, s: acharSub(m, sub) }; };
  A.nivel = (modulo, sub) => {
    const u = A.eu(); if (!u) return null;
    if (R.ehGeral(u)) return 'editar';
    const x = A.achar(modulo, sub); if (!x.m) return null;
    if (sub && !x.s) { // submódulo que ainda não está na lista: vale o que a pessoa tem no módulo inteiro
      if (!x.m.ativo || u.situacao !== 'ativo') return null;
      return R.nivelSub(R.lerAcesso(u.id), x.m.id, '\u0000');
    }
    return R.nivelDe(u, x.m.id, x.s ? x.s.id : null);
  };
  A.podeVer = (modulo, sub) => !!A.nivel(modulo, sub);
  A.podeEditar = (modulo, sub) => A.nivel(modulo, sub) === 'editar';

  /* Registro de edições: cada página chama ao gravar. Devolve "" (registrado) ou o texto do problema. */
  A.registrar = async (modulo, sub, acao, onde, detalhe) => {
    try {
      const u = A.eu(); if (!u) return 'Entre com o seu e-mail para gravar.';
      const n = A.nivel(modulo, sub);
      if (!n) return 'Você não tem acesso a este submódulo. Nada foi gravado.';
      if (n !== 'editar') return 'Você só pode visualizar este submódulo. Nada foi gravado.';
      const x = A.achar(modulo, sub), q = agora();
      const pasta = await (await pastaComum()).getDirectoryHandle(PASTA_REG, { create: true });
      const nome = 'comum_registro_edicao_' + q.slice(0, 7) + '.json';
      const r = await lerArq(pasta, nome), l = Array.isArray(r.v) ? r.v : [];
      l.push({ id: A.maxId(l) + 1, quando: q, usuario_id: u.id, usuario_nome: u.nome, usuario_email: u.email,
        modulo_id: x.m ? x.m.id : String(modulo || ''), submodulo_id: x.s ? x.s.id : (sub ? (x.m ? x.m.id + '.' : '') + A.slug(sub) : ''),
        acao: String(acao || ''), o_que: String(onde || ''), detalhe: String(detalhe || ''), criado_em: q, alterado_em: q, alterado_por: u.email });
      await escrever(await pasta.getFileHandle(nome, { create: true }), textoTabela(l));
      return '';
    } catch (e) { return 'Não consegui anotar no Registro de edições: ' + e.message; }
  };
  /* para o painel: lê os meses do registro (desdeMes = "AAAA-MM" ou vazio para tudo) */
  A.lerRegistro = async desdeMes => {
    let pasta; try { pasta = await (await pastaComum()).getDirectoryHandle(PASTA_REG); } catch (e) { return []; }
    const nomes = [];
    for await (const [nome, h] of pasta.entries()) { const m = /^comum_registro_edicao_(\d{4}-\d{2})\.json$/.exec(nome); if (h.kind === 'file' && m && (!desdeMes || m[1] >= desdeMes)) nomes.push(nome); }
    const partes = await Promise.all(nomes.map(n => lerArq(pasta, n).then(r => (Array.isArray(r.v) ? r.v : []).map(e => Object.assign({ arquivo: n }, e))).catch(() => [])));
    return [].concat.apply([], partes);
  };

  /* esconde os botões de gravar quando for "Só ver" */
  A.aplicar = (modulo, sub, raiz) => {
    const n = A.nivel(modulo, sub);
    if (n !== 'editar') {
      (raiz || document).querySelectorAll('[data-uc-editar]').forEach(e => { e.hidden = true; e.style.display = 'none'; });
      document.body.classList.add('uc-so-ver');
    }
    return n;
  };
  /* Centrais e tela inicial: esconde cartões sem acesso (data-uc-modulo e, se tiver, data-uc-sub) */
  A.filtrar = raiz => {
    (raiz || document).querySelectorAll('[data-uc-modulo]').forEach(e => {
      const n = A.nivel(e.getAttribute('data-uc-modulo'), e.getAttribute('data-uc-sub') || undefined);
      if (!n) { e.hidden = true; e.style.display = 'none'; }
      else if (n === 'ver') e.classList.add('uc-so-ver');
    });
  };
  A.caminhoPainel = () => {
    const s = document.querySelector('script[src*="acesso-login.js"]'); if (!s) return '';
    const u = s.src.replace(/js\/acesso-login\.js.*$/, 'modulos/acesso/index.html');
    return u === s.src ? '' : u;
  };
  /* nome + Sair na faixa Urba */
  A.mostrarUsuario = faixa => {
    estilo();
    // faixa das páginas (.faixa-urba) ou topo da tela inicial e das Centrais (.topo-u .dir) — 23/11: lá o "Sair" não aparecia
    const f = faixa || document.querySelector('.faixa-urba') || document.querySelector('.topo-u .dir') || document.querySelector('.topo-u'), u = A.eu();
    if (!f || !u || f.querySelector('.uca-eu')) return;
    const e = document.createElement('span'); e.className = 'uca-eu';
    const painel = A.caminhoPainel();
    e.innerHTML = '<span>' + esc(u.nome.split(' ')[0]) + '</span>' + (painel ? '<a href="' + painel + '" title="Meus acessos e pedidos">Meu acesso</a>' : '') + '<button type="button" title="Sair da Produção Conectada">Sair</button>';
    e.querySelector('button').onclick = () => { A.sair(); location.reload(); };
    const voltar = f.querySelector('.faixa-urba__voltar') || f.querySelector('.voltar-u');
    if (voltar) f.insertBefore(e, voltar); else f.appendChild(e);
  };

  /* VOLTAR DE PROPÓSITO (24/11/2026). Regra do Felipe (17/11): na tela inicial ou na Central, se só sobrar UM caminho, abre direto nele.
     Defeito: na Central de Meio Ambiente (um módulo só) o "← Central" voltava e a Central jogava de volta para o módulo.
     Agora: quem CLICOU para subir (← Central, ← Produção Conectada, trilha) ou usou o botão Voltar do Edge fica na página.
     Uso nas Centrais: if (v.length === 1 && UCAcesso.podeAbrirDireto()) location.replace(...) */
  const CH_FICAR = 'uc.ficar';
  const mesmoLugar = u => u.protocol === location.protocol && u.host === location.host;
  document.addEventListener('click', ev => {
    const a = ev.target.closest && ev.target.closest('a[href]'); if (!a || (a.target && a.target !== '_self')) return;
    let u; try { u = new URL(a.getAttribute('href'), location.href); } catch (e) { return; }
    const pasta = decodeURIComponent(u.pathname).replace(/[^/]*$/, ''), aqui = decodeURIComponent(location.pathname);
    // sobe de nível = a pasta do link contém a página atual (ex.: Meio Ambiente/ contém Meio Ambiente/modulos/…)
    if (mesmoLugar(u) && u.pathname !== location.pathname && aqui.startsWith(pasta)) { try { sessionStorage.setItem(CH_FICAR, decodeURIComponent(u.pathname)); } catch (e) { } }
  }, true);
  A.podeAbrirDireto = () => {
    let f = null; try { f = sessionStorage.getItem(CH_FICAR); sessionStorage.removeItem(CH_FICAR); } catch (e) { }
    if (f && f === decodeURIComponent(location.pathname)) return false;
    try { const n = performance.getEntriesByType('navigation')[0]; if (n && n.type === 'back_forward') return false; } catch (e) { }
    return true;
  };

  /* =====================================================================
     TELA DE ENTRADA (sobreposta à página)
     A.entrar(o) → Promise com a pessoa logada.
       o.cadastro(email): e-mail que não existe vai para o cadastro da própria página (o painel).
       Sem o.cadastro, mostra o link para o painel de acesso.
     A.exigir(o) → entra e confere o acesso a o.modulo/o.sub (sem acesso: tela "Pedir acesso").
     ===================================================================== */
  const CSS = `.uca-tela{position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;padding:24px 16px;overflow:auto;background:#195042 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 400'%3E%3Cpath d='M170 22Q200 0 230 22L375 150Q390 163 390 185L390 350Q390 390 350 390L50 390Q10 390 10 350L10 185Q10 163 25 150Z' fill='none' stroke='%23F39530' stroke-width='2' opacity='.45'/%3E%3C/svg%3E") no-repeat right -70px top -110px/320px 320px;font:14px/1.45 'Averta Std','Averta','Segoe UI',Arial,sans-serif;color:#1f2a26}
  .uca-cartao{background:#fff;border-radius:18px;box-shadow:0 18px 50px rgba(0,0,0,.25);width:100%;max-width:440px;padding:30px 30px 26px;margin:auto}
  .uca-marca{display:flex;align-items:center;gap:10px;margin-bottom:18px}.uca-marca span{background:#195042;border-radius:8px;padding:7px 10px;display:flex}.uca-marca img{height:18px}.uca-marca b{font-size:12px;letter-spacing:.14em;color:#195042}
  .uca-cartao h1{font-size:21px;margin:0 0 6px;color:#195042}.uca-cartao p{margin:0 0 16px;color:#6b7671}
  .uca-campo{display:block;margin-bottom:14px}.uca-campo span{display:block;font-size:12.5px;font-weight:600;margin-bottom:5px;color:#38463f}
  .uca-campo input{width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #d6cdc3;border-radius:10px;font:inherit;outline:none}
  .uca-campo input:focus{border-color:#2F6E5A;box-shadow:0 0 0 3px rgba(47,110,90,.15)}
  .uca-dica{font-size:12px;color:#6b7671;margin-top:5px}.uca-dica.ok{color:#2F6E5A}.uca-dica.ruim{color:#B4402F}
  .uca-erro{background:#FBECE8;color:#B4402F;border-radius:10px;padding:9px 12px;margin-bottom:14px;font-size:13px}
  .uca-ok{background:#E8F2EC;color:#195042;border-radius:10px;padding:12px 14px;margin-bottom:14px}
  .uca-botoes{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:6px}
  .uca-btn{background:#195042;color:#fff;border:0;border-radius:100px;padding:10px 20px;font:inherit;font-weight:600;cursor:pointer;text-decoration:none;display:inline-block}
  .uca-btn:hover{background:#2F6E5A}.uca-btn:disabled{opacity:.5;cursor:default}.uca-btn.sec{background:#fff;color:#195042;border:1px solid #c9d8cf}
  .uca-link{background:none;border:0;color:#2F6E5A;text-decoration:underline;padding:0;font:inherit;font-size:13px;cursor:pointer}
  .uca-manter{display:flex;align-items:flex-start;gap:8px;margin:2px 0 14px;font-size:13px;color:#38463f;cursor:pointer}.uca-manter input{margin:2px 0 0;accent-color:#195042;width:16px;height:16px;flex:none}.uca-manter small{display:block;color:#6b7671;font-size:12px}
  .uca-quem{display:flex;align-items:center;gap:8px;background:#F3EEE8;border-radius:10px;padding:8px 12px;margin-bottom:14px;font-size:13px}.uca-quem b{flex:1;overflow:hidden;text-overflow:ellipsis}
  .uca-eu{display:flex;align-items:center;gap:10px;font-size:12.5px;color:#CFE0D3;white-space:nowrap}.uca-eu a{color:#fff!important;text-decoration:underline!important}
  .uca-eu button{background:none;border:1px solid rgba(255,255,255,.3);border-radius:100px;color:#fff;padding:3px 11px;font:inherit;font-size:12px;cursor:pointer}.uca-eu button:hover{background:rgba(255,255,255,.1)}
  @media (max-width:760px){.uca-eu>span{display:none}}`;
  function estilo() { if (document.getElementById('ucaEstilo')) return; const s = document.createElement('style'); s.id = 'ucaEstilo'; s.textContent = CSS; document.head.appendChild(s); }
  function logo() {
    const s = document.querySelector('script[src*="acesso-login.js"]');
    return s ? s.src.replace(/js\/acesso-login\.js.*$/, 'assets/urba-logo-branco.svg') : '';
  }

  let T = null;   // estado da tela de entrada
  function fechar() { const t = document.getElementById('ucaTela'); if (t) t.remove(); document.documentElement.style.overflow = ''; }
  function desenhar() {
    estilo();
    let t = document.getElementById('ucaTela');
    if (!t) { t = document.createElement('div'); t.id = 'ucaTela'; t.className = 'uca-tela'; document.body.appendChild(t); document.documentElement.style.overflow = 'hidden'; }
    const f = T, painel = A.caminhoPainel();
    const marca = '<div class="uca-marca"><span><img src="' + logo() + '" alt="Urba"></span><b>PRODUÇÃO CONECTADA</b></div>';
    const erroH = f.erro ? '<div class="uca-erro">' + esc(f.erro) + '</div>' : '';
    const quem = f.email ? '<div class="uca-quem">✉ <b>' + esc(f.email) + '</b><button type="button" class="uca-link" data-uca="trocar">trocar</button></div>' : '';
    const minimo = +A.parametro('senha_minimo') || 8;
    // e-mail escondido no formulário da senha: é assim que o Edge liga a senha ao e-mail para "Salvar senha" e preencher sozinho
    const userOculto = '<input type="email" name="username" autocomplete="username" value="' + esc(f.email || '') + '" hidden readonly tabindex="-1">';
    const dias = A.diasManter();
    const manterH = dias ? '<label class="uca-manter"><input type="checkbox" id="ucaManter"' + (f.manter === false ? '' : ' checked') + '><span>Manter conectado neste computador<small>Não pede a senha novamente por ' + dias + ' dias, ou até clicar em “Sair”.</small></span></label>' : '';
    let h = '';
    if (f.passo === 'lendo') h = marca + '<h1>Abrindo…</h1><p>Lendo a lista de acessos.</p>';
    else if (f.passo === 'pasta') {
      h = marca + '<h1>Entrar</h1>' + (f.sit === 'pedir'
        ? '<p>A pasta da equipe já está conectada. O Edge pede <b>1 clique</b> para liberar. Na janela dele, escolha o botão <b>branco “Permitir”</b>: o botão <b>preto</b> (que já vem marcado) é <b>“Não Permitir”</b>.</p>' + erroH + '<div class="uca-botoes"><button type="button" class="uca-btn" data-uca="permitir">Permitir</button><button type="button" class="uca-btn sec" data-uca="conectar">Escolher a pasta de novo</button></div>' +
          '<p style="margin:14px 0 0;font-size:12.5px">A janela do Edge não apareceu? Clique em <b>Escolher a pasta novamente</b>, escolha a pasta da equipe (ou a pasta do projeto) e clique em “Selecionar pasta”. A liberação é imediata.</p>'
        : '<p>Para entrar, conecte <b>uma vez</b> a pasta da equipe (é ela que guarda a lista de acessos).</p>' + erroH + '<div class="uca-botoes"><button type="button" class="uca-btn" data-uca="conectar">Conectar a pasta da equipe</button></div>');
    } else if (f.passo === 'falha') h = marca + '<h1>Não foi possível abrir o login</h1><div class="uca-erro">' + esc(f.erro) + '</div><p>Fale com o Felipe (Suporte da Produção Conectada).</p>';
    else if (f.passo === 'email') {
      h = marca + '<h1>Entrar</h1><p>Digite o seu e-mail da Urba. Se for o seu primeiro acesso, você cria a sua senha em seguida.</p>' + erroH +
        '<form data-uca-f="email" method="post" action="#"><label class="uca-campo"><span>E-mail da Urba</span><input id="ucaEmail" name="username" type="email" autocomplete="username" placeholder="nome.sobrenome@urba.com.br" value="' + esc(f.email || ultimoEmail()) + '" required></label>' +
        '<div class="uca-botoes"><button class="uca-btn">Continuar →</button></div></form>';
    } else if (f.passo === 'senha') {
      const u = R.porEmail(f.email);
      h = marca + '<h1>Olá, ' + esc(String(u ? u.nome : '').split(' ')[0]) + '</h1><p>Digite a sua senha.</p>' + quem + erroH +
        '<form data-uca-f="senha" method="post" action="#">' + userOculto + '<label class="uca-campo"><span>Senha</span><input id="ucaSenha" name="password" type="password" autocomplete="current-password" required></label>' + manterH +
        '<div class="uca-botoes"><button class="uca-btn">Entrar</button><button type="button" class="uca-link" data-uca="esqueci">Esqueci a minha senha</button></div></form>';
    } else if (f.passo === 'criar') {
      h = marca + '<h1>Crie a sua senha</h1><p>' + esc(f.motivo || 'Primeiro acesso: escolha uma senha só sua. Ninguém, nem o Suporte, consegue ver a senha depois.') + '</p>' + quem + erroH +
        '<form data-uca-f="criar" method="post" action="#">' + userOculto + '<label class="uca-campo"><span>Senha</span><input id="ucaNova" name="new-password" type="password" autocomplete="new-password" required><div class="uca-dica" id="ucaDNova">Mínimo de ' + minimo + ' caracteres, com letras e números.</div></label>' +
        '<label class="uca-campo"><span>Confirme a senha</span><input id="ucaConf" name="confirm-password" type="password" autocomplete="new-password" required><div class="uca-dica" id="ucaDConf"></div></label>' + manterH +
        '<div class="uca-botoes"><button class="uca-btn">Salvar senha e entrar</button></div></form>';
    } else if (f.passo === 'semCadastro') {
      h = marca + '<h1>Primeiro acesso</h1><p>Não encontramos este e-mail na lista de acessos. Faça o seu cadastro: você escolhe a senha e o que precisa usar, e o pedido vai para quem cuida de cada módulo aprovar.</p>' + quem +
        '<div class="uca-botoes">' + (painel ? '<a class="uca-btn" href="' + painel + '#cadastro">Fazer o meu cadastro</a>' : '') + '</div>';
    } else if (f.passo === 'bloqueado') {
      h = marca + '<h1>Acesso bloqueado</h1><div class="uca-erro">O acesso deste e-mail foi bloqueado. Fale com a administração da Produção Conectada.</div>' + quem;
    } else if (f.passo === 'enviado') {
      h = marca + '<h1>Pedido enviado ✓</h1><div class="uca-ok">' + f.msg + '</div><div class="uca-botoes"><button type="button" class="uca-btn sec" data-uca="trocar">Voltar ao início</button></div>';
    } else if (f.passo === 'semAcesso') {
      const u = A.eu();
      h = marca + '<h1>Você ainda não tem acesso aqui</h1><p><b>' + esc(f.onde || '') + '</b><br>' + (u && u.situacao === 'pendente' ? 'O seu cadastro ainda está aguardando aprovação.' : 'Peça o acesso: o pedido vai para quem administra o módulo.') + '</p>' +
        '<div class="uca-quem">✉ <b>' + esc(u ? u.email : '') + '</b><button type="button" class="uca-link" data-uca="outro">entrar com outro e-mail</button></div>' +
        '<div class="uca-botoes">' + (painel ? '<a class="uca-btn" href="' + painel + '">Pedir acesso</a>' : '') + '<button type="button" class="uca-btn sec" data-uca="voltar">← Voltar</button></div>';
    }
    // 25/11/2026: na tela de conectar a pasta, o passo a passo com imagens (cartão mais largo)
    const tut = (f.passo === 'pasta' && window.UCPastas && UCPastas.tutorial) ? UCPastas.tutorial(true) : '';
    t.innerHTML = '<div class="uca-cartao"' + (tut ? ' style="max-width:880px"' : '') + '>' + h + tut + '</div>';
    ligar(t);
  }
  function ligar(t) {
    const n = t.querySelector('#ucaNova'), c = t.querySelector('#ucaConf');
    if (n) {
      const minimo = +A.parametro('senha_minimo') || 8;
      const ver = () => {
        const e = n.value ? A.regraSenha(n.value) : '';
        const dn = t.querySelector('#ucaDNova'), dc = t.querySelector('#ucaDConf');
        dn.className = 'uca-dica ' + (n.value ? (e ? 'ruim' : 'ok') : ''); dn.textContent = n.value ? (e || 'Senha válida ✓') : 'Mínimo de ' + minimo + ' caracteres, com letras e números.';
        dc.className = 'uca-dica ' + (c.value ? (c.value === n.value ? 'ok' : 'ruim') : ''); dc.textContent = c.value ? (c.value === n.value ? 'As duas senhas são iguais ✓' : 'As senhas não são iguais.') : '';
      };
      n.oninput = ver; c.oninput = ver;
    }
    t.querySelectorAll('form[data-uca-f]').forEach(fm => { fm.onsubmit = ev => { ev.preventDefault(); enviar(fm.getAttribute('data-uca-f'), fm); }; });
    t.querySelectorAll('[data-uca]').forEach(b => { b.onclick = () => clicar(b.getAttribute('data-uca')); });
    const foco = t.querySelector('#ucaEmail') || t.querySelector('#ucaSenha') || t.querySelector('#ucaNova');
    if (foco) foco.focus();
  }
  function ocupado(fm, sim) { const b = fm && fm.querySelector('.uca-btn'); if (b) { b.disabled = sim; if (sim) { b.dataset.txt = b.textContent; b.textContent = 'Aguarde…'; } else if (b.dataset.txt) b.textContent = b.dataset.txt; } }

  async function enviar(tipo, fm) {
    const f = T; f.erro = '';
    const cx = fm.querySelector('#ucaManter'); if (cx) f.manter = cx.checked;
    const manter = !!(cx && cx.checked);
    if (tipo === 'email') {
      const e = fm.querySelector('#ucaEmail').value.trim().toLowerCase(); f.email = e;
      const er = A.emailValido(e); if (er) { f.erro = er; return desenhar(); }
      try { await A.carregar(); } catch (x) { }
      const u = R.porEmail(e);
      if (!u) { if (f.o.cadastro) { fechar(); f.o.cadastro(e); return; } f.passo = 'semCadastro'; }
      else if (u.situacao === 'bloqueado') f.passo = 'bloqueado';
      else if (!u.senha_hash) { f.passo = 'criar'; f.motivo = u.trocar_senha ? 'A sua senha foi liberada para troca. Crie uma senha nova.' : ''; }
      else f.passo = 'senha';
      return desenhar();
    }
    if (tipo === 'senha') {
      const u = R.porEmail(f.email), s = fm.querySelector('#ucaSenha').value;
      ocupado(fm, true);
      try {
        const r = await A.resumoSenha(s, u.senha_sal, u.senha_iter);
        if (r.hash !== u.senha_hash) { f.erro = 'Senha incorreta. Confira e tente novamente.'; return desenhar(); }
        await abrirSessao(u, manter ? 'Entrou (manter conectado)' : 'Entrou', manter); return terminar(u);
      } catch (x) { f.erro = x.message; desenhar(); }
      return;
    }
    if (tipo === 'criar') {
      const n = fm.querySelector('#ucaNova').value, c = fm.querySelector('#ucaConf').value;
      const er = A.regraSenha(n) || (n !== c ? 'A confirmação não é igual à senha.' : '');
      if (er) { f.erro = er; desenhar(); fm = document.querySelector('form[data-uca-f="criar"]'); fm.querySelector('#ucaNova').value = n; fm.querySelector('#ucaConf').value = c; fm.querySelector('#ucaNova').oninput(); return; }
      ocupado(fm, true);
      try {
        const r = await A.resumoSenha(n);
        const email = f.email;
        await A.alterar(['usuario'], DD => {
          const x = DD.usuario.find(y => y.email === email);
          if (!x) return 'Este e-mail não está mais na lista de acessos.';
          if (x.situacao === 'bloqueado') return 'O acesso deste e-mail foi bloqueado.';
          if (x.senha_hash) return 'Este e-mail já tem senha. Volte e entre com a senha.';
          x.senha_hash = r.hash; x.senha_sal = r.sal; x.senha_iter = r.iter; x.trocar_senha = false;
        }, { ator: email });
        const u = R.porEmail(email);
        await abrirSessao(u, 'Criou a senha e entrou', manter); return terminar(u);
      } catch (x) { f.erro = x.message; desenhar(); }
    }
  }
  async function clicar(a) {
    const f = T;
    if (a === 'trocar') { T.passo = 'email'; T.erro = ''; return desenhar(); }
    if (a === 'permitir' || a === 'conectar') {
      const r = a === 'permitir' ? ((await UCPastas.permitir()) === 'ok' ? '' : (UCPastas.motivoPermitir || 'O Edge não liberou. Clique em “Escolher a pasta novamente”: a liberação é imediata.')) : await UCPastas.conectar();
      if (r && r !== 'cancelou') { f.erro = r; return desenhar(); }
      if (r === 'cancelou') return;
      if (T !== f || f.passo !== 'pasta') return;   // o aviso "ucpastas" já seguiu com a entrada
      pastaC = null; return comecar();
    }
    if (a === 'esqueci') {
      const email = f.email, u = R.porEmail(email); if (!u) return;
      try {
        await A.alterar(['pedido'], DD => {
          if (DD.pedido.some(p => p.usuario_id === u.id && p.tipo === 'senha' && p.situacao === 'aguardando')) return;
          DD.pedido.push({ id: A.maxId(DD.pedido) + 1, usuario_id: u.id, tipo: 'senha', modulo_id: '', submodulos: '', nivel: '', situacao: 'aguardando', decidido_em: '', decidido_por: '', obs: '' });
        }, { ator: email });
        await A.anotar('Pediu troca de senha', email, '', '', u.nome);
      } catch (x) { f.erro = x.message; return desenhar(); }
      f.passo = 'enviado'; f.msg = 'Pedido de <b>troca de senha</b> enviado para a administração. Após a liberação, entre com o seu e-mail e crie uma senha nova.';
      return desenhar();
    }
    if (a === 'outro') { A.sair(); T = { passo: 'email', o: f.o, resolver: f.resolver }; return desenhar(); }
    if (a === 'voltar') { if (history.length > 1) history.back(); else location.href = A.caminhoPainel().replace(/Planejamento(%20| )e(%20| )Controle\/modulos\/acesso\/index\.html$/, 'Produ%C3%A7%C3%A3o%20Conectada.html'); }
  }
  function terminar(u) {
    const o = T.o, resolver = T.resolver;
    if (o.modulo && !A.podeVer(o.modulo, o.sub)) { T.passo = 'semAcesso'; T.onde = ondeTexto(o); return desenhar(); }
    T = null; fechar(); resolver(u);
  }
  function ondeTexto(o) { const x = A.achar(o.modulo, o.sub); return (x.m ? x.m.nome : String(o.modulo || '')) + (o.sub ? ' › ' + (x.s ? x.s.nome : String(o.sub)) : ''); }

  async function comecar() {
    const f = T;
    await ligarTeste();
    if (window.UCPastas && !pastaFixa) {
      const sit = await UCPastas.situacao();
      if (sit === 'semNavegador') { f.passo = 'falha'; f.erro = 'Abra a Produção Conectada no Microsoft Edge. Este navegador não deixa a página ler a pasta da equipe.'; return desenhar(); }
      if (sit !== 'ok') { f.passo = 'pasta'; f.sit = sit; return desenhar(); }
    }
    // abre na hora com a lista guardada (sessão válida e com acesso); a lista de verdade é conferida logo depois
    if (await usarRetrato()) {
      const u = lerSessao();
      if (u) { euId = u.id; if (!f.o.modulo || A.podeVer(f.o.modulo, f.o.sub)) { conferirDepois(f.o); return terminar(u); } euId = null; }
    }
    try { await A.carregar(); }
    catch (e) {
      if (e.codigo === 'pasta') { f.passo = 'pasta'; f.sit = 'nada'; return desenhar(); }
      f.passo = 'falha'; f.erro = e.message; return desenhar();
    }
    const u = lerSessao();
    if (u) { euId = u.id; return terminar(u); }
    f.passo = 'email'; f.erro = ''; desenhar();
  }

  A.entrar = o => new Promise(resolver => {
    o = o || {};
    T = { passo: 'lendo', o: o, resolver: resolver };
    comecar().catch(e => { T.passo = 'falha'; T.erro = e.message; desenhar(); });
  });
  A.exigir = o => A.entrar(Object.assign({}, o || {}));
  // 24/11/2026: a pasta foi liberada em outro ponto da página (ex.: o Edge respondeu atrasado) → a tela de entrada segue sozinha
  window.addEventListener('ucpastas', () => { if (T && T.passo === 'pasta') { T.erro = ''; T.passo = 'lendo'; pastaC = null; comecar().catch(() => { }); } });
  /* mostra "Pedido enviado" na tela de entrada (usado pelo painel depois do cadastro) */
  A.mostrarEnviado = (msg, o) => new Promise(resolver => { T = { passo: 'enviado', msg: msg, o: o || {}, resolver: resolver }; desenhar(); });
})();
