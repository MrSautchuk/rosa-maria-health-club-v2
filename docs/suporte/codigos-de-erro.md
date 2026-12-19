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

## BKP: Backup (cópia diária por e-mail)

| Código | Significado | O que a Rosa faz | O que o Allan faz |
| --- | --- | --- | --- |
| `BKP-101` | Falha ao conectar no e-mail do backup (SMTP do Gmail recusou a conexão ou a senha de app). | Vê na tela: "Não deu para enviar o backup: o e-mail não aceitou a conexão." Confira a internet do computador e tente de novo. Se continuar, avise o Allan. | Testar a internet do computador e o envio pelo botão de teste; se a senha de app foi revogada no Google, gerar outra e trocar (T-12.19). |
| `BKP-201` | O arquivo de backup não abre na restauração (cabeçalho inválido, arquivo corrompido ou código de recuperação que não destranca). | Vê na tela: "Não deu para abrir este backup. Nada foi alterado." Confira se o código de recuperação está certo e se o arquivo veio do e-mail de backup. Se continuar, avise o Allan. | Conferir se o anexo veio completo do e-mail certo e tentar outro backup mais antigo com o código de recuperação. |
| `BKP-202` | Configuração do backup incompleta: falta a chave para trancar o arquivo ou a senha do e-mail ainda não foi configurada. | Vê na tela: "O backup ainda não está pronto para sair." Avise o Allan para terminar a configuração do backup. | Gerar o código de recuperação (cria a chave) e/ou gravar a senha de app do e-mail; depois enviar um backup de teste. |
| `BKP-301` | O arquivo de backup passou de 20 MB e não foi enviado (limite do anexo, ADR-0005 §2). | Vê na tela: "O backup ficou grande demais para ir por e-mail e não foi enviado." Avise o Allan. | Verificar o tamanho do banco e o que cresceu; combinar outra forma de cópia com o tech-lead. |
| `BKP-901` | Um backup ficou "running" e foi interrompido (computador desligado no meio); marcado como "failed" ao ligar. | Vê na tela: "O último backup foi interrompido antes de terminar." Deixe o computador ligado no horário do backup. Se acontecer de novo, avise o Allan. | Conferir em backup_runs se o próximo backup saiu; se repetir, ver o log do backup. |

## SYNC: Envio das marcações do celular para o computador

| Código | Significado | O que a Rosa faz | O que o Allan faz |
| --- | --- | --- | --- |
| `SYNC-101` | O celular enviou um lote de marcações e o computador respondeu com falha inesperada (500); as marcações continuam na fila do celular. | Vê na tela: "Não deu para enviar as marcações do celular agora. Elas continuam guardadas no celular." Continue usando normalmente; o celular tenta de novo sozinho. Se continuar, avise o Allan. | Ver no servidor.log a linha de erro do sync na hora do envio e corrigir a causa. |
| `SYNC-201` | Formato de operação não suportado: o lote inteiro foi recusado (400, SyncFormatError). Em geral, versões diferentes do app no celular e no computador. | Vê na tela: "O celular está com uma versão diferente do computador e não conseguiu enviar as marcações." Feche e abra o app no celular. Se continuar, avise o Allan. | Conferir as versões do app no celular e no computador e atualizar o que estiver atrasado. |
| `SYNC-202` | Operação rejeitada: o atendimento não existe mais no computador (ADR-0002 §6). | Vê na tela: "Esta marcação feita no celular não pôde ser usada: o atendimento não existe mais. Nada foi alterado." Confira o atendimento na agenda do computador e marque de novo, se for preciso. | Nada a corrigir no sistema; ajudar a Rosa a refazer a marcação, se ela pedir. |
| `SYNC-203` | Operação rejeitada: o aluno foi inativado (ADR-0002 §6). | Vê na tela: "Esta marcação feita no celular não pôde ser usada: o aluno está inativo. Nada foi alterado." Se o aluno voltou, reative o cadastro e marque de novo. | Nada a corrigir no sistema; orientar a reativação do aluno, se for o caso. |
| `SYNC-204` | Operação rejeitada: exercício marcado num atendimento com falta (ADR-0002 §6). | Vê na tela: "Esta marcação feita no celular não pôde ser usada: o aluno está com falta neste atendimento. Nada foi alterado." Corrija a presença do aluno e marque o exercício de novo. | Nada a corrigir no sistema; orientar a correção da presença. |
| `SYNC-205` | Operação rejeitada: o tipo de medida não existe mais (ADR-0002 §6). | Vê na tela: "Esta marcação feita no celular não pôde ser usada: a medida não existe mais. Nada foi alterado." Lance a avaliação de novo no computador com as medidas que existem. | Nada a corrigir no sistema; conferir se a medida foi apagada de propósito. |
| `SYNC-301` | Os dados guardados no celular passaram de 40 MB (modelo-de-dados §6, RNF-09). | Vê na tela: "O app está guardando dados demais no celular." Avise o Allan. | Conferir o que ocupa espaço no IndexedDB do celular e avaliar com o tech-lead a limpeza de dados antigos. |

## NET: Rede do estúdio (celular e computador)

