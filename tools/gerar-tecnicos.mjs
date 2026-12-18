// Gera /tecnicos/<cidade>/ e os perfis públicos a partir do endpoint do portal.
// Uso: node tools/gerar-tecnicos.mjs [--url URL | --arquivo JSON] [--saida PASTA] [--permitir-vazio]
// Falha (código 1) sem gravar nada se o JSON vier inválido, com campo fora da lista branca, vazio sem
// --permitir-vazio, ou se todos os técnicos recebidos forem rejeitados. Técnico com dado ruim sai com aviso.
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://oficinadeclientes.com.br';
const WHATSAPP = '5519995176568';
const URL_PADRAO = 'https://portal.oficinadeclientes.com.br/api/public/tecnicos?cidade=campinas';
const PORTAL_FOTOS = 'https://portal.oficinadeclientes.com.br/';
const MIN_AVALIACOES = 3; // regra 10: perfil só indexado com 3+ avaliações

export const SERVICOS = {
  'geladeiras': 'Geladeira', 'refrigeracao-comercial': 'Refrigeração comercial', 'camara-fria': 'Câmara fria',
  'maquinas-de-lavar': 'Máquina de lavar', 'lava-e-seca': 'Lava e seca', 'micro-ondas': 'Micro-ondas',
  'adegas': 'Adega', 'bebedouros': 'Bebedouro', 'ar-condicionado': 'Ar-condicionado', 'climatizadores': 'Climatizador'
};

// Lista branca: qualquer campo fora dela derruba a geração (trava de privacidade, regra 10).
const CAMPOS = {
  raiz: ['geradoEm', 'cidade', 'tecnicos'],
  cidade: ['slug', 'nome'],
  tecnico: ['codigo', 'slug', 'primeiroNome', 'nomeExibicao', 'fotoUrl', 'nota', 'avaliacoes', 'servicosFeitos', 'servicos', 'regioes', 'selos', 'fotosTrabalho', 'opinioes'],
  selos: ['verificado', 'empresaVerificada'],
  opiniao: ['nome', 'estrelas', 'texto', 'mes', 'servico']
};

const NOME = /^[\p{L}'-]{2,30}( [\p{L}'-]{2,30})?$/u;
function falha(msg) { throw new Error('dados rejeitados: ' + msg); }
function soCampos(obj, lista, onde) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) falha(onde + ' não é objeto');
  for (const k of Object.keys(obj)) if (!lista.includes(k)) falha(`campo não permitido "${k}" em ${onde}`);
}
const texto = (v, onde, max = 400) => { if (typeof v !== 'string' || !v.trim() || v.length > max) falha(onde + ' inválido'); return v.trim(); };
const foto = (v, onde) => { if (typeof v !== 'string' || !v.startsWith(PORTAL_FOTOS)) falha(onde + ' fora do portal'); return v; };

