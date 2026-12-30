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

import type { Entity } from '@backstage/catalog-model';
import type { JsonObject, JsonValue } from '@backstage/types';
import {
  isValidNamespaceName,
  isValidTaskQueueName,
  isValidWorkflowTypeName,
  parseTemporalAnnotations,
  TemporalAnnotations,
} from './annotations';
import { isJsonObject } from './json';
import { exampleArgs, TemporalWorkflowMessagesSpec } from './messages';

/**
 * API version of the `TemporalWorkflow` kind.
 *
 * @public
 */
export const TEMPORAL_WORKFLOW_API_VERSION = 'temporal.io/v1alpha1';

/**
 * Kind of catalog entities that describe one Temporal workflow type.
 *
 * @public
 */
export const TEMPORAL_WORKFLOW_KIND = 'TemporalWorkflow';

/**
 * Default Temporal Visibility Search Attribute used to find workflow runs
 * waiting for human approval.
 *
 * @public
 */
export const DEFAULT_APPROVAL_SEARCH_ATTRIBUTE = 'ApprovalPending';

/**
 * One approval decision action (Approve or Reject) sent from the approvals UI
 * to a waiting Temporal workflow.
 *
 * @public
 */
export type TemporalWorkflowApprovalAction = {
  /** Message kind used to deliver the decision. */
  kind: 'signal' | 'update';
  /** Signal or update handler name on the workflow. */
  name: string;
  /**
   * Optional button label shown in the approvals UI (for example `Send Reply`
   * for single-action human-input flows). Defaults to `Approve` / `Reject`
   * in dual-action mode or `Submit` in single-action mode.
   */
  label?: string;
  /**
   * Optional fixed properties merged into the submitted payload object, useful
   * when both approve and reject target a single decision handler (for example
   * `{ approved: true }` and `{ approved: false }`).
   */
  args?: JsonObject;
};

/**
 * Optional approval configuration on a `TemporalWorkflow` entity, used by the
 * approvals UI module to list pending approvals, load a lazy summary, and send
 * approve/reject decisions or single-action human responses.
 *
 * @public
 */
export type TemporalWorkflowApprovalSpec = {
  /**
   * `Bool` Temporal Search Attribute flagging runs awaiting approval.
   * Defaults to {@link DEFAULT_APPROVAL_SEARCH_ATTRIBUTE}
   * (`ApprovalPending`).
   */
  searchAttribute?: string;
  /**
   * Optional read-only Temporal query name called lazily when opening the
   * approval drawer. Falls back to the workflow's start input when omitted.
   */
  summaryQuery?: string;
  /**
   * Expected approver entity references (`group:...` or `user:...`), used to
   * filter and display runs in the "Awaiting my approval" tab when a run does
   * not set a per-run `approvers` search attribute. `spec.owner` is never used
   * as approvers; authorization is enforced by your Backstage Permission Policy.
   */
  approvers?: string[];
  /**
   * When `false`, suppresses automatic approval notifications for this workflow
   * even when `temporal.approval.notifications.enabled` is `true`.
   */
  notifyApprovers?: boolean;
  /**
   * When `false`, the backend refuses the `approve` Signal or Update from the
   * user who started the run. Defaults to `true`. It needs
   * `temporal.searchAttributes.initiator`, which records who started the run.
   */
  allowSelfApproval?: boolean;
  /** Decision action sent when the approver clicks Approve (or the sole action in single-action mode). */
  approve: TemporalWorkflowApprovalAction;
  /**
   * Optional decision action sent when the approver clicks Reject. Omit for
   * single-action reply flows (for example `ask_human`).
   */
  reject?: TemporalWorkflowApprovalAction;
};

/**
 * One operation declared in a `TemporalWorkflow` entity's versioned contract.
 *
 * @public
 */
export type TemporalWorkflowContractOperation = {
  /** Stable operation name (for example `execute`, `run`, or `revise`). */
  name: string;
  /** Optional human-readable description of the operation. */
  description?: string;
  /** JSON Schema validating the operation input payload. */
  inputSchema: JsonObject;
  /** JSON Schema validating the operation output payload. */
  outputSchema: JsonObject;
};

/**
 * Versioned JSON Schema contract declared on a `TemporalWorkflow` entity,
 * describing the operations, input schemas, and output schemas that external
 * callers and orchestrators validate against at runtime.
 *
 * @public
 */
export type TemporalWorkflowContractSpec = {
  /** Contract schema version (for example `1.0.0` or `v1`). */
  version: string;
  /** Operations supported by the workflow, each with input and output JSON Schemas. */
  operations: TemporalWorkflowContractOperation[];
};

/**
 * A `TemporalWorkflow` entity: one workflow type, run by a task queue and
 * owned by a group or user.
 *
 * @public
 */
