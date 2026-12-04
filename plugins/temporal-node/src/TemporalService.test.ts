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

import { ConfigReader } from '@backstage/config';
import * as grpc from '@grpc/grpc-js';
import { Connection } from '@temporalio/client';
import { recordingLogger } from './__testUtils__/recordingLogger';
import {
  DefaultTemporalService,
  readTemporalServiceOptions,
} from './TemporalService';

describe('readTemporalServiceOptions', () => {
  it('reads defaults', () => {
    const options = readTemporalServiceOptions(
      new ConfigReader({
        temporal: { connection: { address: 'localhost:7233' } },
      }),
    );
    expect(options).toEqual({
      address: 'localhost:7233',
      auth: { type: 'none' },
      tls: false,
      defaultNamespace: 'default',
      namespaces: ['default'],
      webUiBaseUrl: undefined,
      searchAttributes: { entityRef: undefined, initiator: undefined },
    });
  });

  it('reads namespaces and optional settings', () => {
    const options = readTemporalServiceOptions(
      new ConfigReader({
        temporal: {
          connection: {
            address: 'temporal:7233',
            namespaces: ['team-a'],
            defaultNamespace: 'team-b',
            auth: { type: 'none' },
            tls: true,
          },
          webUi: { baseUrl: 'https://ui.example.com/' },
          searchAttributes: { entityRef: 'BackstageEntityRef' },
        },
      }),
    );
    expect(options.namespaces).toEqual(['team-a', 'team-b']);
    expect(options.tls).toBe(true);
    expect(options.webUiBaseUrl).toBe('https://ui.example.com');
    expect(options.searchAttributes.entityRef).toBe('BackstageEntityRef');
  });

  it('reads and validates temporal.searchAttributes.approvers', () => {
    const options = readTemporalServiceOptions(
      new ConfigReader({
        temporal: {
          connection: { address: 'temporal:7233' },
          searchAttributes: { approvers: 'ApprovalGroups' },
        },
      }),
    );
    expect(options.searchAttributes.approvers).toBe('ApprovalGroups');

    expect(() =>
      readTemporalServiceOptions(
        new ConfigReader({
          temporal: {
            connection: { address: 'temporal:7233' },
            searchAttributes: { approvers: 'bad name!' },
          },
        }),
      ),
    ).toThrow(/Invalid search attribute name/);
  });

  it.each([
    ['http://ui.example.com:8080/', 'http://ui.example.com:8080'],
    [' https://ui.example.com/temporal// ', 'https://ui.example.com/temporal'],
    // eslint-disable-next-line no-script-url
    ['javascript:alert(1)', undefined],
    ['data:text/html,x', undefined],
    ['ftp://ui.example.com', undefined],
    ['ui.example.com', undefined],
    ['/temporal', undefined],
  ])('reads webUi.baseUrl %j as %j', (baseUrl, expected) => {
    const options = readTemporalServiceOptions(
      new ConfigReader({
        temporal: {
          connection: { address: 'temporal:7233' },
          webUi: { baseUrl },
        },
      }),
    );
    expect(options.webUiBaseUrl).toBe(expected);
    const service = new DefaultTemporalService(options);
    const url = service.getWebUiUrl({ namespace: 'default', workflowId: 'wf' });
    expect(url).toBe(
      expected ? `${expected}/namespaces/default/workflows/wf` : undefined,
    );
  });

  it('warns about an invalid webUi.baseUrl and ignores an empty one quietly', () => {
    const logger = recordingLogger();
    const options = readTemporalServiceOptions(
      new ConfigReader({
        temporal: {
          connection: { address: 'temporal:7233' },
          webUi: { baseUrl: 'ftp://ui.example.com' },
        },
      }),
      logger,
    );
    expect(options.webUiBaseUrl).toBeUndefined();
    expect(logger.records).toContainEqual(
      expect.objectContaining({
        level: 'warn',
        message:
          'Ignoring temporal.webUi.baseUrl because it is not an http(s) URL',
      }),
    );
    const quiet = recordingLogger();
    expect(
      readTemporalServiceOptions(
        new ConfigReader({
          temporal: {
            connection: { address: 'temporal:7233' },
            webUi: { baseUrl: '   ' },
          },
        }),
        quiet,
      ).webUiBaseUrl,
    ).toBeUndefined();
    expect(quiet.records).toEqual([]);
  });

  it('rejects invalid names', () => {
    expect(() =>
      readTemporalServiceOptions(
        new ConfigReader({
          temporal: { connection: { address: 'x:1', namespaces: ["a' OR 1"] } },
        }),
      ),
    ).toThrow(/Invalid Temporal namespace/);
    expect(() =>
      readTemporalServiceOptions(
        new ConfigReader({
          temporal: {
            connection: { address: 'x:1' },
            searchAttributes: { entityRef: 'Bad Name' },
          },
        }),
      ),
    ).toThrow(/Invalid search attribute/);
    expect(() =>
      readTemporalServiceOptions(
        new ConfigReader({
          temporal: { connection: { address: 'x:1', auth: { type: 'mtls' } } },
        }),
      ),
    ).toThrow(/Unsupported temporal.connection.auth.type/);
  });

  it('reads a bearer token', () => {
    const read = (auth: object) =>
      readTemporalServiceOptions(
        new ConfigReader({
          temporal: { connection: { address: 'x:1', auth } },
        }),
      );
    expect(read({ type: 'bearer', token: ' abc.def ' }).auth).toEqual({
      type: 'bearer',
      token: 'abc.def',
    });
    expect(() => read({ type: 'bearer' })).toThrow(/auth.token is required/);
    expect(() => read({ type: 'bearer', token: 'a b' })).toThrow(
      /must not contain spaces/,
    );
    expect(read({ type: 'none', token: 'ignored' }).auth).toEqual({
      type: 'none',
    });
  });
});

