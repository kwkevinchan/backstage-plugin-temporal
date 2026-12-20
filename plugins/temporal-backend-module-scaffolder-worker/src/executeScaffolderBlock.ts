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

import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import type { AuthService, LoggerService } from '@backstage/backend-plugin-api';
import type { ActionsService } from '@backstage/backend-plugin-api/alpha';
import { parseEntityRef, stringifyEntityRef } from '@backstage/catalog-model';
import type { CatalogService } from '@backstage/plugin-catalog-node';
import type {
  ActionContext,
  TemplateAction,
} from '@backstage/plugin-scaffolder-node';
import type { JsonObject, JsonValue } from '@backstage/types';
import {
  ApplicationFailure,
  CancelledFailure,
  Context,
} from '@temporalio/activity';
import {
  computeScaffolderBlockHash,
  findTemporalTemplateScaffolderBlock,
  isTemporalTemplateEntity,
  TEMPORAL_TEMPLATE_KIND,
  type TemporalTemplateEntityV1alpha1,
  validateInProcessScaffolderBlock,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import { getEntityBaseUrl } from './entityBaseUrl';
import { substituteBlockExpressions } from './expression';
import { validateTemplateParameters } from './parameterValidation';

/**
 * Input passed from a transpiled Zigflow workflow to the
 * `executeScaffolderBlock` Temporal activity.
 *
 * @public
 */
export interface ExecuteScaffolderBlockInput {
  /** Entity reference of the `TemporalTemplate` (for example `temporaltemplate:default/my-template`). */
  templateRef: string;
  /** Zigflow task ID identifying the embedded `scaffolder:` block in `spec.do`. */
  blockId: string;
  /** SHA-256 hex digest of the block computed at transpile time. */
  blockHash: string;
  /** Workflow input parameter values validated against `spec.parameters`. */
  values: JsonObject;
  /** Optional outputs of earlier outer Zigflow steps referenced by the block. */
  stepOutputs?: JsonObject;
}

export interface CheckpointEntry {
  status: 'success' | 'failed';
  value?: JsonValue;
  reason?: string;
}

export interface HeartbeatPayload {
  checkpoints: Record<string, CheckpointEntry>;
}

export interface ActivityContextLike {
  readonly info: {
    readonly activityId: string;
    readonly namespace: string;
    readonly workflowNamespace?: string;
    readonly workflowType?: string;
    readonly workflowExecution?: {
      readonly workflowId: string;
      readonly runId: string;
    };
    readonly heartbeatDetails?: unknown;
  };
  readonly cancellationSignal: AbortSignal;
  readonly cancellationDetails?: {
    readonly workerShutdown?: boolean;
    readonly cancelRequested?: boolean;
    readonly timedOut?: boolean;
    readonly notFound?: boolean;
    readonly reset?: boolean;
    readonly paused?: boolean;
  };
  heartbeat(details?: unknown): void;
}

export interface ExecuteScaffolderBlockDeps {
  catalog: CatalogService;
  auth: AuthService;
  logger: LoggerService;
  actionsService?: ActionsService;
  actionsById: Map<string, TemplateAction<any, any, any>>;
  allowedActions: Set<string>;
  defaultNamespace: string;
  heartbeatIntervalMs: number;
  shutdownGraceTimeMs?: number;
  workingDirectory?: string;
  getActivityContext?: () => ActivityContextLike;
}

function isPlainObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonRetryable(message: string, type: string): ApplicationFailure {
  return ApplicationFailure.nonRetryable(message, type);
}

function readInitialCheckpoints(
  heartbeatDetails: unknown,
): Record<string, CheckpointEntry> {
  if (!isPlainObject(heartbeatDetails)) {
    return {};
  }
  const raw = heartbeatDetails.checkpoints;
  if (!isPlainObject(raw)) {
    return {};
  }
  const copy: Record<string, CheckpointEntry> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (isPlainObject(v) && (v.status === 'success' || v.status === 'failed')) {
      copy[k] = {
        status: v.status,
        ...(v.status === 'success' && 'value' in v ? { value: v.value } : {}),
        ...(v.status === 'failed' && typeof v.reason === 'string'
          ? { reason: v.reason }
          : {}),
      };
    }
  }
  return copy;
}

