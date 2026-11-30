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

import type {
  HttpAuthService,
  LoggerService,
} from '@backstage/backend-plugin-api';
import { parseEntityRef, stringifyEntityRef } from '@backstage/catalog-model';
import { InputError } from '@backstage/errors';
import type { TemporalAccessService } from '@kwkevinchan/backstage-plugin-temporal-node/alpha';
import express, { Request } from 'express';
import Router from 'express-promise-router';
import type { LlmWorkflowQueries } from './service/LlmWorkflowQueries';

const MAX_PATH_ID_LENGTH = 1000;
const UNEXPECTED_ERROR_MESSAGE = 'Internal server error';
const BACKSTAGE_ERRORS = new Set([
  'InputError',
  'AuthenticationError',
  'NotAllowedError',
  'NotFoundError',
  'ConflictError',
  'NotModifiedError',
  'NotImplementedError',
  'ServiceUnavailableError',
]);

function statusOf(error: unknown): number | undefined {
  for (const field of ['statusCode', 'status']) {
    const value = (error as Record<string, unknown> | undefined)?.[field];
    if (
      typeof value === 'number' &&
      Number.isInteger(value) &&
      value >= 100 &&
      value <= 599
    ) {
      return value;
    }
  }
  return undefined;
}

function unexpectedErrorHandler(
  logger?: LoggerService,
): express.ErrorRequestHandler {
  return (error, req, _res, next) => {
    const status = statusOf(error);
    if (
      error instanceof Error &&
      (BACKSTAGE_ERRORS.has(error.name) ||
        (status !== undefined && status < 500))
    ) {
      next(error);
      return;
    }
    logger
      ?.child({ method: req.method, path: req.path })
      .error('Unexpected error in a route', error as Error);
    next(
      Object.assign(new Error(UNEXPECTED_ERROR_MESSAGE), {
        ...(status !== undefined ? { statusCode: status } : {}),
      }),
    );
  };
}

function isValidPathId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= MAX_PATH_ID_LENGTH &&
    value !== '.' &&
    value !== '..'
  );
}

function optionalEntityRef(req: Request): string | undefined {
  const raw = req.query.entityRef;
  if (raw === undefined || raw === '') return undefined;
  if (typeof raw !== 'string') {
    throw new InputError('entityRef must be a string');
  }
  try {
    return stringifyEntityRef(parseEntityRef(raw));
  } catch {
    throw new InputError('Invalid entityRef');
  }
}

/** @internal */
export interface RouterOptions {
  httpAuth: HttpAuthService;
  logger?: LoggerService;
  access: TemporalAccessService;
  llmQueries: LlmWorkflowQueries;
}

/**
 * The LLM call detail route, mounted under `/api/temporal` next to the
 * routes of the Temporal backend plugin.
 *
 * @internal
 */
export function createRouter(options: RouterOptions): express.Router {
  const { httpAuth, logger, access, llmQueries } = options;
  const router = Router();

  router.get(
    '/namespaces/:namespace/workflows/:workflowId/runs/:runId/llm-calls/:eventId',
    async (req, res) => {
      const { namespace, workflowId, runId, eventId } = req.params;
      if (!isValidPathId(workflowId)) {
        throw new InputError('Invalid workflowId');
      }
      if (!isValidPathId(runId)) {
        throw new InputError('Invalid runId');
      }
      if (!/^\d{1,19}$/.test(eventId)) {
        throw new InputError('Invalid eventId');
      }
      const credentials = await httpAuth.credentials(req);
      const { workflow } = await access.loadWorkflow(
        { namespace, workflowId, runId },
        { entityRef: optionalEntityRef(req), credentials },
      );
      res.json(await llmQueries.llmCall(workflow, eventId));
    },
  );

  router.use(unexpectedErrorHandler(logger));

  return router;
}
