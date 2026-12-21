import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(fileURLToPath(new URL('.', import.meta.url)), '..');

function lerGraph(rel) {
  const html = readFileSync(join(RAIZ, rel), 'utf8');
  const m = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(m, `JSON-LD ausente em ${rel}`);
  const data = JSON.parse(m[1]);
  assert.ok(Array.isArray(data['@graph']), `@graph ausente em ${rel}`);
  return data['@graph'];
}

test('Home possui contactPoint oficial dentro de Organization', () => {
  const graph = lerGraph('index.html');
  const org = graph.find(n => n['@type'] === 'Organization' && n['@id'] === 'https://oficinadeclientes.com.br/#organizacao');
  assert.ok(org, 'Organization ausente na Home');
  assert.deepEqual(org.contactPoint, {
    '@type': 'ContactPoint',
    telephone: '+55-19-99517-6568',
    contactType: 'customer service',
    areaServed: 'BR',
    availableLanguage: ['Portuguese'],
  });
});

test('10 páginas de equipamento possuem BreadcrumbList válido no @graph', () => {
  const equipamentos = [
    ['geladeiras', 'Geladeiras'],
    ['maquinas-de-lavar', 'Máquinas de lavar'],
    ['micro-ondas', 'Micro-ondas'],
    ['lava-e-seca', 'Lava e seca'],
    ['refrigeracao-comercial', 'Refrigeração comercial'],
    ['camara-fria', 'Câmara fria'],
    ['adegas', 'Adegas climatizadas'],
    ['bebedouros', 'Bebedouros'],
    ['ar-condicionado', 'Ar-condicionado'],
    ['climatizadores', 'Climatizadores'],
  ];

  for (const [slug, nome] of equipamentos) {
    const graph = lerGraph(`${slug}/index.html`);
    const bc = graph.find(n => n['@type'] === 'BreadcrumbList');
    assert.ok(bc, `BreadcrumbList ausente em ${slug}/index.html`);
    assert.deepEqual(bc.itemListElement, [
      { '@type': 'ListItem', position: 1, name: 'Início', item: 'https://oficinadeclientes.com.br/' },
      { '@type': 'ListItem', position: 2, name: nome, item: `https://oficinadeclientes.com.br/${slug}/` },
    ]);
  }
});

test('/parceiros/ possui Organization, WebPage, BreadcrumbList e FAQPage no @graph', () => {
  const graph = lerGraph('parceiros/index.html');
  const org = graph.find(n => n['@type'] === 'Organization');
  const wp = graph.find(n => n['@type'] === 'WebPage');
  const bc = graph.find(n => n['@type'] === 'BreadcrumbList');
  const faq = graph.find(n => n['@type'] === 'FAQPage');

  assert.ok(org && org['@id'] === 'https://oficinadeclientes.com.br/#organizacao' && org.taxID === '57.046.978/0001-01');
  assert.ok(wp && wp.isPartOf?.['@id'] === 'https://oficinadeclientes.com.br/#site' && wp.publisher?.['@id'] === 'https://oficinadeclientes.com.br/#organizacao');
  assert.ok(bc && bc.itemListElement?.length === 2 && bc.itemListElement[1].name === 'Seja técnico parceiro');
  assert.ok(faq && Array.isArray(faq.mainEntity) && faq.mainEntity.length >= 9);
});

test('bebedouros possui preload da imagem hero e nenhum HTML público usa defer="True"', () => {
  const beb = readFileSync(join(RAIZ, 'bebedouros/index.html'), 'utf8');
  assert.ok(
    beb.includes('<link rel="preload" as="image" href="../assets/bebedouros.webp" fetchpriority="high">'),
    'preload ausente em bebedouros/index.html',
  );

  const andar = (d) => {
    for (const n of readdirSync(d)) {
      if (n === '.git' || n === 'node_modules' || (d === RAIZ && (n === 'tools' || n === 'docs'))) continue;
      const p = join(d, n);
      if (statSync(p).isDirectory()) andar(p);
      else if (n.endsWith('.html')) {
        const html = readFileSync(p, 'utf8');
        assert.ok(!html.includes('defer="True"'), `defer="True" encontrado em ${relative(RAIZ, p)}`);
      }
    }
  };
  andar(RAIZ);
});

