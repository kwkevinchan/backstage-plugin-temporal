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
  AuthService,
  BackstageCredentials,
  LoggerService,
} from '@backstage/backend-plugin-api';
import { stringifyEntityRef } from '@backstage/catalog-model';
import { NotAllowedError } from '@backstage/errors';
import { CatalogService } from '@backstage/plugin-catalog-node';
import {
  getTemporalWorkflowApproval,
  parseTemporalWorkflowSpec,
  TEMPORAL_WORKFLOW_KIND,
  TemporalWorkflowApprovalAction,
  WorkflowDetail,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import { canonicalEntityRef } from '../access/DefaultTemporalAccessService';
import {
  EntityWorkflowSources,
  logSkippedWorkflowEntity,
} from './EntityWorkflowSources';

/**
 * Applies `spec.approval.allowSelfApproval: false`: the user who started a
 * run cannot send its approval message.
 *
 * The setting belongs to the workflow, not to the entity a caller opens it
 * with, so the entities are read with the plugin's own credentials: every
 * `TemporalWorkflow` entity that describes the run (same namespace and
 * workflow type, and the run's task queue or none, or the one the run
 * records) is read, and one that refuses is enough.
 */
export class SelfApprovalGuard {
  constructor(
    private readonly catalog: CatalogService,
    private readonly auth: AuthService,
    private readonly sources: EntityWorkflowSources,
    private readonly logger: LoggerService,
  ) {}

  /** Throws NotAllowedError when the caller may not send this message. */
  async check(
    workflow: WorkflowDetail,
    message: Pick<TemporalWorkflowApprovalAction, 'kind' | 'name'>,
    credentials: BackstageCredentials,
  ): Promise<void> {
    const principal = credentials.principal as { userEntityRef?: string };
    const caller = principal.userEntityRef?.toLocaleLowerCase('en-US');
    if (
      !caller ||
      workflow.initiator?.trim().toLocaleLowerCase('en-US') !== caller
    ) {
      return;
    }
    const { items } = await this.catalog.getEntities(
      {
        filter: {
          kind: TEMPORAL_WORKFLOW_KIND,
          'spec.workflowType': [workflow.workflowType],
        },
        fields: [
          'apiVersion',
          'kind',
          'metadata.namespace',
          'metadata.name',
          'spec',
        ],
      },
      { credentials: await this.auth.getOwnServiceCredentials() },
    );
    const recorded = workflow.entityRef
      ? canonicalEntityRef(workflow.entityRef)
      : undefined;
    const refuses = items.some(entity => {
      const entityRef = stringifyEntityRef(entity);
      let spec;
      try {
        spec = parseTemporalWorkflowSpec(entity);
      } catch (error) {
        logSkippedWorkflowEntity(this.logger, entityRef, error);
        return false;
      }
      if (
        (spec.namespace ?? this.sources.defaultNamespace()) !==
          workflow.namespace ||
        !spec.workflowTypes.includes(workflow.workflowType) ||
        (spec.taskQueue &&
          spec.taskQueue !== workflow.taskQueue &&
          entityRef !== recorded)
      ) {
        return false;
      }
      const approval = getTemporalWorkflowApproval(entity);
      return (
        approval?.allowSelfApproval === false &&
        approval.approve.kind === message.kind &&
        approval.approve.name === message.name
      );
    });
    if (refuses) {
      throw new NotAllowedError(
        'The user who started this workflow cannot approve it',
      );
    }
  }
}