export interface TemporalWorkflowEntityV1alpha1 extends Entity {
  apiVersion: typeof TEMPORAL_WORKFLOW_API_VERSION;
  kind: typeof TEMPORAL_WORKFLOW_KIND;
  spec: {
    /** Entity reference to the owner, for example `group:default/team-a`. */
    owner: string;
    /** Temporal workflow type name. */
    workflowType: string;
    /** Task queue the workflow runs on. */
    taskQueue?: string;
    /** Temporal namespace; defaults to `temporal.connection.defaultNamespace`. */
    namespace?: string;
    /** Entity reference to the system the workflow belongs to. */
    system?: string;
    /** Lifecycle, like on components: `experimental`, `production`. */
    lifecycle?: string;
    /** Entity references of what the workflow needs, like resources. */
    dependsOn?: string[];
    /**
     * Example arguments, filled in the "Start workflow" dialog: an array of
     * workflow arguments, or one value for a workflow with one argument.
     */
    exampleInput?: JsonValue;
    /**
     * The signals, updates and queries of the workflow: their arguments, for
     * the forms of the operation dialogs.
     */
    messages?: TemporalWorkflowMessagesSpec;
    /**
     * Optional human-approval configuration for workflows that wait on an
     * approve/reject signal or update.
     */
    approval?: TemporalWorkflowApprovalSpec;
    /**
     * Optional versioned JSON Schema contract declaring the workflow's
     * operations, input schemas, and output schemas.
     */
    contract?: TemporalWorkflowContractSpec;
    /**
     * The file of the workflow, for the Definition tab: a workflow DSL file
     * (`serverless-workflow`) drawn as a graph.
     */
    definition?: {
      /** Format of the file: `serverless-workflow`. */
      format: string;
      /** Path relative to the entity's file, or an absolute URL. */
      target: string;
    };
  };
}

/**
 * True for entities of the `TemporalWorkflow` kind (any case).
 *
 * @public
 */
export function isTemporalWorkflowEntity(
  entity: Entity,
): entity is TemporalWorkflowEntityV1alpha1 {
  return (
    entity.kind.toLocaleLowerCase('en-US') ===
    TEMPORAL_WORKFLOW_KIND.toLocaleLowerCase('en-US')
  );
}

/**
 * True for an entity reference that points at a `TemporalWorkflow` entity.
 *
 * @public
 */
export function isTemporalWorkflowEntityRef(entityRef: string): boolean {
  return entityRef
    .toLocaleLowerCase('en-US')
    .startsWith(`${TEMPORAL_WORKFLOW_KIND.toLocaleLowerCase('en-US')}:`);
}

/**
 * Thrown by {@link parseTemporalWorkflowSpec} for a spec that is not valid.
 *
 * @public
 */
export class InvalidTemporalWorkflowSpecError extends Error {
  readonly field: string;

  constructor(field: string, message: string) {
    super(message);
    this.name = 'InvalidTemporalWorkflowSpecError';
    this.field = field;
  }
}

function optionalSpecString(
  spec: Record<string, unknown>,
  field: string,
): string | undefined {
  const value = spec[field];
  if (value === undefined) return undefined;
  if (typeof value !== 'string') {
    throw new InvalidTemporalWorkflowSpecError(
      field,
      `spec.${field} must be a string`,
    );
  }
  return value.trim() || undefined;
}

/**
 * Reads the workflow filter of a `TemporalWorkflow` entity from its spec, with
 * the same name rules as the annotations.
 *
 * @throws {@link InvalidTemporalWorkflowSpecError} for a missing workflow type
 * or a name with characters that are not allowed.
 * @public
 */
export function parseTemporalWorkflowSpec(entity: Entity): TemporalAnnotations {
  const spec = (entity.spec ?? {}) as Record<string, unknown>;
  const workflowType = optionalSpecString(spec, 'workflowType');
  const taskQueue = optionalSpecString(spec, 'taskQueue');
  const namespace = optionalSpecString(spec, 'namespace');
  if (!workflowType) {
    throw new InvalidTemporalWorkflowSpecError(
      'workflowType',
      'spec.workflowType is required',
    );
  }
  if (!isValidWorkflowTypeName(workflowType)) {
    throw new InvalidTemporalWorkflowSpecError(
      'workflowType',
      'Invalid value in spec.workflowType',
    );
  }
  if (taskQueue && !isValidTaskQueueName(taskQueue)) {
    throw new InvalidTemporalWorkflowSpecError(
      'taskQueue',
      'Invalid value in spec.taskQueue',
    );
  }
  if (namespace && !isValidNamespaceName(namespace)) {
    throw new InvalidTemporalWorkflowSpecError(
      'namespace',
      'Invalid value in spec.namespace',
    );
  }
  return { namespace, taskQueue, workflowTypes: [workflowType] };
}

/**
 * The example arguments of a `TemporalWorkflow` entity (`spec.exampleInput`)
 * as an argument list: an array as it is, any other value as the only
 * argument. Undefined when the entity has none.
 *
 * @public
 */
export function getTemporalWorkflowExampleArgs(
  entity: Entity,
): JsonValue[] | undefined {
  if (!isTemporalWorkflowEntity(entity)) return undefined;
  const value = (entity.spec as { exampleInput?: JsonValue } | undefined)
    ?.exampleInput;
  return value === undefined ? undefined : exampleArgs(value);
}

