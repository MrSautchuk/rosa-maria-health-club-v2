# Decisões de arquitetura (ADR) — Rosa Maria Health Club

Cada arquivo registra **uma** decisão: o contexto, as opções, o que foi decidido e o que isso causa.
ADR aceito não é editado; se a decisão mudar, escreve-se um ADR novo que "substitui" o antigo.

| ADR | Título | Status | Data |
| --- | --- | --- | --- |
| [0001](0001-stack.md) | Manter Node.js + Express + SQLite + React/PWA, sincronização própria | Aceito | 29/11/2026 |
| [0002](0002-sincronizacao-offline.md) | Sincronização offline por fila de operações e versão por registro | Aceito | 29/11/2026 |
| [0003](0003-nome-fixo-e-certificado.md) | Nome fixo na rede (`rosamaria.local` / `rosamaria.home.arpa`) e certificado | Aceito (nome final na instalação) | 29/11/2026 |
| [0004](0004-acesso-e-criptografia-no-celular.md) | Código de acesso, sessões, aparelhos, criptografia no celular e digital | Aceito (revisado por 0009 e 0011) | 29/11/2026 |
| [0005](0005-backup-por-email.md) | Backup diário por Gmail, criptografado para o código de recuperação | Aceito (§3 revisado por 0010) | 29/11/2026 |
| [0006](0006-pacote-de-atualizacao.md) | Pacote de atualização por pendrive, assinado, com volta automática | Aceito | 29/11/2026 |
| [0007](0007-migrations-sqlite.md) | Migrations versionadas e reversíveis no SQLite, sem biblioteca | Aceito | 29/11/2026 |
| [0008](0008-marcacao-por-exercicio.md) | Marcação por exercício; "treino realizado" calculado | Aceito | 29/11/2026 |
| [0009](0009-desbloqueio-rapido-e-trava-imediata-no-celular.md) | Desbloqueio no celular em até 3 s (PBKDF2 calibrado) e trava imediata ao sair do app | Aceito (revisa 0004 §5) | 29/11/2026 |
| [0010](0010-senha-do-email-com-codigo-de-recuperacao.md) | Senha do e-mail do backup só com o código de recuperação | Aceito (revisa 0005 §3) | 29/11/2026 |
| [0011](0011-nome-do-celular-e-aviso-de-3-dias.md) | Nome automático do celular, renomear e aviso de 3 dias sem sincronizar | Aceito | 29/11/2026 |
| [0012](0012-modelo-de-acesso-usuario-e-senha.md) | Modelo de acesso: usuário e senha com papéis (conflito com o código de acesso) | Proposto (aguarda o Allan) | 17/12/2026 |

## Como criar um ADR novo

1. Copie o formato de um ADR existente para `NNNN-titulo-com-hifens.md` (próximo número livre).
2. Preencha: contexto, decisão, opções consideradas, consequências e requisitos ligados (RF/RN/RNF).
3. Atualize esta tabela.
4. Decisão que muda stack, custo ou requisito vai para o Allan (pelo `software-engineer`) antes.
