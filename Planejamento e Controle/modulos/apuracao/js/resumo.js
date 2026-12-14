"use strict";
/* =====================================================================
   RESUMO DA OBRA
   - Regra da apuração final (Felipe, 26/10/2026): tipos FORA DA APURAÇÃO, ESTOQUE e LIXO e a fonte ME2L
     nunca entram no Total. Ficam escondidos; o botão "Mostrar o que não entra" mostra à parte, sem somar.
   - Abre sempre na fonte CJI3.
   - Estrutura em até 3 níveis: Grupo (coluna GRUPO do BD_Categorias, opcional) → Tipo → Categoria,
     na ordem da coluna ORDEM (botão "Organizar estrutura").
   - Colunas: meses agrupados por ano (o ano fecha numa coluna só) e visão Mensal / Trimestral / Anual.
   - Painel de insights: Oculto / Resumido / Completo (fica guardado neste navegador).
   Usa o estado e as funções do apuracao.js (S, $, esc, normalizar, tipoDe, fmtValor…).
   ===================================================================== */
const SEM_CAT = "(sem categoria)", SEM_TIPO = "(sem tipo)", SEM_GRUPO = "(sem grupo)";
// 25/11/2026 (Pacote 2): o Resumo tem 2 níveis (Denominação final → Categoria final). O Grupo (LOTEAMENTO/CONTRAPARTIDA) virou botão de filtro.
// true volta ao desenho antigo de 3 níveis (Grupo → Denominação → Categoria).
const RESUMO_COM_GRUPO = false;
// false = painel Completo só com 4 cartões (O que mudou, Pontos de atenção, Qualidade, Notas).
// true religa Evolução mensal, Composição do período e Orçado × realizado (este depende do Gerencial).
const PAINEL_COM_EXTRAS = false;
const TIPOS_NAO_ENTRAM =new Set(["FORA DA APURAÇÃO", "ESTOQUE", "LIXO"].map(normalizar));
const CHAVE_PAINEL = "apuracaoObras.resumo.painel.v1", CHAVE_VISAO = "apuracaoObras.resumo.visao.v1";
const lerPref = (k, padrao, ok) => { try { const v = localStorage.getItem(k); return ok.indexOf(v) >= 0 ? v : padrao; } catch (e) { return padrao; } };
const gravarPref = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

function zerarResumo(){
  S.resMeses = null;        // null = todos os meses
  S.resProv = true;         // conta as linhas provisórias
  S.resCats = null;         // null = todas as categorias
  S.resGrupo = null;        // null = todos os grupos (LOTEAMENTO, CONTRAPARTIDA…)
  S.resFonte = null;        // null = escolher sozinho (CJI3, se existir)
  S.resFechados = null;     // null = nível padrão (só os tipos); depois, Set com os nós recolhidos
  S.resAnosFechados = null; // null = padrão (anos anteriores fechados quando há mais de 12 meses)
  S.resAnosVistos = null;
  S.resFora = false;        // mostrar o bloco "Não entra na apuração"
  S.resFechadosFora = null; // grupos recolhidos dentro desse bloco
  S.resRef = null;          // mês de referência do painel (null = último mês com valor)
  S.resIds = {};
}
zerarResumo();
S.resVisao = lerPref(CHAVE_VISAO, "mes", ["mes", "tri", "ano"]);
S.resPainel = lerPref(CHAVE_PAINEL, "faixa", ["oculto", "faixa", "ampliado"]);

/* ---------- meses ---------- */
function chaveMes(m){
  const [a, b] = String(m).split("/");
  const i = MESES_ABR.indexOf(a);
  return i < 0 ? 99999 : (2000 + (+b || 0)) * 12 + i;
}
const anoDe = m => { const b = String(m).split("/")[1]; return b ? "20" + b : "?"; };
function mesAnterior(m){ const k = chaveMes(m) - 1; return MESES_ABR[k % 12] + "/" + String(Math.floor(k / 12) % 100).padStart(2, "0"); }
// mês de comparação: o último antes de "ref" que tem valor (se nenhum tiver, o mês imediatamente anterior)
function mesComparacao(ref, itens){
  const k = chaveMes(ref), comValor = mesesResumo(itens.filter(x => Math.abs(x.valor) >= 0.005)).filter(m => chaveMes(m) < k);
  return comValor.length ? comValor[comValor.length - 1] : mesAnterior(ref);
}
function mesesResumo(itens){
  const m = new Set();
  (itens || itensResumo()).forEach(x => { if (x.mes) m.add(x.mes); });
  return Array.from(m).sort((a, b) => chaveMes(a) - chaveMes(b));
}

/* ---------- estrutura (grupo e ordem vêm do BD_Categorias) ---------- */
let HIER = null, HIER_DE = null, HIER_OBRA = null;
function infoCat(cat){
  if (HIER_DE !== S.bases.cats || HIER_OBRA !== S.obra) {
    HIER = new Map(); HIER_DE = S.bases.cats; HIER_OBRA = S.obra;
    const o = normalizar(S.obra);
    (S.bases.cats || []).forEach(x => { if (normalizar(x[1]) === o) HIER.set(normalizar(x[0]), { grupo: x[4] || "", ordem: x[5] == null ? null : x[5] }); });
  }
  return HIER.get(normalizar(cat)) || { grupo: "", ordem: null };
}
// "" = entra na apuração; senão, o rótulo do bloco "Não entra"
function naoEntra(cat, tipo, fonte){
  if (normalizar(fonte) === "ME2L") return "ME2L";
  if (TIPOS_NAO_ENTRAM.has(normalizar(tipo))) return tipo;
  const c = normalizar(cat);
  return c === "ESTOQUE" || c === "LIXO" ? c : "";
}
function itensResumo(){
  const out = [];
  // tipo: o escolhido na linha; se não houver, o da categoria (BD_Categorias)
  const add = (mes, cat, valor, r, id, tipoLinha) => {
    const tipo = (cat && (tipoLinha || tipoDe(cat, S.obra))) || SEM_TIPO, fonte = r.Fonte || "(SEM FONTE)", h = cat ? infoCat(cat) : { grupo: "", ordem: null };
    out.push({ id, mes: mes || "", cat: cat || SEM_CAT, tipo, grupo: h.grupo, ordem: h.ordem, valor: Number(valor) || 0, prov: !!r.prov, fonte, fora: naoEntra(cat, tipo, fonte), r });
  };
  S.regs.forEach((r, i) => {
    if (r.div) r.div.forEach(p => add(p.mes, p.cat, p.valor, r, i + "#" + p.n, p.tipo));
    else add(r.mes, r.cat, r.Valor, r, String(i), r.tipo);
  });
  return out;
}
const ehSem = n => n === SEM_TIPO || n === SEM_CAT || n === SEM_GRUPO;
const ordTexto = (a, b) => ehSem(a) - ehSem(b) || a.localeCompare(b, "pt-BR");
// árvore tipo → categorias (para o filtro "Tipos e categorias"), só do que entra na apuração
function arvoreResumo(itens){
  const arv = {};
  itens.forEach(x => { if (!x.mes || x.fora) return; (arv[x.tipo] = arv[x.tipo] || new Set()).add(x.cat); });
  return Object.keys(arv).sort(ordTexto).map(t => ({ tipo: t, cats: Array.from(arv[t]).sort(ordTexto) }));
}
function fonteResumo(itens){
  const fs = new Set(itens.filter(x => x.fonte !== "ME2L").map(x => x.fonte));
  if (S.resFonte == null || (S.resFonte !== "todos" && !fs.has(S.resFonte))) S.resFonte = fs.has("CJI3") ? "CJI3" : "todos";
  return { fonte: S.resFonte, lista: Array.from(fs).sort() };
}
// separa o que entra no Total do que é só informativo
function baseResumo(){
  const todos = itensResumo(), { fonte, lista } = fonteResumo(todos);
  const daFonte = x => fonte === "todos" || x.fonte === fonte;
  const usaProv = x => !x.prov || S.resProv;
  const dentro = todos.filter(x => !x.fora && daFonte(x) && usaProv(x));
  const foraTodos = todos.filter(x => x.fora && (x.fora === "ME2L" || daFonte(x)) && usaProv(x));
  return { todos, fonte, fontes: lista, dentro, foraTodos };
}

/* ---------- filtro de Grupo (LOTEAMENTO / CONTRAPARTIDA…) e cabeçalho que recolhe ---------- */
// itens do Resumo depois dos filtros de Denominações/categorias e de Grupo
function dentroResumo(B){
  const a = S.resCats ? B.dentro.filter(x => S.resCats.has(x.cat)) : B.dentro;
  return S.resGrupo ? a.filter(x => (x.grupo || SEM_GRUPO) === S.resGrupo) : a;
}
// grupos que existem na obra (só aparece o filtro se houver mais de um)
function gruposDoResumo(itens){
  const s = new Set(); itens.forEach(x => s.add(x.grupo || SEM_GRUPO));
  return s.size > 1 ? Array.from(s).sort(ordTexto) : [];
}
function desenharGruposRes(grupos){
  const el = $("resGrupos"); el.hidden = !grupos.length;
  el.innerHTML = grupos.length ? '<span class="res-fonte__rot">Grupo</span>' + ["todos"].concat(grupos).map(g => '<button data-grupo="' + esc(g) + '" class="' + ((S.resGrupo || "todos") === g ? "ativo" : "") + '">' + (g === "todos" ? "Todos" : esc(g)) + "</button>").join("") : "";
}
const CHAVE_TOPO = "apuracaoObras.resumo.topo.v1";
let TOPO_MANUAL = lerPref(CHAVE_TOPO, "auto", ["auto", "aberto", "recolhido"]), TOPO_AUTO = false;
// "auto": recolhe sozinho quando a pessoa rola a tabela para baixo e reabre quando volta ao topo
function aplicarTopoRes(){
  const rec = TOPO_MANUAL === "recolhido" || (TOPO_MANUAL === "auto" && TOPO_AUTO);
  const t = $("resTopo"); if (!t) return;
  t.classList.toggle("recolhido", rec);
  const b = $("resTopoBtn");
  b.textContent = rec ? "▾ Mostrar filtros e painel" : "▴ Recolher filtros e painel";
  b.title = rec ? "Mostrar a barra de filtros e o painel de indicadores" : "Esconder a barra de filtros e o painel para ampliar a área da tabela";
  b.setAttribute("aria-expanded", String(!rec));
  $("resTopoResumo").textContent = rec ? ($("btnMeses").textContent.replace(" ▾", "") + " · Fonte: " + ((document.querySelector("#resFontes .ativo") || document.querySelector("#resFontes .res-fonte__uma") || {}).textContent || "—") + (S.resGrupo ? " · " + S.resGrupo : "") + (S.resCats ? " · " + $("btnCatsRes").textContent.replace(" ▾", "") : "")) : "";
  setTimeout(() => window.dispatchEvent(new Event("resize")), 0);
}

