# Pendências de decisão do Allan

Lista única das decisões que ainda não foram tomadas, extraídas da auditoria de documentos (#133, 23/12/2026). Cada item também aparece no texto onde está, marcado como `[DECISÃO PENDENTE DO ALLAN: ...]`. Nenhuma destas decisões foi inventada: o texto atual apenas registra a dúvida.

## Atualização e infraestrutura

1. **Atualização do sistema na nuvem.** Pendrive descartado; qual caminho usar? (RF-15, RNF-11, RNF-SEG-07, `fluxos.md` F12, `pacote-front.md` #36)
2. **Custo recorrente do Cloudflare R2.** Aceitar a cobrança mensal? (RNF-12)
3. ~~**Dockerfile:** manter ou remover? (RNF-12)~~ **Resolvido em 23/12/2026 (Allan): removido.**
4. **Hospedagem do backup e status do ADR-0014.** Confirmar que o R2 é a hospedagem definitiva. (RN-07, RNF-15)
5. **ADR-0013** é temporário? Confirmar antes de tratar como definitivo.

## Alertas

6. **Alerta de disco:** 1 GB ou 1 GB ou 10% livre? Hoje o código usa só 1 GB; a decisão (r. 9 de 22/12) diz "menos de 1 GB ou 10%". (`painel-administrativo.md`, CA-16.2, checklist, `pacote-front.md` §13.9)
7. **Alerta por e-mail ou só no painel?** Decisão (f) diz só painel; confirmar se e-mail fica de fora. (`painel-administrativo.md` §Alerta, RNF-15)
8. **Alertas no celular com o app fechado.** Resposta de 22/12: só com o app aberto agora; confirmar que segue assim.

## Sessão e acesso

9. **Duração da sessão do painel administrativo.** (`painel-administrativo.md` L59, `pacote-front.md` §13.3)
10. **Quais ações exigem conexão** (CA-11.5, T-00.3, `fluxos.md` F6). Confirmar a lista.
11. **Desbloqueio do celular:** a senha continua como alternativa à digital (ADR-0015)? Confirmar.
12. **O que o celular apaga da tela e da memória ao travar**, e o que fazer se a cópia local sumir. (`pacote-front.md` §6, ADR-0002)
13. **Senha: tamanho mínimo 8 ou 16 caracteres.** O portal da nutricionista diz 8 e outro trecho diz 16; unificar. (`designs/portal-nutricionista-evolucao.md`)
14. **Prefixo `RM-` dos códigos** (portal) ou novo padrão? (`designs/portal-nutricionista-evolucao.md`)
15. **Rota pública de anamnese** `/public/anamnesis/{token}`: manter? (A8, RNF-SEG-08, portal Alternativa D)
16. **`POST /sync/push` sem sessão** (A9, RNF-SEG-09): confirmar se é aceitável ou se exige sessão.

## Textos e erros

17. **ERRO-500 fora do catálogo RN-06.** Criar código próprio ou manter? (T-19.9, T-19.15, T-19.16, `fluxos.md` F15, `pacote-front.md` W18)
18. **Textos a aprovar:** T-02.2, T-02.3, T-19.17 (exclusão de usuário) e T-19.18, redigidos em 22/12. Aprovar redação.
19. **T-15.1** (aviso de falta de conexão): aprovar a proposta.
20. **T-00.3** (texto de ação indisponível sem conexão): aprovar.
21. **T-24 "avisamos você"** e **T-25 botão "Sair" na tela de erro:** definir texto e comportamento da cópia local.
22. **Retenção de logs:** 90 ou 180 dias? (T-23 diz 90; T-20.6 e T-21.6 dizem 180)
23. **Retenção de backup:** 30 dias (RN-07 atual). Confirmar.

## Exclusões

24. **Excluir treino:** digitar o nome também? (`pacote-front.md` §13.11)
25. **Exclusão de usuário:** T-19.17 digita o usuário; confirmar (decisão de 22/12 já registrada, só falta aprovar o texto, item 18).

## Códigos de erro (test-engineer, handoff de 29/11)

26. **Seis perguntas do test-engineer** em `docs/handoff/2026-11-29-test-engineer-para-backend-specialist.md`. Respostas pendentes; o handoff é histórico.
27. **Códigos novos fora do catálogo de 21 códigos:** BKP-202, AUTH-429, UPD-301. Criar ou remover?

## Dados e InBody

28. **Layout da planilha InBody e calibração LookinBody** (`portal-nutricionista-evolucao.md` L50). Confirmar colunas e calibração.

## Testes com a Rosa

29. **Teste de 5 minutos com a Rosa** no W18 (Pessoa/teste, `teste-com-usuario.md`). Agendar ou dispensar.

## Painel administrativo

30. **Cards de a desenhar (W18 a W22):** o wireframe ainda não existe. Desenhar antes da implementação do painel.
