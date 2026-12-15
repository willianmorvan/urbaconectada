/* =====================================================================
   RELATÓRIO FOTOGRÁFICO DE OBRA — consulta, acompanhamento, análise, ajustes, PDF e acervo (RF-07, RF-09, RF-10, RF-13)
   Cópia de teste (09/12/2026). Usa o objeto window.RF criado por rf.js.
   ===================================================================== */
(function(){
'use strict';
const RF = window.RF, { $, $$, esc, pad, MESES, iso, fmtDH, fmtD, fmtN, nomeComp, diasMes } = RF;
RF.gestao = {};

/* ---------- carregar uma versão (ou o rascunho atual) ---------- */
RF.versaoDe = async (rel, v) => (v && v !== 'atual') ? (await RF.db.get('versao', rel.id + '#' + v)) : rel;
const listas = r => { const a = []; (r.disciplinas || []).forEach(d => { if (!d.na) d.fotos.forEach(f => a.push(f.id)); }); (r.visao || []).forEach(f => a.push(f.id)); return a; };
const safe = t => String(t || 'foto').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w.\- ]+/g, '_').trim().slice(0, 60);

/* ---------- PDF (RF-07): formato do modelo "Relatório Mensal" (14/12/2026) ----------
   Apresentação 16:9 (13,33 x 7,5 pol.), uma página por tela: capa · informações · evolução física · mapa de chuvas ·
   fotos (2 por página, "Imagem NN" numeradas do começo ao fim) · visão geral · implantação · contracapa.
   Abre numa janela para Imprimir › Salvar como PDF (destino sem margens, "Gráficos de segundo plano" ligado). */
