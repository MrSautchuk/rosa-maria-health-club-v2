# Textos da interface — rodada 2

> **Atualizado em 29/11/2026 com os ajustes da aprovação 3** (Allan): botão Copiar nos códigos
> (T-02.10), travar na hora no celular (T-03.1c, T-16.2), "Trocar" a senha do e-mail protegido pelo
> código de recuperação (T-12.19 a T-12.22), nome do celular automático e renomeável (T-12.23 a
> T-12.26) e avisos de 3 dias sem envio (T-07.11, T-07.12).
>
> **Atualizado em 21/12/2026** (decisões do Allan): "Usar o código" passa a **"Usar a senha"** (T-05.2, T-05.3,
> T-05.5, aprovado); NET-102 com texto do catálogo e sem referência a Wi-Fi do estúdio nem a computador ligado
> (T-15.1); "Continuar usando" removido do celular (T-16.2); sessão vencida com texto novo (T-03.9, T-03.10);
> indicador de envio (T-07.13) e diálogo do Sair com pendências (T-07.14).

> **Revisado em 20/12/2026 pelo ADR-0009** (celular): T-03.1b, T-03.1c, T-04.4, T-05 (inteiro) e T-16.2. Os textos marcados como proposta são para o ui-ux-specialist validar; o aviso de celular sem bloqueio de tela vem do ADR.

Português simples, termos do `docs/spec/glossario.md` (aluno, treino, atendimento, presença, falta,
remarcação, computador, código de acesso, código de recuperação, backup, código de erro). Sem
"sincronizar", "servidor", "token", "offline", "erro 500". Única exceção: T-07.11 usa "não sincroniza"
porque é o texto exato do CA-17.4 (pergunta aberta ao Allan: trocar por "não envia ao computador"). Botões dizem a ação; erros dizem o que
houve e o que fazer; falha de ambiente sempre com "Cód. de erro XXX-000".

Rótulos em caixa alta (botões, títulos, etiquetas) são escritos aqui em caixa normal: a caixa alta
é só CSS (`text-transform`), para o leitor de tela não soletrar.

