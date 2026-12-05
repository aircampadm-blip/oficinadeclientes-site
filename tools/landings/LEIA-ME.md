# Landing pages de anúncio por cidade

Base pronta, **sem conteúdo**: as páginas reais esperam o layout aprovado pelo coordenador com o Pablo.

- **Dados por cidade:** `cidades/<cidade>.json`, com `slug`, `nome`, `uf`, `textos` e `listas` (bairros, região...) e `paginas`.
  - Cada página tem `equipamento`, `modelo`, `variante` (opcional) e `defeitos`, e pode sobrepor `textos` e `listas`.
  - Modelo do formato: `tools/fixtures/landings/cidades/cidade-ficticia.json`.
- **Layouts:** `modelos/<modelo>.html`.
  - `{{campo}}` vira texto escapado.
  - `{{#lista}}…{{/lista}}` repete o trecho para cada item: `{{.}}` é o item; nos defeitos, use `{{defeito}}` e `{{whatsapp}}`.
  - O gerador também entrega `cidade`, `uf`, `url`, `equipamento` e `whatsapp` (link geral do WhatsApp).
  - Até 6 modelos por equipamento: cada página escolhe o seu, e as variantes vão em `/<cidade>/<equipamento>/<variante>/`.
- **URL:** `/<cidade>/<equipamento>/`, com o **mesmo nome de pasta das páginas de serviço** (`geladeiras`, `maquinas-de-lavar`...). É dele que o `oc-tracking.js` tira o `oc_equipamento`. Com outro nome, o evento sairia como "geral".
- **Travas** (sem elas, nada é gravado):
  - noindex;
  - canonical igual à própria URL;
  - GTM-TJB9ZRHP;
  - `/assets/oc-tracking.js`;
  - todo WhatsApp no 5519996665328;
  - ao menos um link com `data-defeito`;
  - equipamento entre os 10 do site;
  - nenhum campo do modelo sem valor.
- **Gerar:** `node tools/gerar-landings.mjs`. As páginas geradas entram no commit, porque a publicação envia o que está na main. `tools/` não vai para o servidor.
- **Testes:** `node --test tools/gerar-landings.test.mjs`.
