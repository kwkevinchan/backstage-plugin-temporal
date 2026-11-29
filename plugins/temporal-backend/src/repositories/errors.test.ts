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

import {
  NamespaceNotFoundError,
  ScheduleNotFoundError,
  ServiceError,
} from '@temporalio/client';
import { ServiceUnavailableError } from '@backstage/errors';
import { ConflictError, NotImplementedError } from '@backstage/errors';
import {
  mapChainCommandError,
  mapCommandError,
  mapConnectionError,
  mapPauseError,
  mapQueryError,
  mapTemporalError,
} from './errors';

const grpc = (code: number) =>
  Object.assign(new Error(`code ${code}`), { code });

describe('mapTemporalError', () => {
  it.each([
    [5, 'NotFoundError'],
    [3, 'InputError'],
    [14, 'ServiceUnavailableError'],
    // The backend's own credentials were refused: not the user's fault.
    [7, 'ServiceUnavailableError'],
    [16, 'ServiceUnavailableError'],
    // No answer in time, and the backend's connection rate limited.
    [4, 'ServiceUnavailableError'],
    [8, 'ServiceUnavailableError'],
  ])('maps gRPC code %i to %s', (code, name) => {
    expect(() => mapTemporalError(grpc(code))).toThrow(
      expect.objectContaining({ name }),
    );
  });

  it('reads the gRPC error that the schedule client wraps', async () => {
    const wrapped = (code: number) =>
      new ServiceError('Failed to list schedules', {
        cause: Object.assign(new Error(`code ${code}`), {
          code,
          details: 'refused',
        }),
      });
    expect(() => mapTemporalError(wrapped(14))).toThrow(
      expect.objectContaining({
        name: 'ServiceUnavailableError',
        message: 'Temporal is not reachable',
      }),
    );
    expect(() => mapTemporalError(wrapped(16))).toThrow(
      expect.objectContaining({ name: 'ServiceUnavailableError' }),
    );
    expect(() =>
      mapTemporalError(new ScheduleNotFoundError('not found', 'nightly')),
    ).toThrow(expect.objectContaining({ name: 'NotFoundError' }));
    expect(() =>
      mapTemporalError(new NamespaceNotFoundError('team-a')),
    ).toThrow(expect.objectContaining({ name: 'NotFoundError' }));
  });

  it('says why Temporal did not answer, in fixed text', () => {
    expect(() => mapTemporalError(grpc(4))).toThrow(
      new ServiceUnavailableError('Temporal did not answer in time'),
    );
    expect(() => mapTemporalError(grpc(8))).toThrow(
      new ServiceUnavailableError('Temporal is rate limiting the backend'),
    );
  });

  it('keeps what Temporal says out of the message of every mapped error', () => {
    const secret = 'temporal.internal:7233 query: (Owner = "team-x")';
    const raw = (code: number) =>
      Object.assign(new Error(secret), { code, details: secret });
    const mappers = [
      mapTemporalError,
      mapQueryError,
      mapCommandError,
      (e: unknown) => mapChainCommandError('wf-1', e),
    ];
    for (const map of mappers) {
      for (let code = 1; code <= 16; code++) {
        let thrown: unknown;
        const error = raw(code);
        try {
          map(error);
        } catch (e) {
          thrown = e;
        }
        // A status without a mapping is rethrown for `unexpectedErrorHandler`.
        if (thrown === error) continue;
        expect((thrown as Error).message).not.toContain('temporal.internal');
        expect((thrown as Error).message).not.toContain('Owner');
        expect((thrown as Error).message).not.toContain(secret);
      }
    }
    expect(() => mapConnectionError(raw(14))).toThrow(
      new ServiceUnavailableError('Temporal is not reachable'),
    );
  });

  it('keeps other errors, for the handler of unexpected errors', () => {
    const error = grpc(13);
    expect(() => mapTemporalError(error)).toThrow(error);
  });
});

describe('mapConnectionError', () => {
  it('maps a failed connection to a 503, like an unavailable server', () => {
    const failed = new ServiceError('Failed to connect to Temporal server', {
      cause: Object.assign(new Error('code 14'), {
        code: 14,
        details: 'connection refused',
      }),
    });
    expect(() => mapConnectionError(failed)).toThrow(
      expect.objectContaining({
        name: 'ServiceUnavailableError',
        message: 'Temporal is not reachable',
      }),
    );
    expect(() => mapConnectionError(new Error('timed out'))).toThrow(
      expect.objectContaining({
        name: 'ServiceUnavailableError',
        message: 'Temporal is not reachable',
      }),
    );
  });
});

