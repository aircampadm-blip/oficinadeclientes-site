// Testes do gerador do blog (rodam na CI, sem rede).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lerArtigo, conferirTexto, conferirBotao, cartoesDaPagina, markdown, selecionar, gerar, DECISOES } from './gerar-blog.mjs';

const cab = (extra = '') => `---\ntitulo: "Título"\ndescricao: "Resumo"\nurl_sugerida: /blog/teste/\ncta_pagina: /geladeiras/\ncta_defeito: "Não gela"\ncta_whatsapp: "Olá! Preciso de atendimento: Assistência técnica de geladeiras. Problema: Não gela."\ndata: PENDENTE\n${extra}---\n`;

test('recusa preço, cidade e prazo no texto', () => {
  for (const t of ['custa R$ 50', 'atendemos em Campinas', 'resolvemos no mesmo dia']) {
    assert.throws(() => conferirTexto(lerArtigo(cab() + t, 'x.md')), /recusado/);
  }
  conferirTexto(lerArtigo(cab() + 'A visita só é cobrada se você não aprovar o orçamento.', 'ok.md'));
});

test('o botão tem de bater com o cartão da página', () => {
  const html = readFileSync(new URL('../../geladeiras/index.html', import.meta.url), 'utf8');
  const cartoes = cartoesDaPagina(html);
  conferirBotao(lerArtigo(cab() + 'texto', 'ok.md'), cartoes);
  const outro = lerArtigo(cab().replace('"Não gela"', '"Defeito inventado"'), 'x.md');
  assert.throws(() => conferirBotao(outro, cartoes), /não tem o cartão/);
});

test('markdown escapa HTML e põe o quadro do WhatsApp no meio e no fim', () => {
  const corpo = '<b>x</b>\n\n## A\nt\n\n## B\nt\n\n## C\nt\n\n## D\nt\n\n**[Falar no WhatsApp: teste]**\n';
  const h = markdown(corpo, p => `[cta-${p}]`);
  assert.match(h, /&lt;b&gt;x&lt;\/b&gt;/);
  assert.ok(h.includes('[cta-meio]') && h.includes('[cta-fim]'));
});

test('data futura fica guardada; PENDENTE só na prévia', () => {
  const a = [{ data: '2026-01-06', arquivo: 'a' }, { data: '2099-01-01', arquivo: 'b' }, { data: 'PENDENTE', arquivo: 'c' }];
  assert.deepEqual(selecionar(a, { hoje: '2026-12-06', previa: false }).map(x => x.arquivo), ['a']);
  assert.equal(selecionar(a, { hoje: '2026-12-06', previa: true }).length, 2);
});

test('com decisões pendentes: noindex e recusa gravar na raiz', () => {
  assert.ok(Object.values(DECISOES).includes('PENDENTE'));
  assert.throws(() => gerar(fileURLToPath(new URL('../..', import.meta.url))), /pendentes/);
  const saida = mkdtempSync(join(tmpdir(), 'blog-'));
  const feitos = gerar(saida, { previa: true });
  assert.equal(feitos.length, 13);
  const art = readFileSync(join(saida, 'blog/geladeira-nao-gela/index.html'), 'utf8');
  assert.match(art, /noindex/);
  assert.match(art, /"@type":"BlogPosting"/);
  assert.match(art, /data-defeito="Não gela"/);
  assert.ok(existsSync(join(saida, 'blog/index.html')));
});
