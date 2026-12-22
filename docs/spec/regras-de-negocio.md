# Regras de negócio

## Já existentes (continuam valendo — Allan, 29/11/2026)

| ID | Regra | Origem |
| --- | --- | --- |
| RN-E1 | Capacidade padrão 4 alunos por horário, configurável; o 5º gera aviso e exige confirmação; falta libera a vaga | prompt §5.5, §5.8 |
| RN-E2 | Presença e treino feito são registros independentes | §5.7 |
| RN-E3 | Falta permanece no histórico; remarcação cria outro atendimento, marcado e ligado ao original; falta remarcada não pode ser apagada | §5.8 |
| RN-E4 | Treino em uso: ao editar, escolher "atualizar para todos" ou "criar cópia independente"; nunca alterar em silêncio | §5.4 |
| RN-E5 | Execução grava fotografia da prescrição; mudar o treino depois não altera o passado; desfazer mantém registro "desfeito" | §5.4, §5.10 |
| RN-E6 | Exclusão sempre lógica (inativar/arquivar) quando há histórico. Exceção (22/12/2026): só o superuser pode excluir aluno de vez, com tudo o que é dele (painel-administrativo.md, item 5) | §5.10 |
| RN-E7 | Horário atual no celular: começa agora → em andamento → próximo do dia → vazio com navegação | §5.5 |
| RN-E8 | Medidas extensíveis; sem IMC, diagnóstico ou julgamento "bom/ruim" | §5.9 |

## Novas nesta rodada

| ID | Regra |
| --- | --- |
| RN-01 | **Conflito:** quando a mesma marcação foi alterada no celular e no computador, vale a de data/hora mais recente (relógio de quem alterou). A outra versão é guardada e o registro fica sinalizado "conflito" até a Rosa conferir. **Exceção:** falta já remarcada no computador × presença marcada no celular → vale a falta com a remarcação; a presença do celular fica no aviso de conflito para a Rosa resolver (Allan, 29/11/2026) |
| RN-02 | **O que o celular faz sem o computador:** ver agenda e treinos, marcar presença, falta e exercício feito; desfazer essas marcações; **lançar uma avaliação física nova** (Allan, 29/11/2026). Ver avaliações, evolução e relatórios: só no computador. Todo o resto exige o computador |
| RN-03 | **Pendências não vencem:** marcações feitas sem o computador ficam guardadas no celular sem prazo, até serem enviadas |
| RN-04 | **Tentativas do código de acesso:** as 5 primeiras erradas são livres; a partir da 6ª, espera de 30 s, dobrando a cada erro (30 s, 1 min, 2 min…), até no máximo 15 min. Acertar zera a contagem |
| RN-05 | **Formatos dos códigos:** acesso = `RM-` + 6 dígitos aleatórios; recuperação = `RM-` + 4 grupos de 4 caracteres (letras maiúsculas sem I/O e números sem 0/1, para não confundir na leitura) |
| RN-06 | **Códigos de erro classificados**, para o suporte do Allan: prefixo por área — `BKP` (backup), `SYNC` (sincronização), `NET` (rede), `DISK` (disco), `UPD` (atualização), `AUTH` (acesso) — mais número de 3 dígitos (ex.: `BKP-101` falha ao conectar no e-mail). A lista completa com significado e o que fazer fica em `docs/suporte/codigos-de-erro.md` |
| RN-07 | **Backup:** um por dia no horário escolhido; se perdeu o horário (computador desligado), faz ao ligar; não inclui fotos |
| RN-09 | **Melhores horários para remarcar:** até 3 sugestões, só horários com vaga, nos próximos 7 dias; primeiro o mesmo horário regular do aluno em outro dia, depois o horário mais próximo dele (Allan, 29/11/2026) |
| RN-11 | Revisado em 20/12/2026 pelo ADR-0009: **Bloqueio:** no celular (app Android), trava ao abrir do zero e ao voltar depois de mais de 5 min fora do app, com digital ou PIN/padrão do aparelho; celular sem bloqueio de tela abre sem trava, com aviso fixo; computador bloqueia após 15 min sem uso (código). ~~**Bloqueio:** celular bloqueia sempre que o app é fechado e após 5 min sem uso (desbloqueio por digital ou código); computador bloqueia após 15 min sem uso (código) (Allan, 29/11/2026)~~ |
| RN-12 | **Treino realizado:** um treino conta como realizado quando todos os seus exercícios foram marcados naquele atendimento; desmarcar um exercício volta o treino para "em andamento". Presença continua independente (RN-E2) (Allan, 29/11/2026) |
| RN-10 | **Limpeza dos backups:** a conta Gmail de backup tem um script do próprio Google (Apps Script, gratuito) que apaga os e-mails com mais de 30 dias; configurado pelo Allan na instalação, fora do sistema (Allan, 29/11/2026) |
| RN-08 | **Alerta de backup** aparece a partir da primeira falha e só some depois de um backup que dê certo |
