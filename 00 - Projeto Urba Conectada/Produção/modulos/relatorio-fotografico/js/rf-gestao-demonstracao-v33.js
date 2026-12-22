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
const listas = r => { const a = []; (r.disciplinas || []).forEach(d => { d.fotos.forEach(f => a.push(f.id)); }); (r.visao || []).forEach(f => a.push(f.id)); return a; };
const safe = t => String(t || 'foto').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w.\- ]+/g, '_').trim().slice(0, 60);

/* ---------- PDF (RF-07): formato do modelo "Relatório Mensal" (14/12/2026) ----------
   Apresentação 16:9 (13,33 x 7,5 pol.), uma página por tela: capa · informações · evolução física · mapa de chuvas ·
   fotos (2 por página, "Imagem NN" numeradas do começo ao fim) · visão geral · implantação · contracapa.
   Abre numa janela para Imprimir › Salvar como PDF (destino sem margens, "Gráficos de segundo plano" ligado). */
const PAINEL_GESTAO = 'https://app.powerbi.com/groups/me/reports/2d481631-0212-44c1-84c8-b6152c379d09/ReportSection545910e0b12458ad8ee7?experience=power-bi';   // painel de gestão (Power BI), igual para todas as obras; a ficha da obra pode trazer o seu em link_painel
RF.abrirPdf = async (relOrSnap, w, arquivar) => {
  const r = relOrSnap, urls = {}; await RF.carregarMeta(r);
  for (const id of [...new Set(RF.idsPdf(r))]) { const b = await RF.db.get('foto', id); if (b) urls[id] = URL.createObjectURL(b); else if(arquivar) throw new Error('Falta uma foto para gerar o PDF aprovado.'); }
  const dfx = RF.dadosFixos(RF.obra(r.obra_id)), f = dfx.f || {}, abs = u => new URL(u, location.href).href;
  const logo = abs('../../../Planejamento e Controle/assets/urba-logo-cor.svg'), logoBranco = abs('../../../Planejamento e Controle/assets/urba-logo-branco.svg'), mrv = abs('../../../Planejamento e Controle/assets/mrv-co-branco.svg');
  const mesAno = nomeComp(r.competencia).split(' de ')[0].toUpperCase() + '/' + r.competencia.slice(0, 4);
  const local = [f.cidade, f.uf].filter(Boolean).join('/ ');
  const area = v => v ? fmtN(v, 0) + ' m²' : '—';
  const lateral = `<div class="lat"><h3>Informações do<br>Empreendimento</h3>
    <p><b>Área do empreendimento:</b> ${area(f.area_total)}</p><p><b>Área útil:</b> ${area(f.area_util)}</p>
    <p><b>Quantidade de Lotes:</b> ${f.lotes ? fmtN(f.lotes, 0) + ' Und.' : '—'}</p><p><b>Tipo:</b> ${esc(f.tipologia || '—')}</p></div>`;
  const moldura = (corpo, extra) => `<section class="pg ${extra || ''}"><svg class="curva" viewBox="0 0 200 120"><path d="M0 0 C60 0 80 30 200 20 M0 18 C50 18 70 48 200 38"/></svg><img class="lg" src="${logo}">${corpo}</section>`;
  const botao = (txt, url) => url ? `<a class="bt" href="${esc(url)}">${esc(txt)}</a>` : `<span class="bt">${esc(txt)}</span>`;
  /* Capa e encerramento institucionais, com dados dinâmicos. */
  const arte='<svg class="brand-art" viewBox="0 0 1280 720" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="1280" height="720" fill="#184C40"/><path d="M860 -40H1320V760H890Q810 760 754 690L572 474Q524 416 574 358L811 32Q838 -4 860 -40Z" fill="#20594A"/><path d="M1060 -84 1430 282V690Q1430 754 1366 754H823Q759 754 759 690V291Q759 255 786 228Z" fill="#28614F"/><path d="M1110 -98 1448 242Q1475 270 1475 308V668Q1475 746 1397 746H835Q757 746 757 668V306Q757 269 784 242Z" fill="none" stroke="#F39530" stroke-width="2.6"/><path d="M1162 -76 1480 242Q1507 270 1507 307V706Q1507 784 1429 784H900Q822 784 822 706V309Q822 272 849 245Z" fill="none" stroke="#F39530" stroke-width="1" opacity=".66"/><g opacity=".18" stroke="#C9DECE" stroke-width="1.2" fill="none"><path d="M904 315H1168L1265 412V640H895V420H1033V640M895 475H1265M895 530H1265M895 585H1265M1098 315V640M1168 315V640M1233 380V640"/><path d="M916 330V405H1018V330ZM1048 330H1084V405H1048ZM1113 330H1154V405H1113Z"/></g><path d="M0 719H1280" stroke="#F39530" stroke-width="3"/></svg>';
  const marcas='<div class="brand-top"><img src="'+logoBranco+'" alt="Urba"><span>PRODUÇÃO CONECTADA</span></div><div class="brand-foot"><span>RELATÓRIO MENSAL DE OBRA</span><img src="'+mrv+'" alt="MRV&amp;CO"></div>';
  const dadosMarca='<div class="brand-meta"><div><small>EMPREENDIMENTO</small><b>'+esc(r.obra_nome)+'</b></div><div><small>COMPETÊNCIA</small><b>'+esc(mesAno)+'</b></div>'+(local?'<div><small>LOCALIZAÇÃO</small><b>'+esc(local.toLocaleUpperCase('pt-BR'))+'</b></div>':'')+'</div>';
  const folhaMarca=final=>'<section class="pg brand-page '+(final?'brand-end':'brand-cover')+'">'+arte+marcas+(final?'<div class="brand-content"><div class="brand-kicker">ENCERRAMENTO · REGISTRO MENSAL</div><h1>Qualidade que<br><em>comprova.</em></h1><p>O registro de hoje preserva<br>o histórico de cada obra.</p>'+dadosMarca+'</div>':'<div class="brand-content"><div class="brand-kicker">ENGENHARIA · REGISTRO MENSAL</div><h1>Relatório<br><em>Fotográfico</em><br>de Obra</h1><p>Evolução física e evidências do mês.</p>'+dadosMarca+'</div>')+'</section>';
  /* 1 capa */
  let corpo=folhaMarca(false);
  /* 2 informações do empreendimento */
  corpo += moldura(`${lateral}<div class="dir">${f.link_imagem ? `<img class="impl" referrerpolicy="no-referrer" src="${esc(f.link_imagem)}" onerror="this.outerHTML='<div class=&quot;sem&quot;>Imagem da implantação indisponível (o endereço cadastrado não abre nesta rede). Cadastre outro link na ficha da obra.</div>'">` : '<div class="sem">Implantação ainda não cadastrada.</div>'}<div class="bts">${botao('Conheça o empreendimento (Site Urba)', f.link_site)}${botao('Painel de Gestão', f.link_painel || PAINEL_GESTAO)}</div></div>`);
  /* 3 evolução física */
  const todas = r.disciplinas, ds = todas.filter(d => !d.na), vals = ds.filter(d => d.pct != null && d.pct !== '').map(d => +d.pct);
  const comparar=ds.some(d=>d.base_fisica);
  const linhasEvo = todas.map(d => { const p = d.na || d.pct == null || d.pct === '' ? null : Math.min(100, +d.pct); return `<div class="ev"><span class="n">${esc(d.nome)}</span><span class="tr">${p == null ? '' : `<i style="width:${p}%;background:${p===100?'#2c805f':'#F0A202'}"></i>`}</span><span class="v">${p == null ? '' : fmtN(p, 4) + '%'}</span>${comparar ? '<span class="ganho">'+(RF.variacaoFisica(d)||'—')+'</span>' : ''}</div>`; }).join('');
  corpo += moldura(`${lateral}<div class="dir"><h2>Evolução Física do<br>Empreendimento</h2><div class="evo${comparar?' comparada':''}">${comparar?'<div class="ev titulos"><span class="n">Disciplinas</span><span>Progresso físico</span><span>Acum.</span><span>Variação</span>':'<div class="eix"><span>Disciplinas</span><span>0%</span><span>50%</span><span>100%</span>'}</div>${linhasEvo}</div></div>`);
  /* 4 mapa de chuvas: uma leitura por dia, sem classificação por período */
  const nd=diasMes(r.competencia), ano=+r.competencia.slice(0,4), mes=+r.competencia.slice(5), off=new Date(ano,mes-1,1).getDay();
  let cal=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map(d=>'<div class="pdf-ch-dia">'+d+'</div>').join('');
  for(let i=0;i<off;i++)cal+='<div></div>';
  for (let d=1; d<=nd; d++) {
    const n=RF.mmConsiderado(r,d), cor=RF.corChuva(n), cond=RF.condicaoDia(r,d);
    const marca=cond ? `<span class="pdf-campo ${cond.classe}">${cond.sigla}</span>` : '';
    cal+=`<div class="pdf-ch-cel" style="background:${cor};color:${n>25?'#fff':'#195042'}"><small>${d}${marca}</small><b>${n===null?'—':fmtN(n,2)}</b></div>`;
  }
  const rc=RF.resumoChuva(r), campo=RF.resumoCampo(r);
  const indicadores = campo.informados ? `
    <span><small>Praticáveis</small><b>${campo.praticaveis}</b></span>
    <span><small>Impraticáveis</small><b>${campo.impraticaveis}</b></span>
    <span><small>Por reflexo de chuva</small><b>${campo.reflexos}</b></span>` : '';
  const legenda = campo.informados ? `<div class="pdf-ch-leg"><b>P</b> Praticável · <b>S</b> Sem expediente · Sem letra indica condição não informada.<br>
    <b>Impraticável</b> &nbsp; <b>R</b> Reflexo de chuva anterior · <b>C</b> Chuva do dia · <b>I</b> Outro motivo</div>` : '';
  corpo+=moldura(`<div class="dir pdf-ch"><h2>Mapa de Chuvas</h2><div class="pdf-ch-kpis"><span><small>Acumulado do mês</small><b>${fmtN(rc.total,2)} mm</b></span><span><small>Dias com chuva</small><b>${rc.chuva}</b></span>${indicadores}</div><div class="pdf-ch-grid">${cal}</div><div class="pdf-ch-leg">Leitura diária em mm · 0 = sem chuva · — = sem leitura ou dia futuro</div>${legenda}</div>`+lateral);
  /* fotos: numeração contínua */
  let n = 0;
  const foto = x => { n++; const nn = pad(n); return `<div class="fo"><div class="im">${urls[x.id] ? `<img src="${urls[x.id]}">` : '<i>arquivo original não encontrado</i>'}<span class="tag">Imagem ${nn}</span></div><p><b>Imagem ${nn}</b><br>${esc(RF.maiusculo(x.desc || ''))}</p></div>`; };
  const paginas = (titulo, lista) => { let h = ''; for (let i = 0; i < lista.length; i += 2) h += moldura(`<h2 class="disc">${esc(titulo)}</h2><div class="par">${lista.slice(i, i + 2).map(foto).join('')}</div>`); return h; };
  todas.filter(d => d.fotos.length).forEach(d => { corpo += paginas(d.nome, d.fotos); });
  if ((r.visao || []).length) corpo += paginas('OBRA', r.visao.map((f,i)=>({...f,desc:RF.legendaVisao(f,i)}))); else if (r.visao_excecao) corpo += moldura(`<h2 class="disc">OBRA</h2><p class="exc">${esc(RF.maiusculo(r.visao_excecao))}</p>`);
  /* visão geral da implantação */
  corpo += moldura(`<h2 class="disc">OBRA</h2><p class="sbt">Visão geral da implantação do empreendimento</p>${f.link_imagem ? `<img class="impl2" referrerpolicy="no-referrer" src="${esc(f.link_imagem)}" onerror="this.outerHTML='<div class=&quot;sem&quot;>Imagem da implantação indisponível (o endereço cadastrado não abre nesta rede). Cadastre outro link na ficha da obra.</div>'">` : '<div class="sem">Implantação ainda não cadastrada.</div>'}`);
  /* contracapa */
  corpo += folhaMarca(true);
  const html = `<!doctype html><html lang="pt-BR">\n<!-- MRV-CLASSIFICACAO: USO-INTERNO -->\n<head><meta charset="utf-8"><meta name="mrv-classificacao" content="uso-interno"><title>${esc(mesAno.replace('/', '.'))} - Relatório Mensal - ${esc(r.obra_nome)}</title><style>
@page{size:A4 landscape;margin:0}*{box-sizing:border-box}html,body{margin:0}body{font-family:'Segoe UI',Arial,sans-serif;color:#2b2b2b;background:#dfe4e2;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.bar0{position:sticky;top:0;background:#195042;color:#fff;padding:10px 16px;display:flex;gap:12px;align-items:center;z-index:5}.bar0 button{background:#F39530;border:0;border-radius:8px;padding:8px 16px;font-weight:700;cursor:pointer}
.pg{width:1280px;height:720px;margin:14px auto;background:#fff;position:relative;overflow:hidden;page-break-after:always;break-after:page}
.cheia{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.capaTx{position:absolute;right:60px;top:430px;width:560px;display:flex;flex-direction:column;gap:2px;color:#195042;font-size:24px;font-weight:600}.capaTx b{font-size:20px;color:#F39530;font-weight:700;text-transform:uppercase;margin-bottom:6px}
.curva{position:absolute;right:0;top:0;width:240px;fill:none;stroke:#F39530;stroke-width:1.4}.lg{position:absolute;right:42px;bottom:26px;height:38px}
.lat{position:absolute;left:46px;top:70px;width:290px;color:#195042;border-right:3px solid #F39530;padding-right:20px;height:480px}.lat h3{margin:0 0 26px;font-size:25px;line-height:1.2;color:#195042}.lat p{margin:0 0 16px;font-size:15px;line-height:1.35}
.dir{position:absolute;left:380px;right:50px;top:60px;bottom:70px}h2{margin:0 0 14px;font-size:27px;color:#195042;line-height:1.15}
.impl{width:100%;height:470px;object-fit:contain;background:#f6f7f6;border-radius:6px}.sem{padding:40px;color:#888;background:#f3f3f3;border-radius:6px}.bts{display:flex;gap:16px;margin-top:16px}.bt{background:#195042;color:#fff;padding:10px 20px;border-radius:22px;font-size:15px;text-decoration:none}.bt:nth-child(2){background:#F39530}
.evo{margin-top:6px}.eix,.ev{display:grid;grid-template-columns:230px 1fr 60px;align-items:center;gap:10px}.eix{font-size:12px;color:#6b7a73;font-weight:700;border-bottom:1px solid #d9dedb;padding-bottom:4px;margin-bottom:4px;grid-template-columns:230px 1fr 1fr 1fr;grid-auto-flow:column}.eix span:nth-child(3){text-align:center}.eix span:nth-child(4){text-align:right}
.comparada .ev{grid-template-columns:215px 1fr 68px 100px}.ev.titulos{border-bottom:1px solid #ccdcd4;color:#195042;font-weight:bold}.ev .ganho{color:#195042;font-weight:600}.ev{height:29px;font-size:13px}.ev .n{text-align:right;color:#195042;font-weight:600}.ev .tr{height:15px;background:#eef2f0;border-radius:8px;overflow:hidden}.ev .tr i{display:block;height:15px;background:#079D56;border-radius:8px}.ev .v{font-weight:700;color:#195042}
.ev.tot{margin-top:8px;border-top:2px solid #F39530;padding-top:6px;height:36px}.ev.tot .v{font-size:20px;color:#F39530}
.chv{display:grid;grid-template-columns:480px 1fr;grid-template-rows:auto 1fr;column-gap:24px}.chv h2{grid-column:1/3;margin-bottom:0}.rosa{width:470px;height:470px;margin-top:-8px}.legc{font-size:12px;font-weight:600;color:#195042}.legc div{display:flex;align-items:center;gap:8px;margin:5px 0}.legc i{width:18px;height:12px;border-radius:2px}.legc small{display:block;margin-bottom:6px;color:#6b7a73;font-weight:400}
.tbc{border-collapse:collapse;font-size:12px;position:absolute;right:0;top:46px;width:330px}.tbc th{background:#195042;color:#fff;padding:3px 6px}.tbc td{padding:2px 8px;border-bottom:1px solid #e4e8e5;text-align:center}.tbc .tt td{background:#F39530;color:#fff;font-weight:700}.dir .legc{position:absolute;left:520px;top:470px;width:330px;display:grid;grid-template-columns:1fr 1fr;column-gap:12px}.legc small{grid-column:1/3}
.pdf-campo{float:right;background:#f5f6f7;color:#364e5e;padding:1px 6px;border-radius:4px;font-size:12px;font-weight:700}.pdf-campo.er{background:#ffe4db;color:#922e1b}.pdf-campo.ok{background:#ddf5e8;color:#165138}.pdf-ch-leg{line-height:1.45}
.pdf-ch-kpis{display:flex;gap:30px;margin:0 0 12px}.pdf-ch-kpis span{display:flex;flex-direction:column;gap:4px}.pdf-ch-kpis small{font-size:13px;color:#68776e}.pdf-ch-kpis b{font-size:23px;color:#195042}.pdf-ch-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:4px}.pdf-ch-dia{text-align:center;font-size:12px;color:#195042;font-weight:700;padding:3px}.pdf-ch-cel{height:47px;border-radius:5px;padding:5px 9px;display:flex;flex-direction:column;gap:2px}.pdf-ch-cel small{font-size:11px}.pdf-ch-cel b{font-size:16px;text-align:center}.pdf-ch-leg{font-size:12px;color:#68776e;margin-top:9px}.disc{position:absolute;left:46px;top:42px;margin:0;width:330px;color:#793F98;font-size:26px;font-weight:800;letter-spacing:.3px;text-transform:uppercase}.sbt{position:absolute;left:46px;top:110px;margin:0;color:#195042;font-size:18px;width:300px}.exc{position:absolute;left:46px;top:130px;width:1000px}
.par{position:absolute;left:46px;right:46px;top:128px;display:flex;gap:28px}.fo{flex:1}.im{position:relative;height:410px;background:#f2f4f3;border-radius:4px;display:flex;align-items:center;justify-content:center;overflow:hidden}.im img{width:100%;height:100%;object-fit:cover}
.tag{position:absolute;left:0;top:14px;background:#793F98;color:#fff;padding:3px 14px 3px 10px;font-size:13px;font-weight:700;border-radius:0 12px 12px 0}.fo p{margin:8px 0 0;font-size:15px;line-height:1.35;color:#195042}.fo p b{color:#793F98}
.impl2{position:absolute;left:46px;right:46px;top:150px;width:calc(100% - 92px);height:500px;object-fit:contain}

.brand-page{background:#184C40;color:#fff}.brand-art{position:absolute;inset:0;width:1280px;height:720px;display:block}.brand-top,.brand-foot{position:absolute;left:64px;right:64px;display:flex;align-items:center;justify-content:space-between}.brand-top{top:43px;justify-content:flex-start;gap:25px}.brand-top img{height:50px;width:auto;max-width:210px}.brand-top span{font-size:13px;font-weight:600;letter-spacing:2.6px;padding-left:24px;border-left:1px solid #8BAA99;color:#E1EDE5}.brand-foot{bottom:31px}.brand-foot span{font-size:11px;letter-spacing:2px;color:#C5D8CC}.brand-foot img{height:32px;width:auto;max-width:170px}.brand-content{position:absolute;left:64px;top:136px;width:685px}.brand-kicker{font-size:13px;font-weight:700;letter-spacing:3px;color:#FFB35B;margin-bottom:19px}.brand-content h1{font-size:70px;line-height:.98;letter-spacing:-2.4px;margin:0;color:white;font-weight:750}.brand-content h1 em{font-style:normal;color:#F6A043}.brand-content p{font-size:20px;line-height:1.4;color:#D3E4DA;margin:18px 0 23px}.brand-meta{display:flex;flex-wrap:wrap;gap:13px 27px;max-width:675px;border-top:1px solid #759A89;padding-top:15px}.brand-meta>div:first-child{flex:0 0 100%}.brand-meta small,.brand-meta b{display:block}.brand-meta small{font-size:10px;letter-spacing:1.6px;color:#B5CCBF;margin-bottom:4px}.brand-meta b{font-size:20px;line-height:1.2;overflow-wrap:anywhere;max-width:640px;color:#fff}.brand-meta>div:not(:first-child) b{font-size:16px}.brand-end .brand-content{top:177px}.brand-end .brand-content h1{font-size:76px}.brand-end .brand-content p{margin-bottom:31px}.brand-end .brand-kicker{margin-bottom:23px}
.bar0 .print-secondary{background:#fff;color:#195042}.bar0 button:disabled{opacity:.6;cursor:wait}.bar0 #pdfStatus{font-size:12px}
@media print{body{background:#fff}.bar0{display:none!important}.pg{margin:0 auto;zoom:.875;break-after:page;page-break-after:always}.pg:last-child{break-after:auto;page-break-after:auto}}
</style></head><body>
<div class="bar0"><b>Relatório Mensal · ${esc(r.obra_nome)} · ${nomeComp(r.competencia)}</b><span style="flex:1"></span><span id="pdfStatus" role="status" aria-live="polite"></span><button id="btnPdfDireto" type="button">Baixar PDF</button><button class="print-secondary" onclick="window.print()">Imprimir</button></div>${corpo}</body></html>`;
  w.document.open(); w.document.write(html); w.document.close();
  const gerar = RF.ligarDownloadPdf(w,abs('js/vendor/html2canvas-1.4.1.min.js'));
  if (arquivar) return gerar(arquivar);
  w.addEventListener('pagehide',()=>Object.values(urls).forEach(url=>URL.revokeObjectURL(url)), {once:true});
};


