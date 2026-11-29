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
 * Actions of the unofficial Backstage Temporal plugin for the actions
 * registry: list and read workflows, start them, send signals and updates.
 * AI assistants and MCP clients call them as the signed-in user. A principal
 * that is not a signed-in user can list and read workflows; it can change
 * them only with `temporal.actions.allowServiceWrites`, and the Temporal
 * backend does not apply permission policies to a service principal.
 *
 * @packageDocumentation
 */

export { temporalActionsModule as default } from './module';
