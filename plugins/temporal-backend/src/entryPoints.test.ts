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

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';

/*
 * Permission policies and backends that wire features individually import
 * `./alpha`. That entry point must not load the plugin itself (its routes and
 * their dependencies): each of these modules throws when it is loaded.
 */
jest.mock('./plugin', () => {
  throw new Error('loaded src/plugin.ts');
});
jest.mock('./routes/router', () => {
  throw new Error('loaded src/routes/router.ts');
});
jest.mock('./routes/controlRoutes', () => {
  throw new Error('loaded src/routes/controlRoutes.ts');
});

describe('entry points of temporal-backend', () => {
  it('./alpha loads without the plugin', () => {
    jest.isolateModules(() => {
      const alpha = require('./alpha');
      expect(Object.keys(alpha).sort()).toEqual([
        'createTemporalWorkflowConditionalDecision',
        'excludeInternalTemporalTemplatesCondition',
        'restrictInternalTemporalTemplates',
        'temporalAccessServiceFactory',
        'temporalHistoryStepsServiceFactory',
        'temporalWorkflowConditions',
        'temporalWorkflowPermissionRules',
      ]);
    });
  });

  it('the root entry point does load the plugin', () => {
    jest.isolateModules(() => {
      expect(() => require('./index')).toThrow(/loaded src\//);
    });
  });

  it('keeps @packageDocumentation on the emitted declaration of ./alpha', () => {
    // Emit the declaration from the current source. Reading the source is
    // not enough, and a declaration file left by an earlier `tsc` can be
    // missing or stale: an import placed first after the tag is erased, and
    // the package comment goes with it.
    const sourcePath = join(__dirname, 'alpha.ts');
    const emitted = ts.transpileDeclaration(readFileSync(sourcePath, 'utf8'), {
      fileName: sourcePath,
      compilerOptions: {
        declaration: true,
        emitDeclarationOnly: true,
        module: ts.ModuleKind.ES2020,
        removeComments: false,
        target: ts.ScriptTarget.ES2022,
      },
    });
    const text = emitted.outputText;
    const exportAt = text.indexOf('export ');
    expect(exportAt).toBeGreaterThan(0);
    const beforeExport = text.slice(0, exportAt);
    expect(beforeExport).toContain('@packageDocumentation');
    expect(beforeExport).toContain('Alpha API of the Temporal backend plugin');
    expect(beforeExport).toContain('temporalAccessServiceFactory');
    expect(text.slice(exportAt)).toMatch(
      /^export \{ temporalAccessServiceFactory \} from '\.\/access\/temporalAccessServiceFactory';/,
    );
  });
});
