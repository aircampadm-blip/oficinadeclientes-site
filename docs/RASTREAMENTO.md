# Rastreamento — 17/11/2026

GTM-TJB9ZRHP instalado uma vez em nove páginas públicas; prévia antiga excluída. A tag Google AW-18580548143 já é carregada pelo contêiner. Não há segundo gtag.js.

O usuário forneceu por texto o send_to AW-18580548143/iI6MCNihjLodEK_U8ptF da ação Contato. assets/whatsapp-tracking.js envia uma chamada gtag conversion por ativação real de link WhatsApp, além do evento diagnóstico oc_whatsapp_click. Não cria conversão em carregamento. Inicialização única e proteção contra processamento repetido do mesmo evento.

Não configurar outra conversão GTM para oc_whatsapp_click nem importar a mesma ação como segunda conversão principal. A conversão é enviada diretamente pela API gtag, com a tag base do contêiner. Abrangência: menu, hero, planos, simulador, rodapé, flutuante, links dinâmicos e SVG, inclusive /criacao-de-sites/.

Mantidos value 1.0 e currency BRL do snippet fornecido: valor convencional de um clique, não receita de venda. Não há transaction_id. Nenhuma mensagem é enviada pelo teste. Cliques são intenção de contato, não mensagem recebida nem contratação. Recurso de mensagem do anúncio é acompanhado separadamente no Google Ads.

Não altera navegação, layout ou conteúdo dos links. Não envia texto pré-preenchido, telefone ou href no evento personalizado. Testar disparo de requisição com label confirmado na home e criação de sites. Contagem/atribuição final depende do Google Ads e de clique elegível no anúncio; teste direto não prova atribuição.


## GCLID + código de atendimento (17/11/2026)

Planilha: https://docs.google.com/spreadsheets/d/1cWmNZnDRAoBTtkdsrmNvr_2C9G36uAu2ioOyEOsNwuY/edit
Projeto Apps Script: https://script.google.com/home/projects/1F2hZyQAv2GYXPQLJtuGR7pgMdJmzYf1qmWScABybtHllUWEjAe1ynDyJ/edit
Receptor v1: https://script.google.com/macros/s/AKfycbyS_SYuoJoo-Zo7rf9uyHln6_ImCw_ED3Xtd8wb6E3oxLYC8DFElcaQuA-_cJRK1nCfRw/exec

O receptor é público, autorizado pelo proprietário. Executa como Oficina Clientes. A planilha permanece particular; doGet retorna somente saúde do serviço. doPost recebe campos técnicos, valida formato/tamanho, protege fórmulas, usa LockService e deduplica pelo ID de evento. Não permite ler os atendimentos nem recebe telefone, nome ou conteúdo da conversa. Não é uma API autenticada: conhecer a URL permite enviar eventos falsos. Monitorar volume e não tratar registros como prova de anúncio ou conversa.

assets/whatsapp-tracking.js captura gclid, gbraid e wbraid na entrada e conserva a atribuição no navegador por até 90 dias. Uma origem UTM explicitamente diferente substitui a atribuição anterior. Navegação direta sem nova campanha preserva o registro anterior; isso é atribuição local, não comprovação do Google. O bloqueio de armazenamento não deve impedir o WhatsApp. O telefone é validado contra o número da Oficina.

Em cada ativação, acrescenta Código de atendimento: OC-XXXXXXXXXXXX à mensagem existente, sem incluir GCLID na mensagem. O evento tem ID aleatório de 128 bits; o código usa os primeiros 48 bits. A coincidência de códigos, embora improvável, não é matematicamente impossível. Eventos diferentes podem pertencer à mesma pessoa. O código depende de o visitante enviar a mensagem sem removê-lo. Cliques por menu de contexto/copiar link não são instrumentados; clique comum, teclado e botão do meio são.

O envio usa POST simples, fetch com keepalive e beacon de contingência. Só a confirmação JSON ok remove o evento da fila local; beacon não comprova gravação. A fila guarda no máximo dez eventos por 24 horas e reenvia até três por carregamento com o mesmo ID. Falhas de conexão ou fechamento do navegador podem perder registros. Não bloquear a navegação aguardando a gravação.

### Operação

Atendimentos, colunas A:V. A/B/H:V são automáticas. C:G são classificação manual. Status permitidos: Clique registrado; Contato recebido; Não qualificado; Qualificado; Orçamento enviado; Venda; Perdido. Procurar o código da mensagem; se ainda não apareceu, aguardar envio/recarregar. Registrar motivo, valor e datas reais. Clique registrado não significa contato recebido. Não importar testes.

A ação Contato do Ads continua registrando clique WhatsApp com valor simbólico R$ 1. Esta atualização não importa automaticamente leads qualificados nem vendas. Conversões offline exigem uma etapa posterior com ação própria e validação para não duplicar as conversões atuais. Conversas iniciadas pelo recurso de mensagem direto no anúncio não passam pelo site e não recebem este código.

### Metadados opcionais do anúncio

A marcação automática fornece o GCLID; não configurar GCLID estático. Para palavra-chave e IDs, acrescentar no sufixo de URL final da campanha, sem ? inicial:

```text
oc_campaign={campaignid}&oc_adgroup={adgroupid}&oc_ad={creative}&oc_keyword={keyword}&oc_device={device}&oc_matchtype={matchtype}
```

Preservar os parâmetros que já existirem. Não enviar dados pessoais na URL. {keyword} é a palavra-chave cadastrada acionada, não a pesquisa exata digitada. Relatório de termos é separado e sujeito a limites de privacidade. A configuração do sufixo não foi aplicada ao Google Ads neste commit.

### Validação

Testes em VM: preservação da mensagem, ausência de evento em carregamento, navegação entre páginas, novo anúncio/origem, expiração, storage indisponível, ausência de telefone/texto no payload, exclusão de links externos, botão do meio e conversão única por evento. Receptor público respondeu ok em GET e POST; reenvio retornou duplicate:true. Linha técnica identificada com GCLID TESTE_INTEGRACAO_NAO_IMPORTAR e código OC-000000000001 não é lead real.
