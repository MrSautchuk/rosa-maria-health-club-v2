// Lista oficial dos códigos de erro (RN-06, card #26). Cada código diz o que aconteceu, a mensagem
// que a Rosa vê, o que ela faz e o que o Allan faz no suporte. Serve ao servidor, às telas e ao celular.
// A mesma lista, em tabela, fica em docs/suporte/codigos-de-erro.md: mudou aqui, muda lá.
//
// Formato (RN-06): área + 3 dígitos. Faixas (padroes.md §1): x-1xx conexão/envio, x-2xx dados/formato,
// x-3xx permissão/espaço, x-9xx inesperado.
// Regra de texto (RNF-14): `message` e `userAction` são lidos pela Rosa, então sem termo técnico.

export const ERROR_CODE_FORMAT = /^(BKP|SYNC|NET|DISK|UPD|AUTH)-\d{3}$/;

export const ERROR_CODES = [
  // --- BKP: backup na hospedagem de backup (ADR-0014) ---
  {
    code: 'BKP-101',
    meaning: 'Não deu para enviar a cópia do banco para a hospedagem de backup (conexão recusada ou falhou) (ADR-0014).',
    message: 'Não deu para enviar o backup agora: a conexão com a hospedagem não funcionou.',
    userAction: 'Confira a internet do computador e tente de novo. Se continuar, avise o Allan.',
    supportAction: 'Testar a internet do computador e a conexão com a hospedagem de backup (ADR-0014); se as credenciais da hospedagem mudaram, atualizar e rodar um backup de teste.',
  },
  {
    code: 'BKP-201',
    meaning: 'O arquivo de backup não abre na restauração (cabeçalho inválido, arquivo corrompido ou chave privada do Allan que não destranca).',
    message: 'Não deu para abrir este backup. Nada foi alterado.',
    userAction: 'Confira se o arquivo veio da hospedagem de backup certa. Se continuar, avise o Allan.',
    supportAction: 'Conferir se o arquivo baixado da hospedagem está completo e tentar outro backup mais antigo com a chave privada do Allan.',
  },
  {
    code: 'BKP-202',
    meaning: 'Backup sem a chave pública configurada: não dá para trancar o arquivo (ADR-0014).',
    message: 'O backup ainda não está pronto para sair.',
    userAction: 'Avise o Allan para terminar a configuração do backup.',
    supportAction: 'Configurar a chave pública do backup (a chave privada fica só com o Allan); depois enviar um backup de teste para a hospedagem.',
  },
  {
    code: 'BKP-901',
    meaning: 'Um backup ficou "running" e foi interrompido (servidor reiniciado no meio); marcado como "failed" na subida.',
    message: 'O último backup foi interrompido antes de terminar.',
    userAction: 'Avise o Allan se acontecer de novo.',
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
    code: 'SYNC-206',
    meaning: 'Operação rejeitada: o treino mudou depois da marcação feita no celular (o exercício não está mais na posição marcada).',
    message: 'Esta marcação feita no celular não pôde ser usada: o treino mudou. Nada foi alterado.',
    userAction: 'Abra o atendimento de novo e marque o exercício, se for preciso.',
    supportAction: 'Nada a corrigir no sistema; conferir se o treino foi editado depois da marcação.',
  },
  {
    code: 'SYNC-302',
    meaning: 'Celular sem permissão: o aparelho não foi reconhecido (token ausente ou errado). Aparelho revogado é AUTH-305 (ADR-0002, ADR-0011).',
    message: 'Este celular não está mais conectado. Use Configurações para conectar de novo.',
    userAction: 'Peça à Rosa para conectar o celular de novo em Configurações; as marcações pendentes continuam guardadas.',
    supportAction: 'Se o celular foi revogado de propósito, nada a fazer. Caso contrário, conferir a lista de celulares em Configurações.',
  },
  {
    code: 'SYNC-301',
    meaning: 'Os dados guardados no celular passaram de 40 MB (modelo-de-dados §6, RNF-09).',
    message: 'O app está guardando dados demais no celular.',
    userAction: 'Avise o Allan.',
    supportAction: 'Conferir o que ocupa espaço no IndexedDB do celular e avaliar com o tech-lead a limpeza de dados antigos.',
  },
  // --- NET: rede (ADR-0003 e ADR-0014: sistema na nuvem) ---
  {
    code: 'NET-102',
    meaning: 'O celular ficou 2 minutos sem alcançar o sistema (sem internet ou sistema fora do ar).',
    message: 'Estou sem conexão no momento. Você pode continuar marcando normalmente.',
    userAction: 'Confira se o celular está com internet e toque em Tentar de novo. As marcações ficam guardadas e seguem sozinhas.',
    supportAction: 'Conferir se o servidor está no ar (systemd/Caddy) e a rede do celular.',
  },
  // --- DISK: disco do computador ---
  {
    code: 'DISK-301',
    meaning: 'Espaço livre no disco do computador abaixo de 1 GB (CA-16.2).',
    message: 'Pouco espaço no computador.',
    userAction: 'Avise o Allan para liberar espaço.',
    supportAction: 'Liberar espaço no disco (lixeira, downloads, arquivos temporários) até passar de 1 GB.',
  },
  // --- AUTH: acesso (ADR-0004, ADR-0010) ---
  {
    code: 'AUTH-301',
    meaning: 'Sem sessão válida (401): a sessão venceu, foi encerrada ou nunca existiu.',
    message: 'Seu acesso venceu.',
    userAction: 'Entre de novo com seu usuário e senha.',
    supportAction: 'Nada a fazer se for só a sessão vencida; se repetir logo depois de entrar, ver o relógio do servidor e o log de auth.',
  },
  {
    code: 'AUTH-302',
    meaning: 'Usuário ou senha não conferem no login (401).',
    message: 'Usuário ou senha inválidos.',
    userAction: 'Confira o usuário e a senha e tente de novo.',
    supportAction: 'Se a pessoa esqueceu a senha, gerar uma senha provisória (painel ou npm run users -- passwd <usuário>). Erros seguidos bloqueiam a conta por um tempo.',
  },
  {
    code: 'AUTH-305',
    meaning: 'O celular foi desconectado (aparelho revogado em Configurações): a sessão dele não vale mais (401).',
    message: 'Este celular foi desconectado do sistema.',
    userAction: 'Entre de novo com seu usuário e senha. Se continuar, avise o Allan.',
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
    meaning: 'Falha inesperada ao conferir o login (exceção na verificação).',
    message: 'Não deu para entrar agora.',
    userAction: 'Feche e abra o sistema de novo. Se continuar, avise o Allan.',
    supportAction: 'Ver o log de auth na hora da falha (banco) e corrigir a causa.',
  },
];

const ERROR_CODES_BY_CODE = new Map(ERROR_CODES.map((entry) => [entry.code, entry]));

// Devolve a entrada do código. Código fora da lista é erro de programação (padroes.md §1).
export function getErrorCode(code) {
  const entry = ERROR_CODES_BY_CODE.get(code);
  if (!entry) throw new Error(`Código de erro fora da lista oficial: ${code}`);
  return entry;
}
