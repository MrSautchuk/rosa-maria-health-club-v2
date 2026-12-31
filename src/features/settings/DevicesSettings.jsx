// Configurações › Celular: celulares conectados, renomear e desconectar (ADR-0011, RF-13, CA-17.4/17.5).
// Textos: textos-da-interface.md T-12.13, T-12.14, T-12.24 a T-12.27.
import { useState } from 'react';
import { AlertTriangle, Pencil, Smartphone, Unplug } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useApi } from '../../lib/hooks.js';
import { useToast } from '../../components/Toast.jsx';
import { Async, ConfirmDialog, Dialog, EmptyState, Field } from '../../components/ui.jsx';
import { cleanName, validateName } from '../../../shared/domain/device-name.js';
import { daysSince } from '../../../shared/domain/device-staleness.js';
import { formatDateTimeBR } from '../../../shared/domain/time.js';

function RenameDialog({ device, others, onClose, onSaved }) {
  const toast = useToast();
  const [name, setName] = useState(device.name);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  async function save(e) {
    e.preventDefault();
    const errs = validateName(name, others);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      await api.patch(`/devices/${device.id}`, { name: cleanName(name) });
      toast.success('Nome do celular salvo.');
      onSaved();
    } catch (err) {
      setErrors(err.fieldErrors ?? {});
      if (!err.fieldErrors?.name) toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onClose={onClose} title="Nome do celular"
      footer={<>
        <button type="button" className="btn btn-secondary" onClick={onClose}>Voltar</button>
        <button type="submit" form="rename-device-form" className="btn btn-primary" disabled={busy}>Salvar nome</button>
      </>}>
      <form id="rename-device-form" onSubmit={save} noValidate className="stack-sm">
        <Field label="Nome do celular" error={errors.name} hint="Aparece nos avisos e nas marcações para conferir.">
          {(a) => (
            <input {...a} className="input" maxLength={60} value={name} autoFocus
              onFocus={(e) => e.target.select()}
              onChange={(e) => setName(e.target.value)} />
          )}
        </Field>
      </form>
    </Dialog>
  );
}

export function DevicesSettings() {
  const devices = useApi('/devices');
  const toast = useToast();
  const [renaming, setRenaming] = useState(null);
  const [disconnecting, setDisconnecting] = useState(null);
  const [busy, setBusy] = useState(false);

  async function disconnect() {
    setBusy(true);
    try {
      await api.del(`/devices/${disconnecting.id}`);
      toast.success(`${disconnecting.name} desconectado.`);
      setDisconnecting(null);
      devices.reload({ silent: true });
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card">
      <div className="card-head"><h2>Celulares conectados</h2></div>
      <Async state={devices} rows={2}>
        {(list) => list.length === 0 ? (
          <EmptyState icon={Smartphone} title="Nenhum celular conectado." />
        ) : (
          <ul className="list">
            {list.map((d) => (
              <li key={d.id} className="list-row" style={{ flexWrap: 'wrap' }}>
                <span className="grow stack-sm">
                  <span className="strong">{d.name}</span>
                  <span className="small muted">
                    Última conexão: {d.last_seen_at ? formatDateTimeBR(d.last_seen_at) : 'ainda não'}
                  </span>
                  <span className="small muted">
                    Profissional: {d.professional ? `${d.professional.name}, ${d.professional.role}` : 'sem vínculo'}
                  </span>
                  {d.stale && (
                    <span className="tag tag-warning">
                      <AlertTriangle aria-hidden="true" />Não envia há {daysSince(d.last_sync_at ?? d.created_at)} dias
                    </span>
                  )}
                </span>
                <button className="btn btn-ghost btn-sm" aria-label={`Renomear ${d.name}`}
                  onClick={() => setRenaming(d)}>
                  <Pencil aria-hidden="true" />Renomear
                </button>
                <button className="btn btn-ghost btn-sm" aria-label={`Desconectar ${d.name}`}
                  onClick={() => setDisconnecting(d)}>
                  <Unplug aria-hidden="true" />Desconectar
                </button>
              </li>
            ))}
          </ul>
        )}
      </Async>
      {renaming && (
        <RenameDialog
          device={renaming}
          others={(devices.data ?? []).filter((d) => d.id !== renaming.id).map((d) => d.name)}
          onClose={() => setRenaming(null)}
          onSaved={() => { setRenaming(null); devices.reload({ silent: true }); }}
        />
      )}
      <ConfirmDialog open={!!disconnecting} danger busy={busy}
        title={`Desconectar ${disconnecting?.name ?? ''}?`}
        confirmLabel="Desconectar" cancelLabel="Voltar"
        message="Ele para de receber e enviar dados na hora. Marcações ainda não enviadas por ele ficam só nele."
        onCancel={() => setDisconnecting(null)} onConfirm={disconnect} />
    </section>
  );
}
