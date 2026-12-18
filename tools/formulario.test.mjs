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

test('a home tem os 10 equipamentos da ordem, sem botões de defeito', () => {
  const html = ler('index.html');
  const eqs = [...html.matchAll(/data-campo="equipamento" data-valor="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(eqs, Object.keys(EQUIPAMENTOS));
  assert.doesNotMatch(html, /data-campo="defeitos"/);
  assert.doesNotMatch(html, /Para outros equipamentos, <a [^>]*>fale com a gente pelo WhatsApp<\/a>/);
  assert.doesNotMatch(html, /Como funciona →<\/a><\/div>/);
});

test('as páginas de equipamento trazem os defeitos aprovados em ordem', () => {
  for (const p of paginas().filter((x) => x.tipo === 'nacional')) {
    const html = ler(p.arquivo), e = EQUIPAMENTOS[p.equipamento];
    const opcoes = [...html.matchAll(/data-campo="defeitos" data-valor="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(opcoes, e.defeitos, p.arquivo);
    assert.doesNotMatch(html, /data-campo="tipo(?:Imovel)?"/);
  }
});

test('cartão de defeito marca o defeito mais próximo; sem correspondência, nada é marcado', () => {
  assert.equal(defeitoDoCartao('geladeira', 'Vazamento de água'), null);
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

test('ORD-003: as três telas seguem a prancheta nas 21 páginas', () => {
  for (const pagina of paginas()) {
    const html = ler(pagina.arquivo);
    assert.match(html, /data-qr hidden/);
    assert.match(html, /<h3>Falta só 1 toque<\/h3>/);
    assert.match(html, /Clique abaixo para confirmar sua ordem de serviço/);
    assert.match(html, /data-confirmar[^>]*><span class="ocf-icone-wa"><svg.*<path d="M17\.47.*Clique aqui para confirmar<\/a>/);
    assert.match(html, /O WhatsApp abre com a mensagem pronta\. É só enviar\./);
    assert.match(html, /Se o WhatsApp não abrir, copie a mensagem e envie para <b>\(19\) 99517-6568<\/b>\./);
    assert.match(html, /data-copiar-rotulo>Copiar<\/span>/);
    assert.match(html, /Pronto, <span data-nome><\/span>! Sua ordem de serviço nº <span data-numero-ordem><\/span> foi recebida\./);
    assert.match(html, /Em breve um técnico entrará em contato com você pelo WhatsApp para combinar a visita\. Você também vai receber uma confirmação nossa\./);
    assert.match(html, /Ainda não temos técnicos parceiros em <span data-cidade><\/span>[\s\S]*?Se o equipamento estiver em outro endereço, troque o CEP abaixo\.[\s\S]*?data-trocar-cep>Trocar o CEP/);
    assert.doesNotMatch(html, /data-avisar|data-enviar-aviso|data-fone|data-ver-qr|class="ocf-progresso"/);
  }
  assert.doesNotMatch(ler('assets/formulario.js'), /aviso-cobertura|verQr/);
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
    rua: 'Rua Fictícia', numero: '555', quando: 'AMANHA' };
  assert.deepEqual({ ...U.conferir(base) }, {});
  // Card completo (13/12): com o CEP atendido, rua, número e prazo são pedidos; o complemento é opcional.
  assert.deepEqual(Object.keys(U.conferir({ ...base, rua: ' ', numero: '', quando: '' })).sort(), ['numero', 'quando', 'rua']);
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
  const p = U.montarPedido({ equipamento: 'geladeira', defeitos: ['Não liga'], relato: '  ', marcaModelo: ' Marca X ', cep: '13010-000', nome: ' Ana ', whatsapp: '+5519900000000', aceite: true, taxaVersao: 'v1', tipo: 'Antigo', tipoImovel: 'CASA', fotos: [{ base64: 'AAA', previa: 'data:...' }], codigoAtendimento: '' });
  assert.deepEqual({ ...p, defeitos: [...p.defeitos], fotos: p.fotos.map((f) => ({ ...f })) }, { equipamento: 'geladeira', defeitos: ['Não liga'], marcaModelo: 'Marca X', cep: '13010000', nome: 'Ana', whatsapp: '+5519900000000', aceite: true, taxaVersao: 'v1', fotos: [{ base64: 'AAA' }] });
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
  for (const p of ['geladeiras', 'maquinas-de-lavar']) {
    const pg = readFileSync(new URL('../' + p + '/index.html', import.meta.url), 'utf8');
    assert.ok(pg.includes('<b>Dica:</b> se encontrar, fotografe também a <b>etiqueta</b> com a marca e o modelo. O técnico já chega sabendo qual é o equipamento.'), p);
  }
  assert.ok(!html.includes('parede interna'));
  for (const t of ['name="rua"', 'name="numero"', 'name="complemento"', 'placeholder="Ex.: Bloco 1, apto 36"',
    'O endereço completo só aparece para o técnico que aceitar o seu pedido.', '<span>Quando você precisa?</span>',
    'data-campo="quando" data-valor="HOJE"', '>Amanhã</button>', '>Esta semana</button>', '>Sem pressa</button>']) assert.ok(html.includes(t), t);
  assert.doesNotMatch(html, /Tipo de imóvel|ocf-intro-mais/);
  assert.ok(html.indexOf('name="aceite"') < html.indexOf('data-taxa'));
  assert.ok(html.indexOf('data-taxa') < html.indexOf('data-enviar>'));
});

test('Tela A: tela inteira, botão verde e alternativa de cópia', () => {
  const js = ler('assets/formulario.js'), css = ler('assets/formulario.css');
  assert.match(js, /function foco\(sim\)/);
  assert.match(js, /irmao\.style\.display = 'none'/);
  assert.match(js, /foco\(true\);[\s\S]*window\.scrollTo\(0, 0\)/);
  assert.equal((js.match(/foco\(false\)/g) || []).length, 2);
  assert.match(js, /rotulo\.textContent = 'Copiado'/);
  assert.match(js, /navigator\.clipboard\.writeText\(texto\)\.then\(pronto, copiarAlternativo\)/);
  assert.match(css, /\.ocf-botao\.ocf-botao-wa\{[^}]*background:#22c55e[^}]*min-height:68px/);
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
  for (const pg of ['geladeiras/index.html', 'maquinas-de-lavar/index.html']) {
    const h = ler(pg);
    assert.match(h, /<span>Ou conte com suas palavras<\/span><textarea name="relato"/, pg);
    assert.match(h, /<span>Outro equipamento para ver na mesma visita \(opcional\)<\/span><input type="text" name="segundoEquipamento" maxlength="200"[^>]*>/, pg);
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

test('limite do dia com texto próprio', () => {
  assert.equal(U.erroDaApi(429, { erro: 'limite_telefone', motivo: 'dia' }).mensagem, 'Este WhatsApp já fez muitos pedidos hoje. Tente de novo amanhã ou fale com a gente pelo WhatsApp.');
  assert.equal(U.erroDaApi(429, { erro: 'limite_telefone', motivo: 'abertos' }).mensagem, 'Este WhatsApp já tem pedidos abertos. Confirme os pedidos que você já fez ou fale com a gente pelo WhatsApp.');
  assert.equal(U.erroDaApi(429, { erro: 'limite_telefone' }).mensagem, 'Este WhatsApp já tem pedidos abertos. Confirme os pedidos que você já fez ou fale com a gente pelo WhatsApp.');
});

test('ORD-003: botão, cópia e tela recebida usam o número da ordem de serviço', () => {
  const pronto = U.confirmacaoOrdem(1100, 'https://wa.me/5519995176568?text=mensagem-antiga');
  assert.equal(pronto.texto, 'Confirmo minha ordem de serviço nº 1100');
  assert.equal(decodeURIComponent(pronto.link.split('?text=')[1]), pronto.texto);
  assert.equal(U.confirmacaoOrdem(undefined, pronto.link), null);
  assert.equal(U.confirmacaoOrdem('5NR7', pronto.link), null);
  const js = ler('assets/formulario.js');
  assert.match(js, /'Ordem de serviço nº ' \+ p\.numero/);
  assert.match(js, /'\[data-numero-ordem\]'\)\.textContent = p\.numero/);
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

test('Campinas mantém os oito defeitos, o formulário compacto e as avaliações aprovadas', () => {
  const locais = paginas().filter(p => p.tipo === 'campinas');
  assert.equal(locais.length, 10);
  for (const p of locais) {
    const h = ler(p.arquivo);
    const defeitos = h.split('id="defeitos">')[1].split('</section>')[0];
    const cartoes = [...defeitos.matchAll(/<a class="issue-card" href="#formulario" data-defeito="([^"]+)" role="button" aria-pressed="false" data-campo="defeitos" data-valor="\1">/g)];
    assert.equal(cartoes.length, 8, p.arquivo);
    assert.equal(new Set(cartoes.map(m => m[1])).size, 8, p.arquivo);
    const opcoes = [...h.matchAll(/data-campo="defeitos" data-valor="([^"]+)"/g)].map(m => m[1]);
    assert.ok(new Set(opcoes).size <= 12, 'As duas larguras devem caber no mesmo pedido: ' + p.arquivo);
    assert.equal(h.match(/href="#defeitos"/g).length, 3);
    assert.match(h, /href="#cep"/);
    assert.match(h, /id="cep"[^>]+inputmode="numeric"/);
    assert.match(h, /Quer contar mais/);
    assert.match(h, /Se encontrar a etiqueta com a marca e o modelo, mande uma foto/);
    assert.match(h, /data-valor><\/span>/);
    assert.doesNotMatch(h, /R\$ XX|data-avisar/);
    const avaliacoes = h.split('id="avaliacoes"')[1].split('</section>')[0];
    assert.match(avaliacoes, /class="eyebrow campinas-v2-celular">AVALIAÇÕES NO GOOGLE<\/span>/);
    assert.match(avaliacoes, /class="eyebrow campinas-v2-computador">EXPERIÊNCIA EM REPAROS<\/span>/);
    assert.equal(avaliacoes.match(/class="review-card"/g).length, 9);
    const duvidasCelular = h.split('id="duvidas"')[1].split('<div class="campinas-v2-computador campinas-v2-conteudo">')[0];
    assert.equal(duvidasCelular.match(/<details/g).length, 8);
    assert.match(duvidasCelular, /Atendem a minha marca\?[\s\S]*multimarcas/i);
    assert.match(duvidasCelular, /O conserto tem garantia\?/);
    assert.match(duvidasCelular, /Há uma taxa de visita, cobrada apenas se o orçamento não for aprovado\. O valor é informado no atendimento, conforme a sua cidade\./);
    assert.doesNotMatch(h, /aircamp/i);
    assert.match(h, /name="robots" content="noindex,follow"/);
    assert.ok(h.includes('rel="canonical" href="https://oficinadeclientes.com.br/' + p.arquivo.replace('index.html', '') + '"'));
  }
});

test('Campinas permite omitir marca, foto e prazo e envia todos os defeitos selecionados', () => {
  const dados = { campinas: true, equipamento: 'geladeira', defeitos: ['Não liga', 'Barulho estranho'],
    cep: '13010000', cobertura: true, rua: 'Rua de Teste', numero: '10', nome: 'Ana', whatsappBruto: '19900000000', aceite: true };
  assert.deepEqual(Object.keys(U.conferir(dados)), []);
  assert.deepEqual([...U.montarPedido(dados).defeitos], dados.defeitos);
  assert.equal(U.confirmacaoOrdem(1100, 'https://wa.me/5519900000000'), null);
});

test('o rascunho de Campinas v2 envia o prazo e o segundo equipamento só enquanto preenchidos', () => {
  const base = { campinas: false, prazoOpcional: true, equipamento: 'geladeira', defeitos: ['Não liga'],
    marcaModelo: 'Marca de teste', cep: '13010000', cobertura: true, rua: 'Rua de Teste', numero: '10',
    nome: 'Ana', whatsappBruto: '19900000000', aceite: true };
  assert.deepEqual(Object.keys(U.conferir(base)), []);
  assert.equal(U.conferir({ ...base, prazoOpcional: false }).quando, 'Escolha quando você precisa.');
  const escolhido = U.montarPedido({ ...base, quando: 'HOJE', segundoEquipamento: 'Freezer de teste' });
  assert.equal(escolhido.quando, 'HOJE');
  assert.equal(escolhido.segundoEquipamento, 'Freezer de teste');
  const desfeito = U.montarPedido({ ...base, quando: '', segundoEquipamento: ' ' });
  assert.equal(Object.hasOwn(desfeito, 'quando'), false);
  assert.equal(Object.hasOwn(desfeito, 'segundoEquipamento'), false);
});

test('desktop: todas as 20 páginas de equipamento exibem marcas em cards brancos com logos e respiro sobre o banner', () => {
  const equipamentos = paginas().filter(p => p.tipo === 'nacional' || p.tipo === 'campinas');
  assert.equal(equipamentos.length, 20);
  for (const p of equipamentos) {
    const h = ler(p.arquivo);
    const marcas = h.split('id="marcas">')[1]?.split('</section>')[0] ?? '';
    const cards = [...marcas.matchAll(/<strong\b([^>]*)>([\s\S]*?)<\/strong>/g)];
    assert.ok(cards.length >= 5, `${p.arquivo}: esperava ao menos 5 cards em #marcas`);
    let comImg = 0;
    for (const [, attrs, corpo] of cards) {
      assert.match(attrs, /background:#fff/, `${p.arquivo}: card sem fundo branco`);
      const mImg = corpo.match(/src="(\/assets\/marcas\/[^"]+)"/);
      if (mImg) {
        comImg++;
        assert.ok(statSync(join(RAIZ, mImg[1].slice(1))).isFile(), `${p.arquivo}: logo inexistente ${mImg[1]}`);
      }
    }
    assert.ok(comImg >= 4, `${p.arquivo}: esperava ao menos 4 logos em #marcas`);
  }
  const style = ler('style.css');
  assert.match(style, /\.brands strong\{[^}]*display:flex;align-items:center;justify-content:center/);
  assert.match(style, /\.banner\{[^}]*margin-top:104px/);
  assert.match(ler('assets/campinas-computador-v2.css'), /\.wrap\.banner\{margin-top:104px!important;/);
});
