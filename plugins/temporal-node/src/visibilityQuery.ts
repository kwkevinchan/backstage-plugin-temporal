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

import { InputError } from '@backstage/errors';

/**
 * Quotes a validated value for a visibility query. The value is wrapped in
 * single quotes. A value with a single or double quote, a backslash, a
 * whitespace character, a parenthesis or a control character is refused
 * with an InputError.
 *
 * @alpha
 */
export function quote(value: string): string {
  // Values are validated before they get here; this is a second guard.
  // eslint-disable-next-line no-control-regex
  if (/['"\\\s()\u0000-\u001f\u007f]/.test(value)) {
    throw new InputError('Value is not allowed in a visibility query');
  }
  return `'${value}'`;
}

/**
 * `Field = 'a'`, or `Field IN ('a', 'b')`, after checking every value. An
 * empty list of values is refused with an InputError.
 *
 * @alpha
 */
export function inCondition(
  field: string,
  values: string[],
  isValid: (value: string) => boolean,
): string {
  if (values.length === 0) {
    throw new InputError(`No values for ${field} in a condition`);
  }
  for (const value of values) {
    if (!isValid(value)) {
      throw new InputError(`Invalid value for ${field} in a condition`);
    }
  }
  return values.length === 1
    ? `${field} = ${quote(values[0])}`
    : `${field} IN (${values.map(quote).join(', ')})`;
}
