// Gerador da seção /artigos/ da Oficina de Clientes.
// Converte os arquivos Markdown em tools/artigos/ (ou --origem <pasta>) em HTML estático:
//   - artigos/index.html (listagem com destaque, busca, pílulas e paginação 9/pág)
//   - artigos/<slug>/index.html (página individual com sumário sticky, EM RESUMO, FAQ, JSON-LD, 3 relacionados e CTA)
//   - atualiza sitemap.xml preservando as demais URLs (use --sem-sitemap para pular)
// Uso: node tools/gerar-artigos.mjs [--origem pasta] [--saida pasta] [--conferir] [--sem-sitemap]
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EQUIPAMENTOS, WHATSAPP, WHATSAPP_VISIVEL } from './formulario/dados.mjs';
import { secaoFormulario } from './aplicar-formulario.mjs';
import { medidas } from './dimensoes-imagens.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(HERE, '..');
const ORIGEM_PADRAO = join(HERE, 'artigos');
const BASE_URL = 'https://oficinadeclientes.com.br';

const CATEGORIAS = {
  'Geladeiras': {
    slug: 'geladeiras',
    rota: '/geladeiras/',
    servico: 'Conserto de geladeira',
    capa: '/assets/geladeira.webp',
    capaAlt: 'Geladeira residencial',
    og: '/assets/og/geladeiras.jpg',
    ctaLabel: 'Ver atendimento para geladeiras →',
  },
  'Ar-condicionado': {
    slug: 'ar-condicionado',
    rota: '/ar-condicionado/',
    servico: 'Conserto de ar-condicionado',
    capa: '/assets/ar-condicionado.webp',
    capaAlt: 'Aparelho de ar-condicionado residencial',
    og: '/assets/og/ar-condicionado.jpg',
    ctaLabel: 'Ver atendimento para ar-condicionado →',
  },
  'Máquinas de lavar': {
    slug: 'maquinas-de-lavar',
    rota: '/maquinas-de-lavar/',
    servico: 'Conserto de máquina de lavar',
    capa: '/assets/maquinas-de-lavar.webp',
    capaAlt: 'Máquina de lavar roupas',
    og: '/assets/og/maquinas-de-lavar.jpg',
    ctaLabel: 'Ver atendimento para máquina de lavar →',
  },
  'Lava e seca': {
    slug: 'lava-e-seca',
    rota: '/lava-e-seca/',
    servico: 'Conserto de lava e seca',
    capa: '/assets/lava-e-seca.webp',
    capaAlt: 'Máquina lava e seca',
    og: '/assets/og/lava-e-seca.jpg',
    ctaLabel: 'Ver atendimento para lava e seca →',
  },
  'Micro-ondas': {
    slug: 'micro-ondas',
    rota: '/micro-ondas/',
    servico: 'Conserto de micro-ondas',
    capa: '/assets/micro-ondas.webp',
    capaAlt: 'Forno de micro-ondas',
    og: '/assets/og/micro-ondas.jpg',
    ctaLabel: 'Ver atendimento para micro-ondas →',
  },
  'Adegas': {
    slug: 'adegas',
    rota: '/adegas/',
    servico: 'Conserto de adega climatizada',
    capa: '/assets/adegas.webp',
    capaAlt: 'Adega climatizada',
    og: '/assets/og/adegas.jpg',
    ctaLabel: 'Ver atendimento para adegas →',
  },
  'Bebedouros': {
    slug: 'bebedouros',
    rota: '/bebedouros/',
    servico: 'Conserto de bebedouro',
    capa: '/assets/bebedouros.webp',
    capaAlt: 'Bebedouro',
    og: '/assets/og/bebedouros.jpg',
    ctaLabel: 'Ver atendimento para bebedouros →',
  },
  'Câmara fria': {
    slug: 'camara-fria',
    rota: '/camara-fria/',
    servico: 'Manutenção e conserto de câmara fria',
    capa: '/assets/camara-fria.webp',
    capaAlt: 'Câmara fria',
    og: '/assets/og/camara-fria.jpg',
    ctaLabel: 'Ver atendimento para câmara fria →',
  },
  'Climatizadores': {
    slug: 'climatizadores',
    rota: '/climatizadores/',
    servico: 'Conserto de climatizador',
    capa: '/assets/climatizadores.webp',
    capaAlt: 'Climatizador',
    og: '/assets/og/climatizadores.jpg',
    ctaLabel: 'Ver atendimento para climatizadores →',
  },
  'Refrigeração comercial': {
    slug: 'refrigeracao-comercial',
    rota: '/refrigeracao-comercial/',
    servico: 'Conserto de refrigeração comercial',
    capa: '/assets/refrigeracao-comercial.webp',
    capaAlt: 'Equipamento de refrigeração comercial',
    og: '/assets/og/refrigeracao-comercial.jpg',
    ctaLabel: 'Ver atendimento para refrigeração comercial →',
  },
  'Guias gerais': {
    slug: 'guias-gerais',
    rota: '/#servicos',
    servico: 'Todos os serviços',
    capa: '/assets/og/home.jpg',
    capaAlt: 'Assistência técnica da Oficina de Clientes para casa e negócio',
    og: '/assets/og/home.jpg',
    ctaLabel: 'Ver todos os serviços →',
    formularioTipo: 'home',
  },
  'Para técnicos': {
    slug: 'para-tecnicos',
    rota: '/parceiros/',
    servico: 'Seja técnico parceiro',
    capa: '/assets/og/parceiros.jpg',
    capaAlt: 'Técnico parceiro da Oficina de Clientes',
    og: '/assets/og/parceiros.jpg',
    ctaLabel: 'Conhecer a parceria →',
    formularioTipo: 'parceiro',
  },
};

const EQUIPAMENTO_POR_PASTA = Object.fromEntries(
  Object.entries(EQUIPAMENTOS).map(([id, item]) => [item.pasta, id]),
);

const ORDEM_EDITORIAL = [
  'geladeira-nao-gela-embaixo',
  'geladeira-liga-mas-nao-gela',
  'quanto-custa-colocar-gas-na-geladeira',
  'motor-de-geladeira-queimado-tem-conserto',
  'geladeira-estalando-ou-liga-e-desliga',
  'conserto-de-placa-eletronica-de-geladeira',
  'geladeira-congelando-tudo',
  'geladeira-vazando-agua-ou-suando',
  'geladeira-formando-muito-gelo',
  'geladeira-fazendo-barulho-estranho',
];

