# Plano de vazamento e incidente de segurança

Rascunho de 24/12/2026. Texto para o Allan e para o estúdio Rosa Maria Health Club. Revisão jurídica: **confirmar com assessoria jurídica**.

Este plano vale para qualquer situação em que dados de alunos (inclusive dados de saúde) possam ter sido vistos, copiados, alterados, apagados ou perdidos por quem não devia.

## 1. Quem é quem

| Papel | Quem | O que faz |
| --- | --- | --- |
| Controlador (decide o uso dos dados) | Estúdio Rosa Maria Health Club | Decide e faz as comunicações à ANPD e aos titulares (alunos). |
| Operador (cuida do sistema) | Allan (software house) | Conta o que aconteceu, contém o problema e registra o incidente. |
| Assessoria jurídica | A definir | Revisa as comunicações e confirma os prazos. **Confirmar com assessoria jurídica.** |

## 2. Quem avisa quem, e em quanto tempo

| Quando | Quem avisa | Para quem | Prazo |
| --- | --- | --- | --- |
| Qualquer suspeita (aluno reclama de dado errado, aparelho perdido, senha vazada, conta que não é de quem usa) | Quem percebeu | Allan | Na hora. |
| Confirmação de que houve incidente com dado pessoal | Allan | Estúdio (Rosa) | No mesmo dia da confirmação (prazo interno sugerido, não é prazo legal). |
| Comunicação à ANPD, se houver risco ou dano relevante | Estúdio, com apoio do Allan | ANPD (formulário eletrônico) | **3 dias úteis** a partir do momento em que se confirma que o incidente atingiu dados pessoais (Resolução CD/ANPD nº 15/2024, art. 6). Dados de saúde devem ser tratados como risco relevante. **Confirmar com assessoria jurídica.** |
| Aviso aos alunos afetados | Estúdio | Cada aluno afetado | **3 dias úteis** (Resolução CD/ANPD nº 15/2024, art. 9). Depois disso, mais **3 dias úteis** para declarar à ANPD que o aviso foi feito e por qual meio (art. 9, § 4º). **Confirmar com assessoria jurídica.** |
| Complemento à ANPD, se faltar informação | Estúdio | ANPD | Até 20 dias úteis após o primeiro protocolo. **Confirmar com assessoria jurídica.** |
| Registro do incidente | Allan (guarda) | Estúdio | Todo incidente entra no registro, comunicado ou não. Guarda por **pelo menos 5 anos** (art. 10). **Confirmar com assessoria jurídica.** |

Os prazos da Resolução contam em dias úteis. Se a confirmação acontecer numa sexta à tarde, a contagem começa na mesma sexta; conte com cuidado e registre a hora da confirmação.

## 3. Passos de contenção (primeiras horas)

Faça na ordem. Anote a hora de cada passo no registro (seção 6).

1. **Não apague nada.** Logs, tabelas de auditoria e a cópia do banco são provas. Não rode limpeza.
2. **Desconecte os aparelhos suspeitos.** No sistema, aba **Celulares** de Configurações, desconecte o aparelho (ele para de enviar e receber dados). Confirme o nome exato do botão na tela antes de agir.
3. **Encerre as sessões de navegador.** Pelo painel do superusuário, encerre as sessões dos usuários afetados. *Confirmar o nome exato do controle no painel, na aba Acesso.*
4. **Troque as senhas** dos usuários afetados e, se houver suspeita sobre a conta de superusuário, a dela também. Pelo painel, ou pelo `passwd` do `manage-users.js` (ver `deploy/oracle/LEIA-ME-DEPLOY.md`).
5. **Gire as chaves** se algum segredo tiver sido exposto: chaves de acesso ao armazenamento de cópias de segurança (variáveis `BACKUP_R2_*` no `.env` do servidor), segredo do próprio app e qualquer token de integração. Troque no servidor e reinicie o serviço.
6. **Se o servidor precisar parar,** pare o serviço (`sudo systemctl stop rosa`, ver `deploy/oracle/LEIA-ME-DEPLOY.md`) e mantenha o banco como está para a análise.
7. **Restaure o backup do R2 só se houve perda ou alteração de dados.** Vazamento não se resolve com restauração. **Atenção:** o R2 foi configurado em 24/12/2026, mas o primeiro backup agendado e um teste de restauração ainda não foram conferidos. Enquanto isso não for testado, não conte com essa cópia como saída segura.
8. **Avise o estúdio** com o que já se sabe: o que aconteceu, quais dados, quantos alunos, o que já foi feito.

## 4. Modelo de aviso ao aluno

> Assunto: Aviso sobre os seus dados no Rosa Maria Health Club
>
> Olá, [nome].
>
> No dia [data], identificamos [descrição curta e clara do que aconteceu, sem termos técnicos]. Os dados que podem ter sido afetados são [lista simples, por exemplo: nome, telefone, dados da ficha de saúde].
>
> O que já fizemos: [por exemplo: desconectamos o acesso suspeito, trocamos as senhas e corrigimos a falha].
>
> O que você pode fazer: [por exemplo: trocar sua senha, se usa a mesma senha em outro lugar; ficar atento a mensagens estranhas em seu nome].
>
> Você tem direito de pedir informações sobre os seus dados, a correção ou a exclusão deles. Para isso, fale com o estúdio pelo contato [contato do estúdio: A PREENCHER pelo Allan].
>
> Pedimos desculpas pelo ocorrido.
>
> Rosa Maria Health Club

Este modelo não substitui a revisão da assessoria jurídica.

## 5. O que comunicar à ANPD

O estúdio envia pelo formulário eletrônico da ANPD. O conteúdo mínimo exigido pela Resolução inclui: descrição do incidente, dados e titulares afetados, medidas tomadas e riscos possíveis, e os dados de contato do encarregado ou do estúdio. **Confirmar com assessoria jurídica.**

## 6. Registro do incidente

Preencha uma ficha para cada incidente. Guarde por pelo menos 5 anos.

| Campo | Resposta |
| --- | --- |
| Número do registro (ex.: INC-AAAA-001) | |
| Hora em que o incidente aconteceu (ou a melhor estimativa) | |
| Hora em que foi confirmado | |
| O que aconteceu (descrição curta) | |
| Dados afetados (tipos) | |
| Dados de saúde envolvidos? (sim/não) | |
| Quantidade de alunos afetados | |
| Causa encontrada | |
| Passos de contenção feitos, com hora | |
| Houve comunicação à ANPD? Quando? Protocolo? | |
| Houve aviso aos alunos? Quando? Por qual meio? | |
| Prazo de 3 dias úteis cumprido? (sim/não) | |
| Ações para evitar que se repita | |
| Responsável pela ficha | |

## 7. Depois do incidente

- Fazer uma revisão curta com o estúdio: o que funcionou, o que falhou, o que muda.
- Atualizar o `docs/seguranca/riscos-aceitos.md` se a causa for um risco que foi aceito.
- Testar este plano pelo menos uma vez por ano, com um exercício de mesa.
