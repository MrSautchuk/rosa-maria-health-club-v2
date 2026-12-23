# Padrões do projeto — Rosa Maria Health Club

Etapa 2 · 29/11/2026. Vale para todo PR. A revisão do Arquiteto confere cada item.

## 1. Tratamento de erros (padrão único)

### No servidor

- Todo erro esperado é um `AppError(status, mensagem, extra)` (`server/services/errors.js`).
  - `mensagem`: português simples, sem termo técnico, dizendo o que fazer (RNF-14).
  - `extra.code`: **código RN-06** (`BKP`, `SYNC`, `NET`, `DISK`, `UPD`, `AUTH` + 3 dígitos) para falha
    de ambiente ou acesso; ou código de negócio já existente (`CAPACITY`, `BLOCK_IN_USE`).
  - `extra.errors`: erros por campo (`{ campo: 'mensagem' }`) em validação (422).
- Serviços **lançam**; rotas **não** fazem `try/catch` (o wrapper `r()` passa para o tratador).
- Um só tratador (`server/middleware/error-handler.js`) transforma em JSON:

```json
{ "error": "Mensagem para a Rosa", "code": "SYNC-101", "errors": { "campo": "..." } }
```

- Erro inesperado: 500 com mensagem genérica ("Erro inesperado no servidor. Tente novamente."); o
  detalhe vai só para o log. Nunca mandar `stack`, SQL ou caminho de arquivo para a tela.
- Códigos HTTP: 400 pedido malformado · 401 sem sessão ou senha errada (`AUTH-`) · 403 papel sem permissão (`AUTH-306`) ou senha provisória (`AUTH-307`) · 404 não encontrado · 409 regra de negócio impede · 413 arquivo grande ·
  422 validação · 429 espera crescente (com `Retry-After` e `retry_after_seconds`) · 500 inesperado.
