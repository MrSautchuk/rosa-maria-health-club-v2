// Consultas de leitura das marcações por exercício (exercise_marks). Não importa outros serviços,
// para o atendimento, a progressão e a ficha do aluno poderem usar sem criar ciclo de importação.

/**
 * Marcações ativas (não desfeitas) dos atendimentos pedidos, agrupadas por atendimento.
 * Cada uma sai no formato ExerciseMark do contrato (snapshot já lido como objeto).
 * @returns {Map<number, Array<{uid, block_id, position, exercise_id, done_at, origin, snapshot}>>}
 */
export function activeMarksByAppointment(db, appointmentIds) {
  const byAppt = new Map();
  if (!appointmentIds.length) return byAppt;
  const placeholders = appointmentIds.map(() => '?').join(', ');
  const rows = db.prepare(`
    SELECT uid, appointment_id, block_id, position, exercise_id, done_at, origin, snapshot
    FROM exercise_marks
    WHERE undone_at IS NULL AND appointment_id IN (${placeholders})`).all(...appointmentIds);
  for (const row of rows) {
    if (!byAppt.has(row.appointment_id)) byAppt.set(row.appointment_id, []);
    byAppt.get(row.appointment_id).push({ ...row, snapshot: JSON.parse(row.snapshot) });
  }
  return byAppt;
}

/**
 * Execução real por exercício do aluno, no mesmo formato de execution_items.
 * Usada pela progressão de cargas e pela "última execução" (RF-10, CA-19.3).
 */
export function markedExerciseRows(db, studentId) {
  return db.prepare(`
    SELECT m.exercise_id, e.name AS exercise_name, e.category, m.appointment_id,
           a.date, a.start_time, m.done_at,
           json_extract(m.snapshot, '$.sets') AS sets,
           COALESCE(json_extract(m.snapshot, '$.reps'), '') AS reps,
           COALESCE(json_extract(m.snapshot, '$.load'), '') AS load
    FROM exercise_marks m
    JOIN appointments a ON a.id = m.appointment_id
    JOIN exercises e ON e.id = m.exercise_id
    WHERE m.student_id = ? AND m.undone_at IS NULL`).all(studentId);
}

/** Histórico de marcações do aluno, inclusive as desfeitas (RN-E5: o registro fica). */
export function markHistoryForStudent(db, studentId) {
  return db.prepare(`
    SELECT m.uid, m.appointment_id, m.block_id, m.position, m.done_at, m.undone_at, m.snapshot,
           a.date, a.start_time
    FROM exercise_marks m
    JOIN appointments a ON a.id = m.appointment_id
    WHERE m.student_id = ?
    ORDER BY a.date DESC, a.start_time DESC, m.block_id, m.position`).all(studentId)
    .map((row) => ({ ...row, snapshot: JSON.parse(row.snapshot) }));
}
