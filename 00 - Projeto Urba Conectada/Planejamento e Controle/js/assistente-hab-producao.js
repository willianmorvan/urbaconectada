/* =====================================================================
   ASSISTENTE — RELATÓRIO FOTOGRÁFICO DE OBRA (09/12/2026)
   Lê Banco de dados\Produção\Relatório Fotográfico de Obra\ (relatorios\<obra_id>_<AAAA-MM>.json e parametros.json)
   e a lista única de obras (_Comum). Mesmas regras da tela (Produção\modulos\relatorio-fotografico\js\rf-gestao.js):
   prazo = dia "prazo_dia" (padrão 10) do mês seguinte; atrasado = sem 1º envio, competência não futura e hoje depois do prazo;
   obras dispensadas saem da conta. Na tela do módulo usa window.RF (RF.prazoDe, RF.abrirRel).
   NÃO confundir com "Fotos para o App do Cliente" (relfoto_*).
   ===================================================================== */
(function () {
  'use strict';
  const D = window.UCAssistenteDados; if (!D) return;
  const U = D.u;
  const K = window.UCAssistenteConhecimento;
  if (K && K.destinos && !K.destinos.some(d => d.id === 'relatorio_fotografico'))
    K.destinos.push({ id: 'relatorio_fotografico', nome: 'Relatório Fotográfico de Obra', caminho: 'Produção/modulos/relatorio-fotografico/index.html',
      sinonimos: ['relatorio fotografico', 'relatorio fotografico de obra', 'rel foto', 'relatorio de fotos', 'fotos da obra'], reconhecer: '/relatorio-fotografico/' });
  const CAM = ['Banco de dados', 'Produção', 'Relatório Fotográfico de Obra'];
  const PASSOS = ['Obra e competência', 'Dados do empreendimento', 'Chuvas do mês', 'Evolução e fotos por disciplina', 'Visão geral da obra', 'Fotos avulsas do mês', 'Conferir relatório', 'PDF e envio para análise'];
  const STATUS = { rascunho: 'Em preenchimento', a_corrigir: 'A corrigir', em_analise: 'Em análise', aprovado: 'Aprovado', nao: 'Não iniciado' };
  const naTela = () => decodeURIComponent(location.pathname).indexOf('/relatorio-fotografico/') >= 0;
  const teste = () => naTela() && /[?&]teste=1\b/.test(location.search);

  async function dados() {
    let dir = await D.pasta(CAM); if (!dir) return null;
    if (teste()) { try { dir = await dir.getDirectoryHandle('_teste'); } catch (e) { } }
    const cfg = Object.assign({ prazo_dia: 10, areas: ['Qualidade'], dispensas: [] }, (await D.json(dir, 'parametros.json')) || {});
    let rels = [];
    try {
      const rd = await dir.getDirectoryHandle('relatorios');
      const arqs = await D.itens(rd, e => e.kind === 'file' && /^\d+_\d{4}-\d{2}\.json$/.test(e.name));   // cópias de conflito do OneDrive ficam de fora
      rels = (await Promise.all(arqs.map(async a => { try { return JSON.parse(await D.texto(await a.getFile())); } catch (e) { return null; } }))).filter(Boolean);
    } catch (e) { }
    const obras = (await D.obras()).filter(o => o.ativa !== false && typeof o.id === 'number');
    return { cfg, rels, obras };
  }
  const prazoDe = (comp, cfg) => { const R = window.RF; if (naTela() && R && R.prazoDe) try { return R.prazoDe(comp); } catch (e) { } const p = U.somaMes(comp, 1); return p + '-' + U.z2(Math.min(28, +cfg.prazo_dia || 10)); };
  const dispensada = (cfg, id, comp) => (cfg.dispensas || []).find(x => +x.obra_id === +id && x.comp === comp);
  const abertas = r => (r.devolutiva || []).filter(x => !x.corrigido);
  function pendencia(r, cfg) {
    if (!r) return 'não iniciado';
    if (r.status === 'rascunho') return 'em preenchimento, na etapa ' + r.etapa + ' (' + (PASSOS[r.etapa - 1] || '') + ')';
    if (r.status === 'a_corrigir') return 'corrigir ' + abertas(r).length + ' ponto(s) devolvido(s)';
    if (r.status === 'em_analise') { const v = (r.versoes || [])[r.versoes.length - 1] || {}, ap = v.aprovacoes || {}, faltam = (v.areas || cfg.areas || []).filter(a => !ap[a]); return 'em análise' + (faltam.length ? ', falta aprovar: ' + faltam.join(', ') : ''); }
    if (r.status === 'aprovado') return 'aprovado' + (r.aprovado_em ? ' em ' + U.fmtD(r.aprovado_em) : '');
    return STATUS[r.status] || r.status;
  }
  /* competência padrão: a que está sendo entregue agora (mês anterior) */
  const compPadrao = q => q.mes || U.somaMes(U.compHoje(), -1);

  async function entregas(q, P) {
    const x = await dados(); if (!x) return D.semPasta(P, 'os relatórios fotográficos');
    const comp = compPadrao(q), cfg = x.cfg, prazoGeral = prazoDe(comp, cfg), futura = comp > U.compHoje(), hj = U.hoje();
    const linhas = x.obras.filter(o => !dispensada(cfg, o.id, comp)).map(o => {
      const r = x.rels.find(y => +y.obra_id === +o.id && y.competencia === comp);
      const prazo = (r && r.prazo_inicial) || prazoGeral, atraso = !(r && r.primeiro_envio) && !futura && hj > prazo ? U.difDias(hj, prazo) : 0;
      return { o, r, prazo, atraso };
    });
    const env = linhas.filter(l => l.r && l.r.primeiro_envio), apr = linhas.filter(l => l.r && l.r.status === 'aprovado'), atr = linhas.filter(l => l.atraso > 0);
    const naoEnv = linhas.filter(l => !(l.r && l.r.primeiro_envio));
    const so = /\b(atrasad|atraso)/.test(q.t) ? atr : /\b(analise|revis|revisar|aprovar)\b/.test(q.t) ? linhas.filter(l => l.r && l.r.status === 'em_analise') : naoEnv;
    const rot = so === atr ? 'Atrasados' : so === naoEnv ? 'Ainda não enviaram' : 'Esperando análise';
    const corpo = 'Competência ' + U.nomeComp(comp) + ' · prazo ' + U.fmtD(prazoGeral) + ' (dia ' + (cfg.prazo_dia || 10) + ' do mês seguinte; prazo ainda provisório).\n' +
      'Previstos ' + (futura ? 0 : linhas.length) + ' · enviados ' + env.length + ' · aprovados ' + apr.length + ' · atrasados ' + atr.length + '.\n' +
      rot + ' (' + so.length + '):\n' + (so.length ? U.lista(so, 10, l => l.o.nome + ': ' + pendencia(l.r, cfg) + (l.atraso ? ' · ' + U.dias(l.atraso) + ' de atraso' : '')) : '• nenhum');
    return P.ela({ titulo: 'Relatório Fotográfico · ' + rot.toLowerCase() + ' · ' + U.nomeComp(comp), texto: corpo,
      fonte: 'Banco de dados › Produção › Relatório Fotográfico de Obra' + (teste() ? ' › _teste' : '') + ' · mesmas regras da aba Acompanhamento das entregas', avaliar: { pergunta: q.texto, titulo: 'relfoto: entregas' },
      bts: [['Abrir o Acompanhamento', () => abrirRF(P, { aba: 'acomp' }), true], [q.mes ? 'E o mês atual?' : 'E o de ' + U.nomeComp(U.compHoje()).split(' ')[0] + '?', () => P.enviar('quais obras não enviaram o relatório fotográfico de ' + U.nomeComp(U.compHoje()))]] });
  }
  async function itensRF() {
    const x = await dados(); if (!x) return 'semPasta';
    return x.obras.map(o => ({ chave: o.id, nome: o.nome, nomes: o.nomes, o }));
  }
  async function situacao(q, P, sobre) {
    const x = await dados(); if (!x) return D.semPasta(P, 'os relatórios fotográficos');
    const id = q.obra.chave, rels = x.rels.filter(r => +r.obra_id === +id).sort((a, b) => b.competencia.localeCompare(a.competencia));
    const comp = q.mes || (rels[0] && rels[0].competencia) || compPadrao(q);
    const r = rels.find(y => y.competencia === comp);
    const nome = q.obra.nome, tit = (s) => 'Relatório Fotográfico · ' + s + ' · ' + nome + ' · ' + U.nomeComp(comp);
    const fonte = 'Banco de dados › Produção › Relatório Fotográfico de Obra › relatorios › ' + id + '_' + comp + '.json';
    const disp = dispensada(x.cfg, id, comp);
    if (!r) return P.ela({ titulo: tit('situação'), texto: disp ? 'Obra dispensada nesta competência. Motivo: ' + (disp.motivo || '—') + '.' : 'Ainda não iniciado. Prazo: ' + U.fmtD(prazoDe(comp, x.cfg)) + '.' + (rels.length ? '\nO último relatório desta obra é de ' + U.nomeComp(rels[0].competencia) + ' (' + pendencia(rels[0], x.cfg) + ').' : ''),
      fonte, bts: [['Abrir o relatório', () => abrirRF(P, { obra: id, comp }), true]] });
    if (sobre === 'devolvidos') {
      const a = abertas(r), v = (r.versoes || [])[r.versoes.length - 1];
      const dec = v && (v.decisoes || []).filter(d => d.decisao && /devol/i.test(d.decisao)).pop();
      return P.ela({ titulo: tit('pontos devolvidos'), fonte, avaliar: { pergunta: q.texto, titulo: 'relfoto: devolvidos' },
        texto: (a.length ? a.length + ' ponto(s) em aberto' + (dec ? ' (devolvido por ' + dec.por + ' em ' + U.fmtD(dec.em) + ')' : '') + ':\n' + U.lista(a, 8, p => (p.area ? p.area + ' · ' : '') + (p.disc_nome ? p.disc_nome + ' · ' : p.passo ? (PASSOS[p.passo - 1] || '') + ' · ' : '') + p.texto) : 'Nenhum ponto devolvido em aberto.') + '\nSituação: ' + pendencia(r, x.cfg) + '.',
        bts: [['Abrir o relatório', () => abrirRF(P, { obra: id, comp, passo: 7 }), true]] });
    }
    if (sobre === 'fotos') {
      const falta = []; let semDesc = 0;
      (r.disciplinas || []).forEach(d => { if (d.na || d.sem_atividade) return; const min = Math.max(1, +d.minimo || 1), n = (d.fotos || []).length; if (n < min) falta.push(d.nome + ': faltam ' + (min - n) + ' (mínimo ' + min + ')'); semDesc += (d.fotos || []).filter(f => !String(f.desc || '').trim()).length; });
      const vis = (r.visao || []).length || String(r.visao_excecao || '').trim();
      return P.ela({ titulo: tit('fotos'), fonte, avaliar: { pergunta: q.texto, titulo: 'relfoto: fotos' },
        texto: (falta.length ? 'Disciplinas com foto faltando:\n' + U.lista(falta, 11) : 'Todas as disciplinas têm o mínimo de fotos.') + (semDesc ? '\nFotos sem descrição: ' + semDesc + '.' : '') + (vis ? '' : '\nVisão geral: falta ao menos uma foto (ou a justificativa).') +
          '\nO mínimo por disciplina vem da lista de disciplinas do módulo (no mínimo 1).',
        bts: [['Abrir na etapa das fotos', () => abrirRF(P, { obra: id, comp, passo: 4 }), true]] });
    }
    if (sobre === 'chuva') {
      let mm = 0, diasCh = 0; Object.keys(r.chuva || {}).forEach(k => { const c = r.chuva[k] || {}; const v = +c.mm || 0; mm += v; if (v > 0) diasCh++; });
      return P.ela({ titulo: tit('chuvas'), fonte, texto: 'Total registrado: ' + U.nf(mm, 1) + ' mm em ' + diasCh + ' dia(s) com chuva (de ' + Object.keys(r.chuva || {}).length + ' dia(s) preenchidos).', avaliar: { pergunta: q.texto, titulo: 'relfoto: chuva' } });
    }
    const v = r.versao_atual || (r.aprovada && r.aprovada.v) || '';
    return P.ela({ titulo: tit('situação'), fonte, avaliar: { pergunta: q.texto, titulo: 'relfoto: situação' },
      texto: 'Situação: ' + (STATUS[r.status] || r.status) + ' — ' + pendencia(r, x.cfg) + '.' + (v ? '\nVersão: ' + v + '.' : '') + '\nPrazo: ' + U.fmtD(r.prazo_inicial || prazoDe(comp, x.cfg)) + (r.primeiro_envio ? ' · 1º envio em ' + U.fmtD(r.primeiro_envio) : '') + '.' +
        (abertas(r).length ? '\nPontos devolvidos em aberto: ' + abertas(r).length + '.' : '') + '\nÚltima alteração: ' + U.fmtDH(r.alterado_em) + (r.alterado_por ? ' por ' + r.alterado_por : '') + '.',
      bts: [['Abrir o relatório', () => abrirRF(P, { obra: id, comp }), true], ['Quantas fotos faltam?', () => P.enviar('quantas fotos faltam no relatório fotográfico de ' + nome)]] });
  }
  async function prazo(q, P) {
    const x = await dados(), cfg = x ? x.cfg : { prazo_dia: 10 }, comp = compPadrao(q);
    return P.ela({ titulo: 'Prazo do Relatório Fotográfico', texto: 'O relatório de ' + U.nomeComp(comp) + ' vence em ' + U.fmtD(prazoDe(comp, cfg)) + ': dia ' + Math.min(28, +cfg.prazo_dia || 10) + ' do mês seguinte à competência.\nEsse prazo ainda é provisório (a homologar com a Produção) e o gestor muda na aba Ajustes.',
      fonte: x ? 'parametros.json do módulo (aba Ajustes)' : 'padrão do módulo (sem a pasta)', avaliar: { pergunta: q.texto, titulo: 'relfoto: prazo' } });
  }
  /* abrir o módulo e, lá, o relatório (RF.abrirRel) ou a aba */
  function abrirRF(P, alvo) {
    if (naTela()) return naPagina(alvo, P);
    return D.irEDepois(P, 'relatorio_fotografico', Object.assign({ hab: 'relfoto', acao: 'abrir' }, alvo));
  }
  async function naPagina(a, P) {
    const ok = await D.esperar(() => window.RF && RF.abrirRel && RF.obras && RF.obras.length, 30000);
    if (!ok) return P.ela({ texto: 'A tela ainda não terminou de carregar (ela pede a pasta e o login). Depois escolha a obra na tela.', naoGuardar: true });
    if (a.obra) { await RF.abrirRel(a.obra, a.comp, a.passo || undefined); return P.ela({ texto: 'Pronto: abri o relatório.', naoGuardar: true }); }
    if (a.aba) { RF.s.aba = a.aba; RF.render(); return P.ela({ texto: 'Pronto: abri a aba. Se ela não aparecer, o seu papel (no alto da tela) não vê essa aba.', naoGuardar: true }); }
  }
  D.registrar({
    id: 'relfoto', nome: 'Relatório Fotográfico', destino: 'relatorio_fotografico', oQue: 'os relatórios fotográficos', semItem: 'cadastro ativo',
    naTela,
    obrasDaArea: itensRF,
    aoChegar: (a, P) => naPagina(a, P),
    intencoes: [
      { id: 'rf_entregas', titulo: 'entregas do mês (quem enviou, quem falta)', forte: true,
        exp: [['relatoriofotografico enviaram', 5], ['relatoriofotografico enviou', 5], ['nao enviaram relatoriofotografico', 5.5], ['falta enviar relatoriofotografico', 5.5], ['relatoriofotografico atrasado', 5], ['relatoriofotografico atrasados', 5], ['acompanhamento entregas', 4.5], ['entregas relatoriofotografico', 5], ['relatoriofotografico pendentes', 5], ['quais obras relatoriofotografico', 5],
          ['quem nao enviou relatorio', 4.5], ['quem falta enviar relatorio', 4.5], ['relatorios atrasados', 4], ['relatoriofotografico esperando analise', 5], ['relatoriofotografico para revisar', 5], ['relatorios para revisar', 4]],
        responder: (q, P) => entregas(q, P) },
      { id: 'rf_situacao', titulo: 'situação do relatório de uma obra', precisa: 'obra', perguntaObra: 'De qual obra é o relatório fotográfico?',
        exp: [['relatoriofotografico', 3], ['relatorio fotos obra', 3], ['relatoriofotografico aprovado', 4.5], ['relatoriofotografico situacao', 4.5], ['situacao relatoriofotografico', 4.5], ['relatoriofotografico versao', 4]],
        responder: (q, P) => situacao(q, P, 'situacao') },
      { id: 'rf_devolvidos', titulo: 'pontos devolvidos', precisa: 'obra', usaObra: true,
        exp: [['devolvido', 3], ['devolvidos', 3.5], ['devolveu', 3.5], ['devolucao', 3.5], ['pontos corrigir', 4], ['a corrigir', 3], ['o que corrigir relatoriofotografico', 5]],
        responder: (q, P) => situacao(q, P, 'devolvidos') },
      { id: 'rf_fotos', titulo: 'fotos que faltam', precisa: 'obra',
        exp: [['fotos faltam', 4.5], ['quantas fotos', 4.5], ['falta foto', 4.5], ['faltando foto', 4.5], ['minimo fotos', 4], ['fotos sem descricao', 4.5]],
        nao: ['app do cliente', 'app'],
        responder: (q, P) => situacao(q, P, 'fotos') },
      { id: 'rf_chuva', titulo: 'chuvas do mês', precisa: 'obra',
        exp: [['quanto choveu', 4.5], ['chuva', 3], ['chuva relatoriofotografico', 4.5], ['chuvas mes', 4], ['dias chuva', 4], ['pluviometria', 4], ['milimetros chuva', 4]],
        responder: (q, P) => situacao(q, P, 'chuva') },
      { id: 'rf_prazo', titulo: 'prazo do relatório',
        exp: [['prazo relatoriofotografico', 5], ['quando vence relatoriofotografico', 5], ['prazo do relatorio', 4], ['ate quando enviar relatorio', 4.5], ['dia limite relatorio', 4.5], ['ate quando relatoriofotografico', 5], ['ate quando mandar', 4]],
        responder: (q, P) => prazo(q, P) },
      { id: 'rf_abrir', titulo: 'abrir o relatório de uma obra', precisa: 'obra', perguntaObra: 'Qual obra? Eu abro o relatório fotográfico dela.',
        exp: [['abrir relatoriofotografico', 4.5], ['abre relatoriofotografico', 4.5], ['ver relatoriofotografico', 3.5], ['fazer relatoriofotografico', 4], ['preencher relatoriofotografico', 4.5], ['comecar relatoriofotografico', 4.5]],
        extrasSemObra: (q, P) => [['Só abrir o módulo', () => P.abrir('relatorio_fotografico')]],
        responder: (q, P) => abrirRF(P, { obra: q.obra.chave, comp: q.mes || U.compHoje() }) }
    ]
  });
})();
