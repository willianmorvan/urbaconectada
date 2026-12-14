/* =====================================================================
   ASSISTENTE — PRÉ-OBRA, MEIO AMBIENTE E GOVERNANÇA DOS NOMES DAS OBRAS (09/12/2026)
   PRÉ-OBRA: Banco de dados\Pré-obra\Painel da Pré-obra\ (preobra_obra, preobra_prazo, preobra_checklist, preobra_modelo_checklist,
     preobra_orcamento). Regras do painel (painel.js): portões relativos ao lançamento (M0): alvará e contratos M-4, obras de lançamento M-1,
     lançamento M0, bastão M13; etapa pelos portões realizados (sem registro: pelo calendário); etapa manual vale sobre tudo;
     checklist = só a Etapa 1. O semáforo completo (prazo, checklist, custo, escopo) fica na tela.
   MEIO AMBIENTE: Banco de dados\Meio Ambiente\Gestão Ambiental\ (ambiental_*). Regra das licenças = regras.js (docStatus):
     a vencer em até 180 dias (config janela_documento), protocolo atrasado = validade − antecedência (padrão 120) já passou.
   GOVERNANÇA: Banco de dados\_Comum\comum_obra.json e comum_obra_apelido.json (nome oficial = NomeFiltroObra do Power BI).
   A assistente só lê: cadastrar e alterar continua nas telas.
   ===================================================================== */
