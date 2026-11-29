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
import { quote } from './visibilityQuery';

describe('quote', () => {
  it('quotes an ordinary workflow type and a value with an underscore', () => {
    expect(quote('OrderWorkflow')).toBe("'OrderWorkflow'");
    expect(quote('a_b')).toBe("'a_b'");
  });

  it.each([
    ['a single quote', "'"],
    ['a double quote', '"'],
    ['a backslash', '\\'],
    ['a space', ' '],
    ['a tab', '\t'],
    ['a newline', '\n'],
    ['an opening parenthesis', '('],
    ['a closing parenthesis', ')'],
    ['U+0000', '\u0000'],
    ['U+0001', '\u0001'],
    ['U+001F', '\u001f'],
    ['U+007F', '\u007f'],
  ])('refuses %s', (_name, value) => {
    expect(() => quote(`order${value}`)).toThrow(InputError);
    expect(() => quote(`order${value}`)).toThrow(
      'Value is not allowed in a visibility query',
    );
  });
});
