> **HISTÓRICO — apresentação da aprovação 3 (29/11/2026).** Superada em parte pelas decisões de 20–22/12/2026: código de acesso (ADR-0012), backup por e-mail (ADR-0014), rede local e certificado (ADR-0013), trava do celular (ADR-0009 e ADR-0015). Não usar como fonte de decisão.

# Aprovação 3 — telas novas da rodada "robustez"

Projeto: Rosa Maria Health Club · Etapa 3 (UI/UX) · 29/11/2026 · para o Allan aprovar.
Aprovações anteriores: 1 (spec) e 2 (stack, Opção A), ambas em 29/11/2026.

## O que foi feito

Telas novas e alteradas desta rodada, **dentro da identidade que já existe** (`DESIGN.md`: preto e
dourado, letreiro em caixa alta, anilhas, cantos vivos). Nenhuma cor, fonte ou componente novo de
identidade: tudo sai de `src/styles/tokens.css`. Nenhuma imagem nova foi necessária (só ícones
Lucide, que o projeto já usa), então não há espaço reservado de foto a pedir ao cliente.

## Como ver

1. **Protótipo clicável:** abrir `docs/design/prototipo/index.html` no Chrome ou Edge (duplo clique;
   funciona sem internet). Código da demonstração: `RM-482915`. Os botões tracejados "Simular" só
   mostram estados (computador fora, falha de backup etc.).
2. **Wireframes** de todas as telas (inclusive as que não estão no protótipo): `docs/design/wireframes/telas-rodada-2.md`.
3. **Fluxos** com o requisito de cada passo: `docs/design/fluxos.md`.
4. **Textos da interface** (todas as frases, erros e botões): `docs/design/textos-da-interface.md`.

| Tela | Protótipo | Wireframe | Requisito |
| --- | --- | --- | --- |
| Abrir o celular com digital ou código, espera após erros | tela 1 | W04, W05 | RF-13, RN-04, RN-11 |
| Atendimento exercício por exercício + conectado/sem computador + "aguardando envio" | tela 2 | W07, W08 | RF-19, RF-11 |
| Avisos do celular ("Há X marcações… não enviadas") | tela 3 | W07b | RF-17 |
| Lançar avaliação no celular | tela 4 | W09 | CA-11.7 |
| Primeira configuração com os dois códigos (uma vez só) | tela 5 | W01, W02 | CA-13.1 |
| Sistema travado no computador, espera, aviso antes de travar | tela 6 | W03, W16 | RF-13, RN-11 |
| Central de avisos do computador | tela 7 | W07c | RF-17 |
| Marcação para conferir (conflito com as duas versões) | tela 8 | W10 | RF-12, RN-01 |
| "Ana Souza faltou, remarcar?" com 3 sugestões e agenda vaga/lotado | tela 9 | W11 | RF-18, RN-09 |
| Configurações › Backup + faixa de alerta com código | tela 10 | W12 | RF-14, RN-08 |
| Redefinir com o código de recuperação; trocar código | — | W02 (variante), F4 | CA-13.5, CA-13.6 |
| Restaurar backup num computador novo | — | W14 | CA-14.6 |
| Celular não acha o computador (NET-) | tela 2 (Simular) | W15 | CA-16.4 |
| Atualização concluída / voltou à versão anterior; disco cheio | — | W17, T-12.11 | RF-15, RF-16 |

## Destaques do desenho

- **Exercício por exercício:** a linha inteira é o botão; marcado fica riscado e esmaecido mas legível
  (6,0:1, a spec pede 4,5:1); selo "2/4 exercícios" vira "Treino realizado" sozinho. O botão "Marcar
  treino como realizado" saiu.
- **Sem o computador:** linha fixa no topo do celular ("Sem o computador · última vez hoje às 07:58"),
  "aguardando envio" escrito em cada marcação e número no sino. Quando o computador volta, envia
  sozinho e avisa "4 marcações enviadas ao computador."
- **Remarcar:** as 3 melhores sugestões no topo com o motivo ("Mesmo horário de sempre"); na agenda,
  **Vaga** em verde sutil e **Lotado** em vermelho, sempre com ✓/✕, palavra e número (2/4).
- **Alerta de backup:** faixa vermelha no topo de todas as telas do computador, com o texto exato
  pedido ("Alerta, estamos enfrentando problemas ao realizar o backup | Cód. de erro BKP-101"). Não
  fecha; some sozinha depois de um backup bom.

## Resumo das revisões

| Revisão | Resultado | Arquivo |
| --- | --- | --- |
| Usabilidade (Nielsen, Shneiderman, Norman, Hick, Fitts, Miller, Jakob, Gestalt, Tesler, Doherty, Von Restorff, pico-fim) | 75 passa, 0 falha; 5 itens corrigidos durante o desenho | `docs/design/revisao-usabilidade.md` (seção "Rodada 2") |
| Acessibilidade WCAG 2.2 AA | 32 passa, 0 falha, 1 n.a.; 4 corrigidos; 2 com requisito para o front | `docs/design/revisao-acessibilidade.md` |

