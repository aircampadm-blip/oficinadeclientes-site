// Gerador do blog: lê tools/blog/artigos/*.md e monta /blog/ (lista) e /blog/<assunto>/ (artigo).
// Esqueleto (06/12/2026): ainda NÃO roda na publicação. Gera só numa pasta de prévia (--saida).
//
// Decisões pendentes (proposta do blog, item 6). Enquanto alguma estiver PENDENTE, as páginas saem com noindex
// e o gerador recusa gravar na raiz do site.
export const DECISOES = {
  equipamentoNoRastreamento: 'PENDENTE', // 1. data-equipamento no oc-tracking.js ou aceitar oc_equipamento "geral"
  assinatura: 'PENDENTE',                // 2. "Equipe Oficina de Clientes" (sugestão) ou um nome
  diaDaPublicacao: 'PENDENTE',           // 3. dia da semana (sugestão: terça de manhã); define a data de cada artigo
  aprovacaoDaPauta: 'PENDENTE',          // 4. pauta mensal aprovada pelo Pablo ou pelo coordenador
};
import { readFileSync, readdirSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { moldura, esc } from '../gerar-tecnicos.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SITE = 'https://oficinadeclientes.com.br';
const WHATSAPP = '5519996665328';
const ARTIGOS = join(dirname(fileURLToPath(import.meta.url)), 'artigos');
// Equipamentos com página nacional: nome no cartão, imagem provisória (até as imagens do Canva) e o rótulo do filtro.
export const EQUIPAMENTOS = {
  '/geladeiras/': { rotulo: 'Geladeira', imagem: '/assets/geladeira.webp' },
  '/maquinas-de-lavar/': { rotulo: 'Máquina de lavar', imagem: '/assets/maquinas-de-lavar-contexto.webp' },
};
const pendente = () => Object.values(DECISOES).includes('PENDENTE');
function falha(msg) { throw new Error('artigo recusado: ' + msg); }

// Cabeçalho simples "chave: valor" (texto entre aspas ou lista JSON).
export function lerArtigo(texto, nome = '') {
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(texto.replace(/\r\n/g, '\n'));
  if (!m) falha(nome + ': sem cabeçalho');
  const meta = {};
  for (const l of m[1].split('\n')) {
    const i = l.indexOf(':');
    if (i < 1) continue;
    const k = l.slice(0, i).trim(), v = l.slice(i + 1).trim();
    meta[k] = /^["[]/.test(v) ? JSON.parse(v) : v;
  }
  for (const k of ['titulo', 'descricao', 'url_sugerida', 'cta_pagina', 'cta_defeito', 'cta_whatsapp', 'data']) if (!meta[k]) falha(`${nome}: falta "${k}"`);
  if (!/^\/blog\/[a-z0-9-]+\/$/.test(meta.url_sugerida)) falha(nome + ': endereço inválido');
  if (!EQUIPAMENTOS[meta.cta_pagina]) falha(nome + ': equipamento sem página nacional');
  if (meta.data !== 'PENDENTE' && !/^\d{4}-\d{2}-\d{2}$/.test(meta.data)) falha(nome + ': data inválida');
  return { ...meta, slug: meta.url_sugerida.split('/')[2], corpo: m[2], arquivo: nome };
}

// Regras fixas da pauta: sem preço, sem cidade, sem promessa de prazo.
const PROIBIDO = [[/R\$/, 'preço ("R$")'], [/\bCampinas\b|\bAirCamp\b/i, 'cidade ou marca de parceiro'], [/\b(hoje mesmo|no mesmo dia|em até \d+|24 ?h|imediat\w*)\b/i, 'prazo']];
export function conferirTexto(a) {
  const tudo = [a.titulo, a.descricao, a.corpo].join('\n');
  for (const [re, oque] of PROIBIDO) if (re.test(tudo)) falha(`${a.arquivo}: ${oque}`);
}

// O botão do artigo tem de ser igual ao cartão da página do equipamento (mesmo data-defeito e mesma mensagem).
export function cartoesDaPagina(html) {
  const c = new Map();
  for (const m of html.matchAll(/<a class="issue-card" data-defeito="([^"]+)" href="https:\/\/wa\.me\/\d+\?text=([^"]+)"/g)) c.set(m[1], decodeURIComponent(m[2]));
  return c;
}
export function conferirBotao(a, cartoes) {
  if (!cartoes.has(a.cta_defeito)) falha(`${a.arquivo}: a página ${a.cta_pagina} não tem o cartão "${a.cta_defeito}"`);
  if (cartoes.get(a.cta_defeito) !== a.cta_whatsapp) falha(`${a.arquivo}: mensagem do WhatsApp diferente do cartão`);
}
const linkWhats = msg => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg).replace(/!/g, '%21')}`;

// Markdown mínimo dos rascunhos: ## e ###, parágrafos, listas, **negrito**, *itálico*, --- e o botão "**[Falar no WhatsApp: …]**".
const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>');
export function markdown(corpo, botao) {
  const linhas = corpo.split('\n');
  const out = [];
  let lista = null, para = [];
  const fecharPara = () => { if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para = []; } };
  const fecharLista = () => { if (lista) { out.push(`</${lista}>`); lista = null; } };
  for (const l of linhas) {
    let m;
    if (/^# /.test(l)) { fecharPara(); fecharLista(); continue; } // o H1 vem do cabeçalho
    if ((m = /^(#{2,3}) (.+)$/.exec(l))) { fecharPara(); fecharLista(); out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`); continue; }
    if (/^\*\*\[Falar no WhatsApp/.test(l)) { fecharPara(); fecharLista(); out.push(botao('fim')); continue; }
    if (/^---$/.test(l)) { fecharPara(); fecharLista(); out.push('<hr>'); continue; }
    if ((m = /^(?:- |\d+\. )(.+)$/.exec(l))) {
      fecharPara();
      const tipo = /^- /.test(l) ? 'ul' : 'ol';
      if (lista !== tipo) { fecharLista(); out.push(`<${tipo}>`); lista = tipo; }
      out.push(`<li>${inline(m[1])}</li>`);
      continue;
    }
    if (!l.trim()) { fecharPara(); fecharLista(); continue; }
    fecharLista(); para.push(l.trim());
  }
  fecharPara(); fecharLista();
  // Quadro do meio: antes da seção H2 que fica na metade do texto.
  const h2 = out.map((x, i) => x.startsWith('<h2>') ? i : -1).filter(i => i >= 0);
  if (h2.length >= 4) out.splice(h2[Math.floor(h2.length / 2)], 0, botao('meio'));
  return out.join('\n');
}

