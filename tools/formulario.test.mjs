// Testes da F3 (formulário de atendimento no site). Dados fictícios. Rodar: node --test tools/formulario.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, mkdtempSync, cpSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { aplicar, transformar, trocarNumero } from './aplicar-formulario.mjs';
import { EQUIPAMENTOS, WHATSAPP, paginas, defeitoDoCartao } from './formulario/dados.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const ler = (rel) => readFileSync(join(RAIZ, rel), 'utf8');

// Funções puras do assets/formulario.js, carregadas sem navegador.
const contexto = { window: {} };
vm.runInNewContext(readFileSync(join(RAIZ, 'assets', 'formulario.js'), 'utf8'), contexto);
const U = contexto.window.ocfUtil;

test('o gerador já foi aplicado e é repetível (rodar de novo não muda nada)', () => {
  assert.deepEqual(aplicar(RAIZ, { gravar: false }), []);
});

test('o gerador aplicado sobre o site anterior dá o mesmo resultado duas vezes', () => {
  const p = paginas().find((x) => x.arquivo === 'geladeiras/index.html');
  const uma = ler(p.arquivo);
  assert.equal(transformar(uma, p), uma);
});

test('as 21 páginas têm um formulário só, com marcadores, CSS e JS', () => {
  const lista = paginas();
  assert.equal(lista.length, 21);
  for (const p of lista) {
    const html = ler(p.arquivo);
    assert.equal(html.split('<!-- formulario:inicio -->').length, 2, p.arquivo);
    assert.equal(html.split('id="formulario"').length, 2, p.arquivo);
    assert.match(html, /assets\/formulario\.css/, p.arquivo);
    assert.match(html, /assets\/formulario\.js/, p.arquivo);
    if (p.tipo !== 'home') assert.match(html, new RegExp(`data-equipamento="${p.equipamento}"`), p.arquivo);
  }
});

