import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMultiLangExamples,
  buildMultiEndpointCurlExamples,
  renderMultiLangExplorer,
} from '../scripts/build/docsExamples.mjs';

const SITE_URL = 'https://joycemeyer-fa.github.io';

const EXPECTED_LANGS = [
  { id: 'curl', label: 'cURL', marker: 'curl ' },
  { id: 'js', label: 'JavaScript', marker: 'fetch(' },
  { id: 'ts', label: 'TypeScript', marker: 'fetch(' },
  { id: 'py', label: 'Python 3', marker: 'urllib.request' },
  { id: 'swift', label: 'Swift', marker: 'URLSession' },
  { id: 'kotlin', label: 'Kotlin', marker: 'java.net.URL' },
  { id: 'dart', label: 'Dart', marker: 'HttpClient()' },
  { id: 'rust', label: 'Rust', marker: 'reqwest::get' },
  { id: 'go', label: 'Go', marker: 'http.Get(' },
  { id: 'csharp', label: 'C#', marker: 'HttpClient()' },
  { id: 'java', label: 'Java', marker: 'HttpClient.newHttpClient()' },
  { id: 'php', label: 'PHP', marker: '<?php' },
  { id: 'ruby', label: 'Ruby', marker: 'Net::HTTP' },
  { id: 'cpp', label: 'C++', marker: '#include' },
];

const EXPECTED_ENDPOINT_PARTS = {
  daily: '/api/v1/daily.json',
  search: '/api/v1/search-index.json',
  devotionals: '/api/v1/devotionals.json',
  books: '/api/v1/bible/books.json',
  shortlinks: '/api/v1/shortlinks.json',
  resources: '/api/v1/resources.json',
  qr: 'api.qrserver.com/v1/create-qr-code/',
  share: '/api/v1/shortlinks.json',
  batch: '/api/v1/shortlinks.json',
};

test('docsExamples provides all 9 scenarios across all 14 languages with valid code and endpoints', () => {
  const cases = buildMultiLangExamples(SITE_URL);
  assert.equal(cases.length, 9);
  assert.deepEqual(
    cases.map((c) => c.caseId),
    Object.keys(EXPECTED_ENDPOINT_PARTS)
  );

  for (const c of cases) {
    assert.deepEqual(
      c.examples.map((e) => ({ id: e.id, label: e.label })),
      EXPECTED_LANGS.map(({ id, label }) => ({ id, label }))
    );

    const expectedPart = EXPECTED_ENDPOINT_PARTS[c.caseId];
    for (const ex of c.examples) {
      const spec = EXPECTED_LANGS.find((l) => l.id === ex.id);
      assert.ok(ex.target && ex.target.length > 0, `Missing target for ${c.caseId}:${ex.id}`);
      assert.ok(ex.code && ex.code.trim().length > 0, `Empty code for ${c.caseId}:${ex.id}`);
      assert.ok(!ex.code.includes('undefined'), `Unexpected undefined in ${c.caseId}:${ex.id}`);
      assert.ok(!ex.code.includes('joycemeyer-de.github.io'), `Wrong DE domain in ${c.caseId}:${ex.id}`);
      assert.ok(!ex.code.includes('joycemeyer-en.github.io'), `Wrong EN domain in ${c.caseId}:${ex.id}`);
      assert.ok(ex.code.includes(spec.marker), `Missing ${spec.marker} in ${c.caseId}:${ex.id}`);
      assert.ok(ex.code.includes(expectedPart), `Missing ${expectedPart} in ${c.caseId}:${ex.id}`);
      assert.ok(
        ex.code.startsWith('# ') || ex.code.startsWith('// ') || ex.code.startsWith('<?php\n// '),
        `Missing English comment header in ${c.caseId}:${ex.id}`
      );

      if (ex.id === 'js') {
        assert.doesNotThrow(
          () => new Function(`return async () => {\n${ex.code}\n};`),
          `Invalid JS syntax in ${c.caseId}:js`
        );
      }

      if (ex.id === 'curl') {
        const copy = ex.copyCode || ex.code;
        assert.ok(copy.startsWith('curl '), `Expected clean curl command in ${c.caseId}`);
        assert.ok(!copy.includes('#'), `Unexpected # comment in curl copyCode for ${c.caseId}`);
        if (c.caseId === 'qr') {
          assert.ok(!copy.includes('| jq'), 'Binary PNG QR endpoint must not pipe into jq');
        }
        if (c.caseId === 'share') {
          for (const ch of ['telegram', 'whatsapp', 'facebook', 'linkedin', 'x', 'email', 'qr']) {
            assert.ok(copy.includes(`${ch}:`), `Missing share channel ${ch} in curl`);
          }
        }
      }
    }
  }
});

test('buildMultiEndpointCurlExamples has English comment header and valid FA jq paths', () => {
  const cmds = buildMultiEndpointCurlExamples(SITE_URL).split('\n');
  assert.ok(cmds[0].startsWith('# '));
  assert.ok(cmds.length >= 10);
  for (const line of cmds.slice(1)) {
    assert.ok(line.startsWith(`curl -s "${SITE_URL}/api/v1/`));
    assert.ok(!line.startsWith('#'));
  }
});

test('renderMultiLangExplorer renders .filter-bar, all 126 language panels, and LTR bdi tabs', () => {
  const cases = buildMultiLangExamples(SITE_URL);
  const html = renderMultiLangExplorer({
    title: 'Test',
    subtitle: 'Sub',
    copyLabel: 'Copy',
    copyMsg: 'Copied',
    copyErr: 'Err',
    examples: cases,
  });
  assert.ok(html.includes('class="filter-bar"'));
  assert.ok(html.includes('data-code-case'));
  assert.ok(html.includes('class="code-tab-icon"'));
  assert.ok(html.includes('<bdi dir="ltr">C++</bdi>'));

  for (const c of cases) {
    for (const ex of c.examples) {
      assert.ok(
        html.includes(`data-code-panel="${c.caseId}:${ex.id}"`),
        `Missing rendered panel for ${c.caseId}:${ex.id}`
      );
    }
  }
});
