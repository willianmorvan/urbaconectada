/* =====================================================================
   ASSISTENTE — UM SERVIÇO EM TODAS AS OBRAS: ONDE JÁ FOI FEITO E QUANTO CUSTOU (09/12/2026)
   Ex.: "Qual obra tivemos o reservatório bipartido finalizado? Quanto foi para executar civil, hidráulica e parte elétrica?"
   1) ONDE E EM QUE PÉ: último cronograma publicado de cada obra (Banco de dados\Cronograma\<obra>\<data>.json):
      grupo ou atividade com o nome do serviço, % concluído e datas reais (100% = finalizado).
   2) QUANTO: Gerencial de cada obra (Banco de dados\Planejamento e Controle\Gerencial\Gerenciais\Gerencial_<OBRA>.json):
      bloco com o nome do serviço, itens dele com previsto (quantidade × custo unitário) e realizado (soma dos meses até o mês
      de referência do Gerencial), separados por frente (civil, hidráulica, elétrica e automação, fundação, estrutura metálica…).
   A assistente só lê.
   ===================================================================== */
(function () {
  'use strict';
  const D = window.UCAssistenteDados; if (!D) return;
  const U = D.u;
  const norm = s => U.limpo(s);

  /* palavras que não são o nome do serviço */
  const FORA = new Set(('qual quais obra obras tivemos temos teve tem tinha foi foram ja esta estao finalizado finalizada finalizados finalizadas finalizou finalizamos concluido concluida concluidos concluidas concluiu ' +
    'terminado terminada terminou pronto pronta feito feita executado executada executar execucao executamos fizemos fez fazer onde algum alguma alguma nenhuma ' +
    'pergunto pergunta saber quero queria preciso gostaria quanto quantos custou custo custos gasto gastos gastou gastamos valor valores deu sai saiu ficou para pra pro com de da do das dos ' +
    'e o a os as um uma no na nos nas em parte partes servico servicos item itens previsto realizado orcado orcamento gerencial cronograma me mostre mostra ver diga fala ' +
    'civil civis hidraulica hidraulico hidraulicas eletrica eletrico eletricas sobre total').split(' '));
  /* frentes (para separar o custo) */
  const FRENTES = [
    ['Gerador (energia provisória)', /\bGERADOR/, ['gerador']],
    ['Elétrica e automação', /\b(ELETR|AUTOMA|POSTE|PADRAO DE ENTRADA|SPDA|PAINE|QUADRO|ILUMIN)/, ['eletrica', 'eletrico', 'eletricas', 'automacao', 'spda']],
    ['Civil', /\b(CIVI|ALVENAR|MURO|PORTAO|INTERTRAV|PAVIMENT|CALCAD|PINTURA|CERCA|ALAMBRAD|SALA|CAIXA|PISO|CONCRETO MAGRO)/, ['civil', 'civis']],
    ['Hidráulica', /\b(HIDRAUL|TUBUL|ADUTOR|REGISTRO|VALVUL|BARRILETE)/, ['hidraulica', 'hidraulico', 'hidraulicas']],
    ['Fundação', /\b(FUNDA|SAPATA|ESTACA|BASE)/, ['fundacao']],
    ['Estrutura metálica', /\b(METALIC|ESTRUTURA MET)/, ['estrutura', 'metalica', 'metalico']],
    ['Inspeção e laudos', /\b(INSPE|LAUDO|ENSAIO|TESTE)/, []]
  ];
  const frenteDe = nome => { const n = U.semAcento(nome).toUpperCase(); const f = FRENTES.find(x => x[1].test(n)); return f ? f[0] : 'Outros'; };
  /* palavras dos nomes das obras (para "quanto custou o reservatório da Esmeraldas" não procurar "esmeraldas" no serviço) */
  const DE_OBRA = new Set();
  D.obras().then(l => l.forEach(o => o.nomes.forEach(n => norm(n).split(' ').forEach(w => { if (w.length >= 3) DE_OBRA.add(w); })))).catch(() => { });
  const servico = t => U.uteis(t).filter(w => w.length >= 4 && !FORA.has(w) && !DE_OBRA.has(w) && !/^\d+$/.test(w) && !U.MESES_TELA.map(norm).includes(w));
  const pedidas = t => FRENTES.filter(f => f[2].some(w => (' ' + t + ' ').indexOf(' ' + w + ' ') >= 0)).map(f => f[0]);
  const bateNome = (nome, pal) => { const ws = norm(nome).split(' '); return pal.every(p => ws.some(w => U.parece(w, p) > 0)); };

  /* ---------- cronogramas (último publicado de cada obra) ---------- */
  async function cronogramas() {
    const dir = await D.pasta('cronograma'); if (!dir) return null;
    const pastas = await D.itens(dir, e => e.kind === 'directory' && !/^[_.~$]/.test(e.name) && !/^EAP/i.test(e.name));
    const l = [];
    for (const p of pastas) {
      const datas = (await D.itens(p, f => f.kind === 'file' && /^\d{4}-\d{2}-\d{2}\.json$/i.test(f.name))).map(f => f.name.slice(0, 10)).sort();
      if (!datas.length) continue;
      const data = datas[datas.length - 1], f = await (await p.getFileHandle(data + '.json')).getFile();
      const chave = 'planejamento:' + dir.name + '/' + p.name + '/' + data;          // mesma chave da tela Planejamento
      try { const txt = window.UC && UC.lerComCache ? await UC.lerComCache(chave, f, a => D.texto(a)) : await D.texto(f); l.push({ obra: p.name.replace(/\s*[-–_]\s*\d{8}\s*$/, '').trim(), pasta: p.name, data, d: JSON.parse(txt) }); } catch (e) { }
    }
    // cópia com data no nome ("Parque Vista da Serra - 20261117"): fica a de status mais recente
    const m = {}; l.forEach(x => { const k = norm(x.obra); if (!m[k] || (x.d.dataStatus || '') > (m[k].d.dataStatus || '')) m[k] = x; });
    return Object.keys(m).map(k => m[k]);
  }
  function noCronograma(c, pal) {
    const T = (c.d.tarefas || []).filter(t => t.ativa !== false), por = {}; T.forEach(t => por[t.id] = t);
    const achou = T.filter(t => bateNome(t.nome, pal));
    if (!achou.length) return null;
    // prefere o grupo da EXECUÇÃO com o nome mais parecido (não o do projeto, da contratação ou da aprovação)
    const alvo = pal.join(' ');
    const nota = t => { const n = norm(t.nome); let v = 0; if (n === alvo) v += 10; if (n.indexOf(alvo) === 0) v += 4; if (t.resumo) v += 3;
      if (ADM.test(n) || /\b(projeto|projetos|contratacao|contratar|cotacao|aprovacao|protocolo|licenca|orcamento|chamado|analise|negociacao|solicitacao)\b/.test(n)) v -= 6;
      if (t.resumo) { const f = T.filter(x => x.pai === t.id); if (f.length && f.filter(x => ADM.test(norm(x.nome))).length / f.length > 0.5) v -= 6; }   // grupo só de contratação/projeto
      return v - n.split(' ').length * 0.2 - t.nivel * 0.1; };
    const g = achou.slice().sort((a, b) => nota(b) - nota(a))[0];
    const filhos = g.resumo ? T.filter(t => t.pai === g.id) : [];
    return { g, filhos, status: c.d.dataStatus, fim: g.terminoReal || (g.pct >= 100 ? g.termino : '') };
  }
  /* ---------- gerenciais ---------- */
  async function gerenciais() {
    const dir = await D.pasta('gerenciais'); if (!dir) return null;
    const arqs = await D.itens(dir, e => e.kind === 'file' && /^Gerencial_.+\.json$/i.test(e.name) && !/-[A-Z]{3}-[A-Z]{2}-\d+\.json$/.test(e.name));
    const l = [];
    for (const a of arqs) { try { const j = JSON.parse(await D.texto(await a.getFile())); l.push({ arquivo: a.name, obra: j.obra || a.name.slice(10, -5).replace(/_/g, ' '), ref: String(j.ref || ''), nos: j.nos || [] }); } catch (e) { } }
    return l;
  }
  function noGerencial(g, pal) {
    const blocos = g.nos.filter(n => n.tipo === 'bloco' && bateNome(n.nome, pal));
    let itens = [];
    if (blocos.length) {
      const ids = new Set(blocos.map(b => b.id)); let cresceu = true;
      while (cresceu) { cresceu = false; g.nos.forEach(n => { if (!ids.has(n.id) && ids.has(n.pai)) { ids.add(n.id); cresceu = true; } }); }
      itens = g.nos.filter(n => n.tipo === 'item' && ids.has(n.id));
    } else itens = g.nos.filter(n => n.tipo === 'item' && bateNome(n.nome, pal));
    if (!itens.length) return null;
    const ref = /^\d{4}-\d{2}$/.test(g.ref) ? g.ref : g.ref.length === 6 ? g.ref.slice(0, 4) + '-' + g.ref.slice(4) : '';
    const linhas = itens.map(n => {
      const prev = (+n.prevQ || 0) * (+n.prevCU || 0);
      const real = Object.keys(n.mes || {}).filter(m => !ref || m <= ref).reduce((s, m) => s + (+(n.mes[m] || {}).v || 0), 0);
      return { nome: n.nome.trim(), forn: n.forn || '', prev, real, frente: frenteDe(n.nome) };
    }).filter(x => x.prev || x.real);
    const fr = {}; linhas.forEach(x => { const f = fr[x.frente] = fr[x.frente] || { prev: 0, real: 0, itens: [] }; f.prev += x.prev; f.real += x.real; f.itens.push(x); });
    return { bloco: blocos[0] ? blocos[0].nome.trim() : '', ref, fr, linhas };
  }
  const ADM = /\b(projeto|projetos|contratacao|contratar|cotacao|aprovacao|protocolo|licenca|orcamento|chamado|analise|negociacao|solicitacao|propostas?)\b/;
  const mesRef = r => r ? U.nomeComp(r) : 'a última referência';

  /* ---------- boletins de medição (Contratos e Medições): o que foi MEDIDO e pago por contrato ----------
     Serve para as obras que não têm cronograma nem Gerencial na ferramenta (ex.: Buona Vita, em Itu). */
  async function boletins() {
    const dir = await D.pasta('contratosMedicoes'); if (!dir) return null;
    const l = await D.json(dir, 'medicao_boletim.json', 'assistente:medicao_boletim');
    return Array.isArray(l) ? l : (l && l.registros) || null;
  }
  const limpaForn = s => { s = String(s || ''); if (/DATA IN|CONTRATANTE|M[EÊ]S\/ANO/i.test(s)) return ''; return s.split(/\s[|/]\s|\s\/\s?\d/)[0].trim(); };
  async function noBM(lista, pal) {
    const casa = (x, p) => bateNome((x.objeto || '') + ' ' + String(x.arquivo || '').replace(/[\\/_.-]/g, ' '), p);
    let usou = pal, achou = lista.filter(x => !x.duplicado_de && casa(x, pal));
    if (!achou.length && pal.length > 1) { usou = [pal[0]]; achou = lista.filter(x => !x.duplicado_de && casa(x, usou)); }   // "bipartido" não aparece no BM: tenta só "reservatório"
    if (!achou.length) return null;
    const obras = await D.obras(), nomeDe = s => { const o = obras.find(o => o.nomes.some(n => norm(n) === norm(s))); return o ? o.nome : s; };
    const lofDe = x => String(x.lof || '').split(/[\s/]+/)[0] || norm(limpaForn(x.contratada)) || norm(x.objeto).slice(0, 30);
    // contrato com BM em PDF: a planilha Excel é cópia dos mesmos BMs (às vezes com número/valor trocado) e fica de fora
    const temPdf = new Set(achou.filter(x => x.formato === 'pdf').map(lofDe));
    achou = achou.filter(x => x.formato === 'pdf' || !temPdf.has(lofDe(x)));
    // o mesmo BM (mesmo contrato e valor) guardado também na pasta de outra obra: fica na obra onde o contrato tem mais BMs
    const conta = {}; achou.forEach(x => { const k = lofDe(x); conta[k] = conta[k] || {}; conta[k][x.obra_sigla] = (conta[k][x.obra_sigla] || 0) + 1; });
    const obraDo = k => Object.keys(conta[k]).sort((a, b) => conta[k][b] - conta[k][a])[0];
    achou.sort((a, b) => (a.obra_sigla === obraDo(lofDe(a)) ? 0 : 1) - (b.obra_sigla === obraDo(lofDe(b)) ? 0 : 1));
    const visto = new Set(), por = {};
    achou.forEach(x => {
      const lof = lofDe(x), sig = x.obra_sigla;
      const kv = lof + '|' + Math.round(+x.bruto || 0), k = kv + '|' + (x.medicao || '');
      if (visto.has(k) || (sig !== obraDo(lof) && visto.has(kv))) return;   // o mesmo BM repetido conta uma vez só
      visto.add(k); visto.add(kv);
      const ob = por[sig] = por[sig] || { nome: nomeDe(sig), contratos: {} };
      const c = ob.contratos[lof] = ob.contratos[lof] || { forn: '', objeto: '', valor: 0, bms: [] };
      c.forn = c.forn || limpaForn(x.contratada); c.objeto = c.objeto || String(x.objeto || '').replace(/\s+/g, ' ').trim().replace(/^[0-9a-z\/]+(?=[A-ZÀ-Ú])/, ''); c.valor = Math.max(c.valor, +x.valor_contrato || 0);
      c.bms.push({ n: x.medicao, mes: String(x.mes_ref || x.pasta_mes || '').slice(0, 7), bruto: +x.bruto || 0 });
    });
    Object.keys(por).forEach(s => Object.keys(por[s].contratos).forEach(k => { const c = por[s].contratos[k]; c.total = c.bms.reduce((a, b) => a + b.bruto, 0); c.frente = frenteDe(c.objeto); c.ult = c.bms.map(b => b.mes).sort().pop(); }));
    // as palavras do serviço como estão escritas no BM (com acento): "reservatorio" → "reservatório"
    const ws = String(achou[0].objeto || '').toLowerCase().split(/[^a-zà-ú0-9]+/);
    const usouTxt = usou.map(u => ws.find(w => norm(w) === u) || u).join(' ');
    return { por, usou, usouTxt, relaxou: usou !== pal };
  }

  async function responder(q, P) {
    const pal = servico(q.t), quer = pedidas(q.t);
    const umaObra = (await D.acharObra(q.t, q.texto)).certo;      // "quanto custou a pavimentação da Floratta": só essa obra
    let nomeServ = pal.join(' ');
    await P.ela({ texto: 'Procurando “' + nomeServ + '” nos cronogramas, nos Gerenciais e nos boletins de medição de todas as obras…', naoGuardar: true });
    const [cs, gs, bl] = await Promise.all([cronogramas(), gerenciais(), boletins()]);
    if (!cs && !gs && !bl) return D.semPasta(P, 'os cronogramas, os Gerenciais e os boletins de medição');
    const bm = bl ? await noBM(bl, pal) : null;
    const obras = {};
    const chave = n => { const k = norm(n).replace(/\b(smart urba|urba|residencial|loteamento)\b/g, '').trim(); return k; };
    const ligar = n => { const k = chave(n); const ja = Object.keys(obras).find(x => x === k || (x.length >= 5 && k.length >= 5 && (x.indexOf(k) >= 0 || k.indexOf(x) >= 0))); return ja || k; };
    (cs || []).forEach(c => { const r = noCronograma(c, pal); if (r) { const k = ligar(c.obra); obras[k] = Object.assign(obras[k] || { nome: c.obra }, { cron: r, nome: c.obra }); } });
    (gs || []).forEach(g => { const r = noGerencial(g, pal); if (r) { const k = ligar(g.obra); obras[k] = Object.assign(obras[k] || { nome: g.obra.replace(/\w\S*/g, w => w.charAt(0) + w.slice(1).toLowerCase()) }, { ger: r }); } });
    if (bm) Object.keys(bm.por).forEach(s => { const b = bm.por[s], k = ligar(b.nome); obras[k] = Object.assign(obras[k] || { nome: b.nome }, { bm: b }); });
    let lista = Object.keys(obras).map(k => obras[k]);
    let aviso = '';
    if (umaObra) { const so = lista.filter(o => D.ligar(umaObra.obra, [{ nome: o.nome, nomes: [o.nome] }])); if (so.length) lista = so; else aviso = 'Na ' + umaObra.obra.nome + ' não achei esse serviço no cronograma, no Gerencial nem nos boletins de medição. Nas outras obras:\n'; }
    const ex = lista.map(o => (o.cron && o.cron.g.nome) || (o.ger && o.ger.bloco)).filter(Boolean)[0];
    if (ex) nomeServ = ex.trim().replace(/[.;:,]+$/, '').toLowerCase();       // nome como está no cronograma/Gerencial (com acento)
    if (!lista.length) {
      P.naoSei(q.texto, 'serviço "' + nomeServ + '" não achado em cronograma, Gerencial nem boletim');
      return P.ela({ titulo: 'Serviço “' + nomeServ + '”', texto: 'Não achei “' + nomeServ + '” em nenhum cronograma publicado, Gerencial ou boletim de medição. Tente com o nome que aparece no cronograma ou no Gerencial (ex.: “reservatório metálico”, “pavimentação”).', naoGuardar: true });
    }
    const fin = lista.filter(o => o.cron && o.cron.g.pct >= 100);
    /* ----- abertura em linguagem de gente: a resposta primeiro, a referência de custo depois, o detalhe por último ----- */
    const totBM = o => o.bm ? Object.keys(o.bm.contratos).reduce((a, k) => a + o.bm.contratos[k].total, 0) : 0;
    const maisBM = lista.filter(o => o.bm).sort((a, b) => totBM(b) - totBM(a))[0];
    const curto = v => U.reaisCurto(v);
    const junta = l => l.length < 2 ? (l[0] || '') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1];   // a, b e c
    const primeiraPal = norm(nomeServ).split(' ')[0];
    // "Execução da Fundação/Base do Reservatório" → "fundação/base"; "Execução da Hidráulica, Elétrica, Automação, SPDA do Reservatório" → "hidráulica/elétrica/automação/spda"
    const etapa = n => {
      let w = n.trim().replace(/^(fabrica\S* e )?execu\S* d[aeo]s? /i, '').replace(/^(servi\S*|instala\S*) d[aeo]s? /i, '').split(/\s+/);
      const i = w.findIndex((x, k) => k > 0 && norm(x) === primeiraPal); if (i > 0) w = w.slice(0, i);
      while (w.length > 1 && /^(d[aeo]s?|e)$/i.test(w[w.length - 1])) w.pop();
      return w.join(' ').replace(/\s+e pintura$/i, '').replace(/,\s*/g, '/').toLowerCase(); };
    const usouTxt = bm ? bm.usouTxt : '';
    if (!ex && usouTxt) nomeServ = usouTxt;
    const comCron = lista.filter(o => o.cron).sort((a, b) => b.cron.g.pct - a.cron.g.pct);
    const p = [];
    if (fin.length) p.push('Sim, o ' + nomeServ + ' já terminou ' + junta(fin.map(o => 'na ' + o.nome + (o.cron.fim ? ' (' + U.fmtD(o.cron.fim) + ')' : ''))) + '.');
    else if (comCron.length === 1) {
      const o = comCron[0], c = o.cron, ok = c.filhos.filter(t => t.pct >= 100).map(t => etapa(t.nome)), falta = c.filhos.filter(t => t.pct < 100);
      p.push('Nenhuma obra terminou ainda o ' + nomeServ + '. A única que tem esse serviço no cronograma é a ' + o.nome + ', e ele está em ' + U.pct(c.g.pct) +
        (ok.length ? ': ' + junta(ok) + (ok.length > 1 ? ' já foram feitas' : ' já foi feita') : '') +
        (falta.length ? '; ' + junta(falta.map(t => etapa(t.nome))) + (falta.length > 1 ? ' estão previstas' : ' está prevista') + ' até ' + U.fmtD(c.g.termino) : '') + '.');
    } else if (comCron.length) p.push('Nenhuma obra terminou ainda o ' + nomeServ + '. A mais adiantada é a ' + comCron[0].nome + ', com ' + U.pct(comCron[0].cron.g.pct) + ' (previsão de término ' + U.fmtD(comCron[0].cron.g.termino) + ').');
    else p.push('Não tenho cronograma publicado com “' + nomeServ + '” para dizer se terminou, mas tenho o que já foi medido.');
    if (maisBM && (bm.relaxou || !maisBM.cron)) {
      const fr = {}; Object.keys(maisBM.bm.contratos).forEach(k => { const c = maisBM.bm.contratos[k]; fr[c.frente] = (fr[c.frente] || 0) + c.total; });
      const ob = (await D.obras()).find(x => norm(x.nome) === norm(maisBM.nome)), cid = ob && ob.municipio ? ' (' + ob.municipio + ')' : '';
      if (lista.length === 1) p.push('Na ' + maisBM.nome + cid + ', os boletins de medição do ' + usouTxt + ' já somam ' + curto(totBM(maisBM)) + ': ' + junta(Object.keys(fr).sort((a, b) => fr[b] - fr[a]).map(f => f.toLowerCase() + ' ' + curto(fr[f]))) + '.');
      else p.push((bm.relaxou ? 'Nos boletins de medição não aparece “' + pal.slice(1).join(' ') + '”. Como referência de custo, a obra que mais executou ' + usouTxt : 'Como referência de custo, a obra que mais executou ' + nomeServ) +
        ' é a ' + maisBM.nome + cid + ': já foram medidos ' + curto(totBM(maisBM)) + ', sendo ' + junta(Object.keys(fr).sort((a, b) => fr[b] - fr[a]).map(f => f.toLowerCase() + ' ' + curto(fr[f]))) + '.');
      const semF = quer.filter(f => !fr[f]);
      if (semF.length) p.push('Não achei ' + semF.map(f => f.toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' nem $1') + ' nos boletins desse ' + usouTxt + ': pode estar dentro de outro contrato (adutora, casa de bombas) ou ainda não ter sido medida.');
    }
    const gc = comCron.find(o => o.ger);
    if (gc && quer.length) {
      const G = gc.ger, partes = quer.filter(f => G.fr[f]).map(f => f.toLowerCase() + ' ' + curto(G.fr[f].prev) + (G.fr[f].real ? ' (' + curto(G.fr[f].real) + ' já executado)' : ''));
      if (partes.length) p.push('Na ' + gc.nome + ', o Gerencial prevê ' + junta(partes) + (quer.every(f => !G.fr[f] || !G.fr[f].real) ? '; nada disso foi executado ainda' : '') + '.');
    }
    let txt = aviso + p.join('\n\n') + '\n\nDETALHE POR OBRA';
    lista.sort((a, b) => (((b.cron && b.cron.g.pct) || 0) - ((a.cron && a.cron.g.pct) || 0)) || (totBM(b) - totBM(a)));
    lista.forEach(o => {
      txt += '\n\n' + o.nome.toUpperCase();
      if (o.cron || !o.bm) {
      if (o.cron) {
        const c = o.cron, feitas = c.filhos.filter(t => t.pct >= 100), faltam = c.filhos.filter(t => t.pct < 100);
        txt += '\nCronograma (status ' + U.fmtD(c.status) + '): “' + c.g.nome.trim() + '” ' + U.pct(c.g.pct) + (c.g.pct >= 100 ? ', finalizado' + (c.fim ? ' em ' + U.fmtD(c.fim) : '') : ', previsto para ' + U.fmtD(c.g.termino)) + '.' +
          (feitas.length ? '\n• Concluído: ' + feitas.map(t => t.nome.trim() + (t.terminoReal ? ' (' + U.fmtD(t.terminoReal) + ')' : '')).join('; ') : '') +
          (faltam.length ? '\n• Falta: ' + faltam.map(t => t.nome.trim() + ' (' + U.pct(t.pct) + ', previsto ' + U.fmtD(t.termino) + ')').join('; ') : '');
      } else txt += '\nCronograma: não achei o serviço no cronograma publicado.';
      if (o.ger) {
        const G = o.ger, ordem = (quer.length ? quer : []).concat(Object.keys(G.fr).filter(f => quer.indexOf(f) < 0));
        let tp = 0, tr = 0; Object.keys(G.fr).forEach(f => { tp += G.fr[f].prev; tr += G.fr[f].real; });
        txt += '\nGerencial (realizado até ' + mesRef(G.ref) + (G.bloco ? ', bloco “' + G.bloco + '”' : '') + '): previsto ' + U.reais(tp) + ' · realizado ' + U.reais(tr) + '.';
        ordem.forEach(f => {
          const x = G.fr[f];
          if (!x) { if (quer.indexOf(f) >= 0) txt += '\n• ' + f + ': sem item no Gerencial deste serviço.'; return; }
          txt += '\n• ' + f + ': previsto ' + U.reais(x.prev) + ' · realizado ' + U.reais(x.real) + (x.real ? '' : ' (ainda não executado)') +
            (quer.indexOf(f) >= 0 || x.itens.length <= 2 ? '\n   ' + x.itens.map(i => i.nome + (i.forn ? ' [' + i.forn + ']' : '') + ': ' + U.reais(i.prev) + ' / ' + U.reais(i.real)).join('\n   ') : '');
        });
      } else txt += '\nGerencial: não achei o serviço no Gerencial desta obra.';
      }
      if (o.bm) {
        const cs = Object.keys(o.bm.contratos).map(k => o.bm.contratos[k]).sort((a, b) => b.total - a.total);
        txt += '\nBoletins de medição (valor bruto medido, até ' + U.nomeComp(cs.map(c => c.ult).sort().pop()) + '): ' + U.reais(totBM(o)) + '.';
        cs.forEach(c => {
          txt += '\n• ' + c.frente + ': ' + (c.objeto || 'contrato') + (c.forn ? ' [' + c.forn + ']' : '') + ': ' + U.reais(c.total) + ' em ' + c.bms.length + ' BM' + (c.bms.length > 1 ? 's' : '') +
            (c.valor ? ' de ' + U.reais(c.valor) + ' do contrato (' + U.pct(c.total / c.valor * 100) + ' medido)' : '');
        });
      }
    });
    if (quer.length && !fin.length && !lista.some(o => o.bm)) txt += '\n\nComo nenhuma obra finalizou, o custo de ' + quer.join(', ').toLowerCase() + ' que existe é o PREVISTO no Gerencial (o realizado só aparece quando a frente é executada).';
    return P.ela({ titulo: 'Serviço “' + nomeServ + '” nas obras', texto: txt,
      fonte: 'Último cronograma publicado de cada obra (% e datas reais) e Gerenciais (Banco de dados › Planejamento e Controle › Gerencial › Gerenciais: previsto = quantidade × custo unitário; realizado = soma dos meses até a referência) e boletins de medição (Contratos e Medições: valor bruto de cada BM, sem repetir o mesmo BM em PDF e Excel)',
      avaliar: { pergunta: q.texto, titulo: 'serviço nas obras' },
      bts: [['Abrir o Gerencial', () => P.abrir('gerencial'), true], ['Abrir Contratos e Medições', () => P.abrir('contratos')], ['Abrir o Planejamento', () => P.abrir('planejamento')]] });
  }

  D.registrar({
    id: 'servico', nome: 'Serviço nas obras (cronograma + Gerencial)', destino: 'gerencial', oQue: 'os cronogramas e os Gerenciais',
    intencoes: [
      { id: 'serv_obras', titulo: 'onde um serviço foi feito e quanto custou', forte: true,
        aceita: t => servico(t).length > 0 && servico(t).length <= 4,
        exp: [['qual obra tivemos', 4], ['qual obra teve', 4], ['quais obras tiveram', 4], ['em qual obra', 3], ['qual obra ja', 3], ['quanto foi para executar', 5], ['quanto custou', 4], ['quanto custa executar', 4.5],
          ['custo para executar', 4.5], ['custo de execucao', 4.5], ['quanto gastamos com', 4.5], ['quanto gastou com', 4], ['finalizado', 2.5], ['finalizada', 2.5], ['ja executado', 3], ['ja fizemos', 3.5],
          ['quanto foi civil', 4], ['quanto foi hidraulica', 4], ['quanto foi eletrica', 4], ['parte eletrica', 3], ['parte civil', 3], ['parte hidraulica', 3]],
        nao: ['relatoriofotografico', 'rateio', 'centrodecusto', 'licenca', 'licencas', 'apuracao', 'apurado', 'portfolio', 'dashboard', 'checklist'],
        responder: (q, P) => responder(q, P) }
    ]
  });
})();
