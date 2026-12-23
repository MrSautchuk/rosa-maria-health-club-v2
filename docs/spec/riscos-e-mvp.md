# Riscos e MVP

> Revisão 20/12/2026: o sistema roda na nuvem (Oracle, HTTPS); login por usuário e senha; backup criptografado
> no Cloudflare R2. Itens de rede local, pendrive e e-mail de backup foram superados.

## MVP desta rodada

| Entra | IDs |
| --- | --- |
| Celular funciona sem conexão e sincroniza depois | RF-11, RN-02, RN-03 |
| Conflito sinalizado com as duas versões | RF-12, RN-01 |
| Login por usuário e senha, com senha provisória e troca no primeiro acesso | RF-13, RN-04 (RN-05 descartada, ADR-0012) |
| Backup diário criptografado no Cloudflare R2, com alerta no painel admin | RF-14, RN-07, RN-08 |
| Atualização segura (caminho na nuvem **a definir**, decisão do Allan) | RF-15 |
| Matriz de ambientes testada | RNF-01 a RNF-06 |
| Avisos de ambiente com códigos de erro | RF-16 (Should), RN-06 |
| Marcar exercício por exercício | RF-19, RN-12 |
| Central de notificações | RF-17 |
| Falta com sugestão de remarcação | RF-18, RN-09 |
| Desbloqueio por digital no celular (ADR-0015) | CA-13.7, RN-11 |

Entregáveis do Allan, fora do código: definir o caminho de atualização na nuvem (RF-15) e guardar a chave
privada do backup em gerenciador de senhas. (O passo a passo de roteador, IP fixo e o script de limpeza do
Gmail foram descartados em 20/12/2026.)

## Fica para depois

- Planilha/CRM do Léo (assinaturas, pagamentos).
- Cadastros pelo celular sem conexão com o sistema.
- Backup das fotos de exercícios.

## Riscos

| Risco | Chance | Impacto | Plano |
| --- | --- | --- | --- |
| Servidor na Oracle fora do ar | Média | Médio | RF-11 (celular independente); RNF-05; aviso NET-102 no celular |
| Sincronização offline é a parte mais complexa e pode gerar dado duplicado | Média | Alto | RN-01, RNF-05 e testes de rede escritos antes do código |
| iPhone limpa dados de site não usado por muito tempo | Média | Alto | Pedir ao Safari armazenamento persistente; app instalado na tela inicial (ADR-0015); iPhone sem envio com o app fechado (ADR-0016); aviso se pendências forem antigas |
| Hospedagem do backup (R2) com custo acima do previsto ou credencial vazada | Média | Médio | Alerta desde a 1ª falha (RN-08), código `BKP-`, chave de gravação só no servidor (ADR-0014) |
| Rosa esquecer a senha | Média | Baixo | Redefinição pelo superuser (ADR-0012) |
| Allan perder a chave privada do backup | Baixa | Alto (backups ilegíveis) | Guardada em gerenciador de senhas; aviso explícito na geração |
| Relógio errado no celular decide o conflito errado | Baixa | Médio | Conflito sempre sinalizado com as duas versões (RF-12) |

O que inviabiliza: perder marcações feitas sem conexão com o sistema. Por isso RF-11 e RNF-05 são o centro dos
testes.