(function () {
  'use strict';
  const D = window.UCAssistenteDados; if (!D) return;
  const U = D.u;
  const aqui = p => decodeURIComponent(location.pathname).indexOf(p) >= 0;
  const regs = j => (j && (j.registros || (Array.isArray(j) ? j : []))) || [];

  /* ===================== PRÉ-OBRA ===================== */
  const CAM_PO = ['Banco de dados', 'Pré-obra', 'Painel da Pré-obra'];
  const PORTOES = [['alvara', 'Alvará ou registro', -4], ['contratos', 'Contratos aprovados', -4], ['obras', 'Obras de lançamento e PDV', -1], ['lanc', 'Lançamento', 0], ['bastao', 'Passagem de bastão', 13]];
  const ETAPAS = { e1: 'Etapa 1 · Planejamento do lançamento (M-8 a M-4)', e2: 'Etapa 2 · Obras de lançamento (M-4 a M-1)', janela: 'Janela comercial (M-1 a M0)', e3: 'Etapa 3 · Planejamento de obras (M0 a M12)', bastao: 'Passagem de bastão (M13)', sem: 'Sem data de lançamento (M0)' };
  async function po() {
    const dir = await D.pasta(CAM_PO); if (!dir) return null;
    const ler = async n => regs(await D.json(dir, n + '.json'));
    const [obras, prazos, cks, modelos, orcs] = await Promise.all(['preobra_obra', 'preobra_prazo', 'preobra_checklist', 'preobra_modelo_checklist', 'preobra_orcamento'].map(ler));
    const por = l => { const m = {}; l.forEach(r => m[r.obra || r.id] = r); return m; };
    return { obras, prazos: por(prazos), cks: por(cks), e1: modelos.find(m => m.id === 'e1'), orcs: por(orcs) };
  }
  const addM = (iso, m) => { const d = U.dt(iso); d.setMonth(d.getMonth() + m); return U.iso(d); };
  function calc(o, x) {
    const cod = 'c-' + o.id, reg = x.prazos[cod], hj = U.hoje();
    if (!o.m0) return { cod, etapa: o.etapa || 'sem', portoes: [], rel: null };
    const rel = Math.floor(U.difDias(hj, o.m0) / 30.4375);
    const portoes = PORTOES.map(p => { const r = reg && reg.portoes && reg.portoes[p[0]] || {}, plan = addM(o.m0, p[2]); const done = !!r.realizado, fc = r.realizado || r.previsao || plan;
      return { id: p[0], nome: p[1], plan, fc, done, vencido: !done && fc < hj }; });
    const pg = {}; portoes.forEach(p => pg[p.id] = p);
    let etapa = 'e1';
    if (!reg) etapa = rel < -4 ? 'e1' : rel < -1 ? 'e2' : rel < 0 ? 'janela' : rel <= 12 ? 'e3' : 'bastao';
    else if (pg.bastao.done) etapa = 'bastao'; else if (pg.lanc.done) etapa = 'e3'; else if (pg.obras.done) etapa = 'janela'; else if (pg.alvara.done && pg.contratos.done) etapa = 'e2';
    if (o.etapa) etapa = o.etapa;
    const ck = x.cks[cod], itens = []; ((x.e1 && x.e1.blocos) || []).forEach(b => (b.lista || []).forEach(i => itens.push(Object.assign({ bloco: b.nome }, i))));
    const feito = id => { const f = ck && ck.feitos && ck.feitos[id]; return f === true || !!(f && f.ok); };
    return { cod, rel, etapa, portoes, ck, itens, feitos: itens.filter(i => feito(i.id)), faltam: itens.filter(i => !feito(i.id)), orc: x.orcs[cod] };
  }
  async function itensPO() { const x = await po(); if (!x) return 'semPasta'; return x.obras.map(o => ({ chave: o.id, nome: o.nome, nomes: [o.nome].concat(o.apelidos || []), o })); }
  const fontePO = 'Banco de dados › Pré-obra › Painel da Pré-obra · regras do Painel da Pré-obra';
  const mRel = r => r == null ? '' : r < 0 ? 'M' + r : 'M+' + r;
  function abrirPO(P, o) { if (aqui('/Pré-obra/modulos/painel/') || aqui('/Pr%C3%A9-obra/')) return naPO({ cod: 'c-' + o.id }, P); return D.irEDepois(P, 'preobra', { hab: 'preobra', acao: 'abrir', cod: 'c-' + o.id }); }
  async function naPO(a, P) { const ok = await D.esperar(() => typeof D.daTela('ir') === 'function', 20000); if (ok) { try { D.daTela('ir')(a.cod); } catch (e) { location.hash = '#obra-' + a.cod; } } else location.hash = '#obra-' + a.cod; return P.ela({ texto: 'Pronto: abri a obra no Painel da Pré-obra.', naoGuardar: true }); }
  async function poObra(q, P, sobre) {
    const x = await po(); if (!x) return D.semPasta(P, 'a Pré-obra');
    const o = q.obra.o, c = calc(o, x), tit = s => 'Pré-obra · ' + s + ' · ' + o.nome;
    const bts = [['Abrir no Painel da Pré-obra', () => abrirPO(P, o), true]];
    if (sobre === 'checklist') {
      if (!c.ck) return P.ela({ titulo: tit('checklist'), texto: 'Esta obra ainda não tem checklist registrado (aparece “sem checklist” no painel). O checklist é o da Etapa 1, com ' + c.itens.length + ' itens.', fonte: fontePO, bts });
      const porResp = {}; c.faltam.forEach(i => { porResp[i.resp || 'sem responsável'] = (porResp[i.resp || 'sem responsável'] || 0) + 1; });
      return P.ela({ titulo: tit('checklist da Etapa 1'), fonte: fontePO, avaliar: { pergunta: q.texto, titulo: 'preobra: checklist' },
        texto: U.pct(c.itens.length ? c.feitos.length / c.itens.length * 100 : 0) + ' feito (' + c.feitos.length + ' de ' + c.itens.length + ' itens).\nFaltam por responsável: ' + Object.keys(porResp).map(k => k + ' ' + porResp[k]).join(' · ') + '.\nPróximos itens:\n' + U.lista(c.faltam, 5, i => i.bloco + ' · ' + i.texto + (i.resp ? ' (' + i.resp + ')' : '')), bts });
    }
    if (sobre === 'marcos') {
      return P.ela({ titulo: tit('marcos (portões)'), fonte: fontePO, avaliar: { pergunta: q.texto, titulo: 'preobra: marcos' },
        texto: o.m0 ? 'Lançamento (M0): ' + U.fmtD(o.m0) + ' · hoje é ' + mRel(c.rel) + '.\n' + U.lista(c.portoes, 5, p => p.nome + ': ' + (p.done ? 'realizado em ' + U.fmtD(p.fc) : 'previsto ' + U.fmtD(p.fc) + (p.vencido ? ' · ATRASADO' : '') + (p.fc !== p.plan ? ' (plano ' + U.fmtD(p.plan) + ')' : ''))) : 'Sem data de lançamento (M0): informe no cadastro da obra.', bts });
    }
    const orc = c.orc ? U.reais(c.orc.total) : 'sem orçamento cadastrado';
    return P.ela({ titulo: tit('situação'), fonte: fontePO, avaliar: { pergunta: q.texto, titulo: 'preobra: situação' },
      texto: 'Etapa: ' + (ETAPAS[c.etapa] || c.etapa) + (o.etapa ? ' (informada pela equipe)' : '') + '.\nLançamento (M0): ' + (o.m0 ? U.fmtD(o.m0) + ' · hoje é ' + mRel(c.rel) : 'a definir') + '.\n' +
        (o.cidade ? 'Cidade: ' + o.cidade + '/' + (o.uf || '') + ' · ' : '') + (o.lotes ? U.nf(o.lotes, 0) + ' lotes · ' : '') + (o.tipo || '') + '\nEngenheiro: ' + (o.engenheiro || '—') + ' · Analista: ' + (o.analista || '—') +
        '\nOrçamento de pré-obra: ' + orc + (o.orcTotal ? ' · orçamento total da obra ' + U.reaisCurto(o.orcTotal) : '') + '\nChecklist da Etapa 1: ' + (c.ck ? c.feitos.length + ' de ' + c.itens.length : 'sem checklist') +
        (c.portoes.filter(p => p.vencido).length ? '\nMarcos atrasados: ' + c.portoes.filter(p => p.vencido).map(p => p.nome).join(', ') + '.' : '') + '\nO semáforo completo (prazo, checklist, custo e escopo) fica no painel.',
      bts: bts.concat([['Como está o checklist?', () => P.enviar('como está o checklist da pré-obra de ' + o.nome)]]) });
  }
  async function poGeral(q, P) {
    const x = await po(); if (!x) return D.semPasta(P, 'a Pré-obra');
    const l = x.obras.map(o => ({ o, c: calc(o, x) })).sort((a, b) => (a.o.m0 || '9').localeCompare(b.o.m0 || '9'));
    const filtro = /janela/.test(q.t) ? 'janela' : /\betapa 1\b|\be1\b/.test(q.t) ? 'e1' : /\betapa 2\b|\be2\b/.test(q.t) ? 'e2' : /\betapa 3\b|\be3\b/.test(q.t) ? 'e3' : '';
    const l2 = filtro ? l.filter(r => r.c.etapa === filtro) : l;
    return P.ela({ titulo: 'Pré-obra · obras' + (filtro ? ' em ' + ETAPAS[filtro] : ''), fonte: fontePO, avaliar: { pergunta: q.texto, titulo: 'preobra: geral' },
      texto: l2.length + ' obra(s)' + (filtro ? '' : ' na pré-obra') + ':\n' + U.lista(l2, 12, r => r.o.nome + ': ' + (ETAPAS[r.c.etapa] || r.c.etapa).split(' (')[0] + ' · M0 ' + (r.o.m0 ? U.fmtD(r.o.m0) : 'a definir') + (r.c.portoes.some(p => p.vencido) ? ' · marco atrasado' : '')),
      bts: [['Abrir o Painel da Pré-obra', () => P.abrir('preobra'), true]] });
  }
  D.registrar({
    id: 'preobra', nome: 'Pré-obra', destino: 'preobra', oQue: 'a Pré-obra', semItem: 'cadastro na Pré-obra',
    naTela: () => aqui('/modulos/painel/') && aqui('obra'),
    obrasDaArea: itensPO, aoChegar: naPO,
    contexto: () => { const m = /^#obra-c-(.+)$/.exec(location.hash); return m && aqui('/modulos/painel/') ? { obra: m[1] } : {}; },
    intencoes: [
      { id: 'po_situacao', titulo: 'situação da obra na pré-obra', precisa: 'obra', perguntaObra: 'Qual obra da pré-obra?', exp: [['preobra', 3.5], ['situacao preobra', 4.5], ['etapa', 2], ['em que etapa', 4], ['lancamento', 2.5], ['m0', 3.5], ['engenheiro', 3], ['analista responsavel', 3], ['orcamento preobra', 4.5]],
        nao: ['checklist', 'marco', 'marcos', 'portao', 'portoes', 'quais obras'], responder: (q, P) => poObra(q, P, 'situacao') },
      { id: 'po_checklist', titulo: 'checklist da pré-obra', precisa: 'obra', exp: [['checklist', 4], ['check list', 4], ['itens faltam preobra', 4.5]], responder: (q, P) => poObra(q, P, 'checklist') },
      { id: 'po_marcos', titulo: 'marcos (portões) da pré-obra', precisa: 'obra', exp: [['marcos', 3.5], ['portoes', 4], ['portao', 4], ['alvara', 4], ['passagem de bastao', 4.5], ['bastao', 3.5]], responder: (q, P) => poObra(q, P, 'marcos') },
      { id: 'po_geral', titulo: 'obras na pré-obra', forte: true, exp: [['obras preobra', 5], ['quais obras preobra', 5.5], ['janela comercial', 4.5], ['quantas obras preobra', 5], ['obras na janela', 5]], responder: (q, P) => poGeral(q, P) }
    ]
  });

  /* ===================== MEIO AMBIENTE ===================== */
  async function ma() {
    const dir = await D.pasta('gestaoAmbiental'); if (!dir) return null;
    const ler = async n => regs(await D.json(dir, 'ambiental_' + n + '.json'));
    const [emp, doc, comp, pend, rel, risco, cfg] = await Promise.all(['empreendimento', 'documento', 'compromisso', 'pendencia', 'relatorio', 'risco', 'config'].map(ler));
    const C = { janela_documento: 180, antecedencia_renovacao: 120, alerta_curto: 30 }; cfg.forEach(c => { if (c.chave) C[c.chave] = +c.valor; });
    const porEmp = {}; emp.forEach(e => porEmp[e.id] = e);
    return { emp, doc, comp, pend, rel, risco, C, porEmp };
  }
  function docStatus(d, C) {
    const sit = d.situacao || 'Emitida', hj = U.hoje();
    if (sit === 'Cancelada') return { k: 'cancelada', label: 'cancelada' };
    if (sit !== 'Emitida') return { k: 'processo', label: sit.toLowerCase() };
    const rs = d.renovacao_situacao || '', emRenov = ['Protocolada', 'Em análise'].indexOf(rs) >= 0;
    if (!d.validade) return d.sem_validade === 'Sim' ? { k: 'semvalidade', label: 'sem validade' } : { k: 'semdata', label: 'validade não informada' };
    const dd = U.difDias(d.validade, hj), ant = d.antecedencia_dias != null && d.antecedencia_dias !== '' && !isNaN(+d.antecedencia_dias) ? +d.antecedencia_dias : C.antecedencia_renovacao;
    const limite = U.iso(new Date(U.dt(d.validade).getTime() - ant * 86400000));
    if (dd < 0) return emRenov ? { k: 'renovacao', label: 'vencida · renovação ' + rs.toLowerCase(), dd } : { k: 'vencido', label: 'vencida há ' + U.dias(-dd), dd };
    if (emRenov) return { k: 'renovacao', label: 'renovação ' + rs.toLowerCase(), dd };
    if (rs === 'Renovada') return { k: 'vigente', label: 'vigente', dd };
    if (dd <= C.janela_documento) { const fora = limite < hj; return { k: 'avencer', label: 'vence em ' + U.dias(dd) + (fora ? ' · protocolo de renovação atrasado (limite ' + U.fmtD(limite) + ')' : ''), dd, fora }; }
    return { k: 'vigente', label: 'vigente', dd };
  }
  const fechadoComp = c => /atendid|nao aplicavel|não aplicável|conclu|encerrad/i.test(c.status || '') || !!c.encerramento_data;
  const fonteMA = 'Banco de dados › Meio Ambiente › Gestão Ambiental · mesmas regras da tela Gestão Ambiental';
  const nomeEmp = (x, id) => (x.porEmp[id] && (x.porEmp[id].nome_oficial || x.porEmp[id].nome_meio_ambiente)) || id;
  async function itensMA() { const x = await ma(); if (!x) return 'semPasta'; return x.emp.map(e => ({ chave: e.id, nome: e.nome_oficial || e.nome_meio_ambiente, nomes: [e.nome_oficial, e.nome_meio_ambiente].concat(e.apelidos || []).filter(Boolean), e })); }
  async function maLicencas(q, P) {
    const x = await ma(); if (!x) return D.semPasta(P, 'a Gestão Ambiental');
    const so = q.obra ? q.obra.chave : '';
    const l = x.doc.filter(d => !so || d.empreendimento_id === so).map(d => ({ d, s: docStatus(d, x.C) }));
    const venc = l.filter(r => r.s.k === 'vencido'), av = l.filter(r => r.s.k === 'avencer').sort((a, b) => a.s.dd - b.s.dd), proc = l.filter(r => r.s.k === 'processo' || r.s.k === 'renovacao');
    const linha = r => r.d.tipo + (r.d.orgao ? ' (' + r.d.orgao + ')' : '') + (so ? '' : ' · ' + nomeEmp(x, r.d.empreendimento_id)) + ': ' + r.s.label + (r.d.validade ? ' · validade ' + U.fmtD(r.d.validade) : '');
    return P.ela({ titulo: 'Licenças' + (q.obra ? ' · ' + q.obra.nome : ''), fonte: fonteMA, avaliar: { pergunta: q.texto, titulo: 'ambiental: licenças' },
      texto: 'Vencidas (' + venc.length + '):\n' + (venc.length ? U.lista(venc, 6, linha) : '• nenhuma') + '\nA vencer em até ' + x.C.janela_documento + ' dias (' + av.length + '):\n' + (av.length ? U.lista(av, 6, linha) : '• nenhuma') +
        '\nEm processo ou renovação: ' + proc.length + (q.obra ? (proc.length ? '\n' + U.lista(proc, 5, linha) : '') : '') + '.',
      bts: [['Abrir a Gestão Ambiental', () => P.abrir('meio_ambiente'), !aqui('/gestao-ambiental/')]].filter(b => b[2]) });
  }
  async function maCompromissos(q, P) {
    const x = await ma(); if (!x) return D.semPasta(P, 'a Gestão Ambiental');
    const so = q.obra ? q.obra.chave : '', hj = U.hoje();
    const l = x.comp.filter(c => (!so || c.empreendimento_id === so) && !fechadoComp(c));
    const atr = l.filter(c => c.prazo_final && c.prazo_final < hj), sem = l.filter(c => /^(TCRA|TCCA|PRAD|PTRF|Plantio)/i.test(c.tipo || '') && !/contratad/i.test(c.contratacao || '') || /n[aã]o contratad/i.test(c.contratacao || ''));
    const prox = l.filter(c => c.prazo_final && c.prazo_final >= hj && U.difDias(c.prazo_final, hj) <= 90).sort((a, b) => a.prazo_final.localeCompare(b.prazo_final));
    const linha = c => (c.tipo || '') + (c.numero ? ' ' + c.numero : '') + (so ? '' : ' · ' + nomeEmp(x, c.empreendimento_id)) + (c.prazo_final ? ' · prazo ' + U.fmtD(c.prazo_final) : '') + (c.status ? ' · ' + c.status : '');
    return P.ela({ titulo: 'Compromissos ambientais' + (q.obra ? ' · ' + q.obra.nome : ''), fonte: fonteMA, avaliar: { pergunta: q.texto, titulo: 'ambiental: compromissos' },
      texto: l.length + ' compromisso(s) em aberto (TCRA, PRAD, condicionantes…).\nAtrasados (' + atr.length + '):\n' + (atr.length ? U.lista(atr, 5, linha) : '• nenhum') + '\nVencem em até 90 dias (' + prox.length + '):\n' + (prox.length ? U.lista(prox, 5, linha) : '• nenhum') +
        '\nSem contratação: ' + sem.length + '.', bts: [] });
  }
  async function maObra(q, P) {
    const x = await ma(); if (!x) return D.semPasta(P, 'a Gestão Ambiental');
    const id = q.obra.chave, e = x.porEmp[id], hj = U.hoje();
    const docs = x.doc.filter(d => d.empreendimento_id === id).map(d => docStatus(d, x.C));
    const comps = x.comp.filter(c => c.empreendimento_id === id && !fechadoComp(c));
    const pend = x.pend.filter(p => p.empreendimento_id === id && !/conclu|resolvid|fechad|atendid/i.test(p.status || ''));
    const rel = x.rel.filter(r => r.empreendimento_id === id && !r.protocolo_data);
    const ri = x.risco.filter(r => r.empreendimento_id === id && !/conclu|encerrad|mitigad/i.test(r.status || ''));
    return P.ela({ titulo: 'Meio Ambiente · ' + q.obra.nome, fonte: fonteMA, avaliar: { pergunta: q.texto, titulo: 'ambiental: obra' },
      texto: 'Fase: ' + (e.fase || '—') + (e.municipio ? ' · ' + e.municipio + '/' + (e.uf || '') : '') + '.\n• Licenças: ' + docs.length + ' (' + docs.filter(s => s.k === 'vencido').length + ' vencida(s), ' + docs.filter(s => s.k === 'avencer').length + ' a vencer, ' + docs.filter(s => s.k === 'processo' || s.k === 'renovacao').length + ' em processo)' +
        '\n• Compromissos em aberto: ' + comps.length + ' (' + comps.filter(c => c.prazo_final && c.prazo_final < hj).length + ' atrasado(s))\n• Pendências/exigências abertas: ' + pend.length + (pend.length ? ' — ' + pend.map(p => p.descricao + (p.prazo ? ' (prazo ' + U.fmtD(p.prazo) + ')' : '')).slice(0, 2).join('; ') : '') +
        '\n• Relatórios a protocolar: ' + rel.length + '\n• Riscos em aberto: ' + ri.length + (ri.filter(r => r.classificacao === 'Alto').length ? ' (' + ri.filter(r => r.classificacao === 'Alto').length + ' alto)' : '') +
        '\nO nível de risco da obra (pontos) e os alertas completos ficam na tela.',
      bts: [['Ver as licenças desta obra', () => P.enviar('quais licenças da ' + q.obra.nome + ' vencem'), true]] });
  }
  D.registrar({
    id: 'ambiental', nome: 'Meio Ambiente', destino: 'meio_ambiente', oQue: 'a Gestão Ambiental', semItem: 'cadastro no Meio Ambiente',
    naTela: () => aqui('/gestao-ambiental/'), obrasDaArea: itensMA,
    intencoes: [
      { id: 'ma_licencas', titulo: 'licenças vencidas e a vencer', usaObra: true, forte: true,
        exp: [['licenca', 3.5], ['licencas', 4], ['licenca vencida', 5], ['licencas vencem', 5], ['vencendo', 2.5], ['documento ambiental', 4.5], ['lo', 1], ['lp', 1], ['li', 1], ['graprohab', 4], ['cetesb', 3.5], ['outorga', 4], ['renovacao', 3], ['vence quando', 3], ['quando vence', 2.5]],
        nao: ['contrato', 'apuracao', 'relatorio', 'relatoriofotografico', 'cronograma'], responder: (q, P) => maLicencas(q, P) },
      { id: 'ma_comp', titulo: 'compromissos (TCRA, PRAD, condicionantes)', usaObra: true, forte: true,
        exp: [['tcra', 4.5], ['prad', 4.5], ['condicionante', 4.5], ['condicionantes', 4.5], ['compromisso ambiental', 5], ['compromissos', 3], ['plantio', 3.5], ['compensacao ambiental', 4.5], ['tcca', 4.5]],
        responder: (q, P) => maCompromissos(q, P) },
      { id: 'ma_obra', titulo: 'situação ambiental da obra', precisa: 'obra', perguntaObra: 'De qual obra quer a situação ambiental?',
        exp: [['situacao ambiental', 5], ['meioambiente', 3.5], ['ambiental', 3], ['risco ambiental', 4.5], ['pendencia ambiental', 4.5], ['exigencia', 3.5], ['notificacao', 3.5]],
        responder: (q, P) => maObra(q, P) }
    ]
  });

  /* ===================== GOVERNANÇA: NOMES DAS OBRAS ===================== */
  const SIST = { sap_projeto: 'SAP (projeto)', comercial: 'Comercial', comercial_projeto: 'Comercial (projeto)', de_para_apuracao: 'De-para da Apuração', meio_ambiente: 'Meio Ambiente', apuracao_cji3: 'Apuração (CJI3)',
    power_bi_obra: 'Power BI (obra)', cronograma: 'Cronograma', power_bi_fisico: 'Power BI (físico)', uso_interno: 'Uso interno', gerencial: 'Gerencial', projetos: 'Projetos' };
  async function gov() {
    const dir = await D.pasta('comum'); if (!dir) return null;
    const obras = (await D.json(dir, 'comum_obra.json', 'assistente:comum_obra')) || [], ap = (await D.json(dir, 'comum_obra_apelido.json', 'assistente:comum_obra_apelido')) || [];
    return { obras, ap };
  }
  async function itensGov() { const x = await gov(); if (!x) return 'semPasta'; return (await D.obras()).map(o => ({ chave: o.id, nome: o.nome, nomes: o.nomes, o })); }
  const fonteGov = 'Lista única de obras (Banco de dados › _Comum › comum_obra e comum_obra_apelido) · nome oficial = NomeFiltroObra do Power BI';
  async function govObra(q, P) {
    const x = await gov(); if (!x) return D.semPasta(P, 'a lista única de obras');
    const o = x.obras.find(y => y.id === q.obra.chave) || {}, aps = x.ap.filter(a => a.obra_id === o.id && !a.ignorar);
    const porS = {}; aps.forEach(a => { const s = SIST[a.sistema] || a.sistema || 'outros'; (porS[s] = porS[s] || []).indexOf(a.apelido) < 0 && porS[s].push(a.apelido); });
    const qual = /\bsigla\b/.test(q.t) ? 'sigla' : '';
    return P.ela({ titulo: 'Nome oficial · ' + o.nome, fonte: fonteGov, avaliar: { pergunta: q.texto, titulo: 'governança: obra' },
      texto: (qual === 'sigla' ? 'A sigla é ' + (o.sigla || '(sem sigla cadastrada)') + '.\n' : '') + 'Nome oficial: ' + o.nome + (o.nome_curto ? ' · curto: ' + o.nome_curto : '') + (o.sigla ? ' · sigla: ' + o.sigla : '') +
        '\n' + (o.municipio ? o.municipio + '/' + (o.uf || '') + ' · ' : '') + (o.lotes ? U.nf(o.lotes, 0) + ' lotes · ' : '') + (o.ativa === false ? 'inativa' : 'ativa') + (o.situacao ? ' · ' + o.situacao : '') +
        (aps.length ? '\nOutros nomes (' + aps.length + '):\n' + U.lista(Object.keys(porS), 8, s => s + ': ' + porS[s].slice(0, 4).join(', ') + (porS[s].length > 4 ? '…' : '')) : '\nSem outros nomes cadastrados.'),
      bts: [['Abrir a Governança', () => P.abrir('governanca'), !aqui('/governanca/')]].filter(b => b[2]) });
  }
  async function govQueObra(q, P) {
    const x = await gov(); if (!x) return D.semPasta(P, 'a lista única de obras');
    const m = /(?:nome|sigla|apelido|significa|e o|eh o|quer dizer)\s+["“']?([a-z0-9 .\-]{2,40}?)["”']?\s*(?:e de qual|de qual|e qual|qual|\?|$)/.exec(q.t) || /(?:que obra e|qual obra e|de qual obra e)\s+["“']?([a-z0-9 .\-]{2,40})/.exec(q.t);
    const r = m ? await D.acharObra(m[1], m[1]) : await D.acharObra(q.t, q.texto);
    if (r.certo) { q.obra = { chave: r.certo.obra.id, nome: r.certo.obra.nome }; return govObra(q, P); }
    const sem = x.ap.filter(a => a.obra_id == null && !a.ignorar);
    return P.ela({ titulo: 'Que obra é essa?', fonte: fonteGov, texto: 'Não achei esse nome na lista única de obras' + (r.varias ? ' com certeza (parece com: ' + r.varias.map(v => v.nome).slice(0, 4).join(', ') + ')' : '') + '.\nNomes ainda sem obra ligada: ' + (sem.length ? sem.map(a => a.apelido).join(', ') : 'nenhum') + '.\nQuem liga um nome novo a uma obra é a Governança (aba “Nomes sem obra”).',
      bts: [['Abrir a Governança', () => P.abrir('governanca'), true]] });
  }
  async function govGeral(q, P) {
    const x = await gov(); if (!x) return D.semPasta(P, 'a lista única de obras');
    const sem = x.ap.filter(a => a.obra_id == null && !a.ignorar), at = x.obras.filter(o => o.ativa !== false);
    const soSem = /\bsem obra\b|pendente|ligar|sem ligacao/.test(q.t);
    return P.ela({ titulo: 'Lista única de obras', fonte: fonteGov, avaliar: { pergunta: q.texto, titulo: 'governança: geral' },
      texto: soSem ? (sem.length ? sem.length + ' nome(s) sem obra ligada:\n' + U.lista(sem, 10, a => a.apelido + ' (' + (SIST[a.sistema] || a.sistema) + ')') : 'Nenhum nome sem obra.') :
        x.obras.length + ' obras na lista única (' + at.length + ' ativas), ' + x.ap.length + ' outros nomes ligados.\nSiglas: ' + x.obras.filter(o => o.sigla).map(o => o.sigla + ' = ' + o.nome).join(' · ') + '.\nNomes sem obra: ' + sem.length + '.' +
        '\nRegra: o nome oficial é o NomeFiltroObra do Power BI. Obra nova só entra com o OK do Felipe, pela Governança.',
      bts: [['Abrir a Governança', () => P.abrir('governanca'), true]] });
  }
  D.registrar({
    id: 'governanca', nome: 'Governança (nomes das obras)', destino: 'governanca', oQue: 'a lista única de obras', semItem: 'cadastro',
    naTela: () => aqui('/governanca/'), obrasDaArea: itensGov,
    intencoes: [
      { id: 'gov_obra', titulo: 'nome oficial, sigla e outros nomes de uma obra', precisa: 'obra', perguntaObra: 'De qual obra?',
        exp: [['nome oficial', 4.5], ['sigla', 3.5], ['qual a sigla', 4.5], ['outros nomes', 4.5], ['apelidos', 4.5], ['como aparece no sap', 4.5], ['nome no sap', 4], ['nome no powerbi', 4]], responder: (q, P) => govObra(q, P) },
      { id: 'gov_queobra', titulo: 'que obra é esse nome', forte: true,
        exp: [['que obra e', 4.5], ['qual obra e', 4], ['de qual obra e', 4.5], ['esse nome e de', 4.5], ['significa a sigla', 4.5], ['o que e a sigla', 4.5]], responder: (q, P) => govQueObra(q, P) },
      { id: 'gov_geral', titulo: 'lista única de obras', forte: true,
        exp: [['lista unica', 5], ['lista de obras', 4], ['quantas obras', 3.5], ['nomes sem obra', 5.5], ['governanca', 3.5], ['todas as siglas', 5], ['quais siglas', 5], ['cadastro de obras', 4]], responder: (q, P) => govGeral(q, P) }
    ]
  });
})();
