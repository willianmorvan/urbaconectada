/* =====================================================================
   RATEIO BACKOFFICE — cadastros
   • Diagramas (lado PARA da nota): vêm da aba Diagramas0 da
     Reclassificação. Dá para atualizar por uma Reclassificação mais nova,
     incluir e editar. Os incluídos à mão ficam marcados como "manual" e
     são mantidos quando a lista é atualizada.
   • Itens pontuais: cadastro do item já com diagrama, operação, empresa
     e divisão (grava também na lista de diagramas, que a nota usa).
   Tudo fica em cadastro.json (Banco de dados\Planejamento e Controle\Rateio Backoffice).
   ===================================================================== */
const TIPOS_PONTUAL = ["Salário", "Rateio 3080", "Máquina", "AT"];
const ETIQUETAS_FORM = ["Salário indireto", "Rateio 3080", "Projetos", "QAT", "AT", "Máquinas", "Centro de custo", "Outros"];

// diagrama da obra: o incluído/editado na ferramenta; senão a PRIMEIRA linha da Diagramas0 (igual ao PROCX). Mesma regra da nota.
function indiceDiagramaPorNome(nome){
  const n = normalizar(nome), l = S.cadastro.diagramas || [];
  let pri = -1;
  for (let i = 0; i < l.length; i++) if (normalizar(l[i].nome) === n) { if (manualDg(l[i])) return i; if (pri < 0) pri = i; }
  const ap = (S.cadastro.aliasDiagramas || {})[n];   // nome errado da base ligado a um diagrama existente
  return pri < 0 && ap && normalizar(ap) !== n ? indiceDiagramaPorNome(ap) : pri;
}
// nomes de diagrama parecidos (pares de letras em comum), para sugerir o certo quando o nome veio errado
function parecidos(nome){
  const pares = s => { const t = normalizar(s).replace(/[^A-Z0-9]/g, ""), o = []; for (let i = 0; i < t.length - 1; i++) o.push(t.slice(i, i + 2)); return o; };
  const a = pares(nome);
  return [...new Set((S.cadastro.diagramas || []).map(d => d.nome).filter(Boolean))].map(n => {
    const b = pares(n).slice(); let c = 0; a.forEach(p => { const i = b.indexOf(p); if (i >= 0) { c++; b.splice(i, 1); } });
    return [n, (2 * c) / Math.max(1, a.length + pares(n).length)];
  }).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0], "pt-BR"));
}
const acharDiagrama = nome => { const i = indiceDiagramaPorNome(nome); return i >= 0 ? S.cadastro.diagramas[i] : null; };

async function gravarCadastro(texto){
  try { await salvarCadastro(); mensagem("ok", texto); return true; }
  catch (e) { mensagem("erro", "Não foi possível gravar no banco: " + e.message); return false; }
}

