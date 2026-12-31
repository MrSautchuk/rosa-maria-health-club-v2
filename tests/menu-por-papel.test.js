// Menu por papel (decisão do Allan, 22/12/2026): cada papel vê só os seus itens.
import { describe, it, expect } from 'vitest';
import { menuDoPapel } from '../shared/domain/menu-por-papel.js';

const destinos = (itens) => itens.map((item) => item.to);
const todosOsDestinos = (menu) => [
  ...destinos(menu.topo), ...destinos(menu.atalhos), ...destinos(menu.rodape),
  ...menu.grupos.flatMap((grupo) => destinos(grupo.itens)),
];

describe('menu por papel', () => {
  it('personal (Rosa) vê o sistema de trabalho e não vê Administração', () => {
    const menu = menuDoPapel('personal');
    expect(destinos(menu.topo)).toEqual(['/', '/avisos']);
    expect(destinos(menu.atalhos)).toEqual(['/atendimento', '/alunos/novo']);
    expect(menu.grupos.map((g) => g.id)).toEqual(['cadastros', 'rotina', 'relatorios']);
    expect(destinos(menu.rodape)).toEqual(['/configuracoes']);
    expect(todosOsDestinos(menu)).not.toEqual(expect.arrayContaining(['/admin/saude', '/admin/usuarios']));
  });

  it('superuser vê só Administração, sem os itens da Rosa nem da nutricionista', () => {
    const menu = menuDoPapel('superuser');
    expect(menu.topo).toEqual([]);
    expect(menu.atalhos).toEqual([]);
    expect(menu.rodape).toEqual([]);
    expect(menu.grupos.map((g) => g.id)).toEqual(['administracao']);
    expect(destinos(menu.grupos[0].itens)).toEqual(['/admin/monitoramento', '/admin/alunos', '/admin/saude', '/admin/usuarios', '/admin/erros', '/admin/auditoria']);
    expect(todosOsDestinos(menu).some((to) => !to.startsWith('/admin'))).toBe(false);
  });

  it('nutricionista não vê nenhum item (o portal dela ainda não existe)', () => {
    const menu = menuDoPapel('nutritionist');
    expect(todosOsDestinos(menu)).toEqual([]);
    expect(menu.grupos).toEqual([]);
  });

  it('papel desconhecido não vê nada, e sessão sem papel conta como personal', () => {
    expect(todosOsDestinos(menuDoPapel('papel-que-nao-existe'))).toEqual([]);
    expect(todosOsDestinos(menuDoPapel(undefined))).toEqual(todosOsDestinos(menuDoPapel('personal')));
  });

  it('cada chamada devolve uma cópia nova (não compartilha lista entre telas)', () => {
    const primeiro = menuDoPapel('personal');
    primeiro.grupos.length = 0;
    expect(menuDoPapel('personal').grupos).toHaveLength(3);
  });
});
