// Compila e assina o APK Android do serviço mobile (/atendimento) usando Android SDK Build-Tools.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const androidDir = path.join(root, 'android');
const buildDir = path.join(androidDir, 'build');
const outApk = path.join(root, 'data', 'rosa-maria-mobile.apk');
const keystore = path.join(androidDir, 'rosa-maria-release.keystore');

// A senha do keystore vem do .env (APK_KEYSTORE_PASSWORD), nunca do código.
function loadDotEnv() {
  const file = path.join(root, '.env');
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}
loadDotEnv();
const keystorePassword = process.env.APK_KEYSTORE_PASSWORD;

function findJdk() {
  const candidates = [
    process.env.JAVA_HOME,
    'C:\\Program Files\\Java\\jdk-21',
  ].filter(Boolean);
  const javaDir = 'C:\\Program Files\\Java';
  if (fs.existsSync(javaDir)) {
    for (const entry of fs.readdirSync(javaDir)) {
      if (entry.toLowerCase().startsWith('jdk')) {
        candidates.push(path.join(javaDir, entry));
      }
    }
  }
  for (const dir of candidates) {
    const java = path.join(dir, 'bin', 'java.exe');
    const javac = path.join(dir, 'bin', 'javac.exe');
    const keytool = path.join(dir, 'bin', 'keytool.exe');
    if (fs.existsSync(java) && fs.existsSync(javac) && fs.existsSync(keytool)) {
      return { home: dir, java, javac, keytool };
    }
  }
  throw new Error('JDK completo (javac + keytool) não encontrado. Defina JAVA_HOME.');
}

function findAndroidSdk() {
  const candidates = [
    process.env.ANDROID_HOME,
    process.env.ANDROID_SDK_ROOT,
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk') : null,
  ].filter(Boolean);

  for (const sdk of candidates) {
    const androidJar = path.join(sdk, 'platforms', 'android-33', 'android.jar');
    const btDir = path.join(sdk, 'build-tools', '33.0.2');
    const d8Jar = path.join(btDir, 'lib', 'd8.jar');
    const apksignerJar = path.join(btDir, 'lib', 'apksigner.jar');
    if (fs.existsSync(androidJar) && fs.existsSync(d8Jar) && fs.existsSync(apksignerJar)) {
      return {
        sdk,
        androidJar,
        aapt2: path.join(btDir, 'aapt2.exe'),
        d8Jar,
        zipalign: path.join(btDir, 'zipalign.exe'),
        apksignerJar,
      };
    }
  }
  throw new Error('Android SDK (android-33 + build-tools 33.0.2) não encontrado. Defina ANDROID_HOME.');
}

function runExe(bin, args, env) {
  execFileSync(bin, args, { stdio: 'inherit', env });
}

function parseUrlArg() {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--url' && args[i + 1]) return args[i + 1];
    if (args[i].startsWith('--url=')) return args[i].slice('--url='.length);
  }
  return null;
}

async function resolveDefaultBaseUrl() {
  const explicit = parseUrlArg() ?? process.env.APK_BASE_URL;
  if (explicit) return explicit.trim().replace(/\/+$/, '');
  try {
    const res = await fetch('http://127.0.0.1:4040/api/tunnels', { signal: AbortSignal.timeout(1500) });
    if (res.ok) {
      const json = await res.json();
      const httpsTunnel = (json.tunnels ?? []).find((t) => typeof t.public_url === 'string' && t.public_url.startsWith('https://'));
      if (httpsTunnel) return httpsTunnel.public_url.replace(/\/+$/, '');
    }
  } catch {
    // Túnel ngrok local não está ativo; recua para localhost.
  }
  return 'http://localhost:3000';
}

function collectFiles(dir, ext) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectFiles(full, ext));
    else if (entry.name.endsWith(ext)) out.push(full);
  }
  return out;
}

