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

/**
 * Legacy frontend entry point of
 * `@kwkevinchan/backstage-plugin-temporal-module-approvals`: exports the
 * standalone `/temporal-approvals` page, the `TemporalPendingApprovalsCard`,
 * and the route ref. For the New Frontend System, import the default module
 * from `./alpha`.
 *
 * @packageDocumentation
 */

export {
  temporalApprovalsRouteRef,
  temporalMyRequestsRouteRef,
} from './routes';
export { TemporalApprovalsPage } from './components/TemporalApprovalsPage';
export { TemporalMyRequestsPage } from './components/TemporalMyRequestsPage';
export { TemporalPendingApprovalsCard } from './components/TemporalPendingApprovalsCard';
export { temporalApprovalStepExtension } from './components/approvalStepExtension';
