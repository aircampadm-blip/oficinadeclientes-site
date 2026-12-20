// Aplica o formulário de atendimento (F3) às 21 páginas, conforme o desenho aprovado (.coordenacao/formulario/desenho/ da V1).
// Repetível: rodar de novo dá o mesmo resultado. O formulário fica entre <!-- formulario:inicio --> e <!-- formulario:fim -->.
// Também troca o número antigo do WhatsApp pelo novo em todo o site (decisão 1 do Pablo: um número só).
// Uso: node tools/aplicar-formulario.mjs            (grava)
//      node tools/aplicar-formulario.mjs --conferir (não grava; sai com erro se algo mudaria)
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EQUIPAMENTOS, ICONES_DEFEITOS, QUANDO, WHATSAPP, WHATSAPP_VISIVEL, WHATSAPP_ANTIGO, WHATSAPP_ANTIGO_VISIVEL, API, paginas, defeitoDoCartao } from './formulario/dados.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const INICIO = '<!-- formulario:inicio -->', FIM = '<!-- formulario:fim -->';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const SVG_WA = '<svg aria-hidden="true" width="30" height="30" viewBox="0 0 24 24"><path d="M17.47 14.38c-.3-.15-1.78-.88-2.06-.98-.27-.1-.47-.15-.67.15-.2.3-.77.98-.94 1.18-.18.2-.35.22-.65.07-.3-.15-1.27-.47-2.42-1.5-.89-.8-1.49-1.78-1.67-2.08-.17-.3-.02-.46.13-.61.14-.13.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.38-.03-.53-.07-.15-.67-1.63-.92-2.23-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.53.07-.8.37-.28.3-1.05 1.02-1.05 2.5s1.08 2.9 1.23 3.1c.15.2 2.12 3.23 5.13 4.53.71.31 1.27.49 1.71.63.72.23 1.37.2 1.88.12.57-.09 1.78-.73 2.03-1.43.25-.7.25-1.3.18-1.43-.08-.12-.28-.2-.58-.35ZM12.02 2a9.96 9.96 0 0 0-8.62 14.94L2 22l5.2-1.36A10 10 0 1 0 12.02 2Zm0 18.15a8.15 8.15 0 0 1-4.16-1.14l-.3-.18-3.08.81.82-3-.2-.31a8.15 8.15 0 1 1 6.92 3.82Z" fill="currentColor"></path></svg>';
const SVG_OK = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#15803d" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';

/** Troca o número antigo pelo novo (link, texto visível e telefone). */
export function trocarNumero(html) {
  return html.split(WHATSAPP_ANTIGO).join(WHATSAPP).split(WHATSAPP_ANTIGO_VISIVEL).join(WHATSAPP_VISIVEL).split('99666-5328').join('99517-6568');
}

const chips = (nome, itens, rotulo = (x) => x, valor = (x) => x) =>
  itens.map((x) => `<button type="button" class="ocf-chip" data-campo="${nome}" data-valor="${esc(valor(x))}" aria-pressed="false">${esc(rotulo(x))}</button>`).join('');

function cartao(campo, valor, nome, caminho) {
  return `<button type="button" class="ocf-chip ocf-opcao" data-campo="${campo}" data-valor="${esc(valor)}" aria-pressed="false">
<span class="ocf-selo"><svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg></span>
<span class="ocf-icone"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${caminho}"/></svg></span>${esc(nome)}</button>`;
}

