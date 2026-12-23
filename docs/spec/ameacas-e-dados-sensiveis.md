# Ameaças e dados sensíveis

> Revisão 20/12/2026 (sistema na nuvem, login e senha). Os itens superados ficam marcados entre
> parênteses com a data e o motivo; os IDs de ameaça e de requisito foram mantidos.

## Dados guardados

| Dado | Tipo LGPD | Por quê | Onde fica | Quem vê | Por quanto tempo |
| --- | --- | --- | --- | --- | --- |
| Nome, telefone, observações do aluno | Pessoal | Identificar e contatar o aluno | Servidor (Oracle); nome também no celular | Personal (Rosa) e administrador | Enquanto for aluno; inativo mantém histórico até a exclusão pelo administrador (RN-E6) |
| Avaliações físicas (peso, medidas) | **Sensível (saúde)** | Acompanhar evolução | Servidor (Oracle). No celular só a avaliação lançada e ainda não enviada; histórico e evolução só com conexão ao servidor (Allan, 29/11/2026) | Personal (Rosa) e nutricionista | Mesmo do aluno |
| Presença, faltas, treinos feitos | Pessoal | Rotina e histórico | Servidor (Oracle) e celular | Personal (Rosa) | Mesmo do aluno |
| Fotos de aparelhos | Não pessoal | Identificar aparelho | Servidor (Oracle) | Personal (Rosa) | Enquanto o exercício existir |
| Cópia de backup | Banco e fotos dos alunos (fotos de exercícios não entram) | Recuperar desastre | Outra hospedagem (Cloudflare R2), criptografada com chave pública (ADR-0014) | Quem tiver a chave privada, que fica com o Allan (ADR-0014) | 30 dias (RN-07, ADR-0014) |

Base legal: execução do serviço contratado pelo aluno e, para as medidas de saúde, tutela da saúde por
profissional da área (Rosa é formada em Ed. Física). Pagamentos: o sistema **não** mexe com dinheiro.

## Quem acessa de onde

Personal (Rosa), nutricionista e administrador (Allan), pela internet, com login e papel
(ADR-0012 e ADR-0013). *Revisado em 20/12/2026: a rede local do estúdio (e a separação "Admin RM" / "Alunos RM")
foi superada; a proteção agora é login, papéis e HTTPS.*

## Ameaças principais

| # | O que pode dar errado | Chance | Impacto | Resposta |
| --- | --- | --- | --- | --- |
| A1 | Pessoa de fora acessa o sistema pela internet sem login (tentativa de entrar, força bruta na senha) | Média | Alto (dados de saúde) | RNF-SEG-01, RNF-SEG-02, RNF-SEG-06 |
| A2 | Celular da Rosa perdido ou roubado com dados de saúde dentro | Média | Alto | RNF-SEG-01, RNF-SEG-03 |
| A3 | Servidor na Oracle invadido ou acessado indevidamente por terceiro | Baixa | Alto (perda e vazamento) | RNF-SEG-01, RNF-SEG-04, RF-14 |
| A4 | Hospedagem do backup (Cloudflare R2) invadida ou credencial vazada (ADR-0014) | Baixa | Alto | RNF-SEG-04, RNF-SEG-05 |
| A5 | Alguém tenta adivinhar a senha (ADR-0012) | Baixa | Alto | RNF-SEG-02 |
| A6 | Sistema exposto na internet: força bruta na senha e roubo de sessão | a avaliar | Alto | RNF-SEG-06 |
| A7 | Pacote de atualização na nuvem com arquivo trocado (caminho de atualização a definir) | Baixa | Alto | RNF-SEG-07 |
| A8 | Link público de anamnese (`/public/anamnesis/{token}`) acessado por quem tiver o link, sem login, com dado de saúde (convite de 7 dias) | Baixa | Alto | RNF-SEG-08 (a definir; ver abaixo) |
| A9 | Rota de sincronização sem sessão (`POST /sync/push`, só com token de aparelho) recebe dado de aluno indevido | Baixa | Alto | RNF-SEG-09 (a definir; ver abaixo) |

## Requisitos de segurança

| ID | Requisito | Verificação |
| --- | --- | --- |
| RNF-SEG-01 | Nenhum dado de aluno é mostrado nem enviado pela rede sem login válido (usuário e senha, ADR-0012; RF-13). A sessão bloqueia conforme RN-11: no computador após 15 min sem uso; no celular ao abrir do zero e após 5 min fora (ADR-0009, decisão de 21/12/2026). | T |
| RNF-SEG-02 | Espera crescente após 5 erros (RN-04), aplicada no computador e no celular, que não se zera ao recarregar a página | T |
| RNF-SEG-03 | Dados guardados no celular não são criptografados pelo app (decisão de 20/12/2026); ficam protegidos pela tela de bloqueio do próprio aparelho (ADR-0002 §10). A trava no celular é por digital (WebAuthn) em iPhone e Android pelo navegador (ADR-0015), com senha como alternativa (ADR-0012). Paridade: o iPhone tem a mesma proteção que o Android. | T |
| RNF-SEG-04 | A cópia de backup é criptografada com chave pública antes de sair do servidor; a chave privada fica com o Allan. Sem a chave privada, o arquivo é ilegível. Retenção de 30 dias (ADR-0014). | T |
| RNF-SEG-05 | As senhas de usuário ficam só como resumo criptográfico; a chave privada do backup não fica no servidor nem no Git (ADR-0012 e ADR-0014). | T, I |
| RNF-SEG-06 | HTTPS com certificado público emitido e renovado pelo Caddy (ADR-0013 item 4). HTTP redireciona para HTTPS. Nenhum certificado é instalado no celular. | T |
| RNF-SEG-07 | Se houver pacote de atualização, ele tem verificação de integridade antes de instalar; se não conferir, nada é alterado (`UPD-`). **[DECISÃO PENDENTE DO ALLAN: caminho de atualização na nuvem; ver docs/handoff/pendencias-de-decisao.md.]** | T |
| RNF-SEG-08 | Link público de anamnese: controle de acesso, expiração e limite de tentativas. **[DECISÃO PENDENTE DO ALLAN: manter a rota pública de anamnese ou exigir login da nutricionista; o controle final depende dessa resposta.]** | a definir |
| RNF-SEG-09 | Rota `POST /sync/push` sem sessão de usuário: controle por token de aparelho, com teste. **[DECISÃO PENDENTE DO ALLAN: aceitar a rota só com token de aparelho ou exigir sessão.]** | a definir |

Criptografia do disco do computador: **não** entra (Allan, 29/11/2026). Risco aceito: notebook perdido
fora do estúdio expõe os dados se alguém tirar o disco.

## Se der errado

Vazamento: a Rosa avisa o Allan, que orienta. A comunicação aos alunos e à ANPD é responsabilidade da
Rosa como controladora; o Allan prepara o texto. A chave privada do backup fica com o Allan num
gerenciador de senhas (Bitwarden ou KeePass), nunca em arquivo do projeto.
