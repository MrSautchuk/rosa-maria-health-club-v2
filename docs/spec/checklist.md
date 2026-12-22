# Checklist de requisitos — Rosa Maria Health Club

Projeto existente (protótipo construído a partir de `prompt_rosa_maria_health_club.md`).
Rodada atual: **robustez em ambientes imprevisíveis** — o sistema precisa funcionar bem em
computadores e celulares configurados de formas que não controlamos.

Legenda: *a confirmar* = já existe no prompt original/código, falta o Allan confirmar que continua valendo.

| # | Bloco | Estado | Observação |
| --- | --- | --- | --- |
| 1 | Negócio | respondido | prompt original §2 continua valendo (Allan, 29/11/2026): apoio à rotina da personal; não é CRM/ERP |
| 2 | Usuários | respondido | Usuária única na prática: **Rosa** (personal, Ed. Física). Léo (marido) não usa o sistema — fica com a planilha administrativa dele. Sem perfis/permissões nesta rodada. Celular da Rosa: **qualquer um**, pode trocar a qualquer momento |
| 3 | Funcionalidades | respondido | existentes continuam valendo; novas só as combinadas: celular sem computador, ~~código de acesso~~ *(superado por login e senha, ADR-0012)*, ~~backup por e-mail~~ *(superado em 21/12/2026: backup no Cloudflare R2, ADR-0014)*, atualização por pendrive (Allan, 29/11/2026) |
| 4 | Regras de negócio | respondido | existentes continuam valendo (Allan, 29/11/2026) + RN-01…RN-08 |
| 5 | Dados | respondido | SQLite local + fotos em `data/uploads` (hoje ~0,7 MB com dados de demonstração). **Backup** (decisão do Allan, 21/12/2026; substitui o backup por e-mail de 29/11/2026): Cloudflare R2, no **horário escolhido** nas Configurações (sugestão deles: 05:00), em segundo plano. Entram o banco (por dia, retenção de 30 dias) e as **fotos dos alunos** e laudos da nutricionista (incremental); **fotos de exercícios não entram** (a Rosa tira de novo). Cópia **criptografada** com chave pública no servidor; chave privada só com o Allan. Falha: **alerta desde a primeira falha**, com código de erro classificado para facilitar o suporte (Allan, 29/11/2026). Computador desligado no horário → faz ao ligar |
| 6 | Não funcionais | respondido | Matriz aceita (Allan, 29/11/2026): Android 10+ Chrome, iOS 16.4+ Safari, 320px→tablet; Windows 10/11 Chrome/Edge, notebook→monitor grande; animações desligadas, zoom 200%, fonte do sistema aumentada, modo escuro, alto contraste do Windows, economia de bateria; computador fora da rede, Wi-Fi caindo, IP mudando, antivírus. **IP fixo por reserva no roteador** — Allan precisa de passo a passo detalhado (não domina redes) |
| 7 | Integrações | respondido | ~~só o envio de e-mail do backup (Allan, 29/11/2026)~~ *(superado em 21/12/2026: backup no Cloudflare R2, sem e-mail; ADR-0014)* |
| 8 | Ambiente | respondido | ~~**Só rede local**, sem custo recorrente (Allan, 29/11/2026).~~ *Revisado em 20/12/2026: sistema na nuvem (ADR-0013), sem rede local.* ~~Servidor hoje: notebook do Léo, que **sai do estúdio** (vendas); talvez troquem por desktop/notebook fixo barato.~~ *(superado em 21/12/2026: o servidor é a Oracle, ADR-0013.)* **O celular precisa funcionar sem o computador** e enviar os dados quando os dois se encontrarem (Allan, 29/11/2026): offline no celular = ver agenda e treinos, marcar presença/falta, marcar treino feito; cadastros só no computador. **Sem prazo**: o celular aguenta o tempo que for preciso até reencontrar o computador (conserto, viagem). Conflito: **vale a última alteração, com sinalização de conflito** mostrando as duas versões |
| 9 | Riscos e MVP | respondido | Fora do escopo: planilha/CRM do Léo (assinaturas, pagamentos) — ideia para o futuro, Allan 29/11/2026 |
| 10 | Suporte e manutenção | respondido | Suporte presencial do Allan: atualização levada **por pendrive**, no estúdio (escolha de relacionamento com o cliente, 29/11/2026). Clientes ligam para o Allan. Atualização tem que ser simples e segura (cópia antes, dados preservados, volta atrás se falhar) |
| 11 | Glossário | respondido | `glossario.md` |
| 12 | Verificação e rastreabilidade | respondido | testes antes do código para a matriz e cenários de rede + teste final do Allan no estúdio com o celular da Rosa (Allan, 29/11/2026) |
| 13 | Identidade visual | respondido | `DESIGN.md` continua valendo (Allan, 29/11/2026) |
| 14 | Ameaças e dados sensíveis | respondido | ~~Rede separada no roteador:~~ *(superado em 20/12/2026: sem rede local)* "Admin RM" (celular da Rosa + computador) e "Alunos RM" (público) — configuração do roteador, fora do sistema. Mesmo assim **o sistema terá PIN/login** (Allan, 29/11/2026). Dados de saúde (avaliações) agora também ficam no celular. Acesso (Allan, 29/11/2026): código pedido ao abrir e após 15 min sem uso, espera crescente após 5 erros, código de recuperação impresso para redefinir no computador, conferido offline no celular. Código **gerado pelo sistema**: prefixo fixo `RM-` + 6 números aleatórios. Código de recuperação (redefine o acesso e abre as cópias) é **enviado ao Allan** na geração; Allan guarda e repassa se perderem (Allan, 29/11/2026). Código de recuperação **longo** (ex.: RM-7KQ2-X9MB-4TJP-8WHN), separado do de acesso. Allan guarda em gerenciador pronto (Bitwarden/KeePass), sem criar aplicação (29/11/2026) |

