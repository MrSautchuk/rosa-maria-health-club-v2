# ADR-0002: Sincronização offline por fila de operações e versão por registro

**Status:** Aceito · **Data:** 29/11/2026 · **Requisitos:** RF-11, RF-12, RN-01, RN-02, RN-03,
RNF-04, RNF-05, RNF-08, RNF-09, RNF-10 · **Relacionados:** ADR-0001, ADR-0004, ADR-0008

## Contexto

O celular precisa funcionar sem o computador por tempo indeterminado e mandar as marcações quando os
dois se reencontram, sem perder nem gravar em dobro. O celular **só cria** quatro tipos de coisa
(RN-02): presença/falta, marcação de exercício, desfazer marcação de exercício e avaliação física nova.
Cadastros, remarcação e programação são só do computador (CA-11.5).

Ponto do código atual que pesa no desenho:
- Atendimentos regulares são criados "sob demanda" (`ensureDay`). Para o celular ter IDs estáveis,
  o servidor precisa criar os atendimentos da janela inteira antes de mandar a cópia.
- Mudar ou encerrar uma programação apaga atendimentos futuros "intocados" (`dropPristineFuture`).
  Uma pendência do celular pode chegar para um atendimento que já não existe.

## Decisão

### 1. O que o celular guarda (IndexedDB via Dexie, tudo criptografado — ADR-0004)

- **Cópia (snapshot):** atendimentos de `hoje − 30` até `hoje + 14` dias (RNF-09), com treinos,
  exercícios, parâmetros, presença, marcações e a **versão** de cada atendimento; lista de alunos
  ativos (nome) e tipos de medida (para lançar avaliação). Sem avaliações antigas (CA-11.7).
- **Fila (outbox):** uma linha por operação, gravada **antes** de mostrar o ✓ (RNF-04). Pendência
  não vence (RN-03). Só sai da fila quando o computador responde com resultado final para aquele ID.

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
- Registros criados no celular (marcação de exercício, avaliação) levam também o próprio UUID
  (`mark_uid`, `assessment_uid`).
- **Compatibilidade:** o servidor aceita todo `format` de 1 até o atual. Mudança de formato = novo
  número, e a versão nova do servidor continua aceitando os anteriores (o celular pode ter fila
  antiga guardada; ADR-0006).

### 3. Envio (push) e cópia (pull)

- **Ordem fixa:** primeiro envia a fila (`POST /api/sync/push`), depois baixa a cópia
  (`GET /api/sync/snapshot`). Assim a cópia nunca apaga uma marcação que ainda não subiu.
- **Lotes de até 100 operações**; cada lote é **uma transação** no SQLite (RNF-10). 500 pendências =
  5 lotes (RNF-08).
- **Quando:** ao abrir o app, ao voltar para ele, ao reconectar e a cada 30 s com o app aberto. No
  iPhone não há envio com o app fechado: sobe na próxima abertura, sem ação da Rosa (CA-11.3).
- **Celular online também usa a fila.** Um caminho só: marcar sempre grava na fila e dispara o envio
  na hora. O computador continua usando as rotas diretas.
- Depois do envio, a tela do celular = cópia baixada + operações ainda na fila por cima.

### 4. Idempotência (nunca gravar em dobro)

Tabela `sync_ops` no servidor: cada `op_uid` recebido, com o resultado. Se o mesmo `op_uid` chega de
novo (Wi-Fi caiu antes da resposta), o servidor devolve o resultado guardado e não aplica de novo. A
gravação em `sync_ops` e a aplicação da operação estão na **mesma transação**.

### 5. Conflito de presença (RN-01, RF-12)

Cada atendimento ganha `version` (sobe a cada mudança de presença, venha de onde vier),
`attendance_changed_at` e `attendance_changed_by` (`computer` ou o ID do aparelho).

Ao receber `attendance.set`:

1. Se `base_version` = versão atual → aplica, versão sobe. Sem conflito.
2. Se a versão mudou **e** a última mudança foi do próprio aparelho → aplica (não é conflito consigo
   mesmo).
3. Senão é **conflito**:
   - **Exceção (RN-01):** no computador está `falta` **e já existe a remarcação** ligada a ela, e o
     celular manda `presente` → vale a falta, sempre.
   - **Regra geral:** vale a de `created_at`/`attendance_changed_at` mais recente (relógio de quem
     alterou). Empate: vale o computador.
   - Grava em `sync_conflicts` as duas versões (valor, onde, quando; também a hora de chegada) e quem
     venceu. Cria o aviso na central (RF-17). A Visão geral mostra a quantidade (CA-12.3).
4. **Conferir (CA-12.2):** a Rosa mantém a que valeu ou troca pela outra. "Trocar" passa pelas regras
   normais do serviço de presença; se a regra não deixa (ex.: falta com remarcação não pode virar
   presença, RN-E3), a tela explica e a opção fica indisponível.

A regra que decide o vencedor é uma função pura em `shared/domain/conflict-rule.js`.

### 6. Pendência que o computador não consegue aplicar

Atendimento apagado (programação mudou), aluno inativado, exercício marcado com falta registrada no
computador, medida que não existe mais: a operação **não se perde e não trava a fila**. Vira um
conflito do tipo `rejected` em `sync_conflicts`, com o que o celular mandou e o motivo (código
`SYNC-`), e aparece na central para a Rosa decidir. O celular recebe resultado final e tira da fila.

### 7. Marcação de exercício e avaliação

- `exercise_mark.set` com um `mark_uid` novo. Se já existe marcação ativa para o mesmo exercício
  naquele atendimento, o resultado é `applied` sem criar outra (as duas dizem "feito").
- `exercise_mark.undo` grava `undone_at`; desfazer algo já desfeito é `applied` sem mudança.
- `assessment.create` cria a avaliação com `assessment_uid`. Depois do resultado final, o celular
  apaga a avaliação da fila e da memória (CA-11.7).

### 8. O que só o computador faz (CA-11.5)

Sem conexão, as telas de cadastro, remarcação e programação mostram "isso precisa do computador". A
lista do que o celular faz offline fica em `shared/domain/offline-capabilities.js`.

## Opções consideradas

| Opção | Por que não |
| --- | --- |
| RxDB / PouchDB | Ver ADR-0001 |
| Mandar o estado inteiro do celular e comparar | Mais dados na rede, conflito difícil de explicar, sem idempotência natural |
| Relógio lógico (vector clock) | Correto, mas difícil para júnior; uma usuária e dois aparelhos não justificam |
| Só "último que chega vence" | Viola RN-01 (precisa da hora de quem alterou e da exceção) |

## Consequências

**Boas:** protocolo pequeno, cada operação explicável numa frase, idempotência garantida pelo banco,
testável sem rede real (funções puras + servidor em memória).

**Ruins / riscos:**
- Relógio errado no celular decide errado. Mitigação: todo conflito fica sinalizado com as duas
  versões (RF-12); o servidor guarda também a hora de chegada.
- `sync_ops` cresce para sempre. Volume esperado: dezenas por dia, poucos MB por ano. Se um dia pesar,
  um novo ADR define limpeza.
- A cópia inteira é baixada a cada sincronização (sem "só o que mudou"). Estimativa: menos de 500 KB
  para 45 dias; aceitável na rede local. Otimizar só se o teste de RNF-08 falhar.
