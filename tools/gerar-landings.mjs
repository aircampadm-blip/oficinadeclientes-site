// Gera as landing pages de anúncio por cidade: /<cidade>/<equipamento>/[<variante>/]index.html.
// Dados: tools/landings/cidades/<cidade>.json. Layouts: tools/landings/modelos/<modelo>.html.
// Uso: node tools/gerar-landings.mjs [--dados PASTA] [--modelos PASTA] [--saida PASTA]
// Falha (código 1) sem gravar nada se um dado estiver inválido, se o modelo pedir um campo que não existe
// ou se a página gerada perder alguma trava (noindex, canonical, GTM, oc-tracking, WhatsApp com data-defeito).
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SERVICOS, esc } from './gerar-tecnicos.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://oficinadeclientes.com.br';
const WHATSAPP = '5519996665328';
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
// A URL usa o mesmo nome de pasta das páginas de serviço: o oc-tracking.js tira o oc_equipamento dele.
const NOME_PLURAL = {
  'geladeiras': 'geladeiras', 'refrigeracao-comercial': 'refrigeração comercial', 'camara-fria': 'câmaras frias',
  'maquinas-de-lavar': 'máquinas de lavar', 'lava-e-seca': 'lava e seca', 'micro-ondas': 'micro-ondas',
  'adegas': 'adegas climatizadas', 'bebedouros': 'bebedouros', 'ar-condicionado': 'ar-condicionado', 'climatizadores': 'climatizadores'
};

function falha(msg) { throw new Error('landing rejeitada: ' + msg); }
const textoOk = (v, onde, max = 300) => { if (typeof v !== 'string' || !v.trim() || v.length > max) falha(onde + ' inválido'); return v.trim(); };

// Mesma mensagem dos botões das páginas de serviço; com defeito, igual aos cartões ("Problema: X.").
export function linkWhatsApp(equipamento, defeito) {
  let msg = `Olá! Preciso de atendimento: Assistência técnica de ${NOME_PLURAL[equipamento]}.`;
  if (defeito) msg += ` Problema: ${defeito}.`;
  return `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}`;
}

// Arquivo da cidade: { slug, nome, uf, textos: {...}, listas: {...}, paginas: [{ equipamento, modelo, variante?, textos?, listas?, defeitos }] }.
// "textos" e "listas" são livres (o modelo decide o que usa); só a página pode sobrepor os da cidade.
export function validarCidade(c) {
  if (!c || typeof c !== 'object') falha('cidade não é objeto');
  if (!SLUG.test(c.slug || '')) falha('slug da cidade');
  textoOk(c.nome, 'nome da cidade', 80);
  if (!/^[A-Z]{2}$/.test(c.uf || '')) falha('uf da cidade');
  if (!Array.isArray(c.paginas) || !c.paginas.length) falha(c.slug + ': sem paginas');
  const caminhos = new Set();
  for (const [i, p] of c.paginas.entries()) {
    const o = `${c.slug}.paginas[${i}]`;
    if (!SERVICOS[p.equipamento]) falha(o + ': equipamento fora da lista dos 10');
    if (!SLUG.test(p.modelo || '')) falha(o + ': modelo');
    if (p.variante != null && !SLUG.test(p.variante)) falha(o + ': variante');
    if (!Array.isArray(p.defeitos) || !p.defeitos.length) falha(o + ': sem defeitos (data-defeito é obrigatório)');
    p.defeitos.forEach((d, j) => textoOk(d, `${o}.defeitos[${j}]`, 60));
    const cam = [c.slug, p.equipamento, p.variante].filter(Boolean).join('/');
    if (caminhos.has(cam)) falha(o + ': caminho repetido ' + cam);
    caminhos.add(cam);
  }
  return c;
}

