/* =====================================================================
   GERENCIAL — página da ferramenta (não altera a página de Apuração)
   Dados de cada obra: Gerencial_OBRA.json na pasta Gerenciais.
   ===================================================================== */
const MESES_ABR = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
const MESES_EXT = ["JANEIRO","FEVEREIRO","MARCO","ABRIL","MAIO","JUNHO","JULHO","AGOSTO","SETEMBRO","OUTUBRO","NOVEMBRO","DEZEMBRO"];
const TOL = 0.01;
const fmtV = n => (Number(n) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtQ = n => n == null || n === "" ? "" : (Number(n) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 3 });
const rotMes = k => { const [a, m] = k.split("-"); return MESES_ABR[+m - 1] + "/" + a.slice(2); };
const chaveData = d => d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0");
function chaveDeTexto(t){
  if (t instanceof Date) return chaveData(t);
  if (typeof t === "number" && t > 30000 && t < 80000) return chaveData(new Date(Math.round((t - 25569) * 86400000)));
  const s = String(t || "").trim();
  let m = s.match(/^([A-Za-zçÇ]{3})\/(\d{2,4})$/);
  if (m) { const i = MESES_ABR.map(x => x.toUpperCase()).indexOf(normalizar(m[1]).slice(0, 3)); if (i >= 0) return (m[2].length === 2 ? "20" + m[2] : m[2]) + "-" + String(i + 1).padStart(2, "0"); }
  m = s.match(/^(\d{4})-(\d{2})/); if (m) return m[1] + "-" + m[2];
  m = s.match(/^(\d{1,2})\/(\d{4})$/); if (m) return m[2] + "-" + m[1].padStart(2, "0");
  return "";
}
function mensagem(tipo, texto){
  const d = document.createElement("div");
  d.className = "m-" + tipo; d.textContent = texto; d.title = "Clique para fechar";
  d.onclick = () => d.remove();
  $("msgs").appendChild(d);
  setTimeout(() => d.remove(), tipo === "ok" ? 8000 : 25000);
}
function carregando(sim, txt){ $("carregando").hidden = !sim; if (txt) $("carregando").textContent = txt; }
function irPara(t){ document.body.className = "tela-" + t; window.scrollTo(0, 0); }

/* ---------------- estado ---------------- */
const S = { dados: null, sujo: false, mes: "", abertos: new Set(), filtro: "todos", busca: "", depara: null, arqDepara: "" };

/* =====================================================================
   PASTAS (mesmo banco do navegador usado pela Apuração)
   ===================================================================== */
const PASTAS = { bases: null, apuracoes: null, gerenciais: null };
const MODO = { bases: "read", apuracoes: "read", gerenciais: "readwrite" };
const SUF = { bases: "PB", apuracoes: "PA", gerenciais: "PG" };
const ESTADO = { bases: "", apuracoes: "", gerenciais: "" };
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
async function verificarPastas(pedir){
  for (const q of Object.keys(PASTAS)) {
    if (!PASTAS[q]) { ESTADO[q] = ""; continue; }
    ESTADO[q] = (await permissao(PASTAS[q], MODO[q], pedir)) === "granted" ? "ok" : "pedir";
  }
}
function statusPastas(){
  for (const q of Object.keys(PASTAS)) {
    const s = SUF[q], h = PASTAS[q];
    $("pt" + s).className = "pasta" + (ESTADO[q] === "ok" ? " ok" : "");
    $("st" + s).textContent = !temPasta ? "este navegador não permite conectar pastas (use o Edge atualizado)" : !h ? "não conectada" : ESTADO[q] === "ok" ? "✓ conectada: " + h.name : h.name + " · clique em Liberar acesso";
    $("btn" + s).textContent = h ? "Trocar" : "Conectar";
    $("btnLib" + s).hidden = ESTADO[q] !== "pedir";
  }
  $("btnContinuar").disabled = ESTADO.gerenciais !== "ok";
}
async function conectarPasta(q){
  try {
    const h = await window.showDirectoryPicker({ id: q, mode: MODO[q] === "readwrite" ? "readwrite" : "read" });
    PASTAS[q] = h; await dbPut(q, h); ESTADO[q] = "ok";
    if (q === "bases") { await lerDePara(); await lerEtiquetas(); }
  } catch (e) { if (e.name !== "AbortError") mensagem("erro", "Não foi possível conectar a pasta: " + e.message); }
  statusPastas();
}
async function liberarPasta(q){
  ESTADO[q] = (await permissao(PASTAS[q], MODO[q], true)) === "granted" ? "ok" : "pedir";
  if (q === "bases" && ESTADO.bases === "ok") { await lerDePara(); await lerEtiquetas(); }
  statusPastas();
}
// Abrir na hora (24/11/2026): o Excel (De-Para, Etiquetas) só é aberto de novo se mudou (cache do navegador)
const lerXlsxComCache = (chave, arquivo, ler) => window.UC && UC.lerComCache ? UC.lerComCache(chave, arquivo, ler) : ler(arquivo);
// etiquetas (coluna OBRA / OUTROS): Etiquetas.xlsx da pasta Categorias diz quais entram no Gerencial
const ETIQ_PADRAO = { "OBRA": true, "OUTROS": false };
async function lerEtiquetas(){
  S.etiquetas = Object.assign({}, ETIQ_PADRAO); S.arqEtiq = "";
  if (!PASTAS.bases || ESTADO.bases !== "ok") return;
  try {
    for await (const ent of PASTAS.bases.values()) {
      if (ent.kind !== "file" || !/^etiquetas.*\.xlsx$/i.test(ent.name)) continue;
      const achado = await lerXlsxComCache("gerencial:etiquetas:" + ent.name, await ent.getFile(), async arq => {
        const pasta = await abrirXlsx(await arq.arrayBuffer());
        for (const aba of pasta.abas) {
          const L = await pasta.lerAba(aba);
          for (let i = 0; i < Math.min(L.length, 20); i++) {
            const n = Array.from(L[i] || [], normalizar), jE = n.indexOf("ETIQUETA"), jG = n.findIndex(x => /GERENCIAL/.test(x));
            if (jE < 0) continue;
            const m = { "OBRA": true };
            for (let k = i + 1; k < L.length; k++) { const l = L[k]; if (!l || !l[jE]) continue; const e = normalizar(l[jE]); if (e !== "OBRA") m[e] = jG >= 0 && /^(SIM|S|X|1|TRUE|VERDADEIRO)$/.test(normalizar(l[jG])); }
            return m;
          }
        }
        return null;
      });
      if (achado) { S.etiquetas = achado; S.arqEtiq = ent.name; return; }
    }
  } catch (e) { mensagem("aviso", "Não foi possível ler o arquivo de etiquetas: " + e.message + ". Vale OBRA entra / OUTROS não entra."); }
}
// "" ou OBRA entram; as demais conforme o Etiquetas.xlsx; etiqueta desconhecida não entra (é avisada)
function etiquetaEntra(v){
  let e = normalizar(v); if (!e) return { entra: true, nome: "OBRA" };
  if (e === "OUTRO") e = "OUTROS";
  const m = S.etiquetas || ETIQ_PADRAO;
  return e in m ? { entra: m[e], nome: e } : { entra: false, nome: e, desconhecida: true };
}
async function lerDePara(){
  S.depara = null;
  if (!PASTAS.bases || ESTADO.bases !== "ok") return;
  try {
    for await (const ent of PASTAS.bases.values()) {
      if (ent.kind !== "file" || !/^de_?para.*\.xlsx$/i.test(ent.name.replace(/\s+/g, "_")) || /^~\$/.test(ent.name)) continue;
      const achado = await lerXlsxComCache("gerencial:depara:" + ent.name, await ent.getFile(), async arq => {
        const pasta = await abrirXlsx(await arq.arrayBuffer());
        for (const aba of pasta.abas) {
          const linhas = await pasta.lerAba(aba);
          for (let i = 0; i < Math.min(linhas.length, 20); i++) {
            const n = Array.from(linhas[i] || [], normalizar);
            const cb = n.indexOf("CONEXAO BI"), cg = n.indexOf("CONEXAO GCP");
            if (cb < 0 || cg < 0) continue;
            const mapa = {};
            for (let j = i + 1; j < linhas.length; j++) { const l = linhas[j]; if (!l || !l[cg] || !l[cb]) continue; mapa[normalizar(l[cg])] = String(l[cb]).trim(); }
            return mapa;
          }
        }
        return null;
      });
      if (achado) { S.depara = achado; S.arqDepara = ent.name; return; }
    }
  } catch (e) { mensagem("aviso", "Não foi possível ler o De-Para: " + e.message); }
}

/* =====================================================================
   MODELO E CÁLCULOS (iguais às fórmulas do Excel)
   ===================================================================== */
const nos = () => S.dados.nos;
const porId = () => { const m = {}; for (const n of nos()) m[n.id] = n; return m; };
const ehItem = n => n.tipo === "item";
const num = v => typeof v === "number" && isFinite(v) ? v : 0;
// grupo = bloco logo abaixo da obra (CUSTO INDIRETO, CONTRAPARTIDA, LOTEAMENTO…)
function grupoDe(n, P){ P = P || porId(); let x = n, g = null; while (x && x.pai != null) { const pai = P[x.pai]; if (!pai) break; if (pai.pai == null) { g = x; break; } x = pai; } return g && g.id !== n.id ? g.nome : ""; }
// rótulo de cada linha = nome; se o nome se repete, acrescenta o bloco, depois o fornecedor, depois a linha do Excel
function rotulosItens(){
  const P = porId(), itens = nos().filter(ehItem), out = {};
  const grupos = {}; itens.forEach(n => { const k = normalizar(n.nome); (grupos[k] = grupos[k] || []).push(n); });
  for (const lista of Object.values(grupos)) {
    if (lista.length === 1) { out[lista[0].id] = lista[0].nome.trim(); continue; }
    const r1 = lista.map(n => [n, n.nome.trim() + (grupoDe(n, P) ? " · " + grupoDe(n, P).trim() : "")]);
    const conta = a => { const c = {}; a.forEach(([, r]) => c[normalizar(r)] = (c[normalizar(r)] || 0) + 1); return c; };
    let c = conta(r1);
    const r2 = r1.map(([n, r]) => [n, c[normalizar(r)] > 1 && n.forn ? r + " · " + n.forn.trim() : r]);
    c = conta(r2);
    r2.forEach(([n, r]) => out[n.id] = c[normalizar(r)] > 1 ? r + " · linha " + (n.linhaExcel || n.id) : r);
  }
  return out;
}
function mesesFuturos(){ return S.dados.meses.filter(k => k > S.dados.ref); }
function calcItem(n){
  const ref = S.dados.ref;
  let rq = 0, rv = 0;
  for (const k in (n.mes || {})) if (k <= ref) { rq += num(n.mes[k].q); rv += num(n.mes[k].v); }
  const pv = n.prevPT != null ? n.prevPT : num(n.prevQ) * num(n.prevCU);
  const sq = num(n.prevQ) - rq, sv = sq * num(n.prevCU);
  let fv = 0;
  for (const k in (n.fc || {})) if (k > ref) fv += valorFc(n, k, sq, sv).v;
  const falta = Math.abs(sv - fv) > TOL && Math.abs(sv) > TOL ? sv - fv : 0;
  return { pv, rq, rv, sq, sv, fv, falta };
}
function valorFc(n, k, sq, sv){
  const f = n.fc && n.fc[k]; if (!f) return { q: 0, v: 0 };
  if (f.fr != null) return { q: sq * f.fr, v: sv * f.fr };
  return { q: num(f.q), v: num(f.v) };
}
function valorMes(n, k){
  if (k <= S.dados.ref) { const m = n.mes && n.mes[k]; return m ? { q: m.q, v: num(m.v), real: true } : null; }
  const c = calcItem(n);
  if (!n.fc || !n.fc[k]) return null;
  const x = valorFc(n, k, c.sq, c.sv); return { q: x.q, v: x.v, real: false };
}
function totaisBloco(){
  const tot = {}, filhos = {};
  for (const n of nos()) { (filhos[n.pai] = filhos[n.pai] || []).push(n); }
  const k = S.mes;
  function soma(n){
    if (ehItem(n)) { const c = calcItem(n); const vm = valorMes(n, k); return tot[n.id] = { pv: c.pv, rv: c.rv, sv: c.sv, mv: vm ? vm.v : 0 }; }
    const t = { pv: 0, rv: 0, sv: 0, mv: 0 };
    for (const f of (filhos[n.id] || [])) { const x = soma(f); t.pv += x.pv; t.rv += x.rv; t.sv += x.sv; t.mv += x.mv; }
    return tot[n.id] = t;
  }
  for (const n of nos()) if (n.pai == null) soma(n);
  return { tot, filhos };
}
// mês lançado e ainda não finalizado: todo item com valor no mês precisa de quantidade (pode ser 0)
const mesAberto = k => !!(S.dados.apuracoes && S.dados.apuracoes[k] && S.dados.apuracoes[k].status === "aberto");
function semQuant(k){ return nos().filter(ehItem).filter(n => n.mes && n.mes[k] && Math.abs(num(n.mes[k].v)) > TOL && (n.mes[k].q == null || n.mes[k].q === "")); }
async function finalizarMes(){
  const k = S.mes; if (!mesAberto(k)) return;
  const falta = semQuant(k);
  if (falta.length) { S.filtro = "semq"; desenhar(); mensagem("aviso", rotMes(k) + " ainda não pode ser finalizado: " + falta.length + " linha(s) com valor e sem quantidade (filtro aplicado). Digite a quantidade (0 também vale) ou salve como está e volte depois."); return; }
  S.dados.apuracoes[k].status = "final"; S.dados.apuracoes[k].finalizado = new Date().toLocaleString("pt-BR");
  S.dados.log.push({ data: new Date().toLocaleString("pt-BR"), acao: "Apuração de " + rotMes(k) + " finalizada" });
  await salvar(); desenhar();
  mensagem("ok", rotMes(k) + " finalizado.");
}
function marcarSujo(){ S.sujo = true; $("faixaNaoSalvo").hidden = false; }