/**
 * A plain-text gRPC server that records the metadata of every call. Every
 * call fails with UNIMPLEMENTED, which the client accepts on connect (as from
 * an old server).
 */
async function startRecordingServer() {
  const calls: { path: string; authorization: grpc.MetadataValue[] }[] = [];
  const server = new grpc.Server();
  const unimplemented = (path: string) => (call: any, callback: any) => {
    calls.push({ path, authorization: call.metadata.get('authorization') });
    callback({ code: grpc.status.UNIMPLEMENTED, details: 'test server' });
  };
  const method = (name: string) => {
    const path = `/temporal.api.workflowservice.v1.WorkflowService/${name}`;
    return {
      path,
      requestStream: false,
      responseStream: false,
      requestSerialize: (v: Buffer) => v,
      requestDeserialize: (v: Buffer) => v,
      responseSerialize: (v: Buffer) => v,
      responseDeserialize: (v: Buffer) => v,
    };
  };
  const names = ['GetSystemInfo', 'ListWorkflowExecutions'];
  server.addService(
    Object.fromEntries(names.map(n => [n, method(n)])) as any,
    Object.fromEntries(
      names.map(n => [n, unimplemented(method(n).path)]),
    ) as any,
  );
  const port = await new Promise<number>((resolve, reject) =>
    server.bindAsync(
      '127.0.0.1:0',
      grpc.ServerCredentials.createInsecure(),
      (error, p) => (error ? reject(error) : resolve(p)),
    ),
  );
  return { calls, address: `127.0.0.1:${port}`, server };
}

describe('connection authentication', () => {
  let recording: Awaited<ReturnType<typeof startRecordingServer>>;
  beforeEach(async () => {
    recording = await startRecordingServer();
  });
  afterEach(() => {
    recording.server.forceShutdown();
  });

  function service(
    auth?: { type: 'none' } | { type: 'bearer'; token: string },
  ) {
    return new DefaultTemporalService({
      address: recording.address,
      auth,
      defaultNamespace: 'default',
      namespaces: ['default'],
      searchAttributes: {},
    });
  }

  it('sends the bearer token in the Authorization header, without TLS', async () => {
    const temporal = service({ type: 'bearer', token: 'test-token' });
    const connection = await temporal.getConnection();
    await expect(
      connection.workflowService.listWorkflowExecutions({
        namespace: 'default',
      }),
    ).rejects.toThrow();
    await temporal.close();
    expect(recording.calls.map(c => c.path)).toEqual([
      expect.stringMatching(/GetSystemInfo$/),
      expect.stringMatching(/ListWorkflowExecutions$/),
    ]);
    for (const call of recording.calls) {
      expect(call.authorization).toEqual(['Bearer test-token']);
    }
  });

  it('sends no Authorization header without authentication', async () => {
    const temporal = service();
    await temporal.getConnection();
    await temporal.close();
    expect(recording.calls).toHaveLength(1);
    expect(recording.calls[0].authorization).toEqual([]);
  });
});