describe('mapCommandError', () => {
  it.each([
    // A workflow ID that is taken, or a workflow that is not running.
    [6, 'ConflictError'],
    [9, 'ConflictError'],
    [4, 'ServiceUnavailableError'],
    [5, 'NotFoundError'],
    [3, 'InputError'],
    [14, 'ServiceUnavailableError'],
    [7, 'ServiceUnavailableError'],
    [16, 'ServiceUnavailableError'],
    [8, 'ServiceUnavailableError'],
  ])('maps gRPC code %i to %s', (code, name) => {
    expect(() => mapCommandError(grpc(code))).toThrow(
      expect.objectContaining({ name }),
    );
  });

  it('reads the gRPC error that the schedule client wraps', () => {
    const wrapped = new ServiceError('Failed to pause schedule', {
      cause: Object.assign(new Error('code 9'), {
        code: 9,
        details: 'already paused',
      }),
    });
    expect(() => mapCommandError(wrapped)).toThrow(
      expect.objectContaining({
        name: 'ConflictError',
        message: 'The resource is not in a state that allows this',
      }),
    );
    expect(() =>
      mapCommandError(new ScheduleNotFoundError('not found', 'nightly')),
    ).toThrow(expect.objectContaining({ name: 'NotFoundError' }));
  });

  it('keeps other errors', () => {
    const error = grpc(13);
    expect(() => mapCommandError(error)).toThrow(error);
  });
});

const NO_WORKER = 'No worker answered in time';

/** A gRPC error in the shape the workflow service throws. */
const grpcStatus = (code: number, status: string, details: string) =>
  Object.assign(new Error(`${code} ${status}: ${details}`), { code, details });