async function main() {
  if (!keystorePassword) {
    console.error('Defina APK_KEYSTORE_PASSWORD no arquivo .env (veja env.exemplo). Sem ela o APK não é assinado.');
    process.exit(1);
  }
  const jdk = findJdk();
  const sdk = findAndroidSdk();
  const env = { ...process.env, JAVA_HOME: jdk.home, ANDROID_HOME: sdk.sdk };

  const baseUrl = await resolveDefaultBaseUrl();
  console.log(`Gerando APK para servidor padrão: ${baseUrl}/atendimento`);

  const serverConfigFile = path.join(androidDir, 'src', 'br', 'com', 'rosamaria', 'atendimento', 'ServerConfig.java');
  const escapedUrl = baseUrl.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  fs.writeFileSync(
    serverConfigFile,
    `package br.com.rosamaria.atendimento;\n\npublic final class ServerConfig {\n    public static final String DEFAULT_BASE_URL = "${escapedUrl}";\n    private ServerConfig() {}\n}\n`,
    'utf8',
  );

  if (!fs.existsSync(keystore)) {
    console.log('Criando keystore de assinatura Android...');
    runExe(jdk.keytool, [
      '-genkeypair', '-v',
      '-keystore', keystore,
      '-alias', 'rosamaria',
      '-keyalg', 'RSA',
      '-keysize', '2048',
      '-validity', '10000',
      '-storepass', keystorePassword,
      '-keypass', keystorePassword,
      '-dname', 'CN=Rosa Maria Health Club, O=Rosa Maria, C=BR',
    ], env);
  }

  fs.rmSync(buildDir, { recursive: true, force: true });
  const resFlat = path.join(buildDir, 'res-flat');
  const genDir = path.join(buildDir, 'gen');
  const classesDir = path.join(buildDir, 'classes');
  const dexDir = path.join(buildDir, 'dex');
  for (const d of [resFlat, genDir, classesDir, dexDir]) {
    fs.mkdirSync(d, { recursive: true });
  }
  fs.mkdirSync(path.dirname(outApk), { recursive: true });

  const compiledRes = path.join(resFlat, 'compiled.zip');
  const baseApk = path.join(buildDir, 'base.apk');
  const unalignedApk = path.join(buildDir, 'unaligned.apk');
  const alignedApk = path.join(buildDir, 'aligned.apk');

  runExe(sdk.aapt2, ['compile', '--dir', path.join(androidDir, 'res'), '-o', compiledRes], env);
  runExe(sdk.aapt2, [
    'link',
    '-I', sdk.androidJar,
    '--manifest', path.join(androidDir, 'AndroidManifest.xml'),
    '--java', genDir,
    '-o', baseApk,
    compiledRes,
  ], env);

  const javaFiles = [
    ...collectFiles(path.join(androidDir, 'src'), '.java'),
    ...collectFiles(genDir, '.java'),
  ];
  runExe(jdk.javac, ['--release', '8', '-d', classesDir, '-cp', sdk.androidJar, ...javaFiles], env);

  const classFiles = collectFiles(classesDir, '.class');
  runExe(jdk.java, ['-cp', sdk.d8Jar, 'com.android.tools.r8.D8', '--min-api', '24', '--lib', sdk.androidJar, '--output', dexDir, ...classFiles], env);

  fs.copyFileSync(baseApk, unalignedApk);
  const dexFile = path.join(dexDir, 'classes.dex');
  const psScript = [
    'Add-Type -AssemblyName System.IO.Compression',
    'Add-Type -AssemblyName System.IO.Compression.FileSystem',
    `$zip = [System.IO.Compression.ZipFile]::Open('${unalignedApk.replace(/'/g, "''")}', [System.IO.Compression.ZipArchiveMode]::Update)`,
    'try {',
    "  $old = $zip.GetEntry('classes.dex')",
    '  if ($old) { $old.Delete() }',
    `  [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, '${dexFile.replace(/'/g, "''")}', 'classes.dex', [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null`,
    '} finally {',
    '  $zip.Dispose()',
    '}',
  ].join('; ');
  runExe('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psScript], env);

  runExe(sdk.zipalign, ['-f', '-p', '4', unalignedApk, alignedApk], env);
  runExe(jdk.java, [
    '-jar', sdk.apksignerJar,
    'sign',
    '--ks', keystore,
    '--ks-key-alias', 'rosamaria',
    '--ks-pass', `pass:${keystorePassword}`,
    '--key-pass', `pass:${keystorePassword}`,
    '--out', outApk,
    alignedApk,
  ], env);

  runExe(jdk.java, ['-jar', sdk.apksignerJar, 'verify', '--print-certs', outApk], env);
  const sizeKb = Math.round(fs.statSync(outApk).size / 1024);
  console.log(`APK gerado com sucesso: ${outApk} (${sizeKb} KB)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