/* ---------- colunas de período ---------- */
function periodoDe(m){
  const ano = anoDe(m);
  if (S.resVisao === "ano" || (S.resVisao === "mes" && S.resAnosFechados && S.resAnosFechados.has(ano))) return ano;
  if (S.resVisao === "tri") { const [a, b] = m.split("/"); return "T" + (Math.floor(MESES_ABR.indexOf(a) / 3) + 1) + "/" + b; }
  return m;
}
function colunasPeriodo(meses){
  const cols = [], idx = new Map();
  meses.forEach(m => {
    const k = periodoDe(m);
    if (!idx.has(k)) { idx.set(k, cols.length); cols.push({ k, ano: anoDe(m), meses: [] }); }
    cols[idx.get(k)].meses.push(m);
  });
  cols.forEach(c => {
    c.rot = c.k === c.ano ? (S.resVisao === "ano" ? "Ano" : "Total do ano") : S.resVisao === "tri" ? c.k.split("/")[0] + " (" + c.meses.length + (c.meses.length === 1 ? " mês" : " meses") + ")" : c.k.split("/")[0];
    c.dica = c.meses.length > 1 ? c.meses.join(", ") : c.meses[0];
  });
  return cols;
}

/* ---------- árvore da tabela ---------- */
function montarArvore(itens, comGrupo, periodo){
  const raiz = new Map();
  const no = (mapa, k, nome, nivel, chave) => {
    if (!mapa.has(k)) mapa.set(k, { nome, nivel, chave, filhos: new Map(), v: {}, p: {}, ids: {}, tot: 0, ordem: Infinity, n: 0 });
    return mapa.get(k);
  };
  for (const x of itens) {
    const pk = periodo(x.mes); if (pk == null) continue;
    const g = comGrupo ? (x.grupo || SEM_GRUPO) : "";
    const kG = "g\u0001" + g, kT = kG + "\u0001" + x.tipo, kC = kT + "\u0001" + x.cat;
    const nG = no(raiz, g, g, 1, kG), nT = no(nG.filhos, x.tipo, x.tipo, 2, kT), nC = no(nT.filhos, x.cat, x.cat, 3, kC);
    const ord = x.ordem == null ? Infinity : x.ordem;
    for (const n of [nG, nT, nC]) {
      n.v[pk] = (n.v[pk] || 0) + x.valor; n.tot += x.valor; n.n++;
      (n.ids[pk] = n.ids[pk] || []).push(x.id); (n.ids.__tot = n.ids.__tot || []).push(x.id);
      if (x.prov) n.p[pk] = (n.p[pk] || 0) + x.valor;
      if (ord < n.ordem) n.ordem = ord;
    }
  }
  // linha zerada em todos os meses (ex.: categoria com lançamentos de valor 0) não aparece
  const temValor = n => Object.keys(n.v).some(k => Math.abs(n.v[k]) >= 0.005);
  const ordenar = mapa => Array.from(mapa.values()).filter(temValor).sort((a, b) => ehSem(a.nome) - ehSem(b.nome) || a.ordem - b.ordem || a.nome.localeCompare(b.nome, "pt-BR"))
    .map(n => { n.lista = ordenar(n.filhos); return n; });
  return ordenar(raiz);
}
// nós recolhidos por nível: 1 = só grupos (ou só tipos, sem grupo), 2 = até tipos, 3 = tudo aberto
function fechadosDoNivel(arv, comGrupo, nivel){
  const s = new Set();
  arv.forEach(g => {
    if (comGrupo && nivel <= 1) s.add(g.chave);
    g.lista.forEach(t => { if (nivel <= (comGrupo ? 2 : 1)) s.add(t.chave); });
  });
  return s;
}
function nivelAtual(arv, comGrupo){
  const max = comGrupo ? 3 : 2;
  for (let n = 1; n <= max; n++) {
    const s = fechadosDoNivel(arv, comGrupo, n);
    if (s.size === S.resFechados.size && Array.from(s).every(k => S.resFechados.has(k))) return n;
  }
  return 0;
}

/* ---------- desenho ---------- */
function desenharResumo(){
  const B = baseResumo();
  const todosMeses = mesesResumo(B.dentro.concat(S.resFora ? B.foraTodos : []));
  if (S.resMeses) S.resMeses.forEach(m => { if (todosMeses.indexOf(m) < 0) S.resMeses.delete(m); });
  const meses = S.resMeses ? todosMeses.filter(m => S.resMeses.has(m)) : todosMeses;
  const arvFiltro = arvoreResumo(B.dentro);
  const todasCats = [].concat.apply([], arvFiltro.map(g => g.cats));
  if (S.resCats) Array.from(S.resCats).forEach(c => { if (todasCats.indexOf(c) < 0) S.resCats.delete(c); });
  const gruposRes = gruposDoResumo(B.dentro);
  if (S.resGrupo && gruposRes.indexOf(S.resGrupo) < 0) S.resGrupo = null;
  const dentro = dentroResumo(B);
  desenharGruposRes(gruposRes);
  desenharPopMeses(todosMeses); desenharPopCats(arvFiltro);
  $("btnMeses").textContent = "Meses: " + (!S.resMeses ? "todos" : meses.length === 0 ? "nenhum" : meses.length === 1 ? meses[0] : meses.length + " selecionados") + " ▾";
  const nSel = S.resCats ? S.resCats.size : todasCats.length;
  $("btnCatsRes").textContent = "Denominações e categorias: " + (!S.resCats ? "todas" : nSel + " de " + todasCats.length) + " ▾";
  $("btnCatsRes").classList.toggle("ativo", !!S.resCats); $("btnMeses").classList.toggle("ativo", !!S.resMeses);
  $("btnProvRes").classList.toggle("ativo", S.resProv);
  $("btnProvRes").innerHTML = '<span class="res-tog__ind"></span>' + (S.resProv ? "Com provisórios" : "Sem provisórios");
  $("btnProvRes").title = S.resProv ? "Os lançamentos provisórios estão somados. Clique para ver só o realizado." : "Só o realizado. Clique para voltar a somar os provisórios.";
  $("btnForaRes").classList.toggle("ativo", S.resFora);
  $("btnForaRes").innerHTML = '<span class="res-tog__ind"></span>' + "Mostrar o que não entra";
  $("btnForaRes").title = "FORA DA APURAÇÃO, ESTOQUE, LIXO e ME2L. Aparecem à parte, abaixo da tabela, e nunca somam no Total.";
  document.querySelectorAll("#resVisao button").forEach(b => b.classList.toggle("ativo", b.dataset.visao === S.resVisao));
  document.querySelectorAll("#resPainelModo button").forEach(b => b.classList.toggle("ativo", b.dataset.painel === S.resPainel));
  $("resFontes").innerHTML = B.fontes.length > 1
    ? '<span class="res-fonte__rot">Fonte</span>' + B.fontes.concat(["todos"]).map(f => '<button data-fonte="' + esc(f) + '" class="' + (B.fonte === f ? "ativo" : "") + '">' + (f === "todos" ? "Todas" : esc(f)) + "</button>").join("")
    : '<span class="res-fonte__rot">Fonte</span><span class="res-fonte__uma">' + esc(B.fontes[0] || "—") + "</span>";

  // anos: com mais de 12 meses, abre só o último ano
  const anos = Array.from(new Set(meses.map(anoDe)));
  if (S.resAnosFechados == null || !S.resAnosVistos) { S.resAnosFechados = new Set(meses.length > 12 ? anos.slice(0, -1) : []); S.resAnosVistos = new Set(anos); }
  // ano que aparece depois (ex.: ao mostrar o ME2L antigo) entra fechado, para não encher a tela de colunas
  anos.forEach(a => { if (!S.resAnosVistos.has(a)) { S.resAnosVistos.add(a); if (meses.length > 12 && a !== anos[anos.length - 1]) S.resAnosFechados.add(a); } });
  const cols = colunasPeriodo(meses), setMes = new Set(meses);
  const periodo = m => setMes.has(m) ? periodoDe(m) : null;
  const comGrupo = RESUMO_COM_GRUPO && dentro.some(x => x.grupo);
  const arv = montarArvore(dentro, comGrupo, periodo);
  if (S.resFechados == null) S.resFechados = fechadosDoNivel(arv, comGrupo, comGrupo ? 2 : 1);
  S.resIds = {};
  const guarda = (n, prefixo) => { Object.keys(n.ids).forEach(pk => S.resIds[(prefixo || "") + n.chave + "\u0002" + pk] = n.ids[pk]); };

  // cabeçalho em duas linhas: anos e períodos
  const nCols = cols.length + 2;
  const porAno = []; cols.forEach(c => { const u = porAno[porAno.length - 1]; if (u && u.ano === c.ano) u.n++; else porAno.push({ ano: c.ano, n: 1 }); });
  const max = comGrupo ? 3 : 2, nv = nivelAtual(arv, comGrupo);
  const niveis = '<span class="niveis" title="Mostrar até o nível">' + Array.from({ length: max }, (_, i) => {
    const rot = comGrupo ? ["Grupo", "Denominação final", "Categoria final"][i] : ["Denominação final", "Categoria final"][i];
    return '<button data-nivel="' + (i + 1) + '" class="' + (nv === i + 1 ? "ativo" : "") + '" title="Mostrar até: ' + rot + '">' + (i + 1) + "</button>";
  }).join("") + "</span>";
  let cab = '<tr class="cab-anos"><th rowspan="2" class="col-nome"><div class="col-nome__in"><span>' + (comGrupo ? "Grupo / denominação final / categoria final" : "Denominação final / categoria final") + "</span>" + niveis + "</div></th>";
  porAno.forEach(a => {
    const fechado = S.resVisao === "mes" && S.resAnosFechados.has(a.ano);
    const pode = S.resVisao === "mes" && meses.filter(m => anoDe(m) === a.ano).length > 1;
    cab += '<th colspan="' + a.n + '" class="ano' + (fechado ? " fechado" : "") + '">' + (pode ? '<button class="ano__tog" data-ano="' + a.ano + '" title="' + (fechado ? "Abrir os meses de " + a.ano : "Juntar os meses de " + a.ano + " numa coluna só") + '"><span class="seta"></span>' + a.ano + "</button>" : a.ano) + "</th>";
  });
  cab += '<th rowspan="2" class="num tot col-tot">Total</th></tr><tr class="cab-per">' + cols.map(c => '<th class="num' + (c.k === c.ano ? " per-ano" : "") + '" title="' + esc(c.dica) + '">' + esc(c.rot) + "</th>").join("") + "</tr>";
  $("resCab").innerHTML = meses.length ? cab : "";

  const cel = (chave, pk, v, cls, prov) => {
    const tem = S.resIds[chave + "\u0002" + pk];
    return '<td class="num ' + (cls || "") + (v ? "" : " zero") + (tem ? " clic" : "") + '"' + (tem ? ' data-res="' + esc(chave) + '" data-m="' + esc(pk) + '"' : "") + ' data-v="' + r2(v) + '"' + (tem ? ' title="Abrir estes lançamentos na Apuração · botão direito copia o valor"' : "") + ">" +
      (v ? fmtValor(v) : "–") + (prov ? '<span class="cprov">prov. ' + fmtValor(prov) + "</span>" : "") + "</td>";
  };
  const linha = (n, cls, prefixo) => {
    guarda(n, prefixo);
    const chave = (prefixo || "") + n.chave, temFilhos = n.lista && n.lista.length, fechado = temFilhos && S.resFechados.has(chave);
    const nome = n.nome || SEM_GRUPO;
    return '<tr class="' + cls + (fechado ? " fechado" : "") + (ehSem(nome) ? " sem" : "") + '"' + (temFilhos ? ' data-no="' + esc(chave) + '"' : "") + ">" +
      '<th class="col-nome" title="' + esc(nome) + '">' + (temFilhos ? '<span class="seta"></span>' : '<span class="seta seta--vazia"></span>') + '<span class="nome">' + esc(nome) + "</span>" +
      (temFilhos && n.nivel < 3 ? '<span class="grupo__n">' + n.lista.length + "</span>" : "") + "</th>" +
      cols.map(c => cel(chave, c.k, n.v[c.k] || 0, "", n.nivel === 3 ? n.p[c.k] : 0)).join("") + cel(chave, "__tot", n.tot, "tot col-tot") + "</tr>";
  };
  let h = "";
  const desenharNo = (n, prefixo, base) => {
    const nivelVis = comGrupo ? n.nivel : n.nivel - 1;
    if (comGrupo || n.nivel > 1) h += linha(n, base + " n" + nivelVis, prefixo);
    const chave = (prefixo || "") + n.chave;
    if (!(comGrupo || n.nivel > 1) || !S.resFechados.has(chave)) (n.lista || []).forEach(f => desenharNo(f, prefixo, base));
  };
  arv.forEach(g => desenharNo(g, "", ""));

  // bloco informativo: não entra na apuração (não soma no Total)
  let foraTot = 0;
  if (S.resFora) {
    const fora = B.foraTodos.map(x => Object.assign({}, x, { grupo: "", tipo: x.fora }));
    const arvF = montarArvore(fora, false, periodo);
    if (arvF.length && arvF[0].lista.length) {
      foraTot = arvF[0].tot;
      h += '<tr class="sep-fora"><th class="col-nome" colspan="' + nCols + '"><span class="sep-fora__t">Não entra na apuração</span> <span class="sep-fora__s">informativo · não soma no Total</span></th></tr>';
      arvF[0].lista.forEach(t => {
        const k = "f\u0001" + t.chave; if (!S.resFechadosFora) S.resFechadosFora = new Set(arvF[0].lista.map(x => "f\u0001" + x.chave));
        guarda(t, "f\u0001");
        const fechado = S.resFechadosFora.has(k);
        h += '<tr class="fora n1' + (fechado ? " fechado" : "") + '" data-nofora="' + esc(k) + '"><th class="col-nome"><span class="seta"></span><span class="nome">' + esc(t.nome) + '</span><span class="grupo__n">' + t.lista.length + "</span></th>" +
          cols.map(c => cel(k, c.k, t.v[c.k] || 0, "")).join("") + cel(k, "__tot", t.tot, "tot col-tot") + "</tr>";
        if (!fechado) t.lista.forEach(c => { guarda(c, "f\u0001"); h += '<tr class="fora n2"><th class="col-nome"><span class="seta seta--vazia"></span><span class="nome">' + esc(c.nome) + "</span></th>" + cols.map(p => cel("f\u0001" + c.chave, p.k, c.v[p.k] || 0, "")).join("") + cel("f\u0001" + c.chave, "__tot", c.tot, "tot col-tot") + "</tr>"; });
      });
    } else h += '<tr class="sep-fora"><th class="col-nome" colspan="' + nCols + '"><span class="sep-fora__t">Não entra na apuração</span> <span class="sep-fora__s">nada nos meses escolhidos</span></th></tr>';
  }
  const total = arv.reduce((s, g) => s + g.tot, 0), totPer = {};
  arv.forEach(g => cols.forEach(c => totPer[c.k] = (totPer[c.k] || 0) + (g.v[c.k] || 0)));
  S.resIds["tot\u0002__tot"] = [].concat.apply([], arv.map(g => g.ids.__tot || []));
  cols.forEach(c => S.resIds["tot\u0002" + c.k] = [].concat.apply([], arv.map(g => g.ids[c.k] || [])));
  if (!meses.length || !arv.length) {
    $("resCab").innerHTML = ""; $("resRod").innerHTML = "";
    $("resCorpo").innerHTML = '<tr><td class="muted" style="padding:20px">' + (todosMeses.length ? "Nenhum valor para os meses e categorias escolhidos." : "Ainda não há lançamentos com mês definido. Defina o mês na Apuração.") + "</td></tr>";
  } else {
    $("resCorpo").innerHTML = h;
    $("resRod").innerHTML = '<tr><th class="col-nome">Total da apuração</th>' + cols.map(c => cel("tot", c.k, totPer[c.k] || 0, "")).join("") + cel("tot", "__tot", total, "tot col-tot") + "</tr>";
  }
  const notas = [];
  const semMes = dentro.filter(x => !x.mes);
  if (semMes.length) notas.push(semMes.length.toLocaleString("pt-BR") + " lançamento(s) sem mês (R$ " + fmtValor(semMes.reduce((s, x) => s + x.valor, 0)) + ") não entram no Resumo. Defina o mês na Apuração.");
  if (!S.resFora && B.foraTodos.length) notas.push("O que não entra na apuração (FORA DA APURAÇÃO, ESTOQUE, LIXO e ME2L) está escondido e não soma no Total.");
  $("resNota").textContent = notas.join(" ");
  desenharPainel(B, dentro, meses, todosMeses);
  aplicarTopoRes();
}

