/* Conferência set/26 — submódulo TEMPORÁRIO do Gerencial (11/11/2026).
   Só lê window.CONF_SET26 (dados.js). Não grava nada, não pede pasta, não usa gerencial.js. */
(function () {
  "use strict";
  var D = window.CONF_SET26;
  var $ = function (s) { return document.querySelector(s); };
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function brl(v) { if (v == null || isNaN(v)) return "—"; return "R$ " + Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function sinal(v) { return Math.abs(v) < 10 ? "zero" : (v > 0 ? "pos" : "neg"); }

  if (!D) { document.querySelector("main").innerHTML = '<div class="vazio">Os dados da conferência (dados.js) não foram encontrados.</div>'; return; }

  /* ---------- textos fixos ---------- */
  var PASSOS = [
    { t: "O SAP registra o dinheiro que saiu", x: "Cada pagamento vira uma linha no SAP: quem recebeu, quanto e quando. O SAP sabe <b>quanto</b>, mas não sabe direito <b>para quê</b> (como a fatura do cartão que diz só “Supermercado R$ 800”).", h: "Pronto. A ferramenta lê a mesma extração que o analista usa." },
    { t: "A apuração põe cada gasto na gaveta certa", x: "O analista dá uma <b>categoria</b> a cada linha (ex.: “MENOTIS - BM 07”, “Indireto - vigilância”, “Outras áreas”). Depois, na aba <b>RESUMO</b>, ele faz a conta do mês: <b>acumulado de setembro − acumulado de agosto</b>, e às vezes digita ajustes à mão.", h: "A ferramenta usa a categoria do analista, mas só as linhas marcadas como set/26. É aqui que nasce a maior parte das diferenças.", falta: true },
    { t: "O boletim de medição diz o que foi feito", x: "O pagamento grande de uma empreiteira chega como um valor só. O boletim é a “notinha”: tantos metros de tubo, tantos m³ de terra, tantas tampas.", h: "Pronto em 7 obras: na maioria, o boletim bate com o SAP no centavo." },
    { t: "Cada gasto vai para a linha certa do Gerencial", x: "Gasto pequeno vai inteiro para uma linha (o “dicionário” aprendido nos meses anteriores). Gasto de empreiteira é repartido pelos itens do boletim. Material comprado pela Urba vira desconto.", h: "Funciona, mas o dicionário erra quando o gasto é novo ou quando o analista mudou de linha.", falta: true },
    { t: "O que sobra fica “a dividir”", x: "O que a ferramenta não soube colocar fica num quadro separado, com aviso. Nada some.", h: "Pronto." },
    { t: "Conferir e fechar o mês", x: "O montado e o Excel do analista ficam lado a lado, linha por linha. Cada diferença tem etiqueta, explicação e correção. Quando tudo bater, o mês é fechado e não muda mais.", h: "É esta tela. O Excel do analista continua sendo o oficial.", falta: true }
  ];
  var TIPOS = {
    LUGAR: { n: "Gaveta trocada", x: "O dinheiro é o mesmo, só foi para outra linha. Como guardar a conta de luz na pasta da água.", c: "Ensinar a ferramenta: a categoria passa a apontar para a linha que o analista usou. Vale para os próximos meses.", q: "ferramenta" },
    NOVA: { n: "Gasto novo", x: "A categoria apareceu pela primeira vez. A ferramenta não tinha como saber onde colocá-la e deixou “a dividir”.", c: "O analista escolhe a linha uma vez; a ferramenta lembra nos próximos meses.", q: "analista (uma vez)" },
    AJUSTE_MAO: { n: "Ajuste à mão", x: "O analista digitou um valor que não está no SAP do mês: transferência entre obras, provisão, percentual, valor bruto + desconto de material.", c: "A ferramenta precisa de um lugar para registrar o ajuste, com o motivo e quem fez. Assim ele aparece e não se perde.", q: "ferramenta + analista" },
    MES_ANTERIOR: { n: "Conta de mês passado", x: "Entrou no SAP um lançamento com data de um mês antigo, ou algo foi estornado/reclassificado. O analista usa “acumulado de set − acumulado de ago”, então isso cai em set/26. A ferramenta olhava só as linhas marcadas como set/26.", c: "A ferramenta passa a fazer a conta igual ao analista (acumulado − acumulado) e mostra a lista do que mudou nos meses anteriores.", q: "ferramenta" },
    FORA_DENTRO: { n: "Entra ou não entra", x: "Um custo que um lado considera da obra e o outro não (ex.: vigilância, seguro, outras áreas, reclassificações).", c: "Regra clara e única: o que entra e o que fica fora do Gerencial. Precisa da decisão do Felipe/gestor.", q: "Felipe decide" },
    BOLETIM: { n: "Medição", x: "Diferença ligada ao boletim de medição: boletim não lançado, boletim diferente do SAP, divisão por serviço ou quantidade.", c: "Confirmar com o analista e ajustar a leitura do boletim.", q: "analista" },
    LINHA_NOVA: { n: "Linha nova", x: "O analista abriu uma linha nova no Excel de set/26 para algo que a ferramenta pôs numa linha que já existia (ou deixou a dividir).", c: "Na tela, ao lançar, poder criar a linha nova; a ferramenta lembra no mês seguinte.", q: "ferramenta + analista" },
    ERRO_ANALISTA_PROVAVEL: { n: "Provável esquecimento", x: "Tudo indica que faltou (ou sobrou) no Excel do analista. A evidência está na explicação.", c: "Confirmar com o analista. Se ele concordar, o Excel é que muda.", q: "analista" },
    NAO_ACHEI: { n: "Sem explicação ainda", x: "Não foi possível provar a origem com os arquivos. Já existe uma pergunta pronta para o analista.", c: "Perguntar ao analista.", q: "analista" }
  };
  var ORDEM_TIPOS = Object.keys(TIPOS);
  function etq(t) { return '<span class="etq ' + esc(t) + '" title="' + esc((TIPOS[t] || {}).x || "") + '">' + esc((TIPOS[t] || { n: t }).n) + "</span>"; }
  function cert(c) { var k = c === "comprovado" ? "comprovado" : (c === "provável" ? "provavel" : "nao"); return '<span class="cert ' + k + '">' + esc(c || "não achei") + "</span>"; }

  /* ---------- abas ---------- */
  function abrir(aba) {
    document.querySelectorAll(".abas button[data-aba]").forEach(function (b) { b.classList.toggle("ativa", b.dataset.aba === aba); });
    document.querySelectorAll(".aba").forEach(function (s) { s.classList.toggle("ativa", s.id === "aba-" + aba); });
    try { localStorage.setItem("confSet26.aba", aba); } catch (e) {}
    window.scrollTo(0, 0);
  }
  document.querySelectorAll(".abas button[data-aba]").forEach(function (b) { b.onclick = function () { abrir(b.dataset.aba); }; });
  $("#geradoEm").textContent = "dados de " + (D.gerado_em || "");

  /* ---------- 1. como funciona ---------- */
  $("#passos").innerHTML = PASSOS.map(function (p, i) {
    return '<div class="passo"><span class="n">' + (i + 1) + "</span><h3>" + p.t + "</h3><p>" + p.x + '</p><div class="hoje' + (p.falta ? " falta" : "") + '"><b>Hoje:</b> ' + p.h + "</div></div>";
  }).join("");
  var somaTipo = {};
  D.obras.forEach(function (o) { (o.diferencas || []).forEach(function (d) { somaTipo[d.tipo] = (somaTipo[d.tipo] || 0) + Math.abs(d.valor || 0); }); });
  $("#tipos").innerHTML = ORDEM_TIPOS.map(function (k) {
    var t = TIPOS[k];
    return '<div class="tipo">' + etq(k) + "<p>" + t.x + '</p><div class="corrige"><b>Como corrigir:</b> ' + t.c + ' <span class="muted">(' + esc(t.q) + ")</span></div>" +
      (somaTipo[k] ? '<div class="exemplo">Em set/26: ' + brl(somaTipo[k]) + " em diferenças com esta etiqueta (soma sem sinal).</div>" : "") + "</div>";
  }).join("");
  $("#descoberta").innerHTML = D.descoberta || "";

  /* ---------- etiquetas da obra (13/11): o que ainda não bate e o que fica fora ---------- */
  var ETQ_OBRA = { ok: "✓ Bate", fora: "Fica fora", analista: "Perguntar ao analista", ferramenta: "Falta na ferramenta", decisao: "Você decide" };
  function etiquetasObra(o, curto) {
    var es = o.etiquetas_obra || [];
    if (!es.length) return "";
    return '<div class="etq-obra' + (curto ? " curto" : "") + '">' + es.map(function (e) {
      return '<div class="eo ' + esc(e.t) + '"><b>' + esc(ETQ_OBRA[e.t] || e.t) + "</b> " + esc(e.x) + "</div>";
    }).join("") + "</div>";
  }

  /* ---------- 2. carteira ---------- */
  var conferidas = D.obras.filter(function (o) { return o.status === "conferida"; });
  var cab = "<tr><th>Obra</th><th class='n'>Apuração (SAP set/26)</th><th class='n'>Montado</th><th class='n'>Excel do analista</th><th class='n'>Diferença</th><th class='n'>Com as correções 1 e 3 (teste)</th><th>Linhas que batem</th><th>Etiquetas</th><th>Certeza</th></tr>";
  $("#tabCarteira").innerHTML = cab + conferidas.map(function (o) {
    var t = o.totais || {}, p = o.placar || {};
    var pct = p.linhas_com_valor ? Math.round(100 * p.linhas_batem / p.linhas_com_valor) : 0;
    var cont = {}; (o.diferencas || []).forEach(function (d) { cont[d.tipo] = (cont[d.tipo] || 0) + 1; });
    var ce = { comprovado: 0, provável: 0, "não achei": 0 }; (o.diferencas || []).forEach(function (d) { ce[d.certeza] = (ce[d.certeza] || 0) + 1; });
    var dc = o.diferenca_corrigida;
    return '<tr class="clic" data-obra="' + esc(o.codigo) + '"><td class="col-obra"><b>' + esc(o.obra) + '</b><br><span class="muted">' + esc(o.codigo) + "</span>" + etiquetasObra(o, true) + "</td>" +
      "<td class='n'>" + brl(t.apuracao_set) + "</td><td class='n'>" + brl(t.montado) + "</td><td class='n'>" + brl(t.excel) + "</td>" +
      "<td class='n " + sinal(t.diferenca) + "'><b>" + brl(t.diferenca) + "</b></td>" +
      "<td class='n " + (dc == null ? "" : sinal(dc)) + "'>" + (dc == null ? '<span class="muted">não muda</span>' : "<b>" + brl(dc) + "</b>") + "</td>" +
      '<td><div class="barra"><i style="width:' + pct + '%"></i></div><span class="muted">' + (p.linhas_batem || 0) + " de " + (p.linhas_com_valor || 0) + "</span></td>" +
      '<td><div class="mini-etq">' + ORDEM_TIPOS.filter(function (k) { return cont[k]; }).map(function (k) { return etq(k) + "<small>" + cont[k] + "</small>"; }).join(" ") + "</div></td>" +
      "<td><small>" + ce.comprovado + " comprovado · " + ce["provável"] + " provável · " + ce["não achei"] + " sem explicação</small></td></tr>";
  }).join("");
  document.querySelectorAll("#tabCarteira tr.clic").forEach(function (tr) { tr.onclick = function () { $("#selObra").value = tr.dataset.obra; desenharObra(); abrir("obra"); }; });
  var fora = D.obras.filter(function (o) { return o.status !== "conferida"; });
  $("#foraConferencia").innerHTML = "<h3>Fora desta conferência</h3>" + (fora.length ? "<ul>" + fora.map(function (o) { return "<li><b>" + esc(o.obra) + "</b>: " + esc(o.motivo_fora) + "</li>"; }).join("") + "</ul>" : '<p class="muted">Nenhuma.</p>');

  /* ---------- 3. obra ---------- */
  $("#selObra").innerHTML = conferidas.map(function (o) { return '<option value="' + esc(o.codigo) + '">' + esc(o.obra) + "</option>"; }).join("");
  $("#selTipo").innerHTML += ORDEM_TIPOS.map(function (k) { return '<option value="' + k + '">' + esc(TIPOS[k].n) + "</option>"; }).join("");
  ["#selObra", "#selTipo", "#selCerteza"].forEach(function (s) { $(s).onchange = desenharObra; });
  $("#busca").oninput = desenharObra;

  function desenharObra() {
    var o = conferidas.find(function (x) { return x.codigo === $("#selObra").value; }) || conferidas[0];
    if (!o) { $("#obraDetalhe").innerHTML = '<div class="vazio">Nenhuma obra.</div>'; return; }
    try { localStorage.setItem("confSet26.obra", o.codigo); } catch (e) {}
    var t = o.totais || {}, ft = $("#selTipo").value, fc = $("#selCerteza").value, q = $("#busca").value.trim().toLowerCase();
    var difs = (o.diferencas || []).filter(function (d) {
      if (ft && d.tipo !== ft) return false;
      if (fc && d.certeza !== fc) return false;
      if (q) { var s = JSON.stringify(d).toLowerCase(); if (s.indexOf(q) < 0) return false; }
      return true;
    });
    var h = '<div class="cartao destaque"><h1>' + esc(o.obra) + "</h1><p>" + esc(o.resumo_obra || "") + "</p>" +
      '<div class="numeros">' +
      '<div class="numero"><small>Apuração (SAP set/26)</small><b>' + brl(t.apuracao_set) + "</b></div>" +
      '<div class="numero"><small>Montado pela ferramenta</small><b>' + brl(t.montado) + "</b></div>" +
      '<div class="numero"><small>Excel do analista</small><b>' + brl(t.excel) + "</b></div>" +
      '<div class="numero"><small>Diferença</small><b class="' + sinal(t.diferenca) + '">' + brl(t.diferenca) + "</b></div></div>" +
      (o.etiquetas_obra && o.etiquetas_obra.length ? "<h3>O que ainda não bate e o que fica fora" + (o.diferenca_corrigida != null ? " — com as correções 1 e 3 a diferença fica em " + brl(o.diferenca_corrigida) : "") + "</h3>" + etiquetasObra(o, false) : "") +
      (o.arquivos ? '<p class="muted">Arquivos: apuração ' + esc(o.arquivos.apuracao) + " · Gerencial base " + esc(o.arquivos.base) + " · Excel do analista " + esc(o.arquivos.excel_analista) + "</p>" : "") + "</div>";
    if (o.ponte && o.ponte.length) {
      h += '<div class="cartao"><h3>Do total da apuração ao total do Excel do analista</h3><p class="muted">Cada passo mostra o que o analista somou ou tirou e por quê.</p><table class="ponte">' +
        o.ponte.map(function (p, i) {
          var tot = i === 0 || i === o.ponte.length - 1 || p.subtotal;
          return "<tr" + (tot ? ' class="total"' : "") + "><td>" + (p.tipo ? etq(p.tipo) + " " : "") + esc(p.passo) + "</td><td class='n'>" + (tot ? "" : (p.valor > 0 ? "+ " : "")) + brl(p.valor) + "</td></tr>";
        }).join("") + "</table>" + (o.ponte_aviso ? '<p class="muted">' + esc(o.ponte_aviso) + "</p>" : "") + "</div>";
    }
    h += "<h2>" + difs.length + " diferença(s)" + (ft || fc || q ? " com o filtro" : "") + "</h2>";
    if (!difs.length) h += '<div class="vazio">Nenhuma diferença com esse filtro.</div>';
    h += difs.map(function (d, i) {
      var linhas = (d.linhas || []).map(function (l) {
        var dl = (l.montado || 0) - (l.excel || 0);
        return "<tr><td>" + esc(l.linha) + (l.bloco ? '<br><span class="muted">' + esc(l.bloco) + "</span>" : "") + "</td><td class='n'>" + brl(l.montado) + "</td><td class='n'>" + brl(l.excel) + "</td><td class='n " + sinal(dl) + "'>" + brl(dl) + "</td></tr>";
      }).join("");
      return '<details class="dif ' + esc(d.tipo) + '"' + (i < 3 && !q ? " open" : "") + "><summary>" + etq(d.tipo) + '<span class="tit">' + esc(d.titulo) + '</span><span class="valor">' + brl(d.valor) + "</span>" + cert(d.certeza) + "</summary>" +
        '<div class="corpo">' +
        (linhas ? '<div class="bloco tabela-rolagem"><table class="tab"><tr><th>Linha do Gerencial</th><th class="n">Montado</th><th class="n">Excel do analista</th><th class="n">Diferença</th></tr>' + linhas + "</table></div>" : "") +
        (d.categorias && d.categorias.length ? '<div class="bloco cats"><small>Categorias da apuração</small>' + d.categorias.map(esc).join(" · ") + "</div>" : "") +
        '<div class="bloco"><small>Por quê</small>' + esc(d.explicacao) + "</div>" +
        '<div class="bloco"><small>Como corrigir</small>' + esc(d.como_corrigir) + (d.quem ? ' <span class="muted">— quem: ' + esc(d.quem) + "</span>" : "") + "</div>" +
        (d.pergunta_analista ? '<div class="bloco pergunta"><small>Pergunta para o analista</small>' + esc(d.pergunta_analista) + "</div>" : "") +
        "</div></details>";
    }).join("");
    $("#obraDetalhe").innerHTML = h;
  }

  /* ---------- 4. perguntas ---------- */
  var perguntas = [];
  conferidas.forEach(function (o) { (o.diferencas || []).forEach(function (d) { if (d.pergunta_analista) perguntas.push({ obra: o.obra, codigo: o.codigo, tipo: d.tipo, valor: d.valor, titulo: d.titulo, pergunta: d.pergunta_analista }); }); });
  var porObra = {};
  perguntas.forEach(function (p) { (porObra[p.obra] = porObra[p.obra] || []).push(p); });
  $("#listaPerguntas").innerHTML = Object.keys(porObra).map(function (ob) {
    return '<div class="grupo-obra"><h2>' + esc(ob) + " (" + porObra[ob].length + ")</h2>" + porObra[ob].map(function (p) {
      return '<div class="pq"><div class="meta">' + etq(p.tipo) + " " + esc(p.titulo) + " · " + brl(p.valor) + "</div>" + esc(p.pergunta) + "</div>";
    }).join("") + "</div>";
  }).join("") || '<div class="vazio">Nenhuma pergunta.</div>';
  function textoPerguntas() {
    return Object.keys(porObra).map(function (ob) { return ob.toUpperCase() + "\n" + porObra[ob].map(function (p, i) { return (i + 1) + ". " + p.pergunta + " (" + brl(p.valor) + ")"; }).join("\n"); }).join("\n\n");
  }
  $("#btnCopiar").onclick = function () {
    var t = textoPerguntas();
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { $("#btnCopiar").textContent = "Copiado ✓"; }, function () { window.prompt("Copie o texto:", t); });
  };
  $("#btnExportar").onclick = function () {
    var linhas = [["Obra", "Etiqueta", "Assunto", "Valor", "Pergunta"]].concat(perguntas.map(function (p) { return [p.obra, (TIPOS[p.tipo] || {}).n || p.tipo, p.titulo, String((p.valor || 0).toFixed(2)).replace(".", ","), p.pergunta]; }));
    var csv = "﻿" + linhas.map(function (l) { return l.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(";"); }).join("\r\n");
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })); a.download = "Perguntas aos analistas - Gerencial set-26.csv"; a.click();
  };
  $("#btnEmail").onclick = function () {
    var corpo = "Olá. Na conferência do Gerencial de set/26, ficaram estas perguntas:\n\n" + textoPerguntas();
    if (corpo.length > 1800) corpo = corpo.slice(0, 1800) + "\n\n(lista completa no arquivo exportado)";
    location.href = "mailto:?subject=" + encodeURIComponent("Gerencial set/26 - perguntas da conferência") + "&body=" + encodeURIComponent(corpo);
  };

  /* ---------- 5. corrigir ---------- */
  var grupos = {};
  conferidas.forEach(function (o) { (o.diferencas || []).forEach(function (d) { var g = grupos[d.tipo] = grupos[d.tipo] || { soma: 0, itens: [] }; g.soma += Math.abs(d.valor || 0); g.itens.push({ o: o.obra, d: d }); }); });
  $("#listaCorrecoes").innerHTML = (D.correcoes || []).map(function (c) {
    return '<div class="corr"><h3>' + esc(c.titulo) + "</h3><p>" + esc(c.texto) + "</p>" + (c.valor ? '<p class="muted">Explica ' + brl(c.valor) + " em set/26.</p>" : "") + "</div>";
  }).join("") + ORDEM_TIPOS.filter(function (k) { return grupos[k]; }).map(function (k) {
    var g = grupos[k];
    g.itens.sort(function (a, b) { return Math.abs(b.d.valor) - Math.abs(a.d.valor); });
    return '<div class="corr"><h3>' + etq(k) + " " + esc(TIPOS[k].n) + " — " + g.itens.length + " caso(s), " + brl(g.soma) + "</h3><p>" + TIPOS[k].c + "</p><ul>" +
      g.itens.map(function (x) { return "<li><b>" + esc(x.o) + "</b>: " + esc(x.d.titulo) + " (" + brl(x.d.valor) + ") — " + esc(x.d.como_corrigir) + "</li>"; }).join("") + "</ul></div>";
  }).join("");

  /* ---------- início ---------- */
  var obraSalva = null, abaSalva = null;
  try { obraSalva = localStorage.getItem("confSet26.obra"); abaSalva = localStorage.getItem("confSet26.aba"); } catch (e) {}
  if (obraSalva && conferidas.some(function (o) { return o.codigo === obraSalva; })) $("#selObra").value = obraSalva;
  desenharObra();
  if (abaSalva && document.getElementById("aba-" + abaSalva)) abrir(abaSalva);
})();
