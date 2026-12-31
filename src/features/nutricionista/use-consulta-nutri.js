// Consulta da API para as telas do portal da nutricionista. Diferente do useApi: a resposta antiga é descartada
// quando a URL muda (uma busca nova não mostra o resultado da anterior) e o erro fica separado dos dados.
// Nada é guardado em localStorage nem em cache do navegador: a ficha é dado de saúde (decisão D3, 31/12/2026).
import { useEffect, useState } from 'react';
import { api } from '../../lib/api.js';

/** Devolve o valor depois de `atrasoMs` sem mudar. Usado na busca, para não chamar a API a cada tecla. */
export function useValorComAtraso(valor, atrasoMs = 300) {
  const [atrasado, setAtrasado] = useState(valor);
  useEffect(() => {
    const timer = setTimeout(() => setAtrasado(valor), atrasoMs);
    return () => clearTimeout(timer);
  }, [valor, atrasoMs]);
  return atrasado;
}

/**
 * Busca a URL e expõe { status: 'carregando' | 'ok' | 'erro', data, error, reload }.
 * Quando a URL muda, os dados antigos saem antes da nova resposta chegar.
 */
export function useConsultaNutri(url) {
  const [estado, setEstado] = useState({ status: 'carregando', data: null, error: null });
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let cancelado = false;
    setEstado({ status: 'carregando', data: null, error: null });
    api.get(url)
      .then((data) => { if (!cancelado) setEstado({ status: 'ok', data, error: null }); })
      .catch((error) => { if (!cancelado) setEstado({ status: 'erro', data: null, error }); });
    return () => { cancelado = true; };
  }, [url, tentativa]);

  return { ...estado, reload: () => setTentativa((n) => n + 1) };
}
