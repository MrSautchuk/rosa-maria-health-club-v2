// Lista oficial dos códigos de erro (RN-06, card #26). Cada código diz o que aconteceu, a mensagem
// que a Rosa vê, o que ela faz e o que o Allan faz no suporte. Serve ao servidor, às telas e ao celular.
// A mesma lista, em tabela, fica em docs/suporte/codigos-de-erro.md: mudou aqui, muda lá.
//
// Formato (RN-06): área + 3 dígitos. Faixas (padroes.md §1): x-1xx conexão/envio, x-2xx dados/formato,
// x-3xx permissão/espaço, x-9xx inesperado.
// Regra de texto (RNF-14): `message` e `userAction` são lidos pela Rosa, então sem termo técnico.

export const ERROR_CODE_FORMAT = /^(BKP|SYNC|NET|DISK|UPD|AUTH)-\d{3}$/;

export const ERROR_CODES = [
  // --- BKP: backup por e-mail (ADR-0005) ---
  {
    code: 'BKP-101',
    meaning: 'Falha ao conectar no e-mail do backup (SMTP do Gmail recusou a conexão ou a senha de app).',
    message: 'Não deu para enviar o backup: o e-mail não aceitou a conexão.',
    userAction: 'Confira a internet do computador e tente de novo. Se continuar, avise o Allan.',
    supportAction: 'Testar a internet do computador e o envio pelo botão de teste; se a senha de app foi revogada no Google, gerar outra e trocar (T-12.19).',
  },
  {
    code: 'BKP-201',
    meaning: 'O arquivo de backup não abre na restauração (cabeçalho inválido, arquivo corrompido ou código de recuperação que não destranca).',
    message: 'Não deu para abrir este backup. Nada foi alterado.',
    userAction: 'Confira se o código de recuperação está certo e se o arquivo veio do e-mail de backup. Se continuar, avise o Allan.',
    supportAction: 'Conferir se o anexo veio completo do e-mail certo e tentar outro backup mais antigo com o código de recuperação.',
  },
  {
    code: 'BKP-202',
    meaning: 'Configuração do backup incompleta: falta a chave para trancar o arquivo ou a senha do e-mail ainda não foi configurada.',
    message: 'O backup ainda não está pronto para sair.',
    userAction: 'Avise o Allan para terminar a configuração do backup.',
    supportAction: 'Gerar o código de recuperação (cria a chave) e/ou gravar a senha de app do e-mail; depois enviar um backup de teste.',
  },
  {
    code: 'BKP-301',
    meaning: 'O arquivo de backup passou de 20 MB e não foi enviado (limite do anexo, ADR-0005 §2).',
    message: 'O backup ficou grande demais para ir por e-mail e não foi enviado.',
    userAction: 'Avise o Allan.',
    supportAction: 'Verificar o tamanho do banco e o que cresceu; combinar outra forma de cópia com o tech-lead.',
  },
  {
    code: 'BKP-901',
    meaning: 'Um backup ficou "running" e foi interrompido (computador desligado no meio); marcado como "failed" ao ligar.',
    message: 'O último backup foi interrompido antes de terminar.',
    userAction: 'Deixe o computador ligado no horário do backup. Se acontecer de novo, avise o Allan.',
    supportAction: 'Conferir em backup_runs se o próximo backup saiu; se repetir, ver o log do backup.',
  },
  // --- SYNC: envio de marcações do celular (ADR-0002) ---
  {
    code: 'SYNC-101',
    meaning: 'O celular enviou um lote de marcações e o computador respondeu com falha inesperada (500); as marcações continuam na fila do celular.',
    message: 'Não deu para enviar as marcações do celular agora. Elas continuam guardadas no celular.',
    userAction: 'Continue usando normalmente; o celular tenta de novo sozinho. Se continuar, avise o Allan.',
    supportAction: 'Ver no servidor.log a linha de erro do sync na hora do envio e corrigir a causa.',
  },
  {
    code: 'SYNC-201',
    meaning: 'Formato de operação não suportado: o lote inteiro foi recusado (400, SyncFormatError). Em geral, versões diferentes do app no celular e no computador.',
    message: 'O celular está com uma versão diferente do computador e não conseguiu enviar as marcações.',
    userAction: 'Feche e abra o app no celular. Se continuar, avise o Allan.',
    supportAction: 'Conferir as versões do app no celular e no computador e atualizar o que estiver atrasado.',
  },
  {
    code: 'SYNC-202',
    meaning: 'Operação rejeitada: o atendimento não existe mais no computador (ADR-0002 §6).',
    message: 'Esta marcação feita no celular não pôde ser usada: o atendimento não existe mais. Nada foi alterado.',
    userAction: 'Confira o atendimento na agenda do computador e marque de novo, se for preciso.',
    supportAction: 'Nada a corrigir no sistema; ajudar a Rosa a refazer a marcação, se ela pedir.',
  },
  {
    code: 'SYNC-203',
    meaning: 'Operação rejeitada: o aluno foi inativado (ADR-0002 §6).',
    message: 'Esta marcação feita no celular não pôde ser usada: o aluno está inativo. Nada foi alterado.',
    userAction: 'Se o aluno voltou, reative o cadastro e marque de novo.',
    supportAction: 'Nada a corrigir no sistema; orientar a reativação do aluno, se for o caso.',
  },
  {
    code: 'SYNC-204',
    meaning: 'Operação rejeitada: exercício marcado num atendimento com falta (ADR-0002 §6).',
    message: 'Esta marcação feita no celular não pôde ser usada: o aluno está com falta neste atendimento. Nada foi alterado.',
    userAction: 'Corrija a presença do aluno e marque o exercício de novo.',
    supportAction: 'Nada a corrigir no sistema; orientar a correção da presença.',
  },
  {
    code: 'SYNC-205',
    meaning: 'Operação rejeitada: o tipo de medida não existe mais (ADR-0002 §6).',
    message: 'Esta marcação feita no celular não pôde ser usada: a medida não existe mais. Nada foi alterado.',
    userAction: 'Lance a avaliação de novo no computador com as medidas que existem.',
    supportAction: 'Nada a corrigir no sistema; conferir se a medida foi apagada de propósito.',
  },
  {
    code: 'SYNC-301',
    meaning: 'Os dados guardados no celular passaram de 40 MB (modelo-de-dados §6, RNF-09).',
    message: 'O app está guardando dados demais no celular.',
    userAction: 'Avise o Allan.',
    supportAction: 'Conferir o que ocupa espaço no IndexedDB do celular e avaliar com o tech-lead a limpeza de dados antigos.',
  },
  // --- NET: rede local (ADR-0003) ---
  {
    code: 'NET-101',
    meaning: 'O anúncio mDNS (UDP 5353) está bloqueado: o nome rosamaria.local não aparece na rede; o sistema segue pelo IP.',
    message: 'O nome do sistema não aparece na rede, mas ele continua funcionando pelo endereço com números.',
    userAction: 'Pode continuar usando normalmente. Avise o Allan quando puder.',
    supportAction: 'Liberar a porta UDP 5353 no firewall/antivírus do computador ou no roteador.',
  },
  {
    code: 'NET-102',
    meaning: 'O celular não acha o computador há 2 minutos estando na mesma rede (CA-16.4).',
    message: 'Não estou achando o computador. Você pode continuar marcando normalmente.',
    userAction: 'Confira se o computador está ligado e com o Rosa Maria aberto, e se o celular está no Wi-Fi do estúdio. Depois toque em Procurar de novo.',
    supportAction: 'Conferir IP do computador, Wi-Fi do celular e se o processo está rodando; ver NET-301 se for bloqueio.',
  },
  {
    code: 'NET-301',
    meaning: 'Firewall ou antivírus está bloqueando o acesso ao computador pela rede local (RNF-06, ADR-0003 §4).',
    message: 'Algum programa de proteção do computador está bloqueando o celular.',
    userAction: 'Avise o Allan.',
    supportAction: 'Criar a regra de entrada para a porta do sistema no firewall/antivírus, só para a rede privada.',
  },
  // --- DISK: disco do computador ---
  {
    code: 'DISK-301',
    meaning: 'Espaço livre no disco do computador abaixo de 1 GB (CA-16.2).',
    message: 'Pouco espaço no computador.',
    userAction: 'Avise o Allan para liberar espaço.',
    supportAction: 'Liberar espaço no disco (lixeira, downloads, arquivos temporários) até passar de 1 GB.',
  },
  {
    code: 'DISK-302',
    meaning: 'Sem espaço no disco para instalar a atualização (ADR-0006 passo 2); nada foi alterado.',
    message: 'Não tem espaço no computador para instalar a atualização. Nada foi alterado.',
    userAction: 'Avise o Allan para liberar espaço.',
    supportAction: 'Liberar espaço no disco e rodar a atualização de novo.',
  },
  // --- UPD: atualização (ADR-0006) ---
  {
    code: 'UPD-201',
    meaning: 'A atualização falhou e o sistema voltou para a versão anterior (ADR-0006 passo 7).',
    message: 'A atualização não deu certo. Voltamos para a versão anterior e seus dados estão como antes.',
    userAction: 'Avise o Allan.',
    supportAction: 'Ver o log do updater, corrigir a causa e mandar a atualização de novo.',
  },
  {
    code: 'UPD-202',
    meaning: 'O pacote de atualização não confere (assinatura ou integridade inválida); nada foi alterado (RNF-SEG-07).',
    message: 'O arquivo da atualização não é confiável e não foi instalado. Nada foi alterado.',
    userAction: 'Não use este arquivo. Avise o Allan.',
    supportAction: 'Baixar de novo o pacote oficial e conferir a assinatura; se repetir, investigar a origem do arquivo.',
  },
  {
    code: 'UPD-301',
    meaning: 'Não deu para copiar o pacote ou os dados antes da troca de versão (ADR-0006 passos 3 e 4); a versão antiga continua.',
    message: 'A atualização não foi instalada. O sistema continua na versão de antes.',
    userAction: 'Avise o Allan.',
    supportAction: 'Ver permissões e espaço da pasta do sistema e da pasta de dados; rodar a atualização de novo.',
  },
  {
    code: 'UPD-901',
    meaning: 'A volta para a versão anterior falhou (ADR-0006 passo 7): precisa de passo manual.',
    message: 'A atualização não deu certo e o sistema não abriu.',
    userAction: 'Não mexa no computador e avise o Allan.',
    supportAction: 'Restaurar manualmente a pasta da versão anterior e a cópia dos dados feita antes da atualização.',
  },
  // --- AUTH: acesso (ADR-0004, ADR-0010) ---
  {
    code: 'AUTH-301',
    meaning: 'Sem sessão válida no computador ou token de celular vencido/inexistente (401).',
    message: 'Seu acesso venceu.',
    userAction: 'Digite o código de acesso de novo.',
    supportAction: 'Nada a fazer se for só a sessão vencida; se repetir logo depois de entrar, ver o relógio do computador e o log de auth.',
  },
  {
    code: 'AUTH-302',
    meaning: 'O código de acesso digitado não confere (401, WrongCode).',
    message: 'O código não confere.',
    userAction: 'Confira os números e tente de novo.',
    supportAction: 'Se a Rosa perdeu o código, redefinir o acesso com o código de recuperação.',
  },
  {
    code: 'AUTH-303',
    meaning: 'O código de recuperação digitado não confere (401, ADR-0010 §1).',
    message: 'O código de recuperação não confere.',
    userAction: 'Confira com o papel do Allan.',
    supportAction: 'Conferir o código de recuperação no gerenciador de senhas.',
  },
  {
    code: 'AUTH-304',
    meaning: 'Rota só do computador chamada pela rede (403, x-local-only).',
    message: 'Esta parte só pode ser usada no próprio computador do estúdio.',
    userAction: 'Faça isso direto no computador.',
    supportAction: 'Se a chamada veio do próprio computador, conferir se o acesso está sendo feito por localhost.',
  },
  {
    code: 'AUTH-305',
    meaning: 'O celular foi desconectado (aparelho revogado em Configurações): o token dele não vale mais (401).',
    message: 'Este celular foi desconectado do computador.',
    userAction: 'Para usar de novo, conecte o celular outra vez pelo computador, em Configurações.',
    supportAction: 'Se a Rosa não desconectou, conferir a lista de aparelhos e registrar o celular de novo.',
  },
  {
    code: 'AUTH-306',
    meaning: 'O papel de quem entrou não pode usar esta parte, ou a parte não está na tabela de permissões (403, fechado por padrão, RN-S4).',
    message: 'Seu acesso não permite esta ação.',
    userAction: 'Se precisar desta função, peça ao Allan.',
    supportAction: 'Conferir o papel do usuário (coluna role_code da tabela users) e, se a rota é de quem deveria ter acesso, a linha dela em shared/domain/permissions.js.',
  },
  {
    code: 'AUTH-307',
    meaning: 'A conta ainda tem senha provisória: só a troca de senha é liberada até o primeiro acesso ser concluído (403, decisão de 17/12/2026).',
    message: 'Troque sua senha para continuar.',
    userAction: 'Defina sua nova senha na tela que apareceu.',
    supportAction: 'Conferir se a conta ainda está com a senha provisória (users.must_change_password = 1); se a Rosa já trocou e o erro continua, ver o log de auth.',
  },
  {
    code: 'AUTH-901',
    meaning: 'Falha inesperada ao conferir o código de acesso (exceção na verificação).',
    message: 'Não deu para conferir o código agora.',
    userAction: 'Feche e abra o sistema de novo. Se continuar, avise o Allan.',
    supportAction: 'Ver o log de auth na hora da falha (banco, arquivo de segredos) e corrigir a causa.',
  },
];

const ERROR_CODES_BY_CODE = new Map(ERROR_CODES.map((entry) => [entry.code, entry]));

// Devolve a entrada do código. Código fora da lista é erro de programação (padroes.md §1).
export function getErrorCode(code) {
  const entry = ERROR_CODES_BY_CODE.get(code);
  if (!entry) throw new Error(`Código de erro fora da lista oficial: ${code}`);
  return entry;
}
