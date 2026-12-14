/* =====================================================================
   ASSISTENTE URBA — botão flutuante de conversa (Produção Conectada)
   R00 07/12/2026 · R01 07/12/2026 (correções do teste feito por um agente de fora, que não conhecia o projeto)
   Precisa de: assistente-conhecimento.js carregado ANTES (os dados: telas, respostas, siglas, sugestões).
   O que faz (sem IA de verdade ainda, tudo dentro da página):
   - Botão no canto de baixo à direita (vai para a esquerda se a página tiver o "❔ Guia das telas"). Ctrl+K abre/fecha; Esc fecha.
   - Entende pedidos em linguagem natural, sem ligar para acento, maiúscula, plural ou pequeno erro de digitação.
     Palpite fraco (erro de digitação) → pergunta "Você quis dizer…?" antes de abrir.
   - Cumprimento + pedido na mesma frase ("bom dia, abre a apuração"), negação ("não quero abrir…"),
     dois pedidos numa frase ("abre a apuração e me explica CJI3"), "sim"/"não" para a pergunta anterior.
   - Abre a tela com contagem de 3 s e Cancelar de verdade.
   - Sem limite por login (decisão do Felipe, 07/12/2026): qualquer pessoa pede e ela responde.
     Quem abre uma tela passa pelo login da própria tela, como sempre.
   - Responde pela base e diz a fonte; 👍/👎 em cada resposta (o 👎 vai para a lista "não soube").
   - Voz: microfone (reconhecimento pt-BR do Edge) e resposta falada (se houver voz em português).
   - cerebroExterno(): ponto ÚNICO onde no futuro entra a IA por chave de API. Hoje não faz nada.
   Visual: tudo dentro de #ucaAssistente com classes "ucx-" (não briga com o CSS da página nem com o login, que usa "uca-").
   Aprender com o uso (07/12/2026): pedidos, "não sei", 👍/👎 e o que a pessoa ensina vão para a pasta da equipe pelo
   assistente-aprender.js (Banco de dados\_Comum\Assistente\Registros). "Como faço…": passo a passo na tela pelo
   assistente-ensinar.js + guia-teste-novo.js (modo ensinar, nada é gravado). No navegador: uc.assistente.* (localStorage / sessionStorage).
   Publicação: incluir este arquivo e o de conhecimento pelo pre-carregar.js (ver AVISOS de 07/12/2026).
   ===================================================================== */
