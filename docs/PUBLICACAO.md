# Oficina de Clientes — publicação

- Site: https://www.oficinadeclientes.com.br/ (HostGator, pasta oficinadeclientes.com.br, conta FTP deploy@oficinadeclientes.com.br; senha só nos Secrets do GitHub).
- Publicação: todo push na `main` publica por FTPS (`.github/workflows/publicar.yml`). Regra do Pablo (02/12/2026): alterações aprovadas no chat são publicadas pelo Claude, sem etapa manual.
- O estado do deploy fica no servidor em `.ftp-deploy-sync-state-oficina-v12.json`. Arquivos que saírem do repositório são apagados do servidor no deploy seguinte.
- Base: Oficina-Home-V12 (02/12/2026) = V11 publicada à mão + página de parceiros corrigida + GTM-TJB9ZRHP + rastreamento de cliques no WhatsApp (assets/oc-tracking.js).
- Site antigo da agência (marketing para técnicos), blog e workflows do Instagram: branch `arquivo-site-agencia`.
- Plano de melhorias: https://claude.ai/artifact/N67GYZzL811eB1qVaA2hBa