const PAINEL_GESTAO = 'https://app.powerbi.com/groups/me/reports/2d481631-0212-44c1-84c8-b6152c379d09/ReportSection545910e0b12458ad8ee7?experience=power-bi';   // painel de gestão (Power BI), igual para todas as obras; a ficha da obra pode trazer o seu em link_painel
RF.abrirPdf = async (relOrSnap, w) => {
  const r = relOrSnap, urls = {}; await RF.carregarMeta(r);
  for (const id of RF.idsFotos(r)) { const b = await RF.db.get('foto', id); if (b) urls[id] = URL.createObjectURL(b); }
  const dfx = RF.dadosFixos(RF.obra(r.obra_id)), f = dfx.f || {}, abs = u => new URL(u, location.href).href;
  const logo = abs('../../../Planejamento e Controle/assets/urba-logo-cor.svg'), capa = abs('assets/modelo-capa.jpg'), contra = abs('assets/modelo-contracapa.jpg');
  const mesAno = nomeComp(r.competencia).split(' de ')[0].toUpperCase() + '/' + r.competencia.slice(0, 4);
  const local = [f.cidade, f.uf].filter(Boolean).join('/ ');
  const area = v => v ? fmtN(v, 0) + ' m²' : '—';
  const lateral = `<div class="lat"><h3>Informações do<br>Empreendimento</h3>
    <p><b>Área do empreendimento:</b> ${area(f.area_total)}</p><p><b>Área útil:</b> ${area(f.area_util)}</p>
    <p><b>Quantidade de Lotes:</b> ${f.lotes ? fmtN(f.lotes, 0) + ' Und.' : '—'}</p><p><b>Tipo:</b> ${esc(f.tipologia || '—')}</p></div>`;
  const moldura = (corpo, extra) => `<section class="pg ${extra || ''}"><svg class="curva" viewBox="0 0 200 120"><path d="M0 0 C60 0 80 30 200 20 M0 18 C50 18 70 48 200 38"/></svg><img class="lg" src="${logo}">${corpo}</section>`;
  const botao = (txt, url) => url ? `<a class="bt" href="${esc(url)}">${esc(txt)}</a>` : `<span class="bt">${esc(txt)}</span>`;
  /* 1 capa */
  let corpo = `<section class="pg"><img class="cheia" src="${capa}"><div class="capaTx"><b>${esc(r.obra_nome)}</b><span>${esc(mesAno)}</span><span>${esc(local)}</span></div></section>`;
  /* 2 informações do empreendimento */
  corpo += moldura(`${lateral}<div class="dir">${f.link_imagem ? `<img class="impl" referrerpolicy="no-referrer" src="${esc(f.link_imagem)}" onerror="this.outerHTML='<div class=&quot;sem&quot;>Imagem da implantação indisponível (o endereço cadastrado não abre nesta rede). Cadastre outro link na ficha da obra.</div>'">` : '<div class="sem">Implantação ainda não cadastrada.</div>'}<div class="bts">${botao('Conheça o empreendimento (Site Urba)', f.link_site)}${botao('Painel de Gestão', f.link_painel || PAINEL_GESTAO)}</div></div>`);
  /* 3 evolução física */
  const todas = r.disciplinas, ds = todas.filter(d => !d.na), vals = ds.filter(d => d.pct != null && d.pct !== '').map(d => +d.pct);
  const tot = r.pct_obra != null && r.pct_obra !== '' ? +r.pct_obra : null;   // andamento geral: o engenheiro informa na etapa 4
  const linhasEvo = todas.map(d => { const p = d.na || d.pct == null || d.pct === '' ? null : Math.min(100, +d.pct); return `<div class="ev"><span class="n">${esc(d.nome)}</span><span class="tr">${p == null ? '' : `<i style="width:${p}%"></i>`}</span><span class="v">${p == null ? '' : fmtN(p, 0) + '%'}</span></div>`; }).join('');
  corpo += moldura(`${lateral}<div class="dir"><h2>Evolução Física do<br>Empreendimento</h2><div class="evo"><div class="eix"><span>Disciplinas</span><span>0%</span><span>50%</span><span>100%</span></div>${linhasEvo}<div class="ev tot"><span class="n">Andamento geral da obra</span><span class="tr"></span><span class="v">${tot == null ? '—' : fmtN(tot, 1) + '%'}</span></div></div></div>`);
  /* 4 mapa de chuvas */
  const nd = diasMes(r.competencia), COR = { b: '#F2C94C', m: '#8DB8EA', f: '#3B5BA9', r: '#A99BD0' };
  const cx = 250, cy = 250, aneis = [['n', 168, 196], ['t', 138, 166], ['m', 108, 136]], fat = 360 / nd, pt = (ang, rad) => [cx + rad * Math.cos(ang * Math.PI / 180), cy + rad * Math.sin(ang * Math.PI / 180)];
  let svg = '';
  for (let d = 1; d <= nd; d++) {
    const c = r.chuva[d] || {}, a0 = -90 + (d - 1) * fat, a1 = a0 + fat;
    aneis.forEach(([k, r0, r1]) => {
      const p = [pt(a0, r1), pt(a1, r1), pt(a1, r0), pt(a0, r0)].map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1));
      svg += `<path d="M${p[0]} A${r1} ${r1} 0 0 1 ${p[1]} L${p[2]} A${r0} ${r0} 0 0 0 ${p[3]}Z" fill="${COR[c[k]] || '#E4E7E5'}" stroke="#fff" stroke-width="1.5"/>`;
    });
    const t = pt((a0 + a1) / 2, 214); svg += `<text x="${t[0].toFixed(1)}" y="${(t[1] + 4).toFixed(1)}" text-anchor="middle" font-size="12" fill="#195042" font-weight="600">${d}</text>`;
  }
  aneis.forEach(([k, r0, r1]) => { svg += `<text x="${cx - 6}" y="${cy - (r0 + r1) / 2 + 5}" text-anchor="end" font-size="13" font-weight="700" fill="#195042">${k.toUpperCase()}</text>`; });
  const val = d => { const c = r.chuva[d] || {}; return c.mm === '' || c.mm == null ? '—' : fmtN(c.mm, 1); }, met = Math.ceil(nd / 2);
  let tab = ''; for (let i = 1; i <= met; i++) tab += `<tr><td>${i}</td><td>${val(i)}</td>${i + met <= nd ? `<td>${i + met}</td><td>${val(i + met)}</td>` : '<td></td><td></td>'}</tr>`;
  tab += `<tr class="tt"><td colspan="3">TOTAL</td><td>${fmtN(RF.totalChuva(r), 1) || 0}</td></tr>`;
  const leg = [['b', 'TEMPO BOM'], ['m', 'CHUVA MODERADA'], ['f', 'CHUVA FORTE'], ['r', 'REFLEXO DE CHUVA']].map(x => `<div><i style="background:${COR[x[0]]}"></i>${x[1]}</div>`).join('');
  corpo += moldura(`${lateral}<div class="dir chv"><h2>Mapa de Chuvas</h2><svg viewBox="0 0 500 500" class="rosa">${svg}</svg><div class="legc"><small>M manhã · T tarde · N noite</small>${leg}</div><table class="tbc"><tr><th>Dia</th><th>mm</th><th>Dia</th><th>mm</th></tr>${tab}</table></div>`);
  /* fotos: numeração contínua */
  let n = 0;
  const foto = x => { n++; const nn = pad(n); return `<div class="fo"><div class="im">${urls[x.id] ? `<img src="${urls[x.id]}">` : '<i>arquivo original não encontrado</i>'}<span class="tag">Imagem ${nn}</span></div><p><b>Imagem ${nn}</b><br>${esc(x.desc || '')}</p></div>`; };
  const paginas = (titulo, lista) => { let h = ''; for (let i = 0; i < lista.length; i += 2) h += moldura(`<h2 class="disc">${esc(titulo)}</h2><div class="par">${lista.slice(i, i + 2).map(foto).join('')}</div>`); return h; };
  ds.filter(d => !d.sem_atividade && d.fotos.length).forEach(d => { corpo += paginas(d.nome, d.fotos); });
  if ((r.visao || []).length) corpo += paginas('OBRA', r.visao); else if (r.visao_excecao) corpo += moldura(`<h2 class="disc">OBRA</h2><p class="exc">${esc(r.visao_excecao)}</p>`);
  /* visão geral da implantação */
  corpo += moldura(`<h2 class="disc">OBRA</h2><p class="sbt">Visão geral da implantação do empreendimento</p>${f.link_imagem ? `<img class="impl2" referrerpolicy="no-referrer" src="${esc(f.link_imagem)}" onerror="this.outerHTML='<div class=&quot;sem&quot;>Imagem da implantação indisponível (o endereço cadastrado não abre nesta rede). Cadastre outro link na ficha da obra.</div>'">` : '<div class="sem">Implantação ainda não cadastrada.</div>'}`);
  /* contracapa */
  corpo += `<section class="pg"><img class="cheia" src="${contra}"></section>`;
  const html = `<!doctype html><html lang="pt-BR">\n<!-- MRV-CLASSIFICACAO: USO-INTERNO -->\n<head><meta charset="utf-8"><meta name="mrv-classificacao" content="uso-interno"><title>${esc(mesAno.replace('/', '.'))} - Relatório Mensal - ${esc(r.obra_nome)}</title><style>
@page{size:13.333in 7.5in;margin:0}*{box-sizing:border-box}html,body{margin:0}body{font-family:'Segoe UI',Arial,sans-serif;color:#2b2b2b;background:#dfe4e2;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.bar0{position:sticky;top:0;background:#195042;color:#fff;padding:10px 16px;display:flex;gap:12px;align-items:center;z-index:5}.bar0 button{background:#F39530;border:0;border-radius:8px;padding:8px 16px;font-weight:700;cursor:pointer}
.pg{width:1280px;height:720px;margin:14px auto;background:#fff;position:relative;overflow:hidden;page-break-after:always;break-after:page}
.cheia{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.capaTx{position:absolute;right:60px;top:430px;width:560px;display:flex;flex-direction:column;gap:2px;color:#195042;font-size:24px;font-weight:600}.capaTx b{font-size:20px;color:#F39530;font-weight:700;text-transform:uppercase;margin-bottom:6px}
.curva{position:absolute;right:0;top:0;width:240px;fill:none;stroke:#F39530;stroke-width:1.4}.lg{position:absolute;right:42px;bottom:26px;height:38px}
.lat{position:absolute;left:46px;top:70px;width:290px;color:#195042;border-right:3px solid #F39530;padding-right:20px;height:480px}.lat h3{margin:0 0 26px;font-size:25px;line-height:1.2;color:#195042}.lat p{margin:0 0 16px;font-size:15px;line-height:1.35}
.dir{position:absolute;left:380px;right:50px;top:60px;bottom:70px}h2{margin:0 0 14px;font-size:27px;color:#195042;line-height:1.15}
.impl{width:100%;height:470px;object-fit:contain;background:#f6f7f6;border-radius:6px}.sem{padding:40px;color:#888;background:#f3f3f3;border-radius:6px}.bts{display:flex;gap:16px;margin-top:16px}.bt{background:#195042;color:#fff;padding:10px 20px;border-radius:22px;font-size:15px;text-decoration:none}.bt:nth-child(2){background:#F39530}
.evo{margin-top:6px}.eix,.ev{display:grid;grid-template-columns:230px 1fr 60px;align-items:center;gap:10px}.eix{font-size:12px;color:#6b7a73;font-weight:700;border-bottom:1px solid #d9dedb;padding-bottom:4px;margin-bottom:4px;grid-template-columns:230px 1fr 1fr 1fr;grid-auto-flow:column}.eix span:nth-child(3){text-align:center}.eix span:nth-child(4){text-align:right}
.ev{height:29px;font-size:13px}.ev .n{text-align:right;color:#195042;font-weight:600}.ev .tr{height:15px;background:#eef2f0;border-radius:8px;overflow:hidden}.ev .tr i{display:block;height:15px;background:#079D56;border-radius:8px}.ev .v{font-weight:700;color:#195042}
.ev.tot{margin-top:8px;border-top:2px solid #F39530;padding-top:6px;height:36px}.ev.tot .v{font-size:20px;color:#F39530}
.chv{display:grid;grid-template-columns:480px 1fr;grid-template-rows:auto 1fr;column-gap:24px}.chv h2{grid-column:1/3;margin-bottom:0}.rosa{width:470px;height:470px;margin-top:-8px}.legc{font-size:12px;font-weight:600;color:#195042}.legc div{display:flex;align-items:center;gap:8px;margin:5px 0}.legc i{width:18px;height:12px;border-radius:2px}.legc small{display:block;margin-bottom:6px;color:#6b7a73;font-weight:400}
.tbc{border-collapse:collapse;font-size:12px;position:absolute;right:0;top:46px;width:330px}.tbc th{background:#195042;color:#fff;padding:3px 6px}.tbc td{padding:2px 8px;border-bottom:1px solid #e4e8e5;text-align:center}.tbc .tt td{background:#F39530;color:#fff;font-weight:700}.dir .legc{position:absolute;left:520px;top:470px;width:330px;display:grid;grid-template-columns:1fr 1fr;column-gap:12px}.legc small{grid-column:1/3}
.disc{position:absolute;left:46px;top:42px;margin:0;width:330px;color:#793F98;font-size:26px;font-weight:800;letter-spacing:.3px;text-transform:uppercase}.sbt{position:absolute;left:46px;top:110px;margin:0;color:#195042;font-size:18px;width:300px}.exc{position:absolute;left:46px;top:130px;width:1000px}
.par{position:absolute;left:46px;right:46px;top:128px;display:flex;gap:28px}.fo{flex:1}.im{position:relative;height:410px;background:#f2f4f3;border-radius:4px;display:flex;align-items:center;justify-content:center;overflow:hidden}.im img{width:100%;height:100%;object-fit:cover}
.tag{position:absolute;left:0;top:14px;background:#793F98;color:#fff;padding:3px 14px 3px 10px;font-size:13px;font-weight:700;border-radius:0 12px 12px 0}.fo p{margin:8px 0 0;font-size:15px;line-height:1.35;color:#195042}.fo p b{color:#793F98}
.impl2{position:absolute;left:46px;right:46px;top:150px;width:calc(100% - 92px);height:500px;object-fit:contain}
@media print{body{background:#fff}.bar0{display:none}.pg{margin:0}}</style></head><body>
<div class="bar0"><b>Relatório Mensal · ${esc(r.obra_nome)} · ${nomeComp(r.competencia)}</b><span style="flex:1"></span><span style="font-size:12px">Para baixar: Imprimir · destino “Salvar como PDF” · sem margens · ligar “Gráficos de segundo plano”</span><button onclick="window.print()">Imprimir / Salvar como PDF</button></div>${corpo}</body></html>`;
  w.document.open(); w.document.write(html); w.document.close();
};

