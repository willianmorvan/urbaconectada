/* =====================================================================
   RATEIO BACKOFFICE — ORIGEM DAS LINHAS (02/12/2026) — EM TESTE, NÃO publicado
   Mostra, na Análise de resquícios, DE ONDE VEIO cada linha que sobrou no centro:
   número da nota, analista, texto da linha, obra de origem → centro, valor.

   Como funciona (só leitura; nada é gravado, renomeado ou apagado):
   1. Entra em  Reclassificações e NDs › <ano> › <aaaamm>  (fica ao lado de "00 - Projeto Urba Conectada",
      dentro da pasta da equipe que já é conectada na tela inicial › Pastas: não há conexão nova).
   2. Lê só a aba "Planilha ND" dos arquivos "Anexo_D - Nota de Débito…". Ignora as duas notas da própria ferramenta
      ("Planilha ND - Rateio backoffice…" e "Planilha ND - Resquícios…"), o RITM, a aba "Check Coletores" e os arquivos temporários (~$).
      O Anexo_B (Reclassificações) fica de fora: é de obra para obra, não tem centro.
   3. Analista e número da nota vêm do NOME DO ARQUIVO (o usuário do SAP não é o analista: ele só lança).
   4. Liga a linha do SAP à da nota por CENTRO + CLASSE + VALOR (centavos). Valor igual em outro centro/classe é coincidência.
   5. Nunca bloqueia o cartão: sem pasta, sem mês ou sem a linha, o cartão continua como antes e diz o que faltou.
   Usa: abrirAbas (leitura.js), UCPastas.pasta (acesso-pastas.js, sem mudar o arquivo), S.cadastro.diagramas (nome da obra).
   ===================================================================== */
const ORIGEM_PASTA = "Reclassificações e NDs";
const ORIGEM_CACHE = {};

// "202610- Anexo_D - Nota de Débito-Willian - 7320939.xlsx" → { analista: "Willian", nota: "7320939", compilado: false }
function origemNomeArquivo(nome){
  const base = String(nome).replace(/\.xlsx$/i, "").trim();
  const nota = (base.match(/(\d{7})\s*$/) || [])[1] || "";
  const m = base.match(/Nota de D[ée]bito\s*-\s*(.+?)(?:\s*-\s*\d{7})?\s*$/i);
  let ana = m ? m[1] : "";
  const compilado = /compilado/i.test(ana);
  ana = ana.replace(/\(.*?\)/g, "").replace(/[-\s]+$/g, "").trim();
  ana = ana ? ana.charAt(0).toUpperCase() + ana.slice(1).toLowerCase() : "";
  return { analista: ana, nota, compilado };
}
const origemEhNotaDeAnalista = nome => { const n = normalizar(nome); return /\.XLSX$/.test(n) && !/^~\$/.test(nome) && /NOTA DE DEBITO/.test(n) && /ANEXO.?D/.test(n) && !/^PLANILHA ND/.test(n); };

// obra de origem pelo diagrama (ou, se não achar, pela empresa) no cadastro de diagramas; sem achar, o código
function origemObraDe(l){
  const ds = (S.cadastro && S.cadastro.diagramas) || [], limpa = n => String(n || "").split(" - ")[0].trim();
  const porDiag = l.diagDe && ds.find(d => String(d.codigo) === String(l.diagDe));
  if (porDiag && porDiag.nome) return { codigo: l.empDe, nome: limpa(porDiag.nome) };
  const porEmp = l.empDe && ds.find(d => d.empresa === l.empDe && d.divisao === l.divDe && d.nome);
  return { codigo: l.empDe, nome: porEmp ? limpa(porEmp.nome) : "" };
}

