// Dados DEMONSTRATIVOS e fictícios. As datas são relativas ao dia em que a
// demonstração é restaurada, para que a agenda de "hoje" sempre tenha conteúdo.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tx, wipe, setSetting } from './db.js';
import { createStudent } from './services/students.js';
import { createExercise } from './services/exercises.js';
import { createBlock, updateBlock, saveBlockAsCopy, blockItems } from './services/blocks.js';
import { createSchedule } from './services/schedules.js';
import { ensureRange, plannedBlockIds, rescheduleAppointment } from './services/appointments.js';
import { createMeasurementType, createAssessment } from './services/assessments.js';
import { createRestriction, saveAnamnesis } from './services/health.js';
import { makeExecutionSnapshot } from '../shared/domain/blocks.js';
import { toISODate, addDays, parseISODate, parseTime } from '../shared/domain/time.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const DEMO_ASSETS = path.join(here, 'demo-assets');

const STUDENTS = [
  ['Ana Beatriz Moura', '(11) 98765-1001', 'Prefere treinos sem impacto no joelho direito.'],
  ['Carla Nogueira', '(11) 98765-1002', ''],
  ['Daniela Freitas', '', 'Retorno após 6 meses sem treinar.'],
  ['Eduarda Lins', '(11) 98765-1004', ''],
  ['Fernanda Prado', '(11) 98765-1005', ''],
  ['Gabriela Toledo', '(11) 98765-1006', 'Objetivo principal: fortalecimento de glúteos.'],
  ['Helena Siqueira', '(11) 98765-1007', ''],
  ['Isabela Rocha', '', ''],
  ['Juliana Teixeira', '(11) 98765-1009', ''],
  ['Márcia Andrade', '(11) 98765-1010', 'Evitar carga axial alta (orientação médica informada pela aluna).'],
  ['Patrícia Vilela', '(11) 98765-1011', ''],
  ['Renata Couto', '(11) 98765-1012', ''],
  ['Sofia Martins', '(11) 98765-1013', ''],
  ['Tânia Ribeiro', '', ''],
];

// [nome, categoria, descrição, foto demonstrativa]
const EXERCISES = [
  ['Supino reto com barra', 'Peitoral', 'Banco reto, pegada um pouco mais aberta que os ombros.', 'banco.webp'],
  ['Supino inclinado com halteres', 'Peitoral', '', 'halteres.webp'],
  ['Puxada frontal', 'Costas', 'Polia alta, barra longa.', 'polia.webp'],
  ['Remada baixa', 'Costas', 'Polia baixa com triângulo.', 'polia.webp'],
  ['Desenvolvimento com halteres', 'Ombros', '', 'halteres.webp'],
  ['Elevação lateral', 'Ombros', '', null],
  ['Rosca direta', 'Bíceps', '', null],
  ['Tríceps na polia', 'Tríceps', 'Corda ou barra reta.', 'polia.webp'],
  ['Leg press 45°', 'Pernas', '', 'leg-press.webp'],
  ['Cadeira extensora', 'Quadríceps', '', 'extensora.webp'],
  ['Mesa flexora', 'Posterior de coxa', '', null],
  ['Agachamento livre', 'Pernas', 'No rack, com barra.', 'rack.webp'],
  ['Afundo com halteres', 'Pernas', '', null],
  ['Elevação pélvica', 'Glúteos', 'Apoio das escápulas no banco.', 'banco.webp'],
  ['Abdução de quadril na máquina', 'Glúteos', '', null],
  ['Glúteo na polia', 'Glúteos', 'Tornozeleira na polia baixa.', 'polia.webp'],
  ['Prancha', 'Core', '', null],
  ['Abdominal supra', 'Core', '', null],
];

const item = (exercise_id, sets, reps, load = '', rest = '', notes = '') => ({ exercise_id, sets, reps, load, rest, notes });

function localIso(date, time, plusMin = 0) {
  const d = parseISODate(date);
  const m = parseTime(time) + plusMin;
  d.setHours(Math.floor(m / 60), m % 60, 0, 0);
  return d.toISOString();
}

