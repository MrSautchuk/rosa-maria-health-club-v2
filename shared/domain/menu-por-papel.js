// Menu por papel (decisão do Allan, 22/12/2026). Cada papel vê só os seus itens:
// a Rosa (personal) não vê Administração; o superuser não vê os itens da Rosa nem da nutricionista;
// a nutricionista não vê os itens dos outros (o portal dela ainda não existe, então a lista é vazia).
// Só dados (id, rótulo, destino). Os ícones ficam no front, em cada tela que monta o menu.

export const PAPEL_PADRAO_MENU = 'personal';

const GRUPOS = Object.freeze({
  cadastros: Object.freeze({
    id: 'cadastros', label: 'Cadastros',
    itens: Object.freeze([
      Object.freeze({ id: 'alunos', label: 'Alunos', to: '/alunos' }),
      Object.freeze({ id: 'exercicios', label: 'Exercícios', to: '/exercicios' }),
      Object.freeze({ id: 'treinos', label: 'Treinos', to: '/treinos' }),
    ]),
  }),
  rotina: Object.freeze({
    id: 'rotina', label: 'Rotina',
    itens: Object.freeze([
      Object.freeze({ id: 'agenda', label: 'Agenda', to: '/agenda' }),
      Object.freeze({ id: 'frequencia', label: 'Frequência', to: '/frequencia' }),
    ]),
  }),
  relatorios: Object.freeze({
    id: 'relatorios', label: 'Relatórios',
    itens: Object.freeze([Object.freeze({ id: 'evolucao', label: 'Evolução física', to: '/evolucao' })]),
  }),
  administracao: Object.freeze({
    id: 'administracao', label: 'Administração',
    itens: Object.freeze([
      Object.freeze({ id: 'admin-monitoramento', label: 'Monitoramento', to: '/admin/monitoramento' }),
      Object.freeze({ id: 'admin-alunos', label: 'Alunos', to: '/admin/alunos' }),
      Object.freeze({ id: 'admin-saude', label: 'Saúde do sistema', to: '/admin/saude' }),
      Object.freeze({ id: 'admin-usuarios', label: 'Usuários', to: '/admin/usuarios' }),
      Object.freeze({ id: 'admin-erros', label: 'Erros', to: '/admin/erros' }),
      Object.freeze({ id: 'admin-auditoria', label: 'Auditoria', to: '/admin/auditoria' }),
    ]),
  }),
});

const ITENS_TOPO = Object.freeze({
  'visao-geral': Object.freeze({ id: 'visao-geral', label: 'Visão geral', to: '/' }),
  avisos: Object.freeze({ id: 'avisos', label: 'Avisos', to: '/avisos' }),
  configuracoes: Object.freeze({ id: 'configuracoes', label: 'Configurações', to: '/configuracoes' }),
  atendimento: Object.freeze({ id: 'atendimento', label: 'Atendimento', to: '/atendimento' }),
  'novo-aluno': Object.freeze({ id: 'novo-aluno', label: 'Cadastrar novo aluno', to: '/alunos/novo' }),
});

// Quais partes cada papel vê. topo = links fixos no alto; atalhos = botões de ação; rodape = links no fim.
const MENU_POR_PAPEL = Object.freeze({
  personal: Object.freeze({
    topo: Object.freeze(['visao-geral', 'avisos']),
    atalhos: Object.freeze(['atendimento', 'novo-aluno']),
    grupos: Object.freeze(['cadastros', 'rotina', 'relatorios']),
    rodape: Object.freeze(['configuracoes']),
  }),
  nutritionist: Object.freeze({ topo: Object.freeze([]), atalhos: Object.freeze([]), grupos: Object.freeze([]), rodape: Object.freeze([]) }),
  superuser: Object.freeze({ topo: Object.freeze([]), atalhos: Object.freeze([]), grupos: Object.freeze(['administracao']), rodape: Object.freeze([]) }),
});

const PAPEIS_SEM_MENU = Object.freeze({ topo: Object.freeze([]), atalhos: Object.freeze([]), grupos: Object.freeze([]), rodape: Object.freeze([]) });

/**
 * Itens do menu que o papel pode ver. Papel desconhecido não vê nada (fecha por padrão).
 * Sem papel (sessão antiga, sem role_code) conta como personal, para a Rosa não perder o menu.
 * Devolve objetos novos a cada chamada; não altere o retorno.
 */
export function menuDoPapel(roleCode) {
  const codigo = roleCode ?? PAPEL_PADRAO_MENU;
  const regra = Object.prototype.hasOwnProperty.call(MENU_POR_PAPEL, codigo) ? MENU_POR_PAPEL[codigo] : PAPEIS_SEM_MENU;
  return {
    topo: regra.topo.map((id) => ITENS_TOPO[id]),
    atalhos: regra.atalhos.map((id) => ITENS_TOPO[id]),
    grupos: regra.grupos.map((id) => GRUPOS[id]),
    rodape: regra.rodape.map((id) => ITENS_TOPO[id]),
  };
}
