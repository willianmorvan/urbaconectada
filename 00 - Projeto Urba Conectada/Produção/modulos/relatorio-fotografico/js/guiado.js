'use strict';
/* Fluxo de preenchimento da obra. A numeração interna é a do relatório completo. */
window.criarRelatorioGuiado = function(RF, {limiteDe, avaliarReflexo}) {
  const { $, $$, esc, fmtD, fmtN, nomeComp, diasMes, s } = RF;
  const app = $('#app'), modal = $('#pergunta');
  const passos = [[3,'Chuva'],[4,'Serviços'],[6,'Vista geral'],[7,'Avulsas'],[8,'Envio']];
  const grupo = n => n <= 3 ? 3 : n === 5 ? 4 : n;
  const porGrupo = n => passos.findIndex(([p])=>p===grupo(n));
  const icones = {
    seta:'M5 12h14m-6-6 6 6-6 6', voltar:'M19 12H5m6 6-6-6 6-6', abrir:'m9 6 6 6-6 6', baixo:'m6 9 6 6 6-6',
    ok:'M4 12l5 5L20 6', sair:'M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5',
    obra:'M2 20h20M4 20V8l7-4v16M11 10h9v10M7.5 10v1m0 3v1m8-1v1',
    mes:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 3v4m10-4v4M3 10h18m-13 5 2.5 2.5 5-5',
    data:'M12 7v6l3 1m6-2a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
    foto:'M3 7h4l2-3h6l2 3h4a1 1 0 0 1 1 1v11H2V8a1 1 0 0 1 1-1M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
    folha:'M6 3h8l5 5v13H5V3zM14 3v6h5M9 13h6m-6 4h5',
    chuva:'M12 2C9 7 5 10 5 14a7 7 0 0 0 14 0C19 10 15 7 12 2ZM9 14q0 2 2 3',
    remover:'M6 6l12 12M6 18 18 6', enviar:'M21 3 9 15m12-12-7 18-5-6-6-5z',
    mais:'M12 5v14M5 12h14', aviso:'M12 7v6m0 3v.2M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0'
  };
  const ic = nome => `<svg class="icone" aria-hidden="true" viewBox="0 0 24 24"><path d="${icones[nome]}"/></svg>`;
  const botao = (acao, label, classe='forte', attrs='') => `<button type="button" class="${classe}" data-guia="${acao}" ${attrs}>${label}</button>`;
  const titulo = (texto, ajuda='') => `<h1 tabindex="-1">${texto}</h1>${ajuda?`<p class="ajuda">${ajuda}</p>`:''}`;
  const pct = v => fmtN(v,4)+'%';
  const mes = c => nomeComp(c).toLowerCase();
  const pode = () => ['engenheiro','gestor'].includes(RF.perfil()) && RF.podeEditar();
  const completo = '<a class="link" href="index.html?origem=central">Modo completo</a>';
  const cabeca = `<div class="topo"><a class="link" href="../../index.html">${ic('voltar')} Central de obra</a>${completo}</div>`;
  const erro = t => `<p role="alert" class="atencao">${esc(t)}</p>`;
  let escolha, versaoTela=0, navegando=false, rascunhoAtual, detalhe, servicoPos=0, diaEditado=0;

  const origem=new URL(location.href).searchParams;
  if(origem.has('obra'))escolha={obra:origem.get('obra'),comp:origem.get('mes')};
  let retomar=origem.get('retomar')==='1';

  function focoTopo(){
    window.scrollTo(0,0);
    $('h1',app)?.focus({preventScroll:true});
  }
  function mostrarErro(t){
    const aviso=$('#aviso');
    if(!aviso){ RF.msg(t,'erro'); return; }
    aviso.innerHTML=erro(t);
    aviso.scrollIntoView({block:'nearest'});
  }
  function perguntar(html, confirmar) {
    modal.innerHTML=html;
    modal.onclick=ev=>{
      const b=ev.target.closest('[data-dialogo]');
      if(!b)return;
      if(b.dataset.dialogo==='ok'){
        if(confirmar()===false)return;
      }
      modal.close();
    };
    modal.showModal();
  }
  const botoesModal = (texto,sim='forte') => `<div class="acoes"><button type="button" class="leve" data-dialogo="cancelar">Cancelar</button><button type="button" class="${sim}" data-dialogo="ok">${texto}</button></div>`;

  // A seleção inicial considera apenas entregas pendentes da obra escolhida.
  async function inicio(token){
    document.body.classList.remove('editando');
    rascunhoAtual=null; detalhe=null;
    if(!pode()||!RF.obras.length){
      app.innerHTML=cabeca+titulo('Relatório guiado',!RF.obras.length?'Nenhuma obra disponível.':'O preenchimento é feito pela equipe da obra.')+completo;
      return;
    }
    let ult={};
    try { ult=JSON.parse(localStorage.getItem('rfUlt'))||{}; }catch{}
    const lista=await RF.db.todos('rel');
    if(token!==versaoTela)return;
    const cal=RF.calendario(lista);
    const obra=RF.obra(escolha?.obra)||RF.obra(s.obraId)||RF.obra(ult.obra)||RF.obras.find(o=>cal.opcoesPendentes(o.id).comp)||RF.obras[0];
    const sel=cal.opcoesPendentes(obra.id,escolha?.comp);
    if(retomar){
      retomar=false;
      // Só retoma um rascunho existente da mesma obra e competência.
      if(obra.id==escolha?.obra && sel.comp && sel.comp===escolha.comp){
        const r=await RF.carregarRel(obra.id,sel.comp);
        if(token!==versaoTela)return;
        if(r&&!RF.somenteLeitura(r)){
          s.aba='rel';
          await RF.abrirRel(obra.id,sel.comp,Math.max(3,r.etapa||3));
          if(s.rel){focoTopo();return;}
        }
      }
    }
    const comp=sel.comp, rel=lista.find(r=>r.obra_id==obra.id && r.competencia===comp);
    escolha={obra:obra.id,comp};
    const campo=(id,icone,label,selecionada,opcoes,n)=>`<div class="seletor">${ic(icone)}<span>${label}
      <strong>${esc(selecionada)}</strong></span>${n>1?`<select id="${id}" aria-label="${label}">${opcoes}</select>${ic('baixo')}`:''}</div>`;
    const opcoes=RF.obras.map(o=>`<option value="${esc(o.id)}" ${o.id==obra.id?'selected':''}>${esc(o.nome)}</option>`).join('');
    const prazo=comp && RF.prazoDe(comp), vencido=prazo && prazo<RF.iso().slice(0,10);
    const acao=rel?.status==='a_corrigir'?'Corrigir relatório':rel?'Continuar relatório':'Começar relatório';
    const dados=RF.dadosFixos(obra);
    const outro=!comp&&RF.obras.find(o=>cal.opcoesPendentes(o.id).comp);
    app.innerHTML=`<div class="capa">${cabeca}
      <div class="boas"><div><span class="marca">Relatório fotográfico</span>${titulo('Qual é a obra?',comp?'O mês pendente já vem selecionado.':'')}</div><img src="assets/obra-guiada.svg" alt="" width="222" height="144"></div>
      <section class="painel">
        ${campo('obra','obra','Obra',obra.nome,opcoes,RF.obras.length)}
        ${comp?campo('mes','mes','Mês do relatório',nomeComp(comp),sel.opcoes,(sel.opcoes.match(/<option /g)||[]).length):''}
        ${comp?`<div class="prazo${vencido?' tardio':''}">${ic('data')}${vencido?'O prazo terminou em':'Enviar até'} <b>${fmtD(prazo)}</b></div>
          ${rel?`<p class="retomar">${rel.status==='a_corrigir'?'Há correções solicitadas pela análise.':'Continue de onde parou em '+passos[Math.max(0,porGrupo(rel.etapa||3))][1]+'.'}</p>`:''}
          ${botao('iniciar',acao+ic('seta'),'forte largo')}`:
          `<p class="feito">${ic('ok')} Nenhum relatório pendente para esta obra.</p>${outro?botao('outra','Ver '+esc(outro.nome),'leve',`data-id="${esc(outro.id)}"`):''}`}
        <div id="aviso"></div>
      </section>
      <details class="ficha"><summary>Dados da obra</summary><dl>${dados.itens.map(i=>`<div><dt>${esc(i.k)}</dt><dd>${esc(i.v||'—')}</dd></div>`).join('')}</dl>
        ${dados.f?.link_imagem?`<img loading="lazy" src="${esc(dados.f.link_imagem)}" alt="Implantação da obra">`:''}</details>
      </div>`;
  }
  async function iniciar(){
    const {obra,comp}=escolha;
    if(!comp||!pode())return;
    const cal=RF.calendario(await RF.db.todos('rel'));
    if(cal.opcoesPendentes(obra,comp).comp!==comp){await desenhar();return;}
    let r=await RF.carregarRel(obra,comp);
    if(!r){
      r=RF.novoRel(RF.obra(obra),comp);
      r.etapa=r.etapa_max=3;
      await RF.salvar(r);
    }
    if(RF.somenteLeitura(r)){await desenhar();return;}
    localStorage.setItem('rfUlt',JSON.stringify({obra}));
    s.aba='rel';
    const primeira=RF.abertas(r)[0];
    const n=primeira?grupo(+primeira.passo||3):Math.min(8,Math.max(3,+r.etapa||3));
    await RF.abrirRel(obra,comp,n);
    focoTopo();
  }
  // Calendário de exceções. A quantidade de chuva não decide se houve trabalho.
  const condicoes=[['praticavel','Sim, era possível trabalhar'],['chuva','Não, choveu no dia'],['reflexo','Não, por chuva anterior'],['outro','Não, por outro motivo'],['folga','Não havia expediente']];
  const dias=['domingo','segunda-feira','terça-feira','quarta-feira','quinta-feira','sexta-feira','sábado'];
  const semana=(c,d)=>new Date(+c.slice(0,4),+c.slice(5)-1,d).getDay();
  function chuva(r){
    const c=r.competencia;
    const grade=dias.map(d=>`<span>${d.slice(0,3)}</span>`).join('');
    let botoes='',sugerido=0;
    for(let d=1;d<=diasMes(c);d++){
      const futuro=RF.diaFuturo(c,d), mm=RF.mmDia(r.chuva[d]), estado=RF.condicaoDia(r,d);
      const parou=estado?.sigla==='I', marcado=!!estado || mm>0, ruim=RF.mmInvalido(r.chuva[d]);
      const sug=!futuro&&avaliarReflexo(r,d);
      if(sug&&(!sugerido||d===diaEditado+1))sugerido=d;
      const label=diaTexto(d,c)+(futuro?'':(mm!=null?', '+fmtN(mm,2)+' mm':'')+(estado?', '+estado.nome:''));
      const info=ruim?'Rever':mm>0?fmtN(mm,2):parou?'Parou':estado?.sigla==='S'?'Folga':estado?'Sim':sug?'?':'';
      botoes+=`<button type="button" class="dia ${parou||ruim?'parou':marcado?'anotado':sug?'sugestao':''}" data-guia="dia" data-dia="${d}" aria-label="${esc(label)}" ${futuro?'disabled':''} ${d===1?'style="grid-column-start:'+(semana(c,1)+1)+'"':''}>
        ${d}<small>${futuro?'':info}</small>${parou&&mm>0?'<i aria-hidden="true"></i>':''}</button>`;
    }
    return titulo('Como foi o tempo?','Toque nos dias de chuva ou de paralisação. Os demais ficam com 0 mm.')+
      `<div class="cal-top"><strong>${nomeComp(c)}</strong><span>${ic('chuva')} ${fmtN(RF.totalChuva(r),2)} mm</span></div>
      <div class="calendario">${grade}${botoes}</div>
      ${sugerido?botao('dia',`A chuva afetou o trabalho no dia ${sugerido}? ${ic('abrir')}`,'sugere',`data-dia="${sugerido}"`):''}`;
  }
  const diaTexto=(d,c)=>d+' de '+RF.MESES[+c.slice(5)-1].toLowerCase()+', '+dias[semana(c,d)];
  function editarDia(r,d){
    if(RF.diaFuturo(r.competencia,d))return;
    const antes=r.chuva[d]||{}, mm=RF.mmDia(antes), ant=d===1?s.ultimoDiaAnterior:r.chuva[d-1];
    perguntar(`<h2 id="perguntaTitulo">${diaTexto(d,r.competencia)}</h2>
      ${RF.mmDia(ant)>0?`<p>No dia anterior choveu ${fmtN(RF.mmDia(ant),2)} mm.</p>`:''}
      <label class="campo">Quanto choveu?<span class="numero"><input id="leitura" inputmode="decimal" placeholder="0" value="${esc(antes.zero_automatico?'':mm==null?antes.mm||'':String(mm).replace('.',','))}"><b>mm</b></span></label>
      <fieldset><legend>Foi possível trabalhar?</legend>${condicoes.map(([valor,t])=>`<label><input type="radio" name="tempo" value="${valor}" ${antes.condicao===valor?'checked':''}>${t}</label>`).join('')}</fieldset>
      <button type="button" class="texto" id="limparDia">Limpar dia</button>
      <div id="erroDia" role="alert"></div>${botoesModal('Salvar dia')}`,()=>{
        const v=$('#leitura').value.trim(), cond=$('input[name=tempo]:checked',modal)?.value;
        if(RF.mmInvalido({mm:v})){ $('#erroDia').textContent='Informe os milímetros, por exemplo 12,5.';$('#leitura').focus();return false; }
        const atual={...antes,mm:Number(v.replace(',','.'))};
        delete atual.zero_automatico;
        if(cond)atual.condicao=cond;else delete atual.condicao;
        diaEditado=d; r.chuva[d]=atual; RF.alterou(); desenhar();
        $(`[data-dia="${d}"]`)?.focus({preventScroll:true});
      });
    $('#limparDia').onclick=()=>{ $('#leitura').value=''; $$('input[name=tempo]',modal).forEach(t=>t.checked=false); };
  }

  // Percentual e evidências ficam juntos para evitar procurar o mesmo serviço duas vezes.
  function pendencia(d){
    if(RF.fotosSemServico(d.fotos))return 'Descreva a foto';
    if(d.na)return '';
    if(d.pct==null||d.pct==='')return 'Informar %';
    return RF.stDisc(s.rel,d)[0]==='Pendente'?'Rever avanço':'';
  }
  function servicos(r){
    const faltam=r.disciplinas.filter(d=>!d.na && d.pct==null && limiteDe(d).min===0);
    const lista=r.disciplinas.map((d,i)=>{
      const falta=pendencia(d), valor=d.na?'Não se aplica':d.pct==null?'':pct(d.pct);
      const mudou=!d.na && +d.pct>(d.base_fisica?.pct??0);
      return botao('servico',`<span class="linha-servico"><span>${esc(d.nome)}</span>
        ${falta?`<small>${falta}</small>`:d.sem_atividade?'<small>Sem atividade</small>':''}</span>
        ${d.fotos.length?ic('foto'):''}<strong>${valor}</strong>${ic('abrir')}`,'servico'+(falta?' falta':mudou?' mudou':''),`data-item="${i}"`);
    }).join('');
    return titulo('O que avançou na obra?',r.disciplinas.some(d=>d.base_fisica)?
      'Mantivemos os percentuais anteriores. Toque em um serviço para atualizar o total ou incluir fotos.':
      'Toque em um serviço para informar o total já feito e incluir fotos.')+
      `<div class="servicos">${lista}</div>${faltam.length?botao('zerar','Marcar os serviços sem percentual como 0%','texto'):''}`;
  }
  function numerico(d){
    const {min,max}=limiteDe(d);
    const legenda=d.base_fisica?`Em ${mes(d.base_fisica.comp)}, a obra já tinha concluído <b>${pct(d.base_fisica.pct)}</b> deste serviço.`:'Informe o total desde o início da obra.';
    return `<div class="percentual">
      <label class="campo">Quanto já foi feito? <span class="numero"><input id="total" inputmode="decimal" placeholder="0" value="${d.na||d.pct==null?'':String(d.pct).replace('.',',')}" aria-describedby="base erroTotal" ${d.na||d.sem_atividade||min===max?'disabled':''}><b>%</b></span></label>
      <p id="base">${legenda}</p><div role="alert" id="erroTotal"></div>
      ${min!==100?`<div class="opcoes"><label><input id="parado" type="checkbox" ${d.sem_atividade?'checked':''} ${d.na?'disabled':''}>Sem atividade no mês</label>
        ${min===0?`<label><input id="na" type="checkbox" ${d.na?'checked':''}>Não se aplica</label>`:''}</div>`:''}
      </div>`;
  }
  function percentual(el){
    if(!el||el.disabled)return true;
    const d=detalhe, {min,max}=limiteDe(d), raw=el.value.trim().replace(',','.');
    const valor=Number(raw), valido=/^\d+(\.\d*)?$/.test(raw)&&valor>=min&&valor<=max;
    const vazio=!raw&&!min&&d.pct==null;
    el.setAttribute('aria-invalid',String(!valido&&!vazio));
    $('#erroTotal').textContent=valido||vazio?'':`Informe um total entre ${pct(min)} e ${pct(max)}.`;
    if(valido&&valor!==d.pct){d.pct=valor;RF.alterou();}
    return valido||vazio;
  }
  function situacao(el){
    const d=detalhe;
    if(el.checked&&d.pct!=null&&d.pct>limiteDe(d).min){
      el.checked=false;
      perguntar(`<h2 id="perguntaTitulo">Retirar o avanço deste mês?</h2><p>O total de ${pct(d.pct)} será substituído por ${el.id==='na'?'“Não se aplica”':pct(limiteDe(d).min)}.</p>${botoesModal('Retirar avanço')}`,()=>{
        d.na=el.id==='na';d.sem_atividade=!d.na;d.pct=d.na?null:limiteDe(d).min;
        RF.alterou();desenhar();
      });
      return;
    }
    if(el.id==='na'){d.na=el.checked;d.sem_atividade=false;}
    else {d.sem_atividade=el.checked;d.na=false;}
    if(d.sem_atividade)d.pct=limiteDe(d).min;
    if(d.na)d.pct=null;
    RF.alterou();desenhar();
  }
  function detalheServico(r,d){
    const ref='d:'+d.id;
    return `${titulo(esc(d.nome))}${numerico(d)}
      <h2>Fotos do serviço</h2>
      ${upload(ref,d.fotos.length?'Adicionar mais fotos':'Adicionar fotos')}
      ${d.fotos.length>1?botao('repetir','Usar a primeira descrição nas fotos sem texto','texto'):''}
      ${fotos(d.fotos,ref)}`;
  }
  function upload(ref,label,nota=''){
    return `<div class="envio-foto" data-drop-fotos="${esc(ref)}">
      <button type="button" class="foto-acao" data-add="${esc(ref)}">${ic('foto')} ${label}</button>
      ${nota?`<span>${nota}</span>`:''}</div>`;
  }
  function fotos(lista,ref){
    const serv=ref.startsWith('d:'),av=ref==='a:';
    if(!lista.length)return '';
    return `<div class="galeria ${serv?'descritas':av?'extras':'vistas'}">${lista.map((f,i)=>{
      const m=RF.fm[f.id]||{}, key=esc(ref+':'+i);
      return `<div class="imagem"><div class="mini">
        ${m.thumb?`<img loading="lazy" alt="${esc(m.nome||'Foto '+(i+1))}" src="${esc(m.thumb)}">`:'Prévia indisponível'}
        ${botao('remover',ic('remover'),'remover',`aria-label="Remover foto ${i+1}" data-foto="${i}"`)}</div>
        ${serv?`<label class="campo">Qual serviço aparece aqui?<textarea data-fdesc="${key}" rows="2" placeholder="Ex. Assentamento de tubos" required>${esc(f.desc)}</textarea></label>`:''}
        ${ref==='v:'?`<small>${esc(RF.dataEnvioVisao(f))}</small>`:''}
        ${av?'':`<div class="ferramentas"><button type="button" data-trocar="${key}">Trocar foto</button>${i?`<button type="button" data-mvf="${key}:-1">Mover antes</button>`:''}</div>`}
      </div>`;
    }).join('')}</div>`;
  }
  function visao(r){
    return titulo('Como está a obra hoje?','Inclua uma ou duas fotos panorâmicas ou aéreas.')+
      (r.visao.length<2?upload('v:',r.visao.length?'Adicionar segunda foto':'Adicionar foto geral'):'')+fotos(r.visao,'v:')+
      (r.visao.length?'':`<details class="motivo" ${r.visao_excecao?'open':''}><summary>Não tenho uma foto geral</summary>
        <label class="campo">Por que não foi possível tirar a foto?<textarea id="visExc" rows="2" placeholder="Ex. Drone indisponível">${esc(r.visao_excecao)}</textarea></label></details>`);
  }
  function avulsas(r){
    return titulo('Tem outras fotos?', 'As fotos avulsas ficam no acervo da obra. Você pode pular esta parte.')+
      upload('a:','Adicionar fotos avulsas','Ou arraste as fotos para cá')+fotos(r.avulsas,'a:');
  }
  function observacoes(r,n){
    const obs=(r.devolutiva||[]).filter(o=>grupo(+o.passo)===grupo(n) && (!detalhe || !o.disc_id || o.disc_id===detalhe.id));
    return obs.map(o=>`<aside class="nota"><strong>${esc(o.area||'Análise')}${o.disc_nome?' · '+esc(o.disc_nome):''}</strong>
      <p>${esc(o.texto)}</p>${o.foto_id&&RF.fm[o.foto_id]?.thumb?`<img src="${esc(RF.fm[o.foto_id].thumb)}" alt="Foto para correção">`:''}
      <label><input type="checkbox" data-corr="${esc(o.id)}" ${o.corrigido?'checked':''}>Já corrigi</label></aside>`).join('');
  }
  function enviarTela(r){
    return titulo('Enviar para análise?',`${esc(r.obra_nome)} · ${nomeComp(r.competencia)}`)+
      `<div id="verificacao" role="status">Verificando os dados e as fotos…</div>
       <p class="publico">Demonstração pública. Use apenas fotos e dados fictícios.</p>
       <button type="button" class="texto" id="btnPdf">${ic('folha')} Ver relatório em PDF</button>`;
  }
  async function verificar(r,token){
    const bloco=$('#verificacao'), b=$('[data-guia="enviar"]');
    if(!bloco||!b)return;
    b.disabled=true;
    try {
      const pend=await RF.checarEnvio(r);
      if(token!==versaoTela||!bloco.isConnected)return;
      if(pend.length){
        bloco.innerHTML=`<h2>Falta resolver</h2>${pend.map(p=>p.etapa?botao('resolver',esc(p.txt)+ic('abrir'),'resolver',`data-etapa="${grupo(p.etapa)}"`):erro(p.txt)).join('')}`;
        b.hidden=true;
      } else {
        bloco.innerHTML=`<div class="feito">${ic('ok')} Tudo pronto para enviar</div><p>Quem recebe o relatório</p><strong>${esc(RF.cfg.areas.join(' e '))}</strong>`;
        b.disabled=false;
      }
    }catch(e){
      if(token===versaoTela)bloco.innerHTML=erro(e.message)+botao('rever','Tentar novamente','leve');
    }
  }
  function enviado(r){
    return `<section class="sucesso"><span>${ic('ok')}</span>${titulo(r.status==='aprovado'?'Relatório aprovado':'Relatório enviado',esc(r.obra_nome)+' · '+nomeComp(r.competencia))}
      <button type="button" class="texto" id="btnPdf">${ic('folha')} Ver PDF</button>
      ${botao('inicio','Voltar ao início','forte largo')}</section>`;
  }

  function navegacao(r,n){
    const ix=porGrupo(n), max=porGrupo(Math.max(r.etapa_max||3,n));
    return `<div class="contexto">
      <div><strong>${esc(r.obra_nome)}</strong><span>${nomeComp(r.competencia)}</span></div>
      ${botao('sair','Salvar e sair'+ic('sair'),'texto')}</div>
      <nav class="trilha" aria-label="Etapas">${passos.map(([k,label],i)=>
        botao('etapa',`<span>${i<ix?ic('ok'):i+1}</span><b>${label}</b>`,
          i===ix?'ativo':i<ix?'passado':'',
          `data-etapa="${k}" aria-label="Etapa ${i+1} de ${passos.length}, ${label}" ${i===ix?'aria-current="step"':''} ${i>max?'disabled':''}`)
      ).join('')}</nav>`;
  }
  function acoes(r,n){
    const label=detalhe?'Concluir serviço':n===7&&!r.avulsas.length?'Pular esta parte':'Continuar';
    return `<div id="aviso"></div><div class="acoes">
      ${botao('voltar',ic('voltar')+'Voltar','leve')}
      ${n===8?botao('enviar','Enviar para análise'+ic('enviar'),'forte','disabled'):botao('proximo',label+ic(detalhe?'ok':'seta'))}
      </div><span id="salvo" role="status">${RF.pendenteSalvar?'Salvando…':'Rascunho salvo neste navegador'}</span>`;
  }
  async function desenhar(){
    const token=++versaoTela, r=s.rel;
    if(!r||s.passo===1){
      try{await inicio(token);}
      catch(e){app.innerHTML=cabeca+erro(e.message)+botao('rever','Tentar novamente');}
      return;
    }
    document.body.classList.add('editando');
    if(RF.somenteLeitura(r)){
      app.innerHTML=['aprovado','em_analise'].includes(r.status)?enviado(r):cabeca+erro('Seu perfil não permite editar este relatório.');
      return;
    }
    if(rascunhoAtual!==r){
      rascunhoAtual=r; detalhe=null; diaEditado=0;
      if(s.passo===5){
        const escolha=localStorage.getItem('rfGuiado:'+r.id);
        detalhe=r.disciplinas.find(d=>d.id===escolha)||r.disciplinas.find(d=>RF.fotosSemServico(d.fotos));
        if(!detalhe)s.passo=4;
      }
    }
    const n=s.passo=Math.max(3,s.passo);
    s.discAt=detalhe?.id||null;
    const pagina={3:chuva,4:servicos,5:detalheServico,6:visao,7:avulsas,8:enviarTela}[n];
    app.innerHTML=navegacao(r,n)+`<section class="pergunta">${observacoes(r,n)}${pagina(r,detalhe)}${acoes(r,n)}</section>`;
    RF.camposTexto(app);
    if(n===8)await verificar(r,token);
  }

  async function mudar(n,servico=null){
    const r=s.rel, anterior=s.passo, aberto=detalhe;
    if(n===anterior&&servico===aberto)return;
    if(n===5)localStorage.setItem('rfGuiado:'+r.id,servico.id);
    if(anterior===3&&n>3&&!RF.bloqueia(r,3).length)RF.completarChuva(r);
    const max=r.etapa_max;
    // A lista e o editor são uma só etapa aqui, mas preservam as duas etapas do modo completo.
    s.passo=n;r.etapa_max=Math.max(n,max||2);
    RF.pendenteSalvar=true;
    if(!await RF.salvarAgora()){
      if(s.rel===r){s.passo=anterior;r.etapa_max=max;}
      return;
    }
    detalhe=servico;
    await desenhar();
    if(n===4&&aberto){
      window.scrollTo(0,servicoPos);
      $(`[data-item="${r.disciplinas.indexOf(aberto)}"]`)?.focus({preventScroll:true});
    }else focoTopo();
  }
  async function sair(){
    if(s.rel&&!RF.somenteLeitura(s.rel)){
      RF.pendenteSalvar=true;
      if(!await RF.salvarAgora())return;
    }
    s.rel=null; s.passo=1; s.discAt=null; s.origem=null; s.aba='rel';
    await desenhar();focoTopo();
  }
  async function avancar(r){
    if(detalhe){
      if(!detalhe.na&&detalhe.pct==null){$('#total')?.focus();return mostrarErro('Informe o percentual ou marque “Sem atividade no mês”.');}
      if(RF.fotosSemServico(detalhe.fotos)){
        $$('[data-fdesc]',app).find(t=>!t.value.trim())?.focus();
        return mostrarErro('Descreva o serviço de cada foto.');
      }
      return mudar(4);
    }
    const n=s.passo;
    const pend=RF.bloqueia(r,n);
    if(n===4){
      const falta=r.disciplinas.find(d=>pendencia(d));
      if(falta){
        servicoPos=window.scrollY;
        await mudar(5,falta);
        if(detalhe===falta)mostrarErro(pendencia(falta)==='Informar %'?'Falta informar o total deste serviço.':pendencia(falta));
        return;
      }
    }
    if(pend.length){
      if(n===6&&$('.motivo',app)){
        $('.motivo',app).open=true;$('#visExc')?.focus();
        return mostrarErro('Adicione uma foto ou explique por que não tem uma.');
      }
      return mostrarErro(pend[0]);
    }
    return mudar(passos[porGrupo(n)+1][0]);
  }
  function remover(r,i){
    const lista=detalhe?detalhe.fotos:s.passo===6?r.visao:r.avulsas, f=lista[i];
    if(!f)return;
    perguntar(`<h2 id="perguntaTitulo">Remover esta foto?</h2>${RF.fm[f.id]?.thumb?`<img class="prever" src="${esc(RF.fm[f.id].thumb)}" alt="Foto escolhida">`:''}${botoesModal('Remover','perigo')}`,()=>{
      if(r!==s.rel||lista[i]!==f)return;
      lista.splice(i,1);
      RF.apagarFotoSeLivre(r,f.id);
      RF.alterou();desenhar();
    });
  }
  async function executar(b){
    const a=b.dataset.guia, r=s.rel, n=s.passo;
    if(a==='rever')return desenhar();
    if(a==='outra'){escolha={obra:b.dataset.id};return desenhar();}
    if(a==='iniciar')return iniciar();
    if(a==='inicio'||a==='sair')return sair();
    if(!r||RF.somenteLeitura(r))return;
    switch(a){
      case 'etapa': case 'resolver': return mudar(+b.dataset.etapa);
      case 'voltar': return n===3?sair():mudar(n===5?4:passos[porGrupo(n)-1][0]);
      case 'proximo': return avancar(r);
      case 'dia': return editarDia(r,+b.dataset.dia);
      case 'servico': servicoPos=window.scrollY;return mudar(5,r.disciplinas[+b.dataset.item]);
      case 'zerar': {
        const vazios=r.disciplinas.filter(d=>!d.na&&d.pct==null&&limiteDe(d).min===0);
        return perguntar(`<h2 id="perguntaTitulo">Marcar os serviços sem percentual como 0%?</h2><p>Os valores já preenchidos serão mantidos.</p>${botoesModal('Marcar 0%')}`,()=>{
          vazios.forEach(d=>{d.pct=0;});RF.alterou();desenhar();
        });
      }
      case 'repetir': {
        const fonte=detalhe.fotos.find(f=>RF.servicoPreenchido(f));
        if(!fonte)return mostrarErro('Preencha a descrição de uma foto primeiro.');
        detalhe.fotos.forEach(f=>{if(!RF.servicoPreenchido(f))f.desc=fonte.desc;});
        RF.alterou();return desenhar();
      }
      case 'remover': return remover(r,+b.dataset.foto);
      case 'enviar':
        return perguntar(`<h2 id="perguntaTitulo">Enviar agora?</h2><p>${esc(r.obra_nome)} · ${nomeComp(r.competencia)}</p><p>As fotos e o relatório ficarão públicos na demonstração. A edição ficará bloqueada durante a análise.</p>${botoesModal('Sim, enviar')}`,async()=>{
          b.disabled=true;b.textContent='Enviando…';
          try{await RF.enviar(r,true);}finally{
            if(r===s.rel&&r.status!=='em_analise')await desenhar();
            else focoTopo();
          }
        });
    }
  }
  app.addEventListener('change',ev=>{
    const alvo=ev.target;
    if(alvo.id==='obra'||alvo.id==='mes'){
      escolha=alvo.id==='obra'?{obra:alvo.value}:{...escolha,comp:alvo.value};
      desenhar().then(()=>$('#'+alvo.id)?.focus({preventScroll:true}));
    }else if((alvo.id==='parado'||alvo.id==='na')&&detalhe)situacao(alvo);
  });
  app.addEventListener('input',ev=>{
    if($('#aviso'))$('#aviso').textContent='';
    if(ev.target.id==='total')percentual(ev.target);
  });
  app.addEventListener('focusin',ev=>{if(ev.target.id==='total')ev.target.select();});
  app.addEventListener('keydown',ev=>{
    if(ev.key==='Enter'&&ev.target.id==='total'){ev.preventDefault();$('[data-guia="proximo"]')?.click();}
  });
  app.addEventListener('click',async ev=>{
    const b=ev.target.closest('button');
    if(!b||b.disabled)return;
    if(navegando||RF.subindo||RF.enviando){ev.stopPropagation();return;}
    if(detalhe&&!percentual($('#total'))){
      ev.stopPropagation();$('#total')?.focus();return;
    }
    if(!b.dataset.guia)return;
    ev.stopPropagation();
    navegando=true;
    try {await executar(b);}
    catch(e){mostrarErro(e.message||'Não foi possível continuar. Tente de novo.');}
    finally{navegando=false;}
  });
  app.addEventListener('drop',ev=>{
    if(detalhe&&!percentual($('#total'))){ev.preventDefault();ev.stopPropagation();$('#total')?.focus();}
  });
  // O aviso de demonstração continua visível na entrada. Durante a edição, só a tarefa atual.
  document.addEventListener('DOMContentLoaded',()=>{
    for(const faixa of $$('body > div'))if(faixa.textContent.startsWith('AMBIENTE DE DEMONSTRAÇÃO'))faixa.classList.add('faixa-demo');
  });
  return desenhar;
};
