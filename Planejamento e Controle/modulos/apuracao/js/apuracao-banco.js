/* =====================================================================
   APURAÇÃO NO BANCO LEVE (07/12/2026, pedido do Felipe) — usa ../../js/banco-leve.js e ../../js/comum.js
   Antes: cada "Salvar apuração" reescrevia Apuracao_OBRA.json inteiro (até 8 MB).
   Agora: cada "Salvar" cria UM arquivo pequeno em Apuracoes\_alteracoes\AAAA-MM\ só com as linhas que mudaram.
   Consolidado: Apuracoes\_consolidado\<OBRA>\<AAAA-MM>.json (mês do lançamento no SAP: Ano + Período, que nunca muda)
                e <OBRA>\_obra.json (nome, colunas, notas do mês e marca do arquivo antigo).
   Ordem das linhas: cada linha guarda "_seq" (número fixo dado na 1ª vez); a tela ordena por ele, como antes.
   Arquivo antigo Apuracao_OBRA.json: continua na pasta e NÃO é mais reescrito por esta tela. Se a tela oficial
   (ou a Carga inicial) gravar nele depois, a diferença entra sozinha como uma alteração ("trazido do arquivo antigo").
   Objeto: window.ApuBanco.
   ===================================================================== */
(function(){
  const NOME = "apuracao", SEQ = "_seq";
  const A = window.ApuBanco = {};
  let banco = null, raiz = null;
  const pad = n => String(n).padStart(2, "0");
  const slug = A.slug = obra => baseHistorico(obra).replace(/^Apuracao_/, "");
  const META = s => s + "/_obra";
  const doGrupo = s => f => f.indexOf(s + "/") === 0;

  function resumoFatia(f, est){
    if (/\/_obra$/.test(f) || !est.colunas) return {};
    const i = est.colunas.indexOf("Valor"); let t = 0;
    for (const k in est.registros) t += Number(est.registros[k][i]) || 0;
    return { total: Math.round(t * 100) / 100 };
  }
  A.banco = (pasta, avisar) => {
    if (!banco || raiz !== pasta) { raiz = pasta; banco = BancoLeve.banco({ nome: NOME, pasta, avisar, resumoFatia }); }
    return banco;
  };
  const per = p => { const n = parseInt(p, 10); return isFinite(n) ? pad(n) : (p ? String(p).trim() : "00"); };
  const fatiaDe = (s, l, iAno, iPer) => s + "/" + (l[iAno] ? String(l[iAno]).trim() : "0000") + "-" + per(l[iPer]);
  const notasLimpas = n => { const o = {}; Object.keys(n || {}).filter(k => String(n[k] || "").trim()).sort().forEach(k => o[k] = String(n[k]).trim()); return o; };

  /* histórico (formato do Apuracao_OBRA.json) → fatias */
  A.agrupar = (obra, hist, legadoData) => {
    const s = slug(obra), cols = hist.colunas.concat([SEQ]);
    const iCh = hist.colunas.indexOf("Chave"), iAno = hist.colunas.indexOf("Ano"), iPer = hist.colunas.indexOf("Período");
    const mapa = {};
    hist.linhas.forEach((l, k) => {
      const f = fatiaDe(s, l, iAno, iPer);
      (mapa[f] = mapa[f] || { colunas: cols, registros: {} }).registros[l[iCh]] = l.concat([k + 1]);
    });
    mapa[META(s)] = { colunas: null, registros: { meta: { obra: hist.obra || obra, colunas: hist.colunas, legado: { data: legadoData || 0, salvoEm: hist.salvoEm || "" } }, notas: notasLimpas(hist.notas) } };
    return mapa;
  };

  /* fatias → histórico + "linha de base" (para saber depois o que mudou) */
  function montar(s, fatias){
    const m = fatias[META(s)], meta = m && m.registros.meta;
    const fs = Object.keys(fatias).filter(f => f !== META(s));
    if (!meta && !fs.some(f => Object.keys(fatias[f].registros).length)) return null;
    let cols = meta ? meta.colunas : null;
    if (!cols) { cols = []; fs.forEach(f => (fatias[f].colunas || []).forEach(c => { if (c !== SEQ && cols.indexOf(c) < 0) cols.push(c); })); }
    const lin = [], base = new Map(); let maxSeq = 0;
    for (const f of fs.sort()) {
      const e = fatias[f], iSeq = e.colunas.indexOf(SEQ), mapa = cols.map(c => e.colunas.indexOf(c));
      for (const id in e.registros) {
        const r = e.registros[id], l = mapa.map(j => j < 0 || r[j] === undefined ? null : r[j]), seq = +r[iSeq] || 0;
        lin.push([seq, l]); base.set(id, { f, l, seq });   // a linha fica guardada como está; só vira texto na hora de comparar (Salvar)
        if (seq > maxSeq) maxSeq = seq;
      }
    }
    lin.sort((a, b) => a[0] - b[0]);
    const notas = m ? notasLimpas(m.registros.notas) : {};
    return { historico: { formato: FORMATO_HISTORICO, obra: meta ? meta.obra : s, colunas: cols, linhas: lin.map(x => x[1]), notas },
      base: { colunas: cols, mapa: base, maxSeq, notas, temMeta: !!meta, legado: meta ? meta.legado : null } };
  }

  /* o que mudou entre a base e as linhas novas → ops (só as linhas/campos diferentes) */
  A.diferenca = (obra, colunas, linhas, notas, base, legado) => {
    const s = slug(obra), iCh = colunas.indexOf("Chave"), iAno = colunas.indexOf("Ano"), iPer = colunas.indexOf("Período");
    const ops = [], vistos = new Set(), mesmasCols = JSON.stringify(colunas) === JSON.stringify(base.colunas);
    let seq = base.maxSeq, novas = 0, mudadas = 0, tiradas = 0;
    for (const l of linhas) {
      const id = l[iCh], f = fatiaDe(s, l, iAno, iPer), b = base.mapa.get(id);
      if (id == null || vistos.has(id)) continue;
      vistos.add(id);
      if (!b) { ops.push({ f, id, poe: l.concat([++seq]) }); novas++; continue; }
      if (b.f !== f) { ops.push({ f: b.f, id, tira: 1 }, { f, id, poe: l.concat([b.seq]) }); mudadas++; continue; }
      const bs = b.s || JSON.stringify(b.l);
      if (mesmasCols && JSON.stringify(l) === bs) continue;
      const antes = b.l || JSON.parse(b.s), campos = {};
      colunas.forEach((c, j) => { const ia = base.colunas.indexOf(c), va = ia < 0 ? null : antes[ia]; if (JSON.stringify(va) !== JSON.stringify(l[j])) campos[c] = l[j]; });
      if (Object.keys(campos).length) { ops.push({ f, id, campos }); mudadas++; }
    }
    for (const [id, b] of base.mapa) if (!vistos.has(id)) { ops.push({ f: b.f, id, tira: 1 }); tiradas++; }
    const nl = notasLimpas(notas);
    if (JSON.stringify(nl) !== JSON.stringify(base.notas || {})) ops.push({ f: META(s), id: "notas", poe: nl });
    if (!base.temMeta || !mesmasCols || legado) ops.push({ f: META(s), id: "meta", poe: { obra, colunas, legado: legado || base.legado || null } });
    return { ops, novas, mudadas, tiradas, maxSeq: seq };
  };
  // nova base depois de gravar (o próximo Salvar compara com o que acabou de ser gravado)
  A.novaBase = (obra, colunas, linhas, notas, antiga, maxSeq, legado) => {
    const s = slug(obra), iCh = colunas.indexOf("Chave"), iAno = colunas.indexOf("Ano"), iPer = colunas.indexOf("Período"), mapa = new Map();
    let seq = maxSeq;
    for (const l of linhas) { const id = l[iCh]; if (id == null || mapa.has(id)) continue; const b = antiga.mapa.get(id); mapa.set(id, { f: fatiaDe(s, l, iAno, iPer), l, seq: b ? b.seq : ++seq }); }
    return { colunas: colunas.slice(), mapa, maxSeq: Math.max(seq, maxSeq), notas: notasLimpas(notas), temMeta: true, legado: legado || antiga.legado };
  };

  /* arquivo antigo da obra (Apuracao_OBRA.json): lido com cache (só lê de novo se mudou) */
  async function lerLegado(pasta, obra){
    let fh; try { fh = await pasta.getFileHandle(baseHistorico(obra) + ".json"); } catch (e) { return null; }
    const f = await fh.getFile(), k = f.size + "|" + f.lastModified, ch = "apuracao|#legado|" + slug(obra);
    const c = await BancoLeve.idb.ler("fatias", ch);
    if (c && c.k === k) return { hist: c.v, data: f.lastModified };
    const t = await f.text(), hist = JSON.parse(t.charCodeAt(0) === 0xFEFF ? t.slice(1) : t);
    BancoLeve.idb.gravar("fatias", ch, { k, v: hist });
    return { hist, data: f.lastModified };
  }
  A.lerLegado = lerLegado;

  /* ABRIR a obra. rapido = só cache do navegador (null se não houver). Devolve { info, base, data, notas, assinatura, ms } */
  A.carregar = async (pasta, obra, rapido, avisar) => {
    const t0 = performance.now(), B = A.banco(pasta, avisar), s = slug(obra);
    let r = await B.ler(doGrupo(s), !!rapido);
    if (!r) return null;
    let legadoData = 0;
    if (r.semConsolidado && !rapido) {          // obra ainda não migrada: o arquivo antigo é a base
      const lg = await lerLegado(pasta, obra);
      if (lg) { r = await B.ler(doGrupo(s), false, A.agrupar(obra, lg.hist, lg.data)); legadoData = lg.data; }
    } else if (r.semConsolidado && rapido) {
      const c = await BancoLeve.idb.ler("fatias", "apuracao|#legado|" + s);
      if (!c) return null;
      r = await B.ler(doGrupo(s), true, A.agrupar(obra, c.v, +c.k.split("|")[1]));
      if (!r) return null;
    }
    const m = montar(s, r.fatias);
    // data da última apuração: arquivo antigo, última consolidada da obra e alterações ainda pendentes da obra
    const daObra = r.pendentes.filter(p => p.grupo === s);
    const datas = [legadoData, (r.indice.grupos && r.indice.grupos[s]) ? Date.parse(r.indice.grupos[s].ultima) : 0];
    for (const d of daObra) datas.push(Date.parse(d.quando) || 0);
    if (m && m.base.legado && m.base.legado.data) datas.push(m.base.legado.data);
    return { info: m ? { tipo: "extracao", aba: "Apuracao", linhas: [m.historico.colunas.slice()].concat(m.historico.linhas), cab: 0, notas: m.historico.notas } : null,
      base: m ? m.base : { colunas: [], mapa: new Map(), maxSeq: 0, notas: {}, temMeta: false, legado: null },
      data: Math.max(0, ...datas.filter(x => isFinite(x))), pendentes: daObra,
      assinatura: (r.indice.consolidadoEm || "") + "|" + daObra.map(p => p.nome).join(","), doCache: !!rapido, ms: Math.round(performance.now() - t0) };
  };

  /* o arquivo antigo foi gravado depois (tela oficial / Carga inicial)? traz a diferença como uma alteração */
  A.conferirLegado = async (pasta, obra, base, avisar) => {
    if (!base || !base.temMeta) return null;
    let f; try { f = await (await pasta.getFileHandle(baseHistorico(obra) + ".json")).getFile(); } catch (e) { return null; }
    const ant = base.legado && base.legado.data || 0;
    if (f.lastModified <= ant + 5000) return null;
    const lg = await lerLegado(pasta, obra);
    const legado = { data: lg.data, salvoEm: lg.hist.salvoEm || "" };
    const d = A.diferenca(obra, lg.hist.colunas, lg.hist.linhas, lg.hist.notas, base, legado);
    const g = await A.banco(pasta, avisar).gravar(d.ops, "Trazido do arquivo antigo " + baseHistorico(obra) + ".json (gravado fora desta tela em " + new Date(lg.data).toLocaleString("pt-BR") + ")", { grupo: slug(obra), colunas: lg.hist.colunas.concat([SEQ]) });
    if (g) await g.envio;
    return d;
  };

  /* SALVAR: só o que mudou, num arquivo pequeno. Não espera a pasta: devolve { nome, envio (promessa), resumo } */
  A.salvar = async (pasta, obra, colunas, linhas, notas, base, avisar, quemTexto) => {
    const t0 = performance.now();
    const d = A.diferenca(obra, colunas, linhas, notas, base, null);
    const novaBase = A.novaBase(obra, colunas, linhas, notas, base, d.maxSeq);
    const ms = Math.round(performance.now() - t0);
    if (!d.ops.length) return { nada: true, base: novaBase, ms };
    const desc = (quemTexto || "Salvou a apuração") + " de " + obra + ": " + [d.novas ? d.novas + " linha(s) nova(s)" : "", d.mudadas ? d.mudadas + " alterada(s)" : "", d.tiradas ? d.tiradas + " removida(s)" : ""].filter(Boolean).join(", ") || "notas do mês ou lista de colunas";
    const g = await A.banco(pasta, avisar).gravar(d.ops, desc, { grupo: slug(obra), colunas: colunas.concat([SEQ]) });
    return { nome: g.nome, envio: g.envio, base: novaBase, novas: d.novas, mudadas: d.mudadas, tiradas: d.tiradas, nOps: d.ops.length, ms };
  };

  /* MIGRAR (1ª vez): Apuracao_OBRA.json → fatias. Só onde ainda não há consolidado da obra. */
  A.migrarObra = async (pasta, obra, avisar) => {
    const B = A.banco(pasta, avisar), s = slug(obra), ind = await B.indice(true);
    if (Object.keys(ind.fatias || {}).some(doGrupo(s))) return { ja: true };
    const lg = await lerLegado(pasta, obra); if (!lg) return { semArquivo: true };
    const mapa = A.agrupar(obra, lg.hist, lg.data);
    const r = await B.gravarFatias(mapa);
    return { linhas: lg.hist.linhas.length, fatias: r.fatias, bytes: r.bytes };
  };
  // obras com arquivo antigo na pasta (nome da obra = o que está dentro do arquivo)
  A.obrasLegado = async (pasta) => {
    const l = [];
    for await (const e of pasta.values()) if (e.kind === "file" && /^Apuracao_.+\.json$/i.test(e.name)) l.push(e);
    const out = [];
    for (const e of l) { const f = await e.getFile(); let obra = e.name.replace(/^Apuracao_|\.json$/gi, "").replace(/_/g, " "); try { const t = await f.slice(0, 400).text(), m = t.match(/"obra"\s*:\s*"([^"]+)"/); if (m) obra = JSON.parse('"' + m[1] + '"'); } catch (x) {} out.push({ obra, nome: e.name, bytes: f.size, data: f.lastModified }); }
    return out.sort((a, b) => a.obra.localeCompare(b.obra, "pt-BR"));
  };
})();