// Campo fora da lista branca derruba tudo (privacidade). Dado ruim de UM técnico só tira esse técnico;
// opinião ruim só tira a opinião. Nulos do contrato: cidade.nome (lista vazia), nota (sem avaliação aprovada),
// opinião sem nome, texto ou serviço.
export function validar(d, avisos = []) {
  soCampos(d, CAMPOS.raiz, 'raiz');
  soCampos(d.cidade, CAMPOS.cidade, 'cidade');
  if (!/^[a-z0-9-]{2,60}$/.test(d.cidade.slug)) falha('cidade.slug');
  // Atalho: nome vindo do slug perde acento ("sao-paulo" → "Sao Paulo"); só Campinas por enquanto.
  d.cidade.nome = d.cidade.nome == null ? d.cidade.slug.split('-').map(p => p[0].toUpperCase() + p.slice(1)).join(' ') : texto(d.cidade.nome, 'cidade.nome', 80);
  if (!Array.isArray(d.tecnicos)) falha('tecnicos não é lista');
  for (const [i, t] of d.tecnicos.entries()) {
    soCampos(t, CAMPOS.tecnico, `tecnicos[${i}]`);
    soCampos(t.selos, CAMPOS.selos, `tecnicos[${i}].selos`);
    if (t.opinioes != null && !Array.isArray(t.opinioes)) falha(`tecnicos[${i}].opinioes não é lista`);
    for (const [j, op] of (t.opinioes || []).entries()) soCampos(op, CAMPOS.opiniao, `tecnicos[${i}].opinioes[${j}]`);
  }
  const vistos = new Set();
  d.tecnicos = d.tecnicos.filter((t, i) => {
    const o = `tecnicos[${i}]`;
    try {
      if (!/^\d{4}$/.test(t.codigo)) falha(o + '.codigo');
      if (!/^[a-z0-9-]+$/.test(t.slug) || vistos.has(t.slug)) falha(o + '.slug');
      // P9: a API confirma a pessoa e já inclui a empresa no nome público.
      // O primeiro nome de compatibilidade nunca substitui o nome de exibição.
      const primeiro = texto(t.primeiroNome, o + '.primeiroNome', 100);
      const publico = texto(t.nomeExibicao, o + '.nomeExibicao', 225);
      if (!/^\p{L}[\p{L}.'-]*(?: [\p{L}.'-]+)?$/u.test(primeiro)
          || !(publico === primeiro || publico.startsWith(primeiro + ' ') || publico.startsWith(primeiro + ', da '))) {
        falha(o + '.primeiroNome não é só o primeiro nome ou diverge do nome público');
      }
      if (/[<>\p{C}]/u.test(publico) || publico.endsWith(', da')) falha(o + '.nomeExibicao inválido');
      t.nomeExibicao = publico;
      if (t.fotoUrl != null) foto(t.fotoUrl, o + '.fotoUrl');
      for (const k of ['avaliacoes', 'servicosFeitos']) if (!Number.isInteger(t[k]) || t[k] < 0) falha(o + '.' + k);
      if (t.nota === null ? t.avaliacoes > 0 : typeof t.nota !== 'number' || t.nota < 1 || t.nota > 5) falha(o + '.nota');
      if (!Array.isArray(t.servicos) || !t.servicos.length || t.servicos.some(s => !SERVICOS[s])) falha(o + '.servicos');
      if (!Array.isArray(t.regioes) || !t.regioes.length) falha(o + '.regioes');
      t.regioes.forEach((r, j) => texto(r, `${o}.regioes[${j}]`, 60));
      for (const f of t.fotosTrabalho || []) foto(f, o + '.fotosTrabalho');
    } catch (e) { avisos.push(e.message + ' (técnico fora da geração)'); return false; }
    vistos.add(t.slug);
    t.opinioes = (t.opinioes || []).filter((op, j) => {
      const oo = `${o}.opinioes[${j}]`;
      try {
        if (op.nome != null && !NOME.test(op.nome)) op.nome = null; // nome estranho vira "Cliente", não vaza nada
        if (!Number.isInteger(op.estrelas) || op.estrelas < 1 || op.estrelas > 5) falha(oo + '.estrelas');
        op.texto = op.texto == null || op.texto === '' ? null : texto(op.texto, oo + '.texto', 600);
        if (!/^\d{4}-\d{2}$/.test(op.mes)) falha(oo + '.mes');
        if (op.servico != null && !SERVICOS[op.servico]) falha(oo + '.servico');
        return true;
      } catch (e) { avisos.push(e.message + ' (opinião fora da geração)'); return false; }
    });
    return true;
  });
  return d;
}

export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const mes = m => `${MESES[+m.slice(5, 7) - 1]}/${m.slice(0, 4)}`;
const nota = n => n.toFixed(1).replace('.', ',');
// Sem avaliação aprovada a nota vem null: mostra "Novo na Oficina" no lugar das estrelas.
const resumo = t => t.nota == null ? 'Novo na Oficina' : `★ ${nota(t.nota)} · ${t.avaliacoes} ${t.avaliacoes === 1 ? 'avaliação' : 'avaliações'}`;
const estrelas = n => '★'.repeat(n) + '☆'.repeat(5 - n);
export const indexavel = t => t.avaliacoes >= MIN_AVALIACOES;