const minutos = t => Math.max(2, Math.round(t.split(/\s+/).length / 200));
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const dataBR = d => d === 'PENDENTE' ? 'data a definir' : `${+d.slice(8)} de ${MESES[+d.slice(5, 7) - 1]} de ${d.slice(0, 4)}`;

const CSS = `.blog{background:#f4f5f7;color:#14223a;padding:28px 0 56px}.blog .oc-wrap{max-width:760px}.blog h1{font-size:clamp(26px,4vw,38px);line-height:1.15;margin:0 0 10px;color:#14223a}
.blog .sub{color:#5a6b82;margin:0 0 18px}.meta{font-size:13px;color:#5a6b82;margin-bottom:16px}.capa{width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;border-radius:14px;margin:0 0 18px;background:#dce3ec}
.texto{font-size:17px;line-height:1.65;color:#22324a}.texto p{color:#22324a;margin:0 0 14px;font-size:17px;line-height:1.65}.blog p.sub,.blog p.meta{margin-top:0}.texto h2{font-size:22px;margin:28px 0 8px;color:#14223a}.texto h3{font-size:18px;margin:20px 0 6px;color:#14223a}.texto ul,.texto ol{padding-left:22px}.texto li{margin:4px 0}.texto hr{border:0;border-top:1px solid #dde2e9;margin:28px 0 14px}.texto em{color:#5a6b82;font-size:14px}
.cta-blog{display:block;background:#14365e;color:#fff;border-radius:14px;padding:16px;margin:22px 0;text-decoration:none}.cta-blog b{display:block;font-size:17px}.cta-blog span{display:inline-flex;margin-top:10px;background:#ffc61a;color:#14365e;font-weight:800;border-radius:10px;padding:10px 14px}
.leia{margin-top:30px}.leia h2{font-size:18px}.cards{display:grid;gap:10px}.card-blog{display:flex;gap:12px;background:#fff;border:1px solid #e2e6ec;border-radius:14px;padding:12px;color:#14223a;text-decoration:none}.card-blog img{width:96px;height:72px;object-fit:cover;border-radius:10px;flex-shrink:0}.card-blog b{display:block;font-size:15px;line-height:1.3}.card-blog small{display:block;margin-top:4px;color:#5a6b82;font-size:13px;line-height:1.4;font-weight:400;letter-spacing:0}
.chips{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px}.chips button{height:34px;padding:0 13px;border-radius:17px;border:1px solid #d5dbe3;background:#fff;font-family:inherit;font-weight:600;font-size:13px;color:#14223a;cursor:pointer}.chips button[aria-pressed=true]{background:#14365e;color:#fff;border-color:#14365e}
.servico{display:inline-block;margin-top:14px;color:#14365e;font-weight:700}`;

