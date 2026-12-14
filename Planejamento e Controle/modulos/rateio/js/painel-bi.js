/* =====================================================================
   RATEIO BACKOFFICE — aba "Rateio Produção" (histórico e detalhamento)
   + BASE DO POWER BI no mesmo formato da Calculadora antiga (aba dDadosBI)

   O QUE É: a página "Rateio Produção" do Power BI (Painel Gestão de Obras),
   desenhada aqui com os dados que a ferramenta já tem em Banco de dados\Rateio Backoffice\meses.
   • R$/unidade = Rateio backoffice ÷ unidades (lotes das obras que entram no Operacional)
   • Atributos = Analistas, Imobilizados, Obras concluídas, Projetos p/ lançamento e Rateio backoffice
   O Power BI lê a aba "dDadosBI" de cada Calculadora (7 linhas por mês: data, rótulo, valor).
   O botão "Gerar base do Power BI" cria esse arquivo (1 aba, mesmas 7 linhas) e salva na pasta
   "Calculadora Backoffice" (Pública) — ou baixa, se a pasta não estiver conectada.
   Nada é gravado sem clique. Mês que já tem arquivo na pasta NÃO é gravado de novo
   (o Power BI soma os dois arquivos do mês: foi o que dobrou setembro).
   ===================================================================== */

// rótulos EXATOS da aba dDadosBI da Calculadora antiga (o Power BI renomeia depois; não mexer)
const RP_BI_ROTULOS = ["R$ / UNIDADE", "QUANT. UNIDADE", "ANALISTAS PLANEJAMENTO (CUSTOS INDIRETO OBRA):", "IMOBILIZADOS (RETROESCAVADEIRA, CUSTO DIRETO OBRA):", "PROJETOS PARA LANÇAMENTO:", "OBRAS CONCLUÍDAS:", "RATEIO BACKOFFICE"];
// ordem e nomes como aparecem na página do Power BI
const RP_ATRIB = [
  { k: "analistas", nome: "Analistas Planejamento", linha: "ANALISTAS PLANEJAMENTO (CUSTOS INDIRETO OBRA)", cor: "#079D56" },
  { k: "imobilizados", nome: "Equip. Imobilizados", linha: "IMOBILIZADOS (CUSTO DIRETO OBRA)", cor: "#0D4130" },
  { k: "obrasConcluidas", nome: "Obras Concluídas", linha: "OBRAS CONCLUÍDAS", cor: "#9AA5A0" },
  { k: "projetosLanc", nome: "Projetos Lançamentos", linha: "PROJETOS LANÇAMENTOS", cor: "#7FBF9C" },
  { k: "rateio", nome: "Rateio Backoffice", linha: "RATEIO BACKOFFICE", cor: "#F7941D" }
];

const rpMoeda = (v, d) => "R$ " + fmtR(v, d == null ? 2 : d);

// as 7 linhas do mês, na ordem da dDadosBI
function rpValores(d){
  const op = d.operacional || {}, r = d.resumo || {};
  const un = op.unidades != null ? op.unidades : (op.obras || []).filter(o => o.entra).reduce((s, o) => s + (o.lotes || 0), 0);
  const rs = op.rsUnid != null ? op.rsUnid : (un ? (r.rateio || 0) / un : 0);
  return [rs, un, r.analistas || 0, r.imobilizados || 0, r.projetosLanc || 0, r.obrasConcluidas || 0, r.rateio || 0];
}
// meses do ano da barra: fechados (e os em aberto só se a pessoa marcar)
function rpLista(){
  const ano = S.mes.slice(0, 4);
  return Object.keys(S.meses).sort().filter(k => k.slice(0, 4) === ano).map(k => ({ k, d: S.meses[k] }))
    .filter(x => !x.d.semCusto && (!aberto(x.d) || S.rpAberto))
    .map(x => { const v = rpValores(x.d), m = +x.k.slice(5, 7) - 1;
      return { k: x.k, d: x.d, rs: v[0], un: v[1], a: { analistas: v[2], imobilizados: v[3], projetosLanc: v[4], obrasConcluidas: v[5], rateio: v[6] },
        rot: MESES[m] + "/" + x.k.slice(2, 4), rotL: MESES[m] + "/" + x.k.slice(0, 4), ab: aberto(x.d) }; });
}
const rpMedia = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0;