export function destaque(tecnicos) {
  const c = tecnicos.filter(indexavel).sort((a, b) => b.nota - a.nota || b.avaliacoes - a.avaliacoes);
  return c[0]?.slug ?? null;
}

// Cabeçalho, rodapé e GTM vêm da página /entrar/, para não duplicar código do site.
// Link "Técnicos avaliados" no rodapé: só entra quando a cidade tem ao menos 1 técnico (decisão do coordenador, 03/12).
// Nas páginas fixas o link não está no repo; o gerador põe na cópia publicada.
export const PAGINAS_RODAPE = ['index.html', 'entrar/index.html', 'parceiros/index.html', 'geladeiras/index.html', 'refrigeracao-comercial/index.html',
  'camara-fria/index.html', 'maquinas-de-lavar/index.html', 'lava-e-seca/index.html', 'micro-ondas/index.html', 'adegas/index.html',
  'bebedouros/index.html', 'ar-condicionado/index.html', 'climatizadores/index.html'];
const MARCA_RODAPE = 'Dúvidas frequentes</a>';
export function comLinkTecnicos(html, cidade) {
  const link = `<a href="/tecnicos/${cidade}/">Técnicos avaliados</a>`;
  if (html.includes(link)) return html;
  if (html.split(MARCA_RODAPE).length !== 2) throw new Error('rodapé sem o marcador "' + MARCA_RODAPE + '"');
  return html.replace(MARCA_RODAPE, MARCA_RODAPE + link);
}

