# Fluxos de usuário — rodada "robustez" (29/11/2026)

> **Nota de 20/12/2026:** o sistema agora roda na nuvem (Oracle, HTTPS pelo Caddy). Não vale mais "rede local", "computador ligado", nome fixo nem pendrive. Ver ADR-0001, 0002, 0013.

Etapa 3 · base: `DESIGN.md` (identidade existente, preto e dourado), `docs/spec/` (RF-11 a RF-19,
RN-01 a RN-12) e `docs/arquitetura/openapi.yaml`. Cada passo aponta o requisito de origem.
Telas: `wireframes/telas-rodada-2.md` (W01…W17). Textos: `textos-da-interface.md` (T-xx).

> **Revisado em 20/12/2026 pelo ADR-0009:** F3 foi reescrito para o app Android (prompt do sistema). A versão anterior fica no fim da seção F3, marcada como histórico.

Princípios aplicados já no fluxo:

- **Hick:** uma decisão por tela; no máximo 2 botões com peso (principal + secundário).
- **Tesler:** o sistema faz o trabalho — gera as senhas provisórias, envia as pendências sozinho, sugere os 3
  melhores horários, recalcula o "treino realizado", tenta o backup de novo, reconecta ao sistema na nuvem.
- **Celular sem rede não é erro** (`padroes.md` §1): a marcação aparece na hora com "aguardando envio".

---

## ~~F1 — Primeira configuração (computador) · RF-13 CA-13.1, CA-14.6~~

*Superado em 21/12/2026 (ADR-0012 e ADR-0014): não há mais código de acesso nem código de recuperação. Desenho abaixo é histórico; a primeira configuração passa pelo usuário e senha provisória (AUTH-307) e o backup vai para o Cloudflare R2.*

```mermaid
flowchart TD
  A[Abre o sistema pela 1ª vez<br/>GET /auth/status configured=false] --> B{W01 Como começar?}
  B -->|Começar do zero| C[POST /auth/setup<br/>sistema gera os 2 códigos]
  B -->|Restaurar de um backup| R[F5 Restaurar]
  C --> D[W02 Seus códigos — mostrados uma única vez]
  D --> E{Marcou 'Anotei os dois códigos'?}
  E -->|não| D
  E -->|sim| F[Continuar → Visão geral<br/>sessão já aberta]
  F --> G[Aviso na Visão geral: configurar backup<br/>RF-14 CA-14.1]
```

- Os códigos **não** são digitados nem escolhidos pela Rosa (RN-05): Tesler.
- "Continuar" só habilita depois da caixa "Anotei os dois códigos e vou entregar o de recuperação ao
  Allan" (prevenção de erro, N5). Sair da tela sem marcar pede confirmação (T-02.6).
- Cada código tem botão "Copiar" ("Copiado ✓" por 2 s; leitor ouve "Código copiado") (Allan,
  29/11/2026). Copiar não substitui a caixa: o Continuar segue preso a ela. Sem imprimir.

## ~~F2 — Desbloqueio no computador · RF-13 CA-13.2, CA-13.4, RN-04, RN-11~~

*Superado em 21/12/2026 (ADR-0012): o desbloqueio por código de acesso foi abandonado; no computador vale o login e senha (30 dias desde o login). Desenho abaixo é histórico.*

```mermaid
flowchart TD
  A[15 min sem uso<br/>aviso 60 s antes: W16] -->|Continuar usando| Z[Segue a sessão]
  A -->|não respondeu| B[W03 Tela travada]
  B --> C[Digita RM- + 6 números<br/>POST /auth/unlock]
  C -->|certo| D[Volta exatamente à tela e ao rascunho de antes]
  C -->|errado, erros 1 a 5| E[Erro junto ao campo<br/>'Código não confere. Restam X tentativas antes da espera']
  E --> C
  C -->|6º erro em diante, 429| F[W03b Espera crescente<br/>30 s, 1 min, 2 min… até 15 min]
  F -->|contagem chega a 0| C
  B -->|Esqueci o código| G[F4 Redefinir com o código de recuperação]
```

- A espera é calculada pelo sistema (`retry_after_seconds`); a Rosa só vê "Tente de novo em 0:30"
  e o campo fica desabilitado com o motivo ao lado (S5).
