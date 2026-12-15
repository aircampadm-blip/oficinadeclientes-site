// Dados do formulário de atendimento (F3 do plano do formulário; desenho aprovado em .coordenacao/formulario/desenho/ da V1).
// Uma entrada por equipamento: o id é o que a API (/publico/formulario/*) aceita; as listas de defeitos seguem a ORD-001.
// "cartoes" liga o nome de cada cartão de defeito da página (data-defeito) ao botão do formulário que ele marca
// (Coordenador, 12/12 23:08: a correspondência mais próxima; sem correspondência, o texto do cartão vai para o campo livre, hoje "Ou conte com suas palavras").

export const WHATSAPP = '5519995176568'; // número novo da Oficina (decisão 1 do Pablo); o único do site
export const WHATSAPP_VISIVEL = '(19) 99517-6568';
export const WHATSAPP_ANTIGO = '5519996665328';
export const WHATSAPP_ANTIGO_VISIVEL = '(19) 99666-5328';
export const API = 'https://portal.oficinadeclientes.com.br';
// "Quando você precisa?" (card completo, 13/12): o id é o que a API aceita.
export const QUANDO = [['HOJE', 'Hoje'], ['AMANHA', 'Amanhã'], ['ESTA_SEMANA', 'Esta semana'], ['SEM_PRESSA', 'Sem pressa']];

const BARULHO = { 'Barulho excessivo': 'Faz barulho', 'Fazendo barulho': 'Faz barulho', 'Ruído excessivo': 'Faz barulho', 'Ruído anormal': 'Faz barulho', 'Ruído ou vibração': 'Faz barulho' };
const VAZA = { 'Vazamento de água': 'Vaza água', 'Vazando água': 'Vaza água' };

export const ICONES_DEFEITOS = {
  'Não gela o refrigerador': 'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM5 9h14M9 12v3',
  'Não congela o freezer': 'M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5',
  'Ambos não funcionam': 'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM5 9h14M3 3l18 18',
  'Não liga': 'M12 3v8M7.1 6.3a7 7 0 1 0 9.8 0',
  'Gela pouco': 'M14 14.8V4a2 2 0 1 0-4 0v10.8a4 4 0 1 0 4 0zM12 14v-3',
  'Não centrifuga': 'M20 12a8 8 0 1 1-2.3-5.6M20 4v4h-4',
  'Não puxa água': 'M12 3v12M7 10l5 5 5-5M5 21h14',
  'Não solta a água': 'M12 21V9M7 14l5-5 5 5M5 3h14',
  'Vaza água': 'M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11z',
  'Não seca': 'M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11zM4 4l16 16',
  'Mostra código de erro': 'M12 3l9 16H3L12 3zM12 10v4M12 17v.01',
  'Não gela': 'M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5',
  'Pinga água': 'M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11z',
  'Faz barulho': 'M4 10v4h3l5 4V6L7 10H4zM16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12',
  'Não esquenta': 'M8 3c0 3 3 3 3 6s-3 3-3 6M14 3c0 3 3 3 3 6s-3 3-3 6',
  'Prato não gira': 'M20 12a8 8 0 1 1-2.3-5.6M20 4v4h-4',
  'Faísca dentro': 'M13 2L4 14h7l-1 8 9-12h-7l1-8z',
  'Acumula gelo': 'M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5',
  'Não atinge a temperatura': 'M14 14.8V4a2 2 0 1 0-4 0v10.8a4 4 0 1 0 4 0zM12 14v-3',
  'Não gela a água': 'M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5',
  'Não sai vento': 'M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7',
  'Não umidifica': 'M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11z',
};