/* ---------- acervo em ZIP (sem compactar, fotos originais) ---------- */
const CRC = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = t[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }; })();
async function zip(arqs) {
  const enc = new TextEncoder(), partes = [], central = []; let pos = 0; const d = new Date(), dt = ((d.getFullYear() - 1980) << 9 | (d.getMonth() + 1) << 5 | d.getDate()), tm = (d.getHours() << 11 | d.getMinutes() << 5 | (d.getSeconds() >> 1));
  for (const a of arqs) {
    const nome = enc.encode(a.nome), dados = new Uint8Array(await a.blob.arrayBuffer()), crc = CRC(dados), h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint16(10, tm, true); h.setUint16(12, dt, true); h.setUint32(14, crc, true); h.setUint32(18, dados.length, true); h.setUint32(22, dados.length, true); h.setUint16(26, nome.length, true); h.setUint16(28, 0, true);
    partes.push(h.buffer, nome, dados);
    const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true); c.setUint16(12, tm, true); c.setUint16(14, dt, true); c.setUint32(16, crc, true); c.setUint32(20, dados.length, true); c.setUint32(24, dados.length, true); c.setUint16(28, nome.length, true); c.setUint32(42, pos, true);
    central.push(c.buffer, nome); pos += 30 + nome.length + dados.length;
  }
  const tamC = central.reduce((s, x) => s + x.byteLength, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, arqs.length, true); e.setUint16(10, arqs.length, true); e.setUint32(12, tamC, true); e.setUint32(16, pos, true);
  return new Blob([...partes, ...central, e.buffer], { type: 'application/zip' });
}
RF.baixarAcervo = async (r) => {
  RF.msg('Montando o acervo…'); const arqs = []; let faltam = 0, i = 0; const nomes = new Set();
  const add = async (pasta, x) => { const b = await RF.db.get('foto', x.id), m = RF.fm[x.id] || {}; if (!b) { faltam++; return; } i++; let nome = `${pasta}/${pad(i)}_${safe(m.nome)}`; while (nomes.has(nome)) nome += '_'; nomes.add(nome); arqs.push({ nome, blob: b }); };
  await RF.carregarMeta(r);
  for (const d of r.disciplinas) if (!d.na) for (const f of d.fotos) await add('01_Relatorio/' + safe(d.nome), f);
  for (const f of r.visao || []) await add('02_Visao_geral', f);
  for (const f of r.avulsas || []) await add('03_Fotos_avulsas', f);
  if (!arqs.length) return RF.msg('Não há fotos para baixar.', 'aviso');
  const blob = await zip(arqs), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `Acervo - ${safe(r.obra_nome)} - ${r.competencia}${r.versao ? ' - ' + r.versao : ''}.zip`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  RF.msg(faltam ? `Acervo baixado, mas ${faltam} foto(s) estavam sem o arquivo original.` : `Acervo baixado: ${arqs.length} foto(s).`, faltam ? 'erro' : '');
};