- Depois de abrir, nada se perde: o rascunho do formulário que estava aberto volta preenchido.

## F3 — Desbloqueio no celular (app Android) · ADR-0009, CA-13.2, CA-13.7, RN-11 (revisado em 20/12/2026)

```mermaid
flowchart TD
  A[Abrir o app do zero<br/>ou voltar depois de mais de 5 min fora] --> B{Celular tem bloqueio de tela?}
  V[Voltar antes de 5 min fora] --> OK
  B -->|não| N[Abre sem trava<br/>aviso fixo de celular sem bloqueio]
  N --> OK
  B -->|sim| C[Prompt do Android<br/>digital ou rosto, com PIN ou padrão junto]
  C -->|reconheceu| S{Sessão do servidor ainda vale?}
  C -->|falhou ou cancelou| D[PIN ou padrão do celular]
  D -->|certo| S
  S -->|sim| OK[Atendimento com o horário atual]
  S -->|venceu| L[Tela de login ADR-0012<br/>ainda sem desenho]
```

- Android 11 ou mais: digital ou rosto, com PIN ou padrão junto. Android 9 e 10: digital com o botão "Usar o bloqueio do celular". Android 7 e 8: só PIN ou padrão. A tela é a do Android, não nossa.
- Sem trava imediata: ir para segundo plano ou bloquear a tela não trava sozinho; só conta o tempo fora do app (mais de 5 min).
- Sem "Usar o código" nem "Esqueci o código" no celular: o desbloqueio é o do aparelho.
- **RNF-07:** a tela travada é leve e não carrega dados; os dados do dia só são abertos depois do desbloqueio (`pacote-front.md` §6).

## F3 anterior (substituído pelo ADR-0009 em 20/12/2026; não usar)

> *HISTÓRICO: o diagrama abaixo (código de acesso, endereço por IP, W05c, W16 no celular) não deve ser seguido.*


```mermaid
flowchart TD
  BG[App em segundo plano, tela do aparelho bloqueada<br/>ou app fechado — CA-13.2] -->|trava na hora, sem aviso| A
  IDLE[4 min 30 s sem toque] --> W16[W16 'Vai travar por segurança' · 0:30]
  W16 -->|Continuar usando / toque| SEG[Segue onde estava]
  W16 -->|não respondeu| A
  A[Tela travada ao abrir ou voltar<br/>sem carregar agenda — RNF-07] --> B{Digital cadastrada?}
  B -->|sim| C[W05 Abre o leitor de digital sozinho]
  C -->|reconheceu| OK[Atendimento — horário atual]
  C -->|falhou / cancelou| D[W04 Código de acesso]
  B -->|não, ou endereço por IP| D
  D -->|certo| OK
  D -->|errado| E[Mesma regra de espera do F2<br/>contagem guardada no celular, sem computador]
  OK --> F{1ª vez neste celular e<br/>aparelho tem digital?}
  F -->|sim| G[W05b 'Quer abrir com a digital?'<br/>Usar a digital / Agora não]
  F -->|não| H[Fim]
  OK -.sincronizou e o código mudou no computador.-> I[~~W05c 'O código de acesso mudou'~~ superado em 20/12/2026 (ADR-0012)]
```

- O leitor de digital abre sozinho (Tesler); "Usar o código" fica sempre visível como saída (N3,
  e WCAG 3.3.8: alternativa que não depende de memória).
- ~~Endereço por IP (ADR-0003, último recurso): o botão de digital não aparece e uma linha explica
  "Neste endereço o celular só abre com o código".~~ *Superado em 20/12/2026: ADR-0003 descartado (nuvem, sem IP local). O endereço é sempre o HTTPS do sistema, então a digital (WebAuthn) funciona sem essa exceção.*
- ~~"Esqueci o código" no celular explica que a troca é feita no computador (CA-13.5).~~ *Superado (ADR-0012).*
- **Ajuste da aprovação 3 (Allan, 29/11/2026):** o aviso "Continuar usando" (W16, 30 s) só existe
  antes do bloqueio por falta de uso. No dia a dia a Rosa bloqueia a tela do celular entre um aluno e
  outro: ao voltar, o leitor de digital já está aberto (um toque) e ela cai na mesma tela.
