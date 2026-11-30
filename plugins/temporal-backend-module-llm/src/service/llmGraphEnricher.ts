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

import type { JsonObject } from '@backstage/types';
import {
  addLlmUsage,
  LLM_EXTENSION_KEY,
  readNodeLlmExtension,
  type WorkflowEventGroupLlmExtension,
  type WorkflowLlmUsage,
} from '@kwkevinchan/backstage-plugin-temporal-common/alpha';
import type { TemporalGraphEnricher } from '@kwkevinchan/backstage-plugin-temporal-node/alpha';
import { readLlmSteps } from './llm/llm';

/**
 * Graph enricher that attaches LLM model-call and tool-call summaries under
 * `node.extensions.llm` and aggregates token usage and call counts under
 * `group.extensions.llm`.
 *
 * @alpha
 */
export function createLlmGraphEnricher(): TemporalGraphEnricher {
  return {
    id: LLM_EXTENSION_KEY,
    enrichSteps({ steps, decodePayloads }) {
      readLlmSteps(steps, decodePayloads);
    },
    enrichEventGroups({ nodes, eventGroups }) {
      const byId = new Map(nodes.map(n => [n.id, n]));
      for (const group of eventGroups) {
        let usage: WorkflowLlmUsage | undefined;
        let llmCalls = 0;
        for (const nodeId of group.nodeIds) {
          const node = byId.get(nodeId);
          const call = node ? readNodeLlmExtension(node)?.call : undefined;
          if (!call) continue;
          usage = addLlmUsage(usage, call.usage);
          llmCalls += 1;
        }
        if (llmCalls > 0 || usage !== undefined) {
          const ext: WorkflowEventGroupLlmExtension = {};
          if (usage !== undefined) ext.usage = usage;
          if (llmCalls > 0) ext.llmCalls = llmCalls;
          group.extensions = {
            ...group.extensions,
            [LLM_EXTENSION_KEY]: ext as unknown as JsonObject,
          };
        }
      }
    },
  };
}
