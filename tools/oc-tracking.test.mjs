// Item 46 (conversões do Meta): o clique do anúncio do Meta (fbclid da URL, cookies _fbc/_fbp) vai ao registro do código de
// atendimento; o link do portal continua só com o clique do Google.
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const fonte=readFileSync(new URL('../assets/oc-tracking.js',import.meta.url),'utf8');

function pagina(busca,cookies){
 const store={},beacons=[];let handler;
 const jar={...cookies};
 const a={getAttribute:k=>k==='href'?'https://wa.me/5519900000000?text=Oi':(a[k]??null),setAttribute:(k,v)=>{a[k]=v},className:'cta',closest:s=>s.includes('wa.me')?a:null};
 const ctx={location:{pathname:'/geladeiras/',search:busca,href:'https://oficinadeclientes.com.br/geladeiras/'+busca,protocol:'https:'},
  localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v}},
  document:{get cookie(){return Object.entries(jar).map(([k,v])=>k+'='+v).join('; ')},
   set cookie(v){const [kv]=v.split(';');const i=kv.indexOf('=');jar[kv.slice(0,i)]=kv.slice(i+1)},addEventListener:(n,f)=>{handler=f}},
  navigator:{sendBeacon:(u,b)=>{beacons.push(JSON.parse(b));return true}},crypto:{getRandomValues:r=>r.fill(7)},
  URL,URLSearchParams,JSON,Date,Uint8Array,RegExp};
 ctx.window=ctx;
 vm.runInNewContext(fonte,ctx);
 handler({target:{closest:s=>a.closest(s)}});
 return {beacons,href:a.href};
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
