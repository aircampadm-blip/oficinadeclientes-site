// Item 46 (conversões do Meta): o clique do anúncio do Meta (fbclid da URL, cookies _fbc/_fbp) vai ao registro do código de
// atendimento; o link do portal continua só com o clique do Google.
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const fonte=readFileSync(new URL('../assets/oc-tracking.js',import.meta.url),'utf8');

function pagina(busca,cookies,ua=''){
 const store={},beacons=[];let handler,prevented=false,navHref='https://oficinadeclientes.com.br/geladeiras/'+busca;
 const jar={...cookies};
 const a={getAttribute:k=>k==='href'?(a.href||'https://wa.me/5519900000000?text=Oi'):(a[k]??null),setAttribute:(k,v)=>{a[k]=v},className:'cta',closest:s=>s.includes('wa.me')?a:null};
 const ctx={location:{pathname:'/geladeiras/',search:busca,get href(){return navHref},set href(v){navHref=v},protocol:'https:'},
  localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v}},
  document:{hidden:false,get cookie(){return Object.entries(jar).map(([k,v])=>k+'='+v).join('; ')},
   set cookie(v){const [kv]=v.split(';');const i=kv.indexOf('=');jar[kv.slice(0,i)]=kv.slice(i+1)},addEventListener:(n,f)=>{if(n==='click')handler=f},removeEventListener:()=>{}},
  navigator:{userAgent:ua,sendBeacon:(u,b)=>{beacons.push(JSON.parse(b));return true}},crypto:{getRandomValues:r=>r.fill(7)},
  setTimeout:()=>{},
  URL,URLSearchParams,JSON,Date,Uint8Array,RegExp};
 ctx.window=ctx;
 vm.runInNewContext(fonte,ctx);
 handler({target:{closest:s=>a.closest(s)},preventDefault:()=>{prevented=true}});
 return {beacons,href:a.href,navHref,prevented,dataLayer:ctx.dataLayer||[]};
}

test('anúncio do Meta: fbclid e cookies _fbc/_fbp vão ao registro do código; o código entra na mensagem',()=>{
 const {beacons,href}=pagina('?fbclid=IwAR0ficticio',{_fbc:'fb.1.1765700000000.IwAR0ficticio',_fbp:'fb.1.1765700000000.123456'});
 assert.equal(beacons.length,1);
 assert.equal(beacons[0].fbclid,'IwAR0ficticio');
 assert.equal(beacons[0].fbc,'fb.1.1765700000000.IwAR0ficticio');
 assert.equal(beacons[0].fbp,'fb.1.1765700000000.123456');
 assert.equal(beacons[0].gclid,undefined);
 assert.match(decodeURIComponent(href),/Código de atendimento: [A-Z2-9]{6}/);
});

test('anúncio do Google continua igual; visita sem anúncio não registra nada',()=>{
 assert.deepEqual(Object.keys(pagina('?gclid=Cj0ficticio',{}).beacons[0]).sort(),['base','codigo','gclid','publico','version']);
 assert.equal(pagina('',{_fbp:'fb.1.1765700000000.123456'}).beacons.length,0);
});

test('celular Android abre WhatsApp direto via intent:// preservando código e whatsapp_click no dataLayer',()=>{
 const res=pagina('?gclid=Cj0android',{},'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36');
 assert.equal(res.prevented,true);
 assert.equal(res.beacons.length,1);
 assert.equal(res.dataLayer.filter(e=>e.event==='whatsapp_click').length,1);
 assert.match(res.navHref,/^intent:\/\/send\?phone=5519900000000&text=/);
 assert.match(res.navHref,/#Intent;scheme=whatsapp;S\.browser_fallback_url=https%3A%2F%2Fwa\.me%2F/);
 assert.match(decodeURIComponent(res.navHref),/Código de atendimento: [A-Z2-9]{6}/);
});

test('celular iOS abre WhatsApp direto via whatsapp:// preservando whatsapp_click no dataLayer',()=>{
 const res=pagina('',{},'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148');
 assert.equal(res.prevented,true);
 assert.equal(res.dataLayer.filter(e=>e.event==='whatsapp_click').length,1);
 assert.equal(res.navHref,'whatsapp://send?phone=5519900000000&text=Oi');
});
