# ADR-0006: Pacote de atualização por pendrive, assinado, com volta automática

**Status:** DESCARTADO em 19/12/2026 (o sistema roda na nuvem; não há atualização por pendrive na academia) · **Data:** 29/11/2026 · **Requisitos:** RF-15 (CA-15.1 a 15.5), RNF-11,
RNF-SEG-07, RN-06 (`UPD-`) · **Card:** #36 (devops-engineer)

## Contexto

O Allan atualiza no estúdio, com pendrive, sem internet. A atualização não pode estragar dados e, se
falhar, precisa voltar sozinha. Ameaça A7: pendrive com arquivo trocado.

## Decisão

### 1. Instalação no computador da Rosa

```
C:\RosaMaria\
  versoes\1.2.0\  versoes\1.3.0\   cada versão na sua pasta (app\ + runtime\); mantém as 2 últimas
  versao-atual.txt                 qual versão o atalho abre
  atualizador\                     o atualizador instalado (atualizado junto com cada versão boa)
  chaves\atualizacao-publica.pem   chave pública do Allan para conferir pacotes
  dados\                           banco, fotos, certs, segredos, configurações: NUNCA dentro de versoes\
  copias\                          cópia dos dados feita antes de cada atualização (mantém as 3 últimas)
```

O servidor recebe `DATA_DIR=C:\RosaMaria\dados` (já suportado por `server/config.js`). O atalho
"Iniciar Rosa Maria" lê `versao-atual.txt` e liga `versoes\<versão>\runtime\node.exe`.

### 2. O pacote no pendrive (pasta comum, sem ZIP)

```
RosaMaria-atualizacao-1.3.0\
  app\             servidor, telas compiladas (dist), node_modules de produção
  runtime\         Node 22 portátil na versão testada
  atualizador\     cópia nova do atualizador
  manifesto.json   { versao, versao_banco, formato_sync_minimo, data, arquivos: [{caminho, sha256, tamanho}] }
  manifesto.sig    assinatura Ed25519 do manifesto.json
  ATUALIZAR.cmd    dois cliques: chama C:\RosaMaria\atualizador com a pasta do pendrive
```

- Gerado por `scripts/release/montar-pacote.js` na máquina do Allan. A **chave privada** de assinatura
  fica no gerenciador de senhas do Allan e é informada na hora (caminho de arquivo fora do repositório);
  nunca no Git, nunca no pendrive.
- **Quem confere é o atualizador já instalado**, com a chave pública já instalada. O pacote não traz
  chave pública nem pode trocá-la. (Quem tem acesso físico e roda outro programa do pendrive está fora
  do que o sistema consegue impedir; o sistema garante que o **seu** atualizador recusa pacote não
  assinado.)
- Primeira instalação desta estrutura: feita pelo Allan, presencialmente, copiando a pasta e movendo
  `data\` atual para `C:\RosaMaria\dados\`.

### 3. Passos do atualizador (`updater/`, Node puro)

| # | Passo | Se falhar |
| --- | --- | --- |
| 1 | Confere a assinatura do manifesto e o SHA-256 e tamanho de cada arquivo | Para com `UPD-`; **nada foi alterado** (RNF-SEG-07) |
| 2 | Confere espaço em disco (pacote + cópia + 200 MB) | Para com `DISK-`; nada alterado |
| 3 | Copia o pacote para `versoes\<nova>\` (a atual fica intacta) | Apaga a pasta nova; `UPD-` |
| 4 | Para o servidor e copia `dados\` inteira, com fotos, certificados e segredos, para `copias\<data>-<versão antiga>\` (CA-15.1, CA-15.2) | Liga a versão antiga; `UPD-` |
| 5 | Liga a versão nova (ela aplica as migrations ao iniciar, ADR-0007) | Volta (passo 7) |
| 6 | Pergunta `GET /api/health` por até 60 s e confere a versão | Volta (passo 7) |
| 7 | **Volta:** para a nova, devolve `dados\` da cópia, mantém `versao-atual.txt` na antiga, liga a antiga e confere o health (CA-15.3) | Mostra `UPD-` e o passo manual para o Allan |
| 8 | Deu certo: grava `versao-atual.txt`, atualiza `atualizador\`, apaga versões além das 2 últimas, mostra "Versão 1.3.0 instalada" (CA-15.4) | — |

- Resultado gravado em `dados\atualizacao-resultado.json`; o servidor lê ao iniciar e cria o aviso do
  tipo `update` na central (RF-17).
- `versao-atual.txt` é trocado por "grava em arquivo temporário e renomeia", para nunca ficar pela metade.
- A volta devolve a **cópia dos dados**, não roda migrations "para trás": é mais simples e mais seguro.

### 4. Celular (CA-15.5)

O service worker já pega a versão nova na próxima conexão. Regras obrigatórias para toda versão nova:
- O servidor aceita operações de sincronização de todos os formatos desde `formato_sync_minimo`
  (ADR-0002). Baixar esse mínimo exige novo ADR.
- Mudança no formato do armazenamento do celular vem com migração no próprio celular (versão do Dexie)
  e nunca apaga a fila.

## Opções consideradas

| Opção | Por que não |
| --- | --- |
| `npm install` no estúdio | Precisa de internet e pode trazer versão diferente da testada |
| Instalador MSI/Inno Setup | Mais uma ferramenta para aprender; não resolve a volta automática melhor que isso |
| ZIP único | Allan não consegue conferir o conteúdo; extrair é mais um passo que pode falhar |
| Só hash, sem assinatura | Quem troca o arquivo troca o hash junto |

## Consequências

**Boas:** dados nunca dentro da pasta de versão; volta automática testável com o banco de demonstração
(RNF-11); integridade conferida antes de mexer em qualquer coisa.

**Ruins / riscos:** cada versão ocupa ~100 MB (Node portátil + `node_modules`); mantendo 2 versões e 3
cópias, uns 300 a 400 MB. Se o Allan perder a chave privada, gera outra e reinstala a chave pública
presencialmente (novo ADR).
