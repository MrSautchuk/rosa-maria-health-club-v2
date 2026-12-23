# Rosa Maria Health Club — Gestão de treinos (protótipo)

Ferramenta da personal trainer para organizar alunos, exercícios, blocos de treino, agenda,
frequência e evolução física. Funciona no computador (gestão) e no celular (consulta durante o atendimento),
como aplicativo instalável (PWA), sem barra de endereços.

> Os dados que vêm instalados são **fictícios**, para demonstração.

**Dois modos de uso (atualizado em 23/12/2026):**
- **Uso da Rosa (dia a dia):** o sistema roda na **nuvem** (servidor Oracle, HTTPS). Ela acessa pelo endereço
  `https://rosamaria.204.216.176.48.sslip.io`, no computador e no celular. Não há IP, porta nem atalho de servidor para ela.
  Produção e operação: `deploy/oracle/LEIA-ME-DEPLOY.md`.
- **Desenvolvimento (Allan):** o servidor roda no próprio computador em `http://localhost:3000`. As seções 1 e 2 abaixo
  são desse modo.

---

## 1. Como abrir no computador do Allan (modo de desenvolvimento local)

A Rosa não usa este atalho: ela usa o endereço da nuvem. O atalho liga o servidor local.

Dê dois cliques no atalho **Rosa Maria Health Club** da Área de Trabalho.
Ele liga o servidor (se ainda não estiver ligado) e abre o sistema numa janela própria, sem barra de endereços.

- Para encerrar o servidor: Menu Iniciar → *Rosa Maria Health Club* → **Parar servidor Rosa Maria**.
- Se o atalho sumir: rode `scripts\windows\criar-atalho.ps1` (botão direito → *Executar com o PowerShell*).
- Alternativa: dois cliques em `Iniciar Rosa Maria.cmd`, na pasta do sistema.

## 2. Instalação para desenvolvimento (uma vez)

Requisitos: **Node.js 22.13 ou superior** (testado no 24) e o navegador Edge ou Chrome.

```bash
npm install        # dependências
npm run build      # gera a interface (pasta dist)
npm start          # liga o servidor em http://localhost:3000
```

**Primeiro acesso:** o sistema exige login. Na primeira vez que o servidor liga com o banco vazio, ele cria a conta
inicial e mostra a **senha provisória uma única vez, no terminal** (quando a saída não é um terminal, ela não é mostrada;
nesse caso defina uma com `npm run users -- passwd <usuário> <senha>`). Essa senha precisa ser trocada no primeiro login.
A senha nova deve ter de 10 a 128 caracteres e não pode ser uma senha comum nem igual ao nome de usuário.

| Comando | Para quê |
| --- | --- |
| `npm start` | Servidor de produção (interface + API) |
| `npm run dev` | Desenvolvimento: API na 3000 + Vite com recarga em http://localhost:5173 |
| `npm test` | Testes automatizados das regras críticas |
| `npm run seed` | Restaura os dados de demonstração (com o servidor parado ou ligado) |
| `npm run icons` | Regenera ícones e ilustrações de demonstração |
| `npm run users` | Gerencia usuários pela linha de comando (ex.: `passwd <usuário> <senha>`) |
| `npm run build:apk` | Gera o APK do celular (exige `APK_KEYSTORE_PASSWORD` no `.env`; ver `env.exemplo`) |
| `npm run lint` | ESLint: erros reprovam, avisos são limpeza de código |
| `npm run test:lock` | Confere se os testes travados continuam intactos |

## 3. Acessar pelo celular (na nuvem)

O sistema roda na nuvem (servidor Oracle). O celular acessa o **endereço público HTTPS** do sistema, que o Caddy
publica com certificado Let's Encrypt. Não há rede local, IP do computador, certificado para instalar nem firewall a liberar.
Para instalar como aplicativo (sem barra de endereços):

- *Android/Chrome*: menu ⋮ → **Instalar app**.
- *iPhone/Safari*: Compartilhar → **Adicionar à Tela de Início**.

