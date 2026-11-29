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

// Copy of plugins/temporal-backend/src/common/workflowIdReusePolicy.ts, written by scripts/sync-common.mjs.
// Edit the backend file and run `yarn sync:common`.

/*
 * The workflow ID reuse policies of a start: the routes check a request
 * against the names, and the gateway sends the values. Not exported from the
 * package: the frontend has a copy of this folder.
 */

import type { WorkflowIdReusePolicy } from './controls';

/** The workflow ID reuse policies a start takes, with their protobuf values. */
export const WORKFLOW_ID_REUSE_POLICY: Record<WorkflowIdReusePolicy, number> = {
  ALLOW_DUPLICATE: 1,
  ALLOW_DUPLICATE_FAILED_ONLY: 2,
  REJECT_DUPLICATE: 3,
};
