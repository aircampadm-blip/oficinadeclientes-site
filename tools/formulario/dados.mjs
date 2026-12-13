// Dados do formulário de atendimento (F3 do plano do formulário; desenho aprovado em .coordenacao/formulario/desenho/ da V1).
// Uma entrada por equipamento: o id é o que a API (/publico/formulario/*) aceita; as listas de tipos e defeitos são as do desenho.
// "cartoes" liga o nome de cada cartão de defeito da página (data-defeito) ao botão do formulário que ele marca
// (Coordenador, 12/12 23:08: a correspondência mais próxima; sem correspondência, o texto do cartão vai para "Quer contar mais?").

export const WHATSAPP = '5519995176568'; // número novo da Oficina (decisão 1 do Pablo); o único do site
export const WHATSAPP_VISIVEL = '(19) 99517-6568';
export const WHATSAPP_ANTIGO = '5519996665328';
export const WHATSAPP_ANTIGO_VISIVEL = '(19) 99666-5328';
export const API = 'https://portal.oficinadeclientes.com.br';
export const IMOVEIS = [['CASA', 'Casa'], ['APARTAMENTO', 'Apartamento'], ['COMERCIO', 'Comércio']];
// "Quando você precisa?" (card completo, 13/12): o id é o que a API aceita.
export const QUANDO = [['HOJE', 'Hoje'], ['AMANHA', 'Amanhã'], ['ESTA_SEMANA', 'Esta semana'], ['SEM_PRESSA', 'Sem pressa']];

const BARULHO = { 'Barulho excessivo': 'Faz barulho', 'Fazendo barulho': 'Faz barulho', 'Ruído excessivo': 'Faz barulho', 'Ruído anormal': 'Faz barulho', 'Ruído ou vibração': 'Faz barulho' };
const VAZA = { 'Vazamento de água': 'Vaza água', 'Vazando água': 'Vaza água' };
const OUTRO = { 'Outro problema': 'Outro' };

