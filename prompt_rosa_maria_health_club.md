# Prompt de implementação --- Rosa Maria Health Club

## Protótipo funcional de gestão de treinos para personal trainer (Web + PWA)

Você atuará como **engenheiro de software sênior, arquiteto de soluções
e desenvolvedor full-stack**, com experiência em aplicações web
responsivas e Progressive Web Apps (PWA).

Sua missão é analisar o projeto existente e implementar um **protótipo
funcional, navegável e visualmente coerente com a identidade da Rosa
Maria Health Club**, com base nos requisitos abaixo.

O objetivo é apresentar o protótipo à responsável pelo estúdio, validar
os fluxos e coletar feedback. Portanto, priorize uma experiência
consistente, dados fictícios realistas e funcionalidades que realmente
funcionem. Não entregue apenas telas estáticas ou um mockup sem
interação.

------------------------------------------------------------------------

# 1. Antes de programar: faça uma inspeção completa

## 1.1 Inspecione o projeto

1.  Analise a estrutura atual do repositório, arquivos, dependências,
    scripts, arquitetura e convenções.
2.  Identifique a stack já utilizada e **preserve-a quando estiver
    funcional e adequada**. Não substitua tecnologias sem justificativa
    técnica.
3.  Verifique se já existem componentes, estilos, rotas, modelos,
    serviços, testes ou funcionalidades que possam ser reaproveitados.
4.  Não sobrescreva trabalho existente sem antes compreender sua
    finalidade.
5.  Se o repositório estiver vazio, escolha uma stack moderna, simples
    de executar e adequada a uma aplicação web com PWA. Explique
    brevemente a escolha antes de implementá-la.

## 1.2 Faça uma varredura nas skills disponíveis

Antes de implementar: 1. Liste e examine todas as skills disponíveis no
ambiente de desenvolvimento. 2. Leia as instruções completas das skills
potencialmente relevantes. 3. Identifique skills de frontend, design de
interfaces, UX/UI, acessibilidade, arquitetura, backend, banco de dados,
testes, segurança e PWA. 4. Selecione e aplique as skills úteis ao
projeto. Não use uma skill apenas por estar disponível: avalie sua
pertinência. 5. Se houver skills para planejamento, design system,
revisão de código ou testes, considere-as nas etapas correspondentes. 6.
Não invente skills ou capacidades. Informe quais skills relevantes foram
encontradas e utilizadas, e quais não estavam disponíveis.

## 1.3 Planejamento obrigatório

Antes de alterar arquivos, apresente: - Diagnóstico breve do
repositório. - Stack identificada. - Skills relevantes encontradas. -
Arquitetura proposta. - Principais etapas de implementação.

Depois, execute o trabalho. Não pare no planejamento aguardando
autorização, a menos que encontre uma decisão realmente bloqueante,
risco de perda de dados ou necessidade de credenciais externas.

------------------------------------------------------------------------

# 2. Visão do produto

O produto é uma ferramenta de apoio à rotina da personal trainer da
**Rosa Maria Health Club**.

Atualmente, a organização dos treinos é feita de forma manual. O sistema
deve facilitar: - Cadastro e consulta dos alunos. - Cadastro de
exercícios. - Criação de blocos de treino reutilizáveis. - Associação
dos blocos aos alunos por dia da semana. - Organização dos alunos por
horário. - Consulta rápida dos treinos durante os atendimentos. -
Marcação de execução dos treinos. - Controle de presença, faltas e
remarcações. - Registro de avaliações físicas e visualização da evolução
individual.

## 2.1 Limites de escopo

Este protótipo **não é um CRM ou ERP da academia**. A academia já
utiliza uma planilha Excel para controles administrativos gerais. O foco
é o controle operacional da personal trainer.

Não implementar, nesta versão: - Financeiro, pagamentos, mensalidades ou
emissão de cobranças. - Gestão administrativa geral da academia. -
Controle de estoque ou equipamentos. - Portal do aluno ou conta para
alunos. - Chat, notificações externas ou integrações com WhatsApp. -
Vídeos demonstrativos de execução dos exercícios. - Análises automáticas
complexas ou recomendações médicas/de treinamento. - Recursos que não
estejam descritos neste documento, salvo se forem indispensáveis para o
funcionamento.

Não transformar o protótipo em um produto excessivamente complexo.

------------------------------------------------------------------------

# 3. Identidade visual e direção de design

A identidade da Rosa Maria Health Club utiliza oficialmente **preto e
dourado**. Os equipamentos do estúdio também seguem essa combinação.

