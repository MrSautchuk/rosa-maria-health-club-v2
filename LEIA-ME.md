# Rosa Maria Health Club — Gestão de treinos (protótipo)

Ferramenta da personal trainer para organizar alunos, exercícios, blocos de treino, agenda,
frequência e evolução física. Funciona no computador (gestão) e no celular (consulta durante o atendimento),
como aplicativo instalável (PWA), sem barra de endereços.

> Os dados que vêm instalados são **fictícios**, para demonstração.

---

## 1. Como abrir (uso diário no computador)

Dê dois cliques no atalho **Rosa Maria Health Club** da Área de Trabalho.
Ele liga o servidor (se ainda não estiver ligado) e abre o sistema numa janela própria, sem barra de endereços.

- Para encerrar o servidor: Menu Iniciar → *Rosa Maria Health Club* → **Parar servidor Rosa Maria**.
- Se o atalho sumir: rode `scripts\windows\criar-atalho.ps1` (botão direito → *Executar com o PowerShell*).
- Alternativa: dois cliques em `Iniciar Rosa Maria.cmd`, na pasta do sistema.

## 2. Instalação (uma vez)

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
Para testar no próprio computador, use `http://localhost:3000` (seção 2).

## 4. Instalar no computador

Além do atalho, é possível instalar pelo navegador: em `http://localhost:3000`, use o botão **Instalar aplicativo**
(barra lateral) ou o ícone de instalação na barra de endereços do Edge/Chrome.

## 5. Sem conexão (offline)

- A interface fica guardada no aparelho; telas já abertas continuam visíveis com os **últimos dados carregados**.
- **Alterações precisam do servidor** (presença, treinos, cadastros). Sem conexão, o sistema avisa e não salva —
  não existe fila de sincronização nesta versão.

## 6. Telas

| Rota | Para quê |
| --- | --- |
| `/` Visão geral | Números do dia (calculados), agenda de hoje, presenças a registrar, faltas e remarcações recentes |
| `/agenda` | Semana: programação recorrente com capacidade (x/4, "cheio"). Dia: atendimentos, presença, falta, remarcar |
| `/alunos`, `/alunos/:id` | Cadastro e ficha: programação semanal, frequência, treinos realizados, avaliações, dados |
| `/blocos`, `/blocos/:id` | Blocos reutilizáveis: exercícios, séries, repetições, carga, descanso, ordem, duplicar |
| `/exercicios` | Biblioteca de exercícios com foto do aparelho |
| `/frequencia` | Relatório de presenças, faltas e remarcações por período e aluno |
| `/evolucao` | Avaliações físicas, gráficos, variação e comparação entre avaliações |
| `/configuracoes` | Limite por horário, duração padrão, medidas, instalação, restaurar/limpar dados |
| `/atendimento` | **Celular**: horário atual automático, setas e deslizar entre horários, alunos, blocos, presença, execução, remarcação |

No celular só existe o Atendimento (cadastros ficam no computador). No computador, o Atendimento abre numa coluna
estreita pelo botão **Modo atendimento**, para testes.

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

Para recomeçar: **Configurações → Restaurar demonstração** (ou `npm run seed`).
Para uso real: **Configurações → Apagar tudo e começar do zero**.

## 9. Hospedagem futura em VPS

O mesmo código roda na VPS. Com Docker:

```bash
# na VPS (DNS do domínio apontando para ela); edite deploy/Caddyfile com o domínio
docker compose -f deploy/docker-compose.yml up -d --build
```

O Caddy emite o certificado HTTPS (Let's Encrypt) — então não é preciso instalar certificado no celular.
Sem Docker: `npm ci && npm run build && DATA_DIR=/var/lib/rosamaria node server/index.js`
atrás de Nginx/Caddy. O Node fala só HTTP simples na porta configurada; o HTTPS é do proxy.
**Backup**: copie a pasta de dados (`data/` ou o volume `dados`) — contém o banco
`rosamaria.db` e as fotos em `uploads/`.

Variáveis: `PORT` (3000), `HOST` (0.0.0.0), `DATA_DIR` (./data).

> O sistema tem login (usuário e senha, com papéis). Antes de publicar na internet, ainda é preciso revisar o que vai exposto (HTTPS pelo Caddy e backup).

## 10. Estrutura

```
shared/domain/      Regras puras, usadas no servidor e na interface (agenda, capacidade, frequência, blocos, evolução, validação)
server/             API (Express) + SQLite nativo do Node (node:sqlite)
  services/         Regras de persistência por área (alunos, exercícios, blocos, programação, atendimentos, avaliações)
  seed.js           Dados de demonstração
src/                Interface React
  features/         Uma pasta por área (dashboard, students, exercises, blocks, agenda, attendance, evolution, settings, mobile)
  components/       Componentes de interface reutilizáveis
  styles/           Tokens (cores, tipografia, espaços) e estilos — ver DESIGN.md
tests/              Testes (Vitest)
scripts/windows/    Atalho e iniciar/parar
deploy/             Docker Compose + Caddy para VPS
data/               Banco e fotos (criado ao rodar; não versionar)
```

## 11. Limitações e decisões a validar com a Rosa Maria

- **Ficha do aluno**: só nome, telefone, observações e situação. Novos campos entram em `STUDENT_FIELDS` (`src/features/students/StudentForm.jsx`) e no campo `extra` do banco.
- **Horários**: aceitamos qualquer HH:MM e duração por aluno (padrão 60 min). Confirmar se todos os atendimentos têm 1 hora.
- **Capacidade**: contada por horário de início. Horários sobrepostos (ex.: 07:30 e 08:00) não se somam. Confirmar.
- **Falta libera vaga** para remarcação no mesmo horário. Confirmar.
- **Domingo** aparece na agenda (um exemplo de demonstração). Confirmar dias de funcionamento.
- **Usuários**: a criação, troca e exclusão de usuários pelo painel do administrador ainda não existe; por enquanto é pela linha de comando (`npm run users`).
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
