import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregarArtigos, gerarTudo, tituloSeo } from './gerar-artigos.mjs';
import { medidas } from './dimensoes-imagens.mjs';
import { EQUIPAMENTOS, WHATSAPP, WHATSAPP_ANTIGO, WHATSAPP_VISIVEL } from './formulario/dados.mjs';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function existeRotaLocal(url) {
  if (!url.startsWith('/') || url.startsWith('//')) return true;
  const limpo = url.split('#')[0].split('?')[0];
  if (limpo === '/') return existsSync(join(RAIZ, 'index.html'));
  const rel = limpo.replace(/^\//, '');
  const alvo = join(RAIZ, ...rel.split('/'));
  if (existsSync(alvo) && statSync(alvo).isFile()) return true;
  if (existsSync(join(alvo, 'index.html'))) return true;
  return false;
}

test('gerador de artigos é idempotente (--conferir sem pendências)', () => {
  const res = gerarTudo({ conferir: true });
  assert.equal(res.total, 70);
  assert.deepEqual(res.alterados, []);
});

test('listagem /artigos/ tem 57 cards, destaque, busca, paginação e só pílulas com artigo publicado', () => {
  const html = readFileSync(join(RAIZ, 'artigos/index.html'), 'utf8');
  assert.match(html, /<h1>Artigos da Oficina de Clientes<\/h1>/);
  assert.match(html, /id="art-destaque"/);
  assert.match(html, /id="art-busca"/);
  assert.match(html, /id="art-paginacao"/);
  assert.match(html, /id="art-vazio"/);
  assert.match(html, /href="\/artigos\/" aria-current="page"/);
  assert.match(html, /\/assets\/logo\.webp/);
  assert.doesNotMatch(html, /icon-512\.png/);
  assert.doesNotMatch(html, new RegExp(WHATSAPP_ANTIGO));
  assert.doesNotMatch(html, /assets\/formulario\.(css|js)/);

  const cards = html.match(/class="art-card"/g) || [];
  assert.equal(cards.length, 70);

  const pilulas = [...html.matchAll(/class="art-pilula"[^>]*data-categoria="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(pilulas, [
    'todos',
    'geladeiras', 'maquinas-de-lavar', 'micro-ondas', 'lava-e-seca', 'ar-condicionado',
    'adegas', 'bebedouros', 'camara-fria', 'climatizadores', 'refrigeracao-comercial',
    'guias-gerais', 'para-tecnicos',
  ]);
});

test('cada um dos 57 artigos tem estrutura, JSON-LD, data-defeito, relacionados e sem links quebrados', () => {
  const artigos = carregarArtigos();
  assert.equal(artigos.length, 70);

  for (const a of artigos) {
    const html = readFileSync(join(RAIZ, 'artigos', a.meta.slug, 'index.html'), 'utf8');
    const ehParceiro = a.catInfo.formularioTipo === 'parceiro';
    assert.match(html, /GTM-TJB9ZRHP/);
    assert.match(html, /\/assets\/oc-tracking\.js/);
    assert.match(html, /\/assets\/logo\.webp/);
    assert.doesNotMatch(html, /icon-512\.png/);
    assert.match(html, /class="art-breadcrumb"/);
    assert.match(html, /class="art-sumario-desk"/);
    assert.match(html, /class="art-sumario-mobile"/);
    assert.match(html, /class="art-resumo"/);
    if (!ehParceiro) assert.match(html, /class="art-aviso"/);
    assert.match(html, /class="art-faq"/);
    if (!ehParceiro) assert.match(html, new RegExp(`data-defeito="${a.meta.data_defeito}"`));
    assert.match(html, new RegExp(`https://wa\\.me/${WHATSAPP}`));
    assert.doesNotMatch(html, new RegExp(WHATSAPP_ANTIGO));

    // Formulário oficial F3 nos artigos de cliente; CTA direto /parceiros/ nos artigos Para técnicos
    const ehHome = a.catInfo.formularioTipo === 'home';
    assert.doesNotMatch(html, /art-equip-sec|art-equip-card/);
    if (ehParceiro) {
      assert.doesNotMatch(html, /id="formulario"/, `artigo de parceiro não deve embutir formulário de cliente (${a.meta.slug})`);
      assert.match(html, /<a class="art-btn-wa" href="\/parceiros\/">Conhecer a parceria e cadastrar-se →<\/a>/);
    } else {
      assert.match(html, /<link rel="stylesheet" href="\/assets\/formulario\.css"\/>/);
      assert.match(html, /<script defer src="\/assets\/formulario\.js"><\/script>/);
      assert.equal(html.split('<!-- formulario:inicio -->').length, 2, `esperado 1 formulario em ${a.meta.slug}`);
      assert.equal(html.split('id="formulario"').length, 2, `esperado 1 #formulario em ${a.meta.slug}`);
      assert.match(html, /id="formulario"[^>]*data-api=/);
      assert.match(html, /data-clara-wa/);
      if (ehHome) {
        assert.doesNotMatch(html, /id="formulario"[^>]*data-equipamento=/, `Guias gerais não deve fixar data-equipamento em ${a.meta.slug}`);
        assert.match(html, /class="ocf-carrossel ocf-equipamentos"/, `esperado seletor de equipamentos (home) em ${a.meta.slug}`);
      } else {
        const equipId = Object.entries(EQUIPAMENTOS).find(([, item]) => item.pasta === a.catInfo.slug)?.[0];
        assert.ok(equipId, `sem equipamento para categoria ${a.meta.categoria}`);
        assert.match(html, new RegExp(`data-equipamento="${equipId}"`));
      }
    }
    assert.ok(html.includes(WHATSAPP_VISIVEL), `sem número visível vigente em ${a.meta.slug}`);

    // Bloco discreto do meio: mantém link SEO no texto e botão aponta para #formulario (cliente) ou /parceiros/ (parceiro)
    const ctaMeio = html.match(/<aside class="art-cta-meio">[\s\S]*?<\/aside>/);
    assert.ok(ctaMeio, `sem .art-cta-meio em ${a.meta.slug}`);
    const rotaEsperada = (a.meta.link_interno || a.catInfo.rota).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    assert.match(ctaMeio[0], new RegExp(`<p>[\\s\\S]*href="${rotaEsperada}"[\\s\\S]*<\\/p>`), `link SEO ausente em .art-cta-meio de ${a.meta.slug}`);
    if (ehParceiro) {
      assert.match(ctaMeio[0], /<a class="art-btn-inline" href="\/parceiros\/">Conhecer a parceria →<\/a>/, `botão .art-btn-inline incorreto em ${a.meta.slug}`);
    } else {
      assert.match(ctaMeio[0], /<a class="art-btn-inline" href="#formulario">Solicitar atendimento →<\/a>/, `botão .art-btn-inline incorreto em ${a.meta.slug}`);
    }

    // Sem vazamento de markdown cru
    assert.doesNotMatch(html, /\*\*\[Falar no WhatsApp/);
    assert.doesNotMatch(html, /atendimento com `data-defeito/);
    assert.doesNotMatch(html, /atendimento com <code>data-defeito/);

    // Até 3 relacionados da mesma categoria (categorias com 1 artigo não renderizam seção vazia)
    const relSec = html.match(/class="art-rel-sec"[\s\S]*?<\/section>/);
    const mesmaCat = artigos.filter(x => x.meta.categoria === a.meta.categoria && x.meta.slug !== a.meta.slug).length;
    if (mesmaCat > 0) {
      assert.ok(relSec, `sem seção Leia também em ${a.meta.slug}`);
      const relCards = relSec[0].match(/class="art-card"/g) || [];
      assert.equal(relCards.length, Math.min(3, mesmaCat), `esperado ${Math.min(3, mesmaCat)} relacionados em ${a.meta.slug}`);
    } else {
      assert.equal(relSec, null, `seção Leia também não deve aparecer sem relacionados em ${a.meta.slug}`);
    }

    // JSON-LD válido e com Article, BreadcrumbList e FAQPage
    const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert.ok(ldMatch, `sem JSON-LD em ${a.meta.slug}`);
    const ld = JSON.parse(ldMatch[1]);
    const tipos = ld['@graph'].map(n => n['@type']);
    assert.ok(tipos.includes('Article'));
    assert.ok(tipos.includes('BreadcrumbList'));
    assert.ok(tipos.includes('FAQPage'));

    // Links e assets internos válidos
    for (const m of html.matchAll(/\b(?:href|src)="(\/[^"]*)"/g)) {
      assert.ok(existeRotaLocal(m[1]), `link quebrado "${m[1]}" em ${a.meta.slug}`);
    }
  }
});

test('sitemap.xml inclui /artigos/, os 70 artigos, /campinas/geladeiras/ e /campinas/maquinas-de-lavar/ (sem as outras 8 /campinas/)', () => {
  const sm = readFileSync(join(RAIZ, 'sitemap.xml'), 'utf8');
  assert.match(sm, /<loc>https:\/\/oficinadeclientes\.com\.br\/geladeiras\/<\/loc><lastmod>2026-12-21<\/lastmod>/);
  assert.match(sm, /<loc>https:\/\/oficinadeclientes\.com\.br\/artigos\/<\/loc><lastmod>2026-12-21<\/lastmod>/);
  assert.match(sm, /<loc>https:\/\/oficinadeclientes\.com\.br\/campinas\/geladeiras\/<\/loc>/);
  assert.match(sm, /<loc>https:\/\/oficinadeclientes\.com\.br\/campinas\/maquinas-de-lavar\/<\/loc>/);
  assert.doesNotMatch(sm, /\/campinas\/(adegas|ar-condicionado|bebedouros|camara-fria|climatizadores|lava-e-seca|micro-ondas|refrigeracao-comercial)\//);
  assert.equal((sm.match(/<url>/g) || []).length, 86);
  for (const a of carregarArtigos()) {
    assert.match(sm, new RegExp(`<loc>https://oficinadeclientes\\.com\\.br/artigos/${a.meta.slug}/</loc>`));
  }
});

test('/geladeiras/ está em escopo nacional e /campinas/geladeiras/ + /campinas/maquinas-de-lavar/ estão index,follow (outras 8 noindex)', () => {
  const gel = readFileSync(join(RAIZ, 'geladeiras/index.html'), 'utf8');
  const title = gel.match(/<title>([^<]+)<\/title>/)?.[1] || '';
  assert.doesNotMatch(title, /Campinas/i);
  assert.match(gel, /"areaServed":\s*\{"@type":\s*"Country",\s*"name":\s*"BR"\}/);
  assert.match(gel, /perto de você/);

  for (const rel of ['campinas/geladeiras/index.html', 'campinas/maquinas-de-lavar/index.html']) {
    const camp = readFileSync(join(RAIZ, rel), 'utf8');
    assert.match(camp, /<meta name="robots" content="index,follow">/, rel);
  }
  for (const d of ['adegas', 'ar-condicionado', 'bebedouros', 'camara-fria', 'climatizadores', 'lava-e-seca', 'micro-ondas', 'refrigeracao-comercial']) {
    const camp = readFileSync(join(RAIZ, `campinas/${d}/index.html`), 'utf8');
    assert.match(camp, /<meta name="robots" content="noindex,follow">/, d);
  }
});

test('15 páginas institucionais têm link Artigos no menu superior e no rodapé', () => {
  const paginas = [
    'index.html', '404.html', 'entrar/index.html', 'parceiros/index.html', 'parceiros/manual/index.html',
    'adegas/index.html', 'ar-condicionado/index.html', 'bebedouros/index.html', 'camara-fria/index.html',
    'climatizadores/index.html', 'geladeiras/index.html', 'lava-e-seca/index.html',
    'maquinas-de-lavar/index.html', 'micro-ondas/index.html', 'refrigeracao-comercial/index.html',
  ];
  for (const p of paginas) {
    const html = readFileSync(join(RAIZ, p), 'utf8');
    const nav = html.match(/<nav[^>]*class="oc-links"[^>]*>[\s\S]*?<\/nav>/)?.[0] || '';
    const foot = html.match(/<b>Para clientes<\/b>[\s\S]*?<\/div>/)?.[0] || '';
    assert.match(nav, /<a href="\/artigos\/">Artigos<\/a>/, `sem Artigos no nav de ${p}`);
    assert.doesNotMatch(nav, /Sou técnico|\/#?parceiros/i, `Sou técnico ainda presente no nav de ${p}`);
    assert.match(foot, /<a href="\/artigos\/">Artigos<\/a>/, `sem Artigos no rodapé de ${p}`);
  }
});

test('links internos de artigos/index.html existem no repositório', () => {
  const html = readFileSync(join(RAIZ, 'artigos/index.html'), 'utf8');
  for (const m of html.matchAll(/\b(?:href|src)="(\/[^"]*)"/g)) {
    assert.ok(existeRotaLocal(m[1]), `link quebrado "${m[1]}" em artigos/index.html`);
  }
  const pastas = readdirSync(join(RAIZ, 'artigos'), { withFileTypes: true }).filter(d => d.isDirectory());
  assert.equal(pastas.length, 70);
  for (const rel of ['artigos/index.html', ...pastas.map(d => `artigos/${d.name}/index.html`)]) {
    const arq = readFileSync(join(RAIZ, rel), 'utf8');
    const nav = arq.match(/<nav[^>]*class="oc-links"[^>]*>[\s\S]*?<\/nav>/)?.[0] || '';
    assert.doesNotMatch(nav, /Sou técnico|\/#?parceiros/i, `Sou técnico ainda presente no nav de ${rel}`);
  }
});

test('57 artigos possuem capas próprias WebP 16:9 (1280x720) únicas, alts únicos e og:image JPG único sem .is-contain', () => {
  const artigos = carregarArtigos();
  assert.equal(artigos.length, 70);

  const altsJson = JSON.parse(readFileSync(join(RAIZ, 'tools/artigos/capa-alt.json'), 'utf8'));
  const arqsCapas = readdirSync(join(RAIZ, 'assets/artigos'));
  const webps = arqsCapas.filter(f => f.endsWith('.webp')).sort();
  const jpgs = arqsCapas.filter(f => f.endsWith('.jpg')).sort();
  assert.equal(webps.length, 70, 'esperados exatamente 70 arquivos WebP em assets/artigos/');
  assert.equal(jpgs.length, 70, 'esperados exatamente 70 arquivos JPG em assets/artigos/ para og:image');
  assert.equal(Object.keys(altsJson).length, 70, 'esperadas exatamente 70 chaves em tools/artigos/capa-alt.json');

  const capasVistas = new Set();
  const altsVistos = new Set();
  const ogsVistos = new Set();
  const escHtml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const listagem = readFileSync(join(RAIZ, 'artigos/index.html'), 'utf8');
  assert.doesNotMatch(listagem, /\bis-contain\b/, 'listagem /artigos/ não deve conter .is-contain com capas 16:9');

  for (const a of artigos) {
    const slug = a.meta.slug;
    const expectedWebp = `/assets/artigos/${slug}.webp`;
    const expectedJpg = `/assets/artigos/${slug}.jpg`;
    const expectedOg = `https://oficinadeclientes.com.br${expectedJpg}`;
    const expectedAlt = altsJson[slug]?.trim();
    assert.ok(expectedAlt, `alt ausente para ${slug} em capa-alt.json`);
    assert.equal(a.capa, expectedWebp, `capa WebP incorreta em ${slug}`);
    assert.equal(a.og, expectedJpg, `og JPG incorreto em ${slug}`);
    assert.equal(a.capaAlt, expectedAlt, `capaAlt divergente em ${slug}`);

    assert.ok(!capasVistas.has(a.capa), `capa duplicada: ${a.capa}`);
    assert.ok(!altsVistos.has(a.capaAlt), `alt duplicado: ${a.capaAlt}`);
    assert.ok(!ogsVistos.has(a.og), `og duplicado: ${a.og}`);
    capasVistas.add(a.capa);
    altsVistos.add(a.capaAlt);
    ogsVistos.add(a.og);

    const dimsWebp = medidas(readFileSync(join(RAIZ, 'assets/artigos', `${slug}.webp`)));
    assert.deepEqual(dimsWebp, { w: 1280, h: 720 }, `dimensões inválidas em ${slug}.webp`);
    const dimsJpg = medidas(readFileSync(join(RAIZ, 'assets/artigos', `${slug}.jpg`)));
    assert.deepEqual(dimsJpg, { w: 1280, h: 720 }, `dimensões inválidas em ${slug}.jpg`);

    const html = readFileSync(join(RAIZ, 'artigos', slug, 'index.html'), 'utf8');
    assert.doesNotMatch(html, /\bis-contain\b/, `${slug} não deve conter .is-contain`);
    const altEsc = escHtml(expectedAlt);
    assert.ok(
      html.includes(`<div class="art-media art-capa"><img src="${expectedWebp}" alt="${altEsc}" width="1280" height="720" fetchpriority="high"/></div>`),
      `hero de capa WebP inválido em ${slug}`,
    );
    assert.ok(html.includes(`<meta property="og:image" content="${expectedOg}"/>`), `og:image inválido em ${slug}`);
    assert.ok(html.includes(`<meta property="og:image:secure_url" content="${expectedOg}"/>`), `og:image:secure_url inválido em ${slug}`);
    assert.ok(html.includes(`<meta property="og:image:width" content="1280"/>`), `og:image:width inválido em ${slug}`);
    assert.ok(html.includes(`<meta property="og:image:height" content="720"/>`), `og:image:height inválido em ${slug}`);
    assert.ok(html.includes(`<meta name="twitter:image" content="${expectedOg}"/>`), `twitter:image inválido em ${slug}`);
    assert.ok(
      listagem.includes(`<div class="art-media art-card-media"><img src="${expectedWebp}" alt="${altEsc}" width="1280" height="720"`),
      `card WebP na listagem inválido para ${slug}`,
    );
  }

  assert.equal(capasVistas.size, 70);
  assert.equal(altsVistos.size, 70);
  assert.equal(ogsVistos.size, 70);
});

test('sem "Conheça nosso aplicativo" nem links para /aplicativo/ nos HTMLs (preservando /aplicativo/ e rodapé Para técnicos)', () => {
  assert.ok(existeRotaLocal('/aplicativo/'), 'página /aplicativo/ deve continuar acessível por link direto');
  const htmls = [
    'index.html', '404.html', 'entrar/index.html', 'parceiros/index.html', 'parceiros/manual/index.html',
    'adegas/index.html', 'ar-condicionado/index.html', 'bebedouros/index.html', 'camara-fria/index.html',
    'climatizadores/index.html', 'geladeiras/index.html', 'lava-e-seca/index.html',
    'maquinas-de-lavar/index.html', 'micro-ondas/index.html', 'refrigeracao-comercial/index.html',
    'campinas/adegas/index.html', 'campinas/ar-condicionado/index.html', 'campinas/bebedouros/index.html',
    'campinas/camara-fria/index.html', 'campinas/climatizadores/index.html', 'campinas/geladeiras/index.html',
    'campinas/lava-e-seca/index.html', 'campinas/maquinas-de-lavar/index.html', 'campinas/micro-ondas/index.html',
    'campinas/refrigeracao-comercial/index.html',
    'artigos/index.html',
    ...readdirSync(join(RAIZ, 'artigos'), { withFileTypes: true })
      .filter(d => d.isDirectory())
      .map(d => `artigos/${d.name}/index.html`),
  ];
  assert.equal(htmls.length, 96);
  for (const rel of htmls) {
    const html = readFileSync(join(RAIZ, rel), 'utf8');
    assert.doesNotMatch(html, /conhe[cç]a\s+nosso\s+aplicativo/i, `"Conheça nosso aplicativo" ainda presente em ${rel}`);
    assert.doesNotMatch(html, /href="\/aplicativo\/"/i, `link para /aplicativo/ ainda presente em ${rel}`);
    assert.ok(
      html.includes('<b>Para técnicos</b><a href="/parceiros/">Seja parceiro</a><a href="/entrar/">Entrar</a></div>'),
      `coluna Para técnicos alterada indevidamente em ${rel}`,
    );
  }
  const gerador = readFileSync(join(RAIZ, 'tools/gerar-artigos.mjs'), 'utf8');
  assert.doesNotMatch(gerador, /conhe[cç]a\s+nosso\s+aplicativo/i, 'gerador ainda contém "Conheça nosso aplicativo"');
  assert.doesNotMatch(gerador, /href="\/aplicativo\/"/i, 'gerador ainda contém link para /aplicativo/');
});

test('SEO P0+P1: titles <= 60 únicos nos 54 artigos, licencas noindex, areaServed BR, desc refrigeração, width/height e guias contextuais', () => {
  // 1. P0: titles dos 54 artigos <= 60, únicos, H1 completo e suporte a title_seo
  assert.equal(tituloSeo('Título curto'), 'Título curto | Oficina de Clientes');
  assert.equal(tituloSeo('Qualquer título', 'Custom SEO | Oficina'), 'Custom SEO | Oficina');
  const artigos = carregarArtigos();
  const titlesVistos = new Set();
  const decodeHtml = s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
  for (const a of artigos) {
    const html = readFileSync(join(RAIZ, 'artigos', a.meta.slug, 'index.html'), 'utf8');
    const titleRaw = html.match(/<title>([^<]+)<\/title>/)?.[1];
    assert.ok(titleRaw, `sem <title> em ${a.meta.slug}`);
    const title = decodeHtml(titleRaw);
    assert.ok(title.length <= 60, `<title> > 60 chars (${title.length}) em ${a.meta.slug}: ${title}`);
    assert.ok(!titlesVistos.has(title), `<title> duplicado em ${a.meta.slug}: ${title}`);
    titlesVistos.add(title);
    if (a.meta.title_seo) {
      assert.equal(title, a.meta.title_seo.trim(), `title_seo não aplicado em ${a.meta.slug}`);
    }
    const h1Raw = html.match(/<h1>([^<]+)<\/h1>/)?.[1];
    assert.equal(decodeHtml(h1Raw || ''), a.meta.titulo, `H1 alterado indevidamente em ${a.meta.slug}`);
  }
  assert.equal(titlesVistos.size, 70);

  // 2. P1: licencas.html noindex,nofollow
  const licencas = readFileSync(join(RAIZ, 'aplicativo/assets/licencas.html'), 'utf8');
  assert.match(licencas, /<meta name="robots" content="noindex,nofollow">/i);

  // 3. P1: areaServed BR nos 10 schemas Service + bloco #guias
  const servicos = [
    ['geladeiras', 3], ['ar-condicionado', 3], ['maquinas-de-lavar', 3],
    ['lava-e-seca', 3], ['micro-ondas', 3], ['adegas', 1],
    ['bebedouros', 1], ['camara-fria', 1], ['climatizadores', 1],
    ['refrigeracao-comercial', 1],
  ];
  for (const [rota, qtdEsperada] of servicos) {
    const html = readFileSync(join(RAIZ, rota, 'index.html'), 'utf8');
    const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/i);
    assert.ok(ldMatch, `sem JSON-LD em ${rota}`);
    const ld = JSON.parse(ldMatch[1]);
    const svc = (ld['@graph'] || [ld]).find(n => n['@type'] === 'Service');
    assert.deepEqual(svc?.areaServed, { '@type': 'Country', name: 'BR' }, `areaServed inválido em ${rota}`);

    const guiasSec = html.match(/<section class="guides-section" id="guias"[\s\S]*?<\/section>/);
    assert.ok(guiasSec, `sem seção #guias em ${rota}`);
    assert.match(guiasSec[0], /<h2 id="guias-titulo">Guias e artigos<\/h2>/);
    const links = [...guiasSec[0].matchAll(/<a class="guide-card" href="(\/artigos\/[^"]+)"/g)].map(m => m[1]);
    assert.equal(links.length, qtdEsperada, `esperados ${qtdEsperada} guias em ${rota}, encontrados ${links.length}`);
    for (const href of links) {
      assert.ok(existeRotaLocal(href), `link quebrado ${href} em #guias de ${rota}`);
    }
  }

  // 4. P1: meta description refrigeracao-comercial <= 155
  const rc = readFileSync(join(RAIZ, 'refrigeracao-comercial/index.html'), 'utf8');
  const rcDescTag = rc.match(/<meta[^>]*name=["']description["'][^>]*>/i)?.[0] || '';
  const rcDesc = rcDescTag.match(/content=["']([^"']*)["']/i)?.[1] || '';
  assert.ok(rcDesc.length > 0 && rcDesc.length <= 155, `meta description de refrigeracao-comercial tem ${rcDesc.length} chars`);

  // 5. P1: width/height em todas as <img> institucionais (home, 10 serviços, /parceiros/)
  const inst = ['index.html', 'parceiros/index.html', ...servicos.map(([r]) => `${r}/index.html`)];
  for (const rel of inst) {
    const html = readFileSync(join(RAIZ, rel), 'utf8');
    for (const tag of html.match(/<img\b[^>]*>/gi) || []) {
      assert.match(tag, /\bwidth="\d+"/, `<img> sem width em ${rel}: ${tag.slice(0, 120)}`);
      assert.match(tag, /\bheight="\d+"/, `<img> sem height em ${rel}: ${tag.slice(0, 120)}`);
    }
  }
});

test('SEO/E-E-A-T: /sobre/, micro-bio nos 54 artigos, sameAs + WebSite + title <= 60 e alts na home/parceiros', () => {
  // 1. /sobre/index.html
  const sobre = readFileSync(join(RAIZ, 'sobre/index.html'), 'utf8');
  const sobreTitle = sobre.match(/<title>([^<]+)<\/title>/)?.[1] || '';
  assert.equal(sobreTitle, 'Sobre a Oficina de Clientes | Como funciona');
  assert.equal(sobreTitle.length, 43);
  assert.match(sobre, /<meta name="robots" content="index,follow"\/>/);
  assert.match(sobre, /<link rel="canonical" href="https:\/\/oficinadeclientes\.com\.br\/sobre\/"\/>/);
  assert.match(sobre, /5519995176568/);
  assert.match(sobre, /\(19\) 99517-6568/);
  assert.match(sobre, /atendimento@oficinadeclientes\.com\.br/);
  assert.doesNotMatch(sobre, /aircamp|melissa|portal ehlers|R\$/i);
  assert.doesNotMatch(sobre.replace(/<footer class="oc-footer">[\s\S]*?<\/footer>/, ''), /cnpj/i);
  assert.doesNotMatch(sobre, /conhe[cç]a\s+nosso\s+aplicativo/i);
  const sobreNav = sobre.match(/<nav[^>]*class="oc-links"[^>]*>[\s\S]*?<\/nav>/)?.[0] || '';
  assert.doesNotMatch(sobreNav, /Sou técnico|\/#?parceiros/i);
  const sobreLd = JSON.parse(sobre.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1] || '{}');
  const sobreGraph = sobreLd['@graph'] || [];
  const about = sobreGraph.find(n => n['@type'] === 'AboutPage');
  assert.ok(about, 'AboutPage ausente em /sobre/');
  assert.equal(about.about?.['@id'], 'https://oficinadeclientes.com.br/#organizacao');
  assert.ok(sobreGraph.some(n => n['@type'] === 'BreadcrumbList'), 'BreadcrumbList ausente em /sobre/');
  for (const m of sobre.matchAll(/\b(?:href|src)="(\/[^"]*)"/g)) {
    assert.ok(existeRotaLocal(m[1]), `link quebrado "${m[1]}" em sobre/index.html`);
  }
  for (const tag of sobre.match(/<img\b[^>]*>/gi) || []) {
    assert.match(tag, /\bwidth="\d+"/);
    assert.match(tag, /\bheight="\d+"/);
  }

  // 2. sitemap.xml com 71 URLs incluindo /sobre/ e 57 artigos
  const sm = readFileSync(join(RAIZ, 'sitemap.xml'), 'utf8');
  const locs = sm.match(/<loc>/g) || [];
  assert.equal(locs.length, 86, `esperadas 86 URLs no sitemap.xml, encontradas ${locs.length}`);
  assert.match(sm, /<loc>https:\/\/oficinadeclientes\.com\.br\/sobre\/<\/loc>/);
  assert.doesNotMatch(sm, /\/campinas\/(adegas|ar-condicionado|bebedouros|camara-fria|climatizadores|lava-e-seca|micro-ondas|refrigeracao-comercial)\//);

  // 3. Link Sobre no rodapé (Para clientes) nas 15 institucionais + 55 artigos + sobre
  const artigosPastas = readdirSync(join(RAIZ, 'artigos'), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name);
  const comRodapeSobre = [
    'index.html', '404.html', 'entrar/index.html', 'parceiros/index.html', 'parceiros/manual/index.html',
    'adegas/index.html', 'ar-condicionado/index.html', 'bebedouros/index.html', 'camara-fria/index.html',
    'climatizadores/index.html', 'geladeiras/index.html', 'lava-e-seca/index.html',
    'maquinas-de-lavar/index.html', 'micro-ondas/index.html', 'refrigeracao-comercial/index.html',
    'artigos/index.html', 'sobre/index.html',
    ...artigosPastas.map(s => `artigos/${s}/index.html`),
  ];
  for (const rel of comRodapeSobre) {
    const html = readFileSync(join(RAIZ, rel), 'utf8');
    const foot = html.match(/<b>Para clientes<\/b>[\s\S]*?<\/div>/)?.[0] || '';
    assert.match(foot, /<a href="\/sobre\/"[^>]*>Sobre<\/a>/, `sem link Sobre no rodapé de ${rel}`);
  }

  // 4. Micro-bio editorial nos 54 artigos
  for (const slug of artigosPastas) {
    const html = readFileSync(join(RAIZ, 'artigos', slug, 'index.html'), 'utf8');
    const bio = html.match(/<aside class="art-autor-bio"[\s\S]*?<\/aside>/)?.[0] || '';
    assert.ok(bio, `sem micro-bio .art-autor-bio em ${slug}`);
    assert.match(bio, /Sobre a Equipe Oficina de Clientes/);
    assert.match(bio, /<a href="\/sobre\/">Conheça a Oficina de Clientes<\/a>/);
    const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1] || '{}');
    const artNode = (ld['@graph'] || []).find(n => n['@type'] === 'Article');
    assert.equal(artNode?.author?.url, 'https://oficinadeclientes.com.br/sobre/');
  }

  // 5. Home: sameAs, WebSite, title <= 60 e alts enriquecidos
  const home = readFileSync(join(RAIZ, 'index.html'), 'utf8');
  const homeTitle = home.match(/<title>([^<]+)<\/title>/)?.[1] || '';
  assert.ok(homeTitle.length <= 60, `title da home > 60 chars (${homeTitle.length}): ${homeTitle}`);
  const homeLd = JSON.parse(home.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1] || '{}');
  const homeGraph = homeLd['@graph'] || [];
  const org = homeGraph.find(n => n['@type'] === 'Organization');
  assert.deepEqual(org?.sameAs, [
    'https://www.instagram.com/oficinadeclientes/',
    'https://www.facebook.com/profile.php?id=61597624505921',
  ]);
  const ws = homeGraph.find(n => n['@type'] === 'WebSite');
  assert.ok(ws, 'WebSite ausente em /index.html');
  assert.equal(ws.url, 'https://oficinadeclientes.com.br/');
  assert.equal(ws.publisher?.['@id'], 'https://oficinadeclientes.com.br/#organizacao');
  assert.doesNotMatch(home, /alt="(?:Geladeira|Geladeiras|Lava e seca|Micro-ondas|Bebedouros|Ar-condicionado|Câmaras frias|Máquinas de lavar|Adegas climatizadas|Refrigeração comercial|Climatizadores de ar)"/);

  // 6. Parceiros: alts enriquecidos
  const parc = readFileSync(join(RAIZ, 'parceiros/index.html'), 'utf8');
  assert.doesNotMatch(parc, /alt="(?:Geladeira|Técnico parceiro)"/);
});
