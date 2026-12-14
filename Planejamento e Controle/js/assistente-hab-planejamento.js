/* =====================================================================
   ASSISTENTE — HABILIDADES DE PLANEJAMENTO (09/12/2026)
   1) CRONOGRAMA: lê Banco de dados\Cronograma\<obra>\<AAAA-MM-DD>.json (o mesmo da tela Planejamento) e responde com as
      MESMAS regras da tela (planejamento.js): término de obra, entrega (TVO / Habite-se), farol (previsto − linha de base),
      defasagem, atrasos, atualização pendente, caminho crítico, próximas atividades, aprovações, % do projeto, uma atividade.
      O texto do cronograma fica guardado no navegador com a MESMA chave da tela ("planejamento:<pasta>/<obra>/<data>").
   2) BASE DO DASHBOARD: resultado da última atualização (Banco de dados\Planejamento e Controle\Base do Dashboard\estado.json),
      portfólio (a conta da própria tela: calcularPortfolio, quando a assistente está nela; fora dela, o último resumo guardado)
      e "atualize a base" (só depois do clique em "Atualizar agora"; abre a tela e roda o botão "Atualizar base" dela).
   ===================================================================== */
(function () {
  'use strict';
  const D = window.UCAssistenteDados; if (!D) return;
  const U = D.u, esc = U.esc;
  const norm = s => U.semAcento(s).toUpperCase().replace(/\s+/g, ' ').trim();
  const aqui = parte => decodeURIComponent(location.pathname).indexOf(parte) >= 0;

  /* ===================== CRONOGRAMA ===================== */
  const PADRAO = { farol: { atencao_ate_dias: 30 }, defasagem: { atencao_acima_dias: 31, alerta_acima_dias: 45 },
    grupo_aprovacoes: { nome_padrao: 'Aprovações · TVO e Habite-se', nomes_aceitos: ['Aprovações · TVO e Habite-se', 'Aprovações TVO e Habite-se', 'TVO e Habite-se', 'TVOs e Habite-se', 'TVO & Habite-se', 'TVO'], aceitar_nomes_comecando_com: ['TVO', 'Aprovações TVO'] },
    ocultar_obras: { comecando_com: ['EAP'], nomes: [], juntar_copias_com_data: true } };
  const C = { dir: null, lista: null, cfg: PADRAO, lidos: {} };
  async function obrasCron() {
    const dir = await D.pasta('cronograma'); if (!dir) return 'semPasta';
    if (C.lista && C.dir === dir && Date.now() - C.em < 5 * 60000) return C.lista;
    const p = (await D.json(dir, '_padrao_planejamento.json')) || {};
    C.cfg = { farol: Object.assign({}, PADRAO.farol, p.farol || {}), defasagem: Object.assign({}, PADRAO.defasagem, p.defasagem || {}),
      grupo_aprovacoes: Object.assign({}, PADRAO.grupo_aprovacoes, p.grupo_aprovacoes || {}), ocultar_obras: Object.assign({}, PADRAO.ocultar_obras, p.ocultar_obras || {}) };
    const pastas = await D.itens(dir, e => e.kind === 'directory' && !/^[_.~$]/.test(e.name));
    let l = (await Promise.all(pastas.map(async p2 => {
      const datas = (await D.itens(p2, f => f.kind === 'file' && /^\d{4}-\d{2}-\d{2}\.json$/i.test(f.name))).map(f => f.name.slice(0, 10)).sort().reverse();
      return datas.length ? { chave: p2.name, pasta: p2, nome: p2.name, datas } : null;
    }))).filter(Boolean);
    // mesmas regras da tela (filtrarObras): tira "EAP…" e junta as cópias com data no nome ("Parque Vista da Serra - 20261117")
    const O = C.cfg.ocultar_obras, ini = (O.comecando_com || []).map(norm), exatos = (O.nomes || []).map(norm);
    l = l.filter(o => !ini.some(i => i && norm(o.nome).indexOf(i) === 0) && exatos.indexOf(norm(o.nome)) < 0);
    if (O.juntar_copias_com_data !== false) {
      const base = o => o.nome.replace(/\s*[-–_]\s*\d{8}\s*$/, '').trim(), g = {};
      l.forEach(o => { (g[norm(base(o))] = g[norm(base(o))] || []).push(o); });
      l = Object.keys(g).map(k => { const a = g[k].sort((x, y) => y.datas[0].localeCompare(x.datas[0])); a[0].nome = base(a[0]); return a[0]; });
    }
    l.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    // nomes da lista única (sigla e apelidos) para achar "SDA", "PQ VIT"…
    const obras = await D.obras();
    l.forEach(o => { o.nomes = [o.nome]; const g2 = obras.find(x => x.nomes.some(n => U.limpo(n) === U.limpo(o.nome))) || obras.find(x => U.limpo(x.nome).indexOf(U.limpo(o.nome)) >= 0 || U.limpo(o.nome).indexOf(U.limpo(x.nome)) >= 0);
      // outra pasta já tem o nome oficial (ex.: "Bernardi" é apelido do Solar das Acácias, que tem pasta própria): esta fica só com o próprio nome
      if (g2 && l.some(x => x !== o && U.limpo(x.nome) === U.limpo(g2.nome))) return;
      if (g2) { o.oficial = g2.nome; g2.nomes.forEach(n => { if (o.nomes.indexOf(n) < 0) o.nomes.push(n); }); } });
    C.dir = dir; C.lista = l; C.em = Date.now();
    return l;
  }
  const canon = s => norm(s).replace(/&/g, ' E ').replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  function ehGrupoAprovacoes(nome) {
    const n = canon(nome), g = C.cfg.grupo_aprovacoes;
    return (g.nomes_aceitos || []).some(x => canon(x) === n) || (g.aceitar_nomes_comecando_com || []).some(x => x && n.indexOf(canon(x)) === 0);
  }
  function acharTarefa(d, rx) { const c = d.ativas.filter(t => rx.test(norm(t.nome)) && t.termino); c.sort((a, b) => a.nivel - b.nivel); return c[0] || null; }
  function preparar(d) {
    d.tarefas = d.tarefas || []; d.projeto = d.projeto || {}; d.colunasTela = d.colunasTela || [];
    d.porId = new Map(d.tarefas.map(t => [t.id, t]));
    d.ativas = d.tarefas.filter(t => t.ativa !== false);
    d.colResp = d.colunasTela.findIndex(c => /^RESPONSAVEL/.test(norm(c.titulo)));
    let term = acharTarefa(d, /^TERMINO (DE |DA )?OBRA$/);
    if (!term) { const c = d.ativas.filter(t => /^TERMINO (DE |DA )?OBRA\b/.test(norm(t.nome)) && t.termino); c.sort((a, b) => b.termino.localeCompare(a.termino)); term = c[0] || null; }
    d.finais = { termino: term, tvo: acharTarefa(d, /ENTREGA.*CLIENTE.*\bTVO\b/), habite: acharTarefa(d, /ENTREGA.*CLIENTE.*HABITE/) };
    const L = d.ativas, i = L.findIndex(t => t.resumo && t.nivel <= 3 && ehGrupoAprovacoes(t.nome));
    if (i >= 0) { const g = L[i], filhos = []; for (let k = i + 1; k < L.length && L[k].nivel > g.nivel; k++) if (L[k].nivel === g.nivel + 1) filhos.push(L[k]); d.aprovacoes = { grupo: g, filhos }; } else d.aprovacoes = null;
    return d;
  }
  async function lerCron(o, data) {
    data = data || o.datas[0];
    const fh = await o.pasta.getFileHandle(data + '.json'), f = await fh.getFile(), k = f.size + '|' + f.lastModified, ch = o.chave + '/' + data;
    if (C.lidos[ch] && C.lidos[ch].k === k) return C.lidos[ch].d;
    const chave = 'planejamento:' + C.dir.name + '/' + o.chave + '/' + data;     // mesma chave da tela Planejamento
    const txt = window.UC && UC.lerComCache ? await UC.lerComCache(chave, f, a => D.texto(a)) : await D.texto(f);
    const d = preparar(JSON.parse(typeof txt === 'string' && txt.charCodeAt(0) === 0xFEFF ? txt.slice(1) : txt));
    C.lidos = {}; C.lidos[ch] = { k, d };            // guarda só o último (cronogramas têm até 1 MB)
    return d;
  }
  const farol = f => f == null ? 'sem linha de base' : f === 0 ? 'no prazo' : f > 0 ? U.dias(f) + ' de atraso' : U.dias(-f) + ' adiantado';
  const corFarol = f => f == null ? '' : f <= 0 ? '(verde)' : f <= (+C.cfg.farol.atencao_ate_dias || 30) ? '(laranja)' : '(vermelho)';
  let statusAtual = '';     // data de status do cronograma que está sendo respondido (para o aviso de data não preenchida)
  const linhaData = (rot, t) => t ? rot + ': ' + U.fmtD(t.termino) + ' · linha de base ' + U.fmtD(t.terminoLB) + ' · ' + farol(U.difDias(t.termino, t.terminoLB)) +
    (t.pct < 100 && statusAtual && t.termino < statusAtual ? ' (atenção: data antes da data de status e ainda não concluída; no Project parece não preenchida)' : '') : rot + ': não encontrado no cronograma';
  function defasagem(ds) {
    const n = U.difDias(U.hoje(), ds); if (n == null) return 'sem data de status';
    const D2 = C.cfg.defasagem, alerta = n > (+D2.alerta_acima_dias || 45) ? ' (alerta)' : n > (+D2.atencao_acima_dias || 31) ? ' (atenção)' : '';
    return n <= 0 ? 'status de hoje' : U.dias(n) + ' de defasagem' + alerta;
  }
  const publicado = d => d.publicadoEm ? U.fmtDH(d.publicadoEm) + (d.nomeAnalista || d.publicadoPor ? ' por ' + (d.nomeAnalista || d.publicadoPor) : '') : 'sem registro';
  const contexto = (d, t) => { const p = d.porId.get(t.pai); return p && p.nivel > 0 ? p.nome.trim() : ''; };
  const atv = (d, t) => t.nome.trim() + (contexto(d, t) ? ' (' + contexto(d, t) + ')' : '');
  const abertas = d => d.ativas.filter(t => !t.resumo);
  const atrasosDe = d => abertas(d).filter(t => t.pct < 100 && t.termino && t.terminoLB && U.difDias(t.termino, t.terminoLB) > 0)
    .sort((a, b) => U.difDias(b.termino, b.terminoLB) - U.difDias(a.termino, a.terminoLB) || (b.critica ? 1 : 0) - (a.critica ? 1 : 0));
  const vencidasDe = d => abertas(d).filter(t => t.pct < 100 && t.termino && t.termino < d.dataStatus).sort((a, b) => a.termino.localeCompare(b.termino));
  const criticoDe = d => abertas(d).filter(t => t.critica && t.pct < 100).sort((a, b) => (a.inicio || '').localeCompare(b.inicio || '') || a.id - b.id);
  const entrega = d => { const t = d.finais.habite || d.finais.tvo; return t ? { t, rot: d.finais.habite ? 'Habite-se' : 'TVO' } : null; };
  const fonteCron = (d, o) => 'Cronograma publicado de ' + (d.obra || o.nome) + ' (status ' + U.fmtD(d.dataStatus) + ', publicado ' + publicado(d) + ') · mesmas regras da tela Planejamento';
  const titulo = (o, d, sobre) => sobre + ' · ' + (d.obra || o.nome);
  /* botões no fim: abrir o cronograma da obra + no máximo 2 sugestões de continuação (skill, passo 6) */
  function bts(P, o, sug) {
    const l = [];
    if (!(aqui('/modulos/planejamento/') && ctxObra() === o.chave)) l.push(['Abrir o cronograma de ' + o.nome, () => abrirCron(P, o), true]);
    (sug || []).slice(0, 2).forEach(s => l.push([s, () => P.enviar(s)]));
    return l;
  }
  function abrirCron(P, o) {
    if (aqui('/modulos/planejamento/')) return abrirNaTela(P, o);
    return D.irEDepois(P, 'planejamento', { hab: 'cronograma', acao: 'abrirObra', pasta: o.chave, nome: o.nome }, 'Lá eu abro a obra ' + o.nome + ' para você.');
  }
  const ctxObra = () => { const S = D.daTela('S'); return S && S.vista === 'obra' && S.obra && typeof D.daTela('abrirObra') === 'function' ? S.obra : ''; };
  async function abrirNaTela(P, o) {
    const ok = await D.esperar(() => { const S = D.daTela('S'); return S && S.obras && S.obras.some(x => x.pasta === o.chave) && typeof D.daTela('abrirObra') === 'function'; }, 30000);
    if (!ok) return P.ela({ texto: 'A tela ainda não terminou de ler os cronogramas. Escolha a obra ' + o.nome + ' na lista da tela, por favor.', naoGuardar: true });
    await D.daTela('abrirObra')(o.chave);
    return P.ela({ texto: 'Pronto: abri o cronograma de ' + o.nome + '. Pode me perguntar sobre ele (término, atrasos, caminho crítico, próximas atividades…).', naoGuardar: true });
  }
  /* "quando termina a pavimentação": acha atividades pelo nome (palavras que sobram tirando obra e verbos) */
  const NAO_ATIV = new Set(('quando termina terminar acaba acabar comeca comecar inicia iniciar inicio fim termino previsto prevista previsao data datas cronograma atividade atividades tarefa tarefas ' +
    'obra obras etapa servico servicos qual quais esta estao vai sera do da de no na o a os as e que quanto falta faltam pronto pronta concluida concluido status situacao andamento').split(' '));
  function buscarAtividade(d, q, o) {
    const nomesObra = new Set((o.nomes || [o.nome]).join(' ').split(/\s+/).map(U.limpo));
    const pal = U.uteis(q.t).filter(w => w.length >= 3 && !NAO_ATIV.has(w) && !nomesObra.has(w) && !/^\d+$/.test(w) && U.MESES_TELA.map(U.limpo).indexOf(w) < 0);
    if (!pal.length) return null;
    const cand = d.ativas.filter(t => t.termino).map(t => { const n = U.limpo(t.nome).split(' '); let ok = 0; pal.forEach(p => { if (n.some(w => U.parece(w, p))) ok++; }); return { t, ok }; })
      .filter(x => x.ok === pal.length).map(x => x.t).sort((a, b) => a.nivel - b.nivel || a.id - b.id);
    return { pal, cand };
  }

  async function responderCron(q, P, sobre) {
    const o = q.obra, d = await lerCron(o);
    const st = d.dataStatus, p = d.projeto, e = entrega(d), fonte = fonteCron(d, o);
    statusAtual = st;
    const dica = q.daTela ? 'Entendi que é sobre a obra aberta na tela (' + o.nome + ').\n' : '';
    if (sobre === 'situacao') {
      const atr = atrasosDe(d), venc = vencidasDe(d), cri = criticoDe(d);
      return P.ela({ titulo: titulo(o, d, 'Situação do cronograma'), fonte, avaliar: { pergunta: q.texto, titulo: 'cronograma: situação' },
        texto: dica + 'Status de ' + U.fmtD(st) + ' (' + defasagem(st) + ').\n• ' + linhaData('Término de obra', d.finais.termino) + ' ' + corFarol(d.finais.termino ? U.difDias(d.finais.termino.termino, d.finais.termino.terminoLB) : null) +
          '\n• ' + (e ? linhaData('Entrega ao cliente (' + e.rot + ')', e.t) : 'Entrega ao cliente (Habite-se ou TVO): não encontrada no cronograma') +
          '\n• Projeto: ' + U.pct(p.pct) + ' concluído · fim ' + U.fmtD(p.termino) + ' (linha de base ' + U.fmtD(p.terminoLB) + ')' +
          '\n• ' + atr.length + ' atividade(s) atrasada(s) em relação à linha de base · ' + cri.length + ' crítica(s) em aberto · ' + venc.length + ' com atualização pendente' +
          (String(p.comentario || '').trim() ? '\nLeitura do planejador: ' + String(p.comentario).trim().slice(0, 300) : ''),
        bts: bts(P, o, ['Quais atividades estão atrasadas?', 'Quais as próximas atividades?']) });
    }
    if (sobre === 'termino') {
      const t = d.finais.termino;
      return P.ela({ titulo: titulo(o, d, 'Término de obra'), fonte, avaliar: { pergunta: q.texto, titulo: 'cronograma: término' },
        texto: dica + (t ? 'O término de obra está previsto para ' + U.fmtD(t.termino) + '. A linha de base era ' + U.fmtD(t.terminoLB) + ': ' + farol(U.difDias(t.termino, t.terminoLB)) + ' ' + corFarol(U.difDias(t.termino, t.terminoLB)) + '.' +
          (t.pct < 100 && t.termino < st ? '\nAtenção: essa data é anterior à data de status e a tarefa não está concluída. No Project ela parece não ter sido preenchida; confirme com o planejador da obra.' : '')
          : 'Não achei a tarefa “Término de obra” neste cronograma. O fim do projeto inteiro é ' + U.fmtD(p.termino) + '.') + '\nStatus de ' + U.fmtD(st) + ' (' + defasagem(st) + ').',
        bts: bts(P, o, ['E a entrega ao cliente?', 'O que está no caminho crítico?']) });
    }
    if (sobre === 'entrega') {
      const f = d.finais;
      return P.ela({ titulo: titulo(o, d, 'Entrega ao cliente'), fonte, avaliar: { pergunta: q.texto, titulo: 'cronograma: entrega' },
        texto: dica + '• ' + linhaData('Entrega · TVO', f.tvo) + '\n• ' + linhaData('Entrega · Habite-se', f.habite) + '\n• ' + linhaData('Término de obra', f.termino) +
          '\nA comparação com a data do contrato do cliente (com a tolerância) fica no alto da tela do cronograma.',
        bts: bts(P, o, ['Como estão as aprovações?', 'Quais atividades estão atrasadas?']) });
    }
    if (sobre === 'atrasos') {
      const a = atrasosDe(d);
      return P.ela({ titulo: titulo(o, d, 'Maiores atrasos'), fonte, avaliar: { pergunta: q.texto, titulo: 'cronograma: atrasos' },
        texto: dica + (a.length ? a.length + ' atividade(s) aberta(s) com previsto depois da linha de base. As maiores:\n' +
          U.lista(a, 6, t => atv(d, t) + ': ' + farol(U.difDias(t.termino, t.terminoLB)) + ' (previsto ' + U.fmtD(t.termino) + ', ' + U.pct(t.pct) + ')' + (t.critica ? ' · crítica' : ''))
          : 'Nenhuma atividade aberta atrasada em relação à linha de base.'),
        bts: bts(P, o, ['O que está no caminho crítico?', 'Tem atualização pendente?']) });
    }
    if (sobre === 'vencidas') {
      const v = vencidasDe(d);
      return P.ela({ titulo: titulo(o, d, 'Atualização pendente'), fonte, avaliar: { pergunta: q.texto, titulo: 'cronograma: vencidas' },
        texto: dica + (v.length ? v.length + ' atividade(s) com término antes da data de status (' + U.fmtD(st) + ') e ainda abaixo de 100%. Normalmente o planejador ainda não atualizou:\n' +
          U.lista(v, 6, t => atv(d, t) + ': término ' + U.fmtD(t.termino) + ', ' + U.pct(t.pct)) : 'Nenhuma: todas as atividades com término antes de ' + U.fmtD(st) + ' estão em 100%.'),
        bts: bts(P, o, ['Quais as próximas atividades?']) });
    }
    if (sobre === 'critico') {
      const c = criticoDe(d);
      return P.ela({ titulo: titulo(o, d, 'Caminho crítico'), fonte, avaliar: { pergunta: q.texto, titulo: 'cronograma: crítico' },
        texto: dica + (c.length ? c.length + ' atividade(s) crítica(s) em aberto (sem folga: se atrasar, a obra atrasa):\n' + U.lista(c, 6, t => atv(d, t) + ': ' + U.fmtD(t.inicio) + ' a ' + U.fmtD(t.termino) + ', ' + U.pct(t.pct) + ', ' + farol(U.difDias(t.termino, t.terminoLB))) : 'O Project não marcou nenhuma atividade aberta como crítica.'),
        bts: bts(P, o, ['Quais atividades estão atrasadas?']) });
    }
    if (sobre === 'proximas') {
      const m = /\b(\d{1,3}) dias\b/.exec(q.t), jan = m ? Math.min(180, +m[1]) : /\bsemana\b/.test(q.t) ? 7 : /\bmes\b/.test(q.t) ? 30 : 15;
      const lim = U.iso(new Date(U.dt(st).getTime() + jan * 86400000));
      const l = abertas(d).filter(t => t.pct < 100 && t.inicio && t.termino && t.inicio <= lim && t.termino >= st).sort((a, b) => a.inicio.localeCompare(b.inicio) || a.id - b.id);
      return P.ela({ titulo: titulo(o, d, 'Próximas atividades (' + jan + ' dias)'), fonte, avaliar: { pergunta: q.texto, titulo: 'cronograma: próximas' },
        texto: dica + 'De ' + U.fmtD(st) + ' (data de status) até ' + U.fmtD(lim) + ': ' + l.length + ' atividade(s) aberta(s).\n' +
          (l.length ? U.lista(l, 7, t => U.fmtD(t.inicio) + ' a ' + U.fmtD(t.termino) + ' · ' + atv(d, t) + ' (' + U.pct(t.pct) + ')' + (t.inicio > st ? '' : t.pct > 0 ? ' em andamento' : ' deveria ter iniciado') + (t.critica ? ' · crítica' : '')) : ''),
        bts: bts(P, o, ['E nos próximos 30 dias?', 'O que está no caminho crítico?']) });
    }
    if (sobre === 'aprovacoes') {
      const A = d.aprovacoes;
      const txt = !A || !A.filhos.length ? 'Não estruturado no cronograma: não achei o grupo “' + C.cfg.grupo_aprovacoes.nome_padrao + '” com um subgrupo por órgão ou concessionária.'
        : A.filhos.length + ' órgão(s) / concessionária(s) (término = emissão prevista):\n' + U.lista(A.filhos, 8, t => t.nome.trim() + ': ' + U.fmtD(t.termino) + ' · ' +
          (t.pct >= 100 ? 'concluído' : t.termino && t.termino < st ? 'vencido' : t.inicio && t.inicio <= st ? 'em andamento' : 'a iniciar') + ' · ' + farol(U.difDias(t.termino, t.terminoLB)));
      return P.ela({ titulo: titulo(o, d, 'Aprovações · TVO e Habite-se'), fonte, texto: dica + txt, avaliar: { pergunta: q.texto, titulo: 'cronograma: aprovações' }, bts: bts(P, o, ['E a entrega ao cliente?']) });
    }
    if (sobre === 'avanco') {
      return P.ela({ titulo: titulo(o, d, 'Andamento do cronograma'), fonte, avaliar: { pergunta: q.texto, titulo: 'cronograma: avanço' },
        texto: dica + 'Pelo cronograma, o projeto está ' + U.pct(p.pct) + ' concluído (status de ' + U.fmtD(st) + ').\nInício ' + U.fmtD(p.inicio) + ' · fim previsto ' + U.fmtD(p.termino) + ' (linha de base ' + U.fmtD(p.terminoLB) + ').' +
          '\nO avanço físico pesado pelo custo (AMP real × previsto) aparece na tela do cronograma, vindo da Curva das Obras.',
        bts: bts(P, o, ['Qual o término de obra?']) });
    }
    if (sobre === 'atualizacao') {
      return P.ela({ titulo: titulo(o, d, 'Atualização do cronograma'), fonte, avaliar: { pergunta: q.texto, titulo: 'cronograma: atualização' },
        texto: dica + 'Data de status: ' + U.fmtD(st) + ' (' + defasagem(st) + ').\nPublicado ' + publicado(d) + '.\nArquivo do Project: ' + (d.arquivoProject || '—') + '.\nPublicações guardadas: ' + o.datas.length + ' (' + o.datas.slice(0, 4).map(U.fmtD).join(', ') + (o.datas.length > 4 ? '…' : '') + ').',
        bts: bts(P, o, ['Como está o cronograma?']) });
    }
    if (sobre === 'atividade') {
      const b = buscarAtividade(d, q, o);
      if (!b) return responderCron(q, P, 'termino');
      if (!b.cand.length) return P.ela({ titulo: titulo(o, d, 'Atividade'), texto: dica + 'Não achei no cronograma uma atividade com “' + b.pal.join(' ') + '”. Tente com outra palavra do nome da atividade.', bts: bts(P, o, []), naoGuardar: true });
      return P.ela({ titulo: titulo(o, d, 'Atividade “' + b.pal.join(' ') + '”'), fonte, avaliar: { pergunta: q.texto, titulo: 'cronograma: atividade' },
        texto: dica + U.lista(b.cand, 6, t => atv(d, t) + ': ' + U.fmtD(t.inicio) + ' a ' + U.fmtD(t.termino) + ' · ' + U.pct(t.pct) + ' · ' + farol(U.difDias(t.termino, t.terminoLB)) + (t.critica ? ' · crítica' : '')),
        bts: bts(P, o, []) });
    }
  }
  /* todas as obras: lê o último retrato de cada uma (a tela "Todas as obras" faz o mesmo) */
  async function todas(P, q) {
    const l = await obrasCron(); if (l === 'semPasta') return D.semPasta(P, 'os cronogramas');
    await P.ela({ texto: 'Lendo os ' + l.length + ' cronogramas publicados…', naoGuardar: true });
    const res = [];
    for (const o of l) { try { const d = await lerCron(o); const t = d.finais.termino, e = entrega(d); res.push({ o, d, ft: t ? U.difDias(t.termino, t.terminoLB) : null, t, e }); } catch (e) { res.push({ o, erro: e.message }); } }
    const ok = res.filter(r => !r.erro);
    const soAtraso = /\b(atrasad|atraso|pior|piores|vermelh|ranking|mais atrasad)/.test(q.t);
    let l2 = ok.slice();
    if (soAtraso) l2 = l2.filter(r => r.ft != null && r.ft > 0).sort((a, b) => b.ft - a.ft);
    else if (/\b(primeiro|antes|proxima|proximas|mais cedo)\b/.test(q.t)) l2.sort((a, b) => ((a.t && a.t.termino) || '9').localeCompare((b.t && b.t.termino) || '9'));
    const txt = (soAtraso ? (l2.length ? l2.length + ' obra(s) com término de obra depois da linha de base:\n' : 'Nenhuma obra com término de obra depois da linha de base.') : ok.length + ' obra(s) com cronograma publicado:\n') +
      (l2.length ? U.lista(l2, 12, r => (r.d.obra || r.o.nome) + ': término ' + (r.t ? U.fmtD(r.t.termino) + ' (' + farol(r.ft) + ')' : '—') + (r.e ? ' · ' + r.e.rot + ' ' + U.fmtD(r.e.t.termino) : '') + ' · status ' + U.fmtD(r.d.dataStatus)) : '') +
      (res.length > ok.length ? '\nNão consegui ler: ' + res.filter(r => r.erro).map(r => r.o.nome).join(', ') + '.' : '');
    return P.ela({ titulo: soAtraso ? 'Obras com término atrasado' : 'Cronogramas: todas as obras', texto: txt, fonte: 'Último cronograma publicado de cada obra · mesmas regras da tela Planejamento (Todas as obras)',
      avaliar: { pergunta: q.texto, titulo: 'cronograma: todas' }, bts: [['Abrir o Planejamento', () => P.abrir('planejamento'), true]] });
  }

  const I = (id, titulo, exp, extra) => Object.assign({ id, titulo, exp, precisa: 'obra', responder: (q, P) => responderCron(q, P, id.replace('cron_', '')) }, extra || {});
  D.registrar({
    id: 'cronograma', nome: 'Cronograma', destino: 'planejamento', oQue: 'os cronogramas', semItem: 'cronograma publicado',
    naTela: () => aqui('/modulos/planejamento/'),
    obrasDaArea: obrasCron,
    contexto: () => ({ obra: ctxObra() }),
    aoChegar: async (a, P) => { const l = await obrasCron(); const o = l !== 'semPasta' && l.find(x => x.chave === a.pasta); if (o) return abrirNaTela(P, o); },
    intencoes: [
      I('cron_situacao', 'situação do cronograma', [['cronograma', 2], ['como anda', 2.5], ['como esta', 2], ['como vai', 2], ['como esta obra', 2.5], ['como anda obra', 2.5], ['situacao obra', 2.5], ['status obra', 2], ['resumo cronograma', 2], ['situacao cronograma', 3], ['como esta cronograma', 3], ['prazo obra', 2], ['farol', 2]],
        { perguntaObra: 'De qual obra você quer ver o cronograma?' }),
      I('cron_termino', 'término de obra', [['terminodeobra', 4], ['quando termina', 3], ['quando acaba', 3], ['quando fica pronta', 3], ['data de termino', 3], ['previsao de termino', 3.5], ['termino previsto', 3], ['termino', 2], ['vai terminar', 3], ['vai acabar', 3], ['final da obra', 3], ['termina obra', 3.5], ['acaba obra', 3.5]]),
      I('cron_entrega', 'entrega ao cliente (TVO e Habite-se)', [['tvo', 3.5], ['habitese', 3.5], ['entrega', 2], ['entrega cliente', 3.5], ['quando entrega', 3.5], ['prazo contrato', 3], ['contrato cliente', 3], ['entregar dentro prazo', 3.5]]),
      I('cron_atrasos', 'atividades atrasadas', [['atrasada', 3], ['atrasadas', 3], ['atraso', 2.5], ['atrasos', 3], ['maiores atrasos', 4], ['esta atrasado', 3], ['o que atrasou', 3]], { nao: ['obras atrasadas', 'quais obras', 'tcra', 'prad', 'condicionante', 'condicionantes', 'licenca', 'licencas', 'relatoriofotografico', 'relatorios', 'relatorio', 'compromisso', 'compromissos', 'pendencia', 'pendencias', 'plantio'] }),
      I('cron_vencidas', 'atualização pendente', [['atualizacao pendente', 4], ['vencida', 3], ['vencidas', 3], ['nao atualizada', 3], ['nao atualizou', 3], ['deveria ter terminado', 4], ['termino ja passou', 4]]),
      I('cron_critico', 'caminho crítico', [['caminhocritico', 4.5], ['critica', 2.5], ['criticas', 2.5], ['sem folga', 3]]),
      I('cron_proximas', 'próximas atividades', [['proximas atividades', 4.5], ['proxima atividade', 4], ['proximos dias', 3.5], ['o que vem', 3], ['vem agora', 3], ['programacao', 2.5], ['essa semana', 2], ['proxima semana', 3], ['o que vai acontecer', 3]]),
      I('cron_aprovacoes', 'aprovações (órgãos e concessionárias)', [['aprovacao', 3], ['aprovacoes', 3.5], ['orgaos', 3], ['concessionaria', 3], ['concessionarias', 3], ['cemig', 3], ['sabesp', 3], ['copasa', 3], ['cpfl', 3], ['energisa', 3], ['bombeiros', 3], ['avcb', 3]],
        { nao: ['requisicao', 'requisicoes', 'pedido', 'me55', 'relatoriofotografico', 'analise'] }),
      I('cron_avanco', 'andamento (%) do cronograma', [['percentual concluido', 4], ['quanto esta pronto', 3.5], ['quanto ja foi feito', 3.5], ['porcentagem', 2.5], ['avanco cronograma', 4], ['andamento', 2], ['concluido', 2], ['fisico', 2], ['por cento', 3.5], ['avanco', 3], ['avanco obra', 3.5], ['quanto ja foi', 3.5]], { nao: ['amp', 'poc'] }),
      I('cron_atualizacao', 'data de status e publicação', [['datadestatus', 4], ['quando foi atualizado', 3.5], ['ultima atualizacao cronograma', 4.5], ['quem publicou', 4], ['quando publicou', 4], ['defasagem', 3.5], ['desatualizado', 3.5], ['ultima publicacao', 3.5], ['publicado', 3.5], ['publicou', 3.5], ['esta atualizado', 3.5], ['atualizado', 3]],
        { nao: ['base', 'dashboard', 'powerbi'] }),
      I('cron_atividade', 'uma atividade do cronograma', [['quando termina', 2], ['data da', 2.5], ['quando comeca', 3.5], ['quando inicia', 3.5], ['atividade', 2.5], ['tarefa', 2], ['quando sai', 2.5]]),
      { id: 'cron_abrir', titulo: 'abrir o cronograma de uma obra', precisa: 'obra', perguntaObra: 'Qual obra você quer ver o cronograma?',
        exp: [['abrir cronograma', 4.5], ['abre cronograma', 4.5], ['ver cronograma', 4], ['mostrar cronograma', 4], ['quero ver cronograma', 4.5], ['entrar cronograma', 4], ['acessar cronograma', 4], ['abrir planejamento', 3.5], ['abre planejamento', 3.5]],
        extrasSemObra: (q, P) => [['Todas as obras', () => P.abrir('planejamento')]],
        responder: (q, P) => abrirCron(P, q.obra) },
      { id: 'cron_todas', titulo: 'cronogramas de todas as obras', forte: true,
        exp: [['todas obras', 3], ['quais obras', 2.5], ['obras atrasadas', 4.5], ['obra mais atrasada', 4.5], ['obras cronograma', 3.5], ['ranking obras', 4], ['quais obras atrasadas', 5], ['quais obras terminam', 4.5], ['lista cronogramas', 4]],
        nao: ['relatoriofotografico', 'enviaram', 'enviou', 'relatorio', 'apuracao', 'apuradas', 'rateio', 'preobra', 'licenca', 'licencas', 'portfolio'],
        responder: (q, P) => todas(P, q) }
    ]
  });
  // quando a pergunta cita uma atividade ("quando termina a drenagem do SDA"), "término" vira "atividade"
  const hab = D.habs.find(h => h.id === 'cronograma'), iTerm = hab.intencoes.find(i => i.id === 'cron_termino'), iAtiv = hab.intencoes.find(i => i.id === 'cron_atividade');
  iTerm.responder = async (q, P) => {
    const d = await lerCron(q.obra), b = /\b(termina|terminar|acaba|comeca|inicia)\b/.test(q.t) && buscarAtividade(d, q, q.obra);
    return responderCron(q, P, b && b.pal.length ? 'atividade' : 'termino');
  };
  iAtiv.responder = iTerm.responder;

  /* ===================== BASE DO DASHBOARD ===================== */
  const CAM_BANCO = ['Banco de dados', 'Planejamento e Controle', 'Base do Dashboard'];
  const naPainel = () => aqui('/modulos/painel/');
  const nomeTabela = a => { const s = String(a || ''); if (/^dBaseConhecimento$/i.test(s)) return 'Base de conhecimento'; if (!/^[fd][A-ZÀ-Ú%]/.test(s)) return s.replace(/_+/g, ' ');
    return s.slice(1).replace(/_+/g, ' ').replace(/([a-zà-ú])([A-ZÀ-Ú])/g, '$1 $2').replace(/([A-Za-zÀ-ú])(\d)/g, '$1 $2').replace(/\s+/g, ' ').trim(); };
  async function estadoBase() {
    const S = D.daTela('S'); if (naPainel() && S && S.estado) return { e: S.estado, novos: S.novos || null };
    const dir = await D.pasta(CAM_BANCO);
    if (dir) return { e: await D.json(dir, 'estado.json'), novos: null };
    const r = window.UC && UC.cache ? await UC.cache.ler('painel:retrato') : null;   // retrato guardado pela tela
    return r && r.estado ? { e: r.estado, novos: r.novos || null, doRetrato: true } : null;
  }
  /* portfólio: a conta da tela (calcularPortfolio, mesmas regras das medidas do Power BI). Fora da tela: o último resumo guardado. */
  const CH_PORT = 'assistente:portfolio';
  function resumoPortfolio() {
    const calc = D.daTela('calcularPortfolio'), S = D.daTela('S');
    if (!naPainel() || typeof calc !== 'function' || !S || !S.base) return null;
    const p = calc('', false); if (!p || p.erro) return p && p.erro ? { erro: p.erro } : null;
    const t = { viab: 0, tend: 0, desv: 0 }; p.linhas.forEach(l => { t.viab += l.viab || 0; t.tend += l.tend || 0; t.desv += l.desv || 0; });
    const r = { mes: p.mes, arquivo: p.arquivo, em: new Date().toISOString(), total: t, ocultas: p.ocultas.length,
      linhas: p.linhas.map(l => ({ emp: l.empreendimento, amp: l.amp, viab: l.viab, tend: l.tend, desv: l.desv, entrega: l.entrega, farol: l.farol, tipo: l.tipo })) };
    if (window.UC && UC.cache) UC.cache.gravar(CH_PORT, r);
    return r;
  }
  if (naPainel()) D.esperar(() => { const S = D.daTela('S'); return S && S.base && !S.soRetrato; }, 60000).then(ok => { if (ok) try { resumoPortfolio(); } catch (e) { } });
  const nomeMesNum = m => U.MESES_TELA[m % 100 - 1] + ' de ' + Math.floor(m / 100);

  async function ultima(q, P, comPortfolio) {
    const r = await estadoBase();
    if (!r) return D.semPasta(P, 'a situação da Base do Dashboard');
    const e = r.e;
    if (!e) return P.ela({ titulo: 'Base do Dashboard', texto: 'A base ainda não foi atualizada pela Produção Conectada (não achei o registro da última atualização).', bts: [['Abrir a Base do Dashboard', () => P.abrir('base_dashboard'), true]] });
    const gi = e.info && e.info.gerenciais, ci = e.info && e.info.curva;
    const nada = gi && gi.lidos === 0 && (!ci || ci.lidos === 0);
    const prob = e.problemas || [];
    const varia = Object.keys(e.variacao || {}).map(k => nomeTabela(k) + ' ' + (e.variacao[k] > 0 ? '+' : '') + e.variacao[k]);
    let txt = 'Atualizada em ' + U.fmtD(e.fim) + ' às ' + new Date(e.fim).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + ' (levou ' + e.duracao + ' s) · ' + Object.keys(e.linhas || {}).length + ' tabelas.\n' +
      (e.ok ? (prob.length ? 'Base salva, com ' + prob.length + ' ponto(s) para ver:\n' + U.lista(prob, 4) : 'Tudo certo, nenhum ponto para ver.') : 'A base NÃO foi gravada:\n' + U.lista(prob, 4)) +
      (gi ? '\n• Gerenciais: ' + gi.total + ' no total, ' + gi.lidos + ' novo(s) ou alterado(s) lidos nesta execução.' : '') +
      (ci ? '\n• Curva das Obras: ' + ci.total + ' arquivo(s), ' + ci.lidos + ' novo(s) ou alterado(s).' : '') +
      (nada ? '\n• Nada novo nos gerenciais nem na Curva: a base foi regravada com os mesmos dados.' : '') +
      (varia.length ? '\n• Linhas novas: ' + varia.slice(0, 5).join(', ') + (varia.length > 5 ? '…' : '') + '.' : '') +
      '\n• Obras nos gerenciais sem cadastro: ' + ((e.sem_cadastro || []).length ? e.sem_cadastro.join(', ') : 'nenhuma') + '.' +
      (r.novos && r.novos.length ? '\n• Chegaram ' + r.novos.length + ' arquivo(s) novo(s) ou alterado(s) depois dela: ' + r.novos.slice(0, 3).join(', ') + (r.novos.length > 3 ? '…' : '') + '.' : '') +
      (e.destino ? '\nSalva em: ' + e.destino + '.' : '');
    if (comPortfolio) { const pr = resumoPortfolio() || (window.UC && UC.cache ? await UC.cache.ler(CH_PORT) : null); if (pr && !pr.erro) txt += '\n\nPortfólio (' + nomeMesNum(pr.mes) + '): ' + pr.linhas.length + ' empreendimentos · viabilidade ' + U.reaisCurto(pr.total.viab) + ' · tendência ' + U.reaisCurto(pr.total.tend) + '.'; }
    const b = [];
    if (!naPainel()) b.push(['Abrir a Base do Dashboard', () => P.abrir('base_dashboard'), true]);
    b.push(['Ver o portfólio', () => P.enviar('me mostre o portfólio da base do dashboard')]);
    b.push(['Atualizar a base agora', () => P.enviar('atualize a base do dashboard')]);
    return P.ela({ titulo: 'Base do Dashboard · última atualização', texto: txt, fonte: (r.doRetrato ? 'Última situação lida pela tela (sem a pasta agora) · ' : '') + 'Banco de dados › Planejamento e Controle › Base do Dashboard › estado.json (o mesmo “Ver resultado” da tela)',
      avaliar: { pergunta: q.texto, titulo: 'base: última atualização' }, bts: b });
  }
  async function portfolio(q, P) {
    let pr = resumoPortfolio(), velho = false;
    if (!pr && window.UC && UC.cache) { pr = await UC.cache.ler(CH_PORT); velho = !!pr; }
    if (!pr) {
      if (naPainel()) return P.ela({ texto: 'A tela ainda está lendo a base. Espere a tabela do portfólio aparecer e pergunte de novo.', naoGuardar: true });
      return P.ela({ titulo: 'Portfólio da Base do Dashboard', texto: 'O portfólio é calculado pela tela da Base do Dashboard (mesmas regras das medidas do Power BI). Eu abro a tela e te mostro lá.',
        bts: [['Abrir e mostrar o portfólio', () => D.irEDepois(P, 'base_dashboard', { hab: 'base', acao: 'portfolio' }), true]] });
    }
    if (pr.erro) return P.ela({ texto: 'A tela respondeu: ' + pr.erro, naoGuardar: true });
    const nome = q && q.t && pr.linhas.find(l => { const n = U.limpo(l.emp); return n.length >= 4 && (' ' + q.t + ' ').indexOf(' ' + n + ' ') >= 0; });
    const linha = l => l.emp + ': AMP ' + (l.amp != null ? U.nf(l.amp * 100, 1) + '%' : '—') + ' · tendência ' + U.reaisCurto(l.tend) + (l.viab ? ' · viabilidade ' + U.reaisCurto(l.viab) : '') +
      (l.desv ? ' · variação no mês ' + U.reaisCurto(l.desv) : '') + (l.entrega ? ' · entrega ' + l.entrega : '') + (l.farol != null ? ' · farol ' + l.farol + ' mês(es)' : '');
    const txt = nome ? linha(nome) :
      pr.linhas.length + ' empreendimento(s) em ' + nomeMesNum(pr.mes) + (pr.ocultas ? ' (' + pr.ocultas + ' fora da tabela, mesmos filtros do Power BI)' : '') + '.\nTotal: viabilidade ' + U.reaisCurto(pr.total.viab) + ' · tendência ' + U.reaisCurto(pr.total.tend) + ' · variação da tendência no mês ' + U.reaisCurto(pr.total.desv) + '.\n' +
      U.lista(pr.linhas, 8, linha);
    return P.ela({ titulo: 'Portfólio Urba · ' + nomeMesNum(pr.mes), texto: txt + (velho ? '\n(Resumo guardado em ' + U.fmtDH(pr.em) + ', da última vez que a tela foi aberta.)' : ''),
      fonte: 'Tela Base do Dashboard › Portfólio (' + (pr.arquivo || 'BaseDashboard_v2.xlsx') + ') · mesmas regras das medidas do Power BI', avaliar: { pergunta: q ? q.texto : '', titulo: 'base: portfólio' },
      bts: naPainel() ? [] : [['Abrir a Base do Dashboard', () => P.abrir('base_dashboard'), true]] });
  }
  /* atualizar: só depois do clique (a base que o Power BI lê é regravada) */
  function pedirAtualizar(q, P) {
    return P.ela({ titulo: 'Atualizar a Base do Dashboard', texto: 'Isso regrava a BaseDashboard_v2.xlsx que o Power BI lê (antes a tela guarda uma cópia da anterior). Leva cerca de 1 a 2 minutos.' + (naPainel() ? '' : '\nEu abro a tela da Base do Dashboard e aperto “Atualizar base” lá.') + '\nPosso atualizar agora?',
      bts: [['Atualizar agora', () => naPainel() ? rodarAtualizacao(P) : D.irEDepois(P, 'base_dashboard', { hab: 'base', acao: 'atualizar' }, 'Chegando lá, eu atualizo a base.'), true], ['Não', () => P.ela({ texto: 'Tudo bem, não atualizei.', naoGuardar: true })]] });
  }
  async function rodarAtualizacao(P) {
    const pronto = () => { const S = D.daTela('S'), b = document.getElementById('btnAtualizar'); return S && !S.soRetrato && !S.rodando && S.h && S.h.publica && b && !b.disabled && typeof D.daTela('atualizar') === 'function'; };
    if (!pronto()) { await P.ela({ texto: 'Esperando a tela terminar de ler a pasta…', naoGuardar: true }); if (!(await D.esperar(pronto, 60000))) return P.ela({ texto: 'A tela não ficou pronta (confira se a pasta “Onde salvar a base” está conectada, no botão Pastas). Não atualizei.', naoGuardar: true }); }
    return D.contagem(P, 'Vou atualizar a Base do Dashboard.', 'Atualizando', async () => {
      const S = D.daTela('S'), antes = S.estado && S.estado.fim;
      D.daTela('atualizar')();
      await D.esperar(() => S.rodando, 5000);
      if (!S.rodando && document.querySelector('dialog[open]')) return P.ela({ texto: 'A tela pediu uma confirmação (veja a janela aberta). Responda lá.', naoGuardar: true });
      await D.esperar(() => !S.rodando, 15 * 60000);
      if (S.estado && S.estado.fim !== antes) { try { resumoPortfolio(); } catch (e) { } return ultima({ texto: 'resultado da atualização' }, P, true); }
      return P.ela({ titulo: 'A base NÃO foi gravada', texto: U.lista((S.falha && S.falha.problemas) || ['veja a janela de resultado na tela']), naoGuardar: true });
    });
  }
  D.registrar({
    id: 'base', nome: 'Base do Dashboard', destino: 'base_dashboard', oQue: 'a Base do Dashboard',
    naTela: naPainel,
    aoChegar: async (a, P) => {
      if (a.acao === 'atualizar') return rodarAtualizacao(P);
      if (a.acao === 'portfolio') { await D.esperar(() => { const S = D.daTela('S'); return S && S.base && !S.soRetrato; }, 60000); return portfolio({ texto: 'portfólio', t: '' }, P); }
    },
    intencoes: [
      { id: 'base_ultima', titulo: 'resultado da última atualização', forte: true,
        exp: [['ultima atualizacao base', 5], ['resultado atualizacao', 4.5], ['resultados ultima atualizacao', 5], ['base dashboard', 3], ['dashboard', 2.5], ['base atualizada', 4], ['quando foi atualizada base', 5], ['situacao base', 4], ['base powerbi', 3.5], ['powerbi', 2], ['basedashboard', 3], ['atualizou', 3], ['deu certo', 2.5], ['ultima atualizacao', 3]],
        nao: ['atualize', 'atualiza a', 'atualize a', 'atualiza o', 'roda a', 'rodar a', 'gera a', 'gerar a', 'portfolio', 'abrir', 'abre'],
        responder: (q, P) => ultima(q, P, /\b(resultado|resultados)\b/.test(q.t)) },
      { id: 'base_portfolio', titulo: 'portfólio Urba', forte: true,
        exp: [['portfolio', 4.5], ['portfolio urba', 5], ['tendencia das obras', 4], ['viabilidade tendencia', 4], ['tendencia viabilidade', 4], ['resultado das obras', 3.5]],
        nao: ['curva das obras e'],
        responder: (q, P) => portfolio(q, P) },
      { id: 'base_atualizar', titulo: 'atualizar a base', acao: true, forte: true,
        exp: [['atualize base', 5], ['atualiza base', 5], ['atualizar base', 5], ['atualizar dashboard', 5], ['atualize dashboard', 5], ['atualiza dashboard', 5], ['roda base', 4.5], ['rodar base', 4.5], ['gera base', 4.5], ['gerar base', 4.5], ['atualizar powerbi', 4.5], ['atualize powerbi', 4.5]],
        nao: ['quando', 'como faco', 'como atualizo', 'resultado', 'ultima atualizacao', 'atualizou', 'deu certo', 'certinho', 'foi atualizada', 'esta atualizada'],
        responder: (q, P) => pedirAtualizar(q, P) }
    ]
  });
})();
