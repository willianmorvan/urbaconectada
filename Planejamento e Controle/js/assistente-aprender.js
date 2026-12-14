/* =====================================================================
   ASSISTENTE URBA — APRENDER COM O USO (Produção Conectada, 07/12/2026)
   Pedido do Felipe: "Se aparecer uma que não sabe vamos registrar para que o Claude receba, e aí ele passa a alimentar
   o assistente cada vez mais. Inclusive é importante também a assistente coletar dados de quem estiver usando,
   fazendo perguntas para quem estiver usando e gravando pro Claude gravar todos os comportamentos e conhecimentos possíveis."
   O que faz:
   - UCAssistenteAprender.registrar({ tipo, pergunta, resposta, entendeu, alvo, nota, texto, sobre })
     guarda um registro. Primeiro vai para uma fila no navegador (localStorage "uc.assistente.fila", até 500).
     Quando a pasta da equipe está conectada e liberada (UCPastas, a mesma conexão da tela inicial), a fila vai para
     Banco de dados\_Comum\Assistente\Registros\AAAA-MM\, um arquivo pequeno por registro (duas pessoas não se atrapalham).
   - Nunca pede permissão de pasta sozinho: só grava se ela já estiver liberada. Tenta de novo quando a página abre,
     a cada registro novo e quando a pasta é conectada (evento "ucpastas").
   - O que as pessoas ensinam NÃO entra nas respostas: o Claude revisa antes
     ("Planejamento e Controle\Documentação\Assistente - como o Claude alimenta a base.md").
   Precisa ser carregado ANTES do assistente.js (ou depois; ele só usa o que existir).
   ===================================================================== */
(function () {
  'use strict';
  if (window.UCAssistenteAprender) return;
  const FILA = 'uc.assistente.fila', MAX = 500;
  const lerFila = () => { try { return JSON.parse(localStorage.getItem(FILA) || '[]'); } catch (e) { return []; } };
  const gravarFila = f => { try { localStorage.setItem(FILA, JSON.stringify(f.slice(-MAX))); } catch (e) { } };

  function quem() {
    try { const u = window.UCAcesso && UCAcesso.eu && UCAcesso.eu(); return u ? { id: u.id, nome: u.nome || '', email: u.email || '' } : null; }
    catch (e) { return null; }
  }
  function onde() {
    let tela = '';
    try { const t = window.UCAssistente && UCAssistente.telaAtual && UCAssistente.telaAtual(); tela = t ? t.id : ''; } catch (e) { }
    return { tela, pagina: decodeURIComponent(location.pathname).split('/').slice(-3).join('/') };
  }
  const corta = (s, n) => { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n) + '…' : s; };

  function registrar(r) {
    const agora = new Date();
    const reg = Object.assign({
      id: agora.getTime().toString(36) + Math.random().toString(36).slice(2, 6),
      quando: agora.toISOString(),
      quem: quem(),
      base: (window.UCAssistenteConhecimento && UCAssistenteConhecimento.versao) || ''
    }, onde(), r || {});
    ['pergunta', 'texto', 'sobre'].forEach(k => { if (reg[k] != null) reg[k] = corta(reg[k], 2000); });
    if (reg.resposta != null) reg.resposta = corta(reg.resposta, 600);
    const f = lerFila(); f.push(reg); gravarFila(f);
    enviar();
    return reg;
  }

  let enviando = null, deNovo = false;
  function enviar() {
    if (enviando) { deNovo = true; return enviando; }       // chegou registro durante o envio: manda depois
    const p = (async () => {
      try {
        if (!lerFila().length || !window.UCPastas || !UCPastas.pasta || !UCPastas.situacao) return 0;
        if ((await UCPastas.situacao()) !== 'ok') return 0;
        const comum = await UCPastas.pasta('comum'); if (!comum) return 0;
        const raiz = await (await comum.getDirectoryHandle('Assistente', { create: true })).getDirectoryHandle('Registros', { create: true });
        const meses = {}, feitos = new Set();
        for (const reg of lerFila()) {
          const mes = String(reg.quando || '').slice(0, 7) || 'sem-data';
          const pasta = meses[mes] || (meses[mes] = await raiz.getDirectoryHandle(mes, { create: true }));
          const nome = String(reg.quando || '').slice(0, 19).replace(/:/g, '-') + '_' + String(reg.tipo || 'registro').replace(/[^a-z_]/gi, '') + '_' + reg.id + '.json';
          const fh = await pasta.getFileHandle(nome, { create: true });
          const w = await fh.createWritable(); await w.write(JSON.stringify(reg, null, 2) + '\n'); await w.close();
          feitos.add(reg.id);
        }
        gravarFila(lerFila().filter(r => !feitos.has(r.id)));   // tira só o que foi gravado (pode ter chegado registro novo)
        return feitos.size;
      } catch (e) { return 0; }
    })();
    enviando = p;
    p.then(n => { if (enviando === p) enviando = null; if (deNovo && n) { deNovo = false; enviar(); } else deNovo = false; });
    return p;
  }

  window.UCAssistenteAprender = { registrar, enviar, pendentes: () => lerFila().length, fila: lerFila };
  setTimeout(enviar, 4000);
  window.addEventListener('ucpastas', () => enviar());
})();
