#!/usr/bin/env node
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

/*
 * CLI helper to transpile a hybrid `kind: TemporalTemplate` YAML file into a
 * pure CNCF Serverless Workflow DSL 1.0 `.zigflow.yaml` file, or verify that a
 * committed `.zigflow.yaml` matches the transpiler output (`--check`).
 *
 * Usage:
 *   node scripts/transpile-temporal-template.mjs <input.yaml> [--out <output.zigflow.yaml>]
 *   node scripts/transpile-temporal-template.mjs --check <input.yaml> <expected.zigflow.yaml>
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { parse, stringify } from 'yaml';

const require = createRequire(import.meta.url);

function loadTranspiler() {
  const distPath = resolve(
    import.meta.dirname,
    '../plugins/temporal-common/dist/index.cjs.js',
  );
  if (!existsSync(distPath)) {
    throw new Error(
      'Build @kwkevinchan/backstage-plugin-temporal-common first: yarn workspace @kwkevinchan/backstage-plugin-temporal-common build',
    );
  }
  const mod = require(distPath);
  return mod.transpileTemporalTemplate;
}

function renderZigflowYaml(inputPath) {
  const transpileTemporalTemplate = loadTranspiler();
  const doc = parse(readFileSync(resolve(inputPath), 'utf8'));
  const { zigflowDocument } = transpileTemporalTemplate(doc);
  return stringify(zigflowDocument, { lineWidth: 0 });
}

function main() {
  const args = process.argv.slice(2);
  if (args[0] === '--check') {
    const [, inputPath, expectedPath] = args;
    if (!inputPath || !expectedPath) {
      console.error(
        'Usage: node scripts/transpile-temporal-template.mjs --check <input.yaml> <expected.zigflow.yaml>',
      );
      process.exit(2);
    }
    const generated = renderZigflowYaml(inputPath);
    const committed = readFileSync(resolve(expectedPath), 'utf8');
    if (generated.trim() !== committed.trim()) {
      console.error(
        `Committed ${expectedPath} does not match transpiled output of ${inputPath}. Run:\n  yarn transpile:temporal-template ${inputPath} --out ${expectedPath}`,
      );
      process.exit(1);
    }
    console.log(`OK: ${expectedPath} matches transpiled ${inputPath}`);
    return;
  }

  const inputPath = args[0];
  if (!inputPath) {
    console.error(
      'Usage: node scripts/transpile-temporal-template.mjs <input.yaml> [--out <output.zigflow.yaml>]',
    );
    process.exit(2);
  }
  const outIdx = args.indexOf('--out');
  const outPath = outIdx >= 0 ? args[outIdx + 1] : undefined;
  const yamlText = renderZigflowYaml(inputPath);
  if (outPath) {
    writeFileSync(resolve(outPath), yamlText, 'utf8');
    console.log(`Wrote ${outPath}`);
  } else {
    process.stdout.write(yamlText);
  }
}

main();