A peça visual de referência apresenta: - Monograma com a letra "R" em
composição circular. - Identificação "Rosa Maria Health Club". -
Elementos associados ao universo fitness. - Preto, dourado e tons claros
de apoio. - Tipografia que combina presença, elegância e legibilidade. -
Personalidade sofisticada, acolhedora e profissional.

## 3.1 Direção visual desejada

Crie uma interface com aparência premium, elegante e contemporânea, mas
funcional.

Diretrizes: - Preto/grafite como cor estrutural para navegação,
cabeçalhos ou áreas de destaque. - Dourado como cor de acento para ações
principais, indicadores selecionados, ícones e detalhes. - Fundos claros
e neutros nas áreas de trabalho para manter a leitura confortável. -
Tipografia de alta legibilidade. Use uma fonte de personalidade em
títulos apenas se isso não prejudicar a leitura. - Espaçamento
consistente, hierarquia visual clara e componentes bem alinhados. -
Ícones simples e coerentes. - Bordas, sombras e efeitos discretos. Evite
excesso de brilho, gradientes chamativos ou aparência de template
genérico. - Não transformar todas as superfícies em preto e dourado: o
dourado deve ser usado com moderação. - Não sacrificar contraste,
acessibilidade ou usabilidade em nome da estética.

Se a imagem de referência estiver disponível no repositório ou for
fornecida junto ao prompt, analise-a e use-a como referência visual. Não
invente detalhes de um logotipo que não esteja disponível. Se não houver
arquivo de logo, crie uma identificação tipográfica provisória "ROSA
MARIA" com "HEALTH CLUB", sem tentar reproduzir um símbolo oficial
inexistente.

Crie tokens/variáveis centralizados para cores, tipografia, espaçamento,
raios e sombras. Mantenha consistência entre desktop e mobile.

------------------------------------------------------------------------

# 4. Perfis de uso e experiências

A aplicação terá duas experiências:

## 4.1 Desktop --- gerenciamento

É a experiência administrativa da personal. Deve permitir cadastrar,
editar, organizar e consultar os dados.

Áreas principais: 1. Visão geral. 2. Alunos. 3. Exercícios. 4. Blocos de
treino. 5. Agenda. 6. Frequência e remarcações. 7. Evolução física dos
alunos.

## 4.2 Mobile --- consulta durante o atendimento

A experiência mobile deve ser muito mais simples e orientada à consulta
rápida.

No celular, a personal deve conseguir: - Ver os alunos de determinado
horário. - Avançar ou voltar entre horários. - Abrir um aluno. - Ver os
blocos de treino previstos para aquele dia. - Expandir um bloco para
consultar os exercícios e parâmetros. - Marcar um treino como
realizado. - Registrar presença/falta e, quando necessário, iniciar uma
remarcação, conforme as permissões previstas neste documento.

Não exibir no mobile os formulários completos de cadastro, edição de
exercícios, edição de blocos ou gerenciamento administrativo. A ação de
marcar execução e os registros operacionais de frequência são exceções
necessárias.

------------------------------------------------------------------------

# 5. Requisitos funcionais

## 5.1 Dashboard inicial

Criar uma visão geral administrativa com informações úteis à rotina da
personal, sem transformar o dashboard em um painel de BI complexo.

Pode apresentar: - Quantidade de alunos cadastrados. - Agenda do dia. -
Próximos horários. - Alunos com presença pendente de registro, se
aplicável. - Faltas e remarcações recentes. - Atalhos para as principais
tarefas.

Use dados demonstrativos claramente fictícios. Os números devem ser
calculados a partir dos dados da aplicação, e não escritos como valores
fixos decorativos.

## 5.2 Cadastro de alunos

Implementar operações de criar, visualizar, editar e, quando apropriado,
inativar alunos.

Campos iniciais: - Nome completo (obrigatório). - Telefone (opcional). -
Observações (opcional). - Situação: ativo/inativo.

Não inventar uma ficha extensa. A cliente ainda validará quais
informações adicionais costuma coletar. Estruture o formulário para
permitir inclusão futura de campos sem refazer toda a aplicação.

Cada aluno deve ter acesso a: - Dados cadastrais. - Programação
semanal. - Blocos de treino associados. - Histórico de frequência. -
Histórico de execução. - Avaliações físicas e evolução.

## 5.3 Biblioteca de exercícios

Permitir cadastrar, visualizar e editar exercícios.

