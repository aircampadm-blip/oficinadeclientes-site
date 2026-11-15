# Site da agência: versão 2 (Cadência, nome de trabalho)

Feito do zero em 15/11/2026, substitui a primeira versão do ChatGPT. HTML estático, sem dependências externas: a fonte (Archivo, licença OFL) está em `assets/`.

## Arquivos
- `index.html`: página completa (CSS e JS embutidos).
- `assets/archivo.woff2`: fonte variável (largura + peso).
- `assets/favicon.svg`: ícone da marca.
- `assets/img/`: 6 imagens ilustrativas geradas no Canva (WebP + JPG de reserva), revisadas tecnicamente pelo Pablo.
- `assets/archivo-OFL.txt`: licença da fonte.

## Identidade proposta (provisória até aprovação)
- Nome de trabalho: **Cadência**, ideia de ritmo regular de clientes. Domínio agenciacadencia.com.br estava disponível em 15/11/2026 (Registro.br). Falta verificar de novo e pesquisar conflito de marca no INPI antes de registrar.
- Cores: azul-noite #0F2A3D, amarelo-sinal #FFC629, névoa #EEF1F0, branco #FFFFFF, chumbo #56636B.
- Tipografia: Archivo. Títulos condensados (largura 68%, peso 800); texto em largura normal.
- Marca: quadrado azul-noite com quatro barras amarelas alternando alto/baixo (um compasso).
- Para trocar o nome: buscar "Cadência" no index.html (cabeçalho, título, rodapé, mensagens de WhatsApp).

## Estado
- Prévia com noindex e faixa "Prévia para revisão". Não publicada na HostGator.
- WhatsApp vazio: `AGENCY_WHATSAPP` no script. Com o número no formato 55DDDNÚMERO, os botões do simulador e do contato passam a abrir o WhatsApp com a mensagem pronta.
- Simulador conferido em 12 combinações contra a tabela do briefing (seção 21), todas corretas.
- Testado em 390px (celular) e 1366px (desktop): sem rolagem lateral e sem erros de JavaScript.

## Antes do lançamento
1. Aprovar nome e domínio; trocar o nome se for outro.
2. Preencher `AGENCY_WHATSAPP` e testar cada botão.
3. Foto do Pablo no lugar do monograma "PM" (seção Quem faz).
4. Criar imagem de compartilhamento (og:image) e canonical com o domínio final.
5. Remover a faixa de prévia e o noindex só no lançamento.
6. Publicar primeiro em subdomínio/pasta de teste autorizada, sem tocar em aircamp.com.br.
