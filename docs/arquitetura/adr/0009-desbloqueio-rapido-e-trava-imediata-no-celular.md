# ADR-0009: Desbloqueio no celular em até 3 s e trava imediata ao sair do app

**Status:** SUPERADO em 19/12/2026 pelo ADR-0012 (login e senha); desbloqueio rápido do celular pode virar um ADR novo · **Data:** 29/11/2026 · **Requisitos:** RNF-07 (revisado em 29/11/2026), CA-13.2,
CA-13.3, CA-13.7, RN-11, RNF-SEG-03 · **Cards:** #27, #28, #32 · **Revisa:** ADR-0004 §5 (bloqueio e
custo do PBKDF2) · **Base:** `docs/design/pacote-front.md` §6

## Contexto

Dois pontos da spec mudaram depois do ADR-0004 (Allan, 29/11/2026, aprovação 3):

1. **RNF-07:** no celular de referência (Android 10, 2 GB), do toque no ícone até o atendimento com o
   horário atual em até **3 s**, contando abertura **e desbloqueio**, sem contar o tempo da Rosa
   (encostar o dedo ou digitar). Antes eram 2 s e o desbloqueio ficava de fora.
2. **CA-13.2:** o celular trava **na hora** quando o app é fechado, vai para segundo plano ou a tela do
   aparelho é bloqueada (antes: depois de 5 min em segundo plano). O aviso "Continuar usando" fica só
   para a falta de uso (5 min, aviso 30 s antes).

A pergunta técnica: o desbloqueio **por código** (PBKDF2-SHA-256 com 600 mil iterações, ADR-0004 §5)
cabe nos 3 s num celular de 2 GB?

### Conta do tempo

| Trecho | Pela digital | Pelo código (600 mil fixas) |
| --- | --- | --- |
| Toque no ícone → tela travada (navegador abre + pacote de entrada + store `meta`) | ~0,6–1,0 s quente; **1,5–2,5 s frio** (navegador fechado) | igual |
| Tempo da Rosa | não conta | não conta |
| Abrir a chave | ~0,05 s (PRF ou chave não exportável) | **~0,2 a 2 s** (depende do processador) |
| Decifrar o dia de hoje + desenhar o atendimento | ~0,3–0,5 s | ~0,3–0,5 s |
| **Total** | ~1–3 s | ~1,1–5 s |

A faixa do PBKDF2 é larga porque o mesmo cálculo é ~5 vezes mais rápido em processador com instrução
de SHA-256 do que em processador sem ela, e os celulares baratos de 2 GB variam nisso. Conclusão:
**pela digital cabe; pelo código cabe na maioria dos aparelhos, mas não está garantido no pior caso**,
e a abertura a frio do navegador come boa parte da margem.

## Decisão

### 1. Iterações do PBKDF2 calibradas no próprio celular

- Na configuração do celular (e a cada nova tranca da chave, como na troca de código, CA-13.8), o app
  mede quanto tempo o aparelho leva para 100 mil iterações e escolhe:
  `iteracoes = arredondar_para_10_mil(100 000 × 600 ms / tempo_medido)`, limitado entre **210 mil** e
  **600 mil**. Meta: a abertura pelo código leva **até ~0,6 s** naquele aparelho.
- O número escolhido fica em claro no store `meta` (`kdf_iterations`), junto do sal. A conta fica numa
  função pura, `shared/domain/kdf-calibration.js` (testável sem celular).
- Celular rápido continua com 600 mil (nada muda); só o celular lento usa menos.

**Por que isso não enfraquece de fato:** o código tem 6 dígitos (1 milhão de combinações). Quem copiar o
armazenamento de um celular roubado e desbloqueado testa todas num computador com placa de vídeo em
cerca de **1 minuto com 600 mil** e cerca de **20 s com 210 mil** (ordem de grandeza). Nos dois casos a
proteção é contra uso casual, não contra perícia: o mesmo risco já aceito na aprovação 2 (ADR-0004,
"Consequências"). A defesa real contra celular perdido continua sendo **revogar o aparelho** no computador.