- A lista de códigos e o que fazer fica em `docs/suporte/codigos-de-erro.md` (card #26). **Nenhum código
  é usado no código sem estar na lista.** Faixas sugeridas por área: `x-1xx` conexão/envio,
  `x-2xx` dados/formato, `x-3xx` permissão/espaço, `x-9xx` inesperado.

### Nas telas

- `src/lib/api.js` lança `ApiError` com `status`, `message`, `code`.
- Erro com `code` RN-06: mostrar a mensagem **e** "Cód. de erro XXX-000" visível (CA-16.3).
- No celular, falta de rede **não é erro**: a marcação vai para a fila e aparece "aguardando envio".

### Sincronização

Operação que o servidor não consegue aplicar **não** é erro HTTP: o lote responde 200 e a operação
volta com `result: "rejected"` + `error_code` (ADR-0002 §6). 400 só quando o formato do lote é inválido.

## 2. Logs

- Um módulo só: `server/lib/log.js` (sem dependência). Arquivo `dados/servidor.log`; ao passar de 5 MB,
  vira `servidor.log.1` (guarda 1 anterior).
- Uma linha por evento, texto simples:

```
2026-11-29T08:15:02.120Z INFO  sync    lote aplicado ops=12 conflitos=1 device=3f2a…
2026-11-29T05:00:04.500Z ERROR backup  falha ao enviar code=BKP-101 tentativa=1
```

  `data-hora ISO UTC` · nível (`INFO`, `WARN`, `ERROR`) · área (`auth`, `sync`, `backup`, `update`,
  `net`, `disk`, `http`, `db`) · mensagem curta em português · pares `chave=valor`.
- **Nunca** logar: nome de aluno, telefone, medidas, observações, códigos de acesso ou recuperação,
  tokens, senha do e-mail, conteúdo de operações. IDs numéricos e os 4 primeiros caracteres de UUID
  podem.
- Todo erro com código RN-06 é logado com `code=`.

## 3. Convenção de nomes

| O quê | Padrão | Exemplo |
| --- | --- | --- |
| Arquivos JS do servidor e `shared/` | `kebab-case.js` | `exercise-marks.js` |
| Componentes React | `PascalCase.jsx` | `ExerciseChecklist.jsx` |
| Funções e variáveis | `camelCase`, verbo para função | `markExercise`, `pendingCount` |
| Constantes | `UPPER_SNAKE_CASE` | `MAX_BATCH_SIZE` |
| Tabelas e colunas | `snake_case`, tabela no plural | `exercise_marks.undone_at` |
| Campos JSON da API | `snake_case` (igual ao banco) | `base_version` |
| Rotas da API | substantivo no plural, `kebab-case` | `/api/exercise-marks/{uid}/undo` |
| Migrations | `NNNN-assunto.js` | `0004-exercise-marks.js` |
| Branch | `feat/<card>-<assunto>` | `feat/30-exercise-marks` |
| Commit | Conventional Commits, em português | `feat(sync): fila de pendências no celular (RF-11)` |

Código (nomes) em inglês; comentários, mensagens e textos de tela em português. Termos do glossário
(`docs/spec/glossario.md`) na tela; no código, os nomes técnicos já usados (`blocks` = treinos).

## 4. Datas e horas

- Gravar sempre ISO 8601 UTC (`new Date().toISOString()`); data pura `YYYY-MM-DD`; horário `HH:MM`.
- Funções de `shared/domain` recebem a hora por parâmetro (testável).
- Mostrar na tela em `dd/mm/aaaa` e 24 h, fuso do aparelho.

## 5. Segurança no código

- SQL só com parâmetros (`?`). Nunca montar SQL com texto vindo de fora.
- Segredos só no `.env` do servidor (dono `rosa`, modo 600) e no `.env` local, fora do Git, e no gerenciador de senhas do Allan. A chave privada do backup nunca vai para o servidor.
  Nunca em código, `.env` versionado, log ou resposta da API.
- Toda rota nova é protegida por padrão (`require-auth`); rota pública precisa estar marcada
  `security: []` no `openapi.yaml`.
- (Removido em 23/12/2026: não há rota só de loopback nem middleware `local-only`; todo pedido chega pelo Caddy.)

## 6. Dependências permitidas (lista fechada)

| Pacote | Onde | Para quê |
| --- | --- | --- |
| `express` | servidor | rotas HTTP |
| ~~`node-forge`~~ | — | **REMOVIDO** (20/12/2026): sem certificado próprio, o HTTPS vem do Caddy |
| `nodemailer` | — | não está no `package.json` (conferido em 23/12/2026). O alerta por e-mail está em `implementacoes-futuras.md` |
| ~~`multicast-dns`~~ | — | **NÃO ENTRA** (ADR-0003 descartado) |
| `node-forge` | servidor | ~~certificados (já usado em `certs.js`)~~ *removido em 20/12/2026 (nuvem; certificado público do Caddy)* |
| ~~`nodemailer`~~ | ~~servidor~~ | ~~e-mail do backup (ADR-0005)~~ *(superado em 21/12/2026: backup no Cloudflare R2, ADR-0014)* |
| ~~`multicast-dns`~~ | servidor | ~~anunciar `rosamaria.local` (ADR-0003)~~ *DESCARTADO em 20/12/2026 (nuvem)* |
| `react`, `react-dom`, `react-router-dom` | telas | interface |
| `lucide-react` | telas | ícones |
| `@fontsource-variable/manrope`, `@fontsource-variable/montserrat`, `@fontsource/cormorant-garamond` | telas | fontes do DESIGN.md |
| `dexie` | celular | IndexedDB (ADR-0002) |
| `vite`, `@vitejs/plugin-react`, `vite-plugin-pwa` | dev | build e PWA |
| `vitest` | dev | testes |
| `sharp` | dev | gerar ícones |
| `fake-indexeddb`, `@playwright/test`, `@axe-core/playwright` | dev, **só se o QA pedir** | testar Dexie no Node, ponta a ponta, acessibilidade |

Do próprio Node/navegador, sem pacote: `node:sqlite`, `node:crypto` (scrypt, X25519, AES-GCM, Ed25519,
SHA-256), `node:zlib`, `fs.statfs`; Web Crypto, ~~WebAuthn~~ (retirado em 20/12/2026 pelo ADR-0009), IndexedDB, Service Worker.

Fora da lista = PR com justificativa (popular, mantida, realmente necessária) e aprovação do Arquiteto;
mudança de peso (ORM, framework, biblioteca de sincronização) exige ADR e o Allan.

## 7. Contrato e testes

- Mudou rota, campo ou código de status: atualizar `docs/arquitetura/openapi.yaml` no mesmo PR.
- Pasta `tests/` travada pelo QA: dev não altera, não apaga, não marca `skip`/`only`.
- Mudança de banco só por migration nova com `up` e `down` (ADR-0007).

## 8. Pull request

Um PR por card. Descrição com: card do Taiga, RF/RN/CA atendidos, resumo em português para júnior (o
que mudou e por quê), migrations incluídas, mudanças no `openapi.yaml`.