/** Seção #formulario completa de uma página (estática; o comportamento é do assets/formulario.js). */
const EXEMPLOS_CAMPINAS = {
  'adegas': { relato: 'Ex.: marca 12 °C, mas está quente', marca: 'Ex.: Brastemp BZC12 · se não souber, pode deixar em branco' },
  'ar-condicionado': { relato: 'Ex.: liga, mas só sai vento', marca: 'Ex.: LG Dual Inverter 12000 · se não souber, pode deixar em branco' },
  'bebedouros': { relato: 'Ex.: a água sai na temperatura ambiente', marca: 'Ex.: Libell Press · se não souber, pode deixar em branco' },
  'camara-fria': { relato: 'Ex.: a temperatura sobe à tarde', marca: 'Ex.: unidade Elgin · se não souber, pode deixar em branco' },
  'climatizadores': { relato: 'Ex.: liga, mas o vento sai quente', marca: 'Ex.: Britânia BCL40 · se não souber, pode deixar em branco' },
  'geladeiras': { relato: 'Ex.: começou ontem, o freezer continua gelando', marca: 'Ex.: Brastemp BRM44 · se não souber, pode deixar em branco' },
  'lava-e-seca': { relato: 'Ex.: lava normal, mas a roupa sai úmida', marca: 'Ex.: Samsung WD11M · se não souber, pode deixar em branco' },
  'maquinas-de-lavar': { relato: 'Ex.: parou no meio do ciclo e ficou com água', marca: 'Ex.: Brastemp BWK12 · se não souber, pode deixar em branco' },
  'micro-ondas': { relato: 'Ex.: o prato gira, mas a comida não esquenta', marca: 'Ex.: Electrolux MEF41 · se não souber, pode deixar em branco' },
  'refrigeracao-comercial': { relato: 'Ex.: o expositor não passa de 10 °C', marca: 'Ex.: Metalfrio VB40 · se não souber, pode deixar em branco' },
};
const DICA_CAMPINAS = '<p class="ocf-dica" data-dica-etiqueta>Se encontrar a etiqueta com a marca e o modelo, mande uma foto. Ajuda o técnico a conhecer o equipamento antes da visita.</p>';

const SVG_CHECK = '<svg class="occ-check" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';