describe('DefaultTemporalService', () => {
  const service = new DefaultTemporalService({
    address: 'localhost:7233',
    defaultNamespace: 'default',
    namespaces: ['default', 'other'],
    webUiBaseUrl: 'http://localhost:8080',
    searchAttributes: {},
  });

  it('checks namespaces', async () => {
    expect(service.isNamespaceAllowed('other')).toBe(true);
    expect(service.isNamespaceAllowed('secret')).toBe(false);
    await expect(service.getClient({ namespace: 'secret' })).rejects.toThrow(
      /not allowed/,
    );
  });

  it('builds Web UI links', () => {
    expect(
      service.getWebUiUrl({
        namespace: 'default',
        workflowId: 'a b',
        runId: 'r1',
      }),
    ).toBe(
      'http://localhost:8080/namespaces/default/workflows/a%20b/r1/history',
    );
    expect(
      service.getWebUiUrl({ namespace: 'default', workflowId: 'wf' }),
    ).toBe('http://localhost:8080/namespaces/default/workflows/wf');
  });
});

describe('a subclass of DefaultTemporalService', () => {
  it('makes the clients on the connection of its own getConnection, per namespace', async () => {
    const connection = {} as Connection;
    const getConnection = jest.fn(
      async (_options?: { namespace?: string }) => connection,
    );
    class OwnConnection extends DefaultTemporalService {
      getConnection(options?: { namespace?: string }) {
        return getConnection(options);
      }
    }
    const temporal = new OwnConnection({
      address: 'temporal.example.com:7233',
      defaultNamespace: 'default',
      namespaces: ['default', 'other'],
      searchAttributes: {},
    });
    const client = await temporal.getClient({ namespace: 'other' });
    expect(client.connection).toBe(connection);
    expect(client.options.namespace).toBe('other');
    expect(getConnection).toHaveBeenCalledWith({ namespace: 'other' });
  });
});

describe('connection options', () => {
  afterEach(() => jest.restoreAllMocks());

  async function connectOptions(options: {
    tls?: boolean;
    auth?: { type: 'none' } | { type: 'bearer'; token: string };
  }) {
    jest.restoreAllMocks();
    const connect = jest
      .spyOn(Connection, 'connect')
      .mockResolvedValue({} as Connection);
    await new DefaultTemporalService({
      address: 'temporal.example.com:7233',
      defaultNamespace: 'default',
      namespaces: ['default'],
      searchAttributes: {},
      ...options,
    }).getConnection();
    expect(connect).toHaveBeenCalledTimes(1);
    return connect.mock.calls[0][0];
  }

  it('connects without TLS by default, also with a bearer token', async () => {
    expect(await connectOptions({})).toEqual({
      address: 'temporal.example.com:7233',
      tls: false,
    });
    // The client would turn TLS on for an API key by itself.
    expect(
      await connectOptions({ auth: { type: 'bearer', token: 'test-token' } }),
    ).toEqual({
      address: 'temporal.example.com:7233',
      tls: false,
      apiKey: 'test-token',
    });
  });

  it('connects with TLS when configured', async () => {
    expect(
      await connectOptions({
        tls: true,
        auth: { type: 'bearer', token: 'test-token' },
      }),
    ).toEqual({
      address: 'temporal.example.com:7233',
      tls: true,
      apiKey: 'test-token',
    });
  });
});