/* ---------- gráfico de área em SVG (sem biblioteca) ---------- */
function rpPasso(m){ const p = Math.pow(10, Math.floor(Math.log10(m))), f = m / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; }
function rpGrafico(pts, o){
  const W = 640, H = 196, ml = 46, mr = 20, mt = 30, mb = 30, n = pts.length;
  const maxV = Math.max(1, ...pts.map(p => p.v), o.media || 0), passo = rpPasso(maxV * 1.15 / 4), topo = Math.ceil(maxV * 1.12 / passo) * passo;
  const x = i => n === 1 ? ml + (W - ml - mr) / 2 : ml + (W - ml - mr) * i / (n - 1), y = v => mt + (H - mt - mb) * (1 - v / topo), yb = y(0);
  const larg = n === 1 ? 80 : (W - ml - mr) / (n - 1);
  let s = `<svg class="rp-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.titulo)}"><defs><linearGradient id="rpg-${o.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${o.cor}" stop-opacity=".34"/><stop offset="1" stop-color="${o.cor}" stop-opacity=".03"/></linearGradient></defs>`;
  for (let t = 0; t <= topo + passo / 1000; t += passo) s += `<line x1="${ml}" x2="${W - mr}" y1="${y(t)}" y2="${y(t)}" class="rp-grid"/><text x="${ml - 8}" y="${y(t) + 4}" text-anchor="end" class="rp-eixo">${o.fmtEixo(t)}</text>`;
  if (n > 1) s += `<path d="M${x(0)},${yb} ${pts.map((p, i) => `L${x(i)},${y(p.v)}`).join(" ")} L${x(n - 1)},${yb} Z" fill="url(#rpg-${o.id})"/>`;
  s += `<polyline points="${pts.map((p, i) => x(i) + "," + y(p.v)).join(" ")}" fill="none" stroke="${o.cor}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>`;
  if (o.media != null) s += `<line x1="${ml}" x2="${W - mr}" y1="${y(o.media)}" y2="${y(o.media)}" class="rp-media"/><text x="${W - mr}" y="${y(o.media) + 15}" text-anchor="end" class="rp-media-t">média ${o.fmtV(o.media)}</text>`;
  pts.forEach((p, i) => {
    const sel = p.k === o.sel;
    s += `<g class="rp-pt ${sel ? "sel" : ""}" data-rp-mes="${p.k}"><rect x="${x(i) - larg / 2}" y="${mt - 14}" width="${larg}" height="${H - mt - mb + 14}" fill="transparent"/>` +
      (sel ? `<line x1="${x(i)}" x2="${x(i)}" y1="${mt - 6}" y2="${yb}" class="rp-sel"/>` : "") +
      `<circle cx="${x(i)}" cy="${y(p.v)}" r="${sel ? 6.2 : 3.8}" fill="${sel ? o.cor : "#fff"}" stroke="${o.cor}" stroke-width="2.2"/>` +
      `<text x="${x(i)}" y="${y(p.v) - (sel ? 13 : 10)}" text-anchor="middle" class="rp-val ${sel ? "sel" : ""}">${o.fmtV(p.v)}</text>` +
      `<text x="${x(i)}" y="${H - 9}" text-anchor="middle" class="rp-eixo ${sel ? "sel" : ""}">${p.rot}</text><title>${p.rot} · ${o.fmtTitulo(p.v)}${p.ab ? " (mês em aberto)" : ""}</title></g>`;
  });
  return s + "</svg>";
}