Campos: - Nome do exercício (obrigatório). - Grupo muscular/categoria
(opcional ou selecionável). - Descrição/observações (opcional). - Foto
do aparelho (opcional).

**A imagem é do aparelho/equipamento**, para facilitar a identificação
visual pela personal. Não é necessário cadastrar fotos ou vídeos
demonstrando a execução do exercício.

A foto deve: - Ter pré-visualização antes de salvar. - Poder ser
substituída ou removida. - Ter apresentação em miniatura na lista e nos
detalhes. - Ser opcional, com um placeholder elegante quando não houver
imagem.

Se não houver backend de arquivos configurado, implemente uma solução
local adequada ao protótipo e documente a limitação. Não simule upload
bem-sucedido sem armazenar ou preservar a imagem de alguma forma.

## 5.4 Blocos de treino

Um bloco é um conjunto reutilizável de exercícios. Exemplos fictícios: -
Treino superior A. - Treino inferior A. - Treino de glúteos. - Treino
superior sem supino.

Permitir: - Criar bloco. - Editar bloco. - Duplicar bloco. - Adicionar,
remover e reordenar exercícios. - Definir parâmetros específicos para
cada exercício dentro daquele bloco.

Parâmetros por exercício no bloco: - Séries. - Repetições. - Carga
(opcional). - Descanso (opcional). - Observações (opcional).

O mesmo exercício pode aparecer em diferentes blocos com parâmetros
diferentes. Portanto, séries, repetições, carga e descanso pertencem à
associação do exercício com o bloco, não ao cadastro global do
exercício.

### Regra crítica de edição e histórico

Quando um bloco já estiver associado a alunos e a personal tentar
alterar sua estrutura ou parâmetros, apresentar uma escolha clara: 1.
**Atualizar o bloco para todos os alunos que o utilizam**, afetando a
programação futura. 2. **Criar uma cópia independente**, preservando o
bloco original e permitindo associar a nova versão separadamente.

Não alterar silenciosamente o treino de todos os alunos.

Os registros históricos de execução devem preservar os dados que
existiam no momento da realização. Uma alteração posterior no bloco não
pode reescrever o passado.

## 5.5 Agenda e programação semanal

A agenda organiza alunos por dia da semana e horário.

Informações já levantadas: - A rotina costuma utilizar horários fixos,
aproximadamente de 05:00 até 20:00. - Há possibilidade de horários
quebrados, como 07:30 ou 08:30. - Ainda não foi confirmado se todos os
horários seguem intervalos de uma hora. - Portanto, **não limitar o
sistema a horários cheios ou intervalos rígidos**.

Implementar horários configuráveis, permitindo cadastrar o horário de
início do atendimento e, se necessário, sua duração. A interface pode
oferecer horários comuns como atalhos, mas deve aceitar horários
personalizados.

Cada aluno pode treinar em diferentes dias e horários, com frequência
variável (por exemplo, 2, 3 ou 5 vezes por semana).

Em cada dia de treino, permitir associar um ou mais blocos de treino ao
aluno.

A agenda deve: - Exibir os horários em ordem cronológica. - Mostrar os
alunos de cada horário. - Permitir consultar e editar a programação no
desktop. - Sinalizar conflitos de horário e capacidade. - Manter a
programação semanal fácil de compreender.

### Capacidade

A rotina informada costuma comportar até **4 alunos por horário**. Trate
isso como limite padrão configurável, não como uma suposição escondida
no código.

Ao tentar inserir um quinto aluno no mesmo horário, exibir aviso claro.
Não impedir a personal de ajustar o limite futuramente.

### Navegação mobile por horário

-   Ao abrir a agenda no celular, selecionar automaticamente o horário
    correspondente ao horário atual do dispositivo.
-   Se não houver um horário exatamente igual ao horário atual,
    selecionar o horário ativo que contenha o momento atual, se houver.
-   Se não houver atendimento em andamento, selecionar o próximo horário
    futuro do dia.
-   Se não houver próximo horário, apresentar um estado vazio útil,
    permitindo navegar para outros horários.
-   Permitir avançar e voltar entre horários por gesto horizontal
    (swipe).
-   Exibir setas discretas como pista visual de que há navegação
    lateral.
-   Não exigir que a personal volte sempre ao primeiro horário do dia.

Use o relógio local do dispositivo. Evite fixar "07:00" como horário
inicial.

## 5.6 Consulta de treino no mobile

