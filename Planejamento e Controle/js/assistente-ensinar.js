/* =====================================================================
   ASSISTENTE URBA — ENSINAR NA TELA (Produção Conectada, 07/12/2026)
   Pedido do Felipe: "quando alguém perguntar como fazer algo (você já vai ter o ensaio gravado devido o backlog, e se não tiver
   vai aprender a gravar sozinho usando o arquivo que o Claude lê do que a ferramenta não consegue responder) e aí sombreia e
   destaca o passo a passo certinho ensinando a pessoa."
   - ehComoFazer(texto): "como faço…", "como eu…", "me ensina…", "me mostra como…", "passo a passo…".
   - procurar(texto): procura o passo a passo que combina com o pedido em DUAS fontes:
       1) "ensinos" do assistente-conhecimento.js (escritos pelo Claude a partir dos pedidos "como fazer" gravados);
       2) os roteiros do 🧪 nas tarefas do backlog (Banco de dados\Prédio das conversas\predio_backlog.json: tarefa, como_testar,
          link, passos_teste), lidos pela pasta da equipe já conectada (UCPastas). Só leitura: nada é gravado no backlog.
     Fica de fora o roteiro que mexe em arquivo de verdade (regrava, cria e apaga, pasta pública, publica…) ou que tem um passo
     de preparação que grava. Os outros passos que gravam são só mostrados pelo guia (clique bloqueado).
   - mostrar(item): roda o guia no MODO ENSINAR (guia-teste-novo.js, versão 3.5): na mesma tela (UCGuiaEnsinar) ou, se
     K.ensinarEmOutraTela estiver ligado, abre a tela do roteiro com "ensinar=1" (passos guardados em localStorage por 5 minutos).
   ===================================================================== */
