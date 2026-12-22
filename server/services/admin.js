// Fachada do painel administrativo. As rotas em app.js e os testes importam daqui; cada assunto
// fica no próprio arquivo: usuários (admin-users), trilha e erros (admin-logs), saúde (admin-health).
export * from './admin-users.js';
export * from './admin-logs.js';
export * from './admin-health.js';
