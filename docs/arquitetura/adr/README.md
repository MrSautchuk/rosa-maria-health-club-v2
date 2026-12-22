# Decisões de arquitetura (ADR) — Rosa Maria Health Club

Cada arquivo registra **uma** decisão: o contexto, as opções, o que foi decidido e o que isso causa.
ADR aceito não é editado; se a decisão mudar, escreve-se um ADR novo que "substitui" o antigo.

| ADR | Título | Status | Data |
| --- | --- | --- | --- |
| [0001](0001-stack.md) | Manter Node.js + Express + SQLite + React/PWA, sincronização própria | Aceito, revisado para a nuvem sem Docker | 29/11/2026 |
| [0002](0002-sincronizacao-offline.md) | Sincronização offline por fila de operações e versão por registro | Aceito | 29/11/2026 |
| [0003](0003-nome-fixo-e-certificado.md) | Nome fixo na rede (`rosamaria.local` / `rosamaria.home.arpa`) e certificado | DESCARTADO em 20/12/2026 (nuvem, sem rede local) | 29/11/2026 |
| [0004](0004-acesso-e-criptografia-no-celular.md) | Código de acesso, sessões, aparelhos, criptografia no celular e digital | SUPERADO por 0012 e 0002 | 29/11/2026 |
| [0005](0005-backup-por-email.md) | Backup diário por Gmail, criptografado para o código de recuperação | DESCARTADO (substituído por 0014) | 29/11/2026 |
| [0006](0006-pacote-de-atualizacao.md) | Pacote de atualização por pendrive, assinado, com volta automática | DESCARTADO | 29/11/2026 |
| [0007](0007-migrations-sqlite.md) | Migrations versionadas e reversíveis no SQLite, sem biblioteca | Aceito | 29/11/2026 |
| [0008](0008-marcacao-por-exercicio.md) | Marcação por exercício; "treino realizado" calculado | Aceito | 29/11/2026 |
| [0009](0009-desbloqueio-rapido-e-trava-imediata-no-celular.md) | Bloqueio do app com digital (como os apps de banco) | Aceito (20/12/2026) | 29/11/2026 |
| [0009](0009-desbloqueio-rapido-e-trava-imediata-no-celular.md) | Bloqueio do app com digital (como os apps de banco) | ACEITO (20/12/2026) | 29/11/2026 |
| [0010](0010-senha-do-email-com-codigo-de-recuperacao.md) | Senha do e-mail do backup só com o código de recuperação | DESCARTADO | 29/11/2026 |
| [0011](0011-nome-do-celular-e-aviso-de-3-dias.md) | Nome automático do celular, renomear e aviso de 3 dias sem sincronizar | Aceito, revisado para a nuvem | 29/11/2026 |
| [0012](0012-modelo-de-acesso-usuario-e-senha.md) | Modelo de acesso: usuário e senha com papéis (conflito com o código de acesso) | Aceito | 17/12/2026 |
| [0013](0013-pre-homologacao-oracle.md) | Lista do que trocar antes de subir para a Oracle (temporário) | Temporário | 19/12/2026 |
| [0014](0014-backup-em-outra-hospedagem.md) | Backup diário criptografado em outra hospedagem | PROPOSTO | 20/12/2026 |
| [0015](0015-trava-do-pwa-no-iphone.md) | Trava do PWA no iPhone e no Android pelo navegador (WebAuthn local, 5 min) | Aceito | 21/12/2026 |
| [0016](0016-envio-em-segundo-plano.md) | Envio em segundo plano no Android (Background Sync) e espelho no IndexedDB | ACEITO (falta teste em aparelho) | 21/12/2026 |

## Como criar um ADR novo

1. Copie o formato de um ADR existente para `NNNN-titulo-com-hifens.md` (próximo número livre).
2. Preencha: contexto, decisão, opções consideradas, consequências e requisitos ligados (RF/RN/RNF).
3. Atualize esta tabela.
4. Decisão que muda stack, custo ou requisito vai para o Allan (pelo `software-engineer`) antes.