Nenhuma tela reprovada. Principais correções: aviso antes de travar (WCAG 2.2.1), borda da caixa de
exercício com contraste (era 1,7:1, agora 7,0:1), contagem de espera que o leitor de tela anunciava a
cada segundo, grade da agenda que estourava em notebook, "senha de app" trocada por linguagem simples.

## Decisões de desenho para o Allan confirmar (não mudam requisito)

1. **Aviso antes de travar:** 60 s antes no computador e 30 s antes no celular, com "Continuar
   usando". Exigido pelo WCAG 2.2.1; o tempo de bloqueio de RN-11 não muda.
2. **Códigos na primeira configuração:** sem botão "copiar" e sem "imprimir"; a Rosa só segue depois
   de marcar "Anotei os dois códigos e vou entregar o de recuperação ao Allan".
3. **Horário lotado** na tela de remarcar é clicável com confirmação (mesma regra RN-E1 de hoje).
4. **Falta marcada no celular:** aviso curto "Falta registrada. O computador vai lembrar você de
   remarcar." (a remarcação continua só no computador).
5. **Digital:** depois do primeiro desbloqueio com código, o celular pergunta "Quer abrir com a
   digital?" (Usar a digital / Agora não).

## Decisões do Allan (aprovação 3, 29/11/2026)

1. Aviso antes de travar confirmado, mas só para o bloqueio **por falta de uso**. No dia a dia a Rosa
   bloqueia a tela do celular antes; tela bloqueada ou app em segundo plano trava o app e pede a
   digital de novo.
2. Códigos com botão **Copiar** em cada um (sem imprimir). A caixa "Anotei os dois códigos" continua.
3. Horário lotado clicável com confirmação: confirmado.
4. Aviso da falta no celular: confirmado.
5. Pergunta "Quer abrir com a digital?": confirmada.
- Senha do e-mail de backup: **só o Allan**. O link "Trocar" pede o código de recuperação.
- Nome do celular: automático pelo modelo, com opção de renomear no computador.
- RNF-07 passa a 3 s do toque no ícone até o atendimento, contando o desbloqueio.
- Novo CA-17.4: aviso "não sincroniza há 3 dias" no computador e no celular.

### Ajustes aplicados (ui-ux-specialist, 29/11/2026)

- Copiar nos dois códigos (W02 e variante), "Copiado ✓" por 2 s, leitor anuncia "Código copiado.".
- Celular trava na hora ao ir para segundo plano ou ao bloquear a tela; aviso de 30 s/60 s só por
  falta de uso (W04, W05, W16, F3).
- "Trocar" a senha do e-mail pede o código de recuperação antes (W12b, F11).
- Configurações › Celular com nome automático e "Renomear" (W13, F13).
- Avisos de 3 dias no computador e no celular (W07b, W07c, T-07.11, T-07.12).
- RNF-07 de 3 s com tela travada leve (`pacote-front.md` §6).
- Wireframes W06 (recuperação) e W13 (celulares) completam a numeração W01–W17.
- Protótipo com os ajustes (Copiar, Simular "Bloquear a tela", "4 min 30 s sem toque", "3 dias sem
  enviar", Trocar a senha, aba Celular com Renomear). Revisões: 0 falhas (seções "Ajustes da aprovação 3").
- Pacote para o front: `docs/design/pacote-front.md`.

## Pendências

- **Teste com a Rosa (5 min) antes do front:** roteiro pronto em `docs/design/teste-com-usuario.md`;
  o Allan conduz e anota; eu ajusto o que confundir.
- **Códigos de erro** nos textos são ilustrativos (`BKP-101` é o exemplo de RN-06; os outros seguem
  as faixas de `padroes.md`). Trocar pelos da lista `docs/suporte/codigos-de-erro.md` (card #26).
- **Pacote para o front:** feito (`pacote-front.md`). Há 5 lacunas de contrato para o tech-lead (§10 do pacote).
- Teste com leitor de tela real e axe: fica com o QA na tela implementada.

## Perguntas para o Allan

1. Aprova as 5 decisões de desenho acima (em especial o aviso 60 s/30 s antes de travar)?
2. Quer oferecer "Imprimir os códigos" na primeira configuração? Recomendo **não** (o papel impresso
   pode ficar esquecido na impressora); anotar à mão é mais seguro.
3. "Senha do e-mail" do backup: a Rosa pode trocar (link "Trocar") ou só você na instalação? Se só
   você, o link sai e fica só "Configurada pelo Allan".
4. Nome do celular que aparece no conflito ("Feita no celular (Galaxy da Rosa)"): o sistema usa o
   modelo do aparelho ou você digita um nome ao conectar o celular?