/* =====================================================================
   IMPORTAR GERENCIAL (EXCEL)
   ===================================================================== */
let IMP = null;
function abrirImportar(){
  IMP = null; $("arqImp").value = ""; $("impConferir").hidden = true; $("impEscolher").hidden = false;
  $("impGravar").disabled = true; passos("ip", 1); $("dlgImp").showModal();
}
function passos(pref, n){ for (let i = 1; i <= 3; i++) $(pref + i).className = "passo" + (i < n ? " feito" : i === n ? " atual" : ""); }
async function lerGerencialExcel(arquivo){
  const pasta = await abrirXlsx(await arquivo.arrayBuffer());
  const aba = pasta.abas.find(a => normalizar(a.nome) === "GERENCIAL");
  if (!aba) throw new Error("a aba GERENCIAL não foi encontrada neste arquivo.");
  const L = await pasta.lerAba(aba, true);
  const V = (r, c) => (L[r] && L[r][c]) ? L[r][c].v : null;
  const F = (r, c) => (L[r] && L[r][c]) ? L[r][c].f : "";
  // cabeçalho: linha com OBRA e P. TOTAL
  let hr = -1;
  for (let i = 0; i < Math.min(L.length, 20); i++) {
    const n = Array.from(L[i] || [], x => normalizar(x && x.v));
    if (n.indexOf("OBRA") >= 0 && n.indexOf("P. TOTAL") >= 0) { hr = i; break; }
  }
  if (hr < 1) throw new Error("o cabeçalho (OBRA, QUANT., C. UNIT., P. TOTAL) não foi encontrado na aba GERENCIAL.");
  const H = Array.from(L[hr] || [], x => normalizar(x && x.v)), G = Array.from(L[hr - 1] || [], x => x ? x.v : null);
  const cObra = H.indexOf("OBRA"), cForn = H.findIndex(h => h.startsWith("FORN")), cUnd = H.findIndex(h => h === "UND" || h === "UNID" || h === "UNIDADE");
  const grupo = nome => G.findIndex((g, i) => normalizar(g).startsWith(nome) && H[i] && H[i].startsWith("QUANT"));
  const cPrev = grupo("PREVISTO"), cReal = grupo("REALIZADO"), cSaldo = G.findIndex((g, i) => normalizar(g) === "SALDO" && H[i] && H[i].startsWith("QUANT"));
  if (cObra < 0 || cPrev < 0 || cReal < 0 || cSaldo < 0) throw new Error("as colunas OBRA / PREVISTO / REALIZADO ACUM / SALDO não foram reconhecidas.");
  const meses = [];
  G.forEach((g, i) => {
    const k = (g instanceof Date || (typeof g === "number" && g > 30000 && g < 80000)) ? chaveDeTexto(g) : "";
    if (k && H[i] && H[i].startsWith("QUANT") && H[i + 2] === "P. TOTAL") meses.push({ k, c: i });
  });
  if (!meses.length) throw new Error("as colunas dos meses (datas acima de QUANT. | C. UNIT. | P. TOTAL) não foram encontradas.");
  let ref = "";
  const opr = pasta.abas.find(a => normalizar(a.nome).startsWith("OPR"));
  let nomeOPR = "";
  if (opr) { const lo = await pasta.lerAba(opr); ref = chaveDeTexto(lo[0] && lo[0][0]); nomeOPR = lo[1] && lo[1][1] ? String(lo[1][1]) : ""; }
  // blocos (SUBTOTAL) e itens
  const brutos = [];
  for (let r = hr + 1; r < L.length; r++) {
    const nome = V(r, cObra);
    const f = F(r, cPrev + 2);
    const m = /SUBTOTAL\(\s*(?:9|109)\s*,\s*\$?[A-Z]+\$?(\d+)\s*:\s*\$?[A-Z]+\$?(\d+)/i.exec(f || "");
    const semNome = nome == null || String(nome).trim() === "";
    // linha sem nome na coluna OBRA, mas com valores: entra como item (não pode sumir do total)
    const temValor = [cPrev, cPrev + 2, cReal + 2, cSaldo + 2].some(c => typeof V(r, c) === "number" && V(r, c) !== 0);
    if (semNome && (m || !temValor)) continue;
    brutos.push({ r: r + 1, nome: semNome ? "(SEM NOME NA COLUNA OBRA · LINHA " + (r + 1) + " DO EXCEL)" : String(nome).trim(), semNome, bloco: !!m, ini: m ? +m[1] : 0, fim: m ? +m[2] : 0 });
  }
  const blocos = brutos.filter(b => b.bloco);
  const paiDe = b => {
    let melhor = null;
    for (const x of blocos) {
      if (x === b) continue;
      const contem = x.ini <= b.r && b.r <= x.fim && (!b.bloco || (b.ini >= x.ini && b.fim <= x.fim));
      if (contem && (!melhor || (x.fim - x.ini) < (melhor.fim - melhor.ini))) melhor = x;
    }
    return melhor;
  };
  const raiz = blocos.length ? blocos.reduce((a, b) => (b.fim - b.ini) > (a.fim - a.ini) ? b : a) : null;
  const lista = [], conf = { itens: [] };
  for (const b of brutos) {
    const p = paiDe(b);
    const no = { id: "L" + b.r, linhaExcel: b.r, tipo: b.bloco ? "bloco" : "item", pai: p ? "L" + p.r : (b === raiz ? null : (raiz ? "L" + raiz.r : null)), nome: b.nome };
    if (b === raiz) no.pai = null;
    if (!b.bloco) {
      const r = b.r - 1;
      no.forn = cForn >= 0 && V(r, cForn) != null ? String(V(r, cForn)).trim() : "";
      no.und = cUnd >= 0 && V(r, cUnd) != null ? String(V(r, cUnd)).trim() : "";
      let q = V(r, cPrev), cu = V(r, cPrev + 1); const pt = V(r, cPrev + 2);
      if (typeof q !== "number" && typeof cu !== "number" && typeof pt === "number") { q = 1; cu = pt; }
      no.prevQ = num(q); no.prevCU = num(cu);
      // o Previsto (P. TOTAL) é guardado como está no Excel, mesmo quando não é Quant. × C. Unit.
      if (typeof pt === "number" && Math.abs(pt - no.prevQ * no.prevCU) > TOL) no.prevPT = pt;
      if (b.semNome) no.semNome = true;
      const exc = { pv: num(pt), rv: num(V(r, cReal + 2)), sv: num(V(r, cSaldo + 2)) };
      no.mes = {}; no.fc = {};
      for (const { k, c } of meses) {
        const mq = V(r, c), mv = V(r, c + 2);
        const temQ = typeof mq === "number", temV = typeof mv === "number";
        if (!temQ && !temV) continue;
        if (ref && k > ref) {
          if (!temV || Math.abs(mv) < 1e-9) continue;
          if (F(r, c + 2) && Math.abs(exc.sv) > TOL) no.fc[k] = { fr: mv / exc.sv };
          else no.fc[k] = { q: temQ ? mq : null, v: mv };
        } else if ((temQ && mq !== 0) || (temV && mv !== 0)) no.mes[k] = { q: temQ ? mq : null, v: temV ? mv : 0, src: "excel" };
      }
      no._exc = exc;
    }
    lista.push(no);
  }
  const dados = { versao: 1, obra: "", arquivoOrigem: arquivo.name, importadoEm: new Date().toLocaleString("pt-BR"), ref: ref || meses[meses.length - 1].k, meses: meses.map(m => m.k), nos: lista, vinculos: {}, apuracoes: {}, log: [] };
  // conferência
  S.dadosTmp = dados;
  const salvo = S.dados; S.dados = dados;
  const somas = { pv: 0, rv: 0, sv: 0 };
  for (const n of lista.filter(ehItem)) {
    const c = calcItem(n); somas.pv += c.pv; somas.rv += c.rv; somas.sv += c.sv;
    const difs = [];
    if (Math.abs(c.pv - n._exc.pv) > TOL) difs.push("previsto");
    if (Math.abs(c.rv - n._exc.rv) > TOL) difs.push("realizado");
    if (Math.abs(c.sv - n._exc.sv) > TOL) difs.push("saldo");
    if (difs.length) conf.itens.push({ n, c, difs });
  }
  conf.prevDigitado = lista.filter(n => n.prevPT != null);
  conf.semNome = lista.filter(n => n.semNome);
  S.dados = salvo;
  const rr = raiz ? raiz.r - 1 : -1;
  conf.total = raiz ? { pv: num(V(rr, cPrev + 2)), rv: num(V(rr, cReal + 2)), sv: num(V(rr, cSaldo + 2)) } : null;
  conf.somas = somas;
  conf.colunas = { forn: cForn, obra: cObra, und: cUnd, prev: cPrev, real: cReal, saldo: cSaldo, mes1: meses[0].c };
  conf.nomeSugerido = raiz ? raiz.nome : nomeOPR;
  conf.nomeOPR = nomeOPR;
  return { dados, conf };
}
async function escolherArquivoImp(){
  const arq = $("arqImp").files[0]; if (!arq) return;
  carregando(true, "Lendo o Gerencial…");
  try {
    IMP = await lerGerencialExcel(arq);
    desenharConferenciaImp(); passos("ip", 2);
  } catch (e) { mensagem("erro", "Não foi possível ler: " + e.message); }
  carregando(false);
}
function opcoesObra(sugestao){
  const nomes = S.depara ? Array.from(new Set(Object.values(S.depara))).sort() : [];
  const alvo = normalizar(sugestao);
  let sel = nomes.find(n => normalizar(n) === alvo) || nomes.find(n => alvo && (normalizar(n).includes(alvo) || alvo.includes(normalizar(n)))) || "";
  return { nomes, sel: sel || String(sugestao || "").toUpperCase() };
}
function desenharConferenciaImp(){
  const { dados, conf } = IMP;
  const itens = dados.nos.filter(ehItem), blocos = dados.nos.filter(n => n.tipo === "bloco");
  const L = i => i >= 0 ? indiceParaColuna(i) : "—";
  const ob = opcoesObra(S.dados ? S.dados.obra : conf.nomeSugerido);
  const lin = (rot, a, b) => { const ok = Math.abs(a - b) <= TOL; return `<tr><td>${rot}</td><td class="n">R$ ${fmtV(a)}</td><td class="n">R$ ${fmtV(b)}</td><td class="${ok ? "ok" : "w"}">${ok ? "✓" : "⚠ diferença de R$ " + fmtV(a - b)}</td></tr>`; };
  const real = dados.meses.filter(k => k <= dados.ref && itens.some(n => n.mes[k]));
  $("impConferir").innerHTML = `
    <p><b>Arquivo:</b> ${esc(dados.arquivoOrigem)} · aba <b>GERENCIAL</b> · mês de referência (OPR!A1): <b>${rotMes(dados.ref)}</b></p>
    <label class="linha-form">Obra: ${ob.nomes.length ? `<select id="impObra">${ob.nomes.map(n => `<option${n === ob.sel ? " selected" : ""}>${esc(n)}</option>`).join("")}</select>` : `<input id="impObra" value="${esc(ob.sel)}">`}
      <span class="muted">${ob.nomes.length ? "lista do De-Para (Conexão BI)" : "De-Para não conectado: confira o nome"}</span></label>
    <div class="grid4"><div class="kp"><small>Itens</small><b>${itens.length}</b></div><div class="kp"><small>Blocos (hierarquia)</small><b>${blocos.length - 1}</b></div><div class="kp"><small>Meses</small><b>${dados.meses.length}</b><small>${rotMes(dados.meses[0])} a ${rotMes(dados.meses[dados.meses.length - 1])}</small></div><div class="kp"><small>Meses com realizado</small><b>${real.length}</b><small>${real.length ? rotMes(real[0]) + " a " + rotMes(real[real.length - 1]) : ""}</small></div></div>
    <table class="tab tab--mini"><thead><tr><th>Coluna encontrada pelo cabeçalho</th><th>Onde estava</th></tr></thead><tbody>
      <tr><td>Fornecedor</td><td>${L(conf.colunas.forn)}</td></tr><tr><td>OBRA (item = categoria)</td><td>${L(conf.colunas.obra)}</td></tr><tr><td>Unidade</td><td>${L(conf.colunas.und)}</td></tr>
      <tr><td>Previsto · Realizado acum. · Saldo</td><td>${L(conf.colunas.prev)}–${L(conf.colunas.prev + 2)} · ${L(conf.colunas.real)}–${L(conf.colunas.real + 2)} · ${L(conf.colunas.saldo)}–${L(conf.colunas.saldo + 2)}</td></tr>
      <tr><td>Meses (Quant. | C. Unit. | P. Total)</td><td>${L(conf.colunas.mes1)} em diante</td></tr></tbody></table>
    <table class="tab tab--mini"><thead><tr><th>Conferência</th><th class="n">Total no Excel</th><th class="n">Soma dos itens</th><th></th></tr></thead><tbody>
      ${conf.total ? lin("Previsto", conf.total.pv, conf.somas.pv) + lin("Realizado acumulado", conf.total.rv, conf.somas.rv) + lin("Saldo", conf.total.sv, conf.somas.sv) : "<tr><td colspan=4>Linha de total da obra não encontrada.</td></tr>"}</tbody></table>
    ${conf.total && Math.abs(conf.total.sv - conf.somas.sv) > TOL ? `<div class="alerta">⚠ O total do Saldo no Excel é diferente da soma dos itens. Normalmente é um SUBTOTAL com intervalo errado no Excel. Na ferramenta os totais são somados pela hierarquia, então todos os itens entram.</div>` : ""}
    ${conf.semNome.length ? `<div class="alerta">⚠ <b>${conf.semNome.length}</b> linha(s) com valores mas <b>sem nome na coluna OBRA</b>. Elas entram no Gerencial (para o total não ficar errado) com o nome "(SEM NOME…)". Corrija o nome clicando no item depois de gravar: ${conf.semNome.map(n => "linha " + n.linhaExcel + " · " + esc(n.forn) + " · previsto R$ " + fmtV(n.prevPT != null ? n.prevPT : n.prevQ * n.prevCU)).join("; ")}.</div>` : ""}
    ${conf.prevDigitado.length ? `<div class="alerta">⚠ <b>${conf.prevDigitado.length}</b> item(ns) em que o Previsto (P. TOTAL) do Excel é um valor digitado, diferente de Quant. × C. Unit. A ferramenta mantém o valor do Excel no Previsto; o Saldo continua calculado como no Excel (quant. × C. Unit.):</div>
      <table class="tab tab--mini"><thead><tr><th>Linha</th><th>Item</th><th class="n">Quant.</th><th class="n">C. Unit.</th><th class="n">Quant. × C. Unit.</th><th class="n">P. TOTAL no Excel</th></tr></thead><tbody>${conf.prevDigitado.map(n => `<tr><td>${n.linhaExcel}</td><td>${esc(n.nome)}</td><td class="n">${fmtQ(n.prevQ)}</td><td class="n">${fmtV(n.prevCU)}</td><td class="n">${fmtV(n.prevQ * n.prevCU)}</td><td class="n"><b>${fmtV(n.prevPT)}</b></td></tr>`).join("")}</tbody></table>` : ""}
    ${conf.itens.length ? `<div class="alerta">⚠ <b>${conf.itens.length}</b> item(ns) em que o valor calculado pela ferramenta (mesma fórmula do Excel) é diferente do valor que está no Excel. Confira antes de gravar:</div>
      <table class="tab tab--mini"><thead><tr><th>Linha</th><th>Item</th><th>Onde</th><th class="n">Excel</th><th class="n">Ferramenta</th></tr></thead><tbody>${conf.itens.slice(0, 40).map(x => x.difs.map(d => { const k = d === "previsto" ? "pv" : d === "realizado" ? "rv" : "sv"; return `<tr><td>${x.n.linhaExcel}</td><td>${esc(x.n.nome)}</td><td>${d}</td><td class="n">${fmtV(x.n._exc[k])}</td><td class="n">${fmtV(x.c[k])}</td></tr>`; }).join("")).join("")}</tbody></table>` : `<div class="okbox">✓ Previsto, realizado e saldo de todos os itens conferem com o Excel.</div>`}`;
  $("impEscolher").hidden = true; $("impConferir").hidden = false; $("impGravar").disabled = false;
}
async function gravarImportacao(){
  const obra = String($("impObra").value || "").trim();
  if (!obra) { mensagem("aviso", "Informe o nome da obra."); return; }
  const novo = IMP.dados; novo.obra = obra;
  for (const n of novo.nos) delete n._exc;
  let anterior = null;
  try { anterior = await lerJson(nomeArquivo(obra)); } catch (e) {}
  if (anterior) {
    if (!confirm("Já existe um Gerencial salvo para " + obra + ". Substituir pelo do Excel? As ligações de categorias e o histórico de apurações são mantidos.")) return;
    novo.vinculos = anterior.vinculos || {}; novo.apuracoes = anterior.apuracoes || {}; novo.log = anterior.log || [];
  }
  novo.log.push({ data: new Date().toLocaleString("pt-BR"), acao: "Importado do Excel " + novo.arquivoOrigem + " (ref. " + rotMes(novo.ref) + ")" });
  S.dados = novo; passos("ip", 3);
  await salvar(); $("dlgImp").close(); abrirObraCarregada();
}

/* =====================================================================
   ARQUIVOS DA OBRA (pasta Gerenciais)
   ===================================================================== */
const nomeArquivo = obra => "Gerencial_" + String(obra).trim().replace(/\s+/g, "_").replace(/[\\\/:*?"<>|]/g, "") + ".json";
// texto dos Gerenciais já lido na lista de obras (abrir a obra não relê o arquivo se ele não mudou)
const TEXTO_LIDO = new Map();
async function lerJson(nome){
  const fh = await PASTAS.gerenciais.getFileHandle(nome), f = await fh.getFile(), k = f.size + "|" + f.lastModified, c = TEXTO_LIDO.get(nome);
  return JSON.parse(c && c.k === k ? c.t : await f.text());
}
async function salvar(){
  if (!S.dados) return;
  try {
    const fh = await PASTAS.gerenciais.getFileHandle(nomeArquivo(S.dados.obra), { create: true });
    const w = await fh.createWritable(); await w.write(JSON.stringify(S.dados)); await w.close();
    S.sujo = false; $("faixaNaoSalvo").hidden = true;
    mensagem("ok", "Gerencial de " + S.dados.obra + " salvo (" + nomeArquivo(S.dados.obra) + ").");
  } catch (e) { mensagem("erro", "Não foi possível salvar: " + e.message); }
}
function desenharListaObras(lista){
  $("listaObras").innerHTML = lista.length ? lista.map(o => `<button class="obra-item" data-arq="${esc(o.nome)}"><b>${esc(o.obra)}</b><span>ref. ${rotMes(o.ref)} · ${o.itens} itens</span></button>`).join("")
    : `<p class="muted">Nenhum Gerencial salvo ainda. Clique em <b>Importar Gerencial (Excel)</b> para trazer a primeira obra.</p>`;
}
async function listarObras(){
  const ents = [];
  for await (const ent of PASTAS.gerenciais.values()) if (ent.kind === "file" && /^Gerencial_.*\.json$/i.test(ent.name)) ents.push(ent);
  // todos ao mesmo tempo; o texto fica guardado para abrir a obra na hora (arquivo que não mudou não é relido)
  let falhas = 0;
  const lista = (await Promise.all(ents.map(async ent => {
    try { const f = await ent.getFile(), k = f.size + "|" + f.lastModified, c = TEXTO_LIDO.get(ent.name), t = c && c.k === k ? c.t : await f.text(), d = JSON.parse(t); TEXTO_LIDO.set(ent.name, { k, t }); return { nome: ent.name, obra: d.obra, ref: d.ref, itens: (d.nos || []).filter(ehItem).length }; } catch (e) { falhas++; return null; }
  }))).filter(Boolean);
  lista.sort((a, b) => a.obra.localeCompare(b.obra));
  desenharListaObras(lista);
  if (!falhas) guardarRetrato(lista);   // só guarda a lista lida inteira, sem erro
  return lista;
}

/* ---------- Abrir na hora (24/11/2026) ----------
   A lista de obras lida por último fica guardada no navegador (só nome, obra, ref. e nº de itens; nada do conteúdo).
   Ao abrir, a lista aparece na hora; a pasta é lida logo depois e atualiza a lista.
   Abrir uma obra sempre lê o Gerencial_OBRA.json de verdade, então salvar nunca parte do retrato.
   Importar e Trazer apuração ficam desligados até a leitura da pasta terminar. */
const CH_RETRATO = "gerencial:retrato", V_RETRATO = 1;
function guardarRetrato(lista){ if (window.UC && UC.cache) UC.cache.gravar(CH_RETRATO, { v: V_RETRATO, lista }); }
async function usarRetrato(){
  if (!window.UC || !UC.cache) return false;
  const r = await UC.cache.ler(CH_RETRATO);
  if (!r || r.v !== V_RETRATO || !Array.isArray(r.lista)) return false;
  try { desenharListaObras(r.lista); return true; } catch (e) { return false; }
}
let SO_RETRATO = false;
function modoRetrato(sim){
  SO_RETRATO = sim;
  for (const id of ["btnImportarNovo", "btnImportar", "btnTrazer"]) {
    const b = $(id); if (!b) continue;
    if (sim && b.dataset.titRetrato == null) { b.dataset.titRetrato = b.title || ""; b.title = "Atualizando com a pasta… um instante"; }
    else if (!sim && b.dataset.titRetrato != null) { b.title = b.dataset.titRetrato; delete b.dataset.titRetrato; }
    b.disabled = sim;
  }
  avisoAtualizando(sim);
}
function avisoAtualizando(sim){
  let a = $("ucAtualizando");
  if (sim && !a) {
    a = document.createElement("div"); a.id = "ucAtualizando"; a.textContent = "atualizando…";
    a.style.cssText = "position:fixed;left:12px;bottom:12px;z-index:50;font-size:12px;color:#6b6b6b;background:#fff;border:1px solid #e0d8cf;border-radius:10px;padding:2px 10px;pointer-events:none";
    document.body.appendChild(a);
  }
  if (a) a.hidden = !sim;
}
// as pastas (handles e permissão) ficam prontas logo depois do login; abrir uma obra espera por elas
let avisarPastas = null; const PASTAS_PRONTAS = new Promise(r => avisarPastas = r);

async function abrirObra(arq){
  await PASTAS_PRONTAS;
  if (!PASTAS.gerenciais || ESTADO.gerenciais !== "ok") { statusPastas(); irPara("conexao"); mensagem("aviso", "Libere a pasta Gerenciais para abrir a obra."); return; }
  try { S.dados = await lerJson(arq); abrirObraCarregada(); } catch (e) { mensagem("erro", "Não foi possível abrir: " + e.message); }
}
function abrirObraCarregada(){
  S.sujo = false; $("faixaNaoSalvo").hidden = true;
  S.mes = S.dados.ref; S.filtro = "todos"; S.busca = ""; $("busca").value = "";
  S.abertos = new Set(nos().filter(n => n.tipo === "bloco").map(n => n.id));
  // nível da árvore escolhido da última vez neste navegador (sem escolha: tudo aberto, como antes)
  const nivelSalvo = lerNivelSalvo(); if (nivelSalvo) aplicarNivel(nivelSalvo);
  $("nomeObra").textContent = S.dados.obra; $("apuNomeObra").textContent = S.dados.obra.replace(/\s+/g, "_");
  irPara("pagina"); desenhar();
}

/* =====================================================================
   NÍVEIS DA ÁRVORE (como a matriz do Power BI) e ⚠ nas categorias
   Nível 1 = blocos logo abaixo da obra (INDIRETO, CONTRAPARTIDA…), 2 = o de baixo, e assim por diante.
   A escolha fica guardada só neste navegador (localStorage); não vai para o Gerencial_OBRA.json.
   ===================================================================== */
const CHAVE_NIVEL = "gerencial.nivel";
function lerNivelSalvo(){ try { return localStorage.getItem(CHAVE_NIVEL) || ""; } catch (e) { return ""; } }
function guardarNivel(v){ try { localStorage.setItem(CHAVE_NIVEL, String(v)); } catch (e) {} }
function niveisBlocos(P){
  P = P || porId(); const out = {};
  for (const n of nos()) if (n.tipo === "bloco" && n.pai != null) { let i = 0, x = n; while (x && x.pai != null) { i++; x = P[x.pai]; } out[n.id] = i; }
  return out;
}
// blocos que aparecem na tela hoje (todos os blocos acima deles estão abertos)
function estadoArvore(){
  const P = porId(), N = niveisBlocos(P);
  const max = Object.values(N).reduce((a, b) => Math.max(a, b), 0);
  const vis = Object.keys(N).filter(id => { let p = P[id].pai; while (p != null && P[p] && P[p].pai != null) { if (!S.abertos.has(p)) return false; p = P[p].pai; } return true; });
  return { P, N, max, vis };
}
// abre os blocos acima do nível escolhido e fecha os outros; "tudo" abre até os itens
function aplicarNivel(v){
  const N = niveisBlocos(), max = Object.values(N).reduce((a, b) => Math.max(a, b), 0);
  const L = v === "tudo" ? max + 1 : Math.max(1, Math.min(parseInt(v, 10) || 1, max + 1));
  S.abertos = new Set(Object.keys(N).filter(id => N[id] < L));
}
// qual botão de nível está valendo agora ("" = árvore aberta/fechada à mão, sem um nível só)
function nivelAtual(E){
  for (let L = 1; L <= E.max + 1; L++) if (E.vis.every(id => (E.N[id] < L) === S.abertos.has(id))) return L > E.max ? "tudo" : String(L);
  return "";
}
// ▼ abre o nível fechado mais alto que aparece; ▲ fecha o nível aberto mais baixo que aparece
function descerNivel(){
  const E = estadoArvore(), f = E.vis.filter(id => !S.abertos.has(id)); if (!f.length) return;
  const m = Math.min(...f.map(id => E.N[id])); f.filter(id => E.N[id] === m).forEach(id => S.abertos.add(id));
}
function subirNivel(){
  const E = estadoArvore(), a = E.vis.filter(id => S.abertos.has(id)); if (!a.length) return;
  const m = Math.max(...a.map(id => E.N[id])); a.filter(id => E.N[id] === m).forEach(id => S.abertos.delete(id));
}
function desenharNiveis(filtrando){
  const E = estadoArvore(), atual = filtrando ? "" : nivelAtual(E);
  const exemplos = L => { const v = Object.keys(E.N).filter(id => E.N[id] === L).map(id => E.P[id].nome.trim()); return v.slice(0, 3).join(", ") + (v.length > 3 ? "…" : ""); };
  const temFechado = E.vis.some(id => !S.abertos.has(id)), temAberto = E.vis.some(id => S.abertos.has(id));
  const off = filtrando ? " disabled" : "";
  let h = `<span class="niveis__rot" title="${filtrando ? "Com filtro ou busca, a árvore fica toda aberta para mostrar o que foi achado. Volte para Tudo e limpe a busca para usar os níveis." : "Abrir e fechar a árvore por nível, como na matriz do Power BI. A escolha fica guardada neste navegador."}">Níveis</span>`;
  h += `<button class="nv nv--seta" data-nivel="subir" title="Subir um nível: recolhe o nível mais baixo que está aberto"${filtrando || !temAberto ? " disabled" : ""}>▲</button>`;
  for (let L = 1; L <= E.max; L++) h += `<button class="nv${atual === String(L) ? " ativo" : ""}" data-nivel="${L}" title="${L === 1 ? "Recolher tudo: só o nível 1" : "Abrir até o nível " + L} (ex.: ${esc(exemplos(L))})"${off}>${L}</button>`;
  h += `<button class="nv${atual === "tudo" ? " ativo" : ""}" data-nivel="tudo" title="Expandir tudo, até os itens"${off}>Itens</button>`;
  h += `<button class="nv nv--seta" data-nivel="descer" title="Descer um nível: abre o próximo nível em todas as categorias"${filtrando || !temFechado ? " disabled" : ""}>▼</button>`;
  $("niveis").innerHTML = h; $("niveis").classList.toggle("niveis--off", filtrando);
}
function mudarNivel(v){
  if (v === "subir") subirNivel(); else if (v === "descer") descerNivel(); else aplicarNivel(v);
  const a = nivelAtual(estadoArvore()); if (a) guardarNivel(a);
  desenhar();
}
// texto da dica do ⚠ de uma categoria
const dicaAlerta = a => a.n + (a.n === 1 ? " item" : " itens") + " com ⚠ dentro desta categoria:"
  + (a.semq ? "\n• " + a.semq + " com valor no mês e sem quantidade" : "")
  + (a.saldo ? "\n• " + a.saldo + " com saldo sem mês previsto" : "")
  + "\nClique no ⚠ para abrir a árvore até eles.";
// ≠ diferença com o Excel do analista: o campo conf[mês].excel de cada linha (gravado pela conferência; a página só lê, nunca grava)
function difExcel(n, k){
  const c = n.conf && n.conf[k]; if (!c) return null;
  const vm = valorMes(n, k), v = vm ? num(vm.v) : 0, ex = num(c.excel);
  return Math.abs(v - ex) > TOL ? { v, ex, d: v - ex, foraDoExcel: c.noExcel === false } : null;
}
const dicaExcelItem = (n, x) => "Diferente do Excel do analista em " + rotMes(S.mes) + ":\nFerramenta R$ " + fmtV(x.v) + "\nExcel R$ " + fmtV(x.ex) + "\nDiferença R$ " + fmtV(x.d)
  + (x.foraDoExcel ? "\nEsta linha não existe no Excel do analista." : "") + (n.nota ? "\nNota: " + n.nota : "");
const dicaExcelBloco = a => a.ex + (a.ex === 1 ? " item diferente" : " itens diferentes") + " do Excel do analista em " + rotMes(S.mes) + " dentro desta categoria"
  + "\nSoma das diferenças: R$ " + fmtV(a.dx) + "\nClique no ≠ para abrir a árvore até eles.";
// clique no ⚠ (ou no ≠) de uma categoria: abre só os caminhos até esses itens dentro dela e mostra o primeiro
function abrirAteAlertas(id, tipo){
  const P = porId(), k = S.mes;
  const semQ = mesAberto(k) ? new Set(semQuant(k).map(n => n.id)) : new Set();
  const achados = new Set();
  for (const n of nos().filter(ehItem)) {
    if (tipo === "excel" ? !difExcel(n, k) : (!semQ.has(n.id) && !calcItem(n).falta)) continue;
    const caminho = []; let p = n.pai, dentro = false;
    while (p != null && P[p]) { caminho.push(p); if (p === id) { dentro = true; break; } p = P[p].pai; }
    if (!dentro) continue;
    caminho.forEach(b => S.abertos.add(b)); achados.add(n.id);
  }
  desenhar();
  // o primeiro na ordem da tela
  const tr = Array.from(document.querySelectorAll("#corpo tr[data-item]")).find(t => achados.has(t.dataset.item));
  if (tr) { tr.scrollIntoView({ block: "center" }); tr.classList.add("piscar"); setTimeout(() => tr.classList.remove("piscar"), 1600); }
}

/* =====================================================================
   DESENHO DA PÁGINA
   ===================================================================== */
function origemDoMes(k){
  // id -> { cats: [..], tipo: 'ok'|'dist' }
  const a = S.dados.apuracoes && S.dados.apuracoes[k]; const out = {};
  if (!a || !a.destinos) return out;
  for (const [cat, d] of Object.entries(a.destinos)) {
    if (d.tipo === "dist") for (const id of Object.keys(d.valores || {})) { (out[id] = out[id] || { cats: [], tipo: "dist" }).cats.push(cat); out[id].tipo = "dist"; }
    else if (d.id) { const o = out[d.id] = out[d.id] || { cats: [], tipo: "ok" }; o.cats.push(cat); }
  }
  return out;
}
function desenhar(){
  const d = S.dados; if (!d) return;
  $("seloRef").textContent = "REF. " + rotMes(d.ref).toUpperCase() + (mesAberto(d.ref) ? " · EM ABERTO" : "");
  $("btnFinalizar").hidden = !mesAberto(S.mes);
  $("btnFinalizar").textContent = "✔ Finalizar " + rotMes(S.mes);
  const semQ = mesAberto(S.mes) ? new Set(semQuant(S.mes).map(n => n.id)) : new Set();
  const meses = d.meses.filter(k => k <= d.ref || nos().some(n => n.fc && n.fc[k]));
  $("selMes").innerHTML = meses.map(k => `<option value="${k}"${k === S.mes ? " selected" : ""}>${rotMes(k)}${k <= d.ref ? "" : " (forecast)"}</option>`).join("");
  $("thQ").textContent = "Quant. " + rotMes(S.mes); $("thV").textContent = "Valor " + rotMes(S.mes);
  const { tot, filhos } = totaisBloco();
  const ori = origemDoMes(S.mes);
  const pend = new Set(nos().filter(ehItem).filter(n => calcItem(n).falta).map(n => n.id));
  const comValor = nos().filter(ehItem).filter(n => { const v = valorMes(n, S.mes); return v && Math.abs(v.v) > TOL; });
  const difx = new Map(); for (const n of nos().filter(ehItem)) { const x = difExcel(n, S.mes); if (x) difx.set(n.id, x); }
  const b = normalizar(S.busca);
  const passa = n => {
    if (S.filtro === "excel" && !difx.has(n.id)) return false;
    if (S.filtro === "valor" && !comValor.includes(n)) return false;
    if (S.filtro === "pend" && !pend.has(n.id)) return false;
    if (S.filtro === "semq" && !semQ.has(n.id)) return false;
    if (b && !(normalizar(n.nome).includes(b) || normalizar(n.forn).includes(b) || (ori[n.id] && normalizar(ori[n.id].cats.join(" ")).includes(b)))) return false;
    return true;
  };
  const filtrando = S.filtro !== "todos" || !!b;
  const visivel = {};
  function marca(n){
    if (ehItem(n)) return visivel[n.id] = passa(n);
    let algum = false; for (const f of (filhos[n.id] || [])) if (marca(f)) algum = true;
    return visivel[n.id] = !filtrando || algum;
  }
  for (const n of nos()) if (n.pai == null) marca(n);
  const raiz = nos().find(n => n.pai == null);
  // ⚠ sobe na árvore: cada categoria conta os itens com ⚠ que tem dentro, em qualquer nível abaixo
  // (mesma regra do ⚠ do item: valor no mês em aberto sem quantidade, ou saldo sem mês previsto)
  const alertas = {};
  function contar(n){
    if (ehItem(n)) { const q = semQ.has(n.id) ? 1 : 0, s = pend.has(n.id) ? 1 : 0, x = difx.get(n.id); return { n: q || s ? 1 : 0, semq: q, saldo: s, ex: x ? 1 : 0, dx: x ? x.d : 0 }; }
    const a = { n: 0, semq: 0, saldo: 0, ex: 0, dx: 0 };
    for (const f of (filhos[n.id] || [])) { const x = contar(f); a.n += x.n; a.semq += x.semq; a.saldo += x.saldo; a.ex += x.ex; a.dx += x.dx; }
    return alertas[n.id] = a;
  }
  if (raiz) contar(raiz);
  desenharNiveis(filtrando);
  const html = [];
  function linha(n, nivel){
    if (!visivel[n.id]) return;
    const t = tot[n.id];
    if (!ehItem(n)) {
      const aberto = S.abertos.has(n.id) || filtrando;
      const al = alertas[n.id];
      const stB = (al && al.n ? `<button class="st st--bloco ${al.semq ? "dv" : "w"}" data-alerta="${n.id}" title="${dicaAlerta(al)}">⚠<i>${al.n}</i></button>` : "")
        + (al && al.ex ? `<button class="st st--bloco xl" data-alerta="${n.id}" data-tipo="excel" title="${dicaExcelBloco(al)}">≠<i>${al.ex}</i></button>` : "");
      if (n !== raiz) html.push(`<tr class="b b${Math.min(nivel, 3)}" data-bloco="${n.id}"><td style="padding-left:${6 + (nivel - 1) * 16}px"><span class="tg">${aberto ? "▾" : "▸"}</span>${esc(n.nome)}</td><td></td><td></td><td class="n">${fmtV(t.pv)}</td><td class="n">${fmtV(t.rv)}</td><td class="n">${fmtV(t.sv)}</td><td></td><td class="n">${fmtV(t.mv)}</td><td></td><td class="al">${stB}</td></tr>`);
      if (aberto || n === raiz) for (const f of (filhos[n.id] || [])) linha(f, n === raiz ? 1 : nivel + 1);
      return;
    }
    const c = calcItem(n), vm = valorMes(n, S.mes), o = ori[n.id];
    const real = S.mes <= S.dados.ref;
    let st = "";
    if (semQ.has(n.id)) st = `<span class="st dv" title="Valor lançado sem quantidade: o saldo não cai. Digite a quantidade (0 também vale).">⚠</span>`;
    else if (c.falta) st = `<button class="st w" data-fc="${n.id}" title="Saldo sem mês: R$ ${fmtV(c.falta)}">⚠</button>`;
    else if (o && o.tipo === "dist") st = `<span class="st ds" title="Distribuído">↔</span>`;
    else if (o) st = `<span class="st ok" title="Veio da apuração">✓</span>`;
    const dx = difx.get(n.id);
    if (dx) st += `<span class="st xl st--excel" title="${esc(dicaExcelItem(n, dx))}">≠</span>`;
    const q = real ? `<input class="q" data-q="${n.id}" value="${vm && vm.q != null ? fmtQ(vm.q) : ""}" inputmode="decimal">` : `<span class="muted">${vm ? fmtQ(vm.q) : ""}</span>`;
    html.push(`<tr data-item="${n.id}"><td style="padding-left:${22 + (nivel - 1) * 16}px"><a class="nome" data-edit="${n.id}" title="${esc(n.nome)}">${esc(n.nome)}</a></td><td title="${esc(n.forn)}">${esc(n.forn)}</td><td>${esc(n.und)}</td><td class="n">${fmtV(c.pv)}</td><td class="n">${fmtV(c.rv)}</td><td class="n">${fmtV(c.sv)}</td><td class="n">${q}</td><td class="n${real ? " forte" : " muted"}">${vm ? fmtV(vm.v) : ""}</td><td class="or" title="${o ? esc(o.cats.join(" + ")) : ""}">${o ? esc(o.cats.join(" + ")) : (vm && real && vm.v ? '<span class="muted">Excel</span>' : "")}</td><td class="al">${st}</td></tr>`);
  }
  if (raiz) linha(raiz, 0);
  $("corpo").innerHTML = html.join("") || `<tr><td colspan="10" class="muted" style="padding:20px">Nada encontrado com esse filtro.</td></tr>`;
  $("chips").innerHTML = [["todos", "Tudo", ""], ["valor", "Com valor no mês", comValor.length], ["pend", "⚠ Pendências", pend.size]].concat(semQ.size || S.filtro === "semq" ? [["semq", "⚠ Sem quantidade", semQ.size]] : []).concat(difx.size || S.filtro === "excel" ? [["excel", "≠ Diferente do Excel", difx.size]] : []).map(([k, t, n]) => `<button class="chip${S.filtro === k ? " ativo" : ""}${k === "pend" && n ? " chip--w" : ""}${k === "excel" ? " chip--xl" : ""}" data-filtro="${k}">${t}${n !== "" ? ` <i>${n}</i>` : ""}</button>`).join("");
  const tr = tot[raiz.id];
  $("kpis").innerHTML = `<span class="pil">Previsto<b>R$ ${fmtV(tr.pv)}</b></span><span class="pil">Realizado acum.<b>R$ ${fmtV(tr.rv)}</b></span><span class="pil">Saldo<b>R$ ${fmtV(tr.sv)}</b></span><span class="pil pil--l">${rotMes(S.mes)}<b>R$ ${fmtV(tr.mv)}</b></span>`;
  desenharLado(pend);
}
function desenharLado(pend){
  const k = S.mes, a = S.dados.apuracoes && S.dados.apuracoes[k];
  const P = porId();
  let h = `<h4>Apuração de ${rotMes(k)} → Gerencial</h4>`;
  if (!a) h += `<p class="muted">${k <= S.dados.ref ? "Os valores deste mês vieram do Excel importado. Use <b>⇩ Trazer apuração do mês</b> para lançar pela apuração." : "Mês de forecast."}</p>`;
  else {
    h += `<p class="muted">${esc(a.arquivo)} · ${esc(a.data)}</p>`;
    const linhas = Object.entries(a.categorias).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]));
    for (const [cat, v] of linhas) {
      const d = a.destinos[cat] || {};
      const s = d.tipo === "fora" ? ["", "—", "não entra no Gerencial"] : d.tipo === "dist" ? ["ds", "↔", "distribuído em " + Object.keys(d.valores || {}).length + " linhas"] : ["ok", "✓", d.id && P[d.id] ? P[d.id].nome : ""];
      h += `<div class="li"><span class="s ${s[0]}">${s[1]}</span><div><b>${esc(cat)}</b><span>${esc(s[2])}</span></div><span class="v">${fmtV(v)}</span></div>`;
    }
  }
  if (pend.size) h += `<h4 style="margin-top:14px">⚠ Pendências (${pend.size})</h4><p class="muted">Saldo que não está distribuído nos meses futuros. Clique no ⚠ da linha.</p>`;
  $("lado").innerHTML = h;
}

