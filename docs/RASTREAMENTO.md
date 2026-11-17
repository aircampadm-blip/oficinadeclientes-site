# Rastreamento da Oficina de Clientes
Atualização: 17/11/2026.

## Auditoria
Sem GTM, gtag ou conversão no HTML/JS anterior. Home, /criacao-de-sites/ e /perfil-da-empresa-no-google/ públicas também sem tags.
ID fornecido por texto: GTM-TJB9ZRHP. Versão pública observada: 1, destino AW-18580548143. Isso não confirma propriedade da conta. Não foi encontrado rótulo WhatsApp na configuração publicada.
O número de cliente 802-005-6060 não é o identificador da tag.

## Instalação
Snippet GTM padrão no head, noscript após body, em nove páginas públicas. Sem segundo gtag.js. Prévia antiga sem rastreamento.
Script comum assets/whatsapp-tracking.js com inicialização única e listener delegado de click/auxclick.
Evento oc_whatsapp_click, origem website. Uma entrada por ativação. Cobre links dinâmicos, SVG, teclado, simulador, menu, rodapé e flutuante.
Não envia href, query, telefone ou mensagem ao dataLayer. Não intercepta navegação.

## Pendente: conversão Ads
Obter ID e rótulo confirmados da ação (ou send_to completo do Google).
Nome recomendado: Clique no WhatsApp — Site; nunca mensagem recebida nem venda.
No GTM, usar UMA tag de conversão Google Ads com ID e rótulo confirmados; disparar somente no evento personalizado exato oc_whatsapp_click.
Não usar também Just Links, cliques genéricos, conversion inline ou importação GA4 da mesma ação como segunda conversão principal.
Revisar tag base/vinculação existentes antes de acrescentar algo. Não duplicar a tag Google presente no contêiner.
Não inventar valor monetário ou transação. Revisar contagem Uma no Ads para leads com o titular.
Validar disparo único em Tag Assistant na home e /criacao-de-sites/ em todos os tipos de CTA.
Sem rótulo e publicação da conversão no GTM, o evento de clique está preparado, mas a conversão Ads não está concluída.
Mensagem pelo recurso do próprio anúncio deve ser acompanhada separadamente no Google Ads.
Um evento por clique não impede duplicação se outra tag for configurada depois; conferir o contêiner final e a requisição de conversão.
