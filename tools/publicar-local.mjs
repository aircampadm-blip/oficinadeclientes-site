// Publica o site na HostGator a partir do computador do Pablo, no lugar do .github/workflows/publicar.yml
// (decisão do Pablo, 12/12/2026: o GitHub Actions deixa de ser usado).
//
// Uso:
//   node tools/publicar-local.mjs              ensaio: mostra o que seria enviado e não envia nada (padrão)
//   node tools/publicar-local.mjs --enviar     envia de verdade
// Opções: --ref origin/main (o que publicar; padrão origin/main)   --segredos CAMINHO (arquivo do FTP)
//
// O que faz, igual ao workflow:
// 1. baixa a main do GitHub (git fetch) e exporta uma cópia limpa numa pasta temporária: nunca publica a pasta de trabalho;
// 2. gera /tecnicos/ a partir do portal (tools/gerar-tecnicos.mjs --permitir-vazio). Se o portal falhar, /tecnicos/ e
//    sitemap.xml ficam de fora e o servidor mantém a última versão boa;
// 2b. põe ?v=<hash do conteúdo> nos CSS/JS/imagens chamados pelas páginas (tools/versionar-assets.mjs);
// 3. compara com o estado guardado no servidor (.ftp-deploy-sync-state-oficina-v12.json, o mesmo do workflow) e envia
//    por FTPS só o que mudou. Não apaga nada no servidor. Não envia .git, .github, tools/, docs/ nem README.md.
// Os dados do FTP vêm de um arquivo local fora do git (FTP_SERVER, FTP_USERNAME, FTP_PASSWORD) e nunca são impressos.
import {createHash} from 'node:crypto';
import {existsSync,mkdtempSync,readFileSync,readdirSync,rmSync,statSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join,relative,sep} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {versionarAssets} from './versionar-assets.mjs';

const REPO=join(dirname(fileURLToPath(import.meta.url)),'..');
const ESTADO='.ftp-deploy-sync-state-oficina-v12.json';
const SEGREDOS_PADRAO='E:\\Projetos\\.segredos\\ftp-hostgator.env';
const windows=process.platform==='win32';
const CURL=windows?'C:\\Windows\\System32\\curl.exe':'curl';
const TAR=windows?'C:\\Windows\\System32\\tar.exe':'tar';

const args=process.argv.slice(2);
const arg=n=>{const i=args.indexOf(n);return i>=0?args[i+1]:undefined};
const enviar=args.includes('--enviar');
// --forcar: reenvia mesmo o que o estado do servidor diz estar igual (13/12: o envio em lote gravou arquivos vazios).
// --so CAMINHO: envia só esse arquivo (para testar).
const forcar=args.includes('--forcar');const so=arg('--so');
const ref=arg('--ref')??'origin/main';
const caminhoSegredos=arg('--segredos')??process.env.OFICINA_FTP_ENV??SEGREDOS_PADRAO;

// Mesmas exclusões do workflow (exclude do FTP-Deploy-Action), mais o próprio arquivo de estado.
export function excluido(caminho){
 const partes=caminho.split('/');
 if(partes.some(p=>p.startsWith('.git')))return true; // .git, .gitignore, .github, .gitattributes
 if(['tools','docs','node_modules'].includes(partes[0]))return true;
 return caminho==='README.md'||caminho===ESTADO;
}

