/* =====================================================================
   COMERCIAL › FOTOS PARA O APP DO CLIENTE (era "Relatório Fotográfico" até 18/11/2026) — tela de personalização (16/11/2026, pedido do Felipe)
   Lê e grava os 4 arquivos de Banco de dados\Produção\Relatório Fotográfico\ (UCPastas "relatorioFotografico"):
     relfoto_parametro.json (regras e modo teste/valendo) · relfoto_responsavel.json (pessoas)
     relfoto_obra_responsavel.json (obra → pessoa) · relfoto_disciplina.json (disciplinas)
   Os 2 fluxos do Power Automate leem esses arquivos todo dia. O Fluxo 1 começa às 00:05 e espera até o "horario_envio"
   (16/11/2026: 08:01); aviso, lembrete e atraso só caem em DIA ÚTIL (sem sábado, domingo e feriados de comum_feriado.json). Por isso:
     - nomes de arquivo, pasta e colunas NÃO mudam;
     - nada é gravado sem "Conferir e salvar"; antes de gravar, a versão anterior vai para _anteriores\;
     - se o arquivo mudou depois que a página abriu, não grava (pede para abrir de novo).
   Obras: sempre da lista única (Banco de dados\_Comum\comum_obra.json).
   Feriados: lista comum (Banco de dados\_Comum\comum_feriado.json), editada na aba Feriados; o Fluxo 1 lê.
   ===================================================================== */
