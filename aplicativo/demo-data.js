'use strict';
window.OficinaDemo=(()=>{
 const key='oficina-demo:state:v1', now=()=>new Date().toISOString();
 const centers=[
  {label:'Centro, Campinas',lat:-22.905,lon:-47.061},
  {label:'Cambuí, Campinas',lat:-22.896,lon:-47.054},
  {label:'Taquaral, Campinas',lat:-22.877,lon:-47.052}
 ];
 const rows=[
  ['geladeira','Samsung','RF27 French Door','O freezer gela, mas o refrigerador está morno.','Cambuí',-22.896,-47.054,120,59],
  ['geladeira','Consul','CRM44 Frost Free','Acumula gelo no fundo e pinga na gaveta.','Vila Industrial',-22.915,-47.081,90,45],
  ['geladeira','Electrolux','IB55 Inverter','Começou a desligar e voltar sozinha.','Jardim Flamboyant',-22.889,-47.035,130,68],
  ['geladeira','Brastemp','BRB39','A porta passou a fechar mal e a comida não esfria.','Bonfim',-22.883,-47.076,85,39],
  ['maquina-de-lavar','Consul','CWH12','Enche de água e para antes de centrifugar.','Guanabara',-22.891,-47.067,85,42],
  ['maquina-de-lavar','Electrolux','LFE11','Bate forte na centrifugação mesmo com pouca roupa.','Vila Nova',-22.880,-47.062,100,55],
  ['maquina-de-lavar','Brastemp','BWK14','Vaza água por baixo no começo do ciclo.','Nova Campinas',-22.911,-47.037,95,47],
  ['maquina-de-lavar','Consul','CWL10','Pula a etapa de enxágue e deixa sabão nas roupas.','Jardim Chapadão',-22.881,-47.087,80,38],
  ['lava-e-seca','Samsung','WD11T','A lavagem termina, mas as roupas saem úmidas da secagem.','Taquaral',-22.877,-47.052,125,62],
  ['lava-e-seca','LG','VC4 CV5011','Parou no enxágue com água no tambor.','Jardim Proença',-22.925,-47.048,115,58],
  ['lava-e-seca','Electrolux','LSP11','A porta não trava e o ciclo não começa.','Barão Geraldo',-22.828,-47.087,140,70],
  ['lava-e-seca','Midea','HealthGuard MF200','O tambor raspa durante o giro e faz barulho.','Jardim Aurélia',-22.891,-47.102,110,54],
  ['micro-ondas','Electrolux','MTO30','A luz acende e o prato gira, mas não aquece.','Castelo',-22.889,-47.076,75,36],
  ['micro-ondas','Consul','CMO32','O painel acende, mas as teclas deixaram de responder.','Vila Itapura',-22.894,-47.063,80,40],
  ['micro-ondas','Panasonic','NN-ST67','Desliga pouco depois de iniciar o aquecimento.','Ponte Preta',-22.920,-47.063,95,48],
  ['micro-ondas','Brastemp','BMS46','O prato parou de girar embora o equipamento aqueça.','Jardim do Lago',-22.934,-47.084,75,35]
 ];
 const groups=['geladeira','lavadora','lava-e-seca','micro-ondas'];
 const customers=['Helena Prado','Rafael Tavares','Juliana Nogueira','Felipe Duarte','Mariana Lopes','André Vilela','Camila Moura','Diego Martins','Sofia Campos','Bruno Pires','Luana Rocha','Gustavo Leal','Isabela Melo','Renato Souza','Bianca Paes','Daniel Freitas','Patrícia Lima','Eduardo Reis','Alice Barreto','Ricardo Azevedo','Vanessa Alves','Marcelo Cunha'];
 const streets=['Rua Cenário das Flores','Alameda Exemplo do Ipê','Rua Fictícia do Sabiá','Travessa Cenário das Acácias','Rua Exemplo do Cedro','Alameda Fictícia das Andorinhas'];
 const catalog=rows.map(([requestKind,brand,model,description,neighborhood,lat,lon,visit,price],index)=>({
  offerId:'oferta-'+(index+1),requestKind,city:'Campinas',state:'SP',neighborhood,priceCents:price*100,
  minutes:95+index*3,detail:{brand,model,description,approximateLocation:{lat,lon},
   visitFeeCents:visit*100,evaluationAccepted:index!==11,
   photos:['assets/fotos/'+groups[Math.floor(index/4)]+'-'+(index%4+1)+'.jpg']}
 }));
 const lookup=id=>catalog.find(item=>item.offerId===id);
 const day=(date,offset)=>new Date(new Date(date).getTime()+offset*86400000).toISOString();
 const seed=()=>{
  const started=now();
  return {version:1,started,
   purchases:[0,5,8,13,2,10].map((index,n)=>({purchaseId:'historico-'+(n+1),offerId:catalog[index].offerId,
    purchasedAt:day(started,-n-1),priceCents:[4000,4500,5500,6500,3500,6000][n],archived:n>=4})),
   topups:[50000,50000,30000].map((amountCents,index)=>({id:'recarga-inicial-'+(index+1),amountCents,
    method:index===1?'CARTAO':'PIX',status:'CONFIRMADA',createdAt:day(started,-index-7),confirmedAt:day(started,-index-7)})),
   preferences:{opportunities:true,wallet:true},read:[]};
 };
 function persist(value){try{localStorage.setItem(key,JSON.stringify(value))}catch{}return value}
 let memory;
 function state(){
  try{const saved=JSON.parse(localStorage.getItem(key));if(saved?.version===1)return memory=saved}catch{}
  return memory??(memory=persist(seed()));
 }
 function save(value){memory=persist(value)}
 const initialIds=new Set(seed().purchases.map(p=>p.purchaseId));
 const commercialPurchases=s=>s.purchases.filter(p=>!initialIds.has(p.purchaseId));
 const expires=(s,o)=>new Date(new Date(s.started).getTime()+o.minutes*60000).toISOString();
 function offer(s,o){
  const {offerId,requestKind,city,neighborhood,priceCents}=o;
  return {offerId,requestKind,city,state:'SP',neighborhood,priceCents,expiresAt:expires(s,o)};
 }
 function purchase(p){
  const o=lookup(p.offerId);
  return {purchaseId:p.purchaseId,requestKind:o.requestKind,city:o.city,state:o.state,neighborhood:o.neighborhood,
   priceCents:p.priceCents,purchasedAt:p.purchasedAt,archived:p.archived};
 }
 function consumer(p){
  const o=lookup(p.offerId), index=catalog.indexOf(o), historic=initialIds.has(p.purchaseId);
  const n=historic?15+Number(p.purchaseId.split('-').pop()):index;
  return {consumerName:customers[n],phone:'+5500'+String(n+1).padStart(9,'0'),
   address:streets[n%streets.length]+', '+(100+n*13)+' · '+o.neighborhood+', Campinas · endereço fictício'};
 }
 function statement(s){
  return [...s.purchases.map(p=>({id:p.purchaseId,kind:'LEAD_PURCHASE',amountCents:-p.priceCents,purchaseId:p.purchaseId,createdAt:p.purchasedAt})),
   ...s.topups.filter(t=>t.status==='CONFIRMADA').map(t=>({id:t.id,kind:'TOPUP_CONFIRMED',amountCents:t.amountCents,topupId:t.id,createdAt:t.confirmedAt}))]
   .sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||b.id.localeCompare(a.id));
 }
 const wallet=s=>statement(s).reduce((sum,row)=>sum+row.amountCents,0);
 const fail=(message,status=400,decision)=>{throw Object.assign(new Error(message),{status,decision})};
 const dateLocal=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'});
 function page(items,before,identify){
  const start=before?items.findIndex(row=>identify(row)===before)+1:0;
  const take=items.slice(start,start+50);
  return {items:take,next:start+50<items.length?identify(take.at(-1)):null};
 }
 function event(key,kind,target,at,amount=null,extra={}){return {key,kind,target,at,amount,...extra}}
 function notifications(s){
  const sold=new Set(commercialPurchases(s).map(p=>p.offerId)),read=new Set(s.read);
  const events=[
   ...catalog.map((o,i)=>event('offer:'+o.offerId,'offer',o.offerId,new Date(new Date(s.started).getTime()-i*60000).toISOString(),null,
    {available:!sold.has(o.offerId)&&expires(s,o)>now(),requestKind:o.requestKind})),
   ...s.purchases.map(p=>event('purchase:'+p.purchaseId,'purchase',p.purchaseId,p.purchasedAt,p.priceCents)),
   ...s.topups.filter(t=>t.status==='CONFIRMADA').map(t=>event('topup:'+t.id,'topup',t.id,t.confirmedAt,t.amountCents)),
   event('account:enabled','enabled',null,day(s.started,-8))
  ];
  return {preferences:{...s.preferences},events:events.map(e=>({...e,read:read.has(e.key)})).sort((a,b)=>b.at.localeCompare(a.at))};
 }
 function execute(command,options={}){
  const url=new URL(command,'https://local.invalid/'),path=url.pathname.slice(1).split('/'),q=url.searchParams;
  const body=options.body?JSON.parse(options.body):{};
  const s=state(),offerId=body.offerId;
  const notFound=()=>fail('Registro fictício não encontrado.',404);
  switch(path[0]){
   case 'offers':{
    const sold=new Set(commercialPurchases(s).map(p=>p.offerId));
    const available=catalog.filter(o=>!sold.has(o.offerId));
    if(available.length&&available.every(o=>expires(s,o)<=now())){s.started=now();save(s)}
    return {offers:available.filter(o=>expires(s,o)>now()).map(o=>offer(s,o))};
   }
   case 'details':return {locations:centers,offers:Object.fromEntries(catalog.map(o=>[o.offerId,o.detail])),
    purchases:Object.fromEntries(s.purchases.map(p=>[p.purchaseId,lookup(p.offerId).detail]))};
   case 'wallet':return {balanceCents:String(wallet(s)),reconciled:true};
   case 'statement':{
    const from=q.get('from'),to=q.get('to');
    const entries=statement(s).filter(e=>{const date=dateLocal.formatToParts(new Date(e.createdAt)).filter(part=>part.type!=='literal').reduce((fields,part)=>({...fields,[part.type]:part.value}),{});const iso=[date.year,date.month,date.day].join('-');return (!from||iso>=from)&&(!to||iso<=to)});
    const result=page(entries,q.get('before'),e=>e.id);
    return {entries:result.items,next:result.next};
   }
   case 'list-services':{
    if(path[1]==='archive'){
     const record=s.purchases.find(p=>p.purchaseId===body.purchaseId);
     if(!record)notFound();
     record.archived=body.archived===true;save(s);return {archived:record.archived};
    }
    const id=q.get('id'),view=q.get('view');
    const result=page(s.purchases.filter(p=>(!id||p.purchaseId===id)&&(!view||p.archived===(view==='archived')))
     .sort((a,b)=>b.purchasedAt.localeCompare(a.purchasedAt)),q.get('before'),p=>p.purchaseId);
    if(id&&!result.items.length)notFound();
    return {purchases:result.items.map(purchase),next:result.next,archivedCount:s.purchases.filter(p=>p.archived).length};
   }
   case 'purchase':{
    if(path.length>1){
     const record=s.purchases.find(p=>p.purchaseId===path[1]);if(!record||path[2]!=='contact')notFound();
     return {leadId:record.offerId,...consumer(record)};
    }
    const record=lookup(offerId);
    if(!record||expires(s,record)<=now())fail('Esta oportunidade já encerrou.',409,'OFERTA_INDISPONIVEL');
    if(commercialPurchases(s).some(p=>p.offerId===offerId))fail('Esta oportunidade já foi comprada.',409,'JA_COMPRADO');
    if(wallet(s)<record.priceCents)fail('Saldo insuficiente.',409,'SALDO_INSUFICIENTE');
    const item={purchaseId:'compra-'+offerId,offerId,priceCents:record.priceCents,purchasedAt:now(),archived:false};
    s.purchases.unshift(item);save(s);
    return {decision:'COMPRADO',purchaseId:item.purchaseId,priceCents:item.priceCents};
   }
   case 'topups':{
    const id=q.get('id'),result=page(s.topups.filter(t=>!id||t.id===id).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)),q.get('before'),t=>t.id);
    return {topups:result.items,next:result.next};
   }
   case 'simulate-topup':{
    if(path[1]){
     const item=s.topups.find(t=>t.id===path[1]);if(!item||path[2]!=='confirm')notFound();
     if(item.status==='CONFIRMADA')return {decision:'JA_CREDITADA'};
     item.status='CONFIRMADA';item.confirmedAt=now();save(s);return {decision:'CREDITADA'};
    }
    const amountCents=Number(body.amountCents);
    if(!Number.isSafeInteger(amountCents)||amountCents<100||amountCents>100000000||!['PIX','CARTAO'].includes(body.method))
     fail('Confira o valor e a forma de pagamento.');
    const id='sim-'+body.requestId,existing=s.topups.find(t=>t.id===id);
    if(existing)return {topupId:id,status:existing.status};
    s.topups.unshift({id,amountCents,method:body.method,status:'PENDENTE',createdAt:now()});
    save(s);return {topupId:id,status:'PENDENTE'};
   }
   case 'profile':return {name:'Mateus Henrique Oliveira',email:'mateus.oliveira@example.invalid',phone:'+5500000000000',city:'Campinas',state:'SP',
    accountStatus:'ATIVO',onboardingStatus:'HABILITADO',specialties:['geladeira','maquina-de-lavar','lava-e-seca','micro-ondas'],
    coverage:['Campinas / SP'],emailVerified:true,phoneVerified:true,documentStatus:'ACEITO',termsVersion:'Demonstração gratuita',
    termsAcceptedAt:day(s.started,-8)};
   case 'notifications':{
    if(path[1]==='read'){
     const eligible=new Set(notifications(s).events.map(e=>e.key));
     s.read=[...new Set([...s.read,...(body.keys??[]).filter(k=>eligible.has(k))])];save(s);return {ok:true};
    }
    return notifications(s);
   }
   case 'notification-settings':
    s.preferences={opportunities:body.opportunities===true,wallet:body.wallet===true};save(s);return {ok:true};
   default:return notFound();
  }
 }
 return {execute,defaultLocation:centers[0],reset:()=>{memory=undefined;try{localStorage.removeItem(key)}catch{}}};
})();