| Código | Significado | O que a Rosa faz | O que o Allan faz |
| --- | --- | --- | --- |
| `NET-101` | O anúncio mDNS (UDP 5353) está bloqueado: o nome rosamaria.local não aparece na rede; o sistema segue pelo IP. | Vê na tela: "O nome do sistema não aparece na rede, mas ele continua funcionando pelo endereço com números." Pode continuar usando normalmente. Avise o Allan quando puder. | Liberar a porta UDP 5353 no firewall/antivírus do computador ou no roteador. |
| `NET-102` | O celular não acha o computador há 2 minutos estando na mesma rede (CA-16.4). | Vê na tela: "Não estou achando o computador. Você pode continuar marcando normalmente." Confira se o computador está ligado e com o Rosa Maria aberto, e se o celular está no Wi-Fi do estúdio. Depois toque em Procurar de novo. | Conferir IP do computador, Wi-Fi do celular e se o processo está rodando; ver NET-301 se for bloqueio. |
| `NET-301` | Firewall ou antivírus está bloqueando o acesso ao computador pela rede local (RNF-06, ADR-0003 §4). | Vê na tela: "Algum programa de proteção do computador está bloqueando o celular." Avise o Allan. | Criar a regra de entrada para a porta do sistema no firewall/antivírus, só para a rede privada. |

## DISK: Espaço no computador

| Código | Significado | O que a Rosa faz | O que o Allan faz |
| --- | --- | --- | --- |
| `DISK-301` | Espaço livre no disco do computador abaixo de 1 GB (CA-16.2). | Vê na tela: "Pouco espaço no computador." Avise o Allan para liberar espaço. | Liberar espaço no disco (lixeira, downloads, arquivos temporários) até passar de 1 GB. |
| `DISK-302` | Sem espaço no disco para instalar a atualização (ADR-0006 passo 2); nada foi alterado. | Vê na tela: "Não tem espaço no computador para instalar a atualização. Nada foi alterado." Avise o Allan para liberar espaço. | Liberar espaço no disco e rodar a atualização de novo. |

## UPD: Atualização do sistema

| Código | Significado | O que a Rosa faz | O que o Allan faz |
| --- | --- | --- | --- |
| `UPD-201` | A atualização falhou e o sistema voltou para a versão anterior (ADR-0006 passo 7). | Vê na tela: "A atualização não deu certo. Voltamos para a versão anterior e seus dados estão como antes." Avise o Allan. | Ver o log do updater, corrigir a causa e mandar a atualização de novo. |
| `UPD-202` | O pacote de atualização não confere (assinatura ou integridade inválida); nada foi alterado (RNF-SEG-07). | Vê na tela: "O arquivo da atualização não é confiável e não foi instalado. Nada foi alterado." Não use este arquivo. Avise o Allan. | Baixar de novo o pacote oficial e conferir a assinatura; se repetir, investigar a origem do arquivo. |
| `UPD-301` | Não deu para copiar o pacote ou os dados antes da troca de versão (ADR-0006 passos 3 e 4); a versão antiga continua. | Vê na tela: "A atualização não foi instalada. O sistema continua na versão de antes." Avise o Allan. | Ver permissões e espaço da pasta do sistema e da pasta de dados; rodar a atualização de novo. |
| `UPD-901` | A volta para a versão anterior falhou (ADR-0006 passo 7): precisa de passo manual. | Vê na tela: "A atualização não deu certo e o sistema não abriu." Não mexa no computador e avise o Allan. | Restaurar manualmente a pasta da versão anterior e a cópia dos dados feita antes da atualização. |

## AUTH: Acesso (códigos e celulares conectados)

| Código | Significado | O que a Rosa faz | O que o Allan faz |
| --- | --- | --- | --- |
| `AUTH-301` | Sem sessão válida no computador ou token de celular vencido/inexistente (401). | Vê na tela: "Seu acesso venceu." Digite o código de acesso de novo. | Nada a fazer se for só a sessão vencida; se repetir logo depois de entrar, ver o relógio do computador e o log de auth. |
| `AUTH-302` | O código de acesso digitado não confere (401, WrongCode). | Vê na tela: "O código não confere." Confira os números e tente de novo. | Se a Rosa perdeu o código, redefinir o acesso com o código de recuperação. |
| `AUTH-303` | O código de recuperação digitado não confere (401, ADR-0010 §1). | Vê na tela: "O código de recuperação não confere." Confira com o papel do Allan. | Conferir o código de recuperação no gerenciador de senhas. |
| `AUTH-304` | Rota só do computador chamada pela rede (403, x-local-only). | Vê na tela: "Esta parte só pode ser usada no próprio computador do estúdio." Faça isso direto no computador. | Se a chamada veio do próprio computador, conferir se o acesso está sendo feito por localhost. |
| `AUTH-305` | O celular foi desconectado (aparelho revogado em Configurações): o token dele não vale mais (401). | Vê na tela: "Este celular foi desconectado do computador." Para usar de novo, conecte o celular outra vez pelo computador, em Configurações. | Se a Rosa não desconectou, conferir a lista de aparelhos e registrar o celular de novo. |
| `AUTH-306` | O papel de quem entrou não pode usar esta parte, ou a parte não está na tabela de permissões (403, fechado por padrão, RN-S4). | Vê na tela: "Seu acesso não permite esta ação." Se precisar desta função, peça ao Allan. | Conferir o papel do usuário (coluna role_code da tabela users) e, se a rota é de quem deveria ter acesso, a linha dela em shared/domain/permissions.js. |
| `AUTH-307` | A conta ainda tem senha provisória: só a troca de senha é liberada até o primeiro acesso ser concluído (403, decisão de 17/12/2026). | Vê na tela: "Troque sua senha para continuar." Defina sua nova senha na tela que apareceu. | Conferir se a conta ainda está com a senha provisória (users.must_change_password = 1); se a Rosa já trocou e o erro continua, ver o log de auth. |
| `AUTH-901` | Falha inesperada ao conferir o código de acesso (exceção na verificação). | Vê na tela: "Não deu para conferir o código agora." Feche e abra o sistema de novo. Se continuar, avise o Allan. | Ver o log de auth na hora da falha (banco, arquivo de segredos) e corrigir a causa. |