export function secaoFormulario(pagina, waLink) {
  const home = pagina.tipo === 'home';
  const e = home ? null : EQUIPAMENTOS[pagina.equipamento];
  const campinas = pagina.tipo === 'campinas' && EXEMPLOS_CAMPINAS[e.pasta];
  const caption = home ? 'ATENDIMENTO RÁPIDO' : campinas ? 'ATENDIMENTO EM CAMPINAS' : pagina.tipo === 'nacional' && e.nacional ? e.nacional.caption : 'ATENDIMENTO RÁPIDO';
  const titulo = campinas ? 'Peça seu técnico em menos de 1 minuto' : home ? 'Peça seu técnico em menos de 1 minuto' : e.sua + ' deu problema? Fale com a Clara agora.';
  const equipBotoes = Object.entries(EQUIPAMENTOS).map(([id, item]) => cartao('equipamento', id, item.nome, item.icone)).join('');
  const defeitoBotoes = home ? '' : e.defeitos.map((nome) => `<button type="button" class="ocf-chip occ-defeito-chip" data-campo="defeitos" data-valor="${esc(nome)}" aria-pressed="false">${esc(nome)}</button>`).join('');
  const perguntaDefeito = home ? 'Entendi! O que está acontecendo com o equipamento?' : `Entendi! O que está acontecendo com ${esc(e.sua.toLowerCase())}?`;
  return `${INICIO}
<section class="ocf${campinas ? ' ocf-colado' : ''}"${campinas ? ` data-campinas="${esc(e.nome)}"` : ''} id="formulario" data-api="${API}" data-whatsapp="${WHATSAPP}"${home ? '' : ` data-equipamento="${pagina.equipamento}" data-equipamento-nome="${esc(e.nome)}"`}>
<div class="ocf-grade">
<div class="ocf-intro">
<small>${esc(caption)}</small>
<h2>${esc(titulo)}</h2>
<ul class="occ-pontos"><li>${SVG_CHECK}<span>Recebimento 24h · visita conforme agenda do técnico</span></li><li>${SVG_CHECK}<span>Técnicos parceiros com cadastro conferido</span></li><li>${SVG_CHECK}<span>Visita só cobrada se o orçamento não for aprovado</span></li></ul>
</div>
<div class="ocf-cartao occ-card">
<div class="occ-head">
<div class="occ-id">
<span class="occ-avatar" aria-hidden="true">C<i class="occ-online"></i></span>
<div class="occ-identidade">
<strong>Clara · Atendimento Oficina de Clientes</strong>
<span>Recebimento 24h · visita conforme agenda do técnico</span>
</div>
</div>
<span class="occ-passo" data-occ-passo>Passo ${home ? '1' : '2'} de 3</span>
</div>
<form class="ocf-form occ-body" novalidate>
<div class="occ-historico">
<div class="occ-msg-user" data-occ-resp="1"${home ? ' hidden' : ''}><span data-occ-resp-texto="1">${home ? '' : esc(e.nome)}</span><button type="button" class="occ-alterar" data-occ-ir="1">Alterar</button></div>
<div class="occ-msg-user" data-occ-resp="2" hidden><span data-occ-resp-texto="2"></span><button type="button" class="occ-alterar" data-occ-ir="2">Alterar</button></div>
<div class="occ-msg-user" data-occ-resp="3" hidden><span data-occ-resp-texto="3"></span><button type="button" class="occ-alterar" data-occ-ir="3">Alterar</button></div>
</div>
<div class="occ-etapa" data-occ-etapa="1"${home ? '' : ' hidden'}>
<div class="occ-msg-clara">Oi! Eu sou a <b>Clara</b>. Qual equipamento precisa de atendimento?</div>
<div class="ocf-carrossel ocf-equipamentos" role="group" aria-label="Equipamento">${equipBotoes}</div>
<p class="ocf-erro" data-erro="equipamento" role="alert"></p>
</div>
<div class="occ-etapa" data-occ-etapa="2"${home ? ' hidden' : ''}>
<div class="occ-msg-clara" data-occ-perg-defeito>${perguntaDefeito}</div>
<div class="occ-chips-defeito" data-occ-chips role="group" aria-label="O que está acontecendo">${defeitoBotoes}</div>
<label class="occ-campo-wrap"><span class="occ-sr">Ou conte com suas palavras</span><input type="text" class="occ-input" name="relato" maxlength="300" placeholder="Ou conte rapidinho com suas palavras..."></label>
<p class="ocf-erro" data-erro="defeitos" role="alert"></p>
<button type="button" class="occ-btn-primario" data-occ-avancar="2">Continuar →</button>
</div>
<div class="occ-etapa" data-occ-etapa="3" hidden>
<div class="occ-msg-clara">Quase pronto! Qual é o seu <b>endereço completo</b> para o atendimento? (rua, número, bairro e CEP, se souber)</div>
<label class="occ-campo-wrap"><span class="occ-sr">Endereço completo</span><input${campinas ? ' id="cep"' : ''} type="text" class="occ-input" name="local" maxlength="160" autocomplete="street-address" placeholder="Ex.: Rua das Flores, 120 - Taquaral, Campinas (ou seu CEP)"></label>
<p class="occ-dica">Se informar o CEP junto, já mostramos a taxa de visita da sua região.</p>
<div class="occ-taxa-box" data-occ-taxa hidden></div>
<div class="occ-taxa-box occ-taxa-padrao" data-occ-taxa-padrao>A visita técnica só é cobrada se o orçamento não for aprovado. A Clara confirma o valor da sua região no WhatsApp.</div>
<p class="ocf-erro" data-erro="local" role="alert"></p>
<button type="button" class="occ-btn-primario" data-occ-avancar="3">Ver resumo e ir para o WhatsApp →</button>
</div>
<div class="occ-etapa" data-occ-etapa="4" hidden>
<div class="occ-msg-clara">Perfeito! Já deixei tudo resumido para você não precisar repetir no WhatsApp:</div>
<div class="occ-resumo">
<div class="occ-resumo-item"><div><small>Equipamento</small><strong data-occ-resumo="equipamento"></strong></div><button type="button" class="occ-editar" data-occ-ir="1">Editar</button></div>
<div class="occ-resumo-item"><div><small>Problema</small><strong data-occ-resumo="problema"></strong></div><button type="button" class="occ-editar" data-occ-ir="2">Editar</button></div>
<div class="occ-resumo-item"><div><small>Endereço</small><strong data-occ-resumo="local"></strong></div><button type="button" class="occ-editar" data-occ-ir="3">Editar</button></div>
<p class="occ-resumo-taxa" data-occ-resumo-taxa>A visita técnica só é cobrada se o orçamento não for aprovado. A Clara confirma o valor da sua região no WhatsApp.</p>
</div>
<a class="ocf-botao ocf-botao-wa" data-clara-wa href="${esc(waLink)}" rel="noopener noreferrer" target="_blank"><span class="ocf-icone-wa">${SVG_WA}</span>Enviar resumo para a Clara no WhatsApp →</a>
<p class="occ-fallback-copy">WhatsApp não abriu? <button type="button" class="ocf-link" data-occ-copiar>Copiar resumo para ${esc(WHATSAPP_VISIVEL)}</button> <span class="occ-copia-status" data-occ-copia-status role="status"></span></p>
</div>
</form>
</div>
</div>
</section>
${FIM}`;
}

