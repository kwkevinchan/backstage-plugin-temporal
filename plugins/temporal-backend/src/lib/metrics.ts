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
  type MetricsServiceHistogram,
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

/** Reasons a task is rejected by `KeyedConcurrencyLimit`. */
export type LimiterRejectReason = 'queue_deadline' | 'rate_limit';

type CallAttributes = MetricAttributes & {
  operation: string;
  namespace?: string;
  'error.type': string;
};

type LimiterAttributes = MetricAttributes & { reason: LimiterRejectReason };

/**
 * Custom Temporal metrics of this plugin. Instrument and recording failures
 * are swallowed so they never change the call or the route.
 *
 * @internal
 */
export class TemporalMetrics {
  private readonly duration?: MetricsServiceHistogram<CallAttributes>;
  private readonly rejected?: MetricsServiceCounter<LimiterAttributes>;

  static from(metrics?: MetricsService): TemporalMetrics {
    return new TemporalMetrics(metrics);
  }

  constructor(metrics?: MetricsService) {
    this.duration = safeCreate(metrics, service =>
      service.createHistogram<CallAttributes>('temporal.call.duration', {
        description: 'Duration of Temporal RPCs made by the plugin',
        unit: 's',
      }),
    );
    this.rejected = safeCreate(metrics, service =>
      service.createCounter<LimiterAttributes>('temporal.limiter.rejected', {
        description:
          'Tasks rejected by the plugin concurrency or overview limiter',
      }),
    );
  }

  recordCall(options: {
    operation: string;
    namespace?: string;
    durationSeconds: number;
    errorType?: string;
  }): void {
    const attributes: CallAttributes = {
      operation: options.operation,
      'error.type': options.errorType ?? 'none',
    };
    if (options.namespace !== undefined) {
      attributes.namespace = options.namespace;
    }
    safeRun(() => this.duration?.record(options.durationSeconds, attributes));
  }

  recordLimiterRejected(reason: LimiterRejectReason): void {
    safeRun(() => this.rejected?.add(1, { reason }));
  }
}

function safeCreate<T>(
  metrics: MetricsService | undefined,
  create: (metrics: MetricsService) => T,
): T | undefined {
  if (!metrics) return undefined;
  try {
    return create(metrics);
  } catch {
    return undefined;
  }
}

function safeRun(run: () => void): void {
  try {
    run();
  } catch {
    // Metrics must never affect the main flow.
  }
}