(function () {
  'use strict';
  if (window.UCAssistenteEnsinar) return;
  const K = () => window.UCAssistenteConhecimento || {};
  const norm = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const PARADAS = new Set(('a o as os de da do das dos e em no na nos nas um uma para pra pro por com que se eu me mim voce vc ' +
    'como faco fazer faz faca posso consigo ensina ensine ensinar mostra mostre mostrar passo passos tela modulo onde qual ' +
    'aqui isso esse essa la ai favor quero queria preciso gostaria sei entro entrar entra abro abrir abre acesso acessar acessa uso usar vejo ver ' +
    'funciona funcionam funcionar funcionando funcionamento serve servem este esta ele ela pagina ferramenta sistema').split(' '));
  const uteis = t => norm(t).split(' ').filter(p => p && !PARADAS.has(p));
  const COMO = /^(como (eu |que eu |a gente |se |faz pra |faco pra |faco para )?(faco|fazer|faz|posso|consigo|abro|uso|vejo|gero|lanco|cadastro|crio|importo|filtro|testo|acho|encontro|mudo|troco|coloco|tiro|marco|escolho|volto|entro|acesso|salvo|apuro|confiro|atualizo|leio)|me (ensina|ensine|mostra|mostre)|ensina|ensine|mostra como|mostre como|qual o passo a passo|passo a passo|tutorial)/;
  const ehComoFazer = texto => COMO.test(norm(texto));

  /* roteiro que mexe em arquivo de verdade: não oferecer o ensino */
  const ARQUIVO = /(regrava|regravar|cria e apaga|criar e apagar|pasta publica|basedashboard|publica|publicar|apaga a copia|grava de verdade|nao salva de proposito)/;
  const RISCO_PASSO = /(salv|grav|regrav|apag|exclu|delet|remov|export|public|envi[ao]|enviar|confirm|lanc|fechar o mes|importar|substitu|aprovar|baixar|descart|limpar)/;
  function seguro(c) {
    if (ARQUIVO.test(norm([c.titulo, c.como].concat((c.passos || []).map(p => p.dica || '')).join(' ')))) return false;
    return !(c.passos || []).some(p => p.opcional && (p.grava === true || RISCO_PASSO.test(norm((p.dica || '') + ' ' + (p.alvo || '')))));
  }

  /* backlog: lido uma vez por página, só se a pasta da equipe já estiver liberada */
  let backlog = null;
  async function lerBacklog() {
    if (backlog) return backlog;
    try {
      if (!window.UCPastas || !UCPastas.pasta || (await UCPastas.situacao()) !== 'ok') return [];
      const bd = await UCPastas.pasta('bancoDeDados'); if (!bd) return [];
      const f = await (await (await bd.getDirectoryHandle('Prédio das conversas')).getFileHandle('predio_backlog.json')).getFile();
      const j = JSON.parse(await f.text());
      const base = new URL('Planejamento e Controle/modulos/entregas/', raiz()).href;
      backlog = (j.tarefas || []).filter(t => Array.isArray(t.passos_teste) && t.passos_teste.length && t.link)
        .map(t => { const url = new URL(t.link, base).href; return { origem: 'backlog', id: 't' + t.id, titulo: t.tarefa || '', como: t.como_testar || '', passos: t.passos_teste, url, tela: telaDe(url) }; });
      return backlog;
    } catch (e) { return []; }
  }
  /* que tela é esta (id dos destinos da base), pelo endereço */
  function telaDe(url) {
    let p = ''; try { p = decodeURIComponent(new URL(url, location.href).pathname); } catch (e) { return ''; }
    const d = (K().destinos || []).filter(x => x.reconhecer && p.indexOf(x.reconhecer) >= 0).sort((a, b) => b.reconhecer.length - a.reconhecer.length)[0];
    return d ? d.id : '';
  }
  function raiz() { try { return window.UCAssistente && UCAssistente.raiz ? UCAssistente.raiz : new URL('../../', document.querySelector('script[src*="assistente-ensinar.js"]').src).href; } catch (e) { return location.href; } }
  function ensinosDaBase() {
    return (K().ensinos || []).map(e => ({ origem: 'base', id: e.id, titulo: e.titulo || '', como: e.como || '', chaves: e.chaves || [], passos: e.passos || [],
      url: e.caminho ? new URL(encodeURI(e.caminho), raiz()).href : location.href, tela: e.tela || (e.caminho ? telaDe(new URL(encodeURI(e.caminho), raiz()).href) : '') }));
  }
  const parece = (a, b) => a === b || (Math.min(a.length, b.length) >= 5 && (a.startsWith(b) || b.startsWith(a)));
  function nota(qt, c) {
    const alvo = uteis([c.titulo, c.como].concat(c.chaves || []).join(' '));
    let n = 0; for (const q of qt) if (alvo.some(a => parece(q, a))) n++;
    return n;
  }
  async function procurar(texto) {
    const qt = uteis(texto); if (!qt.length) return [];
    // roteiros do 🧪 que testam a própria assistente não são passo a passo de tela (10/12/2026)
    const todos = ensinosDaBase().concat(await lerBacklog()).filter(seguro).filter(c => !/^assistente\b/.test(norm(c.titulo)));
    const precisa = Math.max(1, Math.ceil(qt.length * 0.6));
    // tela aberta: o roteiro dela vem primeiro; pedido com 1 palavra só não puxa roteiro de OUTRA tela
    // (ex.: "me mostre o cálculo" no Rateio não pode abrir o teste do Prazo da Obra no Planejamento — 10/12/2026)
    let aqui = ''; try { const t = window.UCAssistente && UCAssistente.telaAtual && UCAssistente.telaAtual(); aqui = t ? t.id : ''; } catch (e) { }
    const daqui = c => !!aqui && (c.tela === aqui || mesmaTela(c.url));
    return todos.map(c => ({ c, n: nota(qt, c) + (c.origem === 'base' ? 0.5 : 0) + (daqui(c) ? 0.75 : 0) }))
      .filter(x => nota(qt, x.c) >= precisa && (qt.length >= 2 || !aqui || daqui(x.c) || x.c.origem === 'base'))
      .sort((a, b) => b.n - a.n).slice(0, 3).map(x => x.c)
      // pedido curto ("passo a passo do rateio") e há roteiro desta tela: só ele (sem o da Central junto)
      .filter((c, k, l) => qt.length >= 2 || !l.some(daqui) || daqui(c));
  }
  const mesmaTela = url => { try { const u = new URL(url, location.href); return decodeURIComponent(u.pathname) === decodeURIComponent(location.pathname); } catch (e) { return false; } };
  const nomeDaTela = url => { try { return decodeURIComponent(new URL(url).pathname).split('/').slice(-2).join('/'); } catch (e) { return url; } };

  /* devolve "aqui" (rodou nesta tela), "foi" (abriu a outra tela) ou "fora" (é em outra tela e isso ainda não está ligado) */
  function mostrar(c) {
    const tarefa = { id: c.id, nome: c.titulo, como: c.como };
    let aqui = ''; try { const t = window.UCAssistente && UCAssistente.telaAtual && UCAssistente.telaAtual(); aqui = t ? t.id : ''; } catch (e) { }
    if ((mesmaTela(c.url) || (c.tela && c.tela === aqui)) && window.UCGuiaEnsinar) {
      try { window.UCAssistente && UCAssistente.fechar && UCAssistente.fechar(); } catch (e) { }
      setTimeout(() => window.UCGuiaEnsinar(tarefa, c.passos), 250);
      return 'aqui';
    }
    if (!K().ensinarEmOutraTela) return 'fora';
    try { localStorage.setItem('uc.assistente.ensinar', JSON.stringify({ tarefa, passos: c.passos, quando: Date.now() })); } catch (e) { return 'fora'; }
    const u = new URL(c.url); u.searchParams.delete('guia'); u.searchParams.set('ensinar', '1');
    location.href = u.href;
    return 'foi';
  }

  /* ensino da base pelo id da tela (botão "Mostrar na tela" na explicação do módulo, 10/12/2026) */
  const daTela = tela => ensinosDaBase().filter(seguro).find(c => c.tela === tela) || null;
  window.UCAssistenteEnsinar = { ehComoFazer, procurar, mostrar, seguro, nomeDaTela, mesmaTela, daTela };
})();
