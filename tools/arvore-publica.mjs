// Montagem isolada da ORD-016. A raiz anterior é somente leitura.
import {createHash} from 'node:crypto';
import {existsSync, readFileSync, readdirSync, lstatSync, mkdirSync, renameSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';


export const CACHE = 600_000;
export const hash = bytes => createHash('sha256').update(bytes).digest('hex');
export function conferirResposta(d, alteradoEm, agora = Date.now()) {
  const limite = Date.parse(alteradoEm), gerado = Date.parse(d?.geradoEm);
  if (!Number.isFinite(limite) || !Number.isFinite(gerado) || gerado < limite + CACHE ||
      gerado > agora || agora - gerado >= CACHE) {
    throw Error('Cache P9: exija resposta recente gerada após 600 s da última alteração.');
  }
  if (d.cidade?.slug !== 'campinas' || !Array.isArray(d.tecnicos)) throw Error('Resposta pública inválida.');
  for (const t of d.tecnicos) {
    if (!t?.nomeExibicao || !t.primeiroNome || typeof t.slug !== 'string' || !/^[a-z0-9-]+$/.test(t.slug))
      throw Error('Perfil sem identidade P9 confirmada.');
  }
}

export function inventario(raiz, prefixo = '') {
  const itens = [];
  for (const nome of readdirSync(join(raiz, prefixo)).sort()) {
    const rel = prefixo + nome;
    const arquivo = join(raiz, rel);
    const st = lstatSync(arquivo);
    if (st.isDirectory()) itens.push(...inventario(raiz, rel + '/'));
    else if (st.isFile()) itens.push({caminho: rel, sha256: hash(readFileSync(arquivo))});
    else throw Error('Inventário com ligação ou tipo não regular.');
  }
  return itens;
}

function urls(itens) {
  const caminhos = new Set();
  for (const {caminho} of itens) {
    const url = '/' + caminho.split('/').map(encodeURIComponent).join('/');
    caminhos.add(url);
    if (url.endsWith('/index.html')) caminhos.add(url.slice(0, -10));
  }
  return [...caminhos].sort();
}

export async function preparar({raiz, anterior, dados, alteradoEm, revisao}) {
  conferirResposta(dados, alteradoEm);
  const fonte = join(raiz, 'fonte');
  // Nunca misturar geradores. Conferir a versão P9 mesmo quando não há perfis.
  const modulo = join(fonte, 'tools/gerar-tecnicos.mjs');
  const gerador = readFileSync(modulo);
  const versoes = join(fonte,'tools/versionar-assets.mjs');
  if (hash(gerador) !== hash(readFileSync(new URL('./gerar-tecnicos.mjs',import.meta.url))) ||
      hash(readFileSync(versoes)) !== hash(readFileSync(new URL('./versionar-assets.mjs',import.meta.url))))
    throw Error('Árvore incompatível com os geradores P9 validados. Troca bloqueada.');
  const {versionarAssets} = await import(pathToFileURL(versoes).href);
  const {gerar, PAGINAS_RODAPE, indexavel} = await import(pathToFileURL(modulo).href);
  const avisos = [];
  gerar(structuredClone(dados), fonte, {permitirVazio: true, avisos});
  if (avisos.length) throw Error('Geração parcial de perfis. Montagem bloqueada.');
  versionarAssets(fonte);
  const ler = rel => readFileSync(join(fonte, rel), 'utf8');
  const lista = ler('tecnicos/campinas/index.html'), mapa = ler('sitemap.xml');
  const esperados = new Set(dados.tecnicos.map(t => t.slug));
  const indexados = dados.tecnicos.filter(indexavel);
  const esperadas = indexados.map(t => '/tecnicos/campinas/' + t.slug + '/');
  if (indexados.length) esperadas.push('/tecnicos/campinas/');
  const destinos = [...mapa.matchAll(/<loc>[^<]*?(\/tecnicos\/[^<]+)<\/loc>/g)].map(m => m[1]);
  if (JSON.stringify(destinos.sort()) !== JSON.stringify(esperadas.sort())) throw Error('Sitemap divergente.');
  if (!esperados.size && (!lista.includes('noindex,follow') || !lista.includes('Em breve'))) throw Error('Índice vazio inválido.');
  for (const rel of PAGINAS_RODAPE) {
    const vezes = ler(rel).split('href="/tecnicos/campinas/"').length - 1;
    if (vezes !== Number(esperados.size > 0)) throw Error('Rodapé divergente em ' + rel);
  }
  const ativos = inventario(fonte).filter(i => !/^(?:\.git|tools\/|docs\/|node_modules\/|README\.md$|\.ftp-deploy-)/.test(i.caminho));
  const perfis = ativos.filter(i => i.caminho.startsWith('tecnicos/')).map(i => i.caminho);
  if (perfis.length !== esperados.size + 1 || [...esperados].some(slug =>
    !perfis.includes('tecnicos/campinas/' + slug + '/index.html') || !lista.includes('/tecnicos/campinas/' + slug + '/')))
    throw Error('Perfil ausente ou residual na árvore nova.');
  const antigos = inventario(anterior);
  if (!antigos.some(i => i.caminho === 'index.html') || !existsSync(join(anterior,'sitemap.xml')))
    throw Error('Informe a cópia integral da árvore anterior.');
  const novas = urls(ativos), antes = urls(antigos);
  const conjunto = new Set(novas);
  const retiradas = antes.filter(url => !conjunto.has(url));
  const manifesto = {revisao, gerador: hash(gerador), alteradoEm, geradoEm: dados.geradoEm,
    ativos, antigos, novas, retiradas, conferirPerfis: [...new Set([...antes,...novas].filter(u => u.startsWith('/tecnicos/')))]};
  const temporario = join(raiz,'conferindo');
  mkdirSync(temporario);
  for (const nome of new Set(ativos.map(i => i.caminho.split('/')[0])))
    renameSync(join(fonte,nome),join(temporario,nome));
  if (JSON.stringify(inventario(temporario)) !== JSON.stringify(ativos)) throw Error('Conteúdo da montagem divergiu.');
  writeFileSync(join(raiz, 'manifesto.json'), JSON.stringify(manifesto,null,2), {flag:'wx'});
  renameSync(temporario, resolve(raiz,'publico'));
  return manifesto;
}
