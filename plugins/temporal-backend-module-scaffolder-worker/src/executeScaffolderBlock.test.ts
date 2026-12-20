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
import * as http from 'node:http';
import * as os from 'node:os';
import * as path from 'node:path';
import { mockCredentials, mockServices } from '@backstage/backend-test-utils';
import type { ActionsService } from '@backstage/backend-plugin-api/alpha';
import { ConfigReader } from '@backstage/config';
import { NotFoundError } from '@backstage/errors';
import { ScmIntegrations } from '@backstage/integration';
import { catalogServiceMock } from '@backstage/plugin-catalog-node/testUtils';
import {
  createCatalogRegisterAction,
  createFetchTemplateAction,
} from '@backstage/plugin-scaffolder-backend';
import { createPublishGithubAction } from '@backstage/plugin-scaffolder-backend-module-github';
import {
  createTemplateAction,
  type TemplateAction,
} from '@backstage/plugin-scaffolder-node';
import { ApplicationFailure, CancelledFailure } from '@temporalio/activity';
import {
  computeScaffolderBlockHash,
  findTemporalTemplateScaffolderBlock,
  TEMPORAL_TEMPLATE_API_VERSION,
  TEMPORAL_TEMPLATE_KIND,
  type TemporalTemplateEntityV1alpha1,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import {
  type ActivityContextLike,
  createExecuteScaffolderBlockActivity,
  type ExecuteScaffolderBlockInput,
} from './executeScaffolderBlock';

function makeTemplate(
  overrides?: Partial<TemporalTemplateEntityV1alpha1['spec']>,
  annotations?: Record<string, string>,
): TemporalTemplateEntityV1alpha1 {
  return {
    apiVersion: TEMPORAL_TEMPLATE_API_VERSION,
    kind: TEMPORAL_TEMPLATE_KIND,
    metadata: {
      name: 'demo-service',
      namespace: 'default',
      ...(annotations ? { annotations } : {}),
    },
    spec: {
      owner: 'group:default/platform',
      type: 'service',
      namespace: 'default',
      taskQueue: 'platform-workflows',
      scaffolderExecution: 'in-process',
      activityTaskQueue: 'backstage-scaffolder-worker',
      workflowType: 'demoService',
      parameters: [
        {
          title: 'Service details',
          required: ['name'],
          properties: {
            name: { type: 'string', minLength: 1 },
            repoUrl: { type: 'string' },
          },
        },
      ],
      do: [
        {
          scaffold: {
            scaffolder: {
              steps: [
                {
                  id: 'write',
                  action: 'test:write-file',
                  input: {
                    filename: 'hello.txt',
                    content:
                      'Hello ${{ parameters.name }} approved by ${{ steps.approval.output.approvedBy }}',
                  },
                },
                {
                  id: 'read',
                  action: 'test:read-file',
                  input: {
                    filename: '${{ steps.write.output.writtenFile }}',
                  },
                },
              ],
              output: {
                greeting: '${{ steps.read.output.contents }}',
                serviceName: '${{ parameters.name }}',
              },
            },
          },
        },
      ],
      ...overrides,
    },
  };
}

function makeActivityContext(options?: {
  workflowType?: string;
  namespace?: string;
  heartbeatDetails?: unknown;
  abortController?: AbortController;
  cancellationDetails?: ActivityContextLike['cancellationDetails'];
}) {
  const abortController = options?.abortController ?? new AbortController();
  const heartbeats: unknown[] = [];
  const ctx: ActivityContextLike = {
    info: {
      activityId: 'act-1',
      namespace: options?.namespace ?? 'default',
      workflowNamespace: options?.namespace ?? 'default',
      workflowType: options?.workflowType ?? 'demoService',
      workflowExecution: { workflowId: 'wf-1', runId: 'run-1' },
      heartbeatDetails: options?.heartbeatDetails,
    },
    cancellationSignal: abortController.signal,
    cancellationDetails: options?.cancellationDetails,
    heartbeat(details?: unknown) {
      heartbeats.push(structuredClone(details));
    },
  };
  return { ctx, heartbeats, abortController };
}

function blockInputFor(
  template: TemporalTemplateEntityV1alpha1,
  blockId: string,
  values: Record<string, any> = { name: 'orders' },
  stepOutputs?: Record<string, any>,
): ExecuteScaffolderBlockInput {
  const block = findTemporalTemplateScaffolderBlock(template, blockId)!;
  return {
    templateRef: `temporaltemplate:${
      template.metadata.namespace ?? 'default'
    }/${template.metadata.name}`,
    blockId,
    blockHash: computeScaffolderBlockHash(block),
    values,
    ...(stepOutputs ? { stepOutputs } : {}),
  };
}

describe('createExecuteScaffolderBlockActivity', () => {
  it('runs steps sequentially in a shared workspace, returns block output, cleans up the workspace, and does not double-evaluate substituted values', async () => {
    const template = makeTemplate();
    const order: string[] = [];
    const seenWorkspaces: string[] = [];
    let observedSecrets: unknown;

    const writeAction = createTemplateAction({
      id: 'test:write-file',
      handler: async ctx => {
        order.push('write');
        seenWorkspaces.push(ctx.workspacePath);
        observedSecrets = ctx.secrets;
        const filename = String(ctx.input.filename);
        await fs.writeFile(
          path.join(ctx.workspacePath, filename),
          String(ctx.input.content),
          'utf8',
        );
        ctx.output('writtenFile', filename);
      },
    });
    const readAction = createTemplateAction({
      id: 'test:read-file',
      handler: async ctx => {
        order.push('read');
        seenWorkspaces.push(ctx.workspacePath);
        const contents = await fs.readFile(
          path.join(ctx.workspacePath, String(ctx.input.filename)),
          'utf8',
        );
        ctx.output('contents', contents);
      },
    });

    const { ctx } = makeActivityContext();
    const activity = createExecuteScaffolderBlockActivity({
      catalog: catalogServiceMock({ entities: [template] }),
      auth: mockServices.auth(),
      logger: mockServices.logger.mock(),
      actionsById: new Map<string, TemplateAction<any, any, any>>([
        [writeAction.id, writeAction],
        [readAction.id, readAction],
      ]),
      allowedActions: new Set(['test:write-file', 'test:read-file']),
      defaultNamespace: 'default',
      heartbeatIntervalMs: 60_000,
      getActivityContext: () => ctx,
    });

    // Pass a value containing `${{ ... }}` to verify single-pass substitution.
    const output = await activity(
      blockInputFor(
        template,
        'scaffold',
        { name: '${{ parameters.injected }}' },
        { approval: { approvedBy: 'alice' } },
      ),
    );

    expect(order).toEqual(['write', 'read']);
    expect(seenWorkspaces).toHaveLength(2);
    expect(seenWorkspaces[0]).toBe(seenWorkspaces[1]);
    expect(observedSecrets).toEqual({});
    expect(output).toEqual({
      greeting: 'Hello ${{ parameters.injected }} approved by alice',
      serviceName: '${{ parameters.injected }}',
    });

    // Workspace directory must be deleted after completion.
    await expect(fs.access(seenWorkspaces[0])).rejects.toThrow();
  });

  it('rejects every action as non-retryable when allowedActions is empty or excludes an action', async () => {
    const template = makeTemplate();
    const ran = jest.fn();
    const noopAction = createTemplateAction({
      id: 'test:write-file',
      handler: async () => {
        ran();
      },
    });
    const readAction = createTemplateAction({
      id: 'test:read-file',
      handler: async () => {
        ran();
      },
    });
    const { ctx } = makeActivityContext();

    for (const allowed of [new Set<string>(), new Set(['test:write-file'])]) {
      const activity = createExecuteScaffolderBlockActivity({
        catalog: catalogServiceMock({ entities: [template] }),
        auth: mockServices.auth(),
        logger: mockServices.logger.mock(),
        actionsById: new Map<string, TemplateAction<any, any, any>>([
          [noopAction.id, noopAction],
          [readAction.id, readAction],
        ]),
        allowedActions: allowed,
        defaultNamespace: 'default',
        heartbeatIntervalMs: 60_000,
        getActivityContext: () => ctx,
      });

      await expect(
        activity(blockInputFor(template, 'scaffold')),
      ).rejects.toMatchObject({
        name: 'ApplicationFailure',
        nonRetryable: true,
        type: 'ActionNotAllowed',
      });
    }
    expect(ran).not.toHaveBeenCalled();
  });

  it('throws non-retryable on schema violation, workflow type/namespace mismatch, and block hash mismatch', async () => {
    const template = makeTemplate();
    const noopWrite = createTemplateAction({
      id: 'test:write-file',
      handler: async () => undefined,
    });
    const noopRead = createTemplateAction({
      id: 'test:read-file',
      handler: async () => undefined,
    });

    const makeActivity = (ctx: ActivityContextLike) =>
      createExecuteScaffolderBlockActivity({
        catalog: catalogServiceMock({ entities: [template] }),
        auth: mockServices.auth(),
        logger: mockServices.logger.mock(),
        actionsById: new Map<string, TemplateAction<any, any, any>>([
          [noopWrite.id, noopWrite],
          [noopRead.id, noopRead],
        ]),
        allowedActions: new Set(['test:write-file', 'test:read-file']),
        defaultNamespace: 'default',
        heartbeatIntervalMs: 60_000,
        getActivityContext: () => ctx,
      });

    // Missing required parameter `name`.
    const { ctx: okCtx } = makeActivityContext();
    await expect(
      makeActivity(okCtx)(blockInputFor(template, 'scaffold', {})),
    ).rejects.toMatchObject({
      nonRetryable: true,
      type: 'InvalidParameters',
    });

    // Wrong workflowType.
    const { ctx: wrongWfCtx } = makeActivityContext({
      workflowType: 'otherWorkflow',
    });
    await expect(
      makeActivity(wrongWfCtx)(blockInputFor(template, 'scaffold')),
    ).rejects.toMatchObject({
      nonRetryable: true,
      type: 'WorkflowMismatch',
    });

    // Wrong namespace.
    const { ctx: wrongNsCtx } = makeActivityContext({ namespace: 'other-ns' });
    await expect(
      makeActivity(wrongNsCtx)(blockInputFor(template, 'scaffold')),
    ).rejects.toMatchObject({
      nonRetryable: true,
      type: 'WorkflowMismatch',
    });

    // Tampered / drifted blockHash (template modified after workflow started).
    const input = blockInputFor(template, 'scaffold');
    await expect(
      makeActivity(okCtx)({ ...input, blockHash: '0'.repeat(64) }),
    ).rejects.toMatchObject({
      nonRetryable: true,
      type: 'BlockHashMismatch',
    });
  });

  it('resolves relative ./skeleton paths for file-located templates using real createFetchTemplateAction', async () => {
    const fixtureRoot = await fs.mkdtemp(
      path.join(os.tmpdir(), 'temporal-file-template-'),
    );
    try {
      const skeletonDir = path.join(fixtureRoot, 'skeleton');
      await fs.mkdir(skeletonDir, { recursive: true });
      await fs.writeFile(
        path.join(skeletonDir, 'README.md'),
        '# ${{ values.serviceName }}\n',
        'utf8',
      );
      const templateFile = path.join(fixtureRoot, 'template.yaml');
      await fs.writeFile(templateFile, '# placeholder\n', 'utf8');

      const template = makeTemplate(
        {
          do: [
            {
              fetchBlock: {
                scaffolder: {
                  steps: [
                    {
                      id: 'fetch',
                      action: 'fetch:template',
                      input: {
                        url: './skeleton',
                        values: {
                          serviceName: '${{ parameters.name }}',
                        },
                      },
                    },
                    {
                      id: 'inspect',
                      action: 'test:inspect-readme',
                      input: {},
                    },
                  ],
                  output: {
                    readme: '${{ steps.inspect.output.readme }}',
                  },
                },
              },
            },
          ],
        },
        {
          'backstage.io/managed-by-location': `file:${templateFile}`,
        },
      );

      const integrations = ScmIntegrations.fromConfig(new ConfigReader({}));
      const fetchAction = createFetchTemplateAction({
        reader: mockServices.urlReader.mock(),
        integrations,
      });
      const inspectAction = createTemplateAction({
        id: 'test:inspect-readme',
        handler: async ctx => {
          const readme = await fs.readFile(
            path.join(ctx.workspacePath, 'README.md'),
            'utf8',
          );
          ctx.output('readme', readme);
        },
      });

      const { ctx } = makeActivityContext();
      const activity = createExecuteScaffolderBlockActivity({
        catalog: catalogServiceMock({ entities: [template] }),
        auth: mockServices.auth(),
        logger: mockServices.logger.mock(),
        actionsById: new Map<string, TemplateAction<any, any, any>>([
          [fetchAction.id, fetchAction],
          [inspectAction.id, inspectAction],
        ]),
        allowedActions: new Set(['fetch:template', 'test:inspect-readme']),
        defaultNamespace: 'default',
        heartbeatIntervalMs: 60_000,
        getActivityContext: () => ctx,
      });

      const out = await activity(
        blockInputFor(template, 'fetchBlock', { name: 'billing-api' }),
      );
      expect(out).toEqual({ readme: '# billing-api\n' });
    } finally {
      await fs.rm(fixtureRoot, { recursive: true, force: true });
    }
  });

  it('persists checkpoints in heartbeats so publish:github does not create the repository twice on retry', async () => {
    let createRepoCalls = 0;
    const server = http.createServer((req, res) => {
      if (req.method === 'GET' && req.url === '/users/acme') {
        res.writeHead(200, {
          'Content-Type': 'application/json',
          Connection: 'close',
        });
        res.end(JSON.stringify({ type: 'Organization', login: 'acme' }));
        return;
      }
      if (req.method === 'POST' && req.url === '/orgs/acme/repos') {
        createRepoCalls += 1;
        res.writeHead(201, {
          'Content-Type': 'application/json',
          Connection: 'close',
        });
        res.end(
          JSON.stringify({
            clone_url: `http://127.0.0.1:${
              (server.address() as { port: number }).port
            }/non-existent.git`,
            html_url: 'https://github.com/acme/orders',
            default_branch: 'main',
          }),
        );
        return;
      }
      res.writeHead(403, {
        'Content-Type': 'text/plain',
        Connection: 'close',
      });
      res.end('simulated push failure');
    });

    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as { port: number }).port;

    try {
      const config = new ConfigReader({
        integrations: {
          github: [
            {
              host: 'github.com',
              apiBaseUrl: `http://127.0.0.1:${port}`,
              token: 'fake-test-token',
            },
          ],
        },
      });
      const integrations = ScmIntegrations.fromConfig(config);
      const publishAction = createPublishGithubAction({
        integrations,
        config,
      });

      const template = makeTemplate({
        do: [
          {
            publishBlock: {
              scaffolder: {
                steps: [
                  {
                    id: 'publish',
                    action: 'publish:github',
                    input: {
                      repoUrl: '${{ parameters.repoUrl }}',
                      description: 'Orders service',
                    },
                  },
                ],
              },
            },
          },
        ],
      });

      // Attempt 1: creates the repo (checkpoint saved to heartbeat), then fails during git push.
      const attempt1 = makeActivityContext();
      const activity1 = createExecuteScaffolderBlockActivity({
        catalog: catalogServiceMock({ entities: [template] }),
        auth: mockServices.auth(),
        logger: mockServices.logger.mock(),
        actionsById: new Map<string, TemplateAction<any, any, any>>([
          [publishAction.id, publishAction],
        ]),
        allowedActions: new Set(['publish:github']),
        defaultNamespace: 'default',
        heartbeatIntervalMs: 60_000,
        getActivityContext: () => attempt1.ctx,
      });

      const input = blockInputFor(template, 'publishBlock', {
        name: 'orders',
        repoUrl: 'github.com?owner=acme&repo=orders',
      });
      await expect(activity1(input)).rejects.toThrow();
      expect(createRepoCalls).toBe(1);
      expect(attempt1.heartbeats.length).toBeGreaterThan(0);

      const lastHeartbeat = attempt1.heartbeats[
        attempt1.heartbeats.length - 1
      ] as { checkpoints: Record<string, { status: string }> };
      expect(
        lastHeartbeat.checkpoints[
          'v1.task.checkpoint.publish.create.github.repo.acme.orders'
        ]?.status,
      ).toBe('success');

      // Attempt 2: replays with heartbeatDetails -> skips repo creation!
      const attempt2 = makeActivityContext({
        heartbeatDetails: lastHeartbeat,
      });
      const activity2 = createExecuteScaffolderBlockActivity({
        catalog: catalogServiceMock({ entities: [template] }),
        auth: mockServices.auth(),
        logger: mockServices.logger.mock(),
        actionsById: new Map<string, TemplateAction<any, any, any>>([
          [publishAction.id, publishAction],
        ]),
        allowedActions: new Set(['publish:github']),
        defaultNamespace: 'default',
        heartbeatIntervalMs: 60_000,
        getActivityContext: () => attempt2.ctx,
      });

      await expect(activity2(input)).rejects.toThrow();
      expect(createRepoCalls).toBe(1);
    } finally {
      server.closeAllConnections();
      await new Promise<void>(resolve => server.close(() => resolve()));
    }
  }, 15_000);

  it('sends periodic heartbeats during long steps and records failed checkpoints', async () => {
    const template = makeTemplate({
      do: [
        {
          hbBlock: {
            scaffolder: {
              steps: [
                { id: 'slow', action: 'test:slow-checkpoint', input: {} },
              ],
            },
          },
        },
      ],
    });
    const slowAction = createTemplateAction({
      id: 'test:slow-checkpoint',
      handler: async ctx => {
        await new Promise(r => setTimeout(r, 70));
        await ctx.checkpoint({
          key: 'failing-op',
          fn: async () => {
            throw new Error('boom');
          },
        });
      },
    });
    const { ctx, heartbeats } = makeActivityContext();
    const activity = createExecuteScaffolderBlockActivity({
      catalog: catalogServiceMock({ entities: [template] }),
      auth: mockServices.auth(),
      logger: mockServices.logger.mock(),
      actionsById: new Map<string, TemplateAction<any, any, any>>([
        [slowAction.id, slowAction],
      ]),
      allowedActions: new Set(['test:slow-checkpoint']),
      defaultNamespace: 'default',
      heartbeatIntervalMs: 20,
      getActivityContext: () => ctx,
    });

    await expect(activity(blockInputFor(template, 'hbBlock'))).rejects.toThrow(
      'boom',
    );

    // Periodic timer emitted heartbeats before the checkpoint failed, and
    // the final heartbeat recorded the failed checkpoint.
    expect(heartbeats.length).toBeGreaterThanOrEqual(2);
    const last = heartbeats[heartbeats.length - 1] as {
      checkpoints: Record<string, { status: string; reason?: string }>;
    };
    expect(last.checkpoints['v1.task.checkpoint.slow.failing-op']).toEqual({
      status: 'failed',
      reason: 'boom',
    });
  });

  it('aborts the running step on workflow cancellation, but lets it finish on worker shutdown', async () => {
    const template = makeTemplate({
      do: [
        {
          longBlock: {
            scaffolder: {
              steps: [
                { id: 'step1', action: 'test:long', input: {} },
                { id: 'step2', action: 'test:after', input: {} },
              ],
            },
          },
        },
      ],
    });

    // Case 1: real workflow cancellation aborts ctx.signal immediately.
    let step1Aborted = false;
    let releaseStep1!: () => void;
    const longAction1 = createTemplateAction({
      id: 'test:long',
      handler: async ctx => {
        await new Promise<void>((resolve, reject) => {
          releaseStep1 = resolve;
          ctx.signal?.addEventListener('abort', () => {
            step1Aborted = true;
            reject(new CancelledFailure('aborted by workflow cancel'));
          });
        });
      },
    });
    const afterAction = createTemplateAction({
      id: 'test:after',
      handler: async () => undefined,
    });

    const cancelAbort = new AbortController();
    const cancelCtx: ActivityContextLike = {
      info: {
        activityId: 'act-cancel',
        namespace: 'default',
        workflowNamespace: 'default',
        workflowType: 'demoService',
        workflowExecution: { workflowId: 'wf-1', runId: 'run-1' },
      },
      cancellationSignal: cancelAbort.signal,
      cancellationDetails: { cancelRequested: true, workerShutdown: false },
      heartbeat: jest.fn(),
    };
    const cancelActivity = createExecuteScaffolderBlockActivity({
      catalog: catalogServiceMock({ entities: [template] }),
      auth: mockServices.auth(),
      logger: mockServices.logger.mock(),
      actionsById: new Map<string, TemplateAction<any, any, any>>([
        [longAction1.id, longAction1],
        [afterAction.id, afterAction],
      ]),
      allowedActions: new Set(['test:long', 'test:after']),
      defaultNamespace: 'default',
      heartbeatIntervalMs: 60_000,
      getActivityContext: () => cancelCtx,
    });

    const cancelPromise = cancelActivity(blockInputFor(template, 'longBlock'));
    await new Promise(r => setTimeout(r, 20));
    cancelAbort.abort(new CancelledFailure('CANCELLED'));
    await expect(cancelPromise).rejects.toThrow();
    expect(step1Aborted).toBe(true);
    releaseStep1?.();

    // Case 2: worker shutdown does NOT abort the in-flight step, and stops before step2 with a retryable error.
    let shutdownStep1Aborted = false;
    let step2Ran = false;
    let releaseShutdownStep1!: () => void;
    const longAction2 = createTemplateAction({
      id: 'test:long',
      handler: async ctx => {
        ctx.signal?.addEventListener('abort', () => {
          shutdownStep1Aborted = true;
        });
        await new Promise<void>(resolve => {
          releaseShutdownStep1 = resolve;
        });
      },
    });
    const afterAction2 = createTemplateAction({
      id: 'test:after',
      handler: async () => {
        step2Ran = true;
      },
    });

    const shutdownAbort = new AbortController();
    const shutdownCtx: ActivityContextLike = {
      info: {
        activityId: 'act-shutdown',
        namespace: 'default',
        workflowNamespace: 'default',
        workflowType: 'demoService',
        workflowExecution: { workflowId: 'wf-1', runId: 'run-1' },
      },
      cancellationSignal: shutdownAbort.signal,
      cancellationDetails: { workerShutdown: true, cancelRequested: false },
      heartbeat: jest.fn(),
    };
    const shutdownActivity = createExecuteScaffolderBlockActivity({
      catalog: catalogServiceMock({ entities: [template] }),
      auth: mockServices.auth(),
      logger: mockServices.logger.mock(),
      actionsById: new Map<string, TemplateAction<any, any, any>>([
        [longAction2.id, longAction2],
        [afterAction2.id, afterAction2],
      ]),
      allowedActions: new Set(['test:long', 'test:after']),
      defaultNamespace: 'default',
      heartbeatIntervalMs: 60_000,
      getActivityContext: () => shutdownCtx,
    });

    const shutdownPromise = shutdownActivity(
      blockInputFor(template, 'longBlock'),
    );
    await new Promise(r => setTimeout(r, 20));
    shutdownAbort.abort(new CancelledFailure('WORKER_SHUTDOWN'));
    await new Promise(r => setTimeout(r, 10));
    expect(shutdownStep1Aborted).toBe(false);
    releaseShutdownStep1();

    let caught: unknown;
    try {
      await shutdownPromise;
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(Error);
    expect(caught instanceof ApplicationFailure && caught.nonRetryable).toBe(
      false,
    );
    expect(step2Ran).toBe(false);

    // Case 3: if an in-flight step runs past shutdownGraceTimeMs during worker shutdown, its signal is aborted so shutdown stays bounded.
    let boundedStepAborted = false;
    const hungAction = createTemplateAction({
      id: 'test:long',
      handler: async ctx => {
        await new Promise<void>((_resolve, reject) => {
          ctx.signal?.addEventListener('abort', () => {
            boundedStepAborted = true;
            reject(new Error('aborted after shutdown grace period'));
          });
        });
      },
    });
    const boundedAbort = new AbortController();
    const boundedCtx: ActivityContextLike = {
      info: {
        activityId: 'act-bounded',
        namespace: 'default',
        workflowNamespace: 'default',
        workflowType: 'demoService',
        workflowExecution: { workflowId: 'wf-1', runId: 'run-1' },
      },
      cancellationSignal: boundedAbort.signal,
      cancellationDetails: { workerShutdown: true, cancelRequested: false },
      heartbeat: jest.fn(),
    };
    const boundedActivity = createExecuteScaffolderBlockActivity({
      catalog: catalogServiceMock({ entities: [template] }),
      auth: mockServices.auth(),
      logger: mockServices.logger.mock(),
      actionsById: new Map<string, TemplateAction<any, any, any>>([
        [hungAction.id, hungAction],
        [afterAction2.id, afterAction2],
      ]),
      allowedActions: new Set(['test:long', 'test:after']),
      defaultNamespace: 'default',
      heartbeatIntervalMs: 60_000,
      shutdownGraceTimeMs: 30,
      getActivityContext: () => boundedCtx,
    });
    const boundedPromise = boundedActivity(
      blockInputFor(template, 'longBlock'),
    );
    await new Promise(r => setTimeout(r, 10));
    boundedAbort.abort(new CancelledFailure('WORKER_SHUTDOWN'));
    await expect(boundedPromise).rejects.toThrow(/shutdown grace period/);
    expect(boundedStepAborted).toBe(true);
  });

  it('invokes allowlisted ActionsService actions and catalog:register with service credentials', async () => {
    const template = makeTemplate({
      do: [
        {
          registryBlock: {
            scaffolder: {
              steps: [
                {
                  id: 'regAction',
                  action: 'custom:echo',
                  input: { text: '${{ parameters.name }}' },
                },
                {
                  id: 'register',
                  action: 'catalog:register',
                  input: {
                    catalogInfoUrl:
                      'https://github.com/acme/orders/blob/main/catalog-info.yaml',
                  },
                },
              ],
              output: {
                echoed: '${{ steps.regAction.output.echoed }}',
              },
            },
          },
        },
      ],
    });

    const addLocation = jest.fn().mockResolvedValue({
      location: {
        id: 'loc-1',
        type: 'url',
        target: 'https://github.com/acme/orders/blob/main/catalog-info.yaml',
      },
      entities: [
        {
          apiVersion: 'backstage.io/v1alpha1',
          kind: 'Component',
          metadata: { name: 'orders', namespace: 'default' },
        },
      ],
    });
    const catalog = catalogServiceMock.mock({
      getEntityByRef: jest.fn().mockResolvedValue(template),
      addLocation,
    });
    const actionsService: ActionsService = {
      list: jest.fn().mockResolvedValue({ actions: [] }),
      invoke: jest.fn().mockImplementation(async ({ id, input }) => {
        if (id === 'custom:echo') {
          return { output: { echoed: `echo:${String(input?.text)}` } };
        }
        throw new NotFoundError(`Action ${id} not found`);
      }),
    };
    const integrations = ScmIntegrations.fromConfig(new ConfigReader({}));
    const catalogRegisterAction = createCatalogRegisterAction({
      catalog,
      integrations,
    });

    const { ctx } = makeActivityContext();
    const activity = createExecuteScaffolderBlockActivity({
      catalog,
      auth: mockServices.auth.mock({
        getOwnServiceCredentials: async () =>
          mockCredentials.service('plugin:temporal'),
      }),
      logger: mockServices.logger.mock(),
      actionsService,
      actionsById: new Map<string, TemplateAction<any, any, any>>([
        [catalogRegisterAction.id, catalogRegisterAction],
      ]),
      allowedActions: new Set(['custom:echo', 'catalog:register']),
      defaultNamespace: 'default',
      heartbeatIntervalMs: 60_000,
      getActivityContext: () => ctx,
    });

    const out = await activity(
      blockInputFor(template, 'registryBlock', { name: 'orders' }),
    );
    expect(out).toEqual({ echoed: 'echo:orders' });
    expect(actionsService.invoke).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'custom:echo',
        input: { text: 'orders' },
      }),
    );
    expect(addLocation).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'url',
        target: 'https://github.com/acme/orders/blob/main/catalog-info.yaml',
      }),
      expect.anything(),
    );
  });
});
