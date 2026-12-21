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

import type { JsonObject, JsonValue } from '@backstage/types';

const MUSTACHE_EXPRESSION = /\$\{\{\s*([\s\S]*?)\s*\}\}/g;
const PARAM_EXPR = /^parameters(?:\.([A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*))?$/;
const STEP_EXPR =
  /^steps\.([A-Za-z0-9_-]+)\.output(?:\.([A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*))?$/;

const FORBIDDEN_SEGMENTS = new Set(['__proto__', 'constructor', 'prototype']);

export interface ExpressionScope {
  parameters: JsonObject;
  innerSteps: Map<string, JsonObject>;
  outerSteps?: JsonObject;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function resolveDotPath(root: unknown, pathStr: string | undefined): unknown {
  if (!pathStr) {
    return root;
  }
  let current: unknown = root;
  for (const segment of pathStr.split('.')) {
    if (FORBIDDEN_SEGMENTS.has(segment)) {
      return undefined;
    }
    if (
      !isPlainObject(current) ||
      !Object.prototype.hasOwnProperty.call(current, segment)
    ) {
      return undefined;
    }
    current = current[segment];
  }
  return current;
}

function evaluateExpression(expr: string, scope: ExpressionScope): unknown {
  const trimmed = expr.trim();
  const paramMatch = PARAM_EXPR.exec(trimmed);
  if (paramMatch) {
    return resolveDotPath(scope.parameters, paramMatch[1]);
  }
  const stepMatch = STEP_EXPR.exec(trimmed);
  if (stepMatch) {
    const [, stepId, fieldPath] = stepMatch;
    if (scope.innerSteps.has(stepId)) {
      return resolveDotPath(scope.innerSteps.get(stepId), fieldPath);
    }
    if (
      scope.outerSteps &&
      Object.prototype.hasOwnProperty.call(scope.outerSteps, stepId)
    ) {
      return resolveDotPath(scope.outerSteps[stepId], fieldPath);
    }
    return undefined;
  }
  throw new Error(
    `Unsupported expression "${trimmed}" in in-process scaffolder block.`,
  );
}

function formatInterpolatedValue(value: unknown): string {
  if (value === undefined || value === null) {
    return '';
  }
  if (typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return JSON.stringify(value);
}

/**
 * Performs single-pass expression substitution over a JSON value.
 * Substituted strings are never re-parsed as template expressions.
 */
export function substituteBlockExpressions(
  value: JsonValue,
  scope: ExpressionScope,
): JsonValue | undefined {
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
    if (
      matches.length === 1 &&
      value.slice(0, matches[0].index).trim() === '' &&
      value.slice(matches[0].index + matches[0].length).trim() === ''
    ) {
      const resolved = evaluateExpression(matches[0].body, scope);
      return resolved as JsonValue | undefined;
    }

    let out = '';
    let cursor = 0;
    for (const m of matches) {
      if (m.index > cursor) {
        out += value.slice(cursor, m.index);
      }
      out += formatInterpolatedValue(evaluateExpression(m.body, scope));
      cursor = m.index + m.length;
    }
    if (cursor < value.length) {
      out += value.slice(cursor);
    }
    return out;
  }

  if (Array.isArray(value)) {
    return value.map(item => {
      const resolved = substituteBlockExpressions(item, scope);
      return resolved === undefined ? null : resolved;
    });
  }

  if (isPlainObject(value)) {
    const next: JsonObject = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) {
        const resolved = substituteBlockExpressions(v as JsonValue, scope);
        if (resolved !== undefined) {
          next[k] = resolved;
        }
      }
    }
    return next;
  }

  return value;
}
