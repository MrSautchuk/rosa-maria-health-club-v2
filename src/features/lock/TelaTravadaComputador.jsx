// Tela travada do computador (RN-11, T-03.1): cobre o sistema sem desmontá-lo, então o rascunho
// digitado continua lá ao destravar. Desbloqueio = senha do usuário já logado, pelo mesmo POST /auth/login.
import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Lock } from 'lucide-react';
import { useAuth } from '../../lib/auth.jsx';
import { Field, Monogram } from '../../components/ui.jsx';

// T-03.1 (apoio da tela) e T-30 (textos novos desta tela, a aprovar pelo Allan).
export const TEXTO_TRAVA_COMPUTADOR = {
  titulo: 'Sistema travado',
  apoio: 'Travou sozinho por segurança depois de 15 minutos sem uso.', // T-03.1
  dica: 'Digite sua senha para continuar. O que você digitou fica guardado.', // T-30
  senha: 'Senha', // já usado no login
  entrar: 'Desbloquear', // T-30 (mesmo texto da trava do celular)
  conferindo: 'Conferindo…', // T-03.3
  senhaVazia: 'Digite sua senha para continuar.', // T-30
  senhaErrada: 'A senha não confere. Confira e tente de novo.', // T-30
  muitasTentativas: 'Muitas tentativas. Espere um pouco e tente de novo.', // T-30
  falhou: 'Não deu para desbloquear agora. Tente de novo.', // T-30
};

/** Erro do POST /auth/login → texto para a tela (senha errada, espera do servidor ou falha geral). */
export function descreverErroDesbloqueio(err) {
  if (err?.status === 401) return TEXTO_TRAVA_COMPUTADOR.senhaErrada;
  if (err?.status === 429) return TEXTO_TRAVA_COMPUTADOR.muitasTentativas;
  return TEXTO_TRAVA_COMPUTADOR.falhou;
}

/**
 * @param {{ onDesbloqueado: () => void }} props
 */
export function TelaTravadaComputador({ onDesbloqueado }) {
  const { user, login } = useAuth();
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const campoRef = useRef(null);

  // O foco vai para o campo de senha: o resto do sistema está inerte por baixo.
  useEffect(() => { campoRef.current?.focus(); }, []);

  async function enviar(e) {
    e.preventDefault();
    if (ocupado) return;
    if (!senha) { setErro(TEXTO_TRAVA_COMPUTADOR.senhaVazia); campoRef.current?.focus(); return; }
    setOcupado(true);
    setErro('');
    try {
      await login(user.username, senha);
      setSenha('');
      onDesbloqueado();
    } catch (err) {
      setErro(descreverErroDesbloqueio(err));
      setSenha('');
      setOcupado(false);
      campoRef.current?.focus();
    }
  }

  return (
    <div className="trava-computador" role="dialog" aria-modal="true" aria-labelledby="trava-computador-titulo"
      aria-describedby="trava-computador-apoio">
      <form className="trava-computador-cartao" onSubmit={enviar} noValidate>
        <header className="trava-computador-topo">
          <Monogram size={56} />
          <p className="trava-computador-marca">Rosa Maria Health Club</p>
        </header>
        <h1 className="trava-computador-titulo" id="trava-computador-titulo">
          <Lock aria-hidden="true" /> {TEXTO_TRAVA_COMPUTADOR.titulo}
        </h1>
        <p className="trava-computador-apoio" id="trava-computador-apoio">
          {TEXTO_TRAVA_COMPUTADOR.apoio} {TEXTO_TRAVA_COMPUTADOR.dica}
        </p>
        {erro && (
          <div className="notice notice-danger" role="alert">
            <AlertCircle aria-hidden="true" />
            <span>{erro}</span>
          </div>
        )}
        <Field label={TEXTO_TRAVA_COMPUTADOR.senha}>
          {(a) => (
            <input
              {...a}
              ref={campoRef}
              className="input"
              type="password"
              autoComplete="current-password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              disabled={ocupado}
            />
          )}
        </Field>
        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={ocupado}>
          {ocupado ? TEXTO_TRAVA_COMPUTADOR.conferindo : TEXTO_TRAVA_COMPUTADOR.entrar}
        </button>
      </form>
    </div>
  );
}