### 2. Fazer em paralelo o que não depende da chave

Ao tocar em "Abrir" (ou ao começar a leitura da digital):

1. Começa o `crypto.subtle.deriveKey` (o navegador roda fora da linha principal da tela).
2. Ao mesmo tempo: carrega o código da tela de atendimento (`import()`, já pré-carregado com
   `modulepreload` enquanto a Rosa digitava), lê do Dexie os registros **ainda cifrados** de `base` e
   `day:<hoje>` e mostra o esqueleto do atendimento se passar de 400 ms.
3. Com a chave: destranca a chave de dados, decifra `base` e o dia de hoje e mostra o horário atual.
4. Só depois de `atendimento-visible`: decifra os outros dias (`requestIdleCallback`) e começa a
   sincronização (ela não disputa processador com a abertura).

### 3. Trava imediata (CA-13.2)

- `visibilitychange` com `document.visibilityState === 'hidden'` e `pagehide` → trava na hora: apaga da
  memória a chave de dados e o token decifrado, limpa o estado decifrado do React e cancela
  (`AbortController`) a sincronização em andamento. A rota atual e o rascunho cifrado ficam.
- Toda marcação já está na `outbox` antes de aparecer na tela (RNF-04): travar não perde nada. Operação
  enviada sem resposta volta na próxima sincronização e o servidor não grava em dobro (`op_uid`, RNF-05).
- Exceção: enquanto o pedido de digital (WebAuthn) estiver aberto, o `hidden` é ignorado (alguns
  aparelhos escondem a página durante o leitor).
- Consequência: o celular **só sincroniza destravado** (o token está dentro do armazenamento
  cifrado, ADR-0004 §4). No iPhone já era assim; no Android, a pendência sobe na próxima abertura.

### 4. Como medir RNF-07 (para o QA)

- As marcas do pacote (`app-start`, `lock-visible`, `unlock-input`, `atendimento-visible`) servem para
  **diagnóstico**, mas `app-start` (primeiro script) não pega o tempo de o navegador abrir.
- O teste de aceite mede **do toque no ícone** com gravação de tela (≥ 30 quadros/s) no celular de
  referência e desconta só o tempo da Rosa (`unlock-input − lock-visible`, pelas marcas):
  `RNF-07 = tempo_no_vídeo − (unlock-input − lock-visible) ≤ 3 s`.
- Medir os dois casos: **quente** (app voltando do segundo plano, o caso comum agora que trava ao
  sair) e **frio** (app fechado), pela digital e pelo código.
- App instalado pelo Chrome (WebAPK, "Instalar app"), não atalho simples: abre mais rápido.

## Opções consideradas

| Opção | Por que não |
| --- | --- |
| Manter 600 mil fixas | Pode estourar os 3 s no celular mais lento, sem ninguém notar até o teste |
| Baixar para um número fixo menor em todos | Enfraquece também os celulares rápidos, sem necessidade |
| Argon2/scrypt no celular (biblioteca WebAssembly) | Dependência nova, mais memória num aparelho de 2 GB; o código de 6 dígitos limita a segurança de qualquer jeito |
| Guardar a chave aberta enquanto o app está em segundo plano | Contraria CA-13.2 (trava na hora) |
| Trava só depois de alguns segundos em segundo plano | Contraria CA-13.2 |

## Consequências

**Boas:** a abertura pelo código fica perto de 0,6 s em qualquer aparelho; pela digital, imediata;
travar ao sair não perde marcação; a medição do QA bate com o texto do requisito.

**Ruins / riscos:**
- Abertura a frio do navegador num celular de 2 GB pode passar de 2 s sozinha. Se o teste frio
  estourar mesmo com o pacote de entrada pequeno, o que sobra está fora do nosso código: o
  `software-engineer` leva o resultado ao Allan (não mudamos o requisito por conta própria).
- Celular lento fica com menos iterações (ver acima; risco já aceito).
- Sem sincronizar em segundo plano: pendência só sobe com o app aberto e destravado (o aviso de 3 dias,
  ADR-0011, cobre o esquecimento).
