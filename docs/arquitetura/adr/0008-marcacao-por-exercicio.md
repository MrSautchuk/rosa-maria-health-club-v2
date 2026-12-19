# ADR-0008: Marcação por exercício em tabela própria; "treino realizado" passa a ser calculado

**Status:** Aceito · **Data:** 29/11/2026 · **Requisitos:** RF-19 (CA-19.1 a 19.6), RN-12, RN-E2,
RN-E5, RN-E6 · **Card:** #30 · **Substitui:** a marcação de treino inteiro de RF-07

## Contexto

Hoje a tabela `executions` grava o **treino inteiro** feito, com a fotografia da prescrição. RF-19 pede
uma caixa por exercício. Detalhe do código atual: ao editar um treino, `block_items` é apagado e
regravado, então o **ID do item muda**. Uma marcação não pode depender desse ID.

## Decisão

- Tabela nova `exercise_marks`: uma linha por exercício marcado, com `uid` (UUID, criado no celular ou
  no computador), atendimento, aluno, treino (`block_id`), **posição do exercício no treino** e
  `exercise_id`, hora da marcação, origem e a **fotografia daquele exercício** (nome do treino, nome do
  exercício, séries, repetições, carga, descanso, observações) (CA-19.3, RN-E5).
- Identidade do exercício dentro do atendimento = `(appointment_id, block_id, position)`. No máximo uma
  marcação ativa por identidade (índice único parcial).
- Desmarcar não apaga: grava `undone_at` (RN-E5, RN-E6).
- **Treino realizado é calculado**, não gravado: todos os exercícios previstos do treino com marcação
  ativa naquele atendimento (RN-12). Função pura em `shared/domain/training-progress.js`, usada no
  servidor, nas telas e no celular offline (selo "1/2 exercícios", CA-19.4).
- A fotografia vem de quem marcou: o celular manda a prescrição que estava na tela; o computador usa a
  prescrição atual. O servidor só valida o formato.
- Se o treino foi editado depois que o celular baixou a cópia, a posição pode apontar para outro
  exercício. O servidor confere `exercise_id` na posição; se não bate, a marcação vira conflito
  `rejected` (ADR-0002, item 6) com a fotografia, para a Rosa decidir.
- **`executions` vira histórico somente leitura.** Continua aparecendo no histórico do aluno (RF-10).
  Não se converte dado antigo. As rotas `POST /appointments/{id}/executions` e
  `POST /executions/{id}/revert` saem no card #30.
- Presença continua independente (RN-E2). Regra atual mantida: com falta registrada não se marca
  exercício pelo computador (a tela explica); vindo do celular, vira conflito `rejected`.

## Opções consideradas

| Opção | Por que não |
| --- | --- |
| Coluna JSON com a lista de exercícios feitos em `executions` | Atualização parcial, conflito e idempotência ficam difíceis |
| Referenciar `block_items.id` | O ID muda a cada edição do treino |
| Gravar "treino realizado" numa coluna | Dado duplicado que pode divergir do que foi marcado |
| Converter `executions` antigas em marcações por exercício | Inventaria marcações que a Rosa não fez |

## Consequências

**Boas:** cada toque vira uma linha simples e idempotente pelo `uid`; o andamento é a mesma conta em
todo lugar.

**Ruins:** dois formatos de histórico convivem (treino inteiro antigo e por exercício novo); a tela de
histórico mostra os dois.
