/* =====================================================================
   ASSISTENTE — GESTÃO DO PROJETO (09/12/2026)
   "o que foi feito hoje / ontem / essa semana / este mês", "o que temos pronto no sistema",
   "quantos módulos tem a central de planejamento / de orçamentos".
   Lê os mesmos arquivos da tela Gestão do Projeto (Banco de dados\Prédio das conversas):
   gestao_projeto_historico.json (o que foi feito, com data) e predio_backlog.json (centrais, módulos e tarefas com status).
   A assistente só lê.
   ===================================================================== */
(function () {
  'use strict';
  const D = window.UCAssistenteDados; if (!D) return;
  const U = D.u;
  const norm = s => U.limpo(s);
  const PASTA = ['Banco de dados', 'Prédio das conversas'];
  const junta = l => l.length < 2 ? (l[0] || '') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1];

  async function ler() {
    const dir = await D.pasta(PASTA); if (!dir) return null;
    const [h, b] = await Promise.all([D.json(dir, 'gestao_projeto_historico.json', 'assistente:gp_historico'), D.json(dir, 'predio_backlog.json', 'assistente:gp_backlog')]);
    if (!h && !b) return null;
    const centrais = (b && b.centrais) || [], mod = {}, cen = {};
    centrais.forEach(c => { cen[c.id] = c; (c.modulos || []).forEach(m => mod[m.id] = { nome: m.nome, central: c }); });
    return { feitos: (h && h.tarefas) || [], backlog: (b && b.tarefas) || [], centrais, mod, cen };
  }
  const nomeCentral = c => String(c.nome || '').replace(/^Central de obra · /, 'Central de ').replace(/^Plataforma /, 'Plataforma ');
  const ondeDe = (G, x) => { const m = G.mod[x.modulo]; return m ? m.nome : (G.cen[x.central] ? nomeCentral(G.cen[x.central]) : 'Outros'); };

  /* período pedido: hoje, ontem, semana, mês (padrão: hoje) */
  function periodo(t) {
    const hoje = U.hoje(), d = new Date(hoje + 'T12:00:00');
    const iso = x => x.toISOString().slice(0, 10);
    if (/\bontem\b/.test(t)) { d.setDate(d.getDate() - 1); return { de: iso(d), ate: iso(d), nome: 'ontem (' + U.fmtD(iso(d)) + ')' }; }
    if (/\bsemana\b/.test(t)) { const s = new Date(d); s.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return { de: iso(s), ate: hoje, nome: 'nesta semana (desde segunda, ' + U.fmtD(iso(s)) + ')' }; }
    if (/\b(mes|mês)\b/.test(t)) return { de: hoje.slice(0, 8) + '01', ate: hoje, nome: 'neste mês (desde ' + U.fmtD(hoje.slice(0, 8) + '01') + ')' };
    const m = /\bdesde (\d{1,2})\/(\d{1,2})/.exec(t);
    if (m) { const de = hoje.slice(0, 5) + U.z2(m[2]) + '-' + U.z2(m[1]); return { de, ate: hoje, nome: 'desde ' + U.fmtD(de) }; }
    return { de: hoje, ate: hoje, nome: 'hoje (' + U.fmtD(hoje) + ')' };
  }

  async function feito(q, P) {
    const G = await ler(); if (!G) return D.semPasta(P, 'a Gestão do Projeto');
    const per = periodo(q.t);
    const l = G.feitos.filter(x => x.data && x.data >= per.de && x.data <= per.ate);
    if (!l.length) {
      const ult = G.feitos.map(x => x.data || '').filter(Boolean).sort().pop();
      return P.ela({ titulo: 'O que foi feito ' + per.nome, texto: 'Não tem nada registrado na Gestão do Projeto ' + per.nome + '.' + (ult ? ' O último registro é de ' + U.fmtD(ult) + '.' : ''),
        bts: [['Abrir a Gestão do Projeto', () => P.abrir('gestao_projeto'), true]] });
    }
    const por = {}; l.forEach(x => { const o = ondeDe(G, x); (por[o] = por[o] || []).push(x); });
    const ordem = Object.keys(por).sort((a, b) => por[b].length - por[a].length);
    const pub = l.filter(x => x.etapa === 'Publicação').length, teste = l.filter(x => x.status === 'Em teste').length;
    let txt = (per.nome.charAt(0).toUpperCase() + per.nome.slice(1)) + ' foram ' + l.length + ' entrega' + (l.length > 1 ? 's' : '') + ' registradas na Gestão do Projeto, em ' + ordem.length + ' frente' + (ordem.length > 1 ? 's' : '') +
      (ordem.length > 1 ? '; a que mais andou foi ' + ordem[0] + ' (' + por[ordem[0]].length + ')' : '') + '.' +
      (pub ? ' ' + pub + (pub > 1 ? ' foram publicações' : ' foi publicação') + ' (já no ar).' : '') + (teste ? ' ' + teste + (teste > 1 ? ' estão' : ' está') + ' em teste.' : '');
    ordem.forEach(o => { txt += '\n\n' + o.toUpperCase() + '\n' + U.lista(por[o].sort((a, b) => String(b.alterado_em || '').localeCompare(String(a.alterado_em || ''))), 6, x => x.tarefa + (x.status === 'Em teste' ? ' (em teste)' : x.etapa === 'Publicação' ? ' (publicado)' : '')); });
    return P.ela({ titulo: 'O que foi feito ' + per.nome, texto: txt, fonte: 'Gestão do Projeto (Banco de dados › Prédio das conversas › gestao_projeto_historico.json, pela data de cada registro)',
      avaliar: { pergunta: q.texto, titulo: 'o que foi feito' }, bts: [['Abrir a Gestão do Projeto', () => P.abrir('gestao_projeto'), true]] });
  }

  async function pronto(q, P) {
    const G = await ler(); if (!G) return D.semPasta(P, 'a Gestão do Projeto');
    const st = {}; G.backlog.forEach(x => st[x.status] = (st[x.status] || 0) + 1);
    const pr = G.backlog.filter(x => x.status === 'Pronto'), et = G.backlog.filter(x => x.status === 'Em teste');
    const por = {}; pr.forEach(x => { const o = ondeDe(G, x); (por[o] = por[o] || []).push(x); });
    const ordem = Object.keys(por).sort((a, b) => por[b].length - por[a].length);
    let txt = 'No backlog da Produção Conectada há ' + G.backlog.length + ' tarefas: ' + pr.length + ' prontas, ' + et.length + ' em teste' +
      (st['Em andamento'] ? ', ' + st['Em andamento'] + ' em andamento' : '') + (st['A fazer'] ? ' e ' + st['A fazer'] + ' a fazer' : '') + '.' +
      (ordem.length ? ' As prontas estão mais em ' + junta(ordem.slice(0, 3).map(o => o + ' (' + por[o].length + ')')) + '.' : '');
    ordem.forEach(o => { txt += '\n\n' + o.toUpperCase() + '\n' + U.lista(por[o], 5, x => x.tarefa); });
    return P.ela({ titulo: 'O que está pronto', texto: txt, fonte: 'Gestão do Projeto (predio_backlog.json, tarefas com status Pronto)',
      avaliar: { pergunta: q.texto, titulo: 'o que está pronto' }, bts: [['Abrir a Gestão do Projeto', () => P.abrir('gestao_projeto'), true]] });
  }

  /* qual central a frase cita: pelo nome ("planejamento", "orçamentos", "meio ambiente", "pré-obra") */
  function acharCentral(G, t) {
    const pal = U.uteis(t).filter(w => w.length >= 4 && !/^(central|centrais|modulo|modulos|quantos|quantas|tem|temos|obra|qual|quais)$/.test(w));
    let melhor = null, nota = 0;
    G.centrais.forEach(c => { const ws = norm(nomeCentral(c) + ' ' + c.id).split(' '); const n = pal.filter(p => ws.some(w => U.parece(w, p) > 0)).length; if (n > nota) { nota = n; melhor = c; } });
    return melhor;
  }
  async function modulos(q, P) {
    const G = await ler(); if (!G) return D.semPasta(P, 'a Gestão do Projeto');
    const c = acharCentral(G, q.t);
    if (!c) {
      const tot = G.centrais.reduce((a, x) => a + (x.modulos || []).length, 0);
      return P.ela({ titulo: 'Módulos por central', texto: 'A Produção Conectada tem ' + G.centrais.length + ' centrais e ' + tot + ' módulos no total:\n' +
        U.lista(G.centrais, 20, x => nomeCentral(x) + ': ' + (x.modulos || []).length + ' módulo' + ((x.modulos || []).length === 1 ? '' : 's')),
        fonte: 'Gestão do Projeto (predio_backlog.json, centrais e módulos)', avaliar: { pergunta: q.texto, titulo: 'módulos por central' }, bts: [['Abrir a Gestão do Projeto', () => P.abrir('gestao_projeto'), true]] });
    }
    const ms = c.modulos || [], obr = ms.filter(m => m.mandatorio);
    const txt = 'A ' + nomeCentral(c) + ' tem ' + ms.length + ' módulo' + (ms.length === 1 ? '' : 's') + (obr.length && obr.length < ms.length ? ', dos quais ' + obr.length + ' são mandatórios' : obr.length ? ', todos mandatórios' : '') + ':\n' +
      U.lista(ms, 20, m => m.nome + (m.mandatorio && obr.length < ms.length ? ' (mandatório)' : ''));
    return P.ela({ titulo: 'Módulos · ' + nomeCentral(c), texto: txt, fonte: 'Gestão do Projeto (predio_backlog.json, centrais e módulos)',
      avaliar: { pergunta: q.texto, titulo: 'módulos da central' }, bts: [['Abrir a Gestão do Projeto', () => P.abrir('gestao_projeto'), true]] });
  }

  D.registrar({
    id: 'projeto', nome: 'Gestão do Projeto', destino: 'gestao_projeto', oQue: 'a Gestão do Projeto',
    intencoes: [
      { id: 'proj_feito', titulo: 'o que foi feito no período', forte: true,
        exp: [['o que foi feito', 5], ['que foi feito', 4.5], ['o que fizemos', 5], ['o que fizeram', 4.5], ['o que tem de novo', 4.5], ['que tem de novo', 4], ['o que foi entregue', 4.5], ['entregas de hoje', 4.5], ['feito hoje', 4], ['feito essa semana', 4], ['feito esta semana', 4], ['feito ontem', 4], ['foi feito', 3], ['novidades', 3.5]],
        nao: ['reservatorio', 'pavimentacao', 'servico', 'executar', 'apuracao', 'rateio', 'relatoriofotografico', 'cronograma', 'licenca'],
        responder: feito },
      { id: 'proj_pronto', titulo: 'o que está pronto no sistema', forte: true,
        exp: [['o que temos pronto', 5], ['o que tem pronto', 5], ['o que esta pronto', 4.5], ['pronto no sistema', 5], ['quantas tarefas prontas', 4.5], ['tarefas prontas', 4], ['status do backlog', 4.5], ['como esta o backlog', 4.5]],
        nao: ['relatoriofotografico', 'rateio', 'apuracao', 'cronograma', 'obra'],
        responder: pronto },
      { id: 'proj_modulos', titulo: 'quantos módulos tem cada central', forte: true,
        exp: [['quantos modulos', 5], ['quantos modulo', 4.5], ['quais modulos', 4.5], ['modulos tem a central', 5], ['modulos da central', 4.5], ['modulos tem', 4], ['quantas centrais', 4.5]],
        responder: modulos }
    ]
  });
})();