Fluxo principal: 1. Abrir o aplicativo. 2. Ver o horário selecionado
automaticamente. 3. Ver os alunos daquele horário. 4. Tocar em um aluno.
5. Ver os blocos de treino previstos para aquele dia. 6. Tocar em um
bloco. 7. Expandir/contrair a seção de exercícios.

A apresentação inicial deve ser compacta: - Nome do aluno. - Nome dos
blocos de treino. - Indicadores de execução/frequência.

Os detalhes dos exercícios aparecem ao expandir o bloco: - Nome do
exercício. - Foto do aparelho, se cadastrada. - Séries. - Repetições. -
Carga. - Descanso. - Observações.

A navegação deve exigir poucos toques e funcionar bem com uma mão. Não
sobrecarregar a tela com dados que a personal já conhece.

## 5.7 Marcação de execução do treino

Permitir que a personal marque o treino/bloco como realizado.

A marcação deve: - Ter estado visual claro (pendente/concluído). -
Registrar data e hora. - Identificar o aluno e o bloco realizado. - Ser
persistida, não apenas alterar a aparência da tela. - Poder ser
consultada posteriormente.

Não confundir execução do treino com presença. Um aluno pode comparecer
e ainda não ter concluído o treino.

Se for necessário desfazer uma marcação, solicitar confirmação ou
oferecer ação de reversão clara, preservando consistência do histórico.

## 5.8 Frequência, faltas e remarcações

O sistema deve permitir registrar: - Presença. - Falta. - Remarcação,
quando aplicável.

A frequência é independente da conclusão do treino.

### Regra de falta e remarcação

Quando o aluno faltar: 1. Manter o atendimento original na
agenda/histórico. 2. Sinalizar a falta com um "X" vermelho ou outro
indicador visual inequívoco. 3. Permitir iniciar uma remarcação para
outro dia/horário. 4. Criar um segundo registro para o atendimento
remarcado. 5. Sinalizar claramente que esse novo horário é uma
**remarcação**, e não o horário regular daquele aluno. 6. Manter uma
referência entre o registro original e o novo registro.

Não apagar nem substituir o registro original. A agenda deve deixar
evidente: - O horário original em que o aluno faltou. - O novo horário
em que foi encaixado/remarcado.

### Capacidade na remarcação

Respeitar o limite padrão de quatro alunos por horário e avisar quando o
destino estiver cheio. Não realizar a remarcação silenciosamente em um
horário lotado.

O relatório de frequência deve permitir identificar faltas e
remarcações, sem métricas complexas.

## 5.9 Avaliação física e evolução

Criar uma área de avaliações individuais por aluno.

Métricas iniciais: - Peso. - Cintura. - Quadril. - Braços.

Cada avaliação deve ter: - Data. - Valores das medidas registradas. -
Observação opcional.

### Extensibilidade

A personal deverá poder adicionar novos parâmetros/medidas no futuro.
Modele as avaliações de forma extensível, evitando criar uma coluna
rígida para cada medida possível.

Uma abordagem possível é: - Cadastro de tipos de medidas (ex.: peso,
cintura, quadril, braço). - Registro de valores por avaliação e data. -
Unidade de medida associada ao parâmetro (kg, cm etc.).

Não inventar métricas nem calcular diagnósticos, IMC ou recomendações
automaticamente sem requisito explícito.

### Dashboard individual

Criar uma visão de evolução por aluno: - Histórico de avaliações. -
Comparação entre avaliações. - Gráficos simples de evolução por medida,
quando houver dados suficientes. - Indicação de data da avaliação. -
Variação entre o primeiro e o último registro.

Não apresentar uma conclusão automática como "bom" ou "ruim". A
interpretação é da profissional.

## 5.10 Histórico

Preservar pelo menos: - Execuções de treinos. - Alterações/versões de
blocos necessárias para manter o passado consistente. - Presenças,
faltas e remarcações. - Avaliações físicas.

A aplicação não deve apagar registros históricos ao editar cadastros ou
programações atuais. Se houver exclusão lógica/inativação, manter os
vínculos necessários para consultar o histórico.

------------------------------------------------------------------------

# 6. Modelo de domínio sugerido

Adapte os nomes e a estrutura à stack encontrada, mas mantenha as
responsabilidades separadas.

