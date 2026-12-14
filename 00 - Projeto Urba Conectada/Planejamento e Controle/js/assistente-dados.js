/* =====================================================================
   ASSISTENTE — DADOS DE VERDADE (09/12/2026, skill "treinar-assistente")
   Base comum das "habilidades" da assistente: em vez de só explicar termos, ela responde com os DADOS da pasta da equipe,
   usando as MESMAS contas das telas (cronograma, Base do Dashboard, Relatório Fotográfico, Apuração, Rateio, Pré-obra,
   Meio Ambiente, Governança das obras).
   Método (skill treinar-assistente):
   1. Responde sozinha, sem IA: entende a frase aqui no navegador e lê os arquivos. Nunca inventa número.
   2. Na dúvida, pergunta antes, com BOTÕES das opções reais (as obras, os meses).
   3. Na 2ª dúvida seguida, desiste com honestidade (a IA ainda está desligada), anota a pergunta e mostra a tela.
   4. Tudo fica registrado (assistente-aprender.js) para o Claude treinar.
   5. Só consulta. O que grava (ex.: atualizar a Base do Dashboard) só acontece depois do clique em "Atualizar agora".
   Peças:
   - este arquivo: texto, obras, meses, intenções com peso, perguntar de volta, continuação ("e a SDA?"), pastas,
     ação depois de abrir outra tela (sessionStorage uc.assistente.depois).
   - assistente-hab-*.js: cada área registra as suas intenções com UCAssistenteDados.registrar({...}).
   - assistente.js chama UCAssistenteDados.tentar(texto) antes da base de termos.
   Funciona em aparelho antigo: sem ?. ?? nem lookbehind.
   ===================================================================== */
