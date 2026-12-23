# ADR-0002: Sincronização offline por fila de operações e versão por registro (revisado para a nuvem)

**Status:** ACEITO (revisão de 19/12/2026; Allan decidiu confiar na tela de bloqueio do aparelho). A versão de 29/11/2026 sincronizava o
celular com o computador da academia pela rede local; ela está no histórico do Git. ·
**Requisitos:** RF-11, RF-12, RN-01, RN-02, RN-03, RNF-04, RNF-05, RNF-08, RNF-09, RNF-10 ·
**Relacionados:** ADR-0001, ADR-0008, ADR-0012 (login), ADR-0013 (subida para a Oracle)

## O que mudou em relação à versão antiga

| Antes (local) | Agora (nuvem) |
| --- | --- |
| Celular sincroniza com o computador da academia, na mesma rede Wi-Fi | Celular e computador falam com o **servidor na nuvem** pela internet |
| "Sem o computador" = fora da rede local | "Offline" = **sem internet** no celular (sinal ruim na academia, avião, queda) |
| Aparelho identificado por token do aparelho (ADR-0004) | Quem manda é a **sessão do usuário** (login e senha, ADR-0012). O aparelho só vira um rótulo no registro |
| Dados criptografados com o código de acesso (ADR-0004) | Esse código foi abandonado. Proteção dos dados no celular: ver seção 10 |
| Computador fala direto com a rede local | O computador também é um cliente do servidor na nuvem, mas **não usa fila**: grava direto quando tem internet |

O resto do desenho (fila, idempotência, conflito, lotes) continua o mesmo, porque ele não dependia da rede local.

## Contexto

O celular precisa funcionar **sem internet por tempo indeterminado** e mandar as marcações quando a conexão
voltar, sem perder nem gravar em dobro. O celular **só cria** quatro tipos de coisa (RN-02): presença/falta,
marcação de exercício, desfazer marcação de exercício e avaliação física nova. Cadastros, remarcação e
programação ficam só no computador (CA-11.5).

Pontos do código atual que pesam:
- Atendimentos regulares são criados "sob demanda" (`ensureDay`). Para o celular ter IDs estáveis, o servidor
  precisa criar os atendimentos da janela inteira antes de mandar a cópia.
- Mudar ou encerrar uma programação apaga atendimentos futuros "intocados" (`dropPristineFuture`). Uma
  pendência do celular pode chegar para um atendimento que já não existe.
- O app Android é uma casca que abre o sistema (PWA/WebView). O armazenamento offline usa o que o navegador
  do aparelho oferece (IndexedDB).

## Decisão

### 1. O que o celular guarda (IndexedDB via Dexie)

- **Cópia (snapshot):** atendimentos de `hoje − 30` até `hoje + 14` dias (RNF-09), com treinos, exercícios,
  parâmetros, presença, marcações e a **versão** de cada atendimento; lista de alunos ativos (nome) e tipos de
  medida. Sem avaliações antigas (CA-11.7).
- **Fila (outbox):** uma linha por operação, gravada **antes** de mostrar o ✓ (RNF-04). Pendência não vence
  (RN-03). Só sai da fila quando o servidor responde com resultado final para aquele ID.

### 2. Formato da operação (`format: 1`)

```json
{
  "op_uid": "uuid gerado no celular",
  "format": 1,
  "kind": "attendance.set | exercise_mark.set | exercise_mark.undo | assessment.create",
  "created_at": "hora do celular, ISO 8601",
  "base_version": 3,
  "payload": { "...": "depende do kind" }
}
```

- `op_uid`: `crypto.randomUUID()`. É a chave de idempotência (RNF-05).
- `base_version`: versão do atendimento que o celular via ao marcar (só em `attendance.set`).
- Registros criados no celular (marcação de exercício, avaliação) levam também o próprio UUID (`mark_uid`,
  `assessment_uid`).
- **Compatibilidade:** o servidor aceita todo `format` de 1 até o atual. Como o servidor agora é atualizado sem
  o celular junto, uma fila antiga guardada num app desatualizado **tem de continuar sendo aceita**.

### 3. Envio (push) e cópia (pull)