export const EQUIPAMENTOS = {
  geladeira: {
    pasta: 'geladeiras', nome: 'Geladeira', icone: 'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM5 9h14M9 5v2M9 12v3',
    sua: 'Sua geladeira', sobre: 'Sobre a sua geladeira', marca: 'Ex.: Brastemp BRM44 ou está na etiqueta',
    nacional: { caption: 'CONSERTO DE GELADEIRAS', relato: 'Ex.: começou ontem, o freezer continua gelando' },
    defeitos: ['Não gela o refrigerador', 'Não congela o freezer', 'Ambos não funcionam', 'Não liga', 'Gela pouco'],
    cartoes: { 'Não gela': 'Não gela o refrigerador', 'Freezer gela, geladeira não': 'Não gela o refrigerador', 'Não gela embaixo': 'Não gela o refrigerador' },
  },
  'maquina-de-lavar': {
    pasta: 'maquinas-de-lavar', nome: 'Máquina de lavar', icone: 'M5 2h14a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM3 7h18M7 4.5h.01M16.5 14.5a4.5 4.5 0 1 1-9 0a4.5 4.5 0 1 1 9 0z',
    sua: 'Sua máquina de lavar', sobre: 'Sobre a sua máquina de lavar', marca: 'Ex.: Electrolux LAC12 ou está na etiqueta',
    defeitos: ['Não liga', 'Não centrifuga', 'Não puxa água', 'Não solta a água', 'Vaza água'],
    cartoes: { ...VAZA, 'Não drena a água': 'Não solta a água', 'Não enche de água': 'Não puxa água', 'Não escoa a água': 'Não solta a água' },
  },
  'lava-e-seca': {
    pasta: 'lava-e-seca', nome: 'Lava e seca', icone: 'M5 2h14a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM3 7h18M16.5 14.5a4.5 4.5 0 1 1-9 0a4.5 4.5 0 1 1 9 0zM9.5 14.5c1-1 2-1 2.5 0s1.5 1 2.5 0',
    sua: 'Sua lava e seca', sobre: 'Sobre a sua lava e seca', marca: 'Ex.: Samsung WD11 ou está na etiqueta',
    defeitos: ['Não liga', 'Não seca', 'Não centrifuga', 'Vaza água', 'Mostra código de erro'],
    cartoes: { ...VAZA, 'Não seca as roupas': 'Não seca', 'Erro no painel': 'Mostra código de erro' },
  },
  'ar-condicionado': {
    pasta: 'ar-condicionado', nome: 'Ar-condicionado', icone: 'M3 5h18a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM6 10h12M7 16v2M12 16v3M17 16v2',
    sua: 'Seu ar-condicionado', sobre: 'Sobre o seu ar-condicionado', marca: 'Ex.: LG Dual Inverter 12.000 BTUs ou está na etiqueta',
    defeitos: ['Não gela', 'Não liga', 'Pinga água', 'Faz barulho', 'Mostra código de erro'],
    cartoes: { ...BARULHO, 'Não está gelando': 'Não gela', 'Vazamento de água': 'Pinga água', 'Vazando água': 'Pinga água', 'Erro no painel': 'Mostra código de erro' },
  },
  'micro-ondas': {
    pasta: 'micro-ondas', nome: 'Micro-ondas', icone: 'M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM5 8h11v8H5zM19 9v.01M19 12v.01M19 15v.01',
    sua: 'Seu micro-ondas', sobre: 'Sobre o seu micro-ondas', marca: 'Ex.: Panasonic NN-ST25 ou está na etiqueta',
    defeitos: ['Não esquenta', 'Não liga', 'Prato não gira', 'Faísca dentro'],
    cartoes: { 'Faíscas no interior': 'Faísca dentro', 'Não aquece': 'Não esquenta' },
  },
  'refrigeracao-comercial': {
    pasta: 'refrigeracao-comercial', nome: 'Refrigeração comercial', icone: 'M4 2h16v20H4zM4 7h16M4 12h16M4 17h16',
    sua: 'Seu equipamento de refrigeração comercial', sobre: 'Sobre o seu equipamento', marca: 'Ex.: Metalfrio VB40 ou está na etiqueta',
    defeitos: ['Não gela', 'Não liga', 'Gela pouco', 'Acumula gelo'],
    cartoes: { 'Não está refrigerando': 'Não gela', 'Formação de gelo': 'Acumula gelo', 'Formando gelo': 'Acumula gelo' },
  },
  'camara-fria': {
    pasta: 'camara-fria', nome: 'Câmara fria', icone: 'M4 3h16v18H4zM12 8v8M8.5 10l7 4M15.5 10l-7 4',
    sua: 'Sua câmara fria', sobre: 'Sobre a sua câmara fria', marca: 'Ex.: marca da unidade condensadora ou está na etiqueta',
    defeitos: ['Não atinge a temperatura', 'Não liga', 'Acumula gelo', 'Vaza água'],
    cartoes: { ...VAZA, 'Formando gelo': 'Acumula gelo' },
  },
  'adegas-climatizadas': {
    pasta: 'adegas', nome: 'Adega climatizada', icone: 'M10 2h4v4l2 3v12a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9l2-3zM8 13h8',
    sua: 'Sua adega', sobre: 'Sobre a sua adega', marca: 'Ex.: Brastemp BZC12 ou está na etiqueta',
    defeitos: ['Não gela', 'Não liga', 'Gela pouco', 'Faz barulho'],
    cartoes: { ...BARULHO, 'Não refrigera': 'Não gela' },
  },
  bebedouros: {
    pasta: 'bebedouros', nome: 'Bebedouro', icone: 'M9 2h6v5H9zM6 7h12v15H6zM10 12h4M12 12v4',
    sua: 'Seu bebedouro', sobre: 'Sobre o seu bebedouro', marca: 'Ex.: IBBL FR600 ou está na etiqueta',
    defeitos: ['Não gela a água', 'Não liga', 'Vaza água'],
    cartoes: { ...VAZA, 'Água não gela': 'Não gela a água' },
  },
  'climatizadores-de-ar': {
    pasta: 'climatizadores', nome: 'Climatizador', icone: 'M20 12a8 8 0 1 1-16 0a8 8 0 1 1 16 0zM13.5 12a1.5 1.5 0 1 1-3 0a1.5 1.5 0 1 1 3 0zM12 4v6.5M18.5 15.5l-5.2-2.7M5.5 15.5l5.2-2.7',
    sua: 'Seu climatizador', sobre: 'Sobre o seu climatizador', marca: 'Ex.: Britânia BCL15 ou está na etiqueta',
    defeitos: ['Não liga', 'Não sai vento', 'Não umidifica', 'Vaza água'],
    cartoes: { ...VAZA, 'Não circula água': 'Não umidifica', 'Não ventila': 'Não sai vento' },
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