(function () {
  'use strict';
  if (window.UCAssistente) return;                       // já carregado nesta página
  const K = window.UCAssistenteConhecimento;
  if (!K) { console.warn('Assistente: assistente-conhecimento.js não foi carregado antes.'); return; }

  /* ---------- raiz do projeto, descoberta pelo próprio endereço do script ---------- */
  const SRC = (document.currentScript && document.currentScript.src) || (function () {
    const s = document.querySelector('script[src*="assistente.js"]'); return s ? s.src : location.href; })();
  const RAIZ = new URL('../../', SRC).href;              // .../00 - Projeto Urba Conectada/
  const urlDe = caminho => new URL(encodeURI(caminho), RAIZ).href;

  /* ---------- guardar no navegador ---------- */
  const CH = { uso: 'uc.assistente.uso', naoSei: 'uc.assistente.naoSei', voz: 'uc.assistente.voz', conversa: 'uc.assistente.conversa', reabrir: 'uc.assistente.reabrir' };
  const ler = (k, padrao, onde) => { try { const v = (onde || localStorage).getItem(k); return v == null ? padrao : JSON.parse(v); } catch (e) { return padrao; } };
  const gravar = (k, v, onde) => { try { (onde || localStorage).setItem(k, JSON.stringify(v)); } catch (e) { } };
  const tirar = (k, onde) => { try { (onde || localStorage).removeItem(k); } catch (e) { } };

  /* ---------- texto: sem acento, minúsculo, só letras e números ---------- */
  const semAcento = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '');
  const norm = s => semAcento(s).toLowerCase().replace(/[^a-z0-9?]+/g, ' ').trim();
  const limpo = s => norm(s).replace(/\?/g, ' ').replace(/\s+/g, ' ').trim();
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const PARADAS = new Set(('a o as os de da do das dos e para pra pro pros por favor pf pfv me mim eu quero queria gostaria preciso ' +
    'tela modulo pagina na no nas nos em um uma umas uns la ai agora voce vc pode poderia consegue entao ' +
    'que qual quais como quando onde porque por significa sobre explica explique fala fale diz diga isso esse essa ' +
    'abrir abre abra abri ir va vai vamos leva levar leve mostrar mostra mostre entrar entra entre acessar acessa acesse ' +
    'ver veja olhar navegar voltar volta volte ate cade e sao era tem ter tenho seu sua').split(' '));
  const VERBOS = /\b(abrir|abre|abra|abri|ir|va|vamos|leva|levar|leve|me leva|mostrar|mostra|mostre|entrar|acessar|acessa|acesse|quero ver|ver o|ver a|ver os|ver as|navegar|ir para|ir pro|ir pra|cade)\b/;
  const PERG_FORTE = /(\bo que (e|sao|significa|quer dizer)\b|\bsignifica\b|\bquer dizer\b|\bexplica|\bdefini|\bdiferenca\b|\bpra que serve\b|\bpara que serve\b|\bcomo funciona\b|\bme fala (de|do|da|sobre)\b)/;
  /* raiz da palavra: plural e "-ções" (requisições → requisicao, contratos → contrato). Palavras curtas não mudam. */
  const raiz = w => w.length <= 4 ? w : w.replace(/coes$/, 'cao').replace(/oes$/, 'ao').replace(/aes$/, 'ao').replace(/([^s])s$/, '$1');
  const palavras = t => limpo(t).split(' ').filter(Boolean);
  const uteis = t => palavras(t).filter(p => !PARADAS.has(p)).map(raiz);

  function lev(a, b) {                                   // distância de edição (erros de digitação)
    if (a === b) return 0; const m = a.length, n = b.length; if (!m || !n) return m || n;
    let ant = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(ant[j] + 1, cur[j - 1] + 1, ant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); ant = cur; }
    return ant[n];
  }
  /* quanto uma palavra digitada parece com uma da base (0 a 1). Até 4 letras: só valem iguais ("hoje" não vira "home"). */
  function parece(dig, base) {
    if (dig === base) return 1;
    if (base.length < 5 || dig.length < 5) return 0;
    if (Math.min(dig.length, base.length) >= 6 && Math.abs(dig.length - base.length) <= 3 && (dig.startsWith(base) || base.startsWith(dig))) return 0.85;
    const d = lev(dig, base), lim = base.length >= 9 ? 2 : 1;
    return d <= lim ? 0.8 - (d - 1) * 0.1 : 0;
  }
  /* uma frase da base bate se TODAS as palavras úteis dela aparecem (parecidas) no texto.
     Frase feita só de palavras comuns ("de para") precisa aparecer inteira no texto. */
  function notaFrase(frase, toks, t) {
    const fp = uteis(frase);
    if (!fp.length) { const f = limpo(frase); return f && (' ' + t + ' ').includes(' ' + f + ' ') ? { n: 2 + f.length / 4, aprox: false } : { n: 0 }; }
    let n = 0, aprox = false;
    for (const p of fp) {
      let m = 0; for (const tk of toks) { const v = parece(tk, p); if (v > m) m = v; if (m === 1) break; }
      if (!m) return { n: 0, aprox: false };
      if (m < 1) aprox = true; n += m * (1 + p.length / 4);
    }
    return { n, aprox };
  }
  function melhor(lista, campos, toks, t) {
    const res = [];
    for (const item of lista) {
      let n = 0, aprox = false, batidas = 0;
      for (const campo of campos) for (const f of [].concat(item[campo] || [])) { const r = notaFrase(f, toks, t); if (r.n) { batidas++; if (r.n > n || (r.n === n && aprox && !r.aprox)) { n = r.n; aprox = r.aprox; } } }
      if (n) res.push({ item, n: n + Math.min(batidas - 1, 3) * 0.3, aprox });
    }
    return res.sort((a, b) => b.n - a.n);
  }

  /* ---------- sem limite por login (Felipe, 07/12/2026: "qualquer pessoa pode fazer o pedido e ele responde… não é pra limitar") ----------
     A assistente não bloqueia pedido nem resposta. Ao abrir uma tela, o login da PRÓPRIA tela continua valendo (UCAcesso.exigir dela).
     Só avisa, quando a pessoa ainda não entrou, que a tela pode pedir o e-mail. */
  function acesso(d) {
    let semLogin = false;
    try { const A = window.UCAcesso; semLogin = !!(d && d.modulo) && !(A && A.eu && A.eu()); } catch (e) { }
    return { ok: true, semLogin };
  }
  const destino = id => K.destinos.find(d => d.id === id);
  function telaAtual() {
    const aqui = decodeURIComponent(location.pathname);
    return K.destinos.filter(d => d.reconhecer && aqui.indexOf(d.reconhecer) >= 0).sort((a, b) => b.reconhecer.length - a.reconhecer.length)[0] || null;
  }
  function primeiroNome() { try { const u = window.UCAcesso && UCAcesso.eu && UCAcesso.eu(); return u && u.nome ? u.nome.split(' ')[0] : ''; } catch (e) { return ''; } }

  /* ---------- obras: pela sigla (escrita em MAIÚSCULA, ou sozinha na frase) ou pelo nome ---------- */
  const NOMES_OBRA = (() => { const m = {}; Object.keys(K.obras).forEach(s => { const n = limpo(K.obras[s]); if (!m[n] || s.length > m[n].length) m[n] = s; });
    const l = Object.keys(m).map(n => ({ n, sigla: m[n] }));
    // outros nomes da obra (ex.: "Moinho 2", "Exclusive Cuiabá" = Botanique Cuiabá) também acham a obra (07/12/2026)
    Object.keys(K.obrasOutrosNomes || {}).forEach(nome => { const s = m[limpo(nome)]; if (s) (K.obrasOutrosNomes[nome] || []).forEach(a => { const n = limpo(a); if (n.length >= 4 && !m[n]) l.push({ n, sigla: s }); }); });
    return l.sort((a, b) => b.n.length - a.n.length); })();
  /* "Também chamada de…": as outras siglas e os outros nomes da mesma obra */
  function outrosNomes(nome, sigla) {
    const sig = Object.keys(K.obras).filter(s => K.obras[s] === nome && s !== sigla);
    return sig.concat((K.obrasOutrosNomes || {})[nome] || []);
  }
  function obraNoTexto(texto) {
    const crus = semAcento(texto).split(/[^A-Za-z0-9]+/).filter(Boolean);
    const ut = uteis(texto);
    for (const c of crus) { const s = c.toUpperCase(); if (K.obras[s] && s.length >= 2 && (c === s || ut.length === 1)) return s; }
    const t = ' ' + limpo(texto) + ' ';
    for (const o of NOMES_OBRA) if (t.includes(' ' + o.n + ' ')) return o.sigla;
    return '';
  }

  /* =====================================================================
     ENTENDER: devolve o que fazer, sem fazer (UCAssistente.entender serve também para teste)
     ===================================================================== */
  const SOCIAL = /^(oi|ola|bom dia|boa tarde|boa noite|e ai|opa|hey|hello|obrigadao|obrigad[oa]|valeu|brigad[oa]|show|perfeito|otimo|massa|top|beleza|blz|legal)\b\s*(agora\s+)?/;
  const SIM = /^(sim|s|isso|isso mesmo|pode|pode ser|pode abrir|claro|ok|okay|confirmo|quero|esse|essa|exato|isso ai|manda|vai)$/;
  const NAO = /^(nao|n|nao quero|deixa|deixa pra la|esquece|cancela|cancelar|negativo|nenhum|nenhuma|nem)$/;

  /* "funciona" escrito com erro: "fucniona", "funcina", "funcioan" (letras trocadas ou uma a menos/a mais) — 10/12/2026 */
  const ordenar = w => w.split('').sort().join('');
  function falaFunciona(w) {
    if (!w || w[0] !== 'f' || w.length < 6) return false;
    return ['funciona', 'funcionam'].some(b => w === b || parece(w, b) > 0 || (w.length === b.length && ordenar(w) === ordenar(b)));
  }
  function entenderUm(texto) {
    const t = limpo(texto), toks = uteis(texto);
    const pergunta = PERG_FORTE.test(t), verbo = VERBOS.test(t);
    const dest = melhor(K.destinos, ['sinonimos', 'nome'], toks, t);
    const resp = melhor(K.respostas, ['chaves', 'titulo'], toks, t);
    const sigla = obraNoTexto(texto);
    const d1 = dest[0], r1 = resp[0];
    const aqui = telaAtual();
    const abrirOuConfirmar = () => {
      const empate = dest.filter(x => x.item.id !== d1.item.id && Math.abs(x.n - d1.n) < 0.05);
      if (empate.length) return { tipo: 'escolher', opcoes: [d1.item].concat(empate.slice(0, 2).map(x => x.item)), sigla };
      return { tipo: d1.aprox ? 'confirmar' : 'abrir', destino: d1.item, aprox: d1.aprox, sigla };
    };
    const responderR = () => ({ tipo: 'responder', resposta: r1.item, aprox: r1.aprox, outras: resp.slice(1, 3).filter(x => !x.aprox).map(x => x.item), sigla, alt: d1 && !d1.aprox ? d1.item : null });

    const comoQual = !verbo && /^(como|qual|quais|quanto|quantos|quantas|por que|porque|quando|quem)\b/.test(t);   // pergunta que a base ainda não responde
    if (sigla && r1 && !r1.aprox && !verbo) return responderR();                   // "qual o AMP da SDA?"
    if (verbo && !pergunta && d1) return abrirOuConfirmar();                         // "abre o gerencial"
    // "como funciona o módulo de rateio?": fala do MÓDULO, então vai a explicação da tela (visaoGeral), não a definição do termo (10/12/2026)
    const sobreFuncionar = /\b(serve|servem|funcionamento)\b/.test(t) || t.split(' ').some(falaFunciona);
    if (r1 && sobreFuncionar && /\b(modulo|tela|ferramenta|pagina)\b/.test(t)) {
      const alvoTela = r1.item.visaoGeral || r1.item.abrir || (d1 && !d1.aprox && d1.item.id);
      const v = alvoTela && K.respostas.find(x => x.visaoGeral === alvoTela);
      if (v) return { tipo: 'responder', resposta: v, aprox: false, outras: [], sigla, alt: null };
    }
    if (pergunta && r1) return responderR();                                         // "o que é CJI3?", "quero ver o que é CJI3"
    if (d1 && r1) {
      if (aqui && d1.item.id === aqui.id) return responderR();                       // já está na tela: explica
      if (!r1.aprox && (d1.aprox || r1.n >= d1.n || toks.length === 1)) return responderR();   // "CJI3", "tendência", "medição": explica + botão Abrir
      if (comoQual) return d1.aprox ? { tipo: 'naoEntendi' } : { tipo: 'descrever', destino: d1.item };
      return abrirOuConfirmar();
    }
    if (d1 && comoQual) return d1.aprox ? { tipo: 'naoEntendi' } : { tipo: 'descrever', destino: d1.item };   // "como apago uma linha da apuração?"
    if (d1) return abrirOuConfirmar();
    // "como é que ele funciona?", "pra que serve isso?" sem dizer o nome: é sobre a tela aberta (10/12/2026)
    if (aqui && (!r1 || r1.aprox) && (/\b(serve|servem|funcionamento)\b/.test(t) || t.split(' ').some(falaFunciona)) &&/\b(ele|ela|isso|isto|esse|essa|este|esta|aqui|tela|modulo|pagina|ferramenta)\b/.test(t)) {
      const v = K.respostas.find(x => x.visaoGeral === aqui.id) || K.respostas.find(x => x.id === aqui.id) || K.respostas.find(x => x.abrir === aqui.id);
      if (v) return { tipo: 'responder', resposta: v, aprox: false, outras: [], sigla, alt: null };
    }
    if (r1) return responderR();
    if (sigla) return { tipo: 'obra', sigla, nome: K.obras[sigla] };
    if (/\bajuda\b|\bhelp\b/.test(t)) return { tipo: 'ajuda' };
    return { tipo: 'naoEntendi' };
  }
  const confiavel = r => (r.tipo === 'abrir' || r.tipo === 'responder') && !r.aprox;
  const chave = r => r.tipo + ':' + (r.destino ? r.destino.id : r.resposta ? r.resposta.id : '');

  function entender(texto) {
    let t = norm(texto);
    if (!t.replace(/\?/g, '').trim()) return /[^\s]/.test(String(texto)) ? { tipo: 'semTexto' } : { tipo: 'vazio' };
    t = t.replace(/\?/g, ' ').replace(/\s+/g, ' ').trim();

    // cumprimento ou agradecimento no começo: responde E continua com o resto da frase
    let social = '', resto = String(texto).trim();
    const ms = SOCIAL.exec(t);
    if (ms) {
      social = /^(obrigad|valeu|brigad)/.test(ms[1]) ? 'obrigado' : /^(oi|ola|bom dia|boa tarde|boa noite|e ai|opa|hey|hello)$/.test(ms[1]) ? ms[1] : 'elogio';
      const sobra = t.slice(ms[0].length).trim();
      // "show", "massa", "top"… só contam como elogio sozinhos ou com pontuação/"agora" depois ("massa salarial" não é elogio)
      if (social === 'elogio' && sobra && !ms[2] && !/^\s*[^\s,!.;:]+\s*[,!.;:]/.test(semAcento(texto))) social = '';
      else {
        if (!sobra) return { tipo: social === 'obrigado' ? 'agradecer' : social === 'elogio' ? 'elogio' : 'saudacao', social };
        // tira do texto original as mesmas palavras do começo
        const n = ms[0].trim().split(' ').length; resto = String(texto).trim().split(/[\s,!.;:]+/).filter(Boolean).slice(n).join(' ');
        t = sobra;
      }
    }
    const r = entenderFrase(resto, t);
    if (social) r.social = social;
    return r;
  }
  function entenderFrase(texto, t) {
    if (/^(ajuda|help|socorro|comandos|menu)$/.test(t) || /(o que (voce|vc) (sabe|faz|pode)|como (te|voce|vc) uso|o que (eu )?posso (pedir|perguntar|fazer))/.test(t)) return { tipo: 'ajuda' };
    if (/^(quem (e|es) (voce|vc|tu)|(voce|vc) e (uma |um )?(ia|robo|bot|maquina|inteligencia artificial|humana?|pessoa|gente)|qual (e )?(o )?seu nome|como (voce|vc) se chama|seu nome)$/.test(t)) return { tipo: 'quemSou' };
    if (/^(tchau|ate mais|ate logo|ate amanha|falou|fui|bye)$/.test(t)) return { tipo: 'tchau' };
    if (/^(tudo bem|tudo bom|como vai|como (voce|vc) esta|tudo certo|e ai tudo bem)$/.test(t)) return { tipo: 'tudoBem' };
    if (/(nao soube|nao sabe|nao sabia|perguntas (guardadas|sem resposta)|nao respondeu|lista de perguntas)/.test(t)) return { tipo: 'naoSei' };
    if (/^(limpa|limpar|apaga|apagar|zera|zerar)( a| o| essa| esta| toda a)? (conversa|historico|chat|mensagens)$/.test(t)) return { tipo: 'limpar' };
    if (/(que dia e hoje|data de hoje|que horas|hora agora|dia de hoje|que dia e)/.test(t)) return { tipo: 'data' };
    if (/^(voltar|volta|volte|retornar)( (para|pra|a|ao|na))?( (a|o))?( (pagina|tela))?( anterior)?$/.test(t) || /\b(pagina|tela) anterior\b/.test(t)) return { tipo: 'voltar' };
    if (/\b(nao|nem)\s+(quero|preciso|precisa|vou|abre|abra|abrir|abrira|e pra|e para|precisava|queria)\b/.test(t)) return { tipo: 'negar' };
    if (SIM.test(t) || NAO.test(t)) return { tipo: 'simSolto' };

    // dois pedidos numa frase: "abre a apuração e me explica CJI3". Cada parte depois da 1ª precisa do seu verbo ou pergunta.
    const partes = String(texto).split(/\s*(?:,|;|\s+e\s+depois\s+|\s+depois\s+|\s+e\s+tamb[eé]m\s+|\s+al[eé]m\s+disso\s+|\s+e\s+)\s*/i).filter(p => /[a-z0-9]/i.test(semAcento(p)));
    if (partes.length >= 2 && partes.length <= 4) {
      const itens = [], vistas = new Set();
      partes.forEach((p, i) => {
        const tp = limpo(p);
        if (i > 0 && !VERBOS.test(tp) && !PERG_FORTE.test(tp) && !/\b(o que|qual|quais|como)\b/.test(tp)) return;
        const r = entenderUm(p); if (confiavel(r) && !vistas.has(chave(r))) { vistas.add(chave(r)); itens.push(r); }
      });
      if (itens.length >= 2) return { tipo: 'varios', itens };
    }
    return entenderUm(texto);
  }

  /* =====================================================================
     CÉREBRO EXTERNO — ponto único da IA de verdade (FUTURO, hoje DESLIGADO)
     Recebe a pergunta e o contexto (tela, histórico curto) e devolve um texto ou null.
     Como vai funcionar: a página chama um INTERMEDIÁRIO SEGURO da empresa (K.ia.endereco), que guarda a chave
     da API e conversa com a IA. A chave NUNCA fica aqui nem no HTML: quem abre a página veria a chave.
     Enquanto K.ia.ligada for false, não faz nada e a assistente responde só pela base.
     ===================================================================== */
  async function cerebroExterno(pergunta, contexto) {
    if (!K.ia || !K.ia.ligada || !K.ia.endereco) return null;
    /* Exemplo do que entrará aqui (não ligado):
       const r = await fetch(K.ia.endereco, { method: 'POST', headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify({ pergunta, contexto }) });
       if (!r.ok) return null; const j = await r.json(); return j.texto || null; */
    return null;
  }

  /* =====================================================================
     TELA (tudo dentro de #ucaAssistente; classes "ucx-")
     ===================================================================== */
  const R = '#ucaAssistente ';
  const css = `
  ${R}button,${R}input{all:unset;box-sizing:border-box;font-family:"Segoe UI",system-ui,sans-serif}
  ${R}button{cursor:pointer}
  ${R}*,${R}*::before,${R}*::after{box-sizing:border-box}
  /* botão flutuante (10/12/2026, pedido do Felipe: "cara de IA com o logo da Urba" e móvel):
     bolinha com o símbolo da Urba, anel colorido girando devagar e faísca de IA; arrasta para qualquer canto e lembra o lugar */
  ${R}.ucx-flut{position:fixed;right:22px;bottom:22px;z-index:9992;width:60px;height:60px;padding:0;border-radius:50%;display:block;color:#fff;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;box-shadow:0 8px 22px rgba(25,80,66,.35),0 2px 6px rgba(0,0,0,.18);transition:transform .18s,box-shadow .18s}
  ${R}.ucx-flut:hover{transform:scale(1.07);box-shadow:0 10px 28px rgba(25,80,66,.45),0 0 0 6px rgba(253,185,19,.18)}
  #ucaAssistente.ucx-arrastando .ucx-flut{cursor:grabbing;transform:scale(1.1);transition:none}
  ${R}.ucx-flut:focus-visible,${R}.ucx-pain button:focus-visible{outline:3px solid #F39530;outline-offset:3px}
  ${R}.ucx-anel{position:absolute;inset:0;border-radius:50%;background:conic-gradient(#009C73,#2F6E5A,#FDB913,#F39530,#009C73);animation:ucx-gira 7s linear infinite}
  ${R}.ucx-miolo{position:absolute;inset:3px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 34% 28%,#fff 0,#FFF9F2 48%,#EAF3EE 100%)}
  ${R}.ucx-marca{width:34px;height:28px;margin-top:2px;filter:drop-shadow(0 1px 1px rgba(25,80,66,.2))}
  ${R}.ucx-faisca{position:absolute;right:-3px;top:-3px;width:22px;height:22px;border-radius:50%;background:#195042;border:2px solid #fff;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 5px rgba(0,0,0,.25)}
  ${R}.ucx-faisca svg{width:13px;height:13px;animation:ucx-brilha 2.6s ease-in-out infinite}
  /* rótulo aparece ao passar o mouse, do lado de dentro da tela */
  ${R}.ucx-rot{position:absolute;right:calc(100% + 10px);top:50%;transform:translateY(-50%) translateX(6px);opacity:0;pointer-events:none;white-space:nowrap;display:flex;flex-direction:column;gap:3px;padding:7px 11px;border-radius:10px;background:#195042;border-bottom:2px solid #F39530;box-shadow:0 6px 18px rgba(0,0,0,.22);text-align:left;transition:opacity .15s,transform .15s}
  #ucaAssistente.ucx-rot-dir .ucx-rot{right:auto;left:calc(100% + 10px);transform:translateY(-50%) translateX(-6px)}
  ${R}.ucx-flut:hover .ucx-rot,${R}.ucx-flut:focus-visible .ucx-rot{opacity:1;transform:translateY(-50%)}
  #ucaAssistente.ucx-arrastando .ucx-rot,${R}.ucx-flut[aria-expanded="true"] .ucx-rot{opacity:0!important}
  ${R}.ucx-rot b{font:700 13.5px/1 "Segoe UI",system-ui,sans-serif;color:#fff}
  ${R}.ucx-rot small{font:600 11px/1.2 "Segoe UI",system-ui,sans-serif;color:#CFE0D3}
  ${R}.ucx-rot kbd{font:600 10px "Segoe UI",system-ui,sans-serif;padding:1px 4px;border-radius:4px;background:rgba(255,255,255,.16);color:#F8B707}
  @keyframes ucx-gira{to{transform:rotate(360deg)}}
  @keyframes ucx-brilha{0%,100%{transform:scale(1) rotate(0);opacity:1}50%{transform:scale(.75) rotate(45deg);opacity:.8}}
  /* pulsa até o primeiro clique (pedido do Felipe, 09/12/2026) */
  #ucaAssistente.ucx-novo .ucx-flut{animation:ucx-pulso 1.9s ease-out infinite}
  @keyframes ucx-pulso{0%{box-shadow:0 8px 22px rgba(25,80,66,.35),0 0 0 0 rgba(243,149,48,.8)}70%{box-shadow:0 8px 22px rgba(25,80,66,.35),0 0 0 18px rgba(243,149,48,0)}100%{box-shadow:0 8px 22px rgba(25,80,66,.35),0 0 0 0 rgba(243,149,48,0)}}
  @keyframes ucx-pisca{0%,100%{box-shadow:0 8px 22px rgba(25,80,66,.35),0 0 0 4px rgba(243,149,48,.9)}50%{box-shadow:0 8px 22px rgba(25,80,66,.35),0 0 0 4px rgba(243,149,48,.15)}}
  @media (prefers-reduced-motion:reduce){#ucaAssistente.ucx-novo .ucx-flut{animation:ucx-pisca 1.9s ease-in-out infinite}${R}.ucx-anel,${R}.ucx-faisca svg{animation:none}${R}.ucx-flut:hover{transform:none}}
  #ucaAssistente.ucx-esq .ucx-flut,#ucaAssistente.ucx-esq .ucx-pain{right:auto;left:22px}
  ${R}.ucx-pain{position:fixed;right:18px;bottom:86px;z-index:9993;width:min(400px,calc(100vw - 36px));height:min(76vh,620px);display:flex;flex-direction:column;background:#fff;color:#24352F;border:1px solid #d7e3dc;border-radius:16px;box-shadow:0 14px 44px rgba(0,0,0,.28);font:13.5px/1.45 "Segoe UI",system-ui,sans-serif;overflow:hidden;text-align:left}
  ${R}.ucx-pain[hidden],${R}.ucx-flut[hidden]{display:none!important}
  ${R}.ucx-cab{display:flex;align-items:center;gap:10px;padding:10px 12px;background:#195042;color:#fff;border-bottom:2px solid #F39530}
  ${R}.ucx-cab img{height:20px;width:auto}
  ${R}.ucx-tit{display:flex;flex-direction:column;line-height:1.2}
  ${R}.ucx-tit b{font-size:14px}
  ${R}.ucx-tit small{opacity:.85;font-size:11.5px}
  ${R}.ucx-acoes{margin-left:auto;display:flex;gap:6px}
  ${R}.ucx-cab button{display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.16);color:#fff;width:30px;height:30px;border-radius:50%;font-size:15px;line-height:1}
  ${R}.ucx-cab button:hover{background:rgba(255,255,255,.3)}
  ${R}.ucx-cab button[aria-pressed="true"]{background:#F39530}
  ${R}.ucx-cab button[disabled]{opacity:.4;cursor:default}
  ${R}.ucx-msgs{position:relative;flex:1;overflow:auto;padding:12px;background:#FAF7F3;display:flex;flex-direction:column;gap:8px}
  ${R}.ucx-m{max-width:88%;padding:8px 11px;border-radius:12px;white-space:pre-wrap;word-wrap:break-word;display:block}
  ${R}.ucx-m.ucx-pessoa{align-self:flex-end;background:#195042;color:#fff;border-bottom-right-radius:4px}
  ${R}.ucx-m.ucx-assist{align-self:flex-start;background:#fff;border:1px solid #e3ebe6;border-bottom-left-radius:4px;color:#24352F}
  ${R}.ucx-t{display:block;color:#195042;font-weight:700;margin-bottom:2px}
  ${R}.ucx-fonte{display:block;margin-top:6px;font-size:11.5px;color:#5f6b65}
  ${R}.ucx-fonte::before{content:"";display:inline-block;width:1em;height:1em;vertical-align:-.14em;background-color:currentColor;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 16 16%22 fill=%22none%22 stroke=%22%23000%22 stroke-width=%221.8%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22%3E%3Cpath d=%22M12.4 7.6L8 12a3 3 0 0 1-4.2-4.2l5-5a2 2 0 0 1 2.8 2.8l-5 5a1 1 0 0 1-1.4-1.4L9.6 4.8%22/%3E%3C/svg%3E") center/contain no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 16 16%22 fill=%22none%22 stroke=%22%23000%22 stroke-width=%221.8%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22%3E%3Cpath d=%22M12.4 7.6L8 12a3 3 0 0 1-4.2-4.2l5-5a2 2 0 0 1 2.8 2.8l-5 5a1 1 0 0 1-1.4-1.4L9.6 4.8%22/%3E%3C/svg%3E") center/contain no-repeat;margin-right:.3em}
  ${R}.ucx-bts{display:flex;flex-wrap:wrap;gap:6px;margin-top:7px;white-space:normal}
  ${R}.ucx-bts button,${R}.ucx-sug button{border:1px solid #cfded6;background:#f4f8f6;color:#195042;border-radius:999px;padding:4px 10px;font:600 12px/1.3 "Segoe UI",system-ui,sans-serif}
  ${R}.ucx-bts button.ucx-forte{background:#F39530;border-color:#F39530;color:#fff}
  ${R}.ucx-bts button:hover,${R}.ucx-sug button:hover{background:#e6f0ea}
  ${R}.ucx-bts button.ucx-forte:hover{background:#e0841f}
  ${R}.ucx-nota-r{display:flex;gap:4px;align-items:center;margin-top:6px;font-size:11.5px;color:#5f6b65;white-space:normal}
  ${R}.ucx-nota-r button{padding:1px 6px;border-radius:8px;font-size:13px;line-height:1.3}
  ${R}.ucx-nota-r button:hover{background:#eef3f0}
  ${R}.ucx-cont{font-weight:700;color:#B4402F}
  ${R}.ucx-dig{display:inline-flex;gap:4px;align-items:center}
  ${R}.ucx-dig i{width:6px;height:6px;border-radius:50%;background:#7FA58F;animation:ucx-pula 1s infinite}
  ${R}.ucx-dig i:nth-child(2){animation-delay:.15s}${R}.ucx-dig i:nth-child(3){animation-delay:.3s}
  @keyframes ucx-pula{0%,60%,100%{transform:translateY(0);opacity:.5}30%{transform:translateY(-4px);opacity:1}}
  ${R}.ucx-sug{display:flex;gap:6px;overflow-x:auto;padding:8px 12px 2px;background:#fff;border-top:1px solid #edf2ef;scrollbar-width:thin}
  ${R}.ucx-sug button{white-space:nowrap;flex:none}
  ${R}.ucx-sug .ucx-fav::before{content:"";display:inline-block;width:1em;height:1em;vertical-align:-.14em;background-color:currentColor;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 16 16%22 fill=%22none%22 stroke=%22%23000%22 stroke-width=%221.8%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22%3E%3Cpath d=%22M8 1.9l1.8 3.8 4.1.6-3 2.8.7 4.1L8 11.3l-3.6 1.9.7-4.1-3-2.8 4.1-.6z%22/%3E%3C/svg%3E") center/contain no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 16 16%22 fill=%22none%22 stroke=%22%23000%22 stroke-width=%221.8%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22%3E%3Cpath d=%22M8 1.9l1.8 3.8 4.1.6-3 2.8.7 4.1L8 11.3l-3.6 1.9.7-4.1-3-2.8 4.1-.6z%22/%3E%3C/svg%3E") center/contain no-repeat;margin-right:.3em;color:#F39530}
  ${R}.ucx-rod{display:flex;gap:6px;padding:8px 12px 10px;background:#fff}
  ${R}.ucx-rod input{flex:1;min-width:0;border:1px solid #cfded6;border-radius:999px;padding:8px 12px;font:13.5px "Segoe UI",system-ui,sans-serif;color:#24352F;background:#fff}
  ${R}.ucx-rod input:focus{border-color:#2F6E5A;box-shadow:0 0 0 3px rgba(47,110,90,.15)}
  ${R}.ucx-rod button{display:flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:50%;background:#195042;color:#fff;font-size:16px;flex:none}
  ${R}.ucx-rod button:hover{background:#2F6E5A}
  ${R}.ucx-rod button.ucx-ouvindo{background:#c0392b;animation:ucx-ouve 1.2s infinite}
  ${R}.ucx-rod button[disabled]{opacity:.4;cursor:default}
  @keyframes ucx-ouve{0%{box-shadow:0 0 0 0 rgba(192,57,43,.5)}100%{box-shadow:0 0 0 10px rgba(192,57,43,0)}}
  ${R}.ucx-nota{padding:0 12px 8px;background:#fff;font-size:11px;color:#5f6b65}
  @media (max-width:600px),(pointer:coarse){${R}.ucx-rot kbd{display:none}}`;
  const st = document.createElement('style'); st.id = 'ucxEstilo'; st.textContent = css; document.head.appendChild(st);

  /* selo (10/12/2026): anel colorido girando + símbolo colorido oficial da Urba (assets/urba-logo-cor.svg) + faísca de IA */
  const SELO = '<span class="ucx-anel" aria-hidden="true"></span><span class="ucx-miolo" aria-hidden="true">' +
    '<svg class="ucx-marca" viewBox="0 0 183.6 152.4"><defs><linearGradient id="ucxGrad" gradientUnits="userSpaceOnUse" x1="81.15" y1="120.32" x2="169.29" y2="32.18"><stop offset="0" stop-color="#F68B28"/><stop offset="1" stop-color="#FDB913"/></linearGradient></defs>' +
    '<path fill="url(#ucxGrad)" d="M114.7,3.9l-42,36.7c-3.5,3-5.5,7.4-5.5,12v47.2c0,8.8,7.2,16,16,16h83.9c8.8,0,16-7.2,16-16V52.7c0-4.6-2-9-5.5-12l-42-36.7c-3-2.6-6.8-3.9-10.5-3.9C121.5,0,117.7,1.3,114.7,3.9"/>' +
    '<path fill="#009C73" d="M124.7,150.3c14.2,0,25.7-11.5,25.7-25.7V69c0-7.4-3.2-14.5-8.8-19.4L92.2,6.3c-9.7-8.4-24.2-8.4-33.9,0L8.8,49.6C3.2,54.5,0,61.5,0,69v55.6c0,14.2,11.5,25.7,25.7,25.7H124.7 M75.2,13.8c2.8,0,5.6,1,7.8,2.9L132.5,60c2.6,2.3,4.1,5.5,4.1,9v55.6c0,6.6-5.3,11.9-11.9,11.9H25.7c-6.6,0-11.9-5.3-11.9-11.9V69c0-3.4,1.5-6.7,4.1-9l49.5-43.2C69.6,14.8,72.4,13.8,75.2,13.8"/></svg>' +
    '</span><span class="ucx-faisca" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M8 .8c.5 3.6 1.6 4.7 5.2 5.2v.1c-3.6.5-4.7 1.6-5.2 5.2h-.1C7.4 7.7 6.3 6.6 2.7 6.1V6C6.3 5.5 7.4 4.4 7.9.8z" fill="#F8B707"/><path d="M12.6 10.4c.2 1.5.7 2 2.2 2.2-1.5.2-2 .7-2.2 2.2-.2-1.5-.7-2-2.2-2.2 1.5-.2 2-.7 2.2-2.2z" fill="#fff"/></svg></span>';
  const PLACEHOLDER = 'Ex.: abrir a apuração · o que é CJI3?';
  const raizUI = document.createElement('div'); raizUI.id = 'ucaAssistente';
  raizUI.innerHTML =
    '<button type="button" class="ucx-flut" id="ucaBotao" aria-label="Assistente da Produção Conectada (Ctrl+K). Arraste para mudar de lugar; Alt+setas também move." aria-haspopup="dialog" aria-controls="ucaPainel" aria-expanded="false">' + SELO + '<span class="ucx-rot" aria-hidden="true"><b>Assistente Urba</b><small>Pergunte ou peça uma tela · <kbd>Ctrl K</kbd></small><small>Arraste para mudar de lugar</small></span></button>' +
    '<div class="ucx-pain" id="ucaPainel" role="dialog" aria-label="Assistente Urba" hidden>' +
      '<div class="ucx-cab"><img src="' + urlDe('Planejamento e Controle/assets/urba-logo-branco.svg') + '" alt="Urba">' +
        '<div class="ucx-tit"><b>' + esc(K.nome) + '</b><small id="ucaOnde">Produção Conectada</small></div>' +
        '<div class="ucx-acoes"><button type="button" id="ucaVoz" aria-label="Responder falando" title="Responder falando" aria-pressed="false">🔈</button>' +
        '<button type="button" id="ucaFechar" aria-label="Fechar a assistente" title="Fechar (Esc)">✕</button></div></div>' +
      '<div class="ucx-msgs" id="ucaMensagens" aria-live="polite"></div>' +
      '<div class="ucx-sug" id="ucaSugestoes" aria-label="Sugestões"></div>' +
      '<form class="ucx-rod" id="ucaForm" autocomplete="off"><input id="ucaEntrada" type="text" placeholder="' + PLACEHOLDER + '" aria-label="Escreva o seu pedido">' +
        '<button type="button" id="ucaMic" aria-label="Falar pelo microfone" title="Falar pelo microfone">🎤</button><button type="submit" id="ucaEnviar" aria-label="Enviar" title="Enviar">➤</button></form>' +
      '<div class="ucx-nota" id="ucaNota" title="O que você pergunta, o que ela responde e o 👍/👎 vão para a pasta da equipe (Banco de dados\\_Comum\\Assistente). O Claude revisa e ensina a assistente.">💡 Suas perguntas e respostas ajudam a assistente a aprender · ' + esc(K.versao) + '</div>' +
    '</div>';
  (document.body || document.documentElement).appendChild(raizUI);

  const $ = id => document.getElementById(id);
  const ui = { btn: $('ucaBotao'), pain: $('ucaPainel'), msgs: $('ucaMensagens'), sug: $('ucaSugestoes'), form: $('ucaForm'), ent: $('ucaEntrada'),
    mic: $('ucaMic'), voz: $('ucaVoz'), fechar: $('ucaFechar'), onde: $('ucaOnde') };

  // não brigar de lugar com o "❔ Guia das telas" (canto de baixo à direita)
  const lado = () => raizUI.classList.toggle('ucx-esq', !!document.querySelector('.pg-guia-btn,.pg-guia-pain'));
  lado(); setTimeout(lado, 1500);

  /* ---------- botão móvel (10/12/2026): arrasta com o mouse/dedo ou Alt+setas; o lugar fica guardado neste navegador ---------- */
  const CH_POS = 'uc.assistente.pos';
  let pos = ler(CH_POS, null);                       // { x, y } = canto de cima à esquerda do botão, em pixels
  const MARGEM = 8;
  function prender(p) {
    const w = ui.btn.offsetWidth || 60, h = ui.btn.offsetHeight || 60;
    return { x: Math.round(Math.min(Math.max(MARGEM, p.x), innerWidth - w - MARGEM)), y: Math.round(Math.min(Math.max(MARGEM, p.y), innerHeight - h - MARGEM)) };
  }
  function posicionarPainel() {
    const r = ui.btn.getBoundingClientRect();
    raizUI.classList.toggle('ucx-rot-dir', r.left + r.width / 2 < innerWidth / 2);   // rótulo do lado de dentro da tela
    if (ui.pain.hidden) return;
    const pw = ui.pain.offsetWidth, ph = ui.pain.offsetHeight, folga = 12;
    let x = (r.left + r.width / 2 > innerWidth / 2) ? r.right - pw : r.left;
    let y = (r.top - folga - ph >= MARGEM) ? r.top - folga - ph : (r.bottom + folga + ph <= innerHeight - MARGEM ? r.bottom + folga : innerHeight - ph - MARGEM);
    x = Math.min(Math.max(MARGEM, x), innerWidth - pw - MARGEM); y = Math.max(MARGEM, y);
    Object.assign(ui.pain.style, { left: x + 'px', top: y + 'px', right: 'auto', bottom: 'auto' });
  }
  function aplicarPos() {
    if (pos) { pos = prender(pos); Object.assign(ui.btn.style, { left: pos.x + 'px', top: pos.y + 'px', right: 'auto', bottom: 'auto' }); }
    else ['left', 'top', 'right', 'bottom'].forEach(k => ui.btn.style[k] = '');
    posicionarPainel();
  }
  aplicarPos();
  addEventListener('resize', aplicarPos);
  let arr = null, arrastou = false;
  ui.btn.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    const r = ui.btn.getBoundingClientRect();
    arr = { dx: e.clientX - r.left, dy: e.clientY - r.top, x0: e.clientX, y0: e.clientY }; arrastou = false;
    try { ui.btn.setPointerCapture(e.pointerId); } catch (er) { }
  });
  ui.btn.addEventListener('pointermove', e => {
    if (!arr) return;
    if (!arrastou && Math.hypot(e.clientX - arr.x0, e.clientY - arr.y0) < 6) return;   // tremidinha do clique não conta
    if (!arrastou) { arrastou = true; raizUI.classList.add('ucx-arrastando'); }
    pos = { x: e.clientX - arr.dx, y: e.clientY - arr.dy }; aplicarPos();
  });
  const soltar = () => {
    if (!arr) return; arr = null;
    if (arrastou) { raizUI.classList.remove('ucx-arrastando'); gravar(CH_POS, pos); }
  };
  ui.btn.addEventListener('pointerup', soltar); ui.btn.addEventListener('pointercancel', soltar);
  ui.btn.addEventListener('keydown', e => {                // Alt+setas move; Alt+0 volta ao canto de baixo
    if (!e.altKey) return;
    const passo = e.shiftKey ? 60 : 20, d = { ArrowLeft: [-passo, 0], ArrowRight: [passo, 0], ArrowUp: [0, -passo], ArrowDown: [0, passo] }[e.key];
    if (e.key === '0') { e.preventDefault(); pos = null; tirar(CH_POS); aplicarPos(); return; }
    if (!d) return;
    e.preventDefault(); const r = ui.btn.getBoundingClientRect();
    pos = { x: r.left + d[0], y: r.top + d[1] }; aplicarPos(); gravar(CH_POS, pos);
  });

  const aqui = telaAtual();
  ui.onde.textContent = aqui ? 'Você está em: ' + aqui.nome : 'Produção Conectada';

  /* ---------- conversa ---------- */
  let conversa = ler(CH.conversa, [], sessionStorage);
  const guardarConversa = () => gravar(CH.conversa, conversa.slice(-30), sessionStorage);
  function rolar(d) {           // resposta comprida: mostra o começo dela; curta: vai até o fim
    if (d && d.offsetHeight > ui.msgs.clientHeight * 0.75) ui.msgs.scrollTop = Math.max(0, d.offsetTop - 8);
    else ui.msgs.scrollTop = ui.msgs.scrollHeight;
  }
  function bolha(quem, html) {
    const d = document.createElement('div'); d.className = 'ucx-m ' + (quem === 'eu' ? 'ucx-pessoa' : 'ucx-assist'); d.innerHTML = html;
    ui.msgs.appendChild(d); rolar(d); return d;
  }
  const htmlResp = r => (r.titulo ? '<b class="ucx-t">' + esc(r.titulo) + '</b>' : '') + esc(r.texto || '') + (r.fonte ? '<span class="ucx-fonte">Fonte: ' + esc(r.fonte) + '</span>' : '');
  /* lista de [texto, função, forte?]. r = a resposta onde os botões aparecem.
     Cada clique vira um registro "clique" (Felipe, 09/12/2026: "precisa registrar as ações no botão pra você saber o que foi conversado"):
     o botão clicado, o que a assistente tinha perguntado e o último pedido da pessoa. */
  function botoes(lista, r) {
    const w = document.createElement('div'); w.className = 'ucx-bts';
    const ultimoPedido = () => { const m = conversa.filter(x => x.q === 'eu').pop(); return m ? m.t : ''; };
    lista.forEach(([txt, fn, forte]) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = txt; if (forte) b.className = 'ucx-forte';
      b.onclick = ev => {
        aprender({ tipo: 'clique', botao: String(txt), pergunta: ultimoPedido(), resposta: r ? ((r.titulo ? r.titulo + ': ' : '') + (r.texto || '')) : '',
          opcoes: lista.map(x => String(x[0])).slice(0, 30) });
        return fn(ev);
      };
      w.appendChild(b);
    });
    return w;
  }
  function eu(texto) { bolha('eu', esc(texto)); conversa.push({ q: 'eu', t: texto }); guardarConversa(); }
  /* resposta: { titulo, texto, fonte, bts:[[txt,fn,forte]], avaliar, naoGuardar } — com "digitando…" antes, do tamanho da resposta */
  function ela(r) {
    return new Promise(ok => {
      const dig = bolha('ela', '<span class="ucx-dig" aria-label="digitando"><i></i><i></i><i></i></span>');
      const espera = Math.min(1200, 300 + (r.texto || '').length * 3);
      setTimeout(() => {
        dig.innerHTML = htmlResp(r);
        if (r.bts && r.bts.length) dig.appendChild(botoes(r.bts, r));
        if (r.avaliar) dig.appendChild(avaliacao(r.avaliar));
        rolar(dig);
        if (!r.naoGuardar) { conversa.push({ q: 'ela', ti: r.titulo || '', t: r.texto || '', f: r.fonte || '' }); guardarConversa(); }
        falar((r.titulo ? r.titulo + '. ' : '') + (r.texto || ''));
        ok(dig);
      }, espera);
    });
  }
  /* 👍 / 👎 em cada resposta da base. 👎 vai para a lista do que ela não soube. */
  function avaliacao(info) {
    const w = document.createElement('div'); w.className = 'ucx-nota-r';
    w.innerHTML = '<span>Ajudou?</span>';
    const fim = txt => { w.innerHTML = '<span>' + esc(txt) + '</span>'; };
    const sim = document.createElement('button'); sim.type = 'button'; sim.textContent = '👍'; sim.setAttribute('aria-label', 'Ajudou');
    const nao = document.createElement('button'); nao.type = 'button'; nao.textContent = '👎'; nao.setAttribute('aria-label', 'Não ajudou');
    sim.onclick = () => { aprender({ tipo: 'avaliacao', nota: 'bom', pergunta: info.pergunta, sobre: info.titulo }); fim('Obrigada pelo retorno.'); };
    nao.onclick = () => {
      guardarNaoSei(info.pergunta, 'resposta não ajudou: ' + info.titulo);
      aprender({ tipo: 'avaliacao', nota: 'ruim', pergunta: info.pergunta, sobre: info.titulo });
      fim('Anotei para melhorar esta resposta.');
      perguntarDeVolta('comentario', info.titulo, info.pergunta, 'O que faltou nesta resposta? Se quiser, escreva abaixo. Eu guardo para o Claude revisar.');
    };
    w.appendChild(sim); w.appendChild(nao); return w;
  }

  /* ---------- aprender com o uso (07/12/2026): registros vão para a pasta da equipe (assistente-aprender.js) ----------
     O que a pessoa ensina NÃO entra nas respostas: o Claude revisa antes. */
  function aprender(reg) { try { if (window.UCAssistenteAprender) UCAssistenteAprender.registrar(reg); } catch (e) { } }
  let captura = null;      // a próxima mensagem da pessoa é a resposta a uma pergunta da assistente: { tipo, sobre, pergunta }
  function perguntarDeVolta(tipo, sobre, pergunta, texto) {
    captura = { tipo, sobre, pergunta };
    return ela({ texto, naoGuardar: true, bts: [['Pular', () => { if (captura) { captura = null; ela({ texto: 'Tudo bem.', naoGuardar: true }); } }]] });
  }
  async function receberCaptura(texto) {
    const c = captura; captura = null;
    aprender({ tipo: c.tipo, texto, sobre: c.sobre, pergunta: c.pergunta });
    return ela({ texto: 'Obrigada. Guardei para o Claude conferir. Só vou usar isso nas respostas depois que ele revisar.', naoGuardar: true });
  }
  /* pergunta na pausa: uma vez por conversa, depois da 2ª resposta da base, se a pessoa ficar 12 s sem escrever */
  let respostasNaSessao = 0, timerPausa = 0;
  function talvezPerguntarNaPausa(titulo) {
    respostasNaSessao++;
    if (respostasNaSessao !== 2 || ler('uc.assistente.perguntouPausa', 0, sessionStorage)) return;
    clearTimeout(timerPausa);
    timerPausa = setTimeout(() => {
      if (ui.pain.hidden || captura || pendente || pendNav) return;
      gravar('uc.assistente.perguntouPausa', 1, sessionStorage);
      perguntarDeVolta('sinonimo', titulo, '', 'Uma pergunta rápida: na sua equipe, vocês chamam “' + titulo + '” por outro nome? Se sim, escreva abaixo. Isso me ajuda a entender melhor.');
    }, 12000);
  }

  /* ---------- ensinar na tela (07/12/2026): "como faço…" → passo a passo com o guia (assistente-ensinar.js + guia-teste-novo.js) ---------- */
  function mostrarEnsino(c) {
    const E = window.UCAssistenteEnsinar; if (!E) return;
    aprender({ tipo: 'ensino', pergunta: c.titulo, alvo: c.id });
    const res = E.mostrar(c);
    if (res === 'aqui') return;
    if (res === 'foi') return ela({ texto: 'Abrindo a tela para mostrar o passo a passo…', naoGuardar: true });
    return ela({ texto: 'Esse passo a passo é em outra tela (' + E.nomeDaTela(c.url) + '). Por enquanto, na cópia de teste, eu só consigo mostrar na tela em que você está. Depois da publicação, eu abro a tela certa e mostro lá.', naoGuardar: true });
  }
  async function tentarEnsinar(texto) {
    const E = window.UCAssistenteEnsinar;
    if (!E || !E.ehComoFazer(texto)) return false;
    // "me mostre como esse módulo funciona" pede EXPLICAÇÃO, não passo a passo: se a base explica, ela explica (10/12/2026)
    const tl = limpo(texto);
    if ((/\b(serve|servem|funcionamento)\b/.test(tl) || tl.split(' ').some(falaFunciona))) { const r0 = entender(texto); if (r0.tipo === 'responder' && !r0.aprox) return false; }
    const lista = await E.procurar(texto).catch(() => []);
    if (lista.length) {
      pendente = { rotulo: 'ensinar', sim: () => mostrarEnsino(lista[0]) };
      await ela({ titulo: 'Sei mostrar isso na tela', texto: (lista.length === 1 ? 'Achei o passo a passo “' + lista[0].titulo + '”.' : 'Achei estes passo a passo:') + '\nQuer que eu mostre na tela? A tela escurece e eu acendo cada lugar, um de cada vez. Nada é gravado.',
        bts: lista.map((c, k) => [lista.length === 1 ? 'Sim, mostrar' : c.titulo, () => { pendente = null; mostrarEnsino(c); }, k === 0]).concat([['Não', () => responderPendente(false)]]) });
      return true;
    }
    const r = entender(texto);
    if (r.tipo === 'responder' || r.tipo === 'abrir' || r.tipo === 'varios') return false;   // a base já responde ("como fecho o mês?")
    aprender({ tipo: 'como_fazer', pergunta: texto });
    guardarNaoSei(texto, 'como fazer: falta o passo a passo');
    await ela({ texto: 'Ainda não sei mostrar esse passo a passo na tela. Anotei o pedido: o Claude vai escrever o passo a passo e, da próxima vez, eu mostro.' });
    return true;
  }

  /* ---------- comandos mais usados (só conta o que abriu de verdade) ---------- */
  function contar(id) { const u = ler(CH.uso, {}); u[id] = (u[id] || 0) + 1; gravar(CH.uso, u); }
  function favoritos() {
    const u = ler(CH.uso, {});
    return Object.keys(u).filter(k => k[0] !== '?' && u[k] >= 2).sort((a, b) => u[b] - u[a]).slice(0, 3)
      .map(k => destino(k)).filter(d => d && (!aqui || d.id !== aqui.id));
  }
  function sugestoes() {
    ui.sug.innerHTML = '';
    const fav = favoritos(), usados = new Set();
    fav.forEach(d => { usados.add(d.id); chip('abrir ' + d.nome, true); });
    (K.sugestoes[aqui && K.sugestoes[aqui.id] ? aqui.id : '_padrao'] || []).forEach(s => {
      const r = entender(s);
      if (r.tipo === 'abrir' && (usados.has(r.destino.id) || (aqui && r.destino.id === aqui.id))) return;
      chip(s);
    });
    function chip(txt, fav) { const b = document.createElement('button'); b.type = 'button'; b.textContent = txt; if (fav) { b.className = 'ucx-fav'; b.title = 'Você usa bastante'; } b.onclick = () => enviar(txt); ui.sug.appendChild(b); }
  }

  /* ---------- perguntas sem resposta (lista local) ---------- */
  const nomeTela = () => aqui ? aqui.nome : (document.title || location.pathname.split('/').pop() || 'página');
  function guardarNaoSei(texto, obs) {
    const l = ler(CH.naoSei, []);
    if (!l.some(x => norm(x.pergunta) === norm(texto) && (x.obs || '') === (obs || ''))) { l.push({ pergunta: texto, obs: obs || '', tela: nomeTela(), quando: new Date().toISOString() }); gravar(CH.naoSei, l.slice(-100)); }
  }
  function copiar(texto) {
    const plano = () => { const ta = document.createElement('textarea'); ta.value = texto; document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) { } ta.remove(); return ok; };
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(texto).then(() => true, plano);
    return Promise.resolve(plano());
  }

  /* ---------- navegar: contagem de 3 s com Cancelar de verdade ---------- */
  let pendNav = null;      // { bolha, d, timer }
  let pendente = null;     // pergunta em aberto ("Você quis dizer…?"): { sim: fn, rotulo }
  function ir(url) { location.href = url; }        // UCAssistente.ir pode ser trocado no teste
  function pararNav() {
    if (!pendNav) return null;
    const p = pendNav; pendNav = null; clearInterval(p.timer);
    const b = p.bolha.querySelector('.ucx-bts'); if (b) b.remove();
    const c = p.bolha.querySelector('.ucx-cont'); if (c) c.textContent = ' (cancelado)';
    tirar(CH.reabrir, sessionStorage);
    return p;
  }
  async function abrir(d, extra) {
    const a = acesso(d);
    if (aqui && aqui.id === d.id) return ela({ texto: 'Você já está em “' + d.nome + '”. Quer que eu explique alguma coisa desta tela?' });
    const antes = pararNav();
    const txt = (antes ? 'Troquei: em vez de “' + antes.d.nome + '”, vou abrir' : 'Vou abrir') + ' “' + d.nome + '”' +
      (extra ? '.\n' + extra : '.') + (a.semLogin ? '\nSe a tela pedir, entre com o seu e-mail.' : '');
    const bol = await ela({ texto: txt, bts: [['Cancelar', () => { if (pendNav && pendNav.bolha === bol) { pararNav(); ela({ texto: 'Tudo bem, não abri “' + d.nome + '”.', naoGuardar: true }); } }]] });
    const cont = document.createElement('span'); cont.className = 'ucx-cont'; bol.insertBefore(cont, bol.querySelector('.ucx-bts'));
    let s = 3; cont.textContent = '\nAbrindo em ' + s + '…';
    const p = { bolha: bol, d, timer: 0 };
    p.timer = setInterval(() => {
      if (pendNav !== p) return clearInterval(p.timer);
      s--;
      if (s > 0) { cont.textContent = '\nAbrindo em ' + s + '…'; return; }
      clearInterval(p.timer); pendNav = null;
      cont.textContent = '\nAbrindo…'; const b = bol.querySelector('.ucx-bts'); if (b) b.remove();
      contar(d.id); gravar(CH.reabrir, Date.now(), sessionStorage);
      api.ir(urlDe(d.caminho));
    }, 1000);
    pendNav = p;
  }
  const dicaObra = sigla => sigla ? 'Na tela, escolha a obra ' + K.obras[sigla] + ' (' + sigla + ').' : '';

  /* ---------- responder ---------- */
  async function responderUm(r, texto) {
    const nome = primeiroNome();
    switch (r.tipo) {
      case 'vazio': return;
      case 'semTexto': return ela({ texto: 'Não entendi. Escreva com palavras o que você precisa, por exemplo “abrir a apuração” ou “o que é CJI3?”.', naoGuardar: true });
      case 'saudacao': {
        const h = new Date().getHours(), s = /^(bom dia|boa tarde|boa noite)$/.test(r.social) ? r.social.replace(/^./, c => c.toUpperCase()) : (h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite');
        return ela({ texto: s + (nome ? ', ' + nome : '') + '. Posso abrir uma tela para você ou explicar um termo de Planejamento e Controle.' });
      }
      case 'agradecer': return ela({ texto: 'Por nada. Se precisar, use o atalho Ctrl+K.' });
      case 'elogio': return ela({ texto: 'Obrigada. Em que mais posso ajudar?' });
      case 'quemSou': return ela({ texto: 'Sou a ' + K.nome + ', a assistente da Produção Conectada. Ainda não sou uma IA de verdade: respondo pela base que a equipe montou (telas, termos de Planejamento e Controle e siglas das obras). O que eu não souber, eu anoto para aprender.' });
      case 'tchau': return ela({ texto: 'Até mais' + (nome ? ', ' + nome : '') + '. Estou à disposição quando precisar.' });
      case 'tudoBem': return ela({ texto: 'Tudo certo, obrigada. Posso abrir uma tela ou explicar algum termo.' });
      case 'simSolto': if (/^(cancela|cancelar|esquece)$/.test(limpo(texto))) return ela({ texto: 'Não há nada para cancelar agora.', naoGuardar: true });
        return ela({ texto: 'Certo. O que você precisa? Posso abrir uma tela ou explicar um termo.', naoGuardar: true });
      case 'negar': return ela({ texto: 'Tudo bem, não vou abrir nada. O que você precisa?' });
      case 'ajuda': return ela({ titulo: 'O que eu já sei fazer',
        texto: '• Abrir telas: “abrir a apuração”, “abre o rateio backoffice”, “quero ver o gerencial”, “voltar”.\n• Explicar termos: “o que é CJI3?”, “AMP e POC”, “como fecho o mês?”.\n• Dizer o nome da obra pela sigla: “o que significa SDA?”.\n• Dois pedidos de uma vez: “abre a apuração e me explica CJI3”.\n• Falar pelo microfone 🎤 e responder falando 🔈.\nO que eu não souber, eu anoto para aprender depois.' });
      case 'data': {
        const d = new Date();
        return ela({ texto: 'Hoje é ' + d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + ', ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + '.' });
      }
      case 'voltar': {
        await ela({ texto: 'Voltando para a tela anterior…' });
        return setTimeout(() => history.length > 1 ? history.back() : api.ir(urlDe(destino('inicio').caminho)), 700);
      }
      case 'limpar':
        pendente = { rotulo: 'limpar', sim: () => { conversa = []; guardarConversa(); ui.msgs.innerHTML = ''; return ela({ texto: 'Conversa apagada.', naoGuardar: true }); } };
        return ela({ texto: 'Quer mesmo apagar esta conversa?', bts: [['Sim, apagar', () => responderPendente(true), true], ['Não', () => responderPendente(false)]] });
      case 'naoSei': {
        const l = ler(CH.naoSei, []);
        if (!l.length) return ela({ texto: 'Ainda não guardei nenhuma pergunta sem resposta neste computador.' });
        const lista = l.map((x, i) => (i + 1) + '. ' + x.pergunta + (x.obs ? ' [' + x.obs + ']' : '') + ' (' + (x.tela || 'página') + ', ' + x.quando.slice(0, 10).split('-').reverse().join('/') + ')').join('\n');
        return ela({ titulo: 'Perguntas que eu ainda não soube (' + l.length + ')', texto: lista,
          bts: [['Copiar a lista', () => copiar('Perguntas que a Assistente Urba ainda não soube responder:\n' + lista).then(ok => ela({ texto: ok ? 'Copiei. Cole em uma conversa do Claude para eu aprender essas respostas.' : 'Não consegui copiar. Selecione o texto acima e copie.', naoGuardar: true })), true],
            ['Apagar a lista', () => { pendente = { rotulo: 'apagar lista', sim: () => { gravar(CH.naoSei, []); return ela({ texto: 'Lista apagada.', naoGuardar: true }); } };
              ela({ texto: 'Apagar as ' + l.length + ' perguntas guardadas?', bts: [['Sim, apagar', () => responderPendente(true), true], ['Não', () => responderPendente(false)]], naoGuardar: true }); }]] });
      }
      case 'obra': { const outros = outrosNomes(r.nome, r.sigla);
        return ela({ titulo: r.sigla + ' = ' + r.nome, texto: 'É a sigla da obra ' + r.nome + ', usada nos nomes dos arquivos de apuração e nas pastas de medições.' + (outros.length ? '\nTambém aparece como: ' + outros.join(', ') + '.' : ''), fonte: K.fonteObras,
        bts: [['Abrir a Apuração', () => abrir(destino('apuracao'), dicaObra(r.sigla)), true]] }); }
      case 'escolher':
        pendente = { rotulo: 'escolher', sim: () => abrir(r.opcoes[0], dicaObra(r.sigla)) };
        return ela({ texto: 'Você quis dizer qual destas?', bts: r.opcoes.map((d, i) => [d.nome, () => { pendente = null; abrir(d, dicaObra(r.sigla)); }, i === 0]) });
      case 'confirmar':
        pendente = { rotulo: 'confirmar', sim: () => abrir(r.destino, dicaObra(r.sigla)) };
        return ela({ texto: 'Você quis dizer “' + r.destino.nome + '”?', bts: [['Sim, abrir', () => responderPendente(true), true], ['Não', () => responderPendente(false)]] });
      case 'abrir': return abrir(r.destino, dicaObra(r.sigla));
      case 'descrever': {
        guardarNaoSei(texto);
        const d = r.destino, bts = (aqui && aqui.id === d.id) ? [] : [['Abrir ' + d.nome, () => abrir(d), true]];
        return ela({ texto: 'Essa pergunta sobre “' + d.nome + '” eu ainda não sei responder: anotei para aprender.' + (bts.length ? ' Se ajudar, eu abro a tela.' : ''), bts });
      }
      case 'responder': {
        const x = r.resposta, bts = [];
        const alvo = (x.abrir && destino(x.abrir)) || r.alt;
        if (alvo && !(aqui && aqui.id === alvo.id)) bts.push(['Abrir ' + alvo.nome, () => abrir(alvo, dicaObra(r.sigla)), true]);
        // explicação do módulo + passo a passo na tela, se houver (10/12/2026)
        const ens = x.visaoGeral && window.UCAssistenteEnsinar && UCAssistenteEnsinar.daTela ? UCAssistenteEnsinar.daTela(x.visaoGeral) : null;
        if (ens) bts.unshift(['Mostrar na tela, parte por parte', () => mostrarEnsino(ens), true]);
        r.outras.forEach(o => bts.push([o.titulo + '?', () => enviar('o que é ' + o.titulo + '?')]));
        const antes = r.aprox ? 'Acho que você perguntou sobre ' + x.titulo + '.\n' : '';
        const obra = r.sigla ? '\n\n' + r.sigla + ' é a obra ' + K.obras[r.sigla] + '. Os números dela ficam nas telas da obra (Apuração e Gerencial).' : '';
        const b = await ela({ titulo: x.titulo, texto: antes + x.texto + obra, fonte: x.fonte, bts, avaliar: { pergunta: texto, titulo: x.titulo } });
        talvezPerguntarNaPausa(x.titulo);
        return b;
      }
      default: {
        const ext = await cerebroExterno(texto, { tela: aqui ? aqui.id : '', conversa: conversa.slice(-8) }).catch(() => null);
        if (ext) return ela({ texto: ext, fonte: 'IA (cérebro externo)' });
        guardarNaoSei(texto);
        return ela({ texto: 'Ainda não sei responder isso. Anotei a pergunta para aprender depois.\nVocê sabe explicar? Se souber, clique em “Vou explicar” e escreva. Eu guardo para o Claude conferir.',
          bts: [['Vou explicar', () => perguntarDeVolta('ensinou', texto, texto, 'Escreva a explicação abaixo.'), true], ['O que você sabe fazer?', () => enviar('o que você sabe fazer?')]] });
      }
    }
  }
  function responderPendente(sim) {
    const p = pendente; pendente = null;
    if (!p) return;
    if (sim) return p.sim();
    return ela({ texto: p.rotulo === 'confirmar' || p.rotulo === 'escolher' ? 'Tudo bem. Diga de outra forma o que você procura.' : 'Tudo bem, não apaguei nada.', naoGuardar: true });
  }
  async function responder(texto) {
    const tn = limpo(texto);
    // a pessoa está respondendo a uma pergunta da assistente ("O que faltou?", "Você sabe me explicar?", "outro nome?")
    if (captura) return receberCaptura(texto);
    // "como faço…": passo a passo na tela, se houver roteiro
    if (!pendente && !pendNav && await tentarEnsinar(texto)) return;
    // resposta para a pergunta anterior ("sim", "não")
    if (pendente && (SIM.test(tn) || NAO.test(tn))) return responderPendente(SIM.test(tn));
    pendente = null;
    // "cancela" com uma tela prestes a abrir
    if (pendNav && /^(cancela|cancelar|para|pare|parar|nao|espera|esquece|nao abre)$/.test(tn)) { const p = pararNav(); return ela({ texto: 'Cancelado. Não abri “' + p.d.nome + '”.', naoGuardar: true }); }
    // perguntas sobre os dados das telas (cronograma, base, relatório fotográfico, apuração, rateio…): só com a chave de teste ligada
    if (window.UCAssistenteDados && await UCAssistenteDados.tentar(texto, ponte)) return;
    const r = entender(texto);
    if (r.social && r.tipo !== 'saudacao' && r.tipo !== 'agradecer' && r.tipo !== 'elogio') {
      const nome = primeiroNome();
      const oi = r.social === 'obrigado' ? 'De nada.' : r.social === 'elogio' ? 'Obrigada.' : (/^(bom dia|boa tarde|boa noite)$/.test(r.social) ? r.social.replace(/^./, c => c.toUpperCase()) : 'Olá') + (nome ? ', ' + nome : '') + '.';
      await ela({ texto: oi, naoGuardar: true });
    }
    if (r.tipo === 'varios') {
      const abrirFim = r.itens.filter(x => x.tipo === 'abrir'), resto = r.itens.filter(x => x.tipo !== 'abrir');
      for (const x of resto) await responderUm(x, texto);
      if (abrirFim.length > 1) await ela({ texto: 'Abro uma tela por vez: vou abrir “' + abrirFim[abrirFim.length - 1].destino.nome + '”.', naoGuardar: true });
      if (abrirFim.length) await responderUm(abrirFim[abrirFim.length - 1], texto);
      return;
    }
    return responderUm(r, texto);
  }
  /* fila: pedidos seguidos são respondidos um depois do outro (nenhum some) */
  let fila = Promise.resolve();
  function enviar(texto) {
    texto = String(texto || '').trim(); if (!texto) return fila;
    ui.ent.value = '';
    fila = fila.then(async () => {
      eu(texto);
      const eraCaptura = !!captura, nAntes = conversa.length;
      try { await responder(texto); } catch (e) { console.warn('Assistente:', e); }
      if (!eraCaptura) {   // comportamento: o que pediram, o que ela entendeu e respondeu (07/12/2026)
        try {
          const r = entender(texto), ult = conversa.slice(nAntes).filter(m => m.q === 'ela').pop();
          const alvo = (r.destino && r.destino.id) || (r.resposta && r.resposta.id) || r.sigla || '';
          aprender({ tipo: r.tipo === 'naoEntendi' || r.tipo === 'descrever' ? 'nao_soube' : 'pedido', pergunta: texto, entendeu: r.tipo, alvo,
            resposta: ult ? ((ult.ti ? ult.ti + ': ' : '') + ult.t) : '' });
        } catch (e) { }
      }
      sugestoes();
    }).catch(() => { });
    if (!ui.pain.hidden) setTimeout(() => ui.ent.focus(), 0);
    return fila;
  }

  /* ---------- voz: falar (resposta) ---------- */
  const temFala = 'speechSynthesis' in window;
  const vozesPt = () => { try { return speechSynthesis.getVoices().filter(x => /^pt[-_]BR/i.test(x.lang)); } catch (e) { return []; } };
  let vozLigada = !!ler(CH.voz, false) && temFala;
  function vozPt() { const v = vozesPt(); return v.find(x => /Francisca|Natural|Online/i.test(x.name)) || v[0] || null; }
  function falar(t) {
    if (!vozLigada || !temFala) return;
    try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(String(t).replace(/[•★📎🎤🔈👍👎]/g, '').replace(/\n/g, '. ')); u.lang = 'pt-BR'; const v = vozPt(); if (v) u.voice = v; u.rate = 1.05; speechSynthesis.speak(u); } catch (e) { }
  }
  function marcarVoz() { ui.voz.setAttribute('aria-pressed', vozLigada ? 'true' : 'false'); ui.voz.textContent = vozLigada ? '🔊' : '🔈'; ui.voz.title = vozLigada ? 'Parar de responder falando' : 'Responder falando'; ui.voz.setAttribute('aria-label', ui.voz.title); }
  if (!temFala) { ui.voz.disabled = true; ui.voz.title = 'Este navegador não fala'; }
  ui.voz.onclick = () => {
    if (!vozLigada) {
      const todas = (() => { try { return speechSynthesis.getVoices(); } catch (e) { return []; } })();
      if (todas.length && !vozesPt().length) { ela({ texto: 'Este computador não tem voz em português instalada, então vou continuar só escrevendo.', naoGuardar: true }); return; }
    }
    vozLigada = !vozLigada; gravar(CH.voz, vozLigada); marcarVoz();
    if (!vozLigada && temFala) speechSynthesis.cancel(); else falar('Certo, vou responder falando.');
  };
  marcarVoz();

  /* ---------- voz: ouvir (microfone) ---------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null, ouvindo = false;
  if (!SR) { ui.mic.disabled = true; ui.mic.title = 'Este navegador não reconhece fala. Use o Edge, ou escreva.'; }
  ui.mic.onclick = () => {
    if (!SR) return;
    if (ouvindo && rec) { rec.stop(); return; }
    rec = new SR(); rec.lang = 'pt-BR'; rec.interimResults = true; rec.maxAlternatives = 1;
    let final = '';
    rec.onstart = () => { ouvindo = true; ui.mic.classList.add('ucx-ouvindo'); ui.mic.title = 'Ouvindo… clique para parar'; ui.ent.placeholder = 'Pode falar.'; };
    rec.onresult = e => { let txt = ''; for (let i = 0; i < e.results.length; i++) { txt += e.results[i][0].transcript; if (e.results[i].isFinal) final = txt; } ui.ent.value = txt; };
    rec.onerror = e => {
      const m = { 'not-allowed': 'O microfone não foi liberado. Clique no cadeado da barra de endereço e permita o microfone, ou escreva.',
        'service-not-allowed': 'O reconhecimento de fala não está liberado neste navegador. Escreva o pedido, por favor.',
        'no-speech': 'Não ouvi nada. Tente novamente ou escreva.', 'network': 'O reconhecimento de fala precisa de internet. Escreva o pedido, por favor.',
        'audio-capture': 'Não achei um microfone neste computador. Escreva o pedido, por favor.' }[e.error];
      if (m) ela({ texto: m, naoGuardar: true });     // "aborted" = a pessoa parou: sem mensagem
    };
    rec.onend = () => { ouvindo = false; ui.mic.classList.remove('ucx-ouvindo'); ui.mic.title = 'Falar pelo microfone'; ui.ent.placeholder = PLACEHOLDER; if (final.trim()) enviar(final); };
    try { rec.start(); } catch (e) { ela({ texto: 'Não consegui ligar o microfone. Escreva o pedido, por favor.', naoGuardar: true }); }
  };

  /* ---------- abrir / fechar ---------- */
  let jaCumprimentou = false;
  function abrirPainel() {
    ui.pain.hidden = false; ui.btn.setAttribute('aria-expanded', 'true'); posicionarPainel();
    if (!ui.msgs.childElementCount) {
      conversa.slice(-12).forEach(m => bolha(m.q, m.q === 'eu' ? esc(m.t) : htmlResp({ titulo: m.ti, texto: m.t, fonte: m.f })));
      if (!jaCumprimentou) {
        jaCumprimentou = true; const nome = primeiroNome();
        const ola = (nome ? 'Olá, ' + nome + '. ' : 'Olá. ') + (aqui ? 'Você está em “' + aqui.nome + '”. ' : '') + 'O que você precisa? Posso abrir uma tela ou explicar um termo.';
        if (!conversa.length) ela({ texto: ola, naoGuardar: true });
      }
    }
    sugestoes(); setTimeout(() => ui.ent.focus(), 30);
  }
  function fecharPainel() {
    ui.pain.hidden = true; ui.btn.setAttribute('aria-expanded', 'false');
    if (rec && ouvindo) rec.stop(); if (temFala) speechSynthesis.cancel();
    const p = pararNav(); if (p) { conversa.push({ q: 'ela', t: 'A assistente foi fechada: não abri “' + p.d.nome + '”.' }); guardarConversa(); }
    ui.btn.focus();
  }
  /* pulsa até o primeiro clique; depois fica parado (guardado neste navegador) */
  if (!ler('uc.assistente.jaClicou', false)) raizUI.classList.add('ucx-novo');
  const parouDePulsar = () => { if (raizUI.classList.contains('ucx-novo')) { raizUI.classList.remove('ucx-novo'); gravar('uc.assistente.jaClicou', true); } };
  ui.btn.onclick = () => { if (arrastou) { arrastou = false; return; } parouDePulsar(); ui.pain.hidden ? abrirPainel() : fecharPainel(); };   // soltar depois de arrastar não abre
  ui.fechar.onclick = fecharPainel;
  ui.form.onsubmit = e => { e.preventDefault(); enviar(ui.ent.value); };
  const editavel = el => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
  document.addEventListener('keydown', e => {
    const dentro = raizUI.contains(document.activeElement);
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === 'k' || e.key === 'K')) {
      if (editavel(document.activeElement) && !dentro) return;          // não rouba o Ctrl+K de outro campo da página
      e.preventDefault(); parouDePulsar(); ui.pain.hidden ? abrirPainel() : fecharPainel();
    }
    else if (e.key === 'Escape' && !ui.pain.hidden && dentro) { e.stopPropagation(); fecharPainel(); }   // Esc só quando o foco está na assistente
  });
  // chegou aqui por um pedido à assistente: abre o painel de novo (continua a conversa)
  if (Date.now() - ler(CH.reabrir, 0, sessionStorage) < 20000) { tirar(CH.reabrir, sessionStorage); jaCumprimentou = true; setTimeout(abrirPainel, 300); }

  /* ---------- para as páginas e para o teste ---------- */
  const api = window.UCAssistente = { versao: K.versao, raiz: RAIZ, abrir: abrirPainel, fechar: fecharPainel, enviar, entender, cerebroExterno, ir, telaAtual, acesso };

  /* ---------- habilidades com dados (09/12/2026) — PUBLICADO em 09/12: ligado para todos.
     Para desligar num navegador: abrir qualquer tela com ?assistente=antigo (?assistente=novo liga de novo). ---------- */
  function ponte() { }
  ponte.ela = ela;
  ponte.abrir = (id, extra) => { const d = destino(id); return d ? abrir(d, extra) : ela({ texto: 'Não sei abrir essa tela ainda.', naoGuardar: true }); };
  ponte.enviar = t => enviar(t);
  ponte.naoSei = guardarNaoSei;
  ponte.aprender = aprender;
  api.ponte = ponte;
  try { const m = /[?&]assistente=(novo|antigo)\b/.exec(location.search); if (m) localStorage.setItem('uc.assistente.dados', m[1] === 'novo' ? '1' : '0'); } catch (e) { }
  let dadosLigados = true; try { dadosLigados = localStorage.getItem('uc.assistente.dados') !== '0'; } catch (e) { }
  if (dadosLigados) {
    const arqs = ['assistente-dados.js', 'assistente-hab-planejamento.js', 'assistente-hab-producao.js', 'assistente-hab-operacao.js', 'assistente-hab-areas.js', 'assistente-hab-servico.js', 'assistente-hab-projeto.js', 'assistente-conhecimento-uso.js'];
    (function prox(i) {
      if (i >= arqs.length) { if (window.UCAssistenteDados) UCAssistenteDados.chegou(ponte); return; }
      const s = document.createElement('script'); s.src = new URL(arqs[i], SRC).href; s.onload = s.onerror = () => prox(i + 1); document.head.appendChild(s);
    })(0);
  }
})();