/* ---------- ações comuns de uma linha ---------- */
const optsVers = rel => { const o = []; if (rel.status !== 'em_analise' && rel.status !== 'aprovado') o.push(['atual', 'Rascunho atual']); (rel.versoes || []).slice().reverse().forEach(v => o.push([v.v, 'Versão ' + v.v + (v.v === rel.aprovada_v ? ' ✔' : '')])); return o; };
async function historico(rel) {
  const obs = (rel.devolutiva || []).map(o => `<li>${o.corrigido ? '✔ ' : '⏳ '}<b>${esc(o.area)}</b> (${esc(o.versao)}): ${esc(o.disc_nome ? o.disc_nome + ' — ' : '')}${esc(o.texto)} <small>${fmtDH(o.em)}</small></li>`).join('');
  await RF.confirmar('Histórico · ' + rel.obra_nome + ' · ' + nomeComp(rel.competencia), `<ul class="hist">${(rel.historico || []).map(h => `<li>${fmtDH(h.quando)} — ${esc(h.quem)}: ${esc(h.acao)}${h.obs ? ' <i>(' + esc(h.obs) + ')</i>' : ''}</li>`).join('')}</ul>${obs ? '<b>Observações da análise</b><ul class="hist">' + obs + '</ul>' : ''}`, 'Fechar', { nao: ' ' });
}
async function abrirVersao(rel, v) { const w = window.open('', '_blank'); if (!w) return RF.msg('O navegador bloqueou a janela. Permita janelas deste site.', 'erro'); const r = await RF.versaoDe(rel, v); if (!r) { w.close(); return RF.msg('Versão não encontrada.', 'erro'); } await RF.abrirPdf(r, w); }
function ligarLinhas(A, extra) {
  A.onclick = async e => {
    if (extra && await extra(e)) return;
    const b = e.target.closest('[data-g]'); if (!b) return; const [acao, id] = [b.dataset.g, b.dataset.id], rel = await RF.db.get('rel', id); if (!rel) return;
    if (acao === 'abrir') return RF.abrirRel(rel.obra_id, rel.competencia, rel.status === 'rascunho' || rel.status === 'a_corrigir' ? rel.etapa : 7);
    if (acao === 'pdf') { const s = $(`select[data-vers="${id}"]`); return abrirVersao(rel, s ? s.value : 'atual'); }
    if (acao === 'zip') { const s = $(`select[data-vers="${id}"]`), r = await RF.versaoDe(rel, s ? s.value : 'atual'); return RF.baixarAcervo(r || rel); }
    if (acao === 'hist') return historico(rel);
    if (acao === 'analisar') { RF.s.rev = id; RF.s.revObs = []; return RF.render(); }
  };
}

/* ---------- CONSULTAR (RF-09) ---------- */
RF.gestao.consulta = async A => {
  RF.copiasConflito.clear(); const todos = (await RF.db.todos('rel')).sort((a, b) => b.competencia.localeCompare(a.competencia) || a.obra_nome.localeCompare(b.obra_nome, 'pt-BR'));
  if (RF.copiasConflito.size) RF.msg('Foram encontradas ' + RF.copiasConflito.size + ' cópia(s) de conflito do OneDrive na pasta dos relatórios (ignoradas): ' + [...RF.copiasConflito].slice(0, 3).join(', '), 'aviso');
  const f = RF.s.fc = RF.s.fc || { obra: '', mes: '', ano: '' };
  const lista = todos.filter(r => (!f.obra || r.obra_id == f.obra) && (!f.mes || +r.competencia.slice(5) === +f.mes) && (!f.ano || r.competencia.slice(0, 4) === String(f.ano)));
  const anos = [...new Set(todos.map(r => r.competencia.slice(0, 4)).concat([String(RF.hoje().getFullYear())]))].sort().reverse();
  A.innerHTML = `<div class="cartao"><h2 class="tit">Consultar relatórios</h2><p class="sub">Rascunhos, versões enviadas e aprovadas, por obra e mês. Cada versão guarda o seu PDF, as fotos, as observações e as datas.</p>
  <div class="filtros"><div><label class="cp">Obra</label><select id="fcObra"><option value="">Todas</option>${RF.obras.map(o => `<option value="${o.id}" ${o.id == f.obra ? 'selected' : ''}>${esc(o.nome)}</option>`).join('')}</select></div><div><label class="cp">Mês</label><select id="fcMes"><option value="">Todos</option>${MESES.map((m, i) => `<option value="${i + 1}" ${+f.mes === i + 1 ? 'selected' : ''}>${m}</option>`).join('')}</select></div><div><label class="cp">Ano</label><select id="fcAno"><option value="">Todos</option>${anos.map(a => `<option ${a === String(f.ano) ? 'selected' : ''}>${a}</option>`).join('')}</select></div></div>
  ${lista.length ? `<table class="t"><thead><tr><th>Obra</th><th>Competência</th><th>Situação</th><th>Versão</th><th>Alterado</th><th>Ver / baixar</th><th></th></tr></thead><tbody>${lista.map(r => `<tr><td><b>${esc(r.obra_nome)}</b></td><td>${nomeComp(r.competencia)}</td><td>${RF.selo(r.status)}${r.revisao_de ? '<br><small>revisão de ' + esc(r.revisao_de) + '</small>' : ''}${r.status === 'a_corrigir' ? '<br><small>' + RF.abertas(r).length + ' ponto(s)</small>' : ''}</td><td>${r.versao_atual || '—'}${r.aprovada && r.status !== 'aprovado' ? '<br><small>aprovada: ' + r.aprovada.v + '</small>' : ''}</td><td>${fmtDH(r.alterado_em)}<br><small>${esc(r.alterado_por)}</small></td>
  <td><select data-vers="${r.id}" style="width:auto;padding:4px 6px;font-size:12.5px">${optsVers(r).map(o => `<option value="${o[0]}">${esc(o[1])}</option>`).join('')}</select> <button class="btn peq" data-g="pdf" data-id="${r.id}">PDF</button> <button class="btn peq" data-g="zip" data-id="${r.id}">Fotos</button></td>
  <td><button class="btn peq pri" data-g="abrir" data-id="${r.id}">Abrir</button> <button class="btn peq" data-g="hist" data-id="${r.id}">Histórico</button></td></tr>`).join('')}</tbody></table>` : '<div class="vazio">Nenhum relatório encontrado com esses filtros.</div>'}</div>`;
  ['Obra', 'Mes', 'Ano'].forEach(k => $('#fc' + k).onchange = ev => { f[k.toLowerCase()] = ev.target.value; RF.render(); }); ligarLinhas(A);
};

