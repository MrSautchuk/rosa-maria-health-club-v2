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
| RNF-06 | **Acesso pela internet (nuvem):** o sistema fica em HTTPS público (ADR-0013). Se o celular ou o navegador não alcançar o sistema, a tela diz o que verificar e mostra o código `NET-` (ex.: `NET-102`). Não há rede local, IP fixo, certificado local nem instalação de firewall no estúdio. *Revisado em 23/12/2026 (card #129).* | D |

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


### Matriz de ambientes na nuvem (card #129, revisada em 23/12/2026)

Coluna "Código": o que os testes e a leitura do código já cobrem. Coluna "Aparelho": o que só se confirma em aparelho ou navegador real (roteiro de aceite, D). "Fica para o QA" = não há como provar por código.

| Ambiente | Verificado por código | Só se confirma em aparelho real |
| --- | --- | --- |
| Android 10+, Chrome, celular (320 px até tablet) | Alvos de toque de 44 px e campos de 16 px com ponteiro grosso (`acessibilidade.css`, teste `acessibilidade-nuvem`); texto em rem; zoom por pinça liberado (`touch-action`, `viewport` sem `maximum-scale`); teclado virtual redimensiona o conteúdo (`interactive-widget`) | Teclado do Chrome cobrindo campo; zoom de 200% sem corte; PWA instalado com ícone e abertura em tela cheia |
| iPhone, iOS 16.4+, Safari (instalado ou no navegador) | Insets de notch nas quatro bordas (paisagem); campos sem zoom automático; sem Background Sync: `bg-sync-core.js` não faz nada e não dá erro (`bg-sync.test.js`) | Trava pelo Face ID ou código do aparelho (ADR-0015, WebAuthn); teclado do Safari sobre campo; envio só com app aberto (ADR-0016) |
| Computador, Windows 10/11, Chrome ou Edge (1366 a 2560 px) | Layout com `dvh` e faixas 760/1023/1279 px; foco visível; alto contraste (`forced-colors`) com contorno em aba, menu e marcado; animações desligadas (`prefers-reduced-motion`) | Alto contraste real do Windows; ultrawide sem rolagem horizontal; leitor de tela (NVDA/Narrator) |
| Tablet (Android e iPad) | Mesma regra de ponteiro grosso do celular. Girar o celular deitado não troca de tela (modo celular até 500 px de altura com toque, `modo-de-tela.js`) | Qual layout aparece na rotação em tablet; alvo de toque no iPad com teclado |
| Tema | Só escuro: `color-scheme: dark` e cores de tela de tokens (`contrast-tokens.test.js`). Não há tema claro nem resposta ao modo do sistema (decisão de produto: confirmar com o Allan) | Nada a verificar além do contraste na tela |
| Navegador sem WebAuthn (ou sem autenticador de plataforma) | `isLockAvailable()` devolve falso e a trava não bloqueia ninguém (`app-lock.js`, `AppLockGate`) | Abrir no navegador sem digital: confirmar o aviso e o acesso pela senha |
| Cookies ou armazenamento bloqueados | `armazenamentoLocal()` cai para cópia em memória sem lançar erro (`armazenamento-local.test.js`) | Chrome com cookies de terceiros bloqueados: login sem tela de erro |
| Sem internet ou sessão vencida | Fila e aviso de sessão já cobertos (`sync-*`, `session-expiry`, `codigos-sync-*`) | Desligar o Wi-Fi no meio de uma marcação (roteiro RNF-05) |
| Leitor de tela (TalkBack, VoiceOver, NVDA) | Regiões `aria-live` e rótulos existentes (ver `revisao-acessibilidade.md`) | Fica para o QA na tela implementada (etapa 4) |