/* ---------- filtros (popovers) ---------- */
function desenharPopMeses(todos){
  const sel = S.resMeses;
  if (!todos.length) { $("popMeses").innerHTML = '<div class="vazio muted">Nenhum mês definido ainda na apuração.</div>'; return; }
  const tudo = !sel;
  $("popMeses").innerHTML = '<label class="tudo"><input type="checkbox" data-tudo="1"' + (tudo ? " checked" : "") + "> Selecionar tudo</label>" +
    todos.map(m => '<label><input type="checkbox" value="' + esc(m) + '"' + (tudo || sel.has(m) ? " checked" : "") + "> " + esc(m) + "</label>").join("");
  const cbTudo = $("popMeses").querySelector("[data-tudo]");
  if (cbTudo) cbTudo.indeterminate = !!(sel && sel.size > 0);
}
function desenharPopCats(arv){
  const sel = S.resCats, todasCats = [].concat.apply([], arv.map(g => g.cats));
  if (!todasCats.length) { $("popCats").innerHTML = '<div class="vazio muted">Nenhuma categoria com mês definido ainda.</div>'; return; }
  let h = '<label class="tudo"><input type="checkbox" data-tudo="1"' + (!sel ? " checked" : "") + "> Selecionar tudo</label>";
  for (const g of arv) {
    const marc = g.cats.filter(c => !sel || sel.has(c)).length;
    h += '<div class="pop-grupo"><label class="pop-tipo"><input type="checkbox" data-tipo="' + esc(g.tipo) + '"' + (marc === g.cats.length ? " checked" : "") + (marc > 0 && marc < g.cats.length ? " data-meio=\"1\"" : "") + "> " + esc(g.tipo) + "</label>" +
      g.cats.map(c => '<label class="pop-cat"><input type="checkbox" data-cat="' + esc(c) + '"' + (!sel || sel.has(c) ? " checked" : "") + "> " + esc(c) + "</label>").join("") + "</div>";
  }
  $("popCats").innerHTML = h;
  const cbTudo = $("popCats").querySelector("[data-tudo]");
  if (cbTudo) cbTudo.indeterminate = !!(sel && sel.size > 0);
  $("popCats").querySelectorAll("[data-meio]").forEach(i => i.indeterminate = true);
}

/* ---------- Resumo → Apuração e volta ao mesmo ponto ---------- */
function focarLinhas(lista, rotulo, celula){
  if (!lista || !lista.length) return;
  const wrap = document.querySelector(".tabela-wrap--resumo");
  S.foco = { ids: new Set(lista), base: new Set(lista.map(id => id.split("#")[0])), rotulo, celula: celula || "",
    volta: { y: window.scrollY, x: window.scrollX, tabY: wrap ? wrap.scrollTop : 0, tabX: wrap ? wrap.scrollLeft : 0 },
    antes: { filtros: new Set(S.filtros), busca: S.busca, colFiltros: S.colFiltros, secao: S.secao, pagina: S.pagina } };
  const cont = {}; lista.forEach(id => { const r = S.regs[+id.split("#")[0]], f = (r && r.Fonte) || ""; cont[f] = (cont[f] || 0) + 1; });
  const fonte = Object.keys(cont).sort((a, b) => cont[b] - cont[a])[0];
  if (fonte && secoes().indexOf(fonte) >= 0) S.secao = fonte;
  S.filtros.clear(); S.busca = ""; $("busca").value = ""; S.colFiltros = {}; S.pagina = 0; S.sel.clear();
  abrirVista("apuracao");
  window.scrollTo(0, 0);
}
function irDoResumo(td){
  const chave = td.dataset.res, m = td.dataset.m;
  const partes = chave.split("\u0001"), nome = chave === "tot" ? "Total" : partes[partes.length - 1] || SEM_GRUPO;
  const per = m === "__tot" ? "todos os meses da tela" : m;
  focarLinhas((S.resIds || {})[chave + "\u0002" + m], nome + " · " + per, chave + "\u0002" + m);
}
function desenharFoco(){
  const f = S.foco, b = $("pilFoco");
  b.hidden = !f;
  if (f) b.innerHTML = "↩ Voltar ao Resumo <b>" + esc(f.rotulo) + "</b> · " + f.ids.size.toLocaleString("pt-BR") + ' linha(s) <span class="pil-foco__x" data-sair title="Sair deste filtro e ficar na Apuração">✕</span>';
}
function voltarAoResumo(){
  const f = S.foco; if (!f) { abrirVista("resumo"); return; }
  S.filtros = f.antes.filtros; S.busca = f.antes.busca; $("busca").value = S.busca; S.colFiltros = f.antes.colFiltros; S.secao = f.antes.secao; S.pagina = f.antes.pagina;
  S.foco = null; desenharFoco();
  abrirVista("resumo");
  const ir = () => {
    window.scrollTo(f.volta.x, f.volta.y);
    const wrap = document.querySelector(".tabela-wrap--resumo"); if (wrap) { wrap.scrollTop = f.volta.tabY; wrap.scrollLeft = f.volta.tabX; }
    if (!f.celula) return;
    const [k, m] = f.celula.split("\u0002");
    const td = Array.from(document.querySelectorAll("#resumo td[data-res]")).find(t => t.dataset.res === k && t.dataset.m === m);
    if (td) { td.classList.add("volta"); setTimeout(() => td.classList.remove("volta"), 2500); }
  };
  requestAnimationFrame(() => requestAnimationFrame(ir)); setTimeout(ir, 250);
}
function sairFoco(){ S.foco = null; desenharFoco(); S.pagina = 0; desenhar(); }
// filtro de situação na Apuração (Sem mês, Sem categoria, AUTO, Provisórias…)
function abrirComFiltro(filtro){
  S.foco = null; S.filtros = new Set([filtro]); S.busca = ""; $("busca").value = ""; S.colFiltros = {}; S.pagina = 0; S.sel.clear();
  if (S.resFonte && S.resFonte !== "todos" && secoes().indexOf(S.resFonte) >= 0) S.secao = S.resFonte;
  // teste 04/12: se a aba escolhida não tem nenhuma linha desse filtro, vai para a primeira aba que tem
  const f = SITUACOES[filtro];
  if (f && !linhasDaSecao(S.secao).some(f.teste)) { const outra = secoes().find(s => linhasDaSecao(s).some(f.teste)); if (outra) S.secao = outra; }
  abrirVista("apuracao"); window.scrollTo(0, 0);
}