/**
 * The workflows of an entity: the spec of a `TemporalWorkflow` entity, the
 * annotations of any other entity. The one rule for which workflows belong
 * to an entity, used by the backend, its modules and the frontend.
 *
 * @throws {@link InvalidTemporalWorkflowSpecError} or
 * {@link InvalidTemporalAnnotationError} for a value that is not allowed.
 * @public
 */
export function getTemporalWorkflowSource(entity: Entity): TemporalAnnotations {
  return isTemporalWorkflowEntity(entity)
    ? parseTemporalWorkflowSpec(entity)
    : parseTemporalAnnotations(entity);
}

function parseApprovalAction(
  raw: unknown,
): TemporalWorkflowApprovalAction | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  if (obj.kind !== 'signal' && obj.kind !== 'update') return undefined;
  if (typeof obj.name !== 'string' || !obj.name.trim()) return undefined;
  const action: TemporalWorkflowApprovalAction = {
    kind: obj.kind,
    name: obj.name.trim(),
  };
  if (typeof obj.label === 'string' && obj.label.trim()) {
    action.label = obj.label.trim();
  }
  if (
    obj.args !== undefined &&
    typeof obj.args === 'object' &&
    obj.args !== null &&
    !Array.isArray(obj.args)
  ) {
    action.args = obj.args as JsonObject;
  }
  return action;
}

/**
 * Reads the normalized `spec.approval` configuration from a
 * `TemporalWorkflow` entity, defaulting `searchAttribute` to
 * {@link DEFAULT_APPROVAL_SEARCH_ATTRIBUTE}. Returns `undefined` when the
 * entity is not a `TemporalWorkflow` or has no valid `spec.approval`.
 *
 * @public
 */
export function getTemporalWorkflowApproval(
  entity: Entity,
): TemporalWorkflowApprovalSpec | undefined {
  if (!isTemporalWorkflowEntity(entity)) return undefined;
  const raw = (entity.spec as { approval?: unknown } | undefined)?.approval;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const approve = parseApprovalAction(obj.approve);
  if (!approve) return undefined;
  let reject: TemporalWorkflowApprovalAction | undefined;
  if (obj.reject !== undefined) {
    reject = parseApprovalAction(obj.reject);
    if (!reject) return undefined;
  }
  const searchAttribute =
    typeof obj.searchAttribute === 'string' && obj.searchAttribute.trim()
      ? obj.searchAttribute.trim()
      : DEFAULT_APPROVAL_SEARCH_ATTRIBUTE;
  const summaryQuery =
    typeof obj.summaryQuery === 'string' && obj.summaryQuery.trim()
      ? obj.summaryQuery.trim()
      : undefined;
  const approvers = Array.isArray(obj.approvers)
    ? [
        ...new Set(
          obj.approvers
            .filter((v): v is string => typeof v === 'string')
            .map(v => v.trim())
            .filter(Boolean),
        ),
      ]
    : undefined;
  const notifyApprovers =
    typeof obj.notifyApprovers === 'boolean' ? obj.notifyApprovers : undefined;
  const allowSelfApproval =
    typeof obj.allowSelfApproval === 'boolean'
      ? obj.allowSelfApproval
      : undefined;
  return {
    searchAttribute,
    ...(summaryQuery ? { summaryQuery } : {}),
    ...(approvers && approvers.length > 0 ? { approvers } : {}),
    ...(notifyApprovers !== undefined ? { notifyApprovers } : {}),
    ...(allowSelfApproval !== undefined ? { allowSelfApproval } : {}),
    approve,
    ...(reject ? { reject } : {}),
  };
}

/**
 * Reads the normalized `spec.contract` from a `TemporalWorkflow` entity.
 * Returns `undefined` when the entity is not a `TemporalWorkflow` or has no
 * valid `spec.contract`.
 *
 * @public
 */
export function getTemporalWorkflowContract(
  entity: Entity,
): TemporalWorkflowContractSpec | undefined {
  if (!isTemporalWorkflowEntity(entity)) return undefined;
  const raw = (entity.spec as { contract?: unknown } | undefined)?.contract;
  if (!isJsonObject(raw)) return undefined;
  const version = typeof raw.version === 'string' ? raw.version.trim() : '';
  if (
    !version ||
    !Array.isArray(raw.operations) ||
    raw.operations.length === 0
  ) {
    return undefined;
  }
  const operations: TemporalWorkflowContractOperation[] = [];
  const seenNames = new Set<string>();
  for (const item of raw.operations) {
    if (!isJsonObject(item)) return undefined;
    const name = typeof item.name === 'string' ? item.name.trim() : '';
    if (
      !name ||
      seenNames.has(name) ||
      !isJsonObject(item.inputSchema) ||
      !isJsonObject(item.outputSchema)
    ) {
      return undefined;
    }
    seenNames.add(name);
    const description =
      typeof item.description === 'string' && item.description.trim()
        ? item.description.trim()
        : undefined;
    operations.push({
      name,
      ...(description ? { description } : {}),
      inputSchema: item.inputSchema,
      outputSchema: item.outputSchema,
    });
  }
  return { version, operations };
}
