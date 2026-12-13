import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {versionarAssets,versionarHtml} from './versionar-assets.mjs';

test('versão no endereço: caminho absoluto e relativo, troca o ?v= antigo, externo e inexistente ficam iguais',()=>{
 const v=rel=>({'assets/formulario.css':'aaaa1111','assets/formulario.js':'bbbb2222','app.js':'cccc3333','assets/logo.webp':'dddd4444'})[rel]??null;
 const html='<link href="/assets/formulario.css" rel="stylesheet"/><script defer src="/assets/formulario.js"></script>'+
  '<script src="../app.js?v=sem-raio"></script><img src=\'../assets/logo.webp\'><script src="https://www.googletagmanager.com/gtag/js?id=X"></script>'+
  '<script src="/nao-existe.js"></script><a href="/geladeiras/">x</a><link href="//cdn.example.invalid/a.css">';
 assert.equal(versionarHtml(html,'geladeiras/index.html',v),
  '<link href="/assets/formulario.css?v=aaaa1111" rel="stylesheet"/><script defer src="/assets/formulario.js?v=bbbb2222"></script>'+
  '<script src="../app.js?v=cccc3333"></script><img src=\'../assets/logo.webp?v=dddd4444\'><script src="https://www.googletagmanager.com/gtag/js?id=X"></script>'+
  '<script src="/nao-existe.js"></script><a href="/geladeiras/">x</a><link href="//cdn.example.invalid/a.css">');
});

test('versionarAssets: a versão muda só quando o arquivo muda; tools/ e docs/ ficam de fora',()=>{
 const raiz=mkdtempSync(join(tmpdir(),'versionar-'));
 try{
  mkdirSync(join(raiz,'assets'));mkdirSync(join(raiz,'geladeiras'));mkdirSync(join(raiz,'tools'));
  writeFileSync(join(raiz,'assets','formulario.css'),'.a{}');
  const pag='<link href="/assets/formulario.css" rel="stylesheet"/>';
  writeFileSync(join(raiz,'geladeiras','index.html'),pag);writeFileSync(join(raiz,'tools','x.html'),pag);
  assert.deepEqual(versionarAssets(raiz),['geladeiras/index.html']);
  const v1=/\?v=([0-9a-f]{8})/.exec(readFileSync(join(raiz,'geladeiras','index.html'),'utf8'))[1];
  assert.equal(readFileSync(join(raiz,'tools','x.html'),'utf8'),pag);
  // Republicar com o mesmo CSS dá a mesma versão; CSS novo, versão nova.
  writeFileSync(join(raiz,'geladeiras','index.html'),pag);versionarAssets(raiz);
  assert.ok(readFileSync(join(raiz,'geladeiras','index.html'),'utf8').includes('?v='+v1));
  writeFileSync(join(raiz,'assets','formulario.css'),'.a{color:#22c55e}');versionarAssets(raiz);
  assert.ok(!readFileSync(join(raiz,'geladeiras','index.html'),'utf8').includes('?v='+v1));
 }finally{rmSync(raiz,{recursive:true,force:true})}
});

test('as páginas de verdade: todo CSS/JS local do formulário sai com versão',()=>{
 const raiz=join(import.meta.dirname,'..');
 const html=readFileSync(join(raiz,'geladeiras','index.html'),'utf8');
 const memo=new Map();
 const saida=versionarHtml(html,'geladeiras/index.html',rel=>{try{return memo.get(rel)??(readFileSync(join(raiz,rel)),'12345678')}catch{return null}});
 assert.match(saida,/formulario\.css\?v=12345678/);assert.match(saida,/formulario\.js\?v=12345678/);
 assert.doesNotMatch(saida,/(src|href)="[^"]*formulario\.(css|js)"/);
});

test('o formulario.js acha o qrcode.js mesmo com ?v= no próprio endereço',()=>{
 const js=readFileSync(join(import.meta.dirname,'..','assets','formulario.js'),'utf8');
 assert.doesNotMatch(js,/src\$=/,'"termina com" quebra com ?v=');
 assert.match(js,/script\[src\*="assets\/formulario\.js"\]/);
 const troca=/eu\.src\.replace\((\/.+\/), 'qrcode\.js'\)/.exec(js);assert.ok(troca);
 const re=eval(troca[1]);
 assert.equal('https://oficinadeclientes.com.br/assets/formulario.js?v=1a2b3c4d'.replace(re,'qrcode.js'),'https://oficinadeclientes.com.br/assets/qrcode.js');
 assert.equal('https://oficinadeclientes.com.br/assets/formulario.js'.replace(re,'qrcode.js'),'https://oficinadeclientes.com.br/assets/qrcode.js');
});
