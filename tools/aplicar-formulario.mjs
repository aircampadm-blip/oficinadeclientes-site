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

export function secaoFormulario(pagina, waLink) {
  const home = pagina.tipo === 'home';
  const e = home ? null : EQUIPAMENTOS[pagina.equipamento];
  const caption = home ? 'SOLICITE PELO SITE' : pagina.tipo === 'nacional' && e.nacional ? e.nacional.caption : 'SOLICITE ATENDIMENTO';
  const titulo = home ? 'Conte o que aconteceu. Um técnico parceiro entra em contato com você.' : e.sua + ' deu problema? Conte o que está acontecendo.';
  const relatoEx = home ? 'Ex.: parou de gelar embaixo, o freezer continua normal' : pagina.tipo === 'nacional' && e.nacional ? e.nacional.relato : 'Ex.: começou ontem, depois de uma queda de energia';
  const campinas = pagina.tipo === 'campinas' && EXEMPLOS_CAMPINAS[e.pasta];
  const sobre = campinas ? `<fieldset>
<p class="ocf-erro" data-erro="defeitos" role="alert"></p>
<label class="ocf-campo"><span>Quer contar mais? <small>· opcional</small></span><textarea name="relato" rows="3" maxlength="1000" placeholder="${esc(campinas.relato)}"></textarea></label>
${marcaEFoto(campinas.marca, DICA_CAMPINAS)}
</fieldset>` : home
    ? `<fieldset><legend>Qual equipamento?</legend>
<div class="ocf-carrossel ocf-equipamentos" role="group" aria-label="Equipamento">${Object.entries(EQUIPAMENTOS).map(([id, item]) => cartao('equipamento', id, item.nome, item.icone)).join('')}</div>
<span class="ocf-instrucao">Arraste para o lado para ver todos os equipamentos.</span>
<p class="ocf-erro" data-erro="equipamento"></p>
<label class="ocf-campo">O que está acontecendo?<textarea name="relato" rows="3" maxlength="1000" placeholder="${esc(relatoEx)}"></textarea></label>
<p class="ocf-erro" data-erro="defeitos"></p>
${marcaEFoto('Ex.: Brastemp BRM44 ou está na etiqueta')}
${SEGUNDO_EQUIPAMENTO}
</fieldset>`
    : `<fieldset><legend>${esc(e.sobre)}</legend>
<div class="ocf-campo"><span>O que você percebeu? <small>· pode marcar mais de um · arraste para o lado</small></span><div class="ocf-carrossel" role="group" aria-label="O que você percebeu">${e.defeitos.map((nome) => cartao('defeitos', nome, nome, ICONES_DEFEITOS[nome])).join('')}</div></div>
<p class="ocf-erro" data-erro="defeitos"></p>
<label class="ocf-campo"><span>Ou conte com suas palavras</span><textarea name="relato" rows="3" maxlength="1000" placeholder="${esc(relatoEx)}"></textarea></label>
${marcaEFoto(e.marca)}
${SEGUNDO_EQUIPAMENTO}
</fieldset>`;
  return `${INICIO}
<section class="ocf${campinas ? ' ocf-colado' : ''}"${campinas ? ` data-campinas="${esc(e.nome)}"` : ''} id="formulario" data-api="${API}"${home ? '' : ` data-equipamento="${pagina.equipamento}"`}>
<div class="ocf-grade">
${campinas ? '' : `<div class="ocf-intro">
<small>${esc(caption)}</small>
<h2>${esc(titulo)}</h2>
</div>`}
<div class="ocf-cartao">
<form class="ocf-form" novalidate>
${sobre}
<fieldset><legend>Onde fica o equipamento?</legend>
<div class="ocf-cep"><label class="ocf-campo">CEP<input${campinas ? ' id="cep"' : ''} type="text" name="cep" inputmode="numeric" autocomplete="postal-code" maxlength="9" placeholder="00000-000"></label><a href="https://buscacepinter.correios.com.br/app/endereco/index.php" rel="noopener noreferrer" target="_blank">Não sei meu CEP</a></div>
<p class="ocf-erro" data-erro="cep"></p>
<div class="ocf-local" data-local hidden>${SVG_OK}<span><b data-lugar></b> · temos técnicos parceiros na sua região</span></div>
<div class="ocf-tela" data-fora hidden>
<h3>Ainda não temos técnicos parceiros em <span data-cidade></span></h3>
<p>Se o equipamento estiver em outro endereço, troque o CEP abaixo.</p>
<button type="button" class="ocf-secundario" data-trocar-cep>Trocar o CEP</button>
</div>
<div data-dentro hidden>
<label class="ocf-campo" data-rua-manual hidden>Rua<input type="text" name="rua" autocomplete="address-line1" maxlength="120" placeholder="Ex.: Rua das Flores"></label>
<div class="ocf-endereco"><label class="ocf-campo ocf-numero">Número<input type="text" name="numero" maxlength="12" required placeholder="Ex.: 598"></label>
<label class="ocf-campo"><span>Complemento <small>${campinas ? '· opcional' : '· se for prédio, bloco e apartamento'}</small></span><input type="text" name="complemento" autocomplete="address-line2" maxlength="80" placeholder="Ex.: Bloco 1, apto 36"></label></div>
<p class="ocf-erro" data-erro="rua"></p><p class="ocf-erro" data-erro="numero"></p>
<p class="ocf-erro" data-erro="complemento"></p>
<p class="ocf-dica">O endereço completo só aparece para o técnico que ${campinas ? 'assumir o atendimento' : 'aceitar o seu pedido'}.</p>
${campinas ? '' : `<div class="ocf-campo"><span>Quando você precisa?</span><div class="ocf-chips" role="group" aria-label="Quando você precisa?">${chips('quando', QUANDO, (x) => x[1], (x) => x[0])}</div></div>
<p class="ocf-erro" data-erro="quando"></p>`}
</div>
</fieldset>
<fieldset data-contato hidden><legend>Como falamos com você?</legend>
<div class="ocf-linha"><label class="ocf-campo">Seu primeiro nome<input type="text" name="nome" autocomplete="given-name" maxlength="40" placeholder="Ex.: Ana"></label><label class="ocf-campo">WhatsApp<input type="tel" name="whatsapp" inputmode="tel" autocomplete="tel-national" placeholder="(19) 90000-0000"></label></div>
<p class="ocf-erro" data-erro="nome"></p><p class="ocf-erro" data-erro="whatsapp"></p>
<label class="ocf-aceite"><input type="checkbox" name="aceite"><span>Li e aceito os <a href="https://portal.oficinadeclientes.com.br/termos-de-uso" rel="noopener" target="_blank">Termos de Uso</a> e a <a href="https://portal.oficinadeclientes.com.br/politica-de-privacidade" rel="noopener" target="_blank">Política de Privacidade</a>, e estou ciente da taxa de visita informada.</span></label>
<p class="ocf-erro" data-erro="aceite"></p>
<div class="ocf-taxa" data-taxa><b>Taxa de visita em <span data-cidade></span>: <span data-valor></span></b><br>Cobrada só se você não aprovar o orçamento do técnico.</div>
</fieldset>
<div class="ocf-alerta" data-falha hidden>Não foi possível enviar agora. <a href="${esc(waLink)}" rel="noopener noreferrer" target="_blank">Fale com a gente pelo WhatsApp</a>.</div>
<button type="submit" class="ocf-botao" data-enviar>Solicitar atendimento</button>
<p class="ocf-nota">${campinas ? 'No próximo passo, confirme sua solicitação pelo WhatsApp.' : 'No próximo passo você confirma o pedido com uma mensagem no WhatsApp.'}</p>
</form>
<div class="ocf-tela ocf-tela-a" data-tela-a hidden tabindex="-1">
<h3>Falta só 1 toque</h3>
<p class="ocf-chamada">Clique abaixo para confirmar sua ordem de serviço</p>
<a class="ocf-botao ocf-botao-wa" data-confirmar href="#" rel="noopener noreferrer" target="_blank"><span class="ocf-icone-wa">${SVG_WA}</span>Clique aqui para confirmar</a>
<p class="ocf-abertura-wa">O WhatsApp abre com a mensagem pronta. É só enviar.</p>
<div class="ocf-alternativa-wa">
<span>Se o WhatsApp não abrir, copie a mensagem e envie para <b>${esc(WHATSAPP_VISIVEL)}</b>.</span>
<div class="ocf-linha-copiar">
<div class="ocf-mensagem" data-mensagem></div>
<button type="button" class="ocf-copiar" data-copiar><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 9h10v12H9zM5 15V3h10"/></svg><span data-copiar-rotulo>Copiar</span></button>
</div>
<span class="ocf-copia-status" data-copia-status role="status"></span>
</div>
<div class="ocf-qr" data-qr hidden></div>
<p class="ocf-pequeno" data-vencido hidden>O prazo para confirmar acabou. <button type="button" class="ocf-link" data-recomecar>Enviar a ordem de serviço de novo</button></p>
</div>
<div class="ocf-tela" data-tela-b hidden tabindex="-1">
<div class="ocf-ok"><svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#15803d" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></div>
<h3>Pronto, <span data-nome></span>! Sua ordem de serviço nº <span data-numero-ordem></span> foi recebida.</h3>
<p>Em breve um técnico entrará em contato com você pelo WhatsApp para combinar a visita. Você também vai receber uma confirmação nossa.</p>
<div class="ocf-resumo" data-resumo></div>
</div>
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
  // Campinas v2 usa o formulário das duas pranchetas diretamente no HTML.
  if (pagina.tipo === 'campinas' && html.includes('data-campinas-computador-v2')) {
    return cabecaERodape(html, pagina);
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
