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
  createBackendModule,
} from '@backstage/backend-plugin-api';
import {
  temporalAccessServiceRef,
  temporalGraphExtensionPoint,
  temporalHistoryStepsServiceRef,
} from '@kwkevinchan/backstage-plugin-temporal-node/alpha';
import { createRouter } from './router';
import { createLlmGraphEnricher } from './service/llmGraphEnricher';
import { LlmWorkflowQueries } from './service/LlmWorkflowQueries';

/**
 * Module of the Temporal backend plugin for workflows that call LLMs
 * (OpenAI Agents SDK and Vercel AI SDK Temporal integrations): enriches
 * workflow graphs and event groups with model-call and tool-call metadata,
 * and serves full model-call records under
 * `/api/temporal/namespaces/:namespace/workflows/:workflowId/runs/:runId/llm-calls/:eventId`.
 *
 * @public
 */
export const temporalModuleLlm = createBackendModule({
  pluginId: 'temporal',
  moduleId: 'llm',
  register(env) {
    env.registerInit({
      deps: {
        httpAuth: coreServices.httpAuth,
        httpRouter: coreServices.httpRouter,
        logger: coreServices.logger,
        access: temporalAccessServiceRef,
        historySteps: temporalHistoryStepsServiceRef,
        graph: temporalGraphExtensionPoint,
      },
      async init({
        httpAuth,
        httpRouter,
        logger,
        access,
        historySteps,
        graph,
      }) {
        graph.addGraphEnricher(createLlmGraphEnricher());
        httpRouter.use(
          createRouter({
            httpAuth,
            logger,
            access,
            llmQueries: new LlmWorkflowQueries(historySteps),
          }),
        );
      },
    });
  },
});
