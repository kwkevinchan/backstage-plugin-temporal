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
  TEMPORAL_TEMPLATE_API_VERSION,
  TEMPORAL_TEMPLATE_KIND,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import {
  MAX_MESSAGE_NAME_LENGTH,
  NAME_PATTERN_SOURCES,
  USER_FIELD_PATTERN_SOURCE,
} from '@kwkevinchan/backstage-plugin-temporal-common/alpha';

const messageSchema = {
  type: 'object',
  required: ['name'],
  additionalProperties: false,
  properties: {
    name: { type: 'string', minLength: 1, maxLength: MAX_MESSAGE_NAME_LENGTH },
    description: { type: 'string' },
    inputSchema: { type: 'object' },
    example: {},
    userField: { type: 'string', pattern: USER_FIELD_PATTERN_SOURCE },
  },
} as const;

const approvalActionSchema = {
  type: 'object',
  required: ['kind', 'name'],
  additionalProperties: false,
  properties: {
    kind: { type: 'string', enum: ['signal', 'update'] },
    name: { type: 'string', minLength: 1, maxLength: MAX_MESSAGE_NAME_LENGTH },
    args: { type: 'object' },
  },
} as const;

/**
 * JSON schema of the hybrid `TemporalTemplate` kind (`temporal.io/v1alpha1`).
 */
export const temporalTemplateEntityV1alpha1Schema = {
  $schema: 'http://json-schema.org/draft-07/schema',
  $id: 'TemporalTemplateV1alpha1',
  description:
    'A TemporalTemplate authors a hybrid Backstage Scaffolder + Zigflow workflow template in a single YAML file.',
  allOf: [
    { $ref: 'Entity' },
    {
      type: 'object',
      required: ['spec'],
      properties: {
        apiVersion: { enum: [TEMPORAL_TEMPLATE_API_VERSION] },
        kind: { enum: [TEMPORAL_TEMPLATE_KIND] },
        spec: {
          type: 'object',
          required: ['owner', 'type', 'taskQueue', 'parameters', 'do'],
          additionalProperties: false,
          properties: {
            owner: { type: 'string', minLength: 1 },
            type: { type: 'string', minLength: 1 },
            workflowType: {
              type: 'string',
              pattern: NAME_PATTERN_SOURCES.workflowType,
            },
            taskQueue: {
              type: 'string',
              pattern: NAME_PATTERN_SOURCES.taskQueue,
            },
            namespace: {
              type: 'string',
              pattern: NAME_PATTERN_SOURCES.namespace,
            },
            system: { type: 'string', minLength: 1 },
            lifecycle: { type: 'string', minLength: 1 },
            definitionTarget: { type: 'string', minLength: 1, maxLength: 2048 },
            messages: {
              type: 'object',
              additionalProperties: false,
              properties: {
                signals: { type: 'array', items: messageSchema },
                updates: { type: 'array', items: messageSchema },
                queries: { type: 'array', items: messageSchema },
              },
            },
            approval: {
              type: 'object',
              required: ['approve', 'reject'],
              additionalProperties: false,
              properties: {
                searchAttribute: {
                  type: 'string',
                  minLength: 1,
                  maxLength: 256,
                },
                summaryQuery: {
                  type: 'string',
                  minLength: 1,
                  maxLength: MAX_MESSAGE_NAME_LENGTH,
                },
                approve: approvalActionSchema,
                reject: approvalActionSchema,
              },
            },
            parameters: {
              oneOf: [
                { type: 'object' },
                { type: 'array', items: { type: 'object' } },
              ],
            },
            do: {
              type: 'array',
              minItems: 1,
              items: { type: 'object' },
            },
            output: { type: 'object' },
          },
        },
      },
    },
  ],
} as const;