- **RNF-07 (3 s do ícone ao atendimento, contando o desbloqueio):** a tela travada é leve e não
  carrega dados; os dados do dia só são abertos depois da digital/código (`pacote-front.md` §6). *Revisado em 20/12/2026: o código foi superado por login e senha (ADR-0012); o desbloqueio com senha e o aviso no celular estão a decidir.*

## ~~F4 — Redefinir o código com o código de recuperação (computador) · CA-13.5, CA-13.6, CA-13.8~~

*Superado em 21/12/2026 (ADR-0012): sem código de recuperação; a recuperação de senha passa pelo painel do superuser (`docs/spec/painel-administrativo.md`). Desenho abaixo é histórico.*

```mermaid
flowchart TD
  A[W03 Esqueci o código] --> B[W06 Digite o código de recuperação<br/>POST /auth/recover]
  B -->|confere| C[W02 variante: novo código de acesso<br/>mostrado uma única vez]
  B -->|não confere| D[Erro + mesma espera crescente<br/>contador próprio]
  D --> B
  C --> E[Marcou 'Anotei o código novo'] --> F[Visão geral]
  F -.-> G[Celular continua abrindo com o antigo<br/>até sincronizar → F3 W05c]
  S[Configurações › Acesso › Trocar código] --> S1[Diálogo: código atual<br/>POST /auth/access-code/rotate] --> C
```

## F5 — Restaurar um backup num computador novo · CA-14.6

```mermaid
flowchart TD
  A[W01 Restaurar de um backup] --> B[W14 Passo 1: escolher o arquivo .rmbackup]
  B --> C[Passo 2: chave de decriptografia do backup, só com o Allan, ADR-0014]
  C --> D[Restaurando… barra de passos]
  D -->|deu certo| E[Fim: 'Dados de 26/11 às 05:00 restaurados.<br/>As fotos dos exercícios ficam em branco.']
  D -->|falhou| F[Erro com o que fazer + Cód. de erro BKP-2xx<br/>nada foi alterado]
  E --> G[Tela de login → usuário e senha]
```

## F6 — Marcar sem o computador e sincronizar · RF-11 CA-11.2, CA-11.3, CA-11.6, RF-17 CA-17.1

```mermaid
flowchart TD
  A[Celular sem o computador<br/>indicador W07: 'Sem o computador · última vez 07:58'] --> B[Marca presença / falta / exercício]
  B --> C[Aparece na hora + 'aguardando envio'<br/>contador no sino: 3]
  C --> D{Servidor na nuvem respondeu?}
  D -->|não| E[Fica guardado sem prazo<br/>RN-03]
  E --> D
  D -->|sim| F[Envia sozinho POST /sync/push]
  F --> G[Indicador: 'Conectado ao computador · agora'<br/>'aguardando envio' some]
  F -->|houve conflito| H[F7 — aviso no computador]
  A -->|2 min sem alcançar o sistema| N[W15 Faixa NET-: passo exato para reconectar]
  A -->|tenta cadastro / remarcação / programação| X[Mensagem: 'Isso só dá para fazer no computador'<br/>CA-11.5 — DECISÃO PENDENTE DO ALLAN sobre quais ações]
  E -->|72 h sem envio que deu certo| S3[Celular: 'Este celular não sincroniza há 3 dias'<br/>Central do sistema: texto de T-07.11, 'O celular {nome} não sincroniza há 3 dias' — CA-17.4]
  S3 -->|próximo envio| G
```

- Os dois avisos de 3 dias somem sozinhos no próximo envio (não têm "dispensar"); no computador o
  botão "Ver celulares" leva a Configurações › Celular (W13).

## F7 — Conflito com as duas versões (computador) · RF-12, RN-01

```mermaid
flowchart TD
  A[Sincronização encontra a mesma marcação<br/>mudada nos dois lugares] --> B[Vale a mais recente; registro sinalizado]
  B --> C[Visão geral: '2 marcações para conferir' CA-12.3<br/>Central: aviso que exige ação]
  C --> D[W10 Conflito: as duas versões lado a lado<br/>valor · onde · quando]
  D -->|Manter como está| E[POST /conflicts/id/resolve kept]
  D -->|Trocar pela outra versão<br/>can_swap=true| F[POST resolve swapped]
  D -.can_swap=false.-> G[Botão desabilitado + motivo<br/>ex.: falta já remarcada, RN-01 exceção]
  E --> H[Aviso some · 'Conferido' + próximo conflito, se houver]
  F --> H
```