/* =====================================================================
   QUANTIDADE, ITEM, FORECAST
   ===================================================================== */
function mudarQuant(id, txt){
  const n = porId()[id]; const k = S.mes; if (!n || k > S.dados.ref) return;
  n.mes = n.mes || {};
  const v = String(txt).trim() === "" ? null : paraNumero(txt);
  if (!n.mes[k]) n.mes[k] = { q: v, v: 0, src: "manual" }; else n.mes[k].q = v;
  marcarSujo(); desenhar();
}
let ITEM_EDIT = null;
function abrirItem(id){
  ITEM_EDIT = id || null;
  const P = porId(), n = id ? P[id] : null;
  const blocos = nos().filter(x => x.tipo === "bloco");
  const nivel = x => { let i = 0, p = x.pai; while (p) { i++; p = P[p] && P[p].pai; } return i; };
  $("itBloco").innerHTML = blocos.map(b => `<option value="${b.id}"${(n ? n.pai === b.id : b === blocos[1]) ? " selected" : ""}>${" ".repeat(nivel(b))}${esc(b.nome)}</option>`).join("");
  $("itemTit").textContent = n ? "Editar item" : "+ Novo item";
  $("itNome").value = n ? n.nome : ""; $("itForn").value = n ? n.forn || "" : ""; $("itUnd").value = n ? n.und || "" : "";
  $("itQ").value = n ? fmtQ(n.prevQ) : ""; $("itCU").value = n ? fmtV(n.prevCU) : "";
  const temReal = n && Object.keys(n.mes || {}).some(k => k <= S.dados.ref && (num(n.mes[k].v) || num(n.mes[k].q)));
  $("itExcluir").hidden = !n || temReal;
  previaItem(); $("dlgItem").showModal();
}
function previaItem(){
  const n = ITEM_EDIT ? porId()[ITEM_EDIT] : null, q = paraNumero($("itQ").value), cu = paraNumero($("itCU").value);
  const igual = n && n.prevPT != null && Math.abs(q - num(n.prevQ)) < 1e-9 && Math.abs(cu - num(n.prevCU)) < 1e-9;
  $("itPrev").textContent = igual ? "Previsto: R$ " + fmtV(n.prevPT) + " (valor digitado no Excel; Quant. × C. Unit. = R$ " + fmtV(q * cu) + ". Se mudar a quant. ou o C. Unit., o previsto passa a ser Quant. × C. Unit.)" : "Previsto: R$ " + fmtV(q * cu);
}
function salvarItem(){
  const nome = $("itNome").value.trim().toUpperCase();
  if (!nome) { mensagem("aviso", "Informe o nome do item."); return; }
  let n = ITEM_EDIT ? porId()[ITEM_EDIT] : null;
  if (!n) {
    let i = 1; while (porId()["N" + i]) i++;
    n = { id: "N" + i, tipo: "item", mes: {}, fc: {} };
    // entra no fim do bloco escolhido
    const pai = $("itBloco").value; const lista = nos();
    let pos = -1; lista.forEach((x, j) => { let p = x.pai; const P = porId(); while (p) { if (p === pai) { pos = j; break; } p = P[p] && P[p].pai; } if (x.id === pai) pos = Math.max(pos, j); });
    lista.splice(pos + 1, 0, n);
  }
  n.nome = nome; n.pai = $("itBloco").value; n.forn = $("itForn").value.trim(); n.und = $("itUnd").value.trim();
  const nq = paraNumero($("itQ").value), ncu = paraNumero($("itCU").value);
  if (n.prevPT != null && (Math.abs(nq - num(n.prevQ)) > 1e-9 || Math.abs(ncu - num(n.prevCU)) > 1e-9)) delete n.prevPT;
  n.prevQ = nq; n.prevCU = ncu; delete n.semNome;
  S.dados.log.push({ data: new Date().toLocaleString("pt-BR"), acao: (ITEM_EDIT ? "Item editado: " : "Item novo: ") + nome });
  $("dlgItem").close(); marcarSujo(); desenhar();
}
function excluirItem(){
  if (!ITEM_EDIT || !confirm("Excluir este item do Gerencial?")) return;
  S.dados.nos = nos().filter(n => n.id !== ITEM_EDIT);
  $("dlgItem").close(); marcarSujo(); desenhar();
}
let FC_ID = null;
function abrirFc(id){
  FC_ID = id; const n = porId()[id], c = calcItem(n);
  const fut = mesesFuturos().slice(0, 36);
  const fr = k => n.fc && n.fc[k] && n.fc[k].fr != null ? n.fc[k].fr * 100 : (n.fc && n.fc[k] && Math.abs(c.sv) > TOL ? num(n.fc[k].v) / c.sv * 100 : 0);
  $("fcCorpo").innerHTML = `<p><b>${esc(n.nome)}</b> · ${esc(n.forn)}</p>
    <p>Saldo: <b>R$ ${fmtV(c.sv)}</b> · distribuído nos meses: R$ ${fmtV(c.fv)} · <b class="dv">falta R$ ${fmtV(c.falta)}</b></p>
    <p class="muted">Digite a porcentagem do saldo em cada mês futuro (como "=$T/2" no Excel = 50%). A soma precisa dar 100%.</p>
    <div class="fc-grade">${fut.map(k => `<label>${rotMes(k)}<input data-fck="${k}" value="${fr(k) ? fmtQ(Math.round(fr(k) * 1000) / 1000) : ""}" inputmode="decimal"></label>`).join("")}</div>
    <p id="fcSoma"></p>`;
  somaFc(); $("dlgFc").showModal();
}
function somaFc(){
  let s = 0; document.querySelectorAll("[data-fck]").forEach(i => s += paraNumero(i.value));
  $("fcSoma").innerHTML = "Soma: <b>" + fmtQ(Math.round(s * 1000) / 1000) + "%</b>" + (Math.abs(s - 100) < 0.01 ? ' <span class="ok">✓</span>' : ' <span class="dv">(precisa ser 100%)</span>');
  $("fcOk").disabled = Math.abs(s - 100) >= 0.01;
}
function salvarFc(){
  const n = porId()[FC_ID]; n.fc = n.fc || {};
  for (const k of Object.keys(n.fc)) if (k > S.dados.ref) delete n.fc[k];
  document.querySelectorAll("[data-fck]").forEach(i => { const p = paraNumero(i.value); if (p) n.fc[i.dataset.fck] = { fr: p / 100 }; });
  $("dlgFc").close(); marcarSujo(); desenhar();
}

