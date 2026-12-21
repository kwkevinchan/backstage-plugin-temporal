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
import type { TemporalWorkflowMessagesSpec } from './messages';
import { sha256Hex } from './sha256';
import {
  DEFAULT_APPROVAL_SEARCH_ATTRIBUTE,
  TEMPORAL_WORKFLOW_API_VERSION,
  TEMPORAL_WORKFLOW_KIND,
  TemporalWorkflowApprovalSpec,
  TemporalWorkflowEntityV1alpha1,
} from './workflowEntity';

/**
 * API version of the hybrid `TemporalTemplate` kind.
 *
 * @public
 */
export const TEMPORAL_TEMPLATE_API_VERSION = 'temporal.io/v1alpha1';

/**
 * Kind of catalog entities that author a hybrid Scaffolder + Zigflow
 * (CNCF Serverless Workflow DSL 1.0) template in a single YAML file.
 *
 * @public
 */
export const TEMPORAL_TEMPLATE_KIND = 'TemporalTemplate';

/**
 * Annotation placed on hidden execution templates emitted by
 * {@link transpileTemporalTemplate} in `external-task` mode so permission
 * policies can restrict them to service principals.
 *
 * @public
 * @deprecated Prefer `spec.scaffolderExecution: in-process` with
 * `@kwkevinchan/backstage-plugin-temporal-backend-module-scaffolder-worker`,
 * which executes `scaffolder:` blocks directly without emitting hidden
 * execution templates.
 */
export const TEMPORAL_INTERNAL_EXECUTION_ANNOTATION =
  'temporal.io/internal-execution-template';

/**
 * Annotation recording the parent `TemporalTemplate` entity reference on
 * emitted templates and workflows.
 *
 * @public
 */
export const TEMPORAL_PARENT_TEMPLATE_ANNOTATION =
  'temporal.io/parent-template';

/**
 * Default Temporal activity name invoked by transpiled Zigflow workflows in
 * `external-task` mode to start and poll a hidden Backstage Scaffolder task.
 *
 * @public
 * @deprecated Prefer `spec.scaffolderExecution: in-process`, which invokes
 * {@link TEMPORAL_SCAFFOLDER_BLOCK_ACTIVITY_NAME} in the Backstage scaffolder
 * worker module.
 */
export const TEMPORAL_SCAFFOLDER_ACTIVITY_NAME = 'runScaffolderTemplate';

/**
 * Temporal activity name invoked by transpiled Zigflow workflows when
 * `spec.scaffolderExecution` is `'in-process'`. Executed by the Backstage
 * scaffolder worker module (`@kwkevinchan/backstage-plugin-temporal-backend-module-scaffolder-worker`).
 *
 * @public
 */
export const TEMPORAL_SCAFFOLDER_BLOCK_ACTIVITY_NAME = 'executeScaffolderBlock';

/**
 * Tag added to hidden execution templates emitted from embedded `scaffolder:`
 * blocks in `external-task` mode.
 *
 * @public
 * @deprecated Prefer `spec.scaffolderExecution: in-process`, which does not
 * emit hidden execution templates.
 */
export const TEMPORAL_INTERNAL_EXECUTION_TAG = 'internal-only';

/**
 * Execution mode for embedded `scaffolder:` blocks in a `TemporalTemplate`.
 *
 * - `'external-task'` (default, deprecated): emits hidden `internal-only`
 *   execution templates and invokes `runScaffolderTemplate` on an external
 *   worker.
 * - `'in-process'`: emits no hidden templates and invokes
 *   `executeScaffolderBlock` on the Backstage scaffolder worker module.
 *
 * @public
 */
export type TemporalTemplateScaffolderExecutionMode =
  | 'external-task'
  | 'in-process';

/**
 * An embedded `scaffolder:` block inside a `TemporalTemplate` `spec.do` task.
 *
 * @public
 */
export interface TemporalTemplateScaffolderBlock {
  /** Scaffolder steps to run sequentially in a shared temporary workspace. */
  steps: JsonObject[];
  /** Optional output object returned as the Temporal activity result. */
  output?: JsonObject;
}

/**
 * Optional settings for {@link transpileTemporalTemplate}.
 *
 * @public
 */
export interface TemporalTemplateTranspileOptions {
  /**
   * Fallback Temporal task queue for `in-process` `scaffolder:` activities
   * when `spec.activityTaskQueue` is omitted.
   */
  defaultActivityTaskQueue?: string;
}

/**
 * A `TemporalTemplate` entity combining Backstage Scaffolder `parameters` and
 * `output` with a Zigflow (CNCF Serverless Workflow 1.0) `do` workflow that
 * may embed native `scaffolder:` step blocks using unified `${{ ... }}`
 * expressions.
 *
 * @public
 */
export interface TemporalTemplateEntityV1alpha1 extends Entity {
  apiVersion: typeof TEMPORAL_TEMPLATE_API_VERSION;
  kind: typeof TEMPORAL_TEMPLATE_KIND;
  spec: {
    /** Entity reference to the owner, for example `group:default/platform`. */
    owner: string;
    /** Template type shown in Backstage `/create`, for example `service`. */
    type: string;
    /** Temporal workflow type name; defaults to `metadata.name`. */
    workflowType?: string;
    /** Task queue the Zigflow workflow runs on. */
    taskQueue: string;
    /**
     * Execution mode for embedded `scaffolder:` blocks. Defaults to
     * `'external-task'` for backward compatibility. Set to `'in-process'` to
     * execute blocks directly in the Backstage scaffolder worker module
     * without emitting hidden execution templates.
     */
    scaffolderExecution?: TemporalTemplateScaffolderExecutionMode;
    /**
     * Task queue for scaffolder activity workers, written into `with.taskQueue`
     * on transpiled `scaffolder:` steps. Required when `scaffolderExecution` is
     * `'in-process'` (unless supplied via transpiler options).
     */
    activityTaskQueue?: string;
    /** Temporal namespace; defaults to the backend default namespace. */
    namespace?: string;
    /** Optional system entity reference. */
    system?: string;
    /** Optional lifecycle string for the emitted `TemporalWorkflow`. */
    lifecycle?: string;
    /**
     * Optional path or URL to the transpiled `.zigflow.yaml` file for the
     * emitted `TemporalWorkflow` entity's `spec.definition`.
     */
    definitionTarget?: string;
    /** Optional messages metadata copied to the emitted `TemporalWorkflow`. */
    messages?: TemporalWorkflowMessagesSpec;
    /**
     * Optional explicit approval config for the emitted `TemporalWorkflow`.
     * When omitted, the transpiler derives one if a `listen:` task uses
     * `to.any` or `to.all` with both `approve` and `reject` handlers.
     */
    approval?: TemporalWorkflowApprovalSpec;
    /** Standard Backstage Scaffolder parameters (array of sections or one object). */
    parameters: JsonObject | JsonObject[];
    /**
     * Zigflow (CNCF Serverless Workflow DSL 1.0) `do` task list. Tasks may
     * use `scaffolder: { steps, output }` to embed native Backstage Scaffolder
     * actions and use `${{ parameters.* }}` / `${{ steps.<id>.output.* }}`
     * expressions throughout.
     */
    do: JsonObject[];
    /** Optional Backstage Scaffolder `output` block for the request template. */
    output?: JsonObject;
  };
}

