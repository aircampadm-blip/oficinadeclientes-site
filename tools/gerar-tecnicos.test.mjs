// Testes do gerador de /tecnicos/ (dados fictícios). Rodar: node --test tools/gerar-tecnicos.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { gerar, validar, destaque, linkPedido, PAGINAS_RODAPE, comLinkTecnicos } from './gerar-tecnicos.mjs';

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
  for (const proibido of ['telefone', 'whatsapp', 'sobrenome', 'empresa', 'nomeCadastro', 'display_name', 'endereco', 'logo']) {
    const d = base(); d.tecnicos[0][proibido] = 'x';
    const p = pasta();
    assert.throws(() => gerar(d, p), /campo não permitido/);
    assert.equal(existsSync(join(p, 'tecnicos')), false);
  }
  const d = base(); d.tecnicos[0].opinioes[0].telefone = '19999999999';
  assert.throws(() => validar(d), /campo não permitido/);
});

test('técnico com nome longo ou foto fora do portal sai da geração, com aviso', () => {
  for (const [campo, valor, erro] of [['primeiroNome', 'Marcos da Silva Souza', /primeiro nome/], ['fotoUrl', 'https://exemplo.com/f.jpg', /fora do portal/]]) {
    const d = base(); d.tecnicos[0][campo] = valor; const avisos = [];
    validar(d, avisos);
    assert.equal(d.tecnicos.some(t => t.slug === 'marcos-4821'), false);
    assert.equal(d.tecnicos.length, 2);
    assert.match(avisos[0], erro);
  }
});

test('todos os técnicos rejeitados derruba a geração (não troca perfis por "em breve")', () => {
  const d = base(); d.tecnicos.forEach(t => { t.servicos = []; });
  const p = pasta();
  assert.throws(() => gerar(d, p, { permitirVazio: true }), /todos os técnicos foram rejeitados/);
  assert.equal(existsSync(join(p, 'tecnicos')), false);
});

// Formato do endpoint real (PR #111 do portal) com os dados de hoje.
test('contrato real: zero técnicos, cidade.nome null — gera "em breve" sem quebrar rodapé nem sitemap', () => {
  const d = { geradoEm: '2026-12-03T07:00:00.000Z', cidade: { slug: 'campinas', nome: null }, tecnicos: [] };
  const p = pasta(); gerar(d, p, { permitirVazio: true });
  const lista = ler(p, 'tecnicos/campinas/index.html');
  assert.match(lista, /Técnicos avaliados em Campinas/);
  assert.match(lista, /Em breve/);
  assert.match(lista, /content="noindex,follow"/);
  assert.match(lista, /<footer class="oc-footer">/);
  assert.match(lista, /GTM-TJB9ZRHP/);
  const sm = ler(p, 'sitemap.xml');
  assert.ok(!sm.includes('/tecnicos/'));
  assert.ok(sm.includes('oficinadeclientes.com.br/geladeiras/'));
  // Lista vazia: link "Técnicos avaliados" escondido e páginas fixas não são tocadas.
  assert.ok(!lista.includes('Técnicos avaliados</a>'));
  for (const pg of PAGINAS_RODAPE) assert.equal(existsSync(join(p, pg)), false, pg);
});

test('com ao menos 1 técnico, o link entra no rodapé das 13 páginas e da lista, uma vez só', () => {
  const p = pasta(); const f = gerar(base(), p);
  const link = '<a href="/tecnicos/campinas/">Técnicos avaliados</a>';
  assert.equal(PAGINAS_RODAPE.length, 13);
  for (const pg of [...PAGINAS_RODAPE, 'tecnicos/campinas/index.html']) {
    assert.ok(f.includes(pg), pg);
    assert.equal(ler(p, pg).split(link).length, 2, pg);
  }
  const original = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.equal(ler(p, 'index.html'), original.replace('Dúvidas frequentes</a>', 'Dúvidas frequentes</a>' + link), 'só acrescenta o link');
  assert.equal(comLinkTecnicos(ler(p, 'index.html'), 'campinas').split(link).length, 2, 'não duplica');
});