// Card completo (desenho Prop-Formulario, 13/12): a dica da etiqueta logo abaixo da foto. Texto único, aprovado pelo Pablo
// (Coordenador, 13/12 11:45), igual em todos os equipamentos.
const DICA_ETIQUETA = '<p class="ocf-dica" data-dica-etiqueta><b>Dica:</b> se encontrar, fotografe também a <b>etiqueta</b> com a marca e o modelo. O técnico já chega sabendo qual é o equipamento.</p>';
// Item 45 da V1 (Pablo, 14/12; texto aprovado pelo Coordenador 16:31): 2º equipamento na mesma visita, no mesmo card.
const SEGUNDO_EQUIPAMENTO = '<label class="ocf-campo"><span>Outro equipamento para ver na mesma visita (opcional)</span><input type="text" name="segundoEquipamento" maxlength="200" placeholder="Ex.: uma máquina de lavar que vaza água"></label>';

function marcaEFoto(exemplo, dica = DICA_ETIQUETA) {
  return `<div class="ocf-linha"><label class="ocf-campo"><span>Marca e modelo</span><input type="text" name="marcaModelo" maxlength="80" placeholder="${esc(exemplo)}"><span class="ocf-erro" data-erro="marcaModelo" role="alert"></span></label>
<div class="ocf-campo"><span>Foto do equipamento <small>· opcional</small></span><div class="ocf-foto-botoes"><button type="button" class="ocf-foto" data-foto>+ Enviar foto ou etiqueta</button><button type="button" class="ocf-foto" data-camera>Tirar foto agora</button></div><input type="file" accept="image/*" data-arquivo hidden multiple><input type="file" accept="image/*" capture="environment" data-arquivo-camera hidden><div class="ocf-fotos" data-fotos></div>${dica}</div></div>
<p class="ocf-erro" data-erro="fotos"></p>`;
}

/** Quadro do topo das páginas de Campinas (no lugar da conversa ilustrativa do WhatsApp). */
export function quadroCampinas(equipamento) {
  const e = EQUIPAMENTOS[equipamento];
  const n = (num, b, p) => `<div style="display: flex; gap: 12px; align-items: flex-start"><span style="flex: none; width: 30px; height: 30px; border-radius: 9px; background: #FFC61A; color: #10233A; font-weight: 800; display: flex; align-items: center; justify-content: center">${num}</span><div><strong style="font-size: 15px; color: #10233A">${b}</strong><p style="margin: 2px 0 0; font-size: 13px; color: #4A5B73">${p}</p></div></div>`;
  return `<div style="width: 100%; max-width: 380px; background: #FFFFFF; border-radius: 24px; padding: 24px; box-sizing: border-box; box-shadow: 0 24px 60px rgba(0,0,0,0.35); display: flex; flex-direction: column; gap: 16px; color: #10233A"><strong style="font-size: 20px; line-height: 1.25">Peça seu atendimento em menos de 2 minutos</strong>${n(1, 'Equipamento e defeito', 'Toque no que está acontecendo.')}<div style="display: flex; flex-wrap: wrap; gap: 6px; margin: -6px 0 0 42px">${e.defeitos.slice(0, 3).map((d) => `<a href="#formulario" data-defeito="${esc(d)}" data-marcar="${esc(d)}" style="border: 1px solid #C9D4DF; border-radius: 999px; padding: 6px 12px; font-size: 13px; font-weight: 600; color: #10233A; text-decoration: none">${esc(d)}</a>`).join('')}</div>${n(2, 'CEP do local', 'Confirmamos se atendemos o seu bairro.')}${n(3, 'Nome e WhatsApp', 'O técnico parceiro fala com você por lá.')}<a href="#formulario" style="display: flex; align-items: center; justify-content: center; background: #FFC61A; color: #10233A; text-decoration: none; font-weight: 800; font-size: 16px; padding: 15px; border-radius: 12px; min-height: 52px">Preencher o formulário</a><span style="font-size: 12px; color: #4A5B73; text-align: center">Sem cadastro e sem senha.</span></div>`;
}

