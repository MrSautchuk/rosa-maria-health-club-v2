# Painel administrativo do Allan (suporte e logs)

**Estado:** em construção. Revisado em 22/12/2026 para a nuvem (ADR-0001, revisão de 20/12/2026: o sistema roda
no servidor da Oracle, com HTTPS pelo Caddy). Respostas do Allan às perguntas abertas: `docs/design/pacote-front.md` §13.

## Para que serve
Dar ao Allan, como operador do sistema, um lugar único para **receber os logs** e **dar suporte** à Rosa e
à nutricionista, sem precisar acessar o servidor nem pedir print.

## Onde fica e quem usa
- Endereço: **`/admin`**, no mesmo endereço do sistema, em rota própria protegida pelo papel `superuser`.
  Funciona no computador (dentro do menu) e no celular (tela própria, mobile first, alvos de toque de 48 px).
- Só o papel **`superuser`** (o Allan). A Rosa e a nutricionista não veem o painel nem sabem que ele existe.
- **Menu por papel** (decisão de 22/12/2026): a Rosa não vê "Administração". Quando o Allan entra no painel,
  vê só os itens do painel: não vê os itens da Rosa nem os da nutricionista. Para testar algo que só a Rosa
  acessa, ele cria um usuário com o papel necessário, faz o teste e exclui o usuário.
- Papéis na tela: **Personal**, **Nutricionista**, **Administrador** (o código interno continua `personal`,
  `nutritionist` e `superuser`).

## O que o painel tem
1. **Logs de erro** com os códigos da RN-06 (`AUTH`, `SYNC`, `NET`, `DISK`, `BKP`, `UPD`): data e hora, código,
   quem estava usando (usuário e papel), tela ou rota, e um número de pedido para achar o caso. Filtro por
   código, por período e por pessoa. O código do erro que a Rosa vê na tela é o mesmo que o Allan procura aqui.
   O detalhe do erro abre dentro da lista (não há rota de detalhe).
2. **Saúde do sistema:** último backup (ok ou falhou, ADR-0014), última sincronização do celular, espaço em disco e
   versão instalada. **Alerta de disco:** quando sobrar **menos de 1 GB** (código atual). **[DECISÃO PENDENTE DO ALLAN: incluir também "10% livre"; o painel antigo dizia "1 GB ou 10%".]** O alerta de disco e o de backup ficam **só** neste painel, não na tela da Rosa (RF-16 CA-16.2, RF-14 CA-14.4).
3. **Gestão de usuários (criar, alterar e excluir):** o Allan faz tudo pelo painel, sem linha de comando.
   - **Criar:** nome, usuário, papel (`personal`, `nutritionist` ou `superuser`) e telefone/e-mail de contato.
     O sistema gera uma **senha provisória** forte, mostrada uma única vez na tela para o Allan repassar; a pessoa
     é obrigada a trocá-la no primeiro acesso. Formato: 16 caracteres em 4 grupos de 4 separados por hífen,
     sem os caracteres que se confundem (`0`, `O`, `1`, `l`, `I`). Nunca é gravada em texto, só o hash.
   - **Alterar:** nome, contato, papel, ativar/desativar, desbloquear após erros de senha e **redefinir senha**
     (gera nova provisória e obriga a troca). O Allan nunca vê a senha escolhida por ninguém.
   - **Excluir:** só usuário sem histórico relevante; com histórico, o sistema **desativa** em vez de apagar, para
     preservar a trilha de auditoria. O Allan não consegue excluir nem rebaixar a si mesmo nem o último
     `superuser`. A exclusão pede **confirmação digitando o nome** da pessoa, como ao apagar um repositório no
     GitHub (decisão de 22/12/2026).
   - **Lista:** papel, último acesso e estado (ativo, bloqueado, troca de senha pendente).
4. **Trilha de auditoria:** quem fez o quê e quando nas ações críticas (entradas e falhas, criação e
   desativação de usuários, acesso da nutricionista a dado de saúde, envio e aprovação de exame). A lista mostra
   data, quem, ação, alvo e detalhe. O **endereço de origem (IP)** aparece **só no detalhe** do registro, não na lista.
5. **Exclusão de aluno (decisão de 22/12/2026):** só o `superuser` exclui aluno; a personal só **inativa** (e reativa).
   A exclusão apaga tudo ligado ao aluno (ficha, anamnese, agenda, atendimentos, execuções, marcações, avaliações,
   avisos, conflitos de sincronização e fotos no disco). Não há como desfazer. A confirmação pede **digitar o nome**
   do aluno. A trilha guarda só o id e as contagens (`aluno_excluido`), sem nome nem dado de saúde. As cópias de
   segurança já enviadas ao backup não são apagadas pela exclusão.

## O que o painel NÃO faz
- **Não mostra dado de saúde** do aluno (anamnese, restrições, medidas, exames). O log guarda o código e o
  contexto técnico, nunca o conteúdo (LGPD).
- **Não edita treinos, alunos ou agenda** da Rosa. Suporte é olhar e destravar, não trabalhar no lugar dela. A única
  exceção é excluir aluno, reservada ao superuser (item 5).
- **Não envia dados para serviço de fora.** Os logs ficam no servidor da Oracle; o Allan os lê entrando em `/admin`.
- Não é um painel de vários estúdios nem de cobrança.

## Regras de segurança
- Entrada só com o papel `superuser`; qualquer outro papel recebe 403, e o menu não mostra "Administração".
- Toda ação do painel entra na trilha de auditoria, inclusive as do próprio Allan.
- Sessão do painel mais curta que a do app: **[DECISÃO PENDENTE DO ALLAN: duração em minutos da sessão do painel.]**
- **Sem segundo fator por ora** (decisão de 22/12/2026, para não travar os testes). Fica registrado em
  `docs/arquitetura/implementacoes-futuras.md`.
- Logs sem senha, sem token, sem CPF e sem conteúdo de saúde. **Retenção: 180 dias** (decisão do Allan em 20/12/2026); depois disso um job apaga os logs. A trilha
  de auditoria segue a mesma regra.

## Depende de
- Papéis e tabela de permissões (item 3 do plano de segurança e qualidade de 17/12/2026).
- Códigos de erro da RN-06 (já existem, card #26).
- Portal da nutricionista (ela é quem gera boa parte da trilha de acesso a dado de saúde). Até lá, a
  trilha mostra só as ações que o servidor grava hoje.

## Alerta de erro grave
**[DECISÃO PENDENTE DO ALLAN: alerta por e-mail de erro grave e de backup que não rodou em 26 h, ou só o painel.]**
Conflito a resolver: a decisão (f) diz que o aviso de disco e de backup fica só no painel. Se o Allan mantiver
o e-mail, a decisão (f) e RNF-15 precisam de atualização. Enquanto não houver resposta, vale o painel. Se for
mantido, o formato proposto é: um job agendado (cron) confere os logs a cada poucos minutos e envia no máximo um
e-mail por tipo de erro por hora, só com código, hora e número do pedido (sem dado de saúde), no fim do projeto.

## Perguntas em aberto (para a hora de construir)
- Duração da sessão do painel (pergunta 3 da §13 do pacote de front): ainda sem decisão.
- Endereço do painel: **decidido (20/12/2026)** — tudo roda na mesma máquina Oracle (a pequena), então o painel fica no mesmo endereço do sistema, em `/admin`.