## Já descoberto nesta sessão (29/11/2026)

- Windows com animações desligadas → `prefers-reduced-motion` cortava transições (pílula da marca).
- App instalado (PWA) não percebia versão nova com a janela aberta.
- Certificado da rede local era raiz sem restrição; corrigido para valer só na rede local.
- Hover global de link deixava texto escuro sobre fundo escuro.
- Anel de foco abaixo de 3:1; alvos de clique abaixo de 24px.

## Perguntas em aberto

- Marca/modelo do roteador do estúdio (para o passo a passo) — não bloqueia a spec.
- Aprovados pelo Allan (29/11/2026): 14 dias de agenda no celular, 2 s no Android 10 com 2 GB, 500 pendências em 30 s, 50 MB, aviso de disco < 1 GB, últimos 30 backups, espera 30 s dobrando até 15 min, 4 GB de RAM, desfazer marcação sem o computador, 30 dias de histórico no celular.
- Conflito falta remarcada × presença: vale a falta (Allan, 29/11/2026). Avaliações: lança pelo celular, consulta só no computador (Allan, 29/11/2026).
- Troca de celular: celular antigo precisa encontrar o computador antes de ser aposentado; aviso na central (Allan, 29/11/2026). ~~Código antigo até sincronizar: aceito.~~ *(superado, ADR-0012)* Limpeza de backups: Apps Script no Gmail apagando > 30 dias (Allan, 29/11/2026).
- Novos pedidos do Allan (29/11/2026): central de notificações (RF-17), falta → "remarcar?" com agenda verde/vermelho (RF-18), desbloqueio por biometria no celular (CA-13.7).
- Bloqueio do celular: ~~ao fechar e após 5 min, com digital (RN-11)~~ revisado em 20/12/2026 pelo ADR-0009: ao abrir do zero e após mais de 5 min fora, com digital ou PIN/padrão do aparelho (RN-11). Melhores horários: RN-09 (Allan, 29/11/2026).
- Nome local do computador para a biometria: decisão do arquiteto (etapa 2) + passo a passo do roteador. Revisado em 20/12/2026 pelo ADR-0009: a digital deixou de usar o navegador; a necessidade do nome fixo por causa da digital fica em aberto (ver dúvidas).

**Todos os blocos respondidos — spec pronta para a aprovação 1 (29/11/2026).**
