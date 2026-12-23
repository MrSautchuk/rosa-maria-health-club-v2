# Glossário

| Termo | Significado combinado |
| --- | --- |
| Aluno | Pessoa atendida pela Rosa. Pode estar ativo ou inativo (inativo mantém histórico) |
| Exercício | Item da biblioteca (nome, grupo muscular, foto do aparelho). Não tem séries/repetições |
| Treino | Conjunto reutilizável de exercícios com séries, repetições, carga, descanso e observações. Antes chamado "bloco" |
| Programação | Quais treinos cada aluno faz em cada dia da semana e horário |
| Horário | Início de um atendimento (qualquer HH:MM) com duração |
| Atendimento | Um aluno num horário numa data. Pode ser regular ou remarcação |
| Presença / Falta | Registro de comparecimento. Independente do treino feito |
| Treino feito | Registro de que o aluno concluiu um treino naquele atendimento, com fotografia da prescrição |
| Remarcação | Novo atendimento criado a partir de uma falta, ligado a ela |
| Capacidade | Máximo de alunos por horário (padrão 4) |
| Avaliação | Registro de medidas (peso, cintura etc.) numa data |
| Servidor (nuvem) | Máquina que guarda os dados e serve o sistema, hoje na Oracle, com HTTPS. Substitui "computador do estúdio" |
| Sincronização | Troca de dados entre celular e servidor quando o celular tem conexão com a internet |
| Pendência | Marcação feita no celular que ainda não chegou ao servidor |
| Conflito | Mesma marcação alterada no celular e no computador antes da sincronização |
| Papel | Função de quem acessa: personal (Rosa), nutritionist (nutricionista) ou superuser (administrador, Allan). Código interno: `personal`, `nutritionist`, `superuser` |
| Superuser / administrador | Papel do Allan. Acessa o painel `/admin`; é o único que exclui aluno de vez (RN-E6) |
| Senha provisória | Senha gerada pelo sistema, mostrada uma vez, que obriga a troca no primeiro acesso (AUTH-307, ADR-0012) |
| Digital (desbloqueio) | Trava do celular por digital ou biometria do aparelho, via WebAuthn (ADR-0015). Alternativa: a senha |
| Sessão de 30 dias | Tempo em que o login continua válido no aparelho, antes de pedir a senha de novo (ADR-0012) |
| Aparelho | Celular ou computador cadastrado para o usuário; pode ser renomeado e desconectado |
| Painel admin | Área `/admin`, só para o superuser: logs de erro, saúde do sistema, usuários, auditoria |
| Código de erro | Identificador da falha (ex.: `BKP-101`) que a Rosa passa ao Allan no suporte |
| Backup | Cópia criptografada do banco e das fotos dos alunos, enviada todo dia ao Cloudflare R2 (ADR-0014), com retenção de 30 dias |
| ~~Código de acesso~~ | *Superado em 20/12/2026 (ADR-0012): não há mais código de acesso; usa-se usuário e senha.* |
| ~~Código de recuperação~~ | *Superado em 20/12/2026 (ADR-0012 e ADR-0014): a chave privada do backup fica com o Allan (ver Backup).* |
