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

> **Revisão de 23/12/2026 (docs, #133):** itens superados pelo ADR-0012 (código de acesso), ADR-0014 (e-mail do backup) e ADR-0013 (rede local) foram marcados como superados. Textos novos ou alterados nesta revisão estão marcados como "a aprovar pelo Allan". Pendências de decisão: `docs/handoff/pendencias-de-decisao.md`.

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
| T-00.3 | Só no computador (celular, CA-11.5) | Isso só dá para fazer no computador. No celular você vê a agenda e os treinos e marca presença, falta e exercícios. *[DECISÃO PENDENTE DO ALLAN: quais ações exigem conexão com o sistema; ver CA-11.5]* |
| T-00.4 | Código de erro | Cód. de erro {código} |
| T-00.5 | Botão fechar (leitor) | Fechar |

## T-02 — Primeira configuração e códigos

> *Superado em 20/12/2026 (ADR-0012): não há mais código de acesso nem de recuperação. Os textos T-02.4 a T-02.10 abaixo são histórico. T-02.2 e T-02.3 foram reescritos (a aprovar pelo Allan).*

| ID | Onde | Texto |
| --- | --- | --- |
| T-02.1 | W01 título / apoio | Primeira configuração · Vamos deixar o sistema pronto. |
| T-02.2 | W01 opção 1 | Começar do zero · O sistema cria a senha provisória do primeiro acesso agora. *(a aprovar pelo Allan; ADR-0012)* |
| T-02.3 | W01 opção 2 | Restaurar de um backup · Use o arquivo de backup e a chave que está com o Allan. *(a aprovar pelo Allan; ADR-0014)* |
| T-02.4 | W02 aviso | Anote agora. Estes códigos aparecem só desta vez. |
| T-02.5 | W02 blocos | Código de acesso — para você · Você usa todo dia para abrir o sistema no computador e no celular. / Código de recuperação — entregue ao Allan · Serve para criar um código novo se você esquecer e para abrir os backups. Guarde em papel, longe do computador. |
| T-02.6 | W02 sair sem marcar | Título: Já anotou os códigos? · Corpo: Depois desta tela eles não aparecem mais. · Botões: Voltar e anotar (principal) / Já anotei |
| T-02.7 | W02 caixa | Anotei os dois códigos e vou entregar o de recuperação ao Allan. |
| T-02.8 | W02 botão / motivo desabilitado | Continuar · Marque a caixa acima para continuar. |
| T-02.9 | W02 variante | Seu código novo · O código antigo deixou de valer neste computador. No celular, ele ainda abre até a próxima conexão com o computador. · caixa: Anotei o código novo. · botão Copiar igual a T-02.10 |
| T-02.10 | W02 botão de cada código (Allan, 29/11/2026) | Copiar · depois de copiar (2 s): Copiado ✓ · nome para o leitor: Copiar código de acesso / Copiar código de recuperação · anúncio (leitor): Código copiado. · se o navegador não deixar copiar: Não deu para copiar. Selecione o código e anote à mão. · linha de apoio depois de copiar o código de recuperação (Allan, 29/11/2026): Cole num lugar seguro e não deixe salvo no computador. |

## T-03/T-04 — Travado e código de acesso

> *Superado em 20/12/2026 (ADR-0012): T-03.2 a T-03.8 e T-04.4 falam de código de acesso e ficam como histórico. A tela de senha (a aprovar pelo Allan) os substitui.*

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
| T-05.6 | Endereço por IP | *Superado (20/12/2026, ADR-0013): o sistema tem endereço fixo na nuvem, sem IP.* |
| T-05.7 | W05c | *Superado (20/12/2026, ADR-0012): não há código de acesso a trocar.* |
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
| T-07.4 | Folha do indicador | Sem conexão, você continua vendo a agenda e os treinos e marcando presença, falta e exercícios. Tudo fica guardado neste celular e vai sozinho para o sistema quando a conexão voltar. *(Revisado em 21/12/2026, sistema na nuvem; texto a aprovar pelo Allan.)* |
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

> *Superado (20/12/2026, ADR-0012 e ADR-0014): T-12.19 a T-12.22 (senha do e-mail e código de recuperação) ficam como histórico.*

| ID | Onde | Texto |
| --- | --- | --- |
| T-12.1 | Faixa de alerta (exato, CA-14.4) | Alerta, estamos enfrentando problemas ao realizar o backup \| Cód. de erro {BKP-xxx} · link: Ver detalhes |
| T-12.2 | Campos | Hospedagem do backup: Cloudflare R2, configurada pelo Allan (sem campo de e-mail) / Horário do backup (dica: O backup roda todo dia nesse horário, no servidor.) *(a aprovar pelo Allan; ADR-0014)* |
| T-12.3 | Salvar | Salvar · sucesso: Configurações do backup salvas. |
| T-12.4 | E-mail inválido | *Superado (20/12/2026, ADR-0014): o backup não usa mais e-mail.* |
| T-12.5 | Último backup | Último backup que deu certo · {Hoje/Ontem/dd/mm} às {hh:mm} ({há X horas}) |
| T-12.6 | Teste | Enviar backup de teste · carregando: Enviando… pode levar até 1 minuto. |
| T-12.7 | Teste ok | Backup de teste enviado às {hh:mm}. *(a aprovar pelo Allan: sem caixa de e-mail, ADR-0014)* |
| T-12.8 | Teste falhou (BKP-101) | Não deu para enviar o backup para a hospedagem. Tente de novo. Se continuar, avise o Allan. · Cód. de erro BKP-101 *(a aprovar pelo Allan)* |
| T-12.9 | Sem hospedagem configurada | *Superado (20/12/2026, ADR-0014): o destino do backup é configurado pelo Allan, não pela Rosa.* |
| T-12.10 | Nunca houve backup | Ainda não houve nenhum backup. Envie um de teste para conferir. |
| T-12.11 | Disco (somente painel admin, decisão (f)) | Pouco espaço no servidor: restam {X} MB. Avise o Allan para liberar espaço. · Cód. de erro DISK-301 *(não aparece na tela da Rosa; a aprovar pelo Allan)* |
| T-12.12 | Trocar código (diálogo) | *Superado (20/12/2026, ADR-0012): troca de senha própria, a aprovar.* |
| T-12.13 | Aparelhos | Celulares conectados · {nome} · Última conexão: {quando} · Desconectar este celular |
| T-12.14 | Confirmar desconectar | Desconectar {nome}? Ele para de receber e enviar dados na hora. Marcações ainda não enviadas por ele ficam só nele. · Desconectar / Voltar |
| T-12.15 | Restaurar | Passo {i} de 2 · Arquivo do backup · Arraste o arquivo aqui ou Escolher arquivo · Chave de restauração (com o Allan) · Restaurar · Restaurando… não desligue o servidor. *(a aprovar pelo Allan; ADR-0014)* |
| T-12.16 | Restaurar ok | Dados de {dd/mm} às {hh:mm} restaurados. As fotos dos exercícios ficam em branco: dá para colocar de novo em Exercícios. |
| T-12.17 | Restaurar falhou | Não deu para abrir este backup. Confira se a chave de restauração está certa e se o arquivo veio da hospedagem de backup. Nada foi alterado. · Cód. de erro BKP-201 *(a aprovar pelo Allan)* |
| T-12.18 | Código de recuperação inválido | *Superado (20/12/2026, ADR-0012).* |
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
| T-15.1 | Celular não acha (2 min) | *Proposta de 20/12/2026 (nuvem; o texto antigo falava em computador e Wi-Fi do estúdio, ver nota acima):* Não estou conseguindo falar com o sistema · 1. Confira se o celular tem internet (Wi-Fi ou dados). 2. Toque em Procurar de novo. Se continuar, avise o Allan. · Procurar de novo · Cód. de erro NET-102 · Você pode continuar marcando normalmente. || T-16.1 | Aviso de bloqueio, computador (só por falta de uso: 60 s antes dos 15 min) | Vai travar por segurança · O sistema trava em {m:ss} por falta de uso. Salve o que estiver digitando. · Continuar usando |
| T-16.1 | Aviso de bloqueio, computador (só por falta de uso: 60 s antes dos 15 min) | Vai travar por segurança · O sistema trava em {m:ss} por falta de uso. Salve o que estiver digitando. · Continuar usando |
| T-16.2 | Aviso de bloqueio, celular: **REMOVIDO em 21/12/2026 por decisão do Allan** (não há mais aviso antes de travar no celular) | Sem texto. Após 5 min sem uso, a trava só tranca a cópia local: não apaga nada, e o que foi marcado segue guardado. · (app em segundo plano ou tela do aparelho bloqueada: trava na hora, sem aviso) |
| T-17.1 | Atualização ok | Atualização concluída · Versão {v} instalada. Seus dados foram preservados. · Abrir o sistema |
| T-17.2 | Atualização falhou | A atualização não deu certo · Voltamos para a versão {v anterior}. Seus dados estão como antes. Avise o Allan. · Cód. de erro UPD-201 |
| T-17.3 | Celular atualizado | App atualizado para a versão {v}. |

## T-18 — Painel administrativo: geral, menu e sessão (só superuser, 20/12/2026)

> Estas telas são só para o superuser. Usam os termos do `glossario.md` e, como o T-07.11, o nome da
> spec: "sincronização" (só em T-22.6). Os códigos são os do `openapi.yaml`; a lista oficial (#26) vem depois.

| ID | Onde | Texto |
| --- | --- | --- |
| T-18.1 | Menu (computador) só para superuser | Grupo: Administração · itens: Saúde do sistema / Usuários / Erros / Auditoria |
| T-18.2 | Faixa e apoio da página | Administração · Só o administrador do sistema vê esta área. |
| T-18.3 | Sessão do painel venceu (mais curta que a do app) | Sua sessão da administração venceu por segurança. Entre de novo para continuar. · Botão: Entrar de novo |
| T-18.4 | Ação recusada pelo servidor (403) | Seu acesso não permite esta ação. · Cód. de erro AUTH-306 |

## T-19 — Painel administrativo: Usuários

| ID | Onde | Texto |
| --- | --- | --- |
| T-19.1 | Título e botão da lista (W18) | Usuários · botão: Novo usuário |
| T-19.2 | Estado (`UserStateTag`) | Ativo · Bloqueado · Troca de senha pendente · Desativado |
| T-19.3 | Papéis (mapeamento do `role_code`; o código nunca aparece na tela) | `personal` → Personal · `nutritionist` → Nutricionista · `superuser` → Administrador (confirmar nomes: pergunta 6) |
| T-19.3b | Estado (mapeamento do `state` do servidor, na ordem de prioridade) | `inativo` → Desativado · `bloqueado` → Bloqueado · `troca_pendente` → Troca de senha pendente · `ativo` → Ativo |
| T-19.4 | Último acesso | Último acesso: {dd/mm/aaaa hh:mm} · sem acesso: Nunca entrou |
| T-19.5 | Formulário Novo usuário (W18b) | Título: Novo usuário · Campos: Nome (obrigatório) / Usuário (dica: Pelo menos 3 caracteres: letras, números, ponto, traço ou sublinhado. Ex.: maria.silva) / Papel (obrigatório) / Contato (opcional; dica: Telefone ou e-mail, para você localizar a pessoa.) · Botões: Criar usuário / Voltar · Erros: Informe o nome completo. / Use pelo menos 3 caracteres: letras, números, ponto, traço ou sublinhado. / Já existe um usuário com este login. Escolha outro. |
| T-19.6 | Senha provisória, mostrada uma vez (W18c) | Título: Senha provisória de {nome} · Aviso: Anote ou copie agora. Ela aparece só nesta tela. · Apoio: {nome} troca a senha no primeiro acesso. · Botões: Copiar senha / Copiada ✓ (2 s) · Caixa: Já copiei ou anotei a senha. · Botão: Fechar · Motivo desabilitado: Marque a caixa para fechar. · Anúncio (leitor): Senha copiada. · Se o navegador não deixar copiar: Não deu para copiar. Selecione a senha e anote à mão. |
| T-19.7 | Sair sem marcar a caixa | Título: Já copiou a senha? · Corpo: Depois de fechar, esta senha não aparece mais. Se precisar, redefina a senha da pessoa. · Botões: Voltar e copiar / Já copiei |
| T-19.8 | Confirmar redefinir senha (W18d) | Título: Redefinir a senha de {nome}? · Corpo: A senha atual deixa de valer agora e {nome} sai de todos os aparelhos. Você vai criar uma senha provisória nova. · Botões: Redefinir senha / Voltar |
| T-19.9 | Desbloquear (sem confirmação) | Sucesso: {nome} pode entrar de novo. · Falha: Não deu para desbloquear agora. Tente de novo. · Cód. de erro ERRO-500 *[DECISÃO PENDENTE DO ALLAN: ERRO-500 não está no catálogo RN-06; ver pendencias-de-decisao.md]* |
| T-19.10 | Editar (W18d) | Título: Editar {nome} · Campo: Pessoa ativa · Apoio: Desligada, a pessoa não entra no sistema e sai de todos os aparelhos. · Botões: Salvar alterações / Voltar · Sucesso: Dados de {nome} salvos. |
| T-19.11 | Motivo de ação desabilitada (visível, ligado ao botão); são as mesmas mensagens que o servidor devolve (422), para não haver texto diferente | a) Você não pode alterar o seu próprio papel nem desativar a sua própria conta. · b) Não é possível rebaixar, desativar ou excluir o último superusuário ativo. · c) Você não pode excluir a sua própria conta. |
| T-19.12 | Excluir (W18e; superado pelo T-19.17 em 22/12/2026) | Título: Excluir {nome}? · Corpo: A pessoa perde o acesso agora. Se ela já tiver histórico no sistema, ela só é desativada e o histórico fica guardado. · Botões: Excluir / Voltar · Resultado excluída: {nome} foi excluída. · Resultado desativada: {nome} tinha histórico, então foi desativada. |
| T-19.17 | Excluir usuário com digitação (W18e, a aprovar pelo Allan; substitui o corpo do T-19.12; decisão de 22/12/2026) | Título: Excluir {nome}? · Corpo: A pessoa perde o acesso agora. Se ela não tiver histórico no sistema, a conta é apagada. Se tiver, ela só é desativada e o histórico fica guardado. · Campo: Para confirmar, digite o usuário {usuário} · Apoio: Para liberar o botão, escreva {usuário}. Maiúsculas e acentos não contam. · Botões: Excluir usuário (desligado até bater) / Voltar · Ocupado: Excluindo… · Resultado e falha: como T-19.12 |
| T-19.18 | Excluir aluno com digitação (a aprovar pelo Allan; só o superuser; a tela Alunos do painel) | Título: Excluir {nome}? · Corpo: Esta ação não tem como desfazer. Somem a ficha, a anamnese, a agenda, os atendimentos, os treinos feitos, as avaliações físicas, as fotos e os avisos do aluno. As cópias de segurança já feitas não mudam. Se for só para tirar o aluno da agenda, a personal pode inativar o cadastro em vez de excluir. · Campo: Para confirmar, digite o nome do aluno · Apoio: Para liberar o botão, escreva {nome}. Maiúsculas e acentos não contam. · Botões: Excluir aluno (desligado até bater) / Voltar · Ocupado: Excluindo… · Resultado sucesso: {nome} foi excluído. · Resultado com foto presa no disco: {nome} foi excluído, mas {n} foto(s) não saíram do disco. Avise o suporte. · Falha: a mensagem que o servidor devolve (ex.: nome não confere), ou Não deu para excluir agora. Tente de novo. |
| T-19.19 | Tela Alunos do painel (a aprovar pelo Allan) | Título: Alunos · Apoio: Excluir apaga o aluno e tudo o que é dele. Para só tirar da agenda, a personal pode inativar. · Busca: Buscar aluno · Colunas: Nome, Situação (Ativo / Inativo), Ações · Botão na linha: Excluir aluno (rótulo acessível: Excluir aluno {nome}) · Lista vazia: Nenhum aluno cadastrado ainda. · Busca sem resultado: Nenhum aluno com esse nome. · Falha ao carregar: Não deu para carregar a lista de alunos. |
| T-19.13 | Lista vazia | Nenhum usuário cadastrado ainda. · Apoio: Crie um usuário para a pessoa entrar no sistema. · Botão: Novo usuário |
| T-19.14 | Esc com dados digitados em Novo usuário | Descartar o que você digitou? · Botões: Descartar / Continuar editando |
| T-19.15 | Senha não chegou na tela | Não deu para mostrar a senha. Redefina a senha da pessoa para criar uma nova. · Cód. de erro ERRO-500 *[DECISÃO PENDENTE DO ALLAN: código fora do catálogo RN-06]* |
| T-19.16 | Carregando e erro da lista | Carregando… (T-00.1) · Não deu para carregar a lista. · Tentar de novo (T-00.2) · Cód. de erro ERRO-500 *[DECISÃO PENDENTE DO ALLAN: código fora do catálogo RN-06]* |

