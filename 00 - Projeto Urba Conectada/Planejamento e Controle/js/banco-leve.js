/* =====================================================================
   BANCO LEVE — um arquivo pequeno por alteração + consolidado fatiado (07/12/2026, pedido do Felipe)
   Objeto: window.BancoLeve. Não renomear o arquivo nem o objeto (as páginas dependem deles).

   COMO O BANCO FICA NA PASTA (dentro da pasta de cada banco, ex.: ...\Apuração de Custos\Apuracoes\):
     _alteracoes\AAAA-MM\AAAA-MM-DDTHH-MM-SS-mmm_<quem>_<id>.json   → UMA alteração (um "Salvar"). Nunca é reescrito.
     _alteracoes\_arquivo\AAAA-MM.json                               → mês já fechado: as alterações do mês juntas.
     _consolidado\indice.json                                        → lista das fatias, tamanhos e "consolidado até".
     _consolidado\<fatia>.json  (ex.: BEM_VIVER_PRUDENTE\2024-07.json) → estado consolidado daquela fatia.

   ESTADO ATUAL de uma fatia = consolidado da fatia + alterações ainda não consolidadas (as que não estão em indice.aplicados),
   aplicadas na ordem do nome (que é a ordem do relógio).

   Uma alteração (arquivo) = { formato, banco, quem, quando, descricao, colunas?, ops:[...] }. Cada op:
     { f: fatia, id, poe: valor }            → grava o registro inteiro (novo ou trocado)
     { f: fatia, id, campos: { nome: valor } } → muda só esses campos
     { f: fatia, id, tira: 1 }               → remove o registro
   Registros podem ser objetos ou listas; para listas, "colunas" (da fatia e da alteração) dá o nome de cada posição.
   Aplicar de novo uma alteração já consolidada não muda o resultado (é sempre "fica com este valor").

   GRAVAR = criar UM arquivo pequeno (a tela não espera: guarda antes numa fila do navegador e tenta de novo se falhar).
   ABRIR  = cache do navegador (IndexedDB "bancoLeve") na hora; a pasta é conferida depois, em segundo plano.
   CONSOLIDAR = só no computador de quem está em indice.consolidador (padrão: Felipe), com mais de 50 pendentes ou
                a mais antiga com mais de 1 dia, ou pelo botão da tela de administração. Reescreve só as fatias afetadas.
   Nada roda sozinho fora de uma página aberta. Sem .bat/.ps1/Python.
   ===================================================================== */