// lê a aba Planilha ND de um arquivo: só as linhas que vão para um centro (CC2)
async function origemLerArquivo(file){
  const wb = await abrirAbas(file), L = await wb.ler("Planilha ND");
  if (!L) throw new Error("não foi encontrada a aba Planilha ND");
  let ri0 = -1, I = null;
  for (let ri = 0; ri < Math.min(L.length, 20) && ri0 < 0; ri++) {
    const ln = L[ri] || [], ix = rx => ln.findIndex(v => v != null && rx.test(normalizar(v)));
    const classe = ix(/^CLASSE$/), cc2 = ix(/^CC2$/);
    if (classe >= 0 && cc2 >= 0) { ri0 = ri; I = { classe, cc2, valor: ix(/^VALOR$/), pedido: ix(/^PEDIDO$/), empDe: ix(/^EMPRESA DE$/), divDe: ix(/^DIVISAO DE$/), diagDe: ix(/^DIAGRAMA1$/), texto: ix(/^TEXTO$/) }; }
  }
  if (ri0 < 0) throw new Error("não foi encontrado o cabeçalho (Classe / CC2)");
  const out = [], g = (ln, i) => i >= 0 ? ln[i] : undefined;
  for (let ri = ri0 + 1; ri < L.length; ri++) {
    const ln = L[ri] || [], cc = txt(g(ln, I.cc2)).toUpperCase();
    if (!RX_CENTRO.test(cc)) continue;
    const vs = [g(ln, I.pedido), g(ln, I.valor)].map(num).filter(v => typeof v === "number" && isFinite(v) && v !== 0);
    if (!vs.length) continue;
    out.push({ cc, classe: txt(g(ln, I.classe)), valores: vs, valor: Math.round(vs[0] * 100) / 100,
      empDe: txt(g(ln, I.empDe)), divDe: txt(g(ln, I.divDe)), diagDe: txt(g(ln, I.diagDe)), texto: txt(g(ln, I.texto)), linha: ri + 1 });
  }
  return out;
}

// descobre a pasta do mês. Devolve { pasta } ou { motivo }
async function origemAcharPasta(k){
  if (S.origemPastaTeste) return { pasta: S.origemPastaTeste };   // só para teste no navegador do app
  if (!window.UCPastas) return { motivo: "semPastas" };
  if ((await UCPastas.situacao()) !== "ok") return { motivo: "naoConectada" };
  const ano = k.slice(0, 4), aaaamm = ano + k.slice(5, 7);
  if (!(await UCPastas.pasta([ORIGEM_PASTA]))) return { motivo: "semRaiz" };
  const mes = await UCPastas.pasta([ORIGEM_PASTA, ano, aaaamm]);
  return mes ? { pasta: mes } : { motivo: "semMes", aaaamm };
}

/* lê o mês k ("2026-10"). Devolve { ok:true, arquivos:[{ nome, analista, nota, compilado, linhas }], falhas:[nome], aaaamm }
   ou { ok:false, motivo, aaaamm }. Guarda na memória da página (não grava arquivo). Só guarda quando leu de verdade. */
async function origemNotas(k){
  if (ORIGEM_CACHE[k]) return ORIGEM_CACHE[k];
  const aaaamm = k.slice(0, 4) + k.slice(5, 7), p = await origemAcharPasta(k);
  if (!p.pasta) return { ok: false, motivo: p.motivo, aaaamm };
  const arquivos = [], falhas = [];
  try {
    for await (const e of p.pasta.values()) {
      if (e.kind !== "file" || !origemEhNotaDeAnalista(e.name)) continue;
      try { const f = await e.getFile(); arquivos.push(Object.assign({ nome: e.name, linhas: await origemLerArquivo(f) }, origemNomeArquivo(e.name))); }
      catch (err) { falhas.push(e.name); }
    }
  } catch (err) { return { ok: false, motivo: "semLeitura", aaaamm }; }
  // com número de nota primeiro; "compilado" por último
  arquivos.sort((a, b) => (a.compilado - b.compilado) || ((b.nota ? 1 : 0) - (a.nota ? 1 : 0)) || a.nome.localeCompare(b.nome));
  return ORIGEM_CACHE[k] = { ok: true, arquivos, falhas, aaaamm };
}

// linhas das notas que explicam (centro + classe + valor). Devolve [{ arq, lin }] — a primeira é a que vale
function origemAcharLinhas(O, cc, classe, valor){
  const r = [];
  if (!O || !O.ok) return r;
  O.arquivos.forEach(arq => arq.linhas.forEach(lin => {
    if (lin.cc === cc && String(lin.classe) === String(classe) && lin.valores.some(v => Math.abs(v - valor) < 0.015)) r.push({ arq, lin });
  }));
  return r;
}
// todas as linhas de notas de analista que vão para o centro (cc), uma vez só por (classe, valor, texto)
function origemLinhasDoCentro(O, cc){
  const vistos = new Set(), r = [];
  if (!O || !O.ok) return r;
  O.arquivos.forEach(arq => arq.linhas.forEach(lin => {
    if (lin.cc !== cc) return;
    const ch = [lin.classe, lin.valor, normalizar(lin.texto)].join("|"); if (vistos.has(ch)) return;
    vistos.add(ch); r.push({ arq, lin });
  }));
  return r;
}

