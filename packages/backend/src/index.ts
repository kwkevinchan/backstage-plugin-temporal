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

import { createBackend } from '@backstage/backend-defaults';
import {
  E2E_POLICY_ENV,
  noReadPolicyModule,
  resolveE2ePolicy,
} from './e2ePolicy';
import { escalateActionModule } from './escalateAction';

const backend = createBackend();

backend.add(import('@backstage/plugin-app-backend'));

// Sign-in with the guest provider only.
backend.add(import('@backstage/plugin-auth-backend'));
backend.add(import('@backstage/plugin-auth-backend-module-guest-provider'));

backend.add(import('@backstage/plugin-catalog-backend'));
backend.add(import('@backstage/plugin-catalog-backend-module-logs'));

backend.add(import('@backstage/plugin-permission-backend'));
// Development only: every permission is allowed by default. Temporal permissions
// are still registered and checked, so a real policy can restrict them, or
// TEMPORAL_E2E_POLICY=no-read denies workflow read/list for e2e tests.
if (resolveE2ePolicy(process.env[E2E_POLICY_ENV]) === 'no-read') {
  backend.add(noReadPolicyModule);
} else {
  backend.add(
    import('@backstage/plugin-permission-backend-module-allow-all-policy'),
  );
}

// The Temporal plugin, with the operations that change workflows
// (temporal.control.enabled) and the TemporalWorkflow kind of the catalog.
backend.add(import('@kwkevinchan/backstage-plugin-temporal-backend'));
// Actions registry actions: an AI assistant or an MCP client calls them as
// the user.
backend.add(
  import('@kwkevinchan/backstage-plugin-temporal-backend-module-actions'),
);
// Definition files of TemporalWorkflow entities written for Zigflow.
backend.add(
  import('@kwkevinchan/backstage-plugin-temporal-backend-module-zigflow'),
);
// LLM model-call and tool-call inspection for workflow graphs and step panels.
backend.add(
  import('@kwkevinchan/backstage-plugin-temporal-backend-module-llm'),
);
// Example custom workflow action (Escalate on ticket workflows).
backend.add(escalateActionModule);

backend.start();
