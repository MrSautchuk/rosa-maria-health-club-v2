# ADR-0016: Envio em segundo plano no Android (Background Sync) e espelho no IndexedDB

**Status:** PROPOSTO (implementado no branch `feat/sync-segundo-plano`; falta a aprovação do Allan e o teste em aparelho real) · **Data:** 21/12/2026 · **Requisitos:** CA-11.3,
CA-11.4, RNF-08, RNF-05 · **Relacionados:** ADR-0002 (§3 envio, §5 idempotência), ADR-0015 (trava do PWA)

## Contexto

O envio da fila (ADR-0002 §3) hoje só acontece com o app aberto: ao abrir, ao voltar o foco, ao ficar online e a cada
30 s. Se a Rosa fecha o app ou tranca o celular com marcações pendentes, elas esperam a próxima abertura.

O navegador tem a API **Background Sync** (`SyncManager`): o app registra uma tag, e o service worker recebe o
evento `sync` mesmo com o app fechado, assim que houver conexão. No iPhone (Safari) essa API não existe. Por isso,
no iPhone nada muda: o envio segue com o app aberto (CA-11.3), e a pendência fica no celular até a próxima abertura.

O service worker não enxerga o localStorage, onde ficam a fila (`rm_outbox_v1`) e o token do aparelho
(`rm_device_v1`). Por isso eles são espelhados no IndexedDB.

## Decisão

1. **Espelho no IndexedDB** (banco `rm-bg`, versão 1):
   - loja `outbox`, um registro (`state`) com `queue` (a fila inteira) e `confirmed` (lista de `op_uid` que o
     servidor confirmou com resultado final);
   - loja `device`, um registro (`current`) com `device_id`, `device_token` e `name`. Nada além disso.
   - O localStorage continua sendo a **fonte da verdade**. O app regrava o espelho sempre que grava a fila ou o aparelho.
2. **Registro do envio:** depois que o espelho gravou, o app chama `registration.sync.register('rm-sync-push')`.
   Sem `serviceWorker` ou `SyncManager`, não faz nada e não dá erro.
3. **Service worker:** o código do envio é um só (`src/lib/bg-sync-core.js`). Ele é empacotado como script clássico
   (`dist/bg-sync-core.js`, global `RmBgSync`) pelo `vite.config.js`, e o workbox carrega esse arquivo e a casca
   `public/bg-sync-sw.js` com `importScripts`. A casca só escuta o evento `sync`. O envio usa o mesmo formato de
   `POST /api/sync/push` do app, em lotes de 100, com o Bearer do aparelho.
   - Resposta final por operação (applied, conflict, rejected): sai da fila do espelho e entra em `confirmed`.
   - 401 e 403 (aparelho revogado): para sem repetir e sem apagar nada. O app trata a revogação ao abrir.
   - Outro 4xx (ex.: SYNC-201): para e mantém a fila.
   - Rede caída ou 5xx: lança erro, e o navegador tenta de novo depois.
4. **Reconciliação ao abrir o app:** o app lê `confirmed`, tira da fila do localStorage só esses `op_uid`, zera a
   lista e regrava o espelho com a fila local. **Nunca** se apaga o que não está confirmado: uma operação que sumiu
   do espelho e não foi confirmada continua na fila. Se sobrou fila, o app pede o envio de novo.
5. **Idempotência:** se uma operação já confirmada for enviada de novo (ex.: o app fechou antes de reconciliar), o
   servidor devolve `duplicate` pelo `op_uid` (ADR-0002 §5). Nada é gravado em dobro.
6. **Revogação:** limpa o aparelho e a fila do espelho junto com o que o localStorage já apaga.
7. **Nada além do que a fila já guarda.** Sem chave ou senha no código. O token do aparelho já estava no navegador.

## Por plataforma (o que vale)

| Plataforma | Envio com o app fechado ou trancado | Quando a fila sobe |
| --- | --- | --- |
| Android, Chrome ou PWA instalado | Sim (Background Sync), quando volta a conexão | Com o app fechado, pelo navegador |
| iPhone (Safari) | Não: a API não existe no iOS | Com o app aberto (ao abrir, voltar o foco, ficar online, a cada 30 s) |
| Casca Android (WebView, ADR-0015 §10) | **A confirmar** em aparelho real. Se o WebView não tiver a API, vale o mesmo do iPhone | Com o app aberto |

Em todas as plataformas, a pendência não vence (CA-11.4): nada se perde. O que muda é só **quando** sobe.

## O que o service worker mostra e não mostra

O envio com o app trancado (ADR-0015) não mostra nada na tela. Ele só transmite o que a fila já guarda, com o token
do aparelho. A trava continua valendo para a tela: nenhum nome de aluno aparece.

## Opções consideradas

| Opção | Por que não |
| --- | --- |
| `import` no service worker | Script clássico não aceita `import`, e `import()` dinâmico não serve aqui |
| Duplicar a regra de lote no service worker | Duas cópias divergem com o tempo (ex.: ordem de envio, resultado) |
| Trocar o `generateSW` por `injectManifest` | Mais mudança na configuração do PWA do que o recurso pede |
| Remover do espelho o que "sumiu" | Uma falha de escrita apagaria marcações nunca enviadas (perda de dados) |
| Periodic Background Sync | Só para Chrome instalado e com pouca frequência; não resolve a fila |

## Consequências

**Boas:** no Android, a fila sobe sem a Rosa fazer nada, mesmo com o app fechado. O código do envio é um só.

**Ruins / riscos:**
- O iPhone continua dependendo de abrir o app (limite da plataforma, registrado no ADR-0015).
- O Chrome decide quando tentar de novo (com espera própria). Não há horário garantido.
- Um aparelho revogado com pendências: o service worker para, e as pendências são descartadas quando o app abrir (regra
  atual do SYNC-302).
- Operações rejeitadas pelo servidor enviadas pelo service worker somem da tela de pendências do app. Elas continuam
  em `sync_conflicts` no computador, na central da Rosa.
- O iOS pode limpar o armazenamento do PWA sem uso (ADR-0015). O espelho vai junto com o localStorage.

## Pendências

- Confirmar em aparelho real se o WebView da casca Android tem Background Sync (a decisão do que vale na casca depende disso).
- Confirmar o recurso no Chrome Android (aparelho real, com o app fechado e o celular trancado).
- Teste de ponta a ponta do service worker não cabe no Vitest (sem navegador): fica no roteiro de aceite do `qa-automation-engineer`.