(function(){
  // em = textos dos 3 e-mails (aviso, lembrete, prazo vencido), editáveis na aba E-mails (17/11/2026, pedido do Felipe); os Fluxos 1 e 3 leem
  const ARQ = { par: "relfoto_parametro.json", pes: "relfoto_responsavel.json", obr: "relfoto_obra_responsavel.json", dis: "relfoto_disciplina.json", em: "relfoto_email.json", fer: "comum_feriado.json" };
  const NOME_ARQ = { par: "regras", pes: "pessoas", obr: "obras", dis: "disciplinas", em: "e-mails", fer: "feriados" };
  const NA_COMUM = { fer: true };   // estes ficam em Banco de dados\_Comum (os outros em ...\Relatório Fotográfico)
  // ajustes que o Forms (e, para disciplina, o Fluxo 2) precisam e que o Claude faz: a tela anota, o botão "Levar para o Claude" copia o pedido (16/11/2026)
  const PEND = "relfoto_forms_pendente.json";
  // 17/11/2026: aba Painel (lê relfoto_painel.json, que o Fluxo 4 grava sempre que o painel do SharePoint muda)
  // e botão "Enviar e-mail de teste" (grava um pedido em _teste_envio\; o Fluxo 3 manda o e-mail SÓ para o e-mail de teste e grava <pedido>_feito.json)
  const PAINEL = "relfoto_painel.json", PASTA_TESTE = "_teste_envio";
  const S = { pasta: null, pastaComum: null, comum: [], orig: {}, dados: {}, marca: {}, pend: [], aba: "situacao", erros: [], ruins: new Set(), painel: null, painelData: null, painelErro: "", testes: [],
              retrato: false, semPasta: false };   // Abrir na hora (24/11/2026): retrato = só a última leitura guardada no navegador (nada se muda nem grava)
  const pastaDe = t => NA_COMUM[t] ? S.pastaComum : S.pasta;
  const $ = s => document.querySelector(s);
  const conteudo = $("#conteudo");
  const esc = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clone = o => JSON.parse(JSON.stringify(o));
  const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const dois = n => String(n).padStart(2, "0");
  const iso = d => d.getFullYear() + "-" + dois(d.getMonth() + 1) + "-" + dois(d.getDate());
  const hoje = () => iso(new Date());
  const br = s => { if (!s) return "—"; const [a, m, d] = String(s).split("-"); return d + "/" + m + "/" + a; };
  const brD = d => dois(d.getDate()) + "/" + dois(d.getMonth() + 1) + "/" + d.getFullYear();
  const semana = d => ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"][d.getDay()];
  const addD = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const proxId = l => l.reduce((m, r) => Math.max(m, +r.id || 0), 0) + 1;
  const emailOk = s => /^[^@\s;,]+@[^@\s;,]+\.[^@\s;,]+$/.test(String(s || "").trim());
  // vários e-mails num campo só (e-mail de teste): separados por ";" ou ","
  const listaEmails = s => String(s || "").split(/[;,]/).map(x => x.trim().toLowerCase()).filter(Boolean);
  const horaOk = s => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(s || "").trim());

  /* ---------- dia útil: sem sábado, domingo e feriados ativos de comum_feriado.json (a mesma regra do Fluxo 1) ---------- */
  const feriados = () => new Set((S.dados.fer || []).filter(f => f.ativo !== false && f.data).map(f => String(f.data).slice(0, 10)));
  const ehUtil = (d, F) => d.getDay() !== 0 && d.getDay() !== 6 && !F.has(iso(d));
  const proxUtil = (d, F) => { let x = new Date(d); for (let i = 0; i < 60 && !ehUtil(x, F); i++) x = addD(x, 1); return x; };          // o próprio dia, se for útil
  const depoisUtil = (d, F) => proxUtil(addD(d, 1), F);                                                                                  // o 1º dia útil depois
  const uteisAntes = (d, n, F) => { let x = new Date(d), c = 0; for (let i = 0; i < 120 && c < n; i++) { x = addD(x, -1); if (ehUtil(x, F)) c++; } return x; };
  const porque = (d, F) => d.getDay() === 6 ? "sábado" : d.getDay() === 0 ? "domingo" : F.has(iso(d)) ? (((S.dados.fer || []).find(f => String(f.data).slice(0, 10) === iso(d)) || {}).nome || "feriado") : "";
  const urlOk = s => /^https?:\/\/\S+$/i.test(String(s || "").trim());
  const vazio = v => v == null || String(v).trim() === "";

  /* ---------- regras (relfoto_parametro.json): como cada chave aparece na tela ---------- */
  const CAMPOS = [
    { k: "periodicidade_meses", rot: "A cada quantos meses abre uma rodada", tipo: "int", min: 1 },
    { k: "data_primeira_rodada", rot: "Dia da 1ª rodada", tipo: "data", ajuda: "As próximas rodadas abrem no mesmo dia do mês (use um dia até 24). Se cair em sábado, domingo ou feriado, abre no próximo dia útil." },
    { k: "horario_envio", rot: "Horário dos e-mails", tipo: "hora", ajuda: "Hora de Brasília em que saem o aviso, o lembrete e o atraso. Trocar o horário vale a partir do dia seguinte." },
    { k: "prazo_dias", rot: "Dias para responder (corridos)", tipo: "int", min: 1, ajuda: "Contados do dia em que a rodada abre. Se o último dia cair em sábado, domingo ou feriado, passa para o próximo dia útil." },
    { k: "lembrete_automatico", rot: "Mandar lembrete sozinho", tipo: "bool" },
    { k: "lembrete_dias_antes", rot: "Lembrete: quantos dias úteis antes do prazo", tipo: "int", min: 1, ajuda: "Conta só dias úteis. O aviso de atraso sai no 1º dia útil depois do prazo." },
    { k: "minimo_fotos_padrao", rot: "Mínimo de fotos por disciplina (padrão)", tipo: "int", min: 0 },
    { k: "copia_emails", rot: "Em cópia em todos os e-mails da rodada", tipo: "emails", podeVazio: true, ajuda: "Recebem cópia do aviso, do lembrete e do atraso. Vários e-mails: separe com ponto e vírgula (;). No modo teste ninguém recebe cópia." },
    { k: "copia_atraso", rot: "Cópia do aviso de atraso (e-mail)", tipo: "email", podeVazio: true },
    { k: "gestor_painel", rot: "Quem acompanha o painel (e-mail)", tipo: "email", podeVazio: true },
    { k: "link_forms", rot: "Link do Forms (o que vai no e-mail)", tipo: "url" },
    { k: "link_painel", rot: "Link do painel (lista do SharePoint)", tipo: "url", podeVazio: true },
    { k: "link_cartilha", rot: "Link da cartilha de fotos", tipo: "url", podeVazio: true },
    { k: "instrucoes", rot: "Instruções que vão no e-mail de aviso", tipo: "texto", largo: true }
  ];
  const DA_SITUACAO = ["modo", "email_teste"];
  const campo = k => CAMPOS.find(c => c.k === k) || (k === "email_teste" ? { k, rot: "E-mail(s) de teste", tipo: "emails" } : k === "modo" ? { k, rot: "Modo", tipo: "modo" } : { k, rot: k.replace(/_/g, " "), tipo: "livre", podeVazio: true });
  const par = k => { const r = S.dados.par.find(x => x.chave === k); return r ? r.valor : null; };
  const parO = k => { const r = S.orig.par.find(x => x.chave === k); return r ? r.valor : null; };
  const valendo = v => v === "valendo";

  /* ---------- ler ---------- */
  async function lerJson(pasta, nome){ const f = await (await pasta.getFileHandle(nome)).getFile(); return { f, v: JSON.parse(await f.text()) }; }

  async function iniciar(){
    if (window.UCAcesso) { await UCAcesso.exigir({ modulo: "planejamento_controle", sub: "comercial" }); UCAcesso.mostrarUsuario(); }  // login (Governança de acesso, 17/11/2026)
    await usarRetrato();   // Abrir na hora (24/11/2026): mostra já o que foi lido por último; a pasta atualiza logo depois
    if (!window.UCPastas) return falha("O arquivo acesso-pastas.js não foi encontrado. Abra a página pela Central do Planejamento e Controle.");
    const sit = await UCPastas.faixa();
    if (sit === "semNavegador") return falha("Abra esta página no <b>Microsoft Edge</b>. Este navegador não permite que a página grave na pasta.");
    S.pasta = await UCPastas.pasta("relatorioFotografico");
    if (!S.pasta) {
      if (sit === "ok") return falha("A pasta <b>Banco de dados › Produção › Relatório Fotográfico</b> não foi encontrada na pasta da equipe.");
      return falha("Para ver e alterar as Fotos para o App do Cliente, conecte a pasta da equipe no aviso <b>embaixo da tela</b> (vale para todas as páginas).");
    }
    try { await carregar(); } catch (e) { falha("Não foi possível ler os arquivos das Fotos para o App do Cliente: " + esc(e.message)); }
  }
  // com retrato na tela: continua mostrando (só ver) e a faixa de pasta embaixo avisa o que falta
  function falha(html){ if (S.retrato) { S.semPasta = true; desenhar(); return; } conteudo.innerHTML = `<div class="vazio">${html}</div>`; }

  async function carregar(){
    S.pastaComum = null;
    try { S.pastaComum = await UCPastas.pasta("comum"); } catch (e) {}
    // 24/11/2026: todos os arquivos ao mesmo tempo (antes um por um); o estado só muda quando tudo chegou
    const ts = Object.keys(ARQ);
    const [lidos, comum, pend] = await Promise.all([
      Promise.all(ts.map(t => NA_COMUM[t]   // feriados: se a pasta _Comum ou o arquivo não existirem, começa vazio (o arquivo é criado ao salvar)
        ? (S.pastaComum ? lerJson(S.pastaComum, ARQ[t]).catch(() => null) : Promise.resolve(null))
        : lerJson(S.pasta, ARQ[t]))),
      S.pastaComum ? lerJson(S.pastaComum, "comum_obra.json").then(r => r.v, () => []) : Promise.resolve([]),
      lerJson(S.pasta, PEND).then(r => r.v, () => []),   // ainda não existe = nenhum ajuste anotado
      lerPainel(), lerTestes()
    ]);
    ts.forEach((t, i) => { const r = lidos[i]; S.marca[t] = r ? r.f.lastModified : null; S.orig[t] = r ? r.v : []; S.dados[t] = clone(S.orig[t]); });
    S.comum = comum; S.pend = pend;
    const vinhaDoRetrato = S.retrato; S.retrato = false; S.semPasta = false;
    links(); if (vinhaDoRetrato) redesenharSemAtrapalhar(); else desenhar();
    guardarRetrato();
  }

  /* ---------- Abrir na hora (24/11/2026) ----------
     Guarda no navegador o que foi lido da pasta (sem as marcas de data dos arquivos). Enquanto a tela mostra o retrato,
     nada pode ser mudado, salvo nem pedido; a conferência "o arquivo mudou?" usa sempre a leitura de verdade (S.marca, só em carregar). */
  const CH_RETRATO = "comercial:retrato";
  function guardarRetrato(){
    if (window.UC && UC.cache) UC.cache.gravar(CH_RETRATO, { v: 1, orig: S.orig, comum: S.comum, pend: S.pend, painel: S.painel, painelData: S.painelData, painelErro: S.painelErro, testes: S.testes });
  }
  async function usarRetrato(){
    if (!window.UC || !UC.cache) return;
    const r = await UC.cache.ler(CH_RETRATO);
    if (!r || r.v !== 1 || !r.orig || !Object.keys(ARQ).every(t => Array.isArray(r.orig[t]))) return;
    for (const t in ARQ) { S.orig[t] = r.orig[t]; S.dados[t] = clone(r.orig[t]); }
    S.comum = Array.isArray(r.comum) ? r.comum : []; S.pend = Array.isArray(r.pend) ? r.pend : [];
    S.painel = Array.isArray(r.painel) ? r.painel : null; S.painelData = r.painelData || null; S.painelErro = r.painelErro || ""; S.testes = Array.isArray(r.testes) ? r.testes : [];
    S.retrato = true;
    try { links(); desenhar(); } catch (e) { console.error(e); }
  }
  const podeRedesenhar = () => { const a = document.activeElement; return !document.querySelector("dialog[open]") && !(a && conteudo.contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)); };
  // troca o retrato pela leitura de verdade sem tirar a pessoa do que está fazendo
  function redesenharSemAtrapalhar(){
    if (podeRedesenhar()) return desenhar();
    const a = document.activeElement;
    if (a && conteudo.contains(a)) a.addEventListener("blur", () => setTimeout(redesenharSemAtrapalhar, 0), { once: true });
    else setTimeout(redesenharSemAtrapalhar, 500);
  }

  /* ---------- painel (relfoto_painel.json, gravado pelo Fluxo 4 "Fotos para o App do Cliente - Painel para a Central") ---------- */
  async function lerPainel(){
    let painel = null, data = null, erro = "";   // só troca o que está na tela quando a leitura termina
    try { const { f, v } = await lerJson(S.pasta, PAINEL); painel = Array.isArray(v) ? v : []; data = f.lastModified; }
    catch (e) { erro = e && e.name === "NotFoundError" ? "ainda não existe" : (e.message || "não pôde ser lido"); }
    S.painel = painel; S.painelData = data; S.painelErro = erro;
  }
  /* ---------- pedidos de e-mail de teste (_teste_envio\pedido_*.json e pedido_*_feito.json) ---------- */
  async function lerTestes(){
    let pt; try { pt = await S.pasta.getDirectoryHandle(PASTA_TESTE); } catch (e) { S.testes = []; return; }
    const ped = {}, feito = {}, hs = [];
    for await (const [nome, h] of pt.entries()) if (h.kind === "file" && /^pedido_.*\.json$/i.test(nome)) hs.push([nome, h]);
    await Promise.all(hs.map(async ([nome, h]) => {   // 24/11/2026: os pedidos ao mesmo tempo
      try { const v = JSON.parse(await (await h.getFile()).text()); if (/_feito\.json$/i.test(nome)) feito[nome.replace(/_feito\.json$/i, ".json")] = v; else ped[nome] = v; } catch (e) {}
    }));
    S.testes = Object.keys(ped).sort().reverse().map(n => ({ nome: n, ped: ped[n], feito: feito[n] || null }));
  }

  function links(){
    const p = $("#lkPainel"), f = $("#lkForms");
    const lp = parO("link_painel"), lf = parO("link_forms");
    p.hidden = !lp; if (lp) p.href = lp;
    f.hidden = !lf; if (lf) f.href = lf;
  }

  /* ---------- nomes ---------- */
  const pessoa = id => S.dados.pes.find(p => p.id === id);
  const nomePessoa = id => { const p = pessoa(id); return p ? (p.nome || "(sem nome)") : "—"; };
  const oficial = o => S.comum.find(c => c.id === o.obra_id);

  /* ---------- o que mudou (para a barra e para a conferência) ---------- */
  const ROT = { nome: "nome", email: "e-mail", papel: "papel", observacao: "observação", nome_forms: "nome no Forms", disciplina: "nome", ordem: "ordem", minimo_fotos: "mínimo de fotos" };
  const fmt = v => v === true ? "sim" : v === false ? "não" : typeof v === "number" ? String(v) : vazio(v) ? "(vazio)" : String(v).length > 60 ? "“" + String(v).slice(0, 57) + "…”" : "“" + v + "”";
  function mudancas(){
    const L = [], forms = [];
    const por = (t, txt, aba) => L.push({ t, txt, aba });
    for (const r of S.dados.par) {
      const o = S.orig.par.find(x => x.id === r.id), c = campo(r.chave);
      const aba = DA_SITUACAO.includes(r.chave) ? "situacao" : "regras";
      if (!o) por("par", "Regra nova “" + c.rot + "”: " + fmt(r.valor), aba);
      else if (!igual(o.valor, r.valor)) por("par", r.chave === "modo" ? "MODO: " + (valendo(o.valor) ? "valendo" : "teste") + " → " + (valendo(r.valor) ? "VALENDO" : "teste") : c.rot + ": " + fmt(o.valor) + " → " + fmt(r.valor), aba);
    }
    for (const r of S.dados.pes) {
      const o = S.orig.pes.find(x => x.id === r.id), quem = r.nome || "(pessoa sem nome)";
      if (!o) { por("pes", "Pessoa nova: " + quem + (r.email ? " (" + r.email + ")" : ""), "pessoas"); continue; }
      for (const c of ["nome", "email", "papel", "observacao"]) if (!igual(o[c] ?? null, vazio(r[c]) ? null : r[c])) por("pes", quem + ": " + ROT[c] + " " + fmt(o[c]) + " → " + fmt(r[c]), "pessoas");
      if (o.ativo !== r.ativo) por("pes", quem + ": " + (r.ativo ? "volta a participar" : "deixa de participar"), "pessoas");
    }
    // F(html para a tela, pedido em texto simples para o Claude, mexe também no Fluxo 2?)
    const F = (html, pedido, fluxo) => forms.push({ html, pedido, fluxo: !!fluxo });
    for (const r of S.dados.obr) {
      const o = S.orig.obr.find(x => x.id === r.id), obra = r.obra_nome;
      if (!o) { por("obr", "Obra incluída: " + obra + " (responsável: " + nomePessoa(r.responsavel_id) + ")", "obras"); if (r.ativo) F("Na pergunta <b>Obra</b> do Forms, incluir a opção " + cop(r.nome_forms), "Pergunta \"Obra\": incluir a opção \"" + r.nome_forms + "\" (obra " + obra + ", responsável " + nomePessoa(r.responsavel_id) + ")."); continue; }
      if (o.responsavel_id !== r.responsavel_id) por("obr", obra + ": responsável " + nomePessoa(o.responsavel_id) + " → " + nomePessoa(r.responsavel_id), "obras");
      if (!igual(o.nome_forms, r.nome_forms)) { por("obr", obra + ": nome no Forms " + fmt(o.nome_forms) + " → " + fmt(r.nome_forms), "obras"); F("Na pergunta <b>Obra</b> do Forms, trocar a opção “" + esc(o.nome_forms) + "” por " + cop(r.nome_forms), "Pergunta \"Obra\": trocar a opção \"" + o.nome_forms + "\" por \"" + r.nome_forms + "\" (obra " + obra + ")."); }
      if (o.ativo !== r.ativo) { por("obr", obra + ": " + (r.ativo ? "volta para a rodada" : "sai da rodada"), "obras"); if (!r.ativo) F("Remover a opção “" + esc(r.nome_forms) + "” da pergunta <b>Obra</b> do Forms.", "Pergunta \"Obra\": tirar a opção \"" + r.nome_forms + "\" (a obra saiu da rodada)."); else F("Conferir se a opção " + cop(r.nome_forms) + " existe na pergunta <b>Obra</b> do Forms.", "Pergunta \"Obra\": conferir se existe a opção \"" + r.nome_forms + "\"; se não existir, incluir (a obra voltou para a rodada)."); }
      if (!igual(o.observacao ?? null, vazio(r.observacao) ? null : r.observacao)) por("obr", obra + ": observação " + fmt(o.observacao) + " → " + fmt(r.observacao), "obras");
    }
    // disciplina: cada uma é uma pergunta de fotos no Forms E uma linha fixa no Fluxo 2 (ação "Disciplinas", liga a pergunta à pasta da disciplina)
    for (const r of S.dados.dis) {
      const o = S.orig.dis.find(x => x.id === r.id), nome = r.disciplina || "(sem nome)";
      if (!o) { por("dis", "Disciplina nova: " + nome, "disciplinas"); F("No Forms, criar a pergunta de fotos " + cop(r.disciplina) + " e incluir no Fluxo 2.", "Disciplina nova \"" + r.disciplina + "\" (ordem " + r.ordem + "): criar no Forms a pergunta de fotos (Carregar arquivo, igual às outras disciplinas) e incluir a linha dela na ação \"Disciplinas\" do Fluxo 2 \"Fotos para o App do Cliente - Resposta recebida\" (pelo arquivo de montagem 6, reimportando com \"Atualizar\" e ligando o fluxo de novo).", true); continue; }
      for (const c of ["disciplina", "ordem", "minimo_fotos", "observacao"]) if (!igual(o[c] ?? null, vazio(r[c]) ? null : r[c])) por("dis", nome + ": " + ROT[c] + " " + fmt(o[c]) + " → " + fmt(r[c]), "disciplinas");
      if (!igual(o.disciplina, r.disciplina)) F("No Forms, trocar o título da pergunta “" + esc(o.disciplina) + "” por " + cop(r.disciplina) + " e ajustar o Fluxo 2.", "Disciplina renomeada: no Forms, trocar o título da pergunta de fotos \"" + o.disciplina + "\" por \"" + r.disciplina + "\"; no Fluxo 2, trocar o nome da disciplina na ação \"Disciplinas\" (é o nome da pasta das fotos).", true);
      if (o.ativa !== r.ativa) { por("dis", nome + ": " + (r.ativa ? "volta a ser pedida" : "deixa de ser pedida"), "disciplinas"); F("No Forms, " + (r.ativa ? "mostrar novamente" : "remover") + " a pergunta de fotos “" + esc(r.disciplina) + "”" + (r.ativa ? "" : " e remover do Fluxo 2") + ".", (r.ativa ? "Disciplina volta a ser pedida: no Forms, conferir se a pergunta de fotos \"" + r.disciplina + "\" existe (se não, criar) e se o Fluxo 2 tem a linha dela na ação \"Disciplinas\"." : "Disciplina deixa de ser pedida: no Forms, tirar a pergunta de fotos \"" + r.disciplina + "\"; no Fluxo 2, tirar a linha dela da ação \"Disciplinas\"."), true); }
    }
    for (const r of S.dados.fer) {
      const o = S.orig.fer.find(x => x.id === r.id), qual = (r.nome || "(sem nome)") + " " + br(r.data);
      if (!o) { por("fer", "Feriado novo: " + qual, "feriados"); continue; }
      for (const c of ["data", "nome", "observacao"]) if (!igual(o[c] ?? null, vazio(r[c]) ? null : r[c])) por("fer", qual + ": " + (c === "data" ? "data" : ROT[c]) + " " + fmt(o[c]) + " → " + fmt(r[c]), "feriados");
      if (o.ativo !== r.ativo) por("fer", qual + ": " + (r.ativo ? "volta a contar" : "deixa de contar"), "feriados");
    }
    for (const o of S.orig.fer) if (!S.dados.fer.some(r => r.id === o.id)) por("fer", "Feriado tirado da lista: " + o.nome + " " + br(o.data), "feriados");
    for (const r of S.dados.em) {
      const o = S.orig.em.find(x => x.id === r.id); if (!o) continue;
      for (const c of CAMPOS_EM) if (!igual(o[c.k] ?? "", r[c.k] ?? "")) por("em", "E-mail “" + r.nome + "”: " + c.rot.toLowerCase() + " mudou", "emails");
    }
    return { L, forms };
  }
  const cop =t => `<code class="copiar" title="Clique para copiar">${esc(t)}</code>`;

  /* ---------- conferência (o que impede salvar) ---------- */
  function validar(){
    const E = [], ruins = new Set();
    const erro = (msg, aba, chave) => { E.push({ msg, aba }); if (chave) ruins.add(chave); };
    const emails = {};
    for (const p of S.dados.pes) {
      const quem = p.nome || "pessoa sem nome";
      if (vazio(p.nome)) erro("Pessoa sem nome (aba Pessoas).", "pessoas", "pes:" + p.id + ":nome");
      if (p.ativo && !emailOk(p.email)) erro(quem + ": e-mail inválido ou vazio.", "pessoas", "pes:" + p.id + ":email");
      const e = String(p.email || "").trim().toLowerCase();
      if (e) { if (emails[e]) erro("O e-mail " + e + " está em duas pessoas.", "pessoas", "pes:" + p.id + ":email"); emails[e] = 1; }
    }
    const nf = {};
    for (const o of S.dados.obr) {
      if (!o.ativo) continue;
      const p = pessoa(o.responsavel_id);
      if (!p) erro(o.obra_nome + ": escolha o responsável.", "obras", "obr:" + o.id + ":responsavel_id");
      else if (!p.ativo) erro(o.obra_nome + ": o responsável (" + p.nome + ") não participa mais. Escolha outra pessoa ou retire a obra da rodada.", "obras", "obr:" + o.id + ":responsavel_id");
      const n = String(o.nome_forms || "").trim().toLowerCase();
      if (!n) erro(o.obra_nome + ": falta o nome que aparece no Forms.", "obras", "obr:" + o.id + ":nome_forms");
      else { if (nf[n]) erro("O nome no Forms “" + o.nome_forms + "” está em duas obras.", "obras", "obr:" + o.id + ":nome_forms"); nf[n] = 1; }
    }
    const dn = {};
    for (const d of S.dados.dis) {
      if (vazio(d.disciplina)) erro("Disciplina sem nome.", "disciplinas", "dis:" + d.id + ":disciplina");
      const n = String(d.disciplina || "").trim().toLowerCase(); if (n) { if (dn[n]) erro("A disciplina “" + d.disciplina + "” aparece duas vezes.", "disciplinas", "dis:" + d.id + ":disciplina"); dn[n] = 1; }
      if (d.minimo_fotos != null && (!Number.isInteger(d.minimo_fotos) || d.minimo_fotos < 0)) erro(d.disciplina + ": mínimo de fotos deve ser um número inteiro (0 ou mais).", "disciplinas", "dis:" + d.id + ":minimo_fotos");
    }
    for (const r of S.dados.par) {
      const c = campo(r.chave), v = r.valor, aba = DA_SITUACAO.includes(r.chave) ? "situacao" : "regras", k = "par:" + r.chave + ":valor";
      if (c.tipo === "int" && (!Number.isInteger(v) || v < (c.min || 0))) erro(c.rot + ": use um número inteiro" + (c.min ? " a partir de " + c.min : "") + ".", aba, k);
      if (c.tipo === "data" && !/^\d{4}-\d{2}-\d{2}$/.test(v || "")) erro(c.rot + ": escolha uma data.", aba, k);
      else if (r.chave === "data_primeira_rodada" && Number(String(v).slice(8, 10)) > 24) erro(c.rot + ": escolha um dia do mês até 24 (assim, mesmo empurrada para o próximo dia útil, a rodada não passa para o mês seguinte).", aba, k);
      if (c.tipo === "hora" && !horaOk(v)) erro(c.rot + ": use o formato HH:MM (ex.: 08:01).", aba, k);
      if (c.tipo === "email" && !(c.podeVazio && vazio(v)) && !emailOk(v)) erro(c.rot + ": e-mail inválido.", aba, k);
      if (c.tipo === "emails" && !(c.podeVazio && vazio(v))) { const l = listaEmails(v); if (!l.length) erro(c.rot + ": informe pelo menos um e-mail.", aba, k); else { const ruim = l.filter(x => !emailOk(x)); if (ruim.length) erro(c.rot + ": e-mail inválido (" + ruim.join(", ") + "). Separe os e-mails com ponto e vírgula (;).", aba, k); } }
      if (c.tipo === "url" && !(c.podeVazio && vazio(v)) && !urlOk(v)) erro(c.rot + ": o link deve começar com https://", aba, k);
      if (c.tipo === "texto" && vazio(v)) erro(c.rot + ": não pode ficar vazio.", aba, k);
    }
    if (par("lembrete_automatico") && Number.isInteger(par("lembrete_dias_antes")) && Number.isInteger(par("prazo_dias")) && par("lembrete_dias_antes") >= par("prazo_dias"))
      erro("O lembrete (" + par("lembrete_dias_antes") + " dias antes) sairia antes de a rodada abrir. Use menos dias que o prazo (" + par("prazo_dias") + ").", "regras", "par:lembrete_dias_antes:valor");
    const fd = {};
    for (const f of S.dados.fer) {
      const k = "fer:" + f.id + ":";
      if (!/^\d{4}-\d{2}-\d{2}$/.test(f.data || "")) erro("Feriado sem data (aba Feriados).", "feriados", k + "data");
      else { if (fd[f.data]) erro("A data " + br(f.data) + " aparece duas vezes na lista de feriados.", "feriados", k + "data"); fd[f.data] = 1; }
      if (vazio(f.nome)) erro("Feriado sem nome (aba Feriados).", "feriados", k + "nome");
    }
    for (const m of S.dados.em) {
      for (const c of CAMPOS_EM) {
        const v = String(m[c.k] ?? ""), k = "em:" + m.id + ":" + c.k;
        if (c.obrig && !v.trim()) erro("E-mail “" + m.nome + "”: " + c.rot.toLowerCase() + " não pode ficar vazio.", "emails", k);
        const ruim = (v.match(/\{[^}]*\}/g) || []).filter(x => !MARCAS.some(mm => mm.m === x));
        if (ruim.length) erro("E-mail “" + m.nome + "”: " + ruim.join(", ") + " não é um campo conhecido. Use só os botões de campos (ex.: {engenheiro}).", "emails", k);
      }
      if (!/\{obras\}/.test(m.texto || "")) erro("E-mail “" + m.nome + "”: o texto precisa ter {obras} (a lista das obras do engenheiro).", "emails", "em:" + m.id + ":texto");
    }
    S.erros = E; S.ruins = ruins;
    return E;
  }

  /* ---------- estado: barra de salvar, contadores das abas, campos com erro ---------- */
  function estado(){
    const { L } = mudancas(); validar();
    const b = $("#barraSalvar");
    b.hidden = !L.length;
    $("#bsTexto").innerHTML = "<b>" + L.length + (L.length === 1 ? " alteração" : " alterações") + "</b> ainda não " + (L.length === 1 ? "salva" : "salvas") + (S.erros.length ? " · <b>" + S.erros.length + " para corrigir</b>" : "");
    const conta = {}; L.forEach(m => conta[m.aba] = (conta[m.aba] || 0) + 1);
    document.querySelectorAll("#abas button").forEach(bt => { const n = conta[bt.dataset.aba]; const t = bt.textContent.replace(/\d+$/, "").trim(); bt.innerHTML = esc(t) + (n ? `<span class="n">${n}</span>` : ""); });
    conteudo.querySelectorAll("[data-t]").forEach(el => el.classList.toggle("erro", S.ruins.has(el.dataset.t + ":" + el.dataset.id + ":" + el.dataset.c)));
    conteudo.querySelectorAll("tr[data-linha]").forEach(tr => { const [t, id] = tr.dataset.linha.split(":"); const o = S.orig[t].find(x => String(x.id) === id), r = S.dados[t].find(x => String(x.id) === id); tr.classList.toggle("mudou", !!o && !igual(o, r)); });
    conteudo.querySelectorAll(".campo[data-chave]").forEach(c => c.classList.toggle("mudou", !igual(par(c.dataset.chave), parO(c.dataset.chave))));
    return L;
  }

  /* ---------- desenhar ---------- */
  function desenhar(){
    document.querySelectorAll("#abas button").forEach(b => b.classList.toggle("ativa", b.dataset.aba === S.aba));
    const f = { situacao: telaSituacao, painel: telaPainel, emails: telaEmails, pessoas: telaPessoas, obras: telaObras, regras: telaRegras, disciplinas: telaDisciplinas, feriados: telaFeriados, como: telaComo }[S.aba];
    conteudo.innerHTML = f();
    estado();
    if (S.aba === "emails") S.dados.em.forEach(m => previaEm(m.id));
    if (S.retrato) {   // Abrir na hora (24/11/2026): só ver até a leitura de verdade chegar
      conteudo.querySelectorAll("input,select,textarea,button").forEach(e => e.disabled = true);
      conteudo.insertAdjacentHTML("afterbegin", S.semPasta
        ? `<div class="muted" style="margin:0 0 8px">Mostrando o que foi lido por último neste computador. Para atualizar e alterar, conecte a pasta da equipe (aviso embaixo da tela).</div>`
        : `<div class="muted" style="margin:0 0 8px">⟳ Atualizando… (será possível alterar ao terminar)</div>`);
    }
  }

  const liga = (t, id, c, v, titulo) => `<label class="liga" title="${esc(titulo || "")}"><input type="checkbox" data-t="${t}" data-id="${esc(id)}" data-c="${c}" data-tipo="bool"${v ? " checked" : ""}><span></span></label>`;

  function rodadas(n){
    const ini = par("data_primeira_rodada"), per = par("periodicidade_meses"), prazo = par("prazo_dias");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ini || "") || !(per > 0) || !(prazo > 0)) return [];
    const [y, m, d] = ini.split("-").map(Number), h = new Date(); h.setHours(0, 0, 0, 0);
    const F = feriados(), out = [];
    // mesma conta do Fluxo 1: abre no 1º dia útil a partir do dia marcado; prazo = abertura + dias corridos, empurrado para dia útil;
    // lembrete = N dias úteis antes do prazo; atraso = 1º dia útil depois do prazo
    for (let k = 0; out.length < n && k < 400; k++) {
      const marcado = new Date(y, m - 1 + k * per, d), a = proxUtil(marcado, F), pzM = addD(a, prazo), pz = proxUtil(pzM, F);
      if (pz < h) continue;
      out.push({ nome: marcado.getFullYear() + "-" + dois(marcado.getMonth() + 1), a, aPor: iso(a) !== iso(marcado) ? brD(marcado) + " é " + porque(marcado, F) : "",
        lemb: par("lembrete_automatico") && par("lembrete_dias_antes") > 0 ? uteisAntes(pz, par("lembrete_dias_antes"), F) : null,
        pz, pzPor: iso(pz) !== iso(pzM) ? brD(pzM) + " é " + porque(pzM, F) : "", at: depoisUtil(pz, F) });
    }
    return out;
  }

  function telaSituacao(){
    const v = valendo(par("modo")), mudouModo = !igual(par("modo"), parO("modo"));
    const pesA = S.dados.pes.filter(p => p.ativo).length, obrA = S.dados.obr.filter(o => o.ativo).length, disA = S.dados.dis.filter(d => d.ativa).length;
    const rs = rodadas(3);
    const marco = (cls, rot, d, txt) => `<div class="marco marco--${cls}${d ? "" : " marco--off"}"><b>${d ? brD(d) + " (" + semana(d) + ")" : "—"}</b>${rot}${txt ? "<br><span class='muted'>" + esc(txt) + "</span>" : ""}</div>`;
    const hora = horaOk(par("horario_envio")) ? par("horario_envio") : "08:01";
    const emT = listaEmails(par("email_teste"));
    return `
      <h2>Situação</h2>
      <p class="intro">O que está valendo agora para os fluxos do Power Automate. Os e-mails saem <b>às ${esc(hora)}, só em dia útil</b> (sábado, domingo e feriado passam para o próximo dia útil). O que você salvar aqui vale a partir do próximo envio.</p>
      ${cartaoPendentes()}
      <div class="modo modo--${v ? "valendo" : "teste"}">
        <span class="modo__selo">${v ? "VALENDO" : "MODO TESTE"}</span>
        <div class="modo__txt">${v
          ? "Os e-mails são enviados <b>aos engenheiros</b>." + (vazio(par("copia_atraso")) ? "" : " A cópia do aviso de atraso vai para <b>" + esc(par("copia_atraso")) + "</b>.")
          : "Todos os e-mails vão <b>somente para " + (emT.length ? emT.map(esc).join(", ") : "(e-mail de teste vazio)") + "</b>, com “[TESTE]” no assunto e a indicação do destinatário original. Engenheiros e Augusto <b>não recebem nada</b>."}
          ${mudouModo ? "<br><b style='color:#C76A12'>Troca ainda não salva.</b>" : ""}</div>
        ${v ? `<button type="button" class="bt" id="btTeste">Voltar para modo teste</button>` : `<button type="button" class="bt bt--perigo" id="btPedirValendo">Passar para valendo…</button>`}
      </div>
      <div class="form" style="margin-top:16px">${campoHtml(S.dados.par.find(r => r.chave === "email_teste"), "Quem recebe todos os e-mails enquanto estiver em modo teste. É possível informar mais de um, separados por ponto e vírgula (;).")}</div>
      ${blocoTeste()}
      <div class="grade">
        <div class="caixa"><div class="caixa__rot">Pessoas que participam</div><div class="caixa__num">${pesA}</div><p>de ${S.dados.pes.length} cadastradas</p></div>
        <div class="caixa"><div class="caixa__rot">Obras na rodada</div><div class="caixa__num">${obrA}</div><p>de ${S.dados.obr.length} ligadas a uma pessoa</p></div>
        <div class="caixa"><div class="caixa__rot">Disciplinas pedidas</div><div class="caixa__num">${disA}</div><p>de ${S.dados.dis.length} cadastradas</p></div>
        <div class="caixa"><div class="caixa__rot">Prazo</div><div class="caixa__num">${esc(par("prazo_dias") ?? "—")} dias</div><p>a cada ${esc(par("periodicidade_meses") ?? "—")} meses</p></div>
      </div>
      <h3>Próximas rodadas (previsão pelas regras)</h3>
      ${rs.length ? `<div class="tempo">${rs.map(r => `<div class="rodada"><div class="rodada__nome">Rodada ${r.nome}</div>${marco("abre", "abre: e-mail de aviso às " + esc(hora), r.a, r.aPor ? r.aPor + ": passou para o próximo dia útil" : "")}${marco("lemb", "lembrete a quem não respondeu", r.lemb, r.lemb ? "" : "lembrete desligado")}${marco("prazo", "último dia para responder", r.pz, r.pzPor ? r.pzPor + ": passou para o próximo dia útil" : "")}${marco("atraso", "aviso de atraso", r.at)}</div>`).join("")}</div>
        <p class="muted" style="margin-top:8px">Se o painel já tiver linhas de uma rodada (mês), ela não abre novamente. Para testar a abertura novamente no mesmo mês, apague antes as linhas daquela rodada no painel.</p>`
        : `<p class="muted">Preencha as regras (aba Regras da rodada) para ver a previsão.</p>`}
      ${S.erros.length ? `<div class="erro-lista"><b>Para corrigir antes de salvar:</b><ul>${S.erros.map(e => `<li>${esc(e.msg)} <a href="#" data-ir="${e.aba}">ir</a></li>`).join("")}</ul></div>` : ""}`;
  }

  /* ---------- botão "Enviar e-mail de teste" (17/11/2026) ---------- */
  const TIPOS_TESTE = { aviso: "Aviso da rodada", lembrete: "Lembrete", atraso: "Prazo vencido", todos: "Os três" };
  const dataHora = s => { if (!s) return "—"; const d = new Date(s); return isNaN(d) ? String(s) : brD(d) + " " + dois(d.getHours()) + ":" + dois(d.getMinutes()); };
  function blocoTeste(){
    const salvo = listaEmails(parO("email_teste")), mudou = !igual(par("email_teste"), parO("email_teste"));
    let quem = ""; try { quem = localStorage.getItem("comercial.quem") || ""; } catch (e) {}
    return `<div class="teste-envio">
      <h3>Enviar e-mail de teste</h3>
      <p class="muted" style="margin:0">Envia agora um exemplo do e-mail, <b>só para ${salvo.length ? salvo.map(esc).join(", ") : "(e-mail de teste vazio)"}</b>, com “[TESTE]” no assunto e a indicação do destinatário original. Vale em qualquer modo (teste ou valendo). <b>Não altera o painel</b> e não envia nada aos engenheiros.</p>
      ${mudou ? `<div class="alerta">Você mudou o e-mail de teste e ainda não salvou. O e-mail de teste vai para o que está <b>salvo</b>. Use “Conferir e salvar” antes, se quiser o novo.</div>` : ""}
      <div class="opcoes">
        <fieldset><legend>Qual e-mail</legend>${Object.keys(TIPOS_TESTE).map((k, i) => `<label><input type="radio" name="tipoTeste" value="${k}"${i === 0 ? " checked" : ""}> ${TIPOS_TESTE[k]}</label>`).join("")}</fieldset>
        <fieldset><legend>Quantos</legend><label><input type="radio" name="qtdTeste" value="um" checked> Só 1 exemplo (o 1º engenheiro)</label><label><input type="radio" name="qtdTeste" value="todos"> Um por engenheiro</label></fieldset>
        <fieldset><legend>Quem está pedindo</legend><input type="text" id="quemTeste" value="${esc(quem)}" placeholder="seu nome" style="font:inherit;font-size:13px;border:1px solid var(--bege3);border-radius:8px;padding:6px 9px"></fieldset>
      </div>
      <div class="acoes-tab" style="margin:0"><button type="button" class="bt bt--forte" id="btEnviarTeste"${salvo.length ? "" : " disabled"}>Enviar e-mail de teste</button><button type="button" class="bt bt--sec bt--mini" id="btAtualizarTeste">Ver resultado novamente</button><span class="muted">Chega em poucos minutos (o OneDrive envia o pedido e o Power Automate verifica a pasta a cada minuto).</span></div>
      <div id="resTeste">${resTesteHtml()}</div>
    </div>`;
  }
  function resTesteHtml(){
    const t = S.testes[0]; if (!t) return "";
    const p = t.ped || {}, f = t.feito, oque = (TIPOS_TESTE[p.tipo] || p.tipo) + " · " + (p.quantidade === "todos" ? "um por engenheiro" : "só 1 exemplo");
    if (!f) return `<div class="res-teste res-teste--espera"><b>Último pedido: aguardando o Power Automate…</b> ${esc(oque)} · pedido em ${esc(dataHora(p.pedido_em))}${p.pedido_por ? " por " + esc(p.pedido_por) : ""}.<br><span class="muted">Se passar de 10 minutos, veja o histórico do fluxo “Fotos para o App do Cliente - E-mail de teste (botão)”.</span></div>`;
    if (f.situacao !== "ok") return `<div class="res-teste res-teste--erro"><b>Último pedido com erro</b> (${esc(oque)}, ${esc(dataHora(f.feito_em))}). ${esc(f.emails_enviados || 0)} e-mail(s) saíram antes do erro. Veja o histórico do fluxo “Fotos para o App do Cliente - E-mail de teste (botão)”.</div>`;
    return `<div class="res-teste res-teste--ok"><b>Último pedido: feito.</b> ${esc(f.emails_enviados)} e-mail(s) de teste enviados para <b>${esc(String(f.para || "").split(";").join(", "))}</b> em ${esc(dataHora(f.feito_em))} (${esc(oque)}).${Array.isArray(f.engenheiros) && f.engenheiros.length ? "<br><span class='muted'>Exemplo de: " + f.engenheiros.map(esc).join(", ") + "</span>" : ""}</div>`;
  }
  let tTeste = 0;
  async function enviarTeste(){
    const tipo = (conteudo.querySelector("input[name=tipoTeste]:checked") || {}).value || "aviso";
    const quantidade = (conteudo.querySelector("input[name=qtdTeste]:checked") || {}).value || "um";
    const quem = ($("#quemTeste").value || "").trim();
    if (!quem) { $("#quemTeste").focus(); aviso("Informe quem está pedindo.", true); return; }
    try { localStorage.setItem("comercial.quem", quem); } catch (e) {}
    const para = listaEmails(parO("email_teste"));
    if (!confirm("Enviar o e-mail de teste (" + TIPOS_TESTE[tipo] + ", " + (quantidade === "todos" ? "um por engenheiro" : "só 1 exemplo") + ") para:\n" + para.join("\n") + "\n\nNinguém mais recebe.")) return;
    const bt = $("#btEnviarTeste"); bt.disabled = true;
    try {
      const d = new Date(), nome = "pedido_" + iso(d) + "_" + dois(d.getHours()) + dois(d.getMinutes()) + dois(d.getSeconds()) + ".json";
      const pt = await S.pasta.getDirectoryHandle(PASTA_TESTE, { create: true });
      await escrever(await pt.getFileHandle(nome, { create: true }), JSON.stringify({ tipo, quantidade, pedido_por: quem + " (tela Comercial)", pedido_em: iso(d) + "T" + dois(d.getHours()) + ":" + dois(d.getMinutes()) + ":" + dois(d.getSeconds()) }, null, 1) + "\n");
      await lerTestes(); const r = $("#resTeste"); if (r) r.innerHTML = resTesteHtml();
      aviso("Pedido gravado. O e-mail chega em poucos minutos.");
      // confere sozinho a cada 20 s, por até 10 min
      clearInterval(tTeste); let n = 0;
      tTeste = setInterval(async () => { n++; await lerTestes(); const r = $("#resTeste"); if (r) r.innerHTML = resTesteHtml(); if ((S.testes[0] && S.testes[0].feito) || n >= 30) clearInterval(tTeste); }, 20000);
    } catch (e) { aviso("Não foi possível gravar o pedido: " + e.message, true); }
    finally { bt.disabled = false; }
  }

  /* ---------- aba Painel ---------- */
  const ORDEM_SIT = { Atrasada: 0, Pendente: 1, Respondeu: 2 };
  const urlPasta = v => !v ? "" : typeof v === "string" ? v : (v.Url || v.url || "");
  const dia = s => { if (!s) return "—"; if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return br(s); const d = new Date(s); return isNaN(d) ? String(s).slice(0, 10) : brD(d); };
  function telaPainel(){
    const L = S.painel;
    const topo = `<h2>Painel</h2>
      <p class="intro">Quem já enviou as fotos da rodada atual. É uma cópia automática do painel do SharePoint: sempre que uma linha muda lá, o Power Automate (Fluxo 4) grava aqui em poucos minutos. <b>Você não precisa atualizar nada.</b></p>`;
    if (!L) return topo + `<div class="vazio">O arquivo do painel ${esc(S.painelErro || "ainda não existe")}. Ele é criado pelo Power Automate na primeira mudança do painel do SharePoint.<br><br><button type="button" class="bt" id="btLerPainel">Ler novamente</button></div>`;
    if (!L.length) return topo + `<div class="vazio">Nenhuma rodada aberta no painel agora.<br><br><button type="button" class="bt" id="btLerPainel">Ler novamente</button></div>`;
    const conta = { Respondeu: 0, Pendente: 0, Atrasada: 0 }; L.forEach(r => { conta[r.situacao] = (conta[r.situacao] || 0) + 1; });
    const rod = [...new Set(L.map(r => r.rodada).filter(Boolean))].join(", ");
    const atual = L.map(r => r.atualizado_em).filter(Boolean).sort().pop();
    const simul = L.filter(r => r.respondido_por === "SIMULAÇÃO").length;
    const linhas = L.slice().sort((a, b) => (ORDEM_SIT[a.situacao] ?? 9) - (ORDEM_SIT[b.situacao] ?? 9) || String(a.obra).localeCompare(String(b.obra), "pt-BR")).map(r => {
      const pasta = urlPasta(r.pasta_fotos), sim = r.respondido_por === "SIMULAÇÃO";
      const mail = r.email ? `<a class="bt bt--mini bt--sec" href="mailto:${esc(r.email)}?subject=${encodeURIComponent("Fotos para o App do Cliente — rodada " + (r.rodada || ""))}" title="${esc(r.email)}">✉ E-mail</a>` : "";
      return `<tr>
        <td><div class="oficial">${esc(r.obra)}${r.nome_forms && r.nome_forms !== r.obra ? `<small>no Forms: ${esc(r.nome_forms)}</small>` : ""}</div></td>
        <td>${esc(r.engenheiro || "—")}</td>
        <td><span class="sit sit--${esc(r.situacao)}">${esc(r.situacao || "—")}</span>${sim ? `<span class="simul" title="Linha alterada para demonstração (17/11/2026). Não é uma resposta real.">SIMULAÇÃO</span>` : ""}</td>
        <td class="cx">${esc(dia(r.prazo))}</td>
        <td class="cx">${r.data_resposta ? esc(dataHora(r.data_resposta)) : "—"}</td>
        <td>${r.total_fotos ? `<b>${esc(r.total_fotos)}</b> foto(s) em ${esc(r.disciplinas_com_fotos || 0)} disciplina(s)` : "—"}${r.fotos ? `<small>${esc(String(r.fotos).replace(/^SIMULAÇÃO \(para a reunião\) — /, ""))}</small>` : ""}</td>
        <td class="cx">${pasta ? `<a class="bt bt--mini" href="${esc(pasta)}" target="_blank" rel="noopener">Fotos ↗</a>` : "—"}</td>
        <td class="cx">${mail}</td></tr>`;
    }).join("");
    return topo + `
      ${simul ? `<div class="alerta"><b>${simul} linha(s) com SIMULAÇÃO</b>: alteradas de propósito para mostrar como o painel fica (reunião de 17/11/2026). Não são respostas reais. Os e-mails desta rodada de teste vão só para o e-mail de teste.</div>` : ""}
      <div class="grade">
        <div class="caixa"><div class="caixa__rot">Rodada</div><div class="caixa__num">${esc(rod || "—")}</div><p>${L.length} obra(s) na rodada</p></div>
        <div class="caixa caixa--Respondeu"><div class="caixa__rot">Respondeu</div><div class="caixa__num">${conta.Respondeu}</div><p>enviaram as fotos</p></div>
        <div class="caixa caixa--Pendente"><div class="caixa__rot">Pendente</div><div class="caixa__num">${conta.Pendente}</div><p>ainda no prazo</p></div>
        <div class="caixa caixa--Atrasada"><div class="caixa__rot">Atrasada</div><div class="caixa__num">${conta.Atrasada}</div><p>prazo vencido</p></div>
      </div>
      <h3>Obras da rodada</h3>
      <div class="tab-wrap"><table class="ed"><thead><tr><th>Obra</th><th>Engenheiro</th><th>Situação</th><th>Prazo</th><th>Resposta</th><th>Fotos</th><th>Pasta</th><th></th></tr></thead><tbody>${linhas}</tbody></table></div>
      <div class="acoes-tab"><button type="button" class="bt bt--sec bt--mini" id="btLerPainel">Ler novamente</button><span class="muted">Atualizado pelo Power Automate em ${esc(dataHora(atual))}${S.painelData ? " · arquivo de " + esc(dataHora(new Date(S.painelData).toISOString())) : ""}. A ordem é: atrasadas, pendentes, respondidas.</span></div>`;
  }

  /* ---------- aba E-mails: textos dos 3 e-mails (relfoto_email.json), 17/11/2026 ----------
     Os Fluxos 1 (rodada) e 3 (botão de teste) leem este arquivo e trocam os campos {…} pelos dados de cada engenheiro.
     Fixo (não editável, de propósito): a faixa amarela "MODO TESTE" e o "[TESTE]" do assunto, as cores e o link do botão (= link do Forms). */
  const CAMPOS_EM = [
    { k: "assunto", rot: "Assunto", obrig: true },
    { k: "titulo", rot: "Título (faixa colorida)", obrig: true },
    { k: "subtitulo", rot: "Linha abaixo do título (opcional)" },
    { k: "texto", rot: "Texto da mensagem", obrig: true, area: true },
    { k: "botao", rot: "Texto do botão (abre o Forms)", obrig: true },
    { k: "rodape", rot: "Rodapé (letra pequena, opcional)", area: true }
  ];
  const MARCAS = [
    { m: "{engenheiro}", rot: "nome do engenheiro" }, { m: "{obras}", rot: "lista das obras dele" }, { m: "{rodada}", rot: "rodada (AAAA-MM)" },
    { m: "{prazo}", rot: "último dia para responder" }, { m: "{instrucoes}", rot: "instruções (aba Regras)" }, { m: "{cartilha}", rot: "link da cartilha" }
  ];
  const COR_EM = { aviso: "#195042", lembrete: "#F39530", atraso: "#F39530" };
  const ultimoCampoEm = {};
  function exemploEm(){
    const p = S.dados.pes.find(x => x.ativo && S.dados.obr.some(o => o.ativo && o.responsavel_id === x.id)) || { nome: "Fulano de Tal", id: -1 };
    const obras = S.dados.obr.filter(o => o.ativo && o.responsavel_id === p.id).map(o => o.obra_nome);
    const lin = (S.painel || [])[0];
    const rs = rodadas(1)[0];
    return { engenheiro: p.nome, email: p.email || "engenheiro@urba.com.br", obras: obras.length ? obras : ["Obra exemplo"],
      rodada: lin && lin.rodada || (rs ? rs.nome : hoje().slice(0, 7)), prazo: lin && lin.prazo ? dia(lin.prazo) : (rs ? brD(rs.pz) : "—"),
      instrucoes: par("instrucoes") || "", cartilha: par("link_cartilha") || "(em breve)" };
  }
  // mesma montagem do e-mail que os Fluxos 1 e 3 fazem (texto escapado, quebra de linha = <br>, campos trocados)
  function trocar(t, x, html){
    let s = String(t || "");
    if (html) s = esc(s).replace(/\r/g, "").replace(/\n/g, "<br>");
    const obras = html ? "<b style='color:#195042'>" + x.obras.map(esc).join("<br>") + "</b>" : x.obras.join(", ");
    const v = { "{engenheiro}": x.engenheiro, "{obras}": obras, "{rodada}": x.rodada, "{prazo}": x.prazo, "{instrucoes}": x.instrucoes, "{cartilha}": x.cartilha };
    for (const k in v) s = s.split(k).join(k === "{obras}" || !html ? v[k] : esc(v[k]));
    return s;
  }
  function htmlEmail(m, x){
    const cor = COR_EM[m.tipo] || "#195042";
    return `<div style="font-family:Segoe UI,Arial,sans-serif;font-size:14px;color:#1E2B27;max-width:620px">
      <p style="background:#FFF3CD;border:1px solid #F39530;padding:8px 12px;margin:0 0 8px"><b>MODO TESTE</b> — fora do teste, esta mensagem iria para ${esc(x.email)} <i>(esta faixa só aparece no modo teste)</i></p>
      <div style="background:${cor};color:#fff;padding:14px 18px;${m.tipo === "aviso" ? "border-bottom:3px solid #F39530" : ""}"><b style="font-size:17px">${trocar(m.titulo, x, true)}</b>${m.subtitulo ? `<br><span style="color:#EAF2EC">${trocar(m.subtitulo, x, true)}</span>` : ""}</div>
      <div style="padding:16px 18px;background:#FAF7F3"><p style="margin:0">${trocar(m.texto, x, true)}</p>
        <p style="margin:20px 0"><span style="background:#195042;color:#fff;padding:10px 20px;border-radius:20px;font-weight:600;display:inline-block">${trocar(m.botao, x, true)}</span></p>
        ${m.rodape ? `<p style="font-size:12.5px;color:#6B7A74;margin:0">${trocar(m.rodape, x, true)}</p>` : ""}</div></div>`;
  }
  function previaEm(id){
    const m = S.dados.em.find(x => String(x.id) === String(id)), box = conteudo.querySelector(`[data-previa="${id}"]`);
    if (!m || !box) return;
    const x = exemploEm();
    box.innerHTML = `<div class="em-assunto"><span class="muted">Assunto:</span> <b>[TESTE] </b>${esc(trocar(m.assunto, x, false))}</div>` + htmlEmail(m, x);
  }
  function inserirMarca(id, marca){
    const el = ultimoCampoEm[id] && document.contains(ultimoCampoEm[id]) ? ultimoCampoEm[id] : conteudo.querySelector(`[data-t="em"][data-id="${id}"][data-c="texto"]`);
    if (!el) return;
    const a = el.selectionStart ?? el.value.length, b = el.selectionEnd ?? a;
    el.value = el.value.slice(0, a) + marca + el.value.slice(b);
    el.focus(); el.selectionStart = el.selectionEnd = a + marca.length;
    aplicar(el); estado(); previaEm(id);
  }
  function telaEmails(){
    const ordem = { aviso: 1, lembrete: 2, atraso: 3 };
    const cards = S.dados.em.slice().sort((a, b) => (ordem[a.tipo] || 9) - (ordem[b.tipo] || 9)).map(m => {
      const quando = { aviso: "Sai no dia em que a rodada abre, para todos.", lembrete: "Sai " + esc(par("lembrete_dias_antes") ?? "—") + " dia(s) útil(eis) antes do prazo, só para quem não respondeu.", atraso: "Sai no 1º dia útil depois do prazo, só para quem não respondeu" + (vazio(par("copia_atraso")) ? "." : ", com cópia para " + esc(par("copia_atraso")) + " (fora do modo teste).") }[m.tipo] || "";
      return `<div class="em-card">
        <div class="em-card__cab"><b>${esc(m.nome)}</b><span class="muted">${quando}</span><span class="esp"></span><button type="button" class="bt bt--mini bt--sec" data-voltar-em="${m.id}" title="Volta este e-mail para o texto salvo">Desfazer este e-mail</button></div>
        <div class="em-grade">
          <div class="form em-form">${CAMPOS_EM.map(c => `<label class="campo campo--largo"><span>${esc(c.rot)}</span>${c.area
            ? `<textarea data-t="em" data-id="${m.id}" data-c="${c.k}" rows="${c.k === "texto" ? 7 : 2}">${esc(m[c.k])}</textarea>`
            : `<input type="text" data-t="em" data-id="${m.id}" data-c="${c.k}" value="${esc(m[c.k])}">`}</label>`).join("")}
            <div class="campo campo--largo"><span>Campos preenchidos automaticamente (clique para inserir onde está o cursor)</span>
              <div class="chips">${MARCAS.map(x => `<button type="button" class="chip chip--marca" data-em="${m.id}" data-marca="${x.m}" title="${esc(x.rot)}">${x.m}</button>`).join("")}</div></div>
          </div>
          <div><div class="em-previa__rot">Como o engenheiro vai ver (exemplo com dados reais)</div><div class="em-previa" data-previa="${m.id}"></div></div>
        </div></div>`;
    }).join("");
    return `<h2>E-mails</h2>
      <p class="intro">O texto dos 3 e-mails automáticos. Altere o que for necessário e clique em <b>Conferir e salvar</b>: vale a partir do próximo envio. Para ver o e-mail chegar, depois de salvar use <b>Situação e modo › Enviar e-mail de teste</b>.</p>
      <div class="nota">Os campos entre chaves, como <b>{engenheiro}</b> e <b>{obras}</b>, são substituídos automaticamente pelos dados de cada engenheiro. O botão sempre abre o Forms (link da aba Regras).
        Fica fixo, por segurança: no modo teste, a faixa amarela e o “[TESTE]” no assunto.</div>
      ${S.dados.em.length ? cards : `<div class="vazio">O arquivo dos textos (relfoto_email.json) não foi encontrado.</div>`}`;
  }

  function telaPessoas(){
    const linhas = S.dados.pes.map(p => {
      const novo = !S.orig.pes.some(x => x.id === p.id);
      const obras = S.dados.obr.filter(o => o.responsavel_id === p.id && o.ativo);
      return `<tr data-linha="pes:${p.id}" class="${p.ativo ? "" : "inativa"} ${novo ? "nova" : ""}">
        <td><input type="text" data-t="pes" data-id="${p.id}" data-c="nome" value="${esc(p.nome)}" placeholder="Nome completo"></td>
        <td><input type="email" data-t="pes" data-id="${p.id}" data-c="email" value="${esc(p.email)}" placeholder="nome@urba.com.br"></td>
        <td><select data-t="pes" data-id="${p.id}" data-c="papel">${["engenheiro", "coordenador"].concat(["engenheiro", "coordenador"].includes(p.papel) || !p.papel ? [] : [p.papel]).map(o => `<option${o === p.papel ? " selected" : ""}>${esc(o)}</option>`).join("")}</select></td>
        <td><div class="chips">${obras.length ? obras.map(o => `<span class="chip">${esc(o.nome_forms)}</span>`).join("") : `<span class="chip chip--zero">nenhuma</span>`}</div></td>
        <td class="cx">${liga("pes", p.id, "ativo", p.ativo, "Participa das rodadas")}</td>
        <td><input type="text" data-t="pes" data-id="${p.id}" data-c="observacao" value="${esc(p.observacao)}" placeholder="—"></td>
        <td class="cx">${novo ? `<button type="button" class="bt bt--mini bt--sec" data-tirar="pes:${p.id}" title="Remover esta linha (ainda não foi salva)">✕</button>` : ""}</td></tr>`;
    }).join("");
    return `
      <h2>Pessoas</h2>
      <p class="intro">Quem recebe o e-mail da rodada (o responsável de cada obra). Para retirar alguém, desligue <b>Participa</b>; não é preciso apagar. As obras de quem sai passam para outra pessoa na aba <b>Obras</b>.</p>
      <div class="tab-wrap"><table class="ed"><thead><tr><th>Nome</th><th>E-mail corporativo</th><th>Papel</th><th>Obras dele(a) na rodada</th><th>Participa</th><th>Observação</th><th></th></tr></thead><tbody>${linhas}</tbody></table></div>
      <div class="acoes-tab"><button type="button" class="bt" id="btNovaPessoa">+ Incluir pessoa</button><span class="muted">Depois de incluir, ligue a pessoa às obras dela na aba Obras.</span></div>`;
  }

  function telaObras(){
    const ativos = S.dados.pes.filter(p => p.ativo);
    const linhas = S.dados.obr.map(o => {
      const of = oficial(o), novo = !S.orig.obr.some(x => x.id === o.id);
      const ops = ativos.slice(); const atual = pessoa(o.responsavel_id); if (atual && !atual.ativo) ops.push(atual);
      return `<tr data-linha="obr:${o.id}" class="${o.ativo ? "" : "inativa"} ${novo ? "nova" : ""}">
        <td><div class="oficial">${esc(of ? of.nome : o.obra_nome)}<small>${esc([of && of.sigla, of && of.municipio && of.municipio + (of.uf ? "/" + of.uf : "")].filter(Boolean).join(" · ") || "lista única de obras")}</small></div></td>
        <td><input type="text" data-t="obr" data-id="${o.id}" data-c="nome_forms" value="${esc(o.nome_forms)}"></td>
        <td><select data-t="obr" data-id="${o.id}" data-c="responsavel_id" data-tipo="id"><option value="">— escolha —</option>${ops.map(p => `<option value="${p.id}"${p.id === o.responsavel_id ? " selected" : ""}>${esc(p.nome || "(sem nome)")}${p.ativo ? "" : " (não participa)"}</option>`).join("")}</select></td>
        <td class="cx">${liga("obr", o.id, "ativo", o.ativo, "Entra na rodada")}</td>
        <td><input type="text" data-t="obr" data-id="${o.id}" data-c="observacao" value="${esc(o.observacao)}" placeholder="—"></td>
        <td class="cx">${novo ? `<button type="button" class="bt bt--mini bt--sec" data-tirar="obr:${o.id}" title="Remover esta linha (ainda não foi salva)">✕</button>` : ""}</td></tr>`;
    }).join("");
    const usadas = new Set(S.dados.obr.map(o => o.obra_id));
    const livres = S.comum.filter(c => c.ativa !== false && !usadas.has(c.id)).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    return `
      <h2>Obras</h2>
      <p class="intro">Qual obra entra na rodada e quem responde por ela. O nome oficial vem da <b>lista única de obras</b>; o <b>nome no Forms</b> é o que o engenheiro vê na lista do Forms e precisa ser <b>igual</b> à opção de lá. Se não for igual, a resposta entra no painel como “Fora da lista”.</p>
      ${cartaoPendentes()}
      <div class="tab-wrap"><table class="ed"><thead><tr><th>Obra (lista única)</th><th>Nome no Forms</th><th>Responsável</th><th>Na rodada</th><th>Observação</th><th></th></tr></thead><tbody>${linhas}</tbody></table></div>
      <div class="acoes-tab">${S.comum.length
        ? `<select id="selNovaObra"><option value="">Escolha uma obra da lista única…</option>${livres.map(c => `<option value="${c.id}">${esc(c.nome)}${c.sigla ? " (" + esc(c.sigla) + ")" : ""}</option>`).join("")}</select><button type="button" class="bt" id="btNovaObra">+ Incluir obra</button>`
        : `<span class="muted">Não foi possível ler a lista única de obras (Banco de dados › _Comum › comum_obra.json). Sem ela, não é possível incluir obra.</span>`}</div>
      <div class="nota">Obra nova ou nome no Forms trocado: a pergunta <b>Obra</b> do Forms também precisa mudar. Não é preciso fazer isso manualmente: ao salvar, aparece o botão <b>🤖 Levar para o Claude</b> com o pedido pronto.</div>`;
  }

  function campoHtml(r, ajuda){
    if (!r) return "";
    const c = campo(r.chave), v = r.valor, base = `data-t="par" data-id="${esc(r.chave)}" data-c="valor"`;
    let inp;
    if (c.tipo === "bool") inp = `<div class="linha-liga">${liga("par", r.chave, "valor", v)}<span>${v ? "Ligado" : "Desligado"}</span></div>`;
    else if (c.tipo === "int") inp = `<input type="number" step="1" min="${c.min || 0}" ${base} data-tipo="int" value="${esc(v)}">`;
    else if (c.tipo === "data") inp = `<input type="date" ${base} value="${esc(v)}">`;
    else if (c.tipo === "hora") inp = `<input type="time" ${base} value="${esc(v)}">`;
    else if (c.tipo === "texto") inp = `<textarea ${base}>${esc(v)}</textarea>`;
    else if (c.tipo === "emails") inp = `<input type="text" ${base} value="${esc(v)}" placeholder="nome@urba.com.br; outro@urba.com.br${c.podeVazio ? " (vazio = ninguém)" : ""}">`;
    else inp = `<input type="${c.tipo === "email" ? "email" : c.tipo === "url" ? "url" : "text"}" ${base} data-tipo="${c.podeVazio ? "nulo" : ""}" value="${esc(v)}" placeholder="${c.podeVazio ? "vazio = ninguém / não usa" : ""}">`;
    return `<label class="campo${c.largo ? " campo--largo" : ""}" data-chave="${esc(r.chave)}"><span>${esc(c.rot)}</span>${inp}<small>${esc(ajuda || c.ajuda || r.descricao || "")}${r.observacao && !c.ajuda ? " · " + esc(r.observacao) : ""}</small></label>`;
  }

  function telaRegras(){
    const ordem = CAMPOS.map(c => c.k);
    const lista = S.dados.par.filter(r => !DA_SITUACAO.includes(r.chave)).sort((a, b) => (ordem.indexOf(a.chave) + 1 || 99) - (ordem.indexOf(b.chave) + 1 || 99));
    return `
      <h2>Regras da rodada</h2>
      <p class="intro">Quando a rodada abre, quanto tempo o engenheiro tem, lembrete, atraso e o que vai no e-mail. A previsão das próximas datas aparece na aba <b>Situação e modo</b>.</p>
      <div class="form">${lista.map(r => campoHtml(r)).join("")}</div>`;
  }

  function telaDisciplinas(){
    const linhas = S.dados.dis.slice().sort((a, b) => (a.ordem ?? 99) - (b.ordem ?? 99)).map(d => {
      const novo = !S.orig.dis.some(x => x.id === d.id);
      return `<tr data-linha="dis:${d.id}" class="${d.ativa ? "" : "inativa"} ${novo ? "nova" : ""}">
        <td class="cx"><input type="number" step="1" min="1" data-t="dis" data-id="${d.id}" data-c="ordem" data-tipo="int" value="${esc(d.ordem)}"></td>
        <td><input type="text" data-t="dis" data-id="${d.id}" data-c="disciplina" value="${esc(d.disciplina)}"></td>
        <td class="cx"><input type="number" step="1" min="0" data-t="dis" data-id="${d.id}" data-c="minimo_fotos" data-tipo="int" value="${esc(d.minimo_fotos)}" placeholder="${esc(par("minimo_fotos_padrao") ?? "")}"></td>
        <td class="cx">${liga("dis", d.id, "ativa", d.ativa, "Pedida na rodada")}</td>
        <td><input type="text" data-t="dis" data-id="${d.id}" data-c="observacao" value="${esc(d.observacao)}" placeholder="—"></td>
        <td class="cx">${novo ? `<button type="button" class="bt bt--mini bt--sec" data-tirar="dis:${d.id}" title="Remover esta linha (ainda não foi salva)">✕</button>` : ""}</td></tr>`;
    }).join("");
    return `
      <h2>Disciplinas</h2>
      <p class="intro">As disciplinas em que o engenheiro envia fotos. Mínimo vazio = usa o padrão das regras (${esc(par("minimo_fotos_padrao") ?? "—")}).</p>
      <div class="alerta">Cada disciplina é <b>uma pergunta de fotos no Forms</b> e <b>uma linha no Fluxo 2</b> (que guarda as fotos na pasta da disciplina). Incluir, renomear ou retirar disciplina exige alterar os dois. Ao salvar, aparece o botão <b>🤖 Levar para o Claude</b> com o pedido pronto. Mínimo de fotos e ordem mudam só aqui.</div>
      ${cartaoPendentes()}
      <div class="tab-wrap"><table class="ed"><thead><tr><th>Ordem</th><th>Disciplina</th><th>Mínimo de fotos</th><th>Pedida</th><th>Observação</th><th></th></tr></thead><tbody>${linhas}</tbody></table></div>
      <div class="acoes-tab"><button type="button" class="bt" id="btNovaDisc">+ Incluir disciplina</button></div>`;
  }

  function telaFeriados(){
    const F = feriados(), anoQueVem = new Date().getFullYear() + 1;
    const temProx = S.dados.fer.some(f => f.ativo !== false && String(f.data || "").startsWith(String(anoQueVem)));
    const linhas = S.dados.fer.slice().sort((a, b) => String(a.data || "9").localeCompare(String(b.data || "9"))).map(f => {
      const novo = !S.orig.fer.some(x => x.id === f.id), d = /^\d{4}-\d{2}-\d{2}$/.test(f.data || "") ? new Date(f.data + "T00:00:00") : null;
      return `<tr data-linha="fer:${f.id}" class="${f.ativo !== false ? "" : "inativa"} ${novo ? "nova" : ""}">
        <td class="cx"><input type="date" data-t="fer" data-id="${f.id}" data-c="data" value="${esc(f.data)}"></td>
        <td class="cx muted">${d ? semana(d) : ""}</td>
        <td><input type="text" data-t="fer" data-id="${f.id}" data-c="nome" value="${esc(f.nome)}" placeholder="Nome do feriado"></td>
        <td class="cx">${liga("fer", f.id, "ativo", f.ativo !== false, "Conta como feriado")}</td>
        <td><input type="text" data-t="fer" data-id="${f.id}" data-c="observacao" value="${esc(f.observacao)}" placeholder="—"></td>
        <td class="cx"><button type="button" class="bt bt--mini bt--sec" data-tirar="fer:${f.id}" title="Remover da lista">✕</button></td></tr>`;
    }).join("");
    return `
      <h2>Feriados</h2>
      <p class="intro">Dias em que <b>nenhum e-mail sai</b>. Se a abertura, o prazo, o lembrete ou o atraso cair num destes dias (ou em sábado ou domingo), passa para o <b>próximo dia útil</b>. Para o dia não contar mais, desligue <b>Conta</b>.</p>
      <div class="nota">Esta é a <b>lista comum de feriados</b> da Produção Conectada (Banco de dados › _Comum › comum_feriado.json). Hoje, apenas as Fotos para o App do Cliente a utilizam. Ela já vem com os feriados nacionais de 2026 a 2028 (Carnaval e Corpus Christi incluídos). Feriado municipal: inclua aqui para que seja considerado.</div>
      ${S.pastaComum ? "" : `<div class="alerta">Não foi possível abrir a pasta <b>Banco de dados › _Comum</b>. Sem ela, os feriados não podem ser salvos.</div>`}
      ${temProx ? "" : `<div class="alerta">Ainda não há feriados de <b>${anoQueVem}</b> na lista. Inclua antes de virar o ano.</div>`}
      <div class="tab-wrap"><table class="ed"><thead><tr><th>Data</th><th>Dia</th><th>Feriado</th><th>Conta</th><th>Observação</th><th></th></tr></thead><tbody>${linhas || `<tr><td colspan="6" class="muted">Nenhum feriado na lista.</td></tr>`}</tbody></table></div>
      <div class="acoes-tab"><button type="button" class="bt" id="btNovoFeriado">+ Incluir feriado</button><span class="muted">${F.size} ${F.size === 1 ? "dia conta" : "dias contam"} como feriado.</span></div>`;
  }

  function telaComo(){
    return `
      <h2>Como funciona</h2>
      <div class="fluxo">
        <div class="fluxo__p fluxo__p--aqui"><b>1. Esta tela</b>Você altera pessoas, obras, regras e o modo. As alterações são salvas nos arquivos do Banco de dados.</div><div class="fluxo__s">→</div>
        <div class="fluxo__p"><b>2. Power Automate (${esc(horaOk(par("horario_envio")) ? par("horario_envio") : "08:01")}, dia útil)</b>Lê os arquivos todo dia. Abre a rodada e envia lembrete e aviso de atraso, sempre em dia útil.</div><div class="fluxo__s">→</div>
        <div class="fluxo__p"><b>3. Engenheiro</b>Recebe o e-mail e responde o Forms com as fotos de cada disciplina.</div><div class="fluxo__s">→</div>
        <div class="fluxo__p"><b>4. Relacionamento com Cliente (Augusto)</b>Vê no painel quem respondeu e abre as fotos na pasta Fotos.</div>
      </div>
      <h3>O que mudar, e onde</h3>
      <table class="simples"><thead><tr><th>Quero…</th><th>Onde</th></tr></thead><tbody>
        <tr><td>Testar sem enviar nada aos engenheiros / liberar o envio real</td><td>Só aqui: <b>Situação e modo</b>. “Passar para valendo…” pergunta o dia da 1ª rodada oficial.</td></tr>
        <tr><td>Ver agora como chega o e-mail (aviso, lembrete ou prazo vencido)</td><td><b>Situação e modo › Enviar e-mail de teste</b>. Vai somente para o e-mail de teste, em poucos minutos, e não altera o painel.</td></tr>
        <tr><td>Mudar o texto dos e-mails (aviso, lembrete, prazo vencido)</td><td>Só aqui: <b>E-mails</b>. Vale a partir do próximo envio.</td></tr>
        <tr><td>Ver quem respondeu, sem abrir o SharePoint</td><td>Aba <b>Painel</b>. O Power Automate atualiza automaticamente.</td></tr>
        <tr><td>Incluir, retirar ou corrigir e-mail de uma pessoa</td><td>Só aqui: <b>Pessoas</b> (e ligar às obras em <b>Obras</b>).</td></tr>
        <tr><td>Trocar o responsável de uma obra</td><td>Só aqui: <b>Obras</b>.</td></tr>
        <tr><td>Incluir obra ou mudar o nome que aparece no Forms</td><td>Aqui em <b>Obras</b>. O ajuste no Forms vai pelo botão <b>🤖 Levar para o Claude</b>.</td></tr>
        <tr><td>Mudar prazo, a cada quantos meses, horário dos e-mails, lembrete, cópia do atraso, instruções</td><td>Só aqui: <b>Regras da rodada</b>.</td></tr>
        <tr><td>Mais de uma pessoa recebendo os e-mails de teste</td><td>Só aqui: <b>Situação e modo</b>, e-mails separados por ponto e vírgula (;).</td></tr>
        <tr><td>Incluir um feriado (ou um feriado da cidade)</td><td>Só aqui: <b>Feriados</b>.</td></tr>
        <tr><td>Incluir, renomear ou retirar disciplina</td><td>Aqui em <b>Disciplinas</b>. O ajuste no Forms e no Fluxo 2 vai pelo botão <b>🤖 Levar para o Claude</b>.</td></tr>
        <tr><td>Trocar o responsável com uma rodada já aberta</td><td>Vale a partir da próxima rodada. Na rodada aberta, o lembrete e o atraso usam o e-mail gravado na linha do painel.</td></tr>
      </tbody></table>
      <h3>Segurança</h3>
      <ul class="muted" style="line-height:1.6">
        <li>Nada é gravado sem <b>Conferir e salvar</b>. Antes de gravar, a versão anterior de cada arquivo vai para <b>Banco de dados › Produção › Relatório Fotográfico › _anteriores</b>.</li>
        <li>Se alguém mudou o arquivo depois que você abriu a página, ela não grava e pede para abrir novamente.</li>
        <li>Passar para <b>valendo</b> pede confirmação.</li>
        <li>Os dados ficam em <b>Banco de dados › Produção › Relatório Fotográfico</b>. Não mude nomes de arquivo nem de pasta: os fluxos leem de lá. (A pasta guarda o nome antigo do módulo de propósito; o Relatório Fotográfico propriamente dito será outro módulo, da Produção.)</li>
      </ul>`;
  }

  /* ---------- editar ---------- */
  function aplicar(el){
    const t = el.dataset.t, id = el.dataset.id, c = el.dataset.c, tipo = el.dataset.tipo || "";
    let v;
    if (el.type === "checkbox") v = el.checked;
    else if (tipo === "int") v = el.value === "" ? null : Number(el.value);
    else if (tipo === "id") v = el.value === "" ? null : Number(el.value);
    else if (tipo === "nulo") v = el.value.trim() === "" ? null : el.value;
    else v = el.value;
    const r = t === "par" ? S.dados.par.find(x => x.chave === id) : S.dados[t].find(x => String(x.id) === id);
    if (r) r[c] = v;
  }
  conteudo.addEventListener("input", ev => { const el = ev.target.closest("[data-t]"); if (!el || el.type === "checkbox" || el.tagName === "SELECT" || S.retrato) return; aplicar(el); estado(); if (el.dataset.t === "em") previaEm(el.dataset.id); });
  conteudo.addEventListener("focusin", ev => { const el = ev.target.closest('[data-t="em"]'); if (el) ultimoCampoEm[el.dataset.id] = el; });
  conteudo.addEventListener("change", ev => { const el = ev.target.closest("[data-t]"); if (!el || S.retrato) return; aplicar(el); if (el.type === "checkbox" || el.tagName === "SELECT") desenhar(); else estado(); });
  conteudo.addEventListener("click", ev => {
    const ir = ev.target.closest("[data-ir]"); if (ir) { ev.preventDefault(); S.aba = ir.dataset.ir; desenhar(); return; }
    const cp = ev.target.closest("code.copiar"); if (cp) { copiar(cp.textContent); return; }
    if (S.retrato) return;   // Abrir na hora (24/11/2026): nada de mudar, gravar ou pedir a partir do retrato
    if (ev.target.closest("#btLevarClaude")) { copiar(textoPedido(), "Pedido copiado. Abra uma conversa do Claude no projeto, cole (Ctrl+V) e envie."); return; }
    const fe = ev.target.closest("[data-feito]"); if (fe) { marcarFeito(fe.dataset.feito); return; }
    const tirar = ev.target.closest("[data-tirar]");
    if (tirar) { const [t, id] = tirar.dataset.tirar.split(":"); S.dados[t] = S.dados[t].filter(r => String(r.id) !== id); if (t === "pes") S.dados.obr.forEach(o => { if (String(o.responsavel_id) === id) o.responsavel_id = null; }); desenhar(); return; }
    const id = ev.target.id;
    const marca = ev.target.closest("[data-marca]");
    if (marca) { inserirMarca(marca.dataset.em, marca.dataset.marca); return; }
    const volta = ev.target.closest("[data-voltar-em]");
    if (volta) { const id = volta.dataset.voltarEm, o = S.orig.em.find(x => String(x.id) === id), i = S.dados.em.findIndex(x => String(x.id) === id); if (o && i >= 0) { S.dados.em[i] = clone(o); desenhar(); } return; }
    if (id === "btEnviarTeste") { enviarTeste(); return; }
    if (id === "btAtualizarTeste") { lerTestes().then(() => { const r = $("#resTeste"); if (r) r.innerHTML = resTesteHtml() || `<div class="res-teste">Nenhum pedido de teste ainda.</div>`; }); return; }
    if (id === "btLerPainel") { lerPainel().then(() => { desenhar(); aviso(S.painel ? "Painel lido novamente." : "O arquivo do painel ainda não existe.", !S.painel); }); return; }
    if (id === "btPedirValendo") { abrirValendo(); return; }
    if (id === "btTeste") { S.dados.par.find(r => r.chave === "modo").valor = "teste"; desenhar(); }
    if (id === "btNovaPessoa") { S.dados.pes.push({ id: proxId(S.dados.pes), nome: "", email: "", papel: "engenheiro", ativo: true, observacao: null, criado_em: hoje(), alterado_em: hoje(), alterado_por: "" }); desenhar(); const ins = conteudo.querySelectorAll('input[data-c="nome"]'); ins[ins.length - 1].focus(); }
    if (id === "btNovaObra") {
      const sel = $("#selNovaObra"), c = S.comum.find(x => String(x.id) === sel.value);
      if (!c) { aviso("Escolha primeiro uma obra da lista.", true); return; }
      S.dados.obr.push({ id: proxId(S.dados.obr), obra_id: c.id, obra_nome: c.nome, nome_forms: c.nome, responsavel_id: null, ativo: true, observacao: null, criado_em: hoje(), alterado_em: hoje(), alterado_por: "" });
      desenhar();
    }
    if (id === "btNovoFeriado") { S.dados.fer.push({ id: proxId(S.dados.fer), data: "", nome: "", abrangencia: "municipal", ativo: true, observacao: null, criado_em: hoje(), alterado_em: hoje(), alterado_por: "" }); desenhar(); const ins = conteudo.querySelectorAll('input[data-c="nome"]'); const vaz = [...ins].find(i => !i.value); if (vaz) vaz.focus(); }
    if (id === "btNovaDisc") { S.dados.dis.push({ id: proxId(S.dados.dis), disciplina: "", ordem: S.dados.dis.reduce((m, d) => Math.max(m, d.ordem || 0), 0) + 1, minimo_fotos: null, ativa: true, observacao: null, criado_em: hoje(), alterado_em: hoje(), alterado_por: "" }); desenhar(); const ins = conteudo.querySelectorAll('input[data-c="disciplina"]'); ins[ins.length - 1].focus(); }
  });
  /* "Passar para valendo…" pergunta o dia da 1ª rodada de verdade (17/11/2026). Padrão: próximo dia útil (dia até 24; se passar, 1º dia útil do mês seguinte). */
  function abrirValendo(){
    const F = feriados(); let d = depoisUtil(new Date(new Date().setHours(0, 0, 0, 0)), F);
    if (d.getDate() > 24) d = proxUtil(new Date(d.getFullYear(), d.getMonth() + 1, 1), F);
    const inp = $("#dataValendo"); inp.value = iso(d); inp.min = iso(addD(new Date(), 1));
    ajudaValendo(); $("#dlgModo").showModal();
  }
  function ajudaValendo(){
    const v = $("#dataValendo").value, a = $("#dataValendoAjuda");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) { a.textContent = "Escolha o dia."; return; }
    const d = new Date(v + "T00:00:00"), F = feriados(), ab = proxUtil(d, F);
    const temTeste = (S.painel || []).some(r => r.rodada === v.slice(0, 7));
    a.innerHTML = "Abre " + (iso(ab) === v ? "em " + brD(d) + " (" + semana(d) + ")" : "em " + brD(ab) + " (" + brD(d) + " é " + esc(porque(d, F)) + ")") + ", às " + esc(horaOk(par("horario_envio")) ? par("horario_envio") : "08:01") + ". As próximas, no mesmo dia do mês, a cada " + esc(par("periodicidade_meses")) + " meses."
      + (Number(v.slice(8, 10)) > 24 ? "<br><b style='color:#B5402F'>Use um dia até 24.</b>" : "")
      + (temTeste ? "<br><b style='color:#B5402F'>O painel tem linhas de teste deste mês (" + esc(v.slice(0, 7)) + "): a rodada não abre enquanto elas existirem.</b>" : "");
  }
  $("#dataValendo").addEventListener("input", ajudaValendo);
  $("#btValendo").onclick = () => {
    if (S.retrato) return;
    const v = $("#dataValendo").value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) { aviso("Escolha o dia da 1ª rodada.", true); return; }
    if (Number(v.slice(8, 10)) > 24) { aviso("Escolha um dia do mês até 24.", true); return; }
    if (v <= hoje()) { aviso("Escolha um dia a partir de amanhã.", true); return; }
    S.dados.par.find(r => r.chave === "modo").valor = "valendo";
    const r = S.dados.par.find(x => x.chave === "data_primeira_rodada"); if (r) r.valor = v;
    $("#dlgModo").close(); desenhar();
  };
  $("#abas").addEventListener("click", ev => { const b = ev.target.closest("button[data-aba]"); if (!b || !S.dados.par) return; S.aba = b.dataset.aba; desenhar(); });
  $("#btAjuda").onclick = () => { if (!S.dados.par) return; S.aba = "como"; desenhar(); };
  document.querySelectorAll("[data-fechar]").forEach(b => b.onclick = () => b.closest("dialog").close());
  $("#btDesfazer").onclick = () => { if (S.retrato) return; if (!confirm("Desfazer todas as alterações que ainda não foram salvas?")) return; for (const t in ARQ) S.dados[t] = clone(S.orig[t]); desenhar(); };
  addEventListener("beforeunload", ev => { if (S.dados.par && mudancas().L.length) { ev.preventDefault(); ev.returnValue = ""; } });

  function copiar(txt, msg){ (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => aviso(msg || "Copiado: " + txt), () => aviso("Não foi possível copiar. Selecione o texto e use Ctrl+C.", true)); }
  let tAviso = 0;
  function aviso(txt, erro){ const a = $("#avisoFlutua"); a.textContent = txt; a.classList.toggle("erro", !!erro); a.hidden = false; clearTimeout(tAviso); tAviso = setTimeout(() => a.hidden = true, 3200); }

  /* ---------- conferir e salvar ---------- */
  $("#btRever").onclick = () => {
    if (S.retrato) return aviso("Atualizando… aguarde o término para salvar.", true);   // Abrir na hora: nunca a partir do retrato
    const { L, forms } = mudancas(); validar();
    const porArq = {}; L.forEach(m => (porArq[m.t] = porArq[m.t] || []).push(m.txt));
    let h = "";
    if (S.erros.length) h += `<div class="erro-lista"><b>Corrija antes de salvar:</b><ul>${S.erros.map(e => "<li>" + esc(e.msg) + "</li>").join("")}</ul></div>`;
    if (!igual(par("modo"), parO("modo")) && valendo(par("modo"))) h += `<div class="alerta"><b>Atenção: o modo passa para VALENDO.</b> A partir da próxima rodada, os e-mails serão enviados aos engenheiros.</div>`;
    for (const t of ["par", "pes", "obr", "dis", "em", "fer"]) if (porArq[t]) h += `<h4>${NOME_ARQ[t][0].toUpperCase() + NOME_ARQ[t].slice(1)}</h4><ul>${porArq[t].map(x => "<li>" + esc(x) + "</li>").join("")}</ul>`;
    if (forms.length) h += `<div class="nota"><b>Também é preciso alterar no Forms${forms.some(x => x.fluxo) ? " (e no fluxo)" : ""}:</b><ul>${forms.map(x => "<li>" + x.html + "</li>").join("")}</ul>
      Não é preciso fazer isso manualmente: ao salvar, estes ajustes ficam anotados e aparece o botão <b>🤖 Levar para o Claude</b>. Ele copia o pedido pronto; basta colar numa conversa do Claude.</div>`;
    h += `<p class="muted">Vale a partir do próximo envio dos fluxos (dia útil, no horário das regras). Horário trocado vale a partir do dia seguinte. A versão anterior de cada arquivo fica guardada em _anteriores.</p>`;
    $("#dsCorpo").innerHTML = h;
    try { $("#quem").value = localStorage.getItem("comercial.quem") || ""; } catch (e) {}
    $("#btSalvar").disabled = !!S.erros.length;
    $("#dlgSalvar").showModal();
  };
  $("#dsCorpo").addEventListener("click", ev => { const cp = ev.target.closest("code.copiar"); if (cp) copiar(cp.textContent); });

  $("#btSalvar").onclick = async () => {
    const quem = $("#quem").value.trim();
    if (S.retrato || !S.pasta) { aviso("Atualizando… aguarde o término para salvar.", true); return; }   // Abrir na hora (24/11/2026)
    if (!quem) { $("#quem").focus(); aviso("Informe quem está alterando.", true); return; }
    try { localStorage.setItem("comercial.quem", quem); } catch (e) {}
    if (validar().length) return;
    const bt = $("#btSalvar"); bt.disabled = true; bt.textContent = "Salvando…";
    try {
      const tipos = Object.keys(ARQ).filter(t => !igual(S.orig[t], S.dados[t]));
      const ajustes = mudancas().forms;   // calculado antes de gravar (depois, orig = dados)
      // 1) ninguém mudou os arquivos desde que a página abriu?
      for (const t of tipos) {
        const pa = pastaDe(t);
        if (!pa) throw new Error("Não foi possível abrir a pasta de " + NOME_ARQ[t] + " (Banco de dados › _Comum). Nada foi gravado.");
        let f = null; try { f = await (await pa.getFileHandle(ARQ[t])).getFile(); } catch (e) { if (S.marca[t] != null) throw e; }
        if ((f ? f.lastModified : null) !== S.marca[t]) throw new Error("O arquivo de " + NOME_ARQ[t] + " foi alterado por outra pessoa (ou pelo OneDrive) depois que você abriu a página. Nada foi gravado. Abra a página novamente (F5) e refaça a alteração.");
      }
      // 2) guarda a versão anterior e grava
      const d = new Date(), carimbo = iso(d) + "_" + dois(d.getHours()) + dois(d.getMinutes()) + dois(d.getSeconds());
      const assinatura = quem + " (tela Comercial)";
      for (const t of tipos) {
        const pa = pastaDe(t);
        const fh = await pa.getFileHandle(ARQ[t], { create: !!NA_COMUM[t] });
        const antes = await (await fh.getFile()).text();
        if (antes) await escrever(await (await pa.getDirectoryHandle("_anteriores", { create: true })).getFileHandle(ARQ[t].replace(/\.json$/, "") + "_" + carimbo + ".json", { create: true }), antes);
        const lista = S.dados[t].map(r => limpar(t, r));
        for (const r of lista) {
          const o = S.orig[t].find(x => x.id === r.id);
          if (!o || !igual(o, r)) { r.alterado_em = hoje(); r.alterado_por = assinatura; if (!o) r.criado_em = hoje(); }
        }
        await escrever(fh, "[\n" + lista.map(r => " " + JSON.stringify(r)).join(",\n") + "\n]\n");
      }
      // 3) anota o que o Claude precisa fazer no Forms / Fluxo 2
      if (ajustes.length) await anotarPendentes(ajustes, assinatura);
      $("#dlgSalvar").close();
      await carregar();
      if (ajustes.length) { S.aba = "situacao"; desenhar(); aviso("Salvo. Falta o ajuste no Forms: use o botão “Levar para o Claude”."); }
      else aviso("Salvo. Vale a partir do próximo envio dos fluxos.");
    } catch (e) {
      aviso(e.message.length > 160 ? "Não foi possível salvar: veja a mensagem na tela." : "Não foi possível salvar: " + e.message, true);
      $("#dsCorpo").insertAdjacentHTML("afterbegin", `<div class="erro-lista">${esc(e.message)}</div>`);
    } finally { bt.disabled = false; bt.textContent = "Salvar"; }
  };
  /* ---------- ajustes pendentes no Forms (relfoto_forms_pendente.json) ----------
     Cada linha: id, pedido (texto para o Claude), mexe_fluxo, situacao ("pendente" | "feito"), criado_em, criado_por, feito_em, feito_por.
     Os fluxos NÃO leem este arquivo. Quem faz o ajuste (o Claude) marca "feito"; a tela também deixa marcar. */
  async function gravarPend(lista){
    const fh = await S.pasta.getFileHandle(PEND, { create: true });
    await escrever(fh, "[\n" + lista.map(r => " " + JSON.stringify(r)).join(",\n") + "\n]\n");
  }
  async function anotarPendentes(ajustes, assinatura){
    let lista = []; try { lista = (await lerJson(S.pasta, PEND)).v; } catch (e) {}
    const abertos = new Set(lista.filter(r => r.situacao === "pendente").map(r => r.pedido));
    let id = proxId(lista);
    for (const a of ajustes) if (!abertos.has(a.pedido)) lista.push({ id: id++, pedido: a.pedido, mexe_fluxo: a.fluxo, situacao: "pendente", criado_em: hoje(), criado_por: assinatura, feito_em: null, feito_por: null });
    await gravarPend(lista);
  }
  const pendentes = () => S.pend.filter(r => r.situacao === "pendente");
  function textoPedido(){
    const p = pendentes(), fluxo = p.some(r => r.mexe_fluxo);
    return [
      "Claude, no projeto Produção Conectada, faça os ajustes pendentes das Fotos para o App do Cliente (pastas e arquivos ainda chamados Relatório Fotográfico / relfoto)" + (fluxo ? " no Forms e no Fluxo 2" : " no Forms") + ".",
      "",
      "Onde: Microsoft Forms de grupo \"Fotos para o App do Cliente\" (grupo Planejamento e Controle - Urba), pelo Chrome (extensão Claude in Chrome), na minha conta. Link de resposta: " + (parO("link_forms") || "(ver link_forms em relfoto_parametro.json)"),
      "Lista oficial: Banco de dados\\Produção\\Relatório Fotográfico\\relfoto_forms_pendente.json (itens com situacao = \"pendente\"). Contexto: Produção\\Documentação\\CONTINUAR - Relatório Fotográfico.md.",
      "",
      "O que fazer:",
      ...p.map((r, i) => (i + 1) + ". " + r.pedido + " [item " + r.id + "]"),
      "",
      "Regras:",
      "- Os nomes das opções têm que ficar exatamente como estão acima (o Fluxo 2 compara o texto).",
      "- Não mudar mais nada no Forms nem nos fluxos; não trocar o modo teste/valendo; não mandar e-mail a ninguém.",
      fluxo ? "- Fluxo 2: editar o arquivo de montagem 6, reimportar com \"Atualizar\" e ligar o fluxo de novo. Testar com uma resposta de teste antes de dar como pronto." : "- Depois de mudar, abra o Forms como quem responde e confira se a opção aparece.",
      "- No fim, marque cada item como feito no relfoto_forms_pendente.json (situacao = \"feito\", feito_em, feito_por), com backup antes, e me diga o que foi feito."
    ].join("\n");
  }
  function cartaoPendentes(){
    const p = pendentes(); if (!p.length) return "";
    return `<div class="pend"><div class="pend__cab"><b>Falta ajustar no Forms${p.some(r => r.mexe_fluxo) ? " e no fluxo" : ""}</b> · ${p.length} ${p.length === 1 ? "item" : "itens"}
        <span class="esp"></span><button type="button" class="bt bt--forte" id="btLevarClaude" title="Copia o pedido pronto. Cole numa conversa do Claude, que fará o ajuste no Forms.">🤖 Levar para o Claude</button></div>
      <ol>${p.map(r => `<li>${esc(r.pedido)} <span class="muted">(${br(r.criado_em)})</span> <button type="button" class="bt bt--mini bt--sec" data-feito="${r.id}" title="Use só se o ajuste já foi feito no Forms">já foi feito</button></li>`).join("")}</ol>
      <p class="muted">O botão copia o pedido completo. Abra uma conversa do Claude no projeto, cole (Ctrl+V) e envie. Ele faz o ajuste e marca o item como feito.</p></div>`;
  }
  async function marcarFeito(id){
    if (S.retrato) return;
    if (!confirm("Marcar este ajuste como já feito no Forms?")) return;
    try {
      let lista = []; try { lista = (await lerJson(S.pasta, PEND)).v; } catch (e) {}
      const r = lista.find(x => String(x.id) === String(id)); if (!r) return;
      let quem = ""; try { quem = localStorage.getItem("comercial.quem") || ""; } catch (e) {}
      r.situacao = "feito"; r.feito_em = hoje(); r.feito_por = (quem || "tela") + " (tela Comercial)";
      await gravarPend(lista); S.pend = lista; desenhar();
    } catch (e) { aviso("Não foi possível marcar: " + e.message, true); }
  }

  async function escrever(fh, texto){ const w = await fh.createWritable(); await w.write(texto); await w.close(); }
  // tira espaços sobrando, e-mail em minúsculas, texto vazio = null (o mesmo formato que os fluxos já leem)
  function limpar(t, r0){
    const r = clone(r0);
    for (const k in r) if (typeof r[k] === "string" && k !== "valor") { r[k] = r[k].trim(); if (r[k] === "" && ["observacao", "email"].includes(k)) r[k] = null; }
    if (t === "pes" && r.email) r.email = r.email.toLowerCase();
    if (t === "par" && typeof r.valor === "string") { r.valor = r.valor.trim(); if (campo(r.chave).tipo === "email") r.valor = r.valor.toLowerCase(); if (campo(r.chave).tipo === "emails") r.valor = listaEmails(r.valor).join("; "); if (r.valor === "" && campo(r.chave).podeVazio) r.valor = null; }
    return r;
  }

  window.Comercial = { iniciar };   // para abrir de novo sem recarregar a página (e para teste)
  (window.UC && UC.depoisDaTela ? UC.depoisDaTela : f => f())(iniciar);
})();