- **Ordem fixa:** primeiro envia a fila (`POST /api/sync/push`), depois baixa a cópia
  (`GET /api/sync/snapshot`). Assim a cópia nunca apaga uma marcação que ainda não subiu.
- **Lotes de até 100 operações**; cada lote é **uma transação** no SQLite (RNF-10).
- **Quando:** ao abrir o app, ao voltar para ele, quando a conexão volta (`online`) e a cada 30 s com o app
  aberto. Sem internet, nenhuma tentativa é feita (sem gastar bateria à toa). No iPhone não há envio com o app
  fechado: sobe na próxima abertura, sem ação da Rosa (CA-11.3).
- **Internet ruim conta como offline:** tempo limite curto por lote (ex.: 15 s). Se estourar, a operação
  continua na fila e tenta de novo, com espera crescente (5 s, 15 s, 60 s) para não travar o celular.
- **Celular online também usa a fila.** Um caminho só: marcar sempre grava na fila e dispara o envio na hora.
- Depois do envio, a tela do celular = cópia baixada + operações ainda na fila por cima.

### 4. Sessão e login (novo)

- As rotas `/api/sync/*` e `/api/conflicts/*` exigem login e o papel `personal` (ADR-0012; `ROUTE_ROLES`).
- **Sessão vencida não perde nada:** se o servidor responder 401, o celular **mantém a fila**, mostra "entre de
  novo para enviar" e retoma o envio depois do login. Nenhuma operação é descartada por causa de sessão.
- Troca de usuário no mesmo celular: antes do login do outro usuário, o aparelho **avisa que há pendência** e
  só apaga a cópia local depois que a fila for enviada (ou com confirmação explícita).
- Senha provisória (AUTH-307): a sincronização só roda depois da troca de senha.

### 5. Idempotência (nunca gravar em dobro)

Tabela `sync_ops` no servidor: cada `op_uid` recebido, com o resultado. Se o mesmo `op_uid` chega de novo
(a internet caiu antes da resposta, o que agora é comum), o servidor devolve o resultado guardado e não aplica
de novo. A gravação em `sync_ops` e a aplicação da operação estão na **mesma transação**.

### 6. Conflito de presença (RN-01, RF-12)

Cada atendimento ganha `version` (sobe a cada mudança de presença, venha de onde vier),
`attendance_changed_at` e `attendance_changed_by` (`computer` ou o rótulo do aparelho).

Ao receber `attendance.set`:

1. Se `base_version` = versão atual → aplica, versão sobe. Sem conflito.
2. Se a versão mudou **e** a última mudança foi do próprio aparelho → aplica (não é conflito consigo mesmo).
3. Senão é **conflito**:
   - **Exceção (RN-01):** no computador está `falta` **e já existe a remarcação** ligada a ela, e o celular
     manda `presente` → vale a falta, sempre.
   - **Regra geral:** vale a de `created_at`/`attendance_changed_at` mais recente (relógio de quem alterou).
     Empate: vale o computador.
   - Grava em `sync_conflicts` as duas versões (valor, onde, quando, hora de chegada) e quem venceu. Cria o
     aviso na central (RF-17). A Visão geral mostra a quantidade (CA-12.3).
4. **Conferir (CA-12.2):** a Rosa mantém a que valeu ou troca pela outra. "Trocar" passa pelas regras normais
   do serviço de presença; se a regra não deixa (ex.: falta com remarcação não pode virar presença, RN-E3), a
   tela explica e a opção fica indisponível.

A regra que decide o vencedor é uma função pura em `shared/domain/conflict-rule.js`.

### 7. Pendência que o servidor não consegue aplicar

Atendimento apagado (programação mudou), aluno inativado, exercício marcado com falta registrada no computador,
medida que não existe mais: a operação **não se perde e não trava a fila**. Vira um conflito do tipo `rejected`
em `sync_conflicts`, com o que o celular mandou e o motivo (código `SYNC-`), e aparece na central para a Rosa
decidir. O celular recebe resultado final e tira da fila.

### 8. Marcação de exercício e avaliação

