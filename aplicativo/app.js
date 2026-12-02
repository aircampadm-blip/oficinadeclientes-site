'use strict';
const $=id=>document.getElementById(id);
const topbar=document.querySelector('.topbar');
new ResizeObserver(()=>{
 document.documentElement.style.setProperty('--sticky-topbar-height',topbar.offsetHeight+'px');
}).observe(topbar);
const model={offers:[],purchases:[],entries:[],topups:[],balance:null,entryNext:null,topupNext:null,purchaseNext:null,details:null};
const formatter=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const dateFormat=new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'});
const cash=value=>formatter.format(Number(value)/100);
const kind={geladeira:'Geladeira','maquina-de-lavar':'Máquina de lavar','lava-e-seca':'Lava e seca','micro-ondas':'Micro-ondas'};
const demo=true;
const $status=$('status');
let sessionEpoch=0, networkEpoch=0, partnerId, pendingOffer, loading, modifying, topupDraft;
let prefs={radius:25,kinds:[],location:OficinaDemo.defaultLocation};
let period={from:'',to:''};
const contacts=new Map();
const contactRequests=new Map(), purchaseContactFailures=new Set(), automaticContacts=new Set();
const purchaseMobile=matchMedia('(max-width: 480px)');
let purchaseLoader, purchaseRetry;
const services={active:[],archived:[],activeNext:null,archivedNext:null,count:0,kinds:[]};
let serviceRevision=0,archiveBusy=false,focusedService=null;
const serviceCandidates=()=>[...($('archived-services').open?services.archived:[]),...services.active];
const mobilePurchasesActive=()=>purchaseMobile.matches&&!$('panel-purchases').hidden&&partnerId&&navigator.onLine!==false;
let profile=null, notificationFeed=null, feedRequest=0, marking=false, renderedNotifications='';
const normalized=value=>String(value??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
const place=item=>[item.neighborhood,item.city,item.state].filter(Boolean).join(' · ');
function message(text,isError=false){$status.textContent=text;$status.className='status'+(isError?' error':'');
 $status.dataset.routine=String(text==='Informações atualizadas.')}
function node(tag,klass,text){const el=document.createElement(tag);if(klass)el.className=klass;if(text!==undefined)el.textContent=String(text);return el}
function append(parent,...children){parent.append(...children);return parent}
function empty(target,label){target.replaceChildren(node('p','empty',label))}
function button(label,klass,action){
 const element=node('button',klass,label);element.type='button';element.addEventListener('click',action);return element;
}
function formatDate(input){const d=new Date(input);return Number.isNaN(d.getTime())?'—':dateFormat.format(d)}
async function readDemo(command,options={}){return OficinaDemo.execute(command,options)}
function post(path,body){return readDemo(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})}
function fail(err,epoch){
 if(epoch!==sessionEpoch)return;
 message(err.message,true);
}
function validPoint(p){return p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180}
function preferenceKey(){return 'oficina-demo:preferences:'+partnerId}
function savePreferences(){
 if(!partnerId)return;
 try{localStorage.setItem(preferenceKey(),JSON.stringify({...prefs,serviceKinds:services.kinds}))}catch{}
 syncPreferences();renderOffers();
}
function loadPreferences(){
 prefs={radius:25,kinds:[],location:OficinaDemo.defaultLocation};
 services.kinds=[];
 try{
  const saved=JSON.parse(localStorage.getItem(preferenceKey()));
  if([5,10,25,50,100].includes(saved?.radius))prefs.radius=saved.radius;
  if(Array.isArray(saved?.kinds))prefs.kinds=saved.kinds.filter(key=>Object.hasOwn(kind,key));
  if(Array.isArray(saved?.serviceKinds))services.kinds=saved.serviceKinds.filter(key=>Object.hasOwn(kind,key));
  if(saved?.location===null||validPoint(saved?.location))prefs.location=saved.location;
 }catch{}
 syncPreferences();
}
function syncPreferences(){
 $('area-label').textContent=prefs.location?.label||'Definir localização';
 $('radius').value=String(prefs.radius);
 $('filter-count').textContent=String(prefs.kinds.length);
 $('filter-count').hidden=prefs.kinds.length===0;
 for(const checkbox of $('equipment').querySelectorAll('input'))checkbox.checked=prefs.kinds.includes(checkbox.value);
 for(const checkbox of $('service-equipment').querySelectorAll('input'))checkbox.checked=services.kinds.includes(checkbox.value);
 renderProfileCoverage();
 renderNotifications();
}
function setPoint(point){
 if(point&&!validPoint(point))return;
 prefs.location=point;
 $('geo-status').textContent=point?'Localização atualizada.':'Localização removida.';
 if(!point)$('center-select').value='';
 savePreferences();
}
function distance(a,b){
 if(!validPoint(a)||!validPoint(b))return null;
 const rad=n=>n*Math.PI/180;
 const x=Math.sin(rad(b.lat-a.lat)/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(rad(b.lon-a.lon)/2)**2;
 return 6371*2*Math.asin(Math.sqrt(Math.min(1,x)));
}
function closeDialogs(){
 for(const dialog of document.querySelectorAll('dialog[open]')){dialog.returnValue='cancel';dialog.close('cancel')}
 $('gallery-images').replaceChildren();
}
function clearProfileData(){
 profile=null;
 for(const id of ['profile-data','profile-coverage','profile-verification','profile-equipment'])$(id).replaceChildren();
 $('account-badge').hidden=true;$('account-badge').textContent='';
}
function showDashboard(actor){
 partnerId=actor.partnerId;loadPreferences();activate('offers',false);
 $('dashboard').hidden=false;$('header-actions').hidden=false;
 document.body.classList.add('compact-view');
 $('partner-nav').hidden=false;
 $('fund').hidden=!demo;syncConnection();
 $('compact-test-note').hidden=!demo;
 $('purchase-test-note').hidden=!demo;
 $('compact-global-note').hidden=!demo;
}
function syncConnection(){
 const offline=navigator.onLine===false;
 $('connection-status').hidden=!offline;
 if(offline){
  networkEpoch++;contacts.clear();resetPurchaseContactRequests();closeDialogs();
  clearProfileData();
  for(const el of document.querySelectorAll('.contact')){el.replaceChildren();el.hidden=true}
  for(const el of document.querySelectorAll('.protected-media'))el.remove();
  for(const el of document.querySelectorAll('[data-online]'))el.disabled=true;
  renderedNotifications='';renderNotifications();
 }
}
window.addEventListener('offline',syncConnection);
window.addEventListener('online',()=>{
 syncConnection();
 if(partnerId){void refresh(false);if(!$('panel-profile').hidden)void loadProfile()}
});
window.addEventListener('pagehide',()=>{networkEpoch++;contacts.clear();resetPurchaseContactRequests();closeDialogs();
 clearProfileData();
 for(const el of document.querySelectorAll('.contact')){el.replaceChildren();el.hidden=true}
 for(const el of document.querySelectorAll('.protected-media'))el.remove();
});
window.addEventListener('pageshow',event=>{if(event.persisted)void refresh(false)});
function mediaUrls(photos){return Array.isArray(photos)?photos.filter(p=>/^assets\/fotos\/[a-z-]+-[1-4]\.jpg$/.test(p)):[]}
function image(path,index){
 const img=node('img');img.src=path;img.alt='Equipamento, imagem '+index;img.loading='lazy';img.decoding='async';
 img.referrerPolicy='no-referrer';return img;
}
function photo(photos){
 const paths=mediaUrls(photos);
 if(!paths.length||navigator.onLine===false)return null;
 const tile=button('','photo-tile protected-media',()=>{
  $('gallery-images').replaceChildren(...paths.map((path,index)=>image(path,index+1)));
  $('gallery').showModal();
 });
 tile.setAttribute('aria-label','Abrir galeria do equipamento');
 const cover=image(paths[0],1);
 cover.addEventListener('error',()=>tile.remove(),{once:true});
 return append(tile,cover,node('span','photo-count',paths.length===1?'1 foto':paths.length+' fotos'));
}
function detailFor(item,type){return model.details?.[type]?.[item.offerId??item.purchaseId]??item.details??{}}
function offerRows(){
 const now=Date.now();
 return model.offers.filter(o=>Date.parse(o.expiresAt)>now&&(!prefs.kinds.length||prefs.kinds.includes(o.requestKind)))
  .map(o=>({offer:o,detail:detailFor(o,'offers'),km:distance(prefs.location,detailFor(o,'offers').approximateLocation)}))
  .filter(row=>row.km===null||row.km<=prefs.radius)
  .sort((a,b)=>(a.km??Infinity)-(b.km??Infinity));
}
function statusBadge(text,state){const badge=node('span','badge',text);if(state)badge.dataset.state=state;return badge}
function equipmentCard(item,detail,km=null){
 const card=node('article','panel card equipment-card'),body=node('div','card-body');
 const category=kind[item.requestKind]||'Serviço';
 const gallery=photo(detail.photos);
 if(gallery)card.append(append(gallery,node('span','compact-category',category)));
 body.append(node('h3','',[category,detail.brand].filter(Boolean).join(' · ')));
 body.append(node('p','meta',detail.brand?detail.model||'Modelo não informado':
  detail.model?'Marca não informada · '+detail.model:'Marca e modelo não informados'));
 if(!gallery)body.append(node('p','meta','Foto indisponível'));
 body.append(node('p',detail.description?'offer-description':'meta',detail.description||'Defeito não informado'));
 const distanceLabel=km===null?'Distância indisponível':new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1}).format(km)+' km aprox.';
 body.append(node('p','meta',[place(item),distanceLabel].filter(Boolean).join(' · ')));
 const fee=Number.isSafeInteger(detail.visitFeeCents)&&detail.visitFeeCents>=0?cash(detail.visitFeeCents):'valor não informado';
 body.append(node('p','meta visit-fee','Taxa de visita · '+fee));
 const accepted=detail.evaluationAccepted;
 body.append(append(node('div','card-data'),statusBadge(accepted===true?'Taxa aceita':accepted===false?'Taxa recusada':'Aceite não informado',
  accepted===true?'ok':accepted===false?'pending':null)));
 return {card,body};
}
function acquisitionPrice(cents,paid=false){
 return append(node('div','acquisition-price'),node('span','hint',paid?'Pago pelo contato':'Aquisição do contato'),
  node('strong','price',cash(cents)));
}
function renderOffers(){
 const target=$('offers-list');
 const entries=offerRows();
 $('offer-sort').textContent=entries.some(row=>row.km!==null)?'Mais próximas primeiro':'Distância indisponível';
 if(!entries.length)return empty(target,model.offers.some(o=>Date.parse(o.expiresAt)>Date.now())?
  'Nenhuma oportunidade corresponde aos filtros.':'Nenhuma oportunidade disponível agora.');
 const cards=entries.map(({offer:o,detail:d,km})=>{
  if(purchaseMobile.matches){
   const {card,body}=equipmentCard(o,d,km);
   const timer=node('span','timer');timer.dataset.deadline=o.expiresAt;
   body.querySelector('.card-data').append(timer);
   const action=button('','primary',()=>beginPurchase(o));
   action.append(compactPurchaseLabel());action.dataset.online='true';action.dataset.offer=o.offerId;
   action.disabled=modifying||navigator.onLine===false;
   body.append(append(node('div','card-bottom'),acquisitionPrice(o.priceCents),action));
   return append(card,body);
  }
  const card=node('article','panel card'),body=node('div','card-body');
  const category=kind[o.requestKind]||'Serviço';
  const gallery=photo(d.photos);
  if(gallery)card.append(gallery);
  const name=[d.brand,d.model].filter(Boolean).join(' ');
  body.append(node('h3','',category));
  if(name)body.append(node('p','meta',name));
  if(d.description)body.append(node('p','offer-description',d.description));
  const kmText=km===null?'Distância indisponível':new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1}).format(km)+' km aprox.';
  body.append(node('p','meta',[place(o),kmText].filter(Boolean).join(' · ')));
  const fee=d.evaluationAccepted===true?'Taxa de avaliação aceita':d.evaluationAccepted===false?'Taxa de avaliação recusada':'Taxa de avaliação não informada';
  const timer=node('span','timer');timer.dataset.deadline=o.expiresAt;
  const feeBadge=statusBadge(fee,d.evaluationAccepted===true?'ok':null);
  body.append(append(node('div','card-data'),feeBadge,timer));
  const action=button('Comprar contato','primary',()=>beginPurchase(o));action.dataset.online='true';action.dataset.offer=o.offerId;
  action.disabled=modifying||navigator.onLine===false;
  body.append(append(node('div','card-bottom'),node('strong','price',cash(o.priceCents)),action));
  return append(card,body);
 });
 target.replaceChildren(...cards);tick();
}
function compactPurchaseLabel(){
 const label=node('span','compact-purchase-label');
 const ns='http://www.w3.org/2000/svg',icon=document.createElementNS(ns,'svg');
 for(const [key,value] of Object.entries({class:'icon',viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',
  'stroke-width':'2','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))icon.setAttribute(key,value);
 const basket=document.createElementNS(ns,'path');
 basket.setAttribute('d','m2 3 2.4.6a1 1 0 0 1 .7.8l2.1 10.7a2 2 0 0 0 2 1.6h8.7a2 2 0 0 0 2-1.6L22 7H5.7');
 icon.append(basket);
 for(const x of [9,19]){
  const wheel=document.createElementNS(ns,'circle');
  wheel.setAttribute('cx',String(x));wheel.setAttribute('cy','21');wheel.setAttribute('r','1');
  icon.append(wheel);
 }
 return append(label,icon,node('span','','Comprar'));
}
function tick(){
 let expired=false;
 for(const timer of document.querySelectorAll('.timer')){
  const seconds=Math.max(0,Math.ceil((Date.parse(timer.dataset.deadline)-Date.now())/1000));
  const mins=String(Math.floor(seconds/60)).padStart(2,'0'),secs=String(seconds%60).padStart(2,'0');
  const text=seconds?mins+':'+secs+' restantes':'Oferta encerrada';
  if(timer.textContent!==text)timer.textContent=text;
  if(!seconds){
   if(!timer.dataset.expired)expired=true;
   timer.dataset.expired='true';
   timer.closest('.card').querySelector('[data-offer]').disabled=true;
  }
 }
 const activeOffer=model.offers.find(o=>o.offerId===pendingOffer);
 $('return-offer').hidden=!activeOffer||Date.parse(activeOffer.expiresAt)<=Date.now();
 if(expired)renderNotifications();
}
function beginPurchase(offer){
 if(modifying||navigator.onLine===false||Date.parse(offer.expiresAt)<=Date.now())return;
 const dialog=$('purchase-dialog');
 dialog.returnValue='cancel';$('confirm-copy').textContent='Será debitado '+cash(offer.priceCents)+' da sua carteira.';
 if(demo)$('confirm-copy').append(node('span','compact-test-confirmation',' Simulação da demonstração gratuita.'));
 dialog.addEventListener('close',()=>{if(dialog.returnValue==='confirm')buy(offer)},{once:true});
 dialog.showModal();
}
async function buy(offer){
 const epoch=sessionEpoch;
 if(!partnerId||modifying||navigator.onLine===false)return;
 modifying=true;renderOffers();message('Confirmando compra…');
 try{
  const result=await post('purchase',{offerId:offer.offerId});
  if(epoch!==sessionEpoch)return;
  pendingOffer=null;
  model.offers=model.offers.filter(o=>o.offerId!==offer.offerId);
  model.purchases=[{...offer,purchaseId:result.purchaseId,priceCents:result.priceCents},
   ...model.purchases];
  services.active.unshift(model.purchases[0]);
  focusedService=result.purchaseId;
  $('purchase-search').value='';
  activate('purchases');renderPurchases();
  await revealContact(result.purchaseId);
  await refresh(false);
  if(epoch===sessionEpoch&&!$status.classList.contains('error'))message('Compra concluída. Consulte o contato abaixo.');
 }catch(err){
  if(epoch!==sessionEpoch)return;
  if(err.decision==='SALDO_INSUFICIENTE'){
   pendingOffer=offer.offerId;activate('statement');tick();
   message('Saldo insuficiente. Recarregue para voltar à oportunidade.',true);
  }else{fail(err,epoch);if(err.decision)await refresh(false)}
 }finally{modifying=false;if(epoch===sessionEpoch)renderOffers()}
}
async function revealContact(id,automatic=false){
 if(contacts.has(id))return;
 if(contactRequests.has(id))return contactRequests.get(id).request;
 const epoch=sessionEpoch;
 const connection=networkEpoch;
 if(navigator.onLine===false)return;
 const request=(async()=>{
  try{
   const result=await readDemo('purchase/'+encodeURIComponent(id)+'/contact');
   if(epoch!==sessionEpoch||navigator.onLine===false)return;
   if(connection!==networkEpoch||contactRequests.get(id)?.request!==request||
    automatic&&!purchaseMobile.matches)return;
   contacts.set(id,result);
   if(automatic)automaticContacts.add(id);
   if(mobilePurchasesActive())updateMobilePurchaseContact(id);
   else if(!automatic)renderPurchases();
  }catch(err){
   if(epoch!==sessionEpoch||connection!==networkEpoch)return;
   if(!automatic||err.auth)fail(err,epoch);
   return err;
  }
 })();
 contactRequests.set(id,{request,automatic});
 try{return await request}
 finally{if(contactRequests.get(id)?.request===request)contactRequests.delete(id)}
}
function resetPurchaseContactRequests(){
 contactRequests.clear();purchaseContactFailures.clear();automaticContacts.clear();
 clearTimeout(purchaseRetry);purchaseRetry=null;purchaseLoader=null;
}
function updateMobilePurchaseContact(id){
 if($('purchase-search').value.trim()){renderPurchases();return}
 const purchase=serviceCandidates().find(p=>p.purchaseId===id);
 const card=$('panel-purchases').querySelector('[data-purchase="'+CSS.escape(id)+'"]');
 if(purchase&&card)card.querySelector('.contact').replaceWith(contactDetails(detailFor(purchase,'purchases'),contacts.get(id),id));
}
function loadMobilePurchaseContacts(){
 if(!mobilePurchasesActive()||purchaseLoader||purchaseRetry)return;
 const token={};purchaseLoader=token;
 void (async()=>{
  try{
   while(purchaseLoader===token&&mobilePurchasesActive()){
    const purchase=serviceCandidates().find(p=>!contacts.has(p.purchaseId)&&!purchaseContactFailures.has(p.purchaseId));
    if(!purchase)break;
    const error=await revealContact(purchase.purchaseId,true);
    if(purchaseLoader!==token||!mobilePurchasesActive())break;
    if(error?.status===429){
     purchaseRetry=setTimeout(()=>{
      purchaseRetry=null;
      loadMobilePurchaseContacts();
     },60000);
     break;
    }
    if(error){
     purchaseContactFailures.add(purchase.purchaseId);
     updateMobilePurchaseContact(purchase.purchaseId);
    }
   }
  }finally{if(purchaseLoader===token)purchaseLoader=null}
 })();
}
function contactAction(label,url,primary=false){
 if(demo)return button(label,primary?'primary':'secondary',()=>message('Ação demonstrativa. O contato é fictício.'));
 const a=node('a','button '+(primary?'primary':'secondary'),label);a.href=url;
 if(url.startsWith('https:')){a.target='_blank';a.rel='noopener noreferrer'}
 return a;
}
function brazilianPhone(contact){
 const value=String(contact??'').trim();
 if(!/^\+?[0-9() .-]+$/.test(value))return null;
 const digits=value.replace(/\D/g,'');
 if(value.startsWith('+'))return /^[1-9]\d{9,14}$/.test(digits)?'+'+digits:null;
 if(/^55\d{10,11}$/.test(digits))return '+'+digits;
 return /^\d{10,11}$/.test(digits)?'+55'+digits:null;
}
function contactDetails(d,result,mobileId){
 const info=node('div','contact');info.hidden=!result||navigator.onLine===false;
 if(mobileId&&navigator.onLine!==false&&!result){
  info.hidden=false;
  info.append(node('p','hint',purchaseContactFailures.has(mobileId)?'Contato indisponível.':'Carregando contato…'));
  return info;
 }
 if(info.hidden)return info;
 const base=String(result.contact??'');
 const phone=brazilianPhone(result.phone??d.phone??base);
 const name=result.consumerName??d.consumerName;
 const address=result.address??(demo?d.address:null);
 if(name)info.append(node('strong','',name));
 if(!mobileId&&base&&!brazilianPhone(base))info.append(node('p','',base));
 if(phone)info.append(node('p','',phone));
 if(address)info.append(node('p','',address));
 const actions=node('div','contact-actions');
 if(phone){
  const whatsapp=contactAction(mobileId?'WhatsApp':'Chamar pelo WhatsApp','https://wa.me/'+phone.slice(1),true);
  if(mobileId)whatsapp.classList.add('purchase-whatsapp');
  actions.append(whatsapp,contactAction('Ligar','tel:'+phone));
 }
 const point=result.location??(demo?d.location:null);
 const locationQuery=validPoint(point)?point.lat+','+point.lon:address;
 if(locationQuery)actions.append(contactAction(mobileId?'Localização':'Ver localização','https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(locationQuery)));
 if(mobileId&&!name&&!phone&&!address)info.append(node('p','hint','Dados de contato indisponíveis.'));
 if(actions.children.length)info.append(actions);
 return info;
}
function renderPurchases(){
 const target=$('purchases-list'),q=normalized($('purchase-search').value.trim());
 const mobile=purchaseMobile.matches&&!$('panel-purchases').hidden;
 const matches=p=>{
  const detail=detailFor(p,'purchases'),contact=contacts.get(p.purchaseId);
  const equipment=[kind[p.requestKind],place(p),detail.description];
  if(mobile)return p.purchaseId===focusedService||(!services.kinds.length||services.kinds.includes(p.requestKind))&&
   normalized([...equipment,detail.brand,detail.model,contact&&(contact.consumerName??detail.consumerName)].join(' ')).includes(q);
  const name=navigator.onLine===false?null:detail.consumerName;
  return normalized([...equipment,name,contact?.consumerName,contact?.contact].join(' ')).includes(q);
 };
 const renderCard=p=>{
  const d=detailFor(p,'purchases'),result=contacts.get(p.purchaseId);
  if(mobile){
   const {card,body}=equipmentCard(p,d,distance(prefs.location,d.approximateLocation));
   card.dataset.purchase=p.purchaseId;
   if(p.purchasedAt)body.append(node('p','meta','Adquirido em '+formatDate(p.purchasedAt)));
   body.append(acquisitionPrice(p.priceCents,true));
   const archive=button(p.archived?'Desarquivar':'Arquivar','plain archive-action',()=>changeArchive(p));
   archive.disabled=archiveBusy||navigator.onLine===false;
   return append(card,body,contactDetails(d,result,p.purchaseId),archive);
  }
  const card=node('article','panel card'),body=node('div','card-body'),gallery=photo(d.photos);
  card.dataset.purchase=p.purchaseId;
  if(gallery)card.append(gallery);
  body.append(node('h3','',kind[p.requestKind]||'Serviço'));
  if(d.consumerName&&navigator.onLine!==false)body.append(node('p','protected-media',d.consumerName));
  if(d.description)body.append(node('p','',d.description));
  body.append(node('p','meta',place(p)));
  if(p.purchasedAt)body.append(node('p','meta','Adquirido em '+formatDate(p.purchasedAt)));
  body.append(node('strong','price',cash(p.priceCents)));
  if(!result){
   const action=button('Consultar contato comprado','secondary',async()=>{
    action.disabled=true;await revealContact(p.purchaseId);if(action.isConnected)action.disabled=navigator.onLine===false;
   });
   action.dataset.online='true';action.disabled=navigator.onLine===false;body.append(action);
  }
  body.append(contactDetails(d,result));
  return append(card,body);
 };
 const purchases=(mobile?services.active:model.purchases).filter(matches);
 if(!purchases.length)empty(target,mobile?(q||services.kinds.length?'Nenhum serviço corresponde aos filtros.':'Você ainda não tem serviços nesta lista.'):
  (q?'Nenhuma compra corresponde à busca.':'Você ainda não comprou contatos.'));
 else target.replaceChildren(...purchases.map(renderCard));
 $('more-purchases').hidden=!(mobile?services.activeNext:model.purchaseNext);
 if(mobile){
  $('archived-summary').textContent='Arquivados ('+services.count+')';
  const archived=services.archived.filter(matches);
  if(!$('archived-services').open)$('archived-list').replaceChildren();
  else if(!archived.length)empty($('archived-list'),services.count?'Nenhum serviço arquivado corresponde aos filtros.':'Nenhum serviço arquivado.');
  else $('archived-list').replaceChildren(...archived.map(renderCard));
  $('more-archived').hidden=!services.archivedNext;
  loadMobilePurchaseContacts();
 }
}
const servicePath=(view,before)=>withParams('list-services',{view,before});
function applyServices(view,result,appendPage=false){
 services[view]=appendPage?[...new Map([...services[view],...result.purchases].map(p=>[p.purchaseId,p])).values()]:result.purchases;
 services[view+'Next']=result.next;
 if(typeof result.archivedCount==='number')services.count=result.archivedCount;
}
async function loadServices(view,before=null){
 const epoch=sessionEpoch,revision=serviceRevision;
 try{
  const data=await readDemo(servicePath(view,before));
  if(epoch!==sessionEpoch||revision!==serviceRevision)return;
  applyServices(view,data,Boolean(before));renderPurchases();
 }catch(err){fail(err,epoch)}
}
async function changeArchive(purchase){
 if(archiveBusy||navigator.onLine===false)return;
 const epoch=sessionEpoch;
 const archived=!purchase.archived,from=archived?'active':'archived',to=archived?'archived':'active';
 const previous={active:services.active,archived:services.archived,count:services.count};
 archiveBusy=true;serviceRevision++;
 services[from]=services[from].filter(p=>p.purchaseId!==purchase.purchaseId);
 services[to]=[...services[to].filter(p=>p.purchaseId!==purchase.purchaseId),{...purchase,archived}]
  .sort((a,b)=>String(b.purchasedAt).localeCompare(String(a.purchasedAt)));
 services.count=Math.max(0,services.count+(archived?1:-1));
 renderPurchases();
 try{
  await post('list-services/archive',{purchaseId:purchase.purchaseId,archived});
  if(epoch===sessionEpoch)message(archived?'Serviço arquivado.':'Serviço devolvido à lista principal.');
 }catch(err){
  if(epoch===sessionEpoch)Object.assign(services,previous);
  fail(err,epoch);
 }finally{
  if(epoch===sessionEpoch){
   archiveBusy=false;serviceRevision++;renderPurchases();
   void loadServices('active');
   if($('archived-services').open)void loadServices('archived');
  }
 }
}
const entryLabels={LEAD_PURCHASE:'Compra de contato',TOPUP_CONFIRMED:'Recarga confirmada',TEST_FUNDING:'Crédito de teste',REFUND:'Restituição'};
function ledgerEntry(title,date,amount){
 return append(node('div','entry'),append(node('div'),node('strong','',title),node('small','',formatDate(date))),
  node('strong','',cash(amount)));
}
function renderWallet(){
 $('balance').textContent=model.balance===null?'—':cash(model.balance);
 $('wallet-balance').textContent=$('balance').textContent;
 if(!model.entries.length)empty($('statement-list'),'Nenhum lançamento neste período.');
 else $('statement-list').replaceChildren(...model.entries.map(e=>{
  const row=ledgerEntry(entryLabels[e.kind]??e.kind,e.createdAt,e.amountCents);
  const out=String(e.amountCents).startsWith('-');
  row.firstElementChild.append(node('small','mobile-only movement-direction '+(out?'movement-out':'movement-in'),out?'Saída':'Entrada'));
  return row;
 }));
 $('more-entries').hidden=!model.entryNext;
 if(!model.topups.length)empty($('topups-list'),'Nenhuma recarga registrada.');
 else $('topups-list').replaceChildren(...model.topups.map(t=>{
  const line=ledgerEntry(t.method==='PIX'?'Pix':t.method==='CARTAO'?'Cartão de crédito':'Recarga',t.createdAt,t.amountCents);
  line.dataset.topup=t.id;
  line.append(statusBadge(t.status==='CONFIRMADA'?'Confirmada':'Pendente',t.status==='CONFIRMADA'?'ok':'pending'));
  if(demo&&t.status==='PENDENTE'&&t.method){
   const action=button('Simular confirmação','secondary',async()=>{
    action.disabled=true;const epoch=sessionEpoch;
    try{
     await post('simulate-topup/'+encodeURIComponent(t.id)+'/confirm',{});
     if(epoch!==sessionEpoch)return;
     await refresh(false);message('Recarga confirmada. Seus créditos foram atualizados.');
    }catch(err){fail(err,epoch)}
    finally{if(action.isConnected)action.disabled=navigator.onLine===false}
   });
   action.dataset.online='true';action.disabled=navigator.onLine===false;line.append(action);
  }
  return line;
 }));
 $('more-topups').hidden=!model.topupNext;
}
function withParams(path,values){
 const params=new URLSearchParams(Object.entries(values).filter(([,value])=>value));
 return params.size?path+'?'+params:path;
}
const historyPath=(before=null)=>withParams('statement',{...period,before});
async function refresh(announce=true,offersOnly=false){
 if(!partnerId||navigator.onLine===false)return;
 if(loading){
  await loading;
  if(!offersOnly)return refresh(announce,false);
  return;
 }
 const epoch=sessionEpoch,connection=networkEpoch;
 const requestedPeriod=period;
 const requestedServices=serviceRevision;
 const run=async()=>{
  const refreshButton=$('refresh');refreshButton.disabled=true;
  if(announce)message('Atualizando suas informações…');
  try{
   const [offers,details,full]=await Promise.all([
    readDemo('offers'),demo?readDemo('details'):null,
    offersOnly?null:Promise.all([readDemo('wallet'),readDemo('list-services'),
     readDemo(historyPath()),readDemo('topups'),purchaseMobile.matches?readDemo(servicePath('active')):null])
   ]);
   if(epoch!==sessionEpoch)return;
   if(connection!==networkEpoch||navigator.onLine===false)return;
   const changed=JSON.stringify(model.offers)!==JSON.stringify(offers.offers)||
    JSON.stringify(model.details?.offers)!==JSON.stringify(details?.offers);
   model.offers=offers.offers;model.details=details;
   if(full){
    const [wallet,purchases,entries,topups,active]=full;
    model.balance=wallet.balanceCents;
    model.purchases=purchases.purchases;model.purchaseNext=purchases.next;
    if(period===requestedPeriod){model.entries=entries.entries;model.entryNext=entries.next}
    model.topups=topups.topups;model.topupNext=topups.next;
    if(active&&requestedServices===serviceRevision&&!archiveBusy)applyServices('active',active);
    renderWallet();renderPurchases();
   }
   if(changed||full||!$('offers-list').children.length)renderOffers();
   void refreshNotifications();
   if(announce)message('Informações atualizadas.');
  }catch(err){fail(err,epoch)}
  finally{refreshButton.disabled=false}
 };
 loading=run();
 try{await loading}finally{loading=null}
}
function activate(tab,focus=true){
 const wasPurchases=document.body.classList.contains('purchases-view');
 if(tab!=='purchases')focusedService=null;
 if(focus&&purchaseMobile.matches)message('');
 document.body.classList.toggle('offers-view',tab==='offers');
 document.body.classList.toggle('purchases-view',tab==='purchases');
 syncServiceSearchLabel();
 for(const btn of document.querySelectorAll('[data-tab]')){
  const t=btn.dataset.tab;
  $('panel-'+t).hidden=t!==tab;
  if(t===tab)btn.setAttribute('aria-current','page');else btn.removeAttribute('aria-current');
 }
 $('panel-notifications').hidden=tab!=='notifications';
 for(const id of ['notifications','sidebar-notifications']){
  if(tab==='notifications')$(id).setAttribute('aria-current','page');
  else $(id).removeAttribute('aria-current');
 }
 if(tab==='profile')void loadProfile();
 if(tab==='purchases'&&purchaseMobile.matches){
  if(!wasPurchases)purchaseContactFailures.clear();
  renderPurchases();
 }
 if(focus){
  const title=$('panel-'+tab).querySelector('h1');title.tabIndex=-1;title.focus({preventScroll:true});
  window.scrollTo(0,0);
 }
}
function openFilters(){
 const select=$('center-select');
 select.replaceChildren(node('option','', 'Selecionar área'));
 select.firstChild.value='';
 for(const [index,point] of (model.details?.locations??[]).entries()){
  const option=node('option','',point.label);option.value=String(index);select.append(option);
  if(point.label===prefs.location?.label)select.value=String(index);
 }
 $('demo-centers').hidden=!model.details?.locations?.length;
 $('filters').showModal();
}
for(const [key,label] of Object.entries(kind)){
 const field=node('input');field.type='checkbox';field.value=key;
 field.addEventListener('change',()=>{
  prefs.kinds=[...$('equipment').querySelectorAll('input:checked')].map(input=>input.value);savePreferences();
 });
 $('equipment').append(append(node('label'),field,node('span','',label)));
}
$('radius').addEventListener('change',()=>{prefs.radius=Number($('radius').value);savePreferences()});
$('center-select').addEventListener('change',()=>{
 const selected=$('center-select').value;if(selected!=='')setPoint(model.details.locations[Number(selected)]);
});
$('coordinate-form').addEventListener('submit',event=>{
 event.preventDefault();setPoint({lat:$('latitude').valueAsNumber,lon:$('longitude').valueAsNumber,label:'Ponto definido manualmente'});
});
$('clear-location').addEventListener('click',()=>setPoint(null));
$('geolocate').addEventListener('click',()=>setPoint(OficinaDemo.defaultLocation));
for(const id of ['area-button','filter-button','profile-area'])$(id).addEventListener('click',openFilters);
const accountLabels={ATIVO:'Conta ativa',HABILITADO:'Cadastro habilitado',PENDENTE:'Pendente',
 RESTRITO:'Restrito',BLOQUEADO:'Bloqueado',ACEITO:'Verificado',EM_ANALISE:'Em análise',REJEITADO:'Rejeitado',AUSENTE:'Sem documento verificado'};
function profileFields(id,pairs){
 $(id).replaceChildren(...pairs.map(([label,value,visibility])=>append(node('div',visibility),node('dt','',label),node('dd','',value||'Não informado'))));
}
function renderProfileCoverage(){
 profileFields('profile-coverage',[
  ['Localização de referência',prefs.location?.label],['Raio de busca',prefs.radius+' km'],
  ['Equipamentos nos filtros',prefs.kinds.map(key=>kind[key]).join(', ')||'Todos os elegíveis','desktop-only'],
  ['Especialidades cadastradas',profile?.specialties.map(key=>kind[key]??key).join(', '),'desktop-only'],
  ['Cobertura cadastrada',profile?.coverage.join(', ')]
 ]);
 profileFields('profile-equipment',[
  ['Cadastrados',profile?.specialties.map(key=>kind[key]??key).join(', ')],
  ['Selecionados nos filtros',prefs.kinds.map(key=>kind[key]).join(', ')||'Todos os elegíveis']
 ]);
}
$('profile-equipment-filter').addEventListener('click',()=>{
 openFilters();$('equipment').scrollIntoView({block:'center'});
});
async function loadProfile(){
 if(!partnerId||navigator.onLine===false)return;
 const epoch=sessionEpoch,connection=networkEpoch;
 if(!profile)profileFields('profile-data',[['Identificação','Carregando dados…']]);
 try{
  const data=await readDemo('profile');
  if(epoch!==sessionEpoch||connection!==networkEpoch)return;
  profile=data;
  const badge=$('account-badge');
  badge.textContent=accountLabels[data.onboardingStatus];badge.hidden=false;
  badge.dataset.state=data.onboardingStatus==='HABILITADO'?'ok':'pending';
  profileFields('profile-data',[['Nome',data.name],['E-mail',data.email],['Telefone',data.phone],
   ['Cidade',place(data)],['Situação da conta',accountLabels[data.accountStatus]]]);
  profileFields('profile-verification',[['Documento de cadastro',accountLabels[data.documentStatus]],
   ['E-mail',data.emailVerified?'Verificado':'Sem verificação registrada'],
   ['Telefone',data.phoneVerified?'Verificado':'Sem verificação registrada'],
   ['Termos aceitos',data.termsAcceptedAt?data.termsVersion+' · '+formatDate(data.termsAcceptedAt):null]]);
  renderProfileCoverage();
 }catch(err){
  if(epoch===sessionEpoch&&!profile)profileFields('profile-data',[['Identificação','Dados indisponíveis. Abra o Perfil para tentar novamente.']]);
  fail(err,epoch);
 }
}
const eventLabels={
 purchase:['Compra confirmada','O contato adquirido está em Minhas compras.','Abrir contato'],
 topup:['Recarga confirmada','O crédito foi registrado na carteira.','Abrir carteira'],
 refund:['Restituição confirmada pelo provedor','A confirmação do provedor é registrada separadamente do saldo interno.','Abrir carteira'],
 chargeback:['Carteira em análise','Existe uma contestação em aberto na carteira.','Abrir carteira'],
 restored:['Acesso restabelecido','Seu cadastro voltou a ter acesso ao aplicativo.','Abrir perfil'],
 enabled:['Cadastro habilitado','A Oficina liberou o acesso aos serviços do parceiro.','Abrir perfil']
};
function visibleNotifications(){
 if(!notificationFeed)return [];
 const eligible=new Map(offerRows().filter(row=>!prefs.location||row.km!==null).map(row=>[row.offer.offerId,row.offer]));
 const preferences=notificationFeed.preferences;
 return notificationFeed.events.flatMap(event=>{
  if(event.kind==='offer'){
   const offer=eligible.get(event.target);
   if(purchaseMobile.matches&&event.available===false&&preferences.opportunities&&
      (!prefs.kinds.length||prefs.kinds.includes(event.requestKind)))return [{...event,title:kind[event.requestKind]??'Oportunidade',
       description:'Oportunidade encerrada. A oferta expirou ou foi adquirida.',action:'Ver situação'}];
   return preferences.opportunities&&offer?[{...event,title:kind[offer.requestKind]??'Nova oportunidade',
    description:'Nova oportunidade · '+place(offer),action:'Ver oportunidade'}]:[];
  }
  if(!preferences.wallet&&['purchase','topup'].includes(event.kind))return [];
  const [title,description,action]=eventLabels[event.kind];
  return [{...event,title,description:purchaseMobile.matches&&event.kind==='purchase'?
   'O contato adquirido está em Meus serviços.':description,action}];
 });
}
function renderNotifications(){
 const events=visibleNotifications(), unread=events.filter(event=>!event.read).length;
 for(const [buttonId,countId] of [['notifications','unread-count'],['sidebar-notifications','sidebar-unread-count']]){
  $(countId).textContent=unread>99?'99+':String(unread);$(countId).hidden=!unread;
  $(buttonId).setAttribute('aria-label',unread?'Notificações, '+unread+' não lidas':'Notificações');
 }
 $('notification-summary').textContent=unread?unread+(unread===1?' notificação não lida':' notificações não lidas'):'Nenhuma notificação não lida';
 $('read-all').disabled=!unread||marking||navigator.onLine===false;
 const signature=JSON.stringify([Boolean(notificationFeed),events,marking,navigator.onLine]);
 if(signature===renderedNotifications)return;
 renderedNotifications=signature;
 const target=$('notification-list');
 if(!events.length){empty(target,notificationFeed?'Nenhuma notificação para suas preferências.':'Consultando notificações…');return}
 target.replaceChildren(...events.map(event=>{
  const card=node('article','panel block notification-card');
  if(!event.read)card.dataset.unread='true';
  const actions=node('div','contact-actions');
  const open=button(event.action,'secondary',()=>openNotification(event));actions.append(open);
  if(!event.read){
   const mark=button('Marcar como lida','plain',async()=>{
    await markRead([event.key]);if(!$('panel-notifications').hidden)
     ($('notification-list').querySelector('[data-key="'+event.key+'"] button')??$('notification-title')).focus();
   });mark.disabled=marking||navigator.onLine===false;actions.append(mark);
  }
  card.dataset.key=event.key;
  return append(card,append(node('div','card-data'),node('h2','',event.title),
   event.read?node('span','hint','Lida'):statusBadge('Não lida')),
   node('p','',event.description),node('p','meta',[formatDate(event.at),event.amount?cash(event.amount):''].filter(Boolean).join(' · ')),actions);
 }));
}
async function refreshNotifications(){
 if(!partnerId||navigator.onLine===false||marking)return;
 const epoch=sessionEpoch,request=++feedRequest;
 try{
  const feed=await readDemo('notifications');
  if(epoch!==sessionEpoch||request!==feedRequest||navigator.onLine===false)return;
  if(!notificationFeed){
   $('notify-offers').checked=feed.preferences.opportunities;$('notify-wallet').checked=feed.preferences.wallet;
   $('notification-settings-fields').disabled=false;$('notification-settings').querySelector('button').disabled=false;
  }
  notificationFeed=feed;renderNotifications();
 }catch(err){if(err.auth)fail(err,epoch);else if(epoch===sessionEpoch&&!notificationFeed)empty($('notification-list'),'Não foi possível carregar as notificações.')}
}
async function markRead(keys){
 if(!keys.length||marking||navigator.onLine===false)return;
 const epoch=sessionEpoch;
 marking=true;feedRequest++;renderNotifications();
 try{
  await post('notifications/read',{keys});
  if(epoch!==sessionEpoch)return;
  const read=new Set(keys);
  for(const event of notificationFeed.events)if(read.has(event.key))event.read=true;
 }catch(err){fail(err,epoch)}
 finally{if(epoch===sessionEpoch){marking=false;renderNotifications()}}
}
async function openNotification(event){
 const epoch=sessionEpoch;
 if(!event.read)void markRead([event.key]);
 if(event.kind==='offer'){
  activate('offers');
  if(purchaseMobile.matches){
   if(event.available===false){message('A oportunidade não está mais disponível. Ela expirou ou foi adquirida.',true);return}
   await refresh(false,true);
   if(epoch!==sessionEpoch||$('panel-offers').hidden)return;
   if(!model.offers.some(offer=>offer.offerId===event.target&&Date.parse(offer.expiresAt)>Date.now())){
    message('A oportunidade não está mais disponível. Ela expirou ou foi adquirida.',true);return;
   }
  }
  const control=$('offers-list').querySelector('[data-offer="'+event.target+'"]');
  if(control&&!control.disabled){control.focus();control.scrollIntoView({block:'center'})}
  else message(purchaseMobile.matches?'A oportunidade está fora dos filtros atuais.':'A oportunidade não está mais disponível.',true);
 }else if(event.kind==='purchase'){
  activate('purchases');$('purchase-search').value='';renderPurchases();
  if(purchaseMobile.matches){
   try{
    const result=await readDemo(withParams('list-services',{id:event.target}));
    if(epoch!==sessionEpoch||$('panel-purchases').hidden)return;
    const purchase=result.purchases[0],view=purchase.archived?'archived':'active';
    services.active=services.active.filter(p=>p.purchaseId!==purchase.purchaseId);
    services.archived=services.archived.filter(p=>p.purchaseId!==purchase.purchaseId);
    services[view].unshift(purchase);
    focusedService=purchase.purchaseId;
    if(purchase.archived)$('archived-services').open=true;
    renderPurchases();
    await revealContact(purchase.purchaseId);
    if(epoch===sessionEpoch)focusNotificationTarget('panel-purchases','purchase',purchase.purchaseId);
   }catch(err){fail(err,epoch)}
   return;
  }
  if(!model.purchases.some(p=>p.purchaseId===event.target))await refresh(false);
  if(epoch!==sessionEpoch)return;
  if(!contacts.has(event.target))await revealContact(event.target);
  if(epoch!==sessionEpoch)return;
  const card=$('purchases-list').querySelector('[data-purchase="'+event.target+'"]');
  if(card){card.tabIndex=-1;card.focus();card.scrollIntoView({block:'center'})}
 }else if(['restored','enabled'].includes(event.kind))activate('profile');
 else{
  activate('statement');
  if(purchaseMobile.matches&&event.target&&!focusNotificationTarget('panel-statement','topup',event.target)){
   try{
    const {topups}=await readDemo(withParams('topups',{id:event.target}));
    if(epoch!==sessionEpoch||$('panel-statement').hidden)return;
    if(!topups.length){message('A movimentação vinculada não está disponível.',true);return}
    if(!model.topups.some(t=>t.id===event.target))model.topups.unshift(topups[0]);
    renderWallet();focusNotificationTarget('panel-statement','topup',event.target);
   }catch(err){fail(err,epoch)}
  }
 }
}
function focusNotificationTarget(panel,attribute,id){
 const target=$(panel).querySelector('[data-'+attribute+'="'+CSS.escape(id)+'"]');
 if(!target)return false;
 target.tabIndex=-1;target.focus({preventScroll:true});target.scrollIntoView({block:'center'});return true;
}
for(const id of ['notifications','sidebar-notifications']){
 $(id).addEventListener('click',()=>{activate('notifications');void refreshNotifications()});
}
$('read-all').addEventListener('click',async()=>{
 await markRead(visibleNotifications().filter(event=>!event.read).map(event=>event.key));
 if(!$('panel-notifications').hidden)$('notification-title').focus();
});
$('notification-preferences').addEventListener('click',()=>{
 activate('profile');$('notification-preference-title').scrollIntoView({block:'center'});
 $('notification-preference-title').tabIndex=-1;$('notification-preference-title').focus({preventScroll:true});
});
$('notification-settings').addEventListener('submit',async event=>{
 event.preventDefault();if(!notificationFeed||navigator.onLine===false)return;
 const epoch=sessionEpoch,action=event.submitter;
 action.disabled=true;
 const preferences={opportunities:$('notify-offers').checked,wallet:$('notify-wallet').checked};
 try{
  await post('notification-settings',preferences);
  if(epoch!==sessionEpoch)return;
  feedRequest++;notificationFeed.preferences=preferences;renderNotifications();
  $('settings-status').textContent='Preferências salvas.';
 }catch(err){fail(err,epoch)}
 finally{if(epoch===sessionEpoch)action.disabled=false}
});
$('gallery').addEventListener('close',()=>$('gallery-images').replaceChildren());
$('quick-wallet').addEventListener('click',()=>activate('statement'));
$('refresh').addEventListener('click',()=>refresh());
$('purchase-search').addEventListener('input',()=>{focusedService=null;renderPurchases()});
$('service-filters').addEventListener('click',()=>$('service-filter-dialog').showModal());
for(const [key,label] of Object.entries(kind)){
 const input=node('input');input.type='checkbox';input.value=key;
 input.addEventListener('change',()=>{
  focusedService=null;
  services.kinds=[...$('service-equipment').querySelectorAll(':checked')].map(field=>field.value);
  savePreferences();
  renderPurchases();
 });
 $('service-equipment').append(append(node('label'),input,node('span','',label)));
}
$('clear-service-filters').addEventListener('click',()=>{
 focusedService=null;
 services.kinds=[];
 savePreferences();
 renderPurchases();
});
$('archived-services').addEventListener('toggle',()=>{
 if(!mobilePurchasesActive())return;
 renderPurchases();
 if($('archived-services').open)void loadServices('archived');
});
$('more-archived').addEventListener('click',()=>loadServices('archived',services.archivedNext));
function syncServiceSearchLabel(){
 const search=$('purchase-search');
 search.placeholder=purchaseMobile.matches?'Buscar nos serviços':'Buscar por serviço ou localização';
 search.setAttribute('aria-label',purchaseMobile.matches?'Pesquisar serviços por consumidor, equipamento, defeito ou localização':'Pesquisar compras');
}
purchaseMobile.addEventListener('change',()=>{
 syncServiceSearchLabel();
 if(!purchaseMobile.matches){
  for(const [id,state] of contactRequests)if(state.automatic)contactRequests.delete(id);
  for(const id of automaticContacts)contacts.delete(id);
  automaticContacts.clear();
 }
 if(partnerId){renderOffers();renderNotifications()}
 if(!$('panel-purchases').hidden){
  renderPurchases();
  if(purchaseMobile.matches)void loadServices('active');
 }
});
$('fund').addEventListener('click',()=>$('fund-dialog').showModal());
for(const control of document.querySelectorAll('[data-amount]'))control.addEventListener('click',()=>$('amount').value=control.dataset.amount);
$('fund-form').addEventListener('submit',async event=>{
 event.preventDefault();if(!demo||navigator.onLine===false)return;
 const action=event.submitter,epoch=sessionEpoch;action.disabled=true;
 const amountCents=String(Math.round($('amount').valueAsNumber*100)),method=$('payment-method').value;
 if(topupDraft?.amountCents!==amountCents||topupDraft?.method!==method)topupDraft={amountCents,method,requestId:crypto.randomUUID()};
 try{
  await post('simulate-topup',topupDraft);
  if(epoch!==sessionEpoch)return;
  topupDraft=null;$('amount').value='';$('fund-dialog').close();await refresh(false);
  if(epoch===sessionEpoch)message('Recarga pendente. Simule a confirmação no histórico.');
 }catch(err){if(epoch===sessionEpoch){$('fund-status').textContent=err.message}}
 finally{action.disabled=false}
});
$('return-offer').addEventListener('click',async()=>{
 const id=pendingOffer;activate('offers');await refresh(false,true);
 const offer=model.offers.find(o=>o.offerId===id&&Date.parse(o.expiresAt)>Date.now());
 if(offer)beginPurchase(offer);else message('Esta oportunidade já encerrou.',true);
});
async function more(id,path,apply){
 const control=$(id),epoch=sessionEpoch;control.disabled=true;
 try{const result=await readDemo(path);if(epoch===sessionEpoch)apply(result)}
 catch(err){fail(err,epoch)}finally{control.disabled=false}
}
$('period-form').addEventListener('submit',event=>{
 event.preventDefault();
 const from=$('period-from').value,to=$('period-to').value;
 if(from&&to&&from>to){message('A data inicial deve vir antes da data final.',true);return}
 period={from,to};
 const filter=period;
 more('more-entries',historyPath(),r=>{
  if(period!==filter)return;
  model.entries=r.entries;model.entryNext=r.next;renderWallet();
 });
});
$('more-entries').addEventListener('click',()=>{
 const filter=period;
 more('more-entries',historyPath(model.entryNext),r=>{
  if(period!==filter)return;
  model.entries.push(...r.entries);model.entryNext=r.next;renderWallet();
 });
});
$('more-topups').addEventListener('click',()=>more('more-topups',withParams('topups',{before:model.topupNext}),r=>{
 model.topups.push(...r.topups);model.topupNext=r.next;renderWallet();
}));
$('more-purchases').addEventListener('click',()=>purchaseMobile.matches?loadServices('active',services.activeNext):more('more-purchases',withParams('list-services',{before:model.purchaseNext}),r=>{
 model.purchases.push(...r.purchases);model.purchaseNext=r.next;renderPurchases();
}));
for(const control of document.querySelectorAll('[data-tab]'))control.addEventListener('click',()=>activate(control.dataset.tab));
$('partner-nav-toggle').addEventListener('click',event=>{
 const collapsed=document.body.classList.toggle('partner-nav-collapsed');
 event.currentTarget.setAttribute('aria-expanded',String(!collapsed));
 event.currentTarget.setAttribute('aria-label',collapsed?'Expandir menu lateral':'Recolher menu lateral');
});
setInterval(tick,1000);
setInterval(()=>{if(partnerId&&!document.hidden&&!document.querySelector('dialog[open]')&&!modifying)refresh(false,true)},30000);
document.addEventListener('visibilitychange',()=>{if(partnerId&&!document.hidden&&!modifying)refresh(false,true)});
$('reset-demo').addEventListener('click',()=>{
 if(!confirm('Reiniciar a demonstração e apagar as interações deste navegador?'))return;
 OficinaDemo.reset();try{localStorage.removeItem(preferenceKey())}catch{}location.reload();
});
showDashboard({partnerId:'tecnico-demonstracao'});
void refresh();
