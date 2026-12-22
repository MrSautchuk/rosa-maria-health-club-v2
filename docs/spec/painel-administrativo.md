# Painel administrativo do Allan (suporte e logs)

**Estado:** spec aprovada em conversa, **ainda não construído**. Decisão do Allan em 17/12/2026: entra
**depois do portal da nutricionista**. Este documento só registra que o painel vai existir e o que ele cobre.

## Para que serve
Dar ao Allan, como operador do sistema, um lugar único para **receber os logs** e **dar suporte** à Rosa e
à nutricionista, sem precisar acessar a máquina da Rosa nem pedir print.

## Quem usa
Só o papel **`superuser`** (o Allan). A Rosa e a nutricionista não veem o painel nem sabem que ele existe.
A criação desse papel faz parte da tabela de permissões da base de segurança (item 3 do plano de 17/12/2026).

## O que o painel vai ter
1. **Logs de erro** com os códigos da RN-06 (`AUTH`, `SYNC`, `NET`, `DISK`, `BKP`, `UPD`): data e hora, código,
   quem estava usando (usuário e papel), tela ou rota, e um número de pedido para achar o caso. Filtro por
   código, por período e por pessoa. O código do erro que a Rosa vê na tela é o mesmo que o Allan procura aqui.
2. **Saúde do sistema:** último backup (ok ou falhou, ADR-0014), última sincronização do celular, espaço em disco e
   versão instalada.
3. **Gestão de usuários (criar, alterar e excluir):** o Allan faz tudo pelo painel, sem linha de comando.
   - **Criar:** nome, usuário, papel (`personal`, `nutritionist` ou `superuser`) e telefone/e-mail de contato.
     O sistema gera uma **senha provisória** forte, mostrada uma única vez na tela para o Allan repassar; a pessoa
     é obrigada a trocá-la no primeiro acesso. Formato: 16 caracteres em 4 grupos de 4 separados por hífen,
     sem os caracteres que se confundem (`0`, `O`, `1`, `l`, `I`). Nunca é gravada em texto, só o hash.
   - **Alterar:** nome, contato, papel, ativar/desativar, desbloquear após erros de senha e **redefinir senha**
     (gera nova provisória e obriga a troca). O Allan nunca vê a senha escolhida por ninguém.
   - **Excluir:** só usuário sem histórico relevante; com histórico, o sistema **desativa** em vez de apagar, para
     preservar a trilha de auditoria. A exclusão pede confirmação, e o Allan não consegue excluir nem rebaixar a
     si mesmo nem o último `superuser`.
   - **Lista:** papel, último acesso e estado (ativo, bloqueado, troca de senha pendente).
4. **Trilha de auditoria:** quem fez o quê e quando nas ações críticas (entradas e falhas, criação e
   desativação de usuários, acesso da nutricionista a dado de saúde, envio e aprovação de exame).

## O que o painel NÃO faz
- **Não mostra dado de saúde** do aluno (anamnese, restrições, medidas, exames). O log guarda o código e o
  contexto técnico, nunca o conteúdo (LGPD).
- **Não edita treinos, alunos ou agenda** da Rosa. Suporte é olhar e destravar, não trabalhar no lugar dela.
- **Não envia dados para serviço de fora.** Os logs ficam no servidor da Rosa; o Allan os lê entrando no painel.
- Não é um painel de vários estúdios nem de cobrança (isso é do SaaS, que está parado).

## Regras de segurança
- Entrada só com o papel `superuser`; qualquer outro papel recebe 403, e a rota não aparece no menu.
- Toda ação do painel entra na trilha de auditoria, inclusive as do próprio Allan.
- Sessão do painel mais curta que a do app; recomendado autenticador no acesso do superuser (item 5 do plano,
  a decidir).
- Logs sem senha, sem token, sem CPF e sem conteúdo de saúde. **Retenção: 180 dias** (decisão do Allan em 20/12/2026); depois disso um job apaga os logs. A trilha
  de auditoria segue a mesma regra.

## Depende de
- Papéis e tabela de permissões (item 3 do plano de segurança e qualidade de 17/12/2026).
- Códigos de erro da RN-06 (já existem, card #26).
- Portal da nutricionista pronto (ela é quem gera boa parte da trilha de acesso a dado de saúde).

## Alerta de erro grave
Decidido: o Allan recebe **alerta por e-mail** quando surgir um erro grave. Um job agendado (cron) confere os
logs a cada poucos minutos e envia no máximo um e-mail por tipo de erro por hora, só com código, hora e
número do pedido (sem dado de saúde). Entra junto com as demais integrações, no fim do projeto; até lá o
Allan consulta o painel. Os mesmos alertas cobrem o backup que não rodou em 26 h (ADR-0014).

## Perguntas em aberto (para a hora de construir)
- Endereço do painel: **decidido (20/12/2026)** — tudo roda na mesma máquina Oracle (a pequena), então o painel fica no mesmo endereço do sistema, em rota própria protegida pelo perfil `superuser`.