function moldura() {
  const s = readFileSync(join(RAIZ, 'entrar/index.html'), 'utf8').replace(/\r\n/g, '\n');
  const corte = (a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw new Error('moldura: ' + a); return s.slice(i, j + b.length); };
  const abs = x => x.replace(/"\.\.\//g, '"/');
  return {
    gtm: corte('<!-- Google Tag Manager -->', '<!-- End Google Tag Manager -->'),
    noscript: corte('<!-- Google Tag Manager (noscript) -->', '<!-- End Google Tag Manager (noscript) -->'),
    header: abs(corte('<header class="oc-header">', '</header>')),
    rodape: abs(s.slice(s.indexOf('<footer class="oc-footer">'), s.indexOf('</body>')))
  };
}

const CSS = `.tec{overflow-wrap:anywhere;background:#f4f5f7;color:#14223a;padding:28px 0 56px}.tec .oc-wrap{max-width:760px}.tec h1{font-size:clamp(26px,4vw,38px);margin:0 0 8px;color:#14223a}.tec .sub{color:#5a6b82;margin:0 0 16px}
.chips{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px}.chips button{height:34px;padding:0 13px;border-radius:17px;border:1px solid #d5dbe3;background:#fff;font-family:inherit;font-weight:600;font-size:13px;color:#14223a;cursor:pointer}.chips button[aria-pressed=true]{background:#14365e;color:#fff;border-color:#14365e}
.card{display:flex;flex-direction:column;gap:6px;background:#fff;border:1px solid #e2e6ec;border-radius:14px;padding:14px;margin-bottom:10px;color:#14223a;text-decoration:none}.card.top{border:2px solid #ffc61a}.card .linha{display:flex;gap:10px;align-items:center}
.av{width:48px;height:48px;border-radius:50%;background:#dce8f7;color:#14365e;font-weight:800;font-size:18px;display:flex;align-items:center;justify-content:center;flex-shrink:0;overflow:hidden}.av img{width:100%;height:100%;object-fit:cover}
.nome{font-size:16px;font-weight:800}.nota{font-size:13px;color:#b8860b;font-weight:700}.nota span,.mut{color:#5a6b82;font-weight:400}.selo{font-size:10px;font-weight:800;color:#14365e;background:#ffc61a;padding:3px 6px;border-radius:5px;margin-left:auto}
.servs{font-size:13px;color:#33425a}.frase{font-size:13px;color:#5a6b82;font-style:italic}.ver{font-size:13px;font-weight:700;color:#14365e}
.perfil-topo{background:#14365e;color:#fff;padding:22px 0}.perfil-topo .oc-wrap{display:flex;gap:14px;align-items:center;max-width:760px}.perfil-topo .av{width:72px;height:72px;font-size:26px;background:#ffc61a}.perfil-topo h1{color:#fff;font-size:24px;margin:0}.perfil-topo p{margin:2px 0;color:#c9d6e8;font-size:14px}.perfil-topo .n{color:#ffc61a;font-weight:700}
.selos{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px}.selos span{font-size:12px;font-weight:700;padding:4px 8px;border-radius:6px;background:#eef1f5;color:#33425a}.selos .ok{background:#e5f4ea;color:#1e6b3a}
.bloco{background:#fff;border-radius:14px;padding:14px;margin-bottom:12px}.bloco h2{font-size:16px;margin:0 0 8px;color:#14223a}.fotos{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:8px}.fotos img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:10px}
.op{padding:10px 0;border-bottom:1px solid #eef1f5}.op:last-child{border:0}.op b{font-size:14px}.op .e{float:right;color:#b8860b;font-size:13px}.op p{margin:4px 0;font-size:14px;color:#33425a}.op small{font-size:12px;color:#8fa0b8;letter-spacing:0;font-weight:400}
.pedir{display:flex;align-items:center;justify-content:center;min-height:52px;border-radius:14px;background:#ffc61a;color:#14365e;font-weight:800;font-size:16px;text-decoration:none;margin:6px 0}.aviso{font-size:12px;color:#5a6b82;text-align:center}.tec.perfil{padding-top:0}.voltar{color:#14365e;font-size:14px;font-weight:600}.vazio{background:#fff;border-radius:14px;padding:20px;text-align:center;color:#5a6b82}`;

function pagina(m, { titulo, descricao, url, indexar, corpo, classe = "tec" }) {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<link rel="preconnect" href="https://www.googletagmanager.com">
<link rel="preconnect" href="https://connect.facebook.net">
${m.gtm}
<meta charset="utf-8"/><meta content="width=device-width,initial-scale=1" name="viewport"/>
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(descricao)}">
<link rel="canonical" href="${url}">
<meta name="robots" content="${indexar ? 'index,follow' : 'noindex,follow'}">
<link href="/assets/logo.webp" rel="icon"/>
<link href="/style.css" rel="stylesheet"/>
<link href="/chrome-v8.css" rel="stylesheet"/>
<style>${CSS}</style>
</head>
<body>
${m.noscript}
${m.header}
<main class="${classe}">
${corpo}
</main>
${m.rodape}</body>
</html>
`;
}

const iniciais = t => t.fotoUrl ? `<img src="${esc(t.fotoUrl)}" alt="" loading="lazy">` : esc(t.nomeExibicao[0].toUpperCase());
const nomesServ = t => t.servicos.map(s => SERVICOS[s]).join(' · ');

export function paginaLista(m, d) {
  const top = destaque(d.tecnicos);
  const cid = d.cidade;
  const usados = Object.keys(SERVICOS).filter(s => d.tecnicos.some(t => t.servicos.includes(s)));
  const ordem = [...d.tecnicos].sort((a, b) => (b.slug === top) - (a.slug === top) || b.nota - a.nota || b.avaliacoes - a.avaliacoes);
  const cards = ordem.map(t => `<a class="card${t.slug === top ? ' top' : ''}" href="/tecnicos/${cid.slug}/${t.slug}/" data-servicos="${t.servicos.join(' ')}">
<div class="linha"><div class="av">${iniciais(t)}</div><div><div class="nome">${esc(t.nomeExibicao)}</div><div class="nota">${resumo(t)} <span>· ${esc(t.regioes[0])}</span></div></div>${t.slug === top ? '<span class="selo">MAIS BEM AVALIADO</span>' : ''}</div>
<span class="servs">${nomesServ(t)}</span>
${t.opinioes.find(o => o.texto) ? `<span class="frase">"${esc(t.opinioes.find(o => o.texto).texto)}"</span>` : ''}
<span class="ver">Ver perfil e pedir atendimento ›</span>
</a>`).join('\n');
  const chips = usados.length > 1 ? `<div class="chips" role="group" aria-label="Filtrar por equipamento"><button type="button" aria-pressed="true" data-f="">Todos</button>${usados.map(s => `<button type="button" aria-pressed="false" data-f="${s}">${SERVICOS[s]}</button>`).join('')}</div>
<script>document.querySelector('.chips').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;this.querySelectorAll('button').forEach(function(x){x.setAttribute('aria-pressed',x===b)});document.querySelectorAll('.card').forEach(function(c){c.hidden=b.dataset.f&&c.dataset.servicos.split(' ').indexOf(b.dataset.f)<0})});</script>` : '';
  const corpo = `<div class="oc-wrap">
