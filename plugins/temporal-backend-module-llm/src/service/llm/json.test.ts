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

import { canonicalJson, int } from './json';
import { vercelAiSdkAdapter } from './vercelAiSdk';

describe('int', () => {
  it('rounds a non-negative count and ignores blank text', () => {
    expect(int(1.6)).toBe(2);
    expect(int('3')).toBe(3);
    expect(int('0')).toBe(0);
    expect(int('')).toBeUndefined();
    expect(int('  ')).toBeUndefined();
    expect(int(-1)).toBeUndefined();
  });
});

describe('canonicalJson', () => {
  it('keeps a __proto__ key as data', () => {
    const value = JSON.parse('{"__proto__":{"polluted":true},"b":1}');
    const text = canonicalJson(value);
    expect(text).toBe('{"__proto__":{"polluted":true},"b":1}');
    expect(({} as { polluted?: boolean }).polluted).toBeUndefined();
    const parsed = JSON.parse(text!);
    expect(Object.getPrototypeOf(parsed)).toBe(Object.prototype);
    expect(({} as { polluted?: boolean }).polluted).toBeUndefined();
  });
});

describe('vercelAiSdkAdapter', () => {
  it('keeps a __proto__ call option as data', () => {
    const options = JSON.parse(
      '{"prompt":[],"temperature":0,"__proto__":{"polluted":true}}',
    );
    const read = vercelAiSdkAdapter.readModelCall({} as any, {
      input: [{ modelId: 'fake', options }],
      result: { content: [{ type: 'text', text: 'ok' }] },
    });
    const parameters = read?.record?.parameters as
      | Record<string, unknown>
      | undefined;
    expect(parameters?.temperature).toBe(0);
    expect(Object.getPrototypeOf(parameters)).toBe(null);
    const protoKey = ['__', 'proto__'].join('');
    expect(
      Object.getOwnPropertyDescriptor(parameters, protoKey)?.value,
    ).toEqual({ polluted: true });
    expect(({} as { polluted?: boolean }).polluted).toBeUndefined();
  });
});