/* ---------- ACOMPANHAMENTO (RF-10) ---------- */
RF.gestao.acomp = async A => {
  const h = RF.hoje(), f = RF.s.fa = RF.s.fa || { mes: h.getMonth() + 1, ano: h.getFullYear(), filtro: 'todas' }, comp = f.ano + '-' + pad(f.mes);
  const rels = {}; (await RF.db.todos('rel')).forEach(r => { if (r.competencia === comp) rels[r.obra_id] = r; });
  const disp = {}; RF.cfg.dispensas.filter(d => d.comp === comp).forEach(d => disp[d.obra_id] = d); const hojeS = h.getFullYear() + '-' + pad(h.getMonth() + 1) + '-' + pad(h.getDate());
  const linhas = RF.obras.map(o => {
    const r = rels[o.id], st = r ? r.status : 'nao', prazo = r ? r.prazo_inicial : RF.prazoDe(comp), env = r && r.primeiro_envio, atraso = !env && comp <= RF.compHoje() && hojeS > prazo ? Math.round((new Date(hojeS) - new Date(prazo)) / 864e5) : 0;
    let etapa = '—', quem = 'obra'; if (!r) etapa = 'Não iniciado'; else if (st === 'rascunho') { const antG = RF.s.ant; RF.s.ant = {}; const P = RF.pend(r); RF.s.ant = antG; const k = [3, 4, 5, 6].find(k => P[k].length); etapa = k ? RF.PASSOS[k - 1] : (RF.conferidoValido(r) ? 'Enviar para análise' : 'Conferir relatório'); } else if (st === 'a_corrigir') etapa = 'Corrigir ' + RF.abertas(r).length + ' ponto(s) da análise'; else if (st === 'em_analise') { const v = r.versoes[r.versoes.length - 1]; etapa = 'Análise: ' + v.areas.filter(a => !v.aprovacoes[a]).join(', '); quem = 'revisor'; } else { etapa = 'Concluído'; quem = ''; }
    return { o, r, st, prazo, env, atraso, etapa, quem, disp: disp[o.id], resp: (o.f || {}).engenheiro || '—' };
  });
  const base = linhas.filter(l => !l.disp), prev = comp > RF.compHoje() ? 0 : base.length, env = base.filter(l => l.env).length, apr = base.filter(l => l.st === 'aprovado').length;
  const vis = linhas.filter(l => f.filtro === 'todas' || (f.filtro === 'atraso' && l.atraso && !l.disp) || (f.filtro === 'obra' && l.quem === 'obra' && !l.disp) || (f.filtro === 'revisor' && l.quem === 'revisor'));
  A.innerHTML = `<div class="cartao"><h2 class="tit">Acompanhamento das entregas</h2><p class="sub">Todas as obras obrigadas no mês, mesmo as que não começaram. Rascunho e PDF gerado sem envio não contam como entrega.</p>
  <div class="filtros"><div><label class="cp">Mês</label><select id="faMes">${MESES.map((m, i) => `<option value="${i + 1}" ${f.mes === i + 1 ? 'selected' : ''}>${m}</option>`).join('')}</select></div><div><label class="cp">Ano</label><select id="faAno">${[h.getFullYear() - 2, h.getFullYear() - 1, h.getFullYear()].map(a => `<option ${a === f.ano ? 'selected' : ''}>${a}</option>`).join('')}</select></div>
  <div><label class="cp">Mostrar</label><select id="faFiltro">${[['todas', 'Todas as obras'], ['atraso', 'Só atrasadas'], ['obra', 'Pendência da obra'], ['revisor', 'Pendência do revisor']].map(x => `<option value="${x[0]}" ${f.filtro === x[0] ? 'selected' : ''}>${x[1]}</option>`).join('')}</select></div></div>
  <div class="indic"><div class="conta"><b>${env}/${prev}</b>enviados / previstos</div><div class="conta"><b>${apr}/${prev}</b>aprovados / previstos</div><div class="conta"><b>${base.filter(l => l.atraso).length}</b>obra(s) com envio atrasado</div></div>
  <table class="t"><thead><tr><th>Obra</th><th>Responsável</th><th>Prazo de envio</th><th>Última atualização</th><th>Etapa pendente</th><th>Situação</th><th>1º envio</th><th>Aprovação</th><th></th></tr></thead><tbody>${vis.map(l => `<tr><td><b>${esc(l.o.nome)}</b></td><td>${esc(l.resp)}</td><td>${fmtD(l.prazo)}${l.atraso && !l.disp ? `<br><span class="sel er">${l.atraso} dia(s) de atraso</span>` : ''}</td><td>${l.r ? fmtDH(l.r.alterado_em) : '—'}</td><td>${l.disp ? 'Dispensada: ' + esc(l.disp.motivo) : esc(l.etapa)}</td><td>${l.disp ? '<span class="sel cz">Dispensada</span>' : RF.selo(l.st)}</td><td>${fmtD(l.env)}</td><td>${fmtD(l.r && l.r.aprovado_em)}</td>
  <td>${l.r ? `<button class="btn peq" data-g="abrir" data-id="${l.r.id}">Abrir</button> <button class="btn peq" data-g="pdf" data-id="${l.r.id}">PDF</button> <button class="btn peq" data-g="hist" data-id="${l.r.id}">Histórico</button>` : ''}${RF.perfil() === 'gestor' ? (l.disp ? `<button class="btn peq" data-disp="${l.o.id}:desfazer">Desfazer dispensa</button>` : (l.r ? '' : `<button class="btn peq" data-disp="${l.o.id}:dispensar">Dispensar</button>`)) : ''}</td></tr>`).join('') || '<tr><td colspan="9" class="vazio">Nenhuma obra neste filtro.</td></tr>'}</tbody></table>
  <p class="sub" style="margin-top:10px">Prazo de envio: dia ${RF.cfg.prazo_dia} do mês seguinte (provisório, a homologar; muda em “Ajustes”). Responsável por serviço, além do da obra: ainda a definir.</p></div>`;
  ['Mes', 'Ano'].forEach(k => $('#fa' + k).onchange = ev => { f[k.toLowerCase()] = +ev.target.value; RF.render(); }); $('#faFiltro').onchange = ev => { f.filtro = ev.target.value; RF.render(); };
  ligarLinhas(A, async e => {
    const d = e.target.closest('[data-disp]'); if (d) {
      const [id, ac] = d.dataset.disp.split(':');
      if (ac === 'desfazer') { await RF.carregarCfg(); RF.cfg.dispensas = RF.cfg.dispensas.filter(x => !(x.obra_id == id && x.comp === comp)); try { await RF.gravarCfg(); } catch (er) { RF.msg('Não foi possível gravar: ' + (er.message || er), 'erro'); } RF.render(); return true; }
      const c = await RF.confirmar('Dispensar obra', `<p>${esc(RF.obra(id).nome)} não precisará entregar o relatório de ${nomeComp(comp)}. Ela sai da conta de “previstos”.</p><textarea data-campo="motivo" placeholder="Motivo da dispensa"></textarea>`, 'Dispensar', { valida: v => v.motivo.trim() ? '' : 'Escreva o motivo.' });
      if (!c) return true; await RF.carregarCfg(); RF.cfg.dispensas.push({ obra_id: +id, comp, motivo: c.motivo.trim(), por: RF.quem(), em: iso() }); try { await RF.gravarCfg(); } catch (er) { RF.msg('Não foi possível gravar: ' + (er.message || er), 'erro'); } RF.render(); return true;
    }
    return false;
  });
};

