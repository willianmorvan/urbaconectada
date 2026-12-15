/* =====================================================================
   RELATÓRIO FOTOGRÁFICO DE OBRA — núcleo e assistente de 8 etapas (RF-01 a RF-08, RF-12)
   Cópia de teste (09/12/2026). Objeto: window.RF. Não renomear (rf-gestao.js depende dele).
   DADOS: na pasta da equipe, Banco de dados\Produção\Relatório Fotográfico de Obra (ver o bloco "banco" abaixo);
   fotos originais inteiras. Com ?teste=1 no endereço, tudo vai para a subpasta _teste.
   Obras, área, lotes, engenheiro e disciplinas vêm do cadastro único (Banco de dados\_Comum e Produção\Relatório Fotográfico).
   ===================================================================== */
(function(){
'use strict';
const RF = window.RF = { s: { aba: 'rel', passo: 1, discAt: null, selDias: new Set(), ant: {} }, fm: {}, cfg: null, obras: [], disc: [], demo: false };
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
Object.assign(RF, { $, $$, esc, pad, MESES });
const iso = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); };
const fmtDH = s => { if (!s) return '—'; const d = new Date(s); return isNaN(d) ? s : pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const fmtD = s => { if (!s) return '—'; if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s.slice(8) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4); const d = new Date(s); return isNaN(d) ? s : pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear(); };
const fmtN = (v, c) => v == null || v === '' || isNaN(+v) ? '' : (+v).toLocaleString('pt-BR', { maximumFractionDigits: c == null ? 2 : c });
const hoje = () => new Date();
const compHoje = () => { const d = hoje(); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
const nomeComp = c => MESES[+c.slice(5) - 1] + ' de ' + c.slice(0, 4);
const diasMes = c => new Date(+c.slice(0, 4), +c.slice(5), 0).getDate();
const compAnt = c => { let a = +c.slice(0, 4), m = +c.slice(5) - 1; if (m < 1) { m = 12; a--; } return a + '-' + pad(m); };
const clone = o => JSON.parse(JSON.stringify(o));
Object.assign(RF, { iso, fmtDH, fmtD, fmtN, hoje, compHoje, nomeComp, diasMes, compAnt, clone });

RF.msg = (t, tipo) => { const d = document.createElement('div'); d.className = 'msg ' + (tipo || ''); d.textContent = t; $('#msgs').appendChild(d); setTimeout(() => d.remove(), tipo === 'erro' ? 8000 : 4200); };
RF.confirmar = (titulo, html, ok, opc) => new Promise(res => {
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div><h3>${esc(titulo)}</h3><div>${html}</div><div class="bt"><button class="btn" data-x="0">${esc((opc && opc.nao) || 'Cancelar')}</button><button class="btn pri" data-x="1">${esc(ok || 'OK')}</button></div></div>`;
  document.body.appendChild(m);
  const f = v => { const campos = {}; $$('[data-campo]', m).forEach(e => campos[e.dataset.campo] = e.type === 'checkbox' ? e.checked : e.value); m.remove(); res(v ? campos : null); };
  m.onclick = e => { const b = e.target.closest('[data-x]'); if (b) { if (b.dataset.x === '1' && opc && opc.valida) { const m2 = {}; $$('[data-campo]', m).forEach(x => m2[x.dataset.campo] = x.value); const er = opc.valida(m2); if (er) { RF.msg(er, 'aviso'); return; } } f(b.dataset.x === '1'); } };
  const p = $('[data-campo]', m); if (p) p.focus();
});

/* ---------- banco: pasta da equipe › Banco de dados › Produção › Relatório Fotográfico de Obra ----------
   relatorios\<obra>_<AAAA-MM>.json        um relatório (rascunho/estado atual). Antes de gravar, confere se mudou (campo rev).
   versoes\<obra>_<AAAA-MM>_R00.json       o relatório como foi enviado (nunca muda)
   fotos\obra_<obra>\<AAAA-MM>\<id>.<ext>  foto original, como foi enviada · <id>.json = dados da foto e miniatura
   parametros.json                         prazo, áreas revisoras e dispensas (aba Ajustes)
   ?teste=1 no endereço → tudo vai para a subpasta _teste (para o teste guiado não misturar com os relatórios de verdade). */
const ARM = RF.arm = { raiz: null, teste: !!window.UCDEMO || /[?&]teste=1/.test(location.search) };
const dirDe = async (partes, criar) => { let h = ARM.raiz; for (const p of partes) h = await h.getDirectoryHandle(p, { create: !!criar }); return h; };
const naoAchou = e => e && (e.name === 'NotFoundError' || e.name === 'TypeError' || e.name === 'NotFoundErr');
async function lerArq(partes, nome) { try { const d = await dirDe(partes); return await (await d.getFileHandle(nome)).getFile(); } catch (e) { if (naoAchou(e)) return null; throw e; } }
async function gravarArq(partes, nome, dados) { const d = await dirDe(partes, true), fh = await d.getFileHandle(nome, { create: true }), w = await fh.createWritable(); try { await w.write(dados); await w.close(); } catch (e) { try { await w.abort(); } catch (x) {} throw e; } }
async function apagarArq(partes, nome) { try { const d = await dirDe(partes); await d.removeEntry(nome); } catch (e) { if (!naoAchou(e)) throw e; } }
const lerJ = async (partes, nome) => { const f = await lerArq(partes, nome); if (!f) return null; const t = await f.text(); return JSON.parse(t.replace(/^\uFEFF/, '')); };
const gravarJ = (partes, nome, obj, recuo) => gravarArq(partes, nome, new Blob([JSON.stringify(obj, null, recuo == null ? 1 : recuo)], { type: 'application/json' }));
const fotoDir = id => { const p = String(id).split('_'); return ['fotos', 'obra_' + p[1], p[2]]; };   // id = f_<obra>_<AAAA-MM>_<código>
const extDe = (nome, tipo) => { const m = /\.([a-z0-9]{2,5})$/i.exec(nome || ''); return (m ? m[1] : (String(tipo || '').split('/')[1] || 'jpg')).toLowerCase().replace('jpeg', 'jpg'); };
RF.db = {
  async get(l, k) {
    if (l === 'rel') return lerJ(['relatorios'], k + '.json');
    if (l === 'versao') return lerJ(['versoes'], k.replace('#', '_') + '.json');
    if (l === 'fmeta') return lerJ(fotoDir(k), k + '.json');
    if (l === 'cfg') return lerJ([], 'parametros.json');
    if (l === 'foto') { const m = RF.fm[k] || await lerJ(fotoDir(k), k + '.json'); return m ? lerArq(fotoDir(k), k + '.' + (m.ext || extDe(m.nome, m.tipo))) : null; }
  },
  async put(l, k, v) {
    if (l === 'rel') return gravarJ(['relatorios'], k + '.json', v);
    if (l === 'versao') return gravarJ(['versoes'], k.replace('#', '_') + '.json', v);
    if (l === 'fmeta') return gravarJ(fotoDir(k), k + '.json', v, 0);
    if (l === 'cfg') return gravarJ([], 'parametros.json', v);
    if (l === 'foto') { const m = RF.fm[k]; return gravarArq(fotoDir(k), k + '.' + m.ext, v); }
  },
  async del(l, k) {
    if (l === 'fmeta') return apagarArq(fotoDir(k), k + '.json');
    if (l === 'foto') { const m = RF.fm[k] || await lerJ(fotoDir(k), k + '.json'); if (m) return apagarArq(fotoDir(k), k + '.' + (m.ext || extDe(m.nome, m.tipo))); }
  },
  async todos(l) {
    if (l !== 'rel') return []; let d; try { d = await dirDe(['relatorios']); } catch (e) { if (naoAchou(e)) return []; throw e; }
    const nomes = []; for await (const e of d.values()) if (e.kind === 'file' && /\.json$/i.test(e.name)) nomes.push(e.name);
    const r = await Promise.all(nomes.map(async n => { const x = await lerJ(['relatorios'], n).catch(() => null); if (x && x.id && n === x.id + '.json') return x; if (x && x.id) RF.copiasConflito.add(n); return null; })); return r.filter(Boolean);
  }
};
RF.copiasConflito = new Set();
RF.db.existe = async (l, k) => { const m = RF.fm[k] || await lerJ(fotoDir(k), k + '.json').catch(() => null); if (!m) return false; try { const d = await dirDe(fotoDir(k)); await d.getFileHandle(k + '.' + (m.ext || extDe(m.nome, m.tipo))); return true; } catch (e) { return false; } };
RF.conectar = async () => {
  if (RF._raizTeste) { ARM.raiz = RF._raizTeste; return 'ok'; }
  if (!window.UCPastas) return 'semArquivo';
  const s = await UCPastas.situacao(); if (s !== 'ok') return s;
  const bd = await UCPastas.pasta('bancoDeDados'); if (!bd) return 'falta';
  let h = await (await bd.getDirectoryHandle('Produção', { create: true })).getDirectoryHandle('Relatório Fotográfico de Obra', { create: true });
  if (ARM.teste) h = await h.getDirectoryHandle('_teste', { create: true });
  ARM.raiz = h; return 'ok';
};

/* ---------- configuração (sem mexer no código) ---------- */
const CFG0 = { prazo_dia: 10, areas: ['Qualidade'], dispensas: [], revisores: { 'Qualidade': [], 'Planejamento e Controle': [] }, gestores: [] };
RF.carregarCfg = async () => { const c = await RF.db.get('cfg', 'geral'); RF.cfg = Object.assign(clone(CFG0), c || {}); RF.cfg.revisores = Object.assign(clone(CFG0.revisores), RF.cfg.revisores || {}); };
RF.gravarCfg = async () => { await RF.db.put('cfg', 'geral', RF.cfg); };
RF.prazoDe = c => { const a = +c.slice(0, 4), m = +c.slice(5); const d = new Date(m === 12 ? a + 1 : a, m === 12 ? 0 : m, Math.min(RF.cfg.prazo_dia, 28)); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };

/* ---------- perfil (no teste escolhido na faixa; depois será o login) ---------- */
RF.perfil = () => ($('#perfil') || {}).value || 'engenheiro';
RF.areaDoPerfil = () => ({ qualidade: 'Qualidade', pc: 'Planejamento e Controle' }[RF.perfil()] || null);
RF.nomePerfil = () => ({ engenheiro: 'Engenheiro da obra', qualidade: 'Revisor · Qualidade', pc: 'Revisor · Planejamento e Controle', gestor: 'Gestor' }[RF.perfil()]);
RF.email = () => { try { const u = window.UCAcesso && UCAcesso.eu && UCAcesso.eu(); return u ? String(u.email || '').toLowerCase() : ''; } catch (e) { return ''; } };
/* Quem pode escolher cada papel: listas de e-mails na aba Ajustes. Lista vazia = qualquer pessoa com acesso (para começar). Modo de teste: todos. */
RF.papeisPermitidos = () => {
  const em = RF.email(), na = l => !l || !l.length || ARM.teste || !em || l.map(x => String(x).toLowerCase()).includes(em), rv = RF.cfg.revisores || {};
  return { engenheiro: true, qualidade: na(rv['Qualidade']), pc: na(rv['Planejamento e Controle']), gestor: na(RF.cfg.gestores) };
};
RF.ajustarPerfis = () => {
  const sel = $('#perfil'); if (!sel) return; const ok = RF.papeisPermitidos();
  [...sel.options].forEach(o => { o.hidden = o.disabled = !ok[o.value]; });
  if (!ok[sel.value]) sel.value = 'engenheiro';
  const visiveis = [...sel.options].filter(o => !o.disabled).length; sel.closest('.perfil').style.display = visiveis > 1 ? '' : 'none';
};
RF.usuario = () => { try { const u = window.UCAcesso && UCAcesso.eu && UCAcesso.eu(); return u ? (u.nome || u.email) : ''; } catch (e) { return ''; } };
RF.quem = () => { const u = RF.usuario(); return (u ? u + ' · ' : '') + RF.nomePerfil(); };
RF.podeEditar = () => { try { return !window.UCAcesso || !UCAcesso.podeEditar || RF._raizTeste ? true : !!UCAcesso.podeEditar('producao', 'relatorio_fotografico'); } catch (e) { return true; } };

/* ---------- dados do cadastro único ---------- */
const BD = '../../../Banco de dados/';
async function lerJson(arq, chave, rel) {
  try { if (window.UCPastas) { const h = await UCPastas.pasta(chave); if (h) { const f = await (await h.getFileHandle(arq)).getFile(); return JSON.parse((await f.text()).replace(/^﻿/, '')); } } } catch (e) {}
  try { const r = await fetch(encodeURI(BD + rel + arq)); if (r.ok) return JSON.parse((await r.text()).replace(/^﻿/, '')); } catch (e) {}
  return null;
}

/* Cadastro autocontido: só no ambiente de demonstração, sem dados da empresa. */
RF.cadastroDemo = () => {
  const imagem='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="900" height="520"><rect width="900" height="520" fill="#e8eee6"/><g fill="#fff7dd" stroke="#195042" stroke-width="2">'+Array.from({length:32},(_,i)=>'<rect x="'+(50+(i%8)*100)+'" y="'+(35+Math.floor(i/8)*100)+'" width="80" height="80"/>').join('')+'</g><path d="M0 225H900M445 0V450" stroke="#78857d" stroke-width="20"/><text x="450" y="495" text-anchor="middle" fill="#195042" font-family="Arial" font-size="22">IMPLANTAÇÃO FICTÍCIA — DEMONSTRAÇÃO</text></svg>');
  RF.obras = [
    {id:900001,nome:'Obra Demonstração A',sigla:'DMA',cidade:'Uberaba',uf:'MG',lotes:320},
    {id:900002,nome:'Obra Demonstração B',sigla:'DMB',cidade:'Ribeirão Preto',uf:'SP',lotes:240}
  ].map(o=>({...o,f:{cidade:o.cidade,uf:o.uf,lotes:o.lotes,tipologia:'Loteamento aberto',area_total:o.lotes*500,area_util:o.lotes*280,extensao_viaria:o.lotes*11,engenheiro:'Engenheiro de demonstração',link_imagem:imagem}}));
  RF.disc = ['Terraplenagem','Drenagem','Rede de esgoto','Rede de água','Pavimentação','Rede elétrica'].map((disciplina,i)=>({id:i+1,disciplina,ativa:true,ordem:i+1,minimo_fotos:1}));
};

RF.carregarCadastro = async () => {
  if(window.UCDEMO){ RF.cadastroDemo(); return; }
  const [ob, fi, di] = await Promise.all([lerJson('comum_obra.json', 'comum', '_Comum/'), lerJson('comum_obra_ficha.json', 'comum', '_Comum/'), lerJson('relfoto_disciplina.json', 'relatorioFotografico', 'Produção/Relatório Fotográfico/')]);
  if (ob && ob.length) {
    const mp = {}; (fi || []).forEach(r => { (mp[r.obra_id] = mp[r.obra_id] || {})[r.campo] = r.valor; });
    RF.obras = ob.filter(o => o.ativa !== false).map(o => ({ id: o.id, nome: o.nome, sigla: o.sigla, cidade: o.municipio, uf: o.uf, lotes: o.lotes, f: Object.assign({ cidade: o.municipio, uf: o.uf, lotes: o.lotes }, mp[o.id] || {}) })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  } else RF.obras = [];
  RF.disc = (di || []).filter(d => d.ativa !== false).sort((a, b) => (a.ordem || 0) - (b.ordem || 0));
};
RF.obra = id => RF.obras.find(o => o.id == id);

/* ---------- fotos ---------- */
async function lerImagem(file) {
  if (!/^image\//.test(file.type) && !/\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name)) throw new Error('não é uma imagem');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, er) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => er(new Error('imagem inválida ou formato que o navegador não abre')); i.src = url; });
    const sc = Math.min(1, 420 / img.naturalWidth), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * sc)); c.height = Math.max(1, Math.round(img.naturalHeight * sc));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return { thumb: c.toDataURL('image/jpeg', .74), w: img.naturalWidth, h: img.naturalHeight };
  } finally { URL.revokeObjectURL(url); }
}
async function hashDe(file) { try { const d = await crypto.subtle.digest('SHA-256', await file.arrayBuffer()); return [...new Uint8Array(d)].map(x => x.toString(16).padStart(2, '0')).join(''); } catch (e) { return 'n' + file.size + '_' + file.lastModified; } }
RF.addFotos = async (rel, files, onProg) => {
  const ok = [], erros = []; let i = 0;
  for (const f of files) {
    i++; if (onProg) onProg(i, files.length);
    try {
      const im = await lerImagem(f), h = await hashDe(f);
      const m = { id: 'f_' + rel.obra_id + '_' + rel.competencia + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), ext: extDe(f.name, f.type), rel_id: rel.id, nome: f.name, tipo: f.type, tam: f.size, mod: f.lastModified, hash: h, thumb: im.thumb, w: im.w, h: im.h, em: iso() };
      RF.fm[m.id] = m; try { await RF.db.put('foto', m.id, f); await RF.db.put('fmeta', m.id, m); } catch (e) { delete RF.fm[m.id]; throw e; } ok.push(m);
    } catch (e) { erros.push(f.name + ': ' + (e.message || e)); }
  }
  return { ok, erros };
};
RF.carregarMeta = async rel => {
  const ids = RF.idsFotos(rel); await Promise.all(ids.filter(id => !RF.fm[id]).map(async id => { const m = await RF.db.get('fmeta', id); if (m) RF.fm[id] = m; }));
};
RF.idsFotos = rel => { const a = []; (rel.disciplinas || []).forEach(d => d.fotos.forEach(f => a.push(f.id))); (rel.visao || []).forEach(f => a.push(f.id)); (rel.avulsas || []).forEach(f => a.push(f.id)); return a; };
RF.fotosDoRelatorio = rel => { let n = 0; (rel.disciplinas || []).forEach(d => { n += d.fotos.length; }); return n + (rel.visao || []).length; };
RF.foraPeriodo = (m, rel) => { if (!m || !m.mod) return false; const d = new Date(m.mod); return d.getFullYear() + '-' + pad(d.getMonth() + 1) !== rel.competencia; };
RF.duplicadas = rel => { const mp = {}, dup = new Set(); RF.idsFotos(rel).forEach(id => { const m = RF.fm[id]; if (!m) return; if (mp[m.hash]) { dup.add(id); dup.add(mp[m.hash]); } else mp[m.hash] = id; }); return dup; };
RF.aApagar = [];   // fotos tiradas do relatório: o arquivo só é apagado depois que o relatório salvar
RF.apagarFotoSeLivre = async (rel, id) => { if (rel.versoes && rel.versoes.length) return; RF.aApagar.push({ rel: rel.id, id }); };
async function limparFotos(rel) { const l = RF.aApagar.filter(x => x.rel === rel.id); RF.aApagar = RF.aApagar.filter(x => x.rel !== rel.id); const usadas = RF.idsFotos(rel); for (const x of l) { if (usadas.includes(x.id)) continue; try { await RF.db.del('foto', x.id); await RF.db.del('fmeta', x.id); delete RF.fm[x.id]; } catch (e) {} } }

/* ---------- relatório ---------- */
RF.novoRel = (obra, comp) => ({
  id: obra.id + '_' + comp, obra_id: obra.id, obra_nome: obra.nome, competencia: comp, status: 'rascunho', etapa: 2, etapa_max: 2, rev: 0,
  versao_atual: null, versoes: [], chuva: {}, disciplinas: RF.disc.map(d => ({ id: 'd' + d.id, nome: d.disciplina, extra: false, minimo: d.minimo_fotos || null, pct: null, sem_atividade: false, na: false, just_reducao: '', just_sem_evidencia: '', fotos: [] })),
  visao: [], visao_excecao: '', avulsas: [], avulsas_ok: false, sem_avulsas: false, conferido: null, pdf: null, devolutiva: [], historico: [{ quando: iso(), quem: RF.quem(), acao: 'Relatório iniciado' }],
  prazo_inicial: RF.prazoDe(comp), criado_em: iso(), alterado_em: iso(), alterado_por: RF.quem()
});
RF.carregarRel = async (obraId, comp) => RF.db.get('rel', obraId + '_' + comp);
RF.assin = rel => JSON.stringify([rel.chuva, rel.pct_obra, rel.disciplinas, rel.visao, rel.visao_excecao, rel.avulsas, rel.avulsas_ok, rel.sem_avulsas]);
RF.salvar = async (rel, forcar) => {
  const at = await RF.db.get('rel', rel.id);
  if (at && !forcar && (at.rev || 0) !== (rel.rev || 0)) { const e = new Error('conflito'); e.conflito = true; throw e; }
  if (at && forcar) rel.rev = Math.max(rel.rev || 0, at.rev || 0);
  rel.rev = (rel.rev || 0) + 1; rel.alterado_em = iso(); rel.alterado_por = RF.quem();
  await RF.db.put('rel', rel.id, rel);
};
RF.somenteLeitura = rel => !rel || ['em_analise', 'aprovado'].includes(rel.status) || !['engenheiro', 'gestor'].includes(RF.perfil()) || !RF.podeEditar();
let tmrSalvar = null; RF.pendenteSalvar = false;
RF.agendar = () => {
  const rel = RF.s.rel; if (!rel || RF.somenteLeitura(rel)) return;
  RF.pendenteSalvar = true; setSalvo('Salvando…'); clearTimeout(tmrSalvar); tmrSalvar = setTimeout(() => RF.salvarAgora(), 500);
};
function setSalvo(t, err) { const e = $('#salvo'); if (e) { e.textContent = t; e.classList.toggle('err', !!err); } }
RF.salvarAgora = async () => {
  clearTimeout(tmrSalvar); const rel = RF.s.rel; if (!rel || !RF.pendenteSalvar) return true;
  try { rel.etapa = RF.s.passo; rel.etapa_max = Math.max(rel.etapa_max || 2, RF.s.passo); await RF.salvar(rel); RF.pendenteSalvar = false; limparFotos(rel); const d = hoje(); setSalvo('✔ Rascunho salvo às ' + pad(d.getHours()) + ':' + pad(d.getMinutes())); return true; }
  catch (e) {
    if (e.conflito) { const r = await RF.confirmar('Outra pessoa alterou este relatório', '<p>Este relatório foi alterado em outra aba ou por outra pessoa depois que você abriu. Se continuar, o que está na tela <b>substitui</b> o que foi salvo lá.</p>', 'Substituir pelo que está na tela', { nao: 'Recarregar o salvo' }); if (r) { try { await RF.salvar(rel, true); } catch (e2) { setSalvo('⚠ Não salvou: ' + (e2.message || e2), true); return false; } RF.pendenteSalvar = false; limparFotos(rel); setSalvo('✔ Rascunho salvo'); return true; } RF.pendenteSalvar = false; RF.aApagar = RF.aApagar.filter(x => x.rel !== rel.id); RF.s.rel = await RF.carregarRel(rel.obra_id, rel.competencia); if (RF.s.rel) await RF.carregarMeta(RF.s.rel); render(); return false; }
    setSalvo('⚠ Não salvou: ' + (e.message || e) + '. Não feche a página.', true); RF.msg('Não foi possível salvar o rascunho: ' + (e.message || e), 'erro'); return false;
  }
};
document.addEventListener('error', e => { const t = e.target; if (t && t.matches && t.matches('img[data-impl]')) { const a = document.createElement('a'); a.href = t.dataset.impl; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Abrir a implantação cadastrada'; t.replaceWith(a); } }, true);
window.addEventListener('beforeunload', e => { if (RF.pendenteSalvar || RF.subindo) { e.preventDefault(); e.returnValue = ''; } });
RF.alterou = () => { const rel = RF.s.rel; if (!rel) return; atualizarChip(rel); if (rel.conferido && rel.conferido.sig !== RF.assin(rel)) { /* a conferência vira inválida sozinha: ver RF.conferidoValido */ } RF.agendar(); };
RF.conferidoValido = rel => !!(rel.conferido && rel.conferido.sig === RF.assin(rel));
RF.pdfValido = rel => !!(rel.pdf && rel.pdf.sig === RF.assin(rel));
RF.hist = (rel, acao, obs) => { rel.historico = rel.historico || []; rel.historico.push({ quando: iso(), quem: RF.quem(), acao, obs: obs || undefined }); };

/* ---------- pendências por etapa ---------- */
const PER = { b: 'Tempo bom', m: 'Chuva moderada', f: 'Chuva forte', r: 'Reflexo de chuva' };
RF.PER = PER;
RF.diaFuturo = (c, d) => { const x = new Date(+c.slice(0, 4), +c.slice(5) - 1, d); const h = hoje(); h.setHours(0, 0, 0, 0); return x > h; };
RF.totalChuva = rel => { let t = 0; for (let d = 1; d <= diasMes(rel.competencia); d++) { const c = rel.chuva[d]; if (c && c.mm !== '' && c.mm != null && +c.mm > 0) t += +c.mm; } return Math.round(t * 10) / 10; };
RF.pend = rel => {
  const P = { 2: [], 3: [], 4: [], 5: [], 6: [] }, nd = diasMes(rel.competencia), inc = [], coe = [], neg = [];
  for (let d = 1; d <= nd; d++) {
    if (RF.diaFuturo(rel.competencia, d)) continue;
    const c = rel.chuva[d] || {}, comp = c.m && c.t && c.n && c.mm !== '' && c.mm != null, mm = comp ? +c.mm : null;
    if (c.mm !== '' && c.mm != null && +c.mm < 0) neg.push(d);
    if (!comp) { if (!(c.just || '').trim()) inc.push(d); continue; }
    if ((c.just || '').trim()) continue;
    const ps = [c.m, c.t, c.n];
    if (mm > 0 && ps.every(x => x === 'b')) coe.push(d);
    if (mm === 0 && ps.some(x => x === 'm' || x === 'f')) coe.push(d);
  }
  if (inc.length) P[3].push(`Faltam dados (manhã, tarde, noite e mm) nos dias: ${inc.join(', ')}. Se não houve leitura, escreva o motivo no campo do dia.`);
  if (neg.length) P[3].push(`Leitura negativa nos dias: ${neg.join(', ')}.`);
  if (coe.length) P[3].push(`Leitura e tempo não combinam nos dias: ${coe.join(', ')} (mm com tempo bom nos três períodos, ou chuva informada com 0 mm). Corrija ou justifique no dia.`);
  if (rel.pct_obra == null || rel.pct_obra === '') P[4].push('Informe o andamento geral da obra (%).'); else if (+rel.pct_obra < 0 || +rel.pct_obra > 100) P[4].push('O andamento geral da obra precisa ficar entre 0 e 100.');
  rel.disciplinas.forEach(d => {
    if (d.na) return; const n = d.nome, ant = RF.s.ant[d.id] != null ? RF.s.ant[d.id] : RF.s.ant['n:' + d.nome];
    if (d.pct == null || d.pct === '') { P[4].push(`${n}: informe o percentual acumulado.`); return; }
    if (+d.pct < 0 || +d.pct > 100) P[4].push(`${n}: percentual precisa ficar entre 0 e 100.`);
    if (ant != null && +d.pct < ant && !(d.just_reducao || '').trim()) P[4].push(`${n}: o percentual caiu em relação ao mês anterior (${fmtN(ant, 1)}%). Escreva o motivo.`);
    if (d.sem_atividade) { if (ant != null && +d.pct > ant) { if (!(d.just_sem_evidencia || '').trim()) P[4].push(`${n}: o percentual subiu, mas você marcou “sem atividade”. Explique.`); } return; }
    const min = Math.max(1, d.minimo || 1);
    if (d.fotos.length < min) P[4].push(`${n}: ${d.fotos.length ? 'faltam fotos (mínimo ' + min + ')' : 'inclua ao menos uma foto ou marque “Sem atividade no mês”'}.`);
    const sd = d.fotos.filter(f => !(f.desc || '').trim()).length; if (sd) P[4].push(`${n}: ${sd} foto(s) sem a descrição do serviço.`);
  });
  if (!rel.visao.length && !(rel.visao_excecao || '').trim()) P[5].push('Inclua ao menos uma foto da visão geral ou justifique por que não há.');
  const sd = rel.visao.filter(f => !(f.desc || '').trim()).length; if (sd) P[5].push(`${sd} foto(s) da visão geral sem descrição.`);
  if (RF.subindo) P[6].push('Há fotos ainda sendo enviadas. Aguarde o término.');
  if (!rel.avulsas_ok && !rel.sem_avulsas) P[6].push('Confirme que enviou todas as fotos do mês (ou que não há fotos adicionais).');
  const f = dadosFixos(RF.obra(rel.obra_id)); f.faltam.forEach(x => P[2].push('Falta no cadastro da obra: ' + x + '.'));
  return P;
};
RF.bloqueia = (rel, k) => { if (k === 2) return []; if (k === 7) { const l = []; if (!RF.conferidoValido(rel)) l.push('Confirme a conferência do relatório (botão “Confirmo as informações”).'); if (RF.abertas(rel).length) l.push('Marque como corrigidos os pontos apontados pela análise.'); return l; } return RF.pend(rel)[k] || []; };
RF.abertas = rel => (rel.devolutiva || []).filter(o => !o.corrigido);

/* ---------- dados fixos (RF-02) ---------- */
function dadosFixos(o) {
  if (!o) return { itens: [], faltam: [] }; const f = o.f || {};
  const itens = [
    { k: 'Cidade / UF', v: [f.cidade, f.uf].filter(Boolean).join(' / '), ob: 1 }, { k: 'Tipo', v: f.tipologia || '', ob: 1 }, { k: 'Quantidade de lotes', v: fmtN(f.lotes, 0), ob: 1 },
    { k: 'Área total (m²)', v: fmtN(f.area_total), ob: 1 }, { k: 'Área útil (m²)', v: fmtN(f.area_util), ob: 1 }, { k: 'Extensão viária (m)', v: fmtN(f.extensao_viaria), ob: 0 }
  ];
  return { itens, faltam: itens.filter(i => i.ob && !i.v).map(i => i.k), f, obra: o };
}
RF.dadosFixos = dadosFixos;

/* ---------- navegação ---------- */
/* Tela inicial de cada papel: o revisor começa na Análise, o gestor no Acompanhamento, o engenheiro no Relatório do mês. */
RF.casa = () => ({ engenheiro: 'rel', qualidade: 'analise', pc: 'analise', gestor: 'acomp' }[RF.perfil()] || 'rel');
RF.sairParaOrigem = () => { RF.s.rel = null; RF.s.passo = 1; RF.s.aba = RF.s.origem || RF.casa(); RF.s.origem = null; };
const PAPEL_TXT = {
  engenheiro: ['Você preenche e envia o relatório da obra.', 'Quando a análise devolve, você corrige o que foi apontado e envia de novo. Enquanto o relatório está “Em análise”, você só consulta (ou recolhe para editar).'],
  qualidade: ['Você é o revisor da Qualidade: confere, não edita.', 'Você só entra depois que a obra envia. Aponte o que precisa mudar (⚑) e devolva para a obra corrigir, ou aprove. Quem corrige é a obra.'],
  pc: ['Você é o revisor de Planejamento e Controle: confere, não edita.', 'Você só entra depois que a obra envia. Aponte o que precisa mudar (⚑) e devolva para a obra corrigir, ou aprove. Quem corrige é a obra.'],
  gestor: ['Você é o gestor: acompanha e ajusta as regras.', 'Veja quem entregou e quem está atrasado. Se um relatório ficar parado em análise, você pode recolhê-lo para a obra editar. Aprovar ou devolver é das áreas revisoras.']
};
async function papelBox() {
  let b = $('#papelBox'); if (!b) { b = document.createElement('div'); b.id = 'papelBox'; $('#app').insertAdjacentElement('beforebegin', b); }
  const wiz = RF.s.aba === 'rel' && RF.s.passo > 1; b.style.display = wiz ? 'none' : '';
  if (wiz) return;
  const p = RF.perfil(), t = PAPEL_TXT[p] || PAPEL_TXT.engenheiro; let agora = '';
  try {
    const todos = await RF.db.todos('rel'), area = RF.areaDoPerfil();
    if (p === 'engenheiro') { const n = todos.filter(r => r.status === 'a_corrigir').length, m = todos.filter(r => r.status === 'rascunho').length; agora = n ? `<b>${n} relatório(s) devolvido(s) esperando a sua correção.</b>` : (m ? `${m} relatório(s) em preenchimento.` : 'Nada devolvido para você agora.'); }
    else if (area) { const n = todos.filter(r => { const v = r.versoes[r.versoes.length - 1]; return r.status === 'em_analise' && v && v.areas.includes(area) && !v.aprovacoes[area]; }).length; agora = n ? `<b>${n} relatório(s) esperando a sua análise</b> (aba Análise).` : 'Nenhum relatório esperando a sua análise agora.'; }
    else { const n = todos.filter(r => r.status === 'em_analise').length; agora = n ? `${n} relatório(s) em análise.` : 'Nenhum relatório em análise agora.'; }
  } catch (e) {}
  b.innerHTML = `<div class="papel"><div><b>${esc(RF.nomePerfil())}</b> — ${t[0]}<br><span>${t[1]}</span></div><div class="agora">Agora: ${agora}</div></div>`;
}
RF.recolher = async rel => {
  const c = await RF.confirmar('Recolher da análise', '<p>O relatório volta para edição e a análise feita até aqui é descartada. Depois de corrigir, envie de novo para análise.</p>', 'Recolher para editar'); if (!c) return;
  const v = rel.versoes[rel.versoes.length - 1]; if (v) v.recolhida_em = RF.iso();
  rel.status = 'rascunho'; rel.etapa = 7; rel.conferido = null; rel.pdf = null; RF.hist(rel, 'Recolhido da análise para edição (' + (rel.versao_atual || '') + ')');
  try { await RF.salvar(rel); } catch (e) { return RF.msg('Não foi possível recolher: ' + (e.message || e), 'erro'); }
  RF.msg('Relatório recolhido. Você já pode editar.'); await RF.abrirRel(rel.obra_id, rel.competencia, 7);
};
const PASSOS = ['Obra e competência', 'Dados do empreendimento', 'Chuvas do mês', 'Evolução e fotos por disciplina', 'Visão geral da obra', 'Fotos avulsas do mês', 'Conferir relatório', 'PDF e envio para análise'];
RF.PASSOS = PASSOS;
const STATUS = { rascunho: ['Em preenchimento', 'pd'], a_corrigir: ['A corrigir', 'er'], em_analise: ['Em análise', 'az'], aprovado: ['Aprovado', 'ok'], nao: ['Não iniciado', 'cz'] };
RF.STATUS = STATUS; RF.selo = st => `<span class="sel ${(STATUS[st] || STATUS.nao)[1]}">${(STATUS[st] || STATUS.nao)[0]}</span>`;

const ABAS = [['rel', 'Relatório do mês', ['engenheiro', 'gestor']], ['consulta', 'Consultar relatórios', ['engenheiro', 'qualidade', 'pc', 'gestor']], ['acomp', 'Acompanhamento das entregas', ['qualidade', 'pc', 'gestor']], ['analise', 'Análise', ['qualidade', 'pc', 'gestor']], ['ajustes', 'Ajustes', ['gestor']]];
function desenharAbas() {
  const wiz = RF.s.aba === 'rel' && RF.s.passo > 1;
  $('#abas').style.display = wiz ? 'none' : 'flex';
  $('#abas').innerHTML = ABAS.filter(a => a[2].includes(RF.perfil())).map(a => `<button data-aba="${a[0]}" class="${RF.s.aba === a[0] ? 'ativa' : ''}">${a[1]}</button>`).join('');
}
async function render() {
  desenharAbas(); const A = $('#app');
  if (!ABAS.find(a => a[0] === RF.s.aba && a[2].includes(RF.perfil()))) RF.s.aba = RF.casa();
  await papelBox();
  if (RF.s.aba === 'rel') { if (RF.s.passo === 1 || !RF.s.rel) { RF.s.passo = 1; await passo1(A); } else await passoN(A); }
  else if (RF.gestao && RF.gestao[RF.s.aba]) await RF.gestao[RF.s.aba](A);
  desenharAbas(); heroInfo();
}
function heroInfo() {
  const h = $('#heroSub'), r = RF.s.rel, wiz = RF.s.aba === 'rel' && RF.s.passo > 1 && r; if (!h) return;
  if ($('#hero')) $('#hero').classList.toggle('compacto', !!wiz);
  h.innerHTML = wiz ? `<button type="button" class="btn peq" id="btnVoltarInicio">← Voltar ao início</button><span class="chip">Você: ${esc(RF.nomePerfil())}</span><span class="chip">📍 ${esc(r.obra_nome)}</span><span class="chip">🗓 ${nomeComp(r.competencia)}</span>${RF.selo(r.status)}${r.versao_atual ? `<span class="chip">${esc(r.versao_atual)}</span>` : ''}`
    : 'Fotos, chuvas e evolução física de cada obra, mês a mês.';
}
RF.render = render;
RF.abrirRel = async (obraId, comp, passo) => { if (RF.s.aba !== 'rel') RF.s.origem = RF.s.aba; RF.s.aba = 'rel'; RF.s.obraId = obraId; const [a, m] = comp.split('-'); RF.s.ano = +a; RF.s.mes = +m; RF.s.rel = await RF.carregarRel(obraId, comp); if (!RF.s.rel) return; await RF.carregarMeta(RF.s.rel); await carregarAnt(RF.s.rel); RF.s.passo = passo || RF.s.rel.etapa || 2; if (RF.s.passo < 2) RF.s.passo = 2; RF.s.discAt = null; RF.s.selDias = new Set(); await render(); window.scrollTo(0, 0); };
async function carregarAnt(rel) { RF.s.ant = {}; const a = await RF.db.get('rel', rel.obra_id + '_' + compAnt(rel.competencia)); if (a) a.disciplinas.forEach(d => { if (d.pct != null && d.pct !== '' && !d.na) { RF.s.ant[d.id] = +d.pct; RF.s.ant['n:' + d.nome] = +d.pct; } }); }

/* ---------- etapa 1: obra e competência (RF-01) ---------- */
async function passo1(A) {
  const h = hoje(), anoAt = h.getFullYear(); const ult = JSON.parse(localStorage.getItem('rfUlt') || '{}');
  if (!RF.s.obraId) RF.s.obraId = ult.obra && RF.obra(ult.obra) ? ult.obra : (RF.obras[0] || {}).id;
  if (!RF.s.ano) { RF.s.ano = ult.ano || anoAt; RF.s.mes = ult.mes || h.getMonth() + 1; }
  if (!RF.obras.length || !RF.disc.length) { A.innerHTML = '<div class="cartao"><h2 class="tit">Cadastro de obras ou de disciplinas não encontrado</h2><p class="sub">A lista de obras vem de Banco de dados › _Comum (cadastro único) e as disciplinas de Banco de dados › Produção › Relatório Fotográfico. Confira a pasta da equipe na tela inicial e abra esta página novamente.</p></div>'; return; }
  A.innerHTML = `${ARM.teste ? '<div class="demo">🧪 Modo de teste: o que você fizer aqui fica na pasta <b>_teste</b>, separado dos relatórios de verdade.</div>' : ''}
  <div class="cartao">${trilhaEtapas(1, 1, false)}
  <h2 class="tit">Obra e competência</h2><p class="sub">Selecione a obra e a competência (mês e ano) do relatório fotográfico.</p>
  <div class="escolha1">
  <div class="cb" id="cbObra"><label class="cp" for="obraBusca">Obra</label>
    <div class="cb__campo"><svg class="cb__lupa" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg><input id="obraBusca" type="text" autocomplete="off" spellcheck="false" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="obraLista" placeholder="Pesquise pelo nome, sigla ou cidade"><span class="cb__sigla" id="obraSigla"></span><svg class="cb__seta" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5"/></svg></div>
    <div class="cb__painel" id="obraPainel" hidden><div class="cb__topo" id="obraConta"></div><ul class="cb__lista" id="obraLista" role="listbox"></ul></div>
    <select id="selObra" hidden tabindex="-1">${RF.obras.map(o => `<option value="${o.id}" ${o.id == RF.s.obraId ? 'selected' : ''}>${esc(o.nome)}</option>`).join('')}</select></div>
  <div class="comp"><label class="cp">Competência</label>
    <div class="comp__caixa"><div class="comp__ano"><button type="button" class="comp__seta" data-ano="-1" aria-label="Ano anterior">‹</button><b id="anoTxt"></b><button type="button" class="comp__seta" data-ano="1" aria-label="Próximo ano">›</button></div>
    <div class="comp__meses" role="radiogroup" aria-label="Mês">${MESES.map((m, i) => `<button type="button" role="radio" data-mes="${i + 1}" title="${m}">${m.slice(0, 3)}</button>`).join('')}</div></div>
    <select id="selMes" hidden tabindex="-1">${MESES.map((m, i) => `<option value="${i + 1}" ${i + 1 === RF.s.mes ? 'selected' : ''}>${m}</option>`).join('')}</select><select id="selAno" hidden tabindex="-1">${[anoAt - 2, anoAt - 1, anoAt].map(a => `<option ${a === RF.s.ano ? 'selected' : ''}>${a}</option>`).join('')}</select></div></div>
  <div id="estado1"></div><div class="centro" id="acoes1"></div>
  ${ARM.teste && ['engenheiro', 'gestor'].includes(RF.perfil()) ? `<div class="estado" style="margin-top:26px;border-style:dashed"><b>🧪 Atalho de teste</b> <small>(só no modo de teste, pasta _teste)</small><br><span style="font-size:13px">Cria o relatório do mês escolhido com chuva, notas e fotos de exemplo e abre direto na etapa que você quer testar:</span><div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">${[4, 5, 6, 7, 8].map(n => `<button class="btn peq" data-atalho="${n}">Preparar até a etapa ${n}</button>`).join('')}${window.UCDEMO ? '' : '<button class="btn peq" data-atalho="9">Preparar relatório já enviado para análise</button>'}</div></div>` : ''}
  <div class="rodape"><button class="btn" disabled data-nav>← Voltar</button><span class="salvo" id="salvo"></span><button class="btn pri" id="prox1" data-nav disabled>Próximo →</button></div></div>`;
  montarEscolha1();
  await atualizar1();
}

/* ---------- escolha da obra com pesquisa e competência em calendário de meses (09/12/2026) ----------
   Os <select> originais continuam escondidos na tela: são eles que guardam a escolha e disparam a leitura do relatório. */
const semAcento = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function marcaBusca(txt, q) {
  if (!q) return esc(txt); const n = semAcento(txt), k = n.indexOf(q); if (k < 0) return esc(txt);
  return esc(txt.slice(0, k)) + '<mark>' + esc(txt.slice(k, k + q.length)) + '</mark>' + esc(txt.slice(k + q.length));
}
function montarEscolha1() {
  const inp = $('#obraBusca'), pai = $('#obraPainel'), ul = $('#obraLista'), sel = $('#selObra'); if (!inp) return;
  const siglaDe = o => (o.sigla || o.nome.split(/\s+/).filter(w => w.length > 2).map(w => w[0]).join('').slice(0, 3)).toUpperCase();
  let lista = [], at = 0;
  const mostrarAtual = () => { const o = RF.obra(+sel.value); inp.value = o ? o.nome : ''; $('#obraSigla').textContent = o ? siglaDe(o) : ''; $('#cbObra').classList.toggle('tem', !!o); };
  const desenhar = q => {
    const qn = semAcento(q.trim());
    lista = RF.obras.filter(o => !qn || [o.nome, o.sigla, o.cidade].some(v => semAcento(v).includes(qn)));
    if (at >= lista.length) at = 0;
    $('#obraConta').textContent = qn ? `${lista.length} de ${RF.obras.length} obras` : `${RF.obras.length} obras · digite para filtrar`;
    ul.innerHTML = lista.length ? lista.map((o, i) => `<li role="option" id="ob${o.id}" data-id="${o.id}" class="${i === at ? 'at' : ''}" aria-selected="${o.id == sel.value}"><span class="cb__ic">${esc(siglaDe(o))}</span><span class="cb__tx"><b>${marcaBusca(o.nome, qn)}</b><small>${[o.cidade ? marcaBusca(o.cidade, qn) + (o.uf ? ' · ' + esc(o.uf) : '') : '', o.lotes ? Number(o.lotes).toLocaleString('pt-BR') + ' lotes' : ''].filter(Boolean).join(' · ')}</small></span>${o.id == sel.value ? '<span class="cb__ok">✓</span>' : ''}</li>`).join('')
      : `<li class="cb__vazio">Nenhuma obra encontrada para “${esc(q)}”.<br><small>Tente parte do nome, a sigla (ex.: SDA) ou a cidade.</small></li>`;
    inp.setAttribute('aria-activedescendant', lista[at] ? 'ob' + lista[at].id : '');
  };
  const abrir = () => { pai.hidden = false; inp.setAttribute('aria-expanded', 'true'); $('#cbObra').classList.add('aberto'); };
  const fechar = () => { pai.hidden = true; inp.setAttribute('aria-expanded', 'false'); $('#cbObra').classList.remove('aberto'); mostrarAtual(); };
  const escolher = id => { if (id && id != sel.value) { sel.value = id; sel.dispatchEvent(new Event('change', { bubbles: true })); } fechar(); inp.blur(); };
  const rolar = () => { const li = ul.children[at]; if (li && li.scrollIntoView) li.scrollIntoView({ block: 'nearest' }); };
  inp.onfocus = () => { at = Math.max(0, RF.obras.findIndex(o => o.id == sel.value)); inp.select(); desenhar(''); abrir(); rolar(); };
  inp.oninput = () => { at = 0; desenhar(inp.value); abrir(); };
  inp.onkeydown = e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (pai.hidden) { desenhar(''); abrir(); } at = (at + (e.key === 'ArrowDown' ? 1 : -1) + lista.length) % Math.max(lista.length, 1); desenhar(inp.value === ((RF.obra(+sel.value) || {}).nome) ? '' : inp.value); rolar(); }
    else if (e.key === 'Enter') { e.preventDefault(); if (lista[at]) escolher(lista[at].id); }
    else if (e.key === 'Escape') { fechar(); inp.blur(); }
  };
  inp.onblur = () => setTimeout(() => { if (!$('#cbObra') || $('#cbObra').contains(document.activeElement)) return; fechar(); }, 160);
  ul.onmousedown = e => { const li = e.target.closest('li[data-id]'); if (li) { e.preventDefault(); escolher(+li.dataset.id); } };
  $('#cbObra .cb__seta').onclick = () => inp.focus();
  mostrarAtual();
  /* competência */
  const anos = [...$('#selAno').options].map(o => +o.value || +o.textContent), h = hoje(), anoH = h.getFullYear(), mesH = h.getMonth() + 1;
  const pintar = () => {
    const a = +$('#selAno').value, m = +$('#selMes').value; $('#anoTxt').textContent = a;
    $$('.comp__seta').forEach(b => { const n = a + +b.dataset.ano; b.disabled = n < anos[0] || n > anos[anos.length - 1]; });
    $$('.comp__meses button').forEach(b => { const k = +b.dataset.mes, fut = a === anoH && k > mesH; b.disabled = fut; b.title = MESES[k - 1] + (fut ? ' (ainda não começou)' : ''); b.classList.toggle('at', k === m); b.setAttribute('aria-checked', k === m); b.classList.toggle('hoje', a === anoH && k === mesH); });
  };
  const mudar = () => { pintar(); $('#selMes').dispatchEvent(new Event('change', { bubbles: true })); };
  $$('.comp__seta').forEach(b => b.onclick = () => { const n = +$('#selAno').value + +b.dataset.ano; if (!anos.includes(n)) return; $('#selAno').value = n; if (n === anoH && +$('#selMes').value > mesH) $('#selMes').value = mesH; mudar(); });
  $$('.comp__meses button').forEach(b => b.onclick = () => { $('#selMes').value = b.dataset.mes; mudar(); });
  pintar();
}
async function atualizar1() { try { return await atualizar1b(); } catch (e) { const el = $('#estado1'); if (el) el.innerHTML = '<b>⚠ Não foi possível ler o relatório desta obra e mês.</b><br>O arquivo pode estar sendo sincronizado pelo OneDrive ou ficou ilegível. Tente novamente em alguns minutos. (' + esc(e.message || e) + ')'; } }
async function atualizar1b() {
  const obraId = +$('#selObra').value, ano = +$('#selAno').value, mes = +$('#selMes').value; RF.s.obraId = obraId; RF.s.ano = ano; RF.s.mes = mes;
  localStorage.setItem('rfUlt', JSON.stringify({ obra: obraId, ano, mes })); const comp = ano + '-' + pad(mes), obra = RF.obra(obraId);
  const rel = await RF.carregarRel(obraId, comp), disp = RF.cfg.dispensas.find(d => d.obra_id == obraId && d.comp === comp);
  let msg = '', cls = '', acao = null, rot = '', sec = '';
  const perf = RF.perfil(), edita = perf === 'engenheiro' || perf === 'gestor';
  if (comp > compHoje()) { msg = 'Esta competência ainda não começou. Escolha o mês atual ou um mês anterior.'; cls = 'erro'; }
  else if (disp) { msg = `Esta obra está <b>dispensada</b> do relatório de ${nomeComp(comp)}. Motivo: ${esc(disp.motivo)}.`; cls = 'aviso'; }
  else if (!rel) { msg = `Ainda não há relatório de <b>${esc(obra.nome)}</b> em ${nomeComp(comp)}.`; if (edita) { rot = '▶ Iniciar relatório'; acao = 'iniciar'; } else { msg += ' Você não preenche relatórios neste perfil.'; cls = 'aviso'; } }
  else {
    const stN = STATUS[rel.status][0], v = rel.versao_atual ? ' · ' + rel.versao_atual : '';
    if (rel.status === 'rascunho') { msg = `<b>Rascunho — pendente de conclusão.</b> Última etapa salva: ${rel.etapa} (${PASSOS[rel.etapa - 1]}).${rel.revisao_de ? ' Revisão da versão ' + rel.revisao_de + ' (motivo: ' + esc(rel.motivo_revisao) + ').' : ''} Alterado em ${fmtDH(rel.alterado_em)}.`; cls = 'aviso'; if (edita) { rot = 'Continuar rascunho'; acao = 'abrir'; } else { rot = 'Consultar situação'; acao = 'abrir'; } }
    else if (rel.status === 'a_corrigir') { msg = `<b>Devolvido para correção</b>${v}. ${RF.abertas(rel).length} ponto(s) apontado(s) pela análise.`; cls = 'erro'; rot = edita ? 'Corrigir relatório devolvido' : 'Consultar situação'; acao = 'abrir'; }
    else if (rel.status === 'em_analise') { msg = `<b>Em análise</b>${v}, enviado em ${fmtDH((rel.versoes[rel.versoes.length - 1] || {}).enviado_em)}. Não é possível alterar enquanto estiver em análise.`; rot = 'Consultar situação'; acao = 'abrir'; if (edita) sec = '<button class="btn lar" id="btnRecolher">Recolher da análise para editar</button>'; }
    else { msg = `<b>Aprovado</b>${v} em ${fmtDH(rel.aprovado_em)}.`; cls = 'ok'; rot = 'Consultar relatório'; acao = 'abrir'; if (edita) sec = '<button class="btn lar" id="btnRevisar">Revisar este relatório aprovado</button>'; }
  }
  $('#estado1').innerHTML = msg ? `<div class="estado ${cls}">${msg}</div>` : '';
  $('#acoes1').innerHTML = (acao ? `<button class="btn pri" id="btnAcao1" style="font-size:17px;padding:13px 34px">${rot}</button>` : '') + (sec ? '<div style="margin-top:12px">' + sec + '</div>' : '');
  $('#prox1').disabled = !acao; $('#prox1').dataset.acao = acao || '';
  const go = async () => {
    if (acao === 'iniciar') { const nr = RF.novoRel(obra, comp); try { await RF.salvar(nr); } catch (e) { return RF.msg('Não foi possível criar o relatório: ' + (e.message || e), 'erro'); } nr.rev = 1; await RF.abrirRel(obraId, comp, 2); }
    else if (acao === 'abrir') await RF.abrirRel(obraId, comp, rel.status === 'rascunho' || rel.status === 'a_corrigir' ? rel.etapa : 7);
  };
  const b = $('#btnAcao1'); if (b) b.onclick = go; $('#prox1').onclick = go;
  const rc = $('#btnRecolher'); if (rc) rc.onclick = () => RF.recolher(rel);
  const r = $('#btnRevisar'); if (r) r.onclick = async () => {
    const c = await RF.confirmar('Revisar relatório aprovado', '<p>A versão aprovada continua disponível até a nova ser aprovada. Informe o motivo da revisão:</p><textarea data-campo="motivo" placeholder="Ex.: foto da pavimentação trocada por outra mais recente"></textarea>', 'Iniciar revisão', { valida: v => v.motivo.trim() ? '' : 'Escreva o motivo da revisão.' });
    if (!c) return; rel.status = 'rascunho'; rel.revisao_de = rel.versao_atual; rel.motivo_revisao = c.motivo.trim(); rel.aprovada = { v: rel.versao_atual, em: rel.aprovado_em }; rel.conferido = null; rel.pdf = null; rel.etapa = 2; RF.hist(rel, 'Revisão iniciada sobre ' + rel.versao_atual, c.motivo.trim());
    try { await RF.salvar(rel); } catch (e) { return RF.msg('Não salvou: ' + e.message, 'erro'); } await RF.abrirRel(obraId, comp, 2);
  };
}

/* ---------- trilha das 8 etapas: uma casinha da Urba por etapa (identidade visual, 09/12/2026) ---------- */
const CASA = '<svg viewBox="0 0 46 46" aria-hidden="true"><path d="M19.6 3.2Q23 .6 26.4 3.2L42.6 17Q44.5 18.6 44.5 21.1L44.5 39.5Q44.5 44.5 39.5 44.5L6.5 44.5Q1.5 44.5 1.5 39.5L1.5 21.1Q1.5 18.6 3.4 17Z"/></svg>';
function trilhaEtapas(n, max, clica) {
  return `<ol class="etapas" aria-label="Etapas do relatório">${PASSOS.map((p, i) => { const k = i + 1, c = k === n ? 'at' : (k <= max ? 'ok' : '');
    return `<li class="${c}"><button type="button" ${clica ? `data-nav data-ir="${k}"` : 'disabled'} title="Etapa ${k}: ${esc(p)}" ${k === n ? 'aria-current="step"' : ''}>${CASA}<b>${k}</b></button><span>${esc(p)}</span></li>`; }).join('')}</ol>
  <div class="etapa-kicker">Etapa ${n} de 8</div>`;
}

/* ---------- cabeçalho comum das etapas 2 a 8 ---------- */
function cab(rel, n) {
  const ro = RF.somenteLeitura(rel);
  return `${trilhaEtapas(n, rel.etapa_max || 2, true)}
  ${ro ? `<div class="estado aviso">Você está só consultando: ${rel.status === 'em_analise' ? 'o relatório está em análise' : rel.status === 'aprovado' ? 'o relatório está aprovado' : 'seu perfil não preenche relatórios'}.${rel.status === 'em_analise' && ['engenheiro', 'gestor'].includes(RF.perfil()) && RF.podeEditar() ? ' <button class="btn peq" id="btnRecolher">Recolher da análise para editar</button>' : ''}</div>` : ''}${bannerObs(rel, n)}`;
}
function bannerObs(rel, n, disc, foto) {
  const ids = RF.idsFotos(rel), l = (rel.devolutiva || []).filter(o => !o.corrigido && +o.passo === n && (!o.foto_id || !ids.includes(o.foto_id))); if (!l.length || n === 1) return '';
  return `<div class="obsbox"><b>Pontos apontados pela análise</b><ul>${l.map(o => `<li>${o.disc_nome ? '<i>' + esc(o.disc_nome) + ':</i> ' : ''}${esc(o.texto)} <small>(${esc(o.area)}, ${fmtDH(o.em)})</small> <label style="white-space:nowrap"><input type="checkbox" data-corr="${o.id}"> corrigido</label></li>`).join('')}</ul></div>`;
}
function rodape(n, rel, extra) {
  return `<div class="rodape"><button class="btn" data-nav data-ir="${n - 1}">← Voltar</button><span class="salvo" id="salvo"></span><span style="display:flex;gap:8px"><button class="btn lar" data-nav id="btnSair">💾 Salvar e sair</button>${n < 8 ? `<button class="btn pri" data-nav data-prox="${n + 1}">Próximo →</button>` : ''}</span></div>`;
}
function pendBox(rel, n) { const l = RF.bloqueia(rel, n); return l.length && n !== 2 ? `<div class="pend" id="pendBox"><b>Falta resolver para avançar:</b><ul>${l.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : (n === 2 && l.length ? `<div class="pend"><b>Atenção (não impede de seguir):</b><ul>${l.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''); }

async function passoN(A) {
  const rel = RF.s.rel, n = RF.s.passo; const fn = { 2: p2, 3: p3, 4: p4, 5: p5, 6: p6, 7: p7, 8: p8 }[n];
  A.innerHTML = `<div class="cartao">${cab(rel, n)}<div id="passo">${fn(rel)}</div>${rodape(n, rel)}</div>`;
  if (RF.somenteLeitura(rel)) $$('#passo input,#passo textarea,#passo select,#passo button:not([data-nav]):not([data-ro])').forEach(e => { e.disabled = true; });
  if (n === 3) refreshChuva(); if (n === 8) RF.verificar8 && RF.verificar8(rel);
}

/* ---------- etapa 2: dados do empreendimento (RF-02) ---------- */
function p2(rel) {
  const o = RF.obra(rel.obra_id), d = dadosFixos(o), f = d.f || {};
  const img = f.link_imagem ? `<img src="${esc(f.link_imagem)}" alt="Implantação" style="max-width:100%;max-height:260px;border-radius:10px" data-impl="${esc(f.link_imagem)}">` : '<span style="color:var(--err)">Sem implantação cadastrada</span>';
  const logo = f.link_logo ? `<img src="${esc(f.link_logo)}" alt="Marca" style="max-height:60px" onerror="this.style.display='none'">` : '';
  return `<h2 class="tit">Dados do empreendimento</h2><p class="sub">Estas informações vêm do cadastro da obra. Você não precisa digitar nem confirmar nada: confira e siga.</p>
  <div class="grade-fixos">${d.itens.map(i => `<div class="fixo ${i.ob && !i.v ? 'falta' : ''}"><small>${esc(i.k)}</small><b>${i.v ? esc(i.v) : (i.ob ? 'Falta no cadastro' : '—')}</b></div>`).join('')}
  <div class="fixo larga"><small>Implantação (já cadastrada, não precisa enviar novamente)</small><div style="margin-top:6px">${img}</div></div>
  <div class="fixo"><small>Marca</small><div>${logo || '—'}</div></div>
  <div class="fixo"><small>Engenheiro responsável</small><b>${esc(f.engenheiro || '—')}</b></div>
  <div class="fixo"><small>Links</small><div style="font-size:13px">${f.link_plano_obra ? `<a href="${esc(f.link_plano_obra)}" target="_blank" rel="noopener">Plano de obra</a><br>` : ''}${f.link_relatorio_foto ? `<a href="${esc(f.link_relatorio_foto)}" target="_blank" rel="noopener">Pasta do relatório fotográfico</a>` : (f.link_plano_obra ? '' : '—')}</div></div></div>
  ${pendBox(rel, 2)}${d.faltam.length ? '<p class="sub">Dado faltando se corrige no <b>cadastro da obra</b> (Planejamento e Controle), não aqui.</p>' : ''}`;
}

/* ---------- etapa 3: chuvas (RF-03) ---------- */
const CICLO = ['', 'b', 'm', 'f', 'r'], ROT = { '': '—', b: '☀ Bom', m: '🌧 Moderada', f: '⛈ Forte', r: '💧 Reflexo' }, CL = { '': '', b: 's1', m: 's2', f: 's3', r: 's4' };
function p3(rel) {
  const nd = diasMes(rel.competencia), a = +rel.competencia.slice(0, 4), m = +rel.competencia.slice(5), SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  let dias = '';
  for (let d = 1; d <= nd; d++) {
    const c = rel.chuva[d] || {}, fut = RF.diaFuturo(rel.competencia, d), sem = SEM[new Date(a, m - 1, d).getDay()], falta = !fut && !(c.m && c.t && c.n && c.mm !== '' && c.mm != null);
    dias += `<div class="dia ${fut ? 'futuro' : ''}" data-dia="${d}"><div class="c"><span>Dia ${d} <small style="color:var(--cz);font-weight:400">${sem}</small></span><label><input type="checkbox" data-sel="${d}" ${RF.s.selDias.has(d) ? 'checked' : ''} ${fut ? 'disabled' : ''}>marcar</label></div>
    <div class="per">${['m', 't', 'n'].map((p, i) => `<button data-per="${d}:${p}" class="${CL[c[p] || '']}" ${fut ? 'disabled' : ''}><b>${['Manhã', 'Tarde', 'Noite'][i]}</b>${ROT[c[p] || '']}</button>`).join('')}</div>
    <input type="number" step="0.1" min="0" placeholder="mm do dia" data-mm="${d}" value="${c.mm == null ? '' : esc(c.mm)}" ${fut ? 'disabled' : ''}>
    <input type="text" class="just" data-just="${d}" placeholder="Sem leitura? Explique aqui" value="${esc(c.just || '')}" style="${falta || c.just ? '' : 'display:none'}" ${fut ? 'disabled' : ''}></div>`;
  }
  return `<h2 class="tit">Chuvas do mês</h2><p class="sub">Toque em cada período para marcar a condição do tempo e informe a leitura do pluviômetro (mm). 0 mm é uma leitura; campo vazio é “sem leitura”.</p>
  <div class="chuva-topo"><button class="btn peq" id="btnBomSel">Marcar selecionados como tempo bom (0 mm)</button><button class="btn peq" id="btnBomTodos">Marcar todos os dias em branco como tempo bom</button><button class="btn peq" id="btnLimpaSel">Limpar seleção</button><span class="total-mm">Total do mês: <span id="totalMm">0</span> mm</span></div>
  <div class="legenda"><span class="l1">Tempo bom</span><span class="l2">Chuva moderada</span><span class="l3">Chuva forte</span><span class="l4">Reflexo de chuva</span></div>
  <div class="dias">${dias}</div><div class="mapa"><b style="color:var(--verde)">Mapa de chuvas</b><div id="mapaChuva"></div></div>${pendBox(rel, 3)}`;
}
RF.svgMapa = rel => {
  const nd = diasMes(rel.competencia); let max = 10, bars = '';
  for (let d = 1; d <= nd; d++) { const v = rel.chuva[d] && rel.chuva[d].mm !== '' && rel.chuva[d].mm != null ? +rel.chuva[d].mm : 0; if (v > max) max = v; }
  const W = 640, H = 130, bw = W / nd;
  for (let d = 1; d <= nd; d++) {
    const c = rel.chuva[d] || {}, v = c.mm !== '' && c.mm != null ? +c.mm : 0, h = Math.round(v / max * (H - 28)), ps = [c.m, c.t, c.n], cor = ps.includes('f') ? '#6c80c9' : ps.includes('m') ? '#8db8ea' : ps.includes('r') ? '#a99bd0' : '#e7cf6c';
    bars += `<rect x="${(d - 1) * bw + 2}" y="${H - 14 - h}" width="${bw - 4}" height="${Math.max(h, v > 0 ? 2 : 0)}" fill="${cor}" rx="2"/><text x="${(d - 1) * bw + bw / 2}" y="${H - 3}" font-size="8" text-anchor="middle" fill="#666">${d}</text>${v > 0 ? `<text x="${(d - 1) * bw + bw / 2}" y="${H - 17 - h}" font-size="7.5" text-anchor="middle" fill="#333">${fmtN(v, 1)}</text>` : ''}`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto">${bars}</svg>`;
};
function refreshChuva() {
  const rel = RF.s.rel; if (!rel) return; $('#totalMm') && ($('#totalMm').textContent = fmtN(RF.totalChuva(rel), 1) || '0'); const mp = $('#mapaChuva'); if (mp) mp.innerHTML = RF.svgMapa(rel);
  $$('.dia[data-dia]').forEach(e => { const d = +e.dataset.dia, c = rel.chuva[d] || {}; if (RF.diaFuturo(rel.competencia, d)) return; const incompleto = !(c.m && c.t && c.n && c.mm !== '' && c.mm != null); const j = $('.just', e); if (j) j.style.display = (incompleto || c.just) ? '' : 'none'; });
}
function pintarPer(d) { const rel = RF.s.rel, c = rel.chuva[d] || {}; $$(`[data-per^="${d}:"]`).forEach(b => { const p = b.dataset.per.split(':')[1]; b.className = CL[c[p] || '']; b.innerHTML = `<b>${{ m: 'Manhã', t: 'Tarde', n: 'Noite' }[p]}</b>${ROT[c[p] || '']}`; }); }
function limpaPend(n) { const pb = $('#pendBox'); if (pb && !RF.bloqueia(RF.s.rel, n).length) pb.remove(); }

/* ---------- etapa 4: evolução e fotos por disciplina (RF-04) ---------- */
function stDisc(rel, d) {
  if (d.na) return ['Não se aplica', 'na']; const ant = RF.s.ant[d.id] != null ? RF.s.ant[d.id] : RF.s.ant['n:' + d.nome];
  const base = { ...rel, disciplinas: [d] }, l = RF.pend(base)[4]; return l.length ? ['Pendente', 'pd'] : [d.sem_atividade ? 'Sem atividade' : 'Completa', 'ok'];
}
RF.stDisc = stDisc;
function atualizarChip(rel) { const d = rel.disciplinas.find(x => x.id === RF.s.discAt), b = d && document.querySelector('.lista-disc [data-disc="' + d.id + '"] .st'); if (!b) return; const s = stDisc(rel, d); b.textContent = s[0]; b.className = 'st ' + s[1]; }
function cartaoFoto(rel, lista, i, f, comDesc, dup) {
  const m = RF.fm[f.id] || {}, obs = (rel.devolutiva || []).filter(o => !o.corrigido && o.foto_id === f.id), fora = RF.foraPeriodo(m, rel);
  return `<div class="foto ${dup.has(f.id) ? 'dup' : ''}"><img src="${esc(m.thumb || '')}" alt="${esc(m.nome)}"><button class="x" data-rmf="${lista}:${i}" title="Excluir esta foto">✕</button>
  <div class="ac"><button data-mvf="${lista}:${i}:-1" title="Mover para antes">◀</button><button data-mvf="${lista}:${i}:1" title="Mover para depois">▶</button><button data-trocar="${lista}:${i}">Trocar</button></div>
  ${comDesc ? `<label class="cp" style="margin:2px 0 0">Descrição do serviço <i>*</i></label><textarea data-fdesc="${lista}:${i}" placeholder="O que está sendo executado na foto">${esc(f.desc || '')}</textarea>` : ''}
  ${dup.has(f.id) ? '<div class="av">⚠ Foto repetida neste relatório (arquivo idêntico).</div>' : ''}${fora ? `<div class="av">⚠ Data do arquivo (${fmtD(m.mod)}) fora de ${nomeComp(rel.competencia)}.</div>` : ''}
  ${obs.map(o => `<div class="obs-rev"><b>${esc(o.area)}:</b> ${esc(o.texto)} <label><input type="checkbox" data-corr="${o.id}"> corrigido</label></div>`).join('')}</div>`;
}
function listaRef(rel, ref) { const i = ref.indexOf(':'), t = ref.slice(0, i), id = ref.slice(i + 1); if (t === 'd') return rel.disciplinas.find(d => d.id === id).fotos; if (t === 'v') return rel.visao; return rel.avulsas; }
function p4(rel) {
  const ds = rel.disciplinas; let at = ds.find(d => d.id === RF.s.discAt); if (!at) { at = ds.find(d => stDisc(rel, d)[1] === 'pd') || ds[0]; RF.s.discAt = at.id; }
  const ant = RF.s.ant[at.id] != null ? RF.s.ant[at.id] : RF.s.ant['n:' + at.nome], dup = RF.duplicadas(rel), lista = 'd:' + at.id, min = Math.max(1, at.minimo || 1);
  const chips = ds.map(d => { const s = stDisc(rel, d); return `<button data-disc="${d.id}" class="${d.id === at.id ? 'at' : ''}"><span>${esc(d.nome)}${d.extra ? ' <small>(extra)</small>' : ''}</span><span class="st ${s[1]}">${s[0]}</span></button>`; }).join('');
  const reducao = ant != null && at.pct !== null && at.pct !== '' && +at.pct < ant, subiu = at.sem_atividade && ant != null && +at.pct > ant;
  return `<h2 class="tit">Evolução física e fotos por disciplina</h2><p class="sub">Escolha uma disciplina por vez. Informe o percentual acumulado e inclua as fotos com a descrição do serviço executado.</p>
  <div class="linha l-pct" style="margin-bottom:14px"><div><label class="cp" for="pctObra">Andamento geral da obra (%) <i>*</i></label><input type="number" id="pctObra" min="0" max="100" step="0.1" value="${rel.pct_obra == null ? '' : esc(rel.pct_obra)}"><small style="color:var(--cz)">Quem decide é o engenheiro. Aparece no fim da página “Evolução Física” do PDF.</small></div></div>
  <div class="disc"><div><div class="lista-disc">${chips}</div><div style="margin-top:10px"><label class="cp">Outra disciplina</label><div style="display:flex;gap:6px"><input type="text" id="novaDisc" placeholder="Nome da disciplina"><button class="btn peq lar" id="btnNovaDisc">Incluir</button></div><small style="color:var(--cz)">Vale só para este relatório.</small></div></div>
  <div><h3 style="margin:0 0 8px;color:var(--verde)">${esc(at.nome)}</h3>
  <div class="linha l-pct"><div><label class="cp" for="pct">Percentual executado (%) <i>*</i></label><input type="number" id="pct" min="0" max="100" step="0.1" value="${at.pct == null ? '' : esc(at.pct)}" ${at.na ? 'disabled' : ''}></div>
  <label class="ck" style="margin:0"><input type="checkbox" id="semAt" ${at.sem_atividade ? 'checked' : ''} ${at.na ? 'disabled' : ''}>Sem atividade no mês</label><label class="ck" style="margin:0"><input type="checkbox" id="naApl" ${at.na ? 'checked' : ''}>Não se aplica a esta obra</label></div>
  ${ant != null ? `<p class="sub" style="margin:6px 0">Mês anterior: <b>${fmtN(ant, 1)}%</b></p>` : '<p class="sub" style="margin:6px 0">Sem relatório do mês anterior para comparar.</p>'}
  ${reducao ? `<label class="cp">Por que o percentual caiu? <i>*</i></label><textarea id="jRed" placeholder="Ex.: revisão da medição, serviço refeito">${esc(at.just_reducao)}</textarea>` : ''}
  ${subiu ? `<label class="cp">Percentual subiu sem atividade no mês. Explique <i>*</i></label><textarea id="jSem">${esc(at.just_sem_evidencia)}</textarea>` : ''}
  ${at.na ? '<div class="estado">Disciplina marcada como “não se aplica”: não entra no relatório.</div>' : (at.sem_atividade ? '<div class="estado">Sem atividade no mês confirmada: não precisa de fotos.</div>' : `<div class="fotos">${at.fotos.map((f, i) => cartaoFoto(rel, lista, i, f, true, dup)).join('')}</div>
  <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn lar" data-add="${lista}">＋ Adicionar fotos</button><button class="btn peq" id="btnMesma" ${at.fotos.length > 1 ? '' : 'disabled'}>Usar a mesma descrição nas fotos sem descrição</button></div><small style="color:var(--cz)">Mínimo de fotos desta disciplina: ${min}. Fotos aqui: ${at.fotos.length}.</small>`)}
  </div></div>${pendBox(rel, 4)}`;
}

/* ---------- etapa 5: visão geral (RF-05) ---------- */
function p5(rel) {
  const dup = RF.duplicadas(rel), f = (RF.obra(rel.obra_id) || {}).f || {};
  return `<h2 class="tit">Visão geral da obra</h2><p class="sub">Fotos panorâmicas ou aéreas (drone) que mostram a situação atual da obra. A implantação cadastrada já entra no relatório automaticamente${f.link_imagem ? '' : ' (esta obra ainda não tem implantação cadastrada)'}.</p>
  <div class="fotos">${rel.visao.map((x, i) => cartaoFoto(rel, 'v:', i, x, true, dup)).join('')}</div>
  <button class="btn lar" data-add="v:">＋ Adicionar fotos da visão geral</button>
  <div style="margin-top:16px"><label class="cp">Sem foto geral neste mês? Justifique</label><textarea id="visExc" placeholder="Ex.: drone indisponível neste mês">${esc(rel.visao_excecao)}</textarea></div>${pendBox(rel, 5)}`;
}

/* ---------- etapa 6: fotos avulsas (RF-12) ---------- */
function p6(rel) {
  const usadas = RF.fotosDoRelatorio(rel), av = rel.avulsas.length, dup = RF.duplicadas(rel);
  return `<h2 class="tit">Fotos avulsas do mês</h2><p class="sub">Envie as demais fotos da obra deste mês. As fotos do relatório já estão incluídas. Elas <b>não entram no PDF</b>: ficam guardadas como acervo para consulta.</p>
  <div class="contas"><div class="conta"><b>${usadas}</b>fotos do relatório</div><span class="op">+</span><div class="conta"><b>${av}</b>fotos adicionais</div><span class="op">=</span><div class="conta t"><b>${usadas + av}</b>no acervo</div></div>
  <div class="upload"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><div><b style="color:var(--verde)">Selecionar fotos adicionais</b><br><small style="color:var(--cz)">Selecione várias fotos do seu computador.</small></div><button class="btn lar" data-add="a:">📁 Selecionar arquivos</button></div>
  <div class="mini">${rel.avulsas.map((x, i) => `<div><img src="${esc((RF.fm[x.id] || {}).thumb || '')}" alt=""><button class="x" data-rmf="a::${i}" title="Remover">✕</button>${dup.has(x.id) ? '<span class="dupt">repetida</span>' : ''}</div>`).join('')}</div></div>
  <div class="ck"><input type="checkbox" id="ckAv" ${rel.avulsas_ok ? 'checked' : ''}><label for="ckAv">Confirmo que enviei todas as fotos do mês.</label></div>
  <div class="ck"><input type="checkbox" id="ckSemAv" ${rel.sem_avulsas ? 'checked' : ''}><label for="ckSemAv">Não há fotos adicionais neste mês (apenas as do relatório).</label></div>${pendBox(rel, 6)}`;
}

/* ---------- etapa 7: conferir (RF-06) ---------- */
function p7(rel) {
  const P = RF.pend(rel), val = RF.conferidoValido(rel), linhas = [2, 3, 4, 5, 6].map(k => { const n = k === 2 ? 0 : P[k].length; return `<tr><td>${k}. ${PASSOS[k - 1]}</td><td>${n ? `<span class="sel pd">${n} pendência(s)</span>` : '<span class="sel ok">Em ordem</span>'}${(k === 2 ? P[2] : P[k]).map(x => `<div style="font-size:12.5px;color:#6a4a10">• ${esc(x)}</div>`).join('')}</td><td><button class="btn peq" data-ir="${k}" data-nav>${n ? 'Corrigir' : 'Rever'}</button></td></tr>`; }).join('');
  const bloq = [3, 4, 5, 6].some(k => P[k].length), abertas = RF.abertas(rel).length;
  const evo = rel.disciplinas.filter(d => !d.na).map(d => `<tr><td>${esc(d.nome)}</td><td style="width:55%"><div style="background:#eaf2ee;border-radius:6px;height:12px"><div style="background:var(--verde2);height:12px;border-radius:6px;width:${Math.min(100, +d.pct || 0)}%"></div></div></td><td>${d.pct == null || d.pct === '' ? '—' : fmtN(d.pct, 1) + '%'}</td><td>${d.sem_atividade ? 'sem atividade' : d.fotos.length + ' foto(s)'}</td></tr>`).join('');
  return `<h2 class="tit">Conferir relatório</h2><p class="sub">Veja o resumo. Se algo estiver pendente, o botão leva direto ao lugar de corrigir.</p>
  <table class="t"><thead><tr><th>Etapa</th><th>Situação</th><th></th></tr></thead><tbody>${linhas}</tbody></table>
  <div class="contas" style="margin-top:14px"><div class="conta"><b>${RF.fotosDoRelatorio(rel)}</b>fotos no PDF</div><div class="conta"><b>${rel.avulsas.length}</b>fotos avulsas</div><div class="conta"><b>${fmtN(RF.totalChuva(rel), 1) || 0} mm</b>chuva no mês</div></div>
  <b style="color:var(--verde)">Prévia da evolução</b><table class="t" style="margin-top:6px"><tbody>${evo}</tbody></table>
  ${abertas ? `<div class="pend"><b>Pontos da análise ainda não marcados como corrigidos: ${abertas}.</b> Marque “corrigido” nas etapas apontadas.</div>` : ''}
  <div style="margin-top:16px" class="estado ${val ? 'ok' : (rel.conferido ? 'aviso' : '')}">${val ? `✔ <b>Conferido</b> por ${esc(rel.conferido.por)} em ${fmtDH(rel.conferido.em)}.` : (rel.conferido ? '⚠ Houve alteração depois da última conferência. Confira novamente.' : 'Ainda não conferido.')}
  <div style="margin-top:10px"><button class="btn pri" id="btnConfirmar" ${bloq || abertas ? 'disabled' : ''}>${val ? 'Conferir novamente' : '✔ Confirmo as informações deste relatório'}</button>${bloq ? '<small style="margin-left:10px">Resolva as pendências acima para confirmar.</small>' : ''}</div></div>`;
}

/* ---------- etapa 8: PDF e envio (RF-07) ---------- */
function p8(rel) {
  const ult = rel.versoes[rel.versoes.length - 1];
  return `<h2 class="tit">PDF e envio para análise</h2><p class="sub">Gere o PDF, confira e baixe junto com o acervo das fotos originais. Só depois envie.</p>
  <div class="linha l2"><div class="estado"><b>1. PDF do relatório</b><p style="margin:6px 0">Capa, dados do empreendimento, evolução física, mapa de chuvas, fotos por disciplina (2 por página), visão geral, implantação e encerramento.</p><button class="btn pri" id="btnPdf">📄 Gerar e visualizar PDF</button><p style="font-size:12px;color:var(--cz);margin:8px 0 0">Na janela que abrir, use <b>Imprimir → Salvar como PDF</b> para baixar.</p></div>
  <div class="estado"><b>2. Acervo de fotos originais</b><p style="margin:6px 0">Todas as fotos como foram enviadas (relatório, visão geral e avulsas), em um arquivo ZIP.</p><button class="btn" id="btnZip">🗜 Baixar acervo (ZIP)</button></div></div>
  <div class="estado" id="check8"></div><div class="centro"><button class="btn pri" id="btnEnviar" style="font-size:17px;padding:13px 34px" disabled>✉ Enviar para análise</button></div>
  ${ult ? `<div class="estado az" style="margin-top:12px">Última versão enviada: <b>${ult.v}</b> em ${fmtDH(ult.enviado_em)}.</div>` : ''}`;
}
RF.verificar8 = async rel => {
  const P = RF.pend(rel), pend = [3, 4, 5, 6].reduce((a, k) => a + P[k].length, 0); let acervoOk = true, faltam = 0;
  const ex = await Promise.all(RF.idsFotos(rel).map(id => RF.db.existe('foto', id))); ex.forEach(ok => { if (!ok) { acervoOk = false; faltam++; } });
  const it = [[!pend, 'Todas as etapas preenchidas'], [RF.conferidoValido(rel), 'Relatório conferido (sem alterações depois)'], [RF.pdfValido(rel), 'PDF gerado e visualizado (com o conteúdo atual)'], [acervoOk, acervoOk ? 'Acervo de fotos completo' : `Acervo incompleto: ${faltam} foto(s) sem o arquivo original`], [!RF.abertas(rel).length, 'Pontos devolvidos pela análise marcados como corrigidos']];
  const c = $('#check8'); if (!c) return; c.innerHTML = '<b>Antes de enviar</b>' + it.map(x => `<div>${x[0] ? '✅' : '⬜'} ${esc(x[1])}</div>`).join('');
  const b = $('#btnEnviar'); if (b) b.disabled = RF.somenteLeitura(rel) || !it.every(x => x[0]);
};

/* ---------- eventos ---------- */
document.addEventListener('click', async e => {
  if ((RF.subindo || RF.preparando) && e.target.closest('button, [data-aba], a')) { e.preventDefault(); e.stopPropagation(); RF.msg(RF.preparando ? 'Aguarde: o relatório de exemplo ainda está sendo preparado.' : 'Aguarde: as fotos ainda estão sendo gravadas.', 'aviso'); return; }
  const t = e.target; let b;
  if ((b = t.closest('[data-aba]'))) { RF.s.rev = null; RF.s.aba = b.dataset.aba; RF.s.passo = RF.s.aba === 'rel' ? 1 : RF.s.passo; return render(); }
  if (t.closest('#btnInicio')) { if (RF.s.rel) await RF.salvarAgora(); RF.s.origem = null; RF.s.aba = RF.casa(); RF.s.passo = 1; RF.s.rel = null; return render(); }
  if (t.closest('#btnRecolher') && RF.s.rel) return RF.recolher(RF.s.rel);
  if ((b = t.closest('[data-atalho]')) && ARM.teste) return RF.atalho(+b.dataset.atalho);
  if (!RF.s.rel || RF.s.aba !== 'rel' || RF.s.passo < 2) return;
  const rel = RF.s.rel, n = RF.s.passo, ro = RF.somenteLeitura(rel);
  if ((b = t.closest('[data-ir]'))) { const k = +b.dataset.ir; await RF.salvarAgora(); if (k < 1) return; if (k > (rel.etapa_max || 2)) return RF.msg('Termine as etapas anteriores antes de pular para esta.', 'aviso'); RF.s.passo = k; if (k === 1) RF.s.rel = null; return render(); }
  if (t.closest('[data-prox]')) {
    await RF.salvarAgora(); const l = ro ? [] : RF.bloqueia(rel, n);
    if (l.length) { RF.msg('Seu rascunho foi salvo, mas falta resolver ' + l.length + ' ponto(s) para avançar.', 'aviso'); const pb = $('#pendBox'); if (pb) pb.scrollIntoView({ behavior: 'smooth', block: 'center' }); else render(); return; }
    RF.s.passo = n + 1; if (!ro) { rel.etapa_max = Math.max(rel.etapa_max || 2, RF.s.passo); RF.pendenteSalvar = true; await RF.salvarAgora(); } return render();
  }
  if (t.closest('#btnSair, #btnVoltarInicio')) { RF.pendenteSalvar = !ro; const ok = await RF.salvarAgora(); if (ok) { RF.msg(ro ? 'Saindo da consulta.' : 'Rascunho salvo. Você pode continuar depois do mesmo ponto.'); RF.sairParaOrigem(); render(); } return; }
  if (ro) return;
  /* chuva */
  if ((b = t.closest('[data-per]'))) { const [d, p] = b.dataset.per.split(':'); const c = rel.chuva[d] = rel.chuva[d] || { m: '', t: '', n: '', mm: '' }; c[p] = CICLO[(CICLO.indexOf(c[p] || '') + 1) % CICLO.length]; pintarPer(d); refreshChuva(); RF.alterou(); return; }
  if (t.closest('#btnBomSel') || t.closest('#btnBomTodos')) {
    const todos = !!t.closest('#btnBomTodos'), nd = diasMes(rel.competencia); let n2 = 0;
    for (let d = 1; d <= nd; d++) { if (RF.diaFuturo(rel.competencia, d)) continue; const c = rel.chuva[d] || {}; const vazio = !(c.m || c.t || c.n) && (c.mm === '' || c.mm == null); if (todos ? vazio : RF.s.selDias.has(d)) { rel.chuva[d] = { m: 'b', t: 'b', n: 'b', mm: 0, just: '' }; n2++; } }
    RF.s.selDias.clear(); RF.alterou(); RF.msg(n2 ? n2 + ' dia(s) marcados como tempo bom, 0 mm.' : 'Nenhum dia para marcar.', n2 ? '' : 'aviso'); return render();
  }
  if (t.closest('#btnLimpaSel')) { RF.s.selDias.clear(); return render(); }
  /* disciplinas */
  if ((b = t.closest('[data-disc]'))) { RF.s.discAt = b.dataset.disc; return render(); }
  if (t.closest('#btnNovaDisc')) { const v = $('#novaDisc').value.trim(); if (!v) return RF.msg('Escreva o nome da disciplina.', 'aviso'); const nn = x => x.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(); if (rel.disciplinas.some(d => nn(d.nome) === nn(v))) return RF.msg('Essa disciplina já está na lista.', 'aviso'); const nd = { id: 'x' + Date.now().toString(36), nome: v.toUpperCase(), extra: true, minimo: null, pct: null, sem_atividade: false, na: false, just_reducao: '', just_sem_evidencia: '', fotos: [] }; rel.disciplinas.push(nd); RF.s.discAt = nd.id; RF.alterou(); return render(); }
  if (t.closest('#btnMesma')) { const at = rel.disciplinas.find(d => d.id === RF.s.discAt), ref = at.fotos.find(f => (f.desc || '').trim()); if (!ref) return RF.msg('Escreva a descrição em uma foto primeiro.', 'aviso'); at.fotos.forEach(f => { if (!(f.desc || '').trim()) f.desc = ref.desc; }); RF.alterou(); return render(); }
  /* fotos */
  if ((b = t.closest('[data-add]'))) { RF.s.addRef = b.dataset.add; $('#inpFotos') || document.body.insertAdjacentHTML('beforeend', '<input type="file" id="inpFotos" accept="image/*" multiple hidden><input type="file" id="inpTroca" accept="image/*" hidden>'); const i = $('#inpFotos'); i.value = ''; i.onchange = () => addFotosUI(i.files); return i.click(); }
  if ((b = t.closest('[data-trocar]'))) { RF.s.trocaRef = b.dataset.trocar; $('#inpFotos') || document.body.insertAdjacentHTML('beforeend', '<input type="file" id="inpFotos" accept="image/*" multiple hidden><input type="file" id="inpTroca" accept="image/*" hidden>'); const i = $('#inpTroca'); i.value = ''; i.onchange = () => trocarFoto(i.files[0]); return i.click(); }
  if ((b = t.closest('[data-rmf]'))) { const [tp, id, ix] = b.dataset.rmf.split(':'), l = listaRef(rel, tp + ':' + id), f = l[+ix]; l.splice(+ix, 1); await RF.apagarFotoSeLivre(rel, f.id); RF.alterou(); return render(); }
  if ((b = t.closest('[data-mvf]'))) { const [tp, id, ix, dir] = b.dataset.mvf.split(':'), l = listaRef(rel, tp + ':' + id), i = +ix, j = i + +dir; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; RF.alterou(); return render(); }
  /* conferência e envio */
  if (t.closest('#btnConfirmar')) { rel.conferido = { por: RF.quem(), em: RF.iso(), sig: RF.assin(rel) }; RF.hist(rel, 'Relatório conferido'); RF.pendenteSalvar = true; await RF.salvarAgora(); RF.msg('Conferência registrada.'); return render(); }
  if (t.closest('#btnPdf')) { const w = window.open('', '_blank'); if (!w) return RF.msg('O navegador bloqueou a janela do PDF. Permita janelas deste site e tente de novo.', 'erro'); await RF.abrirPdf(rel, w); rel.pdf = { sig: RF.assin(rel), em: iso() }; RF.pendenteSalvar = true; await RF.salvarAgora(); return RF.verificar8(rel); }
  if (t.closest('#btnZip')) return RF.baixarAcervo(rel);
  if (t.closest('#btnEnviar')) return enviar(rel);
});
document.addEventListener('change', e => {
  if (RF.subindo && e.target.id === 'perfil') { e.target.value = localStorage.getItem('rfPerfil') || 'engenheiro'; RF.msg('Aguarde o fim do envio das fotos.', 'aviso'); return; }
  const t = e.target, rel = RF.s.rel; if (t.id === 'selObra' || t.id === 'selMes' || t.id === 'selAno') return atualizar1();
  if (t.id === 'perfil') { localStorage.setItem('rfPerfil', t.value); if (RF.s.rel) { RF.salvarAgora(); } RF.s.rel = null; RF.s.passo = 1; RF.s.origem = null; RF.s.aba = RF.casa(); return render(); }
  if (!rel || RF.s.aba !== 'rel' || RF.somenteLeitura(rel)) return;
  if (t.dataset.corr) { const o = rel.devolutiva.find(x => x.id === t.dataset.corr); if (o) { o.corrigido = t.checked; o.corrigido_em = iso(); RF.alterou(); render(); } return; }
  if (t.dataset.sel) { const d = +t.dataset.sel; t.checked ? RF.s.selDias.add(d) : RF.s.selDias.delete(d); return; }
  if (t.dataset.mm) { const d = t.dataset.mm, c = rel.chuva[d] = rel.chuva[d] || { m: '', t: '', n: '', mm: '' }; if (t.value !== '' && +t.value < 0) { RF.msg('A leitura não pode ser negativa.', 'aviso'); t.value = ''; } c.mm = t.value === '' ? '' : +t.value; refreshChuva(); RF.alterou(); return; }
  if (t.id === 'semAt' || t.id === 'naApl') { const at = rel.disciplinas.find(d => d.id === RF.s.discAt); if (t.id === 'semAt') { at.sem_atividade = t.checked; if (t.checked) { const ant = RF.s.ant[at.id] != null ? RF.s.ant[at.id] : RF.s.ant['n:' + at.nome]; if ((at.pct == null || at.pct === '') && ant != null) at.pct = ant; } } else { at.na = t.checked; } RF.alterou(); return render(); }
  if (t.id === 'ckAv') { rel.avulsas_ok = t.checked; if (t.checked) rel.sem_avulsas = false; RF.alterou(); return render(); }
  if (t.id === 'ckSemAv') { rel.sem_avulsas = t.checked; if (t.checked) { rel.avulsas_ok = false; } RF.alterou(); return render(); }
  if (t.id === 'pctObra') { let v = t.value === '' ? null : +t.value; if (v != null && (v < 0 || v > 100)) { RF.msg('O andamento precisa ficar entre 0 e 100.', 'aviso'); v = null; t.value = ''; } rel.pct_obra = v; RF.alterou(); limpaPend(4); return; }
  if (t.id === 'pct') { const at = rel.disciplinas.find(d => d.id === RF.s.discAt); let v = t.value === '' ? null : +t.value; if (v != null && (v < 0 || v > 100)) { RF.msg('O percentual precisa ficar entre 0 e 100.', 'aviso'); v = null; t.value = ''; } at.pct = v; RF.alterou(); return render(); }
});
document.addEventListener('input', e => {
  const t = e.target, rel = RF.s.rel; if (!rel || RF.s.aba !== 'rel' || RF.somenteLeitura(rel)) return;
  const at = () => rel.disciplinas.find(d => d.id === RF.s.discAt);
  if (t.dataset.just) { const d = t.dataset.just, c = rel.chuva[d] = rel.chuva[d] || { m: '', t: '', n: '', mm: '' }; c.just = t.value; RF.alterou(); }
  else if (t.dataset.fdesc) { const [tp, id, ix] = t.dataset.fdesc.split(':'); listaRef(rel, tp + ':' + id)[+ix].desc = t.value; RF.alterou(); }
  else if (t.id === 'jRed') { at().just_reducao = t.value; RF.alterou(); }
  else if (t.id === 'jSem') { at().just_sem_evidencia = t.value; RF.alterou(); }
  else if (t.id === 'visExc') { rel.visao_excecao = t.value; RF.alterou(); }
});
async function addFotosUI(files) {
  const rel = RF.s.rel; files = [...files]; if (!files.length) return; RF.subindo = true; const ref = RF.s.addRef, l = listaRef(rel, ref.endsWith(':') ? ref : ref);
  const r = await RF.addFotos(rel, files, (i, n) => setSalvo('Enviando foto ' + i + ' de ' + n + '…'));
  r.ok.forEach(m => l.push(ref.startsWith('a') ? { id: m.id } : { id: m.id, desc: '' })); RF.subindo = false;
  if (r.erros.length) RF.msg('Não aceitei ' + r.erros.length + ' arquivo(s): ' + r.erros.slice(0, 3).join(' · '), 'erro');
  if (r.ok.length) RF.msg(r.ok.length + ' foto(s) adicionada(s).'); RF.alterou(); render();
}
async function trocarFoto(file) {
  if (!file) return; const rel = RF.s.rel, [tp, id, ix] = RF.s.trocaRef.split(':'), l = listaRef(rel, tp + ':' + id), velho = l[+ix].id;
  const r = await RF.addFotos(rel, [file]); if (!r.ok.length) return RF.msg('Não foi possível trocar: ' + r.erros[0], 'erro'); l[+ix].id = r.ok[0].id; (rel.devolutiva || []).forEach(o => { if (o.foto_id === velho) o.foto_id = r.ok[0].id; }); await RF.apagarFotoSeLivre(rel, velho); RF.alterou(); render();
}
async function enviar(rel, semPerguntar) {
  const ult = rel.versoes[rel.versoes.length - 1]; const nv = 'R' + pad(rel.versoes.length);
  const c = semPerguntar ? true : await RF.confirmar('Enviar para análise', `<p>A versão <b>${nv}</b> de ${esc(rel.obra_nome)} (${nomeComp(rel.competencia)}) será enviada para a(s) área(s): <b>${esc(RF.cfg.areas.join(' e '))}</b>.</p><p>Enquanto estiver em análise, não será possível alterá-la.</p>`, 'Enviar');
  if (!c) return; const snap = RF.clone(rel); delete snap.versoes; delete snap.historico; snap.versao = nv; snap.enviado_em = iso(); snap.enviado_por = RF.quem(); snap.dados_fixos = RF.clone(dadosFixos(RF.obra(rel.obra_id)).itens);
  await RF.db.put('versao', rel.id + '#' + nv, snap);
  rel.versoes.push({ v: nv, enviado_em: snap.enviado_em, enviado_por: snap.enviado_por, aprovacoes: {}, decisoes: [], areas: RF.clone(RF.cfg.areas), motivo: rel.motivo_revisao || null });
  rel.status = 'em_analise'; rel.versao_atual = nv; rel.primeiro_envio = rel.primeiro_envio || snap.enviado_em; rel.revisao_de = null; rel.motivo_revisao = null; RF.hist(rel, 'Enviado para análise (' + nv + ')');
  try { await RF.salvar(rel); } catch (e) { return RF.msg('Não foi possível registrar o envio: ' + e.message, 'erro'); }
  RF.pendenteSalvar = false; RF.msg('Relatório ' + nv + ' enviado para análise.'); RF.s.passo = 8; render();
}
RF.enviar = enviar;

/* ---------- início ---------- */
RF.iniciar = async function () {
  const p = localStorage.getItem('rfPerfil'); if (p && $('#perfil')) $('#perfil').value = p;
  // 1) pasta da equipe (o relatório é gravado lá) · 2) login da Produção Conectada · 3) tela
  if (!RF._raizTeste && window.UCPastas) {
    const st = await UCPastas.bloco({ antes: $('#app'), esconder: [$('#app'), $('#abas')], chaves: ['bancoDeDados', 'comum'], usa: 'o Relatório Fotográfico de Obra (os relatórios e as fotos ficam gravados nela)' });
    if (st === 'semNavegador') { $('#app').style.display = ''; $('#app').innerHTML = '<div class="cartao"><h2 class="tit">Abra no Edge do computador</h2><p class="sub">Este navegador não consegue abrir a pasta da equipe, onde os relatórios e as fotos ficam gravados. Abra a Produção Conectada pelo Microsoft Edge (ou Chrome) do computador.</p></div>'; return; }
    if (st && st !== 'ok') return;
    $('#app').style.display = '';   // o bloco da pasta esconde a tela enquanto confere; liberada, a tela volta (as abas o render controla)
    document.querySelectorAll('.ucp-bloco.ucp-ok').forEach(e => { e.style.display = 'none'; });   // liberada: o aviso verde não precisa aparecer (pedido do Felipe, 09/12/2026)
  }
  if (!RF._raizTeste && window.UCAcesso) { await UCAcesso.exigir({ modulo: 'producao', sub: 'relatorio_fotografico' }); try { UCAcesso.mostrarUsuario(); } catch (e) {} }
  let c; try { c = await RF.conectar(); } catch (e) { c = e.message || String(e); }
  if (c !== 'ok') { $('#app').innerHTML = '<div class="cartao"><h2 class="tit">Não foi possível abrir a pasta dos relatórios</h2><p class="sub">Conecte a pasta da equipe na tela inicial da Produção Conectada e abra esta página novamente. (' + esc(String(c)) + ')</p></div>'; return; }
  await RF.carregarCfg(); if(window.UCDEMO && !RF.cfg.areas.length) RF.cfg.areas=['Qualidade','Planejamento e Controle']; RF.ajustarPerfis(); RF.s.aba = RF.casa(); await RF.carregarCadastro(); await render();
};
RF.iniciar().catch(e=>{ const a=$('#app'); if(a){a.style.display='';a.textContent='Não foi possível iniciar o relatório de demonstração: '+(e.message||e);} console.error(e); });
})();
