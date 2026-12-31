// Auxiliar dos testes da planilha InBody: monta um .xlsx em memória (zip + XML) com dados FICTÍCIOS.
// Não é um teste (não tem .test.js, então não entra no vitest nem na trava). Os nomes dos cabeçalhos
// são os nomes de colunas do exame; nenhum valor real está aqui.
import { deflateRawSync } from 'node:zlib';

// Os 87 cabeçalhos da planilha do LookinBody 120, na ordem original.
export const CABECALHOS_BALANCA = Object.freeze([
  '1. Name', '2. ID', '3. Height', '4. Date of Birth', '5. Gender', '6. Age', '7. Mobile Number',
  '8. Phone Number', '9. Zip Code', '10. Address', '11. E-mail', '12. Date of Registration', '13. Memo',
  '14. Test Date / Time', '15. Weight', '16. Lower Limit (Weight Normal Range)', '17. Upper Limit (Weight Normal Range)',
  '18. TBW (Total Body Water)', '19. Lower Limit (TBW Normal Range)', '20. Upper Limit (TBW Normal Range)',
  '21. Protein', '22. Lower Limit (Protein Normal Range)', '23. Upper Limit (Protein Normal Range)',
  '24. Minerals', '25. Lower Limit (Minerals Normal Range)', '26. Upper Limit (Minerals Normal Range)',
  '27. BFM (Body Fat Mass)', '28. Lower Limit (BFM Normal Range)', '29. Upper Limit (BFM Normal Range)',
  '30. SMM (Skeletal Muscle Mass)', '31. Lower Limit (SMM Normal Range)', '32. Upper Limit (SMM Normal Range)',
  '33. BMI (Body Mass Index)', '34. Lower Limit (BMI Normal Range)', '35. Upper Limit (BMI Normal Range)',
  '36. PBF (Percent Body Fat)', '37. Lower Limit (PBF Normal Range)', '38. Upper Limit (PBF Normal Range)',
  '39. FFM of Right Arm', '40. FFM% of Right Arm', '41. FFM of Left Arm', '42. FFM% of Left Arm',
  '43. FFM of Trunk', '44. FFM% of Trunk', '45. FFM of Right Leg', '46. FFM% of Right Leg',
  '47. FFM of Left Leg', '48. FFM% of Left Leg', '49. BFM of Right Arm', '50. BFM% of Right Arm',
  '51. BFM of Left Arm', '52. BFM% of Left Arm', '53. BFM of Trunk', '54. BFM% of Trunk',
  '55. BFM of Right Leg', '56. BFM% of Right Leg', '57. BFM of Left Leg', '58. BFM% of Left Leg',
  '59. InBody Score', '60. Target Weight', '61. Weight Control', '62. BFM Control', '63. FFM Control',
  '64. BMR (Basal Metabolic Rate)', '65. WHR (Waist-Hip Ratio)', '66. Lower Limit (WHR Normal Range)',
  '67. Upper Limit (WHR Normal Range)', '68. VFL (Visceral Fat Level)', '69. Obesity Degree',
  '70. Lower Limit (Obesity Degree Normal Range)', '71. Upper Limit (Obesity Degree Normal Range)',
  '72. 20kHz-RA Impedance', '73. 20kHz-LA Impedance', '74. 20kHz-TR Impedance', '75. 20kHz-RL Impedance',
  '76. 20kHz-LL Impedance', '77. 100kHz-RA Impedance', '78. 100kHz-LA Impedance', '79. 100kHz-TR Impedance',
  '80. 100kHz-RL Impedance', '81. 100kHz-LL Impedance', '82. InBody Type', '83. Local ID',
  '84. Medical History', '85. Group', '86. Lower Limit (BMR Normal Range)', '87. Upper Limit (BMR Normal Range)',
]);

// Linha fictícia alinhada aos 87 cabeçalhos. Campos não informados ficam vazios.
export function linhaFicticia(valores = {}) {
  return CABECALHOS_BALANCA.map((h) => (h in valores ? valores[h] : null));
}

// Exemplo de exame fictício completo (aluno de teste).
export const EXAME_FICTICIO = Object.freeze({
  '1. Name': 'Aluna Ficticia',
  '14. Test Date / Time': '2026.03.10. 09:30',
  '15. Weight': 68.4,
  '30. SMM (Skeletal Muscle Mass)': 25.1,
  '27. BFM (Body Fat Mass)': 17.3,
  '36. PBF (Percent Body Fat)': 25.3,
  '33. BMI (Body Mass Index)': 23.1,
  '68. VFL (Visceral Fat Level)': 'Level 7',
  '64. BMR (Basal Metabolic Rate)': 1380,
  '2. ID': '100326-1',
});

