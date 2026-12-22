# Códigos de erro — Rosa Maria Health Club

Lista oficial dos códigos de erro (RN-06, card #26). Quando algo dá errado, a tela mostra uma mensagem
e o "Cód. de erro" (ex.: `BKP-101`). A Rosa passa esse código ao Allan, que acha aqui o que aconteceu e
o que fazer.

- **Formato:** área + 3 dígitos. Áreas: `BKP` backup, `SYNC` envio de marcações do celular, `NET` rede,
  `DISK` disco, `UPD` atualização, `AUTH` acesso.
- **Faixas:** `x-1xx` conexão/envio · `x-2xx` dados/formato · `x-3xx` permissão/espaço · `x-9xx` inesperado.
- **Fonte no código:** `shared/domain/error-codes.js`. Esta tabela e aquela lista têm sempre os mesmos
  códigos (um teste confere). Código novo entra nos dois lugares no mesmo PR.
- **O que não tem código:** a espera por tentativas erradas no código de acesso (RN-04, é proteção, a
  tela mostra o tempo) e o aviso de 3 dias sem envio do celular (é aviso, não falha).

## BKP: Backup (cópia do banco para a hospedagem de backup, ADR-0014)

| Código | Significado | O que a Rosa faz | O que o Allan faz |
| --- | --- | --- | --- |
| `BKP-101` | Não deu para enviar a cópia do banco para a hospedagem de backup (conexão recusada ou falhou) (ADR-0014). | Vê na tela: "Não deu para enviar o backup agora: a conexão com a hospedagem não funcionou." Confira a internet do computador e tente de novo. Se continuar, avise o Allan. | Testar a internet do computador e a conexão com a hospedagem de backup (ADR-0014); se as credenciais da hospedagem mudaram, atualizar e rodar um backup de teste. |
| `BKP-201` | O arquivo de backup não abre na restauração (cabeçalho inválido, arquivo corrompido ou chave privada do Allan que não destranca). | Vê na tela: "Não deu para abrir este backup. Nada foi alterado." Confira se o arquivo veio da hospedagem de backup certa. Se continuar, avise o Allan. | Conferir se o arquivo baixado da hospedagem está completo e tentar outro backup mais antigo com a chave privada do Allan. |
| `BKP-202` | Backup sem a chave pública configurada: não dá para trancar o arquivo (ADR-0014). | Vê na tela: "O backup ainda não está pronto para sair." Avise o Allan para terminar a configuração do backup. | Configurar a chave pública do backup (a chave privada fica só com o Allan); depois enviar um backup de teste para a hospedagem. |
| `BKP-901` | Um backup ficou "running" e foi interrompido (servidor reiniciado no meio); marcado como "failed" na subida. | Vê na tela: "O último backup foi interrompido antes de terminar." Avise o Allan se acontecer de novo. | Conferir em backup_runs se o próximo backup saiu; se repetir, ver o log do backup. |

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
| `DISK-301` | Espaço livre no disco do computador abaixo de 1 GB (CA-16.2). | Vê na tela: "Pouco espaço no computador." Avise o Allan para liberar espaço. | Liberar espaço no disco (lixeira, downloads, arquivos temporários) até passar de 1 GB. |

## AUTH: Acesso (códigos e celulares conectados)

| Código | Significado | O que a Rosa faz | O que o Allan faz |
| --- | --- | --- | --- |
| `AUTH-301` | Sem sessão válida (401): a sessão venceu, foi encerrada ou nunca existiu. | Vê na tela: "Seu acesso venceu. Entre de novo para continuar." Se houver marcações não enviadas, acrescenta: "Suas marcações não enviadas continuam guardadas." Entre de novo com seu usuário e senha. | Nada a fazer se for só a sessão vencida; se repetir logo depois de entrar, ver o relógio do servidor e o log de auth. |
| `AUTH-302` | Usuário ou senha não conferem no login (401). | Vê na tela: "Usuário ou senha inválidos." Confira o usuário e a senha e tente de novo. | Se a pessoa esqueceu a senha, gerar uma senha provisória (painel ou npm run users -- passwd <usuário>). Erros seguidos bloqueiam a conta por um tempo. |
| `AUTH-305` | O celular foi desconectado (aparelho revogado em Configurações): a sessão dele não vale mais (401). | Vê na tela: "Este celular foi desconectado do sistema." Entre de novo com seu usuário e senha. Se continuar, avise o Allan. | Se a Rosa não desconectou, conferir a lista de aparelhos e registrar o celular de novo. |
| `AUTH-306` | O papel de quem entrou não pode usar esta parte, ou a parte não está na tabela de permissões (403, fechado por padrão, RN-S4). | Vê na tela: "Seu acesso não permite esta ação." Se precisar desta função, peça ao Allan. | Conferir o papel do usuário (coluna role_code da tabela users) e, se a rota é de quem deveria ter acesso, a linha dela em shared/domain/permissions.js. |
| `AUTH-307` | A conta ainda tem senha provisória: só a troca de senha é liberada até o primeiro acesso ser concluído (403, decisão de 17/12/2026). | Vê na tela: "Troque sua senha para continuar." Defina sua nova senha na tela que apareceu. | Conferir se a conta ainda está com a senha provisória (users.must_change_password = 1); se a Rosa já trocou e o erro continua, ver o log de auth. |
| `AUTH-901` | Falha inesperada ao conferir o login (exceção na verificação). | Vê na tela: "Não deu para entrar agora." Feche e abra o sistema de novo. Se continuar, avise o Allan. | Ver o log de auth na hora da falha (banco) e corrigir a causa. |
