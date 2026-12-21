// Testes do Chat Conversacional Rápido da Clara no site (#formulario, PR #76). Rodar: node --test tools/formulario.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { aplicar, transformar, trocarNumero } from './aplicar-formulario.mjs';
import { EQUIPAMENTOS, WHATSAPP, WHATSAPP_VISIVEL, paginas, defeitoDoCartao } from './formulario/dados.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const ler = (rel) => readFileSync(join(RAIZ, rel), 'utf8');

// Funções puras do assets/formulario.js, carregadas sem navegador.
const contexto = { window: {} };
vm.runInNewContext(readFileSync(join(RAIZ, 'assets', 'formulario.js'), 'utf8'), contexto);
const U = contexto.window.ocfUtil;

test('o gerador já foi aplicado e é repetível (rodar de novo não muda nada)', () => {
  assert.deepEqual(aplicar(RAIZ, { gravar: false }), []);
});

test('o gerador aplicado sobre a página dá o mesmo resultado duas vezes', () => {
  const p = paginas().find((x) => x.arquivo === 'geladeiras/index.html');
  const uma = ler(p.arquivo);
  assert.equal(transformar(uma, p), uma);
});

test('as 21 páginas têm um chat da Clara só, com marcadores, CSS e JS', () => {
  const lista = paginas();
  assert.equal(lista.length, 21);
  for (const p of lista) {
    const html = ler(p.arquivo);
    assert.equal(html.split('<!-- formulario:inicio -->').length, 2, p.arquivo);
    assert.equal(html.split('id="formulario"').length, 2, p.arquivo);
    assert.match(html, /assets\/formulario\.css/, p.arquivo);
    assert.match(html, /assets\/formulario\.js/, p.arquivo);
    assert.match(html, /Clara · Atendimento Oficina de Clientes/, p.arquivo);
    assert.match(html, /data-clara-wa/, p.arquivo);
    if (p.tipo !== 'home') assert.match(html, new RegExp(`data-equipamento="${p.equipamento}"`), p.arquivo);
  }
});