> **Códigos de erro ilustrativos.** `BKP-101` vem do exemplo de RN-06; os demais (`NET-102`,
> `DISK-301`, `UPD-201`, `AUTH-901`, `BKP-201`) seguem as faixas de `padroes.md` §1 e serão trocados
> pelos da lista oficial `docs/suporte/codigos-de-erro.md` (card #26), que ainda não existe.

## T-00 — Comuns

| ID | Onde | Texto |
| --- | --- | --- |
| T-00.1 | Carregando (leitor de tela) | Carregando… |
| T-00.2 | Falha ao carregar uma área | Não deu para carregar esta parte. · botão: Tentar de novo |
| T-00.3 | Só no computador (celular, CA-11.5) | Isso só dá para fazer no computador. No celular você vê a agenda e os treinos e marca presença, falta e exercícios. |
| T-00.4 | Código de erro | Cód. de erro {código} |
| T-00.5 | Botão fechar (leitor) | Fechar |

## T-02 — Primeira configuração e códigos

| ID | Onde | Texto |
| --- | --- | --- |
| T-02.1 | W01 título / apoio | Primeira configuração · Vamos deixar o sistema pronto. |
| T-02.2 | W01 opção 1 | Começar do zero · O sistema cria seus códigos de acesso agora. |
| T-02.3 | W01 opção 2 | Restaurar de um backup · Use o arquivo do e-mail e o código de recuperação. |
| T-02.4 | W02 aviso | Anote agora. Estes códigos aparecem só desta vez. |
| T-02.5 | W02 blocos | Código de acesso — para você · Você usa todo dia para abrir o sistema no computador e no celular. / Código de recuperação — entregue ao Allan · Serve para criar um código novo se você esquecer e para abrir os backups. Guarde em papel, longe do computador. |
| T-02.6 | W02 sair sem marcar | Título: Já anotou os códigos? · Corpo: Depois desta tela eles não aparecem mais. · Botões: Voltar e anotar (principal) / Já anotei |
| T-02.7 | W02 caixa | Anotei os dois códigos e vou entregar o de recuperação ao Allan. |
| T-02.8 | W02 botão / motivo desabilitado | Continuar · Marque a caixa acima para continuar. |
| T-02.9 | W02 variante | Seu código novo · O código antigo deixou de valer neste computador. No celular, ele ainda abre até a próxima conexão com o computador. · caixa: Anotei o código novo. · botão Copiar igual a T-02.10 |
| T-02.10 | W02 botão de cada código (Allan, 29/11/2026) | Copiar · depois de copiar (2 s): Copiado ✓ · nome para o leitor: Copiar código de acesso / Copiar código de recuperação · anúncio (leitor): Código copiado. · se o navegador não deixar copiar: Não deu para copiar. Selecione o código e anote à mão. · linha de apoio depois de copiar o código de recuperação (Allan, 29/11/2026): Cole num lugar seguro e não deixe salvo no computador. |

## T-03/T-04 — Travado e código de acesso

| ID | Onde | Texto |
| --- | --- | --- |
| T-03.1 | Título / apoio (computador) | Sistema travado · Travou sozinho por segurança depois de 15 minutos sem uso. |
| T-03.1b | Apoio (celular) | Revisado em 20/12/2026 (ADR-0009): sem uso no celular. ~~Para abrir, use a digital ou o código de acesso.~~ |
| T-03.1c | Celular travado ao abrir do zero ou voltar depois de mais de 5 min fora (ADR-0009) | Revisado em 20/12/2026: sem texto extra; abre direto o prompt do Android (T-05.1). Não existe mais trava por falta de uso no celular. ~~Sem texto extra: abre direto W05 ("Toque no leitor de digital") ou W04. Por falta de uso (5 min): apoio "Travou sozinho por segurança depois de 5 minutos sem uso."~~ |
| T-03.2 | Campo | Código de acesso · dica: Os 6 números depois de RM- · botão do campo: Mostrar / Esconder |
| T-03.3 | Botão | Abrir · carregando: Conferindo… |
| T-03.4 | Erro (1º a 4º) | O código não confere. Confira os números e tente de novo. |
| T-03.4b | Erro (5º) | O código não confere. Se errar de novo, vai ter que esperar um pouco para tentar. |
| T-03.5 | Campo incompleto | Faltam números: o código tem 6 números depois de RM-. |
| T-03.6 | Espera (RN-04) | Muitas tentativas erradas. Tente de novo em {m:ss}. · ao zerar (leitor): Pode tentar de novo. |
| T-03.7 | Falha inesperada | Não deu para conferir o código agora. Feche e abra o sistema de novo. Se continuar, avise o Allan. · Cód. de erro AUTH-901 |
| T-03.8 | Link | Esqueci o código |
| T-03.9 | Login com sessão vencida (AUTH-301, aviso na tela de entrada; revisado em 21/12/2026) | Seu acesso venceu. Entre de novo para continuar. |
| T-03.10 | Login com sessão vencida e marcações não enviadas (acrescenta ao T-03.9; 21/12/2026) | Suas marcações não enviadas continuam guardadas. |
| T-04.4 | Esqueci (celular) | Para criar um código novo, use o computador com o código de recuperação, que fica com o Allan. Até lá, se tiver a digital cadastrada, ela continua abrindo o celular. |

## T-05 — Digital no celular (revisado em 20/12/2026 pelo ADR-0009: prompt do Android, sem WebAuthn)

| ID | Onde | Texto |
| --- | --- | --- |
| T-05.1 | W05 | Toque no leitor de digital · O leitor do celular já abriu. |
| T-05.2 | Botões (aprovado em 21/12/2026) | Usar a digital / Usar a senha |
| T-05.3 | W05b (aprovado em 21/12/2026) | Quer abrir com a digital? · É mais rápido que digitar a senha. A senha continua valendo. · Usar a digital / Agora não |
| T-05.4 | W05b sucesso | Pronto. Na próxima vez, é só tocar no leitor. |
| T-05.5 | Falhou (aprovado em 21/12/2026) | A digital não foi reconhecida. Use a senha. |
| T-05.6 | Endereço por IP | Neste endereço o celular só abre com o código de acesso. |
| T-05.7 | W05c | O código de acesso mudou · Você trocou o código no computador. Digite o código novo uma vez para continuar usando a digital. · Confirmar |
| T-05.8 | W05 trava do PWA (ADR-0015), título | Sistema travado |
| T-05.9 | W05 trava do PWA, apoio ao abrir | Para abrir, use a digital ou o código do celular. |
| T-05.10 | W05 trava do PWA, apoio por falta de uso (5 min) | Travou sozinho por segurança depois de 5 minutos sem uso. |
| T-05.11 | W05 trava do PWA, botões | Desbloquear (principal) / Usar a senha (volta ao login; a cópia e a fila ficam como estão) |
| T-05.12 | W05 trava do PWA, espera | Conferindo… |
| T-05.13 | W05 trava do PWA, cancelou ou não reconheceu | Não foi reconhecido. Tente de novo ou use a senha. |
| T-05.14 | W05 trava do PWA, outra falha | Não deu para desbloquear agora. Tente de novo ou use a senha. |
| T-05.15 | Aviso fixo, celular sem digital nem código de tela (ADR-0015 §8) | Este celular não tem digital nem código de tela. O app abre sem trava. Ative um código de tela nas configurações do aparelho. |
| T-05.16 | Aviso, Safari do iPhone fora da Tela de Início (ADR-0015 §11) | Instale o app: toque em Compartilhar e depois em Adicionar à Tela de Início. · Agora não |

## T-07 — Conexão, pendências e avisos

| ID | Onde | Texto |
| --- | --- | --- |
| T-07.1 | Indicador conectado | Conectado ao computador · {hh:mm} (ou "agora") |
| T-07.2 | Indicador sem computador | Sem o computador · última vez {hoje às hh:mm / ontem às hh:mm / dd/mm} |
| T-07.3 | Item pendente | aguardando envio |
| T-07.4 | Folha do indicador | Sem o computador, você continua vendo a agenda e os treinos e marcando presença, falta e exercícios. Tudo fica guardado neste celular e vai sozinho para o computador quando ele aparecer no Wi-Fi do estúdio. |
| T-07.5 | Central celular | Há {X} marcações neste celular que ainda não foram enviadas ao computador. · Elas vão sozinhas quando o celular encontrar o computador. (1: "Há 1 marcação…que ainda não foi enviada") |
| T-07.6 | Central celular vazia | Tudo enviado ao computador. Última vez: {quando}. |
| T-07.7 | Enviou (aviso curto) | {X} marcações enviadas ao computador. |
| T-07.8 | Sino (leitor) | Avisos, {n} não lidos |
| T-07.9 | Central computador | Avisos · {n} não lidos · seções: Para resolver / Outros avisos · botões: Resolver / Remarcar / Marcar como lido · vazio: Nenhum aviso. Tudo em ordem. |
| T-07.10 | Não lido (leitor) | Novo |
| T-07.11 | Central do sistema: celular há 3 dias sem enviar (CA-17.4, texto do Allan) | Título: O celular {nome} não sincroniza há 3 dias · Corpo: As marcações feitas nele desde {dd/mm} ainda não chegaram aqui. Abra o Rosa Maria nesse celular com internet. · botão: Ver celulares · some sozinho na próxima vez que o celular enviar |
| T-07.12 | Central e linha de aviso do celular: 3 dias sem enviar (CA-17.4, texto do Allan) | Título: Este celular não sincroniza há 3 dias · Corpo: Abra o Rosa Maria com internet. As marcações vão sozinhas. · some sozinho no próximo envio |
| T-07.13 | Indicador de envio do celular (21/12/2026): enquanto a fila sai, e por 4 s quando esvazia | Enviando… · Tudo enviado ✓ (aviso curto: a Rosa pode fechar o app). Sem marcação pendente e sem envio, o indicador não aparece. |
| T-07.14 | Sair com marcações não enviadas (diálogo do app, no lugar do aviso do navegador; 21/12/2026) | Título: Sair com marcações pendentes? · Corpo: Há {X} marcações não enviadas. Elas ficam guardadas neste celular e seguem quando você voltar a ter internet. Sair mesmo assim? (1: "Há 1 marcação não enviada.") · botões: Sair mesmo assim / Cancelar |
| T-07.15 | Sair com envio, antes do diálogo | Sem texto próprio: o indicador mostra Enviando… enquanto a fila sai (tempo máximo curto). Se tudo subir, o Sair acontece sem diálogo. |

## T-08 — Atendimento: exercício por exercício

| ID | Onde | Texto |
| --- | --- | --- |
| T-08.1 | Selo | {feitos}/{total} exercícios (1: "0/1 exercício") |
| T-08.2 | Selo completo | Treino realizado |
| T-08.3 | Caixa (leitor) | {nome}, {séries} por {reps}, {carga}, {descanso} — o leitor completa com "caixa de seleção, marcada/não marcada" |
| T-08.4 | Anúncio ao marcar / desmarcar | {nome} feito. {feitos} de {total} exercícios. / {nome} desmarcado. {feitos} de {total} exercícios. |
| T-08.5 | Treino completo (aviso curto) | Treino {nome} concluído. |
| T-08.6 | Desmarcou com treino completo | Treino {nome} voltou para em andamento. |
| T-08.7 | Falta marcada | Falta registrada: os exercícios ficam travados. Para marcar, mude para Presente. |
| T-08.8 | Treino sem exercícios | Este treino ainda não tem exercícios. Adicione no computador, em Treinos. |

## T-09 — Avaliação pelo celular

| ID | Onde | Texto |
| --- | --- | --- |
| T-09.1 | Título / botão de entrada | Nova avaliação · Lançar avaliação |
| T-09.2 | Dica | As avaliações anteriores e a evolução ficam no computador. |
| T-09.3 | Botão | Salvar avaliação · carregando: Salvando… |
| T-09.4 | Sucesso sem computador | Avaliação guardada neste celular. Ela vai para o computador na próxima conexão. |
| T-09.5 | Sucesso conectado | Avaliação enviada ao computador. |
| T-09.6 | Nada preenchido | Preencha pelo menos uma medida. |
| T-09.7 | Número inválido | Use só números, com vírgula se precisar. Ex.: 64,5 |

## T-10 — Conflito

| ID | Onde | Texto |
| --- | --- | --- |
| T-10.1 | Título | Marcação para conferir |
| T-10.2 | Explicação | Esta marcação foi mudada no celular e no computador antes de eles se falarem. Ficou valendo a mais recente. Confira se está certo. |
| T-10.3 | Cartões | Valendo agora / Outra versão · Feita no celular ({nome do celular}) / Feita no computador · {dd/mm} às {hh:mm} |
| T-10.4 | Botões | Manter como está / Trocar pela outra versão |
| T-10.5 | Fim | Conferido. · Próximo ({i} de {n}) / Voltar aos avisos |
| T-10.6 | Trocar indisponível (falta remarcada) | Não dá para trocar: essa falta já foi remarcada para {dd/mm} às {hh:mm}. Para valer a presença, desfaça a remarcação na agenda primeiro. |
| T-10.7 | Visão geral | {n} marcações para conferir · Conferir |
| T-10.8 | Marcação recusada | Esta marcação feita no celular não pôde ser usada: {motivo em português}. Nada foi alterado. · Entendi · Cód. de erro {SYNC-xxx} |

## T-11 — Remarcar

| ID | Onde | Texto |
| --- | --- | --- |
| T-11.1 | Aviso / título | {Aluno} faltou, remarcar? · Falta de {dia} {dd/mm} às {hh:mm} |
| T-11.2 | Seção | Melhores horários |
| T-11.3 | Motivo | Mesmo horário de sempre / Mais perto do horário de sempre |
| T-11.4 | Ocupação | Vaga · {ocupados}/{capacidade} / Lotado · {ocupados}/{capacidade} (leitor: "Com vaga, 2 de 4 ocupados" / "Lotado, 4 de 4") |
| T-11.5 | Botão | Remarcar aqui · carregando: Remarcando… |
| T-11.6 | Seção | Ou escolha na agenda dos próximos 7 dias |
| T-11.7 | Lotado | Título: Horário lotado · Corpo: {dia} às {hh:mm} já tem {n} alunos. Remarcar mesmo assim? · Remarcar mesmo assim / Escolher outro |
| T-11.8 | Fim | Remarcação criada: {Aluno} em {dia} {dd/mm} às {hh:mm}. · Voltar aos avisos |
| T-11.9 | Sem sugestão | Nenhum horário com vaga nos próximos 7 dias. Escolha um horário lotado na agenda ou deixe para depois. |
| T-11.10 | Dispensar | Link: Não vai remarcar · Confirmação: Dispensar este aviso? A falta continua no histórico. · Dispensar / Voltar · aviso curto: Aviso dispensado. · Desfazer |

## T-12 — Configurações, backup e ambiente

| ID | Onde | Texto |
| --- | --- | --- |
| T-12.1 | Faixa de alerta (exato, CA-14.4) | Alerta, estamos enfrentando problemas ao realizar o backup \| Cód. de erro {BKP-xxx} · link: Ver detalhes |
| T-12.2 | Campos | E-mail que recebe o backup / Horário do backup (dica: O computador precisa estar ligado. Se estiver desligado, o backup sai quando ligar.) / Senha do e-mail: Configurada pelo Allan · Trocar (abre T-12.19) · sem senha: Ainda não configurada. Peça ao Allan. |
| T-12.3 | Salvar | Salvar · sucesso: Configurações do backup salvas. |
| T-12.4 | E-mail inválido | Confira o e-mail: falta o @ ou o final (ex.: nome@gmail.com). |
| T-12.5 | Último backup | Último backup que deu certo · {Hoje/Ontem/dd/mm} às {hh:mm} ({há X horas}) |
| T-12.6 | Teste | Enviar backup de teste · carregando: Enviando… pode levar até 1 minuto. |
| T-12.7 | Teste ok | Backup de teste enviado às {hh:mm}. Confira a caixa de entrada do e-mail. |
| T-12.8 | Teste falhou (BKP-101) | Não deu para enviar o backup: o e-mail não aceitou a conexão. Confira a internet do computador e tente de novo. Se continuar, avise o Allan. · Cód. de erro BKP-101 |
| T-12.9 | Sem e-mail | Informe o e-mail que vai receber o backup todo dia. · motivo do teste desabilitado: Salve um e-mail primeiro. |
| T-12.10 | Nunca houve backup | Ainda não houve nenhum backup. Envie um de teste para conferir. |
| T-12.11 | Disco (Visão geral e Configurações) | Pouco espaço no computador: restam {X} MB. Avise o Allan para liberar espaço. · Cód. de erro DISK-301 |
| T-12.12 | Trocar código (diálogo) | Trocar código de acesso · Código atual · Gerar código novo |
| T-12.13 | Aparelhos | Celulares conectados · {nome} · Última conexão: {quando} · Desconectar este celular |
| T-12.14 | Confirmar desconectar | Desconectar {nome}? Ele para de receber e enviar dados na hora. Marcações ainda não enviadas por ele ficam só nele. · Desconectar / Voltar |
| T-12.15 | Restaurar | Passo {i} de 2 · Arquivo do backup · Arraste o arquivo aqui ou Escolher arquivo · Código de recuperação (com o Allan) · Restaurar · Restaurando… não desligue o computador. |
| T-12.16 | Restaurar ok | Dados de {dd/mm} às {hh:mm} restaurados. As fotos dos exercícios ficam em branco: dá para colocar de novo em Exercícios. |
| T-12.17 | Restaurar falhou | Não deu para abrir este backup. Confira se o código de recuperação está certo e se o arquivo veio do e-mail de backup. Nada foi alterado. · Cód. de erro BKP-201 |
| T-12.18 | Código de recuperação inválido | Este código não tem as letras I e O nem os números 0 e 1. Confira com o papel do Allan. |
| T-12.19 | Trocar senha do e-mail, passo 1 (só o Allan, 29/11/2026) | Título: Trocar a senha do e-mail · Corpo: Só o Allan troca esta senha. Para continuar, digite o código de recuperação. · Campo: Código de recuperação · Botões: Continuar / Voltar |
| T-12.20 | Código não confere | O código de recuperação não confere. Confira com o papel do Allan. · depois do 5º erro: mesma espera de T-03.6 |
| T-12.21 | Trocar senha, passo 2 | Campo: Senha nova do e-mail · dica: A senha de 16 letras criada pelo Allan na conta Google do backup. · botão do campo: Mostrar / Esconder · Botões: Salvar senha / Voltar · erro: A senha tem 16 letras (os espaços não contam). Confira e tente de novo. · pode colar com espaços: o sistema tira sozinho |
| T-12.22 | Senha trocada | Senha do e-mail trocada. Envie um backup de teste para conferir. |
| T-12.23 | Nome do celular (CA-17.5) | Padrão automático: Android ou iPhone, conforme o aparelho (Allan, 29/11/2026). Se já houver outro com o mesmo nome: {nome} 2 |
| T-12.24 | Renomear (Configurações › Celular) | Botão: Renomear (leitor: Renomear {nome}) · Diálogo: Nome do celular · dica: Aparece nos avisos e nas marcações para conferir. · Botões: Salvar nome / Voltar |
| T-12.25 | Renomear: erros | Vazio: Escreva um nome para o celular. · Longo: Use até 30 letras. · Repetido: Já existe um celular com este nome. Escolha outro. |
| T-12.26 | Renomear: sucesso | Nome do celular salvo. |
| T-12.27 | Lista de celulares: 3 dias | Linha do aparelho: ! Não envia há {n} dias (ícone + texto, cor de aviso) |

## T-15/16/17 — Rede, bloqueio e atualização

> **Nota (20/12/2026):** a versão antiga de T-15.1 ("Não estou achando o computador", "Wi-Fi do estúdio") é de antes da nuvem. A proposta abaixo ainda não foi aprovada pelo Allan e ainda não existe no código (`src/`); aprovar antes de implementar.

| ID | Onde | Texto |
| --- | --- | --- |
| T-15.1 | Celular não acha (2 min) | *Proposta de 20/12/2026 (nuvem; o texto antigo falava em computador e Wi-Fi do estúdio, ver nota acima):* Não estou conseguindo falar com o sistema · 1. Confira se o celular tem internet (Wi-Fi ou dados). 2. Toque em Procurar de novo. Se continuar, avise o Allan. · Procurar de novo · Cód. de erro NET-102 · Você pode continuar marcando normalmente. || T-16.1 | Aviso de bloqueio, computador (só por falta de uso: 60 s antes dos 15 min) | Vai travar por segurança · O sistema trava em {m:ss} por falta de uso. O que você digitou fica guardado. · Continuar usando |
| T-16.1 | Aviso de bloqueio, computador (só por falta de uso: 60 s antes dos 15 min) | Vai travar por segurança · O sistema trava em {m:ss} por falta de uso. O que você digitou fica guardado. · Continuar usando |
| T-16.2 | Aviso de bloqueio, celular: **REMOVIDO em 21/12/2026 por decisão do Allan** (não há mais aviso antes de travar no celular) | Sem texto. Após 5 min sem uso, a trava só tranca a cópia local: não apaga nada, e o que foi marcado segue guardado. · (app em segundo plano ou tela do aparelho bloqueada: trava na hora, sem aviso) |
| T-17.1 | Atualização ok | Atualização concluída · Versão {v} instalada. Seus dados foram preservados. · Abrir o sistema |
| T-17.2 | Atualização falhou | A atualização não deu certo · Voltamos para a versão {v anterior}. Seus dados estão como antes. Avise o Allan. · Cód. de erro UPD-201 |
| T-17.3 | Celular atualizado | App atualizado para a versão {v}. |

> Revisão de 20/12/2026 (sistema na nuvem): T-07.11 e T-07.12 não falam mais em Wi-Fi do estúdio nem em computador ligado (ADR-0011, Revisão).
