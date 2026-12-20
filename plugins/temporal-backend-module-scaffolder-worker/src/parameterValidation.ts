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

import type { JsonObject } from '@backstage/types';
import { Validator, type Schema } from 'jsonschema';

function stripUiKeywords(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(stripUiKeywords);
  }
  if (typeof value === 'object' && value !== null) {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value)) {
      if (!key.startsWith('ui:')) {
        out[key] = stripUiKeywords(val);
      }
    }
    return out;
  }
  return value;
}

/**
 * Validates workflow input `values` against a `TemporalTemplate`'s
 * `spec.parameters` JSON Schema (single object or array of sections).
 * Returns an array of validation error strings (empty when valid).
 */
export function validateTemplateParameters(
  parametersSpec: JsonObject | JsonObject[],
  values: JsonObject,
): string[] {
  const sections = Array.isArray(parametersSpec)
    ? parametersSpec
    : [parametersSpec];
  const validator = new Validator();
  const errors: string[] = [];

  for (const section of sections) {
    const cleaned = stripUiKeywords(section) as Record<string, unknown>;
    const schema: Schema = {
      type: 'object',
      ...cleaned,
    };
    const result = validator.validate(values, schema);
    for (const err of result.errors) {
      errors.push(err.stack || err.message);
    }
  }
  return errors;
}