test('llms.txt na raiz contém dados oficiais, 10 serviços, 2 LPs de Campinas liberadas e nenhuma menção a AirCamp', () => {
  const llms = readFileSync(join(RAIZ, 'llms.txt'), 'utf8');
  assert.ok(llms.includes('(19) 99517-6568'));
  assert.ok(llms.includes('57.046.978/0001-01'));
  assert.ok(llms.includes('https://oficinadeclientes.com.br/sobre/'));
  assert.ok(llms.includes('https://oficinadeclientes.com.br/parceiros/'));
  assert.ok(llms.includes('https://oficinadeclientes.com.br/artigos/'));
  assert.ok(llms.includes('https://oficinadeclientes.com.br/sitemap.xml'));
  assert.ok(llms.includes('https://oficinadeclientes.com.br/campinas/geladeiras/'));
  assert.ok(llms.includes('https://oficinadeclientes.com.br/campinas/maquinas-de-lavar/'));
  assert.doesNotMatch(llms, /\/campinas\/(adegas|ar-condicionado|bebedouros|camara-fria|climatizadores|lava-e-seca|micro-ondas|refrigeracao-comercial)\//i);
  assert.doesNotMatch(llms, /aircamp|melissa|portal ehlers/i);
  assert.ok(llms.includes('70 guias práticos'));
});

test('Pacote A on-page: 5ª FAQ em geladeiras, title/H1 em refrigeracao-comercial, linkagem cruzada e FAQ do motor', () => {
  const gel = readFileSync(join(RAIZ, 'geladeiras/index.html'), 'utf8');
  assert.ok(gel.includes('Atendem geladeiras Frost Free, Duplex, Inverse e Side by Side?'));
  const gelFaq = lerGraph('geladeiras/index.html').find(n => n['@type'] === 'FAQPage');
  assert.equal(gelFaq.mainEntity.length, 5);

  const rc = readFileSync(join(RAIZ, 'refrigeracao-comercial/index.html'), 'utf8');
  assert.ok(rc.includes('<title>Manutenção e conserto em refrigeração comercial | Oficina de Clientes</title>'));
  assert.ok(rc.includes('<h1>Manutenção e conserto em <em>refrigeração comercial</em></h1>'));
  const rcSvc = lerGraph('refrigeracao-comercial/index.html').find(n => n['@type'] === 'Service');
  assert.equal(rcSvc.name, 'Manutenção e conserto em refrigeração comercial');

  const equipamentos = [
    'geladeiras', 'maquinas-de-lavar', 'lava-e-seca', 'micro-ondas', 'ar-condicionado',
    'climatizadores', 'refrigeracao-comercial', 'camara-fria', 'adegas', 'bebedouros',
  ];
  for (const eq of equipamentos) {
    const html = readFileSync(join(RAIZ, `${eq}/index.html`), 'utf8');
    const sec = html.match(/<section class="related-services" id="outros-servicos"[\s\S]*?<\/section>/);
    assert.ok(sec, `sem bloco #outros-servicos em ${eq}`);
    const links = sec[0].match(/class="related-services-link"/g) || [];
    assert.equal(links.length, 4, `esperados 4 links cruzados em ${eq}`);
    assert.ok(sec[0].includes('href="/parceiros/"'), `sem ponte discreta para /parceiros/ em ${eq}`);
  }

  const motor = readFileSync(join(RAIZ, 'artigos/motor-de-geladeira-queimado-tem-conserto/index.html'), 'utf8');
  assert.ok(motor.includes('Quanto custa trocar o motor da geladeira?'));
});

test('Frente A UX mobile: Home sem ícones Unicode improvisados e formulário em grade 2 colunas', () => {
  const home = readFileSync(join(RAIZ, 'index.html'), 'utf8');
  for (const ch of ['♧', '◷', '☆', '♙', '☎', '▣', '↯']) {
    assert.ok(!home.includes(`<i>${ch}</i>`), `ícone Unicode improvisado "${ch}" ainda presente na Home`);
  }
  const svgsHeroEDiferenciais = home.match(/<i><svg [^>]*viewBox="0 0 24 24"/g) || [];
  assert.equal(svgsHeroEDiferenciais.length, 10, `esperados 10 SVGs limpos na Home, encontrados ${svgsHeroEDiferenciais.length}`);

  const css = readFileSync(join(RAIZ, 'assets/formulario.css'), 'utf8');
  assert.match(css, /\.ocf-carrossel\.ocf-equipamentos\s*\{[\s\S]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /min-height:\s*52px/);
  assert.match(css, /\.ocf-instrucao\s*\{\s*display:\s*none;\s*\}/);
});