/* =====================================================================
   TRAZER APURAÇÃO DO MÊS
   ===================================================================== */
let APU = null;
function abrirTrazer(){
  APU = null; $("arqApu").value = ""; $("apuResumo").innerHTML = ""; $("apuLigar").hidden = true; $("apuEscolher").hidden = false;
  $("apuAvancar").disabled = true; $("apuAvancar").textContent = "Avançar"; $("apuTotais").textContent = ""; passos("ap", 1);
  $("apuDaPasta").disabled = ESTADO.apuracoes !== "ok"; $("apuRascunho").hidden = true;
  const r = S.dados.rascunhos || {};
  $("apuRascunhos").innerHTML = Object.keys(r).sort().map(k => `<div class="alerta">📝 Rascunho de <b>${rotMes(k)}</b> salvo em ${esc(r[k].data)} (${esc(r[k].arquivo)}). <button class="bt bt--peq" data-rasc="${k}">Continuar rascunho</button> <button class="bt bt--peq bt--perigo" data-rascx="${k}">Descartar</button></div>`).join("");
  $("dlgApu").showModal();
}
// rascunho: guarda a ligação e as distribuições do mês, sem lançar nada no Gerencial
async function salvarRascunho(){
  if (!APU || !APU.mes) return;
  const k = APU.mes;
  S.dados.rascunhos = S.dados.rascunhos || {};
  S.dados.rascunhos[k] = { arquivo: APU.arquivo, tipo: APU.tipo, data: new Date().toLocaleString("pt-BR"), mesDados: APU.meses[k], fora: APU.fora, v: APU.v, dist: APU.dist };
  S.dados.log.push({ data: new Date().toLocaleString("pt-BR"), acao: "Rascunho da apuração de " + rotMes(k) + " salvo" });
  $("dlgApu").close(); await salvar();
  mensagem("ok", "Rascunho de " + rotMes(k) + " salvo. Nada foi lançado no Gerencial. Para continuar: ⇩ Trazer apuração do mês → Continuar rascunho.");
}
function continuarRascunho(k){
  const r = S.dados.rascunhos[k];
  APU = { arquivo: r.arquivo, tipo: r.tipo, meses: { [k]: r.mesDados }, fora: r.fora, projetos: {}, mes: k, v: r.v, dist: r.dist };
  $("apuEscolher").hidden = true; $("apuLigar").hidden = false; passos("ap", 2); $("apuAvancar").textContent = "Avançar"; APU.etapa = 2; $("apuRascunho").hidden = false;
  desenharLigar();
}
async function lerApuracao(arquivo){
  const pasta = await abrirPlanilhaOuHistorico(arquivo);   // Apuracao_OBRA.json (novo) ou planilha .xlsx
  for (const aba of pasta.abas) {
    const L = await pasta.lerAba(aba);
    for (let i = 0; i < Math.min(L.length, 30); i++) {
      const n = Array.from(L[i] || [], normalizar);
      const ix = nome => n.indexOf(nome);
      let tipo = null, cMes, cCat, cVal, cObra = -1, cProj = -1, cProv = -1;
      const cFonte = ix("FONTE");
      if (ix("MES/ANO APURACAO") >= 0 && ix("CATEGORIA FINAL") >= 0) { tipo = "antiga"; cMes = ix("MES/ANO APURACAO"); cCat = ix("CATEGORIA FINAL"); cObra = n.findIndex(x => x.startsWith("OBRA /")); cProj = ix("DESCRICAO DO PROJETO"); }
      else if (ix("MES APURACAO") >= 0 && ix("CATEGORIA") >= 0) { tipo = "ferramenta"; cMes = ix("MES APURACAO"); cCat = ix("CATEGORIA"); cProv = ix("PROVISORIO"); cObra = ix("OBRA / OUTROS"); }
      if (!tipo) continue;
      cVal = ix("VALOR");
      if (cVal < 0) throw new Error("a coluna Valor não foi encontrada.");
      const res = { tipo, arquivo: arquivo.name, meses: {}, fora: { outros: 0, outraObra: 0, prov: 0, semMes: 0, nOutros: 0, nOutraObra: 0, nProv: 0, nSemMes: 0, me2l: 0, nMe2l: 0, etq: {} }, projetos: {}, temFonte: cFonte >= 0 };
      const foraEtq = (et, v) => { const x = res.fora.etq[et.nome] = res.fora.etq[et.nome] || { n: 0, v: 0, desconhecida: !!et.desconhecida }; x.n++; x.v += v; res.fora.outros += v; res.fora.nOutros++; };
      const obraN = normalizar(S.dados.obra);
      for (let j = i + 1; j < L.length; j++) {
        const l = L[j]; if (!l) continue;
        const v = paraNumero(l[cVal]); const cat = l[cCat] == null ? "" : String(l[cCat]).trim();
        if (l[cMes] == null && !cat && !v) continue;
        // no Gerencial só entra custo incorrido (CJI3); ME2L é pedido sem NF (comprometido)
        if (cFonte >= 0 && l[cFonte] != null && String(l[cFonte]).trim() && normalizar(l[cFonte]) !== "CJI3") { res.fora.me2l += v; res.fora.nMe2l++; continue; }
        if (tipo === "antiga") {
          if (cObra >= 0) { const et = etiquetaEntra(l[cObra]); if (!et.entra) { foraEtq(et, v); continue; } }
          if (cProj >= 0 && S.depara) {
            const p = normalizar(l[cProj]); const bi = S.depara[p];
            res.projetos[l[cProj]] = (res.projetos[l[cProj]] || 0) + 1;
            if (!bi || normalizar(bi) !== obraN) { res.fora.outraObra += v; res.fora.nOutraObra++; continue; }
          }
        } else if (cProv >= 0 && normalizar(l[cProv]) === "SIM") { res.fora.prov += v; res.fora.nProv++; continue; }
        else if (cObra >= 0) { const et = etiquetaEntra(l[cObra]); if (!et.entra) { foraEtq(et, v); continue; } }
        const k = chaveDeTexto(l[cMes]);
        if (!k) { res.fora.semMes += v; res.fora.nSemMes++; continue; }
        const m = res.meses[k] = res.meses[k] || { n: 0, total: 0, cats: {} };
        m.n++; m.total += v; m.cats[cat || "(sem categoria)"] = (m.cats[cat || "(sem categoria)"] || 0) + v;
      }
      return res;
    }
  }
  throw new Error("planilha não reconhecida: são necessárias as colunas de mês, categoria e valor da apuração.");
}
async function carregarApu(arquivo){
  carregando(true, "Lendo a apuração…");
  try { APU = await lerApuracao(arquivo); desenharResumoApu(); }
  catch (e) { mensagem("erro", "Não foi possível ler a apuração: " + e.message); }
  carregando(false);
}
async function apuDaPasta(){
  const h = await acharHistorico(PASTAS.apuracoes, S.dados.obra);   // .json ou .xlsx, o mais recente
  if (h) await carregarApu(h.arquivo);
  else mensagem("erro", "O arquivo " + baseHistorico(S.dados.obra) + ".json (nem .xlsx) não foi encontrado na pasta Apurações. Escolha o arquivo manualmente.");
}
function desenharResumoApu(){
  const ks = Object.keys(APU.meses).sort();
  const f = APU.fora;
  const proj = Object.keys(APU.projetos);
  $("apuResumo").innerHTML = `
    <p><b>Arquivo:</b> ${esc(APU.arquivo)} · ${APU.tipo === "antiga" ? "planilha de apuração dos analistas" : "arquivo da página de Apuração"}</p>
    ${APU.tipo === "antiga" ? (S.depara ? `<div class="okbox">✓ Projetos do SAP desta obra pelo De-Para: ${proj.filter(p => S.depara[normalizar(p)] && normalizar(S.depara[normalizar(p)]) === normalizar(S.dados.obra)).map(p => esc(p) + " (" + APU.projetos[p] + ")").join(", ") || "nenhum"}.</div>` : `<div class="alerta">⚠ De-Para não conectado: todos os projetos da planilha serão considerados desta obra.</div>`) : ""}
    <table class="tab tab--mini"><thead><tr><th>Lançar</th><th>Mês de apuração</th><th class="n">Lançamentos</th><th class="n">Valor (entra no Gerencial)</th><th>Situação no Gerencial</th></tr></thead><tbody>
    ${ks.map(k => `<tr><td><input type="radio" name="apuMes" value="${k}"${k === ks[ks.length - 1] ? " checked" : ""}></td><td>${rotMes(k)}</td><td class="n">${APU.meses[k].n}</td><td class="n">R$ ${fmtV(APU.meses[k].total)}</td><td>${S.dados.apuracoes && S.dados.apuracoes[k] ? "já lançado pela apuração em " + esc(S.dados.apuracoes[k].data) : k <= S.dados.ref ? "valores vindos do Excel" : "forecast"}</td></tr>`).join("")}</tbody></table>
    ${Object.values(f.etq).some(x => x.desconhecida) ? `<div class="alerta">⚠ Etiqueta(s) que não estão no Etiquetas.xlsx ficaram fora do Gerencial: ${Object.entries(f.etq).filter(([, x]) => x.desconhecida).map(([k, x]) => esc(k) + " R$ " + fmtV(x.v) + " (" + x.n + ")").join(" · ")}. Cadastre a etiqueta na página de Apuração (Categorias) se ela deve entrar.</div>` : ""}
    ${f.nMe2l ? `<div class="alerta">ℹ <b>${f.nMe2l}</b> linha(s) ME2L (pedido sem nota fiscal = comprometido, não é custo incorrido) ficaram fora: R$ ${fmtV(f.me2l)}. No Gerencial só entra CJI3.</div>` : ""}
    ${!APU.temFonte && APU.tipo === "ferramenta" ? `<div class="alerta">⚠ O arquivo não tem a coluna Fonte: não é possível separar CJI3 de ME2L.</div>` : ""}
    <p class="muted">Fora do Gerencial por etiqueta: ${Object.entries(f.etq).map(([k, x]) => esc(k) + " R$ " + fmtV(x.v) + " (" + x.n + ")").join(" · ") || "nenhuma"} · outras obras R$ ${fmtV(f.outraObra)} (${f.nOutraObra}) · provisórios R$ ${fmtV(f.prov)} (${f.nProv}) · sem mês R$ ${fmtV(f.semMes)} (${f.nSemMes}).</p>`;
  $("apuAvancar").disabled = !ks.length;
}
/* ---- etapa 2: ligar categorias ---- */
const nomeMesLinha = k => { const [a, m] = k.split("-"); return MESES_EXT[+m - 1]; };
function linhaDoMes(prefixo, k){
  const [a] = k.split("-"); const mes = nomeMesLinha(k), p = normalizar(prefixo);
  return nos().filter(ehItem).find(n => { const x = normalizar(n.nome); return x.startsWith(p) && x.includes(mes) && (x.includes("/" + a.slice(2)) || x.includes("/" + a)); });
}
function prefixoDe(nome){ return String(nome).replace(/\s*-\s*(JANEIRO|FEVEREIRO|MAR[CÇ]O|ABRIL|MAIO|JUNHO|JULHO|AGOSTO|SETEMBRO|OUTUBRO|NOVEMBRO|DEZEMBRO)\s*\/\s*\d{2,4}\s*$/i, "").trim(); }
function sugerir(cat, k){
  const v = S.dados.vinculos[normalizar(cat)];
  if (v) return Object.assign({}, v, { salvo: true });
  // a categoria é a linha do Gerencial: mesmo rótulo (nome · bloco quando repete) ou nome único
  const R = rotulosItens(), alvo = normalizar(cat);
  const porRot = nos().filter(ehItem).filter(n => normalizar(R[n.id]) === alvo);
  if (porRot.length === 1) return { tipo: "linha", id: porRot[0].id, sugerido: true };
  const iguais = nos().filter(ehItem).filter(n => normalizar(n.nome) === alvo);
  if (iguais.length === 1) return { tipo: "linha", id: iguais[0].id, sugerido: true };
  return { tipo: "" };
}
function destinoResolvido(cat, v, k){
  if (v.tipo === "linha") return v.id && porId()[v.id] ? { ok: true, id: v.id } : { ok: false, msg: "escolha a linha" };
  if (v.tipo === "mes") { const n = v.prefixo && linhaDoMes(v.prefixo, k); return n ? { ok: true, id: n.id } : { ok: false, msg: "linha não encontrada: " + (v.prefixo || "") + " - " + nomeMesLinha(k) + "/" + k.slice(2, 4) + ": crie o item" }; }
  if (v.tipo === "fora") return { ok: true, fora: true };
  if (v.tipo === "dist") { const d = APU.dist[cat]; const tot = APU.meses[APU.mes].cats[cat]; const s = d ? Object.values(d).reduce((a, b) => a + b, 0) : 0; return d && Math.abs(s - tot) < 0.005 ? { ok: true, dist: d } : { ok: false, msg: d ? "falta distribuir R$ " + fmtV(tot - s) : "clique em Distribuir" }; }
  return { ok: false, msg: "escolha o destino" };
}
function irLigar(){
  const k = (document.querySelector('input[name="apuMes"]:checked') || {}).value; if (!k) return;
  APU.mes = k; APU.v = {}; APU.dist = {};
  const prev = S.dados.apuracoes && S.dados.apuracoes[k];
  for (const cat of Object.keys(APU.meses[k].cats)) {
    APU.v[cat] = sugerir(cat, k);
    if (APU.v[cat].tipo === "dist" && prev && prev.destinos[cat] && prev.destinos[cat].valores) APU.dist[cat] = Object.assign({}, prev.destinos[cat].valores);
    else if (APU.v[cat].tipo === "dist") { const ids = APU.v[cat].ids || []; if (ids.length) { APU.dist[cat] = {}; ids.forEach(id => APU.dist[cat][id] = 0); } }
  }
  $("apuEscolher").hidden = true; $("apuLigar").hidden = false; passos("ap", 2); $("apuAvancar").textContent = "Avançar"; APU.etapa = 2; $("apuRascunho").hidden = false; desenharLigar();
}
function opcoesLinhas(sel){
  const R = rotulosItens();
  return `<option value="">— escolha a linha —</option>` + nos().filter(ehItem).map(n => `<option value="${n.id}"${n.id === sel ? " selected" : ""}>${esc(R[n.id])}${n.forn && R[n.id].indexOf(n.forn) < 0 ? " · " + esc(n.forn) : ""}</option>`).join("");
}
function desenharLigar(){
  const k = APU.mes, cats = Object.entries(APU.meses[k].cats).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  let pend = 0;
  const linhas = cats.map(([cat, val]) => {
    const v = APU.v[cat], r = destinoResolvido(cat, v, k); if (!r.ok) pend++;
    let campo = "";
    if (v.tipo === "linha") campo = `<select data-lin="${esc(cat)}">${opcoesLinhas(v.id)}</select>`;
    else if (v.tipo === "mes") campo = `<input data-pref="${esc(cat)}" value="${esc(v.prefixo || "")}" placeholder="início do nome, ex.: RATEIO 3080">`;
    else if (v.tipo === "dist") campo = `<button class="bt bt--azul bt--peq" data-dist="${esc(cat)}">↔ Distribuir…</button>`;
    return `<tr><td><b>${esc(cat)}</b>${v.salvo ? '<br><small class="muted">ligação salva</small>' : v.sugerido ? '<br><small class="ok">sugerido: mesmo nome</small>' : ""}</td><td class="n">${fmtV(val)}</td>
      <td><select data-tipo="${esc(cat)}"><option value="">— destino —</option><option value="linha"${v.tipo === "linha" ? " selected" : ""}>1 linha</option><option value="mes"${v.tipo === "mes" ? " selected" : ""}>Linha do mês</option><option value="dist"${v.tipo === "dist" ? " selected" : ""}>Distribuir em várias linhas</option><option value="fora"${v.tipo === "fora" ? " selected" : ""}>Não entra no Gerencial</option></select></td>
      <td>${campo}</td><td class="${r.ok ? "ok" : "w"}">${r.ok ? "✓" + (v.tipo === "mes" && r.id ? " " + esc(porId()[r.id].nome) : "") : "⚠ " + esc(r.msg)}</td></tr>`;
  }).join("");
  $("apuLigar").innerHTML = `<p>Mês <b>${rotMes(k)}</b>: diga onde cada categoria entra. A ligação fica salva para os próximos meses.</p>
    <table class="tab tab--mini tab--ligar"><thead><tr><th>Categoria da apuração</th><th class="n" style="width:120px">Valor</th><th style="width:190px">Destino</th><th>Linha do Gerencial</th><th style="width:220px"></th></tr></thead><tbody>${linhas}</tbody></table>`;
  $("apuTotais").textContent = pend ? pend + " categoria(s) pendente(s)" : "todas as categorias com destino";
  $("apuAvancar").disabled = pend > 0;
}
function previaLancamento(){
  const k = APU.mes, novo = {}, P = porId();
  for (const [cat, val] of Object.entries(APU.meses[k].cats)) {
    const r = destinoResolvido(cat, APU.v[cat], k);
    if (r.fora) continue;
    if (r.dist) for (const [id, x] of Object.entries(r.dist)) novo[id] = (novo[id] || 0) + x;
    else novo[r.id] = (novo[r.id] || 0) + val;
  }
  const mud = [];
  for (const n of nos().filter(ehItem)) {
    const antes = n.mes && n.mes[k] ? num(n.mes[k].v) : (k > S.dados.ref ? valorMes(n, k) ? valorMes(n, k).v : 0 : 0);
    const depois = novo[n.id] || 0;
    if (Math.abs(antes - depois) > TOL) mud.push({ n, antes, depois });
  }
  APU.novo = novo;
  $("apuLigar").innerHTML = `<p>Confira o que muda nas linhas em <b>${rotMes(k)}</b> antes de lançar${k > S.dados.ref ? " (o forecast deste mês será substituído e " + rotMes(k) + " passa a ser o mês de referência)" : ""}:</p>
    ${mud.length ? `<table class="tab tab--mini"><thead><tr><th>Linha</th><th>Fornecedor</th><th class="n">Antes</th><th class="n">Depois</th><th class="n">Diferença</th></tr></thead><tbody>${mud.map(x => `<tr><td>${esc(x.n.nome)}</td><td>${esc(x.n.forn)}</td><td class="n">${fmtV(x.antes)}</td><td class="n"><b>${fmtV(x.depois)}</b></td><td class="n ${x.depois - x.antes < 0 ? "dv" : ""}">${fmtV(x.depois - x.antes)}</td></tr>`).join("")}</tbody></table>`
      : `<div class="okbox">✓ Nenhuma linha muda: os valores da apuração são iguais aos que já estão no Gerencial.</div>`}
    <p class="muted">A Quant. de cada linha continua sendo digitada por você na tabela.</p>`;
  passos("ap", 3); $("apuAvancar").textContent = "Lançar no Gerencial"; $("apuAvancar").disabled = false; APU.etapa = 3;
}
function lancar(){
  const k = APU.mes, d = S.dados, destinos = {};
  for (const [cat] of Object.entries(APU.meses[k].cats)) {
    const v = APU.v[cat], r = destinoResolvido(cat, v, k);
    const chave = normalizar(cat);
    if (v.tipo === "linha") d.vinculos[chave] = { tipo: "linha", id: v.id, rotulo: cat };
    else if (v.tipo === "mes") d.vinculos[chave] = { tipo: "mes", prefixo: v.prefixo, rotulo: cat };
    else if (v.tipo === "fora") d.vinculos[chave] = { tipo: "fora", rotulo: cat };
    else if (v.tipo === "dist") d.vinculos[chave] = { tipo: "dist", ids: Object.keys(APU.dist[cat] || {}), rotulo: cat };
    destinos[cat] = r.fora ? { tipo: "fora" } : r.dist ? { tipo: "dist", valores: Object.assign({}, r.dist) } : { tipo: "linha", id: r.id };
  }
  for (const n of nos().filter(ehItem)) {
    n.mes = n.mes || {};
    const q = n.mes[k] ? n.mes[k].q : null;
    if (APU.novo[n.id] != null) n.mes[k] = { q, v: APU.novo[n.id], src: "apuracao" };
    else if (n.mes[k]) { if (q != null && num(q) !== 0) n.mes[k] = { q, v: 0, src: "apuracao" }; else delete n.mes[k]; }
    if (n.fc) delete n.fc[k];
  }
  if (k > d.ref) d.ref = k;
  d.apuracoes = d.apuracoes || {};
  d.apuracoes[k] = { arquivo: APU.arquivo, data: new Date().toLocaleString("pt-BR"), categorias: Object.assign({}, APU.meses[k].cats), destinos, status: "aberto", foraMe2l: APU.fora ? APU.fora.me2l || 0 : 0 };
  if (d.rascunhos) delete d.rascunhos[k];
  d.log.push({ data: new Date().toLocaleString("pt-BR"), acao: "Apuração de " + rotMes(k) + " lançada em aberto (" + APU.arquivo + ")" });
  $("dlgApu").close(); S.mes = k; marcarSujo(); desenhar();
  mensagem("ok", "Apuração de " + rotMes(k) + " lançada EM ABERTO. Digite a Quant. das linhas com valor e clique em ✔ Finalizar " + rotMes(k) + ". Salvar Gerencial guarda como está (rascunho).");
}
/* ---- distribuir ---- */
let DIST = null;
function abrirDist(cat){
  DIST = { cat, valores: Object.assign({}, APU.dist[cat] || {}) };
  $("distTit").textContent = "↔ Distribuir " + cat + " · " + rotMes(APU.mes);
  $("distBusca").value = ""; filtrarDistAdd(); desenharDist(); $("dlgDist").showModal();
}
function filtrarDistAdd(){
  const b = normalizar($("distBusca").value);
  const R = rotulosItens();
  $("distAdd").innerHTML = nos().filter(ehItem).filter(n => !(n.id in DIST.valores) && (!b || normalizar(R[n.id] + " " + n.forn).includes(b))).slice(0, 300).map(n => `<option value="${n.id}">${esc(R[n.id])}${n.forn && R[n.id].indexOf(n.forn) < 0 ? " · " + esc(n.forn) : ""}</option>`).join("");
}
function desenharDist(){
  const P = porId(), tot = APU.meses[APU.mes].cats[DIST.cat];
  const R = rotulosItens();
  $("distCorpo").innerHTML = Object.entries(DIST.valores).map(([id, v]) => `<tr><td>${P[id].linhaExcel || "novo"}</td><td>${esc(R[id])}</td><td>${esc(P[id].forn)}</td><td class="n"><input class="q q--larga" data-dv="${id}" value="${v ? fmtV(v) : ""}" inputmode="decimal"></td><td><button class="x" data-dx="${id}" title="Tirar">✕</button></td></tr>`).join("") || `<tr><td colspan="5" class="muted">Inclua as linhas que recebem parte deste valor.</td></tr>`;
  totDist();
}
function totDist(){
  const tot = APU.meses[APU.mes].cats[DIST.cat], s = Object.values(DIST.valores).reduce((a, b) => a + b, 0), f = tot - s;
  $("distTot").innerHTML = `<div><small>Total da categoria</small><b>R$ ${fmtV(tot)}</b></div><div><small>Distribuído</small><b>R$ ${fmtV(s)}</b></div><div><small>Falta</small><b class="${Math.abs(f) < 0.005 ? "ok" : "dv"}">R$ ${fmtV(f)}</b></div>`;
  $("distOk").disabled = Math.abs(f) >= 0.005 || !Object.keys(DIST.valores).length;
  $("distAviso").innerHTML = Math.abs(f) >= 0.005 ? `<div class="alerta">⚠ A soma precisa ser igual ao valor da categoria. Falta R$ ${fmtV(f)}.</div>` : `<div class="okbox">✓ A distribuição fecha com o valor da categoria.</div>`;
}

