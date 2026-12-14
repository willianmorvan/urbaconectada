/* Melhorias do teste crítico de 04/12/2026 — PUBLICADO 04/12/2026 */
/* =====================================================================
   GESTÃO DE OBRAS — a página do Power BI dentro da ferramenta
   Mesmas medidas e filtros da página "Gestão de Obras" (Dashboard Gestão de Obras_v33):
   faixa de variação, AMP x BP, desvio do mês, aderência VP, portfólio, TVO x contrato e mapa.
   Lê a BaseDashboard_v2 (S.base do portfólio + fDadosObras (BI) e fUnidadeVP) e o Cadastro de Obras (S.cad).
   ===================================================================== */
const GO_PBI_URL = "";      // link do relatório publicado no Power BI (botão "Abrir no Power BI")
// filtro da página no Power BI: dLocalizaçãoObras[Obra] fora
const GO_FORA_PAGINA = new Set(["vila america", "são roque"]);
// filtro da tabela "TVO/Habite-se x Contrato cliente" no Power BI: NomeFiltroObra fora
const GO_FORA_TVO = new Set(["amparo", "porto ville", "recanto do moinho - (avenida)", "reserva regatas", "residencial elvira", "residencial progresso",
  "residencial vila américa", "santa iria", "smart urba dunlop", "smart urba dunlop 2", "smart urba vila profeta", "viver urba uberaba ",
  "residencial vila américa-", "residencial vila américa.", "residencial vila américa_", "essência urba uberaba"]);
const GO = { extra: null, baseRef: null, vista: "orc", mes: "" };
const GO_COR = { bp: "#3E7366", amp: "#F49C3B", varia: "#E03E80" };

/* ---------------- dados ---------------- */
async function goExtras(){
  if (GO.extra && GO.baseRef === S.base) return GO.extra;
  if (S.base && S.base.extra) { GO.extra = S.base.extra; GO.baseRef = S.base; return GO.extra; }   // já veio com a base (cache do navegador)
  const f = await lerArquivo(S.h.publica, NOME_BASE);
  if (!f) throw new Error("ainda não há a " + NOME_BASE + " na pasta escolhida em “3. Onde salvar a base”: clique em ↻ Atualizar base na Visão geral");
  const p = await abrirPasta(await f.arrayBuffer());
  GO.extra = { dados: await tLerAba(p, "fDadosObras (BI)", true), vp: await tLerAba(p, "fUnidadeVP", true) };
  GO.baseRef = S.base;
  return GO.extra;
}
const goNum = v => ehNum(v) && typeof v !== "boolean" ? numDe(v) : 0;
// Text.Proper do Power Query
const goProper = s => s == null ? null : String(s).toLowerCase().replace(/(^|[^\p{L}])(\p{L})/gu, (a, b, c) => b + c.toUpperCase());
const goMesesEntre = (a, b) => { const x = serialParaDate(a), y = serialParaDate(b); return (y.getUTCFullYear() * 12 + y.getUTCMonth()) - (x.getUTCFullYear() * 12 + x.getUTCMonth()); };

// dLocalizaçãoObras como no Power Query: STATUS da fDadosObras (BI) pela ConexaoObra, só o mês mais recente da base
function goObras(){
  const loc = S.cad && S.cad.dLocalizacaoObras, dim = new Map();
  if (!loc) return dim;
  const dados = GO.extra && GO.extra.dados, il = c => loc.idx(c), porObra = new Map();
  let max = 0;
  if (dados) { const id = c => dados.idx(c);
    for (const r of dados.rows) {
      const cx = r[id("ConexaoObra")]; if (cx == null || cx === "") continue;
      let m = mesDe(r[id("Mês")]); if (m === 202509) m = 202510;
      const k = chaveObra(cx); if (!porObra.has(k)) porObra.set(k, []); porObra.get(k).push([m, r[id("STATUS")]]);
    }
    for (const r of loc.rows) for (const [m] of porObra.get(chaveObra(r[il("Obra")])) || []) if (m && m > max) max = m;
  }
  for (const r of loc.rows) {
    const obra = r[il("Obra")]; if (obra == null || obra === "") continue;
    const k = chaveObra(obra), lin = (porObra.get(k) || [[null, null]]).map(([m, s]) => [m || max, s]).find(([m]) => m === max);
    if (!lin || dim.has(k)) continue;                       // obra sem o mês mais recente sai, como no Power Query
    const nome = r[il("NomeFiltroObra")];
    dim.set(k, { obra, nome: nome == null || nome === "" ? null : String(nome), status: goProper(lin[1]),
      lat: goNum(r[il("Latitude")]) || null, lon: goNum(r[il("Longitude")]) || null, cidade: r[il("Cidade")] || "", uf: r[il("Estado")] || "" });
  }
  return dim;
}

