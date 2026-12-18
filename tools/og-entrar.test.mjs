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