## T-20 — Painel administrativo: Auditoria

| ID | Onde | Texto |
| --- | --- | --- |
| T-20.1 | Título e apoio (W19) | Auditoria · Quem fez o quê e quando nas ações importantes. |
| T-20.2 | Filtros | Ação / Pessoa / De / Até · Botões: Aplicar filtros / Limpar filtros · Celular: Filtrar · {n} filtros |
| T-20.3 | Vazio | Nenhuma ação neste período. · Apoio: Mude as datas ou limpe os filtros. |
| T-20.4 | Mais registros | Mostrar mais registros · carregando: Carregando… |
| T-20.5 | Ações: código gravado pelo servidor → nome na tela (o filtro envia o código) | `login_ok` → Entrou no sistema · `login_falha` → Não conseguiu entrar · `troca_senha` → Trocou a própria senha · `usuario_criado` → Criou usuário · `usuario_alterado` → Alterou usuário · `senha_redefinida` → Redefiniu a senha · `usuario_desbloqueado` → Desbloqueou usuário · `usuario_desativado` → Desativou usuário · `usuario_excluido` → Excluiu usuário · `aluno_excluido` → Excluiu aluno · *futuro, com o portal da nutricionista (ainda não gravado):* Consultou dados de saúde de um aluno · Enviou exame · Aprovou exame |
| T-20.6 | Rodapé | Esta lista não mostra senha, CPF nem dado de saúde. Fica guardada por 180 dias. |