(function(){
  const BL = window.BancoLeve = {};
  const FORMATO_ALT = "banco-leve-alteracao-1", FORMATO_FATIA = "banco-leve-fatia-1", FORMATO_INDICE = "banco-leve-indice-1";
  BL.LIMITE_PENDENTES = 50; BL.LIMITE_HORAS = 24;
  BL.CONSOLIDADOR_PADRAO = "araujo.felipe";
  const z = (n, t) => String(n).padStart(t || 2, "0");

  /* ---------- cache no navegador ---------- */
  let dbP = null;
  const abrirDb = () => dbP || (dbP = new Promise((ok, erro) => {
    const r = indexedDB.open("bancoLeve", 1);
    r.onupgradeneeded = () => { const d = r.result; ["fatias", "docs", "fila", "listas"].forEach(n => { if (!d.objectStoreNames.contains(n)) d.createObjectStore(n); }); };
    r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error);
  }));
  const idb = {
    async ler(loja, k){ try { const d = await abrirDb(); return await new Promise(ok => { const g = d.transaction(loja).objectStore(loja).get(k); g.onsuccess = () => ok(g.result === undefined ? null : g.result); g.onerror = () => ok(null); }); } catch (e) { return null; } },
    async lerVarios(loja, ks){ try { const d = await abrirDb(); const s = d.transaction(loja).objectStore(loja); return await Promise.all(ks.map(k => new Promise(ok => { const g = s.get(k); g.onsuccess = () => ok(g.result === undefined ? null : g.result); g.onerror = () => ok(null); }))); } catch (e) { return ks.map(() => null); } },
    async gravar(loja, k, v){ try { const d = await abrirDb(); await new Promise(ok => { const t = d.transaction(loja, "readwrite"); t.objectStore(loja).put(v, k); t.oncomplete = ok; t.onerror = ok; t.onabort = ok; }); } catch (e) {} },
    async apagar(loja, k){ try { const d = await abrirDb(); await new Promise(ok => { const t = d.transaction(loja, "readwrite"); t.objectStore(loja).delete(k); t.oncomplete = ok; t.onerror = ok; }); } catch (e) {} },
    async chaves(loja){ try { const d = await abrirDb(); return await new Promise(ok => { const g = d.transaction(loja).objectStore(loja).getAllKeys(); g.onsuccess = () => ok(g.result || []); g.onerror = () => ok([]); }); } catch (e) { return []; } }
  };
  BL.idb = idb;

  /* ---------- pastas e arquivos ---------- */
  async function dir(raiz, partes, criar){ let h = raiz; for (const p of partes) h = await h.getDirectoryHandle(p, { create: !!criar }); return h; }
  async function arquivo(raiz, caminho, criar){
    const partes = caminho.split("/"), nome = partes.pop();
    const d = await dir(raiz, partes, criar);
    return d.getFileHandle(nome, { create: !!criar });
  }
  async function lerJson(raiz, caminho){
    let fh; try { fh = await arquivo(raiz, caminho); } catch (e) { return null; }
    const f = await fh.getFile(), t = await f.text();
    return { v: JSON.parse(t.charCodeAt(0) === 0xFEFF ? t.slice(1) : t), k: f.size + "|" + f.lastModified, bytes: f.size };
  }
  async function marcaDe(raiz, caminho){ try { const f = await (await arquivo(raiz, caminho)).getFile(); return f.size + "|" + f.lastModified; } catch (e) { return null; } }
  async function gravarTexto(raiz, caminho, texto){
    const fh = await arquivo(raiz, caminho, true), w = await fh.createWritable();
    await w.write(texto); await w.close();
    return new Blob([texto]).size;
  }
  BL.gravarTexto = gravarTexto; BL.lerJson = lerJson;

  /* ---------- nomes ---------- */
  const carimbo = d => d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate()) + "T" + z(d.getHours()) + "-" + z(d.getMinutes()) + "-" + z(d.getSeconds()) + "-" + z(d.getMilliseconds(), 3);
  const limpaQuem = s => String(s || "sem-login").split("@")[0].normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9.\-]/g, "-").slice(0, 40) || "sem-login";
  const idCurto = () => Math.random().toString(36).slice(2, 6);
  BL.quemAgora = () => { try { const u = window.UCAcesso && UCAcesso.eu && UCAcesso.eu(); return u ? (u.email || u.nome || "") : ""; } catch (e) { return ""; } };
  const mesDoNome = n => n.slice(0, 7);
  const caminhoFatia = f => "_consolidado/" + f + ".json";

  /* ---------- aplicar alterações ---------- */
  // estado de uma fatia: { colunas: [..] | null, registros: { id: valor } }
  function posicao(est, nome){
    let i = est.colunas.indexOf(nome);
    if (i < 0) { est.colunas.push(nome); i = est.colunas.length - 1; }
    return i;
  }
  function converter(est, valor, colsDoc){
    if (!Array.isArray(valor) || !colsDoc || !est.colunas) return valor;
    if (colsDoc.length === est.colunas.length && colsDoc.every((c, i) => c === est.colunas[i])) return valor.slice();
    const novo = new Array(est.colunas.length).fill(null);
    colsDoc.forEach((c, i) => { novo[posicao(est, c)] = valor[i] === undefined ? null : valor[i]; });
    return novo;
  }
  function aplicarOp(est, op, colsDoc){
    const R = est.registros;
    if (op.tira) { delete R[op.id]; return; }
    if ("poe" in op) {
      if (!est.colunas && colsDoc && Array.isArray(op.poe)) est.colunas = colsDoc.slice();
      R[op.id] = converter(est, op.poe, colsDoc); return;
    }
    if (op.campos) {
      let r = R[op.id];
      if (r == null) return;                       // campo de registro que não existe (foi removido): ignora
      if (Array.isArray(r)) {
        r = R[op.id] = r.slice();
        for (const c of Object.keys(op.campos)) { const i = est.colunas ? posicao(est, c) : +c; while (r.length < est.colunas.length) r.push(null); r[i] = op.campos[c]; }
      } else R[op.id] = Object.assign({}, r, op.campos);
    }
  }
  BL.aplicarOp = aplicarOp;

  /* =====================================================================
     UM BANCO
     ===================================================================== */
  BL.banco = function(o){
    const B = { nome: o.nome, raiz: o.pasta, avisar: o.avisar || (() => {}), quem: o.quem || BL.quemAgora };
    const ck = s => o.nome + "|" + s;
    let indiceMem = null;

    /* ---------- índice ---------- */
    B.indiceDoCache = async () => indiceMem || (await idb.ler("fatias", ck("#indice")))?.v || null;
    B.indice = async (fresco) => {
      const k = await marcaDe(B.raiz, "_consolidado/indice.json");
      if (!k) { indiceMem = vazio(); return indiceMem; }
      const c = await idb.ler("fatias", ck("#indice"));
      if (!fresco && c && c.k === k) return (indiceMem = c.v);
      const r = await lerJson(B.raiz, "_consolidado/indice.json");
      indiceMem = r.v; idb.gravar("fatias", ck("#indice"), { k: r.k, v: r.v });
      return indiceMem;
    };
    const vazio = () => ({ formato: FORMATO_INDICE, banco: o.nome, consolidadoAte: "", consolidadoEm: "", consolidador: BL.CONSOLIDADOR_PADRAO, fatias: {}, aplicados: [], meses: {} });

    /* ---------- fatias consolidadas ---------- */
    async function fatiaDaPasta(f, usarCache){
      const cam = caminhoFatia(f), k = await marcaDe(B.raiz, cam);
      if (!k) return { colunas: null, registros: {} };
      if (usarCache) { const c = await idb.ler("fatias", ck(f)); if (c && c.k === k) return c.v; }
      const r = await lerJson(B.raiz, cam);
      const v = { colunas: r.v.colunas || null, registros: r.v.registros || {} };
      idb.gravar("fatias", ck(f), { k: r.k, v });
      return v;
    }

    /* ---------- alterações pendentes ---------- */
    // lista os nomes das alterações que ainda não entraram no consolidado (só as pastas de mês que existem: normalmente 1 ou 2)
    B.listarPendentes = async (indice) => {
      indice = indice || await B.indice();
      const aplic = new Set(indice.aplicados || []), nomes = [];
      let alt; try { alt = await dir(B.raiz, ["_alteracoes"]); } catch (e) { return nomes; }
      const meses = [];
      for await (const e of alt.values()) if (e.kind === "directory" && /^\d{4}-\d{2}$/.test(e.name)) meses.push(e);
      for (const m of meses) for await (const e of m.values()) if (e.kind === "file" && /\.json$/i.test(e.name) && !aplic.has(e.name)) nomes.push(e.name);
      return nomes.sort();
    };
    async function lerDoc(nome){
      const c = await idb.ler("docs", ck(nome)); if (c) return c;
      const r = await lerJson(B.raiz, "_alteracoes/" + mesDoNome(nome) + "/" + nome);
      if (!r) return null;
      idb.gravar("docs", ck(nome), r.v);         // alteração nunca muda: fica guardada para sempre
      return r.v;
    }
    B.lerDocs = async nomes => { const out = []; for (let i = 0; i < nomes.length; i += 16) out.push(...await Promise.all(nomes.slice(i, i + 16).map(lerDoc))); return out; };
    // as que estão só na fila deste navegador (gravação ainda não chegou na pasta)
    async function daFila(){ const ks = (await idb.chaves("fila")).filter(k => String(k).indexOf(o.nome + "|") === 0); return (await idb.lerVarios("fila", ks)).filter(Boolean); }

    /* ---------- LER: estado atual das fatias pedidas ----------
       rapido=true: monta só com o que já está no navegador (não toca na pasta). Devolve null se faltar algo no cache.
       Sem rapido: confere a pasta (só o que mudou é lido de novo). */
    B.ler = async (filtro, rapido, base) => {
      const t0 = performance.now();
      let indice, nomes;
      if (rapido) {
        indice = await B.indiceDoCache(); const l = await idb.ler("listas", ck("#pendentes"));
        if (!indice || !l) return null; nomes = l;
      } else { indice = await B.indice(); nomes = await B.listarPendentes(indice); idb.gravar("listas", ck("#pendentes"), nomes); }
      const fatias = Object.keys(indice.fatias || {}).filter(filtro);
      const docs = (await B.lerDocs(nomes)).filter(Boolean);
      const fila = await daFila(), nomesSet = new Set(nomes);
      fila.forEach(d => { if (!nomesSet.has(d.nomeArquivo)) docs.push(d); });
      docs.sort((a, b) => String(a.nomeArquivo).localeCompare(String(b.nomeArquivo)));
      const est = {};
      if (rapido) {
        const cs = await idb.lerVarios("fatias", fatias.map(ck));
        if (cs.some(c => !c)) return null;
        fatias.forEach((f, i) => est[f] = { colunas: cs[i].v.colunas ? cs[i].v.colunas.slice() : null, registros: Object.assign({}, cs[i].v.registros) });
      } else {
        const lidas = [];
        for (let i = 0; i < fatias.length; i += 12) lidas.push(...await Promise.all(fatias.slice(i, i + 12).map(f => fatiaDaPasta(f, true))));
        fatias.forEach((f, i) => est[f] = { colunas: lidas[i].colunas ? lidas[i].colunas.slice() : null, registros: Object.assign({}, lidas[i].registros) });
      }
      // base = estado de partida quando a parte pedida ainda não tem consolidado (ex.: obra ainda não migrada: vem do arquivo antigo)
      const semConsolidado = !fatias.length;
      if (semConsolidado && base) Object.keys(base).forEach(f => est[f] = { colunas: base[f].colunas ? base[f].colunas.slice() : null, registros: Object.assign({}, base[f].registros) });
      let nOps = 0;
      for (const d of docs) for (const op of d.ops || []) {
        if (!filtro(op.f)) continue;
        if (!est[op.f]) est[op.f] = { colunas: null, registros: {} };
        aplicarOp(est[op.f], op, d.colunas); nOps++;
      }
      return { fatias: est, indice, semConsolidado, pendentes: docs.map(d => ({ nome: d.nomeArquivo, quem: d.quem, quando: d.quando, descricao: d.descricao, grupo: d.grupo || "" })), nOps, ms: Math.round(performance.now() - t0), doCache: !!rapido };
    };

    /* ---------- GRAVAR: um arquivo pequeno ---------- */
    B.gravar = async (ops, descricao, extra) => {
      if (!ops || !ops.length) return null;
      const agora = new Date(), quem = B.quem() || "";
      const nome = carimbo(agora) + "_" + limpaQuem(quem) + "_" + idCurto() + ".json";
      const doc = Object.assign({ formato: FORMATO_ALT, banco: o.nome, nomeArquivo: nome, quem: quem || "sem login", quando: agora.toISOString(), descricao: descricao || "" }, extra || {}, { ops });
      await idb.gravar("fila", ck(nome), doc);                    // 1º no navegador: não se perde se a pasta falhar
      const envio = enviar(doc);
      return { nome, envio };
    };
    async function enviar(doc){
      const t0 = performance.now();
      try {
        const bytes = await gravarTexto(B.raiz, "_alteracoes/" + mesDoNome(doc.nomeArquivo) + "/" + doc.nomeArquivo, JSON.stringify(doc));
        await idb.gravar("docs", ck(doc.nomeArquivo), doc);
        await idb.apagar("fila", ck(doc.nomeArquivo));
        const l = await idb.ler("listas", ck("#pendentes")) || []; if (l.indexOf(doc.nomeArquivo) < 0) { l.push(doc.nomeArquivo); l.sort(); idb.gravar("listas", ck("#pendentes"), l); }
        return { ok: true, bytes, ms: Math.round(performance.now() - t0) };
      } catch (e) {
        B.avisar("erro", "Não foi possível gravar a alteração na pasta (" + (e.message || e.name) + "). Ela está guardada neste navegador e será enviada novamente em 30 segundos. Não feche o navegador até aparecer \"gravada\".");
        agendarReenvio();
        return { ok: false, erro: e.message || e.name };
      }
    }
    let reenvio = null;
    function agendarReenvio(){ if (reenvio) return; reenvio = setTimeout(async () => { reenvio = null; await B.reenviar(); }, 30000); }
    B.reenviar = async () => {
      const fila = await daFila(); let ok = 0;
      for (const d of fila.sort((a, b) => a.nomeArquivo.localeCompare(b.nomeArquivo))) { const r = await enviar(d); if (r.ok) ok++; else return ok; }
      if (ok) B.avisar("ok", ok + " alteração(ões) que estavam aguardando foram gravadas na pasta.");
      return ok;
    };
    B.naFila = async () => (await daFila()).length;

    /* ---------- CONSOLIDAR ---------- */
    B.souConsolidador = async () => {
      const ind = await B.indice().catch(() => null);
      const quem = limpaQuem(B.quem()).toLowerCase(), alvo = limpaQuem((ind && ind.consolidador) || BL.CONSOLIDADOR_PADRAO).toLowerCase();
      return !!quem && quem === alvo;
    };
    B.precisaConsolidar = async () => {
      const ind = await B.indice(), nomes = await B.listarPendentes(ind);
      if (!nomes.length) return false;
      if (nomes.length > BL.LIMITE_PENDENTES) return true;
      const m = nomes[0].match(/^(\d{4})-(\d\d)-(\d\d)T(\d\d)-(\d\d)/);
      return !!m && (Date.now() - new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]).getTime()) > BL.LIMITE_HORAS * 3600000;
    };
    // automática: só no computador do consolidador e só quando precisa. Não espera: roda em segundo plano.
    B.consolidarSePreciso = async () => {
      try { if (!(await B.souConsolidador()) || !(await B.precisaConsolidar())) return null; return await B.consolidar(); }
      catch (e) { return { erro: e.message }; }
    };
    B.consolidar = async (opc) => {
      opc = opc || {};
      const trabalho = async () => {
        const t0 = performance.now();
        const ind = JSON.parse(JSON.stringify(await B.indice(true)));
        const nomes = await B.listarPendentes(ind);
        if (!nomes.length && !opc.arquivar) return { fatias: 0, alteracoes: 0, ms: 0, nada: true };
        const docs = [];
        for (const n of nomes) { const d = await lerJson(B.raiz, "_alteracoes/" + mesDoNome(n) + "/" + n); if (d) { d.v.nomeArquivo = n; docs.push(d.v); } }
        const porFatia = {};
        for (const d of docs) for (const op of d.ops || []) (porFatia[op.f] = porFatia[op.f] || []).push([op, d.colunas]);
        let bytes = 0;
        for (const f of Object.keys(porFatia)) {
          const atual = await lerJson(B.raiz, caminhoFatia(f));
          const est = { colunas: atual && atual.v.colunas ? atual.v.colunas.slice() : null, registros: atual ? atual.v.registros || {} : {} };
          for (const [op, cols] of porFatia[f]) aplicarOp(est, op, cols);
          const n = Object.keys(est.registros).length;
          const texto = JSON.stringify(Object.assign({ formato: FORMATO_FATIA, banco: o.nome, fatia: f, atualizadoEm: new Date().toISOString(), n }, est.colunas ? { colunas: est.colunas } : {}, { registros: est.registros }));
          const b = await gravarTexto(B.raiz, caminhoFatia(f), texto); bytes += b;
          idb.gravar("fatias", ck(f), { k: await marcaDe(B.raiz, caminhoFatia(f)), v: est });   // o navegador já fica com a fatia nova
          ind.fatias[f] = Object.assign({}, ind.fatias[f] || {}, { n, bytes: b, em: new Date().toISOString() });
          if (o.resumoFatia) Object.assign(ind.fatias[f], o.resumoFatia(f, est));
        }
        // última alteração de cada grupo (ex.: cada obra), para as listas mostrarem a data sem abrir nada
        ind.grupos = ind.grupos || {};
        for (const d of docs) if (d.grupo) { const g = ind.grupos[d.grupo]; if (!g || d.quando > g.ultima) ind.grupos[d.grupo] = { ultima: d.quando, por: d.quem }; }
        ind.aplicados = Array.from(new Set((ind.aplicados || []).concat(nomes))).sort();
        if (nomes.length) ind.consolidadoAte = nomes[nomes.length - 1] > (ind.consolidadoAte || "") ? nomes[nomes.length - 1] : ind.consolidadoAte;
        ind.consolidadoEm = new Date().toISOString(); ind.consolidadoPor = B.quem() || "";
        await gravarIndice(ind);
        const arq = await arquivarMeses(ind);
        const r = { fatias: Object.keys(porFatia).length, alteracoes: nomes.length, bytes, arquivados: arq, ms: Math.round(performance.now() - t0) };
        return r;
      };
      // um consolidador por vez, mesmo com duas abas abertas
      if (navigator.locks) return navigator.locks.request("bancoLeve:" + o.nome, { ifAvailable: true }, l => l ? trabalho() : { ocupado: true });
      return trabalho();
    };
    async function gravarIndice(ind){
      ind.formato = FORMATO_INDICE; ind.banco = o.nome;
      ind.totalRegistros = Object.values(ind.fatias).reduce((s, x) => s + (x.n || 0), 0);
      ind.totalBytes = Object.values(ind.fatias).reduce((s, x) => s + (x.bytes || 0), 0);
      await gravarTexto(B.raiz, "_consolidado/indice.json", JSON.stringify(ind, null, 1));
      indiceMem = ind;
      idb.gravar("fatias", ck("#indice"), { k: await marcaDe(B.raiz, "_consolidado/indice.json"), v: ind });
    }
    B.gravarIndice = gravarIndice;
    /* mês fechado: junta as alterações do mês em _alteracoes\_arquivo\AAAA-MM.json e tira os arquivos pequenos.
       Só meses anteriores ao atual, a partir do dia 3 do mês seguinte, e só se TODAS as alterações do mês já estão no consolidado. */
    async function arquivarMeses(ind){
      const feitos = [];
      let alt; try { alt = await dir(B.raiz, ["_alteracoes"]); } catch (e) { return feitos; }
      const hoje = new Date(), atual = hoje.getFullYear() + "-" + z(hoje.getMonth() + 1);
      if (hoje.getDate() < 3) return feitos;
      const aplic = new Set(ind.aplicados || []);
      const meses = []; for await (const e of alt.values()) if (e.kind === "directory" && /^\d{4}-\d{2}$/.test(e.name) && e.name < atual) meses.push(e);
      for (const m of meses) {
        const arqs = []; for await (const e of m.values()) if (e.kind === "file" && /\.json$/i.test(e.name)) arqs.push(e.name);
        if (arqs.some(n => !aplic.has(n))) continue;
        const ant = await lerJson(B.raiz, "_alteracoes/_arquivo/" + m.name + ".json");
        const lista = ant ? ant.v.alteracoes || [] : [], ja = new Set(lista.map(d => d.nomeArquivo));
        for (const n of arqs.sort()) if (!ja.has(n)) { const d = await lerJson(B.raiz, "_alteracoes/" + m.name + "/" + n); if (d) { d.v.nomeArquivo = n; lista.push(d.v); } }
        lista.sort((a, b) => a.nomeArquivo.localeCompare(b.nomeArquivo));
        await gravarTexto(B.raiz, "_alteracoes/_arquivo/" + m.name + ".json", JSON.stringify({ formato: "banco-leve-mes-1", banco: o.nome, mes: m.name, n: lista.length, alteracoes: lista }));
        // conferido o arquivo do mês, os pequenos saem (vão para a lixeira do OneDrive)
        const conf = await lerJson(B.raiz, "_alteracoes/_arquivo/" + m.name + ".json");
        if (!conf || conf.v.alteracoes.length < arqs.length) continue;
        for (const n of arqs) { try { await m.removeEntry(n); } catch (e) {} }
        try { await alt.removeEntry(m.name); } catch (e) {}
        ind.aplicados = (ind.aplicados || []).filter(n => mesDoNome(n) !== m.name);
        ind.meses = ind.meses || {}; ind.meses[m.name] = { arquivado: new Date().toISOString(), alteracoes: lista.length };
        feitos.push(m.name);
      }
      if (feitos.length) await gravarIndice(ind);
      return feitos;
    }

    /* ---------- MIGRAR: grava fatias de uma vez (usado na 1ª vez, a partir do banco antigo) ---------- */
    B.gravarFatias = async (mapa, extraIndice) => {
      const ind = JSON.parse(JSON.stringify(await B.indice(true)));
      let bytes = 0;
      for (const f of Object.keys(mapa)) {
        const est = mapa[f], n = Object.keys(est.registros).length;
        const b = await gravarTexto(B.raiz, caminhoFatia(f), JSON.stringify(Object.assign({ formato: FORMATO_FATIA, banco: o.nome, fatia: f, atualizadoEm: new Date().toISOString(), n }, est.colunas ? { colunas: est.colunas } : {}, { registros: est.registros })));
        bytes += b;
        idb.gravar("fatias", ck(f), { k: await marcaDe(B.raiz, caminhoFatia(f)), v: { colunas: est.colunas || null, registros: est.registros } });
        ind.fatias[f] = Object.assign({ n, bytes: b, em: new Date().toISOString() }, o.resumoFatia ? o.resumoFatia(f, est) : {});
      }
      Object.assign(ind, extraIndice || {});
      if (!ind.consolidadoEm) ind.consolidadoEm = new Date().toISOString();
      await gravarIndice(ind);
      return { fatias: Object.keys(mapa).length, bytes };
    };

    /* ---------- para a TI: tudo junto, só quando pedido ---------- */
    B.completo = async () => {
      const r = await B.ler(() => true);
      return { formato: "banco-leve-completo-1", banco: o.nome, geradoEm: new Date().toISOString(), consolidadoAte: r.indice.consolidadoAte,
        alteracoesPendentesIncluidas: r.pendentes.length, fatias: r.fatias };
    };

    /* ---------- situação (tela de administração) ---------- */
    B.situacao = async () => {
      const ind = await B.indice(true), nomes = await B.listarPendentes(ind);
      return { banco: o.nome, consolidadoAte: ind.consolidadoAte, consolidadoEm: ind.consolidadoEm, consolidadoPor: ind.consolidadoPor || "", consolidador: ind.consolidador || BL.CONSOLIDADOR_PADRAO,
        pendentes: nomes.length, maisAntiga: nomes[0] || "", naFila: await B.naFila(), fatias: ind.fatias || {}, meses: ind.meses || {},
        totalRegistros: ind.totalRegistros || 0, totalBytes: ind.totalBytes || 0, existe: !!(await marcaDe(B.raiz, "_consolidado/indice.json")) };
    };
    return B;
  };
})();
