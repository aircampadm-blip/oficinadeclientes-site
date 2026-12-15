# Site · preparação e retorno com servidor P9

Somente o Testador ativa a versão após o aceite conjunto e o “pode” da Coordenadora para a revisão e o ambiente. A operação é local. Esta revisão substitui as instruções anteriores de montagem híbrida. É proibido trocar o gerador da revisão exportada, inclusive para o retorno. O fluxo manual do GitHub só verifica a montagem com dados fictícios. Não utilizar o publicador antigo, sincronização incremental ou restauração cega da pasta de técnicos.

## Compatibilidade obrigatória

| Servidor | Árvore do site | Decisão |
| --- | --- | --- |
| P9 com nomeExibicao e exclusão de perfis incompletos, incluindo a5acc5e | Revisão W1 aprovada, íntegra | Candidata, após prova do conjunto |
| Mesmo servidor P9 | da28ac47a4ca63c42f1dc3c104574e683e30dd0d íntegra | Retorno técnico possível após aceite explícito da árvore, sem usar o publicador antigo |
| P9 | fc308e66a0182836f19c0119b0eca140d7c45097 | Bloqueada mesmo com zero perfis. Gerador anterior rejeita nomeExibicao |
| Servidor anterior sem P9 | fc308e6 | Compatibilidade histórica apenas. Não garante a exclusão de empresa isolada |
| Servidor anterior sem P9 | da28ac4 ou W1 | Bloqueada. Não existe fonte confiável de nome pessoal confirmado |

A lista vazia não comprova por si só a versão do servidor. Exigir confirmação da revisão e das migrações pelo Testador. Sem par de ida e volta aprovado para o servidor que continuará ativo, **bloquear a troca antes de alterar a raiz**. Se a reversão exigir o servidor antigo, escalar à Coordenadora. Não há combinação de retorno aprovada para esse caso neste lote.

## Antes da montagem

1. Confirmar a revisão das ferramentas e a árvore limpa do site. Conferir o SHA integral da versão que vai fornecer os arquivos estáticos. O gerador e o versionador são carregados da própria árvore exportada e devem coincidir com os da revisão W1 testada. Divergência bloqueia a montagem. A API deve fornecer primeiroNome e nomeExibicao e excluir quem não tem nome pessoal confirmado.
2. Confirmar que a hospedagem permite preparar uma raiz privada vazia e mudar o diretório servido sem sobreposição. Exigir que a anterior possa ficar fora da área pública. Se a conta só enxerga a raiz ativa ou não há mecanismo de troca, **parar e comunicar à Coordenadora**. Nenhuma conta, configuração ou permissão nova está autorizada por este roteiro.
3. Preservar em local protegido uma cópia integral da raiz ativa, inclusive arquivos ocultos, perfis fora do sitemap, rodapés, regras, estado do FTP e arquivos exclusivos da hospedagem. Conferir os hashes com a origem e testar a restauração em separado. Inventariar aliases, cache e caminhos de outras cidades. Tratar arquivos não geridos pela Oficina antes da troca. Não transportar o estado incremental antigo para a nova raiz.
4. Anotar em UTC a última mudança relevante do servidor, do cadastro, da limpeza ou da cobertura. Aguardar pelo menos 600 segundos e verificar o GET de /api/public/tecnicos?cidade=campinas. Exigir uma resposta gerada **depois** da janela de cache e com menos de 600 segundos de idade. Se ainda houver resposta antiga, aguardar a renovação. Nunca interpretar falha como lista vazia. Conferir os nomes e a elegibilidade na origem. Uma empresa falsamente declarada como pessoa não pode ser identificada com segurança só pelos dados públicos.

## Ensaio sem rede

No PowerShell, na raiz do site, usar uma cópia anterior em pasta separada e um JSON fictício com o formato P9. O exemplo usa o cadastro de teste do repositório. Para ensaiar zero perfis, trocar a lista antes de salvar o JSON. Somente dados fictícios podem ter a data atualizada artificialmente.

```powershell
$sha = git rev-parse HEAD
$alteracao = [datetime]::UtcNow.AddMinutes(-12).ToString('o')
$dados = Get-Content tools/fixtures/tecnicos-ficticio.json -Raw -Encoding utf8 | ConvertFrom-Json
$dados.geradoEm = [datetime]::UtcNow.ToString('o')
$dados | ConvertTo-Json -Depth 12 | Set-Content $arquivoFicticio -Encoding utf8
node tools/publicar-local.mjs --ref $sha --anterior $copiaIsolada --preparar $pastaNova --alterado-em $alteracao --perfis $arquivoFicticio
```

