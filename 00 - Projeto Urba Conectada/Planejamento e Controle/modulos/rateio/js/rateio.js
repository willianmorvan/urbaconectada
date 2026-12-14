/* =====================================================================
   RATEIO BACKOFFICE — tela
   Página inicial com dois cartões (como a Central):
     • Calculadora backoffice: Extração do SAP, Visão do mês, Operacional,
       Projetos, AT, SSMA, Pontuais e Análise de resquícios
     • Operação: Nota de débito e Diagramas
   No topo, os dois botões levam direto de uma seção para a outra.
   Ao abrir, carrega direto do Banco de dados (só essa pasta fica conectada).
   Na primeira vez, a carga inicial lê Calculadoras e Reclassificações.
   ===================================================================== */
const fmtR = (n, d) => n == null || isNaN(n) ? "—" : n.toLocaleString("pt-BR", { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
const fmtP = n => n == null ? "—" : (n * 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "%";
const USUARIO_ND = "MS0069749";
const LIMITE_IMOBILIZADOS = 110000;

function mensagem(tipo, texto){
  const d = document.createElement("div");
  d.className = "m-" + tipo; d.textContent = texto; d.title = "Clique para fechar";
  d.onclick = () => d.remove();
  $("msgs").appendChild(d);
  setTimeout(() => d.remove(), tipo === "ok" ? 8000 : 25000);
}
function carregando(sim, t){ $("carregando").hidden = !sim; if (t) $("carregando").textContent = t; }
function irPara(t){ document.body.className = "tela-" + t; window.scrollTo(0, 0); }

/* ---------------- estado ---------------- */
const S = {
  pastas: { bd: null, calc: null, rec: null }, estados: { bd: "", calc: "", rec: "" },
  meses: {}, cadastro: { diagramas: [], centros: {} }, gruposNd: CLASSES_ND_PADRAO.slice(),
  mes: "", secao: "inicio", aba: { calc: "visao", op: "nota", res: "composicao" },
  optNd: { juntar3102: true, minimo: 0 },   // todo 3102 vai na classe 3102010022
  ndCentro: "", temModeloNd: false, exp: {}, notas: {}, vista: {}, plano: null, sapMes: {}, sapAtual: undefined, carga: null, centroAberto: "", resMes: ""
};
const PASTAS = {
  bd: { chave: "rateio-bd", modo: "readwrite", id: "rateioBd" },
  calc: { chave: "rateio-calculadoras", modo: "read", id: "rateioCalc" },
  rec: { chave: "rateio-reclassificacoes", modo: "read", id: "rateioRec" }
};
const ABAS = {
  calc: [["ano", "Visão do ano"], ["producao", "Rateio Produção (Power BI)"], ["visao", "Visão do mês"], ["operacional", "Operacional"], ["projetos", "Projetos"], ["at", "AT"], ["ssma", "SSMA"], ["pontuais", "Pontuais"], ["diagramas", "Diagramas"], ["analise", "Análise de resquícios"]],
  op: [["nota", "Nota de débito"], ["conferencia", "Conferência no SAP"], ["notares", "Nota de resquícios"]],
  res: [["composicao", "Centro a centro"], ["variacao", "Subiu ou desceu (lista)"]]
};

/* ---------------- pastas (mesmo banco do navegador dos outros módulos) ---------------- */
const temPasta = !!window.showDirectoryPicker;
function bancoPastas(){
  return new Promise((res, rej) => {
    const rq = indexedDB.open("apuracaoObras", 2);
    rq.onupgradeneeded = () => {
      const db = rq.result;
      if (!db.objectStoreNames.contains("pastas")) db.createObjectStore("pastas");
      if (!db.objectStoreNames.contains("indice")) db.createObjectStore("indice");
    };
    rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error);
  });
}
async function dbGet(chave){ try { const db = await bancoPastas(); return await new Promise(r => { const g = db.transaction("pastas").objectStore("pastas").get(chave); g.onsuccess = () => r(g.result || null); g.onerror = () => r(null); }); } catch (e) { return null; } }
async function dbPut(chave, valor){ try { const db = await bancoPastas(); await new Promise(r => { const tx = db.transaction("pastas", "readwrite"); tx.objectStore("pastas").put(valor, chave); tx.oncomplete = r; tx.onerror = r; }); } catch (e) {} }
async function permissao(h, modo, pedir){
  try { let p = await h.queryPermission({ mode: modo }); if (p !== "granted" && pedir) p = await h.requestPermission({ mode: modo }); return p; }
  catch (e) { return "denied"; }
}
async function conectar(k){
  try {
    const h = await window.showDirectoryPicker({ id: PASTAS[k].id, mode: PASTAS[k].modo });
    S.pastas[k] = h; await dbPut(PASTAS[k].chave, h); S.estados[k] = "ok";
  } catch (e) { if (e.name !== "AbortError") mensagem("erro", "Não foi possível conectar a pasta: " + e.message); }
}

/* =====================================================================
   ENTRADA: direto do banco
   ===================================================================== */
async function entrar(){
  if (S.estados.bd !== "ok") {
    if (S.pastas.bd) S.estados.bd = (await permissao(S.pastas.bd, "readwrite", true)) === "granted" ? "ok" : "pedir";
    else if (!window.UCPastas) await conectar("bd");   // 25/11/2026: com a pasta da equipe, não pede a pasta Banco de dados (o bloco da entrada faz isso)
  }
  if (S.estados.bd !== "ok") { desenharEntrada(); return; }
  // Abrir na hora (24/11/2026): com o retrato na tela, lê a pasta em segundo plano (sem cobrir a página)
  const r = !!S.soRetrato;
  if (!r) carregando(true, "Abrindo o banco…");
  let tem = false, erro = false;
  try { tem = await abrirBanco(r ? momentoSeguro : null); } finally { if (!r) carregando(false); }
  if (r && !tem) { atualizando(false); mensagem("erro", "Não foi possível ler o banco do Rateio agora: a tela mostra os dados da última abertura."); return; }
  if (tem) {
    if (!r) carregando(true, "Montando o planejamento do ano…");
    try { await prepararAno(); } catch (e) { erro = true; mensagem("erro", "Planejamento do ano: " + e.message); } finally { if (!r) carregando(false); }
    const ks = Object.keys(S.meses).sort();
    if (r) {   // troca o retrato pelos dados de verdade, no mesmo mês e na mesma aba
      S.soRetrato = false; atualizando(false);
      if (!S.meses[S.mes]) S.mes = ks.find(k => aberto(S.meses[k])) || ks[ks.length - 1];
      desenhar();
    }
    else entrarNoMes(ks.find(k => aberto(S.meses[k])) || ks.pop());   // abre no primeiro mês em aberto
    // com a tela pronta: as extrações dos outros meses (usadas ao trocar de mês e nas telas da nota)
    // Abrir na hora (24/11/2026): também as notas do mês; tudo lido sem erro vira o retrato da próxima abertura
    if (window.UC) UC.depoisDaTela(async () => {
      await UC.emParalelo(Object.keys(S.meses), 3, async k => { await sapDoMes(k); await notaDoMes(k); });
      if (!erro && !bancoComFalha && !S.soRetrato) guardarRetrato();
    });
  }
  else { irPara("carga"); desenharCarga(); }
}
// Abrir na hora (24/11/2026): troca o retrato só quando a pessoa não está no meio de algo
// (janela aberta, digitando num campo ou ação com "Lendo…" na tela)
const podeTrocar = () => { const a = document.activeElement;
  return !document.querySelector("dialog[open]") && $("carregando").hidden && !(a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName) && !/^(file|checkbox|radio|button)$/.test(a.type)); };
const momentoSeguro = () => new Promise(ok => { const ver = () => podeTrocar() ? ok() : setTimeout(ver, 400); ver(); });
// aviso discreto enquanto a tela mostra o retrato
function atualizando(sim){
  let e = $("rbAtualizando");
  if (!sim) { if (e) e.remove(); return; }
  if (e) return;
  e = document.createElement("div"); e.id = "rbAtualizando"; e.textContent = "atualizando…";
  e.title = "A tela mostra os dados da última abertura; a pasta está sendo lida.";
  e.style.cssText = "position:fixed;right:14px;bottom:10px;z-index:40;font-size:12px;color:#6b6b6b;background:rgba(255,255,255,.85);padding:3px 10px;border-radius:10px;pointer-events:none";
  document.body.appendChild(e);
}
function desenharEntrada(){
  irPara("entrada");
  $("entradaTexto").textContent = !temPasta ? "Este navegador não permite conectar pastas. Use o Edge atualizado."
    : !S.pastas.bd ? "Na primeira vez, escolha a pasta Banco de dados (00 - Projeto Urba Conectada\\Banco de dados)."
    : "O navegador pede para liberar o acesso à pasta " + S.pastas.bd.name + ". Clique em Entrar.";
  // 25/11/2026: pasta da equipe (Permitir / Conectar) no lugar de escolher a pasta Banco de dados
  if (window.UCPastas && temPasta) {
    $("entradaTexto").textContent = "A ferramenta usa a pasta Banco de dados › Planejamento e Controle › Rateio Backoffice, que vem da pasta da equipe.";
    UCPastas.bloco({ antes: $("btnEntrar").parentNode, esconder: [$("btnEntrar")], chaves: ["rateio"], usa: "Rateio Backoffice" });
  }
}
function entrarNoMes(k){ S.mes = k; irPara("pagina"); desenhar(); }

/* =====================================================================
   CARGA INICIAL (tela própria, só na primeira vez ou quando você pedir)
   ===================================================================== */
function desenharCarga(){
  const linha = (k, nome, onde) => `<div class="pasta ${S.estados[k] === "ok" ? "ok" : ""}"><div><b>${nome}</b><span>${onde}</span><em>${S.estados[k] === "ok" ? "✓ conectada: " + esc(S.pastas[k].name) : S.pastas[k] ? esc(S.pastas[k].name) + " · clique em Conectar" : "não conectada"}</em></div><button class="bt" data-conectar="${k}">${S.pastas[k] ? "Trocar" : "Conectar"}</button></div>`;
  let h = `<h1>Carga inicial</h1><p>Feita uma vez só. Lê as Calculadoras de 2026, a extração do SAP usada em cada fechamento (dentro da Reclassificação do mês) e os diagramas, e grava tudo no Banco de dados. Depois disso, essas pastas não são mais usadas.</p>
    ${linha("calc", "Calculadoras", "Pública\\Planejamento e Controle\\Calculadora Backoffice")}
    ${linha("rec", "Reclassificações do ano", "Área de Trabalho\\Reclassificação\\2026")}`;
  const c = S.carga;
  if (c) {
    const ks = Object.keys(c.meses).sort();
    h += `<table class="tab tab--compacta" style="margin-top:12px"><thead><tr><th>Mês</th><th>Calculadora</th><th>Extração do fechamento</th><th class="n">Rateio backoffice</th><th>Conferência</th></tr></thead><tbody>`;
    ks.forEach(k => { const d = c.meses[k], f = c.fotos[k], cf = d.conferencia, ok = cf.itens.filter(i => i.ok).length;
      h += `<tr><td class="d"><b>${nomeMes(k)}</b></td><td>${esc(d.origem.arquivo)}</td><td>${f ? esc(f.exportUsado || f.arquivo) + " · " + fmtR(f.linhas.length) + " lanç." : '<span class="fa fa--r">não encontrada</span>'}</td><td class="n">${fmtR(d.resumo.rateio)}</td>
        <td>${cf.ok ? '<span class="fa fa--ok">✓ ' + ok + "/" + cf.itens.length + "</span>" : '<span class="fa fa--w" title="' + esc(cf.itens.filter(i => !i.ok).map(i => i.nome).join(" · ")) + '">' + ok + "/" + cf.itens.length + "</span>"}</td></tr>`; });
    h += `</tbody></table><p class="muted">Diagramas lidos: ${c.diagramas ? fmtR(c.diagramas.length) : "nenhum"}.${c.falhas.length ? " Problemas: " + esc(c.falhas.join(" · ")) : ""}</p>`;
  }
  h += `<div class="rodape-cartao"><span class="muted">Só lê as Calculadoras e as Reclassificações. Grava no banco só quando o Planejamento e Controle confirmar.</span>
    ${S.meses && Object.keys(S.meses).length ? '<button class="bt" id="btnVoltarCarga">Voltar</button>' : ""}
    <button class="bt ${c ? "" : "bt--forte"}" id="btnFazerCarga" ${S.estados.calc === "ok" && S.estados.rec === "ok" ? "" : "disabled"}>${c ? "Ler novamente" : "Fazer a carga"}</button>
    ${c ? '<button class="bt bt--forte" id="btnGravarCarga">Gravar no banco</button>' : ""}</div>`;
  $("cargaCorpo").innerHTML = h;
  document.querySelectorAll("[data-conectar]").forEach(b => b.onclick = async () => { await conectar(b.dataset.conectar); desenharCarga(); });
  const on = (id, f) => { const e = $(id); if (e) e.onclick = f; };
  on("btnFazerCarga", fazerCarga); on("btnGravarCarga", gravarCarga);
  on("btnVoltarCarga", () => entrarNoMes(S.mes || Object.keys(S.meses).sort().pop()));
}

/* =====================================================================
   SEÇÃO CALCULADORA
   ===================================================================== */
function quadroResumo(r, compacto){
  const QD = [["Analistas planejamento", "custo indireto obra · pontuais de salário", r.analistas], ["Imobilizados", "custo direto obra · pontuais de máquinas", r.imobilizados],
    ["Projetos para lançamento", "parte de lançamento dos projetos CPL", r.projetosLanc], ["Obras concluídas", "pontuais de AT", r.obrasConcluidas], ["Rateio backoffice", "vai para as obras pelos lotes", r.rateio]];
  let h = `<table class="qd"><tbody>`;
  const sd = !(Math.abs(r.total || 0) >= 0.005);   // TESTE 04/12/2026: custo zero → sem percentuais
  QD.forEach((q, i) => { const p = r.total ? (q[2] || 0) / r.total : 0;
    h += `<tr class="${i === 4 ? "dest" : ""}"><td><b>${q[0]}</b><div class="sub">${q[1]}</div>${compacto ? "" : `<div class="b"><i style="width:${Math.max(0, p * 100)}%"></i></div>`}</td><td class="n">R$ ${fmtR(q[2])}</td><td class="n">${sd ? "—" : fmtR(p * 100, 1) + "%"}</td></tr>`; });
  return h + `</tbody><tfoot><tr><td>Custo dos centros no mês</td><td class="n">R$ ${fmtR(r.total)}</td><td class="n">${sd ? "sem dados do mês" : "100%"}</td></tr></tfoot></table>`;
}
async function telaVisao(d){
  return await barraForaRateio(d) + telaVisaoMes(d);
}
// faixa "Fora do rateio" (Visão do mês e Operação → Nota de débito): lançamentos dos centros do mês em classes
// que não entram no rateio/nota; clique abre o pop-up explicado
async function barraForaRateio(d){
  const sap = d.semCusto ? null : await sapParaNota(S.mes), grupos = new Set(S.gruposNd), cs = new Set(d.centros.map(c => c.centro));
  S.foraMes = sap ? sap.linhas.filter(l => cs.has(l.centro) && !grupos.has(grupoClasse(l.classe))) : [];
  const t = S.foraMes.reduce((s, l) => s + l.valor, 0);
  return S.foraMes.length ? `<button class="fora-barra" id="btnFora"><b>Fora do rateio:</b> ${S.foraMes.length} lançamento${S.foraMes.length > 1 ? "s" : ""} · R$ ${fmtR(t, 2)} em classes que não entram na nota <span>Ver o que é ›</span></button>` : "";
}
// explicação em português simples do texto do SAP
function traduzirTexto(t){
  const s = String(t || "").trim(), n = normalizar(s);
  let m = s.match(/^VR\.?\s*REF\.?\s*NF\.?\s*0*(\d+)\s*-?\s*\w?\s+(.+)$/i);
  if (m) return "Nota fiscal nº " + m[1] + " do fornecedor " + m[2].trim();
  m = n.match(/^ADM->(\w+)->(\w+)->(.+?)->/);
  if (m) return m[2] === "0001" ? "Rateio da corporação (empresa 0001) — " + m[3].toLowerCase() : "Nota de débito para a empresa " + m[2] + " — " + m[3].toLowerCase();
  if (/DEPRECIA/.test(n)) return "Depreciação do mês";
  if (/FECHAMENTO DESPESA/.test(n)) return "Lançamento de fechamento contábil";
  if (/CAIXA VIDA/.test(n)) return "Seguro de vida (Caixa Vida)";
  return s || "sem texto";
}
// TESTE 04/12/2026: nomes conferidos com a descrição das classes na extração do SAP (3101 era "Pessoal próprio", mas no SAP é "Materiais aplicados na construção")
const GRUPO_CLASSE = { "3109": "Serviços de terceiros — assessoria e consultoria", "3121": "Marketing e ações comerciais (trade)", "3126": "Multas e penalidades",
  "3117": "Depreciação", "3999": "Apropriação contábil (fechamento)", "3101": "Materiais aplicados na construção", "3112": "Comunicação", "3113": "Despesas gerais",
  "3102": "Pessoal — salários, encargos e benefícios", "3103": "Treinamentos", "3106": "Outros serviços técnicos", "3110": "Serviços de sistemas e arquivamento",
  "3115": "Impostos, taxas e cartórios", "3124": "Juros e variações monetárias" };
// visão: "explicado" (por classe, texto traduzido) ou "sap" (as linhas como estão na extração do SAP)
function abrirForaRateio(vis){
  if (vis) S.foraVis = vis;
  const sap = S.foraVis === "sap", ls = S.foraMes || [], g = {}, dlg = $("dlgCad");
  ls.forEach(l => (g[l.classe] || (g[l.classe] = [])).push(l));
  const nomeC = cc => ((S.cadastro.centros || {})[cc] || {}).descricao || "";
  const total = ls.reduce((s, l) => s + l.valor, 0);
  $("cadTitulo").textContent = "Fora do rateio · " + nomeMes(S.mes);
  const chave = `<div class="fora-chave larga"><button class="${sap ? "" : "on"}" data-fora-vis="explicado">Explicado por classe</button><button class="${sap ? "on" : ""}" data-fora-vis="sap">Como na extração do SAP</button>
    <span>${ls.length} lançamento${ls.length > 1 ? "s" : ""} · R$ ${fmtR(total, 2)}</span></div>`;
  const dica = `<p class="dica larga">Só as classes dos grupos <b>${S.gruposNd.join(" e ")}</b> entram no rateio e na nota de débito. Estes lançamentos estão nos centros do backoffice, mas em outras classes: ficam fora do custo do mês e da nota.</p>`;
  if (sap) {
    // mesmas colunas da extração exportada (CAB_EXT), em ordem de centro e classe
    const xs = ls.slice().sort((a, b) => String(a.centro).localeCompare(String(b.centro)) || String(a.classe).localeCompare(String(b.classe)) || Math.abs(b.valor) - Math.abs(a.valor));
    $("cadCorpo").innerHTML = chave + `<div class="fora-sap larga"><table><thead><tr>${CAB_EXT.map((c, i) => `<th${i === 3 ? ' class="n"' : ""}>${esc(c)}</th>`).join("")}</tr></thead><tbody>` +
      xs.map(l => `<tr>${linhaExt(l).map((v, i) => i === 3 ? `<td class="n" data-v="${v}">${fmtR(v, 2)}</td>` : `<td title="${esc(i === 0 ? nomeC(l.centro) : v == null ? "" : String(v))}">${esc(v == null ? "" : String(v))}</td>`).join("")}</tr>`).join("") +
      `</tbody><tfoot><tr><td colspan="3">Total</td><td class="n">${fmtR(total, 2)}</td><td colspan="${CAB_EXT.length - 4}"></td></tr></tfoot></table></div>`;
  } else {
    $("cadCorpo").innerHTML = chave + dica +
      Object.entries(g).sort((a, b) => Math.abs(b[1].reduce((s, l) => s + l.valor, 0)) - Math.abs(a[1].reduce((s, l) => s + l.valor, 0))).map(([cl, xs]) => `<div class="fora-cl larga">
      <div class="fora-cl__cab"><b>${esc(cl)} · ${esc(xs[0].descClasse || "")}</b><b>R$ ${fmtR(xs.reduce((s, l) => s + l.valor, 0), 2)}</b></div>
      <small>${esc(GRUPO_CLASSE[String(cl).slice(0, 4)] || "Classe do grupo " + String(cl).slice(0, 4))} · grupo ${esc(grupoClasse(cl))}, fora do rateio</small>` +
      xs.sort((a, b) => Math.abs(b.valor) - Math.abs(a.valor)).map(l => `<div class="fora-ln"><span title="${esc(nomeC(l.centro))}">${esc(l.centro)}</span><span>${esc(traduzirTexto(l.texto))}<small>${esc(l.texto || "")} · lançado em ${esc(fmtData(l.lancamento))}</small></span><b>R$ ${fmtR(l.valor, 2)}</b></div>`).join("") + `</div>`).join("");
  }
  $("cadRod").innerHTML = botoesExportar("fora", "Exportar", email => exportarForaRateio(S.mes, email)) + `<button class="bt" id="btnForaOk">Fechar</button>`;
  $("cadCorpo").querySelectorAll("[data-fora-vis]").forEach(b => b.onclick = () => abrirForaRateio(b.dataset.foraVis));
  $("cadRod").querySelectorAll("[data-exp]").forEach(b => b.onclick = () => S.exp[b.dataset.exp](!!b.dataset.email));
  $("btnForaOk").onclick = () => dlg.close();
  dlg.classList.toggle("dlg-largo", sap);
  if (!dlg.dataset.foraFecha) { dlg.dataset.foraFecha = "1"; dlg.addEventListener("close", () => dlg.classList.remove("dlg-largo")); }
  if (!dlg.open) dlg.showModal();
}
// botão fixo do topo: escolhe o mês e exporta a extração que o mês usa (igual à tela)
function escolherMesExtracao(){
  const ks = Object.keys(S.meses).sort().filter(k => !S.meses[k].semCusto), nomes = ks.map(nomeMes);
  if (!ks.length) { mensagem("aviso", "Nenhum mês com extração do SAP."); return; }
  const k0 = ks.includes(S.mes) ? S.mes : ks[ks.length - 1];
  formulario("Exportar extração do SAP", [
    { id: "mes", rotulo: "Mês", opcoes: nomes },
    { dica: "Sai a extração do SAP do mês, como veio: no mês fechado, a do fechamento; no mês em aberto, a mais recente. Todas as classes dos centros do backoffice, com a coluna \"Entra no rateio\" e uma tabela dinâmica por centro. Para o valor da tela, use o Exportar dos Centros do mês (Visão do mês)." }
  ], { mes: nomeMes(k0) }, [
    { texto: "Cancelar", acao: () => {} },
    { texto: "✉ E-mail", acao: v => exportarExtracaoMes(ks[nomes.indexOf(v.mes)], true) },
    { texto: "Exportar", forte: true, acao: v => exportarExtracaoMes(ks[nomes.indexOf(v.mes)], false) }]);
}

/* VISÃO DO ANO: todos os meses lado a lado — para onde foi o custo de cada mês e o rateio x meta */
const CAT_ANO = [["analistas", "Analistas", "#079D56"], ["imobilizados", "Imobilizados", "#0D4130"], ["projetosLanc", "Projetos p/ lançamento", "#7FBF9C"], ["obrasConcluidas", "Obras concluídas", "#B9B9B9"], ["rateio", "Rateio backoffice", "#F7941D"]];
function telaAno(){
  const ks = Object.keys(S.meses).sort().filter(k => k.slice(0, 4) === S.mes.slice(0, 4)), R = ks.map(k => S.meses[k].resumo);
  // os totais do ano somam só os meses com custo (os planejados ainda não têm extração)
  const reais = R.filter((r, i) => !S.meses[ks[i]].semCusto), nReais = reais.length;
  const soma = c => reais.reduce((s, r) => s + (r[c] || 0), 0), maior = Math.max(1, ...reais.map(r => r.total || 0));
  const meta = soma("meta"), rat = soma("rateio"), acima = meta ? rat / meta - 1 : null;
  const dSel = S.meses[S.mes], rSel = dSel && !dSel.semCusto ? dSel.resumo : null;
  let h = `<div class="cards cards--5"><div class="card card--mes"><small>${nomeMes(S.mes)}${dSel && aberto(dSel) ? " · em aberto" : ""}</small><b>${rSel ? "R$ " + fmtR(rSel.total) : "—"}</b><span>${rSel ? "custo do mês · rateio R$ " + fmtR(rSel.rateio) : "ainda sem extração do SAP"}</span></div>
    <div class="card"><small>Custo dos centros no ano</small><b>R$ ${fmtR(soma("total"))}</b><span>${nReais} meses com custo · média R$ ${fmtR(soma("total") / Math.max(1, nReais))}</span></div>
    <div class="card w"><small>Rateio backoffice no ano</small><b>R$ ${fmtR(rat)}</b><span>${fmtR(rat / Math.max(1, soma("total")) * 100, 1)}% do custo</span></div>
    <div class="card"><small>Meta acumulada</small><b>R$ ${fmtR(meta)}</b><span>soma das metas dos meses</span></div>
    <div class="card ${acima > 0 ? "r" : ""}"><small>Rateio x meta no ano</small><b>${acima == null ? "—" : (acima > 0 ? "+" : "") + fmtR(acima * 100, 1) + "%"}</b><span>${acima == null ? "" : "R$ " + fmtR(rat - meta) + (acima > 0 ? " acima" : " abaixo")}</span></div></div>
    <div class="bloco"><div class="bloco__cab"><h2>Para onde foi o custo, mês a mês</h2><span class="muted">Clique no mês para abrir a Visão do mês.</span><span class="esp"></span>${botoesExportar("expCentrosAno", "Exportar o ano", e => exportarCentrosAno(S.mes.slice(0, 4), e))}
      <span class="legenda">${CAT_ANO.map(c => `<span><i style="background:${c[2]}"></i>${c[1]}</span>`).join("")}</span></div><div class="bloco__corpo">`;
  ks.forEach((k, i) => { const r = R[i], dm = S.meses[k], ac = r.meta && !semDadosMes(dm, r) ? r.rateio / r.meta - 1 : null;
    if (dm.semCusto) return;   // mês ainda sem extração do SAP: não aparece
    h += `<button class="ano-mes ${aberto(S.meses[k]) ? "proj" : ""} ${k === S.mes ? "sel" : ""}" data-ir-mes="${k}" title="${CAT_ANO.map(c => c[1] + ": R$ " + fmtR(r[c[0]])).join("\n")}"><span class="nm">${MESES_LONGO[+k.slice(5, 7) - 1]}${aberto(S.meses[k]) ? " <em>aberto</em>" : ""}</span>
      <span class="pilha" style="width:${(r.total || 0) / maior * 100}%">${CAT_ANO.map(c => `<i style="flex:${Math.max(0, r[c[0]] || 0)};background:${c[2]}"></i>`).join("")}</span>
      <b>R$ ${fmtR(r.total)}</b><span class="rt">rateio R$ ${fmtR(r.rateio)}${ac == null ? "" : ` <em class="${ac > 0 ? "acima" : "abaixo"}">${ac > 0 ? "+" : ""}${fmtR(ac * 100, 0)}% da meta</em>`}</span></button>`; });
  // cartões: o mês escolhido na barra (igual à Calculadora do mês) e, embaixo, o total do ano
  // mês sem extração (nov/dez planejados): os cartões dizem isso em vez de repetir o ano
  const rm = rSel;
  h += `</div></div><div class="cards cards--5">${CAT_ANO.map(c => `<div class="card"><small><i class="pt" style="background:${c[2]}"></i>${c[1]} · ${nomeMes(S.mes)}</small>
    <b>${rm ? "R$ " + fmtR(rm[c[0]], 2) : "—"}</b>
    <span>${rm ? `${fmtR((rm[c[0]] || 0) / Math.max(1, rm.total) * 100, 2)}% do mês · ` : "sem extração do SAP · "}ano R$ ${fmtR(soma(c[0]))}</span></div>`).join("")}</div>`;
  return h;
}

// TESTE 04/12/2026: meta com ajuste manual só quando o valor é diferente do original
const temAjusteMeta = r => r.metaOriginal != null && Math.abs((r.metaOriginal || 0) - (r.meta || 0)) >= 0.005;
// TESTE 04/12/2026: mês sem extração do SAP ou com custo zero não tem percentuais (era "-100%" e "100%" sobre R$ 0)
const semDadosMes = (d, r) => !!(d && d.semCusto) || !(r && Math.abs(r.total || 0) >= 0.005);
function telaVisaoMes(d){
  const r = d.resumo, semDados = semDadosMes(d, r), acima = !semDados && r.meta ? r.rateio / r.meta - 1 : null, op = d.operacional;
  let h = `<div class="cards cards--4"><div class="card"><small>Custo dos centros no mês</small><b>R$ ${fmtR(r.total)}</b><span>${semDados ? "sem dados do mês" : d.centros.length + " centros"}</span></div>
    <div class="card w"><small>Rateio backoffice</small><b>R$ ${fmtR(r.rateio)}</b><span>${semDados ? "sem dados do mês" : `R$ ${fmtR(op.rsUnid, 2)} por lote · ${fmtR(op.unidades)} lotes`}</span></div>
    <button class="card card--bt" id="btnMeta" title="Editar meta e limite de imobilizados"><small>Meta do mês ✎</small><b>R$ ${fmtR(r.meta)}</b><span>${esc(r.metaObs || "")}${temAjusteMeta(r) ? " · original R$ " + fmtR(r.metaOriginal) : ""}</span></button>
    <div class="card ${acima > 0 ? "r" : ""}"><small>Rateio x meta</small><b>${semDados ? "sem dados do mês" : acima == null ? "—" : (acima > 0 ? "+" : "") + fmtR(acima * 100, 1) + "%"}</b><span>${semDados ? "aguardando a extração do SAP" : acima == null ? "" : "R$ " + fmtR(r.rateio - r.meta) + (acima > 0 ? " acima" : " abaixo")}</span></div></div>`;
  const lim = limiteDe(d), sem = d.pontuais.semDestino || [];
  h += (r.imobilizados || 0) > lim ? `<div class="alerta alerta--r"><b>Atenção:</b> imobilizados em R$ ${fmtR(r.imobilizados)}, acima do limite de R$ ${fmtR(lim)} combinado. Falar com o responsável pelo centro. <a href="#" data-editar-limite>editar limite</a></div>`
    : `<p class="muted">Imobilizados R$ ${fmtR(r.imobilizados)} · limite R$ ${fmtR(lim)} <a href="#" data-editar-limite>editar</a></p>`;
  if (sem.length) h += `<div class="alerta alerta--r"><b>Itens pontuais sem destino</b> (o mês não fecha): ${sem.map(i => esc(i.nome) + " R$ " + fmtR(i.valor, 2)).join(" · ")}. Ajuste em <b>Pontuais</b>.</div>`;
  if (aberto(d)) h += `<p class="muted">Mês em aberto · custos: ${d.semCusto ? "aguardando a extração do SAP do mês" : "extração do SAP de " + nomeMes(S.mes)}.</p>`;
  return h + `<div class="duas-col"><div class="bloco"><div class="bloco__cab"><h2>Para onde vai o custo do mês</h2></div><div class="bloco__corpo">${quadroResumo(r, false)}</div></div>` + blocoCentros(d) + `</div>`;
}
// centros do mês por classificação (mês em aberto: clique muda a classificação; + Incluir centro)
function blocoCentros(d){
  const g = {};
  d.centros.forEach(c => (g[c.classificacao || "Sem classificação"] || (g[c.classificacao || "Sem classificação"] = [])).push(c));
  const ab = aberto(d), nome = cc => ((S.cadastro.centros || {})[cc] || {}).descricao || (d.centros.find(x => x.centro === cc) || {}).denominacao || "";
  return `<div class="bloco"><div class="bloco__cab"><h2>Centros do mês</h2><span class="muted">${d.centros.length} centros</span><span class="esp"></span>${ab ? '<button class="bt" id="btnIncluirCentro">+ Incluir centro</button>' : ""}${botoesExportar("expCentrosMes", "Exportar", e => exportarCentrosMes(S.mes, e))}</div><div class="bloco__corpo">` +
    Object.entries(g).sort((a, b) => a[0].localeCompare(b[0])).map(([cl, cs]) => `<div class="grupo-obras"><div class="grupo-obras__cab"><b>${esc(cl)}</b><span>${cs.length} · R$ ${fmtR(cs.reduce((s, c) => s + (c.custo || 0), 0))}</span></div><div class="chips">` +
      cs.map(c => `<${ab ? "button" : "span"} class="chip ${ab ? "" : "chip--off"}" ${ab ? `data-centro-cl="${esc(c.centro)}"` : ""} title="${esc(nome(c.centro))}">${esc(c.centro)} · R$ ${fmtR(c.custo)}</${ab ? "button" : "span"}>`).join("") + `</div></div>`).join("") +
    (ab ? "" : `<p class="muted">Mês fechado: classificação dos centros não muda.</p>`) + `</div></div>`;
}
function telaOperacional(d){
  const op = d.operacional, ativas = op.obras.filter(o => o.entra), L = ativas.reduce((s, o) => s + o.lotes, 0);
  const fora = op.obras.filter(o => !o.entra), maior = Math.max(1, ...ativas.map(o => o.lotes)), ab = aberto(d);
  let h = `<div class="cards cards--3"><div class="card w"><small>Rateio pelos lotes</small><b>R$ ${fmtR(op.pool)}</b><span>R$ ${fmtR(op.rsUnid, 2)} por lote</span></div>
    <div class="card"><small>Obras no rateio</small><b>${ativas.length}</b><span>${fmtR(L)} lotes</span></div>
    <div class="card"><small>Obras fora no mês</small><b>${fora.length}</b><span>não recebem rateio</span></div></div>
    <div class="duas-col"><div class="bloco"><div class="bloco__cab"><h2>Obras no rateio</h2><span class="muted">${ab ? "clique na obra para mudar lotes ou tirar do mês" : "barra = lotes da obra"}</span><span class="esp"></span>${ab ? '<button class="bt" data-op-obra="">+ Obra</button>' : ""}</div><div class="bloco__corpo">` +
    ativas.slice().sort((a, b) => b.lotes - a.lotes).map(o => { const p = L ? o.lotes / L : 0;
      return `<div class="barra-obra barra-obra--mini ${ab ? "editavel" : ""}" ${ab ? `data-op-obra="${esc(o.nome)}"` : ""}><span class="nm" title="${esc(o.nome)}">${esc(o.nome)} <em>${fmtR(o.lotes)} lotes</em></span><span class="bv"><i style="width:${o.lotes / maior * 100}%"></i></span><b>${fmtP(p)}</b><span class="vl">R$ ${fmtR(p * (op.pool || 0))}</span></div>`; }).join("") +
    (fora.length ? `<details class="fora" ${ab ? "open" : ""}><summary>Obras fora do rateio no mês (${fora.length})${ab ? " · clique para incluir" : ""}</summary><div class="chips">${fora.map(o => ab ? `<button class="chip" data-op-obra="${esc(o.nome)}">+ ${esc(o.nome)}</button>` : `<span class="chip chip--off">${esc(o.nome)}</span>`).join("")}</div></details>` : "") +
    `</div></div>
    <div class="bloco"><div class="bloco__cab"><h2>De onde vem o custo a ratear</h2></div><div class="bloco__corpo">${quadroResumo(d.resumo, true)}</div></div></div>`;
  return h;
}
function telaPontuais(d){
  const its = itensPontuais(d), semDg = its.filter(i => !i.temDiagrama).length;
  const ab = aberto(d), sem = d.pontuais.semDestino || [];
  let h = `<div class="pont-topo"><span class="muted">${its.length} itens cadastrados${semDg ? ` · <b class="dif">${semDg} sem diagrama</b>` : ""}${ab ? ` · ${(d.pontuais.marcacao || []).length} marcados em ${nomeMes(S.mes)}` : ""}</span><span class="esp"></span>
    ${ab ? '<button class="bt" id="btnDestinos">Destinos e ordem</button>' : ""}
    <button class="bt bt--forte" id="btnEditarPontuais">${ab ? "Marcar e editar pontuais" : "Editar pontuais"}</button></div>` +
    (sem.length ? `<div class="alerta alerta--r"><b>Sem destino</b> (não coube no saldo dos centros; o mês não fecha): ${sem.map(i => esc(i.nome) + " R$ " + fmtR(i.valor, 2)).join(" · ")}</div>` : "") +
    (ab && d.semCusto ? `<p class="muted">Ainda sem extração do SAP de ${nomeMes(S.mes)}: os itens marcados são distribuídos pelos centros quando a extração chegar.</p>`
      : ab && !d.pontuais.blocos.length ? `<p class="muted">Nenhum item marcado em ${nomeMes(S.mes)}.</p>` : "") + `<div class="cent">`;
  d.pontuais.blocos.forEach(b => {
    const soma = b.marcados.reduce((s, i) => s + i.valor, 0), p = b.valorCentro ? Math.min(soma / b.valorCentro, 1) : 0;
    const ds = (S.cadastro.centros || {})[b.centro];
    h += `<div class="cc"><div class="t"><span>${esc(b.centro)}</span><span>R$ ${fmtR(b.valorCentro)}</span></div><div class="s">${esc(b.rotulo)}${ds ? " · " + esc(ds.descricao) : ""}</div>
      <div class="barra-v"><i style="width:${p * 100}%"></i></div><div class="l"><span>Pontuais: <b>R$ ${fmtR(soma)}</b></span><span>Restante pela regra: <b>R$ ${fmtR(b.regra)}</b></span></div>` +
      (b.marcados.length ? `<details class="fora"><summary>${b.marcados.length} itens marcados no mês</summary>${b.marcados.map(i => `<div class="it-pont"><span title="${esc(i.nome)}">${esc(i.nome)}</span><b>R$ ${fmtR(i.valor, 2)}</b></div>`).join("")}</details>` : "") + `</div>`;
  });
  return h + `</div><div class="mais">${ab ? "Os itens marcados vão para os centros de destino da etiqueta, pelo saldo de cada um (transbordo na ordem de Destinos e ordem)." : "Mês fechado: como estava na Calculadora."}</div>`;
}

/* =====================================================================
   PÁGINA INICIAL: dois cartões, como a Central
   ===================================================================== */
const ICONES = {
  calc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h2M12 11h2M16 11h0M8 15h2M12 15h2M8 18h2M12 18h2M16 15v3"/></svg>',
  op: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3.5h8l4 4v13H7a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2Z"/><path d="M15 3.5V8h4M9 12h7M9 16h4"/></svg>',
  res: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/><path d="m14 6 3-3 3 3"/></svg>'
};
function telaInicio(){
  const ult = S.mes, d = S.meses[ult];
  const cartao = (s, titulo, texto, rodape) => `<div class="rb-mod" role="button" tabindex="0" data-ir="${s}"><span class="rb-mod__topo"></span>
    <span class="rb-mod__ic">${ICONES[s]}</span><span class="rb-mod__tit">${titulo}</span><span class="rb-mod__sub">${texto}</span>
    <span class="rb-mod__abas">${ABAS[s].map(a => `<button class="chip" data-ir="${s}" data-ir-aba="${a[0]}">${a[1]}</button>`).join("")}</span>
    <span class="rb-mod__rod"><span class="disp">${rodape}</span><span class="acessar">Acessar ↗</span></span></div>`;
  return `<div class="inicio"><div class="inicio__intro"><h1>Rateio Backoffice</h1><p>Selecione a etapa do trabalho.</p></div><div class="grade-rb">
    ${cartao("calc", "Calculadora backoffice", "Cálculo do rateio do mês: extração do SAP, obras do Operacional, Projetos, AT, SSMA, itens pontuais, diagramas e análise de resquícios.",
      "Mês de trabalho: " + nomeMes(ult) + " · " + (d.situacao === "fechado" ? "fechado" : "em aberto"))}
    ${cartao("op", "Operação", "Nota de débito do mês e nota de débito dos resquícios para a controladoria, exportadas no modelo da Planilha ND.",
      "Nota de " + nomeMes(ult))}
    ${cartao("res", "Resultado", "O que mudou nos centros de custo em relação ao mês anterior: quanto subiu ou desceu e de onde veio (salário, fornecedor com nota fiscal, rateio da corporação, lançamentos pesados).",
      "Resultado de " + nomeMes(ult))}
  </div></div>`;
}
function irSecao(s, aba){ S.secao = s; if (aba) S.aba[s] = aba; desenhar(); }
/* Projetos, AT e SSMA: centros da classificação e o % de cada obra no mês (o que foi para a Reclassificação) */
function telaClassificacao(d, titulo, rx){
  const cs = d.centros.filter(c => rx.test(normalizar(c.classificacao)));
  const total = cs.reduce((s, c) => s + (c.custo || 0), 0);
  // itens pontuais saem primeiro do centro; só o que sobra vai para as obras pelo %
  const pontDe = cc => (d.pontuais.blocos || []).filter(b => b.centro === cc).flatMap(b => b.marcados || []);
  const somaPont = cc => pontDe(cc).reduce((s, i) => s + (i.valor || 0), 0);
  const pont = cs.reduce((s, c) => s + somaPont(c.centro), 0), custo = total - pont;
  // mês em aberto: a regra da classificação; fechado: o % do primeiro centro que tem % (sem a parte dos pontuais)
  const rg = aberto(d) && d.regras && cs.length ? (d.regras[normalizar(cs[0].classificacao)] || []).filter(x => +x.peso > 0) : null, tp = rg ? rg.reduce((s, x) => s + +x.peso, 0) : 0;
  const normal = ps => { const t = ps.reduce((s, p) => s + p.porcentual, 0); return t ? ps.map(p => ({ projeto: p.projeto, porcentual: p.porcentual / t })) : []; };
  const ref = rg ? rg.map(x => ({ projeto: x.obra, porcentual: tp ? x.peso / tp : 0 }))
    : normal(cs.map(c => d.percentuais.filter(p => p.centro === c.centro && p.status !== "pontual" && Math.abs(p.porcentual) > 1e-9)).find(ps => ps.length) || []);
  const obras = ref.slice().sort((a, b) => b.porcentual - a.porcentual), maior = obras.length ? obras[0].porcentual : 1;
  // nome do SAP; sem lançamento na extração, usa a denominação da Calculadora
  // (procura a denominação em todos os meses: o centro pode estar sem nome justo no mês aberto)
  const desc = c => ((S.cadastro.centros || {})[c] || {}).descricao || [d].concat(Object.values(S.meses)).map(m => (m.centros.find(x => x.centro === c) || {}).denominacao).find(Boolean) || "";
  let h = `<div class="cards cards--3"><div class="card"><small>Custo dos centros de ${titulo}</small><b>R$ ${fmtR(total)}</b><span>${cs.length} centros${pont >= 0.5 ? ` · <i class="pont">R$ ${fmtR(pont)} vai para pontuais</i> · R$${fmtR(custo)} para as obras` : ""}</span></div>
    <div class="card"><small>Obras no rateio</small><b>${obras.length}</b><span>${nomeMes(S.mes)}</span></div>
    <div class="card"><small>Maior participação</small><b>${obras.length ? fmtP(obras[0].porcentual) : "—"}</b><span>${obras.length ? esc(obras[0].projeto) : ""}</span></div></div>`;
  // obras agrupadas pela etiqueta do diagrama (ex.: Rateio 3080 x Projetos); cada grupo mostra as 8 maiores
  const grupos = {};
  obras.forEach(p => { const dg = acharDiagrama(p.projeto), g = dg ? etiquetaDiagrama(dg) : "Sem diagrama"; (grupos[g] || (grupos[g] = [])).push(p); });
  const barra = p => `<div class="barra-obra barra-obra--mini"><span class="nm">${esc(p.projeto)}</span><span class="bv"><i style="width:${p.porcentual / maior * 100}%"></i></span><b>${fmtP(p.porcentual)}</b><span class="vl">R$ ${fmtR(custo * p.porcentual)}</span></div>`;
  const chaves = [...new Set(cs.map(c => normalizar(c.classificacao)))];
  h += `<div class="duas-col"><div class="bloco"><div class="bloco__cab"><h2>Para onde vai o custo</h2><span class="muted">mesmo % para todos os centros de ${titulo}${pont >= 0.5 ? " · sobre R$ " + fmtR(custo) + ", depois dos pontuais" : ""}</span><span class="esp"></span>
    ${aberto(d) && chaves.length ? `<button class="bt bt--forte" data-vista="ano">${/PROJETO/.test(rx.source) ? "Editar no planejamento do ano" : "Ver no planejamento do ano"}</button>` : ""}</div><div class="bloco__corpo">` +
    (obras.length ? Object.entries(grupos).sort((a, b) => b[1].length - a[1].length).map(([g, ps]) => {
      const soma = ps.reduce((s, p) => s + p.porcentual, 0), chave = titulo + "|" + g, todas = S.verTodas === chave;
      return `<div class="grupo-obras"><div class="grupo-obras__cab"><b>${esc(g)}</b><span>${ps.length} obras · ${fmtP(soma)} · R$ ${fmtR(custo * soma)}</span></div>` +
        (todas ? ps : ps.slice(0, 8)).map(barra).join("") +
        (ps.length > 8 ? `<button class="chip" data-filtro-obras="${esc(chave)}">${todas ? "Mostrar só as 8 maiores" : "Ver todas (" + ps.length + ")"}</button>` : "") + `</div>`;
    }).join("") : '<p class="muted">Sem percentual para esta classificação no mês.</p>') +
    `</div></div><div class="bloco"><div class="bloco__cab"><h2>Centros de ${titulo}</h2></div><div class="bloco__corpo">` +
    cs.map(c => { const ps = pontDe(c.centro), sp = somaPont(c.centro);
      return `<div class="barra-obra barra-obra--mini"><span class="nm"><b>${esc(c.centro)}</b> ${desc(c.centro) ? esc(desc(c.centro)) : '<em>sem nome no SAP</em>'}</span><span class="vl">R$ ${fmtR(c.custo)}</span></div>` +
        (sp >= 0.5 ? `<div class="cc-pont" title="${esc(ps.map(i => i.nome + ": R$ " + fmtR(i.valor)).join("\n"))}"><span>${ps.length === 1 ? "pontual · " + esc(ps[0].nome) : ps.length + " itens pontuais (detalhe na aba Pontuais)"}</span><b>− R$ ${fmtR(sp)}</b><span>vai para as obras</span><b>R$ ${fmtR((c.custo || 0) - sp)}</b></div>` : ""); }).join("") +
    `<div class="mais">${aberto(d) ? "As obras e os pesos vêm do Planejamento do ano." : "Mês fechado: % como foram para a nota."}</div></div></div></div>`;
  return h;
}
// Mês x Planejamento do ano (Operacional, Projetos, AT, SSMA)
const segVista = aba => `<div class="seg-vista"><button class="${S.vista[aba] === "ano" ? "" : "on"}" data-vista="mes">${nomeMes(S.mes)}</button><button class="${S.vista[aba] === "ano" ? "on" : ""}" data-vista="ano">Planejamento do ano</button></div>`;

/* PLANEJAMENTO DO ANO: obras × meses (o "X" da Calculadora). Bolinha cheia = entra no mês.
   Meses fechados: o que foi para a nota (só leitura). Meses em aberto: clique liga/desliga. */
function telaPlano(tab){
  const P = S.plano;
  if (!P) return `<div class="alerta">Planejamento não carregado.</div>`;
  const op = tab === "op", MS = Array.from({ length: 12 }, (_, i) => i + 1), ano = P.ano;
  // ls = linhas editáveis (Operacional; em Projetos, as obras de projeto); esp = obras do Operacional espelhadas (só leitura)
  const ls = op || tab === "projetos" ? linhasPlano(tab) : [], esp = op ? [] : P.operacional, todas = esp.concat(ls);
  const mesD = m => S.meses[chaveMes(ano, m)];
  const fechado = (m, obra) => {   // o que de fato entrou no mês fechado
    const d = mesD(m);
    if (tab === "op") { const o = d.operacional.obras.find(x => x.nome === obra); return !!(o && o.entra); }
    const cs = new Set(d.centros.filter(c => TAB_RX[tab].test(normalizar(c.classificacao))).map(c => c.centro));
    return d.percentuais.some(p => cs.has(p.centro) && p.projeto === obra && p.status !== "pontual" && Math.abs(p.porcentual) > 1e-9);
  };
  const ab = m => mesD(m) && aberto(mesD(m));
  const conta = m => todas.filter(r => ab(m) ? r.meses[m] : mesD(m) && fechado(m, r.obra));
  const pj = tab === "projetos", somaPj = pj ? ls.reduce((s, r) => s + (+r.peso || 0), 0) : 0, pOp = pj ? +P.pesoOpProjetos || 0 : 0;
  const parteOp = pj && pOp + somaPj ? pOp / (pOp + somaPj) : 1;
  let h = `<div class="bloco"><div class="bloco__cab"><h2>Planejamento de ${ano} · ${TAB_NOME[tab]}</h2>
      <span class="muted">${op ? "clique na bolinha para a obra entrar ou sair do mês · clique no nome para lotes e período"
        : pj ? "obras do Operacional pelos lotes + obras de projeto pelos pesos" : "segue o Operacional: mesmas obras e % pelos lotes"}</span><span class="esp"></span>
      ${op ? '<button class="bt" id="btnLerPlano" title="Lê a lista de obras, lotes e os X de todos os meses de uma Calculadora (ex.: a de setembro, que já tem o planejamento até dezembro)">Ler os X de uma Calculadora</button>' : ""}
      ${pj ? `<button class="bt" id="btnParteOp" title="Quanto do custo de Projetos vai para as obras do Operacional">Parte do Operacional: ${fmtP(parteOp)}</button>` : ""}
      ${op || pj ? `<button class="bt bt--forte" data-plano-obra="${tab}|">${pj ? "+ Obra de projeto" : "+ Obra"}</button>` : ""}</div><div class="bloco__corpo">
      ${op ? "" : `<div class="alerta">As obras do Operacional entram aqui automaticamente: incluir ou tirar obra, lotes e meses mudam só no <b>Operacional</b>.</div>`}<div class="plano">
    <div class="plano__lin plano__cab"><span class="nm">Obra</span><span class="vl">${pj ? "Lotes/peso" : "Lotes"}</span>${MS.map(m => `<span class="ms ${ab(m) ? "" : "fech"}" title="${ab(m) ? "em aberto" : mesD(m) ? "fechado" : ""}">${MESES[m - 1]}</span>`).join("")}</div>`;
  const bolas = (r, clique) => MS.map(m => !mesD(m) ? `<span class="ms"></span>`
    : ab(m) ? (clique ? `<button class="ms bola ${r.meses[m] ? "on" : ""}" data-plano="${clique}|${m}" title="${esc(r.obra)} · ${MESES_LONGO[m - 1]}"></button>`
      : `<span class="ms bola espelho ${r.meses[m] ? "on" : ""}" title="vem do Operacional"></span>`)
    : `<span class="ms bola fech ${fechado(m, r.obra) ? "on" : ""}"></span>`).join("");
  if (pj) h += `<div class="plano__lin plano__grupo"><span class="nm">Obras do Operacional · ${fmtP(parteOp)} do custo, pelos lotes</span></div>`;
  esp.forEach(r => h += `<div class="plano__lin"><span class="nm umalinha" title="${esc(r.obra)} · vem do Operacional">${esc(r.obra)}</span><span class="vl">${fmtR(r.lotes)}</span>${bolas(r)}</div>`);
  if (pj) h += `<div class="plano__lin plano__grupo"><span class="nm">Obras de projeto · ${fmtP(1 - parteOp)} do custo, pelos pesos</span></div>`;
  ls.forEach((r, i) => {
    h += `<div class="plano__lin"><button class="nm umalinha" data-plano-obra="${tab}|${esc(r.obra)}" title="${esc(r.obra)}">${esc(r.obra)}</button><span class="vl">${fmtR(op ? r.lotes : r.peso, op ? 0 : 2)}</span>${bolas(r, tab + "|" + i)}</div>`;
  });
  h += `<div class="plano__lin plano__rod"><span class="nm">Obras no mês</span><span class="vl"></span>${MS.map(m => `<span class="ms">${mesD(m) ? conta(m).length : ""}</span>`).join("")}</div>`;
  // Projetos/AT/SSMA: lotes das obras marcadas (pelo nome da obra no Operacional, sem o " - …") e custo da classificação
  if (tab !== "op") {
    const base = n => normalizar(String(n).split(" - ")[0]), lot = {};
    P.operacional.forEach(r => lot[base(r.obra)] = r.lotes || 0);
    const lotes = m => conta(m).reduce((s, r) => s + (lot[base(r.obra)] || 0), 0);
    const custo = m => { const d = mesD(m); return d && !d.semCusto ? d.centros.filter(c => TAB_RX[tab].test(normalizar(c.classificacao))).reduce((s, c) => s + (c.custo || 0), 0) : null; };
    h += `<div class="plano__lin plano__rod"><span class="nm">Lotes no mês</span><span class="vl"></span>${MS.map(m => `<span class="ms">${mesD(m) ? fmtR(lotes(m)) : ""}</span>`).join("")}</div>
      <div class="plano__lin plano__rod"><span class="nm">R$ por lote</span><span class="vl"></span>${MS.map(m => { const c = custo(m), l = mesD(m) ? lotes(m) : 0;
        return `<span class="ms" title="${c == null ? "" : "custo de " + TAB_NOME[tab] + ": R$ " + fmtR(c)}">${!mesD(m) ? "" : c == null || !l ? "—" : fmtR(c / l, 2)}</span>`; }).join("")}</div>`;
  }
  // mês fechado: lotes e R$ por lote como ficaram na Calculadora; em aberto: pelo planejamento (R$ só com extração)
  if (tab === "op") h += `<div class="plano__lin plano__rod"><span class="nm">Lotes no mês</span><span class="vl"></span>${MS.map(m => `<span class="ms">${!mesD(m) ? "" : ab(m) ? fmtR(conta(m).reduce((s, r) => s + (r.lotes || 0), 0)) : fmtR(mesD(m).operacional.unidades)}</span>`).join("")}</div>
    <div class="plano__lin plano__rod"><span class="nm">R$ por lote</span><span class="vl"></span>${MS.map(m => `<span class="ms">${mesD(m) && !mesD(m).semCusto && mesD(m).operacional.rsUnid != null ? fmtR(mesD(m).operacional.rsUnid, 2) : mesD(m) ? "—" : ""}</span>`).join("")}</div>`;
  return h + `</div>${!todas.length ? '<p class="muted">Nenhuma obra no planejamento. Use + Obra.</p>' : ""}
    <p class="muted">Meses fechados (cinza) mostram o que foi para a nota. ${pj ? "Peso das obras de projeto: clique no nome da obra." : ""}</p></div></div>`;
}

const emConstrucao =(titulo, texto) => `<div class="em-breve"><b>${titulo}</b><p>${texto}</p><span>em construção</span></div>`;

/* =====================================================================
   DESENHO GERAL
   ===================================================================== */
async function desenhar(){
  const vez = desenhar.vez = (desenhar.vez || 0) + 1;   // Abrir na hora (24/11/2026): conta os desenhos (vale o mais novo)
  const ks = Object.keys(S.meses).sort(), i = ks.indexOf(S.mes), d = S.meses[S.mes];
  document.querySelectorAll("[data-secao]").forEach(b => b.classList.toggle("on", b.dataset.secao === S.secao));
  const inicio = S.secao === "inicio";
  $("barraMes").hidden = inicio; $("abas").hidden = inicio;
  $("conteudo").className = inicio ? "" : "folha";
  if (inicio) {
    $("conteudo").innerHTML = telaInicio();
    document.querySelectorAll("[data-ir]").forEach(e => {
      e.onclick = ev => { ev.stopPropagation(); irSecao(e.dataset.ir, e.dataset.irAba); };
      e.onkeydown = ev => { if (ev.key === "Enter") irSecao(e.dataset.ir); };
    });
    return;
  }
  $("mesNome").textContent = nomeMes(S.mes);
  $("mesAnt").disabled = i <= 0; $("mesProx").disabled = i >= ks.length - 1;
  $("mesSituacao").textContent = d.situacao === "fechado" ? "Fechado" + (d.fechadoEm ? " em " + new Date(d.fechadoEm).toLocaleDateString("pt-BR") : "") : "Em aberto";
  $("mesSituacao").className = "status " + (d.situacao === "fechado" ? "st-fech" : "st-aberto");
  $("mesFonte").textContent = !d.origem.base ? "Calculadora: " + d.origem.arquivo
    : d.semCusto ? "Planejado · aguardando a extração do SAP de " + nomeMes(S.mes) : "Custo: extração do SAP de " + nomeMes(S.mes);
  // fechar o mês (meses em aberto) ou reabrir (só meses fechados na ferramenta; os da Calculadora não)
  const bf = $("btnFechar");
  // fechar/reabrir só na Operação: é o último passo, depois de exportar a nota de débito
  bf.hidden = (!aberto(d) && !d.origem.base) || S.secao !== "op";
  bf.textContent = aberto(d) ? "Fechar o mês" : "Reabrir";
  bf.className = "bt " + (aberto(d) ? "bt--forte" : "");
  bf.onclick = () => aberto(d) ? fecharMes(S.mes) : reabrirMes(S.mes);
  const aba = S.aba[S.secao];
  $("abas").innerHTML = ABAS[S.secao].map(a => `<button class="aba ${a[0] === aba ? "at" : ""}" data-aba="${a[0]}">${a[1]}</button>`).join("");
  document.querySelectorAll("[data-aba]").forEach(b => b.onclick = () => { S.aba[S.secao] = b.dataset.aba; desenhar(); });
  let h = "";
  const tabPlano = { operacional: "op", projetos: "projetos", at: "at", ssma: "ssma" }[aba];
  if (tabPlano) h = segVista(aba);
  if (tabPlano && S.vista[aba] === "ano") h += telaPlano(tabPlano);
  else if (aba === "ano") h = telaAno();
  else if (aba === "producao") h = telaPainelProducao();
  else if (aba === "operacional") h += telaOperacional(d);
  else if (aba === "pontuais") h = telaPontuais(d);
  else if (aba === "projetos") h += telaClassificacao(d, "Projetos", /PROJETO/);
  else if (aba === "at") h += telaClassificacao(d, "AT", /^Q?AT\b/);
  else if (aba === "ssma") h += telaClassificacao(d, "SSMA", /SSMA/);
  else {
    // Abrir na hora (24/11/2026): com os dados já na memória a aba sai na hora; "Abrindo…" só se demorar
    let mostrou = false;
    const aviso = setTimeout(() => { if (desenhar.vez === vez) { mostrou = true; carregando(true, "Abrindo…"); } }, 300);
    try {
      if (aba === "visao") h = await telaVisao(d);
      else if (aba === "analise") h = await desenharResiquiosMes();
      else if (S.secao === "res") h = await desenharResultado();
      else if (aba === "nota") h = await desenharNd();
      else if (aba === "conferencia") h = await desenharConferenciaNota();
      else if (aba === "notares") h = await desenharNotaResiquios();
      else if (aba === "diagramas") h = await desenharDiagramas();
    } finally { clearTimeout(aviso); if (mostrou) carregando(false); }
    if (desenhar.vez !== vez) return;   // outro desenho começou depois deste (troca de aba/mês ou dados novos): vale o mais novo
  }
  $("conteudo").innerHTML = h;
  ligarNd(); ligarCadastros(); ligarPainelProducao();
  document.querySelectorAll("tr[data-centro]").forEach(tr => tr.onclick = () => { S.centroAberto = S.centroAberto === tr.dataset.centro ? "" : tr.dataset.centro; desenhar(); });
  document.querySelectorAll("[data-confst]").forEach(b => b.onclick = () => { S.confSt = b.dataset.confst; desenhar(); });
  document.querySelectorAll("[data-resord]").forEach(b => b.onclick = () => { S.resOrdem = b.dataset.resord; desenhar(); });
  document.querySelectorAll("[data-filtro-obras]").forEach(b => b.onclick = () => { const k = b.dataset.filtroObras; S.verTodas = S.verTodas === k ? "" : k; desenhar(); });
  const ep = $("btnEditarPontuais"); if (ep) ep.onclick = abrirListaPontuais;
  document.querySelectorAll("[data-exp]").forEach(b => b.onclick = () => S.exp[b.dataset.exp](!!b.dataset.email));
  const on = (id, f) => { const e = $(id); if (e) e.onclick = f; };
  on("btnFora", () => abrirForaRateio());
  on("btnMeta", editarMetaLimite); on("btnIncluirCentro", () => editarCentro(""));
  on("btnDestinos", editarDestinos); on("btnPdf", () => window.print());
  document.querySelectorAll("[data-editar-limite]").forEach(a => a.onclick = e => { e.preventDefault(); editarMetaLimite(); });
  document.querySelectorAll("[data-centro-cl]").forEach(b => b.onclick = () => editarCentro(b.dataset.centroCl));
  document.querySelectorAll("[data-op-obra]").forEach(b => b.onclick = () => editarObraPlano("op", b.dataset.opObra));
  document.querySelectorAll("[data-vista]").forEach(b => b.onclick = () => { S.vista[S.aba[S.secao]] = b.dataset.vista; desenhar(); });
  document.querySelectorAll("[data-plano]").forEach(b => b.onclick = () => { const [t, i, m] = b.dataset.plano.split("|"); alternarPlano(t, +i, +m); });
  document.querySelectorAll("[data-plano-obra]").forEach(b => b.onclick = () => { const [t, n] = b.dataset.planoObra.split("|"); editarObraPlano(t, n); });
  on("btnLerPlano", () => $("arqPlano").click()); on("btnParteOp", editarParteOpProjetos);
  document.querySelectorAll("[data-ir-mes]").forEach(b => b.onclick = () => { S.mes = b.dataset.irMes; S.aba.calc = "visao"; desenhar(); });
  document.querySelectorAll("[data-resp]").forEach(e => e.onclick = () => { S.resP = S.resP === +e.dataset.resp ? 0 : +e.dataset.resp; S.centroAberto = ""; desenhar(); });
  document.querySelectorAll("[data-apagar-nota]").forEach(e => e.onclick = async () => { if (await apagarNotaGuardada(S.mes, e.dataset.apagarNota)) desenhar(); });
  document.querySelectorAll("[data-mapa]").forEach(e => e.onclick = () => { S.mapaSel = S.mapaSel === e.dataset.mapa ? "" : e.dataset.mapa; desenhar(); });
  const mt = $("mapaTodos"); if (mt) mt.onchange = () => { S.mapaTodos = mt.checked; desenhar(); };
  document.querySelectorAll("[data-resvista]").forEach(e => e.onclick = () => { S.resVista = e.dataset.resvista; desenhar(); });
  // etiqueta do centro (Resquício / Conferir / Zerado / Tratado): abre o que significa, sem abrir o centro
  document.querySelectorAll("[data-etq]").forEach(e => e.onclick = ev => {
    ev.stopPropagation();
    const x = (S.resEtq || {})[e.dataset.etq]; if (!x) return;
    $("cadTitulo").textContent = x.titulo;
    $("cadCorpo").innerHTML = x.html;
    $("cadRod").innerHTML = `<button class="bt bt--forte" id="btnEtqOk">Fechar</button>`;
    $("btnEtqOk").onclick = () => $("dlgCad").close();
    $("dlgCad").showModal();
  });
  // clicar no cartão do centro abre a mesma janela do ⓘ (não expande mais um painel embaixo)
  document.querySelectorAll("[data-rcc]").forEach(e => e.onclick = () => { S.resCentro = ""; const b = e.querySelector("[data-etq]"); if (b) b.click(); });
  document.querySelectorAll("[data-resmeses]").forEach(e => e.onclick = () => { S.resMeses = !S.resMeses; desenhar(); });
  document.querySelectorAll("[data-rccm]").forEach(e => e.onclick = () => { S.resCentroMes = S.resCentroMes === +e.dataset.rccm ? 0 : +e.dataset.rccm; desenhar(); });
  document.querySelectorAll("[data-reszeros]").forEach(e => e.onclick = () => { S.resZeros = true; desenhar(); });
  document.querySelectorAll("[data-resc]").forEach(e => e.onclick = () => { S.centroAberto = S.centroAberto === e.dataset.resc ? "" : e.dataset.resc; desenhar(); });
  document.querySelectorAll("#conteudo [data-ir]").forEach(e => e.onclick = () => irSecao(e.dataset.ir, e.dataset.irAba));
}

(async function iniciar(){
    if (window.UCAcesso) { await UCAcesso.exigir({ modulo: "planejamento_controle", sub: "rateio_backoffice" }); UCAcesso.mostrarUsuario(); }  // login (Governança de acesso, 17/11/2026)
  ligarBotoes();
  // Abrir na hora (24/11/2026): com o retrato da última abertura, a página aparece já com os dados; a pasta é lida logo depois
  const t0 = performance.now();
  if (await usarRetrato()) {
    S.soRetrato = true; atualizando(true);
    const ks = Object.keys(S.meses).sort();
    entrarNoMes(ks.find(k => aberto(S.meses[k])) || ks[ks.length - 1]);
    sapAtualDoRetrato();
    console.log("Rateio: tela (retrato) em " + Math.round(performance.now() - t0) + " ms");
  }
  // pastas: as três ao mesmo tempo
  await Promise.all(Object.keys(PASTAS).map(async k => {
    const h = await dbGet(PASTAS[k].chave);
    if (h) { S.pastas[k] = h; S.estados[k] = (await permissao(h, PASTAS[k].modo, false)) === "granted" ? "ok" : "pedir"; }
  }));
  // pasta da equipe (tela inicial › Pastas): o banco do Rateio vem de lá, sem pedir a pasta
  if (window.UCPastas) {
    await UCPastas.completar(S.pastas, S.estados, { bd: "rateio" });
    // 26/11/2026: Calculadoras (carga inicial) vêm da conexão "Pasta Pública" (tela inicial › Pastas)
    if (UCPastas.completarFora) { const ks = await UCPastas.completarFora(S.pastas, S.estados, { calc: "calculadoras" }); ks.forEach(k => { S.estados[k] = "ok"; }); }
    UCPastas.faixa();
  }
  if (S.estados.bd === "ok") { await entrar(); console.log("Rateio: pasta lida em " + Math.round(performance.now() - t0) + " ms"); }
  else if (S.soRetrato) atualizando(false);   // sem a pasta agora: fica com o retrato e o aviso de pasta embaixo
  else desenharEntrada();
})();
// botões fixos da página (os mesmos de antes; ligados antes de desenhar o retrato)
function ligarBotoes(){
  document.querySelectorAll("[data-secao]").forEach(b => b.onclick = () => irSecao(b.dataset.secao));
  $("btnInicio").onclick = () => irSecao("inicio");
  $("arqDiagramas").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) atualizarDiagramas(f); };
  $("mesAnt").onclick = () => { const ks = Object.keys(S.meses).sort(); S.mes = ks[Math.max(0, ks.indexOf(S.mes) - 1)]; S.centroAberto = ""; desenhar(); };
  $("mesProx").onclick = () => { const ks = Object.keys(S.meses).sort(); S.mes = ks[Math.min(ks.length - 1, ks.indexOf(S.mes) + 1)]; S.centroAberto = ""; desenhar(); };
  $("btnImportar").onclick = () => $("arqSap").click();
  $("btnExportarExt").onclick = escolherMesExtracao;
  $("arqSap").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) importarExtracao(f); };
  $("arqPlano").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) lerPlanoDaCalculadora(f); };
  $("arqModeloNd").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) guardarModeloNd(f); };
  $("btnEntrar").onclick = entrar;
  document.querySelectorAll("[data-ajuda]").forEach(b => b.onclick = () => $(b.dataset.ajuda).showModal());
  document.querySelectorAll("[data-fechar]").forEach(b => b.onclick = () => $(b.dataset.fechar).close());
}
