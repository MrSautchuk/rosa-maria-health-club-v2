# ADR-0005: Backup diário por Gmail, criptografado para o código de recuperação (substituído pelo ADR-0014)

**Status:** DESCARTADO em 20/12/2026 (substituído pelo ADR-0014, backup em outra hospedagem) · **Data:** 29/11/2026 · **Requisitos:** RF-14 (CA-14.1 a 14.6), RN-06, RN-07,
RN-08, RN-10, RNF-15, RNF-SEG-04, RNF-SEG-05 · **Card:** #35

## Contexto

O backup sai sozinho todo dia, sem ninguém digitar nada. Mas o arquivo só pode ser aberto com o código
de recuperação (RNF-SEG-04), e esse código **não fica guardado** no computador, só o resumo
(RNF-SEG-05). Então o servidor precisa conseguir **trancar** o arquivo sem conseguir **abri-lo**.

## Decisão

### 1. Chave em duas partes (cadeado aberto)

Pense num cadeado: qualquer um fecha, só quem tem a chave abre.

- Na geração do código de recuperação (CA-13.1), o servidor cria um par de chaves X25519
  (`node:crypto`): a parte **pública** (o cadeado) fica guardada normalmente em `auth_state`; a parte
  **privada** (a chave) é trancada com uma chave derivada do código de recuperação (scrypt) e só fica
  guardada trancada.
- Todo backup é trancado com a parte pública. Para abrir, é preciso destrancar a parte privada, e para
  isso é preciso o código de recuperação.
- A parte privada trancada vai **junto, no cabeçalho de cada arquivo**. Assim, num computador novo,
  basta o arquivo e o código (CA-14.6).

### 2. Formato do arquivo `.rmbackup` (formato 1)

```
RMBK1                      5 bytes fixos: "isto é um backup do Rosa Maria, formato 1"
<tamanho do cabeçalho>     4 bytes
<cabeçalho JSON>           versão do app, versão do banco (migrations), data, parâmetros do scrypt,
                           sal, chave privada trancada, chave pública temporária, vetor do AES-GCM
<conteúdo cifrado>         banco SQLite compactado (gzip) e cifrado com AES-256-GCM
```

- Cópia consistente com o sistema ligado: `VACUUM INTO` num arquivo temporário; nesse arquivo apaga-se
  a tabela `sessions` (sem utilidade num backup). **Sem fotos** (RN-07).
- Não usar ZIP com senha: o Gmail bloqueia anexo compactado criptografado.
- Acima de 20 MB, não envia e dá erro `BKP-` (limite do Gmail é 25 MB; margem para o cabeçalho MIME).

### 3. Envio

- `nodemailer` pelo SMTP do Gmail (`smtp.gmail.com`, 465, TLS) com **senha de app** da conta de backup
  (exige verificação em duas etapas, passo do Allan na instalação). A conta envia para ela mesma.
- Endereço e senha de app: o endereço em `settings`; a senha num arquivo `dados\segredos\email.json`,
  fora do Git, com permissão do Windows só para a conta que roda o sistema (`icacls`, RNF-SEG-05). A API
  aceita a senha só para gravar, nunca devolve, e só com o código de recuperação
  (`POST /api/backup/password`, ADR-0010).
- Limpeza dos e-mails com mais de 30 dias: Apps Script do Gmail, fora do sistema (RN-10).

### 4. Quando roda (RN-07, CA-14.3)

- Um verificador interno roda a cada 5 minutos com o servidor ligado (sem Agendador do Windows).
- Regra (função pura `server/services/backup/schedule-rule.js`): o "último horário previsto" é hoje no
  horário escolhido, se já passou; senão, ontem no horário escolhido. Se não há backup bom depois dele,
  faz agora.
- Depois de uma falha, espera 30 min para tentar de novo (não insistir a cada 5 min no Gmail).
- Cada tentativa vira uma linha em `backup_runs` (início, fim, resultado, código de erro, tamanho,
  motivo: horário, atrasado, manual).

### 5. Alerta (RN-08, CA-14.4)

Primeira falha → aviso na central (`notifications`, tipo `backup_failed`, com o código `BKP-`) e faixa
"Alerta, estamos enfrentando problemas ao realizar o backup | Cód. de erro <código>". Só some quando um
backup dá certo.

### 6. Restauração (CA-14.6)

- Só no computador (loopback). Permitida quando o sistema ainda não foi configurado (computador novo)
  ou com sessão aberta.
- Passos: confere o cabeçalho → destranca com o código de recuperação (scrypt; tentativas contam no
  limite de RN-04) → decifra e descompacta → `PRAGMA integrity_check` → aplica as migrations que
  faltarem → guarda o banco atual em `copias\` → troca o arquivo → reinicia a conexão.
- Fotos ficam em branco (o banco aponta para arquivos que não existem; a tela mostra "sem foto").
- ~~Depois de restaurar, valem o código de acesso e os aparelhos do backup: o celular da Rosa continua
  sincronizando com o computador novo sem nova configuração (o certificado, sim, precisa ser instalado
  de novo, porque a CA é do computador).~~ *(substituído em 21/12/2026: ADR-0012 tira o código de acesso e ADR-0003 tira o certificado local; a restauração no novo servidor passa pelo login e senha, e o backup vai para o Cloudflare R2, ADR-0014.)*

## Opções consideradas

| Opção | Por que não |
| --- | --- |
| Guardar o código de recuperação para cifrar | Viola RNF-SEG-05 |
| Chave simétrica guardada em arquivo no disco | Funciona, mas quem pega o disco abre todos os backups antigos; o cadeado aberto evita isso sem custo |
| OAuth do Google (Gmail API) | Projeto no Google Cloud, renovação de autorização; complexo demais |
| ZIP com senha | Gmail bloqueia; criptografia do ZIP é fraca |

## Consequências

**Boas:** o computador não consegue ler os próprios backups antigos; o arquivo é autossuficiente com o
código; sem serviço novo além do Gmail.

**Ruins / riscos:**
- O Google pode endurecer as senhas de app. Plano: alerta `BKP-` na primeira falha, botão de teste.
- Perdeu o código de recuperação = backups ilegíveis (já na spec; o Allan guarda no gerenciador).
- O que aconteceu entre o último backup e a perda do computador se perde (até 24 h).