Definir os caminhos locais antes do uso. A pasta nova precisa estar fora da cópia anterior e do repositório, ter diretório pai existente e ainda não existir. Para a volta com servidor P9, repetir com o SHA integral da28ac47a4ca63c42f1dc3c104574e683e30dd0d, a pasta publico da primeira montagem como cópia isolada e outra pasta nova. O comando usa git archive, exige geração integral e valida a lista, o sitemap, os 13 rodapés e a árvore de perfis. Em falha, não utilizar o diretório incompleto. Conferir com `node --test tools/arvore-publica.test.mjs tools/gerar-tecnicos.test.mjs`.

## Preparação autorizada para a troca

Omitir --perfis consulta a API pública. Isso só cabe ao Testador autorizado. O instante deve ser o real da última alteração. O comando local sem --enviar não usa FTPS. Para transferir, especificar uma raiz de preparo já existente, privada e vazia, usando o arquivo de acesso próprio dessa raiz. Verificar a associação da conta ao diretório da hospedagem e confirmar que não existem arquivos ocultos. A opção de confirmação não verifica se o diretório é privado. A listagem bloqueia destinos visivelmente ocupados. O curl usa FTPS explícito com certificado e nome do servidor verificados, sem opções locais do curl. Não aceitar exceção de certificado.

```powershell
node tools/publicar-local.mjs --ref $shaAprovado --anterior $backupConferido --preparar $pastaNova --alterado-em $instanteRealUTC --enviar --raiz-privada-vazia --segredos $arquivoAcessoPreparo
```

A transferência verifica SHA-256 por leitura de cada arquivo enviado. Qualquer erro impede prosseguir. Não ativar uma transferência incompleta nem reaproveitar a pasta parcial. Apenas o conteúdo de publico é destinado à raiz nova. Manter fonte, arquivo tar e manifesto.json em área protegida. O manifesto contém os hashes antigos e novos, a revisão estática, o hash do gerador, as URLs novas, as retiradas e a união dos caminhos de perfis, inclusive index.html.

## Troca e volta

1. Conferir o inventário real da raiz privada contra ativos no manifesto, inclusive a ausência de caminhos extras. Conferir cada retirada e distinguir perfis, arquivos compartilhados, aliases e configurações. Se algum arquivo exclusivo for necessário, preservar a raiz anterior e interromper até conciliar. Não copiar diretórios de perfis antigos. Conferir novamente o conjunto público e a idade da resposta imediatamente antes de ativar. Se mudou ou expirou, obter resposta nova e repetir a preparação.
2. Com zero publicáveis, exigir somente tecnicos/campinas/index.html com “Em breve” e noindex,follow. Nenhum perfil ou índice no sitemap e nenhum link de técnicos nos 13 rodapés. Com perfis, confirmar a pessoa com ou sem empresa, o link direto e o critério de três avaliações para indexar. O caminho do perfil antigo deve desaparecer mesmo quando o slug mudou.
3. Pelo mecanismo de troca previamente validado na hospedagem, apontar a raiz servida para a árvore privada conferida em uma operação. Manter a anterior íntegra e inacessível por HTTP. Nunca copiar por cima. Essa troca não é feita pelo script. Se necessário para impedir exposição durante a mudança, só prosseguir com isolamento prévio autorizado das rotas afetadas.
4. Verificar a origem e a borda pública com GET sem abrir contatos. Testar os caminhos de conferirPerfis com e sem index.html e acompanhar redirecionamentos canônicos. Exigir 404 ou 410 finais para perfis retirados, nenhum texto pessoal antigo, 200 nos ativos e HTML esperado. Conferir cache, inclusive Age e Cache-Control. Repetir após 600 segundos e após o maior prazo de cache efetivo se superior. Conferir também /parceiros/, as dez páginas de Campinas, sitemap e rodapés. Nenhum GET deve disparar mensagens. Em divergência, suspender o aceite e comunicar à Coordenadora.
5. Se precisar voltar com o servidor atualizado, usar a árvore integral de retorno da28ac4 aprovada, gerada com o conjunto P9 vigente. Preservar a versão substituída em quarentena privada e executar as mesmas verificações. Nunca reativar o backup anterior se contiver perfil inelegível ou empresa isolada. Se não houver volta segura, proteger as rotas afetadas conforme autorização e escalar imediatamente. Não apagar a cópia privada, reenviar o FTP antigo, restaurar banco ou mudar o servidor por este roteiro.

Registrar revisões, hashes, horários UTC, caminho protegido do inventário e resultados sem reproduzir dados pessoais ou credenciais.
