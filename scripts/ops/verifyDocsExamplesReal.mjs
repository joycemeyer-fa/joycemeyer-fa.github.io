#!/usr/bin/env node
/**
 * Real-language verification runner for all 9 API scenarios × 14 languages in scripts/build/docsExamples.mjs.
 * Serves dist/ locally (with a 1x1 PNG stub for api.qrserver.com) and executes snippets in installed runtimes.
 *
 * Usage:
 *   node scripts/ops/verifyDocsExamplesReal.mjs [--strict] [--langs=curl,js,ts,py,swift,ruby,csharp,php,go,dart,java,kotlin,rust,cpp]
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { pathToFileURL } from 'node:url';

const rawExecFileAsync = promisify(execFile);
const execFileAsync = (cmd, cmdArgs, opts = {}) =>
  rawExecFileAsync(cmd, cmdArgs, { maxBuffer: 32 * 1024 * 1024, ...opts });

const args = process.argv.slice(2);
const strict = args.includes('--strict');
const langsArg = args.find((a) => a.startsWith('--langs='));
const requestedLangs = langsArg
  ? new Set(langsArg.slice('--langs='.length).split(',').map((s) => s.trim()).filter(Boolean))
  : null;

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const docsExamplesPath = path.join(rootDir, 'scripts', 'build', 'docsExamples.mjs');

if (!fs.existsSync(distDir) || !fs.existsSync(docsExamplesPath)) {
  console.error('Error: Run from a built site repository root containing dist/ and scripts/build/docsExamples.mjs.');
  process.exit(1);
}

const metaPath = path.join(distDir, 'api', 'v1', 'meta.json');
let siteUrl = 'https://joycemeyer-de.github.io';
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
if (pkg.name?.includes('-en-')) siteUrl = 'https://joycemeyer-en.github.io';
else if (pkg.name?.includes('-fa-')) siteUrl = 'https://joycemeyer-fa.github.io';
if (fs.existsSync(metaPath)) {
  const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  if (meta?.siteUrl) siteUrl = String(meta.siteUrl).replace(/\/+$/, '');
  else if (meta?.language === 'en') siteUrl = 'https://joycemeyer-en.github.io';
  else if (meta?.language === 'fa') siteUrl = 'https://joycemeyer-fa.github.io';
}

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

function startServer(dir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const u = new URL(req.url, 'http://127.0.0.1');
      if (u.pathname.startsWith('/__qr__')) {
        res.writeHead(200, { 'Content-Type': 'image/png' });
        res.end(TINY_PNG);
        return;
      }
      const baseDir = path.resolve(dir);
      const filePath = path.resolve(baseDir, u.pathname.replace(/^\/+/, ''));
      if (filePath.startsWith(baseDir + path.sep) && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        fs.createReadStream(filePath).pipe(res);
      } else {
        res.writeHead(404);
        res.end('Not found');
      }
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function hasCommand(cmd, checkArgs = ['--version']) {
  try {
    await execFileAsync(cmd, checkArgs, { timeout: 5000 });
    return true;
  } catch {
    return false;
  }
}

function rewriteUrls(code, prodUrl, localBase) {
  return code
    .replaceAll(prodUrl, localBase)
    .replace(/https:\/\/api\.qrserver\.com\/v1\/create-qr-code\/\?[^"'\s)]+/g, `${localBase}/__qr__`);
}

const { buildMultiLangExamples } = await import(pathToFileURL(docsExamplesPath).href);
const cases = buildMultiLangExamples(siteUrl);

const availability = {
  curl: (await hasCommand('curl', ['--version'])) && (await hasCommand('jq', ['--version'])),
  js: await hasCommand('node', ['--version']),
  ts: await hasCommand('node', ['--version']),
  py: await hasCommand('python3', ['--version']),
  swift: await hasCommand('swift', ['--version']),
  ruby: await hasCommand('ruby', ['--version']),
  php: await hasCommand('php', ['--version']),
  go: await hasCommand('go', ['version']),
  dart: await hasCommand('dart', ['--version']),
  java: await hasCommand('java', ['-version']),
  csharp: await hasCommand('dotnet', ['--version']),
  kotlin:
    (await hasCommand('kotlinc', ['-version'])) &&
    (await hasCommand('java', ['-version'])) &&
    fs.existsSync(process.env.ORG_JSON_JAR || '/tmp/json.jar'),
  rust: (process.env.CI === 'true' || process.env.DOCS_TEST_RUST === '1') && (await hasCommand('cargo', ['--version'])),
  cpp:
    (await hasCommand('g++', ['--version'])) &&
    (fs.existsSync('/usr/include/cpr/cpr.h') || fs.existsSync('/usr/local/include/cpr/cpr.h')) &&
    (fs.existsSync('/usr/include/nlohmann/json.hpp') || fs.existsSync('/usr/local/include/nlohmann/json.hpp')),
};

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'docs-real-'));
const { server, baseUrl } = await startServer(distDir);

if (availability.csharp) {
  const csDir = path.join(tmpDir, 'cs');
  fs.mkdirSync(csDir, { recursive: true });
  fs.writeFileSync(
    path.join(csDir, 'App.csproj'),
    `<Project Sdk="Microsoft.NET.Sdk">\n  <PropertyGroup>\n    <OutputType>Exe</OutputType>\n    <TargetFramework>net8.0</TargetFramework>\n    <ImplicitUsings>enable</ImplicitUsings>\n    <Nullable>enable</Nullable>\n  </PropertyGroup>\n</Project>\n`
  );
  // Check installed .NET major version if net8.0 isn't present
  try {
    const { stdout } = await execFileAsync('dotnet', ['--list-sdks'], { timeout: 5000 });
    const m = stdout.match(/(\d+)\.\d+\.\d+/);
    if (m) {
      fs.writeFileSync(
        path.join(csDir, 'App.csproj'),
        `<Project Sdk="Microsoft.NET.Sdk">\n  <PropertyGroup>\n    <OutputType>Exe</OutputType>\n    <TargetFramework>net${m[1]}.0</TargetFramework>\n    <ImplicitUsings>enable</ImplicitUsings>\n    <Nullable>enable</Nullable>\n  </PropertyGroup>\n</Project>\n`
      );
    }
  } catch {
    availability.csharp = false;
  }
}

if (availability.go) {
  const goDir = path.join(tmpDir, 'go');
  fs.mkdirSync(goDir, { recursive: true });
  fs.writeFileSync(path.join(goDir, 'go.mod'), 'module docstest\n\ngo 1.22\n');
}

if (availability.rust) {
  const rsDir = path.join(tmpDir, 'rs');
  fs.mkdirSync(path.join(rsDir, 'src'), { recursive: true });
  fs.writeFileSync(
    path.join(rsDir, 'Cargo.toml'),
    `[package]\nname = "docstest"\nversion = "0.1.0"\nedition = "2021"\n\n[dependencies]\nreqwest = { version = "0.12", features = ["json"] }\nserde_json = "1"\ntokio = { version = "1", features = ["full"] }\n`
  );
}

let passed = 0;
let failed = 0;
let skipped = 0;
const skippedLangs = new Set();

try {
  for (const c of cases) {
    for (const ex of c.examples) {
      if (requestedLangs && !requestedLangs.has(ex.id)) continue;
      if (!availability[ex.id]) {
        skipped += 1;
        skippedLangs.add(ex.id);
        continue;
      }

      const code = rewriteUrls(ex.code, siteUrl, baseUrl);
      try {
        if (ex.id === 'curl') {
          await execFileAsync('bash', ['-euo', 'pipefail', '-c', code], { cwd: tmpDir, timeout: 10000 });
        } else if (ex.id === 'js') {
          const f = path.join(tmpDir, 'test.mjs');
          fs.writeFileSync(f, code);
          await execFileAsync('node', [f], { cwd: tmpDir, timeout: 10000 });
        } else if (ex.id === 'ts') {
          const f = path.join(tmpDir, 'test.ts');
          fs.writeFileSync(f, code);
          await execFileAsync('node', [f], { cwd: tmpDir, timeout: 10000 });
        } else if (ex.id === 'py') {
          const f = path.join(tmpDir, 'test.py');
          fs.writeFileSync(f, code);
          await execFileAsync('python3', [f], { cwd: tmpDir, timeout: 10000 });
        } else if (ex.id === 'ruby') {
          const f = path.join(tmpDir, 'test.rb');
          fs.writeFileSync(f, code);
          await execFileAsync('ruby', [f], { cwd: tmpDir, timeout: 10000 });
        } else if (ex.id === 'swift') {
          const f = path.join(tmpDir, 'test.swift');
          const swiftCode =
            process.platform === 'linux'
              ? code
                  .replace(
                    'import Foundation',
                    `import Foundation\nimport Dispatch\n#if canImport(FoundationNetworking)\nimport FoundationNetworking\n#endif\nfinal class SyncBox: @unchecked Sendable { var data: Data?; var err: Error? }\nfunc syncFetch(_ url: URL) throws -> (Data, Int) {\n    let box = SyncBox(); let sem = DispatchSemaphore(value: 0)\n    URLSession.shared.dataTask(with: url) { d, _, e in box.data = d; box.err = e; sem.signal() }.resume()\n    sem.wait()\n    if let err = box.err { throw err }\n    return (box.data ?? Data(), 200)\n}`
                  )
                  .replace(/try await URLSession\.shared\.data\(from:\s*([^)]+)\)/g, 'try syncFetch($1)')
              : code;
          fs.writeFileSync(f, swiftCode);
          await execFileAsync('swift', [f], { cwd: tmpDir, timeout: 25000 });
        } else if (ex.id === 'php') {
          const f = path.join(tmpDir, 'test.php');
          fs.writeFileSync(f, code);
          await execFileAsync('php', [f], { cwd: tmpDir, timeout: 10000 });
        } else if (ex.id === 'go') {
          const goDir = path.join(tmpDir, 'go');
          fs.writeFileSync(path.join(goDir, 'main.go'), code);
          await execFileAsync('go', ['run', '.'], { cwd: goDir, timeout: 20000 });
        } else if (ex.id === 'dart') {
          const f = path.join(tmpDir, 'test.dart');
          fs.writeFileSync(f, code);
          await execFileAsync('dart', ['run', f], { cwd: tmpDir, timeout: 20000 });
        } else if (ex.id === 'java') {
          const f = path.join(tmpDir, 'Main.java');
          fs.writeFileSync(f, code);
          await execFileAsync('java', [f], { cwd: tmpDir, timeout: 20000 });
        } else if (ex.id === 'csharp') {
          const csDir = path.join(tmpDir, 'cs');
          fs.writeFileSync(path.join(csDir, 'Program.cs'), code);
          await execFileAsync('dotnet', ['run', '--project', csDir], { cwd: csDir, timeout: 30000 });
        } else if (ex.id === 'kotlin') {
          const ktJar = process.env.ORG_JSON_JAR || '/tmp/json.jar';
          const ktFile = path.join(tmpDir, 'Main.kt');
          const outJar = path.join(tmpDir, 'main.jar');
          fs.writeFileSync(ktFile, code);
          await execFileAsync('kotlinc', [ktFile, '-cp', ktJar, '-include-runtime', '-d', outJar], { cwd: tmpDir, timeout: 30000 });
          await execFileAsync('java', ['-cp', `${outJar}:${ktJar}`, 'MainKt'], { cwd: tmpDir, timeout: 15000 });
        } else if (ex.id === 'rust') {
          const rsDir = path.join(tmpDir, 'rs');
          fs.writeFileSync(path.join(rsDir, 'src', 'main.rs'), code);
          await execFileAsync('cargo', ['run', '--quiet'], { cwd: rsDir, timeout: 120000 });
        } else if (ex.id === 'cpp') {
          const cppFile = path.join(tmpDir, 'main.cpp');
          const binFile = path.join(tmpDir, 'main_cpp');
          fs.writeFileSync(cppFile, code);
          await execFileAsync('g++', ['-std=c++17', cppFile, '-lcpr', '-lcurl', '-o', binFile], { cwd: tmpDir, timeout: 30000 });
          await execFileAsync(binFile, [], { cwd: tmpDir, timeout: 15000 });
        }
        passed += 1;
        console.log(`PASS [${c.caseId}] ${ex.id}`);
      } catch (err) {
        failed += 1;
        const stderr = (err.stderr || err.stdout || err.message || '').toString().trim().split('\n').slice(-4).join(' | ');
        console.error(`FAIL [${c.caseId}] ${ex.id}: ${stderr}`);
      }
    }
  }
} finally {
  server.close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

console.log(`\nSummary (${siteUrl}): ${passed} passed, ${failed} failed, ${skipped} skipped (missing/external: ${Array.from(skippedLangs).join(', ') || 'none'})`);

if (failed > 0) process.exit(1);
if (strict && skipped > 0) {
  console.error('Strict mode failed: some requested languages were skipped.');
  process.exit(1);
}
