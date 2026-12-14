/* =====================================================================
   RATEIO BACKOFFICE — seção RESULTADO (02/12/2026)
   Responde "o que mudou nos centros de custo em relação ao mês anterior e de onde veio":
   • aba "Subiu ou desceu": custo de cada centro × mês anterior (blocoCentrosVariacao, em nd.js)
   • aba "Fornecedor × salário": o custo do mês aberto por origem (pessoal, fornecedor com nota fiscal,
     rateio da corporação, depreciação…), por centro, com os lançamentos pesados.
   Só lê as extrações do SAP já guardadas; não grava nada.
   A extração não traz número de pedido: o que existe é documento SAP, usuário e o texto (nota fiscal e fornecedor).
   ===================================================================== */
const LIMITE_PESADO = 5000;   // lançamento de fornecedor/outros a partir deste valor aparece como "pesado"
const CAT_RES = [
  ["salario", "Salário e encargos", "#079D56"], ["beneficio", "Benefícios", "#7FBF9A"],
  ["fornecedor", "Fornecedor (nota fiscal)", "#C0392B"], ["corporacao", "Rateio da corporação (ADM)", "#E8913A"],
  ["reclass", "Reclassificação / nota de débito", "#6C7A89"], ["depreciacao", "Depreciação", "#0D4130"], ["outros", "Outros lançamentos", "#999999"]
];
const NOME_CAT = Object.fromEntries(CAT_RES.map(c => [c[0], c[1]]));
const COR_CAT = Object.fromEntries(CAT_RES.map(c => [c[0], c[2]]));

function categoriaLinha(l){
  const cl = String(l.classe || ""), t = String(l.texto || "");
  if (cl.startsWith("3117")) return "depreciacao";
  if (/^\s*(ESTORNO\s+)?(RATEIO|RESQU[IÍ]CIO)\b/i.test(t)) return "reclass";
  if (cl.startsWith("3102010")) return "salario";
  if (cl.startsWith("3102")) return "beneficio";
  if (/^\s*VR\.?\s*REF\.?\s*NF/i.test(t)) return "fornecedor";
  if (/^\s*ADM\s*->/i.test(t)) return "corporacao";
  return "outros";
}
// "VR.REF.NF. 000004-U QSMS - CONSULTORIA E" → { nf: "000004-U", nome: "QSMS - CONSULTORIA E" }
function fornecedorDoTexto(t){
  const m = /VR\.?\s*REF\.?\s*NF\.?\s*(\S+)\s*(.*)$/i.exec(String(t || ""));
  return m ? { nf: m[1], nome: m[2].trim() } : null;
}

// lançamentos do mês dos centros do backoffice, só nas classes da nota (as mesmas do "subiu ou desceu")
async function linhasParaResultado(k){
  const sap = await sapParaNota(k);
  if (!sap) return null;
  const gr = new Set(S.gruposNd), cs = centrosBackoffice();
  return sap.linhas.filter(l => cs.has(l.centro) && gr.has(grupoClasse(l.classe)));
}
function somarPorCategoria(linhas){
  const porCentro = {}, porCat = {};
  linhas.forEach(l => {
    const c = categoriaLinha(l), x = porCentro[l.centro] || (porCentro[l.centro] = {});
    x[c] = (x[c] || 0) + l.valor; porCat[c] = (porCat[c] || 0) + l.valor;
  });
  return { porCentro, porCat, total: linhas.reduce((s, l) => s + l.valor, 0) };
}
const sinalR = v => (v > 0.5 ? "+" : v < -0.5 ? "−" : "") + "R$ " + fmtR(Math.abs(v), 2);

async function desenharResultado(){
  const k = S.mes, aba = S.aba.res;
  const sap = await sapParaNota(k);
  if (!sap) return `<div class="alerta">Ainda não há lançamentos de ${esc(nomeMes(k))} no banco. Importe a extração do SAP do mês pelo botão <b>Importar extração do SAP</b>, no topo.</div>`;
  const cab = `<p class="explica rsl-intro">Resultado de <b>${esc(nomeMes(k))}</b> comparado com o mês anterior. Troque o mês nas setas de cima.${sap.provisoria ? " Mês em aberto: usa a extração do SAP mais recente." : ""}</p>`;
  if (aba === "composicao") return cab + await telaComposicao(k);
  const nd = montarNd(k, sap, S.optNd);
  return cab + ((await blocoCentrosVariacao(k, nd)) || `<div class="alerta">Não há mês anterior com custo para comparar com ${esc(nomeMes(k))}.</div>`);
}

