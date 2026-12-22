# Ameaças e dados sensíveis

## Dados guardados

| Dado | Tipo LGPD | Por quê | Onde fica | Quem vê | Por quanto tempo |
| --- | --- | --- | --- | --- | --- |
| Nome, telefone, observações do aluno | Pessoal | Identificar e contatar o aluno | Computador; nome também no celular | Rosa | Enquanto for aluno; inativo mantém histórico até a Rosa apagar |
| Avaliações físicas (peso, medidas) | **Sensível (saúde)** | Acompanhar evolução | Computador. No celular só a avaliação lançada e ainda não enviada; histórico e evolução só no computador (Allan, 29/11/2026) | Rosa | Mesmo do aluno |
| Presença, faltas, treinos feitos | Pessoal | Rotina e histórico | Computador e celular | Rosa | Mesmo do aluno |
| Fotos de aparelhos | Não pessoal | Identificar aparelho | Computador | Rosa | Enquanto o exercício existir |
| Cópia de backup | Todos acima, exceto fotos | Recuperar desastre | ~~Caixa de e-mail de backup, **criptografada**~~ Backup em outra hospedagem, criptografado (ADR-0014, a aprovar) | ~~Quem tiver o código de recuperação~~ Quem tiver a chave privada (ADR-0014) | ~~Últimos 30 dias, apagados por script do Gmail (RN-10)~~ 30 diárias e 12 mensais (ADR-0014, a aprovar) |

Base legal: execução do serviço contratado pelo aluno e, para as medidas de saúde, tutela da saúde por
profissional da área (Rosa é formada em Ed. Física). Pagamentos: o sistema **não** mexe com dinheiro.

## Quem acessa de onde

Só a Rosa, ~~pela rede local do estúdio~~ pela internet, com login (*revisado em 20/12/2026, nuvem*). ~~O roteiro do Allan separa a rede em "Admin RM" (celular da Rosa e
computador) e "Alunos RM" (público). Essa separação é configuração do roteador, fora do sistema; o
sistema se protege sozinho mesmo sem ela.~~ *Superado: a separação era de rede local. Agora a proteção é login, papéis e HTTPS (ADR-0012 e ADR-0013).*

## Ameaças principais

| # | O que pode dar errado | Chance | Impacto | Resposta |
| --- | --- | --- | --- | --- |
| A1 | Aluno ou visitante na mesma rede abre o sistema | Média | Alto (dados de saúde) | RNF-SEG-01, RNF-SEG-02 |
| A2 | Celular da Rosa perdido ou roubado com dados de saúde dentro | Média | Alto | RNF-SEG-01, RNF-SEG-03 |
| A3 | Notebook do Léo perdido, roubado ou quebrado fora do estúdio | Média | Alto (perda e vazamento) | RNF-SEG-03, RNF-SEG-04, RF-14 |
| A4 | ~~Caixa de e-mail de backup invadida~~ Hospedagem do backup invadida (ADR-0014) | Baixa | Alto | RNF-SEG-04 |
| A5 | Alguém tenta adivinhar ~~o código de acesso~~ a senha (ADR-0012) | Baixa | Alto | RNF-SEG-02 |
| A6 | ~~Certificado da rede local usado para falsificar outro site~~ Sistema exposto na internet: força bruta na senha e roubo de sessão (novo, *a avaliar*) | a avaliar | Alto | ~~RNF-SEG-06 (já corrigido)~~ RNF-SEG-06 (nova redação a aprovar) |
| A7 | Pendrive de atualização com arquivo trocado | Baixa | Alto | RNF-SEG-07 |

## Requisitos de segurança

| ID | Requisito | Verificação |
| --- | --- | --- |
| RNF-SEG-01 | Nenhum dado de aluno é mostrado nem enviado pela rede sem login válido (usuário e senha, ADR-0012; ~~o código de acesso~~ RF-13 superado); a sessão bloqueia conforme RN-11 (computador 15 min; celular ao fechar e após 5 min) | T |
| RNF-SEG-02 | Espera crescente após 5 erros (RN-04), aplicada no computador e no celular, que não se zera ao recarregar a página | T |
| RNF-SEG-03 | ~~Dados guardados no celular ficam criptografados e só são abertos com a senha ou a digital (ADR-0012 e ADR-0009; a aprovar). Em iPhone com iOS abaixo do 18, a chave pode ficar protegida pelo bloqueio de tela do próprio celular (Allan, 29/11/2026)~~ *Revisado em 20/12/2026 (decisão do Allan): sem criptografia no app; os dados no celular ficam protegidos pela tela de bloqueio do próprio aparelho (ADR-0002 §10). Acesso por login e senha (ADR-0012). Paridade: o iPhone tem a mesma proteção que o Android; a solução de trava no iPhone está a decidir.* | T |
| RNF-SEG-04 | ~~O anexo de backup é criptografado com chave derivada do código de recuperação; sem o código, o arquivo é ilegível~~ *Revisado (ADR-0014, a aprovar): a cópia é criptografada com chave pública antes de sair do servidor; a chave privada fica com o Allan. Sem a chave privada, o arquivo é ilegível.* | T |
| RNF-SEG-05 | ~~Os códigos de acesso e de recuperação não ficam gravados em texto puro em lugar nenhum (só resumo criptográfico); a senha do e-mail de backup fica fora do Git, num arquivo legível só pela conta do Windows que roda o sistema~~ *Revisado (ADR-0012 e ADR-0014, a aprovar): as senhas de usuário ficam só como resumo criptográfico; a chave privada do backup não fica no servidor nem no Git.* | T, I |
| RNF-SEG-06 | ~~O certificado da rede local só vale para endereços da rede local (já implementado e verificado em 29/11/2026)~~ *Superado (20/12/2026, nuvem): sem certificado local. Redação a aprovar: HTTPS com certificado público emitido e renovado pelo Caddy (ADR-0013 item 4); HTTP redireciona para HTTPS; nenhum certificado é instalado no celular.* | T |
| RNF-SEG-07 | O pacote de atualização tem verificação de integridade antes de instalar; se não conferir, nada é alterado (`UPD-`) | T |

Criptografia do disco do computador: **não** entra (Allan, 29/11/2026). Risco aceito: notebook perdido
fora do estúdio expõe os dados se alguém tirar o disco.

## Se der errado

Vazamento: a Rosa avisa o Allan, que orienta. A comunicação aos alunos e à ANPD é responsabilidade da
Rosa como controladora; o Allan prepara o texto. O código de recuperação fica com o Allan num
gerenciador de senhas (Bitwarden ou KeePass), nunca em arquivo do projeto.