const SVG_WA = '<svg aria-hidden="true" class="oc-wa-icon" viewbox="0 0 24 24"><path d="M17.47 14.38c-.3-.15-1.78-.88-2.06-.98-.27-.1-.47-.15-.67.15-.2.3-.77.98-.94 1.18-.18.2-.35.22-.65.07-.3-.15-1.27-.47-2.42-1.5-.89-.8-1.49-1.78-1.67-2.08-.17-.3-.02-.46.13-.61.14-.13.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.38-.03-.53-.07-.15-.67-1.63-.92-2.23-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.53.07-.8.37-.28.3-1.05 1.02-1.05 2.5s1.08 2.9 1.23 3.1c.15.2 2.12 3.23 5.13 4.53.71.31 1.27.49 1.71.63.72.23 1.37.2 1.88.12.57-.09 1.78-.73 2.03-1.43.25-.7.25-1.3.18-1.43-.08-.12-.28-.2-.58-.35ZM12.02 2a9.96 9.96 0 0 0-8.62 14.94L2 22l5.2-1.36A10 10 0 1 0 12.02 2Zm0 18.15a8.15 8.15 0 0 1-4.16-1.14l-.3-.18-3.08.81.82-3-.2-.31a8.15 8.15 0 1 1 6.92 3.82Z" fill="currentColor"></path></svg>';
const SVG_ALERTA = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';
const SVG_LUPA = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>';

const GTM_HEAD = `<link rel="preconnect" href="https://www.googletagmanager.com">
<!-- Google Tag Manager -->
<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','GTM-TJB9ZRHP');</script>
<!-- End Google Tag Manager -->`;