describe('mapQueryError', () => {
  it('maps a stopped worker to 503 and does not repeat what Temporal said', () => {
    // Matching: FailedPrecondition when no poller was seen within its window.
    const error = grpcStatus(
      9,
      'FAILED_PRECONDITION',
      'no poller seen for task queue recently, worker may be down',
    );
    let thrown: unknown;
    try {
      mapQueryError(error);
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toEqual(
      expect.objectContaining({
        name: 'ServiceUnavailableError',
        message: NO_WORKER,
      }),
    );
    expect((thrown as Error).message).not.toContain('poller');
    expect((thrown as Error).message).not.toContain('task queue');
  });

  it('maps a drained deployment version with no pollers to 503', () => {
    const version = 'orders-build-42';
    const error = grpcStatus(
      9,
      'FAILED_PRECONDITION',
      `You are trying to query a closed Workflow that is PINNED to Worker Deployment Version ${version}, but ${version} is drained and has no pollers to answer the query.`,
    );
    let thrown: unknown;
    try {
      mapQueryError(error);
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toEqual(
      expect.objectContaining({
        name: 'ServiceUnavailableError',
        message: NO_WORKER,
      }),
    );
    expect((thrown as Error).message).not.toContain(version);
  });

  it('maps a task queue that has never had a worker to 503', () => {
    // The server answers this DeadlineExceeded, about 30 seconds in, when the
    // workflow has never completed a workflow task.
    const error = grpcStatus(
      4,
      'DEADLINE_EXCEEDED',
      'query timed out before a worker could process it',
    );
    expect(() => mapQueryError(error)).toThrow(
      expect.objectContaining({
        name: 'ServiceUnavailableError',
        message: NO_WORKER,
      }),
    );
  });

  it('keeps a deadline of a query as 503', () => {
    expect(() => mapQueryError(grpc(4))).toThrow(
      expect.objectContaining({
        name: 'ServiceUnavailableError',
        message: NO_WORKER,
      }),
    );
  });

  it('keeps a failed query handler as 400', () => {
    const error = grpcStatus(3, 'INVALID_ARGUMENT', 'handler says no');
    let thrown: unknown;
    try {
      mapQueryError(error);
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toEqual(
      expect.objectContaining({
        name: 'InputError',
        message: 'The workflow failed the query',
      }),
    );
    expect((thrown as Error).message).not.toContain('handler says no');
  });

  it('keeps a FailedPrecondition that is not a missing worker as 409', () => {
    // A workflow task that keeps failing. Not a missing worker.
    const failedTask = grpcStatus(
      9,
      'FAILED_PRECONDITION',
      'Unable to query workflow due to Workflow Task in failed state.',
    );
    expect(() => mapQueryError(failedTask)).toThrow(
      expect.objectContaining({
        name: 'ConflictError',
        message: 'The workflow rejected the query',
      }),
    );
    // A workflow task that is not scheduled yet (backoff), also not a missing worker.
    const notScheduled = grpcStatus(
      9,
      'FAILED_PRECONDITION',
      'Workflow task is not scheduled yet.',
    );
    expect(() => mapQueryError(notScheduled)).toThrow(
      expect.objectContaining({
        name: 'ConflictError',
        message: 'The workflow rejected the query',
      }),
    );
  });
});

describe('mapChainCommandError', () => {
  it('maps gRPC NOT_FOUND for an already completed chain to ConflictError', () => {
    const error = Object.assign(new Error('code 5'), {
      code: 5,
      details: 'workflow execution already completed',
    });
    expect(() => mapChainCommandError('wf-1', error)).toThrow(
      expect.objectContaining({
        name: 'ConflictError',
        message: 'Workflow wf-1 has already ended',
      }),
    );
  });

  it('maps gRPC NOT_FOUND for a different chain to ConflictError', () => {
    const error = Object.assign(new Error('code 5'), {
      code: 5,
      details: 'workflow execution not found',
    });
    expect(() => mapChainCommandError('wf-1', error)).toThrow(
      expect.objectContaining({
        name: 'ConflictError',
        message: 'Workflow wf-1 now belongs to a different execution chain',
      }),
    );
  });

  it('falls back to mapCommandError for non-NOT_FOUND errors', () => {
    expect(() => mapChainCommandError('wf-1', grpc(9))).toThrow(
      expect.objectContaining({ name: 'ConflictError' }),
    );
    expect(() => mapChainCommandError('wf-1', grpc(14))).toThrow(
      expect.objectContaining({ name: 'ServiceUnavailableError' }),
    );
    const other = grpc(13);
    expect(() => mapChainCommandError('wf-1', other)).toThrow(other);
  });
});

describe('mapPauseError', () => {
  const supported =
    'Temporal Server does not support workflow pause, or frontend.WorkflowPauseEnabled is off. Workflow pause needs Temporal Server 1.30 or newer with that dynamic config enabled.';

  function thrown(error: unknown): Error {
    try {
      mapPauseError(error);
    } catch (e) {
      return e as Error;
    }
    throw new Error('mapPauseError did not throw');
  }

  it('maps UNIMPLEMENTED to NotImplementedError and drops the namespace', () => {
    const error = thrown(
      Object.assign(
        new Error(
          '12 UNIMPLEMENTED: workflow pause is not enabled for namespace: secret-ns',
        ),
        {
          code: 12,
          details: 'workflow pause is not enabled for namespace: secret-ns',
        },
      ),
    );
    expect(error).toBeInstanceOf(NotImplementedError);
    expect(error.message).toBe(supported);
    expect(error.message).not.toContain('secret-ns');
    expect(error).not.toBeInstanceOf(ServiceUnavailableError);
  });

  it.each([
    'workflow pause is not enabled',
    'frontend.WorkflowPauseEnabled is disabled',
  ])('maps a flag-off FAILED_PRECONDITION (%s) to 501, not 503', details => {
    const error = thrown(
      Object.assign(new Error(details), { code: 9, details }),
    );
    expect(error).toBeInstanceOf(NotImplementedError);
    expect(error.message).toBe(supported);
    expect(error).not.toBeInstanceOf(ServiceUnavailableError);
  });

  it.each([
    'no poller seen for task queue recently, worker may be down',
    'has no pollers to answer the query',
    'workflow is already paused.',
    'workflow is not paused.',
  ])('maps FAILED_PRECONDITION (%s) to 409, not 503', details => {
    const error = thrown(
      Object.assign(new Error(details), { code: 9, details }),
    );
    expect(error).toBeInstanceOf(ConflictError);
    expect(error.name).toBe('ConflictError');
    expect(error).not.toBeInstanceOf(ServiceUnavailableError);
  });
});