## F8 — Falta → "Aluno faltou, remarcar?" · RF-18, RN-09, RN-E1, RN-E3

```mermaid
flowchart TD
  A[Falta registrada no computador<br/>ou vinda do celular] --> B[Central: 'Ana Souza faltou, remarcar?']
  B --> C[W11 Remarcar: 3 melhores horários no topo<br/>GET /appointments/id/reschedule-suggestions]
  C -->|toca 'Remarcar para este'| D[POST /appointments/id/reschedule]
  C -->|outro horário na agenda de 7 dias| E{Horário lotado?}
  E -->|com vaga| D
  E -->|lotado| F[Confirmação RN-E1: 'Já tem 4 alunos. Remarcar mesmo assim?']
  F -->|sim| D
  D --> G[Fim: 'Remarcação criada: seg 30/11 às 07:30'<br/>aviso some]
  C -->|Não vai remarcar| H[Confirma → aviso dispensado<br/>falta continua no histórico + Desfazer 5 s]
```

## F9 — Exercício por exercício no atendimento (celular) · RF-19, RN-12, RN-E5

```mermaid
flowchart TD
  A[Atendimento › aluno W08] --> B[Abre o treino: lista de exercícios com caixa]
  B --> C[Toca na linha do exercício]
  C --> D[Riscado + esmaecido, leitor diz 'feito'<br/>selo '1/5 exercícios']
  D -->|toca de novo| E[Volta ao normal; selo '0/5']
  D --> F{Todos marcados?}
  F -->|não| C
  F -->|sim| G[Selo 'Treino realizado' + aviso curto<br/>RN-12]
  G -.desmarca um.-> H[Volta para '4/5 exercícios' · em andamento]
```

- Não existe mais o botão "Marcar treino como realizado" (CA-19.1).
- Falta registrada trava as caixas com o motivo à vista (mesma regra de antes).

## F10 — Lançar avaliação pelo celular · CA-11.7, RN-02

```mermaid
flowchart TD
  A[Ficha do aluno no atendimento W08] --> B[Lançar avaliação W09]
  B --> C[Data = hoje; medidas da lista<br/>teclado numérico]
  C --> D[Salvar avaliação]
  D -->|sem o computador| E[Guardada · aguardando envio]
  D -->|conectado| F[Enviada ao computador]
  E --> G[Sincronizou → sai do celular]
```

- O celular não mostra avaliações anteriores nem evolução; a tela diz onde ver (N6).

## F11 — Backup: configurar, testar e alerta · RF-14, RN-07, RN-08 (e-mail substituído pelo R2 em 21/12/2026, ADR-0014)

```mermaid
flowchart TD
  A[Configurações › Backup W12] --> B[Horário 05:00 sugerido + destino Cloudflare R2, ADR-0014]
  B --> C[Salvar]
  C --> D[Enviar backup de teste<br/>POST /backup/run]
  D -->|deu certo| E['Backup de teste enviado às 10:42'<br/>último backup atualizado]
  D -->|falhou| F[Mensagem + Cód. de erro BKP-xxx<br/>alerta só no painel admin, decisão (f)]
  G[Backup do dia falhou] --> F
  F --> H[Painel admin · Saúde do sistema: 'Alerta, estamos enfrentando problemas ao realizar o backup<br/>Cód. de erro BKP-101' · Ver detalhes]
  H --> A
  F -.próximo backup que der certo.-> I[Alerta some sozinho RN-08]
  A --> T[Chave de decriptografia: fica só com o Allan, fora do servidor, ADR-0014]
```

- ~~**Ajuste da aprovação 3 (Allan, 29/11/2026):** a senha do e-mail de backup é só do Allan. O "Trocar"
  continua na tela, mas pede o código de recuperação antes (que fica com o Allan). Erros seguem a
  mesma espera crescente do código de recuperação (W06).~~ *(substituído em 21/12/2026: backup por e-mail saiu, ADR-0014; não há mais senha do e-mail nem código de recuperação.)*

