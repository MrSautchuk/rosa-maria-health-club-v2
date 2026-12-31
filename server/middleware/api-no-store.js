// Cache-Control: no-store em toda resposta da API (P-03). Dado de aluno não pode ficar guardado no navegador
// nem em proxy. Este valor é definido antes das rotas: se uma rota definir o próprio Cache-Control, ela sobrescreve.
export function apiNoStore(req, res, next) {
  res.setHeader('Cache-Control', 'no-store');
  next();
}
