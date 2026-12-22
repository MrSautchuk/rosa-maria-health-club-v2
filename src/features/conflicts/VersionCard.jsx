// Cartão de uma das duas versões da marcação (RF-12, CA-12.2; W10 VersionCard). "Valendo agora" tem borda
// forte; a outra versão fica mais discreta. Mostra o valor, de onde veio e quando (T-10.3).
import { ATTENDANCE_LABEL } from '../../../shared/domain/attendance.js';
import { CONFLICT_TEXT } from '../../../shared/domain/conflict-texts.js';

const pad = (n) => String(n).padStart(2, '0');

/** 'AAAA-MM-DDTHH:MM' ou ISO com fuso -> 'dd/mm às hh:mm' na hora do computador. */
export function formatWhen(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} às ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const valueText = (value) => ATTENDANCE_LABEL[value] ?? (value ? String(value) : 'Sem valor');

/**
 * @param {{ side: 'server'|'device', version: object, current: boolean, heading: string }} props
 * version é o server ou o device do contrato Conflict.
 */
export function VersionCard({ side, version, current, heading }) {
  const origin = side === 'device'
    ? CONFLICT_TEXT.fromPhone(version.device_name ?? 'Celular')
    : CONFLICT_TEXT.fromComputer;
  return (
    <article className={`version-card ${current ? 'version-card--current' : 'version-card--other'}`}
      aria-labelledby={`version-${side}`}>
      <h3 id={`version-${side}`} className="version-card-label">{heading}</h3>
      <p className="version-card-value">{valueText(version.value)}</p>
      <dl className="version-card-meta">
        <dt>Onde</dt>
        <dd>{origin}</dd>
        <dt>Quando</dt>
        <dd>{formatWhen(version.changed_at)}</dd>
      </dl>
    </article>
  );
}