## F12 — Avisos de ambiente · RF-16, RF-15 CA-15.4/15.5, RNF-06

```mermaid
flowchart TD
  A[Disco abaixo de 1 GB] --> B[Só no painel admin, Saúde do sistema, decisão (f)<br/>DISK-xxx · 'Avise o Allan']
  %% Em 20/12/2026: atualização por pendrive (ADR-0006) descartada; o fluxo de atualização na nuvem está em aberto
  C[Atualização (a definir na nuvem) — DECISÃO PENDENTE DO ALLAN] --> D{Deu certo?}
  D -->|sim| E[W17 'Atualização concluída · versão 1.4.0']
  D -->|não| F[W17 'Voltamos para a versão 1.3.0. Seus dados estão como antes' · UPD-xxx]
  G[Celular percebe versão nova] --> H[Aviso discreto: 'App atualizado para a versão 1.4.0']
  I[Celular sem alcançar o sistema 2 min] --> J[W15 passo a passo · NET-xxx]
  %% Removido em 20/12/2026 (nuvem): "Nome na rede falhou" não existe mais (ADR-0003 descartado)
```

## F13 — Celulares conectados: nome e 3 dias sem enviar · CA-17.4, CA-17.5, RF-13

```mermaid
flowchart TD
  A[Celular conecta pela 1ª vez<br/>POST /devices] --> B[Nome automático pelo modelo<br/>'Android' ou 'iPhone']
  B --> C[Configurações › Celular W13<br/>lista com nome e última conexão]
  C -->|Renomear| D[Diálogo 'Nome do celular'<br/>campo já preenchido]
  D -->|Salvar nome| E['Nome do celular salvo.'<br/>vale nos avisos e conflitos]
  D -->|vazio / repetido| D
  C -->|Desconectar este celular| F[Confirmação T-12.14 → revoga]
  G[Aviso 'O celular X não sincroniza há 3 dias'<br/>na central] -->|Ver celulares| C
```

- Tesler: o sistema dá o nome sozinho; renomear é opcional e fica só no computador.
- O nome aparece em "Feita no celular ({nome})" no conflito (W10) e no aviso de 3 dias (W07c).

---

## Painel administrativo (só superuser) · F14 a F19 · card #72

Base: `docs/spec/painel-administrativo.md` (itens 1 a 4 e "Regras de segurança"), contrato em
`docs/arquitetura/openapi.yaml` (tag Painel, `/admin/*`). Telas: `pacote-front.md` §3, W18 a W22. Textos:
`textos-da-interface.md` T-18 a T-22. Não há tela de pessoa nem de aluno aqui: o painel só cuida de acesso,
registros e saúde do sistema.

## F14 — Criar usuário e entregar a senha provisória · spec item 3 (Criar) · `createAdminUser`

```mermaid
flowchart TD
  A["W18 Usuários · Novo usuário"] --> B["W18b Nome, usuário, papel e contato"]
  B -->|campo inválido: erro junto ao campo T-19.5| B
  B -->|Criar usuário · POST /admin/users| C["W18c Senha provisória: aparece uma única vez"]
  C --> D{"Copiou ou anotou?"}
  D -->|tentou fechar sem marcar| E["T-19.7 Já copiou a senha?"]
  E -->|Voltar e copiar| C
  E -->|Já copiei| F["W18 lista · pessoa com 'Troca de senha pendente'"]
  D -->|marcou a caixa e fechou| F
```

- Sem a senha, o Allan não tem como recuperá-la: por isso o `Fechar` só libera depois da caixa (mesmo
  padrão de W02, Tesler e pico-fim do aviso).
- A pessoa troca a senha no primeiro acesso (AUTH-307, já existe na tela de troca).

## F15 — Desbloquear ou redefinir senha · spec item 3 (Alterar) · `unlock`, `reset-password`