test('nas 21 páginas, todos os links de WhatsApp usam o número oficial vigente', () => {
  for (const p of paginas()) {
    const html = ler(p.arquivo);
    const links = html.match(/<a\b[^>]*href="https:\/\/wa\.me\/[^"]*"[^>]*>[\s\S]*?<\/a>/g) || [];
    for (const a of links) {
      const permitido = /class="(oc-wa|ocf-flutuante|ocf-botao ocf-botao-wa)"/.test(a)
        || /data-clara-wa/.test(a)
        || /pelo WhatsApp<\/a>$/.test(a)
        || /fale com a gente pelo WhatsApp/i.test(a)
        || /WhatsApp \(/.test(a);
      assert.ok(permitido, `${p.arquivo}: link de WhatsApp fora do lugar: ${a.slice(0, 160)}`);
      assert.match(a, new RegExp('wa\\.me/' + WHATSAPP), p.arquivo);
    }
    assert.ok(links.length >= 2, `${p.arquivo}: só ${links.length} links de WhatsApp`);
    const faq = html.match(/<section[^>]*id="duvidas"[^>]*>[\s\S]*?<\/section>/)?.[0] || '';
    assert.ok(faq.length > 0, `${p.arquivo}: seção #duvidas ausente`);
    assert.doesNotMatch(faq, /wa\.me\/|Ficou com alguma dúvida\?/i, `${p.arquivo}: FAQ não deve conter link de WhatsApp`);
    if (p.tipo === 'equipamento') {
      const marcas = html.match(/<section[^>]*id="marcas"[^>]*>([\s\S]*?)<\/section>/)?.[1] || '';
      assert.equal((marcas.match(/<strong\b/g) || []).length, 6, `${p.arquivo}: esperados 6 cards de marcas em #marcas`);
      assert.doesNotMatch(marcas, /e outras/i, `${p.arquivo}: #marcas não deve conter "e outras"`);
    }
  }
});

test('o número antigo sumiu do site inteiro e a palavra proibida não aparece no chat', () => {
  const achados = [];
  const varrer = (pasta) => {
    for (const nome of readdirSync(pasta)) {
      if (nome.startsWith('.') || nome === 'node_modules') continue;
      const p = join(pasta, nome);
      if (statSync(p).isDirectory()) { varrer(p); continue; }
      if (!/\.(html|js|mjs|css|json|md)$/.test(nome) || /aplicar-formulario|formulario[\\/]dados|formulario\.test/.test(p)) continue;
      if (/996665328|99666-5328/.test(readFileSync(p, 'utf8'))) achados.push(p);
    }
  };
  varrer(RAIZ);
  assert.deepEqual(achados, []);
  for (const arq of ['assets/formulario.js', 'assets/formulario.css', 'tools/aplicar-formulario.mjs', 'tools/formulario/dados.mjs']) {
    assert.doesNotMatch(ler(arq), /aparelho/i, arq);
  }
  for (const p of paginas()) {
    const html = ler(p.arquivo);
    const secao = html.slice(html.indexOf('<!-- formulario:inicio -->'), html.indexOf('<!-- formulario:fim -->'));
    assert.doesNotMatch(secao, /aparelho/i, p.arquivo);
  }
});

test('trocarNumero cobre link, texto visível e telefone', () => {
  assert.equal(trocarNumero('wa.me/5519996665328 (19) 99666-5328 tel:+5519996665328'), 'wa.me/5519995176568 (19) 99517-6568 tel:+5519995176568');
});

test('Home abre no Passo 1 com os 10 equipamentos em ordem', () => {
  const html = ler('index.html');
  const eqs = [...html.matchAll(/data-campo="equipamento" data-valor="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(eqs, Object.keys(EQUIPAMENTOS));
  assert.match(html, /data-occ-passo>Passo 1 de 3<\/span>/);
  assert.match(html, /data-occ-etapa="1">/);
  assert.match(html, /data-occ-etapa="2" hidden>/);
  assert.doesNotMatch(html, /data-campo="defeitos"/);
});

test('páginas de equipamento e Campinas abrem no Passo 2 com equipamento pré-selecionado, campo livre (sem chips) e mini-guia da Clara', () => {
  for (const p of paginas()) {
    const html = ler(p.arquivo);
    const secao = html.slice(html.indexOf('<!-- formulario:inicio -->'), html.indexOf('<!-- formulario:fim -->'));
    assert.doesNotMatch(secao, /data-campo="defeitos"|occ-chips-defeito|occ-defeito-chip/, p.arquivo);
    assert.match(secao, /placeholder="Conte com suas palavras o que está acontecendo\.\.\."/, p.arquivo);
    assert.match(secao, /Conte para a Clara o que está acontecendo com o equipamento/, p.arquivo);
    assert.match(secao, /Informe seu nome, WhatsApp e endereço para atendimento/, p.arquivo);
    assert.match(secao, /Um técnico parceiro da região entra em contato para combinar a visita/, p.arquivo);
    if (p.tipo !== 'home') {
      const e = EQUIPAMENTOS[p.equipamento];
      assert.match(secao, /data-occ-passo>Passo 2 de 3<\/span>/, p.arquivo);
      assert.match(secao, /data-occ-etapa="1" hidden>/, p.arquivo);
      assert.match(secao, /data-occ-etapa="2">/, p.arquivo);
      assert.ok(secao.includes(`data-occ-resp-texto="1">${e.nome}</span>`), p.arquivo);
    }
  }
});

test('cartão de defeito marca o defeito mais próximo; sem correspondência, nada é marcado', () => {
  assert.equal(defeitoDoCartao('geladeira', 'Não gela'), 'Não gela o refrigerador');
  assert.equal(defeitoDoCartao('geladeira', 'Freezer gela, geladeira não'), 'Não gela o refrigerador');
  assert.equal(defeitoDoCartao('geladeira', 'Barulho excessivo'), null);
  assert.equal(defeitoDoCartao('maquina-de-lavar', 'Não drena a água'), 'Não solta a água');
  assert.equal(defeitoDoCartao('ar-condicionado', 'Vazamento de água'), 'Pinga água');
});

test('funções puras do Chat da Clara: CEP, reais, problema, resumo e link WhatsApp', () => {
  assert.equal(U.cepValido('13075-000'), true);
  assert.equal(U.cepValido('1307500'), false);
  assert.equal(U.formatarCep('13075000'), '13075-000');
  assert.equal(U.reais(5000), 'R$ 50,00');
  assert.equal(U.reais(15000), 'R$ 150,00');

  assert.equal(U.extrairCepDoLocal('13075-000'), '13075000');
  assert.equal(U.extrairCepDoLocal('13075000'), '13075000');
  assert.equal(U.extrairCepDoLocal('Taquaral, Campinas/SP - 13075-000'), '13075000');
  assert.equal(U.extrairCepDoLocal('Taquaral, Campinas/SP'), '');

  assert.equal(U.montarProblema(['Não liga'], ''), 'Não liga');
  assert.equal(U.montarProblema(['Não gela o refrigerador'], 'começou ontem'), 'Não gela o refrigerador — começou ontem');
  assert.equal(U.montarProblema([], 'barulho forte no motor'), 'barulho forte no motor');

  const resumo = U.montarResumoClara({
    equipamentoNome: 'Geladeira',
    problema: 'Não gela o refrigerador',
    local: 'Rua das Flores, 120 - Taquaral, Campinas (CEP 13075-000)',
  });
  assert.equal(
    resumo,
    'Olá, Clara! Quero solicitar atendimento:\n• Equipamento: Geladeira\n• Problema: Não gela o refrigerador\n• Endereço: Rua das Flores, 120 - Taquaral, Campinas (CEP 13075-000)',
  );

  const link = U.linkClaraWhatsApp({
    equipamentoNome: 'Geladeira',
    problema: 'Não liga',
    local: 'Rua das Flores, 120 - Taquaral, Campinas',
  });
  assert.ok(link.startsWith(`https://wa.me/${WHATSAPP}?text=`));
  assert.ok(decodeURIComponent(link).includes('• Equipamento: Geladeira'));
  assert.ok(decodeURIComponent(link).includes('• Endereço: Rua das Flores, 120 - Taquaral, Campinas'));
  assert.ok(ler('index.html').includes('Qual é o seu <b>endereço completo</b>'));
});

test('integração com oc-tracking.js, fallback de cópia e botão flutuante oculto no celular', () => {
  const js = ler('assets/formulario.js');
  const css = ler('assets/formulario.css');
  assert.ok(js.includes("removeAttribute('data-oc-href')"), 'deve limpar data-oc-href ao atualizar link do WhatsApp');
  assert.ok(js.includes('ocf-form-na-tela'), 'deve alternar ocf-form-na-tela no mobile');
  assert.ok(css.includes('.ocf-form-na-tela .oc-wa'), 'CSS deve ocultar .oc-wa quando chat estiver na tela');
  assert.ok(ler('index.html').includes(`Copiar resumo para ${WHATSAPP_VISIVEL}`));
});

test('Campinas preserva política de indexação (2 indexáveis + 8 noindex), zero AirCamp e taxa de visita sem valor fixo em R$', () => {
  const indexaveis = new Set(['campinas/geladeiras/index.html', 'campinas/maquinas-de-lavar/index.html']);
  for (const p of paginas().filter((x) => x.tipo === 'campinas')) {
    const html = ler(p.arquivo);
    assert.match(html, indexaveis.has(p.arquivo) ? /content="index,\s*follow"/i : /content="noindex,\s*follow"/i, p.arquivo);
    assert.doesNotMatch(html, /aircamp/i, p.arquivo);
    assert.match(html, /cobrada apenas se o orçamento não for aprovado/i, p.arquivo);
  }
});
