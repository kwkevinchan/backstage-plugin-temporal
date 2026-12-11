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
 * Web library `@kwkevinchan/backstage-plugin-temporal-react` for frontend
 * plugins and app modules: `temporalApiRef`, `TemporalApi`, and the prop and
 * definition types for workflow actions, workflow list actions, schedule
 * actions, and workflow sections.
 *
 * @packageDocumentation
 */

export {
  temporalApiRef,
  temporalCodecApiRef,
  type TemporalApi,
  type TemporalCodecApi,
} from './api';
export type {
  TemporalWorkflowExtensionProps,
  TemporalWorkflowActionDef,
  TemporalWorkflowListActionProps,
  TemporalWorkflowListActionDef,
  TemporalScheduleActionProps,
  TemporalScheduleActionDef,
  TemporalWorkflowSectionDef,
  TemporalStepExtraEdge,
  TemporalStepNodeProps,
  TemporalStepDrawerProps,
  TemporalEventGroupColumn,
  TemporalStepContext,
  TemporalStepExtensionDef,
  TemporalStepStatusOverride,
  TemporalStepTone,
} from './extensions';