const GTM_BODY = `<!-- Google Tag Manager (noscript) -->
<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=GTM-TJB9ZRHP"
height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>
<!-- End Google Tag Manager (noscript) -->`;

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function slugify(s) {
  return String(s)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function formatarData(iso) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

function stripMd(s) {
  return String(s)
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function inlineMd(s) {
  let out = esc(s);
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => {
    const safeUrl = url.trim();
    const externo = /^https?:\/\//i.test(safeUrl);
    const extra = externo ? ' rel="noopener noreferrer" target="_blank"' : '';
    return `<a href="${safeUrl}"${extra}>${label}</a>`;
  });
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  return out;
}

function parseFrontmatter(raw) {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) throw new Error('Arquivo Markdown sem frontmatter YAML.');
  const meta = {};
  const lines = m[1].split(/\r?\n/);
  let listKey = null;
  for (const line of lines) {
    if (!line.trim()) continue;
    const item = line.match(/^\s+-\s+(.*)$/);
    if (item && listKey) {
      meta[listKey].push(item[1].trim().replace(/^"(.*)"$/, '$1').replace(/\\"/g, '"'));
      continue;
    }
    listKey = null;
    const kv = line.match(/^([a-zA-Z0-9_]+):\s*(.*)$/);
    if (!kv) continue;
    const [, k, vRaw] = kv;
    const v = vRaw.trim();
    if (v === '') {
      meta[k] = [];
      listKey = k;
    } else {
      meta[k] = v.replace(/^"(.*)"$/, '$1').replace(/^'(.*)'$/, '$1').replace(/\\"/g, '"');
    }
  }
  return { meta, body: m[2].replace(/\r\n/g, '\n').trim() };
}

function extrairCtaFinal(body) {
  let texto = body;
  let disclaimer = 'Este conteúdo é informativo e não substitui a avaliação de um técnico. Não abra painéis internos nem mexa em fios, gás ou motor.';
  let ctaTitulo = 'Precisa de ajuda com o seu equipamento?';
  let ctaTexto = 'Conte o que está acontecendo pelo WhatsApp e conectamos você a um técnico parceiro da sua região para avaliar e passar o orçamento.';
  let ctaBotao = 'Falar no WhatsApp';

  // Formato G6-G10: termina com "## ... WhatsApp ..." + "---" + "*Este conteúdo...*"
  const discMatch = texto.match(/\n---\n+\*([^*]+)\*\s*$/);
  if (discMatch) {
    disclaimer = discMatch[1].trim();
    texto = texto.slice(0, discMatch.index).trim();
  }

  const h2Wa = texto.match(/\n##\s+([^\n]*WhatsApp[^\n]*)\n([\s\S]*)$/);
  if (h2Wa && !/\n##\s/.test(h2Wa[2])) {
    ctaTitulo = stripMd(h2Wa[1]);
    const bloco = h2Wa[2].trim();
    const linhas = bloco.split('\n').map(l => l.trim()).filter(Boolean);
    const desc = [];
    for (const l of linhas) {
      const btn = l.match(/^\*\*\[([^\]]+)\](?:\([^)]*\))?\*\*/);
      if (btn) {
        ctaBotao = btn[1].replace(/\s*[:—–]\s*.+$/, '').trim() || 'Falar no WhatsApp';
      } else if (!/atendimento com `data-defeito/i.test(l)) {
        desc.push(stripMd(l));
      }
    }
    if (desc.length) ctaTexto = desc.join(' ');
    texto = texto.slice(0, h2Wa.index).trim();
  } else {
    // Formato G1-G5 e Para técnicos: termina com "\n---\n\n**Título**\nTexto..."
    const sepMatch = texto.match(/\n---\n+([\s\S]*)$/);
    if (sepMatch && /WhatsApp|\/parceiros\//i.test(sepMatch[1])) {
      const linhas = sepMatch[1].trim().split('\n').map(l => l.trim()).filter(Boolean);
      const desc = [];
      for (const l of linhas) {
        const btn = l.match(/^\*\*\[([^\]]+)\]\*\*$/);
        const tit = l.match(/^\*\*([^*]+)\*\*$/);
        if (btn) {
          ctaBotao = btn[1].replace(/\s*[:—–]\s*.+$/, '').trim() || 'Falar no WhatsApp';
        } else if (tit && desc.length === 0 && ctaTitulo === 'Precisa de ajuda com o seu equipamento?') {
          ctaTitulo = tit[1].replace(/\.$/, '').trim();
        } else {
          desc.push(stripMd(l));
        }
      }
      if (desc.length) ctaTexto = desc.join(' ');
      texto = texto.slice(0, sepMatch.index).trim();
    }
  }

  return { bodySemCta: texto, ctaTitulo, ctaTexto, ctaBotao, disclaimer };
}

function extrairFaq(body) {
  const m = body.match(/\n##\s+Perguntas frequentes\s*\n([\s\S]*)$/);
  if (!m) return { corpo: body, faqs: [] };
  const corpo = body.slice(0, m.index).trim();
  const bloco = m[1].trim();
  const faqs = [];
  const partes = bloco.split(/\n(?=###\s+)/);
  for (const p of partes) {
    const hm = p.match(/^###\s+(.+)\n+([\s\S]+)$/);
    if (!hm) continue;
    const pergunta = stripMd(hm[1]);
    const resposta = hm[2].trim().split(/\n+/).map(l => stripMd(l)).join(' ');
    faqs.push({ pergunta, resposta });
  }
  return { corpo, faqs };
}

function renderTabela(linhas) {
  const parseRow = l => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
  const head = parseRow(linhas[0]);
  const rows = linhas.slice(2).map(parseRow);
  const ths = head.map(c => `<th>${inlineMd(c)}</th>`).join('');
  const trs = rows.map(r => `<tr>${r.map(c => `<td>${inlineMd(c)}</td>`).join('')}</tr>`).join('');
  return `<div class="art-tabela-wrap"><table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></div>`;
}

function renderBlockquote(texto, catInfo) {
  const limpo = texto.trim();
  if (/^\*\*Aviso de (?:segurança|alta tensão)/i.test(limpo)) {
    return `<aside class="art-aviso" role="note">${SVG_ALERTA}<p>${inlineMd(limpo)}</p></aside>`;
  }
  if (limpo.includes(`(${catInfo.rota})`) || /\(\/(?:[a-z0-9-]+\/)*#[a-z-]+\)|\(\/(?:[a-z0-9-]+\/)+\)/.test(limpo)) {
    if (catInfo.formularioTipo === 'parceiro') {
      return `<aside class="art-cta-meio"><p>${inlineMd(limpo)}</p><a class="art-btn-inline" href="/parceiros/">Conhecer a parceria →</a></aside>`;
    }
    return `<aside class="art-cta-meio"><p>${inlineMd(limpo)}</p><a class="art-btn-inline" href="#formulario">Solicitar atendimento →</a></aside>`;
  }
  return `<aside class="art-nota" role="note"><p>${inlineMd(limpo)}</p></aside>`;
}

function renderMarkdown(md, catInfo) {
  const lines = md.split('\n');
  const html = [];
  const sumario = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }

    // H1 é renderizado no topo do artigo
    if (/^#\s+/.test(line)) { i++; continue; }

    // H2
    const h2 = line.match(/^##\s+(.+)$/);
    if (h2) {
      const raw = h2[1].trim();
      const numMatch = raw.match(/^(\d+\.)\s+(.+)$/);
      const labelLimpo = stripMd(raw);
      const id = slugify(labelLimpo);
      sumario.push({ id, label: labelLimpo });
      if (numMatch) {
        html.push(`<h2 id="${id}"><span class="art-h2-num">${esc(numMatch[1])}</span>${inlineMd(numMatch[2])}</h2>`);
      } else {
        html.push(`<h2 id="${id}">${inlineMd(raw)}</h2>`);
      }
      i++;
      continue;
    }

    // H3
    const h3 = line.match(/^###\s+(.+)$/);
    if (h3) {
      html.push(`<h3>${inlineMd(h3[1].trim())}</h3>`);
      i++;
      continue;
    }

    // Blockquote
    if (/^>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        buf.push(lines[i].replace(/^>\s?/, ''));
        i++;
      }
      html.push(renderBlockquote(buf.join(' '), catInfo));
      continue;
    }

    // Tabela
    if (line.trim().startsWith('|') && i + 1 < lines.length && /^\|[\s:-]+\|/.test(lines[i + 1].trim())) {
      const buf = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        buf.push(lines[i]);
        i++;
      }
      html.push(renderTabela(buf));
      continue;
    }

    // Lista não ordenada
    if (/^[-*]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i])) {
        items.push(`<li>${inlineMd(lines[i].replace(/^[-*]\s+/, '').trim())}</li>`);
        i++;
      }
      html.push(`<ul>${items.join('')}</ul>`);
      continue;
    }

    // Lista ordenada
    if (/^\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
        items.push(`<li>${inlineMd(lines[i].replace(/^\d+\.\s+/, '').trim())}</li>`);
        i++;
      }
      html.push(`<ol>${items.join('')}</ol>`);
      continue;
    }

    // Separador horizontal solto
    if (/^---+$/.test(line.trim())) { i++; continue; }

    // Parágrafo
    const buf = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,3}\s+|>\s?|[-*]\s+|\d+\.\s+|---+$|\|)/.test(lines[i])
    ) {
      buf.push(lines[i].trim());
      i++;
    }
    html.push(`<p>${inlineMd(buf.join(' '))}</p>`);
  }

  return { html: html.join('\n'), sumario };
}

function headerHtml() {
  const waHref = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent('Olá! Gostaria de solicitar atendimento da Oficina de Clientes.')}`;
  return `<header class="oc-header"><div class="oc-wrap oc-nav"><a class="oc-brand" href="/#inicio"><img alt="Oficina de Clientes" src="/assets/logo.webp" width="192" height="192"/><b>Oficina de<br/> Clientes</b></a><button aria-expanded="false" aria-label="Abrir menu" class="oc-menu" type="button">☰</button><nav aria-label="Navegação institucional" class="oc-links"><a href="/#servicos">Serviços</a><a href="/#como">Como funciona</a><a href="/#duvidas">Dúvidas</a><a href="/artigos/" aria-current="page">Artigos</a><a href="/entrar/">Entrar</a><a class="oc-btn" href="${waHref}" rel="noopener noreferrer" target="_blank">${SVG_WA} Solicitar atendimento →</a></nav></div></header>`;
}

function footerHtml() {
  return `<footer class="oc-footer"><div class="oc-wrap oc-footer-main oc-footer-v4"><div class="oc-footer-desc"><a class="oc-brand" href="/"><img alt="Oficina de Clientes" src="/assets/logo.webp" width="192" height="192"/><b>Oficina de Clientes</b></a><p>Conectamos clientes a profissionais parceiros para conserto e manutenção de equipamentos.</p></div><div class="oc-footer-links"><b>Para clientes</b><a href="/#servicos">Todos os serviços</a><a href="/#como">Como funciona</a><a href="/#duvidas">Dúvidas frequentes</a><a href="/artigos/">Artigos</a><a href="/sobre/">Sobre</a></div><div class="oc-footer-links"><b>Para técnicos</b><a href="/parceiros/">Seja parceiro</a><a href="/entrar/">Entrar</a></div><div class="oc-footer-links"><b>Fale conosco</b><a href="tel:+${WHATSAPP}">Telefone: ${WHATSAPP_VISIVEL}</a><a href="mailto:atendimento@oficinadeclientes.com.br">atendimento@oficinadeclientes.com.br</a></div></div><div class="oc-wrap oc-footer-bottom">© 2026 Oficina de Clientes. Todos os direitos reservados.<span class="oc-cnpj">Oficina de Clientes • CNPJ: 57.046.978/0001-01</span><span class="oc-legal"><a href="https://portal.oficinadeclientes.com.br/politica-de-privacidade">Política de Privacidade</a><a href="https://portal.oficinadeclientes.com.br/termos-de-uso">Termos de Uso</a></span></div></footer>`;
}

function waFlutuanteHtml(mensagem, defeito) {
  const href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(mensagem)}`;
  const attrDef = defeito ? ` data-defeito="${esc(defeito)}"` : '';
  return `<a aria-label="Fale conosco pelo WhatsApp" class="oc-wa" href="${href}"${attrDef} rel="noopener noreferrer" target="_blank">${SVG_WA}</a>`;
}

function infoImagem(caminhoWeb, raiz) {
  const rel = caminhoWeb.replace(/^\//, '');
  const abs = join(raiz, ...rel.split('/'));
  if (!existsSync(abs)) return { w: 1200, h: 675, contain: false };
  const buf = readFileSync(abs);
  const m = medidas(buf);
  if (!m) return { w: 1200, h: 675, contain: false };
  const temAlpha = buf.length > 20 && buf.toString('ascii', 12, 16) === 'VP8X' && Boolean(buf[20] & 0x10);
  return { w: m.w, h: m.h, contain: m.h > m.w || temAlpha };
}

function renderCard(art, lazy = true) {
  const cat = art.catInfo;
  const img = art.imgInfo;
  const busca = `${art.meta.titulo} ${art.meta.meta_description} ${art.meta.palavra_chave || ''} ${art.meta.categoria} ${art.meta.data_defeito || ''}`;
  const load = lazy ? ' loading="lazy"' : '';
  return `<a class="art-card" href="/artigos/${esc(art.meta.slug)}/" data-categoria="${esc(cat.slug)}" data-busca="${esc(busca)}">
  <div class="art-media art-card-media${img.contain ? ' is-contain' : ''}"><img src="${esc(art.capa)}" alt="${esc(art.capaAlt)}" width="${img.w}" height="${img.h}"${load}/></div>
  <div class="art-card-body">
    <span class="art-tag">${esc(art.meta.categoria)}</span>
    <h3>${esc(art.meta.titulo)}</h3>
    <p>${esc(art.meta.meta_description)}</p>
    <span class="art-card-link">Leia o artigo →</span>
  </div>
</a>`;
}

export function tituloSeo(titulo, titleSeo) {
  const explicito = String(titleSeo || '').trim();
  if (explicito) return explicito;
  const base = String(titulo || '').trim();
  const sufixoLongo = ' | Oficina de Clientes';
  const sufixoCurto = ' | Oficina';

  if (base.length + sufixoLongo.length <= 60) return base + sufixoLongo;
  if (base.length + sufixoCurto.length <= 60) return base + sufixoCurto;
  if (base.length <= 60) return base;

  const cortePontuacao = base.match(/^([^:?—–]+[:?])(?:\s+|$)/);
  if (cortePontuacao) {
    const parte = cortePontuacao[1].replace(/:$/, '').trim();
    if (parte.length >= 20) {
      if (parte.length + sufixoLongo.length <= 60) return parte + sufixoLongo;
      if (parte.length + sufixoCurto.length <= 60) return parte + sufixoCurto;
      if (parte.length <= 60) return parte;
    }
  }

  let cortado = base.slice(0, 61);
  const ultimoEspaco = cortado.lastIndexOf(' ');
  cortado = ultimoEspaco >= 20 ? cortado.slice(0, ultimoEspaco) : base.slice(0, 60);
  cortado = cortado.replace(/[\s,:;—–-]+$/, '').trim();
  while (/\s+(?:d[aoe]s?|n[ao]s?|em|a|as|o|os|e|ou|para|com|sem|por|que|um|uma)$/i.test(cortado) && cortado.length > 24) {
    cortado = cortado.replace(/\s+\S+$/, '').replace(/[\s,:;—–-]+$/, '').trim();
  }
  return cortado;
}

function renderPaginaArtigo(art, todos) {
  const { meta, catInfo, imgInfo, ogImgInfo, capa, capaAlt, og, htmlCorpo, sumario, faqs, ctaTitulo, ctaTexto, ctaBotao, disclaimer, introResumo } = art;
  const url = `${BASE_URL}/artigos/${meta.slug}/`;
  const titleTag = tituloSeo(meta.titulo, meta.title_seo);
  const ogImg = `${BASE_URL}${og}`;
  const ogTipo = og.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
  const dataFmt = formatarData(meta.data);
  const defeito = meta.data_defeito || 'geral';

  const sumarioCompleto = [...sumario];
  if (faqs.length) sumarioCompleto.push({ id: 'perguntas-frequentes', label: 'Perguntas frequentes' });

  const sumarioItens = sumarioCompleto.map(s => `<li><a href="#${esc(s.id)}">${esc(s.label)}</a></li>`).join('');

  const resumoHtml = Array.isArray(meta.em_resumo) && meta.em_resumo.length
    ? `<aside class="art-resumo" aria-label="Em resumo"><p class="art-resumo-rotulo">Em resumo</p><ul>${meta.em_resumo.map(p => `<li>${inlineMd(p)}</li>`).join('')}</ul></aside>`
    : '';

  const faqHtml = faqs.length
    ? `<section class="art-faq" aria-labelledby="perguntas-frequentes"><h2 id="perguntas-frequentes">Perguntas frequentes</h2><div class="art-faq-lista">${faqs.map(f => `<details><summary>${esc(f.pergunta)}</summary><p>${esc(f.resposta)}</p></details>`).join('')}</div></section>`
    : '';

  // 3 relacionados da mesma categoria (rotacionando deterministicamente)
  const mesmaCat = todos.filter(x => x.meta.categoria === meta.categoria && x.meta.slug !== meta.slug);
  const idx = todos.findIndex(x => x.meta.slug === meta.slug);
  const relacionados = [];
  for (let k = 0; k < mesmaCat.length && relacionados.length < 3; k++) {
    relacionados.push(mesmaCat[(idx + k) % mesmaCat.length]);
  }
  const relHtml = relacionados.length
    ? `<section class="art-rel-sec" aria-labelledby="art-rel-titulo"><div class="art-wrap-narrow"><h2 class="art-rel-titulo" id="art-rel-titulo">Leia também</h2><div class="art-grid">${relacionados.map(r => renderCard(r, true)).join('\n')}</div></div></section>`
    : '';

  const ehHome = catInfo.formularioTipo === 'home';
  const ehParceiro = catInfo.formularioTipo === 'parceiro';
  const waMsg = ehParceiro
    ? `Olá! Sou técnico, li o artigo "${meta.titulo}" e quero saber mais sobre a parceria com a Oficina de Clientes.`
    : ehHome
      ? `Olá! Li o artigo "${meta.titulo}" e gostaria de solicitar atendimento da Oficina de Clientes.`
      : `Olá! Li o artigo "${meta.titulo}" e preciso de atendimento para ${catInfo.servico.toLowerCase()} (${defeito}).`;
  const waHref = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(waMsg)}`;
  let formularioHtml;
  if (ehParceiro) {
    formularioHtml = '';
  } else if (ehHome) {
    formularioHtml = secaoFormulario({ tipo: 'home' }, waHref);
  } else {
    const equipId = EQUIPAMENTO_POR_PASTA[catInfo.slug];
    if (!equipId) throw new Error(`Equipamento do formulário não encontrado para a categoria "${meta.categoria}" (${catInfo.slug}).`);
    formularioHtml = secaoFormulario({ tipo: 'nacional', equipamento: equipId }, waHref);
  }
  const disclaimerFinal = ehParceiro
    ? 'Este conteúdo é informativo e voltado a técnicos e empresas de assistência técnica. A Oficina de Clientes não promete faturamento nem contratação garantida; avaliação, orçamento e serviço são combinados diretamente entre técnico e cliente.'
    : disclaimer;

  const graph = [
    {
      '@type': 'Article',
      headline: meta.titulo,
      description: meta.meta_description,
      image: [ogImg],
      datePublished: meta.data,
      dateModified: meta.data,
      inLanguage: 'pt-BR',
      author: {
        '@type': 'Organization',
        name: meta.autor || 'Equipe Oficina de Clientes',
        url: `${BASE_URL}/sobre/`,
      },
      publisher: {
        '@type': 'Organization',
        '@id': `${BASE_URL}/#organizacao`,
        name: 'Oficina de Clientes',
        url: `${BASE_URL}/`,
        taxID: '57.046.978/0001-01',
        logo: { '@type': 'ImageObject', url: `${BASE_URL}/assets/logo.webp` },
      },
      mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Início', item: `${BASE_URL}/` },
        { '@type': 'ListItem', position: 2, name: 'Artigos', item: `${BASE_URL}/artigos/` },
        { '@type': 'ListItem', position: 3, name: meta.categoria, item: `${BASE_URL}/artigos/?categoria=${catInfo.slug}` },
        { '@type': 'ListItem', position: 4, name: meta.titulo, item: url },
      ],
    },
  ];
  if (faqs.length) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: faqs.map(f => ({
        '@type': 'Question',
        name: f.pergunta,
        acceptedAnswer: { '@type': 'Answer', text: f.resposta },
      })),
    });
  }
  const jsonLd = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
${GTM_HEAD}
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>${esc(titleTag)}</title>
<meta name="description" content="${esc(meta.meta_description)}"/>
<meta name="robots" content="index,follow"/>
<link rel="icon" href="/assets/logo.webp"/>
<link rel="canonical" href="${esc(url)}"/>
<link rel="stylesheet" href="/chrome-v8.css"/>
<link rel="stylesheet" href="/artigos/artigos.css"/>${ehParceiro ? '' : '\n<link rel="stylesheet" href="/assets/formulario.css"/>'}
<meta property="og:type" content="article"/>
<meta property="og:locale" content="pt_BR"/>
<meta property="og:site_name" content="Oficina de Clientes"/>
<meta property="og:title" content="${esc(titleTag)}"/>
<meta property="og:description" content="${esc(meta.meta_description)}"/>
<meta property="og:url" content="${esc(url)}"/>
<meta property="og:image" content="${esc(ogImg)}"/>
<meta property="og:image:secure_url" content="${esc(ogImg)}"/>
<meta property="og:image:type" content="${ogTipo}"/>
<meta property="og:image:width" content="${ogImgInfo.w}"/>
<meta property="og:image:height" content="${ogImgInfo.h}"/>
<meta property="article:published_time" content="${esc(meta.data)}"/>
<meta property="article:section" content="${esc(meta.categoria)}"/>
<meta name="twitter:card" content="summary_large_image"/>
<meta name="twitter:title" content="${esc(titleTag)}"/>
<meta name="twitter:description" content="${esc(meta.meta_description)}"/>
<meta name="twitter:image" content="${esc(ogImg)}"/>
<script type="application/ld+json">${jsonLd}</script>
</head>
<body class="art-page">
${GTM_BODY}
${headerHtml()}
<main>
<article>
<header class="art-topo">
  <div class="art-wrap-narrow">
    <nav class="art-breadcrumb" aria-label="Navegação estrutural">
      <a href="/">Início</a><span aria-hidden="true">/</span>
      <a href="/artigos/">Artigos</a><span aria-hidden="true">/</span>
      <a href="/artigos/?categoria=${esc(catInfo.slug)}">${esc(meta.categoria)}</a>
    </nav>
    <a class="art-tag" href="/artigos/?categoria=${esc(catInfo.slug)}">${esc(meta.categoria)}</a>
    <h1>${esc(meta.titulo)}</h1>
    <p class="art-resumo-intro">${esc(introResumo)}</p>
    <p class="art-meta">Por ${esc(meta.autor || 'Equipe Oficina de Clientes')} • <time datetime="${esc(meta.data)}">${esc(dataFmt)}</time> • ${esc(meta.tempo_leitura || '5 min')} de leitura</p>
    <div class="art-media art-capa${imgInfo.contain ? ' is-contain' : ''}"><img src="${esc(capa)}" alt="${esc(capaAlt)}" width="${imgInfo.w}" height="${imgInfo.h}" fetchpriority="high"/></div>
  </div>
</header>

<section class="art-corpo-sec">
  <div class="art-wrap-narrow">
    <div class="art-layout">
      <aside class="art-sumario-desk" aria-label="Neste artigo">
        <p class="art-sumario-titulo">Neste artigo</p>
        <ul class="art-sumario-lista">${sumarioItens}</ul>
      </aside>
      <div class="art-conteudo">
        <details class="art-sumario-mobile">
          <summary>Neste artigo</summary>
          <ul class="art-sumario-lista">${sumarioItens}</ul>
        </details>
        ${resumoHtml}
        ${htmlCorpo}
        ${faqHtml}
        <p class="art-disclaimer">${esc(disclaimerFinal)}</p>
        <aside class="art-autor-bio" aria-label="Sobre a Equipe Oficina de Clientes">
          <img class="art-autor-logo" src="/assets/logo.webp" alt="" width="192" height="192" loading="lazy"/>
          <div class="art-autor-texto">
            <p class="art-autor-titulo">Sobre a Equipe Oficina de Clientes</p>
            <p>A Equipe Oficina de Clientes produz guias práticos sobre sinais de defeito, cuidados de segurança e manutenção de eletrodomésticos e refrigeração, em linguagem simples e foco no dia a dia. Todo conteúdo é informativo e passa por revisão editorial com base em rotinas reais de atendimento, sem substituir a avaliação presencial de um técnico parceiro independente. Quer saber mais sobre como conectamos clientes e profissionais? <a href="/sobre/">Conheça a Oficina de Clientes</a>.</p>
          </div>
        </aside>
      </div>
    </div>
  </div>
</section>
</article>

${formularioHtml}

${relHtml}

<section class="art-cta-final" aria-labelledby="art-cta-titulo">
  <div class="art-wrap-narrow">
    <div class="art-cta-final-inner">
      <small>${ehParceiro ? 'PARA TÉCNICOS PARCEIROS' : 'PRECISA DE AJUDA?'}</small>
      <h2 id="art-cta-titulo">${esc(ctaTitulo)}</h2>
      <p>${esc(ctaTexto)}</p>
      ${ehParceiro
        ? `<a class="art-btn-wa" href="/parceiros/">Conhecer a parceria e cadastrar-se →</a>\n      <p class="art-cta-links">Prefere tirar dúvidas antes? <a href="${waHref}" rel="noopener noreferrer" target="_blank">Fale com nossa equipe pelo WhatsApp</a>.</p>`
        : `<a class="art-btn-wa" href="${waHref}" data-defeito="${esc(defeito)}" rel="noopener noreferrer" target="_blank">${SVG_WA} ${esc(ctaBotao)}</a>\n      <p class="art-cta-links">Ou acesse <a href="${esc(catInfo.rota)}">${esc(catInfo.servico)}</a> para preencher o pedido.</p>`}
    </div>
  </div>
</section>
</main>
${footerHtml()}
${waFlutuanteHtml(waMsg, defeito)}
<script defer src="/chrome-v8.js"></script>
<script defer src="/assets/oc-tracking.js"></script>${ehParceiro ? '' : '\n<script defer src="/assets/formulario.js"></script>'}
<script defer src="/artigos/artigo.js"></script>
</body>
</html>
`;
}

function renderListagem(artigos) {
  const destaque = artigos[0];
  const catsAtivas = [];
  const vistas = new Set();
  for (const a of artigos) {
    if (!vistas.has(a.meta.categoria)) {
      vistas.add(a.meta.categoria);
      catsAtivas.push({ nome: a.meta.categoria, slug: a.catInfo.slug });
    }
  }
  const ordemPilulas = [
    'Geladeiras', 'Máquinas de lavar', 'Micro-ondas', 'Lava e seca', 'Ar-condicionado',
    'Adegas', 'Bebedouros', 'Câmara fria', 'Climatizadores', 'Refrigeração comercial',
    'Guias gerais', 'Para técnicos',
  ];
  catsAtivas.sort((a, b) => {
    const ia = ordemPilulas.indexOf(a.nome);
    const ib = ordemPilulas.indexOf(b.nome);
    if (ia !== -1 || ib !== -1) return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    return a.nome.localeCompare(b.nome, 'pt-BR');
  });

  const pilulasHtml = [
    `<button type="button" class="art-pilula" data-categoria="todos" aria-pressed="true">Todos</button>`,
    ...catsAtivas.map(c => `<button type="button" class="art-pilula" data-categoria="${esc(c.slug)}" aria-pressed="false">${esc(c.nome)}</button>`),
  ].join('\n');

  const destaqueHtml = destaque ? `<article class="art-destaque" id="art-destaque">
  <div class="art-media art-destaque-media${destaque.imgInfo.contain ? ' is-contain' : ''}"><img src="${esc(destaque.capa)}" alt="${esc(destaque.capaAlt)}" width="${destaque.imgInfo.w}" height="${destaque.imgInfo.h}" fetchpriority="high"/></div>
  <div class="art-destaque-body">
    <div class="art-tags">
      <span class="art-badge-destaque">Destaque</span>
      <span class="art-tag">${esc(destaque.meta.categoria)}</span>
    </div>
    <h2>${esc(destaque.meta.titulo)}</h2>
    <p>${esc(destaque.meta.meta_description)}</p>
    <a class="art-btn-primario" href="/artigos/${esc(destaque.meta.slug)}/">Ler artigo →</a>
  </div>
</article>` : '';

  const cardsHtml = artigos.map((a, i) => renderCard(a, i >= 3)).join('\n');

  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: 'Artigos da Oficina de Clientes',
        description: 'Guias práticos sobre sinais de defeito, cuidados de segurança e manutenção de eletrodomésticos e refrigeração.',
        url: `${BASE_URL}/artigos/`,
        inLanguage: 'pt-BR',
        isPartOf: { '@type': 'WebSite', name: 'Oficina de Clientes', url: `${BASE_URL}/` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Início', item: `${BASE_URL}/` },
          { '@type': 'ListItem', position: 2, name: 'Artigos', item: `${BASE_URL}/artigos/` },
        ],
      },
    ],
  }).replace(/</g, '\\u003c');

  const waMsg = 'Olá! Vim da página de artigos e gostaria de solicitar atendimento da Oficina de Clientes.';

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
${GTM_HEAD}
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>Artigos e guias práticos | Oficina de Clientes</title>
<meta name="description" content="Entenda os defeitos mais comuns em geladeiras e eletrodomésticos, cuidados de segurança e quando chamar um técnico parceiro da Oficina de Clientes."/>
<meta name="robots" content="index,follow"/>
<link rel="icon" href="/assets/logo.webp"/>
<link rel="canonical" href="${BASE_URL}/artigos/"/>
<link rel="stylesheet" href="/chrome-v8.css"/>
<link rel="stylesheet" href="/artigos/artigos.css"/>
<meta property="og:type" content="website"/>
<meta property="og:locale" content="pt_BR"/>
<meta property="og:site_name" content="Oficina de Clientes"/>
<meta property="og:title" content="Artigos e guias práticos | Oficina de Clientes"/>
<meta property="og:description" content="Entenda os defeitos mais comuns em geladeiras e eletrodomésticos, cuidados de segurança e quando chamar um técnico parceiro."/>
<meta property="og:url" content="${BASE_URL}/artigos/"/>
<meta property="og:image" content="${BASE_URL}/assets/og/home.jpg"/>
<meta property="og:image:secure_url" content="${BASE_URL}/assets/og/home.jpg"/>
<meta property="og:image:type" content="image/jpeg"/>
<meta property="og:image:width" content="1200"/>
<meta property="og:image:height" content="630"/>
<meta name="twitter:card" content="summary_large_image"/>
<meta name="twitter:title" content="Artigos e guias práticos | Oficina de Clientes"/>
<meta name="twitter:description" content="Entenda os defeitos mais comuns em geladeiras e eletrodomésticos, cuidados de segurança e quando chamar um técnico parceiro."/>
<meta name="twitter:image" content="${BASE_URL}/assets/og/home.jpg"/>
<script type="application/ld+json">${jsonLd}</script>
</head>
<body class="art-page">
${GTM_BODY}
${headerHtml()}
<main>
<section class="art-hero">
  <div class="art-wrap">
    <p class="art-hero-eyebrow">GUIAS E DÚVIDAS FREQUENTES</p>
    <h1>Artigos da Oficina de Clientes</h1>
    <div class="art-hero-bar" aria-hidden="true"></div>
    <p>Orientações práticas sobre sinais de defeito, cuidados de segurança e manutenção de eletrodomésticos e refrigeração.</p>
  </div>
</section>

<section class="art-main" aria-label="Lista de artigos">
  <div class="art-wrap">
    ${destaqueHtml}
    <div class="art-controles">
      <div class="art-busca-box">
        <label class="art-sr" for="art-busca">Buscar artigos por defeito ou equipamento</label>
        ${SVG_LUPA}
        <input id="art-busca" class="art-busca" type="search" placeholder="Buscar por defeito ou equipamento..." autocomplete="off"/>
        <button id="art-busca-limpar" class="art-busca-limpar" type="button" aria-label="Limpar busca" hidden>×</button>
      </div>
      <div class="art-pilulas" role="group" aria-label="Filtrar por categoria">
        ${pilulasHtml}
      </div>
      <p id="art-status" class="art-status" aria-live="polite">${artigos.length} artigos publicados.</p>
    </div>

    <div class="art-grid" id="art-grid">
      ${cardsHtml}
    </div>

    <div class="art-vazio" id="art-vazio" hidden>
      <h2>Nenhum artigo encontrado</h2>
      <p>Tente buscar com outras palavras ou escolha outra categoria.</p>
      <button type="button" class="art-btn-sec" id="art-limpar-filtros">Limpar filtros</button>
    </div>

    <nav class="art-paginacao" id="art-paginacao" aria-label="Paginação de artigos" hidden>
      <button type="button" class="art-btn-sec" id="art-ant" disabled>← Anterior</button>
      <span class="art-paginacao-info" id="art-pag-info">Página 1 de 1</span>
      <button type="button" class="art-btn-sec" id="art-prox">Próxima →</button>
    </nav>
  </div>
</section>
</main>
${footerHtml()}
${waFlutuanteHtml(waMsg, '')}
<script defer src="/chrome-v8.js"></script>
<script defer src="/assets/oc-tracking.js"></script>
<script defer src="/artigos/artigos.js"></script>
</body>
</html>
`;
}