<h1>Técnicos avaliados em ${esc(cid.nome)}</h1>
<p class="sub">Todos com cadastro conferido pela Oficina. Escolha pelo que os clientes dizem e peça o atendimento por aqui.</p>
${d.tecnicos.length ? chips + '\n' + cards : '<div class="vazio">Em breve, os técnicos parceiros avaliados da sua região aparecem aqui.</div>'}
</div>`;
  return pagina(m, {
    titulo: `Técnicos avaliados em ${cid.nome} | Oficina de Clientes`,
    descricao: `Técnicos parceiros com cadastro conferido pela Oficina de Clientes em ${cid.nome}, com avaliações de clientes.`,
    url: `${SITE}/tecnicos/${cid.slug}/`, indexar: d.tecnicos.some(indexavel), corpo
  });
}

export function linkPedido(t) {
  const msg = `Olá! Vi o perfil do técnico ${t.nomeExibicao} (código ${t.codigo}) no site e quero ser atendido por ele.`;
  return `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}`;
}

export function paginaPerfil(m, d, t) {
  const cid = d.cidade;
  const ops = t.opinioes.map(o => `<div class="op"><b>${esc(o.nome ?? 'Cliente')}</b><span class="e" aria-label="${o.estrelas} de 5">${estrelas(o.estrelas)}</span>${o.texto ? `<p>${esc(o.texto)}</p>` : ''}<small>${mes(o.mes)}${o.servico ? ' · ' + SERVICOS[o.servico].toLowerCase() : ''}</small></div>`).join('\n');
  const corpo = `<section class="perfil-topo"><div class="oc-wrap"><div class="av">${iniciais(t)}</div><div>
<h1>${esc(t.nomeExibicao)}</h1><p>Técnico parceiro da Oficina · ${t.regioes.map(esc).join(' e ')}</p><p class="n">${resumo(t)}</p></div></div></section>
<div class="oc-wrap" style="padding-top:14px">
<div class="selos">${t.selos.verificado ? '<span class="ok">✓ Cadastro conferido pela Oficina</span>' : ''}${t.selos.empresaVerificada ? '<span>Empresa verificada</span>' : ''}${t.servicosFeitos ? `<span>${t.servicosFeitos} serviços feitos</span>` : ''}</div>
<section class="bloco"><h2>Atende</h2><span class="servs">${nomesServ(t)}</span>${t.fotosTrabalho?.length ? `<div class="fotos">${t.fotosTrabalho.slice(0, 6).map(f => `<img src="${esc(f)}" alt="Foto de serviço" loading="lazy">`).join('')}</div>` : ''}</section>
<section class="bloco" id="avaliacoes"><h2>Avaliações</h2>${ops || '<p class="mut">Ainda sem avaliações publicadas.</p>'}</section>
<a class="pedir" data-defeito="pedido-direto" href="${linkPedido(t)}" rel="noopener noreferrer" target="_blank">Quero ser atendido pelo ${esc(t.nomeExibicao)}</a>
<p class="aviso">A Oficina recebe o seu pedido pelo WhatsApp e passa para o ${esc(t.nomeExibicao)}. Fotos e avaliações conferidas pela Oficina.</p>
<p><a class="voltar" href="/tecnicos/${cid.slug}/">‹ Ver todos os técnicos de ${esc(cid.nome)}</a></p>
</div>`;
  return pagina(m, {
    titulo: `${t.nomeExibicao}, técnico em ${cid.nome} | Oficina de Clientes`,
    descricao: `${t.nomeExibicao}: técnico parceiro com cadastro conferido em ${t.regioes.join(', ')}. ${nomesServ(t)}.${t.nota == null ? '' : ` Nota ${nota(t.nota)}.`}`,
    url: `${SITE}/tecnicos/${cid.slug}/${t.slug}/`, indexar: indexavel(t), corpo, classe: "tec perfil"
  });
}

// Sitemap = URLs fixas do sitemap.xml do repo + lista e perfis indexáveis.
export function sitemap(base, d) {
  const data = (d.geradoEm || new Date().toISOString()).slice(0, 10);
  const fixos = [...base.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x => x[1]).filter(u => !u.includes('/tecnicos/'));
  const novos = d.tecnicos.some(indexavel) ? [`${SITE}/tecnicos/${d.cidade.slug}/`, ...d.tecnicos.filter(indexavel).map(t => `${SITE}/tecnicos/${d.cidade.slug}/${t.slug}/`)] : [];
  const lastmod = new Map([...base.matchAll(/<loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod>/g)].map(x => [x[1], x[2]]));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...fixos, ...novos].map(u => `  <url><loc>${u}</loc><lastmod>${lastmod.get(u) || data}</lastmod></url>`).join('\n')}\n</urlset>\n`;
}