const LINK_WA = /<a\b([^>]*?)\bhref="https:\/\/wa\.me\/[^"]*"([^>]*)>([\s\S]*?)<\/a>/g;
const attr = (s, nome) => (s.match(new RegExp('\\b' + nome + '="([^"]*)"')) || [])[1];

/** Botões e cartões que levavam ao WhatsApp passam a levar ao formulário (decisão 12). Ficam no WhatsApp: o botão
 *  flutuante, o rodapé, "Prefere conversar?" e "Fale com a nossa equipe pelo WhatsApp". */
function botoesParaFormulario(html, pagina) {
  return html.replace(LINK_WA, (todo, antes, depois, dentro) => {
    const attrs = antes + ' ' + depois;
    const classe = attr(attrs, 'class') || '';
    if (/\b(oc-wa|rodape-wa|ocf-)/.test(classe) || /aria-label="Fale conosco/.test(attrs) || /fale com a (gente|nossa equipe) pelo WhatsApp/i.test(dentro) || /^\s*WhatsApp \(/.test(dentro)) return todo;
    if (/Fale com nossa equipe/.test(dentro)) return todo; // tratado em duvidasNoWhatsApp
    const estilo = attr(attrs, 'style');
    const defeito = attr(attrs, 'data-defeito');
    const extra = (defeito !== undefined ? ` data-defeito="${defeito}"` + marcar(pagina, defeito) : '') + (estilo ? ` style="${estilo}"` : '');
    const cls = classe ? ` class="${classe}"` : '';
    if (/\bissue-card\b/.test(classe)) return `<a${cls}${defeito !== undefined ? ` data-defeito="${defeito}"` + marcar(pagina, defeito) : ''} href="#formulario"${estilo ? ` style="${estilo}"` : ''}>${dentro}</a>`;
    const semIcone = dentro.replace(/<svg[\s\S]*?<\/svg>\s*/g, '').trim();
    let rotulo;
    if (/\boc-btn\b/.test(classe)) rotulo = 'Solicitar atendimento';
    else if (/^Solicitar atendimento/.test(semIcone)) rotulo = semIcone;
    else rotulo = 'Solicitar atendimento →';
    return `<a${cls} href="#formulario"${extra}>${rotulo}</a>`;
  });
}

function marcar(pagina, cartao) {
  if (!pagina.equipamento) return '';
  const d = defeitoDoCartao(pagina.equipamento, cartao.replace(/&amp;/g, '&'));
  return d ? ` data-marcar="${esc(d)}"` : '';
}

/** "Fale com nossa equipe" das dúvidas vira texto com link (desenho): "Ficou com alguma dúvida? Fale com a nossa equipe pelo WhatsApp". */
function duvidasNoWhatsApp(html, pagina, waLink) {
  const link = (cor) => `<a href="${waLink}" rel="noopener noreferrer" target="_blank" style="color: ${cor}; font-weight: ${cor === '#10233A' ? 700 : 600}; text-decoration: underline">Fale com a nossa equipe pelo WhatsApp</a>`;
  if (/Ficou com alguma dúvida\?/.test(html)) return html;
  if (pagina.tipo === 'campinas') {
    // Depois da lista de dúvidas (o último </div> antes do fim da seção de dúvidas).
    return html.replace(/(<h2[^>]*>Dúvidas comuns<\/h2>[\s\S]*?<\/div>)(\s*<\/section>)/, (m, a, b) =>
      `${a}\n<div style="max-width: 1120px; margin: 20px auto 0"><p style="margin: 0; font-size: 16px; color: #4A5B73">Ficou com alguma dúvida? ${link('#10233A')}</p></div>${b}`);
  }
  if (pagina.tipo === 'home') {
    return html.replace(/(<section class="wrap home-section home-faq" id="duvidas"><div>[\s\S]*?<p>[^<]*<\/p>)/, (m) =>
      `${m}<p style="margin: 18px 0 0; font-size: 15px; color: #c3d8e9">Ficou com alguma dúvida? ${link('#ffce08')}</p>`);
  }
  return html.replace(/<a class="btn" href="https:\/\/wa\.me\/[^"]*"[^>]*>(?:<svg[\s\S]*?<\/svg>)?\s*Fale com nossa equipe<\/a>/, () =>
    `<p style="margin: 18px 0 0; font-size: 15px; color: #c3d8e9">Ficou com alguma dúvida? ${link('#ffce08')}</p>`);
}

