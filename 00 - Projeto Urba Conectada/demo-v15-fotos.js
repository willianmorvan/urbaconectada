/* Ambiente de demonstração, sem acesso a dados corporativos. */
(function(){
 'use strict';
 const PREFIX='uc-demo-v1:', BASE=new URL('.',document.currentScript.src);
 const blocked=()=>Promise.reject(new DOMException('Demonstração: acesso a arquivos locais desativado.','NotAllowedError'));
 for(const n of ['showDirectoryPicker','showOpenFilePicker','showSaveFilePicker'])Object.defineProperty(window,n,{value:blocked,configurable:true});
 window.UCDEMO={ready:Promise.reject(new Error('Inicialização da demonstração falhou.'))};window.UCDEMO.ready.catch(()=>{});
 function isolate(name){
   const store=window[name], proto=Storage.prototype;
   const get=k=>proto.getItem.call(store,PREFIX+k),set=(k,v)=>proto.setItem.call(store,PREFIX+k,String(v)),del=k=>proto.removeItem.call(store,PREFIX+k);
   const keys=()=>{const r=[];for(let i=0;i<store.length;i++){const k=proto.key.call(store,i);if(k&&k.startsWith(PREFIX))r.push(k.slice(PREFIX.length));}return r;};
   const methods={getItem:get,setItem:set,removeItem:del,key:i=>keys()[i]??null,clear:()=>keys().forEach(del)};
   Object.defineProperty(window,name,{value:new Proxy({},{get:(_,k)=>k==='length'?keys().length:typeof k==='symbol'?undefined:Object.prototype.hasOwnProperty.call(methods,k)?methods[k]:get(k)??undefined,set:(_,k,v)=>{set(k,v);return true;},deleteProperty:(_,k)=>{del(k);return true;},ownKeys:()=>keys(),getOwnPropertyDescriptor:(_,k)=>keys().includes(k)?{enumerable:true,configurable:true}:undefined}),configurable:true});
 }
 isolate('localStorage');isolate('sessionStorage');
 const db=window.indexedDB;
 for(const n of ['open','deleteDatabase']){const old=db[n].bind(db);Object.defineProperty(db,n,{value:(name,...args)=>old(PREFIX+name,...args),configurable:true});}
 if(db.databases){const old=db.databases.bind(db);Object.defineProperty(db,'databases',{value:async()=> (await old()).filter(d=>d.name&&d.name.startsWith(PREFIX)).map(d=>({...d,name:d.name.slice(PREFIX.length)})),configurable:true});}
 const nativeRoot=navigator.storage&&navigator.storage.getDirectory&&navigator.storage.getDirectory.bind(navigator.storage);
 const rootPromise=nativeRoot?nativeRoot().then(h=>h.getDirectoryHandle('urba-demo-v1',{create:true})):Promise.reject(new Error('Use Chrome ou Edge com armazenamento privado habilitado.'));
 if(nativeRoot)Object.defineProperty(navigator.storage,'getDirectory',{value:()=>rootPromise,configurable:true});
 async function folder(root,segments){let h=root;for(const n of segments)h=await h.getDirectoryHandle(n,{create:true});return h;}
 async function seed(h,name,data){try{await h.getFileHandle(name);return;}catch(e){if(e.name!=='NotFoundError')throw e;}const w=await(await h.getFileHandle(name,{create:true})).createWritable();await w.write(JSON.stringify(data,null,2));await w.close();}
 const ready=rootPromise.then(async root=>{
   const common=await folder(root,['00 - Projeto Urba Conectada','Banco de dados','_Comum']);
   const salt=crypto.getRandomValues(new Uint8Array(16));
   const key=await crypto.subtle.importKey('raw',new TextEncoder().encode('UrbaDemo2026!'),'PBKDF2',false,['deriveBits']);
   const hash=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:150000},key,256);
   const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b)));
   await seed(common,'comum_usuario.json',[{id:1,nome:'Usuário Demonstração',email:'teste@demo.invalid',perfil:'suporte',situacao:'ativo',senha_hash:b64(hash),senha_sal:b64(salt),senha_iter:150000}]);
   await seed(common,'comum_acesso_parametro.json',[{id:1,chave:'dominios',valor:'demo.invalid'},{id:2,chave:'dias_manter_conectado',valor:30}]);
   const mods=[['producao','Produção'],['planejamento_controle','Planejamento e Controle'],['orcamentos','Orçamentos'],['projetos_complementares','Projetos Complementares'],['pre_obra','Pré-obra'],['qualidade','Qualidade'],['sst','SST'],['meio_ambiente','Meio Ambiente'],['assistencia_tecnica','Assistência Técnica'],['pos_legal','Pós-legal'],['conexoes','Conexões entre áreas']];
   await seed(common,'comum_modulo.json',mods.map(([id,nome],i)=>({id,nome,ativo:true,ordem:i+1})));
   for(const n of ['submodulo','permissao','pedido_acesso','acesso_historico'])await seed(common,'comum_'+n+'.json',[]);
   return root;
 });
 ready.catch(e=>console.error('Demonstração:',e));window.UCDEMO={ready,folder};
 document.addEventListener('DOMContentLoaded',()=>{
   const banner=document.createElement('div');banner.textContent='AMBIENTE DE DEMONSTRAÇÃO · Dados fictícios · OneDrive desativado';
   banner.style.cssText='position:relative;box-sizing:border-box;flex:0 0 auto;width:100%;padding:4px 12px;background:#f39530;color:#173f35;font:600 11px/1.4 Segoe UI,Arial,sans-serif;text-align:center;pointer-events:none';
   document.body.prepend(banner);document.title='DEMO · '+document.title;
   document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href]');if(!a)return;let u;try{u=new URL(a.href);}catch{return;}if(u.protocol==='mailto:'||(u.origin===BASE.origin&&!u.pathname.startsWith(BASE.pathname))){e.preventDefault();e.stopImmediatePropagation();alert('Esta ação não está disponível na demonstração.');}},true);
   document.addEventListener('click',e=>{if(e.target.matches&&e.target.matches('input[type=file]')&&!(e.target.matches('input[data-rf-photo-local]')&&location.pathname.includes('/relatorio-fotografico/'))){e.preventDefault();e.stopImmediatePropagation();alert('Importação de arquivos locais desativada na demonstração.');}},true);
 });
})();
/* Compatibilidade com scripts em cache: aplica o adaptador logo após a definição de UCPastas. */
(function(){
 let current=window.UCPastas;
 const apply=()=>{const P=current,D=window.UCDEMO;if(!P||!D)return;
 P.temNavegador=true;P.situacao=async()=>{await D.ready;return 'ok';};
 P.nomeGuardado=async()=> 'Base fictícia da demonstração';
 P.conectar=async()=>{try{await D.ready;P.avisar();return '';}catch(e){return e.message;}};
 P.permitir=async()=>{await D.ready;return 'ok';};
 P.pasta=async chave=>{const cam=Array.isArray(chave)?chave:P.CAMINHOS[chave];return cam?D.folder(await D.ready,cam):null;};
 P.situacaoX=async()=> 'nada';P.conectarX=async()=> 'Pastas externas desativadas na demonstração.';
 P.permitirX=async()=> 'nada';P.pastaFora=async()=>null;
 P.tutorial=()=>'<p>Base fictícia da demonstração. Não é necessário conectar pastas.</p>';
 P.instrucoes=()=> 'Demonstração: nenhuma pasta corporativa deve ser conectada.';
 };
 Object.defineProperty(window,'UCPastas',{configurable:true,get:()=>current,set:v=>{current=v;queueMicrotask(apply);}});
 apply();
})();