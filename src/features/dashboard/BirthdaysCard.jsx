// Bloco "Aniversariantes" da Visão Geral (controle de aniversário, decisão de 31/12/2026). Busca os dados sozinho,
// para que uma falha aqui não derrube o resto da Visão Geral. Idade e dias até o aniversário vêm prontos da API.
import { Link } from 'react-router-dom';
import { Cake, MessageCircle } from 'lucide-react';
import { useApi } from '../../lib/hooks.js';
import { initialsOf } from '../../components/ui.jsx';
import { diaEMes, linkParabens, rotuloDia, textoIdadeQueFaz } from '../../lib/aniversarios.js';

/** Uma pessoa da lista. Em "Hoje" aparece o botão Parabéns (só com telefone); nos próximos dias, dia e mês. */
function LinhaAniversariante({ item, ehHoje }) {
  const link = ehHoje ? linkParabens(item.phone, item.name) : null;
  return (
    <li className="nested-row">
      <span className="initials" aria-hidden="true">{initialsOf(item.name)}</span>
      <div className="grow">
        <Link className="birthday-name" to={`/alunos/${item.id}`}>{item.name}</Link>
        <div className="xs muted num">
          {ehHoje ? textoIdadeQueFaz(item.age) : `${diaEMes(item.birth_date)} · ${textoIdadeQueFaz(item.age)}`}
        </div>
      </div>
      {!ehHoje && <span className="tag tag-gold num">{rotuloDia(item.days_until)}</span>}
      {ehHoje && link && (
        <a className="btn btn-secondary btn-sm btn-touch" href={link} target="_blank" rel="noopener noreferrer"
          aria-label={`Parabéns para ${item.name} pelo WhatsApp (abre em nova aba)`}>
          <MessageCircle aria-hidden="true" />Parabéns
        </a>
      )}
      {ehHoje && !link && <span className="xs muted">Sem telefone</span>}
    </li>
  );
}

/** Seção com título, lista semântica e texto quando não há ninguém. */
function SecaoAniversariantes({ id, titulo, itens, ehHoje, textoVazio }) {
  return (
    <section className="birthdays-section" aria-labelledby={id}>
      <h3 id={id} className="eyebrow">{titulo}</h3>
      {itens.length === 0
        ? <p className="xs muted">{textoVazio}</p>
        : (
          <ul className="nested-list" aria-labelledby={id}>
            {itens.map((item) => <LinhaAniversariante key={item.id} item={item} ehHoje={ehHoje} />)}
          </ul>
        )}
    </section>
  );
}

/** Conteúdo do bloco conforme o estado da busca: carregando, erro, vazio ou com aniversariantes. */
function ConteudoAniversariantes({ state }) {
  if (state.error && !state.data) {
    return (
      <div className="stack-sm">
        <p className="muted">Não deu para carregar os aniversariantes.</p>
        <div><button type="button" className="btn btn-secondary btn-sm btn-touch" onClick={() => state.reload()}>Tentar de novo</button></div>
      </div>
    );
  }
  if (!state.data) return <p className="muted">Carregando aniversariantes…</p>;
  const { today = [], upcoming = [] } = state.data;
  if (today.length === 0 && upcoming.length === 0) {
    return <p className="muted">Nenhum aniversariante hoje nem nos próximos 7 dias.</p>;
  }
  return (
    <div className="stack-sm">
      <SecaoAniversariantes id="h-aniv-hoje" titulo="Hoje" itens={today} ehHoje textoVazio="Ninguém faz aniversário hoje." />
      <SecaoAniversariantes id="h-aniv-proximos" titulo="Próximos 7 dias" itens={upcoming} ehHoje={false}
        textoVazio="Ninguém nos próximos 7 dias." />
    </div>
  );
}

export function BirthdaysCard() {
  const state = useApi('/students/birthdays');
  return (
    <section className="card" aria-labelledby="h-aniversariantes">
      <div className="card-head">
        <h2 id="h-aniversariantes" className="row" style={{ gap: 8 }}>
          <Cake size={18} aria-hidden="true" style={{ color: 'var(--gold-on-dark)' }} />
          Aniversariantes
        </h2>
      </div>
      <div className="card-body">
        <ConteudoAniversariantes state={state} />
      </div>
    </section>
  );
}
