/* =====================================================================
   RELATÓRIO FOTOGRÁFICO DE OBRA — núcleo e assistente de 9 etapas (RF-01 a RF-08, RF-12)
   Cópia de teste (09/12/2026). Objeto: window.RF. Não renomear (rf-gestao.js depende dele).
   DEMO: rascunhos no navegador. Envios e decisões compartilhados por rf-github.js;
   fotos originais inteiras. Com ?teste=1 no endereço, tudo vai para a subpasta _teste.
   Obras, área, lotes, engenheiro e disciplinas vêm do cadastro único (Banco de dados\_Comum e Produção\Relatório Fotográfico).
   ===================================================================== */
(function(){
'use strict';
const RF = window.RF = { s: { aba: 'rel', passo: 1, discAt: null, selDias: new Set() }, fm: {}, cfg: null, obras: [], disc: [], demo: false };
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
// Texto de relatório: exibição em maiúsculas e gravação padronizada.
RF.maiusculo = v => String(v??'').toLocaleUpperCase('pt-BR');
RF.servicoPreenchido = f => !!String(f?.desc??'').trim();
RF.fotosSemServico = fs => (fs||[]).filter(f=>!RF.servicoPreenchido(f)).length;
RF.camposTexto = root => {
  $$('textarea[data-fdesc],input[data-evo-just],#visExc,#jRed,#jSem,[data-just],textarea[data-campo="texto"],textarea[data-campo="motivo"]',root).forEach(t=>{
    t.lang='pt-BR';t.spellcheck=true;t.setAttribute('autocorrect','on');t.setAttribute('autocapitalize','characters');t.classList.add('rf-texto-padrao');
  });
};
RF.confirmar = (titulo, html, ok, opc) => new Promise(res => {
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div><h3>${esc(titulo)}</h3><div>${html}</div><div class="bt"><button class="btn" data-x="0">${esc((opc && opc.nao) || 'Cancelar')}</button><button class="btn pri" data-x="1">${esc(ok || 'OK')}</button></div></div>`;
  document.body.appendChild(m);RF.camposTexto(m);
  const f = v => { const campos = {}; $$('[data-campo]', m).forEach(e => campos[e.dataset.campo] = e.type === 'checkbox' ? e.checked : e.classList.contains('rf-texto-padrao')?RF.maiusculo(e.value).trim():e.value); m.remove(); res(v ? campos : null); };
  m.onclick = e => { const b = e.target.closest('[data-x]'); if (b) { if (b.dataset.x === '1' && opc && opc.valida) { const m2 = {}; $$('[data-campo]', m).forEach(x => m2[x.dataset.campo] = x.value); const er = opc.valida(m2); if (er) { RF.msg(er, 'aviso'); return; } } f(b.dataset.x === '1'); } };
  const p = $('[data-campo]', m); if (p) p.focus();
});

/* ---------- banco: pasta da equipe › Banco de dados › Produção › Relatório Fotográfico de Obra ----------
   relatorios\<obra>_<AAAA-MM>.json        um relatório (rascunho/estado atual). Antes de gravar, confere se mudou (campo rev).
   versoes\<obra>_<AAAA-MM>_R00.json       o relatório como foi enviado (nunca muda)
   fotos\obra_<obra>\<AAAA-MM>\<id>.<ext>  foto original, como foi enviada · <id>.json = dados da foto e miniatura
   parametros.json                         áreas revisoras e dispensas (aba Ajustes)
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
// Catálogo fixo: IDs equivalentes mantidos para preservar dados e comparações anteriores.
const DISC_PADRAO = [
 [7,'Canteiro de obras'],[1,'Terraplenagem'],[2,'Drenagem profunda'],
 [4,'Abastecimento de água'],[3,'Esgotamento sanitário'],[8,'Drenagem superficial'],
 [5,'Pavimentação'],[9,'Obras complementares'],[10,'Áreas edificáveis'],
 [6,'Rede elétrica'],[11,'Arborização urbana'],[12,'Obra de lançamento']
];
const normalDisc = s => String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const aliasesDisc = {'drenagem':'drenagem profunda','rede de agua':'abastecimento de agua','rede de esgoto':'esgotamento sanitario'};
const nomeDisc = n => aliasesDisc[normalDisc(n)]||normalDisc(n);
const catalogoDisc = () => DISC_PADRAO.map(([id,disciplina],i)=>({id,disciplina,ativa:true,ordem:i+1,minimo_fotos:1}));
const novaDiscPadrao = d => ({id:'d'+d.id,nome:d.disciplina,extra:false,minimo:d.minimo_fotos,pct:null,sem_atividade:false,na:false,just_sem_evidencia:'',fotos:[]});
RF.migrarDisciplinas = r => {
 if(!r||r.catalogo_disciplinas===1||!['rascunho','a_corrigir'].includes(r.status))return r;
 const antigas=r.disciplinas||[],usadas=new Set(),idMap=new Map();
 r.disciplinas=catalogoDisc().map(d=>{
  const matches=antigas.filter(x=>!usadas.has(x)&&nomeDisc(x.nome)===normalDisc(d.disciplina));
  if(!matches.length)return novaDiscPadrao(d);
  const principal=matches.find(x=>normalDisc(x.nome)===normalDisc(d.disciplina))||matches[0];
  usadas.add(principal);idMap.set(principal.id,'d'+d.id);
  return {...novaDiscPadrao(d),...principal,id:'d'+d.id,nome:d.disciplina,extra:false};
 });
 const sobra=antigas.filter(x=>!usadas.has(x));
 if(sobra.length)r.disciplinas_arquivadas=[...(r.disciplinas_arquivadas||[]),...sobra];
 (r.devolutiva||[]).forEach(o=>{if(idMap.has(o.disc_id)){o.disc_id=idMap.get(o.disc_id);o.disc_nome=r.disciplinas.find(d=>d.id===o.disc_id)?.nome||o.disc_nome;}});
 r.catalogo_disciplinas=1;r.conferido=null;r.pdf=null;
 if(r.etapa>4)r.etapa=4;if(r.etapa_max>4)r.etapa_max=4;
 return r;
};
RF.migrarEtapas = r => {
 if(!r||r.fluxo_etapas===9)return r;
 const map=n=>+n>=5?Math.min(9,+n+1):+n||2;
 r.etapa=map(r.etapa);r.etapa_max=map(r.etapa_max);
 (r.devolutiva||[]).forEach(o=>{o.passo=+o.passo===4&&o.foto_id?5:map(o.passo);});
 r.fluxo_etapas=9;return r;
};
RF.db = {
  async get(l, k) {
    if (l === 'rel') return RF.migrarDisciplinas(RF.migrarEtapas(await lerJ(['relatorios'], k + '.json')));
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
    const r = await Promise.all(nomes.map(async n => { const x = await lerJ(['relatorios'], n).catch(() => null); if (x && x.id && n === x.id + '.json') return x; if (x && x.id) RF.copiasConflito.add(n); return null; })); return r.filter(Boolean).map(RF.migrarEtapas).map(RF.migrarDisciplinas);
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
const CFG0 = { prazo_dia: 13, areas: ['Qualidade'], dispensas: [], revisores: { 'Qualidade': [], 'Planejamento e Controle': [] }, gestores: [] };
RF.carregarCfg = async () => { const c = await RF.db.get('cfg', 'geral'); RF.cfg = Object.assign(clone(CFG0), c || {}, { prazo_dia: CFG0.prazo_dia }); RF.cfg.revisores = Object.assign(clone(CFG0.revisores), RF.cfg.revisores || {}); };
RF.gravarCfg = async () => { await RF.db.put('cfg', 'geral', RF.cfg); };
RF.prazoDe = comp => {
  // O índice de mês do Date começa em zero. Assim, 12 já passa para janeiro.
  const [ano, mes] = comp.split('-').map(Number);
  const d = new Date(ano, mes, CFG0.prazo_dia);
  if (d.getDay() === 6) d.setDate(d.getDate() + 2);
  else if (d.getDay() === 0) d.setDate(d.getDate() + 1);
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
};
RF.regraPrazo = 'O envio vence no dia 13 do mês seguinte. Se cair em sábado ou domingo, o prazo passa para a segunda-feira seguinte.';
RF.primeiraComp = '2026-11';
RF.competencias = () => {
  const meses = [];
  for (let c = compHoje(); c >= RF.primeiraComp; c = compAnt(c)) meses.push(c);
  return meses;
};
// A ausência de um arquivo também representa uma entrega pendente.
RF.calendario = relatorios => {
  const porId = new Map(relatorios.map(r => [r.obra_id + '_' + r.competencia, r]));
  const dispensas = new Set(RF.cfg.dispensas.map(d => d.obra_id + '_' + d.comp));
  const meses = RF.competencias();
  const situacao = (obraId, comp) => {
    const id = obraId + '_' + comp;
    return dispensas.has(id) ? 'dispensada' : porId.get(id)?.status || 'nao';
  };
  const pendente = (obraId, comp) => ['nao', 'rascunho', 'a_corrigir'].includes(situacao(obraId, comp));
  const sugerir = obras => meses.slice().reverse().find(c => obras.some(o => pendente(o.id, c))) || meses[0];
  function opcoesPendentes(obraId, escolha) {
    const abertas = meses.filter(c => pendente(obraId, c)).reverse();
    const comp = abertas.includes(escolha) ? escolha : abertas[0];
    const opcoes = abertas.map(c =>
      `<option value="${c}" ${c === comp ? 'selected' : ''}>${nomeComp(c)}</option>`
    ).join('');
    return { comp, opcoes };
  }
  return { meses, situacao, sugerir, opcoesPendentes };
};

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
  ].map(o=>({...o,f:{cidade:o.cidade,uf:o.uf,lotes:o.lotes,tipologia:'Loteamento aberto',area_total:o.lotes*500,area_util:o.lotes*280,extensao_viaria:o.lotes*11,engenheiro:'Engenheiro de demonstração',link_imagem:o.id===900001?new URL('assets/implantacao-demo-a.png',location.href).href:imagem}}));
  RF.disc = catalogoDisc();
};

RF.carregarCadastro = async () => {
  if(window.UCDEMO){ RF.cadastroDemo(); return; }
  const [ob, fi, di] = await Promise.all([lerJson('comum_obra.json', 'comum', '_Comum/'), lerJson('comum_obra_ficha.json', 'comum', '_Comum/'), lerJson('relfoto_disciplina.json', 'relatorioFotografico', 'Produção/Relatório Fotográfico/')]);
  if (ob && ob.length) {
    const mp = {}; (fi || []).forEach(r => { (mp[r.obra_id] = mp[r.obra_id] || {})[r.campo] = r.valor; });
    RF.obras = ob.filter(o => o.ativa !== false).map(o => ({ id: o.id, nome: o.nome, sigla: o.sigla, cidade: o.municipio, uf: o.uf, lotes: o.lotes, f: Object.assign({ cidade: o.municipio, uf: o.uf, lotes: o.lotes }, mp[o.id] || {}) })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  } else RF.obras = [];
  RF.disc = catalogoDisc();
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
RF.addFotos = async (rel, files, onProg, onDone) => {
  const ok = [], erros = []; let i = 0;
  for (const f of files) {
    i++; if (onProg) onProg(i, files.length);
    try {
      const im = await lerImagem(f), h = await hashDe(f);
      const m = { id: 'f_' + rel.obra_id + '_' + rel.competencia + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), ext: extDe(f.name, f.type), rel_id: rel.id, nome: f.name, tipo: f.type, tam: f.size, mod: f.lastModified, hash: h, thumb: im.thumb, w: im.w, h: im.h, em: iso() };
      RF.fm[m.id] = m; try { await RF.db.put('foto', m.id, f); await RF.db.put('fmeta', m.id, m); } catch (e) { delete RF.fm[m.id]; throw e; } ok.push(m);
    } catch (e) { erros.push(f.name + ': ' + (e.message || e)); } finally { if(onDone)onDone(i,files.length); }
  }
  return { ok, erros };
};
RF.carregarMeta = async rel => {
  const ids = RF.idsFotos(rel); await Promise.all(ids.filter(id => !RF.fm[id]).map(async id => { const m = await RF.db.get('fmeta', id); if (m) RF.fm[id] = m; }));
};
RF.idsFotos = rel => { const a = []; (rel.disciplinas || []).forEach(d => d.fotos.forEach(f => a.push(f.id))); (rel.visao || []).forEach(f => a.push(f.id)); (rel.avulsas || []).forEach(f => a.push(f.id)); return a; };
RF.fotosDoRelatorio = rel => { let n = 0; (rel.disciplinas || []).forEach(d => { n += d.fotos.length; }); return n + (rel.visao || []).length; };
RF.duplicadas = rel => { const mp = {}, dup = new Set(); [...new Set(RF.idsFotos(rel))].forEach(id => { const m = RF.fm[id]; if (!m) return; if (mp[m.hash]) { dup.add(id); dup.add(mp[m.hash]); } else mp[m.hash] = id; }); return dup; };
RF.aApagar = [];   // fotos tiradas do relatório: o arquivo só é apagado depois que o relatório salvar
RF.apagarFotoSeLivre = async (rel, id) => { if (rel.versoes && rel.versoes.length) return; RF.aApagar.push({ rel: rel.id, id }); };
async function limparFotos(rel) { const l = RF.aApagar.filter(x => x.rel === rel.id); RF.aApagar = RF.aApagar.filter(x => x.rel !== rel.id); const usadas = RF.idsFotos(rel); for (const x of l) { if (usadas.includes(x.id)) continue; try { await RF.db.del('foto', x.id); await RF.db.del('fmeta', x.id); delete RF.fm[x.id]; } catch (e) {} } }

// Os limites pertencem à disciplina desta obra e competência. Não dependem da aba ativa.
const limitesFisicos = new WeakMap();
const limiteDe = d => limitesFisicos.get(d) || {min:d.base_fisica?.pct ?? 0, max:100, anterior:d.base_fisica || null};
function evoAnt(d) { return limiteDe(d).anterior?.pct ?? null; }
function evoValor(v) { return v!=='' && v!=null && Number.isFinite(+v) && +v>=0 && +v<=100 ? +v : null; }
const pctTexto = v => fmtN(v, 4)+'%';
const mesCurto = c => c.slice(5)+'/'+c.slice(0,4);
function variacao(d) {
  const n=evoValor(d.pct), a=evoAnt(d);
  if (d.na || a==null || n==null) return '';
  const delta = Math.round((n-a)*1e6)/1e6;
  return delta===0 ? 'Sem avanço' : (delta>0?'+':'')+fmtN(delta,4)+' p.p.';
}
RF.variacaoFisica = variacao;

async function fontesFisicas(rel) {
  const fontes = [];
  for (const r of await RF.db.todos('rel')) {
    if (String(r.obra_id)!==String(rel.obra_id) || !r.competencia) continue;
    // Um rascunho de revisão não substitui o que já foi aprovado.
    const aprovada = r.aprovada?.v || r.aprovada_v;
    if (r.status==='aprovado') fontes.push(r);
    else if (aprovada) {
      const snap = await RF.db.get('versao', r.id+'#'+aprovada);
      if (!snap || snap.id!==r.id || !Array.isArray(snap.disciplinas))
        throw new Error('Não foi possível conferir a versão aprovada de '+nomeComp(r.competencia)+'. Atualize os relatórios.');
      fontes.push(snap);
    }
    if (r.status==='em_analise' && r.competencia!==rel.competencia) fontes.push(r);
  }
  return fontes.sort((a,b)=>b.competencia.localeCompare(a.competencia));
}
function calcularLimites(d, comp, fontes) {
  let anterior=null, min=0, max=100, posterior=null;
  for (const r of fontes) {
    const ds = r.disciplinas || [];
    const item = (r.catalogo_disciplinas===1 && ds.find(x=>x.id===d.id)) ||
      ds.find(x=>nomeDisc(x.nome)===nomeDisc(d.nome));
    if (!item || item.na) continue;
    const pct = evoValor(item.pct);
    if (pct==null) continue;
    if (r.competencia > comp) {
      if (pct <= max) { max=pct; posterior=r.competencia; }
    } else {
      min=Math.max(min,pct);
      if (r.competencia < comp && (!anterior || pct>anterior.pct))
        anterior={comp:r.competencia,pct};
    }
  }
  // Em uma consulta offline, preserve a referência já gravada no rascunho.
  const salva=d.base_fisica;
  if (salva && salva.comp<comp && evoValor(salva.pct)!=null && (!anterior || salva.pct>anterior.pct)) {
    anterior=salva;
    min=Math.max(min,salva.pct);
  }
  return {min,max,anterior,posterior};
}
function erroFisico(d, limite=limiteDe(d)) {
  const {min,max,posterior}=limite, v=evoValor(d.pct);
  if (d.na && min===0) return '';
  if (d.na || (min>0 && (v===null || v<min)))
    return d.nome+' já atingiu '+pctTexto(min)+'. Mantenha esse valor ou informe um avanço.';
  if (v===null) return d.nome+' precisa de um percentual entre 0 e 100%.';
  if (v>max) return d.nome+' tem '+pctTexto(max)+' em '+mesCurto(posterior)+'. Revise a sequência das entregas.';
  return '';
}
// Somente rascunhos editáveis recebem valores. Relatórios enviados são lidos sem alterações.
RF.prepararEvolucao = async (rel, preencher=false) => {
  const fontes=await fontesFisicas(rel);
  let mudou=false;
  for (const d of rel.disciplinas) {
    const limite=calcularLimites(d,rel.competencia,fontes);
    limitesFisicos.set(d,limite);
    if (!preencher || !['rascunho','a_corrigir'].includes(rel.status)) continue;
    const {anterior,min}=limite;
    if (anterior && (d.base_fisica?.comp!==anterior.comp || d.base_fisica?.pct!==anterior.pct)) {
      d.base_fisica=anterior;
      mudou=true;
    } else if (!anterior && d.base_fisica) { delete d.base_fisica; mudou=true; }
    if (min>0 && d.na) { d.na=false; mudou=true; }
    if (!d.na && (min>0 || anterior) && (d.pct==null || d.pct==='' || +d.pct<min)) {
      d.pct=min;
      mudou=true;
    }
  }
  return mudou;
};
RF.validarEvolucao = async rel => {
  const fontes=await fontesFisicas(rel);
  for (const item of catalogoDisc()) {
    if (rel.disciplinas.some(d=>d.id==='d'+item.id || nomeDisc(d.nome)===nomeDisc(item.disciplina))) continue;
    if (calcularLimites(novaDiscPadrao(item),rel.competencia,fontes).min>0)
      throw new Error('Falta a disciplina '+item.disciplina+' que já possui avanço registrado.');
  }
  for (const d of rel.disciplinas) {
    const erro=erroFisico(d,calcularLimites(d,rel.competencia,fontes));
    if (erro) throw new Error(erro+' Volte à evolução física.');
  }
};

/* ---------- relatório ---------- */
RF.novoRel = (obra, comp) => ({
  id: obra.id + '_' + comp, rascunho_uid: crypto.randomUUID(), obra_id: obra.id, obra_nome: obra.nome, competencia: comp, status: 'rascunho', etapa: 2, etapa_max: 2, fluxo_etapas:9, catalogo_disciplinas:1, rev: 0,
  versao_atual: null, versoes: [], chuva: {}, disciplinas: RF.disc.map(novaDiscPadrao),
  visao: [], visao_excecao: '', avulsas: [], avulsas_ok: false, sem_avulsas: false, conferido: null, pdf: null, devolutiva: [], historico: [{ quando: iso(), quem: RF.quem(), acao: 'Relatório iniciado' }],
  prazo_inicial: RF.prazoDe(comp), criado_em: iso(), alterado_em: iso(), alterado_por: RF.quem()
});
RF.carregarRel = async (obraId, comp) => {
  const r = await RF.db.get('rel', obraId + '_' + comp);
  if (r && !r.primeiro_envio && r.status === 'rascunho') r.prazo_inicial = RF.prazoDe(comp);
  return r;
};
RF.assin = rel => JSON.stringify([rel.chuva, rel.disciplinas, rel.visao, rel.visao_excecao, rel.avulsas, rel.avulsas_ok, rel.sem_avulsas]);
const travaRel = (id,fn) => navigator.locks ? navigator.locks.request('urba-demo-rf:'+id,fn) : fn();
const mesmaOrigem = (a,b) => a.rascunho_uid || b.rascunho_uid ? a.rascunho_uid === b.rascunho_uid : a.criado_em === b.criado_em;
RF.salvar = async (rel, forcar) => travaRel(rel.id,async()=>{
  const at = await RF.db.get('rel', rel.id);
  if((!at && rel.rev>0)||(at&&!mesmaOrigem(at,rel)))throw new Error('Este rascunho foi excluído ou substituído. Volte ao início e abra novamente.');
  if ((at?._git || '') !== (rel._git || '')) throw new Error('Existe uma atualização no GitHub. Abra a versão compartilhada antes de continuar.');
  if (at && !forcar && (at.rev || 0) !== (rel.rev || 0)) { const e = new Error('conflito'); e.conflito = true; throw e; }
  if (at && forcar) rel.rev = Math.max(rel.rev || 0, at.rev || 0);
  if (!at && rel.status==='rascunho') await RF.prepararEvolucao(rel,true);
  if (rel.status==='aprovado' || rel.status==='em_analise') await RF.validarEvolucao(rel);
  else if (['rascunho','a_corrigir'].includes(rel.status)) {
    if (rel.disciplinas.some(d=>!limitesFisicos.has(d))) await RF.prepararEvolucao(rel,true);
    for (const d of rel.disciplinas) {
      const {min,max}=limiteDe(d);
      if ((min>0 && (d.na || evoValor(d.pct)==null || +d.pct<min)) || (!d.na && +d.pct>max))
        throw new Error(erroFisico(d));
    }
  }
  const prox = {...rel, rev:(rel.rev || 0) + 1, alterado_em:iso(), alterado_por:RF.quem()};
  if (RF.git && RF.git.transicao(at, prox)) await RF.git.publicar(prox);
  else await RF.db.put('rel', prox.id, prox);
  Object.assign(rel, prox);
});
RF.somenteLeitura = rel => !rel || ['em_analise', 'aprovado'].includes(rel.status) || !['engenheiro', 'gestor'].includes(RF.perfil()) || !RF.podeEditar();
let tmrSalvar = null; RF.pendenteSalvar = false;
RF.agendar = () => {
  const rel = RF.s.rel; if (!rel || RF.somenteLeitura(rel)) return;
  RF.pendenteSalvar = true; setSalvo('Salvando…'); clearTimeout(tmrSalvar); if(!RF.subindo)tmrSalvar = setTimeout(() => RF.salvarAgora(), 500);
};
function setSalvo(t, err) { const e = $('#salvo'); if (e) { e.textContent = t; e.classList.toggle('err', !!err); } }
RF.salvarAgora = async (opcoes={}) => {
  clearTimeout(tmrSalvar); const rel = RF.s.rel; if (!rel || !RF.pendenteSalvar) return true;
  try { rel.etapa = RF.s.passo; rel.etapa_max = Math.max(rel.etapa_max || 2, RF.s.passo); await RF.salvar(rel); RF.pendenteSalvar = false; limparFotos(rel); const d = hoje(); setSalvo('✔ Rascunho salvo às ' + pad(d.getHours()) + ':' + pad(d.getMinutes())); return true; }
  catch (e) {
    if(e.conflito&&opcoes.semDialogo){setSalvo('⚠ Rascunho ainda não salvo: conflito de edição.',true);return false;}
    if (e.conflito) { const r = await RF.confirmar('Outra pessoa alterou este relatório', '<p>Este relatório foi alterado em outra aba ou por outra pessoa depois que você abriu. Se continuar, o que está na tela <b>substitui</b> o que foi salvo lá.</p>', 'Substituir pelo que está na tela', { nao: 'Recarregar o salvo' }); if (r) { try { await RF.salvar(rel, true); } catch (e2) { setSalvo('⚠ Não salvou: ' + (e2.message || e2), true); return false; } RF.pendenteSalvar = false; limparFotos(rel); setSalvo('✔ Rascunho salvo'); return true; } RF.pendenteSalvar = false; RF.aApagar = RF.aApagar.filter(x => x.rel !== rel.id); RF.s.rel = await RF.carregarRel(rel.obra_id, rel.competencia); if (RF.s.rel) await RF.carregarMeta(RF.s.rel); render(); return false; }
    setSalvo('⚠ Não salvou: ' + (e.message || e) + '. Não feche a página.', true); RF.msg('Não foi possível salvar o rascunho: ' + (e.message || e), 'erro'); return false;
  }
};
document.addEventListener('error', e => { const t = e.target; if (t && t.matches && t.matches('img[data-impl]')) { const a = document.createElement('a'); a.href = t.dataset.impl; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Abrir a implantação cadastrada'; t.replaceWith(a); } }, true);
window.addEventListener('beforeunload', e => { if (RF.pendenteSalvar || RF.subindo || RF.confirmando || RF.enviando || RF.git?.gravando) { e.preventDefault(); e.returnValue = ''; } });
RF.alterou = () => { const rel = RF.s.rel; if (!rel) return; atualizarChip(rel); if (rel.conferido && rel.conferido.sig !== RF.assin(rel)) { /* a conferência vira inválida sozinha: ver RF.conferidoValido */ } RF.agendar(); };
RF.conferidoValido = rel => !!(rel.conferido && rel.conferido.sig === RF.assin(rel));
RF.pdfValido = rel => !!(rel.pdf && rel.pdf.sig === RF.assin(rel));
RF.hist = (rel, acao, obs) => { rel.historico = rel.historico || []; rel.historico.push({ quando: iso(), quem: RF.quem(), acao, obs: obs || undefined }); };

/* ---------- pendências por etapa ---------- */
const PER = { b: 'Tempo bom', m: 'Chuva moderada', f: 'Chuva forte', r: 'Reflexo de chuva' };
RF.PER = PER;
RF.diaFuturo = (c, d) => { const x = new Date(+c.slice(0, 4), +c.slice(5) - 1, d); const h = hoje(); h.setHours(0, 0, 0, 0); return x > h; };
// Dias decorridos sem valor são considerados 0 mm. Valores inválidos não são convertidos em zero.
RF.mmVazio = c => !c||c.mm===null||c.mm===undefined||String(c.mm).trim()==='';
RF.mmInvalido = c => !RF.mmVazio(c)&&(!/^\d+(?:\.\d{0,2})?$/.test(String(c.mm).trim().replace(',','.'))||!Number.isFinite(Number(String(c.mm).replace(',','.'))));
RF.mmDia = c => RF.mmVazio(c)||RF.mmInvalido(c)?null:Number(String(c.mm).replace(',','.'));
RF.mmConsiderado = (rel,d) => {
  if(RF.diaFuturo(rel.competencia,d))return null;
  const c=rel.chuva[d];
  return RF.mmVazio(c)&&!rel.enviado_em&&!['em_analise','aprovado'].includes(rel.status)?0:RF.mmDia(c);
};
RF.completarChuva = rel => {
  if(RF.somenteLeitura(rel))return false;
  let mudou=false;
  for(let d=1;d<=diasMes(rel.competencia);d++){
    if(RF.diaFuturo(rel.competencia,d)||!RF.mmVazio(rel.chuva[d]))continue;
    rel.chuva[d]={...(rel.chuva[d]||{}),mm:0,zero_automatico:true};mudou=true;
  }
  if(mudou)RF.pendenteSalvar=true;
  return mudou;
};
RF.classeChuva = n => n===null?'vazio':n===0?'zero':n<=10?'leve':n<=25?'media':'alta';
RF.corChuva = n => ({vazio:'#e6e9e7',zero:'#e9e6d8',leve:'#c5e1f0',media:'#74b0d7',alta:'#2873ac'})[RF.classeChuva(n)];
RF.totalChuva = rel => {let t=0;for(let d=1;d<=diasMes(rel.competencia);d++){if(RF.diaFuturo(rel.competencia,d))continue;const n=RF.mmDia(rel.chuva[d]);if(n!==null)t+=n;}return Math.round(t*100)/100;};
RF.resumoChuva = rel => {let dias=0,medidos=0,chuva=0;for(let d=1;d<=diasMes(rel.competencia);d++){if(RF.diaFuturo(rel.competencia,d))continue;dias++;const n=RF.mmDia(rel.chuva[d]);if(n!==null){medidos++;if(n>0)chuva++;}}return {dias,medidos,chuva,faltam:dias-medidos,total:RF.totalChuva(rel)};};
RF.pend = rel => {
  const P={2:[],3:[],4:[],5:[],6:[],7:[]},nd=diasMes(rel.competencia),neg=[];
  for(let d=1;d<=nd;d++){
    if(!RF.diaFuturo(rel.competencia,d)&&RF.mmInvalido(rel.chuva[d]))neg.push(d);
  }
  if(neg.length)P[3].push('Corrija as leituras inválidas dos dias: '+neg.join(', ')+'.');
  rel.disciplinas.forEach(d => {
    const semServico=RF.fotosSemServico(d.fotos);if(semServico)P[5].push(`${d.nome}: informe o serviço de ${semServico} foto(s).`);
    const erro=erroFisico(d);
    if (erro) P[4].push(erro);
    else if (!d.na && d.sem_atividade && evoAnt(d)!=null && +d.pct>limiteDe(d).min)
      P[4].push(d.nome+' teve avanço. Selecione “Em atividade” ou mantenha o percentual anterior.');


  });
  if (!rel.visao.length && !(rel.visao_excecao || '').trim()) P[6].push('Inclua ao menos uma foto da visão geral ou justifique por que não há.');
  if(rel.visao.length>2)P[6].push('Mantenha no máximo duas fotos da visão geral. Remova as excedentes.');
  if (RF.subindo) {P[5].push('Há fotos ainda sendo enviadas. Aguarde o término.');P[6].push('Aguarde o término do envio das fotos.');}
  if(RF.subindo)P[7].push('Aguarde o término do armazenamento das fotos.');
  const f = dadosFixos(RF.obra(rel.obra_id)); f.faltam.forEach(x => P[2].push('Falta no cadastro da obra: ' + x + '.'));
  return P;
};
RF.bloqueia = (rel, k) => { if (k === 2) return []; if (k === 8) { const l = []; if (!RF.conferidoValido(rel)) l.push('Confirme a conferência do relatório (botão “Confirmo as informações”).'); if (RF.abertas(rel).length) l.push('Marque como corrigidos os pontos apontados pela análise.'); return l; } return RF.pend(rel)[k] || []; };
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
  const antesDeRecolher = RF.clone(rel);
  const v = rel.versoes[rel.versoes.length - 1]; if (v) v.recolhida_em = RF.iso();
  rel.status = 'rascunho'; rel.etapa = 8; rel.conferido = null; rel.pdf = null; RF.hist(rel, 'Recolhido da análise para edição (' + (rel.versao_atual || '') + ')');
  try { await RF.salvar(rel); } catch (e) { Object.assign(rel, antesDeRecolher); return RF.msg('Não foi possível recolher: ' + (e.message || e), 'erro'); }
  RF.msg('Relatório recolhido. Você já pode editar.'); await RF.abrirRel(rel.obra_id, rel.competencia, 8);
};
const PASSOS = ['Obra e competência', 'Dados do empreendimento', 'Chuvas do mês', 'Evolução física', 'Fotos por disciplina', 'Visão geral da obra', 'Fotos avulsas do mês', 'Conferir relatório', 'Envio para análise'];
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
  if (RF.s.aba !== 'rel' || RF.s.passo !== 1) RF.s.mesManual = null;
  if (RF.s.aba !== 'acomp') RF.s.fa = null;
  if (RF.s.aba !== 'consulta' && RF.s.origem !== 'consulta') RF.s.fc = null;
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
RF.abrirRel = async (obraId, comp, passo) => { if (RF.s.aba !== 'rel') RF.s.origem = RF.s.aba; RF.s.aba = 'rel'; RF.s.obraId = obraId; const [a, m] = comp.split('-'); RF.s.ano = +a; RF.s.mes = +m; RF.s.rel = await RF.carregarRel(obraId, comp); if (!RF.s.rel) return; await RF.carregarMeta(RF.s.rel); await carregarAnt(RF.s.rel); RF.s.passo = passo || RF.s.rel.etapa || 2; if (RF.s.passo < 2) RF.s.passo = 2; RF.s.discAt = null; RF.s.selDias = new Set(); if (RF.pendenteSalvar && !RF.somenteLeitura(RF.s.rel)) await RF.salvarAgora(); await render(); window.scrollTo(0, 0); };
async function carregarAnt(rel) {
  const a = await RF.db.get('rel', rel.obra_id + '_' + compAnt(rel.competencia));
  RF.s.ultimoDiaAnterior = a?.chuva?.[diasMes(compAnt(rel.competencia))] || null;
  const editavel=!RF.somenteLeitura(rel);
  if (await RF.prepararEvolucao(rel,editavel)) {
    RF.pendenteSalvar=true;
    RF.msg('Evolução física atualizada com os percentuais anteriores. Confira a etapa 4.');
  }
}

/* ---------- etapa 1: obra e competência (RF-01) ---------- */
async function passo1(A) {
  if(!RF.obras.length||!RF.disc.length){A.innerHTML='<div class="cartao"><h2 class="tit">Cadastro de obras ou disciplinas não encontrado</h2></div>';return;}
  let ult={};try{ult=JSON.parse(localStorage.getItem('rfUlt')||'{}')||{};}catch(e){}
  let calendario;
  try { calendario = RF.calendario(await RF.db.todos('rel')); }
  catch {
    A.innerHTML = '<div class="cartao" role="alert">Não foi possível carregar as pendências. Reabra a aba Relatório do mês para tentar novamente.</div>';
    return;
  }
  const { meses, opcoesPendentes } = calendario;
  if (!meses.length) {
    A.innerHTML = '<div class="cartao">Os relatórios começam em novembro de 2026.</div>';
    return;
  }
  const obra = RF.obra(RF.s.obraId) || RF.obra(ult.obra) || RF.obras[0];
  RF.s.obraId = obra.id;
  const obras = RF.obras.map(o => '<option value="'+o.id+'" '+(o.id==obra.id?'selected':'')+'>'+esc(o.nome)+'</option>').join('');
  function listarMeses(o) {
    const manual = RF.s.mesManual;
    const { opcoes } = opcoesPendentes(o.id, manual?.obraId == o.id ? manual.comp : null);
    return opcoes || '<option value="">Sem pendências</option>';
  }
  const periodos = listarMeses(obra);
  const atalhos=ARM.teste&&['engenheiro','gestor'].includes(RF.perfil())?'<details class="rf-clean-teste"><summary>Ferramentas de teste</summary><div>'+[4,5,6,7,8,9].map(n=>'<button class="btn peq" data-atalho="'+n+'">Etapa '+n+'</button>').join('')+'</div></details>':'';
  A.innerHTML='<div class="cartao rf-clean">'+trilhaEtapas(1,1,false)+'<div class="rf-clean-inner"><h2 class="tit">Obra e competência</h2>'+
    '<div class="rf-clean-fields"><label for="selObra">Obra<select id="selObra" '+(RF.obras.length===1?'disabled':'')+'>'+obras+'</select></label>'+
    '<label for="selMes">Mês e ano pendentes<select id="selMes">'+periodos+'</select></label></div>'+
    '<div id="estado1" class="rf-clean-status" role="status"></div><div id="acoes1" class="rf-clean-action"></div>'+atalhos+'</div></div>';
  $('#selObra').onchange = e => {
    RF.s.mesManual = null;
    $('#selMes').innerHTML = listarMeses(RF.obra(e.target.value));
    atualizar1();
  };
  $('#selMes').onchange = e => {
    RF.s.mesManual = { obraId: +$('#selObra').value, comp: e.target.value };
    atualizar1();
  };
  await atualizar1();
}

async function atualizar1() { try { return await atualizar1b(); } catch (e) { const el = $('#estado1'); if (el) el.innerHTML = '<b>⚠ Não foi possível ler o relatório desta obra e mês.</b><br>O arquivo pode estar sendo sincronizado pelo OneDrive ou ficou ilegível. Tente novamente em alguns minutos. (' + esc(e.message || e) + ')'; } }
async function atualizar1b() {
  const obraId = +$('#selObra').value, obra = RF.obra(obraId);
  const campo = $('#selMes'), comp = campo.value;
  const pedido = RF._inicioPedido = (RF._inicioPedido || 0) + 1;
  RF.s.obraId = obraId;
  campo.disabled = !comp;
  const testes = $('.rf-clean-teste');
  if (testes) testes.hidden = !comp;
  if (!comp) {
    RF.s.ano = RF.s.mes = RF.s.mesManual = null;
    localStorage.setItem('rfUlt', JSON.stringify({ obra: obraId }));
    $('#estado1').innerHTML = '<span class="ok">Não há relatórios pendentes de preenchimento nesta obra.</span>';
    $('#acoes1').innerHTML = '<button class="btn" data-aba="consulta">Consultar relatórios</button>';
    return;
  }
  const [ano, mes] = comp.split('-').map(Number);
  RF.s.ano = ano;
  RF.s.mes = mes;
  $('#acoes1').innerHTML='<button class="btn pri" disabled>Verificando…</button>';
  $('#estado1').textContent='';
  localStorage.setItem('rfUlt',JSON.stringify({obra:obraId,ano,mes}));
  const rel=await RF.carregarRel(obraId,comp),disp=RF.cfg.dispensas.find(d=>d.obra_id==obraId&&d.comp===comp);
  if(RF._inicioPedido!==pedido||!$('.rf-clean'))return;
  let msg = '', cls = '', acao = null, rot = '', sec = '';
  const perf = RF.perfil(), edita = (perf === 'engenheiro' || perf === 'gestor') && RF.podeEditar();
  if (comp > compHoje()) { msg = 'Esta competência ainda não começou. Escolha o mês atual ou um mês anterior.'; cls = 'erro'; }
  else if (disp) { msg = `Esta obra está <b>dispensada</b> do relatório de ${nomeComp(comp)}. Motivo: ${esc(disp.motivo)}.`; cls = 'aviso'; }
  else if (!rel) { msg = ''; if (edita) { rot = 'Iniciar relatório →'; acao = 'iniciar'; } else { msg = 'Você não preenche relatórios neste perfil.'; cls = 'aviso'; } }
  else {
    if(rel.status==='rascunho'){msg='Rascunho salvo · Etapa '+rel.etapa+' de 9';cls='aviso';rot=edita?'Continuar relatório →':'Consultar relatório →';acao='abrir';if(RF.podeExcluirRascunho(rel))sec='<button type="button" class="rf-excluir" id="btnExcluirInicio">Excluir rascunho</button>';}
    else if(rel.status==='a_corrigir'){msg='Devolvido para correção · '+RF.abertas(rel).length+' ponto(s)';cls='erro';rot=edita?'Corrigir relatório →':'Consultar relatório →';acao='abrir';}
    else {
      // A sincronização pode ter encerrado a pendência após a montagem da lista.
      RF.s.mesManual = null;
      return render();
    }
  }
  if (!disp && comp <= compHoje()) {
    const prazo = RF.prazoDe(comp), dia = iso().slice(0, 10);
    const aberto = !rel || rel.status === 'rascunho' || rel.status === 'a_corrigir';
    const primeiro = aberto && !rel?.primeiro_envio;
    const titulo = primeiro ? 'Envio pendente' : aberto ? 'Reenvio pendente' : '';
    const data = primeiro && dia > prazo ? 'Em atraso · Prazo encerrado em ' + fmtD(prazo)
      : primeiro && dia === prazo ? 'Vence hoje, ' + fmtD(prazo)
      : (primeiro ? 'Enviar até ' : 'Prazo do primeiro envio · ') + fmtD(prazo);
    const detalhe = msg ? '<span class="'+cls+'">'+msg+'</span>' : '';
    const destaque = primeiro && dia > prazo ? 'erro' : 'ok';
    msg = '<strong class="'+destaque+'">'+(titulo ? titulo+' · ' : '')+nomeComp(comp)+'</strong>'+
      (detalhe ? ' · '+detalhe : '')+'<br><span class="'+destaque+'">'+data+'</span>';
    cls = 'rf-prazo';
  }
  $('#estado1').innerHTML = msg ? `<span class="${cls}">${msg}</span>` : '';
  $('#acoes1').innerHTML = (acao ? `<button class="btn pri" id="btnAcao1" style="font-size:17px;padding:13px 34px">${rot}</button>` : '') + (sec ? (RF.podeExcluirRascunho(rel)?sec:'<details class="rf-clean-more"><summary>Outras ações</summary>'+sec+'</details>') : '');

  const go = async () => {
    if (acao === 'iniciar') { const nr = RF.novoRel(obra, comp); try { await RF.salvar(nr); } catch (e) { return RF.msg('Não foi possível criar o relatório: ' + (e.message || e), 'erro'); } nr.rev = 1; await RF.abrirRel(obraId, comp, 2); }
    else if (acao === 'abrir') await RF.abrirRel(obraId, comp, rel.status === 'rascunho' || rel.status === 'a_corrigir' ? rel.etapa : 8);
  };
  const b = $('#btnAcao1'); if (b) b.onclick = async()=>{b.disabled=true;try{await go();}finally{if(b.isConnected)b.disabled=false;}};
  const ex=$('#btnExcluirInicio');if(ex)ex.onclick=()=>RF.excluirRascunho(rel);
}

RF.revisarAprovado = async rel => {
    if (rel.status !== 'aprovado' || !RF.podeEditar() || !['engenheiro','gestor'].includes(RF.perfil())) return;
    const c = await RF.confirmar('Revisar relatório aprovado', '<p>A versão aprovada continua disponível até a nova ser aprovada. Informe o motivo da revisão:</p><textarea data-campo="motivo" placeholder="Ex.: foto da pavimentação trocada por outra mais recente"></textarea>', 'Iniciar revisão', { valida: v => v.motivo.trim() ? '' : 'Escreva o motivo da revisão.' });
    if (!c) return; rel.status = 'rascunho'; rel.revisao_de = rel.versao_atual; rel.motivo_revisao = c.motivo.trim(); rel.aprovada = { v: rel.versao_atual, em: rel.aprovado_em }; rel.conferido = null; rel.pdf = null; rel.etapa = 2; RF.hist(rel, 'Revisão iniciada sobre ' + rel.versao_atual, c.motivo.trim());
    try { await RF.salvar(rel); } catch (e) { return RF.msg('Não salvou: ' + e.message, 'erro'); } await RF.abrirRel(rel.obra_id, rel.competencia, 2);
};


/* Exclusão apenas de rascunhos inéditos; versões enviadas nunca são apagadas. */
RF.podeExcluirRascunho = rel => !!rel && rel.status==='rascunho' && !(rel.versoes||[]).length && !rel.versao_atual && !rel.primeiro_envio && !rel.revisao_de && !rel.aprovada && !RF.somenteLeitura(rel);
RF.excluirRascunho = async rel => {
  if(!RF.podeExcluirRascunho(rel)||RF.excluindo||RF.subindo||RF.preparando)return;
  RF.excluindo=true;
  try {
    const ok=await RF.confirmar('Excluir rascunho?',
      '<p>O preenchimento de <b>'+esc(rel.obra_nome)+'</b> — '+esc(nomeComp(rel.competencia))+' será apagado. Você poderá iniciar um novo relatório do zero.</p><p>Esta ação não pode ser desfeita.</p>',
      'Excluir rascunho',{nao:'Cancelar'});
    if(!ok)return;
    if(RF.subindo||RF.preparando)return RF.msg('Aguarde a conclusão da operação atual.','aviso');
    clearTimeout(tmrSalvar);
    const atual=RF.s.rel&&RF.s.rel.id===rel.id?RF.s.rel:rel;
    let pendentes=0;
    await travaRel(rel.id,async()=>{
      const salvo=await RF.db.get('rel',rel.id);
      if(!salvo)throw new Error('O rascunho já não existe. Reabra a tela.');
      if(!RF.podeExcluirRascunho(salvo)||!mesmaOrigem(salvo,atual)||(salvo.rev||0)!==(atual.rev||0))throw new Error('O relatório mudou em outra aba ou já foi enviado. Reabra a tela antes de excluir.');
      // Não exclui versões históricas nem diretórios de outros relatórios.
      let vd;try{vd=await dirDe(['versoes']);}catch(e){if(!naoAchou(e))throw e;}
      if(vd){for await(const f of vd.values()){if(f.kind==='file'&&f.name.startsWith(rel.id+'_R'))throw new Error('Este relatório possui uma versão enviada e não pode ser excluído.');}}
      const ids=new Set([...RF.idsFotos(salvo),...RF.idsFotos(atual),...RF.aApagar.filter(x=>x.rel===rel.id).map(x=>x.id)]);
      await apagarArq(['relatorios'],rel.id+'.json');
      RF.pendenteSalvar=false;
      RF.aApagar=RF.aApagar.filter(x=>x.rel!==rel.id);
      // Fotos pertencentes ao rascunho excluído, sem tocar em outras competências.
      for(const id of ids){
        if(!String(id).startsWith('f_'+rel.obra_id+'_'+rel.competencia+'_'))continue;
        try{await RF.db.del('foto',id);await RF.db.del('fmeta',id);delete RF.fm[id];}catch(e){pendentes++;}
      }
    });
    RF.s.rel=null;RF.s.passo=1;RF.s.aba='rel';RF.s.origem=null;RF.s.discAt=null;RF.s.selDias=new Set();
    RF.s.obraId=rel.obra_id;[RF.s.ano,RF.s.mes]=rel.competencia.split('-').map(Number);
    RF.msg(pendentes?'Rascunho excluído. Algumas fotos de teste não puderam ser removidas.':'Rascunho excluído. Você pode iniciar novamente.',pendentes?'aviso':'');
    await render();
  }catch(e){RF.msg('Não foi possível excluir: '+(e.message||e),'erro');if(RF.pendenteSalvar&&RF.s.rel)RF.agendar();}
  finally{RF.excluindo=false;}
};

/* ---------- trilha das 8 etapas: uma casinha da Urba por etapa (identidade visual, 09/12/2026) ---------- */
const CASA = '<svg viewBox="0 0 46 46" aria-hidden="true"><path d="M19.6 3.2Q23 .6 26.4 3.2L42.6 17Q44.5 18.6 44.5 21.1L44.5 39.5Q44.5 44.5 39.5 44.5L6.5 44.5Q1.5 44.5 1.5 39.5L1.5 21.1Q1.5 18.6 3.4 17Z"/></svg>';
function trilhaEtapas(n, max, clica) {
  return `<ol class="etapas" aria-label="Etapas do relatório">${PASSOS.map((p, i) => { const k = i + 1, c = k === n ? 'at' : (k <= max ? 'ok' : '');
    return `<li class="${c}"><button type="button" ${clica && k<=max ? `data-nav data-ir="${k}"` : 'disabled'} aria-label="Etapa ${k} de ${PASSOS.length}, ${esc(p)}" title="Etapa ${k}: ${esc(p)}" ${k === n ? 'aria-current="step"' : ''}>${CASA}<b>${k}</b></button><span>${esc(p)}</span></li>`; }).join('')}</ol>
  <div class="etapa-kicker">Etapa ${n} de 9</div>`;
}

/* ---------- Navegação pelas etapas do relatório ---------- */
function controlesEdicao(rel,n) {
  const max = Math.max(n,rel.etapa_max || 2);
  return `${trilhaEtapas(n,max,true)}
  <div class="rf-contexto-edicao">
    ${RF.podeExcluirRascunho(rel) ? `<details class="rf-menu-etapas">
      <summary aria-label="Outras ações do rascunho" title="Outras ações">•••</summary>
      <div><button type="button" class="rf-excluir" id="btnExcluirEtapa">Excluir rascunho</button></div>
    </details>` : ''}
    <span class="rf-obra-edicao" title="${esc(rel.obra_nome)}">${esc(rel.obra_nome)}</span>
    <span>${mesCurto(rel.competencia)}</span>
    <span class="salvo" role="status" id="salvo"></span>
    <button type="button" class="btn peq" data-nav id="btnSair">Salvar e sair</button>
  </div>${bannerObs(rel,n)}`;
}
function cab(rel, n) {
  if (!RF.somenteLeitura(rel)) return controlesEdicao(rel,n);
  const ro = RF.somenteLeitura(rel);
  return `${trilhaEtapas(n, rel.etapa_max || 2, true)}
  ${ro ? `<div class="estado aviso">Você está só consultando: ${rel.status === 'em_analise' ? 'o relatório está em análise' : rel.status === 'aprovado' ? 'o relatório está aprovado' : 'seu perfil não preenche relatórios'}.${rel.status === 'em_analise' && ['engenheiro', 'gestor'].includes(RF.perfil()) && RF.podeEditar() ? ' <button class="btn peq" id="btnRecolher">Recolher da análise para editar</button>' : ''}</div>` : ''}${bannerObs(rel, n)}`;
}
function bannerObs(rel, n, disc, foto) {
  const ids = RF.idsFotos(rel), l = (rel.devolutiva || []).filter(o => !o.corrigido && +o.passo === n && (!o.foto_id || !ids.includes(o.foto_id))); if (!l.length || n === 1) return '';
  return `<div class="obsbox"><b>Pontos apontados pela análise</b><ul>${l.map(o => `<li>${o.disc_nome ? '<i>' + esc(o.disc_nome) + ':</i> ' : ''}${esc(o.texto)} <small>(${esc(o.area)}, ${fmtDH(o.em)})</small> <label style="white-space:nowrap"><input type="checkbox" data-corr="${o.id}"> corrigido</label></li>`).join('')}</ul></div>`;
}
function rodape(n, rel, extra) {
  if (!RF.somenteLeitura(rel)) return `<div class="rf-acoes-etapa">
    <button type="button" class="btn" data-nav data-ir="${n-1}">← Voltar</button>
    ${n<9?`<button type="button" class="btn pri" data-nav data-prox="${n+1}">Próximo →</button>`:''}
  </div>`;
  return `<div class="rodape"><button class="btn" data-nav data-ir="${n - 1}">← Voltar</button><span class="salvo" id="salvo"></span><span style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">${RF.podeExcluirRascunho(rel)?'<button type="button" class="rf-excluir" id="btnExcluirEtapa">Excluir rascunho</button>':''}<button class="btn lar" data-nav id="btnSair">💾 Salvar e sair</button>${n < 9 ? `<button class="btn pri" data-nav data-prox="${n + 1}">Próximo →</button>` : ''}</span></div>`;
}
function pendBox(rel, n) { const l = RF.bloqueia(rel, n); return l.length && n !== 2 ? `<div class="pend" id="pendBox"><b>Falta resolver para avançar:</b><ul>${l.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : (n === 2 && l.length ? `<div class="pend"><b>Atenção (não impede de seguir):</b><ul>${l.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''); }

async function passoN(A) {
  const rel = RF.s.rel, n = RF.s.passo; const fn = { 2:p2,3:p3,4:p4,5:pFotos,6:p5,7:p6,8:p7,9:p8 }[n];
  const edicao=!RF.somenteLeitura(rel);
  const mudou=edicao && $('.rf-edicao',A)?.dataset?.passo!==String(n);
  if (edicao && window.UCDEMO) {
    const faixa=$$('body > div').find(el=>el.textContent.startsWith('AMBIENTE DE DEMONSTRAÇÃO'));
    if (faixa) faixa.classList.add('rf-faixa-demo');
  }
  A.innerHTML = `<div class="cartao${edicao?' rf-edicao':''}" data-passo="${n}">${cab(rel, n)}<div id="passo">${fn(rel)}</div>${rodape(n, rel)}</div>`;
  if (mudou) window.scrollTo(0,0);
  RF.camposTexto(A);
  if (RF.somenteLeitura(rel)) $$('#passo input,#passo textarea,#passo select:not([data-ro]),#passo button:not([data-nav]):not([data-ro])').forEach(e => { e.disabled = true; });
  if (n === 3) refreshChuva(); if(n===4) atualizarEvo(); if (n === 9) RF.verificar8 && RF.verificar8(rel);
}

/* ---------- etapa 2: dados do empreendimento (RF-02) ---------- */
function p2(rel) {
  const o=RF.obra(rel.obra_id),d=dadosFixos(o),f=d.f||{};
  const imagem=f.link_imagem?'<img src="'+esc(f.link_imagem)+'" alt="Implantação do empreendimento" data-impl="'+esc(f.link_imagem)+'">':'<div class="rf-impl-vazio">Implantação não cadastrada</div>';
  const ampliar=f.link_imagem?'<a class="rf-impl-ampliar" href="'+esc(f.link_imagem)+'" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/></svg> Ampliar</a>':'';
  const logo=f.link_logo?'<img class="rf-impl-logo" src="'+esc(f.link_logo)+'" alt="Marca do empreendimento" onerror="this.hidden=true">':'';
  const links=[f.link_plano_obra?'<a href="'+esc(f.link_plano_obra)+'" target="_blank" rel="noopener">Plano de obra</a>':'',f.link_relatorio_foto?'<a href="'+esc(f.link_relatorio_foto)+'" target="_blank" rel="noopener">Pasta do relatório fotográfico</a>':''].filter(Boolean).join('');
  return '<h2 class="tit">Dados do empreendimento</h2><p class="sub">Informações do cadastro da obra. Confira e avance.</p>'+
    '<div class="rf-impl-layout"><section class="rf-impl-dados" aria-label="Dados cadastrados">'+
      '<div class="rf-impl-identidade"><div><small>Empreendimento</small><h3>'+esc(o?o.nome:rel.obra_nome)+'</h3></div>'+logo+'</div>'+
      '<dl class="rf-impl-ficha">'+d.itens.map(i=>'<div><dt>'+esc(i.k)+'</dt><dd class="'+(i.ob&&!i.v?'rf-impl-falta':'')+'">'+(i.v?esc(i.v):(i.ob?'Não cadastrado':'—'))+'</dd></div>').join('')+
      '<div><dt>Engenheiro responsável</dt><dd>'+esc(f.engenheiro||'—')+'</dd></div></dl>'+
      (links?'<div class="rf-impl-links">'+links+'</div>':'')+'</section>'+
    '<section class="rf-impl-planta" aria-label="Implantação"><div class="rf-impl-top"><div><h3>Implantação</h3><small>Já cadastrada · não precisa enviar novamente</small></div>'+ampliar+'</div>'+
    '<div class="rf-impl-img">'+imagem+'</div></section></div>'+
    pendBox(rel,2)+(d.faltam.length?'<p class="sub">Dados faltantes devem ser atualizados no cadastro da obra.</p>':'');
}

/* ---------- etapa 3: calendário de leitura diária (RF-03) ---------- */
// A condição de trabalho é declarada pela equipe. Milímetros nunca definem uma paralisação.
const condicoes = {
  praticavel: { nome:'Praticável', curto:'Praticável', sigla:'P', classe:'ok' },
  reflexo: { nome:'Impraticável por reflexo de chuva anterior', curto:'I · Reflexo', sigla:'R', classe:'er' },
  chuva: { nome:'Impraticável por chuva do dia', curto:'I · Chuva', sigla:'C', classe:'er' },
  outro: { nome:'Impraticável por outro motivo', curto:'I · Outro', sigla:'I', classe:'er' },
  folga: { nome:'Sem expediente previsto', curto:'Sem expediente', sigla:'S', classe:'cz' }
};
RF.condicaoDia = (rel, d) => {
  if (RF.diaFuturo(rel.competencia, d)) return null;
  const valor = rel.chuva[d]?.condicao;
  return Object.hasOwn(condicoes, valor) ? condicoes[valor] : null;
};
RF.resumoCampo = rel => {
  const grupos = { praticavel:[], reflexo:[], chuva:[], outro:[], folga:[] };
  let dias = 0, informados = 0;
  for (let d = 1; d <= diasMes(rel.competencia); d++) {
    if (RF.diaFuturo(rel.competencia, d)) continue;
    dias++;
    if (!RF.condicaoDia(rel,d)) continue;
    grupos[rel.chuva[d].condicao].push(d);
    informados++;
  }
  return { grupos, informados, semRegistro:dias-informados, praticaveis:grupos.praticavel.length,
    impraticaveis:grupos.reflexo.length+grupos.chuva.length+grupos.outro.length,
    reflexos:grupos.reflexo.length, folgas:grupos.folga.length };
};
RF.detalhesCampo = rel => {
  const s = RF.resumoCampo(rel);
  if (!s.informados) return '';
  const linhas = Object.entries(s.grupos).filter(([,dias]) => dias.length)
    .map(([k,dias]) => `<div><b>${condicoes[k].nome}</b> · ${dias.map(pad).join(', ')}</div>`).join('');
  return `<details class="rf-campo-resumo"><summary>Condições de trabalho · ${s.praticaveis} praticáveis · ${s.impraticaveis} impraticáveis · ${s.reflexos} por reflexo de chuva</summary>${linhas}</details>`;
};
function diaAnterior(rel,d) {
  return d > 1 ? rel.chuva[d-1] : RF.s.ultimoDiaAnterior;
}
function avaliarReflexo(rel,d) {
  const anterior = diaAnterior(rel,d);
  return !RF.condicaoDia(rel,d) && !RF.mmInvalido(rel.chuva[d]) && !RF.mmDia(rel.chuva[d]) &&
    (RF.mmDia(anterior) > 0 || anterior?.condicao === 'reflexo');
}
function atualizarCondicao(botao,rel,d) {
  const estado = RF.condicaoDia(rel,d);
  const sugestao = !estado && !botao.disabled && avaliarReflexo(rel,d);
  const texto = estado?.curto || (sugestao ? 'Reflexo?' : botao.disabled ? '—' : 'Condição');
  const nome = estado?.nome || (sugestao ? 'Avaliar reflexo de chuva anterior' : 'Condição não informada');
  botao.className = 'rf-campo-dia '+(estado?.classe || (sugestao ? 'sugestao' : ''));
  botao.title = nome;
  botao.setAttribute('aria-label','Dia '+d+' · '+nome);
  botao.innerHTML = '<span>'+texto+'</span><b>'+(estado?.sigla || (sugestao ? 'R?' : botao.disabled ? '—' : '+'))+'</b>';
}
function marcarCondicao(rel,d,valor) {
  if (rel !== RF.s.rel || RF.s.passo !== 3 || RF.somenteLeitura(rel) || RF.diaFuturo(rel.competencia,d)) return;
  if (!Number.isInteger(d) || d < 1 || d > diasMes(rel.competencia) || (valor && !Object.hasOwn(condicoes,valor))) return;
  const c = {...rel.chuva[d]};
  if ((c.condicao || '') === valor) return;
  if (valor) c.condicao = valor;
  else delete c.condicao;
  if (Object.keys(c).length) rel.chuva[d] = c;
  else delete rel.chuva[d];
  RF.alterou();
  refreshChuva();
}
function escolherCondicao(rel,d) {
  if (RF.somenteLeitura(rel) || RF.diaFuturo(rel.competencia,d)) return;
  const dialogo = document.createElement('dialog');
  dialogo.className = 'rf-campo-dialogo';
  dialogo.setAttribute('aria-labelledby','rfTituloCampo');
  const anterior = diaAnterior(rel,d), mmAnt = RF.mmDia(anterior);
  const atual = RF.mmConsiderado(rel,d), data = fmtD(rel.competencia+'-'+pad(d));
  const contexto = mmAnt > 0 ? 'No dia anterior choveu '+fmtN(mmAnt,2)+' mm.'
    : anterior?.condicao === 'reflexo' ? 'O dia anterior foi impraticável por reflexo de chuva.' : '';
  const escolha = rel.chuva[d]?.condicao;
  const botoes = Object.entries(condicoes).map(([chave,c]) =>
    `<button type="button" data-condicao="${chave}" aria-pressed="${escolha===chave}"><b class="sel ${c.classe}">${c.sigla}</b>${c.nome}</button>`
  ).join('');
  dialogo.innerHTML = `<h3 id="rfTituloCampo">Condição de trabalho</h3>
    <p>${data} · ${atual === null ? 'Revise a leitura' : fmtN(atual,2)+' mm'}</p>
    ${contexto ? `<p class="rf-contexto">${contexto} A chuva anterior afetou o trabalho neste dia?</p>` : ''}
    <div class="rf-campo-opcoes">${botoes}</div>
    <div class="rf-campo-fim">${escolha ? '<button class="btn peq" data-condicao="">Limpar condição</button>' : ''}
      <button type="button" class="btn peq" data-cancelar>Cancelar</button></div>`;
  dialogo.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    dialogo.close();
    if (b.hasAttribute('data-condicao')) marcarCondicao(rel,d,b.dataset.condicao);
  };
  dialogo.onclose = () => dialogo.remove();
  document.body.appendChild(dialogo);
  dialogo.showModal();
}

function p3(rel){
  const nd=diasMes(rel.competencia),a=+rel.competencia.slice(0,4),m=+rel.competencia.slice(5),offset=new Date(a,m-1,1).getDay();
  const ro=RF.somenteLeitura(rel),v=RF.resumoChuva(rel);
  let cells='<div class="rf-chuva-semana">Dom</div><div class="rf-chuva-semana">Seg</div><div class="rf-chuva-semana">Ter</div><div class="rf-chuva-semana">Qua</div><div class="rf-chuva-semana">Qui</div><div class="rf-chuva-semana">Sex</div><div class="rf-chuva-semana">Sáb</div>';
  for(let i=0;i<offset;i++)cells+='<div class="rf-chuva-fora" aria-hidden="true"></div>';
  for(let d=1;d<=nd;d++){
    const fut=RF.diaFuturo(rel.competencia,d),n=RF.mmDia(rel.chuva[d]),cls=fut?'futuro':RF.classeChuva(n);
    cells+='<div class="rf-chuva-dia '+cls+'" data-dia-chuva="'+d+'"><label for="chuvaDia'+d+'">'+String(d).padStart(2,'0')+'</label><div class="rf-chuva-leitura"><input id="chuvaDia'+d+'" data-mm="'+d+'" type="text" inputmode="decimal" autocomplete="off" aria-label="Dia '+d+', leitura em milímetros" placeholder="'+(fut?'':ro?'—':'Digite')+'" value="'+(n===null?(RF.mmInvalido(rel.chuva[d])?esc(rel.chuva[d].mm):''):esc(String(n).replace('.',',')))+'" aria-invalid="'+RF.mmInvalido(rel.chuva[d])+'" '+(fut||ro?'disabled':'')+'><span>mm</span></div>'+
      (fut?'':'<button type="button" class="rf-campo-dia" data-campo-dia="'+d+'" '+(ro?'disabled':'aria-haspopup="dialog"')+'></button>')+'</div>';
  }
  for(let i=0;i<(7-(offset+nd)%7)%7;i++)cells+='<div class="rf-chuva-fora" aria-hidden="true"></div>';
  return '<div class="rf-chuva-cab"><div><h2 class="tit">Chuvas do mês</h2><p class="sub">'+(ro?'Consulte as leituras e as condições registradas pela equipe.':'Informe a chuva em mm. Em branco vale 0 mm. Use o botão abaixo de cada leitura para indicar se foi possível trabalhar.')+'</p></div><div class="rf-chuva-total"><small>Acumulado do mês</small><strong id="totalMm">'+fmtN(v.total,2)+' mm</strong></div></div>'+

    '<div class="rf-campo-dados" id="resumoCampo" role="status"></div>'+
    '<div class="rf-campo-legenda">+ Informar · P Praticável · R Reflexo · C Chuva do dia · I Outro impedimento · S Sem expediente</div>'+
    '<div class="rf-chuva-grid">'+cells+'</div><div class="rf-chuva-rod"><span class="rf-chuva-chave"><i class="rf-leg-zero"></i>0 mm</span><span class="rf-chuva-chave"><i class="rf-leg-chuva"></i>Com chuva</span><span class="rf-chuva-chave"><i class="rf-leg-vazio"></i>Em branco = 0 mm</span><span id="chuvaDias" class="rf-chuva-contagem">'+v.chuva+' dia(s) com chuva</span></div>'+
    '<section class="rf-chuva-grafico"><div class="rf-chuva-grafico-tit">Distribuição diária (mm)</div><div id="mapaChuva"></div></section>';
}
RF.svgMapa = rel => {
  const nd=diasMes(rel.competencia),vals=Array.from({length:nd},(_,i)=>RF.mmConsiderado(rel,i+1));
  const max=Math.max(10,...vals.map(v=>v||0)),W=960,H=104,bw=(W-30)/nd;let bars='';
  for(let i=0;i<nd;i++){const v=vals[i],x=20+i*bw,h=v===null?0:Math.max(v===0?2:3,Math.round(v/max*(H-35)));bars+='<rect x="'+(x+2)+'" y="'+(H-18-h)+'" width="'+(bw-4)+'" height="'+h+'" rx="2" fill="'+RF.corChuva(v)+'"/><text x="'+(x+bw/2)+'" y="'+(H-4)+'" font-size="9" text-anchor="middle" fill="#66756c">'+(i+1)+'</text>'+(v>0?'<text x="'+(x+bw/2)+'" y="'+(H-21-h)+'" font-size="8" text-anchor="middle" fill="#195042">'+fmtN(v,2)+'</text>':'');}
  return '<svg viewBox="0 0 '+W+' '+H+'" style="width:100%;height:auto" role="img" aria-label="Gráfico de leituras diárias em milímetros"><path d="M20 '+(H-18)+' H950" stroke="#dce4de"/>'+bars+'</svg>';
};
function refreshChuva(){
  const rel=RF.s.rel;if(!rel)return;const v=RF.resumoChuva(rel);
  if($('#totalMm'))$('#totalMm').textContent=fmtN(v.total,2)+' mm';
  if($('#chuvaProgresso'))$('#chuvaProgresso').textContent=v.medidos+' de '+v.dias+' dias preenchidos';
  if($('#chuvaDias'))$('#chuvaDias').textContent=v.chuva+' dia(s) com chuva';
  if($('#mapaChuva'))$('#mapaChuva').innerHTML=RF.svgMapa(rel);
  $$('[data-dia-chuva]').forEach(el=>{const d=+el.dataset.diaChuva;if(RF.diaFuturo(rel.competencia,d))return;el.className='rf-chuva-dia '+RF.classeChuva(RF.mmDia(rel.chuva[d]));});
  const s = RF.resumoCampo(rel);
  if ($('#resumoCampo')) $('#resumoCampo').innerHTML = s.informados || !RF.somenteLeitura(rel)
    ? `<span>Praticáveis <b>${s.praticaveis}</b></span><span>Impraticáveis <b>${s.impraticaveis}</b> (${s.reflexos} por reflexo de chuva)</span><span>Sem expediente <b>${s.folgas}</b></span><span>Sem classificação <b>${s.semRegistro}</b></span>`
    : 'Condições de trabalho não informadas neste relatório.';
  $$('[data-campo-dia]').forEach(b => atualizarCondicao(b,rel,+b.dataset.campoDia));
  limpaPend(3);
}
function lerChuvaInput(t){
  const rel=RF.s.rel,d=+t.dataset.mm;if(!rel||RF.diaFuturo(rel.competencia,d)||RF.somenteLeitura(rel))return;
  const raw=t.value.trim().replace(',','.'),valid=raw!==''&&/^\d+(?:\.\d{0,2})?$/.test(raw)&&Number.isFinite(+raw)&&+raw>=0;
  t.setAttribute('aria-invalid',String(raw!==''&&!valid));
  const c=rel.chuva[d]||{};const n=valid?+raw:(raw===''?'':raw);
  if(c.mm!==n||c.zero_automatico){rel.chuva[d]={...c,mm:n,zero_automatico:false};RF.alterou();}
  refreshChuva();
}
document.addEventListener('keydown',e=>{
  const t=e.target;if(!t.matches||!t.matches('.rf-chuva-leitura input[data-mm]')||t.disabled)return;
  if(e.key==='Enter'){e.preventDefault();if(t.getAttribute('aria-invalid')==='true'){RF.msg('Informe um valor válido em mm.','aviso');return;}const inputs=$$('.rf-chuva-leitura input[data-mm]:not(:disabled)'),i=inputs.indexOf(t);if(inputs[i+1]){inputs[i+1].focus();inputs[i+1].select();}else t.blur();}
});
function limpaPend(n) { const pb = $('#pendBox'); if (pb && !RF.bloqueia(RF.s.rel, n).length) pb.remove(); }

/* ---------- etapa 4: evolução e fotos por disciplina (RF-04) ---------- */
function stDisc(rel, d) {
  if (d.na) return ['Não se aplica', 'na'];
  const base = { ...rel, disciplinas: [d] }, l = RF.pend(base)[4]; return l.length ? ['Pendente', 'pd'] : [d.sem_atividade ? 'Sem atividade' : 'Completa', 'ok'];
}
RF.stDisc = stDisc;
function atualizarChip(rel) { const d = rel.disciplinas.find(x => x.id === RF.s.discAt), b = d && document.querySelector('.lista-disc [data-disc="' + d.id + '"] .st'); if (!b) return; const s = stDisc(rel, d); b.textContent = s[0]; b.className = 'st ' + s[1]; }
function cartaoFoto(rel, lista, i, f, comDesc, dup) {
  const m = RF.fm[f.id] || {}, obs = (rel.devolutiva || []).filter(o => !o.corrigido && o.foto_id === f.id);
  return `<div class="foto ${dup.has(f.id) ? 'dup' : ''}"><img src="${esc(m.thumb || '')}" alt="${esc(m.nome)}"><button class="x" data-rmf="${lista}:${i}" title="Excluir esta foto">✕</button>
  <div class="ac"><button data-mvf="${lista}:${i}:-1" title="Mover para antes">◀</button><button data-mvf="${lista}:${i}:1" title="Mover para depois">▶</button><button data-trocar="${lista}:${i}">Trocar</button></div>
  ${comDesc ? `<label class="cp" for="rfserv-${esc(lista)}-${i}" style="margin:2px 0 0">Serviço <i>*</i></label><textarea id="rfserv-${esc(lista)}-${i}" rows="2" data-fdesc="${lista}:${i}" required aria-required="true" lang="pt-BR" spellcheck="true" placeholder="Ex.: BOCA DE LOBO">${esc(f.desc || '')}</textarea>` : ''}
  ${dup.has(f.id) ? '<div class="av">⚠ Foto repetida neste relatório (arquivo idêntico).</div>' : ''}
  ${obs.map(o => `<div class="obs-rev"><b>${esc(o.area)}:</b> ${esc(o.texto)} <label><input type="checkbox" data-corr="${o.id}"> corrigido</label></div>`).join('')}</div>`;
}
function listaRef(rel, ref) { const i = ref.indexOf(':'), t = ref.slice(0, i), id = ref.slice(i + 1); if (t === 'd') return rel.disciplinas.find(d => d.id === id).fotos; if (t === 'v') return rel.visao; return rel.avulsas; }
function evoBar(d) {
  const n=evoValor(d.pct), ant=evoAnt(d), ganho=variacao(d);
  if (d.na) return '<span class="rf-evo-valor">Não se aplica</span>';
  const base=Math.min(n??0, ant??0);
  const cor=ant==null ? '#29765c' : '#e89a32';
  return `<div class="rf-evo-bar" role="progressbar" aria-label="${esc(d.nome)}" aria-valuemin="0" aria-valuemax="100" ${n==null?'':'aria-valuenow="'+n+'"'}>
    <i style="width:${n??0}%;background:${cor}"></i><i class="rf-evo-base" style="width:${base}%"></i></div>
    <span class="rf-evo-delta">${ant===100?'Concluída':ganho || (n==null?'—':pctTexto(n))}</span>`;
}
function p4(rel) {
  const linhas=rel.disciplinas.map(d=>{
    const {min,max,anterior}=limiteDe(d), id=esc(d.id);
    const origem=anterior ? mesCurto(anterior.comp)+' · '+pctTexto(anterior.pct) : 'Sem medição anterior';
    return `<div class="rf-evo-row" data-evo-row="${id}">
      <div class="rf-evo-nome"><b>${esc(d.nome)}</b><small>${origem}</small></div>
      <div class="rf-evo-in"><input type="number" min="${min}" max="${max}" step="any" inputmode="decimal" placeholder="Digite" data-evo-pct="${id}" aria-label="Acumulado de ${esc(d.nome)}" aria-describedby="limite-${id}" value="${esc(d.pct??'')}" ${d.na||min===100?'disabled':''}><span>%</span></div>
      <div class="rf-evo-vis">${evoBar(d)}</div>
      <select data-evo-sit="${id}" aria-label="Situação de ${esc(d.nome)}" ${min===100?'disabled':''}>
        <option value="normal" ${!d.na&&!d.sem_atividade?'selected':''}>Em atividade</option>
        <option value="sem" ${!d.na&&d.sem_atividade?'selected':''}>Sem atividade</option>
        <option value="na" ${d.na?'selected':''} ${min>0?'disabled':''}>Não se aplica</option>
      </select>
      <div class="rf-evo-alerta" role="status" id="limite-${id}" hidden></div>
    </div>`;
  }).join('');
  const comBase=rel.disciplinas.some(d=>evoAnt(d)!=null);
  return `<h2 class="tit">Evolução física da obra</h2><p class="sub">${comBase?'O acumulado anterior já está preenchido. Atualize apenas as disciplinas que avançaram.':'Informe o percentual acumulado de cada disciplina.'}</p>
    ${comBase?'<div class="rf-evo-leg"><span>Acumulado anterior</span><span>Avanço em pontos percentuais</span></div>':''}
    <div class="rf-evo-head"><span>Disciplina e referência</span><span>Acumulado</span><span>Progresso até 100%</span><span>Situação</span></div>
    <div id="rfEvoLinhas">${linhas}</div><div class="rf-evo-bottom"><span id="rfEvoResumo"></span></div>`;
}
function atualizarEvo(){
  const rel=RF.s.rel;if(!rel||RF.s.passo!==4)return;
  const ro=RF.somenteLeitura(rel);
  $$('[data-evo-row]').forEach(row=>{
    const d=rel.disciplinas.find(x=>x.id===row.dataset.evoRow);if(!d)return;
    const {min}=limiteDe(d), concluida=!d.na && evoValor(d.pct)===100;
    $('.rf-evo-vis',row).innerHTML=evoBar(d);
    row.classList.toggle('rf-evo-na',d.na);
    row.classList.toggle('rf-evo-concluida',concluida);
    const sit=$('[data-evo-sit]',row);
    sit.disabled=ro||min===100;
    sit.querySelector('option[value=normal]').textContent=concluida?'✓ Concluída':'Em atividade';
    sit.querySelector('option[value=sem]').textContent=concluida?'✓ Concluída · sem atividade':'Sem atividade';
    $('[data-evo-pct]',row).disabled=ro||d.na||min===100||(d.sem_atividade&&evoAnt(d)!=null);
  });
  const ds=rel.disciplinas.filter(d=>!d.na),done=ds.filter(d=>evoValor(d.pct)!==null).length;
  const r=$('#rfEvoResumo');
  if(r)r.textContent=done+' de '+ds.length+' disciplinas informadas · '+ds.filter(d=>evoAnt(d)!=null&&+d.pct>evoAnt(d)).length+' com avanço · '+ds.filter(d=>+d.pct===100).length+' concluídas';
}
function digitarEvolucao(t,finalizar) {
  const rel=RF.s.rel, d=rel.disciplinas.find(x=>x.id===t.dataset.evoPct);
  if (!d || t.disabled || RF.somenteLeitura(rel)) return;
  const {min,max,posterior}=limiteDe(d), v=evoValor(t.value);
  const aviso=$('.rf-evo-alerta',t.closest('[data-evo-row]'));
  const vazio=t.value==='' && !t.validity.badInput && min===0 && evoAnt(d)==null;
  // Permite digitar "7" antes de "75", sem gravar 7% sobre uma base de 60%.
  const invalido=!vazio && (v===null || v<min || v>max);
  t.setAttribute('aria-invalid',String(invalido&&!finalizar));
  aviso.hidden=!invalido;
  if (invalido) {
    const motivo=v!=null && v<min ? 'O acumulado mínimo é '+pctTexto(min)+'.'
      : v!=null && v>max && posterior ? 'O relatório de '+mesCurto(posterior)+' registra '+pctTexto(max)+'.'
      : 'Informe um valor entre '+pctTexto(min)+' e '+pctTexto(max)+'.';
    aviso.textContent=motivo;
    if (finalizar) {
      t.value=d.pct??'';
      aviso.textContent+=d.pct!=null?' Mantido o valor de '+pctTexto(d.pct)+'.':'';
    }
    return;
  }
  if (d.pct!==v) {d.pct=v;RF.alterou();atualizarEvo();limpaPend(4);}
}
function fotoStatus(d){return !d.fotos.length?'Sem registro':RF.fotosSemServico(d.fotos)?'Pendente':'Completa';}
function fotoPendente(d){return RF.fotosSemServico(d.fotos)>0;}
function pFotos(rel){
  const ds=rel.disciplinas,at=ds.find(d=>d.id===RF.s.discAt),ro=RF.somenteLeitura(rel),dup=RF.duplicadas(rel);
  const registradas=ds.filter(d=>d.fotos.length),done=registradas.filter(d=>fotoStatus(d)==='Completa').length;
  const pendentes=registradas.length-done;
  const icons={
    ok:'<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8"/><path d="m6.5 10 2.2 2.3 4.8-4.8"/></svg>',
    pend:'<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.5" stroke-dasharray="3 2"/></svg>',
    parcial:'<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.5"/><path d="M10 5.5v5l3 2"/></svg>',
    disp:'<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.5"/><path d="M6.5 10h7"/></svg>'
  };
  const lista=ds.map(d=>{
    const st=fotoStatus(d),tipo=st==='Completa'?'ok':st==='Sem registro'?'disp':'parcial';
    const sel=at&&d.id===at.id;
    return '<button type="button" class="rf-fotos-item '+tipo+(sel?' at':'')+'" data-disc="'+esc(d.id)+'" data-ro aria-pressed="'+!!sel+'" aria-label="'+esc(d.nome+', '+d.fotos.length+' foto(s), '+st)+'" title="'+esc(st)+'"><span class="rf-fotos-item-icon">'+icons[tipo]+'</span><span class="rf-fotos-item-nome">'+esc(d.nome)+'</span><span class="rf-fotos-item-qtd">'+d.fotos.length+'</span></button>';
  }).join('');
  let body='<div class="rf-fotos-start"><svg viewBox="0 0 48 48" width="48" height="48" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="8" y="12" width="32" height="26" rx="4"/><circle cx="19" cy="21" r="3"/><path d="m10 34 10-9 7 6 5-5 7 7"/></svg><h3>Selecione uma disciplina</h3><p>Escolha um item da lista para adicionar ou consultar suas fotos.</p></div>';
  if(at){
    const ref='d:'+at.id,st=fotoStatus(at),concluida=st==='Completa',fotos=at.fotos.length;
    const pos=ds.indexOf(at),proxima=ds.slice(pos+1).concat(ds.slice(0,pos)).find(fotoPendente);
    const status=concluida?'Completa':!fotos?'Sem registro neste mês':'Informe o serviço de '+RF.fotosSemServico(at.fotos)+' foto(s)';
    body='<div class="rf-fotos-painel-top"><div><h3>'+esc(at.nome)+'</h3><span>'+fotos+' '+(fotos===1?'foto adicionada':'fotos adicionadas')+'</span></div><span class="rf-fotos-estado '+(!fotos?'disp':concluida?'ok':'pend')+'">'+esc(status)+'</span></div>'+
    (!ro?'<div class="rf-foto-drop rf-fotos-drop" data-drop-fotos="'+esc(ref)+'"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4"/></svg><b>Arraste suas fotos para cá</b><span>ou escolha várias imagens do computador</span><button type="button" class="btn pri" data-add="'+esc(ref)+'">Selecionar fotos</button></div>':'')+
    (fotos?'<div class="rf-foto-galeria fotos">'+at.fotos.map((f,i)=>cartaoFoto(rel,ref,i,f,true,dup)).join('')+'</div>':'')+
    '<div class="rf-fotos-acoes">'+(!ro&&!fotoPendente(at)&&proxima?'<div class="rf-fotos-next"><button type="button" class="btn" data-disc="'+esc(proxima.id)+'">Próxima disciplina pendente <span aria-hidden="true">→</span></button></div>':'')+
    (!ro&&!proxima&&!fotoPendente(at)?'<div class="rf-fotos-info rf-fotos-ok">✓ Nenhuma foto com serviço pendente. Você pode avançar.</div>':'')+'</div>';
  }
  return '<h2 class="tit">Fotos por disciplina</h2><p class="sub">Adicione fotos somente das disciplinas que deseja registrar neste mês. Informe o serviço de cada foto.</p><div class="rf-fotos-workspace"><aside class="rf-fotos-nav" aria-label="Disciplinas"><div class="rf-fotos-nav-head"><b>Disciplinas</b><span>' +registradas.length+' com fotos</span></div><div class="rf-fotos-resumo" role="status">'+(pendentes?pendentes+' com serviço pendente':'Sem pendências de serviço')+'</div><div class="rf-fotos-nav-list">'+lista+'</div><div class="rf-fotos-nav-leg"><span class="rf-fotos-leg-ok">✓ Completa</span><span>◷ Serviço pendente</span><span>⊖ Sem registro</span></div></aside><section class="rf-fotos-painel" aria-label="Fotos da disciplina">'+body+'</section></div>';
}
// Atualiza o resumo da etapa sem destruir os campos enquanto o usuário digita.
function atualizarStatusFotos(rel){
  if(RF.s.passo!==5||!$('.rf-fotos-workspace'))return;
  const tmp=document.createElement('div');tmp.innerHTML=pFotos(rel);
  for(const sel of ['.rf-fotos-nav-head','.rf-fotos-resumo','.rf-fotos-nav-list','.rf-fotos-estado','.rf-fotos-acoes']){
    const atual=$(sel),novo=$(sel,tmp);if(atual&&novo)atual.replaceWith(novo);
  }
}
/* ---------- etapa 5: visão geral (RF-05) ---------- */
RF.legendaVisao = (f,i) => RF.maiusculo(String(f?.desc||'').trim()||(i===0?'VISÃO GERAL DA OBRA':'VISTA COMPLEMENTAR DA OBRA'));
// Data de inclusão da foto no relatório, independente da competência e do envio para análise.
RF.dataEnvioVisao = foto => {
  const em = RF.fm[foto.id]?.em;
  if (!em || !Number.isFinite(Date.parse(em))) return 'Data de envio indisponível';
  const [data,hora] = fmtDH(em).split(' ');
  return 'Enviada em '+data+' às '+hora;
};
RF.limiteVisao = (rel,q) => Math.max(0,Math.min(q,2-rel.visao.length));
function p5(rel) {
  const dup=RF.duplicadas(rel),ro=RF.somenteLeitura(rel),q=rel.visao.length;
  const cam='<svg viewBox="0 0 48 48" width="46" height="46" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M5 13h10m-5-5v10m23-5h10m-5-5v10M10 13l9 8m19-8-9 8M17 21h14v12H17zM21 33v5h6v-5"/><circle cx="24" cy="27" r="2"/><path d="M7 40l8-5m26 5-8-5"/></svg>';
  const slots=Array.from({length:Math.max(2,q)},(_,i)=>{
    const f=rel.visao[i],titulo=i===0?'Foto principal':i===1?'Foto complementar':'Foto excedente';
    if(f)return '<article class="rf-aerea-slot preenchida"><div class="rf-aerea-slot-top"><div><b>'+titulo+'</b><small>'+esc(RF.legendaVisao(f,i))+'</small></div><span class="rf-aerea-check">'+esc(RF.dataEnvioVisao(f))+'</span></div>'+cartaoFoto(rel,'v:',i,f,false,dup)+'</article>';
    return '<article class="rf-aerea-slot"><div class="rf-aerea-slot-top"><div><b>'+titulo+'</b><small>'+(i===0?'Panorama de toda a obra':'Outro ângulo da obra · opcional')+'</small></div><span class="rf-aerea-num">'+(i+1)+'/2</span></div><div class="rf-aerea-drop '+(ro?'readonly':'')+'" '+(!ro?'data-drop-fotos="v:"':'')+'>'+cam+'<strong>'+(ro?'Sem foto cadastrada':'Arraste uma foto aérea')+'</strong>'+(!ro?'<span>ou escolha no computador</span><button class="btn pri" type="button" data-add="v:">Selecionar '+(q===0&&i===0?'fotos':'foto')+'</button>':'')+'</div></article>';
  }).join('');
  const exc=!q?'<details class="rf-aerea-excecao" '+(rel.visao_excecao?'open':'')+'><summary>Não tenho fotos aéreas neste mês</summary><label class="cp" for="visExc">Motivo</label><textarea id="visExc" rows="2" placeholder="Ex.: DRONE INDISPONÍVEL NESTE MÊS">'+esc(rel.visao_excecao||'')+'</textarea></details>':'';
  return '<div class="rf-aerea-cab"><div><h2 class="tit">Visão geral da obra</h2><p class="sub">Mostre a obra de cima, com até duas fotos aéreas ou panorâmicas.</p></div><div class="rf-aerea-conta"><div><i class="'+(q>0?'ok':'')+'"></i><i class="'+(q>1?'ok':'')+'"></i></div><b>'+q+' de 2 fotos</b></div></div><div class="rf-aerea-grid">'+slots+'</div>'+exc+(q>2?'<div class="rf-aerea-limite">Mantenha apenas duas imagens. Remova as fotos excedentes para avançar.</div>':'');
}

/* ---------- etapa 6: fotos avulsas (RF-12) ---------- */
// A coleção mensal contém também as fotos já escolhidas para o relatório.
RF.chaveAcervo = id => {const h=(RF.fm[id]||{}).hash;return /^[a-f0-9]{64}$/i.test(h||'')?'sha:'+h.toLowerCase():'id:'+id;};
RF.idsPdf = rel => [...(rel.disciplinas||[]).flatMap(d=>d.fotos.map(f=>f.id)),...(rel.visao||[]).map(f=>f.id)];
RF.acervoUnico = rel => {const m=new Map();for(const id of RF.idsFotos(rel)){const k=RF.chaveAcervo(id);if(!m.has(k))m.set(k,id);}return [...m.values()];};
RF.resumoAcervo = rel => {
  const pdf=RF.idsPdf(rel),chavesPdf=new Set(pdf.map(RF.chaveAcervo)),av=rel.avulsas||[],chavesAv=new Set(av.map(f=>RF.chaveAcervo(f.id))),ids=RF.acervoUnico(rel);
  const bytes=ids.reduce((n,id)=>n+(Number((RF.fm[id]||{}).tam)||0),0);
  return {pdf:pdf.length,av:chavesAv.size,total:ids.length,extras:[...chavesAv].filter(k=>!chavesPdf.has(k)).length,bytes,chavesPdf};
};
function tamanhoAcervo(n){return n>=1073741824?fmtN(n/1073741824,1)+' GB':n>=1048576?fmtN(n/1048576,1)+' MB':n>=1024?fmtN(n/1024,0)+' KB':n+' B';}
function p6(rel) {
  const s=RF.resumoAcervo(rel),ro=RF.somenteLeitura(rel),av=rel.avulsas||[];
  const limite=RF.s.acervoRel===rel.id?(RF.s.acervoLimite||24):24;
  const cards=av.slice(0,limite).map((x,i)=>{
    const m=RF.fm[x.id]||{},pdf=s.chavesPdf.has(RF.chaveAcervo(x.id));
    return '<div class="rf-acervo-foto"><div class="rf-acervo-thumb">'+(m.thumb?'<img loading="lazy" src="'+esc(m.thumb)+'" alt="'+esc(m.nome||'Foto do mês')+'">':'<span>Prévia indisponível</span>')+(!ro?'<button type="button" data-rmf="a::'+i+'" title="Remover do envio de avulsas" aria-label="Remover foto '+(i+1)+'">×</button>':'')+(pdf?'<span class="rf-acervo-pdf">No PDF</span>':'')+'</div><div class="rf-acervo-nome" title="'+esc(m.nome||'Foto '+(i+1))+'">'+esc(m.nome||'Foto '+(i+1))+'</div></div>';
  }).join('');
  const ic='<svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8V5a2 2 0 0 1 2-2h5l3 3h6a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 17V9m-3 3 3-3 3 3"/></svg>';
  return '<h2 class="tit">Fotos avulsas do mês</h2><p class="sub">Envie todas as fotos que tirou ao longo do mês para preservar o histórico da obra. Somente as fotos selecionadas nas etapas anteriores entram no PDF.</p>'+
    '<div class="rf-acervo-resumo"><div class="rf-acervo-kpi principal"><small>Acervo mensal</small><strong>'+s.total+'</strong><span>fotos únicas armazenadas</span></div><div class="rf-acervo-kpi"><small>Selecionadas para o relatório</small><strong>'+s.pdf+'</strong><span>fotos no PDF</span></div><div class="rf-acervo-kpi"><small>Fotos avulsas enviadas</small><strong>'+s.av+'</strong><span>'+s.extras+' fora do PDF</span></div><div class="rf-acervo-kpi"><small>Volume do acervo</small><strong>'+tamanhoAcervo(s.bytes)+'</strong><span>arquivos originais</span></div></div>'+
    (!ro?'<div class="rf-foto-drop rf-acervo-drop" data-drop-fotos="a:">'+ic+'<b>Arraste todas as fotos do mês para cá</b><span>Selecione quantas imagens quiser. As fotos já armazenadas são reconhecidas automaticamente.</span><button class="btn pri" type="button" data-add="a:">Selecionar fotos</button><div id="rfAcervoEnvio" role="status"></div></div>':'')+
    '<div class="rf-acervo-note"><svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="10" cy="10" r="8"/><path d="M10 9v5m0-8v1"/></svg><span>As fotos do relatório já fazem parte do acervo. Você pode enviar a seleção completa do mês sem precisar separá-las.</span></div>'+
    (av.length?'<div class="rf-acervo-galeria-top"><b>Fotos enviadas nesta etapa</b><small>'+Math.min(limite,av.length)+' de '+av.length+'</small></div><div class="rf-acervo-galeria">'+cards+'</div>'+(limite<av.length?'<div class="rf-acervo-mais"><button type="button" class="btn" data-ro id="rfAcervoMais">Mostrar mais fotos</button></div>':''):'')+
    '<p class="rf-acervo-foot">As fotos avulsas não são acrescentadas ao PDF. Elas ficam disponíveis no acervo para consulta e exportação.</p>';
}

/* ---------- etapa 7: conferir (RF-06) ---------- */
function p7(rel){
  const P=RF.pend(rel),val=RF.conferidoValido(rel),ro=RF.somenteLeitura(rel),ks=[2,3,4,5,6,7],bloq=ks.slice(1).some(k=>P[k].length),abertas=RF.abertas(rel).length;
  const prontas=ks.filter(k=>!P[k].length).length,ac=RF.resumoAcervo(rel),ds=rel.disciplinas.filter(d=>!d.na),concluidas=ds.filter(d=>+d.pct===100).length;
  const etapas=ks.map(k=>{
    const n=P[k].length,estado=n?(k===2?'Atenção no cadastro':n+' pendência(s)'):'Em ordem';
    return '<button type="button" data-nav data-ir="'+k+'" class="rf-review-step '+(n?'pendente':'ok')+'" aria-label="'+esc(PASSOS[k-1]+': '+estado+'. '+(n?'Rever pendência':'Rever etapa'))+'"><span class="rf-review-step-ico" aria-hidden="true">'+(n?'!':'✓')+'</span><span class="rf-review-step-name"><b>'+esc(PASSOS[k-1])+'</b><small>'+estado+'</small></span><span class="rf-review-arrow" aria-hidden="true">›</span></button>';
  }).join('');
  const avisos=ks.filter(k=>P[k].length).map(k=>'<div><b>'+esc(PASSOS[k-1])+'</b><ul>'+P[k].map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul></div>').join('');
  const evo=ds.map(d=>{const v=d.pct==null||d.pct===''?null:+d.pct,n=Math.max(0,Math.min(100,Number.isFinite(v)?v:0));return '<div class="rf-review-evo-row"><span>'+esc(d.nome)+(variacao(d)?'<small style="display:block">'+variacao(d)+'</small>':'')+'</span><div class="rf-review-evo-bar"><i style="width:'+n+'%;background:'+(n===100?'#2c805f':'#F0A202')+'"></i></div><b>'+(v===null?'—':fmtN(v,1)+'%')+'</b><small>'+d.fotos.length+' foto(s)</small></div>';}).join('');
  const status=val?'Conferência registrada':ro?'Relatório em consulta':bloq||abertas?'Resolva as pendências para confirmar':rel.conferido?'Informações alteradas. Confirme novamente.':'Tudo pronto para confirmar';
  return '<h2 class="tit">Conferir relatório</h2><p class="sub">Revise o resumo antes de confirmar. Clique em uma etapa para rever os dados.</p>'+
    '<div class="rf-review-kpis"><div><small>Fotos no PDF</small><strong>'+RF.fotosDoRelatorio(rel)+'</strong></div><div><small>Acervo mensal</small><strong>'+ac.total+' <em>fotos</em></strong></div><div><small>Chuva acumulada</small><strong>'+fmtN(RF.totalChuva(rel),2)+' <em>mm</em></strong></div></div>'+
    RF.detalhesCampo(rel)+
    '<div class="rf-review-section"><div class="rf-review-section-head"><b>Etapas do relatório</b><span>'+prontas+' de 6 em ordem</span></div><div class="rf-review-steps">'+etapas+'</div></div>'+
    (avisos?'<details class="rf-review-details" '+(bloq?'open':'')+'><summary>Detalhes das pendências e avisos</summary><div class="rf-review-pend">'+avisos+'</div></details>':'')+
    '<details class="rf-review-details"><summary><span><b>Evolução física</b><small>'+concluidas+' de '+ds.length+' disciplinas concluídas</small></span><span class="rf-review-expand">Ver detalhes</span></summary><div class="rf-review-evo">'+evo+'</div></details>'+
    (abertas?'<div class="pend">Há '+abertas+' apontamento(s) da análise ainda não marcados como corrigidos.</div>':'')+
    '<section class="rf-review-confirm '+(val?'confirmado':'')+'"><div class="rf-review-confirm-title">'+(val?'✓ ':'')+esc(status)+'</div>'+
    (val?'<small>Por '+esc(rel.conferido.por)+' · '+fmtDH(rel.conferido.em)+'</small>':'')+
    (!ro?'<div class="rf-confirmar-centro"><button type="button" class="btn pri'+(!val&&!bloq&&!abertas?' rf-confirmar-onda':'')+'" id="btnConfirmar" '+(bloq||abertas?'disabled':'')+'>'+(val?'Conferir novamente':'✔ Confirmo as informações deste relatório')+'</button></div>':'')+'</section>';
}

async function confirmarConferencia(rel){
  if(RF.confirmando||RF.somenteLeitura(rel))return false;
  const P=RF.pend(rel),pend=[3,4,5,6,7].some(k=>P[k].length);
  if(pend||RF.abertas(rel).length){RF.msg('Resolva as pendências antes de confirmar.','aviso');return false;}
  RF.confirmando=true;
  const b=$('#btnConfirmar');if(b){b.disabled=true;b.classList.remove('rf-confirmar-onda');b.textContent='Salvando confirmação…';}
  const anterior=rel.conferido,hist=rel.historico||[],len=hist.length;
  try{
    RF.completarChuva(rel);
    rel.conferido={por:RF.quem(),em:RF.iso(),sig:RF.assin(rel)};
    RF.hist(rel,'Relatório conferido');RF.pendenteSalvar=true;
    const salvo=await RF.salvarAgora({semDialogo:true});
    if(!salvo){rel.conferido=anterior;if(rel.historico)rel.historico.splice(len);RF.pendenteSalvar=true;RF.msg('A confirmação não foi salva. Tente novamente.','erro');return false;}
    RF.msg('Conferência registrada.');return true;
  }catch(e){rel.conferido=anterior;if(rel.historico)rel.historico.splice(len);RF.pendenteSalvar=true;RF.msg('Não foi possível confirmar: '+(e.message||e),'erro');return false;}
  finally{RF.confirmando=false;await render();}
}

/* ---------- etapa 8: PDF e envio (RF-07) ---------- */
function p8(rel){
 const ult=rel.versoes[rel.versoes.length-1],ro=RF.somenteLeitura(rel),ac=RF.resumoAcervo(rel),areas=RF.cfg.areas||[];
 return '<h2 class="tit">Envio para análise</h2><p class="sub">'+(ro?'Consulte a situação do relatório enviado.':'Conclua o relatório enviando-o diretamente às áreas responsáveis.')+'</p>'+
 '<section class="rf-final-principal"><div class="rf-final-status" id="check8" role="status" aria-live="polite"><span class="rf-final-icon">…</span><div><b>Verificando relatório…</b><small>Conferindo os dados e arquivos armazenados.</small></div></div>'+
 '<div class="rf-final-info"><div><small>Empreendimento</small><b>'+esc(rel.obra_nome)+'</b></div><div><small>Mês de referência</small><b>'+esc(nomeComp(rel.competencia))+'</b></div><div><small>Áreas responsáveis</small><b>'+esc(areas.join(' · ')||'Não configuradas')+'</b></div></div><div id="rfFinalPendencias"></div>'+
 (!ro?'<div class="rf-final-acao"><button type="button" class="btn pri" id="btnEnviar">✉ Enviar para análise</button><small>Nenhum download é necessário. As informações e fotos já estão armazenadas no sistema.</small></div>':'')+
 (ult?'<p class="rf-final-versao">Última versão enviada: <b>'+esc(ult.v)+'</b> · '+fmtDH(ult.enviado_em)+'</p>':'')+'</section>'+
 '<section class="rf-final-opcionais"><div class="rf-final-op-head"><b>Consultar e baixar arquivos</b><span>Opcional · não interfere no envio</span></div><div class="rf-final-op-grid">'+
 '<article><div class="rf-final-op-icon"><svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M6 3h8l4 4v14H6zM14 3v5h4M9 13h6M9 17h6"/></svg></div><div><b>Relatório fotográfico</b><small>'+RF.fotosDoRelatorio(rel)+' fotos selecionadas · versão para impressão</small></div><button type="button" class="btn peq" id="btnPdf" data-nav>Visualizar PDF</button></article>'+
 '<article><div class="rf-final-op-icon"><svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3 7h7l2 2h9v11H3zM3 7V4h8l3 3h7v2M12 10v7m-2-2 2 2 2-2"/></svg></div><div><b>Acervo mensal</b><small>'+ac.total+' fotos únicas · arquivos originais</small></div><button type="button" class="btn peq" id="btnZip" data-nav>Baixar ZIP</button></article></div><p>Para salvar o PDF no computador, use a opção de impressão na visualização.</p></section>';
}
RF.checarEnvio=async rel=>{
 await RF.prepararEvolucao(rel,false);
 const P=RF.pend(rel),it=[];
 for(const k of [3,4,5,6,7])if(P[k].length)it.push({txt:k===4?P[4][0]:PASSOS[k-1]+': '+P[k].length+' pendência(s)',etapa:k});
 if(!RF.conferidoValido(rel))it.push({txt:'Confirme as informações do relatório.',etapa:8});
 if(RF.abertas(rel).length)it.push({txt:'Resolva os apontamentos da análise.',etapa:8});
 if(!(RF.cfg.areas||[]).length)it.push({txt:'Nenhuma área responsável configurada.'});
 const ids=[...new Set(RF.idsFotos(rel))];let faltam=0;
 for(let i=0;i<ids.length;i+=24){
  const ex=await Promise.all(ids.slice(i,i+24).map(async id=>{try{return await RF.db.existe('foto',id);}catch(e){return false;}}));
  for(const ok of ex)if(!ok)faltam++;
 }
 if(faltam)it.push({txt:'Não foi possível localizar '+faltam+' arquivo(s) original(is). Verifique as fotos.'});
 return it;
};
RF.verificar8=async rel=>{
 const c=$('#check8'),b=$('#btnEnviar'),d=$('#rfFinalPendencias');if(!c||!d)return;
 if(b)b.disabled=!!RF.enviando||RF.somenteLeitura(rel);
 try{
  if(RF.somenteLeitura(rel)){c.className='rf-final-status pronto';c.innerHTML='<span class="rf-final-icon">✓</span><div><b>'+(rel.status==='aprovado'?'Relatório aprovado':rel.status==='em_analise'?'Relatório enviado para análise':'Relatório em consulta')+'</b><small>Os arquivos continuam disponíveis para consulta.</small></div>';return;}
  const pend=await RF.checarEnvio(rel);
  if(RF.s.rel!==rel||RF.s.passo!==9||!c.isConnected)return;
  c.className='rf-final-status '+(pend.length?'pendente':'pronto');
  c.innerHTML='<span class="rf-final-icon">'+(pend.length?'!':'✓')+'</span><div><b>'+(pend.length?'Há pendências antes do envio':'Tudo pronto para enviar')+'</b><small>'+(pend.length?'Revise os itens indicados abaixo.':'Informações conferidas e arquivos disponíveis.')+'</small></div>';
  d.innerHTML=pend.length?'<div class="rf-final-pend-list">'+pend.map(x=>'<div><span>'+esc(x.txt)+'</span>'+(x.etapa?'<button type="button" class="btn peq" data-nav data-ir="'+x.etapa+'">Rever</button>':'')+'</div>').join('')+'</div>':'';
  if(b)b.disabled=!!RF.enviando||RF.somenteLeitura(rel);
 }catch(e){if(!c.isConnected)return;c.className='rf-final-status pendente';c.innerHTML='<span class="rf-final-icon">!</span><div><b>Não foi possível verificar o relatório</b><small>'+esc(e.message||String(e))+'</small></div><button type="button" class="btn peq" id="btnReverEnvio">Tentar novamente</button>';}
};

/* ---------- eventos ---------- */
document.addEventListener('click', e => {
  const menu=$('.rf-menu-etapas[open]');
  if (menu && !menu.contains(e.target)) menu.open=false;
});
document.addEventListener('keydown', e => {
  if (e.key!=='Escape') return;
  const menu=$('.rf-menu-etapas[open]');
  if (menu) { menu.open=false; $('summary',menu).focus(); }
});
document.addEventListener('click', async e => {
  if ((RF.subindo || RF.preparando) && e.target.closest('button, [data-aba], a')) { e.preventDefault(); e.stopPropagation(); RF.msg(RF.preparando ? 'Aguarde: o relatório de exemplo ainda está sendo preparado.' : 'Aguarde: as fotos ainda estão sendo gravadas.', 'aviso'); return; }
  if(RF.enviando&&!e.target.closest('.modal,.rf-git-dialogo')&&e.target.closest('button,a,[data-aba]')){e.preventDefault();return;}
  if(RF.confirmando&&e.target.closest('button,a,[data-aba]')){e.preventDefault();return;}
  const t = e.target; let b;
  if ((b = t.closest('[data-aba]'))) { RF.s.rev = null; RF.s.aba = b.dataset.aba; RF.s.passo = RF.s.aba === 'rel' ? 1 : RF.s.passo; return render(); }
  if (t.closest('#btnInicio')) { if (RF.s.rel) await RF.salvarAgora(); RF.s.origem = null; RF.s.aba = RF.casa(); RF.s.passo = 1; RF.s.rel = null; return render(); }
  if (t.closest('#btnExcluirEtapa') && RF.s.rel) return RF.excluirRascunho(RF.s.rel);
  if (t.closest('#btnRecolher') && RF.s.rel) return RF.recolher(RF.s.rel);
  if ((b = t.closest('[data-atalho]')) && ARM.teste) return RF.atalho(+b.dataset.atalho);
  if (!RF.s.rel || RF.s.aba !== 'rel' || RF.s.passo < 2) return;
  const rel = RF.s.rel, n = RF.s.passo, ro = RF.somenteLeitura(rel);
  if (n === 3 && (b = t.closest('[data-campo-dia]'))) return escolherCondicao(rel,+b.dataset.campoDia);
  if ((b = t.closest('[data-ir]'))) { const k = +b.dataset.ir; if (!(await RF.salvarAgora()) || k < 1) return; if (k > (rel.etapa_max || 2)) return RF.msg('Termine as etapas anteriores antes de pular para esta.', 'aviso'); RF.s.passo = k; if (k === 1) RF.s.rel = null; return render(); }
  if (t.closest('[data-prox]')) {
    if(n===3&&!ro&&!RF.bloqueia(rel,3).length)RF.completarChuva(rel);
    if(!(await RF.salvarAgora()))return;
    const l = ro ? [] : RF.bloqueia(rel, n);
    if(l.length&&n===3){RF.msg(l[0],'aviso');const campo=$$('.rf-chuva-leitura input[data-mm]:not(:disabled)').find(t=>RF.mmInvalido(rel.chuva[+t.dataset.mm]));if(campo){campo.scrollIntoView({block:'nearest',behavior:'smooth'});campo.focus();}return;}
    if(l.length&&n===6){RF.msg(l[0],'aviso');if(!rel.visao.length){const exc=$('.rf-aerea-excecao');if(exc){exc.open=true;$('#visExc')?.focus();}}return;}
    if(l.length&&(n===4||n===5)){RF.msg(l[0],'aviso');if(n===5){const d=rel.disciplinas.find(fotoPendente);if(d){RF.s.discAt=d.id;return render();}}return;}
    if (l.length) { RF.msg('Seu rascunho foi salvo, mas falta resolver ' + l.length + ' ponto(s) para avançar.', 'aviso'); const pb = $('#pendBox'); if (pb) pb.scrollIntoView({ behavior: 'smooth', block: 'center' }); else render(); return; }
    RF.s.passo = n + 1; if(n===4)RF.s.discAt=null; if (!ro) { rel.etapa_max = Math.max(rel.etapa_max || 2, RF.s.passo); RF.pendenteSalvar = true; await RF.salvarAgora(); } return render();
  }
  if (t.closest('#btnSair, #btnVoltarInicio')) { RF.pendenteSalvar = !ro; const ok = await RF.salvarAgora(); if (ok) { RF.msg(ro ? 'Saindo da consulta.' : 'Rascunho salvo. Você pode continuar depois do mesmo ponto.'); RF.sairParaOrigem(); render(); } return; }
  if ((b = t.closest('[data-disc]')) && n===5) { RF.s.discAt=b.dataset.disc;return render(); }
  if(n===7&&t.closest('#rfAcervoMais')){RF.s.acervoRel=rel.id;RF.s.acervoLimite=(RF.s.acervoLimite||24)+24;return render();}
  if(t.closest('#btnReverEnvio'))return RF.verificar8(rel);
  if(t.closest('#btnPdf')){
    const w=window.open('','_blank');if(!w)return RF.msg('Permita a abertura de janelas deste site para visualizar o PDF.','aviso');
    try{await RF.abrirPdf(rel,w);}catch(e){try{w.close();}catch(_){}RF.msg('Não foi possível visualizar o PDF: '+(e.message||e),'erro');}return;
  }
  if(t.closest('#btnZip'))return RF.baixarAcervo(rel);
  if (ro) return;
  /* disciplinas */
  if ((b = t.closest('[data-disc]'))) { RF.s.discAt = b.dataset.disc; return render(); }
  if (t.closest('#btnMesma')) { const at = rel.disciplinas.find(d => d.id === RF.s.discAt), ref = at.fotos.find(f => (f.desc || '').trim()); if (!ref) return RF.msg('Informe o serviço de uma foto primeiro.', 'aviso'); at.fotos.forEach(f => { if (!(f.desc || '').trim()) f.desc = RF.maiusculo(ref.desc); }); RF.alterou(); return render(); }
  /* fotos */
  if ((b = t.closest('[data-add]'))) { RF.s.addRef = b.dataset.add; $('#inpFotos') || document.body.insertAdjacentHTML('beforeend', '<input type="file" id="inpFotos" data-rf-photo-local accept="image/jpeg,image/png,image/webp,image/gif,image/bmp" multiple hidden><input type="file" id="inpTroca" data-rf-photo-local accept="image/jpeg,image/png,image/webp,image/gif,image/bmp" hidden>'); const i = $('#inpFotos'); i.value = ''; i.onchange = () => addFotosUI(i.files); return i.click(); }
  if ((b = t.closest('[data-trocar]'))) { RF.s.trocaRef = b.dataset.trocar; $('#inpFotos') || document.body.insertAdjacentHTML('beforeend', '<input type="file" id="inpFotos" data-rf-photo-local accept="image/jpeg,image/png,image/webp,image/gif,image/bmp" multiple hidden><input type="file" id="inpTroca" data-rf-photo-local accept="image/jpeg,image/png,image/webp,image/gif,image/bmp" hidden>'); const i = $('#inpTroca'); i.value = ''; i.onchange = () => trocarFoto(i.files[0]); return i.click(); }
  if ((b = t.closest('[data-rmf]'))) { const [tp, id, ix] = b.dataset.rmf.split(':'), l = listaRef(rel, tp + ':' + id), f = l[+ix]; l.splice(+ix, 1); await RF.apagarFotoSeLivre(rel, f.id); RF.alterou(); return render(); }
  if ((b = t.closest('[data-mvf]'))) { const [tp, id, ix, dir] = b.dataset.mvf.split(':'), l = listaRef(rel, tp + ':' + id), i = +ix, j = i + +dir; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; RF.alterou(); return render(); }
  /* conferência e envio */
  if(t.closest('#btnConfirmar'))return confirmarConferencia(rel);

  if (t.closest('#btnEnviar')) return enviar(rel);
});
document.addEventListener('change', e => {
  if ((RF.subindo||RF.enviando||RF.confirmando) && e.target.id === 'perfil') { e.target.value = localStorage.getItem('rfPerfil') || 'engenheiro'; RF.msg('Aguarde o fim do envio das fotos.', 'aviso'); return; }
  const t = e.target, rel = RF.s.rel;
  if (t.id === 'perfil') { localStorage.setItem('rfPerfil', t.value); if (RF.s.rel) { RF.salvarAgora(); } RF.s.rel = null; RF.s.passo = 1; RF.s.origem = null; RF.s.aba = RF.casa(); return render(); }
  if (!rel || RF.s.aba !== 'rel' || RF.somenteLeitura(rel)) return;
  if(t.dataset.evoPct) return digitarEvolucao(t,true);
  if(t.dataset.evoSit){
    const d=rel.disciplinas.find(x=>x.id===t.dataset.evoSit);
    if(!d)return;
    const {min}=limiteDe(d);
    if (min===100 || (t.value==='na' && min>0)) return render();
    d.na=t.value==='na';
    d.sem_atividade=t.value==='sem';
    if(d.sem_atividade && evoAnt(d)!=null) d.pct=min;
    RF.alterou();return render();
  }
  if (t.dataset.corr) { const o = rel.devolutiva.find(x => x.id === t.dataset.corr); if (o) { o.corrigido = t.checked; o.corrigido_em = iso(); RF.alterou(); render(); } return; }
  if (t.dataset.sel) { const d = +t.dataset.sel; t.checked ? RF.s.selDias.add(d) : RF.s.selDias.delete(d); return; }
  if(t.dataset.mm){lerChuvaInput(t);return;}
});
document.addEventListener('input', e => {
  const t = e.target, rel = RF.s.rel; if (!rel || RF.s.aba !== 'rel' || RF.somenteLeitura(rel)) return;
  const at = () => rel.disciplinas.find(d => d.id === RF.s.discAt);
  if(t.dataset.mm){lerChuvaInput(t);return;}
  if(t.dataset.evoPct) return digitarEvolucao(t,false);
  if (t.dataset.just) { const d = t.dataset.just, c = rel.chuva[d] = rel.chuva[d] || {}; c.just = RF.maiusculo(t.value); RF.alterou(); }
  else if (t.dataset.fdesc) { const [tp, id, ix] = t.dataset.fdesc.split(':'); listaRef(rel, tp + ':' + id)[+ix].desc = RF.maiusculo(t.value); RF.alterou(); atualizarStatusFotos(rel); }
  else if (t.id === 'jSem') { at().just_sem_evidencia = RF.maiusculo(t.value); RF.alterou(); }
  else if (t.id === 'visExc') { rel.visao_excecao = RF.maiusculo(t.value); RF.alterou(); }
});
for(const tipo of ['dragover','dragleave','drop'])document.addEventListener(tipo,e=>{
  const z=e.target.closest?.('[data-drop-fotos]');if(!z){if([5,6,7].includes(RF.s.passo)&&e.dataTransfer&&Array.from(e.dataTransfer.types||[]).includes('Files'))e.preventDefault();return;}
  e.preventDefault();if(tipo==='dragover'){z.classList.add('arrastando');return;}
  z.classList.remove('arrastando');if(tipo!=='drop')return;
  const rel=RF.s.rel;if(!rel||![5,6,7].includes(RF.s.passo)||RF.somenteLeitura(rel)||RF.subindo||RF.preparando)return;
  RF.s.addRef=z.dataset.dropFotos;addFotosUI(e.dataTransfer.files);
});
// Reutiliza originais com SHA-256 idêntico; não usa nome, data ou tamanho como prova de igualdade.
// Modal nativo: o restante da página fica inerte, inclusive para teclado.
function abrirProgressoFotos(total){
  const foco=document.activeElement,overflow=document.body.style.overflow;
  const d=document.createElement('dialog');d.className='rf-envio-modal';
  d.setAttribute('aria-labelledby','rfEnvioTitulo');d.setAttribute('aria-describedby','rfEnvioAviso');
  d.innerHTML='<div class="rf-envio-spinner" aria-hidden="true"></div><h3 id="rfEnvioTitulo">Enviando fotos</h3><p id="rfEnvioStatus" role="status" aria-live="polite">Preparando arquivos…</p><div class="rf-envio-linha"><span id="rfEnvioContagem">0 de '+total+' fotos</span><b id="rfEnvioPct">0%</b></div><progress id="rfEnvioBar" max="100" value="0" aria-label="Progresso do envio"></progress><p id="rfEnvioAviso">Aguarde. Não feche nem atualize esta página.</p>';
  d.addEventListener('cancel',e=>e.preventDefault());
  document.body.appendChild(d);d.showModal();document.body.style.overflow='hidden';
  let feitos=0;
  return {
    atualizar(n,status){feitos=Math.max(feitos,Math.min(total,n));const pct=Math.floor(feitos/total*100);$('#rfEnvioBar',d).value=pct;$('#rfEnvioPct',d).textContent=pct+'%';$('#rfEnvioContagem',d).textContent=feitos+' de '+total+' fotos';$('#rfEnvioStatus',d).textContent=status||'Armazenando arquivos…';},
    fechar(){try{d.close();}finally{d.remove();document.body.style.overflow=overflow;if(foco?.isConnected)foco.focus({preventScroll:true});}}
  };
}
// Reutiliza originais com SHA-256 idêntico; não usa nome, data ou tamanho como prova de igualdade.
async function adicionarAcervo(rel,files,progresso){
  const existentes=new Map(),avulsas=new Set((rel.avulsas||[]).map(f=>RF.chaveAcervo(f.id))),erros=[];
  let novos=0,reutilizados=0,repetidos=0;
  await RF.carregarMeta(rel);
  for(const id of RF.idsFotos(rel)){
    const k=RF.chaveAcervo(id);if(k.startsWith('sha:')&&!existentes.has(k))existentes.set(k,id);
  }
  let i=0;
  for(const f of files){
    i++;const msg='Armazenando foto '+i+' de '+files.length+'…';progresso.atualizar(i-1,msg);
    try{
      const h=await hashDe(f),k=/^[a-f0-9]{64}$/i.test(h)?'sha:'+h.toLowerCase():null,existente=k&&existentes.get(k);
      if(existente&&await RF.db.existe('foto',existente)){
        if(avulsas.has(k)){repetidos++;continue;}
        rel.avulsas.push({id:existente});avulsas.add(k);reutilizados++;continue;
      }
      const r=await RF.addFotos(rel,[f]);
      erros.push(...r.erros);
      for(const m of r.ok){rel.avulsas.push({id:m.id});const key=RF.chaveAcervo(m.id);avulsas.add(key);if(key.startsWith('sha:'))existentes.set(key,m.id);novos++;}
    }catch(e){erros.push(f.name+': '+(e.message||e));}
    finally{progresso.atualizar(i,'Processando arquivos…');}
  }
  if(novos||reutilizados)RF.alterou();
  return {novos,reutilizados,repetidos,erros};
}
async function concluirEnvioFotos(rel,files,processar){
  RF.subindo=true;clearTimeout(tmrSalvar);
  let progresso,resultado,erro,salvo=false;
  try{
    progresso=abrirProgressoFotos(files.length);
    // Permite ao navegador desenhar o modal antes de ler imagens grandes.
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    resultado=await processar(progresso);
    progresso.atualizar(files.length,'Finalizando e salvando o rascunho…');
    salvo=await RF.salvarAgora({semDialogo:true});
    await render();
  }catch(e){erro=e;}
  finally{RF.subindo=false;if(progresso)progresso.fechar();}
  if(erro){RF.msg('Não foi possível concluir o envio: '+(erro.message||erro),'erro');return;}
  if(!salvo){RF.msg('Arquivos processados, mas o rascunho não foi salvo. Use Salvar e sair para tentar novamente antes de fechar.','erro');return;}
  if(resultado?.erros?.length)RF.msg(resultado.erros.length+' arquivo(s) não armazenado(s): '+resultado.erros.slice(0,3).join(' · '),'erro');
  if(resultado?.mensagem)RF.msg(resultado.mensagem);
}
async function addFotosUI(files) {
  const rel=RF.s.rel;if(!rel||RF.somenteLeitura(rel)||RF.subindo||RF.preparando)return;
  files=[...files];if(!files.length)return;const ref=RF.s.addRef,l=listaRef(rel,ref);
  if(ref==='v:'){const vagas=RF.limiteVisao(rel,files.length);if(!vagas)return RF.msg('Limite de duas fotos aéreas atingido.','aviso');if(files.length>vagas)return RF.msg('Selecione no máximo '+vagas+' foto(s). Limite de duas imagens na visão geral.','aviso');}
  return concluirEnvioFotos(rel,files,async progresso=>{
    if(ref==='a:'){
      const r=await adicionarAcervo(rel,files,progresso);
      return {...r,mensagem:r.novos+' nova(s) foto(s), '+r.reutilizados+' já armazenada(s) e incluída(s) nas avulsas, '+r.repetidos+' repetida(s) ignorada(s).'};
    }
    const r=await RF.addFotos(rel,files,(i,n)=>progresso.atualizar(i-1,'Armazenando foto '+i+' de '+n+'…'),i=>progresso.atualizar(i));
    r.ok.forEach(m=>l.push({id:m.id,desc:ref==='v:'?RF.legendaVisao(null,l.length):''}));
    if(ref==='v:'&&r.ok.length)rel.visao_excecao='';
    if(r.ok.length)RF.alterou();
    return {erros:r.erros,mensagem:r.ok.length?r.ok.length+' foto(s) adicionada(s).':''};
  });
}
async function trocarFoto(file){
  const rel=RF.s.rel;if(!file||!rel||RF.subindo||RF.preparando||RF.somenteLeitura(rel))return;
  const [tp,id,ix]=RF.s.trocaRef.split(':'),l=listaRef(rel,tp+':'+id),velho=l[+ix].id;
  return concluirEnvioFotos(rel,[file],async progresso=>{
    const r=await RF.addFotos(rel,[file],()=>progresso.atualizar(0,'Substituindo foto…'),()=>progresso.atualizar(1));
    if(!r.ok.length)return {erros:r.erros};
    l[+ix].id=r.ok[0].id;(rel.devolutiva||[]).forEach(o=>{if(o.foto_id===velho)o.foto_id=r.ok[0].id;});await RF.apagarFotoSeLivre(rel,velho);RF.alterou();
    return {erros:r.erros,mensagem:'Foto substituída.'};
  });
}

async function enviar(rel,semPerguntar){
 if(RF.enviando||RF.somenteLeitura(rel))return;
 RF.enviando=true;const btn=$('#btnEnviar');if(btn){btn.disabled=true;btn.textContent='Verificando…';}
 let enviado=false;
 try{
  const pend=await RF.checarEnvio(rel);if(pend.length){RF.msg(pend[0].txt,'aviso');return;}
  const nv='R'+pad(rel.versoes.length);
  const c=semPerguntar?true:await RF.confirmar('Enviar para análise','<p>Enviar a versão <b>'+nv+'</b> de '+esc(rel.obra_nome)+' ('+esc(nomeComp(rel.competencia))+') para <b>'+esc(RF.cfg.areas.join(' e '))+'</b>?</p><p>Enquanto estiver em análise, o relatório ficará bloqueado para edição.</p>','Enviar para análise');
  if(!c||RF.s.rel!==rel||RF.somenteLeitura(rel))return;
  if(btn)btn.textContent='Enviando…';
  if(!(await RF.salvarAgora({semDialogo:true})))return RF.msg('Não foi possível salvar o rascunho. Tente novamente.','erro');
  const antes=RF.clone(rel),snap=RF.clone(rel);delete snap.versoes;delete snap.historico;delete snap._git;snap.versao=nv;snap.enviado_em=iso();snap.enviado_por=RF.quem();snap.dados_fixos=RF.clone(dadosFixos(RF.obra(rel.obra_id)).itens);
  if(RF.git) RF.git.prepararVersao(snap);
  else await RF.db.put('versao',rel.id+'#'+nv,snap);
  try{
   rel.versoes.push({v:nv,enviado_em:snap.enviado_em,enviado_por:snap.enviado_por,aprovacoes:{},decisoes:[],areas:RF.clone(RF.cfg.areas),motivo:rel.motivo_revisao||null});
   rel.status='em_analise';rel.versao_atual=nv;rel.primeiro_envio=rel.primeiro_envio||snap.enviado_em;rel.revisao_de=null;rel.motivo_revisao=null;RF.hist(rel,'Enviado para análise ('+nv+')');await RF.salvar(rel);
  }catch(err){for(const k of Object.keys(rel))delete rel[k];Object.assign(rel,antes);throw err;}finally{RF.git?.prepararVersao(null);}
  RF.pendenteSalvar=false;enviado=true;RF.msg('Relatório '+nv+' enviado para análise.'+(rel._git?' Sincronizado no GitHub.':''));RF.s.passo=9;
 }catch(err){RF.msg('Não foi possível registrar o envio: '+(err.message||err),'erro');}
 finally{RF.enviando=false;if(RF.s.rel===rel&&RF.s.passo===9){if(enviado)await render();else{if(btn){btn.textContent='✉ Enviar para análise';btn.disabled=RF.somenteLeitura(rel);}await RF.verificar8(rel);}}}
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
  await RF.carregarCfg(); if(window.UCDEMO && !RF.cfg.areas.length) RF.cfg.areas=['Qualidade','Planejamento e Controle']; RF.ajustarPerfis(); RF.s.aba = RF.casa(); await RF.carregarCadastro();
  if (window.UCDEMO && !RF._raizTeste && !new URLSearchParams(location.search).has('somenteLocal')) {
    if(!window.iniciarGitRF) throw new Error('O módulo de sincronização não carregou. Recarregue a página.');
    RF.git = window.iniciarGitRF(RF, {lerJ, gravarJ, dirDe, travaRel});
    await RF.git.preparar();
    // No primeiro acesso, aguardar os envios compartilhados antes de oferecer meses vazios.
    $('#app').innerHTML = '<div class="cartao" role="status">Consultando as entregas…</div>';
    await RF.git.acompanhar();
  }
  if (!RF.git || !$('#abas').children.length) await render();
  // Atualiza a data também quando o painel fica aberto de um dia para o outro.
  let dia = iso().slice(0, 10);
  const conferirData = () => {
    const atual = iso().slice(0, 10);
    if (document.hidden || dia === atual || document.querySelector('.modal,dialog[open]')) return;
    dia = atual;
    if ((RF.s.aba === 'rel' && RF.s.passo === 1) || ['acomp', 'consulta'].includes(RF.s.aba)) render();
  };
  document.addEventListener('visibilitychange', conferirData);
  setInterval(conferirData, 60000);
};
RF.iniciar().catch(e=>{ const a=$('#app'); if(a){a.style.display='';a.textContent='Não foi possível iniciar o relatório de demonstração: '+(e.message||e);} console.error(e); });
})();
