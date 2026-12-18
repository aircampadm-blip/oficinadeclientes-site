// Publicação local da Oficina. A transferência só prepara uma raiz privada vazia.
// A troca da raiz servida é separada e exclusiva do Testador. Ver docs/PUBLICACAO.md.
import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, realpathSync} from 'node:fs';
import {dirname, join, resolve, relative, isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {preparar, conferirResposta, hash} from './arvore-publica.mjs';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');
const windows = process.platform === 'win32';
const CURL = windows ? 'C:\\Windows\\System32\\curl.exe' : 'curl';
const TAR = windows ? 'C:\\Windows\\System32\\tar.exe' : 'tar';
const API = 'https://portal.oficinadeclientes.com.br/api/public/tecnicos?cidade=campinas';

function lerSegredos(arquivo) {
  const v = {};
  for (const linha of readFileSync(arquivo,'utf8').split(/\r?\n/)) {
    const m = /^\s*(FTP_SERVER|FTP_USERNAME|FTP_PASSWORD)\s*=\s*(.*?)\s*$/.exec(linha);
    if (m) v[m[1]] = m[2].replace(/^(['"])(.*)\1$/,'$2');
  }
  const host = v.FTP_SERVER?.replace(/^ftps?:\/\//,'').replace(/\/+$/,'');
  if (!/^[a-z0-9.-]+(?::21)?$/i.test(host || '') || !v.FTP_USERNAME || !v.FTP_PASSWORD)
    throw Error('Configuração FTPS inválida.');
  return {host, usuario:v.FTP_USERNAME, senha:v.FTP_PASSWORD};
}

// -q na primeira posição impede que um arquivo de opções local desative a validação TLS.
export function transferir({host,usuario,senha}, pasta, manifesto, executar = execFileSync) {
  const entrada = 'user = "' + (usuario + ':' + senha).replace(/\\/g,'\\\\').replace(/"/g,'\\"') + '"\n';
  function ftps(caminho, opcoes) {
    const url = 'ftp://' + host + '/' + caminho.split('/').map(encodeURIComponent).join('/');
    try {
      return executar(CURL, ['-q','--silent','--show-error','--ssl-reqd','--ftp-pasv',
        '--connect-timeout','20','--max-time','180','-K','-',...opcoes,url],
        {input:entrada, windowsHide:true, stdio:['pipe','pipe','pipe'], maxBuffer:64*1024*1024});
    } catch { throw Error('FTPS falhou. Conferir certificado, destino e conexão. Não ativar a árvore.'); }
  }
  // A conta de preparo precisa apontar exclusivamente à nova raiz privada.
  if (ftps('', ['--list-only']).toString().trim()) throw Error('Destino ocupado. Sobreposição proibida.');
  for (const i of manifesto.ativos) {
    const local = join(pasta,i.caminho);
    if (hash(readFileSync(local)) !== i.sha256) throw Error('Arquivo local alterado.');
    ftps(i.caminho, ['--ftp-create-dirs','--upload-file',local]);
    if (hash(ftps(i.caminho, [])) !== i.sha256) throw Error('SHA-256 remoto divergente. Não ativar.');
  }
}

async function publicar(args) {
  const arg = nome => {
    const i = args.indexOf(nome);
    if (i < 0) return undefined;
    if (!args[i+1] || args[i+1].startsWith('--')) throw Error('Falta valor para '+nome);
    return args[i+1];
  };
  const enviar = args.includes('--enviar');
  const arquivo = arg('--perfis'), destino = arg('--preparar'), backup = arg('--anterior');
  const ref = arg('--ref'), alteradoEm = arg('--alterado-em');
  if (!destino || !backup || !alteradoEm || !/^[a-f0-9]{40}$/.test(ref || '') ||
      args.includes('--so') || args.includes('--forcar'))
    throw Error('Use --ref SHA_COMPLETO --anterior BACKUP --preparar PASTA_NOVA --alterado-em DATA_UTC. Consulte docs/PUBLICACAO.md.');
  if (enviar && (arquivo || !args.includes('--raiz-privada-vazia') || !arg('--segredos')))
    throw Error('Envio requer resposta atual da API e --raiz-privada-vazia --segredos ARQUIVO_DE_PREPARO.');
  const raiz = resolve(destino), anterior = realpathSync(backup);
  const dentro = (dir,p) => {const rel=relative(dir,p);return !rel || (!rel.startsWith('..') && !isAbsolute(rel));};
  const pai = realpathSync(dirname(raiz));
  if (existsSync(raiz) || dentro(anterior,pai) || dentro(realpathSync(REPO),pai))
    throw Error('Use backup existente e pasta nova separada, fora do repositório.');
  let dados;
  if (arquivo) dados = JSON.parse(readFileSync(arquivo,'utf8').replace(/^\uFEFF/,''));
  else {
    const r = await fetch(API,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000)});
    if (!r.ok || Number(r.headers.get('age')) >= 600) throw Error('API pública indisponível ou vencida.');
    dados = await r.json();
  }
  conferirResposta(dados,alteradoEm);
  mkdirSync(raiz);
  const fonte=join(raiz,'fonte'), tar=join(raiz,'fonte.tar');
  mkdirSync(fonte);
  execFileSync('git',['-C',REPO,'-c','core.autocrlf=false','archive','--format=tar','-o',tar,ref],{windowsHide:true});
  execFileSync(TAR,['-xf',tar,'-C',fonte],{windowsHide:true});
  const manifesto=await preparar({raiz, anterior, dados, revisao:ref, alteradoEm});
  console.log('Árvore limpa conferida. Arquivos:',manifesto.ativos.length,'URLs retiradas:',manifesto.retiradas.length);
  if (!enviar) return;
  conferirResposta(dados,alteradoEm);
  transferir(lerSegredos(arg('--segredos')),join(raiz,'publico'),manifesto);
  conferirResposta(dados,alteradoEm);
  console.log('Preparo FTPS conferido. A troca da raiz ainda depende do Testador.');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  publicar(process.argv.slice(2)).catch(e=>{console.error('Falha na preparação:',e.message);process.exitCode=1});
}
