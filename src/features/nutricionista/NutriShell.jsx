// Casca das telas do portal da nutricionista (busca e ficha): mesma moldura da tela "em preparação",
// com marca, links para Alunos e Configurações, e o botão Sair. O conteúdo fica no <main id="conteudo">,
// que recebe o foco quando a tela troca (FocoNaTroca em App.jsx).
import { Link } from 'react-router-dom';
import { LogOut, Settings, Users } from 'lucide-react';
import { useAuth } from '../../lib/auth.jsx';
import { Brand } from '../../components/ui.jsx';

export function NutriShell({ framed = false, children }) {
  const { logout } = useAuth();
  return (
    <div className={`m-app nutri-shell ${framed ? 'framed' : ''}`} lang="pt-BR">
      <header className="m-head nutri-head">
        <Brand to="/" />
        <nav className="nutri-nav" aria-label="Portal da nutricionista">
          <Link to="/nutricionista/alunos"><Users aria-hidden="true" />Alunos</Link>
          <Link to="/nutricionista/configuracoes"><Settings aria-hidden="true" />Configurações</Link>
          <button type="button" onClick={() => logout()}><LogOut aria-hidden="true" />Sair</button>
        </nav>
      </header>
      <main className="m-body nutri-body" id="conteudo" tabIndex={-1}>
        {children}
      </main>
    </div>
  );
}
