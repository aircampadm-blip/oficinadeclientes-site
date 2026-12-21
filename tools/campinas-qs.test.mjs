// Testes do Plano Unificado (Lote 1 + Lote 2) nas LPs de Campinas (geladeiras e máquinas de lavar).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const ler = (rel) => readFileSync(join(RAIZ, rel), 'utf8');

const LPS = [
  {
    arquivo: 'campinas/geladeiras/index.html',
    termos: [/frost free/i, /duplex/i, /inverter/i, /side by side/i],
    preload: /<link rel="preload" as="image" href="\/assets\/geladeira\.webp"[^>]*fetchpriority="high">/,
  },
  {
    arquivo: 'campinas/maquinas-de-lavar/index.html',
    termos: [/lavadoras?/i, /abertura superior/i, /lava e seca/i],
    preload: /<link rel="preload" as="image" href="\/assets\/hero9\/maquinas-de-lavar\.webp"[^>]*fetchpriority="high">/,
  },
];

test('chrome-v8.css não possui lixo de sintaxe $1/$2', () => {
  const css = ler('chrome-v8.css');
  assert.doesNotMatch(css, /^\$1$/m);
  assert.doesNotMatch(css, /^\$2$/m);
});

test('LPs de Campinas (geladeiras e máquinas de lavar) cumprem Lote 1 + Lote 2 de performance, SEO e UX mobile', () => {
  for (const lp of LPS) {
    const html = ler(lp.arquivo);

    // Performance mobile + SEO local: index,follow nas 2 LPs liberadas, preload, media desktop no CSS, GTM após meta/CSS, width/height
    assert.match(html, /<meta name="robots" content="index,follow">/, lp.arquivo);
    assert.match(html, lp.preload, lp.arquivo);
    assert.match(html, /href="\/assets\/campinas-computador-v2\.css" media="\(min-width:900px\)"/, lp.arquivo);
    assert.ok(html.indexOf('<meta charset="utf-8">') < html.indexOf('GTM-TJB9ZRHP'), `${lp.arquivo}: GTM deve vir depois de charset`);
    assert.ok(html.indexOf('campinas-computador-v2.css') < html.indexOf('GTM-TJB9ZRHP'), `${lp.arquivo}: GTM deve vir depois do CSS`);
    assert.equal((html.match(/src="\/assets\/logo\.webp" width="192" height="192"/g) || []).length, 2, `${lp.arquivo}: logo sem width/height no header e footer`);
    assert.match(html, /class="fridge"[^>]*width="\d+" height="\d+"/, `${lp.arquivo}: imagem do Hero sem width/height`);

    // Schema JSON-LD Service (Campinas) + FAQPage
    const m = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert.ok(m, `${lp.arquivo}: JSON-LD ausente`);
    const graph = JSON.parse(m[1])['@graph'];
    const svc = graph.find((n) => n['@type'] === 'Service');
    const bc = graph.find((n) => n['@type'] === 'BreadcrumbList');
    const faq = graph.find((n) => n['@type'] === 'FAQPage');
    assert.ok(svc && svc.areaServed?.name === 'Campinas' && svc.areaServed?.containedInPlace?.name === 'São Paulo' && svc.provider?.taxID === '57.046.978/0001-01', `${lp.arquivo}: Service inválido`);
    assert.ok(bc && Array.isArray(bc.itemListElement) && bc.itemListElement.length === 3, `${lp.arquivo}: BreadcrumbList inválido`);
    assert.ok(faq && Array.isArray(faq.mainEntity) && faq.mainEntity.length >= 5, `${lp.arquivo}: FAQPage inválido`);
    assert.match(html, /id="guias"/, `${lp.arquivo}: bloco #guias ausente`);

    // Transparência, multimarcas mobile com 6 logos (incluindo Midea, sem "e outras"), sem Verificar meu CEP
    assert.match(html, /class="campinas-qs"/, lp.arquivo);
    assert.match(html, /campinas-selo-google/, lp.arquivo);
    assert.doesNotMatch(html, /hero-wa-link|Ou chame direto pelo WhatsApp/, lp.arquivo);
    assert.match(html, /Atendimento rápido em domicílio/, lp.arquivo);
    assert.doesNotMatch(html, /Orçamento na sua casa/, lp.arquivo);
    assert.doesNotMatch(html, /campinas-v2-computador tag t[1-4]/, `${lp.arquivo}: cards flutuantes do hero devem ficar visíveis no mobile`);
    assert.equal((html.match(/class="tag t[1-4]"/g) || []).length, 4, `${lp.arquivo}: esperados 4 cards flutuantes (.tag t1..t4) no hero`);
    assert.match(html, /campinas-marcas-mobile/, lp.arquivo);
    assert.match(html, /campinas-marcas-logos/, lp.arquivo);
    assert.match(html, /\/assets\/marcas\/campinas-v2-midea\.svg/, lp.arquivo);
    assert.doesNotMatch(html, /campinas-marca-outras/, lp.arquivo);
    const secMarcas = html.match(/<section[^>]*campinas-marcas-mobile[^>]*>([\s\S]*?)<\/section>/)?.[1] || '';
    assert.doesNotMatch(secMarcas, /<p\b/i, `${lp.arquivo}: quadro de marcas mobile não deve conter parágrafo de texto abaixo das logos`);
    const blocoMob = html.match(/<div class="campinas-marcas-logos">([\s\S]*?)<\/div>/)?.[1] || '';
    assert.doesNotMatch(blocoMob, /e outras/i, `${lp.arquivo}: bloco de marcas não deve conter "e outras"`);
    const qtdLogos = (blocoMob.match(/class="campinas-marca-card"/g) || []).length;
    assert.equal(qtdLogos, 6, `${lp.arquivo}: esperados exatamente 6 cards de marcas no mobile, encontrados ${qtdLogos}`);
    const secFaq = html.match(/<section[^>]*id="duvidas"[^>]*>([\s\S]*?)<\/section>/)?.[1] || '';
    assert.doesNotMatch(secFaq, /wa\.me\/|Ficou com alguma dúvida\?/i, `${lp.arquivo}: FAQ não deve conter link de WhatsApp`);
    assert.doesNotMatch(html, /Verificar meu CEP|href="#cep"/, lp.arquivo);
    assert.doesNotMatch(html, /issues-grid|class="issue-card"/, lp.arquivo);
    assert.doesNotMatch(html, /campinas-wa-escape|Prefere resolver direto\?/, lp.arquivo);
    assert.match(html, /FALE COM A CLARA/, lp.arquivo);
    assert.match(html, /Qual problema .+ apresenta\?/, lp.arquivo);
    for (const termo of lp.termos) assert.match(html, termo, `${lp.arquivo}: termo ${termo} ausente`);

    // Compliance: sem visita grátis ou preço fixo
    assert.doesNotMatch(html, /visita gr[áa]tis|pre[çc]o fixo/i, lp.arquivo);
  }

  // Específico de máquinas de lavar: sem sizes órfão no <img> e aviso de transparência das avaliações visível no mobile
  const maq = ler('campinas/maquinas-de-lavar/index.html');
  assert.doesNotMatch(maq, /<img[^>]*class="fridge"[^>]*sizes=/);
  assert.match(maq, /<p class="campinas-v2-celular">Avaliações reais, publicadas no Google[^<]*As avaliações não são específicas desta categoria\.<\/p>/);

  // CSS mobile de Campinas oculta desktop quando campinas-computador-v2.css não carrega e reordena #avaliacoes
  const css = ler('assets/campinas.css');
  assert.match(css, /\.campinas-v2-computador\{display:none!important\}/);
  assert.match(css, /main\.campinas-qs>#avaliacoes\{order:7\}/);
  assert.match(css, /\.campinas-qs \.hero \.scene\{height:230px!important/);
  assert.match(css, /\.hero \.scene \.tag\{z-index:3;/);
  assert.match(css, /\.hero h1 em\{display:inline!important;font-size:1em!important\}/);
  assert.match(css, /\.hero h1 \.hero-cidade\{display:inline!important\}/);
});

test('todas as 10 LPs de Campinas estão 100% padronizadas com /campinas/geladeiras/', () => {
  const pastas = readdirSync(join(RAIZ, 'campinas')).sort();
  assert.equal(pastas.length, 10);
  for (const d of pastas) {
    const rel = `campinas/${d}/index.html`;
    const html = ler(rel);
    const indexavel = d === 'geladeiras' || d === 'maquinas-de-lavar';
    assert.match(html, indexavel ? /<meta name="robots" content="index,follow">/ : /<meta name="robots" content="noindex,follow">/, rel);
    assert.match(html, /href="\/assets\/campinas-computador-v2\.css" media="\(min-width:900px\)"/, rel);
    assert.match(html, /<main id="inicio" class="campinas-qs">/, rel);
    assert.match(html, /campinas-selo-google/, rel);
    assert.match(html, /<ul class="campinas-v2-celular hero-checks"><li>Atendimento rápido em domicílio<\/li><\/ul>/, rel);
    assert.doesNotMatch(html, /hero-wa-link|Ou chame direto pelo WhatsApp|Orçamento na sua casa/, rel);
    assert.doesNotMatch(html, /campinas-v2-computador tag t[1-4]/, rel);
    assert.equal((html.match(/class="tag t[1-4]"/g) || []).length, 4, `${rel}: esperados 4 cards flutuantes`);
    const secMarcas = html.match(/<section[^>]*campinas-marcas-mobile[^>]*>([\s\S]*?)<\/section>/)?.[1] || '';
    assert.doesNotMatch(secMarcas, /<p\b|e outras|campinas-marca-outras/i, `${rel}: marcas mobile deve ter só título + 6 logos`);
    assert.equal((secMarcas.match(/class="campinas-marca-card"/g) || []).length, 6, `${rel}: esperados 6 cards de marcas`);
    assert.doesNotMatch(html, /issues-grid|class="issue-card"|campinas-wa-escape|Prefere resolver direto\?|Verificar meu CEP|href="#cep"/, rel);
    assert.doesNotMatch(html, /occ-chips-defeito|data-campo="defeitos"/, rel);
    assert.match(html, /Conte para a Clara o que está acontecendo com o equipamento/, rel);
    const secFaq = html.match(/<section[^>]*id="duvidas"[^>]*>([\s\S]*?)<\/section>/)?.[1] || '';
    assert.doesNotMatch(secFaq, /wa\.me\/|Ficou com alguma dúvida\?/i, `${rel}: FAQ sem WhatsApp`);
  }
});