```mermaid
flowchart TD
  A["W18 pessoa com estado 'Bloqueado'"] --> B["Desbloquear · POST /admin/users/id/unlock"]
  B --> C["T-19.9 'pode entrar de novo' · lista atualizada"]
  A2["W18 · Mais ações"] --> D["T-19.8 Redefinir a senha de nome? confirmação"]
  D -->|Voltar| A2
  D -->|Redefinir senha · POST reset-password| E["W18c senha provisória nova, uma vez"]
  E --> F["Fechar só depois de marcar a caixa"]
```

- Redefinir derruba as sessões da pessoa: a confirmação diz isso antes de agir (N5, S5).
- Desbloquear não pede confirmação: é reversível e não expõe senha. Falha: T-19.9 com `ERRO-500`. *[DECISÃO PENDENTE DO ALLAN: ERRO-500 não está no catálogo RN-06; ver docs/handoff/pendencias-de-decisao.md.]*

## F16 — Editar, desativar ou excluir · spec item 3 (Alterar e Excluir) · `updateAdminUser`, `deleteAdminUser`

```mermaid
flowchart TD
  A["W18 · Mais ações"] --> B{"A pessoa é você ou o último administrador?"}
  B -->|sim| C["Excluir e papel desabilitados · motivo visível T-19.11"]
  B -->|não| D["T-19.17 Excluir nome? digitar o usuário para confirmar (decisão de 22/12/2026; T-19.12 superado)"]
  D -->|Voltar| A
  D -->|Excluir · DELETE /admin/users/id| E{"Tinha histórico no sistema?"}
  E -->|não| F["T-19.12 'foi excluída'"]
  E -->|sim| G["T-19.12 'tinha histórico, foi desativada'"]
  H["W18 · Editar"] --> I["Desligar 'Pessoa ativa' · T-19.10 sai de todos os aparelhos"]
```

- Não há "desfazer" na API para exclusão: por isso a confirmação descreve a consequência antes (S6 não
  se aplica; a prevenção é a confirmação).

## F17 — Investigar o erro que a pessoa viu na tela · spec item 1 · `listAdminErrors`

```mermaid
flowchart TD
  A["Pessoa mostra o código na tela, ex. AUTH-306"] --> B["W20 Erros · campo Código"]
  B -->|filtra por código, pessoa ou período| C["Lista do mais recente para o mais antigo"]
  C -->|escolhe um caso| D["Ver detalhes: data, pessoa, papel, tela, mensagem"]
  D --> E["Copiar número do pedido"]
  C -->|nenhum resultado| F["T-21.3 Nenhum erro neste período"]
  F --> B
```

- O código que a pessoa vê é o mesmo que o Allan procura (spec item 1). Não há tela de detalhe no servidor:
  o detalhe abre dentro da lista, com os dados que a própria lista já traz.

## F18 — Conferir a saúde do sistema · spec item 2 · `getAdminHealth`

```mermaid
flowchart TD
  A["Administração abre em W21 Saúde do sistema"] --> B{"Estado do sistema"}
  B -->|backup falhou| C["Faixa de alerta com código BKP-xxx · T-22.5"]
  C --> D["Ver erros: W20 com o código exato da falha (ex.: BKP-101) já no filtro"]
  B -->|backup ou sincronização ainda não ligados| E["T-22.4 e T-22.6 'Ainda não ligado' · sem alarme"]
  B -->|sem alerta| F["Versão, espaço livre, tamanho do banco"]
  F --> G["Atualizar · T-22.7"]
```

## F19 — Entrar no painel e quem não é administrador · spec "Regras de segurança"

```mermaid
flowchart TD
  A["Endereço /admin"] --> B{"Está entrado?"}
  B -->|não| C["Tela de entrada do sistema"]
  C --> B
  B -->|sim, papel superuser| D["W21 Saúde do sistema, entrada do painel"]
  B -->|sim, outro papel| E["Página não encontrada, a mesma das outras rotas"]
  D -->|sessão do painel venceu| F["T-18.3 Sua sessão venceu · Entrar de novo"]
  F --> C
  D -->|ação recusada pelo servidor| G["T-18.4 Seu acesso não permite esta ação · AUTH-306"]
```

- Quem não é administrador não vê o item de menu (W22) e não recebe a palavra "administração" em lugar
  nenhum: a Rosa e a nutricionista não sabem que o painel existe (spec, "Quem usa").
