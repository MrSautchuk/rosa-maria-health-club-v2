# ADR-0011: Nome automático do celular, renomear e aviso de 3 dias sem sincronizar

**Status:** Aceito, revisado em 20/12/2026 para a nuvem (ver "Revisão" no fim) · **Data:** 29/11/2026 · **Requisitos:** CA-17.4, CA-17.5, RF-13, RF-17, CA-17.3,
CA-11.6 · **Cards:** #27 (nome e renomear), #33 (aviso de 3 dias), #28 (hora da sincronização) ·
**Base:** `docs/design/pacote-front.md` W07b, W07c, W13 e §10 (G1, G2, G4), textos T-07.11, T-07.12,
T-12.23 a T-12.27

## Contexto

Na aprovação 3 o Allan decidiu:

- O nome do celular nos avisos e conflitos é **"Android" ou "iPhone"**, conforme o aparelho, e pode ser
  renomeado no computador (CA-17.5). O modelo do aparelho **não** é lido (resposta 2 do pacote, §11).
- Se um celular passar **3 dias** sem sincronizar, o computador avisa "O celular {nome} não sincroniza
  há 3 dias" e o celular avisa "Este celular não sincroniza há 3 dias"; os dois somem sozinhos na
  próxima sincronização e não podem ser dispensados (CA-17.4).

## Decisão

### 1. Nome automático (registro)

- O celular manda `POST /api/devices` com `platform`: `android` se o navegador se identifica como
  Android (`navigator.userAgentData?.platform` ou "Android" no `userAgent`), `iphone` nos demais
  (iPhone e iPad). Nada de `getHighEntropyValues`, modelo ou outro dado do aparelho.
- O **servidor** escolhe o nome: `Android` ou `iPhone`; se já existir um celular **ativo** com esse
  nome, usa `Android 2`, `Android 3`… (T-12.23). A resposta devolve `name`.
- A regra do nome fica numa função pura `shared/domain/device-name.js` (`autoName`, `validateName`).

### 2. Renomear

- `PATCH /api/devices/{deviceId}` com `{ name }`, só com a sessão do computador.
- O servidor tira os espaços do começo e do fim e confere: 1 a 30 caracteres (contados como o usuário
  vê, `[...name].length`); sem repetir o nome de outro celular ativo, sem diferenciar maiúsculas.
  Erro → 422 com `errors.name` e os textos de T-12.25. Celular revogado ou inexistente → 404.
- O contrato passa a usar `maxLength: 30` em todo lugar onde aparece o nome (antes 60).
- No banco: `CHECK (length(name) BETWEEN 1 AND 30)` e índice único `ux_devices_name_active`
  (`modelo-de-dados.md` §4.5).
- O nome novo vale na hora: lista, conflitos (`device_name` é lido de `devices` na consulta, não
  copiado) e o título do aviso de 3 dias que estiver aberto (reescrito na mesma transação).

### 3. Aviso de 3 dias no computador

- Novo tipo de aviso `device_stale` em `notifications`: `ref_type = 'device'`, `ref_id` = UUID do
  celular, `requires_action = 1` (não se dispensa; `POST /notifications/{id}/dismiss` responde 409),
  `target_route = /configuracoes/celular?celular={id}`, textos de T-07.11.
- **Estado (23/12/2026): NÃO IMPLEMENTADO.** O job `server/jobs/device-stale-check.js` não existe (a pasta `server/jobs/` não existe) e nenhum código cria o aviso `device_stale`: `server/services/devices.js` só renomeia e resolve. O CA-17.4 não está entregue. [DECISÃO PENDENTE DO ALLAN: implementar o job ou descartar o aviso de 3 dias; ver pendencias-de-decisao.md]
- **Desenho original (não implementado):** o job `server/jobs/device-stale-check.js`, ao ligar o servidor e a cada 1 hora:
  para cada celular ativo com `COALESCE(last_sync_at, created_at)` há 72 h ou mais, cria o aviso
  (`INSERT ... ON CONFLICT DO NOTHING`; o índice `ux_notifications_open` garante um por celular).
  Um job de hora em hora não pesa num computador modesto e o aviso pode atrasar no máximo 1 h.
