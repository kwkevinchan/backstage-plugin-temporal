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

import { createHash } from 'node:crypto';
import {
  computeScaffolderBlockHash,
  DEFAULT_APPROVAL_SEARCH_ATTRIBUTE,
  findTemporalTemplateScaffolderBlock,
  getTemporalWorkflowApproval,
  isTemporalTemplateEntity,
  TEMPORAL_INTERNAL_EXECUTION_ANNOTATION,
  TEMPORAL_INTERNAL_EXECUTION_TAG,
  TEMPORAL_PARENT_TEMPLATE_ANNOTATION,
  TEMPORAL_SCAFFOLDER_ACTIVITY_NAME,
  TEMPORAL_SCAFFOLDER_BLOCK_ACTIVITY_NAME,
  TEMPORAL_TEMPLATE_API_VERSION,
  TEMPORAL_TEMPLATE_KIND,
  TEMPORAL_WORKFLOW_API_VERSION,
  TEMPORAL_WORKFLOW_KIND,
  TemporalTemplateEntityV1alpha1,
  TemporalWorkflowEntityV1alpha1,
  translateTemplateExpressionsToJq,
  transpileTemporalTemplate,
} from './index';
import { sha256Hex } from './sha256';
import { walkDefinitionTasks } from './zigflowDefinition';

describe('getTemporalWorkflowApproval', () => {
  const baseWorkflow: TemporalWorkflowEntityV1alpha1 = {
    apiVersion: TEMPORAL_WORKFLOW_API_VERSION,
    kind: TEMPORAL_WORKFLOW_KIND,
    metadata: { name: 'prod-service-approval', namespace: 'default' },
    spec: {
      owner: 'group:default/platform',
      workflowType: 'prodServiceApproval',
      taskQueue: 'platform-approvals',
    },
  };

  it('returns undefined when spec.approval is absent or entity is not TemporalWorkflow', () => {
    expect(getTemporalWorkflowApproval(baseWorkflow)).toBeUndefined();
    expect(
      getTemporalWorkflowApproval({
        apiVersion: 'backstage.io/v1alpha1',
        kind: 'Component',
        metadata: { name: 'orders' },
        spec: {
          approval: {
            approve: { kind: 'signal', name: 'a' },
            reject: { kind: 'signal', name: 'r' },
          },
        },
      }),
    ).toBeUndefined();
  });

  it('defaults searchAttribute to ApprovalPending and preserves single-decision args', () => {
    const dual = getTemporalWorkflowApproval({
      ...baseWorkflow,
      spec: {
        ...baseWorkflow.spec,
        approval: {
          summaryQuery: 'getSummary',
          approve: { kind: 'signal', name: 'approve' },
          reject: { kind: 'signal', name: 'reject' },
        },
      },
    });
    expect(dual).toEqual({
      searchAttribute: DEFAULT_APPROVAL_SEARCH_ATTRIBUTE,
      summaryQuery: 'getSummary',
      approve: { kind: 'signal', name: 'approve' },
      reject: { kind: 'signal', name: 'reject' },
    });

    const single = getTemporalWorkflowApproval({
      ...baseWorkflow,
      spec: {
        ...baseWorkflow.spec,
        approval: {
          searchAttribute: 'ReviewPending',
          approvers: [
            ' group:default/platform-approvers ',
            'user:default/alice',
            'group:default/platform-approvers',
          ],
          approve: { kind: 'update', name: 'decide', args: { approved: true } },
          reject: { kind: 'update', name: 'decide', args: { approved: false } },
        },
      },
    });
    expect(single).toEqual({
      searchAttribute: 'ReviewPending',
      approvers: ['group:default/platform-approvers', 'user:default/alice'],
      approve: { kind: 'update', name: 'decide', args: { approved: true } },
      reject: { kind: 'update', name: 'decide', args: { approved: false } },
    });
  });
});