describe('close', () => {
  afterEach(() => jest.restoreAllMocks());

  const options = {
    address: 'temporal.example.com:7233',
    defaultNamespace: 'default',
    namespaces: ['default'],
    searchAttributes: {},
  };

  it('does not reject while the connection is failing', async () => {
    jest
      .spyOn(Connection, 'connect')
      .mockRejectedValue(new Error('connection refused'));
    const temporal = new DefaultTemporalService(options);
    const connecting = temporal.getConnection().catch(() => undefined);
    await expect(temporal.close()).resolves.toBeUndefined();
    await connecting;
  });

  it('closes an open connection', async () => {
    const close = jest.fn().mockResolvedValue(undefined);
    jest
      .spyOn(Connection, 'connect')
      .mockResolvedValue({ close } as unknown as Connection);
    const temporal = new DefaultTemporalService(options);
    await temporal.getConnection();
    await temporal.close();
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('closes a connection that resolves after close and does not cache it', async () => {
    let resolveConnect: (connection: Connection) => void = () => undefined;
    const close = jest.fn().mockResolvedValue(undefined);
    const connect = jest.spyOn(Connection, 'connect').mockImplementation(
      () =>
        new Promise(resolve => {
          resolveConnect = resolve;
        }),
    );
    const temporal = new DefaultTemporalService(options);
    const first = temporal.getConnection();
    const closing = temporal.close();
    resolveConnect({ close } as unknown as Connection);
    await closing;
    await expect(first).rejects.toThrow('The Temporal connection was closed');
    expect(close).toHaveBeenCalledTimes(1);

    const closeAgain = jest.fn().mockResolvedValue(undefined);
    connect.mockResolvedValue({ close: closeAgain } as unknown as Connection);
    await expect(temporal.getConnection()).resolves.toEqual({
      close: closeAgain,
    });
    await temporal.close();
    expect(closeAgain).toHaveBeenCalledTimes(1);
  });

  it('does not drop a newer connection when an older connect fails', async () => {
    let rejectFirst: (error: Error) => void = () => undefined;
    const close = jest.fn().mockResolvedValue(undefined);
    jest
      .spyOn(Connection, 'connect')
      .mockImplementationOnce(
        () =>
          new Promise((_resolve, reject) => {
            rejectFirst = reject;
          }),
      )
      .mockResolvedValue({ close } as unknown as Connection);
    const temporal = new DefaultTemporalService(options);
    const first = temporal.getConnection().catch(() => undefined);
    const closing = temporal.close();
    const second = temporal.getConnection();
    rejectFirst(new Error('connection refused'));
    await closing;
    await first;
    await expect(second).resolves.toEqual({ close });
    await temporal.close();
    expect(close).toHaveBeenCalledTimes(1);
  });
});

describe('logs of the connection', () => {
  afterEach(() => jest.restoreAllMocks());

  const options = {
    address: 'temporal.example.com:7233',
    defaultNamespace: 'default',
    namespaces: ['default'],
    searchAttributes: {},
    tls: true,
    auth: { type: 'bearer' as const, token: 'test-token' },
  };

  it('says how the backend connects, without the token', async () => {
    jest.spyOn(Connection, 'connect').mockResolvedValue({} as Connection);
    const logger = recordingLogger();
    await new DefaultTemporalService(options, logger).getConnection();
    expect(logger.records).toEqual([
      {
        level: 'info',
        message: 'Connecting to Temporal',
        meta: {
          plugin: 'temporal',
          address: 'temporal.example.com:7233',
          tls: true,
          authType: 'bearer',
        },
      },
    ]);
    expect(JSON.stringify(logger.records)).not.toContain('test-token');
  });

  it('warns when the connection cannot be opened, and tries again on the next call', async () => {
    const failure = new Error('Failed to connect before the deadline');
    const connect = jest
      .spyOn(Connection, 'connect')
      .mockRejectedValueOnce(failure)
      .mockResolvedValue({} as Connection);
    const logger = recordingLogger();
    const service = new DefaultTemporalService(options, logger);
    await expect(service.getConnection()).rejects.toBe(failure);
    expect(logger.records).toContainEqual({
      level: 'warn',
      message: 'Could not open the connection to Temporal',
      meta: { plugin: 'temporal', address: 'temporal.example.com:7233' },
      error: failure,
    });
    await service.getConnection();
    expect(connect).toHaveBeenCalledTimes(2);
  });
});
