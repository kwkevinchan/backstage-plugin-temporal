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
  Entity,
  entityKindSchemaValidator,
  getCompoundEntityRef,
  parseEntityRef,
  RELATION_HAS_PART,
  RELATION_OWNED_BY,
  RELATION_OWNER_OF,
  RELATION_PART_OF,
} from '@backstage/catalog-model';
import type { LocationSpec } from '@backstage/plugin-catalog-node';
import {
  CatalogProcessor,
  CatalogProcessorEmit,
  processingResult,
} from '@backstage/plugin-catalog-node';
import {
  isTemporalTemplateEntity,
  TEMPORAL_TEMPLATE_API_VERSION,
  TemporalTemplateEntityV1alpha1,
  transpileTemporalTemplate,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import { temporalTemplateEntityV1alpha1Schema } from './temporalTemplateEntitySchema';

const DISABLED_ERROR_MESSAGE =
  'TemporalTemplate processing is disabled (temporal.templates.enabled is not true). ' +
  "Configure your Backstage Permission Policy with restrictInternalTemporalTemplates() from '@kwkevinchan/backstage-plugin-temporal-backend/alpha', " +
  'then set temporal.templates.enabled: true in app-config.yaml.';

/**
 * Catalog processor for the hybrid `TemporalTemplate` kind
 * (`temporal.io/v1alpha1`). Validates the entity against the JSON schema,
 * emits `ownedBy`/`ownerOf` (and optional `partOf`/`hasPart`) relations, and
 * emits the transpiled request `Template`, hidden `internal-only` execution
 * `Template`s, and `TemporalWorkflow` entity.
 */
export class TemporalTemplateEntityProcessor implements CatalogProcessor {
  readonly #enabled: boolean;
  readonly #defaultActivityTaskQueue?: string;
  readonly #validate = entityKindSchemaValidator(
    temporalTemplateEntityV1alpha1Schema,
  );

  constructor(options?: {
    enabled?: boolean;
    defaultActivityTaskQueue?: string;
  }) {
    this.#enabled = options?.enabled ?? false;
    this.#defaultActivityTaskQueue = options?.defaultActivityTaskQueue;
  }

  getProcessorName(): string {
    return 'TemporalTemplateEntityProcessor';
  }

  async validateEntityKind(entity: Entity): Promise<boolean> {
    if (!this.#enabled) {
      if (isTemporalTemplateEntity(entity)) {
        throw new Error(DISABLED_ERROR_MESSAGE);
      }
      return false;
    }
    const valid = this.#validate(entity) !== false;
    if (
      valid &&
      isTemporalTemplateEntity(entity) &&
      entity.spec.scaffolderExecution === 'in-process'
    ) {
      // Reject unsupported in-process expressions, step features, or missing
      // activityTaskQueue during catalog validation rather than at runtime.
      transpileTemporalTemplate(entity as TemporalTemplateEntityV1alpha1, {
        defaultActivityTaskQueue: this.#defaultActivityTaskQueue,
      });
    }
    return valid;
  }

  async postProcessEntity(
    entity: Entity,
    location: LocationSpec,
    emit: CatalogProcessorEmit,
  ): Promise<Entity> {
    if (!this.#enabled) {
      return entity;
    }
    if (
      !isTemporalTemplateEntity(entity) ||
      entity.apiVersion !== TEMPORAL_TEMPLATE_API_VERSION
    ) {
      return entity;
    }
    const template = entity as TemporalTemplateEntityV1alpha1;
    const selfRef = getCompoundEntityRef(template);

    const emitRelationPair = (
      target: string | undefined,
      defaultKind: string,
      outgoing: string,
      incoming: string,
    ) => {
      if (!target) return;
      const targetRef = parseEntityRef(target, {
        defaultKind,
        defaultNamespace: selfRef.namespace,
      });
      const compound = {
        kind: targetRef.kind,
        namespace: targetRef.namespace,
        name: targetRef.name,
      };
      emit(
        processingResult.relation({
          source: selfRef,
          type: outgoing,
          target: compound,
        }),
      );
      emit(
        processingResult.relation({
          source: compound,
          type: incoming,
          target: selfRef,
        }),
      );
    };

    emitRelationPair(
      template.spec.owner,
      'Group',
      RELATION_OWNED_BY,
      RELATION_OWNER_OF,
    );
    emitRelationPair(
      template.spec.system,
      'System',
      RELATION_PART_OF,
      RELATION_HAS_PART,
    );

    const { requestTemplate, executionTemplates, workflowEntity } =
      transpileTemporalTemplate(template, {
        defaultActivityTaskQueue: this.#defaultActivityTaskQueue,
      });
    emit(processingResult.entity(location, requestTemplate));
    for (const execTemplate of executionTemplates) {
      emit(processingResult.entity(location, execTemplate));
    }
    emit(processingResult.entity(location, workflowEntity));

    return entity;
  }
}
