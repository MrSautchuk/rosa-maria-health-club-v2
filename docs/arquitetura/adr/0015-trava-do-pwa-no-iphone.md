# ADR-0015: Trava do PWA no iPhone (e no Android pelo navegador)

**Status:** ACEITO (decisão do Allan em 21/12/2026) · **Data:** 21/12/2026 · **Requisitos:** CA-13.2 (trocado
nesta parte: ver Contexto, 5 minutos fora em vez de trava imediata ao ir para o segundo plano),
CA-13.7, RN-11, RNF-SEG-01, RNF-SEG-03, CA-17.5 · **Relacionados:** ADR-0009 (referência cruzada, a
trava nativa do Android), ADR-0002 (dados no celular, sem criptografia do app), ADR-0012 (login e senha)

## Contexto

- O app é um PWA React. O mesmo código roda no navegador do iPhone, no navegador do Android e dentro da
  casca Android (`MainActivity.java`, `WebView` com user agent `RosaMariaMobileApp/1.0 (Android)`).
- O ADR-0009 previa a trava pela digital **na casca nativa** do Android (`BiometricPrompt`). O iPhone não tem
  casca: fica sem trava. Decisão do Allan (21/12/2026): o iPhone deve ter **tudo** o que o Android tem, sem
  distinção. Por isso a trava passa a ser feita **no próprio PWA**, valendo para iPhone e Android pelo navegador.
- O que o Java fazia de nativo e precisa ser replicado: a trava ao abrir do zero e ao voltar depois de mais de
  5 minutos fora (RN-11, CA-13.2), com desbloqueio pela biometria ou pelo código do aparelho, e a cópia local
  apenas **trancada**, nunca apagada.
- O ADR-0009 deixou "quando travar" como escolha a decidir (sugestão de 30 s). A decisão de 29/11/2026
  (RN-11, CA-13.2) é **5 minutos** e prevalece sobre a sugestão de 30 s.

## Decisão

1. **Trava por WebAuthn local.** O PWA usa uma credencial de **plataforma** (`authenticatorAttachment:
   'platform'`) com `userVerification: 'required'`. O aparelho pede Face ID, Touch ID ou o código do iPhone
   (no Android pelo navegador: a digital ou o PIN/padrão). Funciona no Safari do iPhone (iOS 16 ou mais) e no
   Chrome do Android.
2. **Sem verificação no servidor.** Não há endpoint nem chave no servidor para a trava. O desafio
   (`challenge`) é aleatório e gerado no aparelho; a resposta não é validada por ninguém. Isto tem a mesma
   força do `BiometricPrompt` local do ADR-0009: é uma **trava de conveniência e privacidade** contra quem pega
   o celular já desbloqueado e abre o app. **Não é proteção contra malware** nem contra quem tem a senha do
   sistema (a senha continua valendo no login, ADR-0012).
3. **Credencial criada no primeiro uso.** No primeiro desbloqueio, quando não há credencial guardada, o app
   cria a credencial (o próprio aparelho pede a biometria) e guarda o **id da credencial** em `localStorage`
   (chave `rm_lock_cred_v1`). Nos usos seguintes, o app pede a verificação com esse id. A credencial fica no
   aparelho; o servidor não recebe nada.
4. **Regra dos 5 minutos.** Medida pelo evento `visibilitychange`: ao ir para segundo plano, guarda a hora
   (`Date.now()` e `performance.now()`). Ao voltar, a trava acontece se **qualquer** das duas medidas passar de
   5 minutos (o maior dos dois tempos). `performance.now()` pode não contar com o aparelho suspenso; `Date.now()`
   pode mudar com o relógio; usar o maior evita os dois erros.
5. **Abrir do zero trava sempre.** Ao carregar a página (abrir o app pela Tela de Início ou pela aba nova),
   a trava aparece antes de qualquer dado. Depois de entrar com a senha ("Usar a senha"), a sessão é
   considerada desbloqueada até a página ser fechada ou recarregada.
6. **A tela trancada não renderiza dados.** Enquanto trancada, o app não monta as telas do sistema, a
   sincronização não roda e nenhum nome de aluno aparece. Só a tela "Sistema travado" com os botões.
7. **Botões.** "Desbloquear" (pede a biometria/código do aparelho). "Usar a senha" volta ao login **sem apagar
   nada** (não chama `logout`, não limpa a cópia nem a fila: a cópia só fica trancada, ADR-0002 §10).
8. **Fallback sem biometria nem código.** Se o aparelho não tiver nenhum bloqueio de tela, o app **abre sem
   trava** e mostra um aviso fixo: "Este celular não tem digital nem código de tela. O app abre sem trava.
   Ative um código de tela nas configurações do aparelho." Igual ao Android sem bloqueio de tela (ADR-0009).
9. **Como saber se o aparelho tem código de tela.** O navegador não diz isso diretamente. O app consulta
   `PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()`; se responder que não, abre sem trava.
   Se a verificação falhar **e** essa consulta disser que há biometria/código, a falha é tratada como cancelamento
   (a tela continua trancada e oferece "Desbloquear" de novo e "Usar a senha"). A falha de `userVerification`
   é o sinal de que o aparelho não tem o que pedir.