// Modelo: {{campo}} vira texto escapado; {{#lista}}...{{/lista}} repete o trecho para cada item
// ({{.}} é o item, ou {{campo}} se o item for objeto). Campo que não existe derruba a geração.
export function preencher(modelo, dados, onde = 'modelo') {
  const secoes = modelo.replace(/\{\{#([\w.]+)\}\}([^]*?)\{\{\/\1\}\}/g, (_, nome, miolo) => {
    const lista = dados[nome];
    if (!Array.isArray(lista)) falha(`${onde}: {{#${nome}}} sem lista nos dados`);
    return lista.map(item => preencher(miolo, typeof item === 'object' ? { ...dados, ...item } : { ...dados, '.': item }, onde)).join('');
  });
  return secoes.replace(/\{\{([\w.]+)\}\}/g, (_, nome) => {
    if (dados[nome] == null || typeof dados[nome] === 'object') falha(`${onde}: campo {{${nome}}} sem valor`);
    return esc(dados[nome]);
  });
}

// Travas da página pronta: as mesmas regras de rastreamento e indexação das outras páginas do site.
export function conferir(html, url, onde) {
  const exige = (cond, msg) => { if (!cond) falha(`${onde}: ${msg}`); };
  exige(/<meta name="robots" content="noindex/.test(html), 'falta noindex');
  exige(html.includes(`<link rel="canonical" href="${url}">`), 'canonical diferente da própria URL');
  exige(html.includes('GTM-TJB9ZRHP'), 'falta o GTM');
  exige(/<script defer src="\/assets\/oc-tracking\.js"><\/script>/.test(html), 'falta o oc-tracking.js');
  const links = html.match(/<a [^>]*href="https:\/\/(wa\.me|api\.whatsapp\.com)\/[^"]*"[^>]*>/g) || [];
  exige(links.length, 'sem link de WhatsApp');
  exige(links.every(a => a.includes(`wa.me/${WHATSAPP}?`)), 'WhatsApp com número diferente');
  exige(links.some(a => /data-defeito="[^"]+"/.test(a)), 'nenhum link com data-defeito');
}

export function gerar(cidades, modelos, saida) {
  const paginas = [];
  for (const c of cidades.map(validarCidade)) {
    for (const p of c.paginas) {
      const caminho = [c.slug, p.equipamento, p.variante].filter(Boolean).join('/') + '/';
      const url = `${SITE}/${caminho}`;
      const arquivo = join(modelos, p.modelo + '.html');
      if (!existsSync(arquivo)) falha(`${caminho}: modelo "${p.modelo}" não existe`);
      const dados = {
        ...c.textos, ...c.listas, ...p.textos, ...p.listas,
        cidade: c.nome, uf: c.uf, url, equipamento: SERVICOS[p.equipamento],
        whatsapp: linkWhatsApp(p.equipamento),
        defeitos: p.defeitos.map(d => ({ defeito: d, whatsapp: linkWhatsApp(p.equipamento, d) })),
      };
      const html = preencher(readFileSync(arquivo, 'utf8'), dados, caminho);
      conferir(html, url, caminho);
      paginas.push([caminho + 'index.html', html]);
    }
  }
  // Grava só depois de tudo validado: erro em uma página não deixa o site pela metade.
  for (const [f, html] of paginas) {
    mkdirSync(join(saida, dirname(f)), { recursive: true });
    writeFileSync(join(saida, f), html);
  }
  return paginas.map(([f]) => f);
}

function principal() {
  const a = process.argv.slice(2), arg = n => (a.indexOf(n) > -1 ? a[a.indexOf(n) + 1] : null);
  const dados = arg('--dados') || join(RAIZ, 'tools/landings/cidades');
  const cidades = existsSync(dados) ? readdirSync(dados).filter(f => f.endsWith('.json')).map(f => JSON.parse(readFileSync(join(dados, f), 'utf8'))) : [];
  if (!cidades.length) { console.log('nenhuma cidade em ' + dados + ': nada gerado'); return; }
  const feitos = gerar(cidades, arg('--modelos') || join(RAIZ, 'tools/landings/modelos'), arg('--saida') || RAIZ);
  console.log(`geradas ${feitos.length} landing pages:\n` + feitos.join('\n'));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try { principal(); } catch (e) { console.error('ERRO:', e.message); process.exit(1); }
}