/**
 * Result of transpiling a {@link TemporalTemplateEntityV1alpha1} into
 * Backstage Catalog entities and a pure CNCF Serverless Workflow 1.0
 * (Zigflow) document.
 *
 * @public
 */
export interface TemporalTemplateTranspileResult {
  /** User-facing Scaffolder Template (Template 1) that starts the workflow. */
  requestTemplate: Entity;
  /**
   * Hidden Scaffolder Templates (Template 2+) emitted for each embedded
   * `scaffolder:` block in `spec.do` when `scaffolderExecution` is
   * `'external-task'` (empty in `'in-process'` mode).
   *
   * @deprecated Prefer `spec.scaffolderExecution: in-process`, which executes
   * blocks directly in Backstage and emits no hidden execution templates.
   */
  executionTemplates: Entity[];
  /** `TemporalWorkflow` entity representing the orchestrated workflow. */
  workflowEntity: TemporalWorkflowEntityV1alpha1;
  /**
   * Pure CNCF Serverless Workflow DSL 1.0 document ready to be serialized as
   * `.zigflow.yaml` for Zigflow Workers and the Definition tab.
   */
  zigflowDocument: JsonObject;
}

/**
 * True for entities of the `TemporalTemplate` kind (any case).
 *
 * @public
 */
export function isTemporalTemplateEntity(
  entity: Entity,
): entity is TemporalTemplateEntityV1alpha1 {
  return (
    entity.kind.toLocaleLowerCase('en-US') ===
    TEMPORAL_TEMPLATE_KIND.toLocaleLowerCase('en-US')
  );
}