Entidades/conceitos sugeridos: - Student (aluno). - Exercise
(exercício). - ExerciseImage (imagem opcional do aparelho, se
necessário). - WorkoutBlock (bloco de treino). - WorkoutBlockExercise
(associação entre bloco e exercício, contendo séries, repetições, carga,
descanso, observações e ordem). - StudentSchedule (programação
recorrente do aluno por dia/horário). - ScheduleOccurrence ou
Appointment (ocorrência concreta de atendimento). - AttendanceRecord
(presença/falta). - RescheduleLink (relação entre atendimento original e
remarcado, ou campos equivalentes). - WorkoutExecution (execução de
bloco/treino, com snapshot dos dados relevantes). - MeasurementType
(tipo de medida extensível). - StudentAssessment (avaliação datada). -
AssessmentValue (valor de cada medida em uma avaliação).

Não é obrigatório usar exatamente esses nomes. O importante é separar: -
Cadastro de exercício. - Prescrição do exercício dentro de um bloco. -
Programação recorrente. - Ocorrência de atendimento. - Presença. -
Execução. - Avaliação física.

Evite concentrar todas as responsabilidades em uma única tabela ou
componente.

------------------------------------------------------------------------

# 7. Requisitos de UX, acessibilidade e responsividade

-   Layout responsivo real, não apenas desktop reduzido.
-   Mobile-first na experiência de consulta.
-   Desktop otimizado para formulários e organização.
-   Estados de carregamento, vazio, sucesso e erro.
-   Formulários com rótulos claros e validação próxima ao campo.
-   Confirmação para ações destrutivas ou que afetem vários alunos.
-   Feedback visível após salvar, editar, marcar presença ou concluir
    treino.
-   Navegação por teclado no desktop.
-   Contraste adequado entre texto e fundo.
-   Alvos de toque confortáveis no celular.
-   Não depender apenas de cor para comunicar falta, presença ou
    conclusão: usar texto/ícone além da cor.
-   Evitar modais desnecessários; preferir fluxos claros.
-   Não usar textos genéricos como "Lorem ipsum".
-   Usar português brasileiro em toda a interface, com acentuação
    correta.
-   Datas no formato brasileiro e horários em 24 horas.
-   Evitar excesso de animações. Transições devem ajudar a compreensão,
    não atrasar a operação.

------------------------------------------------------------------------

# 8. PWA

Preparar a aplicação para instalação como PWA: - Web app manifest com
nome, nome curto, cores e ícones. - Service worker com estratégia de
cache apropriada. - Tela/experiência de instalação quando suportada. -
Ícones adequados. - Layout que funcione em janela standalone. -
Tratamento claro quando estiver offline ou sem conexão.

> **Nota de 20/12/2026:** este trecho é do pedido original. O sistema agora roda na nuvem (Oracle, HTTPS pelo Caddy); não há rede local da academia (ADR-0001, 0013).

A aplicação deve funcionar em rede local quando hospedada em um
dispositivo/servidor acessível pelo celular. **Não presuma que
`localhost` no celular aponta para o computador**: documente como
acessar o host pela rede local.

Considere as exigências de HTTPS para instalação e recursos PWA em
navegadores. Para desenvolvimento local, documente as exceções e
limitações relevantes.

Se implementar modo offline, defina claramente quais operações podem ser
feitas offline e como serão sincronizadas. Não prometa sincronização que
não foi implementada.

------------------------------------------------------------------------

# 9. Dados de demonstração

Criar dados fictícios suficientes para demonstrar todos os fluxos: -
Alunos com frequências semanais diferentes. - Horários entre 05:00 e
20:00. - Pelo menos um horário com quatro alunos. - Pelo menos um
horário com menos alunos. - Exemplos de horários não cheios, como 07:30
ou 08:30. - Exercícios com e sem foto de aparelho. - Blocos de treino
com exercícios e parâmetros variados. - Aluno com falta. - Um caso de
remarcação mantendo o original e sinalizando o novo horário. - Histórico
de execuções. - Pelo menos duas avaliações físicas de um aluno para
demonstrar evolução.

Os dados devem ser coerentes entre si. Use nomes fictícios e sinalize
que são dados demonstrativos.

Se o usuário limpar os dados ou reiniciar a aplicação, explique como
restaurar a demonstração.

------------------------------------------------------------------------

# 10. Qualidade técnica e segurança

-   Separar componentes de interface, regras de negócio, persistência e
    tipos/modelos.
-   Evitar componentes monolíticos.
-   Centralizar regras como capacidade máxima, cálculo do horário atual
    e estados de frequência.
-   Validar dados tanto na interface quanto na camada de negócio.
-   Não armazenar segredos no frontend.
-   Não incluir chaves de API ou credenciais fictícias.
-   Não depender de serviços pagos ou integrações externas para o
    protótipo.
