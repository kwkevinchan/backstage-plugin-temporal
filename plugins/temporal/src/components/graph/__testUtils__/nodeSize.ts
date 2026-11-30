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

import type { WorkflowGraphNode } from '@kwkevinchan/backstage-plugin-temporal-common';
import { readNodeLlmExtension } from '@kwkevinchan/backstage-plugin-temporal-common/alpha';
import { NODE_HEIGHT, NODE_WIDTH, NodeSize } from '../layout';

export const LLM_NODE_WIDTH = 240;
export const LLM_NODE_HEIGHT = 86;
const TOOL_NODE_WIDTH = 180;
const TOOL_NODE_HEIGHT = 52;

/** Test helper mirroring `@kwkevinchan/backstage-plugin-temporal-module-llm` box sizes. */
export function stepSize(node: WorkflowGraphNode): NodeSize {
  const llm = readNodeLlmExtension(node);
  if (llm?.call) return { width: LLM_NODE_WIDTH, height: LLM_NODE_HEIGHT };
  if (llm?.tool) return { width: TOOL_NODE_WIDTH, height: TOOL_NODE_HEIGHT };
  return { width: NODE_WIDTH, height: NODE_HEIGHT };
}
