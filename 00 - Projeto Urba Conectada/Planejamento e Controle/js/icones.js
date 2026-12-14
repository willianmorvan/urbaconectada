/* =====================================================================
   ÍCONES PRÓPRIOS DA PRODUÇÃO CONECTADA (09/12/2026)
   Regra: nada de emoji nem símbolo genérico na tela. Todo ícone é desenho nosso,
   16x16, traço arredondado (o mesmo jeito da casinha da Urba) e na cor do texto.

   Como funciona:
   - Carregado por pre-carregar.js em TODAS as páginas (e direto nas poucas que não usam ele).
   - Troca na tela qualquer símbolo da lista MAPA (→ ✓ ✕ ⚠ 🧪 🎤 …) pelo desenho de ICONES,
     inclusive o que aparecer depois (assistente, teste guiado, avisos, tabelas).
   - O símbolo original fica escondido dentro do ícone: quem lê o texto (código, leitor de tela)
     continua achando o mesmo texto. Nada muda nos dados.
   - Não mexe em campos de digitar, listas de opção (<select>), códigos e no texto que vai para
     e-mail ou Excel (isso não é tela).
   - Para usar no código novo: UCIcones.svg("ok") devolve o desenho pronto (texto HTML).
   - Ícone novo: desenhar em ICONES (16x16) e ligar o símbolo em MAPA. Nunca usar emoji.
   - Dentro de um shadow DOM (ex.: guia do teste): UCIcones.observar(raiz).
   ===================================================================== */