function pagina(m, { titulo, descricao, url, corpo, jsonld, imagem }) {
  const indexar = !pendente();
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<link rel="preconnect" href="https://www.googletagmanager.com">
<link rel="preconnect" href="https://connect.facebook.net">
${m.gtm}
<meta charset="utf-8"/><meta content="width=device-width,initial-scale=1" name="viewport"/>
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(descricao)}">
<link rel="canonical" href="${url}">
<meta name="robots" content="${indexar ? 'index,follow' : 'noindex,follow'}">
<meta property="og:title" content="${esc(titulo)}"><meta property="og:description" content="${esc(descricao)}"><meta property="og:image" content="${SITE}${imagem}"><meta property="og:url" content="${url}">
<link href="/assets/logo.webp" rel="icon"/>
<link href="/style.css" rel="stylesheet"/>
<link href="/chrome-v8.css" rel="stylesheet"/>
<style>${CSS}</style>
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body>
${m.noscript}
${m.header}
<main class="blog">
${corpo}
</main>
${m.rodape}</body>
</html>
`;
}

export function paginaArtigo(m, a, todos) {
  const eq = EQUIPAMENTOS[a.cta_pagina];
  const url = `${SITE}${a.url_sugerida}`;
  const href = linkWhats(a.cta_whatsapp);
  // data-equipamento só vale se a decisão 1 for "mexer no oc-tracking.js"; até lá o atributo é ignorado.
  const botao = pos => `<a class="cta-blog blog-cta-${pos}" data-defeito="${esc(a.cta_defeito)}" data-equipamento="${esc(a.cta_pagina.slice(1, -1))}" href="${href}" rel="noopener noreferrer" target="_blank"><b>Precisa de um técnico?</b>Conte o problema no WhatsApp e a gente encontra um técnico parceiro da sua região.<br><span>Falar no WhatsApp</span></a>`;
  const outros = todos.filter(x => x !== a && x.cta_pagina === a.cta_pagina).slice(0, 3);
  const jsonld = {
    '@context': 'https://schema.org', '@type': 'BlogPosting', headline: a.titulo, description: a.descricao, image: `${SITE}${eq.imagem}`, mainEntityOfPage: url,
    author: { '@type': 'Organization', name: a.assinatura || 'Equipe Oficina de Clientes' },
    publisher: { '@type': 'Organization', name: 'Oficina de Clientes', logo: { '@type': 'ImageObject', url: `${SITE}/assets/logo.webp` } },
    ...(a.data !== 'PENDENTE' ? { datePublished: a.data, dateModified: a.data } : {}),
  };
  const corpo = `<div class="oc-wrap"><article>
<p class="meta"><a href="/blog/">Blog</a> · ${esc(eq.rotulo)}</p>
<h1>${esc(a.titulo)}</h1>
<p class="sub">${esc(a.descricao)}</p>
<p class="meta">${esc(a.assinatura || 'Equipe Oficina de Clientes')} · ${dataBR(a.data)} · ${minutos(a.corpo)} min de leitura</p>
<img class="capa" src="${eq.imagem}" alt="" width="1200" height="675">
<div class="texto">
${markdown(a.corpo, botao)}
</div>
</article>
<a class="servico" href="${a.cta_pagina}">Assistência técnica de ${esc(eq.rotulo.toLowerCase())} →</a>
${outros.length ? `<section class="leia"><h2>Leia também</h2><div class="cards">${outros.map(cartao).join('')}</div></section>` : ''}
</div>`;
  return pagina(m, { titulo: `${a.titulo} | Oficina de Clientes`, descricao: a.descricao, url, corpo, jsonld, imagem: eq.imagem });
}

const cartao = a => `<a class="card-blog" data-eq="${esc(a.cta_pagina.slice(1, -1))}" href="${a.url_sugerida}"><img src="${EQUIPAMENTOS[a.cta_pagina].imagem}" alt="" loading="lazy" width="96" height="72"><span><b>${esc(a.titulo)}</b><small>${esc(a.descricao)}</small></span></a>`;

export function paginaLista(m, artigos) {
  const eqs = [...new Set(artigos.map(a => a.cta_pagina))];
  const corpo = `<div class="oc-wrap">
