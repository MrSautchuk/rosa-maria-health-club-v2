// Consentimento da anamnese pública (LGPD art. 8º §2º): o servidor grava o aceite só quando vier válido,
// não exige a caixa na API e registra na trilha apenas que houve consentimento.
import { describe, it, expect, beforeEach } from 'vitest';
import { openDb } from '../server/db.js';
import { createStudent, getStudent } from '../server/services/students.js';
import { createAnamnesisInvite, submitPublicAnamnesis, saveAnamnesis } from '../server/services/health.js';
import { buildConsentRecord } from '../server/services/consentimento-anamnese.js';
import { VERSAO_CONSENTIMENTO_ANAMNESE } from '../src/lib/consentimento-anamnese.js';

let db;
let ipSeq = 0;
const PAYLOAD = { parq: {}, answers: { birth_date: '1993-08-20', goals: 'Condicionamento' }, declaration_accepted: true };

// Cria um aluno com convite novo e devolve o id e o token (cada teste usa um IP diferente: limite por IP).
function convite() {
  const s = createStudent(db, { name: 'Carla Nogueira' });
  return { id: s.id, token: createAnamnesisInvite(db, s.id).token, ip: `10.9.0.${++ipSeq}` };
}

const envia = (c, extra) => submitPublicAnamnesis(db, c.token, { ...PAYLOAD, ...extra }, c.ip);
const consentimentoDe = (id) => getStudent(db, id).extra.anamnesis_consent;

beforeEach(() => {
  db = openDb(':memory:');
});

describe('consentimento na anamnese pública', () => {
  it('grava a data/hora UTC do aceite e a versão quando consent é true com versão válida', () => {
    const c = convite();
    const res = envia(c, { consent: true, consent_version: VERSAO_CONSENTIMENTO_ANAMNESE });
    expect(res.ok).toBe(true);
    const gravado = consentimentoDe(c.id);
    expect(gravado.version).toBe(VERSAO_CONSENTIMENTO_ANAMNESE);
    expect(gravado.accepted_at).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  });

  it('ignora a versão inválida: não grava e o envio segue', () => {
    const invalidas = ['', 'v 1', 'versão-1', 'a'.repeat(41), 'v1/../x', 123];
    for (const versao of invalidas) {
      const c = convite();
      expect(envia(c, { consent: true, consent_version: versao }).ok).toBe(true);
      expect(consentimentoDe(c.id)).toBeUndefined();
    }
  });

  it('ignora consent diferente de true (string, false ou ausente)', () => {
    for (const consent of ['true', 1, false, undefined]) {
      const c = convite();
      expect(envia(c, { consent, consent_version: VERSAO_CONSENTIMENTO_ANAMNESE }).ok).toBe(true);
      expect(consentimentoDe(c.id)).toBeUndefined();
    }
  });

  it('não exige consentimento: envio sem a caixa continua válido e sem registro', () => {
    const c = convite();
    expect(envia(c).ok).toBe(true);
    expect(consentimentoDe(c.id)).toBeUndefined();
    const auditoria = db.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'anamnese_consentimento'").get();
    expect(auditoria.n).toBe(0);
  });

  it('registra na trilha só que houve consentimento, sem texto de saúde', () => {
    const c = convite();
    envia(c, { consent: true, consent_version: VERSAO_CONSENTIMENTO_ANAMNESE });
    const linhas = db.prepare("SELECT target_type, target_id, detail FROM audit_log WHERE action = 'anamnese_consentimento'").all();
    expect(linhas).toHaveLength(1);
    expect(linhas[0].target_id).toBe(String(c.id));
    expect(JSON.stringify(linhas)).not.toMatch(/Condicionamento|1993-08-20/);
  });

  it('a edição feita pelo profissional não apaga o aceite gravado', () => {
    const c = convite();
    envia(c, { consent: true, consent_version: VERSAO_CONSENTIMENTO_ANAMNESE });
    saveAnamnesis(db, c.id, { goals: 'Hipertrofia', declaration_accepted: true });
    expect(consentimentoDe(c.id).version).toBe(VERSAO_CONSENTIMENTO_ANAMNESE);
  });
});

describe('regra pura do registro de consentimento', () => {
  it('aceita a versão constante do front (o mesmo formato do servidor)', () => {
    expect(buildConsentRecord({ consent: true, consent_version: VERSAO_CONSENTIMENTO_ANAMNESE }, 'AGORA'))
      .toEqual({ accepted_at: 'AGORA', version: VERSAO_CONSENTIMENTO_ANAMNESE });
  });

  it('aceita a versão no limite de 40 caracteres e recusa 41', () => {
    expect(buildConsentRecord({ consent: true, consent_version: 'a'.repeat(40) }, 'X')).not.toBeNull();
    expect(buildConsentRecord({ consent: true, consent_version: 'a'.repeat(41) }, 'X')).toBeNull();
  });
});