const TEXTOS = [
  [/<p>Conte pelo WhatsApp o que aconteceu com [^<]*<\/p>/g, '<p>Preencha o formulário e conte o que aconteceu.</p>'],
  ['Escolha seu equipamento ou fale com nossa equipe pelo WhatsApp. Informe o problema e sua localização.', 'Preencha o formulário nesta página ou fale com nossa equipe pelo WhatsApp.'],
  ['Conte o problema pelo WhatsApp e a gente procura', 'Preencha o formulário e a gente procura'],
  ['Toque no defeito e a conversa já começa com ele.', 'Toque no defeito e ele já vem marcado no formulário.'],
  ['<strong>Conte no WhatsApp</strong>', '<strong>Preencha o formulário</strong>'],
  ['Pelo WhatsApp: conte o defeito, o tipo do equipamento e o seu bairro.', 'Pelo formulário desta página: informe o equipamento, o defeito e o seu CEP.'],
];

function inserirFormulario(html, pagina, waLink) {
  const secao = secaoFormulario(pagina, waLink);
  if (html.includes(INICIO)) return html.slice(0, html.indexOf(INICIO)) + secao + html.slice(html.indexOf(FIM) + FIM.length);
  // Logo depois das avaliações (decisão 12).
  if (pagina.tipo === 'campinas') {
    const i = html.indexOf('Quem já foi atendido');
    if (i < 0) throw Error('avaliações não encontradas em ' + pagina.arquivo);
    const fim = html.indexOf('</section>', i) + '</section>'.length;
    return html.slice(0, fim) + '\n' + secao + html.slice(fim);
  }
  const i = html.indexOf('<section class="reviews-section"');
  if (i < 0) throw Error('avaliações não encontradas em ' + pagina.arquivo);
  const fim = html.indexOf('</section>', i) + '</section>'.length;
  return html.slice(0, fim) + secao + html.slice(fim);
}

function cabecaERodape(html, pagina) {
  const pre = pagina.arquivo.split('/').length > 1 ? '/' : '';
  const css = `<link href="${pre}assets/formulario.css" rel="stylesheet"/>`, js = `<script defer src="${pre}assets/formulario.js"></script>`;
  if (!html.includes('assets/formulario.css')) html = html.replace('</head>', css + '\n</head>');
  if (!html.includes('assets/formulario.js')) html = html.replace(/<\/body>/, js + '\n</body>');
  return html;
}