export function gerar(d, saida, { permitirVazio = false, avisos = [] } = {}) {
  const recebidos = Array.isArray(d.tecnicos) ? d.tecnicos.length : 0;
  validar(d, avisos);
  if (recebidos && !d.tecnicos.length) falha('todos os técnicos foram rejeitados: ' + avisos.join('; '));
  if (!d.tecnicos.length && !permitirVazio) falha('lista vazia (use --permitir-vazio para publicar "em breve")');
  const m = moldura();
  const comTecnicos = d.tecnicos.length > 0;
  if (comTecnicos) m.rodape = comLinkTecnicos(m.rodape, d.cidade.slug);
  const arquivos = new Map();
  arquivos.set(`tecnicos/${d.cidade.slug}/index.html`, paginaLista(m, d));
  for (const t of d.tecnicos) arquivos.set(`tecnicos/${d.cidade.slug}/${t.slug}/index.html`, paginaPerfil(m, d, t));
  if (comTecnicos) for (const p of PAGINAS_RODAPE) arquivos.set(p, comLinkTecnicos(readFileSync(join(RAIZ, p), 'utf8'), d.cidade.slug));
  arquivos.set('sitemap.xml', sitemap(readFileSync(join(RAIZ, 'sitemap.xml'), 'utf8'), d));
  // Só grava depois de tudo gerado: erro no meio não deixa pasta pela metade.
  rmSync(join(saida, 'tecnicos', d.cidade.slug), { recursive: true, force: true });
  for (const [f, html] of arquivos) { mkdirSync(dirname(join(saida, f)), { recursive: true }); writeFileSync(join(saida, f), html); }
  return [...arquivos.keys()];
}

async function principal() {
  const a = process.argv.slice(2), arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : undefined; };
  let d;
  if (arg('--arquivo')) d = JSON.parse(readFileSync(arg('--arquivo'), 'utf8'));
  else {
    const r = await fetch(arg('--url') || URL_PADRAO, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error('endpoint respondeu ' + r.status);
    d = await r.json();
  }
  const avisos = [];
  const feitos = gerar(d, arg('--saida') || RAIZ, { permitirVazio: a.includes('--permitir-vazio'), avisos });
  for (const x of avisos) console.log('::warning::' + x); // aparece no resumo do Actions
  console.log(`gerados ${feitos.length} arquivos (${d.tecnicos.length} técnicos, ${d.tecnicos.filter(indexavel).length} indexáveis)`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  principal().catch(e => { console.error('ERRO:', e.message); process.exit(1); });
}
