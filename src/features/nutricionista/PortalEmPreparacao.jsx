// Tela da nutricionista enquanto o portal não está liberado (textos em docs/design/textos-da-interface.md, T-24).
// Não chama nenhuma rota da Rosa: mostra o nome, o aviso, o link para as configurações, o botão Sair e um link discreto
// para a busca de alunos (T-36.16).
import { Link } from 'react-router-dom';
import { Settings, LogOut, Search } from 'lucide-react';
import { useAuth } from '../../lib/auth.jsx';
import { Brand } from '../../components/ui.jsx';

export function PortalEmPreparacao({ framed = false }) {
  const { user, logout } = useAuth();
  const nome = user?.name?.trim();
  return (
    <div className={`m-app ${framed ? 'framed' : ''}`} lang="pt-BR">
      <header className="m-head"><Brand to="/" /></header>
      <main className="m-body portal-preparacao" id="conteudo" tabIndex={-1}>
        <h1 className="portal-preparacao-titulo">Portal da nutricionista em preparação</h1>
        <p className="portal-preparacao-saudacao">{nome ? `Olá, ${nome}.` : 'Olá.'}</p>
        <p>
          O portal ainda não está liberado para uso. Quando estiver pronto, avisamos você.
          Enquanto isso, você pode ajustar suas configurações.
        </p>
        <p className="portal-preparacao-busca">
          <Link className="btn btn-ghost" to="/nutricionista/alunos">
            <Search aria-hidden="true" />Buscar alunos
          </Link>
        </p>
        <div className="portal-preparacao-acoes">
          <Link className="btn btn-primary btn-lg" to="/nutricionista/configuracoes">
            <Settings aria-hidden="true" />Ir para as configurações
          </Link>
          <button type="button" className="btn btn-secondary btn-lg" onClick={() => logout()}>
            <LogOut aria-hidden="true" />Sair
          </button>
        </div>
      </main>
    </div>
  );
}