## T-21 — Painel administrativo: Erros

| ID | Onde | Texto |
| --- | --- | --- |
| T-21.1 | Título e apoio (W20) | Erros · Procure pelo código que a pessoa viu na tela. |
| T-21.2 | Filtros | Código (dica: Ex.: AUTH-306) / Pessoa / De / Até |
| T-21.3 | Vazio | Nenhum erro neste período. · Apoio: Se a pessoa viu um código na tela, digite-o no campo Código. |
| T-21.4 | Linha do erro | {código} · {dd/mm/aaaa} às {hh:mm} · {nome} ({papel}) · {tela} · sem tela: Tela não informada · Botões: Ver detalhes / Esconder detalhes |
| T-21.5 | Detalhe aberto | Número do pedido: {número} · Botão: Copiar número do pedido · Anúncio: Número copiado. · Resposta do sistema: {status} · Mensagem: {detalhe} |
| T-21.6 | Rodapé | Os erros ficam guardados por 180 dias. Senha, CPF e dado de saúde não entram aqui. |

## T-22 — Painel administrativo: Saúde do sistema

| ID | Onde | Texto |
| --- | --- | --- |
| T-22.1 | Título e apoio (W21) | Saúde do sistema · Como está o sistema agora. |
| T-22.2 | Versão | Versão instalada: {versão} |
| T-22.3 | Disco e banco | Espaço livre no disco: {X} GB · Banco de dados: {Y} MB |
| T-22.4 | Último backup, sem dado (ainda não existe) | Último backup: ainda não ligado. · Apoio: Aparece aqui quando o backup automático estiver funcionando. |
| T-22.5 | Último backup | Deu certo em {dd/mm} às {hh:mm}. · Falhou: Falhou em {dd/mm} às {hh:mm}. Cód. de erro {BKP-xxx} · Link: Ver erros (abre a tela de Erros, W20, com o código exato no filtro) |
| T-22.6 | Última sincronização com o celular, sem dado | Última sincronização com o celular: ainda não ligada. · Apoio: Aparece aqui quando o sistema começar a sincronizar com o celular. |
| T-22.7 | Atualizar | Botão: Atualizar · carregando: Atualizando… · feito: Atualizado às {hh:mm}. |

