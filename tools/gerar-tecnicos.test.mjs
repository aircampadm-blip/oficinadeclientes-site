// Testes do gerador de /tecnicos/ (dados fictícios). Rodar: node --test tools/gerar-tecnicos.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { gerar, validar, destaque, linkPedido } from './gerar-tecnicos.mjs';

const base = () => JSON.parse(readFileSync(new URL('./fixtures/tecnicos-ficticio.json', import.meta.url), 'utf8'));
const pasta = () => mkdtempSync(join(tmpdir(), 'tec-'));
const ler = (p, f) => readFileSync(join(p, f), 'utf8');

test('gera lista, perfis e sitemap', () => {
  const p = pasta();
  const f = gerar(base(), p);
  assert.ok(f.includes('tecnicos/campinas/index.html'));
  assert.ok(f.includes('tecnicos/campinas/marcos-4821/index.html'));
  const lista = ler(p, 'tecnicos/campinas/index.html');
  assert.match(lista, /GTM-TJB9ZRHP/);
  assert.match(lista, /oc-tracking\.js/);
  assert.match(lista, /content="index,follow"/);
});

test('perfil com menos de 3 avaliações fica noindex e fora do sitemap', () => {
  const p = pasta();
  gerar(base(), p);
  assert.match(ler(p, 'tecnicos/campinas/renata-7702/index.html'), /content="noindex,follow"/);
  assert.match(ler(p, 'tecnicos/campinas/marcos-4821/index.html'), /content="index,follow"/);
  const sm = ler(p, 'sitemap.xml');
  assert.match(sm, /tecnicos\/campinas\/marcos-4821\//);
  assert.doesNotMatch(sm, /renata-7702/);
  assert.match(sm, /oficinadeclientes\.com\.br\/geladeiras\//, 'mantém as URLs fixas');
});

test('lista sem ninguém indexável fica noindex e fora do sitemap', () => {
  const d = base(); d.tecnicos = d.tecnicos.filter(t => t.avaliacoes < 3);
  const p = pasta(); gerar(d, p);
  assert.match(ler(p, 'tecnicos/campinas/index.html'), /content="noindex,follow"/);
  assert.doesNotMatch(ler(p, 'sitemap.xml'), /\/tecnicos\//);
});

test('campo fora da lista branca derruba a geração e nada é gravado', () => {
  for (const proibido of ['telefone', 'whatsapp', 'sobrenome', 'empresa', 'endereco', 'logo']) {
    const d = base(); d.tecnicos[0][proibido] = 'x';
    const p = pasta();
    assert.throws(() => gerar(d, p), /campo não permitido/);
    assert.equal(existsSync(join(p, 'tecnicos')), false);
  }
  const d = base(); d.tecnicos[0].opinioes[0].telefone = '19999999999';
  assert.throws(() => validar(d), /campo não permitido/);
});

test('nome com sobrenome longo ou foto fora do portal são rejeitados', () => {
  const d = base(); d.tecnicos[0].primeiroNome = 'Marcos da Silva Souza';
  assert.throws(() => validar(d), /primeiro nome/);
  const d2 = base(); d2.tecnicos[0].fotoUrl = 'https://exemplo.com/f.jpg';
  assert.throws(() => validar(d2), /fora do portal/);
});

test('lista vazia aborta, a não ser com permitirVazio', () => {
  const d = base(); d.tecnicos = [];
  assert.throws(() => gerar(d, pasta()), /lista vazia/);
  const p = pasta(); gerar(d, p, { permitirVazio: true });
  assert.match(ler(p, 'tecnicos/campinas/index.html'), /Em breve/);
});

test('texto de cliente é escapado (sem XSS)', () => {
  const d = base(); d.tecnicos[0].opinioes[0].texto = '<script>alert(1)</script> "ok"';
  const p = pasta(); gerar(d, p);
  const html = ler(p, 'tecnicos/campinas/marcos-4821/index.html');
  assert.doesNotMatch(html, /<script>alert/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt; &quot;ok&quot;/);
});

test('mais bem avaliado: maior nota entre quem tem 3+ avaliações', () => {
  assert.equal(destaque(base().tecnicos), 'marcos-4821'); // Renata tem 5,0 mas só 2 avaliações
});

test('botão de pedido direto: wa.me com código, data-defeito e nada de dado do técnico', () => {
  const d = base();
  assert.equal(decodeURIComponent(linkPedido(d.tecnicos[0]).split('text=')[1]),
    'Olá! Vi o perfil do técnico Marcos (código 4821) no site e quero ser atendido por ele.');
  const p = pasta(); gerar(d, p);
  const html = ler(p, 'tecnicos/campinas/marcos-4821/index.html');
  assert.match(html, /class="pedir" data-defeito="pedido-direto" href="https:\/\/wa\.me\/5519996665328\?text=/);
});