function rodar(cmd,argv,opcoes={}){
 const r=spawnSync(cmd,argv,{encoding:'utf8',maxBuffer:64*1024*1024,...opcoes});
 if(r.error)throw r.error;
 return r;
}
function lerSegredos(){
 if(!existsSync(caminhoSegredos))return null;
 const v={};
 for(const linha of readFileSync(caminhoSegredos,'utf8').split(/\r?\n/)){
  const m=/^\s*(FTP_SERVER|FTP_USERNAME|FTP_PASSWORD)\s*=\s*(.*?)\s*$/.exec(linha);
  if(m)v[m[1]]=m[2].replace(/^(['"])(.*)\1$/,'$2');
 }
 for(const k of ['FTP_SERVER','FTP_USERNAME','FTP_PASSWORD'])if(!v[k])throw Error('falta '+k+' em '+caminhoSegredos);
 v.FTP_SERVER=v.FTP_SERVER.replace(/^ftps?:\/\//,'').replace(/\/+$/,'');
 return v;
}
// O usuário e a senha vão ao curl pela entrada padrão (-K -): não aparecem na linha de comando nem na tela.
const aspas=s=>'"'+String(s).replace(/\\/g,'\\\\').replace(/"/g,'\\"')+'"';
function curl(s,linhas,extra=[]){
 const config=['user = '+aspas(s.FTP_USERNAME+':'+s.FTP_PASSWORD),...linhas].join('\n')+'\n';
 // FTPS explícito na porta 21, sem conferir o certificado: o mesmo "security: loose" do workflow.
 return rodar(CURL,['--silent','--show-error','--ssl-reqd','--insecure','--ftp-pasv','-K','-',...extra],{input:config});
}
const url=(s,caminho='')=>'ftp://'+s.FTP_SERVER+'/'+caminho.split('/').map(encodeURIComponent).join('/');

function listarArquivos(raiz){
 const out=[];
 const andar=d=>{for(const n of readdirSync(d)){const p=join(d,n);const rel=relative(raiz,p).split(sep).join('/');
  if(excluido(rel))continue;statSync(p).isDirectory()?andar(p):out.push(rel)}};
 andar(raiz);
 return out.sort();
}
const hash=caminho=>createHash('sha256').update(readFileSync(caminho)).digest('hex');
const kb=n=>(n/1024).toFixed(1)+' KB';

// 1. Cópia limpa do que está na main do GitHub.
const pasta=mkdtempSync(join(tmpdir(),'publicar-site-'));
function publicar(){
 if(ref.startsWith('origin/')){
  const f=rodar('git',['-C',REPO,'fetch','--quiet','origin',ref.slice(7)]);
  if(f.status!==0)throw Error('git fetch falhou: '+f.stderr.trim());
 }
 const commit=rodar('git',['-C',REPO,'rev-parse','--short',ref]).stdout.trim();
 if(!commit)throw Error('referência não encontrada: '+ref);
 const tar=join(pasta,'..',`${pasta.split(sep).pop()}.tar`);
 // Sem conversão de fim de linha: publica os bytes do git (LF), como o workflow no Linux; o autocrlf do Windows trocaria por CRLF.
 if(rodar('git',['-C',REPO,'-c','core.autocrlf=false','-c','core.eol=lf','archive','--format=tar','-o',tar,ref]).status!==0)throw Error('git archive falhou');
 const x=rodar(TAR,['-xf',tar,'-C',pasta]);rmSync(tar,{force:true});
 if(x.status!==0)throw Error('tar falhou: '+x.stderr.trim());
 console.log(`Publicando ${ref} (${commit}) ${enviar?'DE VERDADE':'em ENSAIO (nada é enviado)'}.`);

 // 2. /tecnicos/ a partir do portal.
 const g=rodar(process.execPath,[join(pasta,'tools','gerar-tecnicos.mjs'),'--permitir-vazio'],{cwd:pasta});
 const portalOk=g.status===0;
 console.log(portalOk?'/tecnicos/ gerado a partir do portal.':'Portal falhou: /tecnicos/ e sitemap.xml ficam de fora (o servidor mantém a última versão boa).\n  '+
  (g.stderr||g.stdout).trim().split('\n').slice(-2).join('\n  '));
 // 2b. Versão no endereço do CSS/JS/imagens em cada página (?v=<hash>): o navegador não fica com o arquivo velho (13/12).
 const versionadas=versionarAssets(pasta);
 console.log(versionadas.length+' página(s) com a versão dos arquivos no endereço (?v=).');
 const locais=listarArquivos(pasta).filter(c=>portalOk||!(c.startsWith('tecnicos/')||c==='sitemap.xml'));

 // 3. Estado do servidor (só leitura) e diferença.
 const s=lerSegredos();
 let anterior=null;
 if(s){
  const ls=curl(s,['url = '+aspas(url(s))],['--list-only']);
  if(ls.status!==0)throw Error('não consegui listar o servidor (curl '+ls.status+'): '+ls.stderr.trim());
  console.log('Conexão FTPS ok. Raiz do servidor: '+ls.stdout.split(/\r?\n/).filter(Boolean).length+' itens ('+
   ls.stdout.split(/\r?\n/).filter(Boolean).slice(0,12).join(', ')+' …).');
  const e=curl(s,['url = '+aspas(url(s,ESTADO))]);
  if(e.status===0){try{anterior=JSON.parse(e.stdout)}catch{throw Error('estado do servidor ilegível ('+ESTADO+')')}}
  else console.log('Sem estado no servidor: tudo conta como novo.');
 }else console.log('Sem o arquivo do FTP ('+caminhoSegredos+'): sem comparação com o servidor; tudo conta como novo.');

 const noServidor=new Map((anterior?.data??[]).filter(d=>d.type==='file').map(d=>[d.name,d.hash]));
 const itens=locais.map(c=>({name:c,size:statSync(join(pasta,c)).size,hash:hash(join(pasta,c))}));
 const mudados=itens.filter(i=>(forcar||noServidor.get(i.name)!==i.hash)&&(!so||i.name===so));
 const novos=mudados.filter(i=>!noServidor.has(i.name)).length;
 for(const i of mudados)console.log((noServidor.has(i.name)?'  alterado  ':'  novo      ')+i.name+'  ('+kb(i.size)+')');
 const soNoServidor=[...noServidor.keys()].filter(n=>!locais.includes(n));
 console.log(`\n${mudados.length} arquivo(s) a enviar (${novos} novo(s), ${mudados.length-novos} alterado(s)), `+
  `${kb(mudados.reduce((t,i)=>t+i.size,0))}; ${itens.length-mudados.length} igual(is). `+
  `${soNoServidor.length} arquivo(s) só no servidor ficam onde estão (nada é apagado).`);

 if(!enviar){console.log('Ensaio: nada foi enviado. Para enviar: node tools/publicar-local.mjs --enviar');return}
 if(!s)throw Error('para enviar, crie o arquivo do FTP: '+caminhoSegredos);
 if(!mudados.length){console.log('Nada mudou: nada a enviar.');return}

 // 4. Envio numa conexão só (o curl reaproveita a sessão), criando as pastas que faltarem.
 // 13/12: com vários pares upload-file/url num -K só, o curl do Windows gravou vazios todos menos o último.
 // Agora: um curl por arquivo, e o tamanho no servidor é conferido (SIZE) depois de cada envio.
 let n=0;
 for(const i of mudados){
  const up=curl(s,['upload-file = '+aspas(join(pasta,i.name)),'url = '+aspas(url(s,i.name))],['--ftp-create-dirs']);
  if(up.status!==0)throw Error('envio de '+i.name+' falhou (curl '+up.status+'): '+up.stderr.trim()+'. O estado do servidor não foi trocado: rode de novo.');
  const t=curl(s,['url = '+aspas(url(s,i.name))],['--head']);
  const tam=Number((t.stdout.match(/Content-Length:\s*(\d+)/i)||[])[1]);
  if(tam!==i.size)throw Error('o servidor ficou com '+i.name+' de '+tam+' bytes (esperado '+i.size+'). O estado do servidor não foi trocado.');
  if(++n%20===0)console.log('  '+n+' de '+mudados.length+' enviados e conferidos');
 }
 console.log('  '+n+' arquivo(s) enviados, um por um, com o tamanho conferido no servidor.');
 if(so){console.log('Só '+so+' (--so): o estado do servidor não foi trocado.');return}
 // O estado só é trocado no fim: se o envio cair no meio, a próxima rodada manda de novo o que faltou.
 // Mantém no estado o que só existe no servidor, porque nada é apagado.
 const pastas=[...new Set(itens.flatMap(i=>i.name.split('/').slice(0,-1).map((_,k,a)=>a.slice(0,k+1).join('/'))))];
 const dados=[...pastas.map(n=>({type:'folder',name:n})),...itens.map(i=>({type:'file',...i})),
  ...(anterior?.data??[]).filter(d=>d.type==='file'&&!locais.includes(d.name))];
 const novoEstado=join(pasta,ESTADO);
 writeFileSync(novoEstado,JSON.stringify({description:'Estado da publicação do site (publicar-local.mjs, mesmo formato do FTP-Deploy-Action).',
  version:'1.0.0',generatedTime:Date.now(),data:dados},null,1));
 const est=curl(s,['upload-file = '+aspas(novoEstado),'url = '+aspas(url(s,ESTADO))]);
 if(est.status!==0)throw Error('arquivos enviados, mas o estado não foi gravado (curl '+est.status+'): a próxima rodada reenviará tudo.');
 console.log(`Publicado: ${mudados.length} arquivo(s) de ${ref} (${commit}).`);
}
try{publicar()}catch(e){console.error('ERRO: '+(e instanceof Error?e.message:String(e)));process.exitCode=1}
finally{rmSync(pasta,{recursive:true,force:true})}