/* =====================================================================
   MANUAL (pesquisa)
   ===================================================================== */
function buscarManual(){
  const t = normalizar($("buscaAjuda").value);
  document.querySelectorAll("#ajudaTexto section").forEach(s => {
    s.querySelectorAll("mark").forEach(m => m.replaceWith(m.textContent)); s.normalize();
    const ok = !t || normalizar(s.textContent).includes(t); s.hidden = !ok;
  });
  document.querySelectorAll(".ajuda__indice a").forEach(a => { const s = document.querySelector(a.getAttribute("href")); a.hidden = !!(s && s.hidden); });
}

/* =====================================================================
   EVENTOS
   ===================================================================== */
for (const q of Object.keys(PASTAS)) { $("btn" + SUF[q]).onclick = () => conectarPasta(q); $("btnLib" + SUF[q]).onclick = () => liberarPasta(q); }
$("btnContinuar").onclick = async () => {
  await listarObras(); irPara("obras");
  // Abrir na hora (24/11/2026): estava só com o retrato (pasta liberada agora) → termina a leitura e religa os botões
  if (SO_RETRATO) { if (ESTADO.bases === "ok") await Promise.all([lerDePara(), lerEtiquetas()]); modoRetrato(false); }
};
$("btnPastas").onclick = () => { statusPastas(); irPara("conexao"); };
$("btnImportarNovo").onclick = () => { S.dados = null; abrirImportar(); };
$("listaObras").onclick = e => { const b = e.target.closest("[data-arq]"); if (b) abrirObra(b.dataset.arq); };
$("btnImportar").onclick = abrirImportar;
$("arqImp").onchange = escolherArquivoImp;
$("impCancelar").onclick = () => $("dlgImp").close();
$("impGravar").onclick = gravarImportacao;
$("btnSalvar").onclick = salvar; $("btnSalvar2").onclick = salvar;
// Abrir na hora (24/11/2026): mostra na hora a lista já desenhada e atualiza pela pasta logo depois
$("btnTrocar").onclick = () => { if (S.sujo && !confirm("Há alterações não salvas. Trocar de obra mesmo assim?")) return; irPara("obras"); listarObras().catch(e => mensagem("erro", "Não foi possível ler a pasta Gerenciais: " + e.message)); };
$("btnNovo").onclick = () => abrirItem(null);
$("selMes").onchange = e => { S.mes = e.target.value; desenhar(); };
$("busca").oninput = e => { S.busca = e.target.value; desenhar(); };
$("chips").onclick = e => { const b = e.target.closest("[data-filtro]"); if (b) { S.filtro = b.dataset.filtro; desenhar(); } };
$("niveis").onclick = e => { const b = e.target.closest("[data-nivel]"); if (b && !b.disabled) mudarNivel(b.dataset.nivel); };
$("corpo").onclick = e => {
  const al = e.target.closest("[data-alerta]"); if (al) { abrirAteAlertas(al.dataset.alerta, al.dataset.tipo); return; }
  const bl = e.target.closest("[data-bloco]");
  if (bl) { const id = bl.dataset.bloco; S.abertos.has(id) ? S.abertos.delete(id) : S.abertos.add(id); desenhar(); return; }
  const ed = e.target.closest("[data-edit]"); if (ed) { abrirItem(ed.dataset.edit); return; }
  const fc = e.target.closest("[data-fc]"); if (fc) abrirFc(fc.dataset.fc);
};
$("corpo").addEventListener("change", e => { if (e.target.dataset.q) mudarQuant(e.target.dataset.q, e.target.value); });
$("corpo").addEventListener("keydown", e => { if (e.key === "Enter" && e.target.dataset.q) e.target.blur(); });
$("itQ").oninput = previaItem; $("itCU").oninput = previaItem;
$("itOk").onclick = salvarItem; $("itCancelar").onclick = () => $("dlgItem").close(); $("itExcluir").onclick = excluirItem;
$("fcCorpo").addEventListener("input", somaFc); $("fcOk").onclick = salvarFc; $("fcCancelar").onclick = () => $("dlgFc").close();
$("btnTrazer").onclick = abrirTrazer;
$("btnFinalizar").onclick = finalizarMes;
$("apuRascunho").onclick = salvarRascunho;
$("apuRascunhos").onclick = e => {
  const b = e.target.closest("[data-rasc]"); if (b) { continuarRascunho(b.dataset.rasc); return; }
  const x = e.target.closest("[data-rascx]"); if (x && confirm("Descartar o rascunho de " + rotMes(x.dataset.rascx) + "?")) { delete S.dados.rascunhos[x.dataset.rascx]; marcarSujo(); abrirTrazer(); }
};
$("arqApu").onchange = () => { const f = $("arqApu").files[0]; if (f) carregarApu(f); };
$("apuDaPasta").onclick = apuDaPasta;
$("apuVoltar").onclick = () => $("dlgApu").close();
$("apuAvancar").onclick = () => { if (!$("apuEscolher").hidden) irLigar(); else if (APU.etapa === 3) lancar(); else previaLancamento(); };
$("apuLigar").addEventListener("change", e => {
  const t = e.target;
  if (t.dataset.tipo != null) { const cat = t.dataset.tipo; APU.v[cat] = { tipo: t.value }; if (t.value === "mes") APU.v[cat].prefixo = prefixoDe(cat); if (t.value === "dist" && !APU.dist[cat]) APU.dist[cat] = {}; desenharLigar(); }
  else if (t.dataset.lin != null) { const cat = t.dataset.lin; APU.v[cat] = { tipo: "linha", id: t.value }; const n = porId()[t.value]; if (n && prefixoDe(n.nome) !== n.nome) APU.v[cat] = { tipo: "mes", prefixo: prefixoDe(n.nome) }; desenharLigar(); }
  else if (t.dataset.pref != null) { APU.v[t.dataset.pref].prefixo = t.value; desenharLigar(); }
});
$("apuLigar").addEventListener("click", e => { const b = e.target.closest("[data-dist]"); if (b) abrirDist(b.dataset.dist); });
$("distBusca").oninput = filtrarDistAdd;
$("distIncluir").onclick = () => { const id = $("distAdd").value; if (!id) return; DIST.valores[id] = 0; filtrarDistAdd(); desenharDist(); };
$("distCorpo").addEventListener("change", e => { if (e.target.dataset.dv) { DIST.valores[e.target.dataset.dv] = paraNumero(e.target.value); totDist(); } });
$("distCorpo").addEventListener("input", e => { if (e.target.dataset.dv) { DIST.valores[e.target.dataset.dv] = paraNumero(e.target.value); totDist(); } });
$("distCorpo").addEventListener("click", e => { const b = e.target.closest("[data-dx]"); if (b) { delete DIST.valores[b.dataset.dx]; filtrarDistAdd(); desenharDist(); } });
$("distCancelar").onclick = () => $("dlgDist").close();
$("distOk").onclick = () => { APU.dist[DIST.cat] = Object.assign({}, DIST.valores); $("dlgDist").close(); desenharLigar(); };
document.querySelectorAll("[data-ajuda]").forEach(b => b.onclick = () => $(b.dataset.ajuda).showModal());
document.querySelectorAll("[data-fechar]").forEach(b => b.onclick = () => $(b.dataset.fechar).close());
$("buscaAjuda").oninput = buscarManual;
window.addEventListener("beforeunload", e => { if (S.sujo) { e.preventDefault(); e.returnValue = ""; } });