/** Transforma uma página (idempotente). */
export function transformar(original, pagina) {
  let html = trocarNumero(original);
  // Campinas v2 preserva o layout das duas pranchetas e recebe o Chat da Clara entre <!-- formulario:inicio --> e <!-- formulario:fim -->.
  if (pagina.tipo === 'campinas' && html.includes('data-campinas-computador-v2')) {
    const primeiro = html.match(/href="(https:\/\/wa\.me\/[^"]*)"/);
    const waLink = primeiro ? primeiro[1] : `https://wa.me/${WHATSAPP}`;
    return cabecaERodape(inserirFormulario(html, pagina, waLink), pagina);
  }
  const primeiro = html.match(/href="(https:\/\/wa\.me\/[^"]*)"/);
  const waLink = primeiro ? primeiro[1] : `https://wa.me/${WHATSAPP}`;
  // A prancheta de Campinas já contém as chamadas e os cartões de defeito.
  if (pagina.tipo === 'campinas' && html.includes('id="defeitos"')) {
    return cabecaERodape(inserirFormulario(html, pagina, waLink), pagina);
  }
  html = duvidasNoWhatsApp(html, pagina, waLink);
  html = botoesParaFormulario(html, pagina);
  for (const [de, para] of TEXTOS) html = typeof de === 'string' ? html.split(de).join(para) : html.replace(de, para);
  if (pagina.tipo === 'home') html = html.replace(/<a class="btn outline" href="#como">Como funciona →<\/a>/, '');
  if (pagina.tipo === 'campinas') {
    html = html.replace(/<div style="width: 100%; max-width: 380px; background: #E9EEF5;[\s\S]*?Exemplo ilustrativo de conversa\.<\/p>\s*<\/div>/, () => quadroCampinas(pagina.equipamento));
    if (!/class="ocf-flutuante"/.test(html) && !/class="oc-wa"/.test(html)) {
      html = html.replace(/<\/body>/, `<a aria-label="Fale conosco pelo WhatsApp" class="ocf-flutuante" href="${waLink}" rel="noopener noreferrer" target="_blank">${SVG_WA}</a>\n</body>`);
    }
  }
  if (pagina.equipamento) {
    html = html.replace(/<a\b[^>]*\bdata-defeito="[^"]*"[^>]*>/g, (tag) => {
      const cartao = attr(tag, 'data-defeito');
      return tag.replace(/ data-marcar="[^"]*"/g, '').replace('data-defeito="' + cartao + '"', 'data-defeito="' + cartao + '"' + marcar(pagina, cartao));
    });
  }
  html = inserirFormulario(html, pagina, waLink);
  return cabecaERodape(html, pagina);
}

/** Páginas e scripts do site (o número também aparece em scripts, como parceiros/config.js). */
function todosHtml(pasta, saida = []) {
  for (const nome of readdirSync(pasta)) {
    if (nome.startsWith('.') || nome === 'node_modules' || nome === 'tools' || nome === 'docs') continue;
    const p = join(pasta, nome);
    if (statSync(p).isDirectory()) todosHtml(p, saida); else if (nome.endsWith('.html') || (nome.endsWith('.js') && !nome.startsWith('qrcode'))) saida.push(p);
  }
  return saida;
}

export function aplicar(raiz = RAIZ, { gravar = true } = {}) {
  const mudou = [];
  const alvo = new Map(paginas().map((p) => [p.arquivo, p]));
  const arquivos = [...todosHtml(raiz), join(raiz, 'tools', 'gerar-tecnicos.mjs'), join(raiz, 'tools', 'gerar-tecnicos.test.mjs')];
  for (const arq of arquivos) {
    const rel = relative(raiz, arq).split(sep).join('/');
    const antes = readFileSync(arq, 'utf8');
    const pagina = alvo.get(rel);
    const depois = pagina ? transformar(antes, pagina) : trocarNumero(antes);
    if (depois !== antes) { mudou.push(rel); if (gravar) writeFileSync(arq, depois); }
  }
  return mudou;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const conferir = process.argv.includes('--conferir');
  const mudou = aplicar(RAIZ, { gravar: !conferir });
  console.log((conferir ? 'Mudariam ' : 'Atualizados ') + mudou.length + ' arquivo(s)' + (mudou.length ? ':\n  ' + mudou.join('\n  ') : '.'));
  if (conferir && mudou.length) process.exit(1);
}
