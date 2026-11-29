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
    parseDocument: jest.fn((...args: unknown[]) =>
      actual.parseDocument(...args),
    ),
    visit: jest.fn((...args: unknown[]) => actual.visit(...args)),
  };
});

import * as yaml from 'yaml';
import { parseDefinition } from './definitionYaml';

const nestedTooDeep = {
  tasks: [],
  error: { kind: 'parse', message: 'The file is nested too deeply' },
};

describe('parseDefinition RangeError', () => {
  afterEach(() => {
    jest.mocked(yaml.parseDocument).mockReset();
    jest.mocked(yaml.visit).mockReset();
    jest
      .mocked(yaml.parseDocument)
      .mockImplementation((...args: unknown[]) =>
        jest.requireActual('yaml').parseDocument(...args),
      );
    jest
      .mocked(yaml.visit)
      .mockImplementation((...args: unknown[]) =>
        jest.requireActual('yaml').visit(...args),
      );
  });

  it('maps a RangeError from parseDocument to a parse error', () => {
    jest.mocked(yaml.parseDocument).mockImplementation(() => {
      throw new RangeError('Maximum call stack size exceeded');
    });
    expect(parseDefinition('document: {dsl: 1.0.0}\ndo: []\n')).toEqual(
      nestedTooDeep,
    );
  });

  it('maps a RangeError while visiting the document to a parse error', () => {
    jest.mocked(yaml.visit).mockImplementation(() => {
      throw new RangeError('Maximum call stack size exceeded');
    });
    expect(parseDefinition('document: {dsl: 1.0.0}\ndo: []\n')).toEqual(
      nestedTooDeep,
    );
  });
});