- `exercise_mark.set` com um `mark_uid` novo. Se já existe marcação ativa para o mesmo exercício naquele
  atendimento, o resultado é `applied` sem criar outra (as duas dizem "feito").
- `exercise_mark.undo` grava `undone_at`; desfazer algo já desfeito é `applied` sem mudança.
- `assessment.create` cria a avaliação com `assessment_uid`. Depois do resultado final, o celular apaga a
  avaliação da fila e da memória (CA-11.7).

### 9. O que só o computador faz (CA-11.5)

Sem conexão, as telas de cadastro, remarcação e programação mostram "isso precisa do computador". A lista do
que o celular faz offline fica em `shared/domain/offline-capabilities.js`.

### 10. Dados no celular (substitui a criptografia do ADR-0004)

A cópia guarda nome de aluno, presença e treino, que são **dados pessoais** (LGPD). Regras:
- Nada além da janela de `hoje − 30` a `hoje + 14` e nenhum dado de saúde detalhado (anamnese, avaliações
  antigas, restrições) fica no celular.
- Ao **sair da conta** ou trocar de usuário, a cópia local é apagada (depois de a fila ter sido enviada).
- *Revisado em 20/12/2026 (decisão do Allan): a cópia local é baixada só ao abrir o app, e ao sair ou revogar o celular ela é apagada.*
- **Decisão do Allan (19/12/2026):** a proteção contra quem pega o celular é a **tela de bloqueio do próprio
  aparelho**. Os dados não são criptografados pelo app.

## Opções consideradas

| Opção | Por que não |
| --- | --- |
| RxDB / PouchDB | Ver ADR-0001 |
| Mandar o estado inteiro do celular e comparar | Mais dados na rede (agora paga-se por internet), conflito difícil de explicar, sem idempotência natural |
| Relógio lógico (vector clock) | Correto, mas difícil para júnior; uma usuária e dois aparelhos não justificam |
| Só "último que chega vence" | Viola RN-01 (precisa da hora de quem alterou e da exceção) |
| App só online | Contraria o requisito do Allan: o celular precisa funcionar sem internet |

## Consequências

**Boas:** protocolo pequeno, cada operação explicável numa frase, idempotência garantida pelo banco, testável
sem rede real (funções puras + servidor em memória). A parte difícil (fila e conflito) não mudou, então o que
já foi estudado vale. Funciona na Oracle sem Docker, porque é só Node e SQLite.

**Ruins / riscos:**
- Relógio errado no celular decide errado. Mitigação: todo conflito fica sinalizado com as duas versões
  (RF-12); o servidor guarda também a hora de chegada.
- Internet instável gera reenvios. Mitigação: idempotência por `op_uid` e espera crescente.
- `sync_ops` cresce para sempre. Volume esperado: dezenas por dia, poucos MB por ano. Se um dia pesar, um novo
  ADR define limpeza.
- A cópia inteira é baixada a cada sincronização (sem "só o que mudou"). Estimativa: menos de 500 KB para 45
  dias; aceitável também em 4G. Otimizar só se o teste de RNF-08 falhar.
- O celular guarda sozinho as marcações pendentes: se for perdido antes de sincronizar, elas se perdem.
  Mitigação: o app mostra "N marcações pendentes" bem visível.

## Decisões tomadas pelo Allan (19/12/2026)

1. Sem criptografia no app: vale a tela de bloqueio do aparelho.
2. A janela fica em `hoje − 30` a `hoje + 14` dias.

## O que muda no resto do projeto quando isto for implementado

- `docs/arquitetura/openapi.yaml`: as rotas `/sync/*` e `/conflicts*` estão no contrato e no app, sem `x-status` (conferido em 23/12/2026; o texto anterior estava errado). `/sync/*` é autenticado pelo token do celular (`x-roles: []`, como as rotas públicas de papel); `/conflicts*` é `personal`. `x-local-only` foi removido do contrato.
- ADR-0004 e ADR-0009 ficam como **superados** pelo ADR-0012 (login) e por esta revisão.
- ADR-0011 (nome do celular e aviso de 3 dias): reaproveita o conceito de "aviso de pendência" daqui.
- Cards #28 (sincronização) e #29 (conflitos) passam a seguir este ADR.
