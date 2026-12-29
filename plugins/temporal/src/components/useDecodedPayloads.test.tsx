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

import { screen, waitFor } from '@testing-library/react';
import { TestApiProvider } from '@backstage/test-utils';
import {
  temporalApiRef,
  temporalCodecApiRef,
  type TemporalApi,
  type TemporalCodecApi,
} from '@kwkevinchan/backstage-plugin-temporal-react';
import { PayloadView } from './PayloadView';
import { render } from '../__testUtils__/render';

function b64(text: string): string {
  return Buffer.from(text, 'utf8').toString('base64');
}

describe('PayloadView with browser-side codec decoding', () => {
  it('does not call codec or backend when codec is disabled', () => {
    const codecApi: TemporalCodecApi = {
      enabled: false,
      decode: jest.fn(),
    };
    const temporalApi = {
      getEventPayloads: jest.fn(),
    } as unknown as TemporalApi;

    render(
      <TestApiProvider
        apis={[
          [temporalCodecApiRef, codecApi],
          [temporalApiRef, temporalApi],
        ]}
      >
        <PayloadView
          payload={{
            encoding: 'binary/encrypted',
            size: 10,
            undecodable: true,
          }}
          codecContext={{
            namespace: 'default',
            workflowRef: {
              namespace: 'default',
              workflowId: 'w1',
              runId: 'r1',
            },
            eventId: '5',
            field: 'input',
          }}
        />
      </TestApiProvider>,
    );

    expect(screen.getAllByText(/Encrypted/i).length).toBeGreaterThan(0);
    expect(codecApi.decode).not.toHaveBeenCalled();
    expect(temporalApi.getEventPayloads).not.toHaveBeenCalled();
  });

  it('decodes inline raw payloads directly without calling getEventPayloads', async () => {
    const raw = {
      metadata: { encoding: b64('binary/encrypted') },
      data: b64('secret-bytes'),
    };
    const codecApi: TemporalCodecApi = {
      enabled: true,
      decode: jest
        .fn()
        .mockResolvedValue([
          { encoding: 'json/plain', value: { approved: true } },
        ]),
    };

    render(
      <TestApiProvider apis={[[temporalCodecApiRef, codecApi]]}>
        <PayloadView
          payload={{
            encoding: 'binary/encrypted',
            size: 12,
            undecodable: true,
            raw,
          }}
          open
          codecContext={{ namespace: 'prod' }}
        />
      </TestApiProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/"approved": true/)).toBeInTheDocument();
    });
    expect(codecApi.decode).toHaveBeenCalledWith('prod', [raw]);
  });

  it('lazily fetches event payloads and decodes them for history steps', async () => {
    const raw = {
      metadata: { encoding: b64('binary/encrypted') },
      data: b64('cipher'),
    };
    const temporalApi = {
      getEventPayloads: jest.fn().mockResolvedValue({
        eventId: '5',
        eventType: 'ActivityTaskScheduled',
        payloads: { input: [raw] },
      }),
    } as unknown as TemporalApi;
    const codecApi: TemporalCodecApi = {
      enabled: true,
      decode: jest
        .fn()
        .mockResolvedValue([
          { encoding: 'json/plain', value: { orderId: 'ord-42' } },
        ]),
    };

    render(
      <TestApiProvider
        apis={[
          [temporalApiRef, temporalApi],
          [temporalCodecApiRef, codecApi],
        ]}
      >
        <PayloadView
          payload={{
            encoding: 'binary/encrypted',
            size: 6,
            undecodable: true,
          }}
          open
          codecContext={{
            namespace: 'default',
            workflowRef: {
              namespace: 'default',
              workflowId: 'w1',
              runId: 'r1',
            },
            entityRef: 'component:default/orders',
            eventId: '5',
            field: 'input',
          }}
        />
      </TestApiProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/"orderId": "ord-42"/)).toBeInTheDocument();
    });
    expect(temporalApi.getEventPayloads).toHaveBeenCalledWith(
      { namespace: 'default', workflowId: 'w1', runId: 'r1' },
      '5',
      { entityRef: 'component:default/orders' },
    );
    expect(codecApi.decode).toHaveBeenCalledWith('default', [raw]);
  });

  it('sends only undecodable indices for mixed plain + encrypted argument arrays', async () => {
    const rawPlain = {
      metadata: { encoding: b64('json/plain') },
      data: b64(JSON.stringify({ plain: 'A' })),
    };
    const rawEncrypted = {
      metadata: { encoding: b64('binary/encrypted') },
      data: b64('cipher-B'),
    };
    const temporalApi = {
      getEventPayloads: jest.fn().mockResolvedValue({
        eventId: '7',
        eventType: 'ActivityTaskScheduled',
        payloads: { input: [rawPlain, rawEncrypted] },
      }),
    } as unknown as TemporalApi;
    const codecApi: TemporalCodecApi = {
      enabled: true,
      decode: jest
        .fn()
        .mockResolvedValue([
          { encoding: 'json/plain', value: { secret: 'B' } },
        ]),
    };

    render(
      <TestApiProvider
        apis={[
          [temporalApiRef, temporalApi],
          [temporalCodecApiRef, codecApi],
        ]}
      >
        <PayloadView
          payload={[
            { encoding: 'json/plain', value: { plain: 'A' } },
            { encoding: 'binary/encrypted', size: 8, undecodable: true },
          ]}
          open
          codecContext={{
            namespace: 'default',
            workflowRef: {
              namespace: 'default',
              workflowId: 'w1',
              runId: 'r1',
            },
            eventId: '7',
            field: 'input',
          }}
        />
      </TestApiProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/"secret": "B"/)).toBeInTheDocument();
    });
    expect(screen.getByText(/"plain": "A"/)).toBeInTheDocument();
    expect(codecApi.decode).toHaveBeenCalledWith('default', [rawEncrypted]);
  });

  it('keeps decoded result without re-fetching when polling produces a new payload object', async () => {
    const raw = {
      metadata: { encoding: b64('binary/encrypted') },
      data: b64('cipher'),
    };
    const temporalApi = {
      getEventPayloads: jest.fn().mockResolvedValue({
        eventId: '5',
        eventType: 'ActivityTaskScheduled',
        payloads: { input: [raw] },
      }),
    } as unknown as TemporalApi;
    const codecApi: TemporalCodecApi = {
      enabled: true,
      decode: jest
        .fn()
        .mockResolvedValue([
          { encoding: 'json/plain', value: { stable: 'yes' } },
        ]),
    };
    const ctx = {
      namespace: 'default',
      workflowRef: { namespace: 'default', workflowId: 'w1', runId: 'r1' },
      eventId: '5',
      field: 'input' as const,
    };

    const { rerender } = render(
      <TestApiProvider
        apis={[
          [temporalApiRef, temporalApi],
          [temporalCodecApiRef, codecApi],
        ]}
      >
        <PayloadView
          payload={{ encoding: 'binary/encrypted', size: 6, undecodable: true }}
          open
          codecContext={ctx}
        />
      </TestApiProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/"stable": "yes"/)).toBeInTheDocument();
    });

    // Simulate a polling refresh with a brand-new payload object reference.
    rerender(
      <TestApiProvider
        apis={[
          [temporalApiRef, temporalApi],
          [temporalCodecApiRef, codecApi],
        ]}
      >
        <PayloadView
          payload={{ encoding: 'binary/encrypted', size: 6, undecodable: true }}
          open
          codecContext={{ ...ctx }}
        />
      </TestApiProvider>,
    );

    expect(screen.getByText(/"stable": "yes"/)).toBeInTheDocument();
    expect(temporalApi.getEventPayloads).toHaveBeenCalledTimes(1);
    expect(codecApi.decode).toHaveBeenCalledTimes(1);
  });

  it('distinguishes backend payload fetch failures from codec decode failures', async () => {
    const temporalApi = {
      getEventPayloads: jest
        .fn()
        .mockRejectedValue(new Error('404 Event not found')),
    } as unknown as TemporalApi;
    const codecApi: TemporalCodecApi = {
      enabled: true,
      decode: jest.fn(),
    };

    render(
      <TestApiProvider
        apis={[
          [temporalApiRef, temporalApi],
          [temporalCodecApiRef, codecApi],
        ]}
      >
        <PayloadView
          payload={{ encoding: 'binary/encrypted', size: 6, undecodable: true }}
          codecContext={{
            namespace: 'default',
            workflowRef: {
              namespace: 'default',
              workflowId: 'w1',
              runId: 'r1',
            },
            eventId: '5001',
            field: 'input',
          }}
        />
      </TestApiProvider>,
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Failed to fetch raw payload: 404 Event not found/),
      ).toBeInTheDocument();
    });
    expect(codecApi.decode).not.toHaveBeenCalled();
  });

  it('decodes map-shaped MarkerRecorded details (local activity) key-by-key and preserves plain entries', async () => {
    const rawResult = {
      metadata: { encoding: b64('binary/encrypted') },
      data: b64('cipher-local-result'),
    };
    const rawArg1 = {
      metadata: { encoding: b64('binary/encrypted') },
      data: b64('cipher-local-arg-1'),
    };
    const temporalApi = {
      getEventPayloads: jest.fn().mockResolvedValue({
        eventId: '14',
        eventType: 'MarkerRecorded',
        payloads: {
          'details.data': [
            {
              metadata: { encoding: b64('json/plain') },
              data: b64('{"activityType":"fetchRate"}'),
            },
          ],
          'details.result': [rawResult],
          'details.args': [
            {
              metadata: { encoding: b64('json/plain') },
              data: b64('"USD"'),
            },
            rawArg1,
          ],
        },
      }),
    } as unknown as TemporalApi;
    const codecApi: TemporalCodecApi = {
      enabled: true,
      decode: jest.fn().mockResolvedValue([
        { encoding: 'json/plain', value: { rate: 1.25 } },
        { encoding: 'json/plain', value: { account: 'acct-9' } },
      ]),
    };

    render(
      <TestApiProvider
        apis={[
          [temporalApiRef, temporalApi],
          [temporalCodecApiRef, codecApi],
        ]}
      >
        <PayloadView
          payload={{
            data: {
              encoding: 'json/plain',
              value: { activityType: 'fetchRate' },
            },
            result: {
              encoding: 'binary/encrypted',
              size: 19,
              undecodable: true,
            },
            args: [
              { encoding: 'json/plain', value: 'USD' },
              {
                encoding: 'binary/encrypted',
                size: 18,
                undecodable: true,
              },
            ],
          }}
          open
          codecContext={{
            namespace: 'default',
            workflowRef: {
              namespace: 'default',
              workflowId: 'w1',
              runId: 'r1',
            },
            eventId: '14',
            field: 'input',
          }}
        />
      </TestApiProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/"rate": 1\.25/)).toBeInTheDocument();
    });
    expect(screen.getByText(/"activityType": "fetchRate"/)).toBeInTheDocument();
    expect(screen.getByText(/"account": "acct-9"/)).toBeInTheDocument();
    expect(screen.getByText(/"USD"/)).toBeInTheDocument();
    expect(codecApi.decode).toHaveBeenCalledTimes(1);
    expect(codecApi.decode).toHaveBeenCalledWith('default', [
      rawResult,
      rawArg1,
    ]);
  });
});
