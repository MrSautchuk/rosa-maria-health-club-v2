# Relatório de segurança: Rosa Maria Health Club

Data: 24/12/2026. Documento para o estúdio.

**Situação geral:** as correções estão feitas no código, mas **ainda não foram publicadas no servidor**. Nada disso vale para o uso real até o deploy e a instalação de um aplicativo Android novo.

## 1. O que foi verificado

- Auditoria **somente de código**, feita em 24/12/2026.
- Foram encontrados **30 pontos de atenção**: 3 de risco alto, 12 de risco médio, 9 de risco baixo e 6 informativos.
- Não foi feito teste de invasão. Ele depende de autorização por escrito, com escopo, período e ambiente de teste definidos (ver `docs/seguranca/autorizacao-pentest.RASCUNHO.md`).

## 2. O que foi corrigido (no código, ainda não publicado)

**Risco alto**

- **A1:** limite de tentativas de login e tamanho máximo para os dados enviados.
- **A2 e M12:** atualização de bibliotecas com falhas conhecidas (express, react-router e outras).
- **A3:** o Android não copia mais os dados do aplicativo para a nuvem do próprio aparelho.

**Risco médio**

- **M1:** aparelho desativado ou excluído é desconectado na hora.
- **M2:** bloqueio temporário da conta depois de erros seguidos de senha.
- **M3:** o servidor só confia nos cabeçalhos do proxy quando está atrás dele, em produção.
- **M4:** pedidos de alteração vindos de outro site são recusados.
- **M6:** a cópia do banco feita antes de cada atualização tem pasta restrita, no máximo 3 cópias e apagamento após 7 dias.
- **M7:** o navegador não guarda mais em cache dados de saúde, de administração e de backup.
- **M9:** o aplicativo Android não usa mais tráfego sem criptografia.
- **M10:** a verificação automática de segurança (auditoria de bibliotecas, busca de senhas no código, análise do código) roda a cada alteração. Ainda não bloqueia a publicação (ver seção 4).
- **M12:** ver a nota sobre M12 no fim deste relatório.

**Risco baixo (B2 a B8)**

- Ajustes de limites de login, proteção de origem, envio de arquivos, configuração de produção, o pacote do aplicativo Android, a tela do Android, e as permissões dos arquivos do servidor. *A lista exata de cada código deve ser conferida pelo Allan com o quadro original da auditoria.*

**Informativo**

- **I3:** o servidor de desenvolvimento só responde neste computador.

## 3. O que ficou como risco aceito

Alguns pontos foram mantidos de propósito, com motivo e mitigação registrados. Veja `docs/seguranca/riscos-aceitos.md`. Em resumo:

- Dados de saúde gravados sem criptografia no arquivo do banco, protegidos pelo disco e pelas permissões do servidor (M5).
- Token do aparelho sem data de validade, protegido pela revogação (M8).
- Sessão de 30 dias sem expiração por inatividade no servidor, com trava de 15 minutos no computador (B1).
- Todo personal vê todos os alunos, enquanto o estúdio tiver uma profissional (I4).
- O login troca o profissional vinculado ao aparelho (B9).
- Aplicativo Android público, sem segredos dentro (I1).
- Servidor de entrada compartilhado com outros sites (I2).
- Cookie seguro depende do cabeçalho do proxy (I6).

## 4. O que ficou pendente

- **M11, consentimento para dados de saúde:** a caixa de consentimento e a política de privacidade estão prontas no código, mas **aguardam a aprovação do Allan e a revisão jurídica**. Além disso, o servidor ainda não grava a data e a versão do texto aceito.
- **Verificação automática (Gitleaks, Semgrep e ZAP):** ainda não bloqueiam a publicação.
- **Proteção de tela no aplicativo Android (FLAG_SECURE):** aguarda decisão do estúdio. Ela impede capturas de tela das fichas.
- **I5, imagem de divulgação com nome de pessoa na raiz do repositório:** aguarda decisão.
- **Teste de invasão:** só acontece com autorização por escrito, assinada pelo estúdio.
- **Cópia de segurança na nuvem:** foi configurada em 24/12/2026, mas o primeiro backup agendado e um teste de restauração ainda não foram conferidos. Até lá, não conte com ela como saída de emergência.
- **Plano de vazamento:** `docs/seguranca/plano-de-vazamento.md`, a confirmar com assessoria jurídica.

## 5. Próximos passos

1. Revisar este relatório, a política de privacidade e o texto de consentimento.
2. Aprovar ou ajustar os textos e as decisões de risco aceito.
3. Gerar e instalar um APK Android novo, e publicar a versão corrigida no servidor.
4. Depois do deploy, conferir o funcionamento em cada tela alterada.

---

**Nota sobre M12:** o código de referência tem M12 em dois commits, um de dependências e outro de redirecionamento e cache. Este relatório usa o mesmo número para as dependências, como foi pedido. *Conferir com o quadro original da auditoria.*

## 6. Teste de invasão (pentest)

Um pentest foi feito em 29/12/2026 numa cópia local, com dados falsos, e não encontrou falha crítica. Os resultados, os achados P-01 a P-06 e as pendências estão em `docs/seguranca/relatorio-pentest.md`. Os riscos aceitos dele (P-01 e P-02) estão em `docs/seguranca/riscos-aceitos.md`.
