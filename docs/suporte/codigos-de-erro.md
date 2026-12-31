# Códigos de erro — Rosa Maria Health Club

Lista oficial dos códigos de erro (RN-06, card #26). Quando algo dá errado, a tela mostra uma mensagem
e o "Cód. de erro" (ex.: `BKP-101`). A Rosa passa esse código ao Allan, que acha aqui o que aconteceu e
o que fazer.

- **Formato:** área + 3 dígitos. Áreas: `BKP` backup, `SYNC` envio de marcações do celular, `NET` rede,
  `DISK` disco, `UPD` atualização (área reservada: nenhum código ativo; ADR-0006 descartado), `AUTH` acesso.
- **Faixas:** `x-1xx` conexão/envio · `x-2xx` dados/formato · `x-3xx` permissão/espaço · `x-9xx` inesperado.
- **Fonte no código:** `shared/domain/error-codes.js`. Esta tabela e aquela lista têm sempre os mesmos
  códigos (um teste confere). Código novo entra nos dois lugares no mesmo PR.
- **O que não tem código:** a espera por tentativas erradas de senha no login (RN-04, é proteção, a
  tela mostra o tempo) e o aviso de 3 dias sem envio do celular (é aviso, não falha).

## BKP: Backup (cópia do banco para a hospedagem de backup, ADR-0014)

| Código | Significado | O que a Rosa faz | O que o Allan faz |
| --- | --- | --- | --- |
| `BKP-101` | Não deu para enviar a cópia do banco para a hospedagem de backup (conexão recusada ou falhou) (ADR-0014). | Vê na tela: "Não deu para enviar o backup agora: a conexão com a hospedagem não funcionou." Não precisa fazer nada: o backup roda no servidor, não no computador da Rosa. Avise o Allan. | Testar a conexão do servidor com a hospedagem de backup (Cloudflare R2, ADR-0014) e conferir as variáveis `BACKUP_R2_*` no `.env` (`deploy/oracle/LEIA-ME-DEPLOY.md`, seção 6); se as credenciais mudaram, atualizar, reiniciar o serviço e rodar um backup de teste. |
| `BKP-201` | O arquivo de backup não abre na restauração (cabeçalho inválido, arquivo corrompido ou chave privada do Allan que não destranca). | Vê na tela: "Não deu para abrir este backup. Nada foi alterado." Confira se o arquivo veio da hospedagem de backup certa. Se continuar, avise o Allan. | Conferir se o arquivo baixado da hospedagem está completo e tentar outro backup mais antigo com a chave privada do Allan. |
| `BKP-202` | Backup sem a chave pública configurada: não dá para trancar o arquivo (ADR-0014). | Vê na tela: "O backup ainda não está pronto para sair." Avise o Allan para terminar a configuração do backup. | Configurar a chave pública do backup (a chave privada fica só com o Allan); depois enviar um backup de teste para a hospedagem. |
| `BKP-901` | Um backup ficou "running" e foi interrompido (servidor reiniciado no meio), ou a cópia não passou na conferência do banco. Também é o alerta de "26 horas sem backup bom". | Vê na tela: "O último backup foi interrompido antes de terminar." Avise o Allan se acontecer de novo. | Conferir no painel (Backup) se o próximo backup saiu; se repetir, ver `journalctl -u rosa`. |

## SYNC: Envio das marcações do celular para o computador

| Código | Significado | O que a Rosa faz | O que o Allan faz |
| --- | --- | --- | --- |
| `SYNC-101` | O celular enviou um lote de marcações e o computador respondeu com falha inesperada (500); as marcações continuam na fila do celular. | Vê na tela: "Não deu para enviar as marcações do celular agora. Elas continuam guardadas no celular." Continue usando normalmente; o celular tenta de novo sozinho. Se continuar, avise o Allan. | Ver no servidor.log a linha de erro do sync na hora do envio e corrigir a causa. |
| `SYNC-201` | Formato de operação não suportado: o lote inteiro foi recusado (400, SyncFormatError). Em geral, versões diferentes do app no celular e no computador. | Vê na tela: "O celular está com uma versão diferente do computador e não conseguiu enviar as marcações." Feche e abra o app no celular. Se continuar, avise o Allan. | Conferir as versões do app no celular e no computador e atualizar o que estiver atrasado. |
| `SYNC-202` | Operação rejeitada: o atendimento não existe mais no computador (ADR-0002 §6). | Vê na tela: "Esta marcação feita no celular não pôde ser usada: o atendimento não existe mais. Nada foi alterado." Confira o atendimento na agenda do computador e marque de novo, se for preciso. | Nada a corrigir no sistema; ajudar a Rosa a refazer a marcação, se ela pedir. |
| `SYNC-203` | Operação rejeitada: o aluno foi inativado (ADR-0002 §6). | Vê na tela: "Esta marcação feita no celular não pôde ser usada: o aluno está inativo. Nada foi alterado." Se o aluno voltou, reative o cadastro e marque de novo. | Nada a corrigir no sistema; orientar a reativação do aluno, se for o caso. |
| `SYNC-204` | Operação rejeitada: exercício marcado num atendimento com falta (ADR-0002 §6). | Vê na tela: "Esta marcação feita no celular não pôde ser usada: o aluno está com falta neste atendimento. Nada foi alterado." Corrija a presença do aluno e marque o exercício de novo. | Nada a corrigir no sistema; orientar a correção da presença. |
| `SYNC-205` | Operação rejeitada: o tipo de medida não existe mais (ADR-0002 §6). | Vê na tela: "Esta marcação feita no celular não pôde ser usada: a medida não existe mais. Nada foi alterado." Lance a avaliação de novo no computador com as medidas que existem. | Nada a corrigir no sistema; conferir se a medida foi apagada de propósito. |
| `SYNC-206` | Operação rejeitada: o treino mudou depois da marcação feita no celular (ADR-0002 §8). | Vê na tela: "Esta marcação feita no celular não pôde ser usada: o treino mudou. Nada foi alterado." Abra o atendimento de novo e marque o exercício, se for preciso. | Nada a corrigir no sistema; conferir se o treino foi editado depois da marcação. |
| `SYNC-302` | Celular sem permissão: o aparelho não foi reconhecido (token ausente ou errado). Aparelho revogado é AUTH-305 (ADR-0002, ADR-0011). | Vê na tela: "Este celular não está mais conectado. Use Configurações para conectar de novo." Peça à Rosa para conectar o celular de novo em Configurações; as marcações pendentes continuam guardadas. | Se o celular foi revogado de propósito, nada a fazer. Caso contrário, conferir a lista de celulares em Configurações. |
| `SYNC-301` | Os dados guardados no celular passaram de 40 MB (modelo-de-dados §6, RNF-09). | Vê na tela: "O app está guardando dados demais no celular." Avise o Allan. | Conferir o que ocupa espaço no IndexedDB do celular e avaliar com o tech-lead a limpeza de dados antigos. |

## NET: Rede e conexão do celular

| Código | Significado | O que a Rosa faz | O que o Allan faz |
| --- | --- | --- | --- |
| `NET-102` | O celular ficou 2 minutos sem alcançar o sistema (sem internet ou sistema fora do ar). | Vê na tela: "Estou sem conexão no momento. Você pode continuar marcando normalmente." Confira se o celular está com internet e toque em Tentar de novo. As marcações ficam guardadas e seguem sozinhas. | Conferir se o servidor está no ar (systemd/Caddy) e a rede do celular. |

## DISK: Espaço no computador

| Código | Significado | O que a Rosa faz | O que o Allan faz |
| --- | --- | --- | --- |
| `DISK-301` | Espaço livre no disco do servidor (Oracle) abaixo de 1 GB (CA-16.2). Pelo código, o alerta aparece no painel do superuser (Saúde), não na tela da Rosa. | Se ela vir a mensagem "Pouco espaço no computador.", avise o Allan. Ela não precisa fazer nada. | Ver o disco do servidor (`df -h /`, `du -sh /home/rosa/app/*`) e liberar espaço (logs com `journalctl --vacuum-size=50M`, cópias antigas) até passar de 1 GB. [DECISÃO PENDENTE DO ALLAN: o texto do catálogo ainda diz "computador"; ver `docs/arquitetura/pendencias-de-decisao.md`] |

## AUTH: Acesso (login e celulares conectados)

| Código | Significado | O que a Rosa faz | O que o Allan faz |
| --- | --- | --- | --- |
| `AUTH-301` | Sem sessão válida (401): a sessão venceu, foi encerrada ou nunca existiu. | Vê na tela: "Seu acesso venceu. Entre de novo para continuar." Se houver marcações não enviadas, acrescenta: "Suas marcações não enviadas continuam guardadas." Entre de novo com seu usuário e senha. | Nada a fazer se for só a sessão vencida; se repetir logo depois de entrar, ver o relógio do servidor e o log de auth. |
| `AUTH-302` | Usuário ou senha não conferem no login (401). | Vê na tela: "Usuário ou senha inválidos." Confira o usuário e a senha e tente de novo. | Se a pessoa esqueceu a senha, o superuser troca a senha (painel ou `passwd` do `manage-users.js`, ver `deploy/oracle/LEIA-ME-DEPLOY.md`). Erros seguidos bloqueiam a conta por um tempo. |
| `AUTH-305` | O celular foi desconectado (aparelho revogado em Configurações): a sessão dele não vale mais (401). | Vê na tela: "Este celular foi desconectado do sistema." Entre de novo com seu usuário e senha. Se continuar, avise o Allan. | Se a Rosa não desconectou, conferir a lista de aparelhos e registrar o celular de novo. |
| `AUTH-306` | O papel de quem entrou não pode usar esta parte, ou a parte não está na tabela de permissões (403, fechado por padrão, RN-S4). Também vale quando uma escrita (salvar, enviar, apagar) vem de outro site: o sistema recusa o pedido por proteção (M4, `server/middleware/same-origin.js`). | Vê na tela: "Seu acesso não permite esta ação." Se precisar desta função, peça ao Allan. | Conferir o papel do usuário (coluna role_code da tabela users) e, se a rota é de quem deveria ter acesso, a linha dela em shared/domain/permissions.js. Se a recusa veio de uma escrita com papel correto, conferir o endereço que a pessoa usou (o Origin do pedido deve ser o do próprio sistema, e o Sec-Fetch-Site não pode ser `cross-site`) e se há outro site tentando enviar dados. |
| `AUTH-307` | A conta ainda tem senha provisória: só a troca de senha é liberada até o primeiro acesso ser concluído (403, decisão de 17/12/2026). | Vê na tela: "Troque sua senha para continuar." Defina sua nova senha na tela que apareceu. | Conferir se a conta ainda está com a senha provisória (users.must_change_password = 1); se a Rosa já trocou e o erro continua, ver o log de auth. |
| `AUTH-901` | Falha inesperada ao conferir o login (exceção na verificação). | Vê na tela: "Não deu para entrar agora." Feche e abra o sistema de novo. Se continuar, avise o Allan. | Ver o log de auth na hora da falha (banco) e corrigir a causa. |