/* ---------- ANÁLISE (RF-13) ---------- */
RF.gestao.analise = async A => {
  if (RF.s.rev) return revisao(A);
  const area = RF.areaDoPerfil(), todos = (await RF.db.todos('rel')).filter(r => r.status === 'em_analise').sort((a, b) => a.competencia.localeCompare(b.competencia));
  const linhas = todos.map(r => { const v = r.versoes[r.versoes.length - 1], falta = v.areas.filter(a => !v.aprovacoes[a]); return { r, v, falta, minha: area && falta.includes(area) }; });
  A.innerHTML = `<div class="cartao"><h2 class="tit">Análise dos relatórios</h2><p class="sub">${area ? `Você analisa como <b>${esc(area)}</b>.` : 'Como gestor você acompanha, mas quem aprova ou devolve é a área revisora.'} Áreas exigidas hoje: <b>${esc(RF.cfg.areas.join(' e '))}</b> (muda em “Ajustes”).</p>
  ${linhas.length ? `<table class="t"><thead><tr><th>Obra</th><th>Competência</th><th>Versão</th><th>Enviado</th><th>Falta aprovar</th><th></th></tr></thead><tbody>${linhas.map(l => `<tr><td><b>${esc(l.r.obra_nome)}</b></td><td>${nomeComp(l.r.competencia)}</td><td>${l.v.v}</td><td>${fmtDH(l.v.enviado_em)}<br><small>${esc(l.v.enviado_por)}</small></td><td>${esc(l.falta.join(', '))}</td><td>${l.minha ? `<button class="btn peq pri" data-g="analisar" data-id="${l.r.id}">Analisar</button>` : `<button class="btn peq" data-g="analisar" data-id="${l.r.id}">Ver</button>`}</td></tr>`).join('')}</tbody></table>` : '<div class="vazio">Nenhum relatório esperando análise.</div>'}</div>`;
  ligarLinhas(A);
};
async function revisao(A) {
  const rel = await RF.db.get('rel', RF.s.rev); if (!rel || rel.status !== 'em_analise') { RF.s.rev = null; RF.msg('Esse relatório não está mais em análise.', 'aviso'); return RF.render(); }
  const ver = rel.versoes[rel.versoes.length - 1], snap = await RF.db.get('versao', rel.id + '#' + ver.v).catch(() => null); if (!snap) { RF.s.rev = null; RF.msg('A versão enviada ainda não chegou neste computador (o OneDrive pode estar sincronizando). Tente novamente em alguns minutos.', 'aviso'); return RF.render(); } await RF.carregarMeta(snap);
  const area = RF.areaDoPerfil(), pode = area && ver.areas.includes(area) && !ver.aprovacoes[area], obs = RF.s.revObs = RF.s.revObs || [];
  const bt = (passo, disc, foto) => pode ? `<button class="btn peq lar" data-ap="${passo}|${disc || ''}|${foto || ''}">⚑ Apontar</button>` : '';
  const dec = (ver.decisoes || []).map(d => `<li>${fmtDH(d.em)} — ${esc(d.area)}: ${esc(d.decisao)}</li>`).join('');
  const bloco = snap.disciplinas.filter(d => !d.na).map(d => `<div class="revdisc"><h4>${esc(d.nome)} — ${d.pct == null ? '—' : fmtN(d.pct, 1) + '%'}${d.sem_atividade ? ' <small>(sem atividade)</small>' : ''} ${bt(4, d.id)}</h4><div class="revfotos">${d.fotos.map(x => `<figure><img src="${esc((RF.fm[x.id] || {}).thumb || '')}"><figcaption>${esc(x.desc || '')}</figcaption>${bt(4, d.id, x.id)}</figure>`).join('')}</div></div>`).join('');
  A.innerHTML = `<div class="cartao"><div class="cab"><div class="t">${esc(rel.obra_nome)} <span>•</span> ${nomeComp(rel.competencia)} · versão ${ver.v}</div><button class="btn peq" id="rvVoltar">← Voltar à lista</button></div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px"><button class="btn pri" id="rvPdf">📄 Ver PDF</button><button class="btn" id="rvZip">🗜 Fotos originais (ZIP)</button><button class="btn" id="rvHist">Histórico</button></div>
  ${!pode ? `<div class="estado aviso">Você só está vendo: ${area ? 'sua área já decidiu esta versão.' : 'seu perfil não decide.'}</div>` : ''}${dec ? `<ul class="hist">${dec}</ul>` : ''}
  <div class="revdisc"><h4>Chuvas — ${fmtN(RF.totalChuva(snap), 1) || 0} mm no mês ${bt(3)}</h4>${RF.svgMapa(snap)}</div>${bloco}
  <div class="revdisc"><h4>Visão geral ${bt(5)}</h4><div class="revfotos">${snap.visao.map(x => `<figure><img src="${esc((RF.fm[x.id] || {}).thumb || '')}"><figcaption>${esc(x.desc || '')}</figcaption>${bt(5, '', x.id)}</figure>`).join('') || (snap.visao_excecao ? '<i>' + esc(snap.visao_excecao) + '</i>' : '—')}</div></div>
  <div class="obsbox"><b>Pontos que você apontou (${obs.length})</b><ul id="rvObs">${obs.map((o, i) => `<li>${esc(o.disc_nome ? o.disc_nome + ' — ' : '')}${esc(o.texto)} <button class="btn peq" data-rm="${i}">remover</button></li>`).join('') || '<li style="list-style:none;color:var(--cz)">Nenhum ainda.</li>'}</ul></div>
  ${pode ? `<div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn pri" id="rvAprova">✔ Aprovar (${esc(area)})</button><button class="btn perigo" id="rvDevolve">↩ Devolver para correção</button></div>` : ''}</div>`;
  $('#rvVoltar').onclick = () => { RF.s.rev = null; RF.render(); }; $('#rvPdf').onclick = () => abrirVersao(rel, ver.v); $('#rvZip').onclick = () => RF.baixarAcervo(Object.assign({}, snap, { versao: ver.v })); $('#rvHist').onclick = () => historico(rel);
  A.onclick = async e => {
    const a = e.target.closest('[data-ap]'), rm = e.target.closest('[data-rm]');
    if (rm) { obs.splice(+rm.dataset.rm, 1); return RF.render(); }
    if (a) { const [passo, disc, foto] = a.dataset.ap.split('|'), d = snap.disciplinas.find(x => x.id === disc); const c = await RF.confirmar('Apontar ponto', `<p>${foto ? 'Foto de ' : ''}${esc(d ? d.nome : RF.PASSOS[passo - 1])}</p><textarea data-campo="texto" placeholder="O que precisa ser corrigido?"></textarea>`, 'Registrar', { valida: v => v.texto.trim() ? '' : 'Escreva a observação.' }); if (!c) return; obs.push({ passo: +passo, disc_id: disc || null, disc_nome: d ? d.nome : null, foto_id: foto || null, texto: c.texto.trim() }); return RF.render(); }
    const fresco = async () => { const r = await RF.db.get('rel', rel.id); return r && r.status === 'em_analise' && (r.rev || 0) === (rel.rev || 0) ? r : null; };
    if (e.target.closest('#rvAprova')) {
      if (obs.length) return RF.msg('Você tem pontos apontados. Devolva para correção ou remova os pontos antes de aprovar.', 'aviso');
      const c = await RF.confirmar('Aprovar relatório', `<p>Aprovar a versão ${ver.v} pela área <b>${esc(area)}</b>?</p>`, 'Aprovar'); if (!c) return; const r = await fresco(); if (!r) { RF.msg('O relatório mudou enquanto você analisava. Abra de novo.', 'erro'); RF.s.rev = null; return RF.render(); }
      const v = r.versoes[r.versoes.length - 1]; v.aprovacoes[area] = { por: RF.quem(), em: iso() }; v.decisoes.push({ area, decisao: 'Aprovado', por: RF.quem(), em: iso() }); RF.hist(r, 'Aprovado pela área ' + area + ' (' + v.v + ')');
      if (v.areas.every(x => v.aprovacoes[x])) { r.status = 'aprovado'; r.aprovado_em = iso(); r.aprovada = { v: v.v, em: r.aprovado_em }; r.aprovada_v = v.v; RF.hist(r, 'Relatório aprovado por todas as áreas (' + v.v + ')'); }
      try { await RF.salvar(r); } catch (er) { RF.msg(er.conflito ? 'Outra pessoa decidiu sobre este relatório ao mesmo tempo. Abra de novo e confira antes de aprovar.' : 'Não foi possível gravar a aprovação: ' + (er.message || er), 'erro'); RF.s.rev = null; return RF.render(); }
      RF.msg(r.status === 'aprovado' ? 'Relatório aprovado.' : 'Sua aprovação foi registrada. Falta: ' + v.areas.filter(x => !v.aprovacoes[x]).join(', ') + '.'); RF.s.rev = null; return RF.render();
    }
    if (e.target.closest('#rvDevolve')) {
      if (!obs.length) return RF.msg('Para devolver, aponte ao menos um ponto a corrigir.', 'aviso');
      const c = await RF.confirmar('Devolver para correção', `<p>Devolver a versão ${ver.v} com ${obs.length} ponto(s) para a obra corrigir?</p>`, 'Devolver'); if (!c) return; const r = await fresco(); if (!r) { RF.msg('O relatório mudou enquanto você analisava. Abra de novo.', 'erro'); RF.s.rev = null; return RF.render(); }
      const v = r.versoes[r.versoes.length - 1]; obs.forEach(o => r.devolutiva.push(Object.assign({ id: 'o' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), versao: v.v, area, por: RF.quem(), em: iso(), corrigido: false }, o)));
      v.decisoes.push({ area, decisao: 'Devolvido (' + obs.length + ' ponto/s)', por: RF.quem(), em: iso() }); r.status = 'a_corrigir'; r.conferido = null; r.pdf = null; r.etapa = 7; RF.hist(r, 'Devolvido para correção pela área ' + area + ' (' + v.v + ')');
      try { await RF.salvar(r); } catch (er) { RF.msg(er.conflito ? 'Outra pessoa decidiu sobre este relatório ao mesmo tempo. Abra de novo e confira.' : 'Não foi possível gravar a devolução: ' + (er.message || er), 'erro'); RF.s.rev = null; return RF.render(); }
      RF.msg('Devolvido para correção.'); RF.s.rev = null; return RF.render();
    }
  };
}