/* ---------- a aba ---------- */
function telaPainelProducao(){
  const L = rpLista(), ano = S.mes.slice(0, 4);
  const barra = `<label class="rp-chk"><input type="checkbox" id="rpAberto" ${S.rpAberto ? "checked" : ""}> incluir meses em aberto</label>`;
  if (!L.length) return `<div class="rp"><div class="rp-topo"><div><h2>Rateio Produção</h2><p>Histórico e detalhamento · ${ano}</p></div></div><p class="muted" style="padding:18px">Nenhum mês fechado em ${ano}. ${barra}</p></div>`;
  const sel = L.find(x => x.k === S.mes) || L[L.length - 1], iSel = L.indexOf(sel), ant = iSel > 0 ? L[iSel - 1] : null;
  const mUn = rpMedia(L.map(x => x.un)), mRs = rpMedia(L.map(x => x.rs)), totRat = L.reduce((s, x) => s + x.a.rateio, 0);
  const dRs = ant ? sel.rs - ant.rs : null, dPct = ant && ant.rs ? dRs / ant.rs : null;
  const fechadoEm = sel.d.fechadoEm ? "fechado em " + new Date(sel.d.fechadoEm).toLocaleDateString("pt-BR") : sel.ab ? "mês em aberto" : "mês fechado";
  const gUn = rpGrafico(L.map(x => ({ k: x.k, rot: x.rot, v: x.un, ab: x.ab })), { id: "un", titulo: "Unidades por mês", cor: "#E8741A", media: mUn, sel: sel.k, fmtV: v => fmtR(v), fmtEixo: v => v >= 1000 ? fmtR(v / 1000) + " mil" : fmtR(v), fmtTitulo: v => fmtR(v) + " unidades" });
  const gRs = rpGrafico(L.map(x => ({ k: x.k, rot: x.rot, v: x.rs, ab: x.ab })), { id: "rs", titulo: "R$ por unidade por mês", cor: "#006B3F", media: mRs, sel: sel.k, fmtV: v => "R$ " + fmtR(v, 2), fmtEixo: v => "R$ " + fmtR(v), fmtTitulo: v => rpMoeda(v) + " por unidade" });
  const maxRs = Math.max(1, ...L.map(x => x.rs));
  let h = `<div class="rp">
  <div class="rp-topo"><svg class="rp-arcos" viewBox="0 0 420 120" aria-hidden="true"><path d="M420 0 C 330 0 330 60 250 60 S 170 120 90 120" fill="none" stroke="#7FD1A3" stroke-width="5" opacity=".45"/><path d="M420 22 C 350 22 350 70 285 70 S 215 120 150 120" fill="none" stroke="#F7941D" stroke-width="5" opacity=".55"/><path d="M420 44 C 372 44 372 82 330 82 S 285 120 240 120" fill="none" stroke="#F36AA2" stroke-width="5" opacity=".45"/></svg>
    <div><h2>Rateio Produção</h2><p>Histórico e detalhamento · ${ano} · ${L.length} ${L.length === 1 ? "mês" : "meses"}${L.some(x => x.ab) ? " (inclui mês em aberto)" : ""}</p></div>
    <span class="esp"></span><span class="rp-acoes">${barra}
      <button class="bt rp-bt" id="rpBiMes" title="Cria o arquivo no formato da Calculadora antiga (aba dDadosBI) e salva na pasta que o Power BI lê">⇩ Base do Power BI · ${sel.rotL}</button>
      <button class="bt rp-bt" id="rpBiAno" title="Um Excel só, com todos os meses do ano mostrados (para conferir ou trocar a fonte do Power BI)">⇩ Base do ano</button>
      <button class="bt rp-bt" id="rpBiPasta" title="Mostra, mês a mês, quantos arquivos o Power BI encontra na pasta (mais de um no mês dobra o valor)">Conferir pasta do Power BI</button>
      <button class="bt rp-bt" id="btnPdf" title="Imprimir / salvar em PDF">🖨 PDF</button></span></div>

  <div class="rp-kpis">
    <div class="rp-kpi rp-kpi--dest"><small>R$ por unidade · ${sel.rotL}</small><b>${rpMoeda(sel.rs)}</b>
      <span>${ant ? `<em class="${dRs > 0 ? "sobe" : "desce"}">${dRs > 0 ? "▲" : "▼"} ${rpMoeda(Math.abs(dRs))} (${dPct > 0 ? "+" : ""}${fmtR(dPct * 100, 1)}%)</em> vs ${ant.rot} · ` : ""}${fechadoEm}</span></div>
    <div class="rp-kpi"><small>Média R$/unidade</small><b>${rpMoeda(mRs)}</b><span>média simples dos ${L.length} meses</span></div>
    <div class="rp-kpi"><small>Média de unidades</small><b>${fmtR(mUn)}</b><span>lotes das obras no Operacional</span></div>
    <div class="rp-kpi"><small>Rateio backoffice no período</small><b>${rpMoeda(totRat, 0)}</b><span>soma dos ${L.length} meses</span></div>
  </div>

  <section class="rp-sec"><h3><i class="rp-ic">▤</i> Resumo</h3>
    <div class="rp-resumo">
      <table class="rp-tab rp-tab--mes"><thead><tr><th>Mês/Ano</th><th class="un">Unidades</th><th class="rs">R$/Unid.</th></tr></thead><tbody>
      ${L.map(x => `<tr class="${x.k === sel.k ? "sel" : ""} ${x.ab ? "ab" : ""}" data-rp-mes="${x.k}" title="Clique para destacar ${x.rotL}"><td>${MESES[+x.k.slice(5, 7) - 1]}/${x.k.slice(0, 4)}${x.ab ? ' <em>aberto</em>' : ""}</td><td class="n">${fmtR(x.un)}</td><td class="n rsb" style="--p:${Math.round(x.rs / maxRs * 100)}%"><span>${rpMoeda(x.rs)}</span></td></tr>`).join("")}
      </tbody><tfoot><tr><td>Média</td><td class="n">${fmtR(mUn)}</td><td class="n">${rpMoeda(mRs)}</td></tr></tfoot></table>
      <div class="rp-graficos">
        <div class="rp-graf"><h4>Unidades</h4><div class="rp-leg"><span><i style="background:#E8741A"></i>Unidades</span><span><i class="tr"></i>Média Unid.</span></div>${gUn}</div>
        <div class="rp-graf"><h4>R$/Unidade</h4><div class="rp-leg"><span><i style="background:#006B3F"></i>R$/Unidade</span><span><i class="tr"></i>Média R$/Unid.</span></div>${gRs}</div>
      </div>
    </div></section>

  <section class="rp-sec"><h3><i class="rp-ic">◧</i> Custo rateado <small>média por atributo no período</small></h3>
    <div class="rp-cards">${RP_ATRIB.map(a => { const m = rpMedia(L.map(x => x.a[a.k])); return `<div class="rp-card" style="--c:${a.cor}"><small>${a.nome}</small><b>${rpMoeda(m)}</b></div>`; }).join("")}</div>
    <div class="rp-mx"><table class="rp-tab rp-tab--mx"><thead><tr><th>Atributo</th>${L.map(x => `<th class="${x.k === sel.k ? "sel" : ""}">${x.rotL}</th>`).join("")}<th class="tot">Total</th><th class="tot">Média</th></tr></thead><tbody>
      ${RP_ATRIB.map(a => { const t = L.reduce((s, x) => s + x.a[a.k], 0); return `<tr class="${a.k === "rateio" ? "dest" : ""}"><th><i style="background:${a.cor}"></i>${a.linha}</th>${L.map(x => `<td class="n ${x.k === sel.k ? "sel" : ""}">${fmtR(x.a[a.k], 2)}</td>`).join("")}<td class="n tot">${fmtR(t, 2)}</td><td class="n tot">${fmtR(t / L.length, 2)}</td></tr>`; }).join("")}
      </tbody><tfoot><tr><th>Total</th>${L.map(x => `<td class="n ${x.k === sel.k ? "sel" : ""}">${fmtR(RP_ATRIB.reduce((s, a) => s + x.a[a.k], 0), 2)}</td>`).join("")}<td class="n tot">${fmtR(L.reduce((s, x) => s + RP_ATRIB.reduce((q, a) => q + x.a[a.k], 0), 0), 2)}</td><td class="n tot">${fmtR(L.reduce((s, x) => s + RP_ATRIB.reduce((q, a) => q + x.a[a.k], 0), 0) / L.length, 2)}</td></tr></tfoot></table></div>
  </section>
  <p class="rp-nota">R$/unidade = <b>Rateio backoffice ÷ unidades</b> (lotes das obras que entram no Operacional do mês). Mesmos números da Visão do mês; meses fechados.
    Clique num mês (tabela ou gráfico) para destacá-lo. A base do Power BI é gerada deste mesmo cálculo, sem digitar nada.</p></div>`;
  return h;
}
function ligarPainelProducao(){
  document.querySelectorAll("#conteudo [data-rp-mes]").forEach(e => e.onclick = () => { S.mes = e.dataset.rpMes; desenhar(); });
  const ab = $("rpAberto"); if (ab) ab.onchange = () => { S.rpAberto = ab.checked; desenhar(); };
  const on = (id, f) => { const e = $(id); if (e) e.onclick = f; };
  on("rpBiMes", () => rpGerarBase(S.mes)); on("rpBiAno", rpBaixarAno); on("rpBiPasta", rpConferirPasta);
}