test('contrato real: nota null sem avaliação e opinião com nulos', () => {
  const d = base();
  Object.assign(d.tecnicos[2], { nota: null, avaliacoes: 0, opinioes: [] });
  d.tecnicos[0].opinioes = [{ nome: null, estrelas: 4, texto: null, mes: '2026-12', servico: null }, { nome: 'J.', estrelas: 5, texto: 'Ótimo.', mes: '2026-12', servico: 'geladeiras' }];
  const p = pasta(); gerar(d, p);
  const renata = ler(p, 'tecnicos/campinas/renata-7702/index.html');
  assert.match(renata, /Novo na Oficina/);
  assert.match(renata, /Ainda sem avaliações publicadas/);
  assert.doesNotMatch(renata, /NaN|null|undefined/);
  const marcos = ler(p, 'tecnicos/campinas/marcos-4821/index.html');
  assert.ok(marcos.includes('<b>Cliente</b>'));
  assert.ok(!marcos.includes('<b>J.</b>'));
  assert.doesNotMatch(marcos, /null|undefined/);
  assert.doesNotMatch(ler(p, 'tecnicos/campinas/index.html'), /NaN|null|undefined/);
  const n = { ...base().tecnicos[0], nota: null }; // nota null com avaliações é incoerente
  const av = []; validar({ ...base(), tecnicos: [n] }, av);
  assert.ok(av[0].includes('.nota'));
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
    'Olá! Vi o perfil do técnico Marcos, da Gelo Fictício (código 4821) no site e quero ser atendido por ele.');
  const p = pasta(); gerar(d, p);
  const html = ler(p, 'tecnicos/campinas/marcos-4821/index.html');
  assert.match(html, /class="pedir" data-defeito="pedido-direto" href="https:\/\/wa\.me\/5519995176568\?text=/);
});

test('P9 usa o nome público uma vez por apresentação, inclusive no WhatsApp', () => {
  const d = base(), p = pasta();
  d.tecnicos[0].nomeExibicao = 'Marcos, da Frio & Cia';
  gerar(d, p);
  const lista = ler(p, 'tecnicos/campinas/index.html');
  assert.ok(lista.includes('class="nome">Marcos, da Frio &amp; Cia</div>'));
  assert.ok(lista.includes('class="nome">João Paulo</div>'));
  assert.ok(lista.includes('class="nome">Renata</div>'));
  const perfil = ler(p, 'tecnicos/campinas/marcos-4821/index.html');
  for (const trecho of ['<h1>Marcos, da Frio &amp; Cia</h1>', '<title>Marcos, da Frio &amp; Cia, técnico',
    'content="Marcos, da Frio &amp; Cia: técnico', 'Quero ser atendido pelo Marcos, da Frio &amp; Cia</a>',
    'passa para o Marcos, da Frio &amp; Cia.']) assert.ok(perfil.includes(trecho), trecho);
  const pedido = new URL(linkPedido(d.tecnicos[0])).searchParams.get('text');
  assert.equal(pedido.split('Marcos, da Frio & Cia').length, 2);
  assert.ok(ler(p, 'tecnicos/campinas/joao-paulo-3310/index.html').includes('<h1>João Paulo</h1>'));
});

test('P9 omite perfil incompleto ou divergente na lista, na página e no sitemap', () => {
  for (const valor of [null, undefined, '', '  ', 'Gelo Fictício', 'Marcos, da ', 'Marcos, da <empresa>']) {
    const d = base(), p = pasta();
    d.tecnicos[0].nomeExibicao = valor;
    if (valor === undefined) delete d.tecnicos[0].nomeExibicao;
    const arquivos = gerar(d, p);
    assert.ok(!arquivos.includes('tecnicos/campinas/marcos-4821/index.html'));
    assert.doesNotMatch(ler(p, 'tecnicos/campinas/index.html'), /marcos-4821|Gelo Fictício/);
    assert.doesNotMatch(ler(p, 'sitemap.xml'), /marcos-4821/);
  }
});