// AMP e BP do mês (fBP/AMP 2025: Mês Relatório e Atributo = mês), somados por NomeFiltroObra
function goAmpBp(mes, dim){
  const amp = S.base.amp, res = new Map();
  if (!amp) return res;
  const ia = c => amp.idx(c);
  for (const r of amp.rows) {
    const t = r[ia("Tipo")]; if (t !== "AMP" && t !== "BP") continue;
    if (mesDe(r[ia("Mês Relatório")]) !== mes || mesDe(r[ia("Atributo")]) !== mes) continue;
    const k = chaveObra(r[ia("Conexão BI")]), o = dim.get(k);
    if (!o || !o.nome || GO_FORA_PAGINA.has(k)) continue;
    if (!res.has(o.nome)) res.set(o.nome, { nome: o.nome, amp: 0, bp: 0, ampA: 0, bpA: 0 });
    const g = res.get(o.nome), v = goNum(r[ia("Valor")]), andamento = o.status === "Em Andamento";
    if (t === "AMP") { g.amp += v; if (andamento) g.ampA += v; } else { g.bp += v; if (andamento) g.bpA += v; }
  }
  return res;
}
// Desvio (Mês): soma do DESVIO da fResumoEconômico no mês (sem as obras fora da página)
function goDesvio(mes){
  const eco = S.base.eco, ie = c => eco.idx(c); let s = 0;
  for (const r of eco.rows) {
    const o = r[ie("OBRA")]; if (typeof o !== "string" || GO_FORA_PAGINA.has(chaveObra(o)) || mesDe(r[ie("MÊS RELATÓRIO")]) !== mes) continue;
    s += goNum(r[ie("DESVIO")]);
  }
  return s;
}
// Aderência VP: média da VP realizada ÷ média da VP do BP, de janeiro até o mês (gerencial do mês); e mês a mês
function goVP(mes){
  const vp = GO.extra && GO.extra.vp, res = { ader: null, meses: [] };
  if (!vp) return res;
  const iv = c => vp.idx(c), ano = Math.floor(mes / 100), mm = new Map(); let bp = 0, re = 0;
  for (const r of vp.rows) {
    const t = String(r[iv("Tipo")] || "").toUpperCase(); if (t !== "VP26 (BP) - MÊS A MÊS" && t !== "VP REALIZADA") continue;
    const mr = mesDe(r[iv("Mês relatório")]), mv = mesDe(r[iv("Mês VP")]), v = goNum(r[iv("Valor")]), real = t === "VP REALIZADA";
    if (mr === mes && mv >= ano * 100 + 1 && mv <= mes) { if (real) re += v; else bp += v; }
    if (mr === mv && Math.floor(mv / 100) === ano && mv <= mes) { if (!mm.has(mv)) mm.set(mv, { bp: 0, re: 0 }); mm.get(mv)[real ? "re" : "bp"] += v; }
  }
  res.ader = bp ? re / bp : null;
  res.meses = Array.from(mm).sort((a, b) => a[0] - b[0]).map(([m, x]) => [m, x.bp ? x.re / x.bp : 0]);
  return res;
}
// Quantidade Obras base: obras distintas da fDadosObras (BI) com STATUS = EM ANDAMENTO
function goQtdObras(){
  const d = GO.extra && GO.extra.dados; if (!d) return null;
  const id = c => d.idx(c), s = new Set();
  for (const r of d.rows) if (String(r[id("STATUS")] || "").toUpperCase() === "EM ANDAMENTO" && r[id("OBRAS")]) s.add(goProper(r[id("OBRAS")]));
  return s.size;
}
// TVO/Habite-se x Contrato cliente (fResumoCronograma do mês + dCRI)
function goTVO(mes, dim){
  const cron = S.base.cron, linhas = new Map();
  if (!cron) return [];
  const ic = c => cron.idx(c), itens = { "entrega de obra para cliente - tvo": "tvo", "entrega de obra para cliente": "ent", "entrega de obra para cliente - habite-se": "hab" };
  for (const r of cron.rows) {
    // mesma troca do Power Query (Valor Substituído em ITEM) antes de comparar
    const it = itens[String(r[ic("ITEM")] || "").split("ENTREGA DE OBRA PARA O CLIENTE").join("Entrega de Obra para Cliente").toLowerCase()];
    if (!it || mesDe(r[ic("MÊS RELATÓRIO")]) !== mes) continue;
    const k = chaveObra(r[ic("OBRA")]), o = dim.get(k); if (!o || !o.nome || GO_FORA_PAGINA.has(k)) continue;
    if (!linhas.has(o.nome)) linhas.set(o.nome, { nome: o.nome, tvo: 0, ent: 0, hab: 0, contrato: 0, chaves: new Set() });
    const x = linhas.get(o.nome); x[it] += goNum(r[ic("DATA PREVISTA")]); x.chaves.add(k);
  }
  const cri = S.cad && S.cad.dCRI;
  if (cri) { const ir = c => cri.idx(c);
    for (const r of cri.rows) { const k = chaveObra(r[ir("Empreendimento")]), o = dim.get(k); if (!o || !o.nome || !linhas.has(o.nome)) continue; linhas.get(o.nome).contrato += goNum(r[ir("Tvo Contrato Cliente")]); } }
  const tipo = new Map(); if (S.cad) for (const o of obrasDoCadastro(S.cad)) tipo.set(chaveObra(o.conexao), o.tipo);
  return Array.from(linhas.values()).filter(x => !GO_FORA_TVO.has(x.nome.toLowerCase())).map(x => {
    const prev = x.tvo || x.ent || null, hab = x.hab || null, prevHab = hab || prev, c = x.contrato || null, c180 = c ? c + 180 : null;
    let farol = null; if (c180 && prevHab) { farol = goMesesEntre(prevHab, c180); if (farol === 0) farol = 1; }
    return { nome: x.nome, tipo: Array.from(x.chaves).map(k => tipo.get(k)).find(Boolean) || "", prev, hab, contrato: c, c180, farol };
  }).filter(x => x.prev).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

/* ---------------- desenho ---------------- */
const goPct = (v, d = 2) => (v < 0 ? "−" : "") + nf(Math.abs(v), d) + "%";
const goData = v => v ? fmtData(new D(v)) : "";
function goQuebra(t, max){ const out = []; let cur = ""; for (const p of String(t).split(" ")) { if ((cur + " " + p).trim().length > max && cur) { out.push(cur); cur = p; } else cur = (cur + " " + p).trim(); } out.push(cur); return out.slice(0, 3); }
function goSvgAmp(lista){
  const n = lista.length; if (!n) return '<div class="vazio-tab">Nenhuma obra em andamento com AMP neste mês.</div>';
  const W = 1200, L = 44, w = W - L - 10, bw = w / n, T = 14, h = 150, yb = T + h, cw = Math.min(bw * .34, 26), H1 = 212;
  let s = "";
  [0, 100].forEach(v => { const y = yb - v / 100 * h; s += `<line x1="${L}" x2="${W}" y1="${y}" y2="${y}" stroke="#D9D9D9"${v ? ' stroke-dasharray="3 3"' : ""}/><text x="${L - 6}" y="${y + 4}" font-size="11" fill="#555" text-anchor="end">${v}%</text>`; });
  lista.forEach((g, i) => { const x = L + bw * i + bw / 2, b = Math.max(0, Math.min(g.bpA, 1.1)), a = Math.max(0, Math.min(g.ampA, 1.1));
    s += `<rect x="${x - cw - 1}" y="${yb - b * h}" width="${cw}" height="${b * h}" fill="${GO_COR.bp}"><title>${esc(g.nome)} · BP ${nf(g.bpA * 100)}%</title></rect>` +
      `<rect x="${x + 1}" y="${yb - a * h}" width="${cw}" height="${a * h}" fill="${GO_COR.amp}"><title>${esc(g.nome)} · AMP ${nf(g.ampA * 100)}%</title></rect>`;
    goQuebra(g.nome, 12).forEach((t, k) => s += `<text x="${x}" y="${yb + 16 + k * 13}" font-size="10.5" fill="#444" text-anchor="middle">${esc(t)}</text>`); });
  const H2 = 150, y0 = 62, mx = Math.max(40, ...lista.map(g => Math.abs(g.ampA - g.bpA) * 100)), esc2 = 50 / mx; let v2 = "";
  [-1, -.5, 0, .5, 1].forEach(f => v2 += `<text x="${L - 6}" y="${y0 - f * 50 + 4}" font-size="11" fill="#555" text-anchor="end">${String(Math.round(f * mx)).replace("-", "−")}%</text>`);
  lista.forEach((g, i) => { const v = (g.ampA - g.bpA) * 100, x = L + bw * i + bw / 2, hh = Math.max(Math.abs(v) * esc2, 1.5), yy = v >= 0 ? y0 - hh : y0;
    v2 += `<rect x="${x - bw * .32}" y="${yy}" width="${bw * .64}" height="${hh}" fill="${GO_COR.varia}"/><text x="${x}" y="${v >= 0 ? yy - 5 : yy + hh + 13}" font-size="11" fill="#444" text-anchor="middle">${goPct(v)}</text>`; });
  v2 += `<text x="${L + w / 2}" y="${H2 - 6}" font-size="14" font-style="italic" fill="#555" text-anchor="middle">Variação</text>`;
  return `<svg width="100%" viewBox="0 0 ${W} ${H1}">${s}</svg><svg width="100%" viewBox="0 0 ${W} ${H2}">${v2}</svg>`;
}
function goSpark(pontos, fmt, tipo){
  if (!pontos.length) return "";
  const W = 260, H = 54, vals = pontos.map(p => p[1]), mx = Math.max(...vals, 0), mn = Math.min(...vals, 0), x = i => 8 + i * (W - 16) / Math.max(pontos.length - 1, 1), y = v => 4 + (mx - v) / ((mx - mn) || 1) * (H - 18);
  const rot = pontos.map((p, i) => `<text x="${x(i)}" y="${H - 1}" font-size="8.5" fill="#999" text-anchor="middle">${MESES_PT[p[0] % 100 - 1].slice(0, 3)}</text>`).join("");
  const tit = (p) => `<title>${esc(nomeMes(p[0]))}: ${esc(fmt(p[1]))}</title>`;
  if (tipo === "col") { const bw = Math.min(16, (W - 16) / pontos.length * .6);
    return `<svg width="100%" viewBox="0 0 ${W} ${H}">${pontos.map((p, i) => `<rect x="${x(i) - bw / 2}" y="${y(Math.max(p[1], 0))}" width="${bw}" height="${Math.abs(y(p[1]) - y(0))}" rx="2" fill="${i === pontos.length - 1 ? "var(--lar)" : "#CFE0D3"}">${tit(p)}</rect>`).join("")}${rot}</svg>`; }
  const d = pontos.map((p, i) => (i ? "L" : "M") + x(i) + "," + y(p[1])).join("");
  return `<svg width="100%" viewBox="0 0 ${W} ${H}"><path d="${d}L${x(pontos.length - 1)},${y(mn)}L${x(0)},${y(mn)}Z" fill="var(--verde)" opacity=".1"/><path d="${d}" fill="none" stroke="var(--verde)" stroke-width="2"/>` +
    pontos.map((p, i) => `<circle cx="${x(i)}" cy="${y(p[1])}" r="${i === pontos.length - 1 ? 3.5 : 2.2}" fill="${i === pontos.length - 1 ? "var(--lar)" : "var(--verde)"}">${tit(p)}</circle>`).join("") + rot + "</svg>";
}
function goMapa(mes, dim){
  const eco = S.base.eco, ie = c => eco.idx(c), viab = new Map();
  for (const r of eco.rows) { const o = r[ie("OBRA")]; if (typeof o !== "string" || mesDe(r[ie("MÊS RELATÓRIO")]) !== mes) continue; const k = chaveObra(o); viab.set(k, (viab.get(k) || 0) + goNum(r[ie("ORÇAMENTO VIABILIDADE")])); }
  const pts = Array.from(dim).filter(([k, o]) => o.lat && o.lon && Math.abs(o.lat) <= 90 && Math.abs(o.lon) <= 180 && viab.get(k) && !GO_FORA_PAGINA.has(k)).map(([, o]) => o);
  if (!pts.length) return '<div class="vazio-tab">Nenhuma obra com coordenadas e orçamento de viabilidade neste mês.</div>';
  const W = 1180, H = 470, la = pts.map(p => p.lat), lo = pts.map(p => p.lon), pad = 1;
  const la0 = Math.min(...la) - pad, la1 = Math.max(...la) + pad, lo0 = Math.min(...lo) - pad, lo1 = Math.max(...lo) + pad;
  const k = Math.min((W - 40) / (lo1 - lo0), (H - 40) / (la1 - la0)), ox = (W - (lo1 - lo0) * k) / 2, oy = (H - (la1 - la0) * k) / 2;
  const x = v => ox + (v - lo0) * k, y = v => oy + (la1 - v) * k;
  let s = `<rect width="${W}" height="${H}" rx="8" fill="#EEF4EF"/>`;
  for (let g = Math.ceil(lo0); g <= lo1; g++) s += `<line x1="${x(g)}" x2="${x(g)}" y1="0" y2="${H}" stroke="#DCE8DF"/>`;
  for (let g = Math.ceil(la0); g <= la1; g++) s += `<line y1="${y(g)}" y2="${y(g)}" x1="0" x2="${W}" stroke="#DCE8DF"/>`;
  const usados = [];
  pts.sort((a, b) => a.lat - b.lat).forEach(p => { const px = x(p.lon), py = y(p.lat);
    s += `<g><title>${esc(p.nome || p.obra)} · ${esc(p.cidade)}${p.uf ? " / " + esc(p.uf) : ""}</title><circle cx="${px}" cy="${py}" r="9" fill="var(--lar)" opacity=".22"/><circle cx="${px}" cy="${py}" r="5" fill="var(--verde)" stroke="#fff" stroke-width="1.5"/></g>`;
    if (!usados.some(([ux, uy]) => Math.abs(ux - px) < 120 && Math.abs(uy - py) < 14)) { usados.push([px, py]); s += `<text x="${px + 9}" y="${py + 4}" font-size="11" fill="var(--verde)">${esc(p.nome || p.obra)}</text>`; } });
  return `<svg width="100%" viewBox="0 0 ${W} ${H}">${s}</svg><div class="go-nota">${pts.length} obras com coordenadas no Cadastro de Obras e orçamento de viabilidade no mês. Passe o mouse sobre um ponto para ver o nome.</div>`;
}
function goTabelaOrc(mes){
  const p = calcularPortfolio(String(mes), false);
  if (p.erro) return '<div class="vazio-tab">' + esc(p.erro) + "</div>";
  const far = v => v == null ? "" : '<span class="go-far" style="background:' + (v >= 6 ? "var(--ok)" : v > 0 ? "var(--atencao)" : "var(--ruim)") + '"></span>' + v;
  let h = '<table class="go-tab"><thead><tr><th>Empreendimento</th><th>AMP</th><th>Viabilidade</th><th>Tendência (Mês)</th><th title="${esc(DICA_VAR)}">Variação da tendência no mês ⓘ</th><th>Entrega</th><th>Farol (meses)</th></tr></thead><tbody>';
  const t = { viab: 0, tend: 0, desv: 0 };
  for (const l of p.linhas) {
    const dv = mi(l.desv); t.viab += l.viab || 0; t.tend += l.tend || 0; t.desv += l.desv || 0;
    h += `<tr><td>${esc(l.empreendimento)}</td><td><div class="amp">${l.amp != null ? nf(l.amp * 100) + "%" : ""}<span><i style="width:${Math.min(100, (l.amp || 0) * 100)}%"></i></span></div></td><td>${km(l.viab)}</td><td>${km(l.tend)}</td>` +
      `<td class="${dv ? corDesvio(dv) : ""}">${dv}</td><td>${esc(l.entrega || "")}</td><td>${far(l.farol)}</td></tr>`;
  }
  const dt = mi(t.desv);
  h += `</tbody><tfoot><tr><td>Total portfólio</td><td></td><td>${km(t.viab)}</td><td>${km(t.tend)}</td><td class="${corDesvio(dt)}">${dt}</td><td></td><td></td></tr></tfoot></table>`;
  return h + `<div class="go-nota">${p.linhas.length} empreendimentos · mesmas regras da tabela "Portfólio" do Power BI${p.ocultas.length ? " · " + p.ocultas.length + " fora da tabela pelos filtros do Power BI" : ""}.</div>`;
}
function goTabelaTVO(lin){
  if (!lin.length) return '<div class="vazio-tab">Nenhuma obra com previsão de TVO neste mês.</div>';
  const far = v => v == null ? "" : '<span class="go-far" style="background:' + (v >= 6 ? "var(--ok)" : v > 0 ? "var(--atencao)" : "var(--ruim)") + '"></span>' + v;
  return '<table class="go-tab"><thead><tr><th>Empreendimento</th><th>Tipo</th><th>Previsão TVO</th><th>Emissão do habite-se</th><th>TVO contrato cliente</th><th>Contrato cliente +180</th><th>Farol (meses)</th></tr></thead><tbody>' +
    lin.map(l => `<tr><td>${esc(l.nome)}</td><td>${l.tipo ? '<span class="tag">' + esc(l.tipo) + "</span>" : ""}</td><td>${goData(l.prev)}</td><td>${goData(l.hab)}</td><td>${goData(l.contrato)}</td><td>${goData(l.c180)}</td><td>${far(l.farol)}</td></tr>`).join("") +
    `</tbody></table><div class="go-nota">Farol = meses entre a previsão (habite-se, ou TVO) e o contrato com o cliente + 180 dias. Mesmos filtros da tabela do Power BI.</div>`;
}

function goPintar(){
  const mes = +GO.mes, dim = goObras(), ab = goAmpBp(mes, dim);
  const ticker = Array.from(ab.values()).filter(g => g.amp).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const lista = Array.from(ab.values()).filter(g => g.ampA).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const desv = goDesvio(mes), ano = Math.floor(mes / 100), serie = [];
  for (let m = ano * 100 + 1; m <= mes; m++) serie.push([m, goDesvio(m)]);
  const vp = goVP(mes), qtd = goQtdObras();
  const tk = ticker.map(g => { const v = (g.amp - g.bp) * 100; return `<span>${esc(g.nome)} <em class="${v >= 0 ? "go-up" : "go-dn"}">${v >= 0 ? "▲ +" : "▼ "}${nf(Math.abs(v))}%</em></span>`; }).join("");
  const vista = GO.vista;
  $("goCorpo").innerHTML =
    `<div class="go-kpis">
      <div class="go-c go-kpi"><h3>Desvio do mês</h3><b class="${corDesvio(mi(desv))}">${mi(desv)}</b><span title="${esc(DICA_VAR)}">variação da tendência contra o mês anterior, no gerencial</span>${goSpark(serie, v => mi(v))}</div>
      <div class="go-c go-kpi"><h3>Aderência VP</h3><b>${vp.ader == null ? "—" : nf(vp.ader * 100, 1) + "%"}</b><span>VP realizada ÷ VP do BP, de janeiro até o mês</span>${goSpark(vp.meses, v => nf(v * 100, 1) + "%", "col")}</div>
      <div class="go-c go-kpi"><h3>Empreendimentos</h3><b>${qtd == null ? "—" : qtd}</b><span>obras em andamento (Dados das Obras)</span></div>
      <div class="go-c go-kpi"><h3>Gerencial</h3><b>${esc(nomeMes(mes).replace(" / ", "/"))}</b><span>mês do relatório usado na página</span></div>
    </div>
    <div class="go-c go-amp">
      <div class="go-ticker"><div class="go-ticker__trilho">${tk}${tk}</div></div>
      <div class="go-amp__cab"><div><b>AMP - Acompanhamento mensal da produção</b><span>Realizado vs Business Plan · obras em andamento</span></div>
        <div class="go-leg"><span><i style="background:${GO_COR.bp}"></i>BP</span><span><i style="background:${GO_COR.amp}"></i>AMP</span></div></div>
      ${goSvgAmp(lista)}
    </div>
    <div class="go-c">
      <div class="go-port__cab"><h3>Portfólio</h3><div class="go-seg">${[["orc", "Orçamento"], ["tvo", "TVO / Habite-se x Contrato"], ["mapa", "Mapa"]].map(([k, t]) => `<button data-vista="${k}" class="${vista === k ? "on" : ""}">${t}</button>`).join("")}</div></div>
      <div id="goVista">${vista === "orc" ? goTabelaOrc(mes) : vista === "tvo" ? goTabelaTVO(goTVO(mes, dim)) : goMapa(mes, dim)}</div>
    </div>`;
  $("goCorpo").querySelectorAll("[data-vista]").forEach(b => b.onclick = () => { GO.vista = b.dataset.vista; goPintar(); });
  $("goFonte").textContent = "Base: " + (S.base.arquivo || NOME_BASE) + (S.cad ? "" : " · sem Cadastro de Obras");
}

// desenha a aba escondida logo depois da Visão geral: abrir a aba fica instantâneo
async function goPreparar(){ if (S.base && S.base.eco && $("pgObras").hidden) try { await goAbrir(true); } catch (e) {} }
async function goAbrir(escondida){
  if (!S.base || !S.base.eco) { $("goCorpo").innerHTML = '<div class="vazio-tab">A base ainda não foi lida. Aguarde a leitura na Visão geral (ou atualize a base) e abra esta aba novamente.</div>'; return; }
  if (!S.cad && !escondida) mensagem("aviso", "O Cadastro de Obras não foi lido: sem ele a página não tem os nomes das obras, o STATUS nem o mapa.");
  if (!escondida && GO.pronta === S.base && GO.prontaCad === S.cad) return;   // já desenhada com esta base
  if (!GO.extra || GO.baseRef !== S.base) {
    if (!escondida) carregando(true, "Lendo VP e dados das obras na base…");
    try { await goExtras(); } catch (e) { if (!escondida) mensagem("erro", "Gestão de Obras: " + e.message); }
    if (!escondida) carregando(false);
  }
  GO.pronta = GO.extra && GO.baseRef === S.base ? S.base : null; GO.prontaCad = S.cad;
  const p = calcularPortfolio(null, false);
  if (p.erro) { $("goCorpo").innerHTML = '<div class="vazio-tab">' + esc(p.erro) + "</div>"; return; }
  if (!GO.mes || p.meses.indexOf(+GO.mes) < 0) GO.mes = String(S.mesSel || p.meses[0]);
  $("goMes").innerHTML = p.meses.map(m => `<option value="${m}"${String(m) === GO.mes ? " selected" : ""}>${esc(nomeMes(m))}</option>`).join("");
  goPintar();
}
function goAba(a){
  document.querySelectorAll("#abas .aba").forEach(x => x.classList.toggle("on", x.dataset.aba === a));
  $("pgGeral").hidden = a !== "geral"; $("pgObras").hidden = a !== "obras";
  if (a === "obras") goAbrir(); else caber();
}
document.querySelectorAll("#abas .aba").forEach(b => b.onclick = () => goAba(b.dataset.aba));
$("goMes").onchange = () => { GO.mes = $("goMes").value; goPintar(); };
$("goPBI").onclick = () => GO_PBI_URL ? window.open(GO_PBI_URL, "_blank", "noopener")
  : janela("Abrir no Power BI", "<p>O link do relatório publicado ainda não foi configurado nesta página.</p><p class=\"muted\">Fica em <b>js/gestao-obras.js</b> (GO_PBI_URL).</p>", [{ t: "Fechar", forte: true }]);