test('nas 21 páginas, o WhatsApp fica só no flutuante, nas dúvidas, no "Prefere conversar" e no rodapé', () => {
  for (const p of paginas()) {
    const html = ler(p.arquivo);
    const links = html.match(/<a\b[^>]*href="https:\/\/wa\.me\/[^"]*"[^>]*>[\s\S]*?<\/a>/g) || [];
    for (const a of links) {
      const permitido = /class="(oc-wa|ocf-flutuante)"/.test(a) || /pelo WhatsApp<\/a>$/.test(a) || /fale com a gente pelo WhatsApp/i.test(a) || /WhatsApp \(/.test(a);
      assert.ok(permitido, `${p.arquivo}: link de WhatsApp fora do lugar: ${a.slice(0, 160)}`);
      assert.match(a, new RegExp('wa\\.me/' + WHATSAPP), p.arquivo);
    }
    assert.ok(links.length >= 3, `${p.arquivo}: só ${links.length} links de WhatsApp`);
    assert.match(html, /Ficou com alguma dúvida\?/, p.arquivo);
  }
});

test('o número antigo sumiu do site inteiro e a palavra proibida não aparece no formulário', () => {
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
  for (const arq of ['assets/formulario.js', 'assets/formulario.css', 'tools/aplicar-formulario.mjs', 'tools/formulario/dados.mjs']) assert.doesNotMatch(ler(arq), /aparelho/i, arq);
  for (const p of paginas()) {
    const html = ler(p.arquivo);
    const secao = html.slice(html.indexOf('<!-- formulario:inicio -->'), html.indexOf('<!-- formulario:fim -->'));
    assert.doesNotMatch(secao, /aparelho/i, p.arquivo);
  }
});

test('trocarNumero cobre link, texto visível e telefone', () => {
  assert.equal(trocarNumero('wa.me/5519996665328 (19) 99666-5328 tel:+5519996665328'), 'wa.me/5519995176568 (19) 99517-6568 tel:+5519995176568');
});

test('a home tem os 10 equipamentos e "Outro", sem botões de defeito', () => {
  const html = ler('index.html');
  const eqs = [...html.matchAll(/data-campo="equipamento" data-valor="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(eqs, [...Object.keys(EQUIPAMENTOS), 'outro']);
  assert.doesNotMatch(html, /data-campo="defeitos"/);
  assert.match(html, /Para outros equipamentos, <a [^>]*>fale com a gente pelo WhatsApp<\/a>/);
  assert.doesNotMatch(html, /Como funciona →<\/a><\/div>/);
});

test('as páginas de equipamento trazem os defeitos e os tipos do equipamento', () => {
  for (const p of paginas().filter((x) => x.tipo !== 'home')) {
    const html = ler(p.arquivo), e = EQUIPAMENTOS[p.equipamento];
    for (const d of e.defeitos) assert.ok(html.includes(`data-campo="defeitos" data-valor="${d.replace(/&/g, '&amp;')}"`), `${p.arquivo}: falta ${d}`);
    for (const t of e.tipos) assert.ok(html.includes(`data-campo="tipo" data-valor="${t.replace(/&/g, '&amp;')}"`), `${p.arquivo}: falta tipo ${t}`);
  }
});

test('cartão de defeito marca o defeito mais próximo; sem correspondência, nada é marcado', () => {
  assert.equal(defeitoDoCartao('geladeira', 'Vazamento de água'), 'Vaza água');
  assert.equal(defeitoDoCartao('geladeira', 'Freezer gela, geladeira não'), 'Não gela o refrigerador');
  for (const id of Object.keys(EQUIPAMENTOS)) {
    for (const c of Object.keys(EQUIPAMENTOS[id].cartoes || {})) {
      const d = defeitoDoCartao(id, c);
      if (d) assert.ok(EQUIPAMENTOS[id].defeitos.includes(d), `${id}/${c} → ${d}`);
    }
  }
  const html = ler('geladeiras/index.html');
  for (const m of html.matchAll(/data-marcar="([^"]+)"/g)) assert.ok(EQUIPAMENTOS.geladeira.defeitos.includes(m[1].replace(/&amp;/g, '&')));
});

test('textos aprovados da Tela A, da Tela B e da Tela C', () => {
  const html = ler('campinas/geladeiras/index.html');
  // Tela A nova (Pablo, 13/12 14:18; desenho Celular-Depois).
  assert.match(html, /Último passo · falta 1 de 2/);
  assert.match(html, /<h3>Envie a mensagem no WhatsApp para confirmar seu pedido<\/h3>/);
  assert.match(html, /Sem essa mensagem, <b>o pedido não vai para os técnicos\.<\/b>/);
  assert.match(html, /Use o WhatsApp do número que você informou:/);
  assert.match(html, /class="ocf-botao ocf-botao-wa" data-confirmar[^>]*>.*Abrir o WhatsApp e enviar<\/a>/);
  assert.match(html, /Abriu o WhatsApp errado\? Copie a mensagem e envie para <b>\(19\) 99517-6568<\/b>\./);
  assert.match(html, />Copiar a mensagem<\/button>/);
  assert.match(html, />Está no computador\? Ler o QR code<\/button>/);
  assert.doesNotMatch(html, /Falta só confirmar pelo WhatsApp/);
  assert.match(html, /Pronto, <span data-nome><\/span>\. Seu pedido nº <span data-codigo><\/span> foi confirmado\./);
  assert.match(html, /Quando um técnico parceiro aceitar, ele fala com você pelo WhatsApp para combinar a visita\. Você também recebe um aviso nosso\./);
  assert.match(html, /Ainda não temos técnicos parceiros em <span data-cidade><\/span>/);
  assert.match(html, /Peça seu atendimento em menos de 2 minutos/);
  assert.match(html, /class="ocf-flutuante"/);
});

test('WhatsApp: mesma regra da API (celular com DDD; fixo recusado)', () => {
  assert.equal(U.whatsapp('(19) 90000-0000').valor, '+5519900000000');
  assert.equal(U.whatsapp('+55 19 90000-0000').valor, '+5519900000000');
  assert.equal(U.whatsapp('(19) 3000-0000').mensagem, 'Informe um celular com WhatsApp');
  assert.equal(U.whatsapp('90000-0000').ok, false);
  assert.equal(U.whatsapp('(19) 80000-0000').ok, false);
});

test('CEP, nome, valor em reais', () => {
  assert.equal(U.formatarCep('13010000'), '13010-000');
  assert.equal(U.formatarCep('130'), '130');
  assert.ok(U.cepValido('13010-000'));
  assert.ok(!U.cepValido('1301-000'));
  assert.ok(U.nomeValido('Ana'));
  assert.ok(U.nomeValido('Maria José'));
  assert.ok(!U.nomeValido('A'));
  assert.ok(!U.nomeValido('Ana123'));
  assert.equal(U.reais(12000), 'R$ 120,00');
  assert.equal(U.reais(123456), 'R$ 1.234,56');
});

test('conferir: aponta cada campo faltando e aceita o pedido completo', () => {
  const base = { home: false, equipamento: 'geladeira', defeitos: ['Não liga'], relato: '', marcaModelo: 'Marca Fictícia X1', cep: '13010-000', cobertura: true, nome: 'Ana', whatsappBruto: '(19) 90000-0000', aceite: true,
    rua: 'Rua Fictícia', numero: '555', tipoImovel: 'CASA', quando: 'AMANHA' };
  assert.deepEqual({ ...U.conferir(base) }, {});
  // Card completo (13/12): com o CEP atendido, rua, número, tipo de imóvel e prazo são pedidos; o complemento é opcional.
  assert.deepEqual(Object.keys(U.conferir({ ...base, rua: ' ', numero: '', tipoImovel: '', quando: '' })).sort(), ['numero', 'quando', 'rua', 'tipoImovel']);
  const e = U.conferir({ ...base, defeitos: [], relato: '', marcaModelo: '', cobertura: false, nome: '', whatsappBruto: '123', aceite: false });
  assert.deepEqual(Object.keys(e).sort(), ['aceite', 'cep', 'defeitos', 'marcaModelo', 'nome', 'whatsapp']);
  assert.deepEqual({ ...U.conferir({ ...base, defeitos: [], relato: 'parou de gelar' }) }, {});
  assert.ok(U.conferir({ ...base, home: true, equipamento: 'outro' }).equipamento);
  // Item 3 do lote 13/12: com foto, marca e modelo podem ficar em branco; sem foto, não. Uma letra só continua errado.
  assert.deepEqual({ ...U.conferir({ ...base, marcaModelo: '', fotos: [{ base64: 'AAA' }] }) }, {});
  assert.ok(U.conferir({ ...base, marcaModelo: '', fotos: [] }).marcaModelo);
  assert.ok(U.conferir({ ...base, marcaModelo: 'x', fotos: [{ base64: 'AAA' }] }).marcaModelo);
});

test('montarPedido: só os campos da API, sem vazios', () => {
  const p = U.montarPedido({ equipamento: 'geladeira', defeitos: ['Não liga'], relato: '  ', marcaModelo: ' Marca X ', cep: '13010-000', nome: ' Ana ', whatsapp: '+5519900000000', aceite: true, taxaVersao: 'v1', tipo: '', tipoImovel: 'CASA', fotos: [{ base64: 'AAA', previa: 'data:...' }], codigoAtendimento: '' });
  assert.deepEqual({ ...p, defeitos: [...p.defeitos], fotos: p.fotos.map((f) => ({ ...f })) }, { equipamento: 'geladeira', defeitos: ['Não liga'], marcaModelo: 'Marca X', cep: '13010000', nome: 'Ana', whatsapp: '+5519900000000', aceite: true, taxaVersao: 'v1', tipoImovel: 'CASA', fotos: [{ base64: 'AAA' }] });
});

test('erroDaApi: cada resposta vira a mensagem certa', () => {
  assert.equal(U.erroDaApi(422, { erro: 'fora_da_area', cidade: 'Cidade Fictícia', uf: 'SP' }).tipo, 'fora');
  assert.equal(U.erroDaApi(409, { erro: 'taxa_mudou', taxa: { versao: 'v2', valorCentavos: 15000 } }).taxa.valorCentavos, 15000);
  assert.equal(U.erroDaApi(400, { erro: 'campo_invalido', campo: 'whatsapp', mensagem: 'Informe um celular com WhatsApp' }).mensagem, 'Informe um celular com WhatsApp');
  assert.equal(U.erroDaApi(400, { erro: 'campo_invalido', campo: 'nome' }).mensagem, 'Informe seu primeiro nome.');
  assert.equal(U.erroDaApi(429, { erro: 'limite' }).tipo, 'geral');
  assert.equal(U.erroDaApi(429, { erro: 'limite_telefone' }).campo, 'whatsapp');
  assert.equal(U.erroDaApi(413, { erro: 'corpo_grande' }).campo, 'fotos');
  assert.equal(U.erroDaApi(503, { erro: 'cep_indisponivel' }).campo, 'cep');
  assert.equal(U.erroDaApi(500, { erro: 'interno' }).tipo, 'falha');
});

test('aplicar numa cópia do site: grava e a segunda rodada não muda nada', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'ocf-'));
  try {
    for (const nome of readdirSync(RAIZ)) if (!nome.startsWith('.') && nome !== 'node_modules') cpSync(join(RAIZ, nome), join(tmp, nome), { recursive: true });
    assert.deepEqual(aplicar(tmp, { gravar: true }), []);
    assert.deepEqual(aplicar(tmp, { gravar: false }), []);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});

test('montarPedido (card completo): rua e número juntos, complemento só com a rua, prazo', () => {
  const base = { equipamento: 'geladeira', defeitos: ['Não liga'], marcaModelo: 'Marca X', cep: '13010-000', nome: 'Ana', whatsapp: '+5519900000000', aceite: true, taxaVersao: 'v1' };
  const p = U.montarPedido({ ...base, rua: ' Rua Fictícia ', numero: '555', complemento: ' Casa 2 ', quando: 'AMANHA' });
  assert.deepEqual([p.rua, p.numero, p.complemento, p.quando], ['Rua Fictícia', '555', 'Casa 2', 'AMANHA']);
  const sem = U.montarPedido({ ...base, rua: '', numero: '', complemento: 'Casa 2' });
  assert.deepEqual([sem.rua, sem.numero, sem.complemento, sem.quando], [undefined, undefined, undefined, undefined]);
});

test('formulário gerado (Prop-Formulario): dica da etiqueta, rua, número, complemento, nota, imóvel e prazo', () => {
  const html = readFileSync(new URL('../geladeiras/index.html', import.meta.url), 'utf8');
  // Texto único aprovado (13/12 11:45), em todas as páginas.
  for (const p of ['geladeiras', 'maquinas-de-lavar', 'campinas/geladeiras']) {
    const pg = readFileSync(new URL('../' + p + '/index.html', import.meta.url), 'utf8');
    assert.ok(pg.includes('<b>Dica:</b> se encontrar, fotografe também a <b>etiqueta</b> com a marca e o modelo. O técnico já chega sabendo qual é o equipamento.'), p);
  }
  assert.ok(!html.includes('parede interna'));
  for (const t of ['name="rua"', 'name="numero"', 'name="complemento"', 'placeholder="Casa 2, bloco B, apto 31"',
    'O endereço completo só aparece para o técnico que aceitar o seu pedido.', '<span>Tipo de imóvel</span>', '<span>Quando você precisa?</span>',
    'data-campo="quando" data-valor="HOJE"', '>Amanhã</button>', '>Esta semana</button>', '>Sem pressa</button>']) assert.ok(html.includes(t), t);
  assert.ok(!html.includes('Tipo de imóvel <small>· opcional</small>'));
});

test('Tela A: tela inteira, número formatado, copiar e QR em destaque no computador', () => {
  const js = ler('assets/formulario.js'), css = ler('assets/formulario.css');
  // O resto da página some (seções, chamadas e o botão flutuante, que tem display próprio) e volta na Tela B ou ao recomeçar.
  assert.match(js, /function foco\(sim\)/);
  assert.match(js, /irmao\.style\.display = 'none'/);
  assert.match(js, /foco\(true\);[\s\S]*window\.scrollTo\(0, 0\)/);
  assert.equal((js.match(/foco\(false\)/g) || []).length, 2);
  assert.match(js, /b\.textContent = 'Copiado'/);
  assert.match(js, /if \(computador\) verQr\(\)/);
  assert.match(css, /\.ocf-botao\.ocf-botao-wa\{[^}]*background:#22c55e[^}]*min-height:64px/);
  // Número como o cliente informou, formatado.
  const f = new Function(js.slice(js.indexOf('function foneVisivel'), js.indexOf('// Tela A aprovada')) + 'return foneVisivel;')();
  assert.equal(f('+5519989349777'), '(19) 98934-9777');
  assert.equal(f('1932345678'), '(19) 3234-5678');
  assert.equal(f(''), '');
});

// Coordenador, 13/12 15:08: o botão abre o aplicativo do WhatsApp com um toque.
test('botão do WhatsApp: intent no Android (sem package, volta ao wa.me), whatsapp:// no iPhone, wa.me no computador', () => {
  const web = 'https://wa.me/5519995176568?text=Confirmo%20meu%20pedido%20%235NR7';
  const l = U.linksWhatsApp(web);
  assert.equal(l.web, web);
  assert.equal(l.android, 'intent://send?phone=5519995176568&text=Confirmo%20meu%20pedido%20%235NR7#Intent;scheme=whatsapp;S.browser_fallback_url=' +
    encodeURIComponent(web) + ';end');
  assert.doesNotMatch(l.android, /package=/);
  assert.equal(l.ios, 'whatsapp://send?phone=5519995176568&text=Confirmo%20meu%20pedido%20%235NR7');
  assert.equal(decodeURIComponent(/text=([^#&]*)/.exec(l.ios)[1]), 'Confirmo meu pedido #5NR7');
  assert.equal(U.linksWhatsApp('https://exemplo.invalid/x'), null);
  assert.equal(U.sistema('Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36'), 'android');
  assert.equal(U.sistema('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1'), 'ios');
  assert.equal(U.sistema('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36'), 'outro');
  const js = ler('assets/formulario.js');
  assert.match(js, /\$\('\[data-confirmar\]'\)\.addEventListener\('click'/);
});

// Auditoria do Testador no emulador (13/12 15:4x): só layout e funcionamento, nenhum texto novo.
test('auditoria: máscara do WhatsApp, erro da marca junto do campo, número com teclado comum, dicas sem letras espaçadas, flutuante some', () => {
  assert.equal(U.mascaraFone('19990001513'), '(19) 99000-1513');
  assert.equal(U.mascaraFone('1999000'), '(19) 9900-0');
  assert.equal(U.mascaraFone('(19) 99000-1513'), '(19) 99000-1513');
  // Com o 55 na frente (Testador, 13/12 16:0x): "+55 (19) 99000-1513", também digitando dígito a dígito.
  assert.equal(U.mascaraFone('5519990001513'), '+55 (19) 99000-1513');
  const digitar = (t) => [...t].reduce((v, ch) => U.mascaraFone(v + ch), '');
  assert.equal(digitar('19990001513'), '(19) 99000-1513');
  assert.equal(digitar('5519990001513'), '+55 (19) 99000-1513');
  assert.equal(digitar('+5519990001513'), '+55 (19) 99000-1513');
  assert.equal(U.whatsapp(digitar('5519990001513')).valor, '+5519990001513');
  assert.equal(U.whatsapp(U.mascaraFone('19990001513')).valor, '+5519990001513');
  const p = ler('geladeiras/index.html');
  assert.match(p, /name="marcaModelo"[^>]*><span class="ocf-erro" data-erro="marcaModelo" role="alert"><\/span><\/label>/);
  assert.equal((p.match(/data-erro="marcaModelo"/g) || []).length, 1);
  assert.doesNotMatch(p, /name="numero"[^>]*inputmode/);
  const css = ler('assets/formulario.css');
  assert.match(css, /\.ocf-cartao small,\.ocf-tela small\{letter-spacing:normal/);
  assert.match(css, /\.ocf-form-na-tela \.oc-wa\{opacity:0;visibility:hidden;pointer-events:none\}/);
  assert.match(ler('assets/formulario.js'), /classList\.toggle\('ocf-form-na-tela'/);
});

// Textos aprovados pelo Pablo (Coordenador, 13/12 15:41), em todas as páginas com o formulário de equipamento.
test('textos A e B: "Ou conte com suas palavras" sem "opcional"; "Tirar foto agora" abre a câmera, a galeria continua', () => {
  for (const pg of ['geladeiras/index.html', 'campinas/geladeiras/index.html', 'maquinas-de-lavar/index.html']) {
    const h = ler(pg);
    assert.match(h, /<span>Ou conte com suas palavras<\/span><textarea name="relato"/, pg);
    assert.match(h, /<span>Outro equipamento para ver na mesma visita \(opcional\)<\/span><input type="text" name="segundoEquipamento" maxlength="200">/, pg);
    assert.doesNotMatch(h, /Quer contar mais/, pg);
    assert.match(h, /data-foto>\+ Enviar foto ou etiqueta<\/button><button type="button" class="ocf-foto" data-camera>Tirar foto agora<\/button>/, pg);
    assert.match(h, /<input type="file" accept="image\/\*" capture="environment" data-arquivo-camera hidden>/, pg);
    assert.match(h, /<input type="file" accept="image\/\*" data-arquivo hidden multiple>/, pg);
  }
  const js = ler('assets/formulario.js');
  assert.match(js, /\$\('\[data-arquivo-camera\]'\)\.click\(\)/);
  assert.match(js, /addEventListener\('change', escolheuFotos\)/);
});

// Testador, 13/12 16:0x: imagem tardia sem medida cresce no meio da rolagem e a âncora #formulario para antes.
test('páginas com o formulário: toda <img loading="lazy"> tem width e height reais; a dos defeitos tem height:auto', async () => {
  const { aplicarMedidas, medidas } = await import('./dimensoes-imagens.mjs');
  const r = aplicarMedidas(RAIZ, { gravar: false });
  assert.deepEqual(r, { mudou: [], faltas: [] }, 'rode node tools/dimensoes-imagens.mjs');
  assert.deepEqual(medidas(readFileSync(join(RAIZ, 'assets', 'defeito.webp'))), { w: 1000, h: 1000 });
  assert.match(ler('geladeiras/index.html'), /src="\.\.\/assets\/defeito\.webp" width="1000" height="1000"/);
  assert.match(ler('style.css'), /\.issues img\{width:100%;height:auto;/);
});

test('lote 13/12: Tela B sem moldura de foco (item 11), aviso some com o CEP aceito (item 2) e nova tentativa do CEP (item 1)', () => {
  const css = ler('assets/formulario.css'), js = ler('assets/formulario.js').replace(/\r\n/g, '\n');
  assert.match(css, /\.ocf \[data-tela-b\]:focus\{outline:none\}/);
  assert.match(js, /estado\.local = l;\n[^\n]*\n\s*mostrar\(\$\('\[data-falha\]'\), false\);/);
  assert.match(js, /pedir\('GET', caminho\)\.catch\(function \(\) \{\s*return new Promise\(function \(ok\) \{ setTimeout\(ok, 1000\); \}\)/);
});

test('lote 13/12, sim do Pablo (23:06): limite do dia com texto próprio (item 15) e número do pedido na Tela A (item 7)', () => {
  assert.equal(U.erroDaApi(429, { erro: 'limite_telefone', motivo: 'dia' }).mensagem, 'Este WhatsApp já fez muitos pedidos hoje. Tente de novo amanhã ou fale com a gente pelo WhatsApp.');
  assert.equal(U.erroDaApi(429, { erro: 'limite_telefone', motivo: 'abertos' }).mensagem, 'Este WhatsApp já tem pedidos abertos. Confirme os pedidos que você já fez ou fale com a gente pelo WhatsApp.');
  assert.equal(U.erroDaApi(429, { erro: 'limite_telefone' }).mensagem, 'Este WhatsApp já tem pedidos abertos. Confirme os pedidos que você já fez ou fale com a gente pelo WhatsApp.');
  const js = ler('assets/formulario.js');
  assert.ok(js.includes("p.numero ? 'Confirmo meu pedido nº ' + p.numero : 'Confirmo meu pedido #' + p.codigo"));
  assert.ok(js.includes('telaB(p, r.corpo.pedido || p.numero || p.codigo)'));
});

test('lote 13/12, item 26: o resumo da Tela B diz "Pedido nº 1080", sem o # junto do nº', () => {
  const js = ler('assets/formulario.js');
  assert.match(js, /'Pedido nº ' \+ numero/);
  assert.doesNotMatch(js, /nº #/);
});

test('lote 13/12, item 24: a consulta do CEP que dá certo limpa o "Aguarde a consulta do CEP."', () => {
  assert.match(ler('assets/formulario.js'), /mostrar\(\$\('\[data-falha\]'\), false\); erro\('cep', ''\);/);
});

test('item 45: o 2º equipamento vai no pedido só quando preenchido', () => {
  const base = { equipamento: 'geladeira', defeitos: ['Não liga'], marcaModelo: 'Marca X', cep: '13010-000', nome: 'Ana', whatsapp: '+5519900000000', aceite: true, taxaVersao: 'v1' };
  assert.equal(U.montarPedido({ ...base, segundoEquipamento: '  Micro-ondas  que não esquenta ' }).segundoEquipamento, 'Micro-ondas que não esquenta');
  assert.equal(U.montarPedido({ ...base, segundoEquipamento: ' ' }).segundoEquipamento, undefined);
  assert.equal(U.montarPedido({ ...base }).segundoEquipamento, undefined);
  assert.equal(U.montarPedido({ ...base, segundoEquipamento: '<b>freezer</b>' }).segundoEquipamento, 'bfreezer/b');
});