async function telaComposicao(k){
  const ks = Object.keys(S.meses).sort().filter(m => m < k && !S.meses[m].semCusto), kAnt = ks[ks.length - 1];
  if (!kAnt) return `<div class="alerta">Não há mês anterior com custo para comparar.</div>`;
  const [LB, LA] = [await linhasParaResultado(k), await linhasParaResultado(kAnt)];
  if (!LA) return `<div class="alerta">Sem extração do SAP de ${esc(nomeMes(kAnt))} para comparar.</div>`;
  const d = S.meses[k], B = somarPorCategoria(LB), A = somarPorCategoria(LA), liq = B.total - A.total;
  const ordem = S.resOrdem || "custo";
  const linhaLanc = l => { const f = fornecedorDoTexto(l.texto), c = categoriaLinha(l);
    return `<div class="lanc"><span class="lanc__c" title="${esc(NOME_CAT[c])}"><i class="bolinha" style="background:${COR_CAT[c]}"></i>${esc(l.centro)}</span>
      <span class="lanc__t umalinha" title="${esc(l.texto)}">${f ? "NF " + esc(f.nf) + " · <b>" + esc(f.nome) + "</b>" : esc(l.texto)}</span>
      <span class="lanc__d umalinha" title="Classe ${esc(l.classe)} · usuário ${esc(l.usuario)}">${esc(l.descClasse || l.classe)} · doc ${esc(l.doc)}</span><b>R$ ${fmtR(l.valor, 2)}</b></div>`; };
  const soma = (ls, f) => { const m = {}; ls.forEach(l => { const c = f(l); m[c] = (m[c] || 0) + l.valor; }); return m; };

  // lista de centros com tudo que precisa para o cartão
  const ccs = [...new Set(LA.concat(LB).map(l => l.centro))].map(cc => {
    const la = LA.filter(l => l.centro === cc), lb = LB.filter(l => l.centro === cc);
    const a = A.porCentro[cc] || {}, b = B.porCentro[cc] || {}, ta = Object.values(a).reduce((s, v) => s + v, 0), tb = Object.values(b).reduce((s, v) => s + v, 0);
    return { cc, la, lb, a, b, ta, tb, df: tb - ta };
  }).filter(x => Math.abs(x.ta) >= 0.5 || Math.abs(x.tb) >= 0.5);
  ccs.sort((p, q) => ordem === "variacao" ? Math.abs(q.df) - Math.abs(p.df) : Math.max(Math.abs(q.tb), Math.abs(q.ta)) - Math.max(Math.abs(p.tb), Math.abs(p.ta)));
  const todos = S.verTodas === "rescc", mostrar = todos ? ccs : ccs.slice(0, 8);
  const catsBt = [["custo", "Maiores custos"], ["variacao", "Maiores variações"]];

  let h = `<div class="bloco"><div class="bloco__cab"><h2>Centro a centro</h2><span class="muted">${esc(nomeMes(k))} × ${esc(nomeMes(kAnt))} · salário, fornecedor, corporação, depreciação e lançamentos pesados de cada centro</span><span class="esp"></span>
    <span class="seg">${catsBt.map(([v, t]) => `<button class="chip ${ordem === v ? "on" : ""}" data-resord="${v}">${t}</button>`).join("")}</span></div><div class="bloco__corpo">
    <p class="explica">Ordenado por <b>${ordem === "variacao" ? "maior mudança de custo" : "maior custo no mês"}</b>. Os 3 primeiros já vêm abertos; clique nos outros para abrir.</p>`;

  h += mostrar.map((x, i) => {
    const cs = CAT_RES.map(c => ({ k: c[0], a: x.a[c[0]] || 0, b: x.b[c[0]] || 0 })).filter(c => Math.abs(c.a) >= 0.5 || Math.abs(c.b) >= 0.5), maior = Math.max(1, ...cs.map(c => Math.abs(c.b - c.a)));
    const ordenadas = cs.slice().sort((p, q) => Math.abs(q.b - q.a) - Math.abs(p.b - p.a)).filter(c => Math.abs(c.b - c.a) >= 0.5).slice(0, 3);
    const resumo = Math.abs(x.df) < 0.5 ? "sem mudança" : "o que mais mudou: " + ordenadas.map(c => `${NOME_CAT[c.k].toLowerCase()} ${sinalR(c.b - c.a)}`).join(", ");
    // por classe de custo (descrição do SAP): onde dentro de salário/benefício/etc. mudou
    const ca = soma(x.la, l => l.descClasse || l.classe), cb = soma(x.lb, l => l.descClasse || l.classe);
    const classes = [...new Set(Object.keys(ca).concat(Object.keys(cb)))].map(n => ({ n, a: ca[n] || 0, b: cb[n] || 0 })).filter(c => Math.abs(c.b - c.a) >= 100)
      .sort((p, q) => Math.abs(q.b - q.a) - Math.abs(p.b - p.a)).slice(0, 8);
    // fornecedores com nota fiscal nos dois meses
    const fa = {}, fb = {}, nomeF = l => { const f = fornecedorDoTexto(l.texto); return (f ? f.nome : l.texto) || "(sem nome)"; };
    x.la.filter(l => categoriaLinha(l) === "fornecedor").forEach(l => fa[nomeF(l)] = (fa[nomeF(l)] || 0) + l.valor);
    x.lb.filter(l => categoriaLinha(l) === "fornecedor").forEach(l => fb[nomeF(l)] = (fb[nomeF(l)] || 0) + l.valor);
    const forn = [...new Set(Object.keys(fa).concat(Object.keys(fb)))].map(n => ({ n, a: fa[n] || 0, b: fb[n] || 0 })).sort((p, q) => Math.max(Math.abs(q.a), Math.abs(q.b)) - Math.max(Math.abs(p.a), Math.abs(p.b)));
    const corp = x.lb.filter(l => ["corporacao", "reclass"].includes(categoriaLinha(l))).sort((p, q) => Math.abs(q.valor) - Math.abs(p.valor)).slice(0, 5);
    const pes = x.lb.filter(l => !["salario", "beneficio", "depreciacao"].includes(categoriaLinha(l)) && Math.abs(l.valor) >= LIMITE_PESADO).sort((p, q) => Math.abs(q.valor) - Math.abs(p.valor));
    // lançamentos de salário (aproximação de quantas pessoas): linhas da classe 3102010000 em cada mês
    const nSal = ls => ls.filter(l => String(l.classe).startsWith("3102010000")).length, na = nSal(x.la), nb = nSal(x.lb);
    return `<details class="dg rsl-cc rsl-cc--${x.df >= 0.5 ? "sobe" : x.df <= -0.5 ? "desce" : "igual"}" ${i < 3 ? "open" : ""}><summary><b>${esc(x.cc)} · R$ ${fmtR(x.ta, 2)} → R$ ${fmtR(x.tb, 2)}</b>
        <small class="umalinha">${esc(nomeCentro(d, x.cc))}</small><small><b class="rsl-df">${x.df >= 0.5 ? "▲" : x.df <= -0.5 ? "▼" : "•"} ${sinalR(x.df)}</b> · ${esc(resumo)}</small></summary>
<div class="rsl-grid"><div class="rsl-col"><div class="rsl-sub">De onde veio o custo (${esc(nomeMes(kAnt))} → ${esc(nomeMes(k))})</div>` +
      cs.map(c => `<div class="rsl-cat rsl-cat--${c.b - c.a >= 0.5 ? "sobe" : c.b - c.a <= -0.5 ? "desce" : "igual"}"><span class="rsl-cat__n"><i class="bolinha" style="background:${COR_CAT[c.k]}"></i>${esc(NOME_CAT[c.k])}</span>
        <span class="rsl-cat__v">${fmtR(c.a, 2)} → ${fmtR(c.b, 2)}</span><span class="bv"><i style="width:${Math.abs(c.b - c.a) / maior * 100}%"></i></span><b>${c.b - c.a >= 0.5 ? "▲" : c.b - c.a <= -0.5 ? "▼" : "•"} ${sinalR(c.b - c.a)}</b></div>`).join("") +
      (na || nb ? `<p class="rsl-nota">Lançamentos de salário: ${na} → ${nb}${nb > na ? " (pode haver pessoas novas)" : nb < na ? " (pode haver saída de pessoas)" : ""}.</p>` : "") +
      (classes.length ? `<div class="rsl-sub">Classes de custo que mais mudaram</div>` + classes.slice(0, 6).map(c => `<div class="it-pont"><span title="${esc(c.n)}">${esc(c.n)}</span><b>${fmtR(c.a, 2)} → ${fmtR(c.b, 2)} (${sinalR(c.b - c.a)})</b></div>`).join("") : "") +
      `</div><div class="rsl-col"><div class="rsl-sub">Fornecedores com nota fiscal</div>` +
      (forn.length ? forn.slice(0, 6).map(f => `<div class="it-pont"><span title="${esc(f.n)}">${esc(f.n)}</span><b>${fmtR(f.a, 2)} → ${fmtR(f.b, 2)}</b></div>`).join("") + (forn.length > 6 ? `<p class="rsl-nota">+ ${forn.length - 6} fornecedores menores</p>` : "") : `<p class="rsl-nota">Nenhum nos dois meses.</p>`) +
      (corp.length ? `<div class="rsl-sub">Rateio da corporação e reclassificações em ${esc(nomeMes(k))}</div>` + corp.slice(0, 4).map(linhaLanc).join("") : "") +
      (pes.length ? `<div class="rsl-sub">Lançamentos pesados (a partir de R$ ${fmtR(LIMITE_PESADO)})</div>` + pes.slice(0, 4).map(linhaLanc).join("") : "") + `</div></div></details>`;
  }).join("") +
    (ccs.length > 8 ? `<button class="chip" data-filtro-obras="rescc">${todos ? "Mostrar só os 8 primeiros" : "Ver todos os centros (" + ccs.length + ")"}</button>` : "") + `</div></div>`;

  // visão geral (todos os centros juntos) fica no fim, recolhida
  const cats = CAT_RES.map(c => ({ k: c[0], nome: c[1], ant: A.porCat[c[0]] || 0, atu: B.porCat[c[0]] || 0 })).map(c => Object.assign(c, { df: c.atu - c.ant }))
    .filter(c => Math.abs(c.ant) >= 0.5 || Math.abs(c.atu) >= 0.5), maiorG = Math.max(1, ...cats.map(c => Math.abs(c.df)));
  h += `<details class="bloco rsl-geral"><summary><h2>Todos os centros juntos</h2><span class="muted">o custo ${liq >= 0 ? "subiu" : "desceu"} ${sinalR(liq)} (de R$ ${fmtR(A.total, 2)} para R$ ${fmtR(B.total, 2)})</span></summary><div class="bloco__corpo">` +
    cats.map(c => `<div class="var-cc var-cc--${c.df >= 0.5 ? "sobe" : c.df <= -0.5 ? "desce" : "igual"}"><span class="nm umalinha"><i class="bolinha" style="background:${COR_CAT[c.k]}"></i><b>${esc(c.nome)}</b></span>
      <span class="de-para">R$ ${fmtR(c.ant, 2)} → R$ ${fmtR(c.atu, 2)}</span><span class="bv"><i style="width:${Math.abs(c.df) / maiorG * 100}%"></i></span><b>${c.df >= 0.5 ? "▲" : c.df <= -0.5 ? "▼" : "•"} ${sinalR(c.df)}</b><span class="pc"></span></div>`).join("") +
    `<p class="explica">Salário e encargos = classes 3102010…; Benefícios = 3102020…; Fornecedor = lançamento com "VR.REF.NF" (nota fiscal) no texto; Rateio da corporação = texto "ADM->…"; Reclassificação = texto "Rateio/Resquício"; Depreciação = classes 3117; o resto fica em Outros. O extrato do SAP não traz o número do pedido: aparecem o documento SAP, o usuário que lançou e o texto (nota fiscal e fornecedor).</p></div></details>`;
  return h;
}
