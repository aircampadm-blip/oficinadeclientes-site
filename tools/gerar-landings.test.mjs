// Testes do gerador de landing pages por cidade (dados fictícios). Rodar: node --test tools/gerar-landings.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { gerar, preencher, linkWhatsApp } from './gerar-landings.mjs';

const FIX = new URL('./fixtures/landings/', import.meta.url);
const MODELOS = new URL('modelos/', FIX).pathname.replace(/^\/(\w:)/, '$1');
const cidade = () => JSON.parse(readFileSync(new URL('cidades/cidade-ficticia.json', FIX), 'utf8'));
const pasta = () => mkdtempSync(join(tmpdir(), 'lp-'));

test('gera /<cidade>/<equipamento>/ e a variante, com as travas', () => {
  const p = pasta();
  const f = gerar([cidade()], MODELOS, p);
  assert.deepEqual(f, ['cidade-ficticia/geladeiras/index.html', 'cidade-ficticia/geladeiras/b/index.html']);
  const html = readFileSync(join(p, f[0]), 'utf8');
  assert.match(html, /<h1>Conserto de Geladeira em Cidade Fictícia<\/h1>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/oficinadeclientes\.com\.br\/cidade-ficticia\/geladeiras\/">/);
  assert.match(html, /<li>Bairro Um<\/li><li>Bairro Dois<\/li>/);
  assert.match(html, /data-defeito="Não gela" href="https:\/\/wa\.me\/5519996665328\?text=[^"]*Problema%3A%20N%C3%A3o%20gela\./);
  assert.match(readFileSync(join(p, f[1]), 'utf8'), /Chamada da variante B/);
});

test('mensagem do WhatsApp igual à das páginas de serviço', () => {
  assert.equal(decodeURIComponent(linkWhatsApp('maquinas-de-lavar').split('text=')[1]), 'Olá! Preciso de atendimento: Assistência técnica de máquinas de lavar.');
});

test('texto dos dados é escapado', () => {
  assert.equal(preencher('<p>{{x}}</p>', { x: '<b>"oi"</b>' }), '<p>&lt;b&gt;&quot;oi&quot;&lt;/b&gt;</p>');
});

test('campo que falta, equipamento fora da lista ou trava perdida: não grava nada', () => {
  const p = pasta();
  assert.throws(() => preencher('{{nao_existe}}', {}), /sem valor/);
  const c1 = cidade(); c1.paginas[0].equipamento = 'geladeira';
  assert.throws(() => gerar([c1], MODELOS, p), /fora da lista/);
  const c2 = cidade(); c2.paginas[1].defeitos = [];
  assert.throws(() => gerar([c2], MODELOS, p), /data-defeito/);
  const c3 = cidade(); c3.paginas[1].variante = undefined;
  assert.throws(() => gerar([c3], MODELOS, p), /caminho repetido/);
  assert.equal(existsSync(join(p, 'cidade-ficticia')), false);
});

test('travas da página pronta', async () => {
  const { conferir } = await import('./gerar-landings.mjs');
  const url = 'https://oficinadeclientes.com.br/x/geladeiras/';
  const ok = `<meta name="robots" content="noindex,follow"><link rel="canonical" href="${url}">GTM-TJB9ZRHP
<a href="https://wa.me/5519996665328?text=a" data-defeito="Não gela">x</a><script defer src="/assets/oc-tracking.js"></script>`;
  assert.doesNotThrow(() => conferir(ok, url, 't'));
  assert.throws(() => conferir(ok.replace('noindex', 'index'), url, 't'), /noindex/);
  assert.throws(() => conferir(ok.replace('GTM-TJB9ZRHP', ''), url, 't'), /GTM/);
  assert.throws(() => conferir(ok.replace('5519996665328', '5511999999999'), url, 't'), /número/);
  assert.throws(() => conferir(ok.replace(' data-defeito="Não gela"', ''), url, 't'), /data-defeito/);
  assert.throws(() => conferir(ok, url + 'b/', 't'), /canonical/);
});
