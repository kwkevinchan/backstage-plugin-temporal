/*
 * Copyright 2026 The backstage-plugin-temporal Authors
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { checkDocsRefs } from './check-code-tour-refs.mjs';

function makeFixture(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'code-tour-refs-'));
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  }
  return dir;
}

test('passes when markdown, SVG path#symbol refs, and relative links resolve', () => {
  const dir = makeFixture({
    'plugins/demo/src/a.ts': 'export function buildGraph() { return 1; }\n',
    'docs/glossary.md': '# Glossary\n\n- `plugins/demo/src/a.ts#buildGraph`\n',
    'docs/code-tour/01-demo.md':
      '# Demo\n\nSee [Glossary](../glossary.md#glossary) and `plugins/demo/src/a.ts#buildGraph`.\n\n![diagram](../images/code-tour-01-demo.svg)\n',
    'docs/images/code-tour-01-demo.svg':
      '<svg><text>plugins/demo/src/a.ts#buildGraph</text></svg>\n',
  });
  try {
    const result = checkDocsRefs(dir);
    assert.equal(result.ok, true, result.errors.join('\n'));
    assert.equal(result.stats.refsChecked, 3);
    assert.equal(result.stats.linksChecked, 2);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('fails when a referenced file or symbol does not exist', () => {
  const dir = makeFixture({
    'plugins/demo/src/a.ts': 'export function buildGraph() { return 1; }\n',
    'docs/code-tour/01-demo.md':
      '# Demo\n\n- `plugins/demo/src/a.ts#missingSymbol`\n- `plugins/demo/src/missing.ts#buildGraph`\n- `#bareSymbol`\n',
    'docs/images/code-tour-01-demo.svg':
      '<svg><text>plugins/demo/src/a.ts#missingInSvg</text></svg>\n',
  });
  try {
    const result = checkDocsRefs(dir);
    assert.equal(result.ok, false);
    assert.equal(result.errors.length, 4);
    assert.match(result.errors[0], /missingSymbol/);
    assert.match(result.errors[1], /does not exist/);
    assert.match(result.errors[2], /invalid path#symbol/);
    assert.match(result.errors[3], /missingInSvg/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('fails on broken relative links and anchors', () => {
  const dir = makeFixture({
    'docs/code-tour/01-demo.md':
      '# Demo\n\nSee [missing](../nope.md) and [bad anchor](#does-not-exist).\n',
  });
  try {
    const result = checkDocsRefs(dir);
    assert.equal(result.ok, false);
    assert.equal(result.errors.length, 2);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('ignores symbols appearing only in comments, strings, or call sites', () => {
  const dir = makeFixture({
    'plugins/demo/src/a.ts': [
      '// export function commentedOut() {}',
      '/* const blockCommented = 1; */',
      'const msg = "function inString() {}";',
      'const clean = (s: string) => s.replace(/[`\'"*]/g, "");',
      'export class Service {',
      '  run() {',
      '    onlyCalledHere();',
      '  }',
      '  async realMethod(',
      '    id: string,',
      '  ): Promise<void> {}',
      '}',
    ].join('\n'),
    'docs/code-tour/01-demo.md': [
      '# Demo',
      '- `plugins/demo/src/a.ts#realMethod`',
      '- `plugins/demo/src/a.ts#commentedOut`',
      '- `plugins/demo/src/a.ts#blockCommented`',
      '- `plugins/demo/src/a.ts#inString`',
      '- `plugins/demo/src/a.ts#onlyCalledHere`',
    ].join('\n'),
  });
  try {
    const result = checkDocsRefs(dir);
    assert.equal(result.ok, false);
    assert.equal(result.errors.length, 4, result.errors.join('\n'));
    assert.match(result.errors[0], /commentedOut/);
    assert.match(result.errors[1], /blockCommented/);
    assert.match(result.errors[2], /inString/);
    assert.match(result.errors[3], /onlyCalledHere/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('matches GitHub heading slugs with hyphens, underscores, and inline links', () => {
  const dir = makeFixture({
    'docs/code-tour/01-demo.md': [
      '# Foo - Bar',
      '## snake_case heading',
      '## See [Link](https://example.com) here',
      '',
      'Links: [a](#foo---bar) [b](#snake_case-heading) [c](#see-link-here)',
    ].join('\n'),
  });
  try {
    const result = checkDocsRefs(dir);
    assert.equal(result.ok, true, result.errors.join('\n'));
    assert.equal(result.stats.linksChecked, 3);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