/* ---------- AJUSTES ---------- */
RF.gestao.ajustes = async A => {
  const c = RF.cfg;
  A.innerHTML = `<div class="cartao"><h2 class="tit">Ajustes</h2><p class="sub">Regras que a Produção pode mudar sem mexer no código. O que está aqui vale para todos os relatórios abertos depois da mudança.</p>
  <div class="linha l2"><div><label class="cp" for="ajPrazo">Dia limite de envio (do mês seguinte)</label><input type="number" id="ajPrazo" min="1" max="28" value="${c.prazo_dia}"><small style="color:var(--cz)">Provisório: a homologar. O prazo de cada relatório guarda a data de quando ele foi aberto.</small></div>
  <div><label class="cp">Áreas que precisam aprovar</label><label class="ck" style="margin:4px 0"><input type="checkbox" id="ajQ" ${c.areas.includes('Qualidade') ? 'checked' : ''}>Qualidade</label><label class="ck" style="margin:4px 0"><input type="checkbox" id="ajPC" ${c.areas.includes('Planejamento e Controle') ? 'checked' : ''}>Planejamento e Controle</label><small style="color:var(--cz)">Vale para as próximas versões enviadas.</small></div></div>
  <h3 style="color:var(--verde);margin-top:18px">Quem pode atuar em cada papel</h3><p class="sub">Um e-mail por linha (o mesmo do login). Lista vazia = qualquer pessoa com acesso ao módulo pode escolher esse papel. O engenheiro é sempre liberado.</p>
  <div class="linha l3"><div><label class="cp" for="ajRQ">Revisores · Qualidade</label><textarea id="ajRQ" rows="4">${esc((c.revisores['Qualidade'] || []).join(String.fromCharCode(10)))}</textarea></div>
  <div><label class="cp" for="ajRP">Revisores · Planejamento e Controle</label><textarea id="ajRP" rows="4">${esc((c.revisores['Planejamento e Controle'] || []).join(String.fromCharCode(10)))}</textarea></div>
  <div><label class="cp" for="ajG">Gestores</label><textarea id="ajG" rows="4">${esc((c.gestores || []).join(String.fromCharCode(10)))}</textarea></div></div>
  <div style="margin-top:14px"><button class="btn pri" id="ajSalvar">Salvar ajustes</button></div>
  <hr style="margin:22px 0;border:0;border-top:1px solid #e4e8e5"><h3 style="color:var(--verde)">Onde ficam os dados</h3><p class="sub">Na pasta da equipe: Banco de dados › Produção › Relatório Fotográfico de Obra${RF.arm.teste ? ' › <b>_teste</b> (modo de teste)' : ''}. Um arquivo por relatório (pasta <i>relatorios</i>), uma cópia fixa de cada versão enviada (<i>versoes</i>) e as fotos originais por obra e mês (<i>fotos</i>).</p></div>`;
  $('#ajSalvar').onclick = async () => { const a = []; if ($('#ajQ').checked) a.push('Qualidade'); if ($('#ajPC').checked) a.push('Planejamento e Controle'); if (!a.length) return RF.msg('Escolha ao menos uma área revisora.', 'aviso'); const p = +$('#ajPrazo').value; if (!(p >= 1 && p <= 28)) return RF.msg('O dia limite precisa ficar entre 1 e 28.', 'aviso'); const lista = id => [...new Set($(id).value.split(/[\s,;]+/).map(x => x.trim().toLowerCase()).filter(x => x.includes('@')))];
    const gs = lista('#ajG'), em = RF.email(); if (gs.length && em && !RF.arm.teste && !gs.includes(em)) return RF.msg('Inclua o seu e-mail na lista de gestores; senão você perde o acesso a esta aba.', 'aviso');
    await RF.carregarCfg(); const c2 = RF.cfg; c2.areas = a; c2.prazo_dia = p; c2.revisores = { 'Qualidade': lista('#ajRQ'), 'Planejamento e Controle': lista('#ajRP') }; c2.gestores = gs;
    try { await RF.gravarCfg(); } catch (e) { return RF.msg('Não foi possível salvar: ' + (e.message || e), 'erro'); } RF.ajustarPerfis(); RF.msg('Ajustes salvos.'); };
};

