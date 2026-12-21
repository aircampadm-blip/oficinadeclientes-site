import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const RAIZ = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const TEXTO_CNPJ = 'Oficina de Clientes • CNPJ: 57.046.978/0001-01';
const CNPJ_VALOR = '57.046.978/0001-01';

function listarHtmlsPublicos() {
  const lista = [];
  const andar = (d) => {
    for (const n of readdirSync(d)) {
      if (n === '.git' || n === 'node_modules' || (d === RAIZ && n === 'aplicativo')) continue;
      const p = join(d, n);
      if (statSync(p).isDirectory()) andar(p);
      else if (n.endsWith('.html')) lista.push(p);
    }
  };
  andar(RAIZ);
  return lista.sort();
}

test('rodapé de todas as páginas públicas exibe CNPJ em texto HTML selecionável', () => {
  const htmls = listarHtmlsPublicos();
  assert.ok(htmls.length >= 81, `esperava >= 81 páginas públicas, encontrei ${htmls.length}`);

  const css = readFileSync(join(RAIZ, 'chrome-v8.css'), 'utf8');
  assert.match(css, /\.oc-cnpj\{/, 'chrome-v8.css deve estilizar .oc-cnpj');

  for (const p of htmls) {
    const rel = relative(RAIZ, p).replace(/\\/g, '/');
    const html = readFileSync(p, 'utf8');
    const footerMatch = html.match(/<footer class="oc-footer">[\s\S]*?<\/footer>/);
    assert.ok(footerMatch, `footer ausente em ${rel}`);
    const footer = footerMatch[0];
    assert.ok(footer.includes(`<span class="oc-cnpj">${TEXTO_CNPJ}</span>`), `CNPJ ausente no rodapé de ${rel}`);
    assert.ok(footer.includes('tel:+5519995176568'), `telefone/WhatsApp 5519995176568 ausente no rodapé de ${rel}`);
    assert.doesNotMatch(footer, /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/, `CPF não pode aparecer no rodapé de ${rel}`);
    assert.doesNotMatch(html, /\b(?:aircamp|melissa|portal ehlers)\b/i, `referência indevida em ${rel}`);

    if (rel.startsWith('campinas/')) {
      const indexavel = rel === 'campinas/geladeiras/index.html' || rel === 'campinas/maquinas-de-lavar/index.html';
      assert.match(html, indexavel ? /content="index,\s*follow"/i : /content="noindex,\s*follow"/i, `meta robots divergente em ${rel}`);
    }
  }
});

test('JSON-LD Organization tem taxID válido em Home, equipamentos e artigos', () => {
  const htmls = listarHtmlsPublicos();
  let orgsComTaxId = 0;

  for (const p of htmls) {
    const rel = relative(RAIZ, p).replace(/\\/g, '/');
    const html = readFileSync(p, 'utf8');
    const scripts = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    for (const m of scripts) {
      let data;
      assert.doesNotThrow(() => { data = JSON.parse(m[1]); }, `JSON-LD inválido em ${rel}`);
      const visitar = (obj) => {
        if (!obj || typeof obj !== 'object') return;
        if (Array.isArray(obj)) { obj.forEach(visitar); return; }
        if (obj['@type'] === 'Organization' && obj['@id'] === 'https://oficinadeclientes.com.br/#organizacao') {
          assert.equal(obj.taxID, CNPJ_VALOR, `taxID ausente ou incorreto em ${rel}`);
          orgsComTaxId++;
        }
        for (const v of Object.values(obj)) visitar(v);
      };
      visitar(data);
    }
  }

  assert.equal(orgsComTaxId, 84, `esperava 84 nós Organization com taxID (1 home + 10 equipamentos + 1 parceiros + 70 artigos + 2 LPs Campinas), encontrei ${orgsComTaxId}`);
});

test('gerador de /tecnicos/ herda rodapé com CNPJ', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'oc-cnpj-tec-'));
  try {
    execFileSync(process.execPath, [
      join(RAIZ, 'tools', 'gerar-tecnicos.mjs'),
      '--arquivo', join(RAIZ, 'tools', 'fixtures', 'tecnicos-ficticio.json'),
      '--saida', tmp,
    ], { stdio: 'pipe' });
    const lista = readFileSync(join(tmp, 'tecnicos', 'campinas', 'index.html'), 'utf8');
    assert.ok(lista.includes(`<span class="oc-cnpj">${TEXTO_CNPJ}</span>`), 'CNPJ ausente no rodapé de /tecnicos/campinas/index.html');
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
