// Largura e altura reais em toda <img loading="lazy"> das páginas com o formulário (Testador, 13/12 16:0x): sem elas, a imagem nasce com 0 px e só
// cresce quando a rolagem chega perto; o Chrome já calculou o destino do #formulario e para centenas de px antes.
// Lê as medidas do próprio arquivo (WebP, PNG, JPEG) e grava width/height no HTML. Rodar de novo não muda nada.
//   node tools/dimensoes-imagens.mjs            grava
//   node tools/dimensoes-imagens.mjs --conferir não grava; sai com erro se faltar medida em alguma imagem tardia
import {existsSync,readFileSync,readdirSync,statSync,writeFileSync} from 'node:fs';
import {dirname,join,posix,relative,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const RAIZ=join(dirname(fileURLToPath(import.meta.url)),'..');

/** Medidas de um arquivo de imagem pelos bytes do cabeçalho. */
export function medidas(buf){
 if(buf.toString('ascii',0,4)==='RIFF'&&buf.toString('ascii',8,12)==='WEBP'){
  const tipo=buf.toString('ascii',12,16);
  if(tipo==='VP8X')return {w:1+buf.readUIntLE(24,3),h:1+buf.readUIntLE(27,3)};
  if(tipo==='VP8 ')return {w:buf.readUInt16LE(26)&0x3fff,h:buf.readUInt16LE(28)&0x3fff};
  if(tipo==='VP8L'){const b=buf.readUInt32LE(21);return {w:1+(b&0x3fff),h:1+((b>>14)&0x3fff)}}
 }
 if(buf.readUInt32BE(0)===0x89504e47)return {w:buf.readUInt32BE(16),h:buf.readUInt32BE(20)};
 if(buf[0]===0xff&&buf[1]===0xd8){
  for(let i=2;i<buf.length;){
   if(buf[i]!==0xff){i++;continue}
   const m=buf[i+1],len=buf.readUInt16BE(i+2);
   if(m>=0xc0&&m<=0xcf&&![0xc4,0xc8,0xcc].includes(m))return {w:buf.readUInt16BE(i+7),h:buf.readUInt16BE(i+5)};
   i+=2+len;
  }
 }
 return null;
}

/** Acrescenta width/height às <img loading="lazy"> sem medida. `pagina` é o caminho relativo à raiz, com "/". */
export function comMedidas(html,pagina,raiz=RAIZ){
 const faltas=[];
 const novo=html.replace(/<img\b[^>]*>/gi,tag=>{
  if(!/\bloading=["']?lazy/i.test(tag)||(/\bwidth=/i.test(tag)&&/\bheight=/i.test(tag)))return tag;
  const src=/\bsrc=["']([^"'?#]+)/i.exec(tag)?.[1];
  const rel=src&&!/^([a-z]+:|\/\/)/i.test(src)?(src.startsWith('/')?src.slice(1):posix.normalize(posix.join(posix.dirname(pagina),src))):null;
  const arq=rel&&join(raiz,...rel.split('/'));
  const m=arq&&existsSync(arq)?medidas(readFileSync(arq)):null;
  if(!m){faltas.push(src??tag);return tag}
  return tag.replace(/\s*\/?>$/,s=>` width="${m.w}" height="${m.h}"${s.trim()==='/>'?'/>':'>'}`);
 });
 return {html:novo,faltas};
}

export function aplicarMedidas(raiz=RAIZ,{gravar=true}={}){
 const mudou=[],faltas=[];
 const andar=d=>{for(const n of readdirSync(d)){
  if(n.startsWith('.')||n==='node_modules'||(d===raiz&&['tools','docs'].includes(n)))continue;
  const p=join(d,n);
  if(statSync(p).isDirectory()){andar(p);continue}
  if(!n.endsWith('.html'))continue;
  const pagina=relative(raiz,p).split(sep).join('/');
  const antes=readFileSync(p,'utf8');
  // Só as páginas com o formulário (o destino #formulario): nas outras, o CSS de algumas imagens depende de aspect-ratio.
  if(!/id=["']formulario["']/.test(antes))continue;
  const r=comMedidas(antes,pagina,raiz);
  faltas.push(...r.faltas.map(f=>pagina+': '+f));
  if(r.html!==antes){mudou.push(pagina);if(gravar)writeFileSync(p,r.html)}
 }};
 andar(raiz);
 return {mudou,faltas};
}

if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
 const conferir=process.argv.includes('--conferir');
 const {mudou,faltas}=aplicarMedidas(RAIZ,{gravar:!conferir});
 console.log((conferir?'Mudariam ':'Atualizados ')+mudou.length+' arquivo(s)'+(mudou.length?':\n  '+mudou.join('\n  '):'.'));
 if(faltas.length)console.log('Sem medida (arquivo não achado ou formato desconhecido):\n  '+faltas.join('\n  '));
 if(conferir&&(mudou.length||faltas.length))process.exit(1);
}
