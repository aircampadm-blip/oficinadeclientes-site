# Oficina de Clientes: notas de publicação

Domínio: https://www.oficinadeclientes.com.br/ (HostGator, pasta oficinadeclientes.com.br, conta FTP deploy@oficinadeclientes.com.br).
Deploy: push na `main` publica por FTPS (`.github/workflows/publicar.yml`). Revisões ficam em branches até aprovação.

## Marca
- Nome: Oficina de Clientes. Complemento: "Marketing para serviços técnicos".
- Símbolo: "oc" amarelo (#FFC629) em quadrado azul-noite (#0F2A3D). Arquivo: assets/favicon.svg.
- Imagem de compartilhamento: assets/og-image.png (1200x630).

## Configuração única
- WhatsApp: `CONFIG.whatsapp` no script do index.html (55 + DDD + número). Vazio = botões levam à seção de contato.
  Usar somente o número confirmado para a Oficina de Clientes; nunca o da AirCamp.

## Arquivos aguardados (basta salvar com o nome indicado)
- assets/img/pablo-mansur.jpg: foto real do Pablo (retrato 4:5). Sem ela aparece o monograma "PM".
- assets/img/aircamp-perfil.webp: print do Perfil da Empresa da AirCamp. Sem ele aparece "aguardando arquivo".

## Antes do lançamento
1. Preencher o WhatsApp e testar todos os botões.
2. Incluir os arquivos acima ou remover os blocos de espera.
3. Trocar `noindex, nofollow` por `index, follow` (a faixa de prévia já foi retirada em 15/11/2026).

## Pendências comerciais (não escrever no site sem decisão)
- Quando começa a primeira mensalidade (gestão e hospedagem).
- Número de parcelas, juros e descontos semestrais/anuais.
- Valor da renovação anual do domínio.

## Tabela vigente (15/11/2026)
- Landing page R$ 499 (+ R$ 29/mês de hospedagem; página adicional R$ 299 + R$ 9/mês).
- Perfil da Empresa R$ 299. Landing page + Perfil R$ 699 (R$ 99 a menos que separado).
- Site institucional R$ 2.490 (+ R$ 49/mês de hospedagem).
- Google Ads, só mensalidade, sem implantação: básico R$ 399/mês e avançado R$ 799/mês, com até 4 serviços anunciados incluídos; a partir do 5º serviço, + R$ 49/mês (básico) ou + R$ 99/mês (avançado).
- SEO contínuo R$ 499/mês por site, sem implantação. Atualizações simples R$ 99/mês.

## Blog (15/11/2026)
- blog/index.html e 3 artigos em blog/<slug>/index.html, com estilo em assets/blog.css.
- Artigos: google-ads-para-assistencia-tecnica, seo-para-tecnicos, landing-page-e-perfil-da-empresa-no-google.
- Cada artigo lista as fontes oficiais do Google usadas. Sem preços da agência nos artigos (só links para as seções do site).
- No lançamento, trocar `noindex, nofollow` também nas páginas do blog.
