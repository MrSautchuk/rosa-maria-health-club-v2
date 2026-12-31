# Riscos aceitos

Rascunho de 24/12/2026. Cada seção é uma decisão do Allan: o risco, o motivo, o que mitiga e quando rever. Onde a decisão não tem data registrada, aparece "a confirmar pelo Allan".

Status de todos: **aceito, ainda não publicado no servidor** (as correções do código valem depois do deploy).

---

## M5. Dados de saúde em texto claro no SQLite

- **Risco:** a ficha, as avaliações e as restrições de saúde ficam gravadas sem criptografia no arquivo do banco (SQLite).
- **Motivo:** criptografia de campo seria mudança grande de arquitetura, fora desta rodada. Ver ADR-0002, ADR-0004 e ADR-0015.
- **Mitigação:** o arquivo fica no disco do servidor, com permissão só para o usuário do serviço; o acesso ao servidor é restrito; as cópias de segurança são cifradas antes do envio (R2 configurado em 24/12/2026; primeiro backup agendado ainda a conferir).
- **Rever:** se o estúdio passar a ter outros sistemas no mesmo servidor, ou se houver exigência de criptografia de campo.
- **Decisão:** a confirmar pelo Allan.

## M8. Token do aparelho (celular) sem validade

- **Risco:** o token que identifica o celular não expira sozinho.
- **Motivo:** o celular trabalha offline por longos períodos; expirar o token forçaria novo cadastro com frequência. Ver ADR-0012.
- **Mitigação:** o aparelho pode ser revogado pelo painel; a revogação acontece automaticamente quando o usuário é desativado ou excluído; a cópia do token no aparelho é apagada ao revogar.
- **Rever:** se houver perda de aparelho sem revogação, ou se a política de senha mudar.
- **Decisão:** a confirmar pelo Allan.

## B1. Sessão de 30 dias sem expiração por inatividade no servidor

- **Risco:** uma sessão aberta num navegador pode ficar válida por até 30 dias, mesmo sem uso, se ninguém a encerrar.
- **Motivo:** decisão de 21/12/2026. Expirar por inatividade no servidor derrubaria o trabalho do dia a dia com frequência.
- **Mitigação:** a trava por falta de uso (15 minutos parado) leva o computador de volta ao login; a sessão pode ser encerrada pelo painel; a revogação de aparelho também derruba a sessão dele.
- **Rever:** se houver acesso a partir de computador compartilhado ou fora do estúdio.
- **Decisão:** registrada em 21/12/2026 (Allan).

## I4. Todo personal vê todos os alunos

- **Risco:** cada personal vê o cadastro e a saúde de todos os alunos, não só os seus.
- **Motivo:** premissa do projeto: o estúdio tem uma profissional. Com um único personal, separar os alunos não protege ninguém.
- **Mitigação:** só o papel de personal acessa as rotas de alunos; os outros papéis não entram.
- **Rever:** se entrar outro personal no estúdio. **Nesse caso, rever esta decisão antes de cadastrar a pessoa.**
- **Decisão:** premissa do projeto (a confirmar pelo Allan).

## B9. O login troca o profissional vinculado ao aparelho

- **Risco:** se dois profissionais usam o mesmo celular, o vínculo do aparelho fica com quem entrou por último.
- **Motivo:** decisão do Allan: o aparelho fica com o último profissional que entrou. Assim o celular sempre mostra a agenda de quem está usando.
- **Mitigação:** a tela de Celulares mostra o profissional de cada aparelho; o vínculo aparece em Configurações, aba Celulares.
- **Rever:** se o estúdio tiver mais de um profissional usando o mesmo aparelho.
- **Decisão:** registrada pelo Allan (data a confirmar).

## Cópia pré-deploy do banco em texto claro (permissão 700, 3 cópias e 7 dias)

- **Risco:** a cópia do banco feita antes de cada atualização é um arquivo inteiro, com dados de saúde, em texto claro, no mesmo disco. Ela não vai para o R2.
- **Motivo:** o servidor só tem a chave pública; com ela não é possível restaurar a cópia. Por isso a cópia não é cifrada de propósito. Ver `deploy/oracle/LEIA-ME-DEPLOY.md`, seção 9.
- **Mitigação:** pasta 700 e arquivos 600 (só o usuário do serviço lê); no máximo 3 cópias; apagamento após 7 dias (`deploy/oracle/atualizar.sh`).
- **Rever:** se o R2 virar a única cópia de segurança, ou se a cópia pré-deploy puder ser cifrada com chave que o servidor consiga usar.
- **Decisão:** a confirmar pelo Allan (ver item 6 de `docs/arquitetura/pendencias-de-decisao.md`).

## I1. APK público sem autenticação