/* ---------------- início ---------------- */
(async function iniciar(){
    if (window.UCAcesso) { await UCAcesso.exigir({ modulo: "planejamento_controle", sub: "gerencial" }); UCAcesso.mostrarUsuario(); }  // login (Governança de acesso, 17/11/2026)
  // Abrir na hora (24/11/2026): com retrato, a lista de obras aparece já; a pasta é lida em seguida
  const t0 = performance.now();
  const retrato = temPasta && await usarRetrato();
  if (retrato) { modoRetrato(true); irPara("obras"); console.log("Gerencial: lista de obras (retrato) em " + Math.round(performance.now() - t0) + " ms"); }
  else irPara("conexao");
  try {
    if (!temPasta) { statusPastas(); return; }
    const hs = await Promise.all(Object.keys(PASTAS).map(q => dbGet(q)));
    Object.keys(PASTAS).forEach((q, i) => { PASTAS[q] = hs[i]; });
    await verificarPastas(false);
    // pasta da equipe (tela inicial › Pastas): o que não está liberado vem de lá, sem pedir pasta por pasta
    if (window.UCPastas) {
      await UCPastas.completar(PASTAS, ESTADO, { bases: "apuracaoCategorias", apuracoes: "apuracaoApuracoes", gerenciais: "gerenciais" });
      // 25/11/2026: a tela de conexão não pede mais pasta por pasta; mostra o bloco da pasta da equipe (Permitir / Conectar)
      if (Object.values(ESTADO).some(e => e !== "ok")) await UCPastas.bloco({ antes: $("ptPB"), esconder: [$("ptPB"), $("ptPA"), $("ptPG")], chaves: ["apuracaoCategorias", "apuracaoApuracoes", "gerenciais"], usa: "Categorias, Apurações e Gerenciais" });
      UCPastas.faixa();
    }
  } finally { avisarPastas(); }
  // De-Para, Etiquetas e a lista de obras ao mesmo tempo
  const lista = ESTADO.gerenciais === "ok" ? listarObras() : null;
  if (lista && retrato) lista.catch(() => {});   // o erro é tratado abaixo
  if (ESTADO.bases === "ok") await Promise.all([lerDePara(), lerEtiquetas()]);
  statusPastas();
  let leuLista = false;
  if (lista) {
    if (!retrato) { await lista; irPara("obras"); leuLista = true; }
    else { try { await lista; leuLista = true; } catch (e) { console.warn("Gerencial: não foi possível ler a pasta Gerenciais; fica a lista guardada.", e); } }
  }
  if (retrato) { if (leuLista) modoRetrato(false); else avisoAtualizando(false); }   // sem a pasta agora: fica com o retrato (aviso da pasta embaixo)
  console.log("Gerencial: pasta lida em " + Math.round(performance.now() - t0) + " ms" + (retrato ? " (tela já estava aberta pelo retrato)" : ""));
})();
