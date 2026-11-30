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
  coreServices,
  createServiceFactory,
} from '@backstage/backend-plugin-api';
import { temporalServiceRef } from '@kwkevinchan/backstage-plugin-temporal-node';
import { temporalHistoryStepsServiceRef } from '@kwkevinchan/backstage-plugin-temporal-node/alpha';
import { optionalMetricsServiceRef, TemporalMetrics } from './lib/metrics';
import { TemporalReadRepository } from './repositories/TemporalReadRepository';
import { decodePayloads } from './services/convert';
import { EntityWorkflowSources } from './services/EntityWorkflowSources';
import { readSteps } from './services/graphSteps';
import {
  MAX_STEP_EVENTS,
  WorkflowHistoryReader,
} from './services/WorkflowHistoryReader';

/**
 * Default factory of `temporalHistoryStepsServiceRef`. Installed with the
 * Temporal backend plugin so backend modules can inspect parsed workflow
 * steps and raw payloads using the plugin's history limits and decoder.
 *
 * @alpha
 */
export const temporalHistoryStepsServiceFactory = createServiceFactory({
  service: temporalHistoryStepsServiceRef,
  deps: {
    logger: coreServices.logger,
    temporal: temporalServiceRef,
    metrics: optionalMetricsServiceRef,
  },
  factory({ logger, temporal, metrics: metricsService }) {
    const metrics = TemporalMetrics.from(metricsService);
    const sources = new EntityWorkflowSources(temporal, logger);
    const temporalReads = new TemporalReadRepository(temporal, logger, metrics);
    const historyReader = new WorkflowHistoryReader(
      sources,
      temporalReads,
      logger,
    );
    return {
      async readWorkflowSteps(workflow) {
        const ref = {
          namespace: workflow.namespace,
          workflowId: workflow.workflowId,
          runId: workflow.runId,
        };
        const { events, truncated } = await historyReader.readEvents(
          ref,
          MAX_STEP_EVENTS,
        );
        const parsed = readSteps(
          events,
          {
            namespace: workflow.namespace,
            workflowId: workflow.workflowId,
            pendingActivities: workflow.pendingActivities,
          },
          { details: true },
        );
        return {
          steps: parsed.stepEntries,
          nodes: parsed.nodes,
          events,
          truncated,
          maxEvents: MAX_STEP_EVENTS,
          decodePayloads,
        };
      },
    };
  },
});
