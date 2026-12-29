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

import type { TemporalTranslate } from '../translation';

/** The errors that have a translation, by their code. */
const BY_CODE = new Map<string, (t: TemporalTranslate) => string>([
  ['backend_missing', t => t('error.backendMissing')],
  ['operation_not_served', t => t('error.operationNotServed')],
]);

/**
 * What an error says: its translation when it has a code with one, else the
 * message of the backend, else its own message.
 */
export function describeError(t: TemporalTranslate, error: Error): string {
  const { code, cause } = error as { code?: unknown; cause?: unknown };
  const translate = typeof code === 'string' ? BY_CODE.get(code) : undefined;
  if (translate) return translate(t);
  const causeMessage =
    cause &&
    typeof cause === 'object' &&
    'message' in cause &&
    typeof cause.message === 'string'
      ? cause.message
      : undefined;
  if (causeMessage && !causeMessage.startsWith('Request failed with status ')) {
    return causeMessage;
  }
  return error.message;
}
