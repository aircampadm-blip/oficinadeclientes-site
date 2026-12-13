// Versão nos arquivos que as páginas chamam (Coordenador, 13/12 15:06): o servidor guarda CSS/JS por 1 hora e imagens
// por 30 dias no navegador; sem versão no endereço, quem abriu o site antes da publicação continua com o arquivo velho.
// Na publicação (tools/publicar-local.mjs), cada src/href local para .css, .js ou imagem ganha ?v=<8 primeiros do sha256
// do conteúdo>. Só muda quando o arquivo muda. Roda na cópia exportada, nunca na pasta de trabalho: o git fica sem as versões.
import {createHash} from 'node:crypto';
import {existsSync,readFileSync,readdirSync,statSync,writeFileSync} from 'node:fs';
import {dirname,join,posix,relative,sep} from 'node:path';

const ALVO=/\b(src|href)=(["'])([^"'#?]+?\.(?:css|js|webp|png|jpe?g|svg|ico))(?:\?[^"'#]*)?\2/gi;

/** Versão (8 hex do sha256) de cada arquivo, guardada para não reler. */
function versaoDe(raiz,rel,memo){
 if(!memo.has(rel)){
  const p=join(raiz,...rel.split('/'));
  memo.set(rel,existsSync(p)&&statSync(p).isFile()?createHash('sha256').update(readFileSync(p)).digest('hex').slice(0,8):null);
 }
 return memo.get(rel);
}

/** Troca as referências de um HTML. `pagina` é o caminho do HTML relativo à raiz, com "/". */
export function versionarHtml(html,pagina,versao){
 return html.replace(ALVO,(tudo,attr,aspas,url)=>{
  if(/^([a-z]+:|\/\/)/i.test(url))return tudo; // externo (https:, data:, //cdn…) fica como está
  const rel=url.startsWith('/')?url.slice(1):posix.normalize(posix.join(posix.dirname(pagina),url));
  if(rel.startsWith('..'))return tudo;
  const v=versao(rel);
  return v?`${attr}=${aspas}${url}?v=${v}${aspas}`:tudo;
 });
}

/** Versiona todos os .html sob a raiz. Devolve a lista de páginas alteradas. */
export function versionarAssets(raiz){
 const memo=new Map(),mudou=[];
 const andar=d=>{for(const n of readdirSync(d)){
  if(n.startsWith('.')||n==='node_modules'||(d===raiz&&['tools','docs'].includes(n)))continue;
  const p=join(d,n);
  if(statSync(p).isDirectory()){andar(p);continue}
  if(!n.endsWith('.html'))continue;
  const pagina=relative(raiz,p).split(sep).join('/');
  const antes=readFileSync(p,'utf8'),depois=versionarHtml(antes,pagina,rel=>versaoDe(raiz,rel,memo));
  if(depois!==antes){writeFileSync(p,depois);mudou.push(pagina)}
 }};
 andar(raiz);
 return mudou;
}