/* ---------------- formulário genérico (diálogo dlgCad) ---------------- */
function formulario(titulo, campos, valores, botoes){
  $("cadTitulo").textContent = titulo;
  $("cadCorpo").innerHTML = campos.map(c => {
    if (c.secao) return `<h3 class="larga">${esc(c.secao)}</h3>`;
    if ("dica" in c) return c.dica ? `<p class="dica">${c.dica}</p>` : "";   // TESTE 04/12/2026: dica vazia não vira caixa de texto sem rótulo
    const v = valores[c.id] == null ? "" : valores[c.id];
    const ctl = c.opcoes ? `<select data-campo="${c.id}">${c.opcoes.map(o => `<option ${o === v ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`
      : `<input data-campo="${c.id}" value="${esc(v)}" ${c.lista ? `list="${c.lista}"` : ""} ${c.num ? 'inputmode="decimal"' : ""} autocomplete="off">`;
    return `<label class="${c.larga ? "larga" : ""}">${esc(c.rotulo)}${ctl}</label>`;
  }).join("");
  $("cadRod").innerHTML = botoes.map((b, i) => `<button class="bt ${b.forte ? "bt--forte" : ""} ${b.esquerda ? "bt--esq" : ""}" data-bt="${i}">${esc(b.texto)}</button>`).join("");
  const ler = () => { const o = {}; $("cadCorpo").querySelectorAll("[data-campo]").forEach(e => o[e.dataset.campo] = e.value.trim()); return o; };
  // TESTE 04/12/2026: enquanto grava, os botões ficam desligados e o botão clicado mostra "Salvando…" (evita clique duplo)
  const bts = [...$("cadRod").querySelectorAll("[data-bt]")];
  bts.forEach(e => e.onclick = async () => {
    if (e.disabled) return;
    const texto = e.textContent, salvar = !!botoes[+e.dataset.bt].forte;
    bts.forEach(b => b.disabled = true); if (salvar) e.textContent = "Salvando…";
    let r;
    try { r = await botoes[+e.dataset.bt].acao(ler()); }
    finally { bts.forEach(b => b.disabled = false); e.textContent = texto; }
    if (r !== false) $("dlgCad").close();
  });
  $("listaDiagramas").innerHTML = [...new Set((S.cadastro.diagramas || []).map(d => d.nome).filter(Boolean))].sort().map(n => `<option value="${esc(n)}">`).join("");
  $("dlgCad").showModal();
  const p = $("cadCorpo").querySelector("input"); if (p) p.focus();
}
const campo = id => $("cadCorpo").querySelector(`[data-campo="${id}"]`);

/* ---------------- diagramas ---------------- */
const CAMPOS_DIAGRAMA = [
  { id: "nome", rotulo: "Obra ou item (nome igual ao da Calculadora)", larga: true },
  { id: "codigo", rotulo: "Diagrama (ou número da ordem)" }, { id: "op", rotulo: "Operação (ou ORDEM)" },
  { id: "empresa", rotulo: "Empresa" }, { id: "divisao", rotulo: "Divisão" },
  { id: "etiqueta", rotulo: "Etiqueta", opcoes: ETIQUETAS_FORM },
  { dica: "Ordem de AT: escreva <b>ORDEM</b> em Operação e o número da ordem em Diagrama. Na nota, a linha sai na coluna Ordem." }
];
function abrirFormDiagrama(i, sugestao){
  const l = S.cadastro.diagramas || (S.cadastro.diagramas = []), d = i >= 0 ? l[i] : { nome: sugestao || "" };
  const botoes = [];
  // nome sem diagrama (veio da nota): dá para ligar a um diagrama que já existe, no lugar de cadastrar outro
  const sug = i < 0 && sugestao ? parecidos(sugestao).filter(([n]) => normalizar(n) !== normalizar(sugestao)) : [];
  const campos = sug.length ? [{ secao: "Ligar a um diagrama que já existe (nome veio escrito errado da base)" },
    { id: "ligar", rotulo: "Diagrama certo para \"" + sugestao + "\" (os mais parecidos primeiro)", larga: true, opcoes: [""].concat(sug.map(([n]) => n)) },
    { dica: "Escolha e clique em <b>Ligar</b>. A ferramenta guarda: nas próximas notas, esse nome já encontra o diagrama certo." },
    { secao: "Ou cadastrar um diagrama novo" }].concat(CAMPOS_DIAGRAMA) : CAMPOS_DIAGRAMA;
  if (sug.length) botoes.push({ texto: "Ligar", esquerda: true, acao: async v => {
    if (!v.ligar) { mensagem("erro", "Escolha o diagrama certo na lista."); return false; }
    S.cadastro.aliasDiagramas = Object.assign({}, S.cadastro.aliasDiagramas, { [normalizar(sugestao)]: v.ligar });
    await gravarCadastro("\"" + sugestao + "\" ligado ao diagrama de " + v.ligar + "."); desenhar();
  } });
  if (i >= 0) botoes.push({ texto: "Excluir", esquerda: true, acao: async () => {
    if (!confirm("Excluir o diagrama de " + d.nome + "?")) return false;
    l.splice(i, 1); await gravarCadastro("Diagrama excluído."); desenhar();
  } });
  botoes.push({ texto: "Cancelar", acao: () => {} });
  botoes.push({ texto: sug.length ? "Cadastrar novo" : "Salvar", forte: true, acao: async v => {
    delete v.ligar;
    if (!v.nome || !v.codigo) { mensagem("erro", "Preencha o nome e o diagrama."); return false; }
    // a base não pode ter nome repetido
    if (l.some((x, j) => j !== i && normalizar(x.nome) === normalizar(v.nome))) { mensagem("erro", "Já existe um diagrama com o nome " + v.nome + ". Cada obra só pode ter um diagrama: edite o que já existe."); return false; }
    if (i >= 0) l[i] = Object.assign({}, d, v, d.origem === "manual" ? {} : { alterado: true });
    else l.push(Object.assign({ segmentacao: "" }, v, { origem: "manual", incluidoEm: new Date().toISOString() }));
    await gravarCadastro("Diagrama salvo: " + v.nome + "."); desenhar();
  } });
  formulario(i >= 0 ? "Editar diagrama" : sug.length ? "Sem diagrama: " + sugestao : "Novo diagrama", campos, Object.assign({}, d, { etiqueta: i >= 0 ? etiquetaDiagrama(d) : "Outros", ligar: sug.length && sug[0][1] >= 0.6 ? sug[0][0] : "" }), botoes);
}

async function desenharDiagramas(){
  const l = S.cadastro.diagramas || [], org = S.cadastro.diagramasOrigem;
  const sap = await sapDoMes(S.mes), falta = sap ? montarNd(S.mes, sap, S.optNd).semDiagrama : [];
  const manuais = l.filter(d => d.origem === "manual").length, alterados = l.filter(d => d.alterado).length;
  let h = `<div class="cards cards--3"><div class="card"><small>Diagramas cadastrados</small><b>${fmtR(l.length)}</b><span>${org ? "Diagramas0 de " + esc(org.arquivo) : "lidos na carga inicial (Reclassificação de setembro)"}</span></div>
    <div class="card"><small>Incluídos ou editados na ferramenta</small><b>${fmtR(manuais + alterados)}</b><span>${fmtR(manuais)} incluídos · ${fmtR(alterados)} editados</span></div>
    <div class="card ${falta.length ? "r" : ""}"><small>Obras da nota sem diagrama</small><b>${falta.length ? fmtR(falta.length) : "Nenhuma"}</b><span>nota de débito de ${nomeMes(S.mes)}</span></div></div>`;
  if (falta.length) h += `<div class="alerta"><b>Sem diagrama cadastrado</b> (na nota, essas linhas saem sem o lado PARA). Clique para cadastrar:<div class="chips">${falta.map(n => `<button class="chip" data-novo-diag="${esc(n)}">+ ${esc(n)}</button>`).join("")}</div></div>`;
  const cont = {}, repetidos = {};
  l.forEach(d => { const e = etiquetaDiagrama(d); cont[e] = (cont[e] || 0) + 1; repetidos[normalizar(d.nome)] = (repetidos[normalizar(d.nome)] || 0) + 1; });
  const nRep = Object.entries(repetidos).filter(([n, x]) => n && x > 1).length;
  if (nRep) h += `<div class="alerta alerta--r"><b>Nome repetido na base: ${Object.entries(repetidos).filter(([n, x]) => n && x > 1).map(([n]) => esc(l.find(d => normalizar(d.nome) === n).nome)).join(" · ")}</b>.
    Cada obra só pode ter um diagrama. Abra o cartão "repetida, não usada" e exclua ou corrija o nome. Até lá, a nota usa a linha marcada "usada na nota".</div>`;
  // mesmo diagrama/ordem com empresa ou divisão diferentes em linhas diferentes (ex.: duas linhas da ordem 7002129)
  const porCod = {};
  l.forEach(d => { if (d.codigo) (porCod[d.codigo] || (porCod[d.codigo] = [])).push(d); });
  const conflitos = Object.entries(porCod).filter(([, ds]) => new Set(ds.map(d => (d.empresa || "") + "/" + (d.divisao || ""))).size > 1);
  if (conflitos.length) h += `<div class="alerta alerta--r"><b>Mesmo diagrama ou ordem com empresa/divisão diferentes</b> — confira qual está certa e corrija ou exclua a errada (clique no cartão abaixo):` +
    conflitos.map(([cod, ds]) => `<div>${esc(cod)}: ${ds.map(d => `<button class="chip" data-edit-diag="${l.indexOf(d)}">${esc(d.nome)} · ${esc(d.empresa)}/${esc(d.divisao)}</button>`).join(" ")}</div>`).join("") + `</div>`;
  const filtro = S.etqDiag || "";
  h += `<div class="bloco"><div class="bloco__cab"><h2>Diagramas</h2><input type="search" id="buscaDiag" placeholder="Procurar obra, diagrama, empresa…"><span class="esp"></span>
      <button class="bt" id="btnAtualizarDiag" title="Lê de novo a aba Diagramas0 de uma Reclassificação (ex.: Reclassificacao BackofficeSet.xlsx). Os incluídos na ferramenta são mantidos.">Atualizar pela Reclassificação</button>
      ${botoesExportar("diag", "Exportar", exportarDiagramas)}
      <button class="bt bt--forte" data-novo-diag="">+ Novo diagrama</button></div><div class="bloco__corpo">
    <p class="explica">O diagrama indica para onde o custo vai na nota de débito (lado PARA). Clique no diagrama para editar.</p>
    <div class="chips chips--filtro"><button class="chip ${filtro ? "" : "on"}" data-etq="">Todos (${l.length})</button>${ETIQUETAS.filter(e => cont[e]).map(e => `<button class="chip ${filtro === e ? "on" : ""}" data-etq="${esc(e)}">${esc(e)} (${cont[e]})</button>`).join("")}</div>
    <div class="lista-diag">`;
  l.map((d, i) => [d, i]).filter(([d]) => !filtro || etiquetaDiagrama(d) === filtro).sort((a, b) => String(a[0].nome).localeCompare(String(b[0].nome), "pt-BR")).forEach(([d, i]) => {
    // mesmo nome em mais de uma linha: a nota usa só a escolhida (1ª da Diagramas0, ou a incluída/editada na ferramenta)
    const usada = indiceDiagramaPorNome(d.nome) === i, rep = !!d.nome && repetidos[normalizar(d.nome)] > 1;
    const busca = normalizar([d.nome, d.codigo, d.op, d.empresa, d.divisao, etiquetaDiagrama(d)].join(" "));
    h += `<button class="dg ${rep && !usada ? "dg--off" : ""}" data-busca="${esc(busca)}" data-edit-diag="${i}"><span class="etq">${esc(etiquetaDiagrama(d))}${rep ? (usada ? " · usada na nota" : " · repetida, não usada") : ""}</span><b>${esc(d.nome || d.codigo)}</b>
      ${rep ? `<small>Diagramas0: linha ${l.slice(0, i + 1).filter(x => normalizar(x.nome) === normalizar(d.nome)).length} de ${repetidos[normalizar(d.nome)]}${d.tipo ? " · tipo " + esc(d.tipo) : ""}</small>` : ""}
      <small>${etiquetaDiagrama(d) === "Centro de custo" ? "Centro de custo " + esc(d.codigo) + " · " + esc(d.empresa) : normalizar(d.op) === "ORDEM" ? "Ordem " + esc(d.codigo) : "Diagrama " + esc(d.codigo) + " · Op. " + esc(d.op)} · ${esc(d.empresa)}${d.divisao && d.divisao !== d.empresa ? " / " + esc(d.divisao) : ""}</small></button>`;
  });
  return h + `</div></div></div>`;
}

/* etiquetas: a escolhida na ferramenta vale; sem escolha, sai do Tipo da Diagramas0 e do nome */
const ETIQUETAS = ["Salário indireto", "Rateio 3080", "Projetos", "QAT", "AT", "Máquinas", "Centro de custo", "Outros"];
let _maquinas = null;
function maquinas(){
  if (!_maquinas) { _maquinas = new Set(); Object.values(S.meses).forEach(m => m.pontuais.itens.forEach(i => { if (normalizar(i.tipo) === "MAQUINA") _maquinas.add(normalizar(i.nome)); })); }
  return _maquinas;
}
function etiquetaDiagrama(d){
  if (d.etiqueta) return d.etiqueta;
  const t = normalizar(d.tipo), n = normalizar(d.nome);
  if (RX_CENTRO.test(txt(d.codigo)) || RX_CENTRO.test(txt(d.nome)) || /CENTRO/.test(t)) return "Centro de custo";
  if (maquinas().has(n)) return "Máquinas";
  if (/SALARIOS? INDIRETO/.test(t)) return "Salário indireto";
  if (/RATEIO 3080/.test(t + " " + n)) return "Rateio 3080";
  if (/QUALIDADE|QAT/.test(t) || / - QAT$/.test(n)) return "QAT";
  if (/ - AT$/.test(n) || /^ASSISTENCIA TECNICA/.test(n)) return "AT";
  if (/PROJETO/.test(t) || / - PROJETOS?$/.test(n)) return "Projetos";
  return "Outros";
}

async function atualizarDiagramas(arquivo){
  carregando(true, "Lendo a aba Diagramas0 de " + arquivo.name + "…");
  try {
    const novos = await lerDiagramas(arquivo);
    carregando(false);
    const atuais = S.cadastro.diagramas || [], chave = d => normalizar(d.nome) + "|" + normalizar(d.tipo) + "|" + (d.nome ? "" : d.codigo);
    const nomesNovos = new Set(novos.map(d => normalizar(d.nome)));
    const manuais = atuais.filter(d => d.origem === "manual" && !nomesNovos.has(normalizar(d.nome)));
    const antes = new Map(atuais.filter(d => d.origem !== "manual").map(d => [chave(d), d]));
    const incluidos = novos.filter(d => !antes.has(chave(d))).length;
    const mudados = novos.filter(d => { const a = antes.get(chave(d)); return a && (a.codigo !== d.codigo || a.op !== d.op || a.empresa !== d.empresa || a.divisao !== d.divisao); }).length;
    const editados = atuais.filter(d => d.alterado).length, vistos = {}, rep = [];
    novos.forEach(d => { const n = normalizar(d.nome); if (n && vistos[n]++) rep.push(d.nome); else vistos[n] = 1; });
    if (rep.length) mensagem("aviso", "Nome repetido na Diagramas0 de " + arquivo.name + ": " + [...new Set(rep)].join(" · ") + ". Corrija na planilha (cada obra só pode ter um diagrama).");
    if (!confirm("Atualizar os diagramas pela aba Diagramas0 de " + arquivo.name + "?\n\n• " + novos.length + " diagramas na planilha\n• " + incluidos + " novos e " + mudados + " com diagrama, operação, empresa ou divisão diferentes\n• " + manuais.length + " incluídos na ferramenta serão mantidos" +
      (editados ? "\n• " + editados + " editados na ferramenta voltam a ficar como na Reclassificação" : ""))) return;
    S.cadastro.diagramas = novos.map(d => Object.assign(d, { origem: "reclassificacao" })).concat(manuais);
    S.cadastro.diagramasOrigem = { arquivo: arquivo.name, em: new Date().toISOString() };
    await gravarCadastro("Diagramas atualizados: " + novos.length + " da Reclassificação + " + manuais.length + " incluídos na ferramenta.");
  } catch (e) { mensagem("erro", "Não foi possível ler os diagramas: " + e.message); }
  finally { carregando(false); desenhar(); }
}

/* ---------------- itens pontuais ---------------- */
// lista de itens: os da Calculadora do mês + os cadastrados/editados na ferramenta (o da ferramenta vale)
function itensPontuais(d){
  const m = new Map();
  d.pontuais.itens.forEach(i => m.set(normalizar(i.nome), Object.assign({ origem: "Calculadora" }, i)));
  (S.cadastro.pontuais || []).forEach(i => m.set(normalizar(i.nome), Object.assign({}, i, { origem: m.has(normalizar(i.nome)) ? "Editado" : "Incluído" })));
  return [...m.values()].map(i => {
    const dg = acharDiagrama(i.nome);
    return Object.assign(i, dg ? { diagrama: dg.codigo, op: dg.op, empresa: dg.empresa, divisao: dg.divisao, temDiagrama: true } : { temDiagrama: !!i.diagrama });
  }).sort((a, b) => a.tipo.localeCompare(b.tipo, "pt-BR") || a.nome.localeCompare(b.nome, "pt-BR"));
}
const tipoPontual = t => { const n = normalizar(t); return n === "SALARIO" ? "Salário" : n === "MAQUINA" ? "Máquina" : n === "AT" ? "AT" : t; };
// grava o diagrama do item pontual no cadastro de diagramas (a nota acha pelo nome); não grava em disco
function guardarDiagramaPontual(v){
  const dg = { nome: v.nome, codigo: v.diagrama, op: v.op, empresa: v.empresa, divisao: v.divisao };
  const i = indiceDiagramaPorNome(v.nome), ds = S.cadastro.diagramas || (S.cadastro.diagramas = []);
  if (i < 0) ds.push(Object.assign({ tipo: "Pontual " + v.tipo, centroLucro: "", segmentacao: "" }, dg, { origem: "manual", incluidoEm: new Date().toISOString() }));
  else if (["codigo", "op", "empresa", "divisao"].some(c => (ds[i][c] || "") !== (dg[c] || ""))) ds[i] = Object.assign({}, ds[i], dg, ds[i].origem === "manual" ? {} : { alterado: true });
}

/* IMPORTAR TABELA DE PONTUAIS: linhas coladas do Excel ou a 1ª aba de um .xlsx.
   Colunas pelo cabeçalho: Descrição (ou Nome/Item) e Valor; se tiver, Diagrama, Operação, Empresa, Divisão,
   Etiqueta e Classe. Sem cabeçalho: 1ª coluna = descrição, o primeiro número depois = valor.
   "R$ -" = zero (item desmarcado no mês). */
const chavePont = s => normalizar(s).replace(/[^A-Z0-9]/g, "");
function valorCelula(v){
  if (typeof v === "number") return v;
  const s = String(v == null ? "" : v).replace(/R\$|\s| /g, "");
  if (s === "-" || s === "–") return 0;
  if (!s || !/\d/.test(s)) return null;
  const n = paraNumero(s); return isNaN(n) ? null : n;
}
function lerTabelaPontuais(L){
  L = (L || []).map(ln => (ln || []).map(v => v == null ? "" : v));
  let ri0 = -1, I = {};
  for (let ri = 0; ri < Math.min(6, L.length) && ri0 < 0; ri++) {
    const cab = L[ri].map(v => normalizar(txt(v)));
    const ix = (...rx) => { for (const r of rx) { const i = cab.findIndex(c => r.test(c)); if (i >= 0) return i; } return -1; };
    const nome = ix(/^DESCRI/, /^(NOME|ITEM)/), valor = ix(/^VALOR/);
    if (nome >= 0 && valor >= 0) { ri0 = ri; I = { nome, valor, diagrama: ix(/^DIAGRAMA/, /ORDEM/), op: ix(/^OP(ERACAO)?\.?$/, /OPERACAO/), empresa: ix(/^EMPRESA/), divisao: ix(/^DIVISAO/), tipo: ix(/^ETIQUETA/, /^TIPO/), classe: ix(/^CLASSE/) }; }
  }
  const out = [];
  for (let ri = ri0 + 1; ri < L.length; ri++) {
    const ln = L[ri], c = k => I[k] >= 0 ? txt(ln[I[k]]).trim() : "";
    const nome = txt(ri0 >= 0 ? ln[I.nome] : ln[0]).trim();
    if (!nome) continue;
    let valor = null;
    if (ri0 >= 0) { valor = valorCelula(ln[I.valor]); if (valor == null && /^\s*R\$\s*$/.test(txt(ln[I.valor]))) valor = valorCelula(ln[I.valor + 1]); }
    else for (let ci = 1; ci < ln.length && valor == null; ci++) valor = valorCelula(ln[ci]);
    if (valor == null) continue;
    out.push({ nome, valor, diagrama: c("diagrama"), op: c("op"), empresa: c("empresa"), divisao: c("divisao"), tipo: c("tipo"), classe: c("classe") });
  }
  return out;
}
const adivinharTipo = (nome, tipo) => tipo ? (tipoPontual(tipo) || tipo) : /(^|\W)AT$|- AT\b/.test(normalizar(nome)) ? "AT" : /SALARI/.test(normalizar(nome)) ? "Salário" : "Máquina";

function abrirFormPontual(nome){
  const d = S.meses[S.mes], it = nome ? itensPontuais(d).find(i => normalizar(i.nome) === normalizar(nome)) : null;
  const v0 = it ? Object.assign({}, it, { tipo: tipoPontual(it.tipo), valor: it.valor == null ? "" : fmtR(it.valor, 2) }) : { tipo: "Salário" };
  const campos = [
    { id: "nome", rotulo: "Nome do item (igual ao da Calculadora)", larga: true, lista: "listaDiagramas" },
    { id: "tipo", rotulo: "Etiqueta", opcoes: TIPOS_PONTUAL }, { id: "classe", rotulo: "Classe de custo" },
    { id: "valor", rotulo: "Valor mensal (R$)", num: true },
    { secao: "Diagrama — para onde vai o custo na nota" },
    { id: "diagrama", rotulo: "Diagrama (ou número da ordem)" }, { id: "op", rotulo: "Operação (ou ORDEM)" },
    { id: "empresa", rotulo: "Empresa" }, { id: "divisao", rotulo: "Divisão" },
    { dica: "Se o nome já tiver diagrama cadastrado, os campos são preenchidos automaticamente. Ordem de AT: <b>ORDEM</b> em Operação e o número da ordem em Diagrama. A marcação do item nos meses entra na etapa dos Pontuais editáveis." }
  ];
  const botoes = [];
  if (it && it.origem === "Incluído") botoes.push({ texto: "Excluir", esquerda: true, acao: async () => {
    if (!confirm("Excluir o item pontual " + it.nome + "? O diagrama continua cadastrado.")) return false;
    S.cadastro.pontuais = (S.cadastro.pontuais || []).filter(x => normalizar(x.nome) !== normalizar(it.nome));
    await gravarCadastro("Item pontual excluído."); desenhar();
  } });
  botoes.push({ texto: "Cancelar", acao: () => {} });
  botoes.push({ texto: "Salvar", forte: true, acao: async v => {
    if (!v.nome) { mensagem("erro", "Preencha o nome do item."); return false; }
    if (!v.diagrama) { mensagem("erro", "Preencha o diagrama (ou o número da ordem). Sem ele a nota sai sem o lado PARA."); return false; }
    const valor = v.valor === "" ? null : paraNumero(v.valor);
    const lista = S.cadastro.pontuais || (S.cadastro.pontuais = []);
    const reg = { tipo: v.tipo, classe: v.classe, nome: v.nome, valor, diagrama: v.diagrama, op: v.op, empresa: v.empresa, divisao: v.divisao, alteradoEm: new Date().toISOString() };
    const k = lista.findIndex(x => normalizar(x.nome) === normalizar(nome || v.nome));
    if (k >= 0) lista[k] = reg; else lista.push(reg);
    guardarDiagramaPontual(reg);
    await gravarCadastro("Item pontual salvo: " + v.nome + "."); desenhar();
  } });
  formulario(it ? "Editar item pontual" : "Novo item pontual", campos, v0, botoes);
  // nome de um diagrama já cadastrado: completa diagrama, operação, empresa e divisão
  campo("nome").addEventListener("change", () => {
    const dg = acharDiagrama(campo("nome").value); if (!dg) return;
    [["diagrama", "codigo"], ["op", "op"], ["empresa", "empresa"], ["divisao", "divisao"]].forEach(([c, k]) => { if (!campo(c).value) campo(c).value = dg[k] || ""; });
  });
}

/* pop-up "Editar pontuais": filtro por etiqueta + busca; no mês em aberto marca e edita o valor
   direto no cartão, e "Dividir um valor" reparte um total igualmente entre os itens escolhidos.
   As mudanças ficam em rascunho até "Salvar" (um recálculo só). */
function abrirListaPontuais(){
  const k = S.mes, d = S.meses[k], ab = aberto(d), its = itensPontuais(d), dlg = $("dlgPont");
  const rasc = new Map();   // nome normalizado → { nome, on, valor }
  (d.pontuais.marcacao || []).forEach(m => rasc.set(normalizar(m.nome), { nome: m.nome, on: true, valor: m.valor }));
  its.forEach(i => { if (!rasc.has(normalizar(i.nome))) rasc.set(normalizar(i.nome), { nome: i.nome, on: false, valor: i.valor }); });
  let filtro = ab && (d.pontuais.marcacao || []).length ? "marcados" : "todos", busca = "", divSel = null, alterado = false;
  let imp = null;   // importação aberta: { res } (res = resultado da leitura)
  const pend = { novos: [], diagramas: [], alias: {} };   // cadastro a gravar junto do Salvar
  const R = i => rasc.get(normalizar(i.nome));
  const passa = i => filtro === "todos" || (filtro === "marcados" ? R(i).on : tipoPontual(i.tipo) === filtro);
  const diagTxt = i => i.diagrama ? (normalizar(i.op) === "ORDEM" ? "Ordem " : "Diagrama ") + esc(i.diagrama) + (i.op && normalizar(i.op) !== "ORDEM" ? " · Op. " + esc(i.op) : "") : "sem diagrama";
  const totalMarcado = () => [...rasc.values()].filter(r => r.on).reduce((s, r) => s + (+r.valor || 0), 0);

  // liga as linhas lidas aos itens: pelo nome (sem acentos/pontuação), pelos apelidos já ligados antes,
  // ou cria item novo quando a linha traz o diagrama
  function aplicarImportacao(linhas, desmarca){
    const mapa = new Map(its.map(i => [chavePont(i.nome), i.nome]));
    Object.entries(Object.assign({}, S.cadastro.aliasPontuais, pend.alias)).forEach(([c, n]) => { if (its.some(i => i.nome === n)) mapa.set(c, n); });
    const res = { lidas: linhas.length, ligados: 0, novos: 0, zerados: 0, desmarcados: 0, dgMudou: 0, sem: [], vistos: new Set() };
    linhas.forEach(x => {
      let nome = mapa.get(chavePont(x.nome));
      const dg = x.diagrama ? { diagrama: x.diagrama, op: x.op, empresa: x.empresa, divisao: x.divisao } : null;
      if (!nome && dg) {
        const reg = Object.assign({ tipo: adivinharTipo(x.nome, x.tipo), classe: x.classe, nome: x.nome, valor: x.valor > 0 ? x.valor : null }, dg, { alteradoEm: new Date().toISOString() });
        pend.novos.push(reg); its.push(Object.assign({ origem: "Incluído", temDiagrama: true }, reg));
        rasc.set(normalizar(x.nome), { nome: x.nome, on: false, valor: null }); mapa.set(chavePont(x.nome), x.nome); nome = x.nome; res.novos++;
      } else if (nome && dg) {
        const it = its.find(i => i.nome === nome);
        if (["diagrama", "op", "empresa", "divisao"].some(c => (it[c] || "") !== (dg[c] || ""))) { pend.diagramas.push(Object.assign({ nome, tipo: tipoPontual(it.tipo) }, dg)); Object.assign(it, dg, { temDiagrama: true }); res.dgMudou++; }
      }
      if (!nome) { res.sem.push(x); return; }
      ligar(nome, x.valor, res);
    });
    if (desmarca) rasc.forEach((r, key) => { if (r.on && !res.vistos.has(key)) { r.on = false; res.desmarcados++; } });
    alterado = true;
    return res;
  }
  function ligar(nome, valor, res){
    const r = rasc.get(normalizar(nome));
    if (valor > 0) Object.assign(r, { on: true, valor }); else { r.on = false; res.zerados++; }
    res.vistos.add(normalizar(nome)); res.ligados++;
  }
  function painelImportar(){
    if (!imp.res) return `<div class="pont-imp"><b>Importar tabela de pontuais · ${nomeMes(k)}</b>
      <p class="muted">No Excel, copie a tabela <b>com o cabeçalho</b>: <b>Descrição</b> e <b>Valor</b> — e, se houver, <b>Diagrama</b>, <b>Operação</b>, <b>Empresa</b>, <b>Divisão</b> (e Etiqueta). Cole aqui ou escolha o arquivo (.xlsx, 1ª aba). "R$ -" desmarca o item no mês.</p>
      <textarea id="impTexto" rows="6" placeholder="Cole aqui (Ctrl+V)"></textarea>
      <label class="pont-imp__op"><input type="checkbox" id="impDesmarca"> Desmarcar em ${nomeMes(k)} os itens que não estão na tabela</label>
      <div class="pont-imp__bts"><button class="bt" id="btnImpArq">Escolher arquivo…</button><span class="esp"></span><button class="bt" id="btnImpCancelar">Cancelar</button><button class="bt bt--forte" id="btnImpLer">Ler e ligar</button></div></div>`;
    const r = imp.res, livres = its.filter(i => !r.vistos.has(normalizar(i.nome)));
    return `<div class="pont-imp"><b>Tabela lida: ${r.lidas} linhas</b>
      <div class="pont-imp__res"><span class="ok">✓ ${r.ligados} ligadas aos itens</span>${r.zerados ? `<span>${r.zerados} com R$ 0 (desmarcadas)</span>` : ""}${r.novos ? `<span class="ok">+ ${r.novos} itens novos (com diagrama)</span>` : ""}${r.dgMudou ? `<span>${r.dgMudou} diagramas atualizados</span>` : ""}${r.desmarcados ? `<span>${r.desmarcados} desmarcados (fora da tabela)</span>` : ""}${r.sem.length ? `<span class="dif">${r.sem.length} sem item</span>` : ""}</div>` +
      (r.sem.length ? `<p class="muted">Linhas sem item com esse nome. Ligue a um item (a ferramenta guarda e liga automaticamente nas próximas importações) ou inclua as colunas de diagrama na tabela para cadastrar como item novo.</p>` +
        r.sem.map((x, j) => `<div class="pont-imp__sem"><span class="umalinha" title="${esc(x.nome)}">${esc(x.nome)}</span><b>R$ ${fmtR(x.valor, 2)}</b>
          <select data-imp-liga="${j}"><option value="">Ligar a um item…</option>${livres.map(i => `<option value="${esc(i.nome)}">${esc(i.nome)}</option>`).join("")}</select></div>`).join("") : "") +
      `<div class="pont-imp__bts"><span class="muted">Os valores já estão nos cartões abaixo. Confira e clique em <b>Salvar</b>.</span><span class="esp"></span><button class="bt bt--forte" id="btnImpOk">Concluir</button></div></div>`;
  }
  async function lerImportacao(L){
    const linhas = lerTabelaPontuais(L);
    if (!linhas.length) { mensagem("erro", "Nenhuma linha com descrição e valor foi encontrada. Copie a tabela com o cabeçalho (Descrição | Valor)."); return; }
    imp.res = aplicarImportacao(linhas, $("impDesmarca") && $("impDesmarca").checked);
    filtro = "marcados"; render();
  }

  function rodape(){
    $("btnImportarPont").hidden = !ab || !!divSel || !!imp;
    $("btnDividirPont").hidden = !ab || !!divSel || !!imp;
    $("btnSalvarPont").hidden = !ab;
    $("btnSalvarPont").disabled = !alterado;
    // com filtro de etiqueta, o rodapé mostra os marcados daquela etiqueta (e o total do mês ao lado)
    const doFiltro = filtro !== "todos" && filtro !== "marcados" ? its.filter(i => tipoPontual(i.tipo) === filtro && R(i).on) : null;
    const somaF = doFiltro ? doFiltro.reduce((s, i) => s + (+R(i).valor || 0), 0) : 0;
    $("pontRodTxt").innerHTML = !ab ? "Clique no item para editar o cadastro." : divSel ? "Clique nos itens que vão dividir o valor."
      : (doFiltro ? `<b>${esc(filtro)}: ${doFiltro.length} marcados · R$ ${fmtR(somaF, 2)}</b> · ` : "") +
        `${doFiltro ? "mês todo: " : ""}${[...rasc.values()].filter(r => r.on).length} marcados em ${nomeMes(k)} · R$ ${fmtR(totalMarcado(), 2)}${alterado ? ` · <b class="dif">alterações não salvas</b>` : ""}`;
  }
  function infoDiv(){
    const n = divSel.size, t = paraNumero($("divValor").value);
    $("divInfo").textContent = !n ? "nenhum item escolhido" : n + (n > 1 ? " itens" : " item") + (t > 0 ? " · R$ " + fmtR(t / n, 2) + " cada" : "");
    $("btnDivAplicar").disabled = !n || !(t > 0);
  }
  function cartao(i){
    const r = R(i), sel = divSel && divSel.has(normalizar(i.nome));
    const base = `data-pi="${esc(i.nome)}" data-busca-pont="${esc(normalizar([i.nome, i.diagrama, i.empresa, tipoPontual(i.tipo)].join(" ")))}"`;
    if (!ab) return `<button class="dg ${i.temDiagrama ? "" : "conf--r"}" ${base}>
      <span class="etq">${esc(tipoPontual(i.tipo))}</span><b class="umalinha" title="${esc(i.nome)}">${esc(i.nome)}</b>
      <small>${diagTxt(i)} · ${esc(i.empresa || "")}</small>
      <small>${i.valor == null ? "" : "R$ " + fmtR(i.valor, 2) + " por mês · "}${i.origem === "Calculadora" ? "da Calculadora" : i.origem === "Editado" ? "editado" : "incluído na ferramenta"}</small></button>`;
    return `<div class="pi ${i.temDiagrama ? "" : "pi--semdg"} ${r.on ? "on" : ""} ${sel ? "sel" : ""} ${divSel ? "pi--div" : ""}" ${base}>
      ${divSel ? `<span class="pi__sel">${sel ? "✓" : ""}</span>` : `<input type="checkbox" class="pi__chk" data-pi-on ${r.on ? "checked" : ""} title="Entra em ${nomeMes(k)}">`}
      <div class="pi__txt"><span class="etq">${esc(tipoPontual(i.tipo))}</span><b class="umalinha" title="${esc(i.nome)}">${esc(i.nome)}</b>
        <small class="umalinha">${diagTxt(i)} · ${esc(i.empresa || "")}${i.temDiagrama ? "" : ` · <b class="dif">sem diagrama</b>`}</small></div>
      ${divSel ? "" : `<label class="pi__val">R$<input inputmode="decimal" data-pi-val value="${r.valor == null ? "" : fmtR(r.valor, 2)}" placeholder="${i.valor == null ? "valor" : fmtR(i.valor, 2)}"></label>
      <button class="pi__ed" data-pi-ed title="Editar cadastro do item (diagrama, etiqueta…)">✎</button>`}</div>`;
  }
  function render(){
    const tipos = [...new Set(its.map(i => tipoPontual(i.tipo)))];
    const cont = t => t === "todos" ? its.length : t === "marcados" ? its.filter(i => R(i).on).length : its.filter(i => tipoPontual(i.tipo) === t).length;
    const chips = (ab ? ["marcados"] : []).concat(["todos"], tipos);
    const ant = mesAnterior(k), pa = ant && S.meses[ant], segue = pa && aberto(pa) && !d.pontuais.propria;
    const heranca = ab && pa && !divSel ? `<div class="pont-heranca">${segue ? `Segue os pontuais de <b>${nomeMes(ant)}</b>: as alterações feitas lá são aplicadas aqui, até o Planejamento e Controle editar e salvar ${nomeMes(k)}.` : `Pontuais próprios de <b>${nomeMes(k)}</b>.`}
        <button class="chip" id="btnCopiarPont">Copiar pontuais de ${nomeMes(ant)}</button></div>` : "";
    $("pontCorpo").innerHTML = heranca + (imp ? painelImportar() : "") + (divSel ? `<div class="pont-div"><b>Dividir um valor</b><label>Valor total R$ <input id="divValor" inputmode="decimal" placeholder="ex.: 15.000,00"></label>
        <span class="muted" id="divInfo"></span><span class="esp"></span><button class="bt" id="btnDivTodos">Escolher os visíveis</button><button class="bt" id="btnDivCancelar">Cancelar</button><button class="bt bt--forte" id="btnDivAplicar">Aplicar</button></div>` : "") +
      `<div class="pont-filtro"><input type="search" id="buscaPont" placeholder="Procurar item, diagrama, empresa…" value="${esc(busca)}">
        <div class="chips">${chips.map(t => `<button class="chip ${filtro === t ? "on" : ""}" data-pfiltro="${esc(t)}">${t === "todos" ? "Todos" : t === "marcados" ? "Marcados em " + nomeMes(k) : esc(t)} (${cont(t)})</button>`).join("")}</div></div>
      <div class="lista-diag">${its.filter(passa).map(cartao).join("") || `<p class="muted">Nenhum item neste filtro.</p>`}</div>`;
    const corpo = $("pontCorpo"), bu = $("buscaPont");
    const aplicaBusca = () => { const q = normalizar(busca); corpo.querySelectorAll("[data-busca-pont]").forEach(e => e.hidden = !!q && !e.dataset.buscaPont.includes(q)); };
    bu.oninput = () => { busca = bu.value; aplicaBusca(); }; aplicaBusca();
    const cp = $("btnCopiarPont");
    // copia e grava na hora; se o anterior está em aberto, o mês volta a segui-lo
    if (cp) cp.onclick = async () => {
      if (!confirm("Trocar os pontuais de " + nomeMes(k) + " pelos de " + nomeMes(ant) + "?" + (alterado ? "\n\nAs alterações não salvas desta lista são descartadas." : ""))) return;
      alterado = false; dlg.close();
      await alterarMes(k, m => { m.pontuais.marcacao = marcacaoDe(pa); if (aberto(pa)) delete m.pontuais.propria; else m.pontuais.propria = true; }, "Pontuais de " + nomeMes(ant) + " copiados para " + nomeMes(k) + ".");
      abrirListaPontuais();
    };
    if (imp && !imp.res) {
      $("impTexto").focus();
      $("btnImpCancelar").onclick = () => { imp = null; render(); };
      $("btnImpLer").onclick = () => lerImportacao($("impTexto").value.split(/\r?\n/).map(ln => ln.split("\t")));
      $("btnImpArq").onclick = () => $("arqPontuais").click();
    }
    if (imp && imp.res) {
      $("btnImpOk").onclick = () => { imp = null; render(); };
      corpo.querySelectorAll("[data-imp-liga]").forEach(s => s.onchange = () => {
        if (!s.value) return;
        const x = imp.res.sem[+s.dataset.impLiga];
        pend.alias[chavePont(x.nome)] = s.value;
        ligar(s.value, x.valor, imp.res);
        imp.res.sem.splice(+s.dataset.impLiga, 1); alterado = true; render();
      });
    }
    corpo.querySelectorAll("[data-pfiltro]").forEach(b => b.onclick = () => { filtro = b.dataset.pfiltro; render(); });
    corpo.querySelectorAll("[data-pi]").forEach(c => {
      const i = its.find(x => x.nome === c.dataset.pi), r = R(i);
      if (!ab) { c.onclick = () => { dlg.close(); abrirFormPontual(i.nome); }; return; }
      if (divSel) { c.onclick = () => { const n = normalizar(i.nome); divSel.has(n) ? divSel.delete(n) : divSel.add(n); c.classList.toggle("sel"); c.querySelector(".pi__sel").textContent = divSel.has(n) ? "✓" : ""; infoDiv(); }; return; }
      const chk = c.querySelector("[data-pi-on]"), val = c.querySelector("[data-pi-val]");
      chk.onchange = () => { r.on = chk.checked; if (r.on && !val.value && i.valor != null) { val.value = fmtR(i.valor, 2); r.valor = i.valor; } c.classList.toggle("on", r.on); alterado = true; rodape(); };
      val.oninput = () => { r.valor = val.value === "" ? null : paraNumero(val.value); if (!r.on && r.valor > 0) { r.on = chk.checked = true; c.classList.add("on"); } alterado = true; rodape(); };
      val.onblur = () => { if (r.valor > 0) val.value = fmtR(r.valor, 2); };
      c.querySelector("[data-pi-ed]").onclick = () => { dlg.close(); abrirFormPontual(i.nome); };
    });
    if (divSel) {
      $("divValor").oninput = infoDiv; infoDiv(); $("divValor").focus();
      $("btnDivCancelar").onclick = () => { divSel = null; render(); };
      $("btnDivTodos").onclick = () => { corpo.querySelectorAll("[data-pi]").forEach(c => { if (!c.hidden) divSel.add(normalizar(c.dataset.pi)); }); const v = $("divValor").value; render(); $("divValor").value = v; infoDiv(); };
      $("btnDivAplicar").onclick = () => {
        const t = paraNumero($("divValor").value), ns = [...divSel], n = ns.length;
        if (!n || !(t > 0)) return;
        const parte = Math.floor(t / n * 100) / 100;   // centavos: a sobra vai no último, a soma fecha no total
        ns.forEach((x, j) => Object.assign(rasc.get(x), { on: true, valor: j < n - 1 ? parte : Math.round((t - parte * (n - 1)) * 100) / 100 }));
        mensagem("ok", "R$ " + fmtR(t, 2) + " dividido entre " + n + " itens. Confira e clique em Salvar.");
        divSel = null; alterado = true; filtro = "marcados"; render();
      };
    }
    rodape();
  }

  async function salvar(){
    const ruins = [...rasc.values()].filter(r => r.on && !(+r.valor > 0));
    if (ruins.length) { mensagem("erro", "Informe o valor de: " + ruins.map(r => r.nome).join(", ") + "."); return false; }
    alterado = false;
    // da importação: itens novos, diagramas atualizados e apelidos (nome da tabela → item) vão para o cadastro
    if (pend.novos.length || pend.diagramas.length || Object.keys(pend.alias).length) {
      const lista = S.cadastro.pontuais || (S.cadastro.pontuais = []);
      pend.novos.forEach(reg => { const i = lista.findIndex(x => normalizar(x.nome) === normalizar(reg.nome)); if (i >= 0) lista[i] = reg; else lista.push(reg); guardarDiagramaPontual(reg); });
      pend.diagramas.forEach(guardarDiagramaPontual);
      S.cadastro.aliasPontuais = Object.assign({}, S.cadastro.aliasPontuais, pend.alias);
      await gravarCadastro("Cadastro dos pontuais atualizado pela tabela importada.");
      pend.novos = []; pend.diagramas = []; pend.alias = {};
    }
    // meses seguintes: os que ainda seguem o anterior recebem sozinhos (alterarMes); os com pontuais próprios, só se você confirmar
    const seg = Object.keys(S.meses).sort().filter(x => x > k && aberto(S.meses[x]));
    const proprios = seg.filter(x => S.meses[x].pontuais.propria);
    await alterarMes(k, m => { m.pontuais.marcacao = [...rasc.values()].filter(r => r.on).map(r => ({ nome: r.nome, valor: Math.round(r.valor * 100) / 100 })); m.pontuais.propria = true; }, "Pontuais de " + nomeMes(k) + " gravados e recalculados.");
    const tambem = proprios.length && confirm(proprios.map(nomeMes).join(" e ") + " já tem pontuais próprios. Usar estes de " + nomeMes(k) + " também lá?\n\n(OK = sim, substitui e passa a seguir " + nomeMes(k) + " · Cancelar = só " + nomeMes(k) + ")");
    if (tambem) try {
      proprios.forEach(x => delete S.meses[x].pontuais.propria);
      for (const x of seg) await recalcularMes(x, !S.meses[x].novo);
      mensagem("ok", "Pontuais levados para " + proprios.map(nomeMes).join(" e ") + ".");
    } catch (e) { mensagem("erro", "Não foi possível copiar para os meses seguintes: " + e.message); }
    desenhar();
    return true;
  }
  $("btnSalvarPont").onclick = async () => { if (await salvar() !== false) dlg.close(); };
  $("btnDividirPont").onclick = () => { divSel = new Set(); render(); };
  $("btnImportarPont").onclick = () => { imp = {}; render(); };
  $("arqPontuais").onchange = async e => {
    const f = e.target.files[0]; e.target.value = ""; if (!f || !imp) return;
    try { const wb = await abrirAbas(f); await lerImportacao(await wb.x.lerAba(wb.x.abas[0])); }
    catch (er) { mensagem("erro", "Não foi possível ler " + f.name + ": " + er.message); }
  };
  $("btnNovoPontual").onclick = () => { dlg.close(); abrirFormPontual(""); };
  dlg.onclose = () => { if (ab && alterado && confirm("Os pontuais foram alterados de " + nomeMes(k) + " e não foram salvos. Salvar agora?")) salvar(); };
  render();
  dlg.showModal();
}

function ligarCadastros(){
  document.querySelectorAll("[data-novo-diag]").forEach(b => b.onclick = () => abrirFormDiagrama(-1, b.dataset.novoDiag));
  document.querySelectorAll("[data-edit-diag]").forEach(b => b.onclick = () => abrirFormDiagrama(+b.dataset.editDiag));
  const ad = $("btnAtualizarDiag"); if (ad) ad.onclick = () => $("arqDiagramas").click();
  const bu = $("buscaDiag");
  if (bu) bu.oninput = () => { const q = normalizar(bu.value); document.querySelectorAll("[data-busca]").forEach(tr => tr.hidden = !!q && !tr.dataset.busca.includes(q)); };
  document.querySelectorAll("[data-etq]").forEach(b => b.onclick = () => { S.etqDiag = b.dataset.etq; desenhar(); });
}