export const EQUIPAMENTOS = {
  geladeira: {
    pasta: 'geladeiras', nome: 'Geladeira', sua: 'Sua geladeira', sobre: 'Sobre a sua geladeira', marca: 'Ex.: Brastemp BRM44 ou está na etiqueta',
    // Onde fica a etiqueta (desenho aprovado). Nos outros equipamentos a dica sai sem o lugar até o Pablo aprovar cada texto.
    etiquetaOnde: 'na geladeira, fica na parede interna',
    nacional: { caption: 'CONSERTO DE GELADEIRAS', p: 'Um técnico parceiro especializado em refrigeração recebe seu pedido e fala com você pelo WhatsApp. Sem cadastro e sem senha.', relato: 'Ex.: começou ontem, o freezer continua gelando' },
    tipos: ['Frost free', 'Degelo manual', 'Side by side', 'Inverse (freezer embaixo)'],
    defeitos: ['Não gela o refrigerador', 'Não congela o freezer', 'Não liga', 'Vaza água', 'Gela pouco', 'Acumula gelo no freezer', 'Faz barulho', 'Liga e desliga toda hora', 'Porta não veda', 'Desarma o disjuntor', 'Outro'],
    cartoes: { ...BARULHO, ...VAZA, ...OUTRO, 'Não gela': 'Não gela o refrigerador', 'Freezer gela, geladeira não': 'Não gela o refrigerador', 'Não gela embaixo': 'Não gela o refrigerador',
      'Liga e desliga': 'Liga e desliga toda hora', 'Formando gelo': 'Acumula gelo no freezer' },
  },
  'refrigeracao-comercial': {
    pasta: 'refrigeracao-comercial', nome: 'Refrigeração comercial', sua: 'Seu equipamento de refrigeração comercial', sobre: 'Sobre o seu equipamento', marca: 'Ex.: Metalfrio VB40 ou está na etiqueta',
    tipos: ['Expositor ou balcão refrigerado', 'Freezer horizontal', 'Geladeira comercial', 'Cervejeira'],
    defeitos: ['Não gela', 'Gela pouco', 'Não liga', 'Liga e desliga toda hora', 'Acumula gelo', 'Faz barulho', 'Vaza água', 'Porta não veda', 'Desarma o disjuntor', 'Outro'],
    cartoes: { ...BARULHO, ...VAZA, ...OUTRO, 'Não está refrigerando': 'Não gela', 'Formação de gelo': 'Acumula gelo', 'Formando gelo': 'Acumula gelo',
      'Liga e desliga': 'Liga e desliga toda hora', 'Porta sem vedação': 'Porta não veda' },
  },
  'camara-fria': {
    pasta: 'camara-fria', nome: 'Câmara fria', sua: 'Sua câmara fria', sobre: 'Sobre a sua câmara fria', marca: 'Ex.: marca da unidade condensadora ou está na etiqueta',
    tipos: ['Resfriados', 'Congelados'],
    defeitos: ['Não chega na temperatura', 'Não gela', 'Não liga', 'Compressor não desliga', 'Evaporador congelado', 'Liga e desliga toda hora', 'Alarme ou erro no painel', 'Vaza água', 'Faz barulho', 'Outro'],
    cartoes: { ...BARULHO, ...VAZA, ...OUTRO, 'Não atinge a temperatura': 'Não chega na temperatura', 'Formando gelo': 'Evaporador congelado', 'Liga e desliga': 'Liga e desliga toda hora' },
  },
  'maquina-de-lavar': {
    pasta: 'maquinas-de-lavar', nome: 'Máquina de lavar', sua: 'Sua máquina de lavar', sobre: 'Sobre a sua máquina de lavar', marca: 'Ex.: Electrolux LAC12 ou está na etiqueta',
    tipos: ['Abertura por cima', 'Abertura frontal', 'Tanquinho'],
    defeitos: ['Não liga', 'Não enche de água', 'Não bate a roupa', 'Não centrifuga', 'Não escoa a água', 'Para no meio do ciclo', 'Vaza água', 'Faz barulho', 'Erro no painel', 'Outro'],
    cartoes: { ...BARULHO, ...VAZA, ...OUTRO, 'Não drena a água': 'Não escoa a água' },
  },
  'lava-e-seca': {
    pasta: 'lava-e-seca', nome: 'Lava e seca', sua: 'Sua lava e seca', sobre: 'Sobre a sua lava e seca', marca: 'Ex.: Samsung WD11 ou está na etiqueta',
    tipos: [],
    defeitos: ['Não seca', 'Não centrifuga', 'Não enche de água', 'Não escoa a água', 'Para no meio do ciclo', 'Erro no painel', 'Vaza água', 'Faz barulho', 'Não liga', 'Outro'],
    cartoes: { ...BARULHO, ...VAZA, ...OUTRO, 'Não seca as roupas': 'Não seca' },
  },
  'micro-ondas': {
    pasta: 'micro-ondas', nome: 'Micro-ondas', sua: 'Seu micro-ondas', sobre: 'Sobre o seu micro-ondas', marca: 'Ex.: Panasonic NN-ST25 ou está na etiqueta',
    tipos: ['De bancada', 'Embutido'],
    defeitos: ['Não esquenta', 'Não liga', 'Prato não gira', 'Faísca dentro', 'Painel não responde', 'Desliga sozinho', 'Faz barulho', 'Porta com defeito', 'Outro'],
    cartoes: { ...BARULHO, ...OUTRO, 'Faíscas no interior': 'Faísca dentro', 'Não aquece': 'Não esquenta' },
  },
  'adegas-climatizadas': {
    pasta: 'adegas', nome: 'Adega climatizada', sua: 'Sua adega', sobre: 'Sobre a sua adega', marca: 'Ex.: Brastemp BZC12 ou está na etiqueta',
    tipos: ['Com compressor', 'Termoelétrica', 'Não sei'],
    defeitos: ['Não resfria', 'Temperatura oscilando', 'Não liga', 'Painel apagado', 'Formando gelo', 'Umidade ou condensação', 'Vaza água', 'Faz barulho', 'Porta não veda', 'Outro'],
    cartoes: { ...BARULHO, ...VAZA, ...OUTRO, 'Não refrigera': 'Não resfria', 'Temperatura oscila': 'Temperatura oscilando', 'Condensação excessiva': 'Umidade ou condensação',
      'Porta sem vedação': 'Porta não veda' },
  },
  bebedouros: {
    pasta: 'bebedouros', nome: 'Bebedouro', sua: 'Seu bebedouro', sobre: 'Sobre o seu bebedouro', marca: 'Ex.: IBBL FR600 ou está na etiqueta',
    tipos: ['De garrafão', 'De pressão (ligado na água)', 'Purificador'],
    defeitos: ['Não gela a água', 'Não esquenta a água', 'Água não sai', 'Não liga', 'Liga e desliga toda hora', 'Vaza água', 'Faz barulho', 'Água com gosto ruim', 'Torneira com defeito', 'Outro'],
    cartoes: { ...BARULHO, ...VAZA, ...OUTRO, 'Água não gela': 'Não gela a água', 'Liga e desliga': 'Liga e desliga toda hora' },
  },
  'ar-condicionado': {
    pasta: 'ar-condicionado', nome: 'Ar-condicionado', sua: 'Seu ar-condicionado', sobre: 'Sobre o seu ar-condicionado', marca: 'Ex.: LG Dual Inverter 12.000 BTUs ou está na etiqueta',
    tipos: ['Split', 'Janela', 'Portátil', 'Piso-teto ou cassete'],
    defeitos: ['Não gela', 'Gela pouco', 'Não liga', 'Pingando água', 'Faz barulho', 'Desliga sozinho', 'Congelando', 'Cheiro ruim', 'Luz piscando ou erro', 'Outro'],
    cartoes: { ...BARULHO, ...OUTRO, 'Não está gelando': 'Não gela', 'Evaporadora congelando': 'Congelando', 'Liga e desliga': 'Desliga sozinho',
      'Vazamento de água': 'Pingando água', 'Vazando água': 'Pingando água' },
  },
  'climatizadores-de-ar': {
    pasta: 'climatizadores', nome: 'Climatizador de ar', sua: 'Seu climatizador', sobre: 'Sobre o seu climatizador', marca: 'Ex.: Britânia BCL15 ou está na etiqueta',
    tipos: [],
    defeitos: ['Não refresca', 'Não ventila', 'Não liga', 'Não puxa água', 'Vaza água', 'Faz barulho', 'Cheiro ruim', 'Controle não funciona', 'Desliga sozinho', 'Outro'],
    cartoes: { ...BARULHO, ...VAZA, ...OUTRO, 'Não circula água': 'Não puxa água' },
  },
};

/** As 21 páginas da F3: home, as 10 nacionais (9 serviços + geladeiras) e as 10 de Campinas. */
export function paginas() {
  const lista = [{ arquivo: 'index.html', tipo: 'home' }];
  for (const [id, e] of Object.entries(EQUIPAMENTOS)) {
    lista.push({ arquivo: e.pasta + '/index.html', tipo: 'nacional', equipamento: id });
    lista.push({ arquivo: 'campinas/' + e.pasta + '/index.html', tipo: 'campinas', equipamento: id });
  }
  return lista;
}

/** Cartão de defeito → botão do formulário (igual, sinônimo da tabela, ou null: o texto vai para o relato). */
export function defeitoDoCartao(equipamento, cartao) {
  const e = EQUIPAMENTOS[equipamento];
  if (!e) return null;
  if (e.defeitos.includes(cartao)) return cartao;
  const m = e.cartoes[cartao];
  return m && e.defeitos.includes(m) ? m : null;
}
