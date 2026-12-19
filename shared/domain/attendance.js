// Frequência e remarcação. Presença é independente da execução do treino.

export const ATTENDANCE = Object.freeze({
  PENDENTE: 'pendente',
  PRESENTE: 'presente',
  FALTA: 'falta',
});

export const ATTENDANCE_LABEL = {
  pendente: 'Presença pendente',
  presente: 'Presente',
  falta: 'Falta',
};

export const KIND = Object.freeze({ REGULAR: 'regular', REMARCACAO: 'remarcacao' });

export function isAttendanceStatus(value) {
  return Object.values(ATTENDANCE).includes(value);
}

/** Um aluno que faltou libera a vaga do horário; os demais ocupam. */
export function countsTowardCapacity(appointment) {
  return appointment.attendance !== ATTENDANCE.FALTA;
}

/**
 * Pode alterar a presença?
 * Uma falta que já originou remarcação fica travada para manter o vínculo coerente.
 */
export function canChangeAttendance(appointment, newStatus, hasRescheduleChild) {
  if (!isAttendanceStatus(newStatus)) return { ok: false, error: 'Situação de presença inválida.' };
  if (hasRescheduleChild && appointment.attendance === ATTENDANCE.FALTA && newStatus !== ATTENDANCE.FALTA) {
    return { ok: false, error: 'Esta falta já tem uma remarcação. A falta original é mantida no histórico.' };
  }
  return { ok: true };
}

export function canReschedule(appointment, hasRescheduleChild) {
  if (appointment.attendance !== ATTENDANCE.FALTA) {
    return { ok: false, error: 'Registre a falta antes de remarcar.' };
  }
  if (hasRescheduleChild) return { ok: false, error: 'Este atendimento já foi remarcado.' };
  return { ok: true };
}

/**
 * Cria o registro do atendimento remarcado. O original NÃO é alterado:
 * o novo registro aponta para ele em origin_appointment_id.
 * @param {object} original atendimento em que o aluno faltou
 * @param {number[]} plannedBlockIds blocos previstos no original
 * @param {{date:string, start_time:string, duration_min:number}} target
 */
export function buildReschedule(original, plannedBlockIds, target) {
  return {
    student_id: original.student_id,
    date: target.date,
    start_time: target.start_time,
    duration_min: target.duration_min,
    schedule_id: null,
    kind: KIND.REMARCACAO,
    origin_appointment_id: original.id,
    attendance: ATTENDANCE.PENDENTE,
    block_ids: [...plannedBlockIds],
  };
}

/** Totais simples para o relatório de frequência (sem métricas complexas). */
export function summarizeAttendance(appointments) {
  const sum = { total: 0, presente: 0, falta: 0, pendente: 0, remarcacoes: 0 };
  for (const a of appointments) {
    sum.total += 1;
    sum[a.attendance] += 1;
    if (a.kind === KIND.REMARCACAO) sum.remarcacoes += 1;
  }
  return sum;
}
