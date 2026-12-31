// Regras de senha do servidor (ADR-0012). A conferência fica em shared/domain/regra-de-senha.js,
// para o navegador usar a mesma. Este arquivo só reexporta, para os serviços do servidor.
// Valem só ao criar ou trocar senha: o login não passa por aqui.
export {
  PASSWORD_HINT,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  findPasswordProblem,
} from '../../shared/domain/regra-de-senha.js';
