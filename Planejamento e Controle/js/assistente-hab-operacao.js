/* =====================================================================
   ASSISTENTE — APURAÇÃO DE CUSTOS E RATEIO BACKOFFICE (09/12/2026)
   APURAÇÃO: lê Apuracoes\Apuracao_<OBRA>.json (o mesmo que a tela oficial salva). Regras da tela (resumo.js / apuracao.js):
     entra no total = fonte CJI3, com mês, e não "fora" (ME2L, denominação FORA DA APURAÇÃO / ESTOQUE / LIXO, categoria ESTOQUE / LIXO);
     pendência = sem mês, sem categoria, categoria automática não confirmada, provisório em aberto (cada linha conta uma vez).
     Atenção (dito na resposta): o arquivo é o do último "Salvar apuração"; lançamentos novos da extração só aparecem na tela.
   RATEIO: lê Rateio Backoffice\meses\AAAA-MM.json (centros, resumo, obras do Operacional, percentuais) e notas\.
     Mês fechado = valores gravados no fechamento; mês aberto = os da última vez que a tela recalculou.
   A assistente não grava nada nestes dois módulos: só lê e mostra.
   ===================================================================== */
(function () {
  'use strict';
  const D = window.UCAssistenteDados; if (!D) return;
  const U = D.u;
  const MES_ABR = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  const compParaApu = c => MES_ABR[+c.slice(5, 7) - 1] + '/' + c.slice(2, 4);
  const apuParaComp = m => { const r = /^([A-Za-zç]{3})\/(\d{2})$/.exec(String(m || '').trim()); if (!r) return ''; const i = MES_ABR.findIndex(x => U.limpo(x) === U.limpo(r[1])); return i < 0 ? '' : '20' + r[2] + '-' + U.z2(i + 1); };
  const aqui = p => decodeURIComponent(location.pathname).indexOf(p) >= 0;

  /* ===================== APURAÇÃO ===================== */
  const AP = { lista: null, em: 0, dados: {} };
  async function obrasApu() {
    const dir = await D.pasta('apuracaoApuracoes'); if (!dir) return 'semPasta';
    if (AP.lista && Date.now() - AP.em < 5 * 60000) return AP.lista;
    const arqs = await D.itens(dir, e => e.kind === 'file' && /^Apuracao_.+\.json$/i.test(e.name) && !/-[A-Z]{3}-[A-Z]{2}-\d+\.json$/.test(e.name));
    const obras = await D.obras();
    AP.lista = arqs.map(a => {
      const nome = a.name.replace(/^Apuracao_/i, '').replace(/\.json$/i, '').replace(/_/g, ' ');
      const it = { chave: a.name, nome: nome.replace(/\w\S*/g, w => w.charAt(0) + w.slice(1).toLowerCase()), nomes: [nome], h: a };
      const g = obras.find(o => o.nomes.some(n => U.limpo(n) === U.limpo(nome))); if (g) { it.nome = g.nome; g.nomes.forEach(n => { if (it.nomes.indexOf(n) < 0) it.nomes.push(n); }); }
      return it;
    }).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    AP.em = Date.now();
    return AP.lista;
  }
  async function lerApu(o) {
    const f = await o.h.getFile(), k = f.size + '|' + f.lastModified;
    if (AP.dados[o.chave] && AP.dados[o.chave].k === k) return AP.dados[o.chave].d;
    const j = JSON.parse(await D.texto(f)), c = j.colunas || [], i = n => c.indexOf(n);
    const ix = { mes: i('Mês Apuração'), cat: i('Categoria'), fonte: i('Fonte'), valor: i('Valor'), tipo: i('Tipo da Linha'), den: i('Denominação final'), prov: i('Provisório'), auto: i('Categoria Automática'),
      forn: i('Desc. Forn'), texto: i('Texto Partida'), obj: i('Denominação de Objeto'), alt: i('Alteração SAP'), oo: i('Obra / Outros') };
    const g = (r, k) => ix[k] >= 0 ? r[ix[k]] : null;
    const linhas = (j.linhas || []).map(r => {
      const fonte = String(g(r, 'fonte') || '').toUpperCase(), cat = String(g(r, 'cat') || '').trim(), den = String(g(r, 'tipo') || g(r, 'den') || '').toUpperCase();
      const fora = fonte === 'ME2L' || /FORA DA APURA|^ESTOQUE|^LIXO/.test(den) || /^(ESTOQUE|LIXO)$/.test(cat.toUpperCase());
      return { mes: g(r, 'mes') || '', comp: apuParaComp(g(r, 'mes')), cat, fonte, valor: +g(r, 'valor') || 0, fora, prov: g(r, 'prov') === 'Sim', auto: g(r, 'auto') === 'Sim',
        forn: g(r, 'forn') || '', texto: g(r, 'texto') || g(r, 'obj') || '', alt: !!g(r, 'alt'), oo: g(r, 'oo') || '' };
    });
    const d = { obra: j.obra, salvoEm: j.salvoEm, notas: j.notas || {}, linhas, arquivo: o.chave };
    AP.dados = {}; AP.dados[o.chave] = { k, d };
    return d;
  }
  const dentro = l => !l.fora && l.fonte === 'CJI3';
  function pendencias(d) {
    const m = { semMes: 0, semCat: 0, auto: 0, prov: 0 }, vals = { semMes: 0, semCat: 0, auto: 0, prov: 0 };
    d.linhas.forEach(l => { if (l.fora) return; const k = !l.mes ? 'semMes' : !l.cat ? 'semCat' : l.auto ? 'auto' : l.prov ? 'prov' : ''; if (k) { m[k]++; vals[k] += l.valor; } });
    return { m, vals, total: m.semMes + m.semCat + m.auto + m.prov };
  }
  const fonteApu = d => 'Apuração de ' + (d.obra || '') + ' · ' + d.arquivo + ' (último “Salvar apuração” em ' + U.fmtDH(d.salvoEm) + ') · regras do Resumo da tela (CJI3, sem ME2L/estoque/lixo)';
  const NOTA_NOVOS = '\nObs.: é o que foi salvo. Lançamentos novos da extração do SAP só aparecem quando a obra é aberta na tela.';
  function btsApu(P, o, sug) { const b = []; if (!aqui('/modulos/apuracao/')) b.push(['Abrir a Apuração', () => P.abrir('apuracao', 'Na tela, escolha a obra ' + o.nome + '.'), true]); (sug || []).slice(0, 2).forEach(s => b.push([s, () => P.enviar(s)])); return b; }

  async function apuTotal(q, P) {
    const o = q.obra, d = await lerApu(o), L = d.linhas.filter(l => dentro(l) && l.comp);
    const meses = Array.from(new Set(L.map(l => l.comp))).sort();
    if (!meses.length) return P.ela({ titulo: 'Apuração · ' + o.nome, texto: 'Esta apuração ainda não tem nenhum mês preenchido (modelo antigo ou ainda não apurada na ferramenta).', fonte: fonteApu(d), bts: btsApu(P, o) });
    const comp = q.mes || meses[meses.length - 1], soma = c => L.filter(l => l.comp === c).reduce((s, l) => s + l.valor, 0);
    const v = soma(comp), ant = meses.filter(m => m < comp).pop(), va = ant ? soma(ant) : null;
    const porCat = {}; L.filter(l => l.comp === comp).forEach(l => { porCat[l.cat || '(sem categoria)'] = (porCat[l.cat || '(sem categoria)'] || 0) + l.valor; });
    const cats = Object.keys(porCat).sort((a, b) => Math.abs(porCat[b]) - Math.abs(porCat[a]));
    const acum = L.reduce((s, l) => s + l.valor, 0);
    const sem = !meses.includes(comp);
    return P.ela({ titulo: 'Apuração · ' + o.nome + ' · ' + U.nomeComp(comp), fonte: fonteApu(d), avaliar: { pergunta: q.texto, titulo: 'apuração: total do mês' },
      texto: (sem ? 'Não há valor apurado em ' + U.nomeComp(comp) + '. Último mês com valor: ' + U.nomeComp(meses[meses.length - 1]) + '.' :
        'Apurado no mês: ' + U.reais(v) + (va != null ? ' (mês anterior com valor, ' + U.nomeComp(ant) + ': ' + U.reais(va) + ')' : '') + '.\nMaiores categorias:\n' + U.lista(cats, 6, c => c + ': ' + U.reais(porCat[c]))) +
        '\nAcumulado apurado da obra: ' + U.reais(acum) + ' (' + meses.length + ' mês(es), de ' + U.nomeComp(meses[0]) + ' a ' + U.nomeComp(meses[meses.length - 1]) + ').' + NOTA_NOVOS,
      bts: btsApu(P, o, ['Quantas pendências tem a ' + o.nome + '?']) });
  }
  async function apuPend(q, P) {
    const o = q.obra, d = await lerApu(o), p = pendencias(d);
    return P.ela({ titulo: 'Apuração · pendências · ' + o.nome, fonte: fonteApu(d), avaliar: { pergunta: q.texto, titulo: 'apuração: pendências' },
      texto: (p.total ? p.total + ' lançamento(s) pendente(s):\n' : 'Nenhuma pendência no que foi salvo.\n') +
        (p.m.semMes ? '• sem mês: ' + p.m.semMes + ' (' + U.reais(p.vals.semMes) + ')\n' : '') + (p.m.semCat ? '• sem categoria: ' + p.m.semCat + ' (' + U.reais(p.vals.semCat) + ')\n' : '') +
        (p.m.auto ? '• categoria automática a confirmar: ' + p.m.auto + '\n' : '') + (p.m.prov ? '• provisórios em aberto: ' + p.m.prov + ' (' + U.reais(p.vals.prov) + ')\n' : '') +
        'A tela conta também “categoria sem denominação final”, que depende da lista de categorias (BD_Categorias).' + NOTA_NOVOS,
      bts: btsApu(P, o, ['Quanto foi apurado na ' + o.nome + '?']) });
  }
  async function apuGeral(q, P) {
    const l = await obrasApu(); if (l === 'semPasta') return D.semPasta(P, 'as apurações');
    await P.ela({ texto: 'Lendo as ' + l.length + ' apurações salvas…', naoGuardar: true });
    const res = [];
    for (const o of l) { try { const d = await lerApu(o), p = pendencias(d), ms = d.linhas.filter(x => dentro(x) && x.comp).map(x => x.comp).sort(); res.push({ o, d, p, ult: ms[ms.length - 1] || '' }); } catch (e) { res.push({ o, erro: e.message }); } }
    const ok = res.filter(r => !r.erro).sort((a, b) => b.p.total - a.p.total);
    return P.ela({ titulo: 'Apuração · todas as obras', fonte: 'Arquivos Apuracao_<OBRA>.json (último “Salvar apuração” de cada obra)', avaliar: { pergunta: q.texto, titulo: 'apuração: geral' },
      texto: U.lista(ok, 14, r => r.o.nome + ': último mês ' + (r.ult ? U.nomeComp(r.ult) : 'nenhum') + ' · ' + r.p.total + ' pendência(s) · salvo ' + U.fmtD(r.d.salvoEm)) + (res.length > ok.length ? '\nNão consegui ler: ' + res.filter(r => r.erro).map(r => r.o.nome).join(', ') + '.' : '') + NOTA_NOVOS,
      bts: [['Abrir a Apuração', () => P.abrir('apuracao'), true]] });
  }
  async function apuMaiores(q, P) {
    const o = q.obra, d = await lerApu(o), L = d.linhas.filter(l => dentro(l) && l.comp);
    const meses = Array.from(new Set(L.map(l => l.comp))).sort(), comp = q.mes || meses[meses.length - 1];
    const l = L.filter(x => x.comp === comp).sort((a, b) => Math.abs(b.valor) - Math.abs(a.valor));
    return P.ela({ titulo: 'Apuração · maiores lançamentos · ' + o.nome + ' · ' + U.nomeComp(comp), fonte: fonteApu(d), avaliar: { pergunta: q.texto, titulo: 'apuração: maiores' },
      texto: l.length ? U.lista(l, 8, x => U.reais(x.valor) + ' · ' + (x.cat || 'sem categoria') + (x.forn ? ' · ' + x.forn : '') + (x.texto ? ' · ' + String(x.texto).slice(0, 50) : '')) : 'Nenhum lançamento apurado neste mês.', bts: btsApu(P, o) });
  }
  const IA = (id, titulo, exp, fn, extra) => Object.assign({ id, titulo, exp, precisa: 'obra', perguntaObra: 'De qual obra é a apuração?', responder: fn }, extra || {});
  D.registrar({
    id: 'apuracao', nome: 'Apuração de Custos', destino: 'apuracao', oQue: 'as apurações', semItem: 'apuração salva',
    naTela: () => aqui('/modulos/apuracao/'),
    obrasDaArea: obrasApu,
    contexto: () => { const S = D.daTela('S'); if (!aqui('/modulos/apuracao/') || !S || !S.obra) return {}; const l = AP.lista || []; const o = l.find(x => U.limpo(x.nomes[0]) === U.limpo(S.obra)); return { obra: o ? o.chave : '' }; },
    intencoes: [
      IA('apu_total', 'total apurado', [['apurado', 3.5], ['apurei', 3.5], ['apuracao', 2], ['quanto foi apurado', 4.5], ['total apurado', 4.5], ['custo do mes', 3.5], ['gasto do mes', 3.5], ['quanto gastou', 3.5], ['quanto gastei', 3.5], ['quanto deu', 3], ['custo obra', 3], ['acumulado', 2.5], ['categoria', 1.5]],
        apuTotal, { nao: ['rateio', 'centrodecusto', 'dashboard', 'portfolio'] }),
      IA('apu_pend', 'pendências da apuração', [['pendencia', 3], ['pendencias', 3.5], ['sem categoria', 4], ['sem mes', 4], ['provisorio', 3.5], ['provisorios', 3.5], ['falta classificar', 4.5], ['nao classificado', 4], ['categoria automatica', 4], ['falta apurar', 4]],
        apuPend, { nao: ['tendencia', 'relatoriofotografico', 'preobra', 'checklist', 'rateio'] }),
      IA('apu_maiores', 'maiores lançamentos', [['pesou mais', 4.5], ['mais pesou', 4.5], ['mais caro', 3.5], ['maiores lancamentos', 5], ['maior lancamento', 5], ['maiores gastos', 4.5], ['maiores custos', 4.5], ['lancamentos mes', 3.5]], apuMaiores),
      { id: 'apu_geral', titulo: 'apuração de todas as obras', forte: true,
        exp: [['apuracao todas obras', 5], ['quais obras falta apurar', 5], ['qual obra falta apurar', 5], ['obras apuradas', 4.5], ['situacao apuracao', 4], ['apuracoes', 3], ['obra mais pendencia', 4.5]],
        responder: (q, P) => apuGeral(q, P) }
    ]
  });

  /* ===================== RATEIO BACKOFFICE ===================== */
  const RT = { meses: {}, em: 0 };
  async function dirRateio() { return D.pasta('rateio'); }
  async function listaMeses(dir) { const md = await dir.getDirectoryHandle('meses'); return (await D.itens(md, e => e.kind === 'file' && /^\d{4}-\d{2}\.json$/.test(e.name))).map(e => e.name.slice(0, 7)).sort(); }
  async function lerMes(dir, k) { const md = await dir.getDirectoryHandle('meses'); return D.json(md, k + '.json'); }
  /* mês padrão = o primeiro mês em aberto (a tela abre nele) */
  async function mesDaPergunta(dir, q) {
    const ks = await listaMeses(dir); if (q.mes && ks.indexOf(q.mes) >= 0) return { k: q.mes, ks };
    if (q.mes) return { k: '', ks, pedido: q.mes };
    for (const k of ks) { const m = await lerMes(dir, k); if (m && m.situacao !== 'fechado') return { k, ks, m }; }
    return { k: ks[ks.length - 1], ks };
  }
  const nomeObraRateio = n => String(n || '').replace(/\s*-\s*(RATEIO \d+|PROJETOS?|AT|SSMA|QAT)\s*$/i, '').trim();
  const situ = m => m.situacao === 'fechado' ? 'fechado' + (m.fechadoEm ? ' em ' + U.fmtD(m.fechadoEm) : '') : 'em aberto (valores da última vez que a tela recalculou)';
  const fonteRat = k => 'Rateio Backoffice › meses › ' + k + '.json · mesmas contas da tela (quadro do mês)';
  /* centro pelo código ("3037", "3467 de CP", "URBACP3089"), pela classificação (QAT, SSMA, Projetos) ou pelo responsável */
  function centrosDoTexto(m, t) {
    const C = m.centros || [];
    const cod = /\b(urba|ub0\d)?([a-z]{2})?\s?(\d{4})\b/.exec(t);
    if (cod) { const reg = /\b(bh|cp|rp|ba|rj)\b/.exec(t), num = cod[3]; const l = C.filter(c => c.centro.slice(-4) === num && (!reg || c.centro.toLowerCase().indexOf(reg[1]) >= 0)); if (l.length) return { l, rot: 'centro(s) ' + num + (reg ? ' de ' + reg[1].toUpperCase() : '') }; }
    const cl = /\bqat\b|\bat\b|qualidade|assistencia/.test(t) ? /^Q?AT\b/i : /\bssma\b|seguranca/.test(t) ? /SSMA/i : /\bprojeto|\bcpl\b/.test(t) ? /PROJETO/i : /operacional/.test(t) ? /OPERACIONAL/i : null;
    if (cl) { const l = C.filter(c => cl.test(c.classificacao || '')); if (l.length) return { l, rot: 'classificação ' + (l[0].classificacao || '') }; }
    const r = C.filter(c => c.responsavel && t.indexOf(U.limpo(c.responsavel)) >= 0 && U.limpo(c.responsavel).length >= 4);
    if (r.length) return { l: r, rot: 'responsável ' + r[0].responsavel };
    return null;
  }
  async function ratCentro(q, P) {
    const dir = await dirRateio(); if (!dir) return D.semPasta(P, 'o Rateio Backoffice');
    const x = await mesDaPergunta(dir, q); if (!x.k) return P.ela({ texto: 'Não há rateio de ' + U.nomeComp(x.pedido) + '. Meses que existem: ' + x.ks.map(U.nomeComp).join(', ') + '.', naoGuardar: true });
    const m = x.m || await lerMes(dir, x.k), achou = centrosDoTexto(m, q.t);
    const C = (achou ? achou.l : (m.centros || [])).slice().sort((a, b) => b.custo - a.custo), tot = C.reduce((s, c) => s + (+c.custo || 0), 0);
    return P.ela({ titulo: 'Rateio · ' + (achou ? achou.rot : 'centros de custo') + ' · ' + U.nomeComp(x.k), fonte: fonteRat(x.k), avaliar: { pergunta: q.texto, titulo: 'rateio: centros' },
      texto: 'Mês ' + situ(m) + '. Custo vem de: ' + (m.custoDe || '—') + '.\n' + U.lista(C, achou ? 10 : 8, c => c.centro + ' · ' + (c.denominacao || '') + (c.responsavel ? ' (' + c.responsavel + ')' : '') + ': ' + U.reais(c.custo) + ' · ' + (c.classificacao || '')) +
        '\nTotal ' + (achou ? 'destes' : 'dos ' + C.length + ' centros') + ': ' + U.reais(tot) + '.',
      bts: [['Abrir o Rateio', () => P.abrir('rateio'), !aqui('/modulos/rateio/')]].filter(b => b[2]).concat([['Quais obras entram no rateio?', () => P.enviar('quais obras entram no rateio de ' + U.nomeComp(x.k))]]) });
  }
  async function ratObras(q, P) {
    const dir = await dirRateio(); if (!dir) return D.semPasta(P, 'o Rateio Backoffice');
    const x = await mesDaPergunta(dir, q); if (!x.k) return P.ela({ texto: 'Não há rateio de ' + U.nomeComp(x.pedido) + '.', naoGuardar: true });
    const m = x.m || await lerMes(dir, x.k), op = m.operacional || {}, ob = op.obras || [];
    const entra = ob.filter(o => o.entra), fora = ob.filter(o => !o.entra), lot = entra.reduce((s, o) => s + (+o.lotes || 0), 0);
    return P.ela({ titulo: 'Rateio · obras do Operacional · ' + U.nomeComp(x.k), fonte: fonteRat(x.k) + ' e plano do ano', avaliar: { pergunta: q.texto, titulo: 'rateio: obras' },
      texto: 'Mês ' + situ(m) + '.\nEntram (' + entra.length + ', ' + U.nf(lot, 0) + ' lotes):\n' + U.lista(entra, 12, o => nomeObraRateio(o.nome) + ': ' + U.nf(o.lotes, 0) + ' lotes (' + U.nf(lot ? o.lotes / lot * 100 : 0, 1) + '%)') +
        (fora.length ? '\nFicam fora: ' + fora.map(o => nomeObraRateio(o.nome)).join(', ') + '.' : '') + '\nO percentual de cada obra é lotes da obra ÷ lotes das obras que entram. Incluir ou tirar obra é na tela (Planejamento do ano).',
      bts: [['Qual o total a ratear?', () => P.enviar('qual o total a ratear em ' + U.nomeComp(x.k))]] });
  }
  async function ratResumo(q, P) {
    const dir = await dirRateio(); if (!dir) return D.semPasta(P, 'o Rateio Backoffice');
    const x = await mesDaPergunta(dir, q); if (!x.k) return P.ela({ texto: 'Não há rateio de ' + U.nomeComp(x.pedido) + '.', naoGuardar: true });
    const m = x.m || await lerMes(dir, x.k), r = m.resumo || {}, op = m.operacional || {}, lim = +m.limiteImob || 110000;
    const meta = r.meta ? (r.rateio / r.meta - 1) * 100 : null;
    return P.ela({ titulo: 'Rateio · quadro do mês · ' + U.nomeComp(x.k), fonte: fonteRat(x.k), avaliar: { pergunta: q.texto, titulo: 'rateio: resumo' },
      texto: 'Mês ' + situ(m) + '.\n• Total dos centros: ' + U.reais(r.total) + '\n• Analistas: ' + U.reais(r.analistas) + ' · Imobilizados: ' + U.reais(r.imobilizados) + (r.imobilizados > lim ? ' (acima do limite de ' + U.reais(lim) + ')' : '') +
        '\n• Projetos para lançamento: ' + U.reais(r.projetosLanc) + ' · Obras concluídas: ' + U.reais(r.obrasConcluidas) + '\n• Total a ratear pelos lotes: ' + U.reais(r.rateio) + ' ÷ ' + U.nf(op.unidades, 0) + ' lotes = ' + U.reais(op.rsUnid) + ' por lote' +
        (r.meta ? '\n• Meta: ' + U.reais(r.meta) + (r.metaObs ? ' (' + r.metaObs + ')' : '') + ' → ' + (meta >= 0 ? U.nf(meta, 1) + '% acima' : U.nf(-meta, 1) + '% abaixo') : ''),
      bts: [['Quanto tem nos centros?', () => P.enviar('quanto tem nos centros de custo em ' + U.nomeComp(x.k))]] });
  }
  async function itensRateio() {
    const dir = await dirRateio(); if (!dir) return 'semPasta';
    const x = await mesDaPergunta(dir, {}), m = x.m || await lerMes(dir, x.k), nomes = {};
    (m.percentuais || []).forEach(p => { nomes[nomeObraRateio(p.projeto)] = 1; }); ((m.operacional || {}).obras || []).forEach(o => { nomes[nomeObraRateio(o.nome)] = 1; });
    const obras = await D.obras();
    return Object.keys(nomes).filter(Boolean).map(n => { const it = { chave: n, nome: n, nomes: [n] }; const g = D.ligar({ nomes: [n] }, obras.map(o => ({ nome: o.nome, nomes: o.nomes, o }))); if (g) g.o.nomes.forEach(a => { if (it.nomes.indexOf(a) < 0) it.nomes.push(a); }); return it; }).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }
  async function ratObra(q, P) {
    const dir = await dirRateio(); if (!dir) return D.semPasta(P, 'o Rateio Backoffice');
    const x = await mesDaPergunta(dir, q); if (!x.k) return P.ela({ texto: 'Não há rateio de ' + U.nomeComp(x.pedido) + '.', naoGuardar: true });
    const m = x.m || await lerMes(dir, x.k), n = q.obra.chave, custo = {}; (m.centros || []).forEach(c => custo[c.centro] = +c.custo || 0);
    const ps = (m.percentuais || []).filter(p => nomeObraRateio(p.projeto) === n);
    const porCl = {}; let tot = 0; ps.forEach(p => { const v = (custo[p.centro] || 0) * (+p.porcentual || 0); tot += v; const k = p.classificacao || '—'; porCl[k] = (porCl[k] || 0) + v; });
    const op = ((m.operacional || {}).obras || []).find(o => nomeObraRateio(o.nome) === n);
    return P.ela({ titulo: 'Rateio · ' + n + ' · ' + U.nomeComp(x.k), fonte: fonteRat(x.k) + ' (custo do centro × percentual da obra)', avaliar: { pergunta: q.texto, titulo: 'rateio: obra' },
      texto: 'Mês ' + situ(m) + '.\n' + (op ? (op.entra ? 'Entra no Operacional com ' + U.nf(op.lotes, 0) + ' lotes.' : 'Está FORA do Operacional neste mês.') + '\n' : '') +
        (ps.length ? 'Vai para a obra: ' + U.reais(tot) + '\n' + U.lista(Object.keys(porCl).sort((a, b) => porCl[b] - porCl[a]), 6, k => k + ': ' + U.reais(porCl[k])) : 'A obra não tem percentual em nenhum centro neste mês.') +
        '\nO valor exato por classe sai na nota de débito (tela do Rateio › Operação).', bts: [['Quais obras entram no rateio?', () => P.enviar('quais obras entram no rateio de ' + U.nomeComp(x.k))]] });
  }
  async function ratSituacao(q, P) {
    const dir = await dirRateio(); if (!dir) return D.semPasta(P, 'o Rateio Backoffice');
    const ks = await listaMeses(dir), k = q.mes && ks.indexOf(q.mes) >= 0 ? q.mes : null;
    const nd = await dir.getDirectoryHandle('notas').catch(() => null), notas = nd ? (await D.itens(nd, e => e.kind === 'file')).map(e => e.name) : [];
    const linha = async kk => { const m = await lerMes(dir, kk); const temNota = notas.indexOf(kk + '.json') >= 0, res = notas.indexOf(kk + '-resiquios.json') >= 0; return U.nomeComp(kk) + ': ' + situ(m).replace(/ \(valores.*\)/, '') + ' · nota de débito ' + (temNota ? 'exportada' : 'ainda não exportada') + (res ? ' · resquícios feitos' : ''); };
    const alvo = k ? [k] : ks.slice(-3);
    const l = []; for (const kk of alvo) l.push(await linha(kk));
    return P.ela({ titulo: 'Rateio · situação dos meses', texto: U.lista(l, 6) + '\nPara fechar um mês, a tela exige: pontuais com destino, extração do mês importada e a nota exportada.', fonte: 'Rateio Backoffice › meses e notas', avaliar: { pergunta: q.texto, titulo: 'rateio: situação' },
      bts: [['Abrir o Rateio', () => P.abrir('rateio'), true]] });
  }
  D.registrar({
    id: 'rateio', nome: 'Rateio Backoffice', destino: 'rateio', oQue: 'o Rateio Backoffice', semItem: 'percentual no rateio',
    naTela: () => aqui('/modulos/rateio/'),
    obrasDaArea: itensRateio,
    intencoes: [
      { id: 'rat_centro', titulo: 'quanto tem nos centros de custo', forte: true,
        exp: [['centrodecusto', 4], ['quanto tem centro', 4.5], ['centros rateio', 4], ['qat', 3], ['ssma', 3], ['3037', 3.5], ['3080', 3], ['3089', 3.5], ['3091', 3.5], ['3098', 3.5], ['3153', 3.5], ['3467', 3.5], ['3465', 3.5], ['3422', 3.5], ['backoffice', 2.5], ['centro', 2]],
        nao: ['obras entram', 'total a ratear'], responder: (q, P) => ratCentro(q, P) },
      { id: 'rat_obras', titulo: 'obras que entram no rateio', forte: true,
        exp: [['obras entram rateio', 5.5], ['quais obras entram', 4.5], ['obras rateio', 4], ['quem entra rateio', 5], ['obras operacional', 4], ['ficam fora rateio', 5], ['lotes rateio', 4]],
        nao: ['por lote', 'valor por lote'], responder: (q, P) => ratObras(q, P) },
      { id: 'rat_resumo', titulo: 'quadro do mês (total a ratear, por lote, meta)', forte: true,
        exp: [['total ratear', 5], ['quanto ratear', 4.5], ['por lote', 4], ['valor por lote', 4.5], ['meta rateio', 4.5], ['imobilizados', 4], ['quadro rateio', 4.5], ['resumo rateio', 4.5], ['rateio mes', 3.5], ['acima da meta', 4]],
        responder: (q, P) => ratResumo(q, P) },
      { id: 'rat_obra', titulo: 'quanto vai para uma obra', precisa: 'obra', perguntaObra: 'Qual obra no rateio?',
        exp: [['rateio', 2], ['quanto vai para', 4], ['quanto cai', 3], ['percentual rateio', 4.5], ['rateio da obra', 4.5], ['quanto recebe rateio', 4.5], ['entra no rateio', 4], ['nd da obra', 4]],
        responder: (q, P) => ratObra(q, P) },
      { id: 'rat_situacao', titulo: 'rateio fechado? nota exportada?', forte: true,
        exp: [['nd rateio', 4], ['nd saiu', 4.5], ['rateio fechado', 5], ['fechou rateio', 5], ['rateio foi fechado', 5.5], ['nd exportada', 4.5], ['nd gerada', 4.5], ['resquicios', 4], ['falta fechar rateio', 5], ['situacao rateio', 4.5]],
        responder: (q, P) => ratSituacao(q, P) }
    ]
  });
})();