const CRC_TABELA = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABELA[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Monta um zip com as partes dadas. flags: bits gerais (bit 1 = protegido por senha). */
export function montarZip(partes, { metodo = 8, flags = 0 } = {}) {
  const locais = [];
  const centrais = [];
  let offset = 0;
  for (const [nome, conteudo] of partes) {
    const dados = Buffer.from(conteudo, 'utf8');
    const comp = metodo === 8 ? deflateRawSync(dados) : dados;
    const nomeBuf = Buffer.from(nome, 'utf8');
    const cab = Buffer.alloc(30);
    cab.writeUInt32LE(0x04034b50, 0);
    cab.writeUInt16LE(20, 4);
    cab.writeUInt16LE(flags, 6);
    cab.writeUInt16LE(metodo, 8);
    cab.writeUInt16LE(0x21, 12);
    cab.writeUInt32LE(crc32(dados), 14);
    cab.writeUInt32LE(comp.length, 18);
    cab.writeUInt32LE(dados.length, 22);
    cab.writeUInt16LE(nomeBuf.length, 26);
    locais.push(cab, nomeBuf, comp);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0);
    cen.writeUInt16LE(20, 4);
    cen.writeUInt16LE(20, 6);
    cen.writeUInt16LE(flags, 8);
    cen.writeUInt16LE(metodo, 10);
    cen.writeUInt16LE(0x21, 14);
    cen.writeUInt32LE(crc32(dados), 16);
    cen.writeUInt32LE(comp.length, 20);
    cen.writeUInt32LE(dados.length, 24);
    cen.writeUInt16LE(nomeBuf.length, 28);
    cen.writeUInt32LE(offset, 42);
    centrais.push(cen, nomeBuf);
    offset += 30 + nomeBuf.length + comp.length;
  }
  const cd = Buffer.concat(centrais);
  const fim = Buffer.alloc(22);
  fim.writeUInt32LE(0x06054b50, 0);
  fim.writeUInt16LE(partes.length, 8);
  fim.writeUInt16LE(partes.length, 10);
  fim.writeUInt32LE(cd.length, 12);
  fim.writeUInt32LE(offset, 16);
  return Buffer.concat([...locais, cd, fim]);
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const letraDaColuna = (i) => {
  let n = i + 1;
  let s = '';
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
};

/**
 * Monta um .xlsx. abas: [{ nome, linhas: [[valor, ...], ...] }] (linha 1 = cabeçalho).
 * Texto vai para sharedStrings (padrão) ou inlineStr. Número vai como <v>. null/undefined = célula vazia (omitida).
 */
export function montarXlsx(abas, { inline = false, metodo = 8, flags = 0, extraPartes = [] } = {}) {
  const sst = [];
  const indice = new Map();
  const idxSst = (texto) => {
    if (!indice.has(texto)) {
      indice.set(texto, sst.length);
      sst.push(texto);
    }
    return indice.get(texto);
  };
  const sheets = abas.map((aba, n) => {
    const rows = aba.linhas.map((linha, r) => {
      const cells = linha.map((valor, c) => {
        if (valor === null || valor === undefined) return '';
        const ref = `${letraDaColuna(c)}${r + 1}`;
        if (typeof valor === 'number') return `<c r="${ref}"><v>${valor}</v></c>`;
        if (inline) return `<c r="${ref}" t="inlineStr"><is><t>${esc(valor)}</t></is></c>`;
        return `<c r="${ref}" t="s"><v>${idxSst(valor)}</v></c>`;
      }).join('');
      return `<row r="${r + 1}">${cells}</row>`;
    }).join('');
    return {
      nome: aba.nome,
      xml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rows}</sheetData></worksheet>`,
      alvo: `worksheets/sheet${n + 1}.xml`,
    };
  });
  const wb = `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.nome)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`;
  const rels = `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="${s.alvo}"/>`).join('')}</Relationships>`;
  const sstXml = `<?xml version="1.0" encoding="UTF-8"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${sst.length}" uniqueCount="${sst.length}">${sst.map((t) => `<si><t>${esc(t)}</t></si>`).join('')}</sst>`;
  const partes = [
    ['[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>'],
    ['xl/workbook.xml', wb],
    ['xl/_rels/workbook.xml.rels', rels],
    ['xl/sharedStrings.xml', sstXml],
    ...sheets.map((s) => [`xl/${s.alvo}`, s.xml]),
    ...extraPartes,
  ];
  return montarZip(partes, { metodo, flags });
}

/** Planilha no formato da balança: cabeçalhos reais + linhas fictícias. */
export function planilhaBalanca(linhas = [EXAME_FICTICIO], opcoes = {}) {
  return montarXlsx([{ nome: 'InBody', linhas: [CABECALHOS_BALANCA.slice(), ...linhas.map((l) => (Array.isArray(l) ? l : linhaFicticia(l)))] }], opcoes);
}
