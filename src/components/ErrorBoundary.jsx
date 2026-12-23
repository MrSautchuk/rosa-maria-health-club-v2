import { Component } from 'react';
import { resumoDoErro } from '../lib/erro-tela.js';
import { applyWipe } from '../lib/local-copy.js';
import { readQueue } from '../lib/sync-outbox.js';
import { withBgStore, clearOutboxMirror } from '../lib/bg-sync-store.js';
import { planoApagarDoAparelho, textoConfirmacaoApagar } from '../lib/saida-tela-erro.js';

const ESTILO_TELA = {
  minHeight: '100dvh',
  boxSizing: 'border-box',
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
  alignItems: 'flex-start',
  gap: '16px',
  maxWidth: '560px',
  margin: '0 auto',
  padding: '32px 20px',
  background: 'var(--paper, #101012)',
  color: 'var(--text, #f4f1ea)',
  fontFamily: 'var(--font-body, system-ui, sans-serif)',
  fontSize: '1rem',
  lineHeight: 1.5,
};

const ESTILO_TITULO = {
  margin: 0,
  fontFamily: 'var(--font-display, system-ui, sans-serif)',
  fontSize: '1.4375rem',
  fontWeight: 700,
  color: 'var(--on-dark-strong, #ffffff)',
};

const ESTILO_TEXTO = { margin: 0, color: 'var(--text-muted, #a19b90)' };

const ESTILO_BOTAO = {
  minHeight: '44px',
  minWidth: '44px',
  padding: '10px 18px',
  borderRadius: '8px',
  fontSize: '1rem',
  fontWeight: 700,
  cursor: 'pointer',
};

const ESTILO_BOTAO_PRIMARIO = {
  ...ESTILO_BOTAO,
  border: '1px solid var(--gold, #d4af62)',
  background: 'var(--gold, #d4af62)',
  color: 'var(--on-gold, #11100c)',
};

const ESTILO_BOTAO_SECUNDARIO = {
  ...ESTILO_BOTAO,
  border: '1px solid var(--line-strong, #32302b)',
  background: 'var(--graphite, #18181b)',
  color: 'var(--text, #f4f1ea)',
};

const ESTILO_CONFIRMACAO = {
  display: 'flex',
  flexDirection: 'column',
  gap: '12px',
  width: '100%',
  padding: '14px',
  borderRadius: '8px',
  border: '1px solid var(--gold, #d4af62)',
  background: 'var(--surface, #141417)',
};

const ESTILO_DETALHES = {
  width: '100%',
  padding: '12px 14px',
  borderRadius: '8px',
  border: '1px solid var(--line, #232220)',
  background: 'var(--surface, #141417)',
  color: 'var(--text-muted, #a19b90)',
  fontSize: '0.875rem',
  wordBreak: 'break-word',
};

const ESTILO_RESUMO = { cursor: 'pointer', minHeight: '44px', display: 'flex', alignItems: 'center', color: 'var(--text, #f4f1ea)' };

/** Registra no console os erros que não passam pelo React (eventos e promessas). Só registra; não troca a tela. */
let globaisRegistrados = false;
export function registrarErrosGlobais() {
  if (globaisRegistrados || typeof window === 'undefined') return;
  globaisRegistrados = true;
  window.addEventListener('error', (evento) => {
    console.error('[erro não tratado]', evento.error ?? evento.message);
  });
  window.addEventListener('unhandledrejection', (evento) => {
    console.error('[promessa sem tratamento]', evento.reason);
  });
}

/** Captura erros de renderização e mostra uma tela explicativa em vez de deixar a tela preta. */
export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { resumo: null, saindo: false, confirmando: false, pendentes: 0 };
    this.recarregar = this.recarregar.bind(this);
    this.sair = this.sair.bind(this);
    this.pedirApagar = this.pedirApagar.bind(this);
    this.cancelarApagar = this.cancelarApagar.bind(this);
    this.apagarESair = this.apagarESair.bind(this);
  }

  static getDerivedStateFromError(erro) {
    return { resumo: resumoDoErro(erro) };
  }

  componentDidCatch(erro, info) {
    console.error('[ErrorBoundary] erro ao renderizar a tela:', erro, info?.componentStack);
  }

  recarregar() {
    window.location.reload();
  }

  /** Encerra a sessão e mantém a cópia local e a fila (decisão do Allan, 23/12/2026). */
  async sair() {
    this.setState({ saindo: true });
    await this.encerrarSessao();
  }

  /** Abre a confirmação de "Sair e apagar", com a quantidade de marcações não enviadas. */
  pedirApagar() {
    this.setState({ confirmando: true, pendentes: readQueue(globalThis.localStorage).length });
  }

  cancelarApagar() {
    this.setState({ confirmando: false });
  }

  /** Apaga a cópia, a fila e as fotos deste aparelho; depois encerra a sessão. Falha ao apagar não trava a saída. */
  async apagarESair() {
    this.setState({ saindo: true, confirmando: false });
    try {
      await applyWipe(planoApagarDoAparelho(), globalThis.localStorage);
      await withBgStore((store) => clearOutboxMirror(store));
    } catch (erro) {
      console.error('[ErrorBoundary] falha ao apagar os dados deste aparelho:', erro);
    }
    await this.encerrarSessao();
  }

  async encerrarSessao() {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
    } catch (erro) {
      console.error('[ErrorBoundary] falha ao sair:', erro);
    }
    window.location.assign('/');
  }

  render() {
    const { resumo, saindo, confirmando, pendentes } = this.state;
    if (!resumo) return this.props.children;

    return (
      <div role="alert" style={ESTILO_TELA}>
        <h1 style={ESTILO_TITULO}>Algo deu errado ao abrir a tela</h1>
        <p style={ESTILO_TEXTO}>
          Tente recarregar a página. Se o problema continuar, saia da conta e entre de novo.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
          <button type="button" style={ESTILO_BOTAO_PRIMARIO} onClick={this.recarregar}>Recarregar</button>
          <button type="button" style={ESTILO_BOTAO_SECUNDARIO} onClick={this.sair} disabled={saindo}>
            {saindo ? 'Saindo…' : 'Sair'}
          </button>
          {!confirmando && (
            <button type="button" style={ESTILO_BOTAO_SECUNDARIO} onClick={this.pedirApagar} disabled={saindo}>
              Sair e apagar os dados deste aparelho
            </button>
          )}
        </div>
        {confirmando && (
          <div role="alertdialog" aria-labelledby="titulo-apagar-aparelho" style={ESTILO_CONFIRMACAO}>
            <p id="titulo-apagar-aparelho" style={{ margin: 0, color: 'var(--on-dark-strong, #ffffff)', fontWeight: 700 }}>
              Apagar os dados deste aparelho?
            </p>
            <p style={{ margin: 0 }}>{textoConfirmacaoApagar(pendentes)}</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
              <button type="button" style={ESTILO_BOTAO_PRIMARIO} onClick={this.apagarESair}>Apagar e sair</button>
              <button type="button" style={ESTILO_BOTAO_SECUNDARIO} onClick={this.cancelarApagar}>Cancelar</button>
            </div>
          </div>
        )}
        <details style={ESTILO_DETALHES}>
          <summary style={ESTILO_RESUMO}>Detalhes técnicos</summary>
          <p style={{ margin: '8px 0 0' }}>{resumo.nome}: {resumo.mensagem}</p>
        </details>
      </div>
    );
  }
}
