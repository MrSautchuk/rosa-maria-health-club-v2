> **HISTÓRICO — substituído pelas decisões de 20–22/12/2026.** Não usar como fonte de decisão: o sistema roda na nuvem (Oracle, HTTPS), com login por usuário e senha, backup criptografado no Cloudflare R2, trava por digital (ADR-0015) e envio em segundo plano só no Android (ADR-0016). Este texto fica para registro.

# Handoff: Rosa Maria Health Club, test-engineer → backend-specialist

Etapa: 4 (TDD), card Taiga #26 "[Rosa Maria] 01 — Lista de códigos de erro" (id 9749179) · Aprovação:
spec (aprovação 1), arquitetura (aprovações 2 e 3, 29/11/2026). Os testes deste card estão escritos e
travados; **o PR dos testes ainda precisa da aprovação do Allan** (dono da pasta `tests/`).

## Onde estão os artefatos

- Testes de aceite (travados): `tests/error-codes.test.js` (44 testes)
- Manifesto da trava: `.github/test-lock.json` (inclui também `domain.test.js` e `services.test.js`)
- Fontes: `docs/spec/regras-de-negocio.md` (RN-06), `docs/spec/requisitos-funcionais.md` (CA-16.3, CA-16.2,
  CA-16.4), `docs/spec/requisitos-nao-funcionais.md` (RNF-06, RNF-14), `docs/arquitetura/padroes.md` §1,
  `docs/arquitetura/openapi.yaml` (schema `ErrorCode`), `docs/arquitetura/mapa-de-cards.md` (linha #26),
  `docs/arquitetura/modelo-de-dados.md` (§4.2, §6, D4), ADR-0002 a ADR-0006 e ADR-0010,
  `docs/design/textos-da-interface.md` (códigos já usados nas telas)

## O que o código precisa fazer para passar

Hoje os testes falham porque `shared/domain/error-codes.js` não existe (motivo certo). Para ficar verde:

1. **Criar `shared/domain/error-codes.js`** (função pura, sem dependência), exportando:
   - `ERROR_CODES`: lista (array) de entradas `{ code, meaning, message, userAction, supportAction }`.
     - `code`: formato `AREA-ddd`, área em `BKP|SYNC|NET|DISK|UPD|AUTH` (igual ao pattern do `ErrorCode`).
     - `meaning`: o que aconteceu, em português simples (pode ter termo técnico: é para o Allan).
     - `message`: texto curto mostrado à Rosa (português, **sem termo técnico**).
     - `userAction`: o que a Rosa faz (mesma regra de texto).
     - `supportAction`: o que o Allan faz.
     - Sem código repetido; todos os campos com texto.
   - `getErrorCode(code)`: devolve a entrada; **lança erro** se o código não estiver na lista.
2. **Mudar `server/services/errors.js`** (`AppError`):
   - `err.code` = `extra.code` (e `extra.code` continua igual, o tratador de erros usa).
   - Código no formato RN-06 fora da lista → lança erro (padroes.md §1: "nenhum código é usado no código
     sem estar na lista").
   - Códigos de negócio que já existem (`CAPACITY`, `BLOCK_IN_USE`, `STUDENT_CONFLICT`) continuam aceitos.
   - Sem `code` → `err.code` fica `undefined`.
3. **Criar `docs/suporte/codigos-de-erro.md`** com tabela(s) cujas colunas são exatamente
   `Código | Significado | O que a Rosa faz | O que o Allan faz` (pode separar uma tabela por área).
   Cada linha: código na 1ª coluna (com ou sem crase), as 4 colunas preenchidas, sem repetir código.
   **O conjunto de códigos do documento tem de ser idêntico ao de `ERROR_CODES`.**
4. **Códigos obrigatórios** (lista no topo do teste, com a fonte de cada um). Seguem as faixas de
   padroes.md §1 e reaproveitam os códigos que o UI/UX já pôs nas telas:

| Código | Situação | Fonte |
| --- | --- | --- |
| BKP-101 | Falha ao conectar no e-mail (o `meaning` precisa citar e-mail e conexão) | RN-06, T-12.8 |
| BKP-201 | Arquivo de backup não abre na restauração | openapi `BackupFileError`, T-12.17 |
| BKP-202 | Configuração do backup incompleta (sem chave para trancar) | modelo-de-dados §4.2 |
| BKP-301 | Backup maior que 20 MB, não enviado | ADR-0005 §2 |
| BKP-901 | Backup que ficou `running` foi interrompido (marcado `failed` ao ligar) | modelo-de-dados D4 |
| SYNC-201 | Formato de operação não suportado (400, lote inteiro recusado) | openapi `SyncFormatError` |
| SYNC-202 | Operação rejeitada: atendimento não existe mais | ADR-0002 §6 |
| SYNC-203 | Operação rejeitada: aluno inativado | ADR-0002 §6 |
| SYNC-204 | Operação rejeitada: exercício marcado em atendimento com falta | ADR-0002 §6 |
| SYNC-205 | Operação rejeitada: medida que não existe mais | ADR-0002 §6 |
| SYNC-301 | Armazenamento do celular acima de 40 MB | modelo-de-dados §6, RNF-09 |
| NET-101 | Anúncio mDNS bloqueado (UDP 5353); sistema segue por IP | ADR-0003 §1 |
| NET-102 | Celular não acha o computador por 2 minutos | CA-16.4, T-15.1 |
| NET-301 | Firewall/antivírus bloqueando na rede local | RNF-06, ADR-0003 §4 |
| DISK-301 | Disco do computador abaixo de 1 GB | CA-16.2, T-12.11 |
| DISK-302 | Sem espaço para instalar a atualização | ADR-0006 passo 2 |
| UPD-201 | Atualização falhou e voltou para a versão anterior | ADR-0006 passo 7, T-17.2 |
| UPD-202 | Pacote não confere (assinatura/integridade); nada alterado | ADR-0006 passo 1, RNF-SEG-07 |
| UPD-301 | Não deu para copiar pacote ou dados antes da troca; versão antiga segue | ADR-0006 passos 3 e 4 |
| UPD-901 | A volta falhou: passo manual do Allan | ADR-0006 passo 7 |
| AUTH-301 | Sem sessão ou token de celular válido (401) | ADR-0004 §3, openapi `Unauthorized` |
| AUTH-302 | Código de acesso não confere (401) | openapi `WrongCode` |
| AUTH-303 | Código de recuperação não confere (401) | ADR-0010 §1 |
| AUTH-304 | Rota só do computador chamada pela rede (403, `x-local-only`) | openapi info |
| AUTH-901 | Falha inesperada ao conferir o código | T-03.7 |

   Pode acrescentar códigos além desses (ex.: senha do e-mail recusada pelo Google), desde que entrem no
   catálogo **e** no documento.
5. **Texto para a Rosa** (`message` e `userAction`) não pode ter: "sincroniz…", "servidor", "token",
   "offline", "erro 500", "stack", "SQL", "HTTP/HTTPS", "API", "mDNS", "SMTP", "UDP", "JSON", "null",
   "undefined", "exception" nem caminho de arquivo (`C:\…`). Fontes: RNF-14, textos-da-interface.md,
   padroes.md §1. Use os textos de `docs/design/textos-da-interface.md` quando houver (T-12.8, T-12.11,
   T-12.17, T-15.1, T-17.2, T-03.7, T-10.8).
6. **Guarda contra código solto:** todo literal `'AREA-ddd'` em `server/`, `src/`, `shared/`, `updater/` e
   `scripts/` (`.js`, `.jsx`, `.mjs`, `.cjs`, `.ps1`) precisa estar no catálogo.

Rodar: `npm test` (só vitest). Não mexa em `tests/` nem em `.github/test-lock.json`.

## Decisões já tomadas

- Catálogo em `shared/domain/error-codes.js`: única pasta `shared/` prevista em `estrutura.md`, e o código
  precisa servir ao servidor, às telas e ao celular.
- Os números dos códigos foram definidos nos testes, seguindo as faixas sugeridas e os códigos já usados
  pelo UI/UX (NET-102, DISK-301, UPD-201, AUTH-901, BKP-201). Confirmação do Allan na aprovação do PR
  dos testes (ver perguntas).

## Perguntas em aberto (vão ao Allan pelo software-engineer)

1. Confirmar a numeração da tabela acima como lista oficial (ela passa a valer nas telas).
2. BKP-202: incluir também "senha do e-mail ainda não configurada" no mesmo código, ou um código próprio?
3. Celular desconectado (token revogado) usa o mesmo AUTH-301 da sessão vencida, ou um código próprio
   (a ação da Rosa é diferente: reconectar o celular)?
4. A espera por tentativas erradas (429, RN-04) leva código `AUTH-`? padroes.md e ADR-0010 não dizem.
5. ADR-0009 e ADR-0011 não pedem código. O aviso de 3 dias sem envio (T-07.11/T-07.12) fica sem código?
6. Pacote/arquivos de atualização copiados com falha (passos 3 e 4) ficaram num código só (UPD-301).
   Separar?

## Pendências para outros agentes

- **devops-engineer:** `.gitattributes` tem `* text=auto`; num checkout com CRLF o hash da trava muda e
  o gate reprova sem ninguém ter mexido. Sugestão: `tests/** text eol=lf`. Também: copiar `test_lock.py`
  para `.github/scripts/`, gate no CI e `CODEOWNERS` (ainda não existem).

## Skills sugeridas

- `javascript-testing-patterns`, `vitest-skill`, `clean-code`, `tdd-workflows-tdd-refactor`