/* ---------- ATALHO DE TESTE (só na cópia de teste; sai antes de publicar) ---------- */
RF.atalho = async n => { if (RF.preparando) return; RF.preparando = true; try { await atalho(n); if (n >= 9 && RF.s.rel && RF.s.rel.status === 'rascunho') await RF.enviar(RF.s.rel, true); } finally { RF.preparando = false; } };
async function atalho(n) {
  const obraId = RF.s.obraId, comp = RF.s.ano + '-' + pad(RF.s.mes), obra = RF.obra(obraId);
  if (comp > RF.compHoje()) return RF.msg('Escolha o mês atual ou um mês anterior.', 'aviso');
  let rel = await RF.carregarRel(obraId, comp);
  // modo de teste: um relatório já enviado/aprovado desta obra e mês é trocado por um novo (o teste pode ser repetido)
  if (rel && rel.status !== 'rascunho') { if(window.UCDEMO) { RF.msg('Já existe um relatório enviado para esta obra e mês. Escolha outra competência para criar um exemplo.', 'aviso'); return; } rel = null; }
  if (!rel) rel = RF.novoRel(obra, comp);
  const mk = (txt, cor) => new Promise(ok => { const c = document.createElement('canvas'); c.width = 960; c.height = 720; const x = c.getContext('2d'); x.fillStyle = cor; x.fillRect(0, 0, 960, 720); x.fillStyle = 'rgba(255,255,255,.9)'; x.font = 'bold 54px sans-serif'; x.fillText(txt, 50, 330); x.font = '30px sans-serif'; x.fillText(obra.nome + ' · ' + comp, 50, 390); c.toBlob(b => ok(new File([b], safe(txt) + '.jpg', { type: 'image/jpeg', lastModified: Date.now() })), 'image/jpeg', .8); });
  const cores = ['#2F6E5A', '#a0522d', '#3a6ea5', '#7a5c99', '#b8730e', '#5c7f3a'];
  RF.msg('Preparando o relatório de exemplo…');
  if (n >= 4) { rel.chuva = {}; for (let d = 1; d <= diasMes(comp); d++) { if (RF.diaFuturo(comp, d)) continue; rel.chuva[d] = d === 3 ? { m: 'f', t: 'm', n: 'b', mm: 18.5, just: '' } : { m: 'b', t: 'b', n: 'b', mm: 0, just: '' }; } }
  if (n >= 5) { rel.pct_obra = 42; for (let i = 0; i < rel.disciplinas.length; i++) { const d = rel.disciplinas[i]; d.na = false; d.sem_atividade = false; d.pct = Math.min(100, 12 + i * 8); d.fotos = []; const q = i === 0 ? 2 : 1, fs = []; for (let k = 0; k < q; k++) fs.push(await mk(d.nome + ' ' + (k + 1), cores[(i + k) % cores.length])); const r = await RF.addFotos(rel, fs); r.ok.forEach((m, k) => d.fotos.push({ id: m.id, desc: 'Serviço de exemplo de ' + d.nome.toLowerCase() + ' (foto ' + (k + 1) + ')' })); } }
  if (n >= 6) { const r = await RF.addFotos(rel, [await mk('Visão aérea', '#3a6ea5')]); rel.visao = r.ok.map(m => ({ id: m.id, desc: 'Visão geral da obra neste mês' })); }
  if (n >= 7) { const r = await RF.addFotos(rel, [await mk('Avulsa 1', '#555'), await mk('Avulsa 2', '#777')]); rel.avulsas = r.ok.map(m => ({ id: m.id })); rel.avulsas_ok = true; rel.sem_avulsas = false; }
  if (n >= 8) rel.conferido = { por: RF.quem(), em: iso(), sig: RF.assin(rel) };
  if (n >= 9) rel.pdf = { sig: RF.assin(rel), em: iso() };
  const etp = Math.min(n, 8); rel.etapa = etp; rel.etapa_max = etp; RF.hist(rel, n >= 9 ? 'Preparado com dados de exemplo para envio (atalho de teste)' : 'Preparado com dados de exemplo até a etapa ' + n + ' (atalho de teste)');
  try { await RF.salvar(rel, true); } catch (e) { return RF.msg('Não foi possível preparar: ' + (e.message || e), 'erro'); }
  await RF.abrirRel(obraId, comp, etp);
}
})();
