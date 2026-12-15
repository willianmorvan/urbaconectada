/* Dados inventados, exclusivamente para testar o Relatório Fotográfico. */
(function(){
 'use strict';
 const D=window.UCDEMO;
 if(!D||!D.folder)throw new Error('Ambiente de demonstração não inicializado.');
 async function seed(h,name,data){
   try{const f=await(await h.getFileHandle(name)).getFile();const old=JSON.parse(await f.text());if(Array.isArray(old)?old.length>0:old&&typeof old==='object')return;}catch(e){if(e.name!=='NotFoundError'&&!(e instanceof SyntaxError))throw e;}
   const w=await(await h.getFileHandle(name,{create:true})).createWritable();await w.write(JSON.stringify(data,null,2));await w.close();
 }
 D.ready=D.ready.then(async root=>{
   const bd=['00 - Projeto Urba Conectada','Banco de dados'];
   const common=await D.folder(root,[...bd,'_Comum']);
   const config=await D.folder(root,[...bd,'Produção','Relatório Fotográfico']);
   const reports=await D.folder(root,[...bd,'Produção','Relatório Fotográfico de Obra','_teste']);
   const obras=[{id:900001,nome:'Obra Demonstração A',sigla:'DMA',municipio:'Uberaba',uf:'MG',lotes:320,ativa:true},{id:900002,nome:'Obra Demonstração B',sigla:'DMB',municipio:'Ribeirão Preto',uf:'SP',lotes:240,ativa:true}];
   const svg='<svg xmlns="http://www.w3.org/2000/svg" width="900" height="520" viewBox="0 0 900 520"><rect width="900" height="520" fill="#e4eae4"/><rect x="40" y="50" width="820" height="380" rx="22" fill="#d1dec6" stroke="#195042" stroke-width="3"/><g fill="#faf9e9" stroke="#73917d" stroke-width="2">'+Array.from({length:40},(_,i)=>'<rect x="'+(70+(i%10)*76)+'" y="'+(80+Math.floor(i/10)*85)+'" width="63" height="62"/>').join('')+'</g><path d="M40 237H860M420 50V430" stroke="#68776e" stroke-width="22"/><text x="450" y="480" font-family="Arial" font-size="24" fill="#195042" text-anchor="middle">IMPLANTAÇÃO FICTÍCIA — DEMONSTRAÇÃO</text></svg>';
   const img='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
   await seed(common,'comum_obra.json',obras);
   await seed(common,'comum_obra_ficha.json',obras.flatMap(o=>Object.entries({tipologia:'Loteamento aberto',area_total:o.lotes*500,area_util:o.lotes*280,extensao_viaria:o.lotes*11,engenheiro:'Engenheiro de demonstração',link_imagem:img}).map(([campo,valor])=>({obra_id:o.id,campo,valor}))));
   await seed(config,'relfoto_disciplina.json',['Terraplenagem','Drenagem','Rede de esgoto','Rede de água','Pavimentação','Rede elétrica'].map((disciplina,i)=>({id:i+1,disciplina,ativa:true,ordem:i+1,minimo_fotos:1})));
   await seed(reports,'parametros.json',{prazo_dia:10,areas:['Qualidade','Planejamento e Controle'],dispensas:[],revisores:{'Qualidade':['teste@demo.invalid'],'Planejamento e Controle':['teste@demo.invalid']},gestores:['teste@demo.invalid']});
   // A conta de suporte do ambiente fictício pode testar todos os papéis.
   return root;
 });
 D.ready.catch(e=>console.error('Base fictícia de relatórios:',e));
})();