O app instalado abre direto no **Atendimento**, em tela cheia.
Para testar no próprio computador, use `http://localhost:3000` (seção 2). Para o celular de teste em rede local, o servidor de desenvolvimento não é o da Rosa: o aparelho precisa do endereço HTTPS da nuvem.

### Trava do app pela digital (casca Android, ADR-0009)

O APK (`npm run build:apk`) pede a **digital** (ou o PIN/padrão do celular) para abrir o app. A trava fica só no
aparelho; o servidor não recebe nada. Regras: ao abrir o app, ou voltar depois de **mais de 5 minutos** fora,
pede a digital; voltar antes disso não pede. Celular **sem bloqueio de tela** abre sem trava e mostra o aviso
"Este celular não tem bloqueio de tela…".

**Testar à mão num celular real** (a máquina de desenvolvimento não roda Android; use pelo menos dois aparelhos,
um com Android 7/8, outro com Android 11 ou mais):

1. Android 7 ou 8 (API 24 a 27): ao abrir, aparece a tela "Desbloquear"; o botão abre o PIN/padrão do sistema.
2. Android 9 ou 10 (API 28 e 29): a digital aparece; o botão "Usar o bloqueio do celular" abre o PIN/padrão.
3. Android 11 ou mais (API 30+): a digital ou o PIN/padrão do próprio prompt libera o app.
4. Celular **sem** PIN nem digital: abre direto e mostra o aviso fixo no topo; nenhuma tela de trava.
5. Sair do app e voltar em uns 4 minutos: **não** pede nada. Em uns 6 minutos: **pede** a digital.
6. Cancelar a digital (voltar ou tocar fora): a tela continua trancada, com o botão "Desbloquear"; não entra em loop.
7. Errar a digital 5 vezes: o próprio Android bloqueia a digital e oferece o PIN; a tela de trava nunca fica sem saída.
8. Abrir um link externo (ex.: WhatsApp) e voltar em menos de 5 min: não pede a digital.
9. Girar o celular durante a tela de digital: o prompt continua e a tela não reinicia.
10. Fechar o app de vez (apps recentes) e abrir de novo: pede a digital (primeira abertura sempre trava).
11. Após desbloquear, a tela em que a Rosa estava aparece (não volta para o início).
12. Sair da conta ou sessão vencida: leva direto ao login, com ou sem digital.
13. Abrir o app depois de desbloquear: o carregamento continua abaixo de 3 s, sem contar o tempo da digital.

## 4. Instalar no computador

No endereço da nuvem (ou em `http://localhost:3000`, no modo de desenvolvimento), use o botão **Instalar aplicativo**
(barra lateral) ou o ícone de instalação na barra de endereços do Edge/Chrome.

## 5. Sem conexão (offline)

- **Computador:** a interface fica guardada no aparelho; telas já abertas continuam visíveis com os **últimos dados
  carregados**. Não há fila no computador: alterações (presença, treinos, cadastros) precisam do servidor. Sem conexão,
  o sistema avisa e não salva.
- **Celular (Atendimento):** as marcações feitas sem conexão (presença, exercícios, avaliações) ficam numa fila no
  aparelho e são enviadas quando a conexão volta, sozinhas. A tela mostra quantas estão pendentes. Se o servidor
  recusar alguma, a tela explica (ver `docs/suporte/codigos-de-erro.md`). Detalhes: ADR-0002.

## 6. Telas