function atualizarSitemap(sitemapAtual, artigos) {
  const urls = [];
  const mapa = new Map();
  for (const m of sitemapAtual.matchAll(/<url><loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod><\/url>/g)) {
    const [, loc, mod] = m;
    if (!mapa.has(loc)) {
      mapa.set(loc, mod);
      urls.push(loc);
    }
  }
  const hoje = artigos.reduce((acc, a) => (a.meta.data > acc ? a.meta.data : acc), '2026-12-17');

  // Atualiza lastmod de /geladeiras/
  const gelUrl = `${BASE_URL}/geladeiras/`;
  if (mapa.has(gelUrl)) mapa.set(gelUrl, hoje);

  // Adiciona /artigos/ e cada artigo
  const inserir = [
    { loc: `${BASE_URL}/artigos/`, mod: hoje },
    ...artigos.map(a => ({ loc: `${BASE_URL}/artigos/${a.meta.slug}/`, mod: a.meta.data || hoje })),
  ];
  for (const { loc, mod } of inserir) {
    if (!mapa.has(loc)) urls.push(loc);
    mapa.set(loc, mod);
  }

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${u}</loc><lastmod>${mapa.get(u)}</lastmod></url>`).join('\n')}\n</urlset>`;
}

export function carregarArtigos(origem = ORIGEM_PADRAO, raiz = RAIZ) {
  const arquivos = readdirSync(origem).filter(f => f.endsWith('.md')).sort();
  const altPath = existsSync(join(origem, 'capa-alt.json'))
    ? join(origem, 'capa-alt.json')
    : join(ORIGEM_PADRAO, 'capa-alt.json');
  const capaAlts = existsSync(altPath) ? JSON.parse(readFileSync(altPath, 'utf8')) : {};
  const imgCache = new Map();
  const getImg = caminho => {
    if (!imgCache.has(caminho)) imgCache.set(caminho, infoImagem(caminho, raiz));
    return imgCache.get(caminho);
  };
  const lista = arquivos.map(arq => {
    const raw = readFileSync(join(origem, arq), 'utf8');
    const { meta, body } = parseFrontmatter(raw);
    for (const req of ['slug', 'titulo', 'categoria', 'data', 'meta_description']) {
      if (!meta[req]) throw new Error(`Campo obrigatório "${req}" ausente em ${arq}`);
    }
    const catInfo = CATEGORIAS[meta.categoria];
    if (!catInfo) throw new Error(`Categoria desconhecida "${meta.categoria}" em ${arq}`);

    const webpRel = `/assets/artigos/${meta.slug}.webp`;
    const jpgRel = `/assets/artigos/${meta.slug}.jpg`;
    const temWebp = existsSync(join(raiz, 'assets', 'artigos', `${meta.slug}.webp`));
    const temJpg = existsSync(join(raiz, 'assets', 'artigos', `${meta.slug}.jpg`));
    const capa = temWebp ? webpRel : (temJpg ? jpgRel : catInfo.capa);
    const og = temJpg ? jpgRel : (temWebp ? webpRel : catInfo.og);
    const capaAlt = typeof capaAlts[meta.slug] === 'string' && capaAlts[meta.slug].trim()
      ? capaAlts[meta.slug].trim()
      : catInfo.capaAlt;
    if ((temWebp || temJpg) && capaAlt === catInfo.capaAlt && existsSync(altPath)) {
      throw new Error(`Texto alternativo único ausente em capa-alt.json para "${meta.slug}".`);
    }
    const imgInfo = getImg(capa);
    const ogImgInfo = getImg(og);

    const { bodySemCta, ctaTitulo, ctaTexto, ctaBotao, disclaimer } = extrairCtaFinal(body);
    const { corpo, faqs } = extrairFaq(bodySemCta);
    const { html: htmlCorpo, sumario } = renderMarkdown(corpo, catInfo);

    return {
      arquivo: arq,
      meta,
      catInfo,
      capa,
      capaAlt,
      og,
      imgInfo,
      ogImgInfo,
      htmlCorpo,
      sumario,
      faqs,
      ctaTitulo,
      ctaTexto,
      ctaBotao,
      disclaimer,
      introResumo: meta.meta_description,
    };
  });

  lista.sort((a, b) => {
    const ia = ORDEM_EDITORIAL.indexOf(a.meta.slug);
    const ib = ORDEM_EDITORIAL.indexOf(b.meta.slug);
    if (ia !== -1 || ib !== -1) {
      return (ia === -1 ? 9999 : ia) - (ib === -1 ? 9999 : ib);
    }
    return String(b.meta.data).localeCompare(String(a.meta.data)) || a.meta.slug.localeCompare(b.meta.slug);
  });

  return lista;
}