- **Quem resolve:** a sincronização completa desse celular (`GET /sync/snapshot` respondendo 200, o
  último passo; grava `devices.last_sync_at` e `resolved_at` do aviso na mesma transação) e a revogação
  do celular.
- A regra das 72 h fica numa função pura `shared/domain/device-staleness.js`
  (`STALE_AFTER_HOURS = 72`, `isStale(referencia, agora)`), usada pelo job, pelo campo `Device.stale`
  da API (linha "Não envia há {n} dias", T-12.27) e pelo celular.
- Computador desligado por mais de 3 dias: ao ligar, o job roda na hora e o aviso aparece para os
  celulares que não sincronizaram. Correto: as marcações deles não chegaram.

### 4. Aviso de 3 dias no celular (local)

- O celular guarda `last_sync_ok_at` (relógio dele) na `base` cifrada, ao terminar uma sincronização
  que deu certo (push sem erro e cópia gravada). Começa com a hora do registro.
- O aviso T-07.12 aparece quando `agora − last_sync_ok_at ≥ 72 h`: em primeiro lugar na central do
  celular, mesmo com 0 pendências, conta no sino, sem "dispensar", some sozinho na próxima sincronização.
- Não depende do servidor (o celular pode estar há dias sem achar o computador). Como os dados ficam
  cifrados, o aviso aparece depois do desbloqueio (igual à central do celular, ADR-0004 §6).

## Opções consideradas

| Opção | Por que não |
| --- | --- |
| Ler o modelo do aparelho (`getHighEntropyValues(['model'])`) | O Allan decidiu "Android"/"iPhone"; o Chrome devolve um código (ex.: `SM-A125M`) e o Safari não informa |
| O celular escolhe o nome final (com o " 2") | O celular não sabe quais nomes já existem; o servidor sabe |
| Calcular o aviso de 3 dias só na hora de listar, sem gravar em `notifications` | O sino, a contagem de não lidos (`Dashboard.notifications_unread`) e "lido/não lido" já funcionam sobre a tabela; um tipo novo reaproveita tudo |
| Resolver o aviso no `POST /sync/push` | Sem pendências o celular não chama o push (o lote exige 1 operação); a cópia (`snapshot`) sempre roda e é o último passo |

## Consequências

**Boas:** nenhum dado do aparelho além de "Android/iPhone"; um tipo de aviso a mais reaproveita a
central inteira; a mesma regra de 72 h no celular e no computador.

**Ruins / riscos:**
- Relógio do celular errado adianta ou atrasa o aviso do celular (o do computador usa o relógio do
  computador). Aceito: é só um lembrete.
- Se a sincronização for cortada depois de o servidor responder a cópia (ex.: a Rosa saiu do app), o
  computador considera sincronizado e o celular não; o aviso do celular some na próxima sincronização.
- `NOCASE` do SQLite não compara acentos sem diferenciar maiúsculas; o serviço confere antes (ver
  `modelo-de-dados.md` §4.5).

## Revisão (20/12/2026): sistema na nuvem

O nome automático, a renomeação e a regra das 72 h **continuam como estão**. Mudam só estes pontos:

- **Servidor sempre ligado.** O caso "computador desligado por mais de 3 dias" (fim do §3) deixa de
  existir. O job `device-stale-check` roda na máquina da Oracle, que não desliga.
- **Aviso no celular sem criptografia (§4).** O ADR-0004 foi superado e o ADR-0002 decidiu confiar na
  tela de bloqueio. O `last_sync_ok_at` fica no IndexedDB sem cifra e o aviso aparece assim que o app
  abre, sem etapa de desbloqueio. "Sem achar o computador" passa a ser "sem internet ou sem alcançar o
  servidor".
- **Quem vê o aviso e o nome.** Só o usuário `personal` (Rosa). As rotas `/devices` seguem `x-roles:
  personal` no contrato quando forem implementadas.
- **Textos.** Onde a interface diz "computador", passar a dizer "sistema" (T-07.11, T-12.23 a T-12.27),
  porque a Rosa acessa de qualquer navegador, não de um computador único.
- **Janela de dados (ADR-0002).** Um celular parado por mais de 30 dias volta com o cache vencido e
  baixa tudo de novo no primeiro login; o aviso de 3 dias existe para isso não chegar a acontecer.