> Os códigos `AUTH-306`, `ERRO-500` e `BKP-xxx` seguem o `openapi.yaml`; os demais serão trocados pela lista
> oficial (`docs/suporte/codigos-de-erro.md`, card #26). Termos: "pedido" = número do pedido de erro; "registro"
> nunca aparece para a pessoa.

> Revisão de 20/12/2026 (sistema na nuvem): T-07.11 e T-07.12 não falam mais em Wi-Fi do estúdio nem em computador ligado (ADR-0011, Revisão).

## T-23 — Configurações do administrador e da nutricionista (a aprovar pelo Allan)

Decisão do Allan (22/12/2026): as configurações ficam separadas por papel, com abas. Textos novos, a aprovar.

**Administração > Configurações** (`/admin/configuracoes`, só o superuser). Link no topo do painel: "Configurações do sistema".

- Abas: "Minha senha", "Celulares e sessões", "Backup", "Alertas e logs", "Sistema".
- Celulares: "Celulares conectados"; "Último sinal: nunca". Botão "Desconectar"; confirmação: "Desconectar este celular?" / "O celular "{nome}" deixa de sincronizar até ser conectado de novo." / botão "Desconectar".
- Sessões: "Sessões da minha conta"; "Entrada de {data}" / "último uso: {data}"; "Esta sessão"; botão "Encerrar"; confirmação: "Encerrar esta sessão?" / "Essa entrada da sua conta sai na hora."
- Backup: "Situação do backup"; "Falta configurar a hospedagem ou a chave de criptografia do backup."; "Fazer backup agora"; "Horário do backup diário"; campo "Horário": "O backup roda todo dia nesse horário. Roda no servidor, sem depender de computador ligado. *(a aprovar pelo Allan)*"; "Salvar horário".
- Alertas e logs: "Avisar quando o disco tiver menos de (GB)" (padrão 1 GB); "Guardar a trilha de ações por (dias)" (padrão 90; mínimo 30); "Guardar os registros de erro por (dias)" (padrão 90; mínimo 30). Botão "Salvar alertas e registros". *[DECISÃO PENDENTE DO ALLAN: retenção de 90 dias aqui e de 180 dias nas telas de Auditoria e Erros (T-20.6, T-21.6).]*
- Sistema (só leitura): "Versão", "Versão do banco", "Endereço do sistema". *(a aprovar pelo Allan)*
- Erros de validação: "Confira os campos destacados."; "Informe um número inteiro entre {mín} e {máx}."; "Horário no formato HH:MM (por exemplo 03:00)."; "Campo desconhecido."
- Trilha de ações: "Alterou configurações"; "Encerrou uma sessão própria"; "Revogou um celular".

**Nutricionista > Configurações** (`/nutricionista/configuracoes`, só a nutricionista; a Rosa e o superuser recebem "Página não encontrada").

- Abas: "Minha senha", "Meu perfil", "Balança InBody", "Modelo do laudo", "Avisos".
- Perfil: "Nome" (aparece no laudo), "Contato" (opcional), "Registro profissional" (opcional; por exemplo CRN 12345; sai no laudo). Botão "Salvar perfil".
- Balança: "Balança InBody: colunas da planilha"; "Digite o cabeçalho de cada coluna como aparece na planilha da balança. Isso só guarda o mapeamento; a importação ainda não está ligada."; rótulos dos campos: "Data e hora do exame", "Peso", "Massa muscular esquelética", "Massa de gordura", "Percentual de gordura", "IMC", "Gordura visceral (nível)", "Taxa metabólica basal". Botão "Salvar colunas".
- Laudo: "Modelo do laudo"; "Texto simples, sem formatação. Não use os sinais < e >."; "Cabeçalho"; "Assinatura". Botão "Salvar modelo".
- Avisos: "Avisos que quero receber"; "Avaliação física vencendo"; "Anamnese vencendo"; "Nova leitura da balança para importar". Botão "Salvar avisos".
- Textos comuns: "Perfil salvo.", "Mapeamento da balança salvo.", "Modelo do laudo salvo.", "Avisos salvos.", "Campo obrigatório.", "Use texto simples, até {n} caracteres, sem < e >.", "Use sim ou não.", "Seção desconhecida" (404, não aparece na tela).

Pendente de aprovação: os rótulos das colunas do InBody devem bater com o cabeçalho real da planilha (conferir com o Allan antes da importação).

## T-24 — Portal da nutricionista em preparação (a aprovar pelo Allan)

Decisão do Allan (22/12/2026): enquanto o portal não está liberado, a nutricionista vê esta tela ao entrar, em qualquer endereço do sistema (computador e celular). A tela não chama nenhuma rota da Rosa.

- Título: "Portal da nutricionista em preparação".
- Saudação: "Olá, {nome}." (sem nome cadastrado: "Olá.").
- Texto: "O portal ainda não está liberado para uso. Quando estiver pronto, avisamos você. Enquanto isso, você pode ajustar suas configurações."
- Botão: "Ir para as configurações" (leva a Nutricionista > Configurações, T-23).
- Botão: "Sair".
- Computador: sem menu lateral. O acesso às configurações fica só nesta tela.

Pendente de aprovação: o texto "avisamos você" pressupõe que haverá um aviso quando o portal for liberado; confirmar antes de publicar.

## T-25 — Tela de erro ao abrir (a aprovar pelo Allan)

Aparece quando uma tela quebra ao renderizar, em vez de deixar a tela preta. Não aparece no uso normal.

- Título: "Algo deu errado ao abrir a tela"
- Texto: "Tente recarregar a página. Se o problema continuar, saia da conta e entre de novo."
- Botão: "Recarregar" (recarrega a página)
- Botão: "Sair" (encerra a sessão e leva para a entrada do sistema). Durante o envio: "Saindo…"
- Detalhes: "Detalhes técnicos" (fechado por padrão). Mostra só o nome e a mensagem curta do erro, para o suporte; nunca dados de aluno.

Pendente de aprovação: o botão "Sair" desta tela não apaga a cópia local do celular (o "Sair" normal do sistema apaga). Confirmar se é aceitável.

## T-28 — Monitoramento (robô sentinela, só superuser) (a aprovar pelo Allan)

Tela /admin/monitoramento (item "Monitoramento" no menu do administrador). Semáforo: verde é tudo certo, amarelo pede atenção, vermelho é urgente. Cada estado tem palavra e ícone, não só cor. Atualiza sozinho a cada 30 segundos, só com a página aberta.

- Título: "Monitoramento". Texto: "Como está o sistema de relance. Verde é tudo certo; amarelo pede atenção; vermelho é urgente."
- Estados: "Tudo certo", "Atenção", "Urgente".
- Geral: "Tudo certo." / "Algo pede atenção." / "Algo urgente." Resumo: "Ver: {itens}." ou "Todos os itens estão bem."
- Itens: "Servidor", "Disco", "Backup", "Erros (24 h)", "Celulares", "Sessões ativas", "Sincronização (24 h)".
- Botão: "Atualizar agora". Texto de atualização: "Atualizado às {hora}. Atualiza sozinho a cada 30 segundos." / "Atualização pausada com a página fechada."
- Aviso no celular: botão "Ativar avisos"; "Avisos ativados para esta tela."; "Avisos bloqueados no navegador. Libere nas configurações do navegador para receber."; "Este navegador não mostra avisos no celular."; "Avisa aqui quando algo piorar, enquanto esta tela estiver aberta."
- "O que fazer:" seguido da orientação do item (ex.: "Libere espaço no computador ou avise o Allan.", "Avise o Allan agora.", "Veja em Configurações, aba Celulares.").

Limites (a aprovar): disco amarelo abaixo de 1 GB ou 10% livre (o limite de 1 GB é o do alerta de disco do painel); vermelho abaixo de 256 MB. Backup amarelo sem sucesso há mais de 36 horas; vermelho se a última tentativa falhou. Erros: amarelo com erro comum nas últimas 24 horas; vermelho com erro do servidor (500). Erros que o Allan mandou ignorar não contam (T-32). Celulares amarelo sem sincronizar há 3 dias ou mais. Sincronização: amarelo de 1 a 4 operações recusadas em 24 horas, vermelho a partir de 5.

Pendente de aprovação: os limites acima e o texto "Avise o Allan agora." (quem recebe o aviso é o próprio Allan, no painel).

Pendente de aprovação: o botão "Sair" desta tela não apaga a cópia local do celular (o "Sair" normal do sistema apaga). Decidido pelo Allan em 23/12/2026: mantém. Para apagar, há a saída do T-26.

## T-26 — Tela de erro: sair e apagar os dados deste aparelho (a aprovar pelo Allan)

Segundo botão da tela de erro (T-25), para quem quer tirar os dados do celular. O "Sair" comum continua mantendo a cópia e a fila.

- Botão: "Sair e apagar os dados deste aparelho"
- Confirmação, título: "Apagar os dados deste aparelho?"
- Confirmação, texto: "A cópia, as marcações guardadas e as fotos deste aparelho serão apagadas. Os dados já enviados continuam no computador."
- Confirmação, com marcações não enviadas (1): "Há 1 marcação não enviada: ela será perdida."
- Confirmação, com marcações não enviadas (mais de 1): "Há {n} marcações não enviadas: elas serão perdidas."
- Botões da confirmação: "Apagar e sair" / "Cancelar"
- Durante a saída: "Saindo…"

Pendente de aprovação: "Apagar e sair" apaga também as marcações ainda não enviadas. O texto avisa, mas confirmar se a Rosa quer essa opção na tela de erro.

## T-27 — Faixa de nova versão do app (a aprovar pelo Allan)

Aparece no pé da tela quando uma versão nova do app já está pronta. Sem marcações não enviadas, o app se atualiza sozinho e esta faixa não aparece. Com marcações não enviadas, a faixa fica até a pessoa tocar.

- Texto: "Nova versão disponível"
- Botão: "Atualizar" (recarrega o app; as marcações não enviadas continuam guardadas)

Pendente de aprovação: confirmar se o recarregamento automático sem marcações pode ser feito sem aviso.

## T-29 — Administração > Configurações > Sistema: Dados (a aprovar pelo Allan)

Decisão do Allan (23/12/2026): apagar tudo e restaurar a demonstração saem da tela da Rosa e ficam só com o superuser, na aba Sistema. Os dois apagam dados reais; a digitação da frase libera o botão.
Decisão do Allan (23/12/2026): em produção estas duas ações não existem (a tela esconde o card e o servidor responde 404). Só em desenvolvimento.

- Título da seção: "Dados"
- Aviso: "Cuidado: estas ações apagam dados reais e não têm como ser desfeitas."
- Restaurar: "Restaurar a demonstração apaga os dados atuais e carrega alunos, treinos e avaliações fictícios." · Botão: "Restaurar demonstração"
- Apagar: "Apagar tudo e começar do zero remove todos os alunos, treinos, avaliações e fotos, para cadastrar os alunos reais." · Botão: "Apagar tudo e começar do zero"
- Diálogo Apagar tudo: título "Apagar tudo e começar do zero?" · texto "Somem todos os alunos, exercícios, treinos, agenda, frequência, avaliações e fotos da Rosa. Esta ação não tem como ser desfeita. As cópias de segurança já feitas não mudam." · frase para digitar: "apagar tudo" · botão: "Apagar tudo" · ocupado: "Apagando…"
- Diálogo Restaurar: título "Restaurar a demonstração?" · texto "Os dados atuais são substituídos pelos dados fictícios de demonstração. Os dados reais somem. Esta ação não tem como ser desfeita." · frase para digitar: "restaurar demonstração" · botão: "Restaurar demonstração" · ocupado: "Restaurando…"
- Campo do diálogo: "Para confirmar, digite a frase abaixo" (dica padrão do diálogo: "Para liberar o botão, escreva ...")
- Aviso de sucesso: "Dados apagados. Sistema pronto para uso real." · "Demonstração restaurada."
- Falha genérica: "Não deu para fazer agora. Tente de novo."

Pendente de aprovação: a frase digitada e os dois botões em vermelho.

## T-30 — Trava do computador: volta ao login (a aprovar pelo Allan)

Decisão do Allan (23/12/2026): no computador, a trava por falta de uso (T-03.1 e T-16.1, 15 minutos parado) não mostra mais tela de senha. O sistema encerra a sessão e leva o usuário para a tela de login, que mostra a mensagem abaixo. T-03.1 e T-16.1 não mudam; o título "Sistema travado" (T-03.1) deixa de aparecer no computador.

- Tela de login, depois do redirecionamento automático por ociosidade (texto comum, sem cor de alarme; some depois de mostrado uma vez): "Usuário bloqueado por ociosidade."

Pendente de aprovação: o texto acima. Também a forma técnica: a saída é o Sair normal, sem pergunta de confirmação (apaga só a cópia local; as marcações não enviadas continuam guardadas no aparelho), e o motivo fica na sessão do navegador até a tela de login mostrar.

## T-31 — Painel administrativo: Erros, itens por página (a aprovar pelo Allan)

| ID | Onde | Texto |
| --- | --- | --- |
| T-31.1 | Seletor, rótulo (acima da lista de erros, ao lado do contador) | Mostrar até |
| T-31.2 | Seletor, opções (valor {n} da lista) | {n} itens: 5 itens · 10 itens · 25 itens · 50 itens |
| T-31.3 | Contador (acima da lista; some quando não há itens) | Mostrando {n} itens · com 1 item: Mostrando 1 item |

Pendente de aprovação: o padrão é 25 itens e a escolha fica guardada neste navegador. O contador mostra quantos itens já aparecem, sem o total: a API de erros não informa o total de registros.

## T-32 — Monitoramento: card Servidor, Backup, Erros, Celulares e Sincronização (a aprovar pelo Allan)

Ajustes da tela de Monitoramento (T-28), pedidos de 24/12/2026. Sem barra colorida na lateral dos cards: o estado aparece no ícone e na palavra ("Tudo certo", "Atenção", "Urgente").

- Servidor, linha extra: "Última atualização do sistema: {data e hora}". Fora de instalação publicada (desenvolvimento), acrescenta: "(hora em que o servidor iniciou; não é uma publicação)".
- Backup, duas linhas extras: "Último backup: {data e hora}" (sem nenhum ainda: "Último backup: nenhum ainda") e "Próximo backup: {data e hora}" (sem backup configurado: "Próximo backup: não configurado").
- Erros (24 h), lista por código com a contagem: "{código}", "{n} ocorrência" / "{n} ocorrências".
- Botão em cada código que pode ser ignorado: "Ignorar este tipo de erro" (nome para leitor de tela: "Ignorar este tipo de erro: {código}").
- Código ignorado: rótulo "Ignorado" e botão "Voltar a avisar" (nome para leitor de tela: "Voltar a avisar deste tipo de erro: {código}").
- Código grave (erro do servidor): rótulo "Grave: não pode ser ignorado", sem botão.
- Abaixo da lista, quando há erro que conta e também ignorados: "Ignorados nas últimas 24 horas: {n} ocorrência(s). Continuam no log de Erros."
- Resumo do card quando só há ignorados: "Nenhum erro que conte nas últimas 24 horas. {n} erro(s) ignorado(s) (continuam no log de Erros)."
- Aviso discreto (aria-live) ao ignorar: "Erro {código} ignorado. Ele continua no log de Erros, mas não conta no semáforo nem dispara aviso."
- Aviso discreto ao voltar a avisar: "Erro {código} volta a avisar."
- Celulares, só três linhas: "Personal: {n} conexão ativa" / "conexões ativas"; "Alunos: {n} conexões ativas"; "Nutricionista: {n} conexões ativas". Com 1 o singular é "conexão ativa". Alunos aparece sempre em 0, porque o aluno não tem sessão no sistema. O resumo e o "O que fazer" saem do card (seguem no aviso do celular).
- Sincronização: botão "Ver aparelhos". Diálogo com o título "Aparelhos e envio de dados".
- Linha de cada aparelho, do que está há mais tempo sem enviar para o que está há menos: "Sem enviar dados há {tempo}." ou "Nunca enviou dados." Lista vazia: "Nenhum celular registrado." Carregando: "Carregando…".
- Mensagens do servidor que aparecem na tela: "Este erro é grave e não pode ser ignorado. Ele continua em destaque para o Allan verificar." e "Informe um código de erro válido, como AUTH-306."
- Trilha de auditoria: "Mandou ignorar um tipo de erro" e "Voltou a avisar de um tipo de erro".

Pendente de aprovação: todos os textos acima. Também fica pendente a decisão de o card Celulares ficar amarelo com aparelho parado sem mostrar o motivo no card (o motivo segue no aviso do celular, como o Allan pediu).

## T-33 — Monitoramento e Configurações: motivo do amarelo em Celulares e profissional de cada aparelho (a aprovar pelo Allan)

Pedidos de 24/12/2026. Complementa T-32: onde T-32 diz que o resumo e o "O que fazer" saem do card Celulares, vale o que está abaixo.

- Celulares, só quando o card não está verde: uma linha pequena abaixo das três linhas de conexões, com o motivo que o servidor já monta. Ex.: "1 de 1 celular registrado, sem sincronizar há 3 dias ou mais." Logo abaixo, "O que fazer: Veja em Configurações, aba Celulares. Confira se o celular tem internet." Com o card verde, nenhuma dessas duas linhas aparece.
- Ver aparelhos (Sincronização): ao lado do nome do aparelho, o profissional com nome e papel: "{nome}, {papel}". Papel: "Personal", "Nutricionista" ou "Administrador". Sem vínculo: "sem vínculo".
- Configurações › aba Celulares: linha em cada aparelho: "Profissional: {nome}, {papel}" ou "Profissional: sem vínculo".
- O vínculo é o último profissional que entrou no celular (ou que registrou o celular). Quem entra de novo no mesmo celular passa a ser o profissional do aparelho. Não aparece texto de senha, token ou CPF em nenhuma dessas telas.

Pendente de aprovação: todos os textos acima.

## T-34 — Consentimento para dados de saúde na ficha pública e Política de privacidade (a aprovar pelo Allan)

Pedido de 24/12/2026 (M11, LGPD art. 11). Textos novos da ficha de anamnese (link público, `/anamnese/...`) e da página `/privacidade`. Copiados do código (`src/features/public/PublicAnamnesisPage.jsx`, `src/features/public/PoliticaPrivacidadePage.jsx`).

| ID | Onde | Texto |
| --- | --- | --- |
| T-34.1 | Título da seção, acima da caixa | Uso dos seus dados de saúde |
| T-34.2 | Caixa de consentimento (obrigatória, começa desmarcada) | Autorizo o uso dos meus dados de saúde desta ficha, conforme explicado abaixo. |
| T-34.3 | Explicação abaixo da caixa, primeiro parágrafo | Quem usa: o estúdio Rosa Maria Health Club. Para quê: montar treinos seguros para você e acompanhar sua saúde. Por quanto tempo: enquanto você for atendido. Depois, apagamos os dados se você pedir. |
| T-34.4 | Explicação abaixo da caixa, segundo parágrafo | Você pode pedir ao estúdio acesso, correção e exclusão dos seus dados, e pode retirar este consentimento. Leia a política de privacidade (abre em outra aba). |
| T-34.5 | Link dentro do T-34.4 | política de privacidade (abre em outra aba) |
| T-34.6 | Aviso ao tentar enviar sem marcar a caixa (anunciado pelo leitor de tela) | Marque a caixa de consentimento para enviar sua ficha. |
| T-34.7 | Página `/privacidade`, aviso no topo | Rascunho: texto sujeito à aprovação do Allan e revisão jurídica. |
| T-34.8 | Página `/privacidade`, título | Política de privacidade |
| T-34.9 | Página `/privacidade`, linha de rodapé | Rascunho de 24/12/2026. Última atualização: A PREENCHER pelo Allan. |

Texto completo da página `/privacidade` (cada seção é um título e um parágrafo ou uma lista):

- **Quem cuida dos seus dados:** O estúdio Rosa Maria Health Club é o responsável pelos seus dados. Contato do estúdio: A PREENCHER pelo Allan.
- **O que coletamos:** Dados de identificação e de contato, como nome e telefone. Ficha de anamnese, com perguntas sobre sua saúde, lesões, medicamentos e restrições. Avaliações e medidas do corpo, inclusive resultados de exames de bioimpedância, quando forem enviados. Treinos, presença nas aulas e evolução. Fotos enviadas para o seu cadastro, quando houver.
- **Para que usamos:** Para montar treinos seguros para você, acompanhar a sua saúde e organizar os seus atendimentos. Não usamos os seus dados para outra finalidade sem avisar você antes.
- **Base legal:** Usamos os dados de saúde com o seu consentimento, que você dá ao marcar a caixa na ficha de anamnese, e para a tutela da saúde (LGPD, art. 11). Você pode retirar o consentimento a qualquer momento.
- **Com quem compartilhamos:** Não vendemos nem repassamos os seus dados a outras pessoas ou empresas. Os dados ficam no servidor do estúdio. O estúdio também mantém cópias de segurança em um provedor de armazenamento em nuvem contratado, com o arquivo cifrado antes do envio. Esse provedor guarda o arquivo, mas não tem como lê-lo. [A confirmar antes da publicação: a cópia na nuvem ainda depende de configuração e teste.]
- **Por quanto tempo guardamos:** Guardamos os seus dados enquanto você for atendido pelo estúdio. Se você pedir a exclusão, apagamos os seus dados. Os dados apagados podem continuar nas cópias de segurança até essas cópias serem substituídas pelas mais novas.
- **Seus direitos:** Você pode pedir ao estúdio, pelo contato acima: confirmação de que tratamos seus dados e acesso a eles; correção de dados incompletos ou errados; exclusão dos seus dados; informação sobre com quem os dados foram compartilhados (no caso, ninguém); retirada do consentimento, a qualquer momento. Isso não desfaz o que já foi feito com base nele.
- **Segurança:** O acesso ao sistema é feito com senha e só por pessoas autorizadas pelo estúdio. Aparelhos que deixam de ser usados podem ser desconectados. Se houver um incidente que possa causar risco a você, avisaremos você e a Autoridade Nacional de Proteção de Dados (ANPD) dentro do prazo da lei.
- **Mudanças nesta política:** Se esta política mudar de forma importante, avisaremos você antes de a mudança valer.

Pendente de aprovação: todos os textos acima, inclusive a política inteira. Também fica pendente a revisão jurídica da base legal (a tutela da saúde, art. 11, II, f, costuma exigir procedimento de profissional de saúde) e o canal de aviso das mudanças.

## T-35 — Regra de senha: maiúscula e caractere especial (aprovado por voz pelo Allan em 31/12/2026)

Pedido de 31/12/2026 (ADR-0012). Valem na troca de senha (Configurações e primeiro acesso) e na criação ou redefinição de conta. Copiados de `shared/domain/regra-de-senha.js`. As mensagens T-35 abaixo são as novas; as de tamanho, senha comum e nome de usuário já existiam e continuam.

| ID | Onde | Texto |
| --- | --- | --- |
| T-35.1 | Campo "Nova senha", dica abaixo do campo | Pelo menos 10 caracteres, com uma maiúscula e um caractere especial. |
| T-35.2 | Nova senha sem nenhuma letra maiúscula (erro no campo) | A senha deve ter pelo menos uma letra maiúscula. |
| T-35.3 | Nova senha sem caractere especial (erro no campo) | A senha deve ter pelo menos um caractere especial, como ! ? # @ ou %. |

Regra para o texto de erro: aparece só o primeiro problema da senha, na ordem tamanho, máximo, senha comum, igual ao usuário, maiúscula, especial.

## T-36 — Portal da nutricionista: busca de alunos e ficha somente leitura (rascunho, aguardando aprovação do Allan)

Pedido de 31/12/2026 (portal, fatia F1; decisões D3 e D4). Textos das telas `/nutricionista/alunos` (busca) e `/nutricionista/alunos/:id` (ficha). A ficha é só leitura: não há texto de editar nem de excluir.

| ID | Onde | Texto |
| --- | --- | --- |
| T-36.1 | Título da busca | Buscar aluno |
| T-36.2 | Subtítulo da busca | Procure pelo nome, pelo código RM ou pelo telefone. |
| T-36.3 | Campo da busca (rótulo e dica) | Buscar aluno. Dica: Nome, código RM-0001 ou telefone com DDD. |
| T-36.4 | Resumo da busca, enquanto busca (anunciado ao leitor de tela) | Buscando alunos… |
| T-36.5 | Resumo da busca, resultado | 1 aluno encontrado. · {n} alunos encontrados. · Nenhum aluno encontrado. |
| T-36.6 | Resumo da busca, com 30 resultados (a lista pode estar cortada) | Mostrando até 30 alunos. Se não achou quem procura, refine a busca. |
| T-36.7 | Busca sem resultado, com termo | Nenhum aluno encontrado. Confira a grafia, o código RM-0001 ou o telefone com DDD. |
| T-36.8 | Busca sem resultado, sem termo | Nenhum aluno cadastrado. Os alunos aparecem aqui depois do cadastro pela personal. |
| T-36.9 | Busca com falha (resumo e aviso) | Não deu para buscar os alunos. Verifique a conexão e tente de novo. Botão: Tentar de novo |
| T-36.10 | Cartão do aluno (linha de dados) | RM-0001 · telefone, ou "Sem telefone" |
| T-36.11 | Selo do aluno inativo | Inativo |
| T-36.12 | Ficha: link de volta | Voltar para a busca |
| T-36.13 | Ficha: rótulos da identificação | Código RM · Telefone · Data de nascimento · Idade |
| T-36.14 | Ficha: campo sem valor | não informado (telefone) · não informada (data de nascimento e idade) |
| T-36.15 | Ficha: idade | 1 ano · {n} anos |
| T-36.16 | Link na tela "em preparação" (T-24), discreto | Buscar alunos |
| T-36.17 | Ficha: carregando | Carregando a ficha… |
| T-36.18 | Ficha: aluno não encontrado (404) | Aluno não encontrado. Ele pode ter sido removido. Volte à busca e procure de novo. Botão: Voltar para a busca |
| T-36.19 | Ficha: falha ao abrir | Não deu para abrir a ficha. Verifique a conexão e tente de novo. Botão: Tentar de novo |
| T-36.20 | Ficha: nomes das abas | Avaliações e medidas · Anamnese e PAR-Q · Restrições físicas |
| T-36.21 | Avaliações: sem avaliação | Nenhuma avaliação registrada. Quando a personal registrar uma avaliação, ela aparece aqui. |
| T-36.22 | Anamnese: data do PAR-Q | Preenchido em {data}. |
| T-36.23 | Anamnese: PAR-Q não preenchido (cada pergunta mostra Não respondido) | PAR-Q ainda não preenchido. |
| T-36.24 | Anamnese: aviso de PAR-Q positivo sem liberação médica | Há respostas positivas no PAR-Q e não há liberação médica. |
| T-36.25 | Anamnese: pergunta que saiu do modelo atual | Pergunta fora do modelo atual |
| T-36.26 | Restrições: sem restrição | Nenhuma restrição registrada. Restrições físicas do aluno aparecem aqui. |
| T-36.27 | Restrições: exercícios contraindicados | Exercícios contraindicados: {nomes}. · nenhum marcado |
| T-36.28 | Restrições: situação | Ativa · Inativa |
| T-36.29 | Casca do portal: links e saída | Alunos · Configurações · Sair |
| T-36.30 | Auditoria (painel do administrador, T-20): ação gravada a cada abertura da ficha | Nutricionista abriu a ficha de um aluno |

Regra: a auditoria grava só o id do aluno e nomes de campo, nunca valores (decisão D14). Os textos T-23 (configurações da nutricionista) e T-24 (tela em preparação) continuam valendo.

## T-37 — Data de nascimento e aniversariantes (rascunho, aguardando aprovação do Allan)

Pedido de 31/12/2026 (decisão do Allan). A data de nascimento é digitada pela personal no cadastro do aluno e a idade é calculada dela. A Visão Geral ganha o bloco "Aniversariantes". Não há aviso no sino: essa ideia foi descartada. O botão Parabéns abre o WhatsApp em nova aba, com a mensagem pronta.

| ID | Onde | Texto |
| --- | --- | --- |
| T-37.1 | Cadastro e edição do aluno: rótulo do campo | Data de nascimento |
| T-37.2 | Cadastro e edição do aluno: dica abaixo do campo | Usada para calcular a idade e os aniversários. |
| T-37.3 | Cadastro e edição: erro do servidor no campo (data real e não futura) | Data de nascimento inválida. Use o formato AAAA-MM-DD. · A data de nascimento não pode ser no futuro. |
| T-37.4 | Ficha do aluno (aba Dados): rótulo da data | Data de nascimento |
| T-37.5 | Ficha do aluno: idade atual, sem data | não informada |
| T-37.6 | Ficha do aluno: idade atual | 1 ano · {n} anos |
| T-37.7 | Visão Geral: título do bloco | Aniversariantes |
| T-37.8 | Visão Geral: subtítulo da primeira seção | Hoje |
| T-37.9 | Visão Geral: subtítulo da segunda seção | Próximos 7 dias |
| T-37.10 | Visão Geral: nenhum aniversariante em nenhuma das seções | Nenhum aniversariante hoje nem nos próximos 7 dias. |
| T-37.11 | Visão Geral: seção Hoje vazia (outra seção tem alguém) | Ninguém faz aniversário hoje. |
| T-37.12 | Visão Geral: seção Próximos 7 dias vazia (outra seção tem alguém) | Ninguém nos próximos 7 dias. |
| T-37.13 | Visão Geral: idade que a pessoa faz no aniversário | Faz 1 ano · Faz {n} anos |
| T-37.14 | Visão Geral: dia e mês, nos próximos 7 dias | {dd/mm} |
| T-37.15 | Visão Geral: rótulo do dia, nos próximos 7 dias | Amanhã · Em {n} dias |
| T-37.16 | Visão Geral: carregando o bloco | Carregando aniversariantes… |
| T-37.17 | Visão Geral: falha ao carregar o bloco (o resto da tela continua) | Não deu para carregar os aniversariantes. Botão: Tentar de novo |
| T-37.18 | Visão Geral: botão de parabéns, só em Hoje e só com telefone | Parabéns |
| T-37.19 | Visão Geral: nome acessível do botão de parabéns (leitor de tela) | Parabéns para {nome} pelo WhatsApp (abre em nova aba) |
| T-37.20 | Visão Geral: aniversariante de hoje sem telefone cadastrado | Sem telefone |
| T-37.21 | Mensagem de parabéns (pré-preenchida no WhatsApp; {primeiro nome} é a primeira palavra do nome) | Parabéns, {primeiro nome}! Hoje é seu dia. A equipe da Rosa Maria Health Club deseja muita saúde e alegria! 🎉 |

Regra: o link do WhatsApp usa o telefone só com dígitos, com 55 quando falta o DDI. Sem telefone nenhum, o botão não aparece. Com telefone sem DDD, o WhatsApp abre sem destinatário, para a personal escolher o contato. O bloco não é guardado no aparelho (a API de aniversariantes não entra no cache offline).
