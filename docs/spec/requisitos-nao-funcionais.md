# Requisitos não funcionais

Verificação: **T** = teste automatizado, **D** = demonstração no roteiro de aceite, **I** = inspeção.
Cada combinação de RNF-01 a RNF-06 vira teste escrito antes do código (Allan, 29/11/2026).

## Matriz de ambientes (aceita pelo Allan em 29/11/2026)

| ID | Requisito | Verificação |
| --- | --- | --- |
| RNF-01 | **Celular:** Android 10+ com Chrome e iPhone com iOS 16.4+ e Safari, instalado como app ou no navegador; telas de 320 px de largura até tablet, sem rolagem horizontal | T (emulação), D |
| RNF-02 | **Computador:** Windows 10 e 11 com Chrome ou Edge; tela de notebook (1366×768) até monitor grande (2560 px) | T, D |
| RNF-03 | **Preferências do sistema:** com animações desligadas, nenhuma informação depende de animação para aparecer, e as transições mantidas (ex.: pílula da marca) duram no máximo 500 ms; com zoom de 200% e fonte do sistema aumentada, nenhum texto corta ou sobrepõe; modo escuro e alto contraste do Windows mantêm tudo legível e com foco visível | T, D |
| RNF-04 | **Economia de bateria** no celular: as marcações não se perdem se o sistema congelar ou fechar o app em segundo plano | T |
| RNF-05 | **Rede:** sem internet ou com a conexão caindo no meio de uma marcação, nenhuma marcação se perde nem é gravada em dobro (revisado em 20/12/2026: sem IP que muda, o sistema está na nuvem) | T |
| RNF-06 | **Antivírus e firewall:** [SUPERADO em 20/12/2026: não há instalação nem rede local; o acesso é por HTTPS público.] Se o acesso falhar, a mensagem diz "Sem conexão com a internet" (código `NET-102`) | D |
| RNF-05 | **Rede:** com o celular sem internet (sinal caindo no meio de uma marcação) ou o servidor fora do ar, nenhuma marcação se perde nem é gravada em dobro. *Revisado em 20/12/2026 para a nuvem: "computador fora da rede" e "IP do computador mudando" saíram (não há mais rede local; o endereço é fixo na internet, ver ADR-0013).* | T |
| RNF-06 | ~~**Antivírus e firewall:** a instalação deixa o sistema acessível na rede local e, se for bloqueado, a mensagem diz o que liberar (código `NET-`)~~ **SUBSTITUÍDO em 20/12/2026 (nuvem):** o sistema fica acessível pela internet em HTTPS (Caddy, portas 80 e 443 liberadas no firewall da Oracle, ADR-0013 itens 4 e 9). Novo texto: se o celular ou o navegador não alcançar o sistema, a tela mostra o que verificar e o código `NET-` (ex.: `NET-102`). Verificação: D, no roteiro de aceite | D |

## Desempenho e disponibilidade

| ID | Requisito | Verificação |
| --- | --- | --- |
| RNF-07 | No celular de referência (Android 10, 2 GB de RAM), do toque no ícone do app até o modo atendimento com o horário atual na tela em até **3 s** no melhor caso (app já aberto em segundo plano) e **menos de 5 s** no pior caso (app fechado), contando abertura e desbloqueio, com ou sem o computador; vale para celular fraco (Allan, 01/12/2026). Não conta o tempo da própria Rosa (encostar o dedo ou digitar ~~o código~~ *a senha*) (Allan, 29/11/2026) *(revisado em 20/12/2026: sem código de acesso e sem criptografia no app, então não há etapa de decifrar no desbloqueio)* | T |
| RNF-08 | Sincronizar até 500 marcações pendentes em até 30 s depois de reencontrar o computador | T |
| RNF-09 | O celular guarda a agenda e os treinos de até 14 dias à frente e os últimos 30 dias de presenças e treinos feitos; avaliações físicas não ficam guardadas no celular (só as lançadas e ainda não enviadas), sem passar de 50 MB | T |

## Confiabilidade e manutenção

| ID | Requisito | Verificação |
| --- | --- | --- |
| RNF-10 | Nenhuma operação deixa o banco pela metade: queda de energia ou de rede no meio de uma gravação mantém o estado anterior ou o novo, nunca um misto | T |
| RNF-11 | ~~Atualização por pendrive com cópia prévia e volta automática (RF-15), testada com o banco de demonstração~~ *Em 20/12/2026 o pendrive saiu (ADR-0006 descartado; a máquina é a da Oracle). Falta decidir o novo caminho de atualização com cópia prévia e volta, a ser testado com o banco de demonstração; decisão do Allan.* | T |
| RNF-12 | O sistema roda em máquina simples (4 GB de RAM), sem Docker. *Revisado em 20/12/2026: a máquina agora é a da Oracle (ADR-0013 item 11, Node + systemd + Caddy, sem Docker). "Sem custo recorrente" está em aberto: a hospedagem do backup (ADR-0014) é barata, mas não é zero; decisão do Allan.* | I |

## Acessibilidade e idioma

| ID | Requisito | Verificação |
| --- | --- | --- |
| RNF-13 | WCAG 2.2 AA em todas as telas, inclusive as novas (código de acesso, conflito, alerta de backup): contraste 4,5:1, foco 3:1, alvos ≥ 24 px, uso completo pelo teclado | T, I |
| RNF-14 | Toda a interface e mensagens de erro em português, sem termo técnico; código de erro sempre visível para o suporte | I |

## Integrações

| ID | Requisito | Verificação |
| --- | --- | --- |
| RNF-15 | ~~Única integração: envio de e-mail para o backup, por uma conta de e-mail gratuita criada só para isso. Sem nenhum outro serviço externo~~ **SUBSTITUÍDO em 20/12/2026 (ADR-0014):** o backup não usa mais e-mail; vai criptografado para outra hospedagem. O e-mail fica só para avisar falha do backup (a confirmar no fim do projeto, ADR-0013 item 8). Texto novo a aprovar pelo Allan | I |

Segurança: ver `ameacas-e-dados-sensiveis.md` (RNF-SEG-01…).