/** Remove todos os dados e fotos, mantendo as medidas padrão. */
export function clearAll(db, uploadsDir) {
  tx(db, () => {
    wipe(db);
    setSetting(db, 'demo_data', 0);
    for (const [name, unit] of [['Peso', 'kg'], ['Cintura', 'cm'], ['Quadril', 'cm'], ['Braço', 'cm']]) {
      createMeasurementType(db, { name, unit });
    }
  });
  if (fs.existsSync(uploadsDir)) for (const f of fs.readdirSync(uploadsDir)) fs.rmSync(path.join(uploadsDir, f), { force: true });
}

export function seedDemo(db, uploadsDir, now = new Date()) {
  const today = toISODate(now);
  const start = addDays(today, -35);

  tx(db, () => {
    wipe(db);
    setSetting(db, 'capacity', 4);
    setSetting(db, 'default_duration', 60);
    setSetting(db, 'demo_data', 1);

    // Medidas
    const peso = createMeasurementType(db, { name: 'Peso', unit: 'kg' });
    const cintura = createMeasurementType(db, { name: 'Cintura', unit: 'cm' });
    const quadril = createMeasurementType(db, { name: 'Quadril', unit: 'cm' });
    const braco = createMeasurementType(db, { name: 'Braço', unit: 'cm' });

    // Alunos
    const st = Object.fromEntries(STUDENTS.map(([name, phone, notes]) => {
      const s = createStudent(db, { name, phone, notes });
      return [name.split(' ')[0], s.id];
    }));
    const inactive = createStudent(db, { name: 'Lívia Campos', phone: '', notes: 'Pausou os treinos (mudança de cidade).' });
    db.prepare('UPDATE students SET active = 0 WHERE id = ?').run(inactive.id);

    // Exercícios (fotos demonstrativas copiadas para a pasta de uploads)
    fs.mkdirSync(uploadsDir, { recursive: true });
    for (const f of fs.readdirSync(uploadsDir)) fs.rmSync(path.join(uploadsDir, f), { force: true });
    const ex = {};
    EXERCISES.forEach(([name, category, description, photo], i) => {
      const e = createExercise(db, { name, category, description });
      if (photo && fs.existsSync(path.join(DEMO_ASSETS, photo))) {
        const filename = `aparelho-${e.id}-demo-${i}.webp`;
        fs.copyFileSync(path.join(DEMO_ASSETS, photo), path.join(uploadsDir, filename));
        db.prepare('UPDATE exercises SET photo = ? WHERE id = ?').run(filename, e.id);
      }
      ex[name] = e.id;
    });

    // Blocos (o "Treino superior A" começa com cargas antigas para demonstrar o histórico)
    const superiorA = createBlock(db, {
      name: 'Treino superior A', notes: 'Foco em empurrar e puxar.',
      items: [
        item(ex['Supino reto com barra'], 3, '12', '20 kg', '60 s'),
        item(ex['Puxada frontal'], 3, '12', '30 kg', '60 s'),
        item(ex['Desenvolvimento com halteres'], 3, '10', '6 kg', '60 s'),
        item(ex['Tríceps na polia'], 3, '12', '15 kg', '45 s'),
      ],
    });
    const inferiorA = createBlock(db, {
      name: 'Treino inferior A',
      items: [
        item(ex['Agachamento livre'], 4, '10', '20 kg', '90 s', 'Descer até 90°.'),
        item(ex['Leg press 45°'], 3, '12', '80 kg', '90 s'),
        item(ex['Cadeira extensora'], 3, '15', '25 kg', '45 s'),
        item(ex['Mesa flexora'], 3, '12', '20 kg', '45 s'),
      ],
    });
    const gluteos = createBlock(db, {
      name: 'Treino de glúteos',
      items: [
        item(ex['Elevação pélvica'], 4, '12', '40 kg', '60 s', 'Pausa de 1 s no topo.'),
        item(ex['Abdução de quadril na máquina'], 3, '15', '35 kg', '45 s'),
        item(ex['Glúteo na polia'], 3, '12 cada perna', '10 kg', '45 s'),
        item(ex['Afundo com halteres'], 3, '10 cada perna', '6 kg', '60 s'),
      ],
    });
    const core = createBlock(db, {
      name: 'Core e abdômen',
      items: [
        item(ex['Prancha'], 3, '40 s', '', '30 s'),
        item(ex['Abdominal supra'], 3, '20', '', '30 s'),
      ],
    });
    const superiorB = createBlock(db, {
      name: 'Treino superior B',
      items: [
        item(ex['Supino inclinado com halteres'], 3, '12', '8 kg', '60 s'),
        item(ex['Remada baixa'], 3, '12', '30 kg', '60 s'),
        item(ex['Elevação lateral'], 3, '15', '3 kg', '45 s'),
        item(ex['Rosca direta'], 3, '12', '10 kg', '45 s'),
      ],
    });

    // Programação semanal (1 = segunda ... 6 = sábado)
    const plan = [
      // 06:00 de seg/qua/sex fica com 4 alunas (lotado)
      ['Ana', [1, 3, 5], '06:00', 60, (d) => (d === 3 ? [inferiorA.id] : [superiorA.id, core.id])],
      ['Carla', [1, 3, 5], '06:00', 60, (d) => (d === 1 ? [inferiorA.id] : [superiorB.id])],
      ['Daniela', [1, 3, 5], '06:00', 60, () => [superiorA.id]],
      ['Eduarda', [1, 3, 5], '06:00', 60, (d) => (d === 5 ? [gluteos.id] : [inferiorA.id])],
      ['Sofia', [2, 4], '05:30', 45, () => [core.id, superiorB.id]],
      ['Sofia', [6], '08:00', 60, () => [inferiorA.id]],
      // Horários quebrados
      ['Fernanda', [2, 4], '07:30', 60, () => [gluteos.id]],
      ['Gabriela', [2, 4, 6], '07:30', 60, (d) => (d === 4 ? [inferiorA.id] : [gluteos.id, core.id])],
      ['Patrícia', [2, 4, 6], '07:30', 60, () => [superiorB.id]],
      ['Helena', [1, 2, 3, 4, 5], '08:30', 60, (d) => (d % 2 ? [superiorA.id] : [inferiorA.id])],
      ['Márcia', [1, 3], '12:00', 60, () => [superiorB.id]],
      ['Márcia', [6], '09:00', 60, () => [core.id]],
      ['Isabela', [2, 4], '18:00', 60, () => [inferiorA.id, core.id]],
      ['Isabela', [6], '09:00', 60, () => [gluteos.id]],
      ['Juliana', [1, 3, 5], '18:00', 60, () => [superiorA.id]],
      ['Juliana', [6], '16:00', 60, () => [inferiorA.id]],
      ['Tânia', [1, 3, 5], '17:00', 60, () => [gluteos.id]],
      ['Tânia', [6], '17:30', 60, () => [core.id]],
      ['Renata', [1, 3, 5], '19:00', 60, () => [inferiorA.id]],
      ['Renata', [6], '10:00', 60, () => [superiorB.id]],
      ['Ana', [6], '09:00', 60, () => [gluteos.id]],
      ['Carla', [6], '09:00', 60, () => [core.id]],
      ['Fernanda', [6], '15:30', 60, () => [superiorA.id]],
      ['Helena', [0], '09:00', 60, () => [core.id]],
    ];
    for (const [who, days, time, dur, blocks] of plan) {
      for (const d of days) {
        createSchedule(db, { student_id: st[who], weekday: d, start_time: time, duration_min: dur, block_ids: blocks(d) }, { startsOn: start });
      }
    }

    // Histórico: presença e execuções nos dias passados
    ensureRange(db, start, today);
    const past = db.prepare('SELECT * FROM appointments WHERE date < ? ORDER BY date, start_time').all(today);
    const insertExec = db.prepare('INSERT INTO executions (appointment_id, student_id, block_id, done_at, snapshot) VALUES (?, ?, ?, ?, ?)');
    const setAtt = db.prepare('UPDATE appointments SET attendance = ?, attendance_at = ? WHERE id = ?');
    const snapshots = new Map();
    const snap = (bid) => {
      if (!snapshots.has(bid)) {
        const b = db.prepare('SELECT id, name FROM blocks WHERE id = ?').get(bid);
        snapshots.set(bid, JSON.stringify(makeExecutionSnapshot({ ...b, items: blockItems(db, bid) })));
      }
      return snapshots.get(bid);
    };
    const yesterday = addDays(today, -1);
    past.forEach((a, i) => {
      if (a.date >= yesterday) return; // ontem fica pendente de registro, para demonstração
      const absent = i % 11 === 5;
      setAtt.run(absent ? 'falta' : 'presente', localIso(a.date, a.start_time, 5), a.id);
      if (absent) return;
      plannedBlockIds(db, a).forEach((bid, k) => {
        insertExec.run(a.id, a.student_id, bid, localIso(a.date, a.start_time, 25 + k * 20), snap(bid));
      });
    });

    // Remarcação demonstrativa: a falta mais recente vira um encaixe em outro horário
    const lastAbsence = db.prepare("SELECT * FROM appointments WHERE attendance = 'falta' ORDER BY date DESC LIMIT 1").get();
    if (lastAbsence) {
      const target = addDays(lastAbsence.date, 1) < today ? addDays(lastAbsence.date, 1) : today;
      const r = rescheduleAppointment(db, lastAbsence.id, { date: target, start_time: '11:00', duration_min: 60 }, { force: true });
      if (r.date < today) {
        setAtt.run('presente', localIso(r.date, '11:05'), r.id);
        for (const b of r.blocks) insertExec.run(r.id, r.student_id, b.id, localIso(r.date, '11:40'), snap(b.id));
      }
    }

    // Carga nova no "Treino superior A": execuções antigas mantêm os 20 kg (snapshot)
    updateBlock(db, superiorA.id, {
      name: superiorA.name, notes: superiorA.notes,
      items: [
        item(ex['Supino reto com barra'], 4, '10', '24 kg', '75 s'),
        item(ex['Puxada frontal'], 3, '12', '35 kg', '60 s'),
        item(ex['Desenvolvimento com halteres'], 3, '10', '8 kg', '60 s'),
        item(ex['Tríceps na polia'], 3, '12', '17,5 kg', '45 s'),
      ],
    }, { applyToAll: true });

    // Variação independente criada a partir do superior A
    saveBlockAsCopy(db, superiorA.id, {
      name: 'Treino superior sem supino',
      notes: 'Versão para dias com desconforto no ombro.',
      items: [
        item(ex['Puxada frontal'], 3, '12', '35 kg', '60 s'),
        item(ex['Remada baixa'], 3, '12', '30 kg', '60 s'),
        item(ex['Elevação lateral'], 3, '15', '3 kg', '45 s'),
        item(ex['Tríceps na polia'], 3, '12', '15 kg', '45 s'),
      ],
    }, []);

    // Avaliações físicas
    const av = (who, daysAgo, values, notes = '') => createAssessment(db, st[who], {
      date: addDays(today, -daysAgo), notes,
      values: { [peso.id]: values[0], [cintura.id]: values[1], [quadril.id]: values[2], [braco.id]: values[3] },
    });
    av('Ana', 90, [68.4, 78, 102, 29.5], 'Avaliação inicial.');
    av('Ana', 49, [67.1, 76.5, 101, 29.8]);
    av('Ana', 7, [66.2, 74, 100.5, 30.2], 'Reavaliação trimestral.');
    av('Helena', 60, [72.0, 84, 108, 31]);
    av('Helena', 10, [71.2, 82.5, 107, 31.4]);
    av('Gabriela', 30, [59.5, 68, 97, 26]);

    // Anamnese (PAR-Q) e restrições físicas demonstrativas
    saveAnamnesis(db, st['Ana'], {
      parq: { bone_joint: true },
      parq_date: start,
      medical_clearance: true,
      goals: 'Fortalecimento sem impacto no joelho direito.',
    });
    createRestriction(db, st['Ana'], {
      title: 'Joelho direito — evitar impacto',
      region: 'Joelho',
      severity: 'atencao',
      notes: 'Controlar amplitude no agachamento e evitar saltos.',
      contraindicated_exercise_ids: [ex['Agachamento livre'], ex['Afundo com halteres']],
    });

    saveAnamnesis(db, st['Márcia'], {
      parq: { bone_joint: true },
      parq_date: start,
      medical_clearance: false,
      goals: 'Condicionamento geral respeitando coluna.',
    });
    createRestriction(db, st['Márcia'], {
      title: 'Evitar carga axial alta na coluna',
      region: 'Lombar / Coluna',
      severity: 'alta',
      notes: 'Orientação médica informada pela aluna.',
      contraindicated_exercise_ids: [ex['Agachamento livre'], ex['Desenvolvimento com halteres']],
    });

    saveAnamnesis(db, st['Daniela'], {
      parq: {},
      parq_date: start,
      medical_clearance: false,
      goals: 'Retomada gradual após 6 meses sem treinar.',
    });
  });
}
