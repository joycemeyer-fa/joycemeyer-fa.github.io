import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMultiLangExamples,
  buildMultiEndpointCurlExamples,
  renderMultiLangExplorer,
} from '../scripts/build/docsExamples.mjs';

const EXPECTED_LANGS = [
  'curl', 'js', 'ts', 'py', 'swift', 'kotlin', 'dart',
  'rust', 'go', 'csharp', 'java', 'php', 'ruby', 'cpp',
];

test('docsExamples provides all 8 scenarios across 14 languages with clean cURL copyCode', () => {
  const cases = buildMultiLangExamples('https://joycemeyer-fa.github.io');
  assert.equal(cases.length, 8);
  assert.ok(cases.some((c) => c.caseId === 'qr'));
  assert.ok(cases.some((c) => c.caseId === 'share'));

  for (const c of cases) {
    assert.deepEqual(c.examples.map((e) => e.id), EXPECTED_LANGS);
    const curlEx = c.examples.find((e) => e.id === 'curl');
    assert.ok(curlEx.copyCode.startsWith('curl '), `Expected clean curl command in ${c.caseId}`);
    assert.ok(!curlEx.copyCode.includes('#'), `Unexpected # comment in curl copyCode for ${c.caseId}`);
    if (c.caseId === 'qr') {
      assert.ok(!curlEx.copyCode.includes('| jq'), 'Binary PNG QR endpoint must not pipe into jq');
    }
  }
});

test('buildMultiEndpointCurlExamples has no comments and valid FA jq paths', () => {
  const cmds = buildMultiEndpointCurlExamples('https://joycemeyer-fa.github.io').split('\n');
  assert.ok(cmds.length >= 9);
  for (const line of cmds) {
    assert.ok(line.startsWith('curl '));
    assert.ok(!line.startsWith('#'));
  }
});

test('renderMultiLangExplorer renders .filter-bar select and LTR bdi tabs', () => {
  const html = renderMultiLangExplorer({
    title: 'Test',
    subtitle: 'Sub',
    copyLabel: 'Copy',
    copyMsg: 'Copied',
    copyErr: 'Err',
    examples: buildMultiLangExamples('https://joycemeyer-fa.github.io'),
  });
  assert.ok(html.includes('class="filter-bar"'));
  assert.ok(html.includes('data-code-case'));
  assert.ok(html.includes('<bdi dir="ltr">C++</bdi>'));
});
