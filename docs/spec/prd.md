# PRD — Rosa Maria Health Club: robustez em ambientes imprevisíveis

Consolida `visao.md`, `requisitos-funcionais.md`, `regras-de-negocio.md`,
`requisitos-nao-funcionais.md`, `ameacas-e-dados-sensiveis.md`, `riscos-e-mvp.md` e `glossario.md`.
Em caso de divergência, valem os arquivos de origem.

> Revisão 20/12/2026: sistema na nuvem (Oracle, HTTPS), login por usuário e senha com três papéis, backup
> criptografado no Cloudflare R2. Itens de rede local, IP, pendrive e backup por e-mail foram superados.

## Problema

O protótipo supôs um computador sempre ligado, rede estável e configurações padrão. Na prática, a Rosa
usa o celular em qualquer modelo, a internet falha no meio do atendimento e, antes da nuvem, não havia
login nem cópia de segurança fora do computador.

## Solução

1. **Celular independente** (RF-11): a Rosa vê agenda e treinos e marca presença, falta e treino feito
   sem conexão; as marcações ficam guardadas sem prazo e sobem sozinhas quando a conexão volta.
   Conflitos: vale a mais recente, com as duas versões sinalizadas (RF-12, RN-01).
2. **Login por usuário e senha** (RF-13, ADR-0012): senha provisória gerada pelo sistema e troca no primeiro
   acesso; papéis personal, nutricionista e administrador (superuser). Bloqueio conforme RN-11: no computador
   após 15 min sem uso; no celular, ao abrir do zero e após mais de 5 min fora, com digital (ADR-0015) ou
   PIN/padrão do aparelho (ADR-0009). Espera crescente após 5 erros (RN-04).
3. **Backup diário criptografado** (RF-14, ADR-0014): banco e fotos dos alunos, enviados ao Cloudflare R2 no
   horário escolhido, retenção de 30 dias, alerta no painel admin desde a primeira falha, com código de erro.
4. **Atualização segura** (RF-15): cópia antes, dados preservados, volta automática se falhar. O caminho de
   atualização na nuvem está **a definir pelo Allan**.
5. **Central de notificações** (RF-17) e **falta com sugestão de remarcação** (RF-18, RN-09): "Aluno X
   faltou, remarcar?", com até 3 melhores horários e a agenda em vermelho (lotado) e verde (vaga).
6. **Exercício por exercício** (RF-19, RN-12): caixa em cada exercício, riscado ao marcar; treino
   realizado quando todos estão marcados. Sai o botão "Marcar treino como realizado".
7. **Desbloqueio por digital** no celular (CA-13.7, ADR-0015): digital (WebAuthn) em iPhone e Android pelo
   navegador; senha como alternativa.
8. **Matriz de ambientes** (RNF-01 a RNF-06): Android 10+/iOS 16.4+, Windows 10/11 Chrome/Edge,
   animações desligadas, zoom 200%, fonte grande, modo escuro, alto contraste, economia de bateria,
   conexão instável e acesso público em HTTPS.

## Usuários

Três papéis: **personal** (Rosa, no computador para cadastros e gestão e no celular para o atendimento),
**nutritionist** (nutricionista, acompanhamento de avaliações e laudos) e **superuser** (Allan, administrador,
painel `/admin`).

## Fora do escopo

Planilha/CRM do Léo, cadastros offline no celular, backup de fotos de exercícios, novas
funcionalidades de negócio, contas de aluno. O SaaS multi-estúdio é outro projeto, pausado.

## Verificação

Testes escritos antes do código para cada combinação da matriz e para os cenários de rede (servidor
indisponível, conexão caindo no meio de uma marcação, conflito, backup falhando). Teste final do Allan no
estúdio, com o celular real da Rosa, por roteiro de aceite.

## Rastreabilidade

| Requisito | Regras | Não funcionais | Ameaças |
| --- | --- | --- | --- |
| RF-11 | RN-02, RN-03 | RNF-04, RNF-05, RNF-07, RNF-08, RNF-09 | A2 |
| RF-12 | RN-01 | RNF-05, RNF-10 | — |
| RF-13 | RN-04, RN-11 | RNF-SEG-01, 02, 03, 05 | A1, A2, A5 |
| RF-14 | RN-06, RN-07, RN-08 | RNF-15, RNF-SEG-04, 05 | A3, A4 |
| RF-15 | RN-06 | RNF-11, RNF-SEG-07 | A7 |
| RF-16 | RN-06 | RNF-06, RNF-14 | — |
| RF-17 | RN-06, RN-08 | RNF-13 | — |
| RF-18 | RN-09, RN-E1, RN-E3 | RNF-13 | — |
| RF-19 | RN-12, RN-E2, RN-E5 | RNF-13 | — |
| RF-01…RF-10 | RN-E1…RN-E8 | RNF-01…RNF-03, RNF-13 | — |