/* Exportação direta em PDF horizontal 16:9, sem driver de impressão. */
RF.montarPdfHorizontal=pages=>{
 const enc=new TextEncoder(),partes=[],offs=[0];let pos=0;
 const add=x=>{const b=typeof x==='string'?enc.encode(x):x;partes.push(b);pos+=b.byteLength;};
 const obj=(id,body)=>{offs[id]=pos;add(id+' 0 obj\n');add(body);add('\nendobj\n');};
 const stream=(id,dict,bytes)=>{offs[id]=pos;add(id+' 0 obj\n<< '+dict+' /Length '+bytes.byteLength+' >>\nstream\n');add(bytes);add('\nendstream\nendobj\n');};
 const W=960,H=540,links=pages.flatMap((p,i)=>(p.links||[]).map(a=>({...a,i})));
 let next=3+pages.length*3;for(const a of links)a.obj=next++;
 add('%PDF-1.4\n%URBA\n');obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,'<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>');
 pages.forEach((p,i)=>{const id=3+i*3,ann=links.filter(a=>a.i===i).map(a=>a.obj+' 0 R').join(' ');
 obj(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+W+' '+H+'] /Resources << /XObject << /Im0 '+(id+2)+' 0 R >> >> /Contents '+(id+1)+' 0 R'+(ann?' /Annots ['+ann+']':'')+' >>');
 stream(id+1,'',enc.encode('q\n'+W+' 0 0 '+H+' 0 0 cm\n/Im0 Do\nQ\n'));
 stream(id+2,'/Type /XObject /Subtype /Image /Width '+p.width+' /Height '+p.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode',p.bytes);});
 const literal=s=>String(s).replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)').replace(/[\r\n]/g,'');
 for(const a of links)obj(a.obj,'<< /Type /Annot /Subtype /Link /Rect ['+a.rect.map(n=>n.toFixed(2)).join(' ')+'] /Border [0 0 0] /A << /S /URI /URI ('+literal(a.url)+') >> >>');
 const xref=pos;add('xref\n0 '+next+'\n0000000000 65535 f \n');for(let i=1;i<next;i++)add(String(offs[i]).padStart(10,'0')+' 00000 n \n');
 add('trailer\n<< /Size '+next+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');return new Blob(partes,{type:'application/pdf'});
};
RF.ligarDownloadPdf=(w,libUrl)=>{
 const doc=w.document,btn=doc.getElementById('btnPdfDireto'),status=doc.getElementById('pdfStatus');if(!btn)return;
 let carregando=null;
 const biblioteca=()=>carregando||(carregando=new Promise((resolve,reject)=>{if(w.html2canvas)return resolve(w.html2canvas);const s=doc.createElement('script');s.src=libUrl;s.onload=()=>w.html2canvas?resolve(w.html2canvas):reject(new Error('Renderizador indisponível.'));s.onerror=()=>{carregando=null;reject(new Error('Não foi possível carregar o renderizador.'));};doc.head.appendChild(s);}));
 const aguardar=img=>new Promise((resolve,reject)=>{if(img.complete)return img.naturalWidth?resolve():reject(new Error('Imagem indisponível.'));const timer=setTimeout(()=>reject(new Error('Tempo limite ao carregar uma imagem.')),20000);img.addEventListener('load',()=>{clearTimeout(timer);resolve();},{once:true});img.addEventListener('error',()=>{clearTimeout(timer);reject(new Error('Uma imagem não carregou.'));},{once:true});});
 // Normaliza o object-fit das fotografias antes da captura; preserva proporções.
 async function preparar(pg){
 const originais=[];
 const restaurar=()=>{for(const o of originais){o.img.setAttribute('src',o.src);if(o.style===null)o.img.removeAttribute('style');else o.img.setAttribute('style',o.style);}};
 try{for(const img of pg.querySelectorAll('img')){
 await aguardar(img);const cs=w.getComputedStyle(img),rect=img.getBoundingClientRect();if(rect.width<1||rect.height<1)continue;
 const cv=doc.createElement('canvas');cv.width=Math.ceil(rect.width*2);cv.height=Math.ceil(rect.height*2);
 const ratio=cs.objectFit==='cover'?Math.max(cv.width/img.naturalWidth,cv.height/img.naturalHeight):Math.min(cv.width/img.naturalWidth,cv.height/img.naturalHeight),iw=img.naturalWidth*ratio,ih=img.naturalHeight*ratio;
 cv.getContext('2d').drawImage(img,(cv.width-iw)/2,(cv.height-ih)/2,iw,ih);
 let uri;try{uri=cv.toDataURL('image/png');}catch(e){const copy=new w.Image();copy.crossOrigin='anonymous';copy.src=img.src;try{await aguardar(copy);const clean=doc.createElement('canvas');clean.width=cv.width;clean.height=cv.height;clean.getContext('2d').drawImage(copy,(cv.width-iw)/2,(cv.height-ih)/2,iw,ih);uri=clean.toDataURL('image/png');}catch(_){throw new Error('Uma imagem externa não permite exportação direta. Use Imprimir em paisagem ou cadastre uma imagem acessível.');}}
 originais.push({img,src:img.getAttribute('src'),style:img.getAttribute('style')});img.style.width=rect.width+'px';img.style.height=rect.height+'px';img.style.objectFit='fill';img.src=uri;await aguardar(img);
 }return restaurar;}catch(e){restaurar();throw e;}
 }
 async function gerar(progresso){
 status.textContent='Preparando PDF…';const render=await biblioteca();if(doc.fonts)await doc.fonts.ready;const pgs=[...doc.querySelectorAll('.pg')],pages=[];
 for(let i=0;i<pgs.length;i++){status.textContent='Gerando página '+(i+1)+' de '+pgs.length+'…';if(progresso)progresso(status.textContent);const pg=pgs[i],bounds=pg.getBoundingClientRect(),links=[];
 for(const a of pg.querySelectorAll('a[href]')){const u=new URL(a.href);if(!['https:','http:'].includes(u.protocol))continue;const r=a.getBoundingClientRect();links.push({url:u.href,rect:[(r.left-bounds.left)*.75,(720-r.bottom+bounds.top)*.75,(r.right-bounds.left)*.75,(720-r.top+bounds.top)*.75]});}
 const restaurar=await preparar(pg);
 try{const cv=await render(pg,{scale:2,width:1280,height:720,backgroundColor:'#ffffff',logging:false,useCORS:true,imageTimeout:20000,windowWidth:Math.max(1280,doc.documentElement.clientWidth)});const blob=await new Promise((resolve,reject)=>cv.toBlob(b=>b?resolve(b):reject(new Error('Falha ao renderizar página.')),'image/jpeg',.94));pages.push({width:cv.width,height:cv.height,bytes:new Uint8Array(await blob.arrayBuffer()),links});cv.width=cv.height=0;}finally{restaurar();}
 }
 if(!pages.length)throw new Error('O relatório não gerou páginas.');
 return RF.montarPdfHorizontal(pages);
 }
 btn.onclick=async()=>{
 btn.disabled=true;const print=doc.querySelector('.print-secondary');if(print)print.disabled=true;
 try{const pdf=await gerar(),url=w.URL.createObjectURL(pdf),a=doc.createElement('a');a.href=url;a.download=doc.title.replace(/[\\/:*?"<>|]/g,'-')+'.pdf';doc.body.appendChild(a);a.click();a.remove();w.setTimeout(()=>w.URL.revokeObjectURL(url),60000);status.textContent='PDF gerado em formato horizontal.';
 }catch(e){status.textContent='Não foi possível baixar: '+(e.message||e);w.alert(status.textContent+' Você também pode usar Imprimir e selecionar Paisagem.');}finally{btn.disabled=false;if(print)print.disabled=false;}
 };
 return gerar;
};
// Usa a mesma composição e o mesmo gerador de Baixar PDF, sem abrir janelas.
RF.pdfArquivo=async (snap, progresso)=>{
 const frame=document.createElement('iframe');
 frame.title='Preparação do PDF';frame.setAttribute('aria-hidden','true');frame.tabIndex=-1;
 frame.style.cssText='position:fixed;left:-10000px;top:0;width:1440px;height:900px;border:0;pointer-events:none';
 document.body.appendChild(frame);
 try { return await RF.abrirPdf(snap,frame.contentWindow,progresso); }
 finally {
  for(const img of frame.contentDocument?.images || [])if(img.src.startsWith('blob:'))URL.revokeObjectURL(img.src);
  frame.remove();
 }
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
  for (const d of r.disciplinas) for (const f of d.fotos) await add('01_Relatorio/' + safe(d.nome), f);
  for (const f of r.visao || []) await add('02_Visao_geral', f);
  for (const id of RF.acervoUnico(r)) await add('03_Fotos_avulsas', {id});
  if (!arqs.length) return RF.msg('Não há fotos para baixar.', 'aviso');
  const blob = await zip(arqs), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `Acervo - ${safe(r.obra_nome)} - ${r.competencia}${r.versao ? ' - ' + r.versao : ''}.zip`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  RF.msg(faltam ? `Acervo baixado, mas ${faltam} foto(s) estavam sem o arquivo original.` : `Acervo baixado: ${RF.acervoUnico(r).length} foto(s) únicas, com as selecionadas também organizadas nas pastas do relatório.`, faltam ? 'erro' : '');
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
    if (acao === 'abrir') return RF.abrirRel(rel.obra_id, rel.competencia, rel.status === 'rascunho' || rel.status === 'a_corrigir' ? rel.etapa : 8);
    if (acao === 'pdf') { const s = $(`select[data-vers="${id}"]`); return abrirVersao(rel, s ? s.value : 'atual'); }
    if (acao === 'zip') { const s = $(`select[data-vers="${id}"]`), r = await RF.versaoDe(rel, s ? s.value : 'atual'); return RF.baixarAcervo(r || rel); }
    if (acao === 'hist') return historico(rel);
    if (acao === 'revisar') return RF.revisarAprovado(rel);
    if (acao === 'recolher' && rel.status === 'em_analise' && podePreencher()) return RF.recolher(rel);
    if (acao === 'publicar') return RF.git.enviarAnterior(rel);
    if (acao === 'analisar') { RF.s.rev = id; RF.s.revObs = []; return RF.render(); }
  };
}

/* ---------- CONSULTAR (RF-09) ---------- */
function mesesDoAno(meses, ano) {
  return [...new Set(meses.filter(c => !ano || +c.slice(0, 4) === +ano).map(c => +c.slice(5)))].sort((a,b) => a-b);
}
function opcoesMes(numeros, selecionado) {
  return numeros.map(m => `<option value="${m}" ${+selecionado === m ? 'selected' : ''}>${MESES[m-1]}</option>`).join('');
}
function podePreencher() {
  return ['engenheiro', 'gestor'].includes(RF.perfil()) && RF.podeEditar();
}

RF.gestao.consulta = async A => {
  const meses = RF.competencias();
  RF.copiasConflito.clear(); const todos = (await RF.db.todos('rel')).filter(r => meses.includes(r.competencia)).sort((a, b) => b.competencia.localeCompare(a.competencia) || a.obra_nome.localeCompare(b.obra_nome, 'pt-BR'));
  if (RF.copiasConflito.size) RF.msg('Foram encontradas ' + RF.copiasConflito.size + ' cópia(s) de conflito do OneDrive na pasta dos relatórios (ignoradas): ' + [...RF.copiasConflito].slice(0, 3).join(', '), 'aviso');
  const f = RF.s.fc = RF.s.fc || { obra: RF.obra(RF.s.obraId)?.id || RF.obras[0]?.id || '', escolhas: {} };
  const obras = RF.obras.filter(o => !f.obra || o.id == f.obra);
  const { opcoesPendentes, situacao } = RF.calendario(todos);
  const edita = podePreencher();
  const pendencias = obras.map(o => {
    const { comp, opcoes } = opcoesPendentes(o.id, f.escolhas[o.id]);
    const obra = f.obra ? '' : `<div><b>${esc(o.nome)}</b></div>`;
    if (!comp) return `<div class="filtros">${obra}<span class="sel ok">Sem pendências de preenchimento</span></div>`;
    const estado = situacao(o.id, comp);
    const prazo = RF.prazoDe(comp);
    const reenviar = todos.some(r => r.obra_id == o.id && r.competencia === comp && r.primeiro_envio);
    const data = reenviar ? 'Reenvio pendente' : (iso().slice(0, 10) > prazo ? 'Em atraso · Prazo encerrado em ' : 'Enviar até ') + fmtD(prazo);
    return `<div class="filtros" style="margin:0">${obra}
      <div><label class="cp" for="fcComp-${o.id}">Mês e ano pendentes</label><select id="fcComp-${o.id}" data-competencia="${o.id}">${opcoes}</select></div>
      <div style="align-self:center">${RF.selo(estado)} <span>${data}</span></div>
      ${edita ? `<button type="button" class="btn pri" data-preencher="${o.id}">${estado === 'nao' ? 'Preencher relatório' : estado === 'a_corrigir' ? 'Corrigir relatório' : 'Continuar relatório'}</button>` : ''}
    </div>`;
  }).join('');
  const lista = todos.filter(r => !f.obra || r.obra_id == f.obra);
  const acoes = r => !edita ? '' : r.status === 'aprovado'
    ? `<button class="btn peq" data-g="revisar" data-id="${r.id}">Revisar</button>`
    : r.status === 'em_analise' ? `<button class="btn peq" data-g="recolher" data-id="${r.id}">Recolher para edição</button>` : '';
  A.innerHTML = `<div class="cartao"><h2 class="tit">Consultar relatórios</h2>
  <div class="filtros" style="gap:16px"><div><label class="cp" for="fcObra">Obra</label><select id="fcObra"><option value="">Todas</option>${RF.obras.map(o => `<option value="${o.id}" ${o.id == f.obra ? 'selected' : ''}>${esc(o.nome)}</option>`).join('')}</select></div>
  ${f.obra ? pendencias : ''}</div>
  ${f.obra ? '' : '<div style="display:grid;gap:12px;margin-bottom:12px">'+pendencias+'</div>'}
  <details id="fcHistorico" ${(f.historico ?? lista.some(r => r.status !== 'aprovado')) ? 'open' : ''}>
  <summary style="cursor:pointer;color:var(--verde);font-weight:600;padding:12px 0">Histórico de relatórios (${lista.length})</summary>
  <div style="overflow-x:auto">
  ${lista.length ? `<table class="t"><thead><tr><th>Obra</th><th>Competência</th><th>Situação</th><th>Versão</th><th>Alterado</th><th>Ver / baixar</th><th></th></tr></thead><tbody>${lista.map(r => `<tr><td><b>${esc(r.obra_nome)}</b></td><td>${nomeComp(r.competencia)}</td><td>${RF.selo(r.status)}${r.revisao_de ? '<br><small>revisão de ' + esc(r.revisao_de) + '</small>' : ''}${r.status === 'a_corrigir' ? '<br><small>' + RF.abertas(r).length + ' ponto(s)</small>' : ''}</td><td>${r.versao_atual || '—'}${r.aprovada && r.status !== 'aprovado' ? '<br><small>aprovada: ' + r.aprovada.v + '</small>' : ''}</td><td>${fmtDH(r.alterado_em)}<br><small>${esc(r.alterado_por)}</small></td>
  <td><select data-vers="${r.id}" style="width:auto;padding:4px 6px;font-size:12.5px">${optsVers(r).map(o => `<option value="${o[0]}">${esc(o[1])}</option>`).join('')}</select> <button class="btn peq" data-g="pdf" data-id="${r.id}">PDF</button> <button class="btn peq" data-g="zip" data-id="${r.id}">Fotos</button></td>
  <td><button class="btn peq pri" data-g="abrir" data-id="${r.id}">Abrir</button> <button class="btn peq" data-g="hist" data-id="${r.id}">Histórico</button> ${acoes(r)} ${RF.git?.link(r)||''}</td></tr>`).join('')}</tbody></table>` : '<div class="vazio">Nenhum relatório registrado.</div>'}</div></details></div>`;
  $('#fcHistorico').ontoggle = e => { f.historico = e.target.open; };
  $('#fcObra').onchange = e => {
    f.obra = e.target.value;
    delete f.historico;
    if (f.obra) RF.s.obraId = +f.obra;
    RF.render();
  };
  $$('[data-competencia]', A).forEach(campo => campo.onchange = () => {
    f.escolhas[campo.dataset.competencia] = campo.value;
    RF.render();
  });
  ligarLinhas(A, async e => {
    const b = e.target.closest('[data-preencher]');
    if (!b || !podePreencher()) return false;
    const obraId = +b.dataset.preencher;
    const comp = $('#fcComp-' + obraId).value;
    RF.s.obraId = obraId;
    RF.s.mesManual = { obraId, comp };
    RF.s.aba = 'rel';
    RF.s.passo = 1;
    RF.s.origem = 'consulta';
    await RF.render();
    return true;
  });
};

/* ---------- ACOMPANHAMENTO (RF-10) ---------- */
RF.gestao.acomp = async A => {
  const todos = await RF.db.todos('rel');
  const { meses, sugerir } = RF.calendario(todos);
  if (!meses.length) {
    A.innerHTML = '<div class="cartao">Os relatórios começam em novembro de 2026.</div>';
    return;
  }
  const f = RF.s.fa = RF.s.fa || { filtro: 'todas' };
  if (!f.manual) [f.ano, f.mes] = sugerir(RF.obras).split('-').map(Number);
  const anos = [...new Set(meses.map(c => +c.slice(0, 4)))];
  const disponiveis = mesesDoAno(meses, f.ano);
  if (!disponiveis.includes(f.mes)) f.mes = disponiveis[0];
  const comp = f.ano + '-' + pad(f.mes);
  const rels = {}; todos.forEach(r => { if (r.competencia === comp) rels[r.obra_id] = r; });
  const disp = {}; RF.cfg.dispensas.filter(d => d.comp === comp).forEach(d => disp[d.obra_id] = d); const hojeS = iso().slice(0, 10);
  const linhas = RF.obras.map(o => {
    const r = rels[o.id], st = r ? r.status : 'nao', prazo = RF.prazoDe(comp), env = r && r.primeiro_envio, atraso = !env && comp <= RF.compHoje() && hojeS > prazo ? Math.round((new Date(hojeS) - new Date(prazo)) / 864e5) : 0;
    let etapa = '—', quem = 'obra'; if (!r) etapa = 'Não iniciado'; else if (st === 'rascunho') { const P = RF.pend(r); const k = [3, 4, 5, 6, 7].find(k => P[k].length); etapa = k ? RF.PASSOS[k - 1] : (RF.conferidoValido(r) ? 'Enviar para análise' : 'Conferir relatório'); } else if (st === 'a_corrigir') etapa = 'Corrigir ' + RF.abertas(r).length + ' ponto(s) da análise'; else if (st === 'em_analise') { const v = r.versoes[r.versoes.length - 1]; etapa = 'Análise: ' + v.areas.filter(a => !v.aprovacoes[a]).join(', '); quem = 'revisor'; } else { etapa = 'Concluído'; quem = ''; }
    return { o, r, st, prazo, env, atraso, etapa, quem, disp: disp[o.id], resp: (o.f || {}).engenheiro || '—' };
  });
  const base = linhas.filter(l => !l.disp), prev = comp > RF.compHoje() ? 0 : base.length, env = base.filter(l => l.env).length, apr = base.filter(l => l.st === 'aprovado').length;
  const vis = linhas.filter(l => f.filtro === 'todas' || (f.filtro === 'atraso' && l.atraso && !l.disp) || (f.filtro === 'obra' && l.quem === 'obra' && !l.disp) || (f.filtro === 'revisor' && l.quem === 'revisor'));
  A.innerHTML = `<div class="cartao"><h2 class="tit">Acompanhamento das entregas</h2><p class="sub">Todas as obras obrigadas no mês, mesmo as que não começaram. Rascunho e PDF gerado sem envio não contam como entrega.</p>
  <div class="filtros"><div><label class="cp">Mês</label><select id="faMes">${opcoesMes(disponiveis, f.mes)}</select></div><div><label class="cp">Ano</label><select id="faAno">${anos.map(a => `<option ${a === f.ano ? 'selected' : ''}>${a}</option>`).join('')}</select></div>
  <div><label class="cp">Mostrar</label><select id="faFiltro">${[['todas', 'Todas as obras'], ['atraso', 'Só atrasadas'], ['obra', 'Pendência da obra'], ['revisor', 'Pendência do revisor']].map(x => `<option value="${x[0]}" ${f.filtro === x[0] ? 'selected' : ''}>${x[1]}</option>`).join('')}</select></div></div>
  <div class="indic"><div class="conta"><b>${env}/${prev}</b>enviados / previstos</div><div class="conta"><b>${apr}/${prev}</b>aprovados / previstos</div><div class="conta"><b>${base.filter(l => l.atraso).length}</b>obra(s) com envio atrasado</div></div>
  <table class="t"><thead><tr><th>Obra</th><th>Responsável</th><th>Prazo de envio</th><th>Última atualização</th><th>Etapa pendente</th><th>Situação</th><th>1º envio</th><th>Aprovação</th><th></th></tr></thead><tbody>${vis.map(l => `<tr><td><b>${esc(l.o.nome)}</b></td><td>${esc(l.resp)}</td><td>${fmtD(l.prazo)}${l.atraso && !l.disp ? `<br><span class="sel er">${l.atraso} dia(s) de atraso</span>` : ''}</td><td>${l.r ? fmtDH(l.r.alterado_em) : '—'}</td><td>${l.disp ? 'Dispensada: ' + esc(l.disp.motivo) : esc(l.etapa)}</td><td>${l.disp ? '<span class="sel cz">Dispensada</span>' : RF.selo(l.st)}</td><td>${fmtD(l.env)}</td><td>${fmtD(l.r && l.r.aprovado_em)}</td>
  <td>${l.r ? `<button class="btn peq" data-g="abrir" data-id="${l.r.id}">Abrir</button> <button class="btn peq" data-g="pdf" data-id="${l.r.id}">PDF</button> <button class="btn peq" data-g="hist" data-id="${l.r.id}">Histórico</button>` : ''}${RF.perfil() === 'gestor' ? (l.disp ? `<button class="btn peq" data-disp="${l.o.id}:desfazer">Desfazer dispensa</button>` : (l.r ? '' : `<button class="btn peq" data-disp="${l.o.id}:dispensar">Dispensar</button>`)) : ''}</td></tr>`).join('') || '<tr><td colspan="9" class="vazio">Nenhuma obra neste filtro.</td></tr>'}</tbody></table>
  <p class="sub" style="margin-top:10px">${RF.regraPrazo}</p></div>`;
  ['Mes', 'Ano'].forEach(k => $('#fa' + k).onchange = ev => { f.manual = true; f[k.toLowerCase()] = +ev.target.value; RF.render(); }); $('#faFiltro').onchange = ev => { f.filtro = ev.target.value; RF.render(); };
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
  const ver = rel.versoes[rel.versoes.length - 1], snap = await RF.db.get('versao', rel.id + '#' + ver.v).catch(() => null); if (!snap) { RF.s.rev = null; RF.msg('A versão ainda não chegou neste navegador. Atualize os dados e tente novamente.', 'aviso'); return RF.render(); } await RF.carregarMeta(snap);
  const area = RF.areaDoPerfil(), pode = area && ver.areas.includes(area) && !ver.aprovacoes[area], obs = RF.s.revObs = RF.s.revObs || [];
  const bt = (passo, disc, foto) => pode ? `<button class="btn peq lar" data-ap="${passo}|${disc || ''}|${foto || ''}">⚑ Apontar</button>` : '';
  const dec = (ver.decisoes || []).map(d => `<li>${fmtDH(d.em)} — ${esc(d.area)}: ${esc(d.decisao)}</li>`).join('');
  const bloco = snap.disciplinas.filter(d => !d.na || d.fotos.length).map(d => `<div class="revdisc"><h4>${esc(d.nome)} — ${d.pct == null ? '—' : fmtN(d.pct, 1) + '%'}${RF.variacaoFisica(d) ? ' · '+RF.variacaoFisica(d) : ''}${d.sem_atividade ? ' <small>(sem atividade)</small>' : ''} ${bt(4, d.id)}</h4><div class="revfotos">${d.fotos.map(x => `<figure><img src="${esc((RF.fm[x.id] || {}).thumb || '')}"><figcaption>${esc(RF.maiusculo(x.desc || ''))}</figcaption>${bt(5, d.id, x.id)}</figure>`).join('')}</div></div>`).join('');
  A.innerHTML = `<div class="cartao"><div class="cab"><div class="t">${esc(rel.obra_nome)} <span>•</span> ${nomeComp(rel.competencia)} · versão ${ver.v}</div><button class="btn peq" id="rvVoltar">← Voltar à lista</button></div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px"><button class="btn pri" id="rvPdf">📄 Ver PDF</button><button class="btn" id="rvZip">🗜 Fotos originais (ZIP)</button><button class="btn" id="rvHist">Histórico</button></div>
  ${!pode ? `<div class="estado aviso">Você só está vendo: ${area ? 'sua área já decidiu esta versão.' : 'seu perfil não decide.'}</div>` : ''}${dec ? `<ul class="hist">${dec}</ul>` : ''}
  <div class="revdisc"><h4>Chuvas — ${fmtN(RF.totalChuva(snap), 2) || 0} mm no mês ${bt(3)}</h4>${RF.svgMapa(snap)}${RF.detalhesCampo(snap)}</div>${bloco}
  <div class="revdisc"><h4>Visão geral ${bt(6)}</h4><div class="revfotos">${snap.visao.map((x,i) => `<figure><img src="${esc((RF.fm[x.id] || {}).thumb || '')}"><figcaption>${esc(RF.legendaVisao(x,i))}<br><small>${esc(RF.dataEnvioVisao(x))}</small></figcaption>${bt(6, '', x.id)}</figure>`).join('') || (snap.visao_excecao ? '<i>' + esc(RF.maiusculo(snap.visao_excecao)) + '</i>' : '—')}</div></div>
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
      RF.msg(r.status === 'aprovado' ? (r._git?'Relatório aprovado. PDF e acervo arquivados no GitHub.':'Relatório aprovado.') : 'Sua aprovação foi registrada. Falta: ' + v.areas.filter(x => !v.aprovacoes[x]).join(', ') + '.'); RF.s.rev = null; return RF.render();
    }
    if (e.target.closest('#rvDevolve')) {
      if (!obs.length) return RF.msg('Para devolver, aponte ao menos um ponto a corrigir.', 'aviso');
      const c = await RF.confirmar('Devolver para correção', `<p>Devolver a versão ${ver.v} com ${obs.length} ponto(s) para a obra corrigir?</p>`, 'Devolver'); if (!c) return; const r = await fresco(); if (!r) { RF.msg('O relatório mudou enquanto você analisava. Abra de novo.', 'erro'); RF.s.rev = null; return RF.render(); }
      const v = r.versoes[r.versoes.length - 1]; obs.forEach(o => r.devolutiva.push(Object.assign({ id: 'o' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), versao: v.v, area, por: RF.quem(), em: iso(), corrigido: false }, o)));
      v.decisoes.push({ area, decisao: 'Devolvido (' + obs.length + ' ponto/s)', por: RF.quem(), em: iso() }); r.status = 'a_corrigir'; r.conferido = null; r.pdf = null; r.etapa = 8; RF.hist(r, 'Devolvido para correção pela área ' + area + ' (' + v.v + ')');
      try { await RF.salvar(r); } catch (er) { RF.msg(er.conflito ? 'Outra pessoa decidiu sobre este relatório ao mesmo tempo. Abra de novo e confira.' : 'Não foi possível gravar a devolução: ' + (er.message || er), 'erro'); RF.s.rev = null; return RF.render(); }
      RF.msg('Devolvido para correção.'+(r._git?' Sincronizado no GitHub.':'')); RF.s.rev = null; return RF.render();
    }
  };
}

/* ---------- AJUSTES ---------- */
RF.gestao.ajustes = async A => {
  const c = RF.cfg;
  A.innerHTML = `<div class="cartao"><h2 class="tit">Ajustes</h2><p class="sub">Regras que a Produção pode mudar sem mexer no código. O que está aqui vale para todos os relatórios abertos depois da mudança.</p>
  <div class="linha l2"><div><b class="cp">Prazo de envio</b><p class="sub">${RF.regraPrazo}</p></div>
  <div><label class="cp">Áreas que precisam aprovar</label><label class="ck" style="margin:4px 0"><input type="checkbox" id="ajQ" ${c.areas.includes('Qualidade') ? 'checked' : ''}>Qualidade</label><label class="ck" style="margin:4px 0"><input type="checkbox" id="ajPC" ${c.areas.includes('Planejamento e Controle') ? 'checked' : ''}>Planejamento e Controle</label><small style="color:var(--cz)">Vale para as próximas versões enviadas.</small></div></div>
  <h3 style="color:var(--verde);margin-top:18px">Quem pode atuar em cada papel</h3><p class="sub">Um e-mail por linha (o mesmo do login). Lista vazia = qualquer pessoa com acesso ao módulo pode escolher esse papel. O engenheiro é sempre liberado.</p>
  <div class="linha l3"><div><label class="cp" for="ajRQ">Revisores · Qualidade</label><textarea id="ajRQ" rows="4">${esc((c.revisores['Qualidade'] || []).join(String.fromCharCode(10)))}</textarea></div>
  <div><label class="cp" for="ajRP">Revisores · Planejamento e Controle</label><textarea id="ajRP" rows="4">${esc((c.revisores['Planejamento e Controle'] || []).join(String.fromCharCode(10)))}</textarea></div>
  <div><label class="cp" for="ajG">Gestores</label><textarea id="ajG" rows="4">${esc((c.gestores || []).join(String.fromCharCode(10)))}</textarea></div></div>
  <div style="margin-top:14px"><button class="btn pri" id="ajSalvar">Salvar ajustes</button></div>
  <hr style="margin:22px 0;border:0;border-top:1px solid #e4e8e5"><h3 style="color:var(--verde)">Onde ficam os dados</h3><p class="sub">${RF.git?'Os rascunhos ficam neste navegador. Envios, revisões e decisões ficam no GitHub em <b>relatorios-demo</b>, por obra, ano e mês de referência. A pasta Aprovados recebe o PDF final e as fotos da versão aprovada.':'Os dados desta demonstração ficam neste navegador.'}</p></div>`;
  $('#ajSalvar').onclick = async () => { const a = []; if ($('#ajQ').checked) a.push('Qualidade'); if ($('#ajPC').checked) a.push('Planejamento e Controle'); if (!a.length) return RF.msg('Escolha ao menos uma área revisora.', 'aviso'); const lista = id => [...new Set($(id).value.split(/[\s,;]+/).map(x => x.trim().toLowerCase()).filter(x => x.includes('@')))];
    const gs = lista('#ajG'), em = RF.email(); if (gs.length && em && !RF.arm.teste && !gs.includes(em)) return RF.msg('Inclua o seu e-mail na lista de gestores; senão você perde o acesso a esta aba.', 'aviso');
    await RF.carregarCfg(); const c2 = RF.cfg; c2.areas = a; c2.revisores = { 'Qualidade': lista('#ajRQ'), 'Planejamento e Controle': lista('#ajRP') }; c2.gestores = gs;
    try { await RF.gravarCfg(); } catch (e) { return RF.msg('Não foi possível salvar: ' + (e.message || e), 'erro'); } RF.ajustarPerfis(); RF.msg('Ajustes salvos.'); };
};

/* ---------- ATALHO DE TESTE (só na cópia de teste; sai antes de publicar) ---------- */
RF.atalho = async n => { if (RF.preparando) return; RF.preparando = true; try { await atalho(n); } finally { RF.preparando = false; } };
async function atalho(n) {
  if (!RF.s.ano || !RF.s.mes) return RF.msg('Não há competência pendente.', 'aviso');
  const obraId = RF.s.obraId, comp = RF.s.ano + '-' + pad(RF.s.mes), obra = RF.obra(obraId);
  if (comp > RF.compHoje()) return RF.msg('Escolha o mês atual ou um mês anterior.', 'aviso');
  let rel = await RF.carregarRel(obraId, comp);
  // modo de teste: um relatório já enviado/aprovado desta obra e mês é trocado por um novo (o teste pode ser repetido)
  if (rel && rel.status !== 'rascunho') { if(window.UCDEMO) { RF.msg('Já existe um relatório enviado para esta obra e mês. Escolha outra competência para criar um exemplo.', 'aviso'); return; } rel = null; }
  if (!rel) rel = RF.novoRel(obra, comp);
  await RF.prepararEvolucao(rel,true);
  const mk = (txt, cor) => new Promise(ok => { const c = document.createElement('canvas'); c.width = 960; c.height = 720; const x = c.getContext('2d'); x.fillStyle = cor; x.fillRect(0, 0, 960, 720); x.fillStyle = 'rgba(255,255,255,.9)'; x.font = 'bold 54px sans-serif'; x.fillText(txt, 50, 330); x.font = '30px sans-serif'; x.fillText(obra.nome + ' · ' + comp, 50, 390); c.toBlob(b => ok(new File([b], safe(txt) + '.jpg', { type: 'image/jpeg', lastModified: Date.now() })), 'image/jpeg', .8); });
  const cores = ['#2F6E5A', '#a0522d', '#3a6ea5', '#7a5c99', '#b8730e', '#5c7f3a'];
  RF.msg('Preparando o relatório de exemplo…');
  if (n >= 4) { rel.chuva = {}; for (let d = 1; d <= diasMes(comp); d++) { if (RF.diaFuturo(comp, d)) continue; rel.chuva[d] = {mm:d===3?18.5:d===12?8.2:d===19?32:0}; } }
  if (n >= 5) { for (let i = 0; i < rel.disciplinas.length; i++) { const d = rel.disciplinas[i]; d.na = false; d.sem_atividade = false; d.pct = Math.max(d.pct??0, Math.min(100, 12 + i * 8)); } }
  if(n>=6){for(let i=0;i<rel.disciplinas.length;i++){const d=rel.disciplinas[i]; d.fotos = []; const q = i === 0 ? 2 : 1, fs = []; for (let k = 0; k < q; k++) fs.push(await mk(d.nome + ' ' + (k + 1), cores[(i + k) % cores.length])); const r = await RF.addFotos(rel, fs); r.ok.forEach((m, k) => d.fotos.push({ id: m.id, desc: RF.maiusculo('Serviço de exemplo de ' + d.nome + ' (foto ' + (k + 1) + ')') })); } }
  if (n >= 7) { const r = await RF.addFotos(rel, [await mk('Visão aérea', '#3a6ea5')]); rel.visao = r.ok.map(m => ({ id: m.id, desc: 'VISÃO GERAL DA OBRA NESTE MÊS' })); }
  if (n >= 8) { const r = await RF.addFotos(rel, [await mk('Avulsa 1', '#555'), await mk('Avulsa 2', '#777')]); rel.avulsas = r.ok.map(m => ({ id: m.id })); rel.avulsas_ok = true; rel.sem_avulsas = false; }
  if (n >= 9) rel.conferido = { por: RF.quem(), em: iso(), sig: RF.assin(rel) };

  const etp = Math.min(n, 9); rel.etapa = etp; rel.etapa_max = etp; RF.hist(rel, n >= 9 ? 'Preparado com dados de exemplo para envio (atalho de teste)' : 'Preparado com dados de exemplo até a etapa ' + n + ' (atalho de teste)');
  try { await RF.salvar(rel, true); } catch (e) { return RF.msg('Não foi possível preparar: ' + (e.message || e), 'erro'); }
  await RF.abrirRel(obraId, comp, etp);
}
})();