function isWorkerShutdownReason(ctx: ActivityContextLike): boolean {
  if (ctx.cancellationDetails?.workerShutdown === true) {
    return true;
  }
  if (ctx.cancellationDetails === undefined) {
    const reason = ctx.cancellationSignal.reason;
    if (reason instanceof Error && reason.message === 'WORKER_SHUTDOWN') {
      return true;
    }
    if (reason === 'WORKER_SHUTDOWN') {
      return true;
    }
  }
  return false;
}

function isNotFoundError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'name' in err &&
    (err as { name?: unknown }).name === 'NotFoundError'
  );
}

/**
 * Creates the `executeScaffolderBlock` Temporal activity handler.
 */
export function createExecuteScaffolderBlockActivity(
  deps: ExecuteScaffolderBlockDeps,
): (input: ExecuteScaffolderBlockInput) => Promise<JsonObject> {
  const getActivityContext =
    deps.getActivityContext ?? (() => Context.current() as ActivityContextLike);

  return async function executeScaffolderBlock(
    input: ExecuteScaffolderBlockInput,
  ): Promise<JsonObject> {
    if (
      !isPlainObject(input) ||
      typeof input.templateRef !== 'string' ||
      !input.templateRef.trim() ||
      typeof input.blockId !== 'string' ||
      !input.blockId.trim() ||
      typeof input.blockHash !== 'string' ||
      !input.blockHash.trim() ||
      !isPlainObject(input.values) ||
      (input.stepOutputs !== undefined && !isPlainObject(input.stepOutputs))
    ) {
      throw nonRetryable(
        'Invalid executeScaffolderBlock input: templateRef, blockId, blockHash, and values are required.',
        'InvalidActivityInput',
      );
    }

    let parsedRef;
    try {
      parsedRef = parseEntityRef(input.templateRef, {
        defaultKind: TEMPORAL_TEMPLATE_KIND,
        defaultNamespace: 'default',
      });
    } catch (err) {
      throw nonRetryable(
        `Invalid templateRef "${input.templateRef}": ${
          err instanceof Error ? err.message : String(err)
        }`,
        'InvalidTemplateRef',
      );
    }
    if (parsedRef.kind.toLowerCase() !== TEMPORAL_TEMPLATE_KIND.toLowerCase()) {
      throw nonRetryable(
        `Expected a ${TEMPORAL_TEMPLATE_KIND} entity reference, got "${parsedRef.kind}".`,
        'InvalidTemplateRef',
      );
    }

    const activityCtx = getActivityContext();
    const serviceCredentials = await deps.auth.getOwnServiceCredentials();
    const entity = await deps.catalog.getEntityByRef(parsedRef, {
      credentials: serviceCredentials,
    });
    if (!entity) {
      throw nonRetryable(
        `TemporalTemplate "${stringifyEntityRef(
          parsedRef,
        )}" was not found in the catalog.`,
        'TemplateNotFound',
      );
    }
    if (!isTemporalTemplateEntity(entity)) {
      throw nonRetryable(
        `Catalog entity "${stringifyEntityRef(
          parsedRef,
        )}" is not a TemporalTemplate.`,
        'InvalidTemplateRef',
      );
    }
    const template = entity as TemporalTemplateEntityV1alpha1;
    if (template.spec.scaffolderExecution !== 'in-process') {
      throw nonRetryable(
        `TemporalTemplate "${stringifyEntityRef(
          parsedRef,
        )}" does not opt into spec.scaffolderExecution: in-process.`,
        'TemplateNotInProcess',
      );
    }

    // Verify workflow type and namespace match the entity declaration.
    const expectedWorkflowType =
      template.spec.workflowType?.trim() || template.metadata.name;
    const actualWorkflowType = activityCtx.info.workflowType;
    if (!actualWorkflowType || actualWorkflowType !== expectedWorkflowType) {
      throw nonRetryable(
        `Workflow type mismatch: activity runs in workflow "${
          actualWorkflowType ?? '<unknown>'
        }", expected "${expectedWorkflowType}" from ${stringifyEntityRef(
          parsedRef,
        )}.`,
        'WorkflowMismatch',
      );
    }
    const expectedNamespace =
      template.spec.namespace?.trim() || deps.defaultNamespace;
    const actualNamespace =
      activityCtx.info.workflowNamespace || activityCtx.info.namespace;
    if (!actualNamespace || actualNamespace !== expectedNamespace) {
      throw nonRetryable(
        `Workflow namespace mismatch: activity runs in namespace "${
          actualNamespace ?? '<unknown>'
        }", expected "${expectedNamespace}" from ${stringifyEntityRef(
          parsedRef,
        )}.`,
        'WorkflowMismatch',
      );
    }

    // Locate the block in the catalog entity and verify its content hash.
    const block = findTemporalTemplateScaffolderBlock(template, input.blockId);
    if (!block) {
      throw nonRetryable(
        `Scaffolder block "${
          input.blockId
        }" was not found in ${stringifyEntityRef(parsedRef)}.`,
        'BlockNotFound',
      );
    }
    const actualHash = computeScaffolderBlockHash(block);
    if (actualHash !== input.blockHash) {
      throw nonRetryable(
        `Scaffolder block "${
          input.blockId
        }" hash mismatch for ${stringifyEntityRef(
          parsedRef,
        )} (template changed after workflow started).`,
        'BlockHashMismatch',
      );
    }

    // Validate block structure/expressions (defense-in-depth).
    try {
      validateInProcessScaffolderBlock(input.blockId, block);
    } catch (err) {
      throw nonRetryable(
        err instanceof Error ? err.message : String(err),
        'InvalidScaffolderBlock',
      );
    }

    // Validate workflow values against TemporalTemplate parameters schema.
    const validationErrors = validateTemplateParameters(
      template.spec.parameters,
      input.values,
    );
    if (validationErrors.length > 0) {
      throw nonRetryable(
        `Parameter validation failed for ${stringifyEntityRef(
          parsedRef,
        )}: ${validationErrors.join('; ')}`,
        'InvalidParameters',
      );
    }

    // Enforce the explicit action allowlist up front before any side effects.
    for (const rawStep of block.steps) {
      const actionId =
        typeof rawStep.action === 'string' ? rawStep.action.trim() : '';
      if (!actionId || !deps.allowedActions.has(actionId)) {
        throw nonRetryable(
          `Action "${actionId}" is not allowed by temporal.scaffolderWorker.allowedActions.`,
          'ActionNotAllowed',
        );
      }
      if (!deps.actionsById.has(actionId) && !deps.actionsService) {
        throw nonRetryable(
          `Action "${actionId}" is not registered in the scaffolder worker.`,
          'ActionNotFound',
        );
      }
    }

    const checkpoints = readInitialCheckpoints(
      activityCtx.info.heartbeatDetails,
    );
    const emitHeartbeat = () => {
      activityCtx.heartbeat({ checkpoints } satisfies HeartbeatPayload);
    };

    const stepAbortController = new AbortController();
    let workerShuttingDown = false;
    let shutdownForceTimer: ReturnType<typeof setTimeout> | undefined;
    const shutdownGraceTimeMs = deps.shutdownGraceTimeMs ?? 30_000;
    const onActivityAbort = () => {
      if (isWorkerShutdownReason(activityCtx)) {
        workerShuttingDown = true;
        // Let the in-flight step finish within the shutdown grace period;
        // abort it if it exceeds the deadline so Backstage shutdown is bounded.
        if (shutdownForceTimer === undefined) {
          shutdownForceTimer = setTimeout(() => {
            stepAbortController.abort(
              new Error(
                'Worker shutdown grace period expired while executing scaffolder step',
              ),
            );
          }, shutdownGraceTimeMs);
          if (typeof shutdownForceTimer.unref === 'function') {
            shutdownForceTimer.unref();
          }
        }
      } else {
        stepAbortController.abort(activityCtx.cancellationSignal.reason);
      }
    };
    if (activityCtx.cancellationSignal.aborted) {
      onActivityAbort();
    } else {
      activityCtx.cancellationSignal.addEventListener(
        'abort',
        onActivityAbort,
        { once: true },
      );
    }

    const baseTempDir = deps.workingDirectory ?? os.tmpdir();
    const workspacePath = await fs.mkdtemp(
      path.join(baseTempDir, 'temporal-scaffolder-'),
    );
    const extraTempDirs: string[] = [];

    const heartbeatTimer = setInterval(emitHeartbeat, deps.heartbeatIntervalMs);
    if (typeof heartbeatTimer.unref === 'function') {
      heartbeatTimer.unref();
    }

    const innerStepOutputs = new Map<string, JsonObject>();
    const templateEntityRef = stringifyEntityRef(template);
    const templateBaseUrl = getEntityBaseUrl(template);
    const taskId = `${
      activityCtx.info.workflowExecution?.workflowId ?? 'workflow'
    }:${activityCtx.info.activityId}`;

    try {
      for (const rawStep of block.steps) {
        if (stepAbortController.signal.aborted) {
          throw new CancelledFailure(
            'Workflow cancelled during scaffolder block execution',
          );
        }
        if (workerShuttingDown) {
          throw new Error(
            'Worker is shutting down; retrying remaining scaffolder steps on another worker.',
          );
        }

        const stepId = (rawStep.id as string).trim();
        const stepName =
          typeof rawStep.name === 'string' && rawStep.name.trim()
            ? rawStep.name.trim()
            : stepId;
        const actionId = (rawStep.action as string).trim();

        const resolvedInputRaw =
          rawStep.input !== undefined
            ? substituteBlockExpressions(rawStep.input as JsonValue, {
                parameters: input.values,
                innerSteps: innerStepOutputs,
                outerSteps: input.stepOutputs,
              })
            : {};
        const resolvedInput: JsonObject = isPlainObject(resolvedInputRaw)
          ? resolvedInputRaw
          : {};

        const stepLogger = deps.logger.child({
          templateRef: templateEntityRef,
          blockId: input.blockId,
          stepId,
          action: actionId,
        });

        const stepOutput: JsonObject = {};
        const templateAction = deps.actionsById.get(actionId);

        if (templateAction) {
          const actionCtx: ActionContext<JsonObject, JsonObject> = {
            logger: stepLogger,
            secrets: {},
            workspacePath,
            input: resolvedInput,
            async checkpoint<T extends JsonValue | void>(opts: {
              key: string;
              fn: () => Promise<T> | T;
            }): Promise<T> {
              const prefixedKey = `v1.task.checkpoint.${stepId}.${opts.key}`;
              const previous = checkpoints[prefixedKey];
              if (previous?.status === 'success') {
                return previous.value as T;
              }
              try {
                const value = await opts.fn();
                checkpoints[prefixedKey] = {
                  status: 'success',
                  ...(value !== undefined ? { value: value as JsonValue } : {}),
                };
                emitHeartbeat();
                return value;
              } catch (err) {
                checkpoints[prefixedKey] = {
                  status: 'failed',
                  reason: err instanceof Error ? err.message : String(err),
                };
                emitHeartbeat();
                throw err;
              }
            },
            output(name, value) {
              stepOutput[String(name)] = value;
            },
            async createTemporaryDirectory() {
              const dir = await fs.mkdtemp(
                path.join(baseTempDir, 'temporal-scaffolder-step-'),
              );
              extraTempDirs.push(dir);
              return dir;
            },
            async getInitiatorCredentials() {
              return deps.auth.getOwnServiceCredentials();
            },
            task: { id: taskId },
            templateInfo: {
              entityRef: templateEntityRef,
              baseUrl: templateBaseUrl,
              entity: {
                metadata: template.metadata,
              },
            },
            signal: stepAbortController.signal,
            step: {
              id: stepId,
              name: stepName,
            },
          };

          await templateAction.handler(actionCtx);
        } else if (deps.actionsService) {
          let result: { output: JsonValue };
          try {
            result = await deps.actionsService.invoke({
              id: actionId,
              input: resolvedInput,
              credentials: await deps.auth.getOwnServiceCredentials(),
            });
          } catch (err) {
            if (isNotFoundError(err)) {
              throw nonRetryable(
                `Action "${actionId}" was not found in the actions registry.`,
                'ActionNotFound',
              );
            }
            throw err;
          }
          if (isPlainObject(result.output)) {
            Object.assign(stepOutput, result.output);
          } else if (result.output !== undefined) {
            stepOutput.value = result.output;
          }
        } else {
          throw nonRetryable(
            `Action "${actionId}" is not registered in the scaffolder worker.`,
            'ActionNotFound',
          );
        }

        innerStepOutputs.set(stepId, stepOutput);
      }

      if (block.output === undefined) {
        return {};
      }
      const resolvedOutput = substituteBlockExpressions(block.output, {
        parameters: input.values,
        innerSteps: innerStepOutputs,
        outerSteps: input.stepOutputs,
      });
      return isPlainObject(resolvedOutput) ? resolvedOutput : {};
    } finally {
      clearInterval(heartbeatTimer);
      if (shutdownForceTimer !== undefined) {
        clearTimeout(shutdownForceTimer);
      }
      activityCtx.cancellationSignal.removeEventListener(
        'abort',
        onActivityAbort,
      );
      await Promise.allSettled([
        fs.rm(workspacePath, { recursive: true, force: true }),
        ...extraTempDirs.map(dir =>
          fs.rm(dir, { recursive: true, force: true }),
        ),
      ]);
    }
  };
}