/* ---------- textos ---------- */
const origemR = v => "R$ " + fmtR(Math.abs(v), 2);
// frase quando a origem não pôde ser lida (vai embaixo do cartão; o cartão continua como antes)
function origemAviso(O){
  if (!O) return "";
  if (O.ok) return O.falhas.length ? `Não foi possível abrir: ${O.falhas.map(esc).join(", ")}.` : "";
  const m = O.motivo;
  const t = m === "naoConectada" ? "Para mostrar de qual nota veio cada linha, conecte a pasta da equipe (tela inicial › Pastas) e clique em Permitir."
    : m === "semRaiz" ? `Para mostrar de qual nota veio cada linha, a pasta da equipe conectada precisa ter a pasta “${ORIGEM_PASTA}” (ela fica ao lado da pasta do projeto).`
    : m === "semMes" ? `Ainda não há a pasta ${O.aaaamm} dentro de “${ORIGEM_PASTA}”: sem ela, não é possível mostrar de qual nota veio a linha.`
    : m === "semLeitura" ? `Não foi possível ler a pasta ${O.aaaamm} de “${ORIGEM_PASTA}”.` : "";
  return t;
}
// texto da nota vem em CAIXA ALTA: só se estiver todo em maiúscula é suavizado (cada palavra com inicial maiúscula, ligações em minúscula)
const origemTexto = t => {
  const s = String(t || "").trim(); if (!s || s !== s.toUpperCase()) return s;
  const lig = new Set(["a", "e", "o", "de", "da", "do", "das", "dos", "em", "para", "com", "na", "no"]);
  return s.toLowerCase().split(/\s+/).map((w, i) => i && lig.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
};
const origemLinhaHtml =(rot, txtHtml) => `<div class="orig-l"><span>${rot}</span><span>${txtHtml}</span></div>`;

// bloco "De onde veio" de UMA linha de nota. it = { arq, lin }; extra = { descClasse }
function origemBlocoNota(it, extra){
  const { arq, lin } = it, ob = origemObraDe(lin), obra = ob.nome ? `${esc(ob.codigo)} ${esc(ob.nome)}` : esc(ob.codigo || "—");
  const quem = `${arq.nota ? "Nota " + esc(arq.nota) + " · " : ""}Nota de Débito${arq.analista ? " do <b>" + esc(arq.analista) + "</b>" : ""}${arq.compilado ? " (arquivo compilado)" : ""}`;
  return `<div class="orig">${origemLinhaHtml("Nota", quem)}${lin.texto ? origemLinhaHtml("O que é", esc(origemTexto(lin.texto))) : ""}
    ${origemLinhaHtml("Reclassificado", `da obra <b>${obra}</b> para o centro <b>${esc(lin.cc)}</b>`)}
    ${extra && extra.descClasse ? origemLinhaHtml("Classe", esc(extra.descClasse)) : ""}${origemLinhaHtml("Valor", `<b>${origemR(lin.valor)}</b>`)}</div>`;
}

// linhas lançadas no SAP depois da extração (custo): de onde vieram. ls = linhas do SAP; devolve html ("" se nada)
function origemBlocoSobra(O, ls, cc){
  const g = new Map();
  ls.forEach(l => {
    const m = origemAcharLinhas(O, cc, l.classe, l.valor)[0];
    let rot, chave;
    if (m) { rot = `Nota ${m.arq.nota || "(sem número)"} · Nota de Débito${m.arq.analista ? " do " + m.arq.analista : ""}`; chave = "N|" + m.arq.nome; }
    else { const a = /^ADM->([^>]+)->([^>]+)->/i.exec(l.texto || ""); rot = a ? `Rateio da corporação (ADM → ${a[1]} → ${a[2]})` : "Lançamento no SAP"; chave = "R|" + rot; }
    const x = g.get(chave) || g.set(chave, { rot, itens: new Map(), tot: 0 }).get(chave);
    const nc = String(l.descClasse || l.classe || "").trim().toLowerCase().replace(/^./, c => c.toUpperCase()) || String(l.classe);
    x.itens.set(nc, (x.itens.get(nc) || 0) + l.valor); x.tot += l.valor;
  });
  const gs = [...g.values()].filter(x => Math.abs(x.tot) >= 0.01).sort((a, b) => Math.abs(b.tot) - Math.abs(a.tot));
  if (!gs.length) return "";
  return `<div class="orig">` + gs.map(x => `<div class="orig-g"><b>${esc(x.rot)}</b>` +
    [...x.itens.entries()].filter(([, v]) => Math.abs(v) >= 0.01).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).map(([n, v]) => `<div class="orig-s"><span>${esc(n)}</span><b>R$ ${fmtR(v, 2)}</b></div>`).join("") +
    (x.itens.size > 1 ? `<div class="orig-s orig-s--t"><span>Total</span><b>R$ ${fmtR(x.tot, 2)}</b></div>` : "") + `</div>`).join("") + `</div>`;
}
