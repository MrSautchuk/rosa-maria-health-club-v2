# ADR-0009: Bloqueio do app com digital (como os apps de banco)

**Status:** ACEITO (Allan, 20/12/2026: manter a digital; travar após 5 min fora do app (corrigido de 30 s no mesmo dia, para valer o que a spec já dizia); celular sem
bloqueio de tela abre com aviso) · **Data:** 29/11/2026, reescrito em 20/12/2026 · **Requisitos:** CA-13.2, CA-13.3, RNF-07
**Status:** ACEITO (decisão do Allan em 20/12/2026: manter a digital, travar depois de 5 min fora e
abrir sem trava, com aviso fixo, no celular sem bloqueio de tela) · **Data:** 29/11/2026, reescrito em
20/12/2026 · **Requisitos:** CA-13.2, CA-13.3, RNF-07
(abrir em até 3 s) · **Cards:** novo card na sprint "Rosa v2" · **Relacionados:** ADR-0012 (login e
senha), ADR-0002 (dados no celular, sem criptografia do app)

A versão de 29/11/2026 tratava de chave criptografada, PBKDF2 e código de 6 dígitos. Isso saiu com o
ADR-0004 (superado) e com o ADR-0002 revisado, que confia na tela de bloqueio do aparelho.

> **Revisado em 21/12/2026 (referência cruzada):** a trava do celular no iPhone e no Android pelo
> navegador passa a ser feita pelo PWA, por WebAuthn local, conforme o **ADR-0015** (aceito pelo Allan).
> O tempo de trava é de 5 minutos (RN-11, CA-13.2), e não a sugestão de 30 s desta tabela. As regras
> desta versão continuam valendo para a casca Android, que não ativa a trava web (não há trava dupla).

## Contexto

- Quem **entra** no sistema é o login e senha (ADR-0012). A digital **não** substitui a senha: ela só
  **abre o app** que já está logado, como nos apps de banco.
- O app do celular é um aplicativo Android nativo que mostra o sistema dentro de uma `WebView`
  (`MainActivity.java`, minSdk 24, compilado com Android 33). A digital pede uma tela do próprio
  Android, então ela entra **na casca nativa**, antes de a página aparecer. Não usamos WebAuthn dentro
  do WebView (suporte irregular).
- Os dados no celular não são criptografados pelo app (decisão do ADR-0002). A digital é uma barreira
  de uso, não criptografia: protege contra quem pegar o celular desbloqueado e abrir o app.

## Decisão

1. **Bloqueio do app, só no aparelho.** Ao abrir o app (processo novo) ou ao voltar do segundo plano
   depois de **mais de 5 minutos fora** (medido com `SystemClock.elapsedRealtime`), a casca esconde a
   `WebView` e pede a digital. Passou: mostra a tela em que a Rosa estava. Voltar antes de 5 min não
   pede nada. Nada vai para o servidor; o servidor não sabe se a digital foi usada.
   - **Celular sem bloqueio de tela** (sem PIN, padrão nem digital): não trava e mostra o aviso fixo
     "Este celular não tem bloqueio de tela. Configure um para proteger os dados da Rosa."
2. **Como pedir, por versão do Android:**
   - Android 11 ou mais (API 30+): `BiometricPrompt` aceitando digital/rosto **ou o PIN/padrão do
     celular** (`BIOMETRIC_STRONG | DEVICE_CREDENTIAL`).
   - Android 9 e 10 (API 28 e 29): `BiometricPrompt` com a digital e o botão "Usar o bloqueio do
     celular", que abre a tela de PIN/padrão do sistema (`KeyguardManager`).
   - Android 7 e 8 (API 24 a 27): só a tela de PIN/padrão do sistema (não há `BiometricPrompt`).
3. **Sem biblioteca nova:** é a API do próprio Android, compatível com o `build-apk.mjs` (que não usa
   Gradle nem androidx).
4. **Login continua valendo.** A sessão do servidor segue as regras do ADR-0012. Se a sessão vencer, a
   tela de login aparece, com ou sem digital. Sair da conta (logout) apaga os dados locais (ADR-0002).
5. **Falha da digital:** depois de 5 tentativas erradas o Android bloqueia a digital sozinho; a Rosa usa
   o PIN do celular. O app não guarda contador próprio.
6. **Medição (RNF-07):** a abertura, contando a digital, continua em até 3 s; o tempo em que a Rosa
   encosta o dedo não conta.

## Decidido (Allan, 20/12/2026)

| Item | Decisão |
| --- | --- |
| Quando travar | **Depois de 5 min fora do app**, igual ao CA-13.2 da spec. 30 s foi considerado pouco: pediria a digital a toda hora no atendimento |
| Celular sem bloqueio de tela (sem PIN nem digital) | **Abre sem trava e mostra um aviso fixo**, para não deixar a Rosa sem o app |
## Decisões fechadas em 20/12/2026 (Allan)

| Item | Decisão | Observação |
| --- | --- | --- |
| Quando travar | **5 minutos fora do app** | Não estava entre as opções originais (0 s, 30 s, 1 min); foi escolha do Allan |
| Celular sem bloqueio de tela | **Abre sem trava**, com aviso fixo | Evita deixar a Rosa sem o app |

Pendente (fora deste ADR): o CA-13.2 da spec ainda diz "sempre que o app é fechado ou vai para segundo
plano" e "30 s" de aviso; a spec precisa ser ajustada pelo `software-engineer`.

## Opções consideradas

| Opção | Por que não |
| --- | --- |
| WebAuthn (digital) dentro da `WebView` | Suporte irregular no WebView e exige o domínio certo; a tela nativa é mais simples e igual à dos bancos |
| Digital no lugar da senha | Quebra o ADR-0012 (login e senha); a digital só vê o celular, não identifica a pessoa para o servidor |
| Chave criptografada aberta pela digital | O ADR-0002 decidiu confiar na tela de bloqueio; criptografia do app ficou de fora |
| Biblioteca androidx.biometric | Obriga a usar Gradle, que o projeto não usa |

## Consequências

**Boas:** experiência igual à de app de banco; sem servidor, sem chave, sem biblioteca; funciona sem
internet.

**Ruins / riscos:**
- Só vale no app Android. No iPhone (acesso pelo navegador) não há essa trava; fica para um ADR novo se
  o iPhone entrar.
- Quem tiver o celular desbloqueado e a digital cadastrada de outra pessoa entra. É o mesmo nível dos
  apps de banco e depende de o Android estar bem configurado.
- A tela nativa do Android varia por fabricante; testar em pelo menos dois aparelhos antes da entrega.
