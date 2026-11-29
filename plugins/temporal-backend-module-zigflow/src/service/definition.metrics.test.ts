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

import type { Entity } from '@backstage/catalog-model';
import { ConfigReader } from '@backstage/config';
import { NotFoundError } from '@backstage/errors';
import { mockServices } from '@backstage/backend-test-utils';
import { ScmIntegrations } from '@backstage/integration';
import { DefinitionReader } from './definition';
import { DefinitionReadMetrics } from './metrics';

const entity: Entity = {
  apiVersion: 'temporal.io/v1alpha1',
  kind: 'TemporalWorkflow',
  metadata: {
    name: 'yaml-flow',
    namespace: 'default',
    annotations: {
      'backstage.io/managed-by-location':
        'url:https://git.example.com/org/repo/blob/main/catalog-info.yaml',
    },
  },
  spec: {
    owner: 'group:default/team-a',
    workflowType: 'yaml-flow',
    definition: { format: 'serverless-workflow', target: './flow.yaml' },
  },
};

const spec = {
  format: 'serverless-workflow' as const,
  target: './flow.yaml',
};

const yaml =
  'document:\n  dsl: 1.0.0\ndo:\n  - first:\n      wait:\n        seconds: 1\n';

function recordingMetrics() {
  const counter = { add: jest.fn() };
  const service = {
    createCounter: jest.fn(() => counter),
    createHistogram: jest.fn(),
    createUpDownCounter: jest.fn(),
    createGauge: jest.fn(),
    createObservableCounter: jest.fn(),
    createObservableUpDownCounter: jest.fn(),
    createObservableGauge: jest.fn(),
  };
  return {
    counter,
    metrics: DefinitionReadMetrics.from(service as any),
  };
}

function reader(
  readUrl: (url: string) => Promise<{ buffer: () => Promise<Buffer> }>,
  metrics: DefinitionReadMetrics,
  rest: { maxBytes?: number; maxReadsPerMinute?: number } = {},
) {
  return new DefinitionReader({
    reader: mockServices.urlReader.mock({ readUrl }),
    integrations: ScmIntegrations.fromConfig(new ConfigReader({})),
    metrics,
    ...rest,
  });
}

describe('DefinitionReader metrics', () => {
  it('records ok when the file is read', async () => {
    const { metrics, counter } = recordingMetrics();
    const result = await reader(
      async () => ({
        buffer: async () => Buffer.from(yaml),
      }),
      metrics,
    ).read(entity, spec);
    expect(result.error).toBeUndefined();
    expect(counter.add).toHaveBeenCalledWith(1, { result: 'ok' });
  });

  it('records too_large when the file is over the limit', async () => {
    const { metrics, counter } = recordingMetrics();
    const result = await reader(
      async () => ({ buffer: async () => Buffer.from('too-big') }),
      metrics,
      { maxBytes: 1 },
    ).read(entity, spec);
    expect(result.error?.kind).toBe('tooLarge');
    expect(counter.add).toHaveBeenCalledWith(1, { result: 'too_large' });
  });

  it('records rate_limited when too many reads start in a minute', async () => {
    const { metrics, counter } = recordingMetrics();
    const definitions = new DefinitionReader({
      reader: mockServices.urlReader.mock({
        readUrl: async () => ({ buffer: async () => Buffer.from(yaml) }),
      }),
      integrations: ScmIntegrations.fromConfig(new ConfigReader({})),
      metrics,
      maxReadsPerMinute: 1,
      cacheTtlSeconds: 0,
      allow: [{ host: 'raw.example.com' }],
    });
    const remote = {
      format: 'serverless-workflow' as const,
      target: 'https://raw.example.com/a.yaml',
    };
    expect((await definitions.read(entity, remote)).error).toBeUndefined();
    const limited = await definitions.read(entity, {
      ...remote,
      target: 'https://raw.example.com/b.yaml',
    });
    expect(limited.error?.message).toMatch(/Too many definition files/);
    expect(counter.add).toHaveBeenCalledWith(1, { result: 'rate_limited' });
  });

  it('records not_found when the file does not exist', async () => {
    const { metrics, counter } = recordingMetrics();
    const result = await reader(async () => {
      throw new NotFoundError('missing');
    }, metrics).read(entity, spec);
    expect(result.error?.message).toBe('The file was not found');
    expect(counter.add).toHaveBeenCalledWith(1, { result: 'not_found' });
  });

  it('records error when the target cannot be used', async () => {
    const { metrics, counter } = recordingMetrics();
    const result = await reader(async () => {
      throw new Error('not reached');
    }, metrics).read(entity, {
      format: 'serverless-workflow',
      target: 'https://raw.example.com/flow.yaml',
    });
    expect(result.error?.kind).toBe('read');
    expect(counter.add).toHaveBeenCalledWith(1, { result: 'error' });
  });

  it('still returns the definition when metrics throw', async () => {
    const metrics = DefinitionReadMetrics.from({
      createCounter: () => ({
        add: () => {
          throw new Error('metrics down');
        },
      }),
    } as any);
    const result = await reader(
      async () => ({
        buffer: async () => Buffer.from(yaml),
      }),
      metrics,
    ).read(entity, spec);
    expect(result.error).toBeUndefined();
    expect(result.content).toContain('dsl: 1.0.0');
  });

  it('still reads the file when no metrics are provided', async () => {
    const result = await new DefinitionReader({
      reader: mockServices.urlReader.mock({
        readUrl: async () => ({ buffer: async () => Buffer.from(yaml) }),
      }),
      integrations: ScmIntegrations.fromConfig(new ConfigReader({})),
    }).read(entity, spec);
    expect(result.error).toBeUndefined();
  });
});