<h1>Blog da Oficina de Clientes</h1>
<p class="sub">Dicas para entender o defeito, o que conferir com segurança em casa e quando chamar um técnico.</p>
<div class="chips" role="group" aria-label="Filtrar por equipamento"><button type="button" aria-pressed="true" data-f="">Todos</button>${eqs.map(e => `<button type="button" aria-pressed="false" data-f="${esc(e.slice(1, -1))}">${esc(EQUIPAMENTOS[e].rotulo)}</button>`).join('')}</div>
<div class="cards">${artigos.map(cartao).join('')}</div>
</div>
<script>document.querySelectorAll('.chips button').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.chips button').forEach(x=>x.setAttribute('aria-pressed',x===b));document.querySelectorAll('.card-blog').forEach(c=>{c.hidden=!!b.dataset.f&&c.dataset.eq!==b.dataset.f})}))</script>`;
  return pagina(m, { titulo: 'Blog | Oficina de Clientes', descricao: 'Dicas sobre defeitos de geladeira, máquina de lavar e outros equipamentos: o que conferir em casa e quando chamar um técnico.', url: `${SITE}/blog/`, corpo, imagem: '/assets/geladeira.webp' });
}

// Artigos com data futura ficam guardados; com data PENDENTE só entram na prévia (--previa).
export function selecionar(artigos, { hoje, previa }) {
  return artigos.filter(a => a.data === 'PENDENTE' ? previa : a.data <= hoje)
    .sort((x, y) => (y.data === 'PENDENTE' ? '' : y.data).localeCompare(x.data === 'PENDENTE' ? '' : x.data) || x.arquivo.localeCompare(y.arquivo));
}

export function gerar(saida, { previa = false, hoje = new Date().toISOString().slice(0, 10), pasta = ARTIGOS } = {}) {
  if (resolve(saida) === resolve(RAIZ) && pendente()) throw new Error('decisões do blog pendentes: gere só em pasta de prévia (--saida)');
  const lidos = readdirSync(pasta).filter(f => f.endsWith('.md')).sort().map(f => lerArtigo(readFileSync(join(pasta, f), 'utf8'), f));
  const cartoes = new Map();
  const slugs = new Set();
  for (const a of lidos) {
    conferirTexto(a);
    if (!cartoes.has(a.cta_pagina)) cartoes.set(a.cta_pagina, cartoesDaPagina(readFileSync(join(RAIZ, a.cta_pagina, 'index.html'), 'utf8')));
    conferirBotao(a, cartoes.get(a.cta_pagina));
    if (slugs.has(a.slug)) falha(`${a.arquivo}: endereço repetido`);
    slugs.add(a.slug);
  }
  const artigos = selecionar(lidos, { hoje, previa });
  const m = moldura();
  const arquivos = new Map([['blog/index.html', paginaLista(m, artigos)]]);
  for (const a of artigos) arquivos.set(`blog/${a.slug}/index.html`, paginaArtigo(m, a, artigos));
  // Só grava depois de tudo gerado.
  rmSync(join(saida, 'blog'), { recursive: true, force: true });
  for (const [f, html] of arquivos) { mkdirSync(dirname(join(saida, f)), { recursive: true }); writeFileSync(join(saida, f), html); }
  return [...arquivos.keys()];
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const a = process.argv.slice(2), arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : undefined; };
  try {
    const feitos = gerar(arg('--saida') || RAIZ, { previa: a.includes('--previa') });
    console.log(`gerados ${feitos.length} arquivos (${feitos.length - 1} artigos)${pendente() ? ' — decisões pendentes: noindex' : ''}`);
  } catch (e) { console.error('ERRO:', e.message); process.exit(1); }
}
