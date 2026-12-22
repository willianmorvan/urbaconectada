/* Demonstração. O site lê o ramo de dados e publica cada envio/decisão em um
   único commit. Rascunhos, configurações e credenciais ficam fora do Git. */
(function () {
'use strict';
const REPO = 'willianmorvan/urbaconectada', RAMO = 'relatorios-demo';
const BASE = 'Banco de dados/Relatório Fotográfico', INDICE = BASE + '/indice.json';
const API = 'https://api.github.com/repos/' + REPO + '/';
const RAW = 'https://raw.githubusercontent.com/' + REPO + '/';
const URL_GIT = 'https://github.com/' + REPO + '/tree/' + RAMO + '/';
const cod = path => path.split('/').map(encodeURIComponent).join('/');
const serializar = obj => JSON.stringify(obj, null, 1) + '\n';
const shaOK = s => /^[a-f0-9]{40}$/.test(s);
const idOK = s => /^\d+_\d{4}-(0[1-9]|1[012])$/.test(s);
const revisaoOK = s => /^R[0-9]{2,6}$/.test(s);
const pausa = ms => new Promise(ok => setTimeout(ok, ms));
function exigir(valor, msg) { if (!valor) throw new Error(msg); return valor; }
function nomeArquivo(nome) {
  return String(nome || 'foto').normalize('NFC').replace(/[^\p{L}\p{N} ._()-]/gu,'_')
    .replace(/^\.+|\.+$/g,'').trim().slice(0,85) || 'foto';
}
function hashHex(bytes) {return Array.from(new Uint8Array(bytes), x=>x.toString(16).padStart(2,'0')).join('');}
async function hashFoto(blob) {return hashHex(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()));}
function base64(blob) {
  return new Promise((ok,erro)=>{
    const leitor=new FileReader();
    leitor.onerror=()=>erro(new Error('Não foi possível ler o arquivo para envio.'));
    leitor.onload=()=>ok(leitor.result.split(',')[1]); leitor.readAsDataURL(blob);
  });
}
async function requisicao(url,op,formato='json') {
  const c=new AbortController(), t=setTimeout(()=>c.abort(), op.method ? 120000 : 30000);
  try {
    const res=await fetch(url,{...op,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:c.signal});
    if (!res.ok) {
      const espera=res.status===429 || res.headers.get('x-ratelimit-remaining')==='0';
      const msg=espera?'Limite temporário do GitHub. Aguarde alguns minutos e tente novamente.':
        res.status===401 || res.status===403?'Sem autorização no GitHub. Confira o acesso ao repositório e a permissão de gravação de conteúdo.':
        res.status===409 || res.status===422?'O GitHub recusou a gravação. Atualize os dados e confira se outra pessoa alterou o relatório.':
        'GitHub indisponível para este arquivo (HTTP '+res.status+').';
      throw Object.assign(new Error(msg), {status:res.status,espera});
    }
    return await res[formato]();
  } catch(e) {
    if(e.name==='AbortError') throw new Error('O GitHub demorou para responder. Atualize os dados antes de reenviar.');
    if(e instanceof TypeError) throw new Error('Sem conexão com o GitHub. Verifique a rede e tente novamente.');
    throw e;
  } finally {clearTimeout(t);}
}
function indiceValido(x) {
  exigir(x?.formato===1 && Number.isSafeInteger(x.seq) && x.seq>=0 && x.relatorios && typeof x.relatorios==='object' && !Array.isArray(x.relatorios),'Índice do acervo inválido.');
  for(const [id,item] of Object.entries(x.relatorios)) exigir(idOK(id) && /^[a-f0-9-]{36}$/.test(item?.marca),'Registro de sincronização inválido.');
  return x;
}
function repositorio(autorizar) {
  // A autorização dura somente nesta aba. Nunca viaja para raw, storage ou URLs.
  let chave='', ultimaGravacao=0;
  const desligar=()=>{chave='';};
  window.addEventListener('pagehide',desligar);
  async function api(path,method,body) {
    if(method) {
      exigir(chave,'Autorize a gravação no GitHub.');
      await pausa(Math.max(0,1050 - (Date.now()-ultimaGravacao)));
      ultimaGravacao=Date.now();
    }
    const headers={Accept:'application/vnd.github+json'};
    if(chave) headers.Authorization='Bearer '+chave;
    if(method) headers['Content-Type']='application/json';
    try {return await requisicao(API+path,{headers,method,body:method?JSON.stringify(body):undefined});}
    catch(e){if(e.status===401 || (e.status===403 && !e.espera)) desligar();throw e;}
  }
  const ler = async (path,versao,binario=false,ref=RAMO) => {
    exigir(ref===RAMO||shaOK(ref),'Origem inválida.');
    exigir(path.startsWith(BASE+'/') && !path.split('/').some(p=>!p||p==='..'||p==='.'),'Caminho inválido.');
    const url=RAW+ref+'/'+cod(path)+'?v='+encodeURIComponent(versao);
    try {return await requisicao(url,{},binario?'blob':'json');}
    catch(e){
      if(e.espera)throw e;
      // Em redes que bloqueiam raw, utiliza uma leitura pela API do mesmo projeto.
      const headers={Accept:'application/vnd.github.raw+json'};
      if(chave)headers.Authorization='Bearer '+chave;
      return requisicao(API+'contents/'+cod(path)+'?ref='+ref+'&v='+encodeURIComponent(versao),{headers},binario?'blob':'json');
    }
  };
  async function iniciar() {
    if(!chave)chave=await autorizar();
    exigir(chave,'Gravação cancelada. A versão anterior foi mantida.');
    const ponteiro=await api('git/ref/heads/'+RAMO+'?t='+Date.now());
    const pai=ponteiro.object.sha;
    exigir(shaOK(pai),'Não foi possível identificar a versão do acervo.');
    const ref=await api('git/commits/'+pai);
    const indice=indiceValido(await ler(INDICE,pai,false,pai));
    const itens=new Map();
    const incluir=(path,valor)=>itens.set(path,{path,type:'blob',mode:'100644',...valor});
    const json=(p,d)=>incluir(p,{content:serializar(d)});
    const usar=(p,sha)=>{exigir(shaOK(sha),'Arquivo inválido.');incluir(p,{sha});};
    async function binario(p,blob) {
      exigir(blob?.size>0,'Arquivo vazio. Verifique o acervo.');
      exigir(blob.size<=100*1024*1024,'Um dos arquivos excede o limite de 100 MiB do GitHub.');
      const {sha}=await api('git/blobs','POST',{content:await base64(blob),encoding:'base64'});
      usar(p,sha);return sha;
    }
    async function concluir(msg) {
      json(INDICE,indice);
      const tree=await api('git/trees','POST',{base_tree:ref.tree.sha,tree:[...itens.values()]});
      const commit=await api('git/commits','POST',{message:msg,tree:tree.sha,parents:[pai]});
      // Sem force: se a outra tela publicou primeiro, nunca descartamos o trabalho dela.
      const salvo=await api('git/refs/heads/'+RAMO,'PATCH',{sha:commit.sha,force:false});
      exigir(salvo.object?.sha===commit.sha,'Atualize para confirmar se o GitHub recebeu a alteração.');
      return commit.sha;
    }
    return {indice,json,usar,binario,concluir};
  }
  return {ler,iniciar,desligar,conectado:()=>!!chave, conectar:async()=>{const s=await autorizar();if(s)chave=s;}};
}

window.iniciarGitRF=function (RF, local) {
  const {lerJ,gravarJ,dirDe,travaRel}=local;
  const {esc,clone,db}=RF;
  const original={...db};
  const espelho=['_github','registros'], edicoes=['_github','edicoes'];
  const pacotes=new Map(), imagens=new Map(), miniaturas=new Map(), baixando=new Map();
  let gravando=false, lendo=false, ultimoAviso='', intervalo=20000;
  const caminho=id=>{
    exigir(idOK(id),'Obra ou período inválido.');
    const [obra,comp]=id.split('_'),o=exigir(RF.obra(obra),'Obra desconhecida no clone.');
    return BASE+'/'+nomeArquivo(o.nome)+'/'+comp.replace('-','/');
  };
  function validar(p,id,marca) {
    const r=p?.rel;
    exigir(r?.id===id && id===r.obra_id+'_'+r.competencia && r._git===marca && Number.isSafeInteger(p.seq) &&
       Array.isArray(r.versoes) && r.versoes.length && Array.isArray(r.disciplinas) && RF.STATUS[r.status] &&
       p.fotos && p.revisoes && r.versoes.at(-1).v===r.versao_atual,'Registro incompleto. Atualize os dados.');
    const versoes=new Set();
    for(const v of r.versoes){
      const snap=p.revisoes[v.v];
      exigir(revisaoOK(v.v) && !versoes.has(v.v) && snap?.id===id && snap.versao===v.v && Array.isArray(v.areas) && v.aprovacoes && Array.isArray(v.decisoes),'Revisão inválida.');
      versoes.add(v.v);
      for(const f of RF.idsFotos(snap))exigir(Object.hasOwn(p.fotos,f),'Acervo incompleto na revisão '+v.v+'.');
    }
    for(const [k,m] of Object.entries(p.fotos)){
      exigir(k===m.id && k.startsWith('f_'+id+'_') && /^f_[\w-]+$/.test(k) && /^[a-z0-9]+$/.test(m.ext) &&
        shaOK(m.sha) && versoes.has(m.origem) && /^[0-9a-f]{64}$/.test(m.hash),'Metadados de foto inválidos.');
    }
    return p;
  }
  function registrar(p) {
    pacotes.set(p.rel.id,p);
    for (const m of Object.values(p.fotos))imagens.set(m.id,{m,id:p.rel.id});
  }
  async function guardar(p) {
    registrar(p);
    try {await gravarJ(espelho,p.rel.id+'.json',p,0);}
    catch(e){RF.msg('GitHub atualizado. Sem espaço para manter uma cópia neste navegador.','aviso');}
  }
  const pastaVersao=(id,v)=>caminho(id)+'/Revisões/'+v;
  const arqFoto=(id,m)=>pastaVersao(id,m.origem)+'/Fotos/'+m.id+'.'+m.ext;
  async function metaRemota(k){
    const foto=imagens.get(k); if(!foto)return null;
    const {m,id}=foto, dir=pastaVersao(id,m.origem);
    if(!miniaturas.has(dir)){
      miniaturas.set(dir,git.ler(dir+'/miniaturas.json',m.sha).catch(e=>{miniaturas.delete(dir);throw e;}));
    }
    const thumb=(await miniaturas.get(dir))[k];
    exigir(typeof thumb==='string' && thumb.startsWith('data:image/jpeg;base64,'),'Miniatura indisponível.');
    const meta={...m,thumb};delete meta.origem;delete meta.sha;
    return meta;
  }
  async function fotoRemota(k) {
    if(!imagens.has(k))return null;
    if(!baixando.has(k))baixando.set(k,(async()=>{
      const {m,id}=imagens.get(k);
      const blob=await git.ler(arqFoto(id,m),m.sha,true);
      exigir(blob.size===m.tam && await hashFoto(blob)===m.hash,'Foto incompleta. Atualize o acervo.');
      const meta=RF.fm[k] ||= await metaRemota(k);
      try{await original.put('fmeta',k,meta);await original.put('foto',k,blob);}catch(_){/* cópia local opcional */}
      return blob;
    })().finally(()=>baixando.delete(k)));
    return baixando.get(k);
  }
  // A cópia anterior ao compartilhamento permanece intacta no navegador.
  async function atual(p){
    const salvo=await lerJ(edicoes,p.rel.id+'.json');
    return salvo?._git===p.rel._git ? salvo : clone(p.rel);
  }
  db.get=async(l,k)=>{
    if(l==='rel' && pacotes.has(k))return atual(pacotes.get(k));
    if(l==='versao'){
      const [id,v]=k.split('#'),p=pacotes.get(id);
      if(p){
        if(Object.hasOwn(p.revisoes,v))return clone(p.revisoes[v]);
        return null;
      }
    }
    const valor=await original.get(l,k);
    if(valor!=null)return valor;
    if(l==='fmeta')return metaRemota(k);
    if(l==='foto')return fotoRemota(k);
    return valor;
  };
  db.put=async(l,k,v)=>{
    if(l==='rel' && v._git)return gravarJ(edicoes,k+'.json',v);
    return original.put(l,k,v);
  };
  db.existe=async(l,k)=> (l==='foto' && imagens.has(k)) || original.existe(l,k);
  db.todos=async l=>{
    const lista=await original.todos(l);
    if(l!=='rel')return lista;
    const conjunto=new Map(lista.map(r=>[r.id,r]));
    for(const [id,p] of pacotes)conjunto.set(id,await atual(p));
    return [...conjunto.values()];
  };

  const git=repositorio(autorizar);
  let versaoEmEnvio=null;
  const prepararVersao=snap=>{versaoEmEnvio=snap;};
  let painel,acao,indicador,progresso,ultimoIndice=0,atualizarTela=false;
  function aviso(texto,alerta=false){
    if(!indicador)return;
    indicador.textContent=texto;
    indicador.classList.toggle('aviso',alerta);
    acao.textContent=git.conectado()?'Desconectar gravação':'Autorizar gravação';
    acao.disabled=gravando;
  }
  const hora=()=>new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
  function autorizar(){
    return new Promise(resolve=>{
      const d=document.createElement('dialog');
      d.className='rf-git-dialogo';
      d.setAttribute('aria-labelledby','gitTitulo');
      d.innerHTML='<h3 id="gitTitulo">Autorizar gravação no GitHub</h3>'+
        '<p>Para consultar os relatórios, basta o login de teste. Para enviar, devolver ou aprovar, use sua própria autorização do GitHub.</p>'+
        '<p><a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">Criar token de acesso restrito</a> para <strong>'+REPO+'</strong> com a permissão <strong>Contents · Read and write</strong>. Escolha uma validade curta.</p>'+
        '<label>Token pessoal do GitHub<input type="password" autocomplete="off" spellcheck="false" autocapitalize="off" required></label>'+
        '<p class="rf-git-dica">O token fica na memória desta aba até desconectar ou sair da página. Não compartilhe seu token. Use somente arquivos fictícios na demonstração.</p>'+
        '<div><button type="button" class="btn">Cancelar</button> <button type="button" class="btn pri" disabled>Continuar</button></div>';
      const campo=d.querySelector('input'),[sair,ok]=d.querySelectorAll('button');
      const fechar=s=>{campo.value='';d.remove();resolve(s);};
      d.oncancel=e=>{e.preventDefault();fechar('');};sair.onclick=()=>fechar('');
      campo.oninput=()=>{ok.disabled=!campo.value.trim();};
      campo.onkeydown=e=>{if(e.key==='Enter'&&!ok.disabled){e.preventDefault();ok.click();}};
      ok.onclick=()=>fechar(campo.value.trim());
      document.body.appendChild(d);d.showModal();campo.focus();
    });
  }
  function etapa(msg){
    if(!progresso){
      progresso=document.createElement('dialog');
      progresso.className='rf-git-dialogo';
      progresso.setAttribute('aria-label','Gravando no GitHub');
      progresso.innerHTML='<h3>Gravando no GitHub</h3><p role="status"></p><progress></progress><small>Mantenha a página aberta até a confirmação.</small>';
      progresso.oncancel=e=>e.preventDefault();document.body.appendChild(progresso);progresso.showModal();
    }
    progresso.querySelector('p').textContent=msg;
  }
  function transicao(at,r){
    if(!r.versoes?.length)return false;
    return at?.status!==r.status || at?.versao_atual!==r.versao_atual ||
      (r.status==='em_analise' && JSON.stringify(at.versoes)!==JSON.stringify(r.versoes));
  }
  async function anexarRevisoes(tx,p) {
    const id=p.rel.id, conhecidos=new Map(Object.values(p.fotos).map(f=>[f.hash,f.sha]));
    for(const {v} of p.rel.versoes) {
      exigir(revisaoOK(v),'Código de revisão inválido.');
      if(p.revisoes[v])continue;
      const snap=(versaoEmEnvio?.id===id && versaoEmEnvio.versao===v)?clone(versaoEmEnvio):await db.get('versao',id+'#'+v);
      exigir(snap?.id===id && snap.versao===v,'Não encontrei a revisão '+v+' neste navegador. Use o computador que fez o envio.');
      await RF.carregarMeta(snap);
      const pasta=pastaVersao(id,v), thumbs={}, ids=[...new Set(RF.idsFotos(snap))].filter(k=>!p.fotos[k]);
      for(const [i,k] of ids.entries()) {
        etapa(v+' · Foto '+(i+1)+' de '+ids.length);
        const meta=RF.fm[k];
        exigir(meta?.id===k && k.startsWith('f_'+id+'_') && /^f_[\w-]+$/.test(k) && /^[a-z0-9]{1,8}$/.test(meta.ext) && meta.thumb?.startsWith('data:image/jpeg;base64,'),'Há uma foto indisponível na revisão '+v+'.');
        const blob=await db.get('foto',k);
        exigir(blob?.size && blob.size===meta.tam,'Verifique a foto '+meta.nome+' da revisão '+v+'.');
        const hash=await hashFoto(blob);
        exigir(!/^[0-9a-f]{64}$/i.test(meta.hash) || meta.hash.toLowerCase()===hash,'A foto '+meta.nome+' foi alterada. Confira o original.');
        const m={...meta,hash,origem:v};thumbs[k]=m.thumb;delete m.thumb;
        const path=arqFoto(id,m);
        if(conhecidos.has(hash)){m.sha=conhecidos.get(hash);tx.usar(path,m.sha);}
        else{m.sha=await tx.binario(path,blob);conhecidos.set(hash,m.sha);}
        p.fotos[k]=m;
      }
      p.revisoes[v]=snap;
      tx.json(pasta+'/versao.json',snap);
      const mini=new Blob([JSON.stringify(thumbs)],{type:'application/json'});
      if(mini.size>1024*1024)await tx.binario(pasta+'/miniaturas.json',mini);
      else tx.json(pasta+'/miniaturas.json',thumbs);
    }
  }
  async function arquivar(tx,p) {
    const r=p.rel,v=r.aprovada_v,ver=r.versoes.at(-1);
    exigir(v===r.versao_atual && ver.areas.length && ver.areas.every(a=>ver.aprovacoes[a]),'A aprovação da revisão atual está incompleta.');
    const snap=p.revisoes[v], pasta=caminho(r.id)+'/Aprovados/'+v;
    etapa('Gerando PDF da revisão '+v+'…');
    await RF.carregarMeta(snap);
    const pdf=await RF.pdfArquivo(snap,etapa);
    exigir(pdf?.size && (await pdf.slice(0,5).text())==='%PDF-','O PDF da revisão não foi gerado.');
    etapa('Arquivando PDF e fotos aprovadas…');
    const arquivo='Relatório - '+r.competencia+' - '+v+'.pdf';
    await tx.binario(pasta+'/'+arquivo,pdf);
    // Reaproveita no Git os arquivos originais sem enviar os bytes novamente.
    function fotos(grupo,ids) {
      const unicos=new Set(), resultado=[];
      for(const k of ids){
        const m=p.fotos[k];
        if(unicos.has(m.sha))continue;
        unicos.add(m.sha);
        const nome=nomeArquivo(m.nome).replace(/\.[a-zA-Z0-9]{1,8}$/,'');
        const path=grupo+'/'+String(unicos.size).padStart(3,'0')+' - '+nome+'.'+m.ext;
        tx.usar(pasta+'/'+path,m.sha);resultado.push({arquivo:path,id:k,hash:m.hash});
      }
      return resultado;
    }
    tx.json(pasta+'/aprovacao.json',{obra:r.obra_nome,competencia:r.competencia,versao:v,
      aprovado_em:r.aprovado_em,aprovacoes:ver.aprovacoes,pdf:arquivo,
      fotos_avulsas:fotos('Fotos avulsas',(snap.avulsas||[]).map(f=>f.id)),
      fotos_relatorio:fotos('Fotos do relatório',RF.idsPdf(snap))});
  }
  async function publicar(rel){
    exigir(!gravando,'Outra gravação está em andamento.');
    const id=rel.id, dir=caminho(id);
    gravando=true;
    try{
      if(!git.conectado())await git.conectar();
      exigir(git.conectado(),'Gravação cancelada. A versão anterior foi mantida.');
      etapa('Conferindo a última versão…');
      const tx=await git.iniciar(), anterior=pacotes.get(id), localMarca=rel._git||'';
      exigir((tx.indice.relatorios[id]?.marca||'')===localMarca && (anterior?.rel._git||'')===localMarca,
        'Já existe outra versão desta obra e competência no GitHub. Volte ao início e clique em Atualizar. Nada foi sobrescrito.');
      if (['em_analise','aprovado'].includes(rel.status)) {
        // O índice da transação pode ter mudado enquanto o assistente estava aberto.
        const prefixo=rel.obra_id+'_';
        const ids=new Set([...Object.keys(tx.indice.relatorios),...pacotes.keys()]);
        for (const outro of ids) {
          if (outro===id || !outro.startsWith(prefixo)) continue;
          exigir(tx.indice.relatorios[outro]?.marca===pacotes.get(outro)?.rel._git,
            'Outro mês desta obra mudou. Volte à lista, clique em Atualizar e confira a evolução física.');
        }
        await RF.validarEvolucao(rel);
      }
      const marca=crypto.randomUUID(), p=anterior?clone(anterior):{revisoes:{},fotos:{}};
      p.seq=++tx.indice.seq;p.rel={...clone(rel),_git:marca};
      await anexarRevisoes(tx,p);
      validar(p,id,marca);
      if (['em_analise','aprovado'].includes(rel.status)) await RF.validarEvolucao(p.revisoes[rel.versao_atual]);
      if(rel.status==='aprovado')await arquivar(tx,p);
      tx.json(dir+'/relatorio.json',p);
      tx.indice.relatorios[id]={marca,versao:rel.versao_atual,status:rel.status};
      etapa('Confirmando a gravação no GitHub…');
      await tx.concluir('Relatório fotográfico · '+id+' · '+rel.versao_atual+' · '+RF.STATUS[rel.status][0]);
      rel._git=marca;
      await guardar(p);
      ultimoIndice=Math.max(ultimoIndice,p.seq);
      aviso('GitHub · Salvo às '+hora());
    }catch(e){aviso('GitHub · Gravação não confirmada',true);throw e;}
    finally{
      gravando=false;
      progresso?.remove();progresso=null;
      if(acao)acao.disabled=false;
    }
  }
  function link(r){
    if(!idOK(r.id)||!r.versoes?.length)return '';
    if(r._git){
      const aprovado=r.status==='aprovado'&&revisaoOK(r.aprovada_v);
      const dir=caminho(r.id)+(aprovado?'/Aprovados/'+r.aprovada_v:'');
      return '<a class="btn peq" target="_blank" rel="noopener noreferrer" href="'+esc(URL_GIT+cod(dir))+'">'+(aprovado?'Pasta aprovada':'Pasta no GitHub')+'</a>';
    }
    if(!['em_analise','aprovado','a_corrigir'].includes(r.status))return '';
    return '<button class="btn peq" data-g="publicar" data-id="'+esc(r.id)+'">Enviar ao GitHub</button>';
  }
  async function enviarAnterior(r){
    if(r._git||!r.versoes?.length||gravando)return;
    const ok=await RF.confirmar('Compartilhar relatório anterior','<p>Enviar '+esc(r.obra_nome)+' ('+esc(r.competencia)+') com suas revisões e fotos ao repositório público de testes? A cópia deste navegador será preservada.</p>','Enviar ao GitHub');
    if(!ok)return;
    try{
      await travaRel(r.id,async()=>{
        const atual=await db.get('rel',r.id);
        exigir(atual && !atual._git && atual.rev===r.rev,'Atualize a consulta antes de enviar.');
        await publicar(atual);
      });
      RF.msg('Relatório e revisões disponíveis no GitHub.');await RF.render();
    }catch(e){RF.msg(e.message,'erro');}
  }

  function ocupado(){
    return RF.pendenteSalvar||RF.subindo||RF.enviando||RF.confirmando||RF.s.rev||
      (RF.s.aba==='rel'&&RF.s.passo>1)||document.querySelector('.modal,dialog[open]');
  }
  // Um espelho é uma cópia de leitura. Um índice mais novo pode ter removido
  // a publicação mesmo sem acrescentar outra. Não tocar em edições independentes.
  async function retirarEspelho(id,p) {
    return travaRel(id,async()=>{
      if(pacotes.get(id)!==p || gravando || ocupado())return false;
      const nome=id+'.json', salvo=await lerJ(espelho,nome);
      if(salvo?.rel?._git===p.rel._git && salvo.seq===p.seq)
        await (await dirDe(espelho)).removeEntry(nome);
      pacotes.delete(id);
      for(const k of Object.keys(p.fotos))if(imagens.get(k)?.id===id)imagens.delete(k);
      for(const v of p.rel.versoes)miniaturas.delete(pastaVersao(id,v.v));
      atualizarTela=true;
      return true;
    });
  }

  // Limpeza pontual do teste de 17/12. Verificar a origem do envio A e a
  // assinatura do rascunho B, pois a mesma competência pode ser usada de novo.
  async function limparTesteDezembro() {
    if(!window.UCDEMO || !RF.arm?.teste || RF._raizTeste)return;
    const a='900001_2026-12', b='900002_2026-12';
    const origem='2f896911-db41-4c38-9474-c8950df57105';
    const p=pacotes.get(a);
    if(p?.rel.rascunho_uid===origem && [3,4].includes(p.seq) &&
       p.rel.status==='em_analise' && p.rel.versao_atual==='R00' && !p.rel.aprovado_em) {
      await retirarEspelho(a,p);
      ultimoIndice=Math.max(ultimoIndice,5);
    }
    for(const id of [a,b])await travaRel(id,async()=>{
      if(pacotes.has(id))return;
      const nome=id+'.json', r=await lerJ(['relatorios'],nome);
      if(!r || r.id!==id || id!==r.obra_id+'_'+r.competencia ||
         r.status!=='rascunho' || r._git || r.versoes?.length || r.versao_atual ||
         r.primeiro_envio || r.revisao_de || r.aprovada || r.aprovado_em)return;
      if(id===a){
        if(r.rascunho_uid!==origem || !(r.alterado_em<='2026-12-17T17:38:25'))return;
      }else if(r.obra_nome!=='Obra Demonstração B' ||
               r.alterado_por!=='Usuário Demonstração · Engenheiro da obra' ||
               !/^2026-12-17T17:35:[0-5]\d$/.test(r.alterado_em))return;
      let vd;
      try{vd=await dirDe(['versoes']);}catch(e){if(e.name!=='NotFoundError')throw e;}
      if(vd)for await(const f of vd.values())if(f.name.startsWith(id+'_R'))return;
      const fotos=new Set(RF.idsFotos(r));
      await (await dirDe(['relatorios'])).removeEntry(nome);
      for(const k of fotos){
        if(!k.startsWith('f_'+id+'_') || !/^f_[\w-]+$/.test(k))continue;
        await original.del('foto',k);
        await original.del('fmeta',k);
        delete RF.fm[k];
      }
    });
  }

  async function atualizar(manual=false){
    if(gravando||lendo||(!manual&&document.hidden))return;
    lendo=true;
    try{
      const idx=indiceValido(await git.ler(INDICE,Date.now()));
      exigir(idx.seq>=ultimoIndice,'Aguardando atualização do GitHub.');
      const pendentes=Object.entries(idx.relatorios).filter(([id,item])=>pacotes.get(id)?.rel._git!==item.marca);
      const novos=[];
      for(const [id,item] of pendentes){
        if(gravando)return;
        const p=validar(await git.ler(caminho(id)+'/relatorio.json',item.marca),id,item.marca);
        exigir(p.seq<=idx.seq && p.seq>(pacotes.get(id)?.seq||0),'Aguardando a versão mais recente do GitHub.');
        novos.push(p);
      }
      if(gravando)return;
      const removidos=[...pacotes].filter(([id,p])=>p.seq<idx.seq && !Object.hasOwn(idx.relatorios,id));
      if((novos.length||removidos.length)&&ocupado()){
        const msg='Há alterações no GitHub. Volte à lista para atualizar.';
        if(ultimoAviso!==msg||manual)RF.msg(msg,'aviso');
        aviso('GitHub · Atualização pendente',true);ultimoAviso=msg;return;
      }
      for(const p of novos){
        if(gravando||ocupado())return;
        const anterior=pacotes.get(p.rel.id);
        if(!anterior && await original.get('rel',p.rel.id)){
          RF.msg('A versão compartilhada aparece na lista. Sua cópia local anterior continua neste navegador.','aviso');
        }
        if(gravando||ocupado())return;
        await guardar(p);atualizarTela=true;
      }
      for(const [id,p] of removidos)await retirarEspelho(id,p);
      ultimoIndice=Math.max(ultimoIndice,idx.seq);
      if(atualizarTela&&!ocupado()&&!gravando){await RF.render();atualizarTela=false;}
      if(gravando)return;
      intervalo=20000;ultimoAviso='';
      aviso('GitHub · Atualizado às '+hora());
      if(manual)RF.msg((novos.length||removidos.length)?'Relatórios atualizados.':'A consulta está atualizada.');
    }catch(e){
      if(gravando)return;
      intervalo=e.espera?300000:60000;
      aviso('GitHub · Consulta local',true);
      if(manual)RF.msg(e.message,'erro');
    }finally{lendo=false;}
  }
  async function preparar(){
    try{
      const pasta=await dirDe(espelho,true);
      for await(const item of pasta.values()){
        const id=item.name.replace(/\.json$/,'');
        if(item.kind!=='file'||!idOK(id))continue;
        try{
          const p=await lerJ(espelho,item.name);
          if(/^[a-f0-9-]{36}$/.test(p?.rel?._git)){
            registrar(validar(p,id,p.rel._git));ultimoIndice=Math.max(ultimoIndice,p.seq);
          }
        }catch(_){/* Se a cópia local não abrir, buscar o registro no GitHub. */}
      }
    }catch(_){/* O navegador pode estar sem espaço para cópias. */}
    try {await limparTesteDezembro();}
    catch(e){RF.msg('Não foi possível concluir a limpeza das cópias de teste neste navegador.','aviso');}
    painel=document.createElement('div');painel.className='rf-git-barra';
    painel.innerHTML='<span role="status">GitHub · Consultando…</span><button type="button">Atualizar</button><button type="button">Autorizar gravação</button>';
    const [status,botao,auth]=painel.children;
    indicador=status;acao=auth;
    botao.onclick=()=>atualizar(true);
    auth.onclick=async()=>{
      if(gravando)return;
      if(git.conectado()){git.desligar();aviso('GitHub · Gravação desconectada');return;}
      await git.conectar();
      if(git.conectado())aviso('GitHub · Autorização nesta aba');
    };
    document.querySelector('#heroSub')?.after(painel);
    document.addEventListener('click',e=>{
      if(e.target.closest?.('[data-sair],#btnSair,#ucSair,#ucSairConta,[data-uc-logout]'))git.desligar();
    },true);
  }
  function acompanhar(){
    let timer;
    const repetir=async()=>{
      clearTimeout(timer);
      await atualizar();
      clearTimeout(timer);timer=setTimeout(repetir,intervalo);
    };
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)repetir();});
    window.addEventListener('focus',repetir);
    window.addEventListener('pageshow',e=>{if(e.persisted)repetir();});
    window.addEventListener('pagehide',()=>{clearTimeout(timer);aviso('GitHub · Gravação desconectada');});
    return repetir();
  }
  return {preparar,prepararVersao,acompanhar,atualizar,publicar,transicao,link,enviarAnterior,get gravando(){return gravando;}};
};
})();
