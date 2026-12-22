# Riscos e MVP

## MVP desta rodada

| Entra | IDs |
| --- | --- |
| Celular funciona sem o computador e sincroniza depois | RF-11, RN-02, RN-03 |
| Conflito sinalizado com as duas versões | RF-12, RN-01 |
| Código de acesso e de recuperação | RF-13, RN-04, RN-05 |
| Backup diário por e-mail, criptografado, com alerta | RF-14, RN-07, RN-08 |
| Atualização segura por pendrive | RF-15 |
| Matriz de ambientes testada | RNF-01 a RNF-06 |
| Avisos de ambiente com códigos de erro | RF-16 (Should), RN-06 |
| Marcar exercício por exercício | RF-19, RN-12 |
| Central de notificações | RF-17 |
| Falta com sugestão de remarcação | RF-18, RN-09 |
| Desbloqueio por digital no celular | CA-13.7, RN-11 |

Entregáveis do Allan, fora do código: passo a passo do roteador (IP fixo por reserva, nome fixo do
computador, redes "Admin RM" e "Alunos RM", isolamento de clientes) e o script de limpeza do Gmail (RN-10), depois que ele trouxer marca e modelo do roteador.

## Fica para depois

- Planilha/CRM do Léo (assinaturas, pagamentos).
- Acesso pela internet ou nuvem.
- Cadastros pelo celular sem o computador.
- Backup das fotos.

## Riscos

| Risco | Chance | Impacto | Plano |
| --- | --- | --- | --- |
| Notebook do Léo fora do estúdio na maior parte do tempo | Alta | Médio | RF-11 (celular independente); Allan sugere desktop fixo barato |
| Sincronização offline é a parte mais complexa e pode gerar dado duplicado | Média | Alto | RN-01, RNF-05 e testes de rede escritos antes do código |
| iPhone limpa dados de site não usado por muito tempo | Média | Alto | Pedir ao Safari armazenamento persistente; app instalado na tela inicial; aviso se pendências forem antigas |
| Provedor de e-mail bloquear envio automático | Média | Médio | Alerta desde a 1ª falha (RN-08), código `BKP-`, teste de envio nas Configurações |
| Rosa perder o código de acesso | Média | Baixo | Código de recuperação com o Allan |
| Allan e a Rosa perderem o código de recuperação | Baixa | Alto (backups ilegíveis) | Guardado em gerenciador de senhas; aviso explícito na geração |
| ~~Biometria do navegador exige abrir o sistema por um nome (ex.: `rosamaria.local`), não por IP~~ Revisado em 20/12/2026 pelo ADR-0009: a digital não usa mais o navegador, então este risco deixa de valer para ela | Média | Médio | Nome fixo do computador entra no passo a passo do roteador; arquiteto decide a forma; código de acesso sempre como alternativa |
| Relógio errado no celular decide o conflito errado | Baixa | Médio | Conflito sempre sinalizado com as duas versões (RF-12) |

O que inviabiliza: perder marcações feitas sem o computador. Por isso RF-11 e RNF-05 são o centro dos
testes.