-   Tratar erros de persistência e upload.
-   Evitar dados de demonstração espalhados como constantes em várias
    telas.
-   Criar funções reutilizáveis para regras de agenda, frequência,
    remarcação e evolução.
-   Incluir testes para regras críticas, especialmente:
    -   Seleção do horário atual.
    -   Limite de alunos por horário.
    -   Remarcação preservando o atendimento original.
    -   Separação entre presença e execução.
    -   Edição/duplicação de blocos.
    -   Preservação do snapshot histórico.
    -   Cálculo de variação das medidas.

------------------------------------------------------------------------

# 11. Critérios de aceite

O protótipo só deve ser considerado funcional quando for possível:

1.  Iniciar a aplicação seguindo instruções documentadas.
2.  Visualizar o dashboard.
3.  Cadastrar, editar e consultar alunos.
4.  Cadastrar exercícios e anexar uma foto de aparelho.
5.  Criar um bloco de treino com vários exercícios.
6.  Definir séries, repetições, carga e descanso por exercício dentro do
    bloco.
7.  Duplicar um bloco ou escolher a atualização dos alunos que o
    utilizam.
8.  Associar blocos a alunos em diferentes dias e horários.
9.  Cadastrar horários personalizados, inclusive horários quebrados.
10. Visualizar a agenda organizada cronologicamente.
11. Abrir a experiência mobile e selecionar o horário atual de acordo
    com o relógio do dispositivo.
12. Navegar entre horários por setas e gesto lateral.
13. Consultar os alunos de um horário e expandir os blocos de treino.
14. Marcar um treino como realizado e persistir essa informação.
15. Registrar presença e falta independentemente da execução.
16. Remarcar um aluno mantendo o registro original e identificando o
    novo como remarcação.
17. Visualizar o histórico de frequência.
18. Registrar avaliações físicas com data.
19. Adicionar novos tipos de medidas.
20. Visualizar a evolução do aluno em uma apresentação simples.
21. Recarregar a aplicação sem perder os dados persistidos.
22. Instalar a aplicação como PWA em ambiente compatível, ou documentar
    claramente o que depende do ambiente de hospedagem.

------------------------------------------------------------------------

# 12. Estratégia de implementação

Implemente em etapas, mantendo a aplicação executável ao final de cada
etapa.

### Etapa 1 --- Fundação

-   Estrutura do projeto.
-   Design system.
-   Navegação.
-   Persistência.
-   Dados demonstrativos.

### Etapa 2 --- Gestão de conteúdo

-   Alunos.
-   Exercícios e fotos de aparelhos.
-   Blocos de treino e prescrições.

### Etapa 3 --- Agenda

-   Programação semanal.
-   Horários flexíveis.
-   Capacidade por horário.
-   Remarcações.

### Etapa 4 --- Experiência mobile

-   Seleção automática do horário atual.
-   Navegação por setas e swipe.
-   Consulta de alunos e treinos.
-   Marcação de execução e frequência.

### Etapa 5 --- Evolução

-   Avaliações físicas.
-   Tipos de medidas configuráveis.
-   Dashboard individual e gráficos simples.

### Etapa 6 --- PWA e qualidade

-   Manifest e service worker.
-   Responsividade e acessibilidade.
-   Testes.
-   Revisão visual e funcional.

------------------------------------------------------------------------

# 13. Entrega obrigatória

Ao concluir: 1. Apresente um resumo do que foi implementado. 2. Liste as
principais rotas/telas e o propósito de cada uma. 3. Explique a
estrutura de pastas e os arquivos centrais. 4. Informe como instalar
dependências, executar e testar o projeto. 5. Informe como acessar a
aplicação pelo celular na mesma rede. 6. Explique como instalar a PWA.
7. Liste limitações conhecidas e decisões provisórias que precisam ser
validadas com a Rosa Maria. 8. Informe os testes executados e seus
resultados reais. 9. Não declare uma funcionalidade como concluída se
ela estiver apenas desenhada ou simulada. 10. Faça uma revisão final do
fluxo completo, tanto no desktop quanto no mobile.

**Prioridade máxima:** entregar um protótipo realmente utilizável, com
identidade visual própria da Rosa Maria Health Club, fluxos coerentes e
regras de negócio consistentes. A aparência deve ser profissional, mas
funcionalidade, clareza e facilidade de uso vêm primeiro.

Comece pela inspeção do repositório e das skills disponíveis. Em
seguida, planeje e implemente.