describe('translateTemplateExpressionsToJq', () => {
  it('translates standalone parameter and step expressions to CNCF jq syntax', () => {
    expect(translateTemplateExpressionsToJq('${{ parameters.name }}')).toBe(
      '${ $input.name }',
    );
    expect(
      translateTemplateExpressionsToJq(
        '${{ steps.waitForApproval.output.approvedBy }}',
      ),
    ).toBe('${ $data.waitForApproval.approvedBy }');
    expect(
      translateTemplateExpressionsToJq('${{ steps.waitForApproval.output }}'),
    ).toBe('${ $data.waitForApproval }');
  });

  it('translates multi-expression strings without greedy swallowing', () => {
    expect(
      translateTemplateExpressionsToJq(
        '${{ parameters.first }}-${{ parameters.last }}',
      ),
    ).toBe('${ "\\($input.first)-\\($input.last)" }');
    expect(
      translateTemplateExpressionsToJq(
        'Service ${{ parameters.name }} approved by ${{ steps.review.output.approver }}',
      ),
    ).toBe(
      '${ "Service \\($input.name) approved by \\($data.review.approver)" }',
    );
    expect(translateTemplateExpressionsToJq('${ $input.alreadyJq }')).toBe(
      '${ $input.alreadyJq }',
    );
  });

  it('quotes hyphenated identifiers in jq and rejects unsupported bracket syntax', () => {
    expect(
      translateTemplateExpressionsToJq(
        '${{ steps.wait-approval.output.approved-by }}',
      ),
    ).toBe('${ $data["wait-approval"]["approved-by"] }');
    expect(translateTemplateExpressionsToJq('${{ parameters.repo-url }}')).toBe(
      '${ $input["repo-url"] }',
    );
    expect(() =>
      translateTemplateExpressionsToJq("${{ steps['wait'].output.by }}"),
    ).toThrow(/Unsupported bracket expression/);
    expect(() =>
      translateTemplateExpressionsToJq("${{ parameters['name'] }}"),
    ).toThrow(/Unsupported bracket expression/);
  });
});

