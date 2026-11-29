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

import {
  createServiceFactory,
  createServiceRef,
} from '@backstage/backend-plugin-api';
import {
  metricsServiceRef,
  type MetricAttributes,
  type MetricsService,
  type MetricsServiceCounter,
} from '@backstage/backend-plugin-api/alpha';

/**
 * A dependency on `metricsServiceRef` that still resolves when the host has
 * not registered a factory. In Backstage 1.56 the ref has no default factory
 * and the API has no optional-dependency helper, so a required dependency on
 * the exported ref would fail at backend start. This ref uses the same
 * service id, so a factory from `@backstage/backend-defaults` (`createBackend()`
 * registers `metricsServiceFactory`) is used when present. It is not
 * registered with `backend.add()` and does not change the exported ref.
 *
 * @internal
 */
export const optionalMetricsServiceRef = createServiceRef<MetricsService>({
  id: metricsServiceRef.id,
  scope: 'plugin',
  defaultFactory: async service =>
    createServiceFactory({
      service,
      deps: {},
      factory: () => noopMetricsService(),
    }),
});

const noopInstrument = {
  add() {},
  record() {},
  addCallback() {},
  removeCallback() {},
};

function noopMetricsService(): MetricsService {
  return {
    createCounter: () => noopInstrument,
    createUpDownCounter: () => noopInstrument,
    createHistogram: () => noopInstrument,
    createGauge: () => noopInstrument,
    createObservableCounter: () => noopInstrument,
    createObservableUpDownCounter: () => noopInstrument,
    createObservableGauge: () => noopInstrument,
  };
}

/** Low-cardinality results of a definition file read. */
export type DefinitionReadResult =
  | 'ok'
  | 'rate_limited'
  | 'too_large'
  | 'not_found'
  | 'error';

type ReadAttributes = MetricAttributes & { result: DefinitionReadResult };

/**
 * Counts definition file reads. Instrument and recording failures are
 * swallowed so they never change the route.
 *
 * @internal
 */
export class DefinitionReadMetrics {
  private readonly reads?: MetricsServiceCounter<ReadAttributes>;

  static from(metrics?: MetricsService): DefinitionReadMetrics {
    return new DefinitionReadMetrics(metrics);
  }

  constructor(metrics?: MetricsService) {
    if (!metrics) return;
    try {
      this.reads = metrics.createCounter<ReadAttributes>(
        'temporal.definition.reads',
        {
          description: 'Reads of a TemporalWorkflow definition file',
        },
      );
    } catch {
      this.reads = undefined;
    }
  }

  record(result: DefinitionReadResult): void {
    try {
      this.reads?.add(1, { result });
    } catch {
      // Metrics must never affect the main flow.
    }
  }
}
