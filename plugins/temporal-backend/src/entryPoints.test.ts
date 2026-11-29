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
        'temporalAccessServiceFactory',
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
    // `yarn tsc` writes this. Reading the source is not enough: an import
    // placed first after the tag is erased, and the comment goes with it.
    const declaration = join(
      __dirname,
      '../../../dist-types/plugins/temporal-backend/src/alpha.d.ts',
    );
    const text = readFileSync(declaration, 'utf8');
    const exportAt = text.indexOf('export ');
    expect(exportAt).toBeGreaterThan(0);
    const beforeExport = text.slice(0, exportAt);
    expect(beforeExport).toContain('@packageDocumentation');
    expect(beforeExport).toContain('Alpha API of the Temporal backend plugin');
    expect(beforeExport).toContain('temporalAccessServiceFactory');
  });
});