const MUSTACHE_EXPRESSION = /\$\{\{\s*([\s\S]*?)\s*\}\}/g;
const JQ_SAFE_IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;
const UNSUPPORTED_BRACKET_SYNTAX = /\b(?:steps|parameters)\s*\[/;
const INNER_BRACKET_STEP = /\bsteps\s*\[\s*(['"])([^'"\]]+)\1\s*\]/g;
const IN_PROCESS_PARAM_EXPR =
  /^parameters(?:\.([A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*))?$/;
const IN_PROCESS_STEP_EXPR =
  /^steps\.([A-Za-z0-9_-]+)\.output(?:\.([A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*))?$/;
const MAX_ENTITY_NAME_LENGTH = 63;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function canonicalJsonStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value
      .map(item => (item === undefined ? 'null' : canonicalJsonStringify(item)))
      .join(',')}]`;
  }
  const keys = Object.keys(value as Record<string, unknown>)
    .filter(k => (value as Record<string, unknown>)[k] !== undefined)
    .sort();
  return `{${keys
    .map(
      k =>
        `${JSON.stringify(k)}:${canonicalJsonStringify(
          (value as Record<string, unknown>)[k],
        )}`,
    )
    .join(',')}}`;
}

/**
 * Computes a deterministic SHA-256 hex digest of an embedded `scaffolder:`
 * block (`steps` and optional `output`). The transpiler embeds this hash into
 * `executeScaffolderBlock` activity arguments and the worker verifies it
 * against the catalog entity before running any step.
 *
 * @public
 */
export function computeScaffolderBlockHash(
  block: TemporalTemplateScaffolderBlock,
): string {
  const normalized: Record<string, unknown> = {
    steps: block.steps,
    ...(block.output !== undefined ? { output: block.output } : {}),
  };
  return sha256Hex(canonicalJsonStringify(normalized));
}

function findScaffolderBlockInTasks(
  tasks: JsonObject[],
  blockId: string,
): TemporalTemplateScaffolderBlock | undefined {
  for (const entry of tasks) {
    if (!isRecord(entry)) continue;
    const keys = Object.keys(entry);
    if (keys.length !== 1) continue;
    const stepName = keys[0];
    const taskBody = entry[stepName];
    if (!isRecord(taskBody)) continue;

    if (stepName === blockId && isRecord(taskBody.scaffolder)) {
      const rawSteps = Array.isArray(taskBody.scaffolder.steps)
        ? (taskBody.scaffolder.steps as JsonObject[])
        : [];
      const rawOutput = isRecord(taskBody.scaffolder.output)
        ? (taskBody.scaffolder.output as JsonObject)
        : undefined;
      return {
        steps: rawSteps,
        ...(rawOutput !== undefined ? { output: rawOutput } : {}),
      };
    }

    for (const nested of collectNestedTaskLists(taskBody)) {
      const found = findScaffolderBlockInTasks(nested, blockId);
      if (found) return found;
    }
  }
  return undefined;
}

/**
 * Locates an embedded `scaffolder:` block by its Zigflow task ID (`blockId`)
 * anywhere inside `template.spec.do` (including nested `do`, `try`, `catch`,
 * and `fork.branches`).
 *
 * @public
 */
export function findTemporalTemplateScaffolderBlock(
  template: TemporalTemplateEntityV1alpha1,
  blockId: string,
): TemporalTemplateScaffolderBlock | undefined {
  if (!Array.isArray(template.spec?.do)) {
    return undefined;
  }
  return findScaffolderBlockInTasks(template.spec.do, blockId);
}

interface OuterStepRefTree {
  whole: boolean;
  fields: Set<string>;
}

function validateAndCollectInProcessExpressions(
  value: JsonValue,
  blockId: string,
  allInnerStepIds: Set<string>,
  priorInnerStepIds: Set<string>,
  outerRefs: Map<string, OuterStepRefTree>,
  locationLabel: string,
): void {
  if (typeof value === 'string') {
    if (!value.includes('${{')) return;
    MUSTACHE_EXPRESSION.lastIndex = 0;
    let match: RegExpExecArray | null = MUSTACHE_EXPRESSION.exec(value);
    while (match !== null) {
      const expr = match[1].trim();
      if (!expr) {
        throw new Error(
          `Empty expression in scaffolder block "${blockId}" (${locationLabel}).`,
        );
      }
      if (expr.includes('|')) {
        throw new Error(
          `Unsupported Nunjucks filter expression "${expr}" in scaffolder block "${blockId}" (${locationLabel}); in-process execution supports only parameters.* and steps.<id>.output.* dot paths.`,
        );
      }
      if (/\bsecrets\b/.test(expr)) {
        throw new Error(
          `Unsupported secrets expression "${expr}" in scaffolder block "${blockId}" (${locationLabel}); secrets are not available in in-process execution.`,
        );
      }
      if (IN_PROCESS_PARAM_EXPR.test(expr)) {
        match = MUSTACHE_EXPRESSION.exec(value);
        continue;
      }
      const stepMatch = IN_PROCESS_STEP_EXPR.exec(expr);
      if (stepMatch) {
        const [, refStepId, fieldPath] = stepMatch;
        if (allInnerStepIds.has(refStepId)) {
          if (!priorInnerStepIds.has(refStepId)) {
            throw new Error(
              `Invalid forward or self reference "${expr}" in scaffolder block "${blockId}" (${locationLabel}); inner steps may only reference earlier steps in the same block.`,
            );
          }
        } else {
          let entry = outerRefs.get(refStepId);
          if (!entry) {
            entry = { whole: false, fields: new Set<string>() };
            outerRefs.set(refStepId, entry);
          }
          if (!fieldPath) {
            entry.whole = true;
          } else {
            entry.fields.add(fieldPath);
          }
        }
        match = MUSTACHE_EXPRESSION.exec(value);
        continue;
      }
      throw new Error(
        `Unsupported expression "${expr}" in scaffolder block "${blockId}" (${locationLabel}); in-process execution supports only parameters.<path> and steps.<id>.output.<path> dot notation.`,
      );
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      validateAndCollectInProcessExpressions(
        item,
        blockId,
        allInnerStepIds,
        priorInnerStepIds,
        outerRefs,
        locationLabel,
      );
    }
    return;
  }
  if (isRecord(value)) {
    for (const v of Object.values(value)) {
      if (v !== undefined) {
        validateAndCollectInProcessExpressions(
          v as JsonValue,
          blockId,
          allInnerStepIds,
          priorInnerStepIds,
          outerRefs,
          locationLabel,
        );
      }
    }
  }
}

function setNestedJqField(
  target: JsonObject,
  segments: string[],
  jqExpr: string,
): void {
  let cursor = target;
  for (let i = 0; i < segments.length - 1; i += 1) {
    const seg = segments[i];
    const existing = cursor[seg];
    if (typeof existing === 'string') {
      // A broader parent path is already captured as a jq expression.
      return;
    }
    if (!isRecord(existing)) {
      cursor[seg] = {};
    }
    cursor = cursor[seg] as JsonObject;
  }
  const leaf = segments[segments.length - 1];
  if (typeof cursor[leaf] !== 'string') {
    cursor[leaf] = jqExpr;
  }
}

function buildOuterStepOutputsJq(
  outerRefs: Map<string, OuterStepRefTree>,
): JsonObject {
  const result: JsonObject = {};
  for (const [stepId, refTree] of outerRefs) {
    if (refTree.whole || refTree.fields.size === 0) {
      result[stepId] = `\${ ${formatJqPath('$data', [stepId])} }`;
      continue;
    }
    const stepObj: JsonObject = {};
    const sortedFields = [...refTree.fields].sort(
      (a, b) => a.split('.').length - b.split('.').length || a.localeCompare(b),
    );
    for (const fieldPath of sortedFields) {
      const segments = fieldPath.split('.');
      setNestedJqField(
        stepObj,
        segments,
        `\${ ${formatJqPath('$data', [stepId, ...segments])} }`,
      );
    }
    result[stepId] = stepObj;
  }
  return result;
}

/**
 * Validates an embedded `scaffolder:` block for `in-process` execution mode.
 * Rejects unsupported step features (`if`, `each`, `secrets`) and unsupported
 * template expressions (Nunjucks filters, bracket syntax, unknown roots, and
 * forward inner step references).
 *
 * @public
 */
export function validateInProcessScaffolderBlock(
  blockId: string,
  block: TemporalTemplateScaffolderBlock,
): JsonObject {
  if (!Array.isArray(block.steps)) {
    throw new Error(
      `Scaffolder block "${blockId}" must define a steps array for in-process execution.`,
    );
  }
  const allInnerStepIds = new Set<string>();
  for (let i = 0; i < block.steps.length; i += 1) {
    const step = block.steps[i];
    if (!isRecord(step)) {
      throw new Error(
        `Scaffolder block "${blockId}" step at index ${i} must be an object.`,
      );
    }
    const stepId = typeof step.id === 'string' ? step.id.trim() : '';
    if (!stepId) {
      throw new Error(
        `Scaffolder block "${blockId}" step at index ${i} must declare a non-empty string id.`,
      );
    }
    if (allInnerStepIds.has(stepId)) {
      throw new Error(
        `Duplicate step id "${stepId}" in scaffolder block "${blockId}".`,
      );
    }
    allInnerStepIds.add(stepId);
    const action = typeof step.action === 'string' ? step.action.trim() : '';
    if (!action) {
      throw new Error(
        `Scaffolder block "${blockId}" step "${stepId}" must declare a non-empty string action.`,
      );
    }
    if (step.if !== undefined) {
      throw new Error(
        `Unsupported step "if" condition on step "${stepId}" in scaffolder block "${blockId}" for in-process execution.`,
      );
    }
    if (step.each !== undefined) {
      throw new Error(
        `Unsupported step "each" loop on step "${stepId}" in scaffolder block "${blockId}" for in-process execution.`,
      );
    }
    if (step.secrets !== undefined) {
      throw new Error(
        `Unsupported step "secrets" on step "${stepId}" in scaffolder block "${blockId}" for in-process execution.`,
      );
    }
  }

  const outerRefs = new Map<string, OuterStepRefTree>();
  const priorInnerStepIds = new Set<string>();
  for (const step of block.steps) {
    const stepId = (step.id as string).trim();
    if (step.input !== undefined) {
      validateAndCollectInProcessExpressions(
        step.input as JsonValue,
        blockId,
        allInnerStepIds,
        priorInnerStepIds,
        outerRefs,
        `step "${stepId}"`,
      );
    }
    priorInnerStepIds.add(stepId);
  }
  if (block.output !== undefined) {
    validateAndCollectInProcessExpressions(
      block.output as JsonValue,
      blockId,
      allInnerStepIds,
      priorInnerStepIds,
      outerRefs,
      'output',
    );
  }

  return buildOuterStepOutputsJq(outerRefs);
}

function sanitizeEntityNameSegment(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'step';
}

/** Deterministic 8-char FNV-1a hex hash for truncating long entity names. */
function shortHash(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function fitEntityName(candidate: string, seed: string): string {
  if (candidate.length <= MAX_ENTITY_NAME_LENGTH) return candidate;
  const suffix = `-${shortHash(seed)}`;
  const prefix = candidate
    .slice(0, MAX_ENTITY_NAME_LENGTH - suffix.length)
    .replace(/-+$/, '');
  return `${prefix}${suffix}`;
}

/**
 * Formats a dot-separated jq path from a root variable (`$input` or `$data`),
 * quoting segments that are not valid bare jq identifiers (for example
 * hyphenated names like `wait-approval` -> `$data["wait-approval"]`).
 */
function formatJqPath(root: string, segments: string[]): string {
  let out = root;
  for (const seg of segments) {
    if (JQ_SAFE_IDENTIFIER.test(seg)) {
      out += `.${seg}`;
    } else {
      out += `[${JSON.stringify(seg)}]`;
    }
  }
  return out;
}

/**
 * Translates one `${{ ... }}` expression body into a jq expression body.
 * Throws on unsupported bracket notation (`steps['x']` / `parameters['x']`).
 */
function mustacheBodyToJq(expr: string): string {
  if (UNSUPPORTED_BRACKET_SYNTAX.test(expr)) {
    throw new Error(
      `Unsupported bracket expression "${expr.trim()}"; use dot notation (parameters.<name> or steps.<id>.output.<field>).`,
    );
  }
  return expr
    .replace(
      /\bsteps\.([A-Za-z0-9_-]+)\.output\.([A-Za-z0-9_.-]+)/g,
      (_m, stepId: string, rest: string) =>
        formatJqPath('$data', [stepId, ...rest.split('.')]),
    )
    .replace(/\bsteps\.([A-Za-z0-9_-]+)\.output\b/g, (_m, stepId: string) =>
      formatJqPath('$data', [stepId]),
    )
    .replace(/\bparameters\.([A-Za-z0-9_.-]+)/g, (_m, rest: string) =>
      formatJqPath('$input', rest.split('.')),
    )
    .replace(/\bparameters\b/g, '$input');
}

function escapeJqStringLiteral(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

/**
 * Translates unified `${{ ... }}` template expressions in a JSON value into
 * CNCF Serverless Workflow DSL 1.0 jq expressions (`${ ... }`).
 * Existing `${ ... }` jq expressions are preserved untouched.
 *
 * @public
 */
export function translateTemplateExpressionsToJq(value: JsonValue): JsonValue {
  if (typeof value === 'string') {
    if (!value.includes('${{')) {
      return value;
    }
    const matches: Array<{ index: number; length: number; body: string }> = [];
    MUSTACHE_EXPRESSION.lastIndex = 0;
    let match: RegExpExecArray | null = MUSTACHE_EXPRESSION.exec(value);
    while (match !== null) {
      matches.push({
        index: match.index,
        length: match[0].length,
        body: match[1],
      });
      match = MUSTACHE_EXPRESSION.exec(value);
    }
    if (matches.length === 0) {
      return value;
    }
    // Only use standalone jq expression form when there is a single match that
    // spans the entire trimmed string (so `${{ a }}-${{ b }}` interpolates).
    if (
      matches.length === 1 &&
      value.slice(0, matches[0].index).trim() === '' &&
      value.slice(matches[0].index + matches[0].length).trim() === ''
    ) {
      return `\${ ${mustacheBodyToJq(matches[0].body)} }`;
    }
    let out = '';
    let lastIndex = 0;
    for (const m of matches) {
      if (m.index > lastIndex) {
        out += escapeJqStringLiteral(value.slice(lastIndex, m.index));
      }
      out += `\\(${mustacheBodyToJq(m.body)})`;
      lastIndex = m.index + m.length;
    }
    if (lastIndex < value.length) {
      out += escapeJqStringLiteral(value.slice(lastIndex));
    }
    return `\${ "${out}" }`;
  }
  if (Array.isArray(value)) {
    return value.map(item => translateTemplateExpressionsToJq(item));
  }
  if (isRecord(value)) {
    const next: JsonObject = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) {
        next[k] = translateTemplateExpressionsToJq(v as JsonValue);
      }
    }
    return next;
  }
  return value;
}

interface ScaffolderRewriteContext {
  innerStepIds: Set<string>;
  /** Top-level `parameters.<name>` referenced inside the scaffolder block. */
  referencedParameters: Set<string>;
  /**
   * Outer Zigflow step outputs referenced inside the scaffolder block:
   * synthetic parameter name -> jq expression.
   */
  outerStepBindings: Map<string, string>;
  /** Reverse lookup (jq expression -> synthetic parameter name) for collision safety. */
  jqToParamKey: Map<string, string>;
}

function allocateOuterBinding(
  ctx: ScaffolderRewriteContext,
  stepId: string,
  fieldPath: string | undefined,
): string {
  const jqExpr = fieldPath
    ? `\${ ${formatJqPath('$data', [stepId, ...fieldPath.split('.')])} }`
    : `\${ ${formatJqPath('$data', [stepId])} }`;
  const existing = ctx.jqToParamKey.get(jqExpr);
  if (existing) return existing;

  const safeStep = stepId.replace(/[^A-Za-z0-9_]/g, '_');
  const safeField = fieldPath
    ? fieldPath.replace(/[^A-Za-z0-9_]/g, '_')
    : 'output';
  const baseKey = `__step_${safeStep}_${safeField}`;
  let paramKey = baseKey;
  let counter = 2;
  while (ctx.outerStepBindings.has(paramKey)) {
    paramKey = `${baseKey}_${counter}`;
    counter += 1;
  }
  ctx.outerStepBindings.set(paramKey, jqExpr);
  ctx.jqToParamKey.set(jqExpr, paramKey);
  return paramKey;
}

function rewriteScaffolderExpressions(
  value: JsonValue,
  ctx: ScaffolderRewriteContext,
): JsonValue {
  if (typeof value === 'string') {
    if (!value.includes('${{')) return value;
    MUSTACHE_EXPRESSION.lastIndex = 0;
    return value.replace(MUSTACHE_EXPRESSION, (_full, inner: string) => {
      // Bracket access to a step inside this scaffolder block is plain
      // Nunjucks and stays as written; only outer references must use dots.
      const outerOnly = inner.replace(
        INNER_BRACKET_STEP,
        (bracketMatch, _quote: string, stepId: string) =>
          ctx.innerStepIds.has(stepId) ? '' : bracketMatch,
      );
      if (UNSUPPORTED_BRACKET_SYNTAX.test(outerOnly)) {
        throw new Error(
          `Unsupported bracket expression "${inner.trim()}" in scaffolder block; use dot notation (parameters.<name> or steps.<id>.output.<field>).`,
        );
      }
      const rewritten = inner
        .replace(
          /\bparameters\.([A-Za-z0-9_-]+)/g,
          (paramMatch, rootKey: string) => {
            ctx.referencedParameters.add(rootKey);
            return paramMatch;
          },
        )
        .replace(
          /\bsteps\.([A-Za-z0-9_-]+)\.output(?:\.([A-Za-z0-9_.-]+))?/g,
          (stepMatch, stepId: string, fieldPath: string | undefined) => {
            if (ctx.innerStepIds.has(stepId)) {
              return stepMatch;
            }
            const paramKey = allocateOuterBinding(ctx, stepId, fieldPath);
            return `parameters.${paramKey}`;
          },
        );
      return `\${{ ${rewritten} }}`;
    });
  }
  if (Array.isArray(value)) {
    return value.map(item => rewriteScaffolderExpressions(item, ctx));
  }
  if (isRecord(value)) {
    const next: JsonObject = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) {
        next[k] = rewriteScaffolderExpressions(v as JsonValue, ctx);
      }
    }
    return next;
  }
  return value;
}

function extractParameterSchemas(
  parameters: JsonObject | JsonObject[],
): Record<string, JsonObject> {
  const sections = Array.isArray(parameters) ? parameters : [parameters];
  const schemas: Record<string, JsonObject> = {};
  for (const section of sections) {
    const props = section.properties;
    if (!isRecord(props)) continue;
    for (const [key, def] of Object.entries(props)) {
      if (isRecord(def)) {
        // Strip Backstage UI-only hints (`ui:*`) on hidden execution templates.
        const cleaned: JsonObject = {};
        for (const [propKey, propVal] of Object.entries(def)) {
          if (!propKey.startsWith('ui:') && propVal !== undefined) {
            cleaned[propKey] = propVal as JsonValue;
          }
        }
        schemas[key] = cleaned;
      }
    }
  }
  return schemas;
}

function deriveApprovalFromDo(
  tasks: JsonObject[],
): TemporalWorkflowApprovalSpec | undefined {
  for (const entry of tasks) {
    if (!isRecord(entry)) continue;
    const keys = Object.keys(entry);
    if (keys.length !== 1) continue;
    const taskBody = entry[keys[0]];
    if (!isRecord(taskBody)) continue;

    if (isRecord(taskBody.listen) && isRecord(taskBody.listen.to)) {
      const to = taskBody.listen.to;
      // CNCF Serverless Workflow DSL 1.0: `to.any` and `to.all` are arrays of
      // `{ with: { id, type } }` event consumption filters; `to.one` holds a
      // single event filter and cannot represent both approve and reject.
      let list: unknown[] = [];
      if (Array.isArray(to.any)) {
        list = to.any;
      } else if (Array.isArray(to.all)) {
        list = to.all;
      }
      let approve: { kind: 'signal' | 'update'; name: string } | undefined;
      let reject: { kind: 'signal' | 'update'; name: string } | undefined;
      for (const item of list) {
        if (!isRecord(item)) continue;
        const spec = isRecord(item.with) ? item.with : item;
        if (typeof spec.id !== 'string') continue;
        const kind = spec.type === 'update' ? 'update' : 'signal';
        if (spec.id === 'approve') approve = { kind, name: spec.id };
        if (spec.id === 'reject') reject = { kind, name: spec.id };
      }
      if (approve && reject) {
        return {
          searchAttribute: DEFAULT_APPROVAL_SEARCH_ATTRIBUTE,
          approve,
          reject,
        };
      }
    }

    for (const nested of collectNestedTaskLists(taskBody)) {
      const found = deriveApprovalFromDo(nested);
      if (found) return found;
    }
  }
  return undefined;
}

function collectNestedTaskLists(
  taskBody: Record<string, unknown>,
): JsonObject[][] {
  const lists: JsonObject[][] = [];
  if (Array.isArray(taskBody.do)) lists.push(taskBody.do as JsonObject[]);
  if (Array.isArray(taskBody.try)) lists.push(taskBody.try as JsonObject[]);
  if (isRecord(taskBody.catch) && Array.isArray(taskBody.catch.do)) {
    lists.push(taskBody.catch.do as JsonObject[]);
  }
  if (isRecord(taskBody.fork) && Array.isArray(taskBody.fork.branches)) {
    lists.push(taskBody.fork.branches as JsonObject[]);
  }
  return lists;
}

function hasSearchAttributeInTasks(
  tasks: JsonObject[],
  attrName: string,
): boolean {
  for (const entry of tasks) {
    if (!isRecord(entry)) continue;
    const keys = Object.keys(entry);
    if (keys.length !== 1) continue;
    const taskBody = entry[keys[0]];
    if (!isRecord(taskBody)) continue;
    if (
      isRecord(taskBody.metadata) &&
      isRecord(taskBody.metadata.searchAttributes) &&
      attrName in taskBody.metadata.searchAttributes
    ) {
      return true;
    }
    for (const nested of collectNestedTaskLists(taskBody)) {
      if (hasSearchAttributeInTasks(nested, attrName)) return true;
    }
  }
  return false;
}

function collectTaskNames(tasks: JsonObject[], out: Set<string>): void {
  for (const entry of tasks) {
    if (!isRecord(entry)) continue;
    const keys = Object.keys(entry);
    if (keys.length !== 1) continue;
    out.add(keys[0]);
    const taskBody = entry[keys[0]];
    if (!isRecord(taskBody)) continue;
    for (const nested of collectNestedTaskLists(taskBody)) {
      collectTaskNames(nested, out);
    }
  }
}

function isApprovalListenTask(
  taskBody: Record<string, unknown>,
  approval: TemporalWorkflowApprovalSpec,
): boolean {
  if (!isRecord(taskBody.listen) || !isRecord(taskBody.listen.to)) {
    return false;
  }
  const to = taskBody.listen.to;
  let list: unknown[] = [];
  if (Array.isArray(to.any)) {
    list = to.any;
  } else if (Array.isArray(to.all)) {
    list = to.all;
  } else if (isRecord(to.one)) {
    list = [to.one];
  }
  const names = new Set<string>();
  for (const item of list) {
    if (!isRecord(item)) continue;
    const spec = isRecord(item.with) ? item.with : item;
    if (typeof spec.id === 'string' && spec.id.trim()) {
      names.add(spec.id.trim());
    }
  }
  return (
    names.has(approval.approve.name) &&
    (!approval.reject || names.has(approval.reject.name))
  );
}

function allocateClearStepName(usedNames: Set<string>): string {
  const base = 'clearApprovalPending';
  if (!usedNames.has(base)) {
    usedNames.add(base);
    return base;
  }
  let idx = 2;
  while (usedNames.has(`${base}${idx}`)) {
    idx += 1;
  }
  const chosen = `${base}${idx}`;
  usedNames.add(chosen);
  return chosen;
}

function makeClearApprovalTask(
  attrName: string,
  usedNames: Set<string>,
  thenDirective?: JsonValue,
): JsonObject {
  const clearStepName = allocateClearStepName(usedNames);
  const body: JsonObject = {
    metadata: {
      searchAttributes: {
        [attrName]: {
          type: 'bool',
          value: false,
        },
      },
    },
    set: {
      approvalPending: false,
    },
  };
  if (thenDirective !== undefined) {
    body.then = thenDirective;
  }
  return { [clearStepName]: body };
}

function hasApprovalListenTask(
  tasks: JsonObject[],
  approval: TemporalWorkflowApprovalSpec,
): boolean {
  for (const entry of tasks) {
    if (!isRecord(entry)) continue;
    const keys = Object.keys(entry);
    if (keys.length !== 1) continue;
    const taskBody = entry[keys[0]];
    if (!isRecord(taskBody)) continue;
    if (isApprovalListenTask(taskBody, approval)) {
      return true;
    }
    for (const nested of collectNestedTaskLists(taskBody)) {
      if (hasApprovalListenTask(nested, approval)) return true;
    }
  }
  return false;
}

function injectApprovalSearchAttributes(
  tasks: JsonObject[],
  approval: TemporalWorkflowApprovalSpec,
  attrName: string,
  usedNames: Set<string>,
): JsonObject[] {
  const result: JsonObject[] = [];
  for (const entry of tasks) {
    if (!isRecord(entry)) {
      result.push(entry);
      continue;
    }
    const keys = Object.keys(entry);
    if (keys.length !== 1) {
      result.push(entry);
      continue;
    }
    const stepName = keys[0];
    const taskBody = entry[stepName];
    if (!isRecord(taskBody)) {
      result.push(entry);
      continue;
    }

    if (isApprovalListenTask(taskBody, approval)) {
      const existingMeta = isRecord(taskBody.metadata) ? taskBody.metadata : {};
      const existingAttrs = isRecord(existingMeta.searchAttributes)
        ? existingMeta.searchAttributes
        : {};
      const { then: listenThen, ...restBody } = taskBody;
      const updatedBody: JsonObject = {
        ...restBody,
        metadata: {
          ...existingMeta,
          searchAttributes: {
            ...existingAttrs,
            [attrName]: {
              type: 'bool',
              value: true,
            },
          },
        },
      };
      result.push({ [stepName]: updatedBody });
      result.push(
        makeClearApprovalTask(
          attrName,
          usedNames,
          listenThen as JsonValue | undefined,
        ),
      );
      continue;
    }

    let modified = false;
    const nextBody: JsonObject = { ...taskBody };
    if (Array.isArray(taskBody.do)) {
      nextBody.do = injectApprovalSearchAttributes(
        taskBody.do as JsonObject[],
        approval,
        attrName,
        usedNames,
      );
      modified = true;
    }
    const tryHasApproval =
      Array.isArray(taskBody.try) &&
      hasApprovalListenTask(taskBody.try as JsonObject[], approval);
    if (Array.isArray(taskBody.try)) {
      nextBody.try = injectApprovalSearchAttributes(
        taskBody.try as JsonObject[],
        approval,
        attrName,
        usedNames,
      );
      modified = true;
    }
    if (isRecord(taskBody.catch) && Array.isArray(taskBody.catch.do)) {
      const transformedCatchDo = injectApprovalSearchAttributes(
        taskBody.catch.do as JsonObject[],
        approval,
        attrName,
        usedNames,
      );
      nextBody.catch = {
        ...taskBody.catch,
        do: tryHasApproval
          ? [makeClearApprovalTask(attrName, usedNames), ...transformedCatchDo]
          : transformedCatchDo,
      };
      modified = true;
    }
    if (isRecord(taskBody.fork) && Array.isArray(taskBody.fork.branches)) {
      nextBody.fork = {
        ...taskBody.fork,
        branches: injectApprovalSearchAttributes(
          taskBody.fork.branches as JsonObject[],
          approval,
          attrName,
          usedNames,
        ),
      };
      modified = true;
    }
    result.push(modified ? { [stepName]: nextBody } : entry);
  }
  return result;
}

/**
 * Transpiles a hybrid {@link TemporalTemplateEntityV1alpha1} into:
 * - Template 1 (`requestTemplate`), shown in Backstage `/create`,
 * - Template 2+ (`executionTemplates`), hidden `internal-only` Scaffolder
 *   templates for each embedded `scaffolder:` block,
 * - A `TemporalWorkflow` entity (`workflowEntity`),
 * - A pure CNCF Serverless Workflow DSL 1.0 document (`zigflowDocument`).
 *
 * @public
 */
export function transpileTemporalTemplate(
  template: TemporalTemplateEntityV1alpha1,
  options?: TemporalTemplateTranspileOptions,
): TemporalTemplateTranspileResult {
  const entityNamespace = template.metadata.namespace || 'default';
  const baseName = template.metadata.name;
  const parentRef = `${TEMPORAL_TEMPLATE_KIND.toLowerCase()}:${entityNamespace}/${baseName}`;
  const workflowType = template.spec.workflowType?.trim() || baseName;
  const workflowRef = `${TEMPORAL_WORKFLOW_KIND.toLowerCase()}:${entityNamespace}/${baseName}`;
  const parameterSchemas = extractParameterSchemas(template.spec.parameters);
  const inProcess = template.spec.scaffolderExecution === 'in-process';
  const resolvedActivityTaskQueue =
    template.spec.activityTaskQueue?.trim() ||
    options?.defaultActivityTaskQueue?.trim() ||
    undefined;

  const executionTemplates: Entity[] = [];
  const usedExecNames = new Set<string>();
  const seenInProcessBlockIds = new Set<string>();

  const nextExecName = (stepName: string): string => {
    const rawCandidate = `${baseName}--exec-${sanitizeEntityNameSegment(
      stepName,
    )}`;
    let candidate = fitEntityName(rawCandidate, `${baseName}:${stepName}`);
    if (!usedExecNames.has(candidate)) {
      usedExecNames.add(candidate);
      return candidate;
    }
    let idx = 2;
    while (
      usedExecNames.has(
        fitEntityName(
          `${rawCandidate}-${idx}`,
          `${baseName}:${stepName}:${idx}`,
        ),
      )
    ) {
      idx += 1;
    }
    candidate = fitEntityName(
      `${rawCandidate}-${idx}`,
      `${baseName}:${stepName}:${idx}`,
    );
    usedExecNames.add(candidate);
    return candidate;
  };

  const transformTaskList = (tasks: JsonObject[]): JsonObject[] =>
    tasks.map(entry => {
      if (!isRecord(entry)) return entry;
      const keys = Object.keys(entry);
      if (keys.length !== 1) {
        return translateTemplateExpressionsToJq(entry) as JsonObject;
      }
      const stepName = keys[0];
      const taskBody = entry[stepName];
      if (!isRecord(taskBody)) {
        return translateTemplateExpressionsToJq(entry) as JsonObject;
      }

      if (isRecord(taskBody.scaffolder)) {
        const scaffolderBlock = taskBody.scaffolder;
        const rawSteps = Array.isArray(scaffolderBlock.steps)
          ? (scaffolderBlock.steps as JsonObject[])
          : [];

        if (inProcess) {
          if (!resolvedActivityTaskQueue) {
            throw new Error(
              `TemporalTemplate "${parentRef}" uses scaffolderExecution: in-process and must specify spec.activityTaskQueue (matching temporal.scaffolderWorker.taskQueue).`,
            );
          }
          if (seenInProcessBlockIds.has(stepName)) {
            throw new Error(
              `Duplicate scaffolder block id "${stepName}" in TemporalTemplate "${parentRef}".`,
            );
          }
          seenInProcessBlockIds.add(stepName);

          const rawOutput = isRecord(scaffolderBlock.output)
            ? (scaffolderBlock.output as JsonObject)
            : undefined;
          const blockDef: TemporalTemplateScaffolderBlock = {
            steps: rawSteps,
            ...(rawOutput !== undefined ? { output: rawOutput } : {}),
          };
          const stepOutputsJq = validateInProcessScaffolderBlock(
            stepName,
            blockDef,
          );
          const blockHash = computeScaffolderBlockHash(blockDef);

          const activityArg: JsonObject = {
            templateRef: parentRef,
            blockId: stepName,
            blockHash,
            values: '${ $input }',
            ...(Object.keys(stepOutputsJq).length > 0
              ? { stepOutputs: stepOutputsJq }
              : {}),
          };

          const existingMeta = isRecord(taskBody.metadata)
            ? (translateTemplateExpressionsToJq(
                taskBody.metadata as JsonValue,
              ) as JsonObject)
            : {};
          const existingActivityOpts = isRecord(existingMeta.activityOptions)
            ? existingMeta.activityOptions
            : undefined;
          const mergedMetadata: JsonObject = {
            ...existingMeta,
            activityOptions: existingActivityOpts ?? {
              startToCloseTimeout: { minutes: 15 },
              heartbeatTimeout: { seconds: 60 },
              retryPolicy: {
                maximumAttempts: 3,
              },
            },
          };

          const nextBody: JsonObject = {
            metadata: mergedMetadata,
            call: 'activity',
            with: {
              name: TEMPORAL_SCAFFOLDER_BLOCK_ACTIVITY_NAME,
              taskQueue: resolvedActivityTaskQueue,
              arguments: [activityArg],
            },
          };
          for (const [k, v] of Object.entries(taskBody)) {
            if (k === 'scaffolder' || k === 'metadata' || v === undefined) {
              continue;
            }
            nextBody[k] = translateTemplateExpressionsToJq(v as JsonValue);
          }
          return { [stepName]: nextBody };
        }

        const innerStepIds = new Set<string>();
        for (const s of rawSteps) {
          if (isRecord(s) && typeof s.id === 'string' && s.id.trim()) {
            innerStepIds.add(s.id.trim());
          }
        }
        const rewriteCtx: ScaffolderRewriteContext = {
          innerStepIds,
          referencedParameters: new Set<string>(),
          outerStepBindings: new Map<string, string>(),
          jqToParamKey: new Map<string, string>(),
        };
        const rewrittenSteps = rewriteScaffolderExpressions(
          rawSteps,
          rewriteCtx,
        ) as JsonObject[];
        const rewrittenOutput =
          scaffolderBlock.output !== undefined
            ? (rewriteScaffolderExpressions(
                scaffolderBlock.output as JsonValue,
                rewriteCtx,
              ) as JsonObject)
            : undefined;

        const execName = nextExecName(stepName);
        const execTemplateRef = `template:${entityNamespace}/${execName}`;

        const execProperties: JsonObject = {};
        const activityValues: JsonObject = {};
        for (const paramKey of rewriteCtx.referencedParameters) {
          execProperties[paramKey] = parameterSchemas[paramKey] ?? {};
          activityValues[paramKey] = `\${ ${formatJqPath('$input', [
            paramKey,
          ])} }`;
        }
        for (const [paramKey, jqExpr] of rewriteCtx.outerStepBindings) {
          execProperties[paramKey] = {};
          activityValues[paramKey] = jqExpr;
        }

        const execTemplate: Entity = {
          apiVersion: 'scaffolder.backstage.io/v1beta3',
          kind: 'Template',
          metadata: {
            name: execName,
            namespace: entityNamespace,
            title: `${template.metadata.title ?? baseName} (${stepName})`,
            description: `Internal execution template generated from ${parentRef} step "${stepName}".`,
            tags: [TEMPORAL_INTERNAL_EXECUTION_TAG],
            annotations: {
              [TEMPORAL_INTERNAL_EXECUTION_ANNOTATION]: 'true',
              [TEMPORAL_PARENT_TEMPLATE_ANNOTATION]: parentRef,
            },
          },
          spec: {
            owner: template.spec.owner,
            type: template.spec.type,
            ...(Object.keys(execProperties).length > 0
              ? {
                  parameters: [
                    {
                      title: 'Execution parameters',
                      properties: execProperties,
                    },
                  ],
                }
              : {}),
            steps: rewrittenSteps,
            ...(rewrittenOutput ? { output: rewrittenOutput } : {}),
          },
        };
        executionTemplates.push(execTemplate);

        const activityWith: JsonObject = {
          name: TEMPORAL_SCAFFOLDER_ACTIVITY_NAME,
          ...(template.spec.activityTaskQueue
            ? { taskQueue: template.spec.activityTaskQueue }
            : {}),
          arguments: [
            {
              templateRef: execTemplateRef,
              values: activityValues,
            },
          ],
        };

        const nextBody: JsonObject = {
          call: 'activity',
          with: activityWith,
        };
        for (const [k, v] of Object.entries(taskBody)) {
          if (k === 'scaffolder' || v === undefined) continue;
          nextBody[k] = translateTemplateExpressionsToJq(v as JsonValue);
        }
        return { [stepName]: nextBody };
      }

      const nextBody: JsonObject = {};
      for (const [k, v] of Object.entries(taskBody)) {
        if (v === undefined) continue;
        if (k === 'do' && Array.isArray(v)) {
          nextBody[k] = transformTaskList(v as JsonObject[]);
        } else if (k === 'try' && Array.isArray(v)) {
          nextBody[k] = transformTaskList(v as JsonObject[]);
        } else if (k === 'catch' && isRecord(v) && Array.isArray(v.do)) {
          const translatedCatch = translateTemplateExpressionsToJq(
            v as JsonObject,
          ) as JsonObject;
          translatedCatch.do = transformTaskList(v.do as JsonObject[]);
          nextBody[k] = translatedCatch;
        } else if (k === 'fork' && isRecord(v) && Array.isArray(v.branches)) {
          const translatedFork = translateTemplateExpressionsToJq(
            v as JsonObject,
          ) as JsonObject;
          translatedFork.branches = transformTaskList(
            v.branches as JsonObject[],
          );
          nextBody[k] = translatedFork;
        } else {
          nextBody[k] = translateTemplateExpressionsToJq(v as JsonValue);
        }
      }
      return { [stepName]: nextBody };
    });

  const rawApproval =
    template.spec.approval ?? deriveApprovalFromDo(template.spec.do);

  const transformedDo = transformTaskList(template.spec.do);
  let zigflowDo = transformedDo;
  if (rawApproval) {
    const attrName =
      rawApproval.searchAttribute?.trim() || DEFAULT_APPROVAL_SEARCH_ATTRIBUTE;
    if (!hasSearchAttributeInTasks(transformedDo, attrName)) {
      const usedNames = new Set<string>();
      collectTaskNames(transformedDo, usedNames);
      zigflowDo = injectApprovalSearchAttributes(
        transformedDo,
        rawApproval,
        attrName,
        usedNames,
      );
    }
  }

  const zigflowDocument: JsonObject = {
    document: {
      dsl: '1.0.0',
      taskQueue: template.spec.taskQueue,
      workflowType,
      version: '1.0.0',
      ...(template.metadata.title ? { title: template.metadata.title } : {}),
      ...(template.metadata.description
        ? { summary: template.metadata.description }
        : {}),
    },
    do: zigflowDo,
  };

  const rawApprovers = rawApproval?.approvers
    ?.map(entry => entry.trim())
    .filter(Boolean);
  const staticApprovers = rawApprovers?.filter(entry => !entry.includes('${{'));
  const approval: TemporalWorkflowApprovalSpec | undefined = rawApproval
    ? (() => {
        const { approvers: _ignored, ...rest } = rawApproval;
        return {
          ...rest,
          ...(staticApprovers && staticApprovers.length > 0
            ? { approvers: staticApprovers }
            : {}),
        };
      })()
    : undefined;

  const workflowEntity: TemporalWorkflowEntityV1alpha1 = {
    apiVersion: TEMPORAL_WORKFLOW_API_VERSION,
    kind: TEMPORAL_WORKFLOW_KIND,
    metadata: {
      name: baseName,
      namespace: entityNamespace,
      ...(template.metadata.title ? { title: template.metadata.title } : {}),
      ...(template.metadata.description
        ? { description: template.metadata.description }
        : {}),
      ...(template.metadata.tags ? { tags: [...template.metadata.tags] } : {}),
      annotations: {
        ...(template.metadata.annotations ?? {}),
        [TEMPORAL_PARENT_TEMPLATE_ANNOTATION]: parentRef,
      },
    },
    spec: {
      owner: template.spec.owner,
      workflowType,
      taskQueue: template.spec.taskQueue,
      ...(template.spec.namespace
        ? { namespace: template.spec.namespace }
        : {}),
      ...(template.spec.system ? { system: template.spec.system } : {}),
      ...(template.spec.lifecycle
        ? { lifecycle: template.spec.lifecycle }
        : {}),
      ...(template.spec.messages ? { messages: template.spec.messages } : {}),
      ...(approval ? { approval } : {}),
      ...(template.spec.definitionTarget
        ? {
            definition: {
              format: 'serverless-workflow',
              target: template.spec.definitionTarget,
            },
          }
        : {}),
    },
  };

  const requestOutput: JsonObject = {
    ...(template.spec.output ?? {}),
    temporalWorkflowUrl: '${{ steps.start.output.workflowUrl }}',
  };
  if (!Array.isArray(requestOutput.links)) {
    requestOutput.links = [
      {
        title: 'View workflow execution',
        url: '${{ steps.start.output.workflowUrl }}',
      },
    ];
  }

  const startStepInput: JsonObject = {
    entityRef: workflowRef,
    args: '${{ parameters }}',
    ...(rawApprovers && rawApprovers.length > 0
      ? { approvers: rawApprovers }
      : {}),
    ...(approval?.notifyApprovers === false ? { notifyApprovers: false } : {}),
  };

  const requestTemplate: Entity = {
    apiVersion: 'scaffolder.backstage.io/v1beta3',
    kind: 'Template',
    metadata: {
      name: baseName,
      namespace: entityNamespace,
      ...(template.metadata.title ? { title: template.metadata.title } : {}),
      ...(template.metadata.description
        ? { description: template.metadata.description }
        : {}),
      ...(template.metadata.tags ? { tags: [...template.metadata.tags] } : {}),
      annotations: {
        ...(template.metadata.annotations ?? {}),
        [TEMPORAL_PARENT_TEMPLATE_ANNOTATION]: parentRef,
      },
    },
    spec: {
      owner: template.spec.owner,
      type: template.spec.type,
      parameters: template.spec.parameters,
      steps: [
        {
          id: 'start',
          name: 'Start Temporal workflow',
          action: 'temporal:workflow:start',
          input: startStepInput,
        },
      ],
      output: requestOutput,
    },
  };

  return {
    requestTemplate,
    executionTemplates,
    workflowEntity,
    zigflowDocument,
  };
}
