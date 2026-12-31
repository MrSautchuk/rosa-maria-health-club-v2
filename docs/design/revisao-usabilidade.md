# Revisão de usabilidade (IHC) e acessibilidade

Feita sobre as telas implementadas (capturas em 1440 px e 390 px). Resultado: passa / falha (com correção) / n.a.

> **Revisão de 23/12/2026 (docs, #133):** termo "Bloco" trocado por "Treino" (glossário). As seções que tratam de código de acesso, código de recuperação, e-mail de backup, endereço por IP e certificado local estão marcadas como **histórico**: foram superadas pelo ADR-0012 (login e senha), ADR-0013 (nuvem, sem rede local) e ADR-0014 (backup no Cloudflare R2). Os resultados abaixo são registros da época, não a regra atual.

## Atendimento no celular (`/atendimento`, `/atendimento/:id`)

| Regra | Resultado | Evidência / correção |
| --- | --- | --- |
| N1 Visibilidade do estado | passa | Horário em foco com "Em andamento / Próximo / Encerrado", ocupação "1 de 4", etiquetas de presença e execução, avisos após cada ação |
| N3 Controle e liberdade | passa | "Desfazer" no aviso de presença; desfazer execução com confirmação; tocar de novo limpa a presença |
| N5 Prevenção de erros | passa | "Marcar treino" bloqueado com falta registrada; remarcação em horário cheio pede confirmação |
| Fitts | passa | Alvos de 48–52 px; ações principais (Presente/Falta, Marcar bloco) largas e na metade inferior |
| Hick | passa | Tela inicial mostra só alunos do horário; detalhes aparecem ao expandir (revelação progressiva) |
| Miller | passa | Cartão compacto: nome, blocos e no máximo 3 etiquetas |
| Jakob | passa | Setas laterais + deslizar + pontos de paginação (padrão de carrossel conhecido) |
| Doherty | passa | Respostas locais < 100 ms; estado atualizado com a resposta do servidor, sem recarregar a tela |
| Von Restorff | passa | Dourado só no horário em foco e na ação principal |
| Cor não é o único sinal | passa | Falta = X + "Falta"; Presente = ✓ + "Presente"; Remarcação = seta + texto |
| Correção feita | — | Toasts cobriam a lista no celular: passaram a ocupar a largura inteira, acima da área segura |

## Gestão no computador

| Regra | Resultado | Evidência / correção |
| --- | --- | --- |
| N2 Linguagem do usuário | passa | "Treino", "Remarcação", "Presença pendente"; datas dd/mm/aaaa, 24 h |
| N4 Consistência | passa | Mesmo formulário de programação na ficha do aluno e na agenda; mesmas etiquetas em todas as telas |
| N5/N9 Erros | passa | Validação junto ao campo (mesma regra no servidor); mensagens dizem como corrigir |
| N6 Reconhecer em vez de lembrar | passa | Atalhos de horário (chips), lista de categorias, uso do treino exibido antes de editar |
| Tesler (complexidade) | passa | Escolha "atualizar para todos x cópia" só aparece quando o treino está em uso e a estrutura mudou |
| Gestalt (proximidade/região) | passa | Cartões com bordas finas agrupando cada assunto; grade semanal com célula por horário |
| Confirmação em ações destrutivas | passa | Inativar aluno, remover dia, arquivar bloco, restaurar/limpar dados |
| Teclado | passa | Navegação por Tab com foco visível dourado, diálogos nativos (Esc fecha), "Pular para o conteúdo", setas ← → no Atendimento |
| Correções feitas | — | Rótulo "Horário" cortado na grade → "Hora"; botões "+" em todas as células poluíam a grade → aparecem ao passar o mouse/foco (sempre visíveis em toque); seletores de comparação empilhados → largura automática; concordância "0/1 bloco realizado" |

## Contraste (WCAG AA)

| Par | Razão aproximada |
| --- | --- |
| Texto #1C1A16 sobre #F7F4EE | 16:1 |
| Texto secundário #655E53 sobre #FFFFFF | 6,1:1 |
| Texto dourado #7F5F22 sobre #FFFFFF | 6,3:1 |
| Botão: #15130F sobre dourado #B8924A | 6,6:1 |
| Falta #B42318 sobre #FBE9E7 | 5,6:1 |

---

# Rodada 2 — telas novas e alteradas (29/11/2026)

Revisão feita sobre os wireframes (`wireframes/telas-rodada-2.md`, W01–W17) e o protótipo
(`prototipo/index.html`), conferido em capturas a 360 px e 1366 px. Método: skill
`usability-hci-laws`. Resultado: **passa** / **falha** (com correção) / **n.a.** (com motivo).
Falhas encontradas durante o desenho já foram corrigidas e aparecem como "passa (corrigido)".
Acessibilidade WCAG 2.2 AA: `revisao-acessibilidade.md`.

## Tela: Código de acesso, travado e espera (W02, W03, W03b, W04, W16)

> *HISTÓRICO nas partes de código (ADR-0012 substitui por usuário e senha). Só a regra de travar após 15 min sem uso (W16) segue válida.*

| Regra | Resultado | Evidência / correção |
| --- | --- | --- |
| N1 Visibilidade do estado | passa | "Conferindo…" no botão; contagem "Tente de novo em 0:30" visível; a tela diz por que travou (15 min sem uso) |
| N2 Mundo real | passa | "Sistema travado", "código de acesso", "Esqueci o código"; sem "sessão", "token", "autenticação" |
| N3 Controle e liberdade | passa | "Esqueci o código" sempre ativo, até durante a espera; no celular "Usar o código" e "Usar a digital" se alternam |
| N5 Prevenção de erros | passa | Prefixo `RM-` fixo (só os 6 números); teclado numérico; campo incompleto avisa sem contar como erro; no 5º erro avisa que a espera vem a seguir |
| N9 Reconhecer e corrigir erros | passa | "O código não confere. Confira os números e tente de novo." junto ao campo |
| S4 Diálogo com fim claro | passa | W02 termina em "Tudo pronto" com o próximo passo (configurar backup) |
| S5 Prevenir erros | passa | "Continuar" do W02 só funciona com a caixa "Anotei os dois códigos" e diz o motivo; sair sem marcar pergunta |
| S7 Usuário no controle | passa (corrigido) | Travar após 15 min sem aviso tirava o controle: incluído W16 "Vai travar por segurança" 60 s antes, com "Continuar usando"; o rascunho volta depois de abrir |
| Tesler | passa | Códigos gerados pelo sistema; espera calculada pelo sistema; o leitor de digital abre sozinho |
| Hick | passa | W01 tem 2 escolhas; W03 uma ação principal (Abrir) |
| Fitts | passa | Campo de 56 px; botão "Abrir" de 48 px e largura total no celular, na metade de baixo |
| Miller | passa | Código de acesso exibido em 3 + 3 (`RM-482 915`); recuperação em 4 grupos de 4 |
| Jakob | passa | Desbloqueio por digital com alternativa "Usar o código", como nos apps de banco |
| Von Restorff | passa | Só "Abrir" em dourado; no W02 o código é o elemento de maior peso |
| Pico-fim | passa | Erro mais provável (código errado) tem mensagem calma; a espera diz quando volta; fim do W02 com a anilha "Tudo pronto" |

## Tela: Digital no celular (W05, W05b, W05c)

> *HISTÓRICO parcial: W05c e as linhas sobre código de acesso e endereço por IP estão superadas (ADR-0012 e ADR-0013). A digital segue como regra (ADR-0015).*

| Regra | Resultado | Evidência / correção |
| --- | --- | --- |
| N1 | passa | "Toque no leitor de digital · O leitor do celular já abriu." |
| N3 | passa | "Usar o código" sempre visível; "Agora não" no convite |
| N4 Consistência | passa | Mesmo cabeçalho preto com monograma; mesmos botões do app |
| N10 Ajuda | passa | Endereço por IP explica "Neste endereço o celular só abre com o código de acesso." |
| Tesler | passa | O app decide sozinho como a digital funciona em cada aparelho (ADR-0004); a Rosa não escolhe nada técnico |
| Significantes | passa | Ícone de digital + texto no botão |

## Tela: Indicador de conexão e "aguardando envio" (W07) e avisos do celular (W07b, W15)

| Regra | Resultado | Evidência / correção |
| --- | --- | --- |
| N1 | passa | Linha fixa no topo: "Conectado ao computador · 08:15" / "Sem o computador · última vez hoje às 07:58"; cada marcação pendente mostra "aguardando envio" em texto |
| N2 | passa | "Sem o computador" e "enviar" em vez de "offline" e "sincronizar" |
| Cor não é o único sinal | passa | Dois ícones diferentes (monitor com ✓ e monitor riscado) + texto; a borda dourada só reforça |
| S7 | passa | Envio automático, sem tirar a Rosa da tela; aviso curto "4 marcações enviadas ao computador." |
| N10 | passa | Tocar no indicador explica o que funciona sem o computador |
| Miller / N8 | passa | Avisos do celular mostram só um número e uma frase (CA-17.1) |
| Estados | passa | Vazio "Tudo enviado ao computador"; pendente com número; NET- após 2 min com passos (W15) |
| Pico-fim | passa | W15 termina com "Você pode continuar marcando normalmente." |

## Tela: Atendimento exercício por exercício (W08)

| Regra | Resultado | Evidência / correção |
| --- | --- | --- |
| N1 | passa | Riscado + esmaecido na hora; selo "2/4 exercícios"; "Treino realizado" ao completar |
| N3 / S6 Desfazer | passa | Tocar de novo desmarca; selo e "em andamento" voltam (RN-12) |
| N5 / S5 | passa | Falta marcada trava as caixas com o motivo à vista ("mude para Presente") |
| N8 | passa | Botão "Marcar treino como realizado" removido (CA-19.1); nada novo além da caixa |
| Fitts | passa | A linha inteira é o alvo (≥ 64 px de altura, largura total); caixa visual de 28 px |
| Doherty | passa | Marca na hora, no próprio celular; o envio vem depois, sem esperar a rede |
| Affordance | passa (corrigido) | Borda da caixa em `line-strong` não parecia clicável (1,7:1): trocada para `text-muted` 2 px (7,0:1) |
| Legibilidade do feito | passa (corrigido) | Risco de 2 px sobre o token de 13 px atrapalhava a leitura: 2 px no nome, 1 px no token |
| Gestalt | passa | Exercícios agrupados no cartão do treino; selo no cabeçalho do grupo |
| Pico-fim | passa | Aviso curto "Treino A — Superiores concluído." ao marcar o último |

## Tela: Lançar avaliação no celular (W09)

| Regra | Resultado | Evidência / correção |
| --- | --- | --- |
| N5 / Restrições | passa | Teclado decimal; data padrão hoje; nada preenchido avisa antes |
| N6 | passa | Lista das medidas cadastradas (não precisa lembrar quais) |
| N10 | passa | "As avaliações anteriores e a evolução ficam no computador." |
| Fitts | passa | "Salvar avaliação" fixo no rodapé, largura total |
| S4 | passa | A mensagem final diz onde a avaliação está (celular ou computador) |

## Tela: Central de avisos do computador (W07c)

| Regra | Resultado | Evidência / correção |
| --- | --- | --- |
| N1 | passa | "3 não lidos" no topo; não lidos com filete dourado, negrito e "Novo" para o leitor de tela |
| N6 | passa | Cada aviso diz aluno, data e hora; o botão leva direto à tela que resolve (CA-17.3) |
| Hick | passa | Duas seções ("Para resolver", "Outros avisos"); uma ação por linha |
| S6 | passa | Avisos que exigem ação não têm "dispensar"; não somem por engano |
| Similaridade | passa | Ícone e cor por tipo (backup, conflito, falta, atualização), sempre com texto |

## Tela: Marcação para conferir (W10)

| Regra | Resultado | Evidência / correção |
| --- | --- | --- |
| N1 / N2 | passa | Uma frase explica o que aconteceu; "Valendo agora" × "Outra versão"; valor, onde e quando |
| N5 / S5 | passa | `can_swap=false`: "Trocar" desabilitado e a explicação aparece visível logo abaixo, com o que fazer |
| Hick / Von Restorff | passa | Duas ações; "Manter como está" em dourado (é a escolha segura) |
| Gestalt | passa | Cartões lado a lado com a mesma estrutura; a versão que vale tem borda preta e topo dourado |
| Mapeamento | passa | Botões abaixo dos dois cartões, na mesma ordem |
| S4 | passa | Fim "Conferido" e "Próximo (1 de 2)" quando há mais |

## Tela: Faltou, remarcar? (W11)

| Regra | Resultado | Evidência / correção |
| --- | --- | --- |
| Tesler | passa | O sistema sugere os 3 melhores horários (RN-09) com o motivo ("Mesmo horário de sempre") |
| Hick | passa | 3 sugestões primeiro; a agenda de 7 dias é a segunda opção |
| Von Restorff | passa | Só a 1ª sugestão em dourado; as outras em secundário |
| Cor não é o único sinal | passa | Vaga = ✓ + "Vaga" + "2/4"; Lotado = ✕ + "Lotado" + "4/4"; leitor ouve "lotado, 4 de 4 ocupados" |
| N5 | passa | Lotado pede confirmação (RN-E1); horário passado não aparece |
| Fitts | passa | Horários com 56 px; "Não vai remarcar" longe do botão principal, no fim da tela |
| S6 | passa | Dispensar o aviso tem "Desfazer" por 5 s |
| Responsivo | passa (corrigido) | A grade de 6 colunas estourava a 1366 px com a barra lateral: virou colunas automáticas (mín. 136 px) com hora e situação empilhadas |
| Pico-fim | passa | Tela final "Remarcação criada: Ana Souza em seg 30/11 às 07:30" |

## Tela: Configurações › Backup e alerta (W12)

> *HISTÓRICO: o backup por e-mail foi superado (ADR-0014, Cloudflare R2). O alerta de backup e de disco fica só no painel admin (decisão (f)). Linhas abaixo sobre e-mail, senha de e-mail, faixa vermelha e "o backup sai quando ligar" não valem mais.*

| Regra | Resultado | Evidência / correção |
| --- | --- | --- |
| N1 | passa | "Último backup que deu certo · Hoje às 05:00 (há 5 horas)"; teste mostra "Enviando… pode levar até 1 minuto." |
| N2 | passa (corrigido) | "Senha de app" é termo técnico: virou "Senha do e-mail · Configurada pelo Allan" |
| N9 | passa | A falha diz o que houve, o que fazer e "avise o Allan", com "Cód. de erro BKP-101" |
| Von Restorff | passa | Faixa vermelha sólida no topo de todas as telas do computador; é o único vermelho sólido do sistema |
| S7 / RN-08 | passa | A faixa não tem "fechar": some sozinha após um backup bom |
| N10 | passa | Dica do horário: "Se estiver desligado, o backup sai quando ligar." |
| Hick | passa | 4 abas nas Configurações (Acesso, Backup, Celular, Sistema) |

## Telas: Restaurar, atualização e disco (W14, W17, aviso DISK)

> *Nota: "código de recuperação" e "não desligue o computador" foram substituídos por "chave de restauração" e "servidor" (ADR-0014). O aviso de disco fica só no painel admin.*

| Regra | Resultado | Evidência / correção |
| --- | --- | --- |
| N1 | passa | "Passo 1 de 2"; "Restaurando… não desligue o computador" com os passos |
| N5 | passa | O código de recuperação aceita colar e põe maiúsculas e traços sozinho; avisa que não existem I, O, 0 e 1 |
| N9 | passa | "Nada foi alterado." em toda falha de restauração e de atualização |
| Pico-fim | passa | O fim da restauração diz o que voltou, o que não voltou (fotos) e onde recolocar |

## Resumo da rodada 2

| Resultado | Quantidade |
| --- | --- |
| Passa | 75 (5 depois de corrigidos durante o desenho) |
| Falha | 0 |
| Não se aplica | 0 |

**Falhas graves: nenhuma.** As 5 correções feitas no desenho (aviso antes de travar, borda da caixa,
espessura do risco, grade da agenda, "senha de app") já estão no protótipo e precisam ir para o front
como descrito. O QA repete a conferência na tela implementada.

---

# Ajustes da aprovação 3 (29/11/2026)

Decisões do Allan aplicadas em `wireframes/telas-rodada-2.md`, `textos-da-interface.md`, `fluxos.md`
e no protótipo. Conferido no protótipo (Chrome headless, 1366 px; script de auditoria de contraste,
nome acessível e alvo: sem falhas) e revisado com a skill `usability-hci-laws`.

## Tela: Seus códigos com "Copiar" (W02 e variante código novo)

> *HISTÓRICO: superado pelo ADR-0012 (não há códigos de acesso nem de recuperação).*

| Regra | Resultado | Evidência / correção |
| --- | --- | --- |
| N1 / S3 Feedback | passa | "Copiar" vira "Copiado ✓" em verde por 2 s; o leitor de tela ouve "Código copiado." |
| N5 Prevenção de erros | passa | Copia o código sem os espaços visuais (`RM-482915`), pronto para colar no gerenciador de senhas; copiar **não** libera o Continuar: a caixa "Anotei…" continua obrigatória |
| N9 | passa | Se o navegador recusar a cópia: "Não deu para copiar. Selecione o código e anote à mão." |
| Jakob | passa | Botão "Copiar" ao lado do código, como Pix "copia e cola" e códigos de verificação de banco |
| Hick / Von Restorff | passa | Copiar é secundário (contorno preto); o dourado continua só no Continuar |
| Fitts | passa | 44 × 112 px; no estreito desce para baixo do código, largura confortável |
| Ponto de atenção (não é falha) | — | O código de recuperação copiado fica na área de transferência do Windows (e no histórico Win+V, se ligado). Pergunta ao Allan em `pacote-front.md` §11 |

## Tela: Travar no celular (W04, W05, W16)

| Regra | Resultado | Evidência / correção |
| --- | --- | --- |
| S7 Usuário no controle | passa | Travar ao bloquear a tela ou sair do app é consequência de um gesto da própria Rosa: sem aviso, e sem surpresa. O aviso de 30 s fica só para a falta de uso, quando o sistema decide sozinho |
| Tesler | passa | Ao voltar, o leitor de digital já está aberto: um toque e ela está na mesma tela |
| Doherty / RNF-07 | passa (requisito para o front) | Tela travada leve, sem carregar dados; dados do dia só depois de abrir (`pacote-front.md` §6) |
| N1 | passa | Se travou por falta de uso, a tela diz: "Travou sozinho por segurança depois de 5 minutos sem uso." |
| N3 | passa | "Usar o código" sempre visível como saída |

## Tela: Configurações › Backup › Trocar a senha (W12b)

> *HISTÓRICO: superado (ADR-0014 e ADR-0012). Não há senha de e-mail de backup.*

| Regra | Resultado | Evidência / correção |
| --- | --- | --- |
| N2 | passa | "Só o Allan troca esta senha." diz por que pede o código, sem "senha de app" |
| N5 / S5 | passa | Pede o código de recuperação antes (decisão do Allan); letras proibidas avisadas antes de conferir; a senha do Google aceita colar com espaços (o sistema tira) |
| Tesler | passa | Maiúsculas e traços do código de recuperação feitos pelo sistema |
| S4 / Pico-fim | passa | "Senha do e-mail trocada. Envie um backup de teste para conferir." já aponta o próximo passo e o foco vai para o botão de teste |
| N3 | passa | "Voltar" nos dois passos; nada muda até "Salvar senha" |

## Tela: Configurações › Celular e renomear (W13)

| Regra | Resultado | Evidência / correção |
| --- | --- | --- |
| Tesler | passa | Nome automático pelo modelo; renomear é opcional |
| N6 | passa | O diálogo abre com o nome atual já preenchido e selecionado |
| N9 | passa | Vazio, longo e repetido têm mensagem com o que fazer |
| Fitts | passa | "Renomear" no topo da linha; "Desconectar" (destrutivo) longe, no rodapé, e com confirmação |
| Cor não é o único sinal | passa | "Não envia há 3 dias" com ícone de alerta, texto e fundo de aviso |

## Tela: Avisos de 3 dias sem enviar (W07b, W07c)

| Regra | Resultado | Evidência / correção |
| --- | --- | --- |
| N1 | passa | Aviso nos dois lados; no celular conta no sino e aparece mesmo sem marcações pendentes |
| N2 | passa | "Sincroniza" mantido nos dois avisos de 3 dias por decisão do Allan (29/11/2026): Rosa e Léo conhecem a palavra |
| N6 / CA-17.3 | passa | "Ver celulares" leva direto a Configurações › Celular, com o aparelho marcado |
| S6 / S7 | passa | Some sozinho no próximo envio; sem "dispensar" (não some por engano) |

## Resumo dos ajustes

| Resultado | Quantidade |
| --- | --- |
| Passa | 27 |
| Falha | 0 |
| Atenção (pergunta ao Allan, não reprova) | 1 ("sincroniza") |

Total da rodada 2 com os ajustes: **102 passa, 0 falha.** Nenhuma tela reprovada.