export function gerarTudo({ origem = ORIGEM_PADRAO, saida = RAIZ, conferir = false, semSitemap = false } = {}) {
  const artigos = carregarArtigos(origem, RAIZ);
  const alterados = [];

  const gravar = (rel, conteudo) => {
    const abs = join(saida, ...rel.split('/'));
    const antes = existsSync(abs) ? readFileSync(abs, 'utf8') : null;
    if (antes === conteudo) return;
    alterados.push(rel);
    if (!conferir) {
      mkdirSync(dirname(abs), { recursive: true });
      writeFileSync(abs, conteudo, 'utf8');
    }
  };

  gravar('artigos/index.html', renderListagem(artigos));
  for (const art of artigos) {
    gravar(`artigos/${art.meta.slug}/index.html`, renderPaginaArtigo(art, artigos));
  }

  if (!semSitemap) {
    const smPath = join(RAIZ, 'sitemap.xml');
    if (existsSync(smPath)) {
      const novoSm = atualizarSitemap(readFileSync(smPath, 'utf8'), artigos);
      gravar('sitemap.xml', novoSm);
    }
  }

  return { total: artigos.length, alterados, artigos };
}

// CLI
const ehMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (ehMain) {
  const args = process.argv.slice(2);
  const pegar = flag => {
    const i = args.indexOf(flag);
    return i !== -1 ? args[i + 1] : undefined;
  };
  const origem = pegar('--origem') ? resolve(pegar('--origem')) : ORIGEM_PADRAO;
  const saida = pegar('--saida') ? resolve(pegar('--saida')) : RAIZ;
  const conferir = args.includes('--conferir');
  const semSitemap = args.includes('--sem-sitemap');
  const res = gerarTudo({ origem, saida, conferir, semSitemap });
  console.log(`Artigos processados: ${res.total}. Arquivos ${conferir ? 'pendentes' : 'alterados'}: ${res.alterados.length}.`);
  if (conferir && res.alterados.length) {
    for (const f of res.alterados) console.log('  -', f);
    process.exit(1);
  }
}
