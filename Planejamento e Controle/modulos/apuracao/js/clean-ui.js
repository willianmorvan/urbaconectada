/*
 * APURAÇÃO DE OBRAS - CONTROLES DE APRESENTAÇÃO
 * Sem leitura/gravação nos arquivos de apuração e sem alterações nas regras SAP.
 * Os controles são opcionais e não interferem com os IDs originais.
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'apuracaoObras.ui.densidade.v15';
  const $ = (id) => document.getElementById(id);
  let densidade = 'compacta';

  // O modo file:// pode restringir storage em alguns navegadores.
  try {
    const g = localStorage.getItem(STORAGE_KEY);
    if (g === 'normal' || g === 'ultra') densidade = g;
  } catch (_) {}

  // 3 tamanhos de linha (25/11/2026): Mínimo (mais linhas) → Normal → Compacto → Mínimo…
  const ROTULO = { normal: '▤ Normal', compacta: '▤ Compacto', ultra: '▤ Mínimo' };
  const DICA = { normal: 'Linhas altas. Clique para o modo compacto', compacta: 'Clique para o modo mínimo (o máximo de linhas na tela)', ultra: 'Clique para o modo normal (linhas altas)' };
  function aplicarDensidade() {
    document.body.classList.toggle('ui-normal', densidade === 'normal');
    document.body.classList.toggle('ui-ultra', densidade === 'ultra');
    ['uiDensidade', 'uiDensidadeResumo'].forEach((id) => {
      const btn = $(id);
      if (!btn) return;
      btn.textContent = ROTULO[densidade];
      btn.setAttribute('aria-pressed', String(densidade !== 'normal'));
      btn.setAttribute('title', DICA[densidade]);
    });
  }

  function trocarDensidade() {
    densidade = densidade === 'compacta' ? 'ultra' : densidade === 'ultra' ? 'normal' : 'compacta';
    try { localStorage.setItem(STORAGE_KEY, densidade); } catch (_) {}
    aplicarDensidade();
  }

  function atualizarFoco() {
    const foco = document.body.classList.contains('ui-foco');
    ['uiFoco', 'uiFocoResumo'].forEach((id) => {
      const btn = $(id);
      if (!btn) return;
      btn.textContent = foco ? '⤡ Restaurar' : '⛶ Expandir';
      btn.setAttribute('aria-pressed', String(foco));
      btn.title = foco ? 'Exibir indicadores e cabeçalho normal' : 'Mais área para as tabelas';
    });
  }

  function trocarFoco() {
    document.body.classList.toggle('ui-foco');
    atualizarFoco();
  }

  ['uiDensidade', 'uiDensidadeResumo'].forEach((id) => {
    $(id)?.addEventListener('click', trocarDensidade);
  });
  ['uiFoco', 'uiFocoResumo'].forEach((id) => {
    $(id)?.addEventListener('click', trocarFoco);
  });

  // Amplia cada janela individualmente. Só altera a caixa de diálogo.
  document.querySelectorAll('dialog').forEach((dlg) => {
    const cab = dlg.querySelector('.dlg__cab');
    if (!cab) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-dialog-expand';
    btn.textContent = '⤢';
    btn.title = 'Maximizar janela';
    btn.setAttribute('aria-label', 'Maximizar janela');
    btn.setAttribute('aria-pressed', 'false');
    cab.appendChild(btn);
    btn.addEventListener('click', () => {
      const ampliada = dlg.classList.toggle('dlg--max');
      btn.textContent = ampliada ? '⤡' : '⤢';
      btn.title = ampliada ? 'Restaurar tamanho da janela' : 'Maximizar janela';
      btn.setAttribute('aria-label', btn.title);
      btn.setAttribute('aria-pressed', String(ampliada));
    });
    dlg.addEventListener('close', () => {
      dlg.classList.remove('dlg--max');
      btn.textContent = '⤢';
      btn.title = 'Maximizar janela';
      btn.setAttribute('aria-pressed', 'false');
    });
  });

  // A tabela ocupa toda a altura que sobra na tela (sem rolar a página inteira).
  let agendado = false;
  function ajustarAlturaTabela() {
    agendado = false;
    document.querySelectorAll('#telaEdicao .tabela-wrap').forEach((w) => {
      if (!w.offsetParent) return;
      const topo = w.getBoundingClientRect().top + window.scrollY;
      const pager = w.nextElementSibling && w.nextElementSibling.classList.contains('pager') ? w.nextElementSibling.offsetHeight + 6 : 0;
      const rod = document.querySelector('.rodape');
      const reserva = pager + (rod && rod.offsetParent ? rod.offsetHeight : 0) + 12;
      const h = Math.max(260, window.innerHeight - topo - reserva);
      w.style.maxHeight = h + 'px';
      w.style.height = h + 'px';
    });
  }
  function agendar() { if (!agendado) { agendado = true; requestAnimationFrame(ajustarAlturaTabela); } }
  window.addEventListener('resize', agendar);
  document.addEventListener('click', () => setTimeout(agendar, 30));
  const main = document.querySelector('#telaEdicao > main');
  if (main && window.ResizeObserver) {
    const ro = new ResizeObserver(agendar);
    main.querySelectorAll(':scope > *, #app > *:not(.tabela-wrap), #resumo > *:not(.tabela-wrap)').forEach((el) => ro.observe(el));
    const masth = document.querySelector('#telaEdicao .masthead'); if (masth) ro.observe(masth);
    const nav = document.querySelector('#telaEdicao .nav'); if (nav) ro.observe(nav);
  }
  new MutationObserver(agendar).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  setInterval(agendar, 1500);

  // Indicadores da Apuração vão para a barra de filtros, ao lado da busca
  const tot = $('totais'), filtro = document.querySelector('#navApp .filtro');
  if (tot && filtro) {
    tot.classList.add('kpis--nav');
    filtro.parentNode.insertBefore(tot, filtro);
    new MutationObserver(() => tot.querySelectorAll('.kpi').forEach((k) => {
      const sub = k.querySelector('.kpi__sub'); if (sub) k.title = sub.textContent;
    })).observe(tot, { childList: true, subtree: true });
  }

  aplicarDensidade();
  atualizarFoco();
  agendar();
})();
