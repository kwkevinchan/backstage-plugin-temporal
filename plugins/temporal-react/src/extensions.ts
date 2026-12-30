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

import type { ComponentType } from 'react';
import type { Entity } from '@backstage/catalog-model';
import type {
  TemporalSchedule,
  WorkflowDetail,
  WorkflowGraphNode,
  WorkflowRef,
  WorkflowRunRef,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import type { WorkflowEventGroup } from '@kwkevinchan/backstage-plugin-temporal-common/alpha';

/**
 * Props of components shown on the workflow details page.
 *
 * @public
 */
export interface TemporalWorkflowExtensionProps {
  workflow: WorkflowDetail;
  /** The entity the workflow is shown for, if any. */
  entity?: Entity;
  /** Reloads the workflow details. */
  reload(): void;
  /**
   * Link of the details page of another workflow on the same page (entity
   * tab or Temporal page), for example a run that was just started.
   */
  workflowHref(ref: WorkflowRef): string;
}

/**
 * A button or other control in the action bar of the workflow details page.
 * Used directly by the legacy frontend system (`workflowActions` prop of
 * `EntityTemporalContent`); the new frontend system uses
 * `TemporalWorkflowActionBlueprint`.
 *
 * @public
 */
export interface TemporalWorkflowActionDef {
  id: string;
  /** The control to show. */
  component: ComponentType<TemporalWorkflowExtensionProps>;
  /** Show the action only when this returns true. */
  filter?: (workflow: WorkflowDetail) => boolean;
}

/**
 * Props of components shown above a workflow list: the list of an entity
 * (with `entity`) or the Temporal page (without).
 *
 * @public
 */
export interface TemporalWorkflowListActionProps {
  /** The entity whose workflows are listed; absent on the Temporal page. */
  entity?: Entity;
  /** Link of the details page of a workflow, relative to the list. */
  workflowHref(ref: WorkflowRef): string;
}

/**
 * A button or other control above a workflow list, such as "Start
 * workflow". Used directly by the legacy frontend system
 * (`workflowListActions` prop of `EntityTemporalContent` and
 * `TemporalPage`); the new frontend system uses
 * `TemporalWorkflowListActionBlueprint`.
 *
 * @public
 */
export interface TemporalWorkflowListActionDef {
  id: string;
  component: ComponentType<TemporalWorkflowListActionProps>;
  /**
   * Show the action only when this returns true. `entity` is absent on the
   * Temporal page.
   */
  filter?: (context: { entity?: Entity }) => boolean;
}

/**
 * Props of components shown on a row of a schedule list.
 *
 * @public
 */
export interface TemporalScheduleActionProps {
  schedule: TemporalSchedule;
  /** The entity whose schedules are listed; absent on the Temporal page. */
  entity?: Entity;
  /** Reads the schedules again, after a change. */
  reload(): void;
}

/**
 * A button or other control on each schedule, such as "Pause". Used
 * directly by the legacy frontend system (`scheduleActions` prop of
 * `EntityTemporalContent` and `TemporalPage`); the new frontend system uses
 * `TemporalScheduleActionBlueprint`.
 *
 * @public
 */
export interface TemporalScheduleActionDef {
  id: string;
  component: ComponentType<TemporalScheduleActionProps>;
  /** Show the action only when this returns true. */
  filter?: (schedule: TemporalSchedule) => boolean;
}

/**
 * A tab on the workflow details page, after Steps, Timeline, Event Groups
 * (when the run has groups), Events and Details.
 * Used directly by the legacy frontend system (`workflowSections` prop of
 * `EntityTemporalContent`); the new frontend system uses
 * `TemporalWorkflowSectionBlueprint`.
 *
 * @public
 */
export interface TemporalWorkflowSectionDef {
  id: string;
  /** Tab label. */
  title: string;
  component: ComponentType<TemporalWorkflowExtensionProps>;
  /** Show the section only when this returns true. */
  filter?: (workflow: WorkflowDetail) => boolean;
}

/**
 * An extra edge derived from enriched graph steps (for example linking a
 * model call step to its tool call steps).
 *
 * @public
 */
export interface TemporalStepExtraEdge {
  id: string;
  source: string;
  target: string;
  className?: string;
}

/**
 * Props passed to a custom step node renderer in the workflow graph.
 *
 * @public
 */
export interface TemporalStepNodeProps {
  step: WorkflowGraphNode;
  selected: boolean;
  active: boolean;
  badge?: string;
  now: number;
  onSelect(id: string): void;
}

/**
 * Props passed to a custom step drawer section renderer.
 *
 * @public
 */
export interface TemporalStepDrawerProps {
  step: WorkflowGraphNode;
  nodes: WorkflowGraphNode[];
  workflowRef: WorkflowRunRef;
  entityRef?: string;
  onSelectStep(id: string): void;
}

/**
 * An extra column rendered in the Event Groups table when any group has
 * values for it.
 *
 * @public
 */
export interface TemporalEventGroupColumn {
  id: string;
  title: string;
  hasValue(groups: WorkflowEventGroup[]): boolean;
  cellText(group: WorkflowEventGroup): string;
  cellTitle?(group: WorkflowEventGroup): string | undefined;
}

/**
 * Semantic color tone for a step's status display.
 *
 * @public
 */
export type TemporalStepTone =
  | 'success'
  | 'danger'
  | 'warning'
  | 'info'
  | 'neutral';

/**
 * Context about the workflow execution currently being displayed, passed to
 * optional step extension hooks.
 *
 * @public
 */
export interface TemporalStepContext {
  workflow?: Pick<
    WorkflowDetail,
    | 'namespace'
    | 'workflowType'
    | 'taskQueue'
    | 'workflowId'
    | 'runId'
    | 'entityRef'
    | 'workflowEntityRef'
    | 'workflowTypeEntityRef'
  >;
  entityRef?: string;
}

/**
 * Semantic status override returned by a step extension for a matched step.
 *
 * @public
 */
export interface TemporalStepStatusOverride {
  /** Overrides the semantic color tone (`tp-tone-<tone>`). */
  tone?: TemporalStepTone;
  /** Overrides the human-readable status label (for example `Rejected`). */
  label?: string;
}

/**
 * Extension contributed by a frontend module (such as
 * `@kwkevinchan/backstage-plugin-temporal-module-llm`) to customize how
 * enriched workflow steps and event groups render across the graph, drawer,
 * timeline and Event Groups tab.
 *
 * @public
 */
export interface TemporalStepExtensionDef {
  id: string;
  /** True when this extension owns custom rendering for `step`. */
  matches(step: WorkflowGraphNode): boolean;
  /**
   * Optional React hook mounted once per workflow detail view to load
   * workflow-scoped metadata (such as catalog entity configuration) whose
   * return value is passed to {@link TemporalStepExtensionDef.stepStatus} as
   * `context.data`.
   */
  useWorkflowData?(context: TemporalStepContext): unknown;
  /**
   * Optional semantic status override (`tone` and/or `label`) applied to the
   * step in the graph node, step drawer, and timeline without replacing the
   * entire node renderer.
   */
  stepStatus?(
    step: WorkflowGraphNode,
    context?: TemporalStepContext & { data?: unknown },
  ): TemporalStepStatusOverride | undefined;
  /** Optional custom node box size for graph layout. */
  nodeSize?(
    step: WorkflowGraphNode,
  ): { width: number; height: number } | undefined;
  /** Optional extra edges derived from visible steps. */
  extraEdges?(nodes: WorkflowGraphNode[]): TemporalStepExtraEdge[];
  /** Custom node button rendered between the target and source handles. */
  renderNode?: ComponentType<TemporalStepNodeProps>;
  /** Custom step kind label in the step drawer header. */
  kindLabel?(step: WorkflowGraphNode): string | undefined;
  /** Custom step display title in the step drawer header. */
  stepTitle?(step: WorkflowGraphNode): string | undefined;
  /** True to hide the default Input/Result payload sections in the drawer. */
  hidesDefaultPayloads?(step: WorkflowGraphNode): boolean;
  /** Extra `data-*` attributes applied to the step drawer element. */
  drawerDataAttributes?(
    step: WorkflowGraphNode,
  ): Record<string, string | boolean | undefined>;
  /** Custom section rendered inside the step drawer. */
  renderDrawerSection?: ComponentType<TemporalStepDrawerProps>;
  /** Extra `data-*` attributes applied to the timeline bar element. */
  timelineBarAttributes?(
    step: WorkflowGraphNode,
  ): Record<string, string | boolean | undefined>;
  /** Optional icon rendered before the step name in the timeline label. */
  renderTimelineIcon?: ComponentType<{ step: WorkflowGraphNode }>;
  /**
   * Optional extra columns in the Event Groups table.
   *
   * @alpha
   */
  eventGroupColumns?: TemporalEventGroupColumn[];
  /**
   * Optional extra summary text for an event group header.
   *
   * @alpha
   */
  eventGroupSummary?(group: WorkflowEventGroup): string | undefined;
}

/**
 * Workflow actions, list actions, schedule actions, sections and step
 * extensions contributed by other plugins in the new frontend system. The
 * entity tab and the Temporal page both read it, so blueprint extensions
 * show on every page.
 *
 * @alpha
 */
export interface TemporalWorkflowExtensionsApi {
  getActions(): TemporalWorkflowActionDef[];
  getSections(): TemporalWorkflowSectionDef[];
  getListActions(): TemporalWorkflowListActionDef[];
  getScheduleActions(): TemporalScheduleActionDef[];
  getStepExtensions?(): TemporalStepExtensionDef[];
}