(function(){
  if (window.UCIcones) return;
  // PUBLICADO em 09/12/2026 (conversa "Publicações"): ligado para todos.
  const LIGADO = true;
  if (!LIGADO) return;
  const ICONES = {"casa": "<path d=\"M2.4 7.3L8 2.5l5.6 4.8M3.9 6.1v6.7q0 1 1 1h2.2V10.3h1.8v3.5h2.2q1 0 1-1V6.1\"/>", "modulo": "<rect x=\"2\" y=\"2\" width=\"5\" height=\"5\" rx=\"1.3\"/><rect x=\"9\" y=\"2\" width=\"5\" height=\"5\" rx=\"1.3\"/><rect x=\"2\" y=\"9\" width=\"5\" height=\"5\" rx=\"1.3\"/><rect x=\"9\" y=\"9\" width=\"5\" height=\"5\" rx=\"1.3\"/>", "usuario": "<circle cx=\"8\" cy=\"5.5\" r=\"2.8\"/><path d=\"M2.7 14q.5-4.4 5.3-4.4t5.3 4.4\"/>", "sair": "<path d=\"M6.6 2.5H4.1q-1.3 0-1.3 1.3v8.4q0 1.3 1.3 1.3h2.5M10.3 5l3 3-3 3M13.2 8H6.3\"/>", "seta-d": "<path d=\"M2.5 8h10.7M9.2 4l4 4-4 4\"/>", "seta-e": "<path d=\"M13.5 8H2.8M6.8 4l-4 4 4 4\"/>", "seta-c": "<path d=\"M8 13.5V2.8M4 6.8l4-4 4 4\"/>", "seta-b": "<path d=\"M8 2.5v10.7M4 9.2l4 4 4-4\"/>", "externo": "<path d=\"M9.5 2.5h4v4M13.5 2.5L7.6 8.4M11.5 9.6v2.4q0 1.5-1.5 1.5H4q-1.5 0-1.5-1.5V6q0-1.5 1.5-1.5h2.4\"/>", "troca": "<path d=\"M2.5 5.5h10.5M10.3 2.8l2.7 2.7-2.7 2.7M13.5 10.5H3M5.7 7.8L3 10.5l2.7 2.7\"/>", "atualizar": "<path d=\"M13 8a5 5 0 1 1-1.5-3.6M13 2.6v3.2H9.8\"/>", "girar": "<path d=\"M3 8a5 5 0 1 0 1.5-3.6M3 2.6v3.2h3.2\"/>", "desfazer": "<path d=\"M5.6 3.4L2.6 6.4l3 3M2.9 6.4h6.4a3.7 3.7 0 0 1 0 7.4H7\"/>", "refazer": "<path d=\"M10.4 3.4l3 3-3 3M13.1 6.4H6.7a3.7 3.7 0 0 0 0 7.4H9\"/>", "baixar": "<path d=\"M8 2.5v8M4.8 7.4L8 10.6l3.2-3.2M2.8 13.5h10.4\"/>", "subir": "<path d=\"M8 10.8V2.8M4.8 6L8 2.8 11.2 6M2.8 13.5h10.4\"/>", "fechar": "<path d=\"M4 4l8 8M12 4l-8 8\"/>", "ok": "<path d=\"M3 8.6l3.2 3.1L13 4.4\"/>", "alerta": "<path d=\"M7 2.7Q8 1.4 9 2.7l5.3 9q.7 1.7-1.1 1.7H2.8q-1.8 0-1.1-1.7zM8 6.2v3.2M8 11.3v.1\"/>", "chev-b": "<path d=\"M4.5 6.2L8 9.8l3.5-3.6\"/>", "chev-c": "<path d=\"M4.5 9.8L8 6.2l3.5 3.6\"/>", "chev-d": "<path d=\"M6.2 4.5L9.8 8l-3.6 3.5\"/>", "tri-b": "<path d=\"M3.6 5.2h8.8q.9 0 .4.8L8.5 11.3q-.5.7-1 0L3.2 6q-.5-.8.4-.8z\" fill=\"currentColor\" stroke=\"none\"/>", "tri-c": "<path d=\"M3.6 10.8h8.8q.9 0 .4-.8L8.5 4.7q-.5-.7-1 0L3.2 10q-.5.8.4.8z\" fill=\"currentColor\" stroke=\"none\"/>", "tri-d": "<path d=\"M5.2 3.6v8.8q0 .9.8.4l5.3-4.3q.7-.5 0-1L6 3.2q-.8-.5-.8.4z\" fill=\"currentColor\" stroke=\"none\"/>", "tri-e": "<path d=\"M10.8 3.6v8.8q0 .9-.8.4L4.7 8.5q-.7-.5 0-1L10 3.2q.8-.5.8.4z\" fill=\"currentColor\" stroke=\"none\"/>", "lista": "<rect x=\"2\" y=\"2.5\" width=\"12\" height=\"11\" rx=\"1.5\"/><path d=\"M2 6.2h12M5.5 9.2h5.5M5.5 11.4h3.5\"/>", "tela-cheia": "<path d=\"M2.5 6V3.5q0-1 1-1H6M10 2.5h2.5q1 0 1 1V6M13.5 10v2.5q0 1-1 1H10M6 13.5H3.5q-1 0-1-1V10\"/>", "menu": "<path d=\"M2.5 4h11M2.5 8h11M2.5 12h11\"/>", "grade": "<rect x=\"2\" y=\"2\" width=\"12\" height=\"12\" rx=\"1.5\"/><path d=\"M2 6h12M2 10h12M6 2v12M10 2v12\"/>", "imprimir": "<path d=\"M4.5 5.8V2.5h7v3.3M4.5 11.5H3q-1 0-1-1V6.8q0-1 1-1h10q1 0 1 1v3.7q0 1-1 1h-1.5\"/><rect x=\"4.5\" y=\"9.3\" width=\"7\" height=\"4.5\" rx=\"0.8\"/>", "ponto": "<circle cx=\"8\" cy=\"8\" r=\"2.8\" fill=\"currentColor\" stroke=\"none\"/>", "circulo": "<circle cx=\"8\" cy=\"8\" r=\"4.6\"/>", "meio": "<circle cx=\"8\" cy=\"8\" r=\"5\"/><path d=\"M8 3a5 5 0 0 0 0 10z\" fill=\"currentColor\" stroke=\"none\"/>", "coluna": "<rect x=\"2.5\" y=\"2.5\" width=\"11\" height=\"11\" rx=\"1.5\"/><path d=\"M3.5 3.5h4v9h-4z\" fill=\"currentColor\" stroke=\"none\"/>", "quadrado": "<path d=\"M4.5 3h7q1.5 0 1.5 1.5v7q0 1.5-1.5 1.5h-7Q3 13 3 11.5v-7Q3 3 4.5 3z\" fill=\"currentColor\" stroke=\"none\"/>", "caixa": "<rect x=\"2.5\" y=\"2.5\" width=\"11\" height=\"11\" rx=\"2.2\"/>", "caixa-ok": "<rect x=\"2.5\" y=\"2.5\" width=\"11\" height=\"11\" rx=\"2.2\"/><path d=\"M5 8.2l2 2 4-4.4\"/>", "estrela": "<path d=\"M8 1.9l1.8 3.8 4.1.6-3 2.8.7 4.1L8 11.3l-3.6 1.9.7-4.1-3-2.8 4.1-.6z\"/>", "editar": "<path d=\"M10.6 2.7l2.7 2.7-7.6 7.6H3v-2.7zM9 4.3L11.7 7\"/>", "prancheta": "<path d=\"M5.5 3H4q-1 0-1 1v9q0 1 1 1h8q1 0 1-1V4q0-1-1-1h-1.5M5.5 8h5M5.5 10.8h3.5\"/><rect x=\"5.5\" y=\"1.8\" width=\"5\" height=\"2.6\" rx=\"0.8\"/>", "anexo": "<path d=\"M12.4 7.6L8 12a3 3 0 0 1-4.2-4.2l5-5a2 2 0 0 1 2.8 2.8l-5 5a1 1 0 0 1-1.4-1.4L9.6 4.8\"/>", "pasta": "<path d=\"M1.8 4.6Q1.8 3.2 3.2 3.2H6l1.6 1.8h5.2q1.4 0 1.4 1.4v5.2q0 1.4-1.4 1.4H3.2q-1.4 0-1.4-1.4z\"/>", "documento": "<path d=\"M4 1.8h5.4L13 5.4v7.6q0 1.2-1.2 1.2H4q-1.2 0-1.2-1.2V3q0-1.2 1.2-1.2zM9.2 1.8v3.8H13M5.5 8.6h5M5.5 11.2h3.4\"/>", "zip": "<rect x=\"2.8\" y=\"1.8\" width=\"10.4\" height=\"12.4\" rx=\"1.6\"/><path d=\"M8 1.8v1.4M8 4.4v1.4M8 7v1.2\"/><rect x=\"6.6\" y=\"9.4\" width=\"2.8\" height=\"2.6\" rx=\"0.6\"/>", "salvar": "<path d=\"M2.5 3.6q0-1.1 1.1-1.1h7.1l2.8 2.8v7.1q0 1.1-1.1 1.1H3.6q-1.1 0-1.1-1.1zM5.4 2.5v3.3h4.4V2.5M5 13.5V9.6h6v3.9\"/>", "lixeira": "<path d=\"M2.5 4.5h11M6 4.5V3q0-.8.8-.8h2.4q.8 0 .8.8v1.5M4 4.5l.7 8.3q.1 1 1 1h4.6q.9 0 1-1l.7-8.3M6.8 7v4M9.2 7v4\"/>", "cadeado": "<rect x=\"2.8\" y=\"7.2\" width=\"10.4\" height=\"7\" rx=\"1.6\"/><path d=\"M5.2 7.2V5.4a2.8 2.8 0 0 1 5.6 0v1.8M8 10v1.4\"/>", "chave": "<circle cx=\"5.3\" cy=\"10.7\" r=\"3\"/><path d=\"M7.4 8.6l6-6M11 5l1.8 1.8M9.6 6.4L11 7.8\"/>", "olho": "<path d=\"M1.6 8Q4.4 3.4 8 3.4T14.4 8Q11.6 12.6 8 12.6T1.6 8z\"/><circle cx=\"8\" cy=\"8\" r=\"2.1\"/>", "lupa": "<circle cx=\"7\" cy=\"7\" r=\"4.4\"/><path d=\"M10.3 10.3l3.5 3.5\"/>", "dica": "<path d=\"M6 12.3h4M6.5 14.4h3M8 1.7a4.4 4.4 0 0 0-2.6 8q.6.5.6 1.3v.3h4V11q0-.8.6-1.3A4.4 4.4 0 0 0 8 1.7z\"/>", "teste": "<path d=\"M5.8 1.9h4.4M6.6 1.9v4.3L2.9 12.4q-.8 1.7 1.1 1.7h8q1.9 0 1.1-1.7L9.4 6.2V1.9M4.4 9.9h7.2\"/>", "clique": "<path d=\"M4 2.4l8.6 5-3.7 1 2.1 4.4-1.9.9-2.1-4.5L4 12z\"/>", "mao": "<path d=\"M5.2 8.4V3.6a1 1 0 0 1 2 0V7.2M7.2 7.2V2.8a1 1 0 0 1 2 0v4.4M9.2 7.2V3.6a1 1 0 0 1 2 0v5M11.2 6.8a1 1 0 0 1 2 0V10q0 4.1-4.5 4.1-2.6 0-4-2.2L2.9 9.3a1 1 0 0 1 1.7-1.1l.6.9\"/>", "video": "<rect x=\"1.5\" y=\"4\" width=\"9.5\" height=\"8\" rx=\"1.6\"/><path d=\"M11 7l3.5-2.1v6.2L11 9\"/>", "microfone": "<rect x=\"5.8\" y=\"1.6\" width=\"4.4\" height=\"8.4\" rx=\"2.2\"/><path d=\"M3.6 7.6a4.4 4.4 0 0 0 8.8 0M8 12v2.3M5.8 14.3h4.4\"/>", "som": "<path d=\"M2.3 6h2.4L8 3.1v9.8L4.7 10H2.3zM10.6 5.8a3 3 0 0 1 0 4.4M12.4 3.9a5.6 5.6 0 0 1 0 8.2\"/>", "som-baixo": "<path d=\"M2.3 6h2.4L8 3.1v9.8L4.7 10H2.3zM10.6 6.4a2.2 2.2 0 0 1 0 3.2\"/>", "joinha": "<path d=\"M5 7.2l2.4-4.9q1.8.2 1.6 2L8.7 6.4h3.6q1.6.1 1.3 1.7l-.8 4.5q-.3 1.4-1.6 1.4H5z\"/><rect x=\"1.8\" y=\"7.2\" width=\"3.2\" height=\"6.8\" rx=\"0.8\"/>", "joinha-baixo": "<g transform=\"rotate(180 8 8)\"><path d=\"M5 7.2l2.4-4.9q1.8.2 1.6 2L8.7 6.4h3.6q1.6.1 1.3 1.7l-.8 4.5q-.3 1.4-1.6 1.4H5z\"/><rect x=\"1.8\" y=\"7.2\" width=\"3.2\" height=\"6.8\" rx=\"0.8\"/></g>", "ajuda": "<circle cx=\"8\" cy=\"8\" r=\"6.2\"/><path d=\"M6.1 6.3a1.9 1.9 0 1 1 2.7 1.7q-.8.4-.8 1.2v.3M8 11.6v.1\"/>", "enviar": "<path d=\"M2.3 7.6L13.8 2.2l-2.6 11.6-3.4-4.6zM7.8 9.2l6-7\"/>", "ia": "<path d=\"M7 2.2l1.4 3.6L12 7.2 8.4 8.6 7 12.2 5.6 8.6 2 7.2l3.6-1.4zM12.3 10.4l.6 1.5 1.5.6-1.5.6-.6 1.5-.6-1.5-1.5-.6 1.5-.6z\"/>", "festa": "<path d=\"M2.4 13.6l2.9-8.4 5.5 5.5zM9 2.2v1.6M13.8 7H12.2M12.4 3.6l-1.2 1.2M9.6 6.4q1.2-1.6 3-1.4\"/>", "aprender": "<path d=\"M1.4 6L8 3l6.6 3L8 9zM4 7.2v3.3q4 2.6 8 0V7.2M14.6 6v3.6\"/>", "livro": "<path d=\"M3 3.2Q3 2 4.2 2h8.3v9.6H4.2Q3 11.6 3 12.8zM3 12.8Q3 14 4.2 14h8.3v-2.4M6 5h4\"/>", "janela": "<rect x=\"1.5\" y=\"2.5\" width=\"13\" height=\"11\" rx=\"1.6\"/><path d=\"M1.5 5.6h13M3.8 4.1h.1M5.6 4.1h.1\"/>", "ampulheta": "<path d=\"M4 1.9h8M4 14.1h8M5 1.9v2.6L8 8l3-3.5V1.9M5 14.1v-2.6L8 8l3 3.5v2.6\"/>", "local": "<path d=\"M8 14.2s-4.6-4.3-4.6-7.8a4.6 4.6 0 0 1 9.2 0c0 3.5-4.6 7.8-4.6 7.8z\"/><circle cx=\"8\" cy=\"6.4\" r=\"1.7\"/>", "calendario": "<rect x=\"1.8\" y=\"3.2\" width=\"12.4\" height=\"10.8\" rx=\"1.6\"/><path d=\"M1.8 6.6h12.4M5.2 1.8v2.8M10.8 1.8v2.8\"/>", "sol": "<circle cx=\"8\" cy=\"8\" r=\"3\"/><path d=\"M8 1.4v1.4M8 13.2v1.4M1.4 8h1.4M13.2 8h1.4M3.3 3.3l1 1M11.7 11.7l1 1M3.3 12.7l1-1M11.7 4.3l1-1\"/>", "chuva": "<path d=\"M4.6 10.4H4a2.7 2.7 0 0 1-.4-5.4A3.6 3.6 0 0 1 10.5 4a2.8 2.8 0 0 1 1.3 5.4M5.6 12l-.8 2M8.6 12l-.8 2M11.6 11.4l-.8 2\"/>", "tempestade": "<path d=\"M4.6 10.4H4a2.7 2.7 0 0 1-.4-5.4A3.6 3.6 0 0 1 10.5 4a2.8 2.8 0 0 1 1.3 5.4M8.8 9.6L7 12.3h2.3l-1.6 2.6\"/>", "gota": "<path d=\"M8 1.8S3.6 6.8 3.6 9.8a4.4 4.4 0 0 0 8.8 0C12.4 6.8 8 1.8 8 1.8z\"/>", "bandeira": "<path d=\"M3.5 14.2V2.4M3.5 2.8h8.4l-1.9 3.1 1.9 3.1H3.5\"/>", "email": "<rect x=\"1.8\" y=\"3.4\" width=\"12.4\" height=\"9.2\" rx=\"2\"/><path d=\"M2.4 4.6L8 9l5.6-4.4\"/>", "relogio": "<circle cx=\"8\" cy=\"8\" r=\"6\"/><path d=\"M8 4.6V8l2.3 1.6\"/>"};
  const MAPA = {"→": ["seta-d", null], "←": ["seta-e", null], "↑": ["seta-c", null], "↓": ["seta-b", null], "↗": ["externo", null], "↔": ["troca", null], "⇄": ["troca", null], "⇆": ["troca", null], "↻": ["atualizar", null], "↺": ["girar", null], "↶": ["desfazer", null], "↩": ["desfazer", null], "↷": ["refazer", null], "⇩": ["baixar", null], "⇪": ["subir", null], "✕": ["fechar", null], "✖": ["fechar", null], "✓": ["ok", null], "✔": ["ok", null], "⚠": ["alerta", null], "▾": ["chev-b", null], "▴": ["chev-c", null], "▸": ["chev-d", null], "▼": ["tri-b", null], "▲": ["tri-c", null], "▶": ["tri-d", null], "◀": ["tri-e", null], "▤": ["lista", null], "⛶": ["tela-cheia", null], "☰": ["menu", null], "▦": ["grade", null], "⎙": ["imprimir", null], "●": ["ponto", null], "○": ["circulo", null], "◐": ["meio", null], "◧": ["coluna", null], "■": ["quadrado", null], "☐": ["caixa", null], "☑": ["caixa-ok", null], "★": ["estrela", null], "✎": ["editar", null], "✉": ["email", null], "⚑": ["bandeira", null], "➤": ["enviar", null], "❔": ["ajuda", null], "☀": ["sol", null], "⛈": ["tempestade", null], "⏳": ["ampulheta", null], "⏱": ["relogio", null], "✋": ["mao", null], "✍": ["editar", null], "✅": ["ok", "#2e7d4f"], "❌": ["fechar", "#b3261e"], "⬜": ["caixa", "#8a958f"], "🖨": ["imprimir", null], "📝": ["editar", null], "📋": ["prancheta", null], "📎": ["anexo", null], "📁": ["pasta", null], "📄": ["documento", null], "🗜": ["zip", null], "💾": ["salvar", null], "🗑": ["lixeira", null], "🔒": ["cadeado", null], "🔑": ["chave", null], "👁": ["olho", null], "👀": ["olho", null], "🔎": ["lupa", null], "🔍": ["lupa", null], "💡": ["dica", null], "🧪": ["teste", null], "👆": ["clique", null], "🎥": ["video", null], "🎬": ["video", null], "🎤": ["microfone", null], "🔊": ["som", null], "🔈": ["som-baixo", null], "👍": ["joinha", null], "👎": ["joinha-baixo", null], "🤖": ["ia", null], "🎉": ["festa", null], "🎓": ["aprender", null], "📘": ["livro", null], "🪟": ["janela", null], "📍": ["local", null], "🗓": ["calendario", null], "📅": ["calendario", null], "🌧": ["chuva", null], "💧": ["gota", null]};
  const CORES_EMOJI = {"⚠": "#c77410"};

  const SEL = "️";
  const chaves = Object.keys(MAPA).sort((a, b) => b.length - a.length).map(c => c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const RE = new RegExp("(" + chaves.join("|") + ")" + SEL + "?", "gu");
  const TEM = new RegExp("(" + chaves.join("|") + ")", "u");
  const PICTO = /[\u{1F000}-\u{1FFFF}☀-➿️]/u;   // emojis de verdade (somem de dicas e listas de opção)
  const SEM_ICONE = new Set(["SCRIPT", "STYLE", "TEXTAREA", "INPUT", "SELECT", "OPTION", "OPTGROUP", "TITLE", "CODE", "NOSCRIPT", "TEMPLATE", "svg", "SVG", "text", "tspan", "title"]);
  const ESTILO_SVG = "width:1em;height:1em;flex:none;vertical-align:-.14em;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;overflow:visible";
  const ESCONDIDO = "position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0";

  function svg(nome, cor){
    const d = ICONES[nome]; if (!d) return "";
    return '<svg class="uc-i uc-i-' + nome + '" viewBox="0 0 16 16" aria-hidden="true" focusable="false" style="' + ESTILO_SVG + (cor ? ";color:" + cor : "") + '">' + d + "</svg>";
  }
  function corDe(simbolo, comSeletor){ const m = MAPA[simbolo]; return m[1] || (comSeletor ? CORES_EMOJI[simbolo] : null) || null; }

  // monta o pedaço que entra no lugar do símbolo: o desenho + o símbolo escondido (mantém o texto igual)
  function pedaco(doc, simbolo, comSeletor){
    const s = doc.createElement("span");
    s.className = "uc-ic"; s.setAttribute("data-uc-ic", MAPA[simbolo][0]);
    s.style.cssText = "display:inline-flex;align-items:center;position:relative;line-height:1";
    s.innerHTML = svg(MAPA[simbolo][0], corDe(simbolo, comSeletor)) + '<span style="' + ESCONDIDO + '"></span>';
    s.lastChild.textContent = simbolo + (comSeletor ? SEL : "");
    return s;
  }

  function pular(no){
    for (let e = no.parentNode; e && e.nodeType === 1; e = e.parentNode) {
      if (SEM_ICONE.has(e.nodeName) || e.isContentEditable || e.classList.contains("uc-ic") || e.hasAttribute("data-uc-sem-icone")) return true;
    }
    return false;
  }
  function trocarTexto(no){
    const t = no.nodeValue; if (!t || !no.parentNode || !TEM.test(t) || pular(no)) return;
    const doc = no.ownerDocument, frag = doc.createDocumentFragment(); let ult = 0, m;
    RE.lastIndex = 0;
    while ((m = RE.exec(t))) {
      if (m.index > ult) frag.appendChild(doc.createTextNode(t.slice(ult, m.index)));
      frag.appendChild(pedaco(doc, m[1], m[0].length > m[1].length));
      ult = m.index + m[0].length;
    }
    if (ult < t.length) frag.appendChild(doc.createTextNode(t.slice(ult)));
    no.parentNode.replaceChild(frag, no);
  }
  // dicas (title), textos de exemplo e listas de opção não aceitam desenho: o emoji só sai
  function limparAtributos(el){
    ["title", "placeholder", "aria-label"].forEach(a => { const v = el.getAttribute && el.getAttribute(a); if (v && PICTO.test(v)) el.setAttribute(a, tirarEmoji(v)); });
    if (el.nodeName === "OPTION" && PICTO.test(el.textContent)) el.textContent = tirarEmoji(el.textContent);
  }
  function tirarEmoji(v){ return v.replace(new RegExp("[\\u{1F000}-\\u{1FFFF}\\u2600-\\u27BF]\\uFE0F?\\s?", "gu"), "").replace(/️/g, ""); }

  function varrer(raiz){
    if (!raiz) return;
    if (raiz.nodeType === 3) { trocarTexto(raiz); return; }
    if (raiz.nodeType !== 1 && raiz.nodeType !== 11 && raiz.nodeType !== 9) return;
    if (raiz.nodeType === 1) { if (raiz.classList && raiz.classList.contains("uc-ic")) return; limparAtributos(raiz); }
    const doc = raiz.ownerDocument || raiz;
    const textos = [], w = doc.createTreeWalker(raiz, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (n.nodeType === 3) { if (TEM.test(n.nodeValue)) textos.push(n); }
      else if (n.hasAttribute("title") || n.hasAttribute("placeholder") || n.hasAttribute("aria-label") || n.nodeName === "OPTION") limparAtributos(n);
    }
    textos.forEach(trocarTexto);
  }

  const observados = new WeakSet();
  function observar(raiz){
    if (!raiz || observados.has(raiz)) return; observados.add(raiz);
    varrer(raiz);
    new MutationObserver(lista => {
      for (const r of lista) {
        if (r.type === "characterData") trocarTexto(r.target);
        else if (r.type === "attributes") limparAtributos(r.target);
        else r.addedNodes.forEach(varrer);
      }
    }).observe(raiz, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["title", "placeholder", "aria-label"] });
  }

  window.UCIcones = { svg: (nome, cor) => svg(nome, cor), lista: () => Object.keys(ICONES), observar, varrer, mapa: MAPA };
  const iniciar = () => observar(document.body || document.documentElement);
  if (document.body) iniciar(); else document.addEventListener("DOMContentLoaded", iniciar);
})();