| Rota | Para quê |
| --- | --- |
| `/` Visão geral | Números do dia (calculados), agenda de hoje, presenças a registrar, faltas e remarcações recentes. O superuser vai direto para `/admin` |
| `/agenda` | Semana: programação recorrente com capacidade (x/4, "cheio"). Dia: atendimentos, presença, falta, remarcar |
| `/alunos`, `/alunos/novo`, `/alunos/:id` | Cadastro e ficha: programação semanal, frequência, treinos realizados, avaliações, dados |
| `/treinos`, `/treinos/novo`, `/treinos/:id` | Treinos (blocos reutilizáveis): exercícios, séries, repetições, carga, descanso, ordem, duplicar. `/blocos` leva para `/treinos` |
| `/exercicios`, `/exercicios/novo`, `/exercicios/:id` | Biblioteca de exercícios com foto do aparelho |
| `/frequencia` | Relatório de presenças, faltas e remarcações por período e aluno |
| `/evolucao` | Avaliações físicas, gráficos, variação e comparação entre avaliações |
| `/configuracoes` | Abas por papel: Acesso, Celular, Sistema (computador da Rosa), limites e medidas. Backup e restauração ficam no painel do superuser |
| `/avisos` | Central de avisos (computador e celular) |
| `/conflitos`, `/conflitos/:id` | Alterações do celular que colidiram com o computador: conferir as duas versões |
| `/remarcar/:appointmentId` | Remarcação de falta: sugestões de horário e agenda |
| `/admin/*` (só superuser) | Usuários, auditoria, erros, saúde, aparelhos, sessões e configurações do painel |
| `/nutricionista/configuracoes` (papel nutricionista) | Configurações do papel nutricionista |
| `/atendimento`, `/atendimento/:id`, `/atendimento/:id/avaliacao` | **Celular**: horário atual automático, setas e deslizar entre horários, alunos, treinos, presença, execução, avaliação. No computador, abre numa coluna estreita (modo atendimento) |
| `/anamnese/:token` | Anamnese que o aluno preenche por link (pública) |

No celular só existe o Atendimento e os avisos (cadastros ficam no computador).

## 7. Regras implementadas

- **Horário atual (celular)**: horário que começa agora → em andamento → próximo do dia → estado vazio com navegação. Usa o relógio do aparelho.
- **Capacidade**: limite padrão de 4 por horário, configurável. O 5º aluno (na programação ou numa remarcação) gera aviso e exige confirmação. Aluno com falta libera a vaga.
- **Presença ≠ execução**: são registros separados; um aluno pode estar presente sem ter concluído o treino.
- **Falta e remarcação**: a falta permanece (X vermelho + "Falta"); a remarcação cria **outro** atendimento, marcado como "Remarcação", ligado ao original. Uma falta remarcada não pode ser apagada.
- **Edição de bloco em uso**: o sistema pergunta — atualizar para todos ou criar cópia independente (escolhendo quem passa a usar a cópia).
- **Histórico**: cada execução grava uma fotografia (snapshot) da prescrição. Alterar o bloco depois não muda o passado. Desfazer uma marcação mantém o registro como "desfeito".
- **Exclusão lógica**: inativar aluno, arquivar bloco/exercício, remover dia da programação e desativar medida preservam o histórico.
- **Medidas extensíveis**: novas medidas (nome + unidade) sem mudar o banco. Sem IMC, diagnósticos ou "bom/ruim".

## 8. Dados de demonstração

14 alunas ativas e 1 inativa, 18 exercícios (alguns com ilustração de aparelho, marcada como demonstrativa),
6 blocos, horários de 05:30 a 19:00 (incluindo 07:30 e 08:30), horários lotados (4/4), cinco semanas de histórico
com execuções e faltas, uma remarcação, avaliações com evolução. As datas acompanham o dia em que os dados são carregados.

Para recomeçar: **Administração → Configurações → Sistema → Restaurar demonstração** (ou `npm run seed`).
Para uso real: **Administração → Configurações → Sistema → Apagar tudo e começar do zero**.

> **Atenção:** nas duas opções os dados reais são apagados (alunos, exercícios, treinos e fotos). Só o superuser
> (Allan) vê e usa essas ações; a Rosa não tem mais acesso a elas (decisão de 23/12/2026). Pede a digitação de uma
> frase para liberar o botão. Não usar na base da Rosa sem conferência.

## 9. Produção (nuvem) e backup

O sistema está na nuvem (Oracle, sem Docker, serviço `rosa` na porta 3100 atrás do Caddy). Tudo sobre deploy,
atualização, volta, backup e restauração está em `deploy/oracle/LEIA-ME-DEPLOY.md`.

