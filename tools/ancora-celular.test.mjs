// Coordenador, 13/12 15:35: no celular, tocar em qualquer link #formulario para a tela com o título do formulário
// e o primeiro campo visíveis, abaixo do cabeçalho fixo. Abre as páginas num Chromium sem tela, dentro de um iframe de
// 390 × 800 e 360 × 740 (celulares), toca em cada link e mede. Sem Chromium na máquina, o teste é pulado.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {existsSync,readFileSync,readdirSync,statSync} from 'node:fs';
import {join,extname,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {homedir} from 'node:os';

const RAIZ=join(dirname(fileURLToPath(import.meta.url)),'..');
function acharChromium(){
 if(process.env.CHROMIUM&&existsSync(process.env.CHROMIUM))return process.env.CHROMIUM;
 const base=join(process.env.LOCALAPPDATA??join(homedir(),'.cache'),'ms-playwright');
 if(existsSync(base))for(const d of readdirSync(base).filter(n=>n.startsWith('chromium-')).sort().reverse())
  for(const c of [join(base,d,'chrome-win64','chrome.exe'),join(base,d,'chrome-win','chrome.exe'),join(base,d,'chrome-linux','chrome')])if(existsSync(c))return c;
 for(const c of ['/usr/bin/chromium','/usr/bin/chromium-browser','/usr/bin/google-chrome'])if(existsSync(c))return c;
 return null;
}
const CHROMIUM=acharChromium();
const PAGINAS=['index.html','geladeiras/index.html','maquinas-de-lavar/index.html','campinas/geladeiras/index.html','ar-condicionado/index.html'];
const TIPOS={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png'};

// Página de medida: abre a página no iframe, toca em cada link #formulario (um de cada vez, voltando ao topo) e anota.
const MEDIR=`<!doctype html><meta charset="utf-8"><iframe id="f" style="border:0"></iframe><pre id="r">esperando</pre><script>
const f=document.getElementById('f'),r=document.getElementById('r'),dorme=ms=>new Promise(x=>setTimeout(x,ms));
f.onload=async()=>{try{
 const w=f.contentWindow,d=w.document;await dorme(400);
 const campinas=!!d.querySelector('[data-campinas]');
 const links=[...d.querySelectorAll(campinas?'a[href="#defeitos"]':'a[href="#formulario"],a[href$="/#formulario"]')].filter(a=>a.getClientRects().length);
 const res=[];
 for(const [i,a] of links.entries()){
  w.scrollTo({top:0,behavior:'instant'});await dorme(150);
  a.click();await dorme(1400);
  const cab=d.querySelector('.oc-header'),h2=d.querySelector(campinas?'#defeitos h2':'#formulario h2'),
   campo=campinas?d.querySelector('.issue-card'):[...d.querySelectorAll('#formulario .ocf-form button,#formulario .ocf-form input,#formulario .ocf-form textarea,#formulario .ocf-form select')].find(e=>e.getClientRects().length);
  res.push({i,alto:w.innerHeight,texto:a.textContent.trim().slice(0,40),cab:cab?Math.round(cab.getBoundingClientRect().bottom):0,
   h2:Math.round(h2.getBoundingClientRect().top),campoTopo:Math.round(campo.getBoundingClientRect().top),campoFim:Math.round(campo.getBoundingClientRect().bottom)});
 }
 r.textContent='RES'+JSON.stringify(res);
}catch(e){r.textContent='ERRO '+e}};
const q=new URLSearchParams(location.search);f.style.width=q.get('w')+'px';f.style.height=q.get('h')+'px';f.src=q.get('p');
</script>`;

test('celular: todo link de solicitação para com o título e o primeiro campo visíveis, abaixo do cabeçalho',{skip:!CHROMIUM&&'sem Chromium'},async()=>{
 const srv=createServer((q,s)=>{
  const url=decodeURIComponent(q.url.split('?')[0]);
  if(url==='/__medir')return s.writeHead(200,{'content-type':'text/html'}),s.end(MEDIR);
  let p=join(RAIZ,url);if(existsSync(p)&&statSync(p).isDirectory())p=join(p,'index.html');
  if(!existsSync(p))return s.writeHead(404),s.end();
  s.writeHead(200,{'content-type':TIPOS[extname(p)]??'application/octet-stream'});s.end(readFileSync(p));
 });
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 const porta=srv.address().port;
 try{
  // Dois celulares: o comum (390 × 800) e o pequeno da auditoria do Testador (360 × 740).
  for(const [largura,altura] of [[390,800],[360,740]])for(const pagina of PAGINAS){
   const caminho='/'+pagina.replace(/index\.html$/,'');
   const alvo=`http://127.0.0.1:${porta}/__medir?w=${largura}&h=${altura}&p=${encodeURIComponent(caminho)}`;
   // O servidor roda neste processo: o Chromium tem de rodar em paralelo (spawnSync travaria o servidor).
   const abrir=()=>new Promise(ok=>{
    import('node:child_process').then(({execFile})=>execFile(CHROMIUM,['--headless=new','--disable-gpu','--no-first-run','--window-size=800,1000',
     '--virtual-time-budget=90000','--dump-dom',alvo],{maxBuffer:32<<20,timeout:120000},(e,out)=>ok(out||'')));
   });
   // Rodando junto com os outros testes, o Chromium às vezes sai sem nada: tenta de novo uma vez.
   let saida=await abrir();if(!/RES\[/.test(saida))saida=await abrir();
   const m=/RES(\[.*?\])<\/pre>/s.exec(saida);
   assert.ok(m,pagina+': a medida não terminou: '+(/<pre id="r">([^<]*)/.exec(saida)?.[1]??'sem saída'));
   const res=JSON.parse(m[1].replace(/&quot;/g,'"').replace(/&amp;/g,'&'));
   assert.ok(res.length>=2,pagina+': esperava ao menos 2 links de solicitação visíveis');
   for(const x of res){
    const onde=`${pagina} (${largura}×${altura}), link ${x.i+1} ("${x.texto}"): `+JSON.stringify(x);
    assert.ok(x.h2>=x.cab,onde+' o cabeçalho cobre o título');
    assert.ok(x.h2-x.cab<=60,onde+' faixa vazia grande entre o cabeçalho e o título');
    assert.ok(x.campoTopo>x.h2&&x.campoFim<=altura,onde+' o primeiro campo não está na primeira tela');
   }
  }
 }finally{srv.close()}
});