/* =====================================================================
   PAINEL DE INSIGHTS
   ===================================================================== */
const pct = (a, b) => b ? (a - b) / Math.abs(b) * 100 : null;
const fmtPct = p => p == null ? "—" : (p > 0 ? "+" : "") + p.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%";
const fmtCurto = v => { const a = Math.abs(v); return (v < 0 ? "−" : "") + (a >= 1e6 ? (a / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + " mi" : a >= 1e3 ? (a / 1e3).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mil" : a.toLocaleString("pt-BR", { maximumFractionDigits: 0 })); };
const somaV = xs => xs.reduce((s, x) => s + x.valor, 0);
let PAINEL = null;   // dados do último desenho (cliques do painel usam)
function desenharPainel(B, dentro, meses, todosMeses){
  const el = $("resPainel");
  el.className = "res-painel res-painel--" + S.resPainel;
  if (S.resPainel === "oculto" || !todosMeses.length) { el.innerHTML = ""; PAINEL = null; return; }
  const setMes = new Set(meses), noPeriodo = dentro.filter(x => setMes.has(x.mes));
  const total = somaV(noPeriodo), prov = somaV(noPeriodo.filter(x => x.prov));
  // mês de referência: escolhido, ou o último com valor; comparação = último mês anterior com valor
  const comValor = meses.filter(m => noPeriodo.some(x => x.mes === m));
  if (!S.resRef || comValor.indexOf(S.resRef) < 0) S.resRef = comValor[comValor.length - 1] || meses[meses.length - 1] || null;
  const ref = S.resRef, ant = ref ? mesComparacao(ref, dentro) : null;
  const doMes = m => dentro.filter(x => x.mes === m);
  const vRef = somaV(doMes(ref)), vAnt = somaV(doMes(ant));
  const foraPer = B.foraTodos.filter(x => setMes.has(x.mes)), vFora = somaV(foraPer);
  // qualidade: obra toda, todas as fontes que entram na apuração (teste 04/12, item 3: regra única motivosPendencia,
  // a mesma da tela inicial da obra e do filtro "Pendente"; cada linha conta uma vez só no total)
  const base = B.todos.filter(x => !x.fora);
  const motivos = new Map();
  base.forEach(x => { const [i, n] = x.id.split("#"), r = S.regs[+i], p = n && r.div ? r.div.find(y => String(y.n) === n) : null; motivos.set(x.id, motivosPendencia(r, p)); });
  const comMotivo = k => base.filter(x => motivos.get(x.id).indexOf(k) >= 0);
  const Q = [
    { k: "mes", rot: "Sem mês", xs: comMotivo("mes"), dica: "Lançamentos sem mês não entram no Resumo." },
    { k: "cat", rot: "Sem categoria", xs: comMotivo("cat"), dica: "Lançamentos sem categoria aparecem em (sem categoria)." },
    { k: "auto", rot: "Categoria AUTO a conferir", xs: comMotivo("auto"), dica: "A categoria veio automaticamente pela Denominação de objeto e ainda não foi confirmada." },
    { k: "prov", rot: "Provisórios em aberto", xs: comMotivo("prov"), dica: "Linhas lançadas manualmente. Revise quando o valor real chegar." },
    { k: "semtipo", rot: "Categorias sem denominação final", xs: comMotivo("semtipo"), dica: "Aparecem em (sem tipo). Defina a denominação na coluna Denominação final da Apuração." }
  ];
  const nPend = base.filter(x => motivos.get(x.id).length).length;   // linhas com pelo menos 1 motivo (sem contar 2 vezes)
  // teste 04/12 (item 5): mesmo valor (≥ R$ 1.000) no mesmo mês e na mesma categoria, sem se anular → pode estar em dobro
  const grupos = new Map();
  // (ajuste 04/12: só o mês de referência, o mesmo de "Pontos de atenção")
  (ref ? doMes(ref) : []).forEach(x => { const a = Math.round(Math.abs(x.valor) * 100); if (a < 100000) return; const k = x.mes + "|" + x.cat + "|" + a; (grupos.get(k) || grupos.set(k, []).get(k)).push(x); });
  const dobro = []; let vDobro = 0;
  grupos.forEach(xs => { if (xs.length < 2) return; const s = somaV(xs); if (Math.abs(s) < 0.005) return; dobro.push.apply(dobro, xs); vDobro += s; });
  PAINEL = { Q, ref, ant, doMes, dobro: dobro.map(x => x.id), vDobro };
  const cartao = (cls, tit, val, sub, attrs) => '<div class="ins-kpi ' + cls + '"' + (attrs || "") + '><div class="ins-kpi__tit">' + tit + '</div><div class="ins-kpi__val">' + val + '</div><div class="ins-kpi__sub">' + sub + "</div></div>";
  const dif = vRef - vAnt, p = pct(vRef, vAnt);
  const selRef = '<select id="insRef" title="Mês de referência dos indicadores">' + meses.slice().reverse().map(m => "<option" + (m === ref ? " selected" : "") + ">" + m + "</option>").join("") + "</select>";
  let h = '<div class="ins-faixa">' +
    cartao("ins-kpi--prin", "Apurado no período", "R$ " + fmtValor(total), (noPeriodo.length).toLocaleString("pt-BR") + " lançamentos · " + (meses.length === 1 ? meses[0] : meses.length + " meses") + (prov ? ' · <b class="t-prov">inclui R$ ' + fmtValor(prov) + " provisório</b>" : ""), ' data-copiar="' + r2(total) + '"') +
    cartao("", "Mês de referência " + selRef, "R$ " + fmtValor(vRef),
      ant ? '<span class="var ' + (dif > 0 ? "var--sobe" : dif < 0 ? "var--desce" : "") + '">' + (dif > 0 ? "▲" : dif < 0 ? "▼" : "■") + " " + fmtPct(p) + "</span> vs " + ant + " (R$ " + (dif >= 0 ? "+" : "") + fmtValor(dif) + ")" : "", ' data-copiar="' + r2(vRef) + '"') +
    cartao("ins-kpi--fora" + (S.resFora ? " ativo" : ""), "Não entra na apuração", "R$ " + fmtValor(vFora), (S.resFora ? "aparece abaixo da tabela · clique para esconder" : "informativo · clique para mostrar"), ' data-acao="fora" data-copiar="' + r2(vFora) + '" title="FORA DA APURAÇÃO, ESTOQUE, LIXO e ME2L nos meses escolhidos. Nunca soma no Total."') +
    cartao(nPend ? "ins-kpi--alerta" : "ins-kpi--ok", "Pendências da apuração", nPend.toLocaleString("pt-BR"), nPend ? Q.filter(q => q.xs.length).map(q => q.xs.length + " " + q.rot.toLowerCase()).join(" · ") : "tudo classificado", ' data-acao="pend" title="Linhas da obra toda (todas as fontes que entram na apuração) com pelo menos uma pendência; a linha conta uma vez só. Clique para ver os detalhes"') +
    "</div>" +
    (dobro.length && S.resPainel !== "ampliado" ? '<div class="ins-dobro" data-acao="dobro" style="margin:6px 0 0;padding:6px 12px;border-radius:6px;background:#FFF4E0;color:#7A4A00;font-size:12.5px;cursor:pointer" title="Mesmo valor no mesmo mês e na mesma categoria, sem se anular. Clique para ver as linhas na Apuração.">⚠ <b>Confira: pode estar em dobro</b> · ' +
      esc(ref) + " · " + dobro.length + " lançamentos com o mesmo valor na mesma categoria (soma R$ " + fmtValor(vDobro) + ") · clique para ver</div>" : "");
  if (S.resPainel === "ampliado" && ref) h += painelCompleto(B, dentro, meses, noPeriodo, ref, ant, Q);
  el.innerHTML = h;
}
function painelCompleto(B, dentro, meses, noPeriodo, ref, ant, Q){
  const porTipo = xs => { const m = new Map(); xs.forEach(x => m.set(x.tipo, (m.get(x.tipo) || 0) + x.valor)); return m; };
  const tRef = porTipo(PAINEL.doMes(ref)), tAnt = porTipo(PAINEL.doMes(ant));
  const tipos = Array.from(new Set(Array.from(tRef.keys()).concat(Array.from(tAnt.keys()))));
  const difs = tipos.map(t => ({ t, a: tAnt.get(t) || 0, r: tRef.get(t) || 0, d: (tRef.get(t) || 0) - (tAnt.get(t) || 0) })).filter(x => Math.abs(x.d) >= 0.005);
  const sobe = difs.filter(x => x.d > 0).sort((a, b) => b.d - a.d).slice(0, 5), desce = difs.filter(x => x.d < 0).sort((a, b) => a.d - b.d).slice(0, 5);
  const linhaDif = x => '<tr class="clic" data-tipo-mes="' + esc(x.t) + '"><td class="nome" title="' + esc(x.t) + '">' + esc(x.t) + '</td><td class="num">' + fmtCurto(x.a) + '</td><td class="num">' + fmtCurto(x.r) + '</td><td class="num ' + (x.d > 0 ? "t-sobe" : "t-desce") + '" data-copiar="' + r2(x.d) + '">' + (x.d > 0 ? "+" : "−") + fmtCurto(Math.abs(x.d)) + "</td></tr>";
  const tabDif = (tit, xs) => '<div class="ins-sub">' + tit + "</div>" + (xs.length ? '<table class="ins-tab"><thead><tr><th>Denominação final</th><th class="num">' + esc(ant) + '</th><th class="num">' + esc(ref) + '</th><th class="num">Diferença</th></tr></thead><tbody>' + xs.map(linhaDif).join("") + "</tbody></table>" : '<p class="muted ins-vazio">Nenhum.</p>');
  const c1 = card("O que mudou: " + esc(ref) + " × " + esc(ant), tabDif("Mais subiram", sobe) + tabDif("Mais caíram", desce), "Clique numa denominação para ver os lançamentos dela em " + esc(ref) + ".");

  // evolução: colunas por mês + linha do acumulado
  const vals = meses.map(m => ({ m, v: somaV(noPeriodo.filter(x => x.mes === m)) }));
  const c2 = !PAINEL_COM_EXTRAS ? "" : card("Evolução mensal", graficoEvolucao(vals, ref), "Colunas: valor do mês (escala da esquerda) · linha: acumulado (escala da direita, verde). Mês de referência em laranja.");

  // composição: % de cada tipo no período
  const comp = Array.from(porTipo(noPeriodo)).map(([t, v]) => ({ t, v })).sort((a, b) => b.v - a.v);
  const tot = comp.reduce((s, x) => s + x.v, 0), top = comp.slice(0, 8), resto = comp.slice(8).reduce((s, x) => s + x.v, 0);
  if (resto) top.push({ t: "Outros (" + (comp.length - 8) + ")", v: resto, outros: true });
  const maxV = Math.max.apply(null, top.map(x => Math.abs(x.v)).concat([1]));
  const c3 = !PAINEL_COM_EXTRAS ? "" : card("Composição do período", '<div class="ins-barras">' + top.map(x => '<div class="ins-barra' + (x.outros ? "" : " clic") + '"' + (x.outros ? "" : ' data-tipo-per="' + esc(x.t) + '"') + ' title="' + esc(x.t) + ": R$ " + fmtValor(x.v) + '"><span class="ins-barra__nome">' + esc(x.t) + '</span><span class="ins-barra__trilho"><span style="width:' + Math.max(1, Math.abs(x.v) / maxV * 100).toFixed(1) + '%"></span></span><span class="ins-barra__pct">' + (tot ? (x.v / tot * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) : "0") + "%</span></div>").join("") + "</div>", "Peso de cada denominação no total apurado dos meses escolhidos.");

  // pontos de atenção do mês de referência
  const mesRef = PAINEL.doMes(ref);
  const maiores = mesRef.slice().sort((a, b) => Math.abs(b.valor) - Math.abs(a.valor)).slice(0, 5);
  const neg = mesRef.filter(x => x.valor < 0), alt = mesRef.filter(x => x.r.alterada), novos = mesRef.filter(x => x.r.nova);
  PAINEL.listas = { maiores: maiores.map(x => x.id), neg: neg.map(x => x.id), alt: alt.map(x => x.id), novos: novos.map(x => x.id), dobro: PAINEL.dobro || [] };
  const descr = x => esc(x.r.DescFornecedor || x.r.TextoPartida || x.r.Objeto || "(sem descrição)");
  const item = (k, rot, n, v, dica) => '<li class="' + (n ? "clic" : "vazio") + '"' + (n ? ' data-lista="' + k + '"' : "") + ' title="' + esc(dica) + '"><span class="ins-at__rot">' + rot + '</span><span class="ins-at__n">' + n.toLocaleString("pt-BR") + '</span><span class="ins-at__v" data-copiar="' + r2(v) + '">R$ ' + fmtValor(v) + "</span></li>";
  const c4 = card("Pontos de atenção · " + esc(ref),
    '<div class="ins-sub">Maiores lançamentos</div><ol class="ins-maiores">' + maiores.map(x => '<li class="clic" data-um="' + esc(x.id) + '"><span class="nome" title="' + descr(x) + '">' + descr(x) + '<small>' + esc(x.cat) + '</small></span><span class="num" data-copiar="' + r2(x.valor) + '">' + fmtValor(x.valor) + "</span></li>").join("") + "</ol>" +
    '<ul class="ins-at">' + item("neg", "Estornos e valores negativos", neg.length, somaV(neg), "Lançamentos com valor negativo no mês") +
    item("alt", "Alterados no SAP depois de apurados", alt.length, somaV(alt), "O SAP mudou o valor depois da última apuração (marca ALTERADA)") +
    item("novos", "Novos desde a última apuração", novos.length, somaV(novos), "Chegaram depois da última vez que a apuração foi salva (marca NOVA)") +
    item("dobro", "⚠ Confira: pode estar em dobro", (PAINEL.dobro || []).length, PAINEL.vDobro || 0, "Mesmo valor (R$ 1.000 ou mais) no mesmo mês e na mesma categoria, sem se anular") + "</ul>", "Clique para abrir as linhas na Apuração.");

  // qualidade (obra toda)
  const c5 = card("Qualidade da apuração", '<ul class="ins-at">' + Q.map(q => '<li class="' + (q.xs.length ? "clic" : "vazio") + (q.xs.length && q.k !== "prov" ? " alerta" : "") + '"' + (q.xs.length ? ' data-q="' + q.k + '"' : "") + ' title="' + esc(q.dica) + '"><span class="ins-at__rot">' + q.rot + '</span><span class="ins-at__n">' + q.xs.length.toLocaleString("pt-BR") + '</span><span class="ins-at__v" data-copiar="' + r2(somaV(q.xs)) + '">R$ ' + fmtValor(somaV(q.xs)) + "</span></li>").join("") + "</ul>",
    "Obra toda, todas as fontes que entram na apuração. Uma linha pode ter mais de um motivo; o cartão Pendências conta cada linha uma vez. Clique para ver as linhas na Apuração.");

  // notas do mês (salvas com a apuração)
  if (!S.notas) S.notas = {};
  const c6 = card("Notas de " + esc(ref), '<textarea id="insNota" class="ins-nota" placeholder="O que explica este mês? Ex.: estorno da tomada de passivo; medição BM08 atrasada; reclassificação pendente…">' + esc(S.notas[ref] || "") + "</textarea>",
    "Ficam guardadas com a apuração da obra (botão Salvar apuração) e saem no Exportar Excel.");

  // orçado × realizado: ainda sem fonte de dados
  const c7 = !PAINEL_COM_EXTRAS ? "" : card('Orçado × realizado <span class="tag-dev">Em desenvolvimento</span>', '<div class="ins-dev">' + [72, 54, 88, 40, 63].map(w => '<div class="ins-dev__l"><span class="ins-dev__n"></span><span class="ins-dev__b"><i style="width:' + w + '%"></i><i style="width:' + Math.min(100, w + 14) + '%"></i></span></div>').join("") +
    '<p>Barras de orçado × realizado por tipo. Disponível quando o orçamento estiver ligado ao Gerencial.</p></div>', "Sem números de exemplo: nenhum valor é mostrado até existir o dado real.", "ins-card--dev");
  return '<div class="ins-grade ins-grade--' + (PAINEL_COM_EXTRAS ? "7" : "4") + '">' + c1 + c2 + c3 + c4 + c5 + c6 + c7 + "</div>";
}
function card(tit, corpo, rod, cls){
  return '<section class="ins-card ' + (cls || "") + '"><h4>' + tit + '</h4><div class="ins-card__corpo">' + corpo + "</div>" + (rod ? '<p class="ins-card__rod">' + rod + "</p>" : "") + "</section>";
}
// colunas = valor do mês (escala da esquerda) · linha = acumulado (escala da direita); no máximo os últimos 24 meses
function graficoEvolucao(todos, ref){
  // começa no 1º mês com valor (o ME2L antigo pode trazer meses vazios antes)
  const ini = todos.findIndex(x => Math.abs(x.v) >= 0.005), vals0 = ini < 0 ? [] : todos.slice(ini);
  if (!vals0.length) return '<p class="muted">Sem valores nos meses escolhidos.</p>';
  let ac = 0; const acs0 = vals0.map(x => ac += x.v);
  const corte = Math.max(0, vals0.length - 24), vals = vals0.slice(corte), acs = acs0.slice(corte), n = vals.length;
  const W = 520, H = 176, pe = 46, pd = 46, pt = 12, pb = 24;
  const maxB = Math.max.apply(null, vals.map(x => x.v).concat([0])), minB = Math.min.apply(null, vals.map(x => x.v).concat([0]));
  const maxA = Math.max.apply(null, acs.concat([0])), minA = Math.min.apply(null, acs.concat([0]));
  const alt = H - pt - pb, yB = v => pt + (maxB - v) / ((maxB - minB) || 1) * alt, yA = v => pt + (maxA - v) / ((maxA - minA) || 1) * alt;
  const larg = (W - pe - pd) / n, bw = Math.max(3, Math.min(28, larg * 0.62));
  let s = '<svg class="ins-graf" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Evolução mensal">';
  [0, 0.5, 1].forEach(f => {
    const yy = pt + f * alt;
    s += '<line x1="' + pe + '" x2="' + (W - pd) + '" y1="' + yy.toFixed(1) + '" y2="' + yy.toFixed(1) + '" class="g-grade"/>' +
      '<text x="' + (pe - 6) + '" y="' + (yy + 3).toFixed(1) + '" class="g-eixo" text-anchor="end">' + fmtCurto(maxB - f * (maxB - minB)) + "</text>" +
      '<text x="' + (W - pd + 6) + '" y="' + (yy + 3).toFixed(1) + '" class="g-eixo g-eixo--ac">' + fmtCurto(maxA - f * (maxA - minA)) + "</text>";
  });
  vals.forEach((x, i) => {
    const cx = pe + larg * i + larg / 2, y0 = yB(0), y1 = yB(x.v);
    s += '<rect x="' + (cx - bw / 2).toFixed(1) + '" y="' + Math.min(y0, y1).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(1, Math.abs(y1 - y0)).toFixed(1) + '" class="g-barra' + (x.m === ref ? " g-ref" : "") + '" rx="2"><title>' + x.m + ": R$ " + fmtValor(x.v) + " · acumulado R$ " + fmtValor(acs[i]) + "</title></rect>";
    if (n <= 18 || i % Math.ceil(n / 12) === 0 || x.m === ref) s += '<text x="' + cx.toFixed(1) + '" y="' + (H - 8) + '" class="g-eixo' + (x.m === ref ? " g-eixo--ref" : "") + '" text-anchor="middle">' + x.m.replace("/", "/") + "</text>";
  });
  s += '<polyline class="g-linha" points="' + acs.map((v, i) => (pe + larg * i + larg / 2).toFixed(1) + "," + yA(v).toFixed(1)).join(" ") + '"/>';
  acs.forEach((v, i) => { s += '<circle cx="' + (pe + larg * i + larg / 2).toFixed(1) + '" cy="' + yA(v).toFixed(1) + '" r="2.6" class="g-ponto"><title>Acumulado até ' + vals[i].m + ": R$ " + fmtValor(v) + "</title></circle>"; });
  return s + "</svg>" + (corte ? '<p class="ins-card__rod">Mostrando os últimos 24 meses com valor.</p>' : "");
}

/* =====================================================================
   TIPO DA CATEGORIA E ESTRUTURA (gravados no BD_Categorias)
   ===================================================================== */
const chaveBD = (cat, obra) => normalizar(cat) + "|" + normalizar(obra);
function linhaPorId(id){ const [i, n] = String(id).split("#"); const r = S.regs[+i]; return { id, r, p: n && r && r.div ? r.div.find(p => String(p.n) === n) : null }; }
// mudancas: Map chaveBD → { TIPO?, GRUPO?, ORDEM? }
async function gravarEstruturaBD(mudancas, oQue){
  if (soVer()) return;
  if (!mudancas.size) return true;
  if (!S.arqBases.cats) { mensagem("erro", "O BD_Categorias não foi encontrado na pasta Categorias. Conecte a pasta na tela inicial."); return false; }
  if (!S.bdTemTipo) { mensagem("erro", "O BD_Categorias não tem a coluna TIPO. Use a janela Categorias para definir os tipos."); return false; }
  $("carregando").textContent = "Gravando no BD_Categorias…"; $("carregando").style.display = "flex";
  await espera();
  try {
    await liberarGravacaoBases();
    const cols = new Set(); mudancas.forEach(v => Object.keys(v).forEach(k => cols.add(k)));
    await reescreverTabelaXlsx(S.arqBases.cats, nomes => nomes.indexOf("CATEGORIA FINAL") >= 0 && nomes.indexOf("OBRA") >= 0, null,
      d => d.map(r => { const m = mudancas.get(chaveBD(r["CATEGORIA FINAL"], r["OBRA"])); if (m) Object.keys(m).forEach(k => r[k] = m[k] == null ? "" : m[k]); return r; }),
      ["GRUPO", "ORDEM"].filter(c => cols.has(c)));
    await recarregarBases();
    mensagem("ok", oQue + " gravado no BD_Categorias (" + mudancas.size + " categoria(s)).");
    return true;
  } catch (e) {
    mensagem("erro", "Não foi possível gravar no BD_Categorias: " + erroGravacao(e, "O BD_Categorias"));
    return false;
  } finally { $("carregando").style.display = "none"; $("carregando").textContent = "Lendo arquivos…"; }
}
// 03/11/2026: o tipo escolhido na coluna Tipo da Apuração vale só para a linha (trocarTipoLinha, no apuracao.js).
// O tipo padrão da categoria continua sendo mudado em "Organizar estrutura" e na janela Categorias.

/* ---------- janela Organizar estrutura ---------- */
let ORG = null;
function abrirOrganizar(){
  if (!S.arqBases.cats) { mensagem("erro", "O BD_Categorias não foi encontrado na pasta Categorias. Conecte a pasta na tela inicial."); return; }
  const o = normalizar(S.obra);
  const cats = (S.bases.cats || []).filter(x => normalizar(x[1]) === o).map(x => ({ c: x[0], tipo: x[3] || "", grupo: x[4] || "", ordem: x[5] }));
  cats.sort((a, b) => (a.ordem == null) - (b.ordem == null) || (a.ordem || 0) - (b.ordem || 0) || (a.grupo || "~").localeCompare(b.grupo || "~", "pt-BR") || (a.tipo || "~").localeCompare(b.tipo || "~", "pt-BR") || a.c.localeCompare(b.c, "pt-BR"));
  ORG = { grupos: [], orig: new Map(cats.map(x => [normalizar(x.c), x])), abertos: new Set() };
  cats.forEach(x => orgPor(x.grupo, x.tipo).cats.push(x.c));
  // grupo sem nome sempre por último
  ORG.grupos.sort((a, b) => (a.nome === "") - (b.nome === ""));
  if (!ORG.grupos.length) ORG.grupos.push({ nome: "", tipos: [] });
  $("orgUsarTipo").checked = false; $("orgMsg").textContent = "";
  desenharOrg();
  $("dlgOrg").showModal();
}
function orgPor(grupo, tipo){
  let g = ORG.grupos.find(x => normalizar(x.nome) === normalizar(grupo));
  if (!g) { g = { nome: grupo, tipos: [] }; ORG.grupos.push(g); }
  let t = g.tipos.find(x => normalizar(x.nome) === normalizar(tipo));
  if (!t) { t = { nome: tipo, cats: [] }; g.tipos.push(t); }
  return t;
}
function desenharOrg(){
  const comGrupo = ORG.grupos.some(g => g.nome);
  $("orgCorpo").innerHTML = ORG.grupos.map((g, gi) =>
    '<div class="org-grupo' + (g.nome ? "" : " org-grupo--sem") + '" data-g="' + gi + '">' +
      '<div class="org-grupo__cab"><span class="org-alca" title="Arrastar">⋮⋮</span>' +
        '<input class="campo org-nome" data-gnome="' + gi + '" value="' + esc(g.nome) + '" placeholder="' + (comGrupo ? "(sem grupo)" : "Nível 1 (opcional): ex. LOTEAMENTO") + '">' +
        '<span class="muted">' + g.tipos.length + " denominação(ões)</span>" +
        '<span class="org-acoes"><button class="org-b" data-gsobe="' + gi + '" title="Subir">▲</button><button class="org-b" data-gdesce="' + gi + '" title="Descer">▼</button>' +
        '<button class="org-b" data-tnovo="' + gi + '" title="Criar uma denominação final neste grupo">+ Denominação</button>' + (ORG.grupos.length > 1 ? '<button class="org-b org-b--x" data-grem="' + gi + '" title="Remover o grupo (as denominações vão para o primeiro grupo)">✕</button>' : "") + "</span></div>" +
      '<div class="org-tipos" data-alvo-g="' + gi + '">' + g.tipos.map((t, ti) => {
        const aberto = ORG.abertos.has(gi + "|" + normalizar(t.nome)), fora = TIPOS_NAO_ENTRAM.has(normalizar(t.nome));
        return '<div class="org-tipo' + (fora ? " fora" : "") + (t.nome ? "" : " sem") + '" draggable="true" data-g="' + gi + '" data-t="' + ti + '">' +
          '<div class="org-tipo__cab"><span class="org-alca">⋮⋮</span><button class="org-abre' + (aberto ? " aberto" : "") + '" data-abre="' + gi + "|" + ti + '"></button>' +
          (t.nome ? '<input class="campo org-nome org-nome--tipo" data-tnome="' + gi + "|" + ti + '" value="' + esc(t.nome) + '">' : '<span class="org-semtipo">(sem denominação)</span>') +
          (fora ? '<span class="tag-fora" title="Não entra na apuração final">não entra</span>' : "") +
          '<span class="muted">' + t.cats.length + " cat.</span>" +
          '<span class="org-acoes"><button class="org-b" data-tsobe="' + gi + "|" + ti + '">▲</button><button class="org-b" data-tdesce="' + gi + "|" + ti + '">▼</button></span></div>' +
          (aberto ? '<ul class="org-cats" data-alvo-t="' + gi + "|" + ti + '">' + t.cats.map((c, ci) => '<li class="org-cat" draggable="true" data-g="' + gi + '" data-t="' + ti + '" data-c="' + ci + '"><span class="org-alca">⋮⋮</span><span class="org-cat__nome" title="' + esc(c) + '">' + esc(c) + '</span><span class="org-acoes"><button class="org-b" data-csobe="' + gi + "|" + ti + "|" + ci + '">▲</button><button class="org-b" data-cdesce="' + gi + "|" + ti + "|" + ci + '">▼</button></span></li>').join("") + "</ul>" : "") +
          "</div>";
      }).join("") + "</div></div>").join("");
  const n = ORG.grupos.reduce((s, g) => s + g.tipos.reduce((a, t) => a + t.cats.length, 0), 0);
  $("orgResumo").textContent = ORG.grupos.length + " grupo(s) · " + ORG.grupos.reduce((s, g) => s + g.tipos.length, 0) + " denominação(ões) · " + n + " categoria(s) final(is)";
}
function orgMudancas(){
  const m = new Map(); let ordem = 0;
  ORG.grupos.forEach(g => g.tipos.forEach(t => t.cats.forEach(c => {
    ordem++;
    const o = ORG.orig.get(normalizar(c)) || {};
    const novo = { GRUPO: g.nome.trim(), TIPO: t.nome.trim(), ORDEM: ordem }, ch = {};
    if ((o.grupo || "") !== novo.GRUPO) ch.GRUPO = novo.GRUPO;
    if ((o.tipo || "") !== novo.TIPO) ch.TIPO = novo.TIPO;
    if (o.ordem !== ordem) ch.ORDEM = ordem;
    if (Object.keys(ch).length) m.set(chaveBD(c, S.obra), ch);
  })));
  return m;
}
async function salvarOrg(){
  const m = orgMudancas();
  if (!m.size) { $("dlgOrg").close(); mensagem("ok", "Nada mudou na estrutura."); return; }
  const tipoMuda = Array.from(m.values()).filter(x => "TIPO" in x).length;
  if (tipoMuda && !confirm(tipoMuda + " categoria(s) mudam de denominação final. Isso vale para todas as linhas delas nesta obra. Continuar?")) return;
  $("orgSalvar").disabled = true;
  const ok = await gravarEstruturaBD(m, "Estrutura do Resumo");
  $("orgSalvar").disabled = false;
  if (ok) { $("dlgOrg").close(); S.resFechados = null; if ($("telaEdicao").dataset.vista === "resumo") desenharResumo(); }
}
// copiar a estrutura do RESUMO da planilha do analista: ordem, grupo (coluna entre a marca e o nome) e, se pedido, o tipo
async function lerEstruturaPlanilha(f){
  const px = await abrirXlsx(await f.arrayBuffer());
  const aba = px.abas.find(a => normalizar(a.nome) === "RESUMO");
  if (!aba) throw new Error(f.name + " não tem a aba RESUMO");
  const L = await px.lerAba(aba);
  let jNome = -1;
  for (let i = 0; i < Math.min(L.length, 15) && jNome < 0; i++) (L[i] || []).forEach((v, j) => { if (jNome < 0 && normalizar(v) === "ATIVIDADES") jNome = j; });
  const out = []; let grupo = "", tipo = "";
  for (let i = 0; i < L.length; i++) {
    const l = L[i] || []; let m = -1;
    for (let j = 0; j < Math.min(l.length, 30); j++) { const v = normalizar(l[j]); if (v === "CATEGORIA" || v === "ATIVIDADE") { m = j; break; } }
    if (m < 0) continue;
    let nome = "";
    if (jNome > m) nome = l[jNome] == null ? "" : String(l[jNome]).trim();
    else for (let j = m + 1; j < Math.min(l.length, m + 6); j++) if (typeof l[j] === "string" && l[j].trim()) { nome = l[j].trim(); break; }
    const meio = jNome > m + 1 && typeof l[m + 1] === "string" ? l[m + 1].trim() : "";
    if (normalizar(l[m]) === "CATEGORIA") { tipo = nome.replace(/\.+$/, "").trim(); grupo = meio; continue; }
    if (nome) out.push({ cat: nome, tipo, grupo, linha: i + 1 });
  }
  if (!out.length) throw new Error("nenhuma linha ATIVIDADE encontrada no RESUMO de " + f.name);
  return out;
}
async function copiarEstruturaPlanilha(f){
  try {
    const est = await lerEstruturaPlanilha(f), usarTipo = $("orgUsarTipo").checked;
    const porNome = new Map(); est.forEach(x => { const k = normalizar(x.cat.replace(/\s+/g, " ")); if (!porNome.has(k)) porNome.set(k, x); });
    const todas = []; ORG.grupos.forEach(g => g.tipos.forEach(t => t.cats.forEach(c => todas.push({ c, g: g.nome, t: t.nome }))));
    const achou = [], nao = [];
    todas.forEach(x => { const e = porNome.get(normalizar(x.c.replace(/\s+/g, " "))); if (e) achou.push(Object.assign(x, { g: e.grupo, t: usarTipo && e.tipo ? e.tipo : x.t, linha: e.linha })); else nao.push(x); });
    achou.sort((a, b) => a.linha - b.linha);
    ORG.grupos = []; ORG.abertos = new Set();
    achou.concat(nao).forEach(x => orgPor(x.g, x.t).cats.push(x.c));
    ORG.grupos.sort((a, b) => (a.nome === "") - (b.nome === ""));
    desenharOrg();
    $("orgMsg").innerHTML = "Copiado de <b>" + esc(f.name) + "</b>: " + achou.length + " de " + todas.length + " categoria(s) encontradas no RESUMO" + (nao.length ? "; " + nao.length + " não estão no RESUMO e ficaram no fim (" + esc(nao.slice(0, 4).map(x => x.c).join(", ")) + (nao.length > 4 ? "…" : "") + ")" : "") + ". Confira e clique em Salvar.";
  } catch (e) { $("orgMsg").textContent = "Não foi possível copiar: " + e.message; }
}
// arrastar e soltar (tipo entre grupos; categoria entre tipos)
let ORG_ARR = null;
function orgSoltar(destino){
  if (!ORG_ARR) return;
  if (ORG_ARR.c != null) {
    const [g, t, c] = [ORG_ARR.g, ORG_ARR.t, ORG_ARR.c], nome = ORG.grupos[g].tipos[t].cats.splice(c, 1)[0];
    const alvoT = ORG.grupos[destino.g].tipos[destino.t];
    let pos = destino.c == null ? alvoT.cats.length : destino.c;
    if (destino.g === g && destino.t === t && destino.c != null && destino.c > c) pos--;
    alvoT.cats.splice(pos, 0, nome);
    ORG.abertos.add(destino.g + "|" + normalizar(alvoT.nome));
  } else {
    const tipo = ORG.grupos[ORG_ARR.g].tipos.splice(ORG_ARR.t, 1)[0], alvoG = ORG.grupos[destino.g];
    let pos = destino.t == null ? alvoG.tipos.length : destino.t;
    if (destino.g === ORG_ARR.g && destino.t != null && destino.t > ORG_ARR.t) pos--;
    const ja = alvoG.tipos.find(x => normalizar(x.nome) === normalizar(tipo.nome));
    if (ja) ja.cats = ja.cats.concat(tipo.cats); else alvoG.tipos.splice(pos, 0, tipo);
  }
  ORG_ARR = null; desenharOrg();
}
const moverEm = (lista, i, d) => { const j = i + d; if (j < 0 || j >= lista.length) return; const x = lista.splice(i, 1)[0]; lista.splice(j, 0, x); };

/* =====================================================================
   COPIAR VALOR (botão direito)
   ===================================================================== */
const numCopia = v => (Math.round(Number(v) * 100) / 100).toFixed(2).replace(".", ",");
async function copiarTexto(t){
  try { await navigator.clipboard.writeText(t); return true; }
  catch (e) {
    const ta = document.createElement("textarea"); ta.value = t; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand("copy"); } catch (x) {} ta.remove(); return ok;
  }
}
function avisoRapido(txt){
  let t = $("toastCopia");
  if (!t) { t = document.createElement("div"); t.id = "toastCopia"; t.className = "toast-copia"; document.body.appendChild(t); }
  t.textContent = txt; t.classList.add("vis"); clearTimeout(t._tm); t._tm = setTimeout(() => t.classList.remove("vis"), 1800);
}
function menuCopiar(x, y, v){
  let m = $("menuCopia");
  if (!m) { m = document.createElement("div"); m.id = "menuCopia"; m.className = "menu-copia"; document.body.appendChild(m); }
  m.innerHTML = '<button data-cp="' + numCopia(v) + '"><b>Copiar valor</b><span>' + numCopia(v) + '</span></button><button data-cp="R$ ' + fmtValor(v) + '">Copiar como texto<span>R$ ' + fmtValor(v) + "</span></button>";
  m.style.left = Math.min(x, window.innerWidth - 230) + "px"; m.style.top = Math.min(y, window.innerHeight - 90) + "px"; m.hidden = false;
}
document.addEventListener("contextmenu", e => {
  const alvo = e.target.closest("#resumo [data-copiar], #resumo td[data-v], #corpo td[data-v]");
  if (!alvo) return;
  e.preventDefault();
  menuCopiar(e.clientX, e.clientY, Number(alvo.dataset.copiar != null ? alvo.dataset.copiar : alvo.dataset.v) || 0);
});
document.addEventListener("click", async e => {
  const m = $("menuCopia"); if (!m || m.hidden) return;
  const b = e.target.closest("#menuCopia button[data-cp]");
  m.hidden = true;
  if (b) { const ok = await copiarTexto(b.dataset.cp); avisoRapido(ok ? "Copiado: " + b.dataset.cp : "Não foi possível copiar"); }
});
document.addEventListener("keydown", e => { if (e.key === "Escape" && $("menuCopia")) $("menuCopia").hidden = true; });
window.addEventListener("scroll", () => { if ($("menuCopia")) $("menuCopia").hidden = true; }, true);

/* ---------- topo: menu "⋯" com as ações menos usadas ---------- */
$("btnMais").onclick = e => { e.stopPropagation(); $("menuMais").hidden = !$("menuMais").hidden; };
$("menuMais").addEventListener("click", e => { if (e.target.closest("button")) $("menuMais").hidden = true; });
document.addEventListener("click", e => { if (!e.target.closest("#boxMais")) $("menuMais").hidden = true; });
$("btnDPMais").onclick = () => abrirDePara();
$("btnPastasMais").onclick = () => {
  if (S.alterado && !confirm("Há mudanças não salvas nesta obra. Trocar as pastas fecha a obra. Continuar sem salvar?")) return;
  irPara("conexao"); statusPastas();
};

/* =====================================================================
   EVENTOS DO RESUMO
   ===================================================================== */
$("btnMeses").onclick = e => { e.stopPropagation(); $("popCats").hidden = true; $("popMeses").hidden = !$("popMeses").hidden; };
$("btnCatsRes").onclick = e => { e.stopPropagation(); $("popMeses").hidden = true; $("popCats").hidden = !$("popCats").hidden; };
$("popCats").addEventListener("click", e => e.stopPropagation());
$("popCats").addEventListener("change", e => {
  const inp = e.target, arv = arvoreResumo(baseResumo().dentro);
  const todas = [].concat.apply([], arv.map(g => g.cats));
  if (inp.dataset.tudo) S.resCats = inp.checked ? null : new Set();
  else {
    if (!S.resCats) S.resCats = new Set(todas);
    const alvo = inp.dataset.tipo != null ? (arv.find(g => g.tipo === inp.dataset.tipo) || { cats: [] }).cats : [inp.dataset.cat];
    alvo.forEach(c => inp.checked ? S.resCats.add(c) : S.resCats.delete(c));
    if (todas.every(c => S.resCats.has(c))) S.resCats = null;
  }
  desenharResumo();
});
$("popMeses").addEventListener("click", e => e.stopPropagation());
$("popMeses").addEventListener("change", e => {
  const inp = e.target; if (!inp.dataset) return;
  const B = baseResumo(), todos = mesesResumo(B.dentro.concat(S.resFora ? B.foraTodos : []));
  if (inp.dataset.tudo) S.resMeses = inp.checked ? null : new Set();
  else {
    if (!S.resMeses) S.resMeses = new Set(todos);
    inp.checked ? S.resMeses.add(inp.value) : S.resMeses.delete(inp.value);
    if (todos.every(m => S.resMeses.has(m))) S.resMeses = null;
  }
  S.resAnosFechados = null;
  desenharResumo();
});
$("resGrupos").addEventListener("click", e => { const b = e.target.closest("button[data-grupo]"); if (!b) return; S.resGrupo = b.dataset.grupo === "todos" ? null : b.dataset.grupo; S.resFechados = null; desenharResumo(); });
$("resTopoBtn").onclick = () => { const rec = $("resTopo").classList.contains("recolhido"); TOPO_MANUAL = rec ? "aberto" : "recolhido"; TOPO_AUTO = false; gravarPref(CHAVE_TOPO, TOPO_MANUAL); aplicarTopoRes(); };
$("resTopoResumo").onclick = () => $("resTopoBtn").click();
// recolhe sozinho ao rolar a tabela (modo automático) e reabre ao voltar ao topo
(() => { const w = document.querySelector(".tabela-wrap--resumo"); if (!w) return; w.addEventListener("scroll", () => { if (TOPO_MANUAL !== "auto") return; const novo = TOPO_AUTO ? w.scrollTop > 0 : w.scrollTop > 80; if (novo !== TOPO_AUTO) { TOPO_AUTO = novo; aplicarTopoRes(); } }, { passive: true }); })();
$("resFontes").addEventListener("click", e => { const b = e.target.closest("button[data-fonte]"); if (!b) return; S.resFonte = b.dataset.fonte; S.resFechados = null; desenharResumo(); });
$("btnProvRes").onclick = () => { S.resProv = !S.resProv; desenharResumo(); };
$("btnForaRes").onclick = () => { S.resFora = !S.resFora; desenharResumo(); };
$("resVisao").onclick = e => { const b = e.target.closest("button[data-visao]"); if (!b) return; S.resVisao = b.dataset.visao; gravarPref(CHAVE_VISAO, S.resVisao); desenharResumo(); };
$("resPainelModo").onclick = e => { const b = e.target.closest("button[data-painel]"); if (!b) return; S.resPainel = b.dataset.painel; gravarPref(CHAVE_PAINEL, S.resPainel); desenharResumo(); };
$("resCab").addEventListener("click", e => {
  const a = e.target.closest("button[data-ano]");
  if (a) { const k = a.dataset.ano; S.resAnosFechados.has(k) ? S.resAnosFechados.delete(k) : S.resAnosFechados.add(k); desenharResumo(); return; }
  const n = e.target.closest("button[data-nivel]");
  if (n) {
    const B = baseResumo(), dentro = dentroResumo(B), comGrupo = RESUMO_COM_GRUPO && dentro.some(x => x.grupo);
    S.resFechados = fechadosDoNivel(montarArvore(dentro, comGrupo, m => m ? periodoDe(m) : null), comGrupo, +n.dataset.nivel);
    desenharResumo();
  }
});
$("resCorpo").addEventListener("click", e => {
  const td = e.target.closest("td[data-res]"); if (td) { irDoResumo(td); return; }
  const f = e.target.closest("tr[data-nofora]");
  if (f) { const k = f.dataset.nofora; S.resFechadosFora.has(k) ? S.resFechadosFora.delete(k) : S.resFechadosFora.add(k); desenharResumo(); return; }
  const tr = e.target.closest("tr[data-no]"); if (!tr) return;
  const k = tr.dataset.no; S.resFechados.has(k) ? S.resFechados.delete(k) : S.resFechados.add(k);
  desenharResumo();
});
$("resRod").addEventListener("click", e => { const td = e.target.closest("td[data-res]"); if (td) irDoResumo(td); });
$("resPainel").addEventListener("change", e => {
  if (e.target.id === "insRef") { S.resRef = e.target.value; desenharResumo(); }
});
$("resPainel").addEventListener("input", e => {
  if (e.target.id !== "insNota" || !PAINEL) return;
  if (!S.notas) S.notas = {};
  S.notas[PAINEL.ref] = e.target.value; marcarAlterado();
});
$("resPainel").addEventListener("click", e => {
  if (e.target.closest("select, textarea")) return;
  if (!PAINEL) return;
  const ac = e.target.closest("[data-acao]");
  if (ac && ac.dataset.acao === "fora") { S.resFora = !S.resFora; desenharResumo(); return; }
  if (ac && ac.dataset.acao === "dobro") { focarLinhas(PAINEL.dobro || [], "Confira: pode estar em dobro", ""); return; }
  if (ac && ac.dataset.acao === "pend") { S.resPainel = "ampliado"; gravarPref(CHAVE_PAINEL, "ampliado"); desenharResumo(); const q = document.querySelector(".ins-card [data-q]"); if (q) q.scrollIntoView({ block: "center", behavior: "smooth" }); return; }
  const q = e.target.closest("[data-q]");
  // teste 04/12 (item 3): abre exatamente as linhas contadas (mesma regra de pendência, obra toda)
  if (q) { const x = PAINEL.Q.find(y => y.k === q.dataset.q); focarLinhas(x.xs.map(y => y.id), x.rot, ""); return; }
  const l = e.target.closest("[data-lista]");
  if (l) { const rot = { neg: "Estornos e negativos", alt: "Alterados no SAP", novos: "Novos", maiores: "Maiores lançamentos", dobro: "Confira: pode estar em dobro" }[l.dataset.lista]; focarLinhas(PAINEL.listas[l.dataset.lista], rot + " · " + PAINEL.ref, ""); return; }
  const um = e.target.closest("[data-um]");
  if (um) { focarLinhas([um.dataset.um], "Lançamento de " + PAINEL.ref, ""); return; }
  const tm = e.target.closest("[data-tipo-mes]");
  if (tm) { focarLinhas(PAINEL.doMes(PAINEL.ref).filter(x => x.tipo === tm.dataset.tipoMes).map(x => x.id), tm.dataset.tipoMes + " · " + PAINEL.ref, ""); return; }
  const tp = e.target.closest("[data-tipo-per]");
  if (tp) { const B = baseResumo(), set = new Set(S.resMeses || mesesResumo(B.dentro)); focarLinhas(B.dentro.filter(x => x.tipo === tp.dataset.tipoPer && set.has(x.mes)).map(x => x.id), tp.dataset.tipoPer + " · meses da tela", ""); }
});
// Organizar estrutura
$("btnOrganizar").onclick = abrirOrganizar;
$("orgCancelar").onclick = () => $("dlgOrg").close();
$("orgSalvar").onclick = salvarOrg;
$("orgGrupoNovo").onclick = () => { const n = (prompt("Nome do novo grupo (nível 1), ex.: LOTEAMENTO, CONTRAPARTIDA:") || "").trim().toUpperCase(); if (!n) return; if (ORG.grupos.some(g => normalizar(g.nome) === normalizar(n))) { alert("Esse grupo já existe."); return; } ORG.grupos.splice(ORG.grupos.findIndex(g => !g.nome) < 0 ? ORG.grupos.length : ORG.grupos.findIndex(g => !g.nome), 0, { nome: n, tipos: [] }); desenharOrg(); };
$("orgPlanilha").onclick = () => $("orgArq").click();
$("orgArq").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) copiarEstruturaPlanilha(f); };
$("orgAbrirTudo").onclick = () => { const todos = []; ORG.grupos.forEach((g, gi) => g.tipos.forEach(t => todos.push(gi + "|" + normalizar(t.nome)))); const abrir = todos.some(k => !ORG.abertos.has(k)); ORG.abertos = new Set(abrir ? todos : []); desenharOrg(); };
$("orgCorpo").addEventListener("change", e => {
  const gn = e.target.dataset.gnome, tn = e.target.dataset.tnome;
  if (gn != null) { ORG.grupos[+gn].nome = e.target.value.trim().toUpperCase(); desenharOrg(); }
  if (tn != null) { const [g, t] = tn.split("|").map(Number), v = e.target.value.trim().toUpperCase(); if (v) ORG.grupos[g].tipos[t].nome = v; desenharOrg(); }
});
$("orgCorpo").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  const d = b.dataset, num = s => s.split("|").map(Number);
  if (d.abre != null) { const [g, t] = num(d.abre), k = g + "|" + normalizar(ORG.grupos[g].tipos[t].nome); ORG.abertos.has(k) ? ORG.abertos.delete(k) : ORG.abertos.add(k); }
  else if (d.gsobe != null) moverEm(ORG.grupos, +d.gsobe, -1);
  else if (d.gdesce != null) moverEm(ORG.grupos, +d.gdesce, 1);
  else if (d.grem != null) { const g = ORG.grupos.splice(+d.grem, 1)[0]; g.tipos.forEach(t => { const ja = ORG.grupos[0].tipos.find(x => normalizar(x.nome) === normalizar(t.nome)); if (ja) ja.cats = ja.cats.concat(t.cats); else ORG.grupos[0].tipos.push(t); }); }
  else if (d.tnovo != null) { const n = (prompt("Nome da nova denominação final:") || "").trim().toUpperCase(); if (!n) return; ORG.grupos[+d.tnovo].tipos.push({ nome: n, cats: [] }); }
  else if (d.tsobe != null) { const [g, t] = num(d.tsobe); moverEm(ORG.grupos[g].tipos, t, -1); }
  else if (d.tdesce != null) { const [g, t] = num(d.tdesce); moverEm(ORG.grupos[g].tipos, t, 1); }
  else if (d.csobe != null) { const [g, t, c] = num(d.csobe); moverEm(ORG.grupos[g].tipos[t].cats, c, -1); }
  else if (d.cdesce != null) { const [g, t, c] = num(d.cdesce); moverEm(ORG.grupos[g].tipos[t].cats, c, 1); }
  else return;
  desenharOrg();
});
$("orgCorpo").addEventListener("dragstart", e => {
  const c = e.target.closest(".org-cat"), t = e.target.closest(".org-tipo");
  if (c) ORG_ARR = { g: +c.dataset.g, t: +c.dataset.t, c: +c.dataset.c };
  else if (t) ORG_ARR = { g: +t.dataset.g, t: +t.dataset.t, c: null };
  else return;
  e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", "org"); } catch (x) {}
  (c || t).classList.add("arrastando");
});
$("orgCorpo").addEventListener("dragend", () => { document.querySelectorAll("#orgCorpo .arrastando, #orgCorpo .alvo").forEach(x => x.classList.remove("arrastando", "alvo")); });
$("orgCorpo").addEventListener("dragover", e => {
  if (!ORG_ARR) return;
  const alvo = ORG_ARR.c != null ? e.target.closest(".org-cat, .org-tipo") : e.target.closest(".org-tipo, .org-tipos");
  if (!alvo) return;
  e.preventDefault();
  document.querySelectorAll("#orgCorpo .alvo").forEach(x => x.classList.remove("alvo")); alvo.classList.add("alvo");
});
$("orgCorpo").addEventListener("drop", e => {
  if (!ORG_ARR) return;
  e.preventDefault();
  if (ORG_ARR.c != null) {
    const c = e.target.closest(".org-cat"), t = e.target.closest(".org-tipo");
    if (c) orgSoltar({ g: +c.dataset.g, t: +c.dataset.t, c: +c.dataset.c });
    else if (t) orgSoltar({ g: +t.dataset.g, t: +t.dataset.t, c: null });
  } else {
    const t = e.target.closest(".org-tipo"), area = e.target.closest(".org-tipos");
    if (t) orgSoltar({ g: +t.dataset.g, t: +t.dataset.t });
    else if (area) orgSoltar({ g: +area.dataset.alvoG, t: null });
  }
});
