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

jest.mock('yaml', () => {
  const actual = jest.requireActual('yaml');
  return {
    ...actual,
    visit: () => {
      throw new RangeError('Maximum call stack size exceeded');
    },
  };
});

import { parseDefinition } from './definitionYaml';

describe('parseDefinition RangeError', () => {
  it('maps a RangeError while reading the document to a parse error', () => {
    expect(parseDefinition('document: {dsl: 1.0.0}\ndo: []\n')).toEqual({
      tasks: [],
      error: { kind: 'parse', message: 'The file is nested too deeply' },
    });
  });
});
