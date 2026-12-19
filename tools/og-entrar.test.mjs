import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

function dimensoesJpeg(buf) {
  assert.equal(buf[0], 0xff, 'assinatura JPEG inválida');
  assert.equal(buf[1], 0xd8, 'assinatura JPEG inválida');
  let i = 2;
  while (i < buf.length) {
    if (buf[i] !== 0xff) throw new Error('marcador JPEG inválido');
    while (buf[i] === 0xff) i++;
    const marcador = buf[i++];
    if (marcador === 0xd9 || marcador === 0xda) break;
    const tam = buf.readUInt16BE(i);
    if ((marcador >= 0xc0 && marcador <= 0xc3) || (marcador >= 0xc5 && marcador <= 0xc7) ||
        (marcador >= 0xc9 && marcador <= 0xcb) || (marcador >= 0xcd && marcador <= 0xcf)) {
      return { height: buf.readUInt16BE(i + 3), width: buf.readUInt16BE(i + 5) };
    }
    i += tam;
  }
  throw new Error('SOF não encontrado no JPEG');
}

test('/entrar/ tem meta tags Open Graph e Twitter apontando para assets/og/entrar.jpg (1200x630)', () => {
  const html = readFileSync(new URL('../entrar/index.html', import.meta.url), 'utf8');
  const urlImg = 'https://oficinadeclientes.com.br/assets/og/entrar.jpg';

  assert.match(html, new RegExp(`<meta property="og:image" content="${urlImg}">`));
  assert.match(html, new RegExp(`<meta property="og:image:secure_url" content="${urlImg}">`));
  assert.match(html, /<meta property="og:image:type" content="image\/jpeg">/);
  assert.match(html, /<meta property="og:image:width" content="1200">/);
  assert.match(html, /<meta property="og:image:height" content="630">/);
  assert.match(html, /<meta property="og:image:alt" content="Instale já o aplicativo e comece a usar sem assinatura">/);
  assert.match(html, /<meta property="og:url" content="https:\/\/oficinadeclientes\.com\.br\/entrar\/">/);
  assert.match(html, /<meta name="twitter:card" content="summary_large_image">/);
  assert.match(html, new RegExp(`<meta name="twitter:image" content="${urlImg}">`));

  const jpg = readFileSync(new URL('../assets/og/entrar.jpg', import.meta.url));
  const { width, height } = dimensoesJpeg(jpg);
  assert.equal(width, 1200);
  assert.equal(height, 630);
});

test('/entrar/ destaca Cadastro como botão principal acima do navegador e do link de download do APK', () => {
  const html = readFileSync(new URL('../entrar/index.html', import.meta.url), 'utf8');
  const cardTec = html.match(/<article class="choice choice-tec">[\s\S]*?<\/article>/)?.[0] || '';
  assert.ok(cardTec, 'card SOU TÉCNICO ausente em entrar/index.html');

  const idxCadastro = cardTec.indexOf('<a class="btn" href="https://portal.oficinadeclientes.com.br/cadastro/" rel="noopener">Cadastre-se como parceiro →</a>');
  const idxNav = cardTec.indexOf('<a class="btn outline oc-navegador" href="https://portal.oficinadeclientes.com.br/partner/painel/" rel="noopener">Entrar pelo navegador →</a>');
  const idxApk = cardTec.indexOf('<a class="cadastro oc-apk" data-publico="tecnico" href="https://portal.oficinadeclientes.com.br/partner/painel/instalar" rel="noopener">Já é parceiro? <u>Baixe o app Android ↓</u></a>');

  assert.ok(idxCadastro !== -1, 'botão principal de cadastro ausente em /entrar/');
  assert.ok(idxNav > idxCadastro, 'botão Entrar pelo navegador deve vir após o cadastro');
  assert.ok(idxApk > idxNav, 'link de download do APK deve vir abaixo dos botões');
});
