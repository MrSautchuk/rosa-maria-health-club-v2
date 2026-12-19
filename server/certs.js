// Certificados para HTTPS na rede local. Gera uma autoridade certificadora (CA)
// própria, uma única vez, e um certificado do servidor para "localhost" e os IPs
// atuais da máquina. Instalando o certificado da CA no celular, o navegador passa
// a confiar no endereço https://<ip-do-computador>:3443 e permite instalar o PWA.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import forge from 'node-forge';

export function lanAddresses() {
  return Object.values(os.networkInterfaces()).flat()
    .filter((i) => i && i.family === 'IPv4' && !i.internal && !i.address.startsWith('169.254.'))
    .map((i) => i.address);
}

function makeCert({ subject, issuer, publicKey, signingKey, serial, years, extensions }) {
  const cert = forge.pki.createCertificate();
  cert.publicKey = publicKey;
  cert.serialNumber = serial;
  cert.validity.notBefore = new Date(Date.now() - 24 * 3600 * 1000);
  cert.validity.notAfter = new Date();
  cert.validity.notAfter.setFullYear(cert.validity.notBefore.getFullYear() + years);
  cert.setSubject(subject);
  cert.setIssuer(issuer);
  cert.setExtensions(extensions);
  cert.sign(signingKey, forge.md.sha256.create());
  return cert;
}

const NAME_CONSTRAINTS_OID = '2.5.29.30';

// Faixas de rede local (RFC 1918) + a própria máquina. A CA só pode assinar
// certificados para esses endereços e para "localhost": mesmo que a chave vaze,
// ela não serve para imitar nenhum site da internet (banco, e-mail etc.).
const PERMITTED_IPV4 = [
  ['127.0.0.0', '255.0.0.0'],
  ['10.0.0.0', '255.0.0.0'],
  ['172.16.0.0', '255.240.0.0'],
  ['192.168.0.0', '255.255.0.0'],
];
const PERMITTED_DNS = ['localhost'];

const ipToInt = (ip) => ip.split('.').reduce((n, p) => ((n << 8) | Number(p)) >>> 0, 0);
export const isPermittedIp = (ip) =>
  PERMITTED_IPV4.some(([net, mask]) => ((ipToInt(ip) & ipToInt(mask)) >>> 0) === ipToInt(net));

/** Extensão X.509 nameConstraints (RFC 5280 §4.2.1.10), montada em ASN.1. */
function nameConstraintsExtension() {
  const { asn1, util } = forge;
  const C = asn1.Class.CONTEXT_SPECIFIC;
  const subtree = (generalName) => asn1.create(asn1.Class.UNIVERSAL, asn1.Type.SEQUENCE, true, [generalName]);
  const permitted = [
    ...PERMITTED_DNS.map((d) => subtree(asn1.create(C, 2, false, d))),
    ...PERMITTED_IPV4.map(([ip, mask]) => subtree(asn1.create(C, 7, false, util.bytesFromIP(ip) + util.bytesFromIP(mask)))),
  ];
  return {
    id: NAME_CONSTRAINTS_OID, critical: true,
    value: asn1.create(asn1.Class.UNIVERSAL, asn1.Type.SEQUENCE, true, [asn1.create(C, 0, true, permitted)]),
  };
}

function ensureCa(dir) {
  const certFile = path.join(dir, 'ca.crt');
  const keyFile = path.join(dir, 'ca.key');
  if (fs.existsSync(certFile) && fs.existsSync(keyFile)) {
    const cert = forge.pki.certificateFromPem(fs.readFileSync(certFile, 'utf8'));
    // CA antiga, sem restrição de nomes: descarta e gera outra (e o certificado do servidor junto).
    if (cert.getExtension({ id: NAME_CONSTRAINTS_OID })) {
      return { cert, key: forge.pki.privateKeyFromPem(fs.readFileSync(keyFile, 'utf8')), certFile, fresh: false };
    }
  }
  const keys = forge.pki.rsa.generateKeyPair(2048);
  const attrs = [{ name: 'commonName', value: 'Rosa Maria Health Club - rede local' }, { name: 'organizationName', value: 'Rosa Maria Health Club' }];
  const cert = makeCert({
    subject: attrs, issuer: attrs, publicKey: keys.publicKey, signingKey: keys.privateKey,
    serial: forge.util.bytesToHex(forge.random.getBytesSync(8)).replace(/^[89a-f]/, '1'), years: 10,
    extensions: [
      { name: 'basicConstraints', cA: true, pathLenConstraint: 0, critical: true },
      { name: 'keyUsage', keyCertSign: true, cRLSign: true, critical: true },
      { name: 'subjectKeyIdentifier' },
      nameConstraintsExtension(),
    ],
  });
  fs.writeFileSync(certFile, forge.pki.certificateToPem(cert));
  fs.writeFileSync(keyFile, forge.pki.privateKeyToPem(keys.privateKey), { mode: 0o600 });
  return { cert, key: keys.privateKey, certFile, fresh: true };
}

/** Devolve { key, cert, caCertFile, hosts } prontos para https.createServer. */
export function ensureServerCert(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const ca = ensureCa(dir);
  // Só endereços que a CA pode assinar: um IP fora das faixas (VPN, IP público)
  // faria o navegador recusar o certificado inteiro.
  const hosts = ['localhost', '127.0.0.1', ...lanAddresses().filter(isPermittedIp)];
  const certFile = path.join(dir, 'server.crt');
  const keyFile = path.join(dir, 'server.key');
  const hostsFile = path.join(dir, 'server.hosts');
  const sameHosts = fs.existsSync(hostsFile) && fs.readFileSync(hostsFile, 'utf8') === hosts.join(',');
  if (ca.fresh || !sameHosts || !fs.existsSync(certFile) || !fs.existsSync(keyFile)) {
    const keys = forge.pki.rsa.generateKeyPair(2048);
    const cert = makeCert({
      subject: [{ name: 'commonName', value: 'Rosa Maria Health Club (rede local)' }],
      issuer: ca.cert.subject.attributes,
      publicKey: keys.publicKey,
      signingKey: ca.key,
      serial: Date.now().toString(16),
      years: 2, // navegadores recusam certificados de servidor muito longos
      extensions: [
        { name: 'basicConstraints', cA: false },
        { name: 'keyUsage', digitalSignature: true, keyEncipherment: true, critical: true },
        { name: 'extKeyUsage', serverAuth: true },
        {
          name: 'subjectAltName',
          altNames: hosts.map((h) => (/^\d+\.\d+\.\d+\.\d+$/.test(h) ? { type: 7, ip: h } : { type: 2, value: h })),
        },
      ],
    });
    fs.writeFileSync(certFile, forge.pki.certificateToPem(cert) + forge.pki.certificateToPem(ca.cert));
    fs.writeFileSync(keyFile, forge.pki.privateKeyToPem(keys.privateKey), { mode: 0o600 });
    fs.writeFileSync(hostsFile, hosts.join(','));
  }
  return { key: fs.readFileSync(keyFile), cert: fs.readFileSync(certFile), caCertFile: ca.certFile, hosts };
}