/* ---------- arquivo da base (mesma aba e mesmas 7 linhas da Calculadora antiga) ---------- */
// Linhas das 3 abas que o Power BI lê em cada Calculadora (conferido em Set/2026):
//  dDadosBI: data | rótulo | valor (7 linhas por mês)
//  BaseCentros: Conultar01 | CENTRO DE CUSTO | DENOMINAÇÃO | CATEGORIA | CUSTO | CLASSIFICAÇÃO | MÊS REF | FiltroBI (só as linhas do mês do arquivo têm FiltroBI)
//  dResumoPorcentagens: Mês | Competência | Status | Projeto | Porcentual | Centro de Custo | Classificação | Mês Relatório
const RP_STATUS_PADRAO = "1 - Obras em andamento";
const rpSerial = k => Math.round((Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, 1) - Date.UTC(1899, 11, 30)) / 86400000);
// centros que entram na BaseCentros: os mesmos 24 da Calculadora antiga. Estes 4 não estavam lá (nomes repetidos/novos): só entram se tiverem custo.
const RP_CENTROS_FORA_DA_BASE = ["URBABH3089", "URBABA3091", "URBABH3153", "URBARP3153"];
function rpCentrosBase(d){
  return (d.centros || []).filter(c => c.custo != null && (c.custo !== 0 || !RP_CENTROS_FORA_DA_BASE.includes(c.centro)));
}
function rpStatusDoProjeto(){
  const mp = {};
  Object.keys(S.meses).sort().forEach(k => ((S.meses[k] || {}).percentuais || []).forEach(p => { if (p.status && p.status !== "pontual") mp[p.projeto] = p.status; }));
  return mp;
}
function rpAbas(lista){
  const bi = [], bc = [], pc = [], mp = rpStatusDoProjeto();
  lista.forEach(({ k, d, resq }) => {
    const s = rpSerial(k), v = rpValores(d), abr = MESES[+k.slice(5, 7) - 1];
    // arquivo "- Resquicios" (02/12/2026): só o resquício entra, para o Power BI somar com o arquivo normal sem dobrar as unidades.
    // R$/UNIDADE = resquício ÷ unidades do mês; QUANT. UNIDADE e os 4 atributos = 0; RATEIO BACKOFFICE = valor do resquício. BaseCentros e dResumoPorcentagens ficam só com o cabeçalho.
    if (resq != null) { const vr = [v[1] ? resq / v[1] : 0, 0, 0, 0, 0, 0, resq]; RP_BI_ROTULOS.forEach((rot, i) => bi.push([{ d: s }, rot, Number(vr[i]) || 0])); return; }
    RP_BI_ROTULOS.forEach((rot, i) => bi.push([{ d: s }, rot, Number(v[i]) || 0]));
    rpCentrosBase(d).forEach(c => bc.push([c.centro + s, c.centro, c.denominacao || "", c.classReal || c.classificacao || "", Number(c.custo) || 0,
      /^PONTUAL/i.test(c.classificacao || "") ? (c.classReal || c.classificacao) : (c.classificacao || c.classReal || ""), { d: s }, { d: s }]));
    (d.percentuais || []).forEach(p => { const st = p.status && p.status !== "pontual" ? p.status : (mp[p.projeto] || RP_STATUS_PADRAO);
      pc.push([abr, st, st, p.projeto, p.porcentual ? Number(p.porcentual) : null, p.centro, p.classificacao || "", { d: s }]); });
  });
  return [
    { nome: "dDadosBI", larg: [12, 56, 18], linhas: bi },
    { nome: "BaseCentros", cab: ["Conultar01", "CENTRO DE CUSTO", "DENOMINAÇÃO", "CATEGORIA", "CUSTO", "CLASSIFICAÇÃO", "MÊS REF", "FiltroBI"], larg: [22, 16, 42, 16, 14, 18, 12, 12], linhas: bc },
    { nome: "dResumoPorcentagens", cab: ["Mês", "Competência", "Status", "Projeto", "Porcentual", "Centro de Custo", "Classificação", "Mês Relatório"], larg: [8, 36, 36, 46, 12, 16, 18, 14], linhas: pc }
  ];
}
// lista = [{ k: "2026-10", d: dadosDoMes }]; só o mês do arquivo entra nas linhas (o Power BI soma o que achar)
async function rpXlsxBI(lista){
  const te = new TextEncoder(), X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
  const colL = n => { let s = ""; n++; while (n) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = (n - 1 - r) / 26; } return s; };
  const abas = rpAbas(lista);
  const cel = (ref, v, bold) => v == null || v === "" ? "" : typeof v === "object" ? `<c r="${ref}" s="1"><v>${v.d}</v></c>` : typeof v === "number" ? `<c r="${ref}"><v>${v}</v></c>`
    : `<c r="${ref}" t="inlineStr"${bold ? ' s="2"' : ""}><is><t xml:space="preserve">${xmlEsc(v)}</t></is></c>`;
  const folha = a => {
    const todas = (a.cab ? [a.cab] : []).concat(a.linhas);
    const corpo = todas.map((ln, ri) => `<row r="${ri + 1}">` + ln.map((v, ci) => cel(colL(ci) + (ri + 1), v, a.cab && ri === 0)).join("") + "</row>").join("");
    return X + `<worksheet ${NS}><cols>${a.larg.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${corpo}</sheetData></worksheet>`;
  };
  const n = abas.length, idx = [...Array(n).keys()];
  const partes = [
    ["[Content_Types].xml", X + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' + idx.map(i => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("") + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
    ["_rels/.rels", X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ["xl/workbook.xml", X + '<workbook ' + NS + ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + idx.map(i => `<sheet name="${xmlEsc(abas[i].nome)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("") + '</sheets></workbook>'],
    ["xl/_rels/workbook.xml.rels", X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + idx.map(i => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("") + `<Relationship Id="rId${n + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml", X + '<styleSheet ' + NS + '><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>']
  ].concat(idx.map(i => ["xl/worksheets/sheet" + (i + 1) + ".xml", folha(abas[i])]));
  return zipNd(partes.map(([nm, s]) => [nm, te.encode(s)]));
}
const rpNomeArquivo = k => (+k.slice(5, 7)) + ".Calculadora de rateio backoffice " + k.slice(0, 4) + " - Rev0 - " + MESES[+k.slice(5, 7) - 1] + " - " + k.slice(0, 4) + ".xlsx";
const rpMesDoNome = nome => { const m = /-\s*(Jan|Fev|Mar|Abr|Mai|Jun|Jul|Ago|Set|Out|Nov|Dez)\s*-\s*(\d{4})/i.exec(nome); return m ? m[2] + "-" + String(MESES.findIndex(x => x.toLowerCase() === m[1].toLowerCase()) + 1).padStart(2, "0") : ""; };

async function rpBaixarAno(){
  const L = rpLista(); if (!L.length) { mensagem("aviso", "Nenhum mês para gerar."); return; }
  const ano = S.mes.slice(0, 4), blob = await rpXlsxBI(L.map(x => ({ k: x.k, d: x.d })));
  await entregar(blob, "Base Rateio Backoffice " + ano + " (todos os meses) - Power BI.xlsx", false);
  mensagem("ok", "A base de " + L.length + " meses foi baixada (pasta Downloads). Atenção: não deixe este arquivo na mesma pasta dos arquivos mensais — o Power BI somaria os meses duas vezes.");
}
// pasta "Calculadora Backoffice" (Pública) com permissão de gravar; null se não houver
async function rpPastaBI(pedir){
  const h = S.pastas.calc; if (!h) return null;
  try { let p = await h.queryPermission({ mode: "readwrite" }); if (p !== "granted" && pedir) p = await h.requestPermission({ mode: "readwrite" }); return p === "granted" ? h : null; }
  catch (e) { return null; }
}
async function rpArquivosDaPasta(h){
  const out = [];
  for await (const [nome, ent] of h.entries()) if (ent.kind === "file" && /\.xlsx$/i.test(nome) && !/^~\$/.test(nome)) out.push(nome);
  return out.sort((a, b) => a.localeCompare(b, "pt-BR", { numeric: true }));
}
// auto = true: chamada ao exportar a nota de débito (sem perguntas e sem abrir janela de pasta; se não der, só avisa)
// resq (número): chamada ao exportar a nota de resquícios → gera o arquivo "… - Resquicios.xlsx" só com o valor do resquício
async function rpGerarBase(k, auto, resq){
  const d = S.meses[k]; if (!d || d.semCusto) { if (!auto) mensagem("aviso", "Esse mês ainda não tem custo do SAP; não há o que gerar."); return; }
  if (!auto && aberto(d) && !confirm(nomeMes(k) + " ainda está EM ABERTO: os valores podem mudar até fechar o mês. Gerar mesmo assim?")) return;
  carregando(true, "Gerando a base do Power BI…");
  try {
    const nome = resq != null ? rpNomeArquivo(k).replace(/\.xlsx$/, " - Resquicios.xlsx") : rpNomeArquivo(k), blob = await rpXlsxBI([{ k, d, resq }]);
    if (temPasta && !S.pastas.calc && !auto) { carregando(false); await conectar("calc"); carregando(true, "Gerando a base do Power BI…"); }
    const h = temPasta ? await rpPastaBI(true) : null;
    if (!h) {
      if (auto) { mensagem("aviso", "A base do Power BI de " + nomeMes(k) + " NÃO foi para a pasta (a Pasta Pública não está liberada). Libere na tela inicial › Pastas ou use o botão “Base do Power BI” na aba Rateio Produção."); return; }
      await entregar(blob, nome, false); mensagem("aviso", "Pasta do Power BI não conectada: o arquivo foi baixado (Downloads). Copie-o para OneDrive - MRV › Pública › Planejamento e Controle › Calculadora Backoffice. Dica: conecte a “Pasta Pública” na tela inicial › Pastas."); return;
    }
    // já existe arquivo com o MESMO nome: se é um nosso (pequeno, só a dDadosBI) troca; se é a Calculadora antiga completa, não mexe
    try { const ex = await (await h.getFileHandle(nome)).getFile();
      if (ex.size > 30000) { mensagem("aviso", "Já existe a Calculadora antiga de " + nomeMes(k) + " na pasta (" + nome + "). O arquivo não foi substituído, para não perder as outras abas."); return; } } catch (e) { /* não existe: segue */ }
    const fh = await h.getFileHandle(nome, { create: true }), w = await fh.createWritable(); await w.write(blob); await w.close();
    const conf = await (await h.getFileHandle(nome)).getFile();
    mensagem("ok", "Arquivo salvo na pasta “" + h.name + "”: " + nome + " (" + Math.round(conf.size / 1024 * 10) / 10 + " KB). Atualize o conjunto de dados do Power BI para o mês aparecer.");
  } catch (e) { mensagem("erro", "Não foi possível gerar a base: " + e.message); }
  finally { carregando(false); }
}
async function rpConferirPasta(){
  if (temPasta && !S.pastas.calc) await conectar("calc");   // pede a pasta "Calculadora Backoffice" (Pública) na hora do clique
  const h = temPasta ? await rpPastaBI(true) : null;
  if (!h) { mensagem("aviso", "Sem a pasta “Calculadora Backoffice” (Pública) conectada, não é possível conferir. Conecte a Pasta Pública na tela inicial › Pastas, ou escolha a pasta aqui."); return; }
  carregando(true, "Lendo a pasta…");
  let nomes; try { nomes = await rpArquivosDaPasta(h); } catch (e) { carregando(false); mensagem("erro", "Não foi possível ler a pasta: " + e.message); return; } carregando(false);
  const porMes = {}; nomes.forEach(n => { const k = rpMesDoNome(n); if (k) (porMes[k] = porMes[k] || []).push(n); });
  const ano = S.mes.slice(0, 4), ks = Object.keys(S.meses).sort().filter(k => k.slice(0, 4) === ano && !S.meses[k].semCusto);
  const todos = [...new Set(ks.concat(Object.keys(porMes).filter(k => k.slice(0, 4) === ano)))].sort();
  const linhas = todos.map(k => { const a = porMes[k] || [], fe = S.meses[k] && !aberto(S.meses[k]);
    const st = a.length === 2 && a.some(n => /resquicios/i.test(n)) && a.some(n => !/resquicios/i.test(n)) ? '<span class="rp-ok">2 arquivos (normal + resquícios) — o Power BI soma os dois, certo</span>' : a.length > 1 ? `<b class="rp-falta">${a.length} arquivos — o Power BI soma os ${a.length}</b>` : a.length === 1 ? '<span class="rp-ok">1 arquivo — certo</span>' : fe ? '<span class="rp-falta">sem arquivo — falta gerar</span>' : '<span class="muted">mês em aberto, sem arquivo</span>';
    return `<tr><td><b>${nomeMes(k)}</b></td><td>${st}</td><td class="muted">${a.map(esc).join("<br>") || "—"}</td></tr>`; }).join("");
  const outros = nomes.filter(n => !rpMesDoNome(n));
  $("cadTitulo").textContent = "Pasta do Power BI · " + h.name;
  $("cadCorpo").innerHTML = `<div class="rp-conf"><p class="explica">O Power BI lê a aba <b>dDadosBI</b> de cada arquivo desta pasta. Se houver mais de um arquivo no mesmo mês (ex.: “…Set - 2026 - Resquicios.xlsx” ao lado do normal), o Power BI soma todos — é assim que setembro é calculado hoje.</p>
    <table class="rp-tab rp-tab--conf"><thead><tr><th>Mês</th><th>Situação</th><th>Arquivos</th></tr></thead><tbody>${linhas}</tbody></table>${outros.length ? `<p class="muted">Outros arquivos na pasta: ${outros.map(esc).join(" · ")}</p>` : ""}</div>`;
  $("cadRod").innerHTML = `<button class="bt bt--forte" id="btnRpOk">Fechar</button>`;
  $("btnRpOk").onclick = () => $("dlgCad").close();
  $("dlgCad").showModal();
}
