import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Dumbbell, Eye, EyeOff, Lock } from 'lucide-react';
import { useAuth } from '../../lib/auth.jsx';
import { Field, Monogram } from '../../components/ui.jsx';
import { apagarMotivoLogin, armazenamentoDaSessao, lerMotivoLogin, textoDoMotivo } from '../../lib/motivo-do-login.js';

export function LoginPage() {
  const { login, notice } = useAuth();
  const stageRef = useRef(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // Só a falha inesperada (AUTH-901) mostra o código na tela; as outras seguem sem código.
  const [errorCode, setErrorCode] = useState('');
  // Motivo de ter voltado ao login (trava por ociosidade): lido ao abrir e apagado logo depois,
  // então aparece uma vez. Lê sem apagar no inicializador, porque o StrictMode o chama duas vezes.
  const [motivo] = useState(() => lerMotivoLogin(armazenamentoDaSessao()));
  useEffect(() => { apagarMotivoLogin(armazenamentoDaSessao()); }, []);

  function handleMove(e) {
    if (e.pointerType !== 'mouse' || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const px = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    const rx = ((0.5 - py) * 4.4).toFixed(2);
    const ry = ((px - 0.5) * 4.4).toFixed(2);
    stageRef.current.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    stageRef.current.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    stageRef.current.style.setProperty('--rx', `${rx}deg`);
    stageRef.current.style.setProperty('--ry', `${ry}deg`);
  }

  function handleLeave() {
    if (!stageRef.current) return;
    stageRef.current.style.setProperty('--rx', '0deg');
    stageRef.current.style.setProperty('--ry', '0deg');
    stageRef.current.style.setProperty('--mx', '50%');
    stageRef.current.style.setProperty('--my', '20%');
  }

  async function submit(e) {
    e.preventDefault();
    const u = username.trim();
    if (!u || !password) {
      setError('Informe usuário e senha.');
      return;
    }
    setError('');
    setErrorCode('');
    setBusy(true);
    try {
      await login(u, password);
    } catch (err) {
      setError(err.message || 'Não foi possível entrar.');
      setErrorCode(err.code === 'AUTH-901' ? 'AUTH-901' : '');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-screen">
      <div
        ref={stageRef}
        className="auth-card-stage"
        onPointerMove={handleMove}
        onPointerLeave={handleLeave}
      >
        <main className="auth-card" aria-labelledby="login-title">
        <header className="auth-head">
          <Monogram size={48} />
          <div>
            <h1 id="login-title" className="auth-brand-name">Rosa Maria</h1>
            <div className="auth-brand-sub">
              <Dumbbell aria-hidden="true" />HEALTH CLUB
            </div>
            <p className="auth-subtitle">Acesso restrito ao estúdio</p>
          </div>
        </header>

        <form className="auth-form" onSubmit={submit} noValidate>
          {motivo && !error && (
            <p className="auth-motivo" role="status">{textoDoMotivo(motivo)}</p>
          )}
          {notice && !error && (
            <div className="notice notice-warning" role="status">
              <AlertCircle aria-hidden="true" />
              <span>{notice}</span>
            </div>
          )}
          {error && (
            <div className="notice notice-danger" role="alert">
              <AlertCircle aria-hidden="true" />
              <span>{error}{errorCode && <><br />Cód. de erro {errorCode}</>}</span>
            </div>
          )}

          <Field label="Usuário">
            {(a) => (
              <input
                {...a}
                className="input"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                autoFocus
                placeholder="Digite seu usuário"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={busy}
              />
            )}
          </Field>

          <Field label="Senha">
            {(a) => (
              <div className="auth-pass-wrap">
                <input
                  {...a}
                  className="input"
                  type={showPass ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Digite sua senha"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={busy}
                />
                <button
                  type="button"
                  className="auth-pass-toggle"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'Ocultar senha' : 'Mostrar senha'}
                  title={showPass ? 'Ocultar senha' : 'Mostrar senha'}
                >
                  {showPass ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                </button>
              </div>
            )}
          </Field>

          <button type="submit" className="btn btn-primary btn-block auth-submit" disabled={busy}>
            {busy ? <span className="spinner" aria-hidden="true" /> : <Lock aria-hidden="true" />}
            {busy ? 'Entrando…' : 'Entrar'}
          </button>
        </form>

        <footer className="auth-foot">
          Acesso exclusivo da equipe. Solicite ou altere credenciais com o administrador.
        </footer>
        </main>
      </div>
    </div>
  );
}
