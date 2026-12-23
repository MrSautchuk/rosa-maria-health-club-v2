# Checklist de requisitos — Rosa Maria Health Club

Projeto existente (protótipo construído a partir de `prompt_rosa_maria_health_club.md`).
Rodada atual: **robustez em ambientes imprevisíveis**. Revisão de 20/12/2026: o sistema roda na nuvem
(Oracle, HTTPS, ADR-0013); não há computador no estúdio, rede local, IP fixo nem pendrive.

Legenda: *a confirmar* = já existe no prompt original/código, falta o Allan confirmar que continua valendo.

| # | Bloco | Estado | Observação |
| --- | --- | --- | --- |
| 1 | Negócio | respondido | prompt original §2 continua valendo (Allan, 29/11/2026): apoio à rotina da personal; não é CRM/ERP |
| 2 | Usuários | respondido | Três papéis (ADR-0012): **personal** (Rosa), **nutritionist** (nutricionista) e **superuser** (Allan, administrador). Léo não usa o sistema. Login por usuário e senha |
| 3 | Funcionalidades | respondido | existentes continuam valendo; novas: celular sem conexão com o sistema; login e senha (ADR-0012, substitui o código de acesso); backup no Cloudflare R2 (ADR-0014, substitui o e-mail); atualização na nuvem (caminho a definir, ver pendências) |
| 4 | Regras de negócio | respondido | existentes continuam valendo (Allan, 29/11/2026) + RN-01…RN-12 (ver `regras-de-negocio.md`) |
| 5 | Dados | respondido | Banco e fotos em `data/uploads` no servidor. **Backup** (decisão do Allan, 21/12/2026): Cloudflare R2, no **horário escolhido** nas Configurações (sugestão: 05:00), em segundo plano. Entram o banco (por dia) e as **fotos dos alunos**; **fotos de exercícios não entram**. Laudos da nutricionista entram no banco, sem arquivo (decisão (i)). Retenção de 30 dias. Cópia **criptografada** com chave pública no servidor; chave privada só com o Allan. Falha: **alerta no painel admin desde a primeira falha**, com código de erro classificado (Allan, 29/11/2026) |
| 6 | Não funcionais | respondido | Matriz aceita (Allan, 29/11/2026): Android 10+ Chrome, iOS 16.4+ Safari, 320px→tablet; Windows 10/11 Chrome/Edge, notebook→monitor grande; animações desligadas, zoom 200%, fonte do sistema aumentada, modo escuro, alto contraste do Windows, economia de bateria; conexão instável; acesso público em HTTPS. **Resolvido em 23/12/2026:** o Dockerfile e os demais arquivos Docker foram removidos (decisão do Allan), de acordo com RNF-12 |
| 7 | Integrações | respondido | Backup no Cloudflare R2, sem e-mail (ADR-0014). Alerta por e-mail: **pendente do Allan** (ver `painel-administrativo.md`) |
| 8 | Ambiente | respondido | Sistema na nuvem, Oracle (ADR-0013), sem rede local. **O celular precisa funcionar sem conexão** e enviar os dados quando a conexão voltar (Allan, 29/11/2026): offline no celular = ver agenda e treinos, marcar presença/falta, marcar treino feito e lançar avaliação; cadastros exigem conexão. **Sem prazo**: o celular guarda as pendências até a conexão voltar. Conflito: **vale a última alteração, com sinalização de conflito** mostrando as duas versões |
| 9 | Riscos e MVP | respondido | Fora do escopo: planilha/CRM do Léo (assinaturas, pagamentos) — ideia para o futuro, Allan 29/11/2026 |
| 10 | Suporte e manutenção | respondido | Suporte do Allan pelo painel `/admin` e pela atualização do sistema. **Caminho de atualização na nuvem: pendente do Allan.** Atualização tem que ser simples e segura (cópia antes, dados preservados, volta atrás se falhar) |
| 11 | Glossário | respondido | `glossario.md` |
| 12 | Verificação e rastreabilidade | respondido | testes antes do código para a matriz e cenários de rede + teste final do Allan com o celular da Rosa (Allan, 29/11/2026) |
| 13 | Identidade visual | respondido | `DESIGN.md` continua valendo (Allan, 29/11/2026) |
| 14 | Ameaças e dados sensíveis | respondido | Acesso pela internet, com login e papel (ADR-0012, ADR-0013). Dados de saúde (avaliações) também ficam no celular, protegidos pela tela de bloqueio do aparelho. Login por usuário e senha; código de acesso superado (ADR-0012). Mais ameaças A8 (link público de anamnese) e A9 (`POST /sync/push`) em `ameacas-e-dados-sensiveis.md`, com decisão pendente |

## Já descoberto nesta sessão (29/11/2026)

- Windows com animações desligadas → `prefers-reduced-motion` cortava transições (pílula da marca).
- App instalado (PWA) não percebia versão nova com a janela aberta.
- Certificado local de rede era raiz sem restrição; superado pela nuvem (HTTPS público, 20/12/2026).
- Hover global de link deixava texto escuro sobre fundo escuro.
- Anel de foco abaixo de 3:1; alvos de clique abaixo de 24px.

## Perguntas em aberto

- Aprovados pelo Allan (29/11/2026): 14 dias de agenda no celular, 2 s no Android 10 com 2 GB, 500 pendências em 30 s, 50 MB, aviso de disco, últimos 30 backups, espera 30 s dobrando até 15 min, 4 GB de RAM, desfazer marcação sem conexão, 30 dias de histórico no celular.
- **Aviso de disco:** 1 GB só, ou 1 GB ou 10% livre? (painel: 1 GB ou 10%; código: só 1 GB) — **pendente do Allan**.
- Conflito falta remarcada × presença: vale a falta (Allan, 29/11/2026). Avaliações: lança pelo celular, consulta só com conexão ao sistema (Allan, 29/11/2026).
- Troca de celular: celular antigo precisa conectar ao sistema antes de ser aposentado; aviso na central (Allan, 29/11/2026). Limpeza de backups por Apps Script no Gmail: **descartada** (e-mail não é mais usado para backup).
- Novos pedidos do Allan (29/11/2026): central de notificações (RF-17), falta → "remarcar?" com agenda verde/vermelho (RF-18), desbloqueio por biometria no celular (CA-13.7).
- Bloqueio do celular: ao abrir do zero e após mais de 5 min fora, com digital ou PIN/padrão do aparelho (RN-11, ADR-0009, decisão de 21/12/2026). Melhores horários: RN-09 (Allan, 29/11/2026).
- Nome do celular para a biometria: a digital não usa mais o navegador (ADR-0009, 20/12/2026); a necessidade de nome fixo está encerrada.
- Lista completa das decisões pendentes: `docs/handoff/pendencias-de-decisao.md`.

**Spec revisada em 20/12/2026; pendências de decisão listadas no arquivo acima.**