(function () {
  'use strict';
  if (window.UCAssistenteDados) return;
  const SRC = (document.currentScript && document.currentScript.src) || '';
  const D = window.UCAssistenteDados = { versao: 'D01 · 09/12/2026', habs: [] };

  /* ---------------- texto ---------------- */
  const semAcento = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '');
  const limpo = s => semAcento(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function lev(a, b) {
    if (a === b) return 0; const m = a.length, n = b.length; if (!m || !n) return m || n;
    let ant = []; for (let j = 0; j <= n; j++) ant.push(j);
    for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(ant[j] + 1, cur[j - 1] + 1, ant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); ant = cur; }
    return ant[n];
  }
  /* palavras que NUNCA se corrigem para outra (skill: "gosto" não vira "gasto") */
  const NUNCA = new Set(['gosto', 'vale', 'reais', 'obra', 'obras', 'base', 'caso', 'data', 'fase', 'mesa', 'fato', 'foto', 'fotos', 'termo', 'parte', 'porta', 'prato']);
  /* a palavra digitada parece a esperada? Até 4 letras: só igual. Plural e "-ções" contam como iguais. */
  const raiz = w => w.length <= 4 ? w : w.replace(/coes$/, 'cao').replace(/oes$/, 'ao').replace(/aes$/, 'ao').replace(/ns$/, 'm').replace(/([^s])s$/, '$1');
  function parece(dig, alvo) {
    if (dig === alvo) return 1;
    const a = raiz(dig), b = raiz(alvo); if (a === b) return 1;
    if (a.length < 5 || b.length < 5 || NUNCA.has(dig)) return 0;
    if (Math.min(a.length, b.length) >= 6 && (a.indexOf(b) === 0 || b.indexOf(a) === 0) && Math.abs(a.length - b.length) <= 3) return 0.85;
    const d = lev(a, b), lim = b.length >= 9 ? 2 : 1;
    return d <= lim ? 0.8 : 0;
  }
  /* ditado por voz e apelidos do dia a dia (skill, passo 3) */
  const JUNTAR = [[/\b(qdo|qnd|qndo)\b/g, 'quando'], [/\b(qto|qnto)\b/g, 'quanto'], [/\b(qtos|qntos)\b/g, 'quantos'], [/\bq\b/g, 'que'], [/\bpra\b/g, 'para'], [/\bta\b/g, 'esta'], [/\btao\b/g, 'estao'],
    [/\brelfotos?\b/g, 'relatoriofotografico'], [/\brelatorios? de fotos?\b/g, 'relatoriofotografico'], [/\brelatorios? fotos?\b/g, 'relatoriofotografico'],
    [/\b(urba|ub0\d)(bh|cp|rp|ba|rj)(\d{4})\b/g, '$1$2 $3'], [/\bcrono grama\b/g, 'cronograma'], [/\bcrono\b/g, 'cronograma'], [/\bdash board\b/g, 'dashboard'], [/\bdesh ?board\b/g, 'dashboard'], [/\bdashbord\b/g, 'dashboard'],
    [/\bpower ?b ?i\b/g, 'powerbi'], [/\bpor folio\b/g, 'portfolio'], [/\bportifolio\b/g, 'portfolio'], [/\bback ?office\b/g, 'backoffice'], [/\bbeck ?office\b/g, 'backoffice'],
    [/\bpre ?obra\b/g, 'preobra'], [/\bhabite ?se\b/g, 'habitese'], [/\bhabitesse\b/g, 'habitese'], [/\bt v o\b/g, 'tvo'], [/\bc j i ?3\b/g, 'cji3'], [/\bcji ?tres\b/g, 'cji3'], [/\bcji 3\b/g, 'cji3'],
    [/\bme 2 ?l\b/g, 'me2l'], [/\bmeio ambiente\b/g, 'meioambiente'], [/\brelatorios? foto(graficos?)?\b/g, 'relatoriofotografico'], [/\brel foto\b/g, 'relatoriofotografico'], [/\brf\b/g, 'relatoriofotografico'],
    [/\bcentro de custos?\b/g, 'centrodecusto'], [/\bcentros de custos?\b/g, 'centrodecusto'], [/\bnota de debito\b/g, 'nd'], [/\bnotas de debito\b/g, 'nd'],
    [/\bcaminho critico\b/g, 'caminhocritico'], [/\blinha de base\b/g, 'linhadebase'], [/\bdata de status\b/g, 'datadestatus'], [/\btermino de obra\b/g, 'terminodeobra'], [/\bfim de obra\b/g, 'terminodeobra']];
  function preparar(texto) {
    let t = ' ' + limpo(texto) + ' ';
    JUNTAR.forEach(([rx, por]) => { t = t.replace(rx, por); });
    return t.replace(/\s+/g, ' ').trim();
  }
  const PARADAS = new Set(('a o as os de da do das dos e para pra pro por favor me mim eu quero queria gostaria preciso na no nas nos em um uma la ai ' +
    'agora voce vc pode poderia consegue entao que qual quais como quando onde isso esse essa este esta ta tem ter tenho seu sua ' +
    'mostra mostre mostrar ver veja diga diz fala fale traz traga trazer olha olhar me ve ate com sobre ja ainda so tudo todo toda').split(' '));
  const uteis = t => t.split(' ').filter(p => p && !PARADAS.has(p));

  /* uma expressão bate se TODAS as palavras dela aparecem (parecidas) no texto. Devolve 0 a 1. */
  function bate(exp, toks) {
    const ps = exp.split(' ').filter(Boolean);
    let soma = 0;
    for (const p of ps) {
      let m = 0; for (const tk of toks) { const v = parece(tk, p); if (v > m) m = v; if (m === 1) break; }
      if (!m) return 0; soma += m;
    }
    return soma / ps.length;
  }

  /* ---------------- datas e meses ---------------- */
  const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const MESES_TELA = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const ABREV = { jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6, jul: 7, ago: 8, set: 9, out: 10, nov: 11, dez: 12 };
  const z2 = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + z2(d.getMonth() + 1) + '-' + z2(d.getDate());
  const hoje = () => iso(new Date());
  const dt = s => s ? new Date(String(s).slice(0, 10) + 'T00:00:00') : null;
  const difDias = (a, b) => a && b ? Math.round((dt(a) - dt(b)) / 86400000) : null;
  const fmtD = s => s ? String(s).slice(8, 10) + '/' + String(s).slice(5, 7) + '/' + String(s).slice(0, 4) : '—';
  const fmtDH = s => s ? fmtD(s) + ' ' + String(s).slice(11, 16) : '—';
  const dias = n => (n === 1 || n === -1) ? '1 dia' : Math.abs(n) + ' dias';
  const somaMes = (comp, n) => { const a = +comp.slice(0, 4), m = +comp.slice(5, 7) - 1 + n; return (a + Math.floor(m / 12)) + '-' + z2(((m % 12) + 12) % 12 + 1); };
  const compHoje = () => hoje().slice(0, 7);
  const nomeComp = c => c ? MESES_TELA[+c.slice(5, 7) - 1] + ' de ' + c.slice(0, 4) : '';
  /* "novembro", "nov/26", "11/2026", "mês passado", "este mês" → "AAAA-MM" (mês sem ano = o último que já começou) */
  function acharMes(t) {
    const atual = compHoje();
    if (/\b(mes passado|ultimo mes|mes anterior|mes retrasado)\b/.test(t)) return somaMes(atual, /retrasado/.test(t) ? -2 : -1);
    if (/\b(este mes|esse mes|neste mes|nesse mes|mes atual|mes corrente|deste mes|desse mes)\b/.test(t)) return atual;
    if (/\b(mes que vem|proximo mes)\b/.test(t)) return somaMes(atual, 1);
    let m = /\b(20\d\d)[ -](\d{1,2})\b/.exec(t); if (m && +m[2] >= 1 && +m[2] <= 12) return m[1] + '-' + z2(+m[2]);
    m = /\b(\d{1,2}) (20\d\d|\d\d)\b/.exec(t); if (m && +m[1] >= 1 && +m[1] <= 12 && !/\bdias?\b/.test(t.slice(m.index + m[0].length, m.index + m[0].length + 6))) return (m[2].length === 2 ? '20' + m[2] : m[2]) + '-' + z2(+m[1]);
    const toks = t.split(' ');
    for (let i = 0; i < toks.length; i++) {
      const w = toks[i]; let mes = 0;
      const k = MESES.indexOf(w); if (k >= 0) mes = k + 1;
      else if (ABREV[w] && w !== 'mar' && w !== 'set') mes = ABREV[w];
      else if ((w === 'mar' || w === 'set') && /^\d{2,4}$/.test(toks[i + 1] || '')) mes = ABREV[w];
      else if (w.length >= 6) { const j = MESES.findIndex(x => x.length >= 6 && lev(w, x) <= 1); if (j >= 0) mes = j + 1; }
      if (!mes) continue;
      let ano = 0; const prox = toks[i + 1] === 'de' ? toks[i + 2] : toks[i + 1];
      if (/^20\d\d$/.test(prox || '')) ano = +prox; else if (/^\d\d$/.test(prox || '')) ano = 2000 + +prox;
      if (!ano) { ano = +atual.slice(0, 4); if (ano * 100 + mes > +atual.replace('-', '')) ano--; }
      return ano + '-' + z2(mes);
    }
    return '';
  }

  /* ---------------- números (sempre do arquivo; aqui só o formato) ---------------- */
  const nf = (v, d) => v == null || isNaN(v) ? '—' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: d == null ? 2 : d, maximumFractionDigits: d == null ? 2 : d });
  const reais = v => v == null || isNaN(v) ? '—' : (v < 0 ? '-' : '') + 'R$ ' + nf(Math.abs(v));
  const reaisCurto = v => { if (v == null || isNaN(v)) return '—'; const a = Math.abs(v), s = v < 0 ? '-' : ''; return a >= 1e6 ? s + 'R$ ' + nf(a / 1e6) + ' mi' : a >= 1e3 ? s + 'R$ ' + nf(a / 1e3, 1) + ' mil' : s + 'R$ ' + nf(a); };
  const pct = (v, d) => v == null || isNaN(v) ? '—' : nf(v, d == null ? 0 : d) + '%';
  /* lista longa: os primeiros e "e mais N" (skill, passo 6) */
  function lista(itens, n, linha) {
    n = n || 6; const l = itens.slice(0, n).map(linha || (x => x));
    return '• ' + l.join('\n• ') + (itens.length > n ? '\n…e mais ' + (itens.length - n) + '.' : '');
  }
  /* frases variadas: a mesma abertura nunca sai duas vezes seguidas */
  const ultimaVar = {};
  function varia(chave, opcoes) { let i = Math.floor(Math.random() * opcoes.length); if (opcoes.length > 1 && i === ultimaVar[chave]) i = (i + 1) % opcoes.length; ultimaVar[chave] = i; return opcoes[i]; }

  D.u = { semAcento, limpo, esc, lev, parece, preparar, uteis, bate, acharMes, iso, hoje, dt, difDias, fmtD, fmtDH, dias, somaMes, compHoje, nomeComp,
    nf, reais, reaisCurto, pct, lista, varia, z2, MESES_TELA };

  /* ---------------- variáveis das telas (top-level dos scripts clássicos: S, atualizar, abrirObra, RF…) ---------------- */
  D.daTela = nome => { try { return (0, eval)('typeof ' + nome + ' !== "undefined" ? ' + nome + ' : undefined'); } catch (e) { return undefined; } };
  D.esperar = (cond, ms) => new Promise(ok => { const t0 = Date.now(); (function v() { let r = false; try { r = cond(); } catch (e) { } if (r) return ok(true); if (Date.now() - t0 > (ms || 20000)) return ok(false); setTimeout(v, 300); })(); });

  /* ---------------- pastas (mesma conexão da tela inicial: acesso-pastas.js) ---------------- */
  const PROJ = '00 - Projeto Urba Conectada';
  let carregandoPastas = null;
  D.carregarScript = url => new Promise(ok => { const s = document.createElement('script'); s.src = url; s.onload = () => ok(true); s.onerror = () => ok(false); document.head.appendChild(s); });
  async function garantirPastas() {
    if (window.UCPastas) return true;
    if (!carregandoPastas) carregandoPastas = D.carregarScript(new URL('acesso-pastas.js', SRC).href);
    await carregandoPastas; return !!window.UCPastas;
  }
  /* situação: "ok" · "pedir" (falta 1 clique em Permitir) · "nada" (nunca conectada) · "semNavegador" */
  D.situacaoPasta = async () => (await garantirPastas()) ? UCPastas.situacao() : 'semNavegador';
  /* caminho: chave do UCPastas ("cronograma") ou lista a partir do projeto (["Banco de dados", "Produção", …]) */
  D.pasta = async cam => {
    if (!(await garantirPastas())) return null;
    if (Array.isArray(cam) && cam[0] !== PROJ && cam[0] !== 'equipe') cam = [PROJ].concat(cam);
    try { return await UCPastas.pasta(cam); } catch (e) { return null; }
  };
  D.arquivo = async (dir, nome) => { try { return await (await dir.getFileHandle(nome)).getFile(); } catch (e) { return null; } };
  D.texto = async f => { let t = await f.text(); if (t.charCodeAt(0) === 0xFEFF) t = t.slice(1); return t; };
  /* lê um JSON (guardado no navegador pelo pre-carregar: só relê se o arquivo mudou) */
  D.json = async (dir, nome, chave) => {
    const f = dir && await D.arquivo(dir, nome); if (!f) return null;
    try {
      const t = window.UC && UC.lerComCache && chave ? await UC.lerComCache(chave, f, a => D.texto(a)) : await D.texto(f);
      return JSON.parse(t);
    } catch (e) { return null; }
  };
  D.itens = async (dir, filtro) => { const l = []; try { for await (const e of dir.values()) if (!filtro || filtro(e)) l.push(e); } catch (e) { } return l; };
  /* sem pasta: resposta honesta + botão que libera (o "Permitir" só funciona dentro de um clique) */
  D.semPasta = async (P, oQue) => {
    const s = await D.situacaoPasta();
    if (s === 'semNavegador') return P.ela({ texto: 'Para ler ' + oQue + ' eu preciso da pasta da equipe, e este navegador não deixa conectar pastas. Use o Microsoft Edge atualizado, no computador.', naoGuardar: true });
    if (s === 'pedir') return P.ela({ titulo: 'Falta liberar a pasta da equipe', texto: 'Para ler ' + oQue + ' eu preciso que você libere a pasta da equipe (1 clique). Na janela do Edge, escolha o botão BRANCO “Permitir” (o preto é “Não Permitir”).',
      bts: [['Liberar a pasta', async () => { const r = await UCPastas.permitir(); if (r === 'ok') { P.ela({ texto: 'Pronto, pasta liberada. Pode perguntar de novo.', naoGuardar: true }); if (D.ultimaPergunta) P.enviar(D.ultimaPergunta); } else P.ela({ texto: UCPastas.motivoPermitir || 'A pasta não foi liberada.', naoGuardar: true }); }, true]], naoGuardar: true });
    return P.ela({ titulo: 'A pasta da equipe não está conectada', texto: 'Para ler ' + oQue + ' eu preciso da pasta da equipe. Conecte uma vez na tela inicial, no quadro “Pastas” (escolha a pasta “Planejamento e controle - Planejamento e Controle - Urba”).',
      bts: [['Abrir a tela inicial', () => P.abrir('inicio'), true]], naoGuardar: true });
  };

  /* ---------------- obras: lista única (Governança) ---------------- */
  let OBRAS = null;
  /* [{ id, nome, sigla, ativa, nomes:[nome, nome_curto, sigla, apelidos…] }] — sem pasta, usa as siglas da base da assistente */
  D.obras = async () => {
    if (OBRAS) return OBRAS;
    const K = window.UCAssistenteConhecimento || {};
    const dir = await D.pasta('comum');
    const lo = dir && await D.json(dir, 'comum_obra.json', 'assistente:comum_obra');
    if (lo && lo.length) {
      const ap = (await D.json(dir, 'comum_obra_apelido.json', 'assistente:comum_obra_apelido')) || [];
      OBRAS = lo.map(o => ({ id: o.id, nome: o.nome, sigla: o.sigla || '', curto: o.nome_curto || '', ativa: o.ativa !== false, municipio: o.municipio || '', uf: o.uf || '', lotes: o.lotes,
        nomes: [o.nome, o.nome_curto, o.sigla].filter(Boolean) }));
      const porId = {}; OBRAS.forEach(o => porId[o.id] = o);
      ap.forEach(a => { const o = porId[a.obra_id]; if (o && a.apelido && !a.ignorar && o.nomes.indexOf(a.apelido) < 0) o.nomes.push(a.apelido); });
      const outros = K.obrasOutrosNomes || {};
      Object.keys(K.obras || {}).forEach(s => { const o = OBRAS.find(x => limpo(x.nome) === limpo(K.obras[s])); if (o && o.nomes.indexOf(s) < 0) o.nomes.push(s); });
      Object.keys(outros).forEach(n => { const o = OBRAS.find(x => limpo(x.nome) === limpo(n)); if (o) outros[n].forEach(a => { if (o.nomes.indexOf(a) < 0) o.nomes.push(a); }); });
      // a cidade também vale como nome quando só UMA obra fica nela ("a obra de Itu" = Buona Vita)
      const porCidade = {}; OBRAS.forEach(o => { const c = limpo(o.municipio); if (c) (porCidade[c] = porCidade[c] || []).push(o); });
      Object.keys(porCidade).forEach(c => { const l = porCidade[c]; if (l.length === 1 && l[0].nomes.indexOf(l[0].municipio) < 0) l[0].nomes.push(l[0].municipio); });
      return OBRAS;
    }
    const m = {}; Object.keys(K.obras || {}).forEach(s => { const n = K.obras[s]; (m[n] = m[n] || { id: n, nome: n, sigla: s, ativa: true, nomes: [n] }).nomes.push(s); });
    Object.keys(K.obrasOutrosNomes || {}).forEach(n => { if (m[n]) m[n].nomes = m[n].nomes.concat(K.obrasOutrosNomes[n]); });
    return Object.keys(m).map(k => m[k]);   // sem pasta não guarda: tenta a lista única de novo na próxima
  };
  /* palavras que sozinhas não identificam obra (skill: "palavra fraca do nome") */
  const FRACAS = new Set(('reserva parque jardim jardins residencial vista serra santa santo alto smart urba solar bem viver vila nova novo ' +
    'recanto moinho fase portal bairro loteamento condominio do da de dos das sao reis campo campos bela belo boa bom monte green park city ' +
    'cidade jd pq res estilo essencia exclusive rateio projeto projetos contrapartida pasta obra obras').split(' '));
  /* acha obras no texto. itens: [{ chave, nome, nomes:[…] }]. Devolve { certo:item } ou { varias:[itens] } ou {}. */
  function acharEm(texto, itens, cru) {
    const t = ' ' + texto + ' ', toks = texto.split(' ');
    const achados = [];
    for (const it of itens) {
      let melhor = 0;
      for (const n of it.nomes || [it.nome]) {
        const nn = limpo(n); if (!nn) continue;
        // cidade curta ("Itu"): vale quando é a cidade da obra e aparece inteira na frase
        if (nn.length === 3 && it.obra && limpo(it.obra.municipio) === nn) { if (t.indexOf(' ' + nn + ' ') >= 0) melhor = Math.max(melhor, 4); continue; }
        // sigla: em MAIÚSCULA no texto original, ou sozinha na frase
        if (/^[a-z0-9]{2,6}$/.test(nn) && n === n.toUpperCase() && /[A-Z]/.test(n)) {
          if (cru && new RegExp('(^|[^A-Za-z0-9])' + n + '([^A-Za-z0-9]|$)').test(cru)) melhor = Math.max(melhor, 5);
          else if (nn.length >= 3 && t.indexOf(' ' + nn + ' ') >= 0 && !PARADAS.has(nn) && !/^(mes|ano|dia|mil|nao|sim|ver|tem|vai|pra|obra)$/.test(nn)) melhor = Math.max(melhor, 3.5);
          continue;
        }
        if (nn.length >= 4 && t.indexOf(' ' + nn + ' ') >= 0) { melhor = Math.max(melhor, 4 + nn.length / 20); continue; }
        // palavras fortes do nome (não-fracas), parecidas
        const fortes = nn.split(' ').filter(w => w.length >= 4 && !FRACAS.has(w));
        if (!fortes.length) continue;
        let ok = 0; fortes.forEach(w => { let m = 0; toks.forEach(tk => { const v = tk.length >= 4 ? parece(tk, w) : 0; if (v > m) m = v; }); ok += m; });
        if (ok >= fortes.length * 0.8) melhor = Math.max(melhor, 2 + ok / fortes.length);
      }
      if (melhor) achados.push({ it, n: melhor });
    }
    if (!achados.length) return {};
    achados.sort((a, b) => b.n - a.n);
    const topo = achados.filter(a => a.n >= achados[0].n - 0.3);
    const unicos = []; topo.forEach(a => { if (unicos.indexOf(a.it) < 0) unicos.push(a.it); });
    return unicos.length === 1 ? { certo: unicos[0], forca: achados[0].n } : { varias: unicos.slice(0, 6) };
  }
  D.acharEm = acharEm;
  /* obra da lista única no texto (com siglas e apelidos) */
  D.acharObra = async (texto, cru) => acharEm(preparar(texto), (await D.obras()).map(o => ({ chave: o.id, nome: o.nome, nomes: o.nomes, obra: o })), cru || texto);
  /* liga uma obra da lista única aos itens de uma área (pastas do cronograma, relatórios…) pelo nome */
  D.ligar = (obra, itens) => {
    if (!obra) return null;
    const nomes = (obra.nomes || [obra.nome]).map(limpo).filter(n => n.length >= 3);
    return itens.find(i => (i.nomes || [i.nome]).some(n => nomes.indexOf(limpo(n)) >= 0)) ||
      itens.find(i => (i.nomes || [i.nome]).some(n => { const a = limpo(n); return nomes.some(b => b.length >= 5 && a.length >= 5 && (a.indexOf(b) >= 0 || b.indexOf(a) >= 0)); })) || null;
  };

  /* ---------------- habilidades ---------------- */
  /* registrar({ id, nome, destino, naTela(): bool, intencoes:[{ id, titulo, exp:[[frase, peso]], nao:[frases], precisa:'obra'|'', acao, responder(q, P) }],
     obrasDaArea(): [{chave, nome, nomes}], contexto(): { obra, comp }, aoChegar(acao, P) }) */
  D.registrar = h => { D.habs = D.habs.filter(x => x.id !== h.id); D.habs.push(h); };

  /* nota de cada intenção para o texto (skill, passo 3: intenções com peso) */
  function notas(t) {
    const toks = t.split(' ').filter(Boolean);       // todas as palavras: as expressões já são frases inteiras ("quando termina")
    const res = [];
    D.habs.forEach(h => (h.intencoes || []).forEach(it => {
      let n = 0;
      (it.exp || []).forEach(([f, p]) => { const b = bate(f, toks.length ? toks : t.split(' ')); if (b) n += p * b; });
      if (!n) return;
      if ((it.nao || []).some(f => (' ' + t + ' ').indexOf(' ' + f + ' ') >= 0)) return;
      if (it.aceita && !it.aceita(t)) return;          // filtro próprio da intenção (ex.: só se a frase cita um serviço)
      let naTela = false; try { naTela = !!(h.naTela && h.naTela()); } catch (e) { }
      if (naTela) n += 1;
      res.push({ h, it, n });
    }));
    return res.sort((a, b) => b.n - a.n);
  }
  D.notas = t => notas(preparar(t)).map(x => ({ hab: x.h.id, intencao: x.it.id, nota: Math.round(x.n * 100) / 100 }));

  /* ---------------- memória curta (continuação) e dúvidas ---------------- */
  const MEM = 'uc.assistente.dados.mem';
  const lerMem = () => { try { const m = JSON.parse(sessionStorage.getItem(MEM) || 'null'); return m && Date.now() - m.quando < 30 * 60000 ? m : null; } catch (e) { return null; } };
  const gravarMem = m => { try { m.quando = Date.now(); sessionStorage.setItem(MEM, JSON.stringify(m)); } catch (e) { } };
  D.lembrar = (hab, intencao, extra) => gravarMem(Object.assign({ hab, intencao, duvidas: 0 }, extra || {}));
  D.memoria = lerMem;
  let espera = null;      // pergunta da assistente esperando resposta: { tipo:'obra'|'intencao', opcoes, seguir(escolha) }
  let duvidas = 0, duvidaEm = 0;
  function contarDuvida() { if (Date.now() - duvidaEm > 30 * 60000) duvidas = 0; duvidaEm = Date.now(); return ++duvidas; }
  D.zerarDuvidas = () => { duvidas = 0; };

  /* perguntas que não são de dados: deixa para a base de termos e para o "como faço" */
  const COMO_USO = /^(como (eu |a gente |que )?(faco|faz|fazer|uso|usa|usar|conecto|conectar|conecta|abro|abrir|publico|publicar|importo|importar|cadastro|cadastrar|envio|enviar|preencho|preencher|salvo|salvar|gero|gerar|atualizo|instalo|instalar|libero|liberar|acesso|acessar|peco|pedir|mudo|mudar|troco|trocar|baixo|baixar|imprimo|imprimir|crio|criar|apago|apagar|reviso|revisar|corrijo|corrigir|fecho|fechar|classifico|classificar|rateio|ratear|lanco|lancar|coloco|colocar|vejo|devolvo|aprovo|aprovar))\b|\bpasso a passo\b|\bcomo funciona\b|\bcomo\b.*\b(funcionam?|fucnionam?|funcinam?|funicona|funcioan|fnucionam?|funconam?|funcionamento)\b|\bpara que serve\b|\bpra que serve\b|\btutorial\b|\bme ensina\b|\bensina\b/;
  const DEFINICAO = /^(me |nos )?(o que (e|sao|significa|quer dizer)|qual (e )?(o )?significado|significa|explica|explique|define|defina)\b/;

  /* ---------------- o ponto de entrada (chamado pelo assistente.js) ---------------- */
  /* P = ponte do assistente.js: { ela, abrir(id, extra), enviar, naoSei(texto, obs), aprender(reg), aqui } */
  D.tentar = async (texto, P) => {
    if (!D.habs.length) return false;
    const cru = String(texto || '').trim(); if (!cru) return false;
    const t = preparar(cru);
    D.ultimaPergunta = cru;

    // 1) a pessoa está respondendo a uma pergunta nossa (qual obra? qual assunto?)
    if (espera) {
      const e = espera; espera = null;
      if (/^(cancela|cancelar|deixa|deixa pra la|esquece|nenhum|nenhuma|nao|nada)$/.test(t)) { P.ela({ texto: 'Tudo bem, deixei para lá. O que mais você precisa?', naoGuardar: true }); return true; }
      if (e.tipo === 'obra') {
        const r = acharEm(t, e.opcoes, cru);
        if (r.certo) { duvidas = 0; await e.seguir(r.certo); return true; }
        if (r.varias) { perguntarObra(P, e, r.varias, 'Achei mais de uma. Qual delas?'); return true; }
      }
      if (e.tipo === 'escolha') {
        const r = acharEm(t, e.opcoes.map(o => ({ chave: o.chave, nome: o.nome, nomes: [o.nome].concat(o.nomes || []), o })), cru);
        if (r.certo) { duvidas = 0; await e.seguir(r.certo.o || r.certo); return true; }
      }
      // não era resposta: segue como pergunta nova
    }

    // 2) "como faço…" e "o que é…" sem obra: é com a base de termos e o passo a passo
    const ob = await D.acharObra(t, cru);
    if (COMO_USO.test(t) && !/\b(esta|estao|anda|andam|ta|tao|ficou|ficaram|vai)\b/.test(t)) return false;
    // "abre a pré-obra", "abrir o rateio" sem obra: é só abrir a tela (a parte antiga da assistente faz isso)
    if (/^(abre|abrir|abra|abri|entra|entrar|entre|ir|vai|va|leva|me leva)\b/.test(t) && !ob.certo && !/\b(e|e me|depois|pra|para) (mostra|mostre|fala|diga)\b/.test(t)) {
      const N0 = notas(t); if (!N0.length || !/_abrir$/.test(N0[0].it.id)) return false;
    }
    if (/\bmanual\b|\bonde (fica|esta|encontro|acho)\b/.test(t)) return false;
    let N = notas(t);
    // obra citada na frase: pesa a favor das perguntas que precisam de obra ("como anda a obra de Esmeraldas")
    if (ob.certo) { N.forEach(x => { if (x.it.precisa === 'obra' || x.it.usaObra) x.n += 1; }); N.sort((a, b) => b.n - a.n); }
    if (DEFINICAO.test(t) && !ob.certo && !(N[0] && N[0].it.forte)) return false;

    // 3) continuação: "e a SDA?", "e em outubro?", "e o TVO?" (lembra a pergunta anterior)
    const mem = lerMem();
    const curta = /^e\b/.test(t) || uteis(t).length <= 3;
    if (mem && curta && (!N.length || N[0].n < 3)) {
      const h = D.habs.find(x => x.id === mem.hab), it = h && h.intencoes.find(x => x.id === mem.intencao);
      const mes = acharMes(t);
      if (it && (ob.certo || ob.varias || mes || /\b(outra|outro|mesma|mesmo|tambem)\b/.test(t))) return executar(h, it, cru, t, P, { continua: mem, mes });
    }

    if (!N.length || N[0].n < 3) return false;          // não é pergunta de dados: a base de termos tenta
    const a = N[0], b = N.find(x => x.it !== a.it);
    // 4) duas leituras com a mesma força: pergunta antes, com botões (skill, passo 4)
    if (b && b.h !== a.h && b.n >= 3 && a.n - b.n < 0.5) {
      const n = contarDuvida();
      if (n >= 2) return desistir(P, cru, a);
      espera = { tipo: 'escolha', opcoes: [a, b].map(x => ({ nome: x.it.titulo, nomes: [x.h.nome], x })), seguir: o => executar(o.x.h, o.x.it, cru, t, P, {}) };
      await P.ela({ texto: 'Sobre o que é a pergunta?', bts: [a, b].map((x, i) => [x.h.nome + ': ' + x.it.titulo, () => { espera = null; executar(x.h, x.it, cru, t, P, {}); }, i === 0]), naoGuardar: true });
      return true;
    }
    return executar(a.h, a.it, cru, t, P, {});
  };

  /* desiste com honestidade (a IA está desligada): anota e mostra a tela mais próxima (skill, passo 3) */
  function desistir(P, cru, palpite) {
    duvidas = 0; espera = null;
    P.naoSei(cru, 'dados: não entendeu depois de 2 perguntas');
    const d = palpite && palpite.h.destino;
    P.ela({ texto: 'Desculpe, não consegui entender com certeza. Anotei a sua pergunta para aprender.' + (d ? ' Se ajudar, eu abro a tela mais próxima.' : '') + '\nVocê pode tentar de outro jeito, por exemplo: “qual o término de obra do Solar das Acácias?”.',
      bts: d ? [['Abrir ' + palpite.h.nome, () => P.abrir(d), true]] : [] });
    return true;
  }

  /* qual obra? com os nomes de verdade (skill: botões com as opções concretas) */
  function perguntarObra(P, base, opcoes, frase) {
    const todas = base.todas || opcoes;
    espera = { tipo: 'obra', opcoes: todas, seguir: base.seguir, todas };
    const mostrar = opcoes.slice(0, 9);
    const bts = mostrar.map((o, i) => [o.nome, () => { espera = null; base.seguir(o); }, false]);
    if (todas.length > mostrar.length && opcoes === todas) bts.push(['Ver todas (' + todas.length + ')', () => { espera = { tipo: 'obra', opcoes: todas, seguir: base.seguir, todas }; P.ela({ texto: 'Todas as obras:', bts: todas.map(o => [o.nome, () => { espera = null; base.seguir(o); }]), naoGuardar: true }); }]);
    (base.extras || []).forEach(x => bts.push(x));
    return P.ela({ texto: frase + '\nToque numa delas ou escreva o nome (ou a sigla).', bts, naoGuardar: true });
  }
  D.perguntarObra = (P, opcoes, frase, seguir, extras) => perguntarObra(P, { seguir, todas: opcoes, extras }, opcoes, frase);

  /* monta a pergunta entendida (q) e chama a intenção. Resolve a obra (texto → tela aberta → conversa anterior → pergunta). */
  async function executar(h, it, cru, t, P, op) {
    const q = { texto: cru, t, mes: op.mes || acharMes(t), hab: h.id, intencao: it.id, continua: op.continua || null };
    let ctx = {}; try { ctx = (h.contexto && await h.contexto()) || {}; } catch (e) { }
    q.ctx = ctx;
    if (!q.mes && op.continua && op.continua.mes && !/\b(mes|hoje)\b/.test(t)) q.mes = op.continua.mes;
    if (it.precisa === 'obra' || it.usaObra) {
      let itens = [];
      try { itens = (h.obrasDaArea && await h.obrasDaArea(P)) || []; } catch (e) { itens = []; }
      if (itens === 'semPasta') { await D.semPasta(P, h.oQue || 'os dados'); return true; }
      let achou = acharEm(t, itens, cru);
      if (!achou.certo && !achou.varias) { const g = await D.acharObra(t, cru); if (g.certo) { const l = D.ligar(g.certo.obra, itens); if (l) achou = { certo: l }; else if (it.precisa === 'obra') { await P.ela({ texto: 'Achei a obra ' + g.certo.obra.nome + ', mas ela não tem ' + (h.semItem || 'dados nesta área') + '.', bts: itens.length ? [['Ver as que têm', () => perguntarObra(P, { seguir: o => { q.obra = o; return rodar(h, it, q, P); }, todas: itens }, itens, 'Estas têm:')]] : [], naoGuardar: true }); return true; } } }
      if (achou.varias) { const n = contarDuvida(); if (n >= 2) return desistir(P, cru, { h }); await perguntarObra(P, { seguir: o => { duvidas = 0; q.obra = o; return rodar(h, it, q, P); }, todas: itens }, achou.varias, 'Achei mais de uma obra parecida. Qual delas?'); return true; }
      // a frase cita uma obra pelo nome ("obra do Botanique") e eu não reconheci: NÃO trocar pela obra da tela ou da conversa anterior
      const citada = !achou.certo && /\bobras? (d[oae]s?|em|no|na) ([A-ZÀ-Ú][\wÀ-ú]{2,}( [A-ZÀ-Ú][\wÀ-ú]+)*)/.exec(cru);
      if (citada && it.precisa === 'obra' && itens.length) {
        const n = contarDuvida(); if (n >= 2) return desistir(P, cru, { h });
        await perguntarObra(P, { seguir: o => { duvidas = 0; q.obra = o; return rodar(h, it, q, P); }, todas: itens }, itens, 'Não reconheci a obra “' + citada[2] + '” entre as que têm ' + (h.semItem || 'dados') + '. Qual delas?');
        return true;
      }
      if (achou.certo) q.obra = achou.certo;
      else if (ctx.obra) { q.obra = itens.find(i => i.chave === ctx.obra) || null; q.daTela = !!q.obra; }
      else if (op.continua && op.continua.obra && !/\b(outra|outro)\b/.test(t)) q.obra = itens.find(i => i.chave === op.continua.obra) || null;
      if (!q.obra && it.precisa === 'obra') {
        if (!itens.length) { await P.ela({ texto: 'Não achei nenhuma obra com ' + (h.semItem || 'dados') + ' na pasta da equipe.', naoGuardar: true }); return true; }
        const n = contarDuvida(); if (n >= 2) return desistir(P, cru, { h });
        await perguntarObra(P, { seguir: o => { duvidas = 0; q.obra = o; return rodar(h, it, q, P); }, todas: itens, extras: it.extrasSemObra ? it.extrasSemObra(q, P) : [] }, itens, it.perguntaObra || 'De qual obra?');
        return true;
      }
    }
    return rodar(h, it, q, P);
  }
  async function rodar(h, it, q, P) {
    duvidas = 0;
    // guarda o texto que ela mostrou, para o registro "dados" ter a resposta (antes ia vazio)
    let resposta = '';
    const P2 = Object.assign({}, P, { ela: o => { if (o && o.texto) resposta = (o.titulo ? o.titulo + ': ' : '') + o.texto; return P.ela(o); } });
    try {
      await it.responder(q, P2);
      D.lembrar(h.id, it.id, { obra: q.obra ? q.obra.chave : (q.ctx && q.ctx.obra) || '', mes: q.mes || '' });
      P.aprender({ tipo: 'dados', pergunta: q.texto, entendeu: h.id + ':' + it.id, alvo: q.obra ? q.obra.nome : '', mes: q.mes || '', resposta: resposta.slice(0, 3000) });
    } catch (e) {
      console.warn('Assistente (dados):', e);
      P.naoSei(q.texto, 'dados: erro ao ler (' + (e && e.message) + ')');
      await P.ela({ texto: 'Tentei ler os dados, mas deu um problema: ' + (e && e.message ? e.message : 'erro desconhecido') + '. Anotei para o Claude ver.' + (h.destino ? ' Se quiser, abro a tela.' : ''), bts: h.destino ? [['Abrir ' + h.nome, () => P.abrir(h.destino), true]] : [], naoGuardar: true });
    }
    return true;
  }
  D.executar = (habId, intId, texto, P, extra) => { const h = D.habs.find(x => x.id === habId), it = h && h.intencoes.find(x => x.id === intId); return it ? rodar(h, it, Object.assign({ texto, t: preparar(texto), mes: acharMes(preparar(texto)), ctx: {} }, extra || {}), P) : false; };

  /* ---------------- fazer algo DEPOIS de abrir outra tela ----------------
     Ex.: "abre o cronograma do SDA" → abre o Planejamento e, lá, a assistente abre a obra. Vale por 90 s. */
  const DEPOIS = 'uc.assistente.depois';
  D.irEDepois = (P, destinoId, acao, extra) => { try { sessionStorage.setItem(DEPOIS, JSON.stringify(Object.assign({ quando: Date.now() }, acao))); } catch (e) { } return P.abrir(destinoId, extra); };
  D.chegou = async P => {
    let a = null; try { a = JSON.parse(sessionStorage.getItem(DEPOIS) || 'null'); } catch (e) { }
    if (!a || Date.now() - a.quando > 90000) return;
    try { sessionStorage.removeItem(DEPOIS); } catch (e) { }
    const h = D.habs.find(x => x.id === a.hab);
    if (h && h.aoChegar) { try { await h.aoChegar(a, P); } catch (e) { console.warn('Assistente (depois de abrir):', e); } }
  };

  /* contagem de 3 s com Cancelar antes de fazer algo que grava (mesmo jeito do "Abrindo em 3…") */
  D.contagem = async (P, texto, rotulo, fazer) => {
    let cancelou = false, s = 3;
    const bol = await P.ela({ texto: texto, bts: [['Cancelar', () => { cancelou = true; P.ela({ texto: 'Cancelado. Não fiz nada.', naoGuardar: true }); }]], naoGuardar: true });
    const span = document.createElement('span'); span.className = 'ucx-cont'; span.textContent = '\n' + rotulo + ' em ' + s + '…';
    const bts = bol.querySelector('.ucx-bts'); bol.insertBefore(span, bts);
    await new Promise(ok => { const id = setInterval(() => { if (cancelou) { clearInterval(id); span.textContent = ' (cancelado)'; if (bts) bts.remove(); return ok(); } s--; if (s > 0) span.textContent = '\n' + rotulo + ' em ' + s + '…'; else { clearInterval(id); span.textContent = '\n' + rotulo + '…'; if (bts) bts.remove(); ok(); } }, 1000); });
    if (!cancelou) await fazer();
  };
})();