10. **Pelo aparelho, não pela largura da tela.** A trava vale quando o navegador é de iPhone, iPad, iPod ou
    Android (o mesmo critério de `detectPlatform`). Girar o iPhone não tira a trava, e um computador com janela
    estreita não trava. No computador a trava não muda: este ADR não cria trava por WebAuthn lá (a regra de
    15 minutos do computador, RN-11, segue como está). **Não se ativa dentro da casca Android** (user agent com
    `RosaMariaMobileApp`), para não travar duas vezes: a casca continua com a trava nativa do ADR-0009.
11. **Aviso de instalação no iPhone.** Só no Safari do iPhone e fora do modo app instalado (`display-mode:
    standalone` e `navigator.standalone` falsos). Texto curto: "Instale o app: toque em Compartilhar e depois em
    Adicionar à Tela de Início." Não aparece no Chrome/Firefox do iPhone (não instalam PWA) nem no app instalado.
12. **Digital entre logins (decisão do Allan, 21/12/2026).** Depois do 1º login com senha, a digital abre o app
    (trava local deste ADR). A senha só volta quando o acesso vence (a cada 30 dias, ADR-0012) ou o aparelho é revogado.
13. **Casca Java opcional (decisão futura).** Como o PWA passa a cobrir Android e iPhone com a mesma trava, a
    casca Java `android/` deixa de ser necessária. Ela **não é removida** nesta decisão: fica para decisão futura
    do Allan.

## Limites do iOS (registrados para não surpreender)

- Instalar só pela Tela de Início (Safari, Compartilhar). Não há `beforeinstallprompt` nem botão de instalar.
- Sem Background Sync: a fila só envia com o app aberto (ADR-0002 §3). Já era o caso e não muda.
- O sistema pode **limpar o armazenamento** de PWA que fica muito tempo sem uso no Safari. Por isso a cópia
  local é só um cache: a fila pendente pode se perder se o iOS limpar antes do envio. O app avisa o número de
  pendências (ADR-0002, consequências).
- Não há como detectar com certeza se existe código de tela (decisão 9).
- A credencial de plataforma pode ser apagada pelo aparelho (ex.: redefinir o Face ID). Nesse caso a
  verificação falha e a Rosa usa "Usar a senha". Ao entrar com a senha depois de uma tentativa de trava que
  falhou, o app esquece o id guardado; o próximo desbloqueio cria a credencial de novo. O usuário do WebAuthn
  é fixo, então a credencial nova substitui a antiga no aparelho. Não há botão "esquecer a digital".
- Girar o aparelho ou mudar a largura não muda a trava (decisão 10).
- A trava desmonta as telas. Texto digitado e ainda não salvo some ao travar: o que já foi marcado
  (presença, exercício, avaliação) está na fila e não se perde, mas um rascunho de formulário não é guardado.
  Hoje não há rascunho guardado; é um limite conhecido a decidir.
- Enquanto a tela está trancada, a sincronização também fica parada: a fila só sobe depois do desbloqueio.
  Na casca Android a trava nativa só cobre a tela, então a sincronização continua como antes. Pergunta ao
  Allan: deve continuar sincronizando com o aparelho trancado?
- O iOS pode fechar um PWA em segundo plano antes de 5 minutos. Ao reabrir, conta como "abrir do zero" e a
  trava aparece (é o comportamento seguro).
- Na 1ª instalação o iOS pede a biometria só ao criar a credencial; por isso o primeiro desbloqueio cria a
  credencial e já abre o app.

## Opções consideradas

| Opção | Por que não |
| --- | --- |
| Verificar a assinatura da credencial no servidor | Exigiria guardar chave pública e rota nova; a trava é de conveniência (mesma força do ADR-0009) e o servidor não tem como saber o que o aparelho fez |
| Código de acesso de 6 números para abrir | Já existe para o computador (ADR-0003); no celular a Rosa pediu digital/código do aparelho, não mais um código |
| Trava só para iPhone | Viola a decisão do Allan (paridade) e duplicaria a regra |
| Chave criptografada aberta pela biometria | ADR-0002 §10: o app não criptografa os dados locais; a tela do aparelho é a barreira |
| Bloquear pelo `visibilitychange` sem WebAuthn | Não pede nada; a trava precisa de confirmação do aparelho |

## Consequências

**Boas:** uma só regra para iPhone e Android pelo navegador; nada novo no servidor; sem biblioteca nova; a
regra de tempo é uma função pura, testada sem navegador (`shared/domain/app-lock.js`).

**Ruins / riscos:**
- Não protege contra malware nem contra quem sabe a senha do sistema (mesmo limite do ADR-0009).
- O comportamento do Face ID, do cancelamento e da falha varia por versão do iOS e do Chrome: validar num
  iPhone real antes da entrega (Safari iOS atual, iOS anterior e Chrome Android).
- Se o iOS limpar o armazenamento, a credencial local some junto: o próximo uso cria outra.

## Como validar

- Teste de regra pura (`tests/app-lock.test.js`): tempo de 5 minutos, abrir do zero, Safari sem instalação,
  Chrome do iPhone, app instalado, casca Android.
- Num iPhone real (fora do teste automático): abrir do zero trava; sair por 5 min trava; por 1 min não trava;
  cancelar a digital mantém a tela; "Usar a senha" volta ao login sem apagar a cópia; aviso de instalação só
  no Safari.
