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

import { mockApis } from '@backstage/test-utils';
import { convertRawPayload, TemporalCodecClient } from './TemporalCodecClient';

function b64(text: string): string {
  return Buffer.from(text, 'utf8').toString('base64');
}

describe('TemporalCodecClient', () => {
  it('is disabled when no valid endpoint is configured', () => {
    const empty = new TemporalCodecClient({
      configApi: mockApis.config({ data: {} }),
    });
    expect(empty.enabled).toBe(false);

    const invalid = new TemporalCodecClient({
      configApi: mockApis.config({
        data: { temporal: { codec: { endpoint: 'ftp://codec.example.test' } } },
      }),
    });
    expect(invalid.enabled).toBe(false);
  });

  it('posts raw payloads to <endpoint>/decode with X-Namespace and cookies by default', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        payloads: [
          {
            metadata: { encoding: b64('json/plain') },
            data: b64(JSON.stringify({ secret: 'decoded' })),
          },
        ],
      }),
    });

    const client = new TemporalCodecClient({
      configApi: mockApis.config({
        data: {
          temporal: { codec: { endpoint: 'https://codec.example.test/' } },
        },
      }),
      fetch: fetchMock as unknown as typeof fetch,
    });

    expect(client.enabled).toBe(true);
    const decoded = await client.decode('billing', [
      {
        metadata: {
          encoding: b64('binary/encrypted'),
          'encryption-key-id': b64('key-1'),
        },
        data: b64('ciphertext'),
      },
    ]);

    expect(fetchMock).toHaveBeenCalledWith(
      'https://codec.example.test/decode',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Namespace': 'billing',
        },
      }),
    );
    const sentHeaders = fetchMock.mock.calls[0][1].headers as Record<
      string,
      string
    >;
    expect(sentHeaders.Authorization).toBeUndefined();
    expect(decoded).toEqual([
      { encoding: 'json/plain', value: { secret: 'decoded' } },
    ]);
  });

  it('respects includeCredentials: false and surfaces HTTP errors', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: false,
      status: 403,
    });

    const client = new TemporalCodecClient({
      configApi: mockApis.config({
        data: {
          temporal: {
            codec: {
              endpoint: 'https://codec.example.test',
              includeCredentials: false,
            },
          },
        },
      }),
      fetch: fetchMock as unknown as typeof fetch,
    });

    await expect(
      client.decode('default', [
        { metadata: { encoding: b64('binary/encrypted') }, data: b64('x') },
      ]),
    ).rejects.toThrow('HTTP 403');
    expect(fetchMock.mock.calls[0][1].credentials).toBe('omit');
  });

  it('converts binary/null and still-undecodable payloads safely', () => {
    expect(
      convertRawPayload({ metadata: { encoding: b64('binary/null') } }),
    ).toEqual({ encoding: 'binary/null', value: null });

    expect(
      convertRawPayload({
        metadata: { encoding: b64('binary/plain'), custom: b64('v') },
        data: b64('abc'),
      }),
    ).toEqual({
      encoding: 'binary/plain',
      size: 3,
      undecodable: true,
      metadata: { custom: 'v' },
    });
  });
});