- **Backup:** diário, criptografado, enviado ao Cloudflare R2 (ADR-0014). A chave privada fica só com o Allan.
  O backup só sai quando o R2 e a chave pública estiverem configurados (seção 6 do LEIA-ME-DEPLOY).
- **Variáveis** (ver `deploy/oracle/env.exemplo`): `PORT` (padrão 3000 no computador; 3100 na Oracle), `HOST`
  (padrão `::`, recua para `0.0.0.0` se a máquina não tiver IPv6), `DATA_DIR` (padrão `./data`).
- **Antes de mudar o `.env` no servidor:** `sudo systemctl restart rosa`.

Checklist de segurança do sistema: [a criar; ver `docs/arquitetura/pendencias-de-decisao.md`]. Referências hoje:
`docs/arquitetura/padroes.md` (segredos e códigos de erro) e `docs/arquitetura/adr/0014-backup-em-outra-hospedagem.md`.

## 10. Estrutura

Estrutura completa e atual, com o que existe em cada pasta: `docs/arquitetura/estrutura.md`. Resumo:

```
shared/domain/      Regras puras, usadas no servidor, nas telas e no celular
server/             API (Express) e banco SQLite nativo do Node (node:sqlite); rotas em app.js
  services/         Regras e consultas por área (alunos, treinos, agenda, avaliações, backup, painel do superuser...)
  migrations.js     Mudanças de estrutura do banco (idempotentes) e a versão (PRAGMA user_version)
src/                Interface React (computador, nutricionista e celular)
  features/         Uma pasta por tela
android/            Casca do APK do celular
tests/              Testes (Vitest)
scripts/            Usuários, restauração de backup, APK, ícones, atalho do Windows
deploy/oracle/      Deploy na Oracle (uso atual)
docs/               Arquitetura (ADRs, contrato da API, modelo de dados), suporte e especificação
data/               Banco e fotos no computador de desenvolvimento (não versionar)
```

## 11. Limitações e decisões a validar com a Rosa Maria

- **Ficha do aluno**: só nome, telefone, observações e situação. Novos campos entram em `STUDENT_FIELDS` (`src/features/students/StudentForm.jsx`) e no campo `extra` do banco.
- **Horários**: aceitamos qualquer HH:MM e duração por aluno (padrão 60 min). Confirmar se todos os atendimentos têm 1 hora.
- **Capacidade**: contada por horário de início. Horários sobrepostos (ex.: 07:30 e 08:00) não se somam. Confirmar.
- **Falta libera vaga** para remarcação no mesmo horário. Confirmar.
- **Domingo** aparece na agenda (um exemplo de demonstração). Confirmar dias de funcionamento.
- **Usuários**: criação, troca de senha, ativação e desativação pelo painel do superuser (`/usuarios`) e pelo terminal (`npm run users`). Exclusão de usuário é só do superuser.
- **Offline**: só leitura do que já foi carregado; não há sincronização de alterações feitas offline.
- **Fotos**: guardadas no servidor (pasta `data/uploads`), reduzidas para até 1280 px no navegador antes do envio.
- **Ilustrações de aparelhos** da demonstração são desenhos genéricos, não fotos reais.
- **Logotipo**: monograma "R" e nome reconstruídos a partir do cartaz (não há arquivo vetorial oficial).

## 12. Verificação antes do push

O GitHub Actions está sem cota, então os gates rodam no seu computador antes de cada `git push`, por um gancho em `.githooks/pre-push`. Ele roda, nesta ordem, e para na primeira falha:

1. `npm run lint`
2. `npx vitest run`
3. `npm run test:lock`
4. `npm run build`

Ativação (uma vez por clone): `npm run hooks:install`. O `npm install` também ativa sozinho (script `prepare`).

Em emergência, para pular os gates: `SKIP_PREPUSH=1 git push`. O aviso aparece no terminal. Use com moderação e registre o motivo no PR.