- **Risco:** o arquivo do aplicativo Android é baixável por qualquer pessoa que tenha o endereço.
- **Motivo:** é preciso que a Rosa e o celular consigam instalar o app sem login prévio.
- **Mitigação:** nenhum segredo fica dentro do APK; o acesso aos dados continua exigindo login e o aparelho registrado.
- **Rever:** se for colocado algum segredo ou chave dentro do aplicativo.
- **Decisão:** a confirmar pelo Allan.

## I2. Caddy compartilhado com outros sites

- **Risco:** o servidor de entrada (Caddy) atende outros sites além deste, então uma falha de configuração em outro site pode afetar este.
- **Motivo:** o servidor já existe e é usado por outros projetos; separar agora exigiria outro servidor.
- **Mitigação:** a configuração deste site fica em bloco próprio no arquivo do Caddy. *A confirmar no servidor se o serviço do sistema escuta só na máquina local.*
- **Rever:** quando o sistema tiver domínio próprio. **Isolar então.**
- **Decisão:** a confirmar pelo Allan.

## I6. Cookie `Secure` depende do cabeçalho `X-Forwarded-Proto`

- **Risco:** o cookie de sessão só recebe a marca `Secure` se o Caddy avisar que a conexão é HTTPS, pelo cabeçalho `X-Forwarded-Proto`.
- **Motivo:** o sistema fica atrás do Caddy, que faz o HTTPS; a aplicação não vê a conexão original.
- **Mitigação:** o Caddy define o cabeçalho; a aplicação só confia nele quando está atrás de proxy (teste `seguranca-producao-proxy`).
- **Rever:** se o servidor de entrada mudar, ou se o acesso passar a vir direto sem proxy.
- **Decisão:** a confirmar pelo Allan.

## react-router 6.x com advisory sem correção na linha 6

- **Risco:** existe um aviso de segurança sobre o react-router 6.x que não tem correção nessa linha.
- **Motivo:** o app é uma SPA (roda inteiro no navegador, sem renderização no servidor). O aviso trata de cenários de renderização no servidor, que este app não usa. A migração para a versão 7 não cabe nesta rodada.
- **Mitigação:** dependências atualizadas para 6.30 (commit 157f92c, auditoria A2/M12); o app não usa renderização no servidor.
- **Rever:** na migração para a v7, prevista como pendência.
- **Decisão:** a confirmar pelo Allan.

## Autenticação em dois fatores no painel do superusuário

- **Risco:** a conta de superusuário entra só com usuário e senha, sem segundo fator.
- **Motivo:** fora do escopo desta rodada.
- **Mitigação:** limite de tentativas de login por conta e por IP (A1); bloqueio temporário após erros seguidos (M2); senha forte obrigatória.
- **Rever:** antes de o painel receber mais de um administrador.
- **Decisão:** fora do escopo por enquanto (a confirmar pelo Allan).

---

## P-01. Limite de login por IP contornável se o app for acessado direto

- **Risco:** com `TRUST_PROXY=1` e acesso direto à porta do app (sem o Caddy na frente), quem acessa pode trocar o cabeçalho `X-Forwarded-For` a cada pedido e contornar o limite de tentativas por IP. O limite por conta continua valendo. Gravidade: média; baixa atrás do Caddy.
- **Motivo:** atrás do Caddy, o cabeçalho é reposto pelo próprio Caddy para quem vem de fora, então o cliente não controla o valor. Achado do pentest de 29/12/2026 (ver `docs/seguranca/relatorio-pentest.md`, item P-01).
- **Mitigação:** o app escuta só em `127.0.0.1:3100`, atrás do Caddy. **Regra de operação: nunca expor a porta do app diretamente**, e manter `TRUST_PROXY=1` só com o app atrás do Caddy.
- **Rever:** se o servidor de entrada mudar, se o app passar a receber acesso direto, ou se a configuração de `TRUST_PROXY` mudar. Confirmar no servidor depois do deploy (o teste foi feito numa cópia local, não na homologação).
- **Decisão:** aceito na rodada de pentest de 29/12/2026 (a confirmar pelo Allan).

---

## P-02. Trava por conta pode ser usada para atrapalhar um usuário por 15 minutos

- **Risco:** 15 senhas erradas, vindas de qualquer IP, travam a conta por 15 minutos. Quem não conhece a senha pode, assim, atrapalhar o acesso de um profissional ou de um aluno por esse tempo.
- **Motivo:** é o custo do limite por conta, que protege contra adivinhação de senha vinda de vários IPs. Achado do pentest de 29/12/2026 (ver `docs/seguranca/relatorio-pentest.md`, item P-02).
- **Mitigação:** a trava termina sozinha depois de 15 minutos. O superusuário pode destravar a conta pelo painel.
- **Rever:** se houver queixa de bloqueio indevido, ou se o painel passar a ter mais de um administrador.
- **Decisão:** aceito na rodada de pentest de 29/12/2026 (a confirmar pelo Allan).
