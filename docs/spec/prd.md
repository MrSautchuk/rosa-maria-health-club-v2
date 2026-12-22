# PRD — Rosa Maria Health Club: robustez em ambientes imprevisíveis

Consolida `visao.md`, `requisitos-funcionais.md`, `regras-de-negocio.md`,
`requisitos-nao-funcionais.md`, `ameacas-e-dados-sensiveis.md`, `riscos-e-mvp.md` e `glossario.md`.
Em caso de divergência, valem os arquivos de origem.

## Problema

O protótipo supõe computador sempre no estúdio, rede estável e configurações padrão. Na prática, o
computador (notebook do Léo) sai do estúdio, o celular da Rosa pode ser qualquer um, a rede falha e não
há login nem cópia de segurança fora do computador.

## Solução

1. **Celular independente** (RF-11): a Rosa vê agenda e treinos e marca presença, falta e treino feito
   sem o computador; as marcações ficam guardadas sem prazo e sobem sozinhas quando os dois se
   encontram. Conflitos: vale a mais recente, com as duas versões sinalizadas (RF-12, RN-01).
2. **Código de acesso** (RF-13): `RM-` + 6 números gerado pelo sistema, bloqueio conforme RN-11 (computador 15 min; celular após 5 min fora do app, com digital; revisado em 20/12/2026: login e senha, ADR-0012),
2. **Código de acesso** (RF-13): `RM-` + 6 números gerado pelo sistema, bloqueio conforme RN-11 (computador 15 min; celular ao abrir do zero e após mais de 5 min fora, com digital ou PIN/padrão do aparelho, revisado em 20/12/2026 pelo ADR-0009; antes: ao fechar e após 5 min, com digital),
   conferido offline, espera crescente após 5 erros; código de recuperação longo guardado pelo Allan.
3. **Backup diário por e-mail** (RF-14): sem fotos, criptografado, no horário escolhido, recuperado ao
   ligar se perdeu o horário, alerta com código de erro desde a primeira falha.
4. **Atualização por pendrive** (RF-15): cópia antes, dados preservados, volta automática se falhar.
5. **Central de notificações** (RF-17) e **falta com sugestão de remarcação** (RF-18, RN-09): "Aluno X
   faltou, remarcar?", com até 3 melhores horários e a agenda em vermelho (lotado) e verde (vaga).
6. **Exercício por exercício** (RF-19, RN-12): caixa em cada exercício, riscado ao marcar; treino
   realizado quando todos estão marcados. Sai o botão "Marcar treino como realizado".
7. **Desbloqueio por digital** no celular (CA-13.7, RN-11): bloqueia após 5 min fora do app (ADR-0009).
7. **Desbloqueio pelo celular** (CA-13.7, RN-11, revisado em 20/12/2026 pelo ADR-0009): digital ou PIN/padrão do aparelho; trava ao abrir do zero e após mais de 5 min fora. ~~**Desbloqueio por digital** no celular (CA-13.7, RN-11): bloqueia ao fechar e após 5 min.~~
8. **Matriz de ambientes** (RNF-01 a RNF-06): Android 10+/iOS 16.4+, Windows 10/11 Chrome/Edge,
   animações desligadas, zoom 200%, fonte grande, modo escuro, alto contraste, economia de bateria,
   rede instável, IP mudando, antivírus.

## Usuários

Rosa é a única usuária: no computador (cadastros e gestão) e no celular (atendimento).

## Fora do escopo

Planilha/CRM do Léo, internet/nuvem, cadastros offline no celular, backup de fotos, novas
funcionalidades de negócio, perfis e contas de aluno.

## Verificação

Testes escritos antes do código para cada combinação da matriz e para os cenários de rede (computador
desligado, Wi-Fi caindo no meio de uma marcação, conflito, backup falhando). Teste final do Allan no
estúdio, com o celular real da Rosa, por roteiro de aceite.

## Rastreabilidade

| Requisito | Regras | Não funcionais | Ameaças |
| --- | --- | --- | --- |
| RF-11 | RN-02, RN-03 | RNF-04, RNF-05, RNF-07, RNF-08, RNF-09 | A2 |
| RF-12 | RN-01 | RNF-05, RNF-10 | — |
| RF-13 | RN-04, RN-05, RN-11 | RNF-SEG-01, 02, 03, 05 | A1, A2, A5 |
| RF-14 | RN-06, RN-07, RN-08 | RNF-15, RNF-SEG-04, 05 | A3, A4 |
| RF-15 | RN-06 | RNF-11, RNF-SEG-07 | A7 |
| RF-16 | RN-06 | RNF-06, RNF-14 | — |
| RF-17 | RN-06, RN-08 | RNF-13 | — |
| RF-18 | RN-09, RN-E1, RN-E3 | RNF-13 | — |
| RF-19 | RN-12, RN-E2, RN-E5 | RNF-13 | — |
| RF-01…RF-10 | RN-E1…RN-E8 | RNF-01…RNF-03, RNF-13 | — |
