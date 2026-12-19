// ORD-016 · W1. Somente diretórios descartáveis e respostas fictícias.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync,writeFileSync,existsSync,mkdirSync,mkdtempSync,rmSync,cpSync,renameSync} from 'node:fs';
import {CACHE,conferirResposta,preparar,hash,inventario} from './arvore-publica.mjs';
import {transferir} from './publicar-local.mjs';
import {PAGINAS_RODAPE} from './gerar-tecnicos.mjs';

const repo = dirname(dirname(fileURLToPath(import.meta.url)));
const ler = f => readFileSync(join(repo,f),'utf8');
const dados = () => ({...JSON.parse(ler('tools/fixtures/tecnicos-ficticio.json')),geradoEm:new Date().toISOString()});
const alteradoEm = new Date(Date.now()-CACHE-5000).toISOString();
function pasta(t){
  const dir = mkdtempSync(join(tmpdir(),'oficina-w1-'));
  t.after(()=>rmSync(dir,{force:true,recursive:true}));
  return dir;
}
async function montar(raiz,anterior,d){
  const fonte=join(raiz,'fonte');
  mkdirSync(join(fonte,'tools'),{recursive:true});
  for(const pg of [...PAGINAS_RODAPE,'sitemap.xml']) cpSync(join(repo,pg),join(fonte,pg));
  for (const f of ['tools/gerar-tecnicos.mjs','tools/versionar-assets.mjs'])cpSync(join(repo,f),join(fonte,f));
  return preparar({raiz,anterior,dados:d,alteradoEm,revisao:'teste'});
}

test('P9 exige cache vencido desde a alteração e resposta ainda fresca',()=>{
  const agora=Date.now(),d=dados();
  d.geradoEm=new Date(agora).toISOString();
  conferirResposta(d,new Date(agora-CACHE).toISOString(),agora);
  assert.throws(()=>conferirResposta(d,new Date(agora-CACHE+1).toISOString(),agora),/Cache/);
  assert.throws(()=>conferirResposta(d,alteradoEm,agora+CACHE),/Cache/);
  assert.throws(()=>conferirResposta({...d,geradoEm:null},alteradoEm),/Cache/);
});

test('troca limpa retira perfis inclusive por URL direta, preserva a cópia e permite retorno sem empresa avulsa',async t=>{
  const dir=pasta(t),ativa=join(dir,'ativa'),reserva=join(dir,'reserva');
  const a=join(dir,'a'),b=join(dir,'b'),c=join(dir,'c');
  const base=join(dir,'base');
  mkdirSync(base);
  for(const pg of ['index.html','sitemap.xml'])cpSync(join(repo,pg),join(base,pg));
  await montar(a,base,dados());
  renameSync(join(a,'publico'),ativa);
  const antigo=join(ativa,'tecnicos/campinas/empresa-9000');
  mkdirSync(antigo);writeFileSync(join(antigo,'index.html'),'<h1>Empresa Fictícia</h1>');
  const antes=inventario(ativa);
  const vazio={...dados(),tecnicos:[]};
  const m=await montar(b,ativa,vazio);
  for(const fim of ['','index.html']){
    assert(m.retiradas.includes('/tecnicos/campinas/empresa-9000/'+fim));
    assert(m.retiradas.includes('/tecnicos/campinas/marcos-4821/'+fim));
  }
  renameSync(ativa,reserva);renameSync(join(b,'publico'),ativa);
  assert.deepEqual(inventario(reserva),antes);
  assert.deepEqual(inventario(ativa),m.ativos);
  assert(!existsSync(antigo));
  assert.match(readFileSync(join(ativa,'tecnicos/campinas/index.html'),'utf8'),/Em breve/);
  assert.doesNotMatch(readFileSync(join(ativa,'sitemap.xml'),'utf8'),/\/tecnicos\//);
  for(const pg of PAGINAS_RODAPE)assert.doesNotMatch(readFileSync(join(ativa,pg),'utf8'),/Técnicos avaliados/);
  const d=dados();d.tecnicos=d.tecnicos.slice(0,1);
  const retorno=await montar(c,ativa,d);
  renameSync(ativa,join(dir,'sem-perfis'));renameSync(join(c,'publico'),ativa);
  assert.deepEqual(inventario(ativa),retorno.ativos);
  assert(!existsSync(antigo));
  assert.match(readFileSync(join(ativa,'tecnicos/campinas/marcos-4821/index.html'),'utf8'),/Marcos, da Gelo Fictício/);
});

test('geração com falha total, parcial ou perfil incompleto não libera árvore para enviar',async t=>{
  for(const defeito of ['parcial','total','incompleto']){
    const dir=pasta(t),d=dados();
    if(defeito==='total')d.tecnicos.forEach(x=>x.servicos=[]);
    if(defeito==='parcial')d.tecnicos[0].servicos=[];
    if(defeito==='incompleto')d.tecnicos[0].nomeExibicao=null;
    await assert.rejects(montar(dir,repo,d),/rejeitados|parcial|identidade/);
    assert(!existsSync(join(dir,'publico')));
    assert(!existsSync(join(dir,'manifesto.json')));
  }
});

test('FTPS recusa destino ocupado, erro TLS e conteúdo divergente. Segredo não aparece nos argumentos',t=>{
  const acesso={host:'exemplo.invalid',usuario:'teste',senha:'senha-ficticia'};
  const dir=pasta(t),bytes=Buffer.from('teste');
  writeFileSync(join(dir,'index.html'),bytes);
  const m={ativos:[{caminho:'index.html',sha256:hash(bytes)}]};
  for(const modo of ['ocupado','certificado','divergente','ok']){
    let envios=0;
    const executar=(_,args)=>{
      assert.equal(args[0],'-q');assert(args.includes('--ssl-reqd'));
      assert(!args.some(a=>a.includes(acesso.senha)||a==='-k'||a==='--insecure'));
      if(modo==='certificado')throw Error('certificado recusado');
      if(args.includes('--list-only'))return Buffer.from(modo==='ocupado'?'index.html':'');
      if(args.includes('--upload-file')){envios++;return Buffer.alloc(0)}
      return modo==='ok'?bytes:Buffer.from('incorreto');
    };
    const acao=()=>transferir(acesso,dir,m,executar);
    if(modo==='ok')acao();else assert.throws(acao,/ocupado|FTPS|divergente/);
    assert.equal(envios,['ocupado','certificado'].includes(modo)?0:1);
  }
});

test('mesmo sem perfil, recusa gerador anterior sem substituir seus bytes',async t=>{
  const raiz=pasta(t),tools=join(raiz,'fonte','tools');
  mkdirSync(tools,{recursive:true});
  const arquivo=join(tools,'gerar-tecnicos.mjs');
  writeFileSync(arquivo,'// versão antiga');
  await assert.rejects(preparar({raiz,anterior:repo,dados:{...dados(),tecnicos:[]},alteradoEm,revisao:'legado'}),/incompatível/);
  assert.equal(readFileSync(arquivo,'utf8'),'// versão antiga');
  assert(!existsSync(join(raiz,'publico')));
});