describe('transpileTemporalTemplate', () => {
  const sampleTemplate: TemporalTemplateEntityV1alpha1 = {
    apiVersion: TEMPORAL_TEMPLATE_API_VERSION,
    kind: TEMPORAL_TEMPLATE_KIND,
    metadata: {
      name: 'prod-service-request',
      namespace: 'default',
      title: 'Production Service Request',
      description: 'Request a production service with approval',
      tags: ['recommended'],
    },
    spec: {
      owner: 'group:default/platform',
      type: 'service',
      namespace: 'prod',
      taskQueue: 'platform-approvals',
      activityTaskQueue: 'scaffolder-activities',
      workflowType: 'prodServiceRequest',
      definitionTarget: './prod-service-request.zigflow.yaml',
      parameters: [
        {
          title: 'Service details',
          required: ['name', 'repoUrl'],
          properties: {
            name: { type: 'string', title: 'Service name' },
            repoUrl: {
              type: 'string',
              title: 'Repository',
              'ui:field': 'RepoUrlPicker',
            },
          },
        },
      ],
      do: [
        {
          waitForApproval: {
            listen: {
              to: {
                any: [
                  { with: { id: 'approve', type: 'signal' } },
                  { with: { id: 'reject', type: 'signal' } },
                ],
              },
            },
            export: {
              as: {
                approvedBy: '${{ steps.waitForApproval.output.approvedBy }}',
              },
            },
          },
        },
        {
          createRepo: {
            scaffolder: {
              steps: [
                {
                  id: 'fetch',
                  action: 'fetch:template',
                  input: {
                    url: './skeleton',
                    values: {
                      name: '${{ parameters.name }}',
                      approvedBy:
                        '${{ steps.waitForApproval.output.approvedBy }}',
                    },
                  },
                },
                {
                  id: 'publish',
                  action: 'publish:github',
                  input: {
                    repoUrl: '${{ parameters.repoUrl }}',
                    description: 'Built from ${{ steps.fetch.output.path }}',
                  },
                },
              ],
              output: {
                repoUrl: '${{ steps.publish.output.remoteUrl }}',
              },
            },
            export: {
              as: {
                repoUrl: '${{ steps.createRepo.output.repoUrl }}',
              },
            },
          },
        },
        {
          waitObservation: {
            wait: { hours: 1 },
          },
        },
        {
          registerCatalog: {
            scaffolder: {
              steps: [
                {
                  id: 'register',
                  action: 'catalog:register',
                  input: {
                    repoContentsUrl: '${{ steps.createRepo.output.repoUrl }}',
                  },
                },
              ],
            },
          },
        },
      ],
    },
  };

  it('recognizes TemporalTemplate entities and emits request, execution, workflow, and Zigflow artifacts', () => {
    expect(isTemporalTemplateEntity(sampleTemplate)).toBe(true);
    const result = transpileTemporalTemplate(sampleTemplate);

    // 1. Template 1 (user-facing request template)
    expect(result.requestTemplate.apiVersion).toBe(
      'scaffolder.backstage.io/v1beta3',
    );
    expect(result.requestTemplate.kind).toBe('Template');
    expect(result.requestTemplate.metadata.name).toBe('prod-service-request');
    expect((result.requestTemplate.spec as any).steps).toEqual([
      {
        id: 'start',
        name: 'Start Temporal workflow',
        action: 'temporal:workflow:start',
        input: {
          entityRef: 'temporalworkflow:default/prod-service-request',
          args: '${{ parameters }}',
        },
      },
    ]);
    expect(
      (result.requestTemplate.spec as any).output.temporalWorkflowUrl,
    ).toBe('${{ steps.start.output.workflowUrl }}');

    // 2. Template 2+ (hidden internal-only execution templates)
    expect(result.executionTemplates).toHaveLength(2);
    const [exec1, exec2] = result.executionTemplates;
    expect(exec1.metadata.name).toBe('prod-service-request--exec-createrepo');
    expect(exec1.metadata.tags).toContain(TEMPORAL_INTERNAL_EXECUTION_TAG);
    expect(exec1.metadata.annotations).toMatchObject({
      [TEMPORAL_INTERNAL_EXECUTION_ANNOTATION]: 'true',
      [TEMPORAL_PARENT_TEMPLATE_ANNOTATION]:
        'temporaltemplate:default/prod-service-request',
    });
    const exec1Props = (exec1.spec as any).parameters[0].properties;
    expect(exec1Props.name).toEqual({ type: 'string', title: 'Service name' });
    expect(exec1Props.repoUrl).toEqual({ type: 'string', title: 'Repository' });
    expect(exec1Props.__step_waitForApproval_approvedBy).toEqual({});
    expect((exec1.spec as any).steps[0].input.values).toEqual({
      name: '${{ parameters.name }}',
      approvedBy: '${{ parameters.__step_waitForApproval_approvedBy }}',
    });
    expect((exec1.spec as any).steps[1].input.description).toBe(
      'Built from ${{ steps.fetch.output.path }}',
    );

    expect(exec2.metadata.name).toBe(
      'prod-service-request--exec-registercatalog',
    );
    expect((exec2.spec as any).steps[0].input.repoContentsUrl).toBe(
      '${{ parameters.__step_createRepo_repoUrl }}',
    );

    // 3. TemporalWorkflow entity with auto-derived spec.approval and spec.definition
    expect(result.workflowEntity.kind).toBe(TEMPORAL_WORKFLOW_KIND);
    expect(result.workflowEntity.spec).toMatchObject({
      owner: 'group:default/platform',
      workflowType: 'prodServiceRequest',
      taskQueue: 'platform-approvals',
      namespace: 'prod',
      definition: {
        format: 'serverless-workflow',
        target: './prod-service-request.zigflow.yaml',
      },
      approval: {
        searchAttribute: DEFAULT_APPROVAL_SEARCH_ATTRIBUTE,
        approve: { kind: 'signal', name: 'approve' },
        reject: { kind: 'signal', name: 'reject' },
      },
    });

    // 4. Pure CNCF Serverless Workflow 1.0 (.zigflow.yaml) document with Zigflow 0.18 header
    expect(result.zigflowDocument.document).toEqual({
      dsl: '1.0.0',
      taskQueue: 'platform-approvals',
      workflowType: 'prodServiceRequest',
      version: '1.0.0',
      title: 'Production Service Request',
      summary: 'Request a production service with approval',
    });
    const doList = result.zigflowDocument.do as any[];
    expect(doList).toHaveLength(5);
    expect(doList[0].waitForApproval.metadata).toEqual({
      searchAttributes: {
        ApprovalPending: { type: 'bool', value: true },
      },
    });
    expect(doList[0].waitForApproval.export).toEqual({
      as: { approvedBy: '${ $data.waitForApproval.approvedBy }' },
    });
    expect(doList[1].clearApprovalPending).toEqual({
      metadata: {
        searchAttributes: {
          ApprovalPending: { type: 'bool', value: false },
        },
      },
      set: {
        approvalPending: false,
      },
    });
    expect(doList[2].createRepo).toEqual({
      call: 'activity',
      with: {
        name: TEMPORAL_SCAFFOLDER_ACTIVITY_NAME,
        taskQueue: 'scaffolder-activities',
        arguments: [
          {
            templateRef:
              'template:default/prod-service-request--exec-createrepo',
            values: {
              name: '${ $input.name }',
              repoUrl: '${ $input.repoUrl }',
              __step_waitForApproval_approvedBy:
                '${ $data.waitForApproval.approvedBy }',
            },
          },
        ],
      },
      export: {
        as: { repoUrl: '${ $data.createRepo.repoUrl }' },
      },
    });
    expect(doList[3].waitObservation).toEqual({ wait: { hours: 1 } });
    expect(doList[4].registerCatalog.with.arguments[0]).toEqual({
      templateRef:
        'template:default/prod-service-request--exec-registercatalog',
      values: {
        __step_createRepo_repoUrl: '${ $data.createRepo.repoUrl }',
      },
    });

    // Compatible with Zigflow Definition tab task walker
    const visited: string[] = [];
    walkDefinitionTasks(result.zigflowDocument, visit => {
      visited.push(visit.name);
    });
    expect(visited).toEqual([
      'waitForApproval',
      'clearApprovalPending',
      'createRepo',
      'waitObservation',
      'registerCatalog',
    ]);
  });

  it('truncates long execution template names to <= 63 chars with deterministic hash', () => {
    const longName = 'a'.repeat(60);
    const result = transpileTemporalTemplate({
      ...sampleTemplate,
      metadata: { ...sampleTemplate.metadata, name: longName },
    });
    for (const exec of result.executionTemplates) {
      expect(exec.metadata.name.length).toBeLessThanOrEqual(63);
    }
    expect(result.executionTemplates[0].metadata.name).not.toBe(
      result.executionTemplates[1].metadata.name,
    );
  });

  it('does not derive approval from to.one and throws on bracket syntax inside scaffolder blocks', () => {
    const oneOnly = transpileTemporalTemplate({
      ...sampleTemplate,
      spec: {
        ...sampleTemplate.spec,
        do: [
          {
            wait: {
              listen: {
                to: { one: { with: { id: 'approve', type: 'signal' } } },
              },
            },
          },
        ],
      },
    });
    expect(oneOnly.workflowEntity.spec.approval).toBeUndefined();
    expect(oneOnly.zigflowDocument.do).toHaveLength(1);

    expect(() =>
      transpileTemporalTemplate({
        ...sampleTemplate,
        spec: {
          ...sampleTemplate.spec,
          do: [
            {
              badStep: {
                scaffolder: {
                  steps: [
                    {
                      id: 's1',
                      action: 'debug:log',
                      input: { message: "${{ steps['prev'].output.x }}" },
                    },
                  ],
                },
              },
            },
          ],
        },
      }),
    ).toThrow(/Unsupported bracket expression/);
  });

  it('uses custom searchAttribute, respects author-declared searchAttributes, and forwards static/dynamic approvers', () => {
    const custom = transpileTemporalTemplate({
      ...sampleTemplate,
      spec: {
        ...sampleTemplate.spec,
        approval: {
          searchAttribute: 'SecReviewPending',
          approvers: [
            'group:default/sec-reviewers',
            '${{ parameters.extraApprover }}',
          ],
          approve: { kind: 'signal', name: 'approve' },
          reject: { kind: 'signal', name: 'reject' },
        },
      },
    });
    const customDo = custom.zigflowDocument.do as any[];
    expect(customDo[0].waitForApproval.metadata.searchAttributes).toEqual({
      SecReviewPending: { type: 'bool', value: true },
    });
    expect(customDo[1].clearApprovalPending.metadata.searchAttributes).toEqual({
      SecReviewPending: { type: 'bool', value: false },
    });
    // Template 1 forwards both static and dynamic approvers to temporal:workflow:start
    expect(
      (custom.requestTemplate.spec as any).steps[0].input.approvers,
    ).toEqual([
      'group:default/sec-reviewers',
      '${{ parameters.extraApprover }}',
    ]);
    // Static TemporalWorkflow entity keeps only static approvers (omits ${{ ... }})
    expect(custom.workflowEntity.spec.approval?.approvers).toEqual([
      'group:default/sec-reviewers',
    ]);

    // Escape hatch: if the author already declared ApprovalPending in metadata.searchAttributes, do not overwrite or insert clearApprovalPending
    const manual = transpileTemporalTemplate({
      ...sampleTemplate,
      spec: {
        ...sampleTemplate.spec,
        do: [
          {
            waitForApproval: {
              metadata: {
                searchAttributes: {
                  ApprovalPending: { type: 'bool', value: true },
                },
              },
              listen: {
                to: {
                  any: [
                    { with: { id: 'approve', type: 'signal' } },
                    { with: { id: 'reject', type: 'signal' } },
                  ],
                },
              },
            },
          },
        ],
      },
    });
    expect(manual.zigflowDocument.do).toHaveLength(1);
  });

  it('moves then from approval listen onto clearApprovalPending and clears ApprovalPending in catch.do for try/catch', () => {
    const withThen = transpileTemporalTemplate({
      ...sampleTemplate,
      spec: {
        ...sampleTemplate.spec,
        do: [
          {
            waitForApproval: {
              listen: {
                to: {
                  any: [
                    { with: { id: 'approve', type: 'signal' } },
                    { with: { id: 'reject', type: 'signal' } },
                  ],
                },
              },
              then: 'checkApproval',
            },
          },
          {
            checkApproval: {
              set: { done: true },
            },
          },
        ],
      },
    });
    const withThenDo = withThen.zigflowDocument.do as any[];
    expect(withThenDo[0].waitForApproval.then).toBeUndefined();
    expect(withThenDo[1].clearApprovalPending.then).toBe('checkApproval');
    expect(
      withThenDo[1].clearApprovalPending.metadata.searchAttributes
        .ApprovalPending,
    ).toEqual({ type: 'bool', value: false });

    const withTryCatch = transpileTemporalTemplate({
      ...sampleTemplate,
      spec: {
        ...sampleTemplate.spec,
        do: [
          {
            guardedApproval: {
              try: [
                {
                  waitForApproval: {
                    metadata: { timeout: '24h' },
                    listen: {
                      to: {
                        any: [
                          { with: { id: 'approve', type: 'signal' } },
                          { with: { id: 'reject', type: 'signal' } },
                        ],
                      },
                    },
                  },
                },
              ],
              catch: {
                do: [{ autoReject: { set: { timedOut: true } } }],
              },
            },
          },
        ],
      },
    });
    const guarded = (withTryCatch.zigflowDocument.do as any[])[0]
      .guardedApproval;
    expect(guarded.try).toHaveLength(2);
    expect(guarded.try[1].clearApprovalPending).toBeDefined();
    expect(guarded.catch.do).toHaveLength(2);
    expect(
      guarded.catch.do[0].clearApprovalPending2.metadata.searchAttributes
        .ApprovalPending,
    ).toEqual({ type: 'bool', value: false });
    expect(guarded.catch.do[1].autoReject).toEqual({ set: { timedOut: true } });
  });

  it('keeps bracket access to steps inside the same scaffolder block', () => {
    const { executionTemplates } = transpileTemporalTemplate({
      ...sampleTemplate,
      spec: {
        ...sampleTemplate.spec,
        do: [
          {
            publishStep: {
              scaffolder: {
                steps: [
                  { id: 'fetch-base', action: 'fetch:plain', input: {} },
                  {
                    id: 'publish',
                    action: 'debug:log',
                    input: {
                      message: "${{ steps['fetch-base'].output.remoteUrl }}",
                    },
                  },
                ],
              },
            },
          },
        ],
      },
    });
    expect(JSON.stringify(executionTemplates)).toContain(
      "${{ steps['fetch-base'].output.remoteUrl }}",
    );
  });

  it('forwards spec.approval.notifyApprovers: false to the start step and TemporalWorkflow', () => {
    const { workflowEntity, requestTemplate } = transpileTemporalTemplate({
      ...sampleTemplate,
      spec: {
        ...sampleTemplate.spec,
        approval: {
          approvers: ['group:default/sre'],
          notifyApprovers: false,
          approve: { kind: 'update', name: 'approve' },
          reject: { kind: 'update', name: 'reject' },
        },
      },
    });
    expect((workflowEntity.spec as any).approval.notifyApprovers).toBe(false);
    expect((requestTemplate.spec as any).steps[0].input.notifyApprovers).toBe(
      false,
    );
  });

  describe('in-process scaffolderExecution mode', () => {
    const inProcessTemplate: TemporalTemplateEntityV1alpha1 = {
      ...sampleTemplate,
      spec: {
        ...sampleTemplate.spec,
        scaffolderExecution: 'in-process',
        activityTaskQueue: 'backstage-scaffolder-worker',
      },
    };

    it('matches node:crypto sha256 for ASCII, empty, and multibyte strings', () => {
      for (const value of [
        '',
        'abc',
        'hello world',
        '測試中文與 emoji 🚀 in-process hash',
        'a'.repeat(200),
      ]) {
        expect(sha256Hex(value)).toBe(
          createHash('sha256').update(value, 'utf8').digest('hex'),
        );
      }
    });

    it('emits zero hidden execution templates and calls executeScaffolderBlock with blockHash and taskQueue', () => {
      const result = transpileTemporalTemplate(inProcessTemplate);
      expect(result.executionTemplates).toEqual([]);
      expect(result.requestTemplate.kind).toBe('Template');
      expect(result.workflowEntity.kind).toBe('TemporalWorkflow');

      const tasks = result.zigflowDocument.do as any[];
      const createRepoTask = tasks.find(t => 'createRepo' in t).createRepo;
      expect(createRepoTask.call).toBe('activity');
      expect(createRepoTask.with.name).toBe(
        TEMPORAL_SCAFFOLDER_BLOCK_ACTIVITY_NAME,
      );
      expect(createRepoTask.with.taskQueue).toBe('backstage-scaffolder-worker');
      // Zigflow expects duration objects, not strings such as '15m'.
      expect(createRepoTask.metadata.activityOptions).toEqual({
        startToCloseTimeout: { minutes: 15 },
        heartbeatTimeout: { seconds: 60 },
        retryPolicy: { maximumAttempts: 3 },
      });

      const block = findTemporalTemplateScaffolderBlock(
        inProcessTemplate,
        'createRepo',
      );
      expect(block).toBeDefined();
      const expectedHash = computeScaffolderBlockHash(block!);
      expect(createRepoTask.with.arguments).toEqual([
        {
          templateRef: 'temporaltemplate:default/prod-service-request',
          blockId: 'createRepo',
          blockHash: expectedHash,
          values: '${ $input }',
          stepOutputs: {
            waitForApproval: {
              approvedBy: '${ $data.waitForApproval.approvedBy }',
            },
          },
        },
      ]);

      const registerTask = tasks.find(
        t => 'registerCatalog' in t,
      ).registerCatalog;
      expect(registerTask.with.taskQueue).toBe('backstage-scaffolder-worker');
      expect(registerTask.with.arguments[0].stepOutputs).toEqual({
        createRepo: {
          repoUrl: '${ $data.createRepo.repoUrl }',
        },
      });
    });

    it('produces identical block hashes regardless of object key order', () => {
      const a = computeScaffolderBlockHash({
        steps: [
          {
            id: 'fetch',
            action: 'fetch:template',
            input: { b: 2, a: 1 },
          },
        ],
        output: { z: '1', a: '2' },
      });
      const b = computeScaffolderBlockHash({
        output: { a: '2', z: '1' },
        steps: [
          {
            action: 'fetch:template',
            input: { a: 1, b: 2 },
            id: 'fetch',
          },
        ],
      });
      expect(a).toBe(b);
    });

    it('keeps external-task transpilation unchanged when scaffolderExecution is omitted', () => {
      const legacy = transpileTemporalTemplate(sampleTemplate);
      expect(legacy.executionTemplates).toHaveLength(2);
      const createRepo = (legacy.zigflowDocument.do as any[]).find(
        t => 'createRepo' in t,
      ).createRepo;
      expect(createRepo.with.name).toBe(TEMPORAL_SCAFFOLDER_ACTIVITY_NAME);
    });

    it('requires activityTaskQueue (or defaultActivityTaskQueue option) in in-process mode', () => {
      const withoutQueue: TemporalTemplateEntityV1alpha1 = {
        ...inProcessTemplate,
        spec: {
          ...inProcessTemplate.spec,
          activityTaskQueue: undefined,
        },
      };
      expect(() => transpileTemporalTemplate(withoutQueue)).toThrow(
        /activityTaskQueue/,
      );

      const withFallback = transpileTemporalTemplate(withoutQueue, {
        defaultActivityTaskQueue: 'fallback-queue',
      });
      const createRepo = (withFallback.zigflowDocument.do as any[]).find(
        t => 'createRepo' in t,
      ).createRepo;
      expect(createRepo.with.taskQueue).toBe('fallback-queue');
    });

    it('rejects unsupported Nunjucks filters, if, each, secrets, bracket syntax, and forward refs in in-process mode', () => {
      const makeWithBlock = (
        steps: any[],
        output?: any,
      ): TemporalTemplateEntityV1alpha1 => ({
        ...inProcessTemplate,
        spec: {
          ...inProcessTemplate.spec,
          do: [
            {
              run: {
                scaffolder: {
                  steps,
                  ...(output ? { output } : {}),
                },
              },
            },
          ],
        },
      });

      expect(() =>
        transpileTemporalTemplate(
          makeWithBlock([
            {
              id: 's1',
              action: 'publish:github',
              input: {
                repo: '${{ parameters.repoUrl | parseRepoUrl }}',
              },
            },
          ]),
        ),
      ).toThrow(/filter/i);

      expect(() =>
        transpileTemporalTemplate(
          makeWithBlock([
            {
              id: 's1',
              action: 'fetch:template',
              if: '${{ parameters.name }}',
              input: {},
            },
          ]),
        ),
      ).toThrow(/"if"/);

      expect(() =>
        transpileTemporalTemplate(
          makeWithBlock([
            {
              id: 's1',
              action: 'fetch:template',
              each: ['a', 'b'],
              input: {},
            },
          ]),
        ),
      ).toThrow(/"each"/);

      expect(() =>
        transpileTemporalTemplate(
          makeWithBlock([
            {
              id: 's1',
              action: 'publish:github',
              secrets: { token: 'x' },
              input: {},
            },
          ]),
        ),
      ).toThrow(/"secrets"/);

      expect(() =>
        transpileTemporalTemplate(
          makeWithBlock([
            {
              id: 's1',
              action: 'publish:github',
              input: { token: '${{ secrets.backstageToken }}' },
            },
          ]),
        ),
      ).toThrow(/secrets/i);

      expect(() =>
        transpileTemporalTemplate(
          makeWithBlock([
            {
              id: 's1',
              action: 'fetch:template',
              input: { x: "${{ parameters['name'] }}" },
            },
          ]),
        ),
      ).toThrow(/Unsupported expression/);

      expect(() =>
        transpileTemporalTemplate(
          makeWithBlock([
            {
              id: 'first',
              action: 'fetch:template',
              input: { x: '${{ steps.second.output.url }}' },
            },
            {
              id: 'second',
              action: 'publish:github',
              input: {},
            },
          ]),
        ),
      ).toThrow(/forward or self reference/i);
    });
  });
});
