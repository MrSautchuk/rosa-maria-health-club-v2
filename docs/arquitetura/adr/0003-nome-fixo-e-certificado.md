# ADR-0003: Nome fixo do computador na rede (`rosamaria.local` / `rosamaria.home.arpa`) e certificado

**Status:** DESCARTADO em 20/12/2026 (sistema na nuvem: sem nome fixo na rede da academia; o certificado vem do Let's Encrypt, ver ADR-0013) · **Data:** 29/11/2026
**Requisitos:** CA-13.7, CA-16.1, CA-16.4, RNF-05, RNF-06, RNF-SEG-01, RNF-SEG-06 · **Card:** #32, #37

## Contexto

- A digital no navegador (WebAuthn) só funciona com um **nome**, nunca com IP.
- O navegador separa os dados do app por endereço. Se o app foi instalado num IP e o IP muda, a fila
  de pendências e a digital ficam presas no endereço antigo. Com nome fixo, o endereço do app não muda
  (resolve CA-16.1).
- A CA local (`server/certs.js`) hoje só assina `localhost` e IPs privados (RNF-SEG-06).
- Ainda não sabemos o roteador do estúdio nem se o celular da Rosa abre `.local` (Allan levanta depois
  de terça). **O desenho não pode depender disso.**

## Decisão

### 1. Dois nomes, um escolhido na instalação

| Ordem | Endereço do app no celular | Como o nome chega ao celular | Digital |
| --- | --- | --- | --- |
| 1º | `https://rosamaria.local:3443` | O próprio sistema anuncia por mDNS (`multicast-dns`) | Sim |
| 2º | `https://rosamaria.home.arpa:3443` | Cadastro no DNS do roteador + reserva de IP | Sim |
| Último recurso | `https://<IP reservado>:3443` | Reserva de IP no roteador | **Não**: só código (CA-13.7 permite) |

- O certificado do servidor sai **sempre com os dois nomes + `localhost` + IPs atuais**. Assim a escolha
  do dia da instalação não exige gerar nada de novo.
- A escolha fica na configuração `lan_hostname` (`rosamaria.local`, `rosamaria.home.arpa` ou vazio).
  A tela de Configurações mostra o endereço escolhido como "endereço do celular" e o link do
  certificado.
- O anúncio mDNS roda sempre (custo quase zero) e se atualiza quando o IP muda. Se a porta UDP 5353
  estiver bloqueada, o sistema continua funcionando por IP e mostra aviso com código `NET-`.

### 2. Certificado (`server/certs.js`)

- `PERMITTED_DNS` passa a `['localhost', 'rosamaria.local', 'rosamaria.home.arpa']`. A restrição de
  nomes continua: a CA não serve para imitar site da internet (RNF-SEG-06).
- A CA guarda junto dela a lista de nomes permitidos com que foi feita. **A CA só é refeita quando essa
  lista muda.** Nesta entrega muda uma vez; a Rosa reinstala o certificado no celular **uma vez**
  (Allan, 29/11/2026). Atualizações normais não mexem na CA.
- O certificado do servidor (não a CA) é refeito quando o IP muda, como hoje. Isso não exige
  reinstalar nada no celular.
- Certificados ficam em `dados\certs\`, fora da pasta de versão, e passam intactos pela atualização
  (CA-15.2).

### 3. Portas e o que cada uma serve

| Porta | Quem usa | O que serve |
| --- | --- | --- |
| HTTP 3000 | Computador (`http://localhost:3000`) | App e API **só para conexões da própria máquina** (loopback). Para quem vem da rede: só `/certificado.crt`, `/api/health` e redirecionamento para o HTTPS |
| HTTPS 3443 | Celular | App e API completos, com código de acesso (ADR-0004) |

Motivo: hoje a API inteira responde em HTTP pela rede. Com dados de saúde, nada de aluno pode passar
sem criptografia pela rede (RNF-SEG-01).

### 4. Celular que não acha o computador (CA-16.4, RNF-06)

- O celular consulta `GET /api/health` (sem dado de aluno). Se falha por 2 minutos seguidos com o
  Wi-Fi ligado, mostra o passo exato com código `NET-` (lista do card #26).
- O instalador (`scripts/windows/liberar-firewall.ps1`) libera TCP 3000/3443 e UDP 5353. Se não
  conseguir, a mensagem diz o que liberar, com código `NET-` (RNF-06).

## Opções consideradas

| Opção | Por que não |
| --- | --- |
| Só IP fixo por reserva | WebAuthn recusa IP; vira só o último recurso |
| `nip.io` ou outro DNS público | Usa internet e serviço externo (RNF-15) |
| Bonjour da Apple instalado no Windows | Programa a mais para instalar e atualizar; o Windows 10/11 e o `multicast-dns` bastam |

## Consequências

**Boas:** o endereço do app não muda quando o IP muda; a digital funciona onde o nome funcionar; a
escolha final fica para o dia da instalação sem retrabalho.

**Ruins / riscos:**
- Android 10 e 11 podem não abrir `.local` no Chrome. Plano: `rosamaria.home.arpa` pelo roteador.
- Roteador de operadora sem DNS local e celular sem `.local` → fica no IP, sem digital, só código.
  Aceitável pela CA-13.7; aviso explicado ao Allan.
- O Windows já tem um respondedor mDNS próprio na porta 5353; o `multicast-dns` divide a porta
  (`reuseAddr`). Precisa ser testado no notebook real (pendência de infraestrutura).
- Trocar o endereço do app depois de instalado = reinstalar o app no celular **depois** de esvaziar a
  fila. A tela de troca de endereço avisa isso.
