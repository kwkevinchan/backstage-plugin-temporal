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

import {
  coreServices,
  createServiceFactory,
  createServiceRef,
  LoggerService,
} from '@backstage/backend-plugin-api';
import { Config } from '@backstage/config';
import {
  buildWorkflowPath,
  isValidNamespaceName,
  WorkflowRef,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import { Client, Connection } from '@temporalio/client';
import { SEARCH_ATTRIBUTE_NAME } from '@kwkevinchan/backstage-plugin-temporal-common/alpha';

/**
 * Names of the custom search attributes the plugin knows about.
 *
 * @public
 */
export interface TemporalSearchAttributeNames {
  /** Keyword attribute with the catalog entity reference of a workflow. */
  entityRef?: string;
  /** Keyword attribute with the user who started a workflow. */
  initiator?: string;
  /** KeywordList attribute with expected approvers, used to filter the approvals inbox. */
  approvers?: string;
}

/**
 * Shared connection to Temporal for backend plugins and modules.
 *
 * @public
 */
export interface TemporalService {
  /**
   * Returns a client for a namespace (default namespace when omitted).
   *
   * @remarks
   *
   * The client must use the connection that `getConnection` returns for the
   * same namespace. The plugin sets the deadline of a custom action with
   * `Connection.withDeadline` on that connection; calls of a client on
   * another connection run without a deadline.
   */
  getClient(options?: { namespace?: string }): Promise<Client>;
  /**
   * Returns the connection for a namespace (default namespace when omitted).
   * The plugin makes every call to Temporal on it, under
   * `Connection.withDeadline`. The default implementation has one connection
   * for every namespace.
   */
  getConnection(options?: { namespace?: string }): Promise<Connection>;
  getDefaultNamespace(): string;
  isNamespaceAllowed(namespace: string): boolean;
  getSearchAttributeNames(): TemporalSearchAttributeNames;
  /** Link to the execution in the Temporal Web UI, if `temporal.webUi` is set. */
  getWebUiUrl(ref: WorkflowRef): string | undefined;
}

/**
 * Authentication of the Temporal connection. `bearer` sends
 * `Authorization: Bearer <token>` with every call, as the JWT authorizer of a
 * self-hosted Temporal server expects. TLS is set apart from it
 * (`TemporalServiceOptions.tls`).
 *
 * @public
 */
export type TemporalConnectionAuth =
  | { type: 'none' }
  | { type: 'bearer'; token: string };

/**
 * Options of {@link DefaultTemporalService}, read from config by
 * {@link readTemporalServiceOptions}.
 *
 * @public
 */
export interface TemporalServiceOptions {
  address: string;
  /** Defaults to no authentication. */
  auth?: TemporalConnectionAuth;
  /** Connect with TLS. Defaults to false. */
  tls?: boolean;
  defaultNamespace: string;
  namespaces: string[];
  webUiBaseUrl?: string;
  searchAttributes: TemporalSearchAttributeNames;
}

/** Values `temporal.connection.auth.type` accepts. */
const AUTH_TYPES = ['none', 'bearer'];

function readAuth(connection: Config): TemporalConnectionAuth {
  const authType = connection.getOptionalString('auth.type') ?? 'none';
  if (!AUTH_TYPES.includes(authType)) {
    throw new Error(
      `Unsupported temporal.connection.auth.type: ${authType} (supported: ${AUTH_TYPES.join(
        ', ',
      )})`,
    );
  }
  if (authType === 'none') {
    return { type: 'none' };
  }
  const token = connection.getOptionalString('auth.token')?.trim();
  if (!token) {
    throw new Error(
      'temporal.connection.auth.token is required when auth.type is bearer',
    );
  }
  if (/\s/.test(token)) {
    throw new Error('temporal.connection.auth.token must not contain spaces');
  }
  return { type: 'bearer', token };
}

/**
 * `webUi.baseUrl` without a trailing slash. Only `http:` and `https:` URLs
 * make links; any other value is logged and ignored. Empty is ignored quietly.
 */
function readWebUiBaseUrl(
  value: string | undefined,
  logger?: LoggerService,
): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  try {
    const { protocol } = new URL(trimmed);
    if (protocol === 'http:' || protocol === 'https:') {
      return trimmed.replace(/\/+$/, '');
    }
  } catch {
    // Not a URL.
  }
  logger?.warn(
    'Ignoring temporal.webUi.baseUrl because it is not an http(s) URL',
  );
  return undefined;
}

/**
 * Reads {@link TemporalServiceOptions} from the root config: `temporal.connection`,
 * `temporal.webUi.baseUrl` and `temporal.searchAttributes`, with the checks
 * of the default factory of `temporalServiceRef`.
 *
 * @public
 */
export function readTemporalServiceOptions(
  config: Config,
  logger?: LoggerService,
): TemporalServiceOptions {
  const temporal = config.getConfig('temporal');
  const connection = temporal.getConfig('connection');
  const defaultNamespace =
    connection.getOptionalString('defaultNamespace') ?? 'default';
  const namespaces = connection.getOptionalStringArray('namespaces') ?? [
    defaultNamespace,
  ];
  for (const ns of [defaultNamespace, ...namespaces]) {
    if (!isValidNamespaceName(ns)) {
      throw new Error(`Invalid Temporal namespace in config: ${ns}`);
    }
  }
  if (!namespaces.includes(defaultNamespace)) {
    namespaces.push(defaultNamespace);
  }
  const auth = readAuth(connection);
  const searchAttributes: TemporalSearchAttributeNames = {
    entityRef: temporal.getOptionalString('searchAttributes.entityRef'),
    initiator: temporal.getOptionalString('searchAttributes.initiator'),
    approvers: temporal.getOptionalString('searchAttributes.approvers'),
  };
  for (const name of Object.values(searchAttributes)) {
    if (name !== undefined && !SEARCH_ATTRIBUTE_NAME.test(name)) {
      throw new Error(`Invalid search attribute name in config: ${name}`);
    }
  }
  return {
    address: connection.getString('address'),
    auth,
    tls: connection.getOptionalBoolean('tls') ?? false,
    defaultNamespace,
    namespaces,
    webUiBaseUrl: readWebUiBaseUrl(
      temporal.getOptionalString('webUi.baseUrl'),
      logger,
    ),
    searchAttributes,
  };
}

/**
 * Default implementation of {@link TemporalService}, the one of the default
 * factory of `temporalServiceRef`. The connection is opened on first use and
 * closed by `close()`.
 *
 * @remarks
 *
 * To connect differently, for example with a client certificate, extend it
 * and override `getConnection` and `close`: `getClient` makes its clients on
 * `this.getConnection()`. An override of `close` should call `super.close()`,
 * which also drops the clients made on the old connection.
 *
 * @public
 */
export class DefaultTemporalService implements TemporalService {
  readonly #options: TemporalServiceOptions;
  readonly #logger?: LoggerService;
  #connection?: Promise<Connection>;
  readonly #clients = new Map<string, Promise<Client>>();
  /** Bumped by `close` so a connection opened before it is not cached again. */
  #epoch = 0;

  constructor(options: TemporalServiceOptions, logger?: LoggerService) {
    this.#options = options;
    // The root logger has no plugin field. These connection logs are the
    // ones a `plugin=temporal` filter would otherwise miss.
    this.#logger = logger?.child({ plugin: 'temporal' });
  }

  /** One connection for every namespace, opened on the first call. */
  getConnection(_options?: { namespace?: string }): Promise<Connection> {
    if (!this.#connection) {
      const { address, auth } = this.#options;
      const tls = this.#options.tls === true;
      const bearer = auth?.type === 'bearer';
      const epoch = this.#epoch;
      this.#logger
        ?.child({ address, tls, authType: bearer ? 'bearer' : 'none' })
        .info('Connecting to Temporal');
      const pending = Connection.connect({
        address,
        // TLS only when configured (the client would turn it on for an API
        // key by itself). `apiKey` sends `Authorization: Bearer <token>`.
        tls,
        ...(bearer ? { apiKey: auth.token } : {}),
      }).then(
        connection => {
          if (epoch !== this.#epoch || this.#connection !== pending) {
            void connection.close().catch(() => undefined);
            throw new Error('The Temporal connection was closed');
          }
          return connection;
        },
        (error: unknown) => {
          // Only the connect that still owns the cache may clear it. A
          // failure after `close` must not drop the next connection.
          if (epoch === this.#epoch && this.#connection === pending) {
            this.#connection = undefined;
            this.#logger
              ?.child({ address })
              .warn(
                'Could not open the connection to Temporal',
                error instanceof Error ? error : undefined,
              );
          }
          throw error;
        },
      );
      this.#connection = pending;
    }
    return this.#connection;
  }

  getClient(options?: { namespace?: string }): Promise<Client> {
    const namespace = options?.namespace ?? this.#options.defaultNamespace;
    if (!this.isNamespaceAllowed(namespace)) {
      return Promise.reject(
        new Error(`Temporal namespace is not allowed: ${namespace}`),
      );
    }
    const existing = this.#clients.get(namespace);
    if (existing) return existing;
    const epoch = this.#epoch;
    const client = this.getConnection({ namespace }).then(connection => {
      if (epoch !== this.#epoch) {
        throw new Error('The Temporal connection was closed');
      }
      return new Client({ connection, namespace });
    });
    client.catch(() => {
      if (this.#clients.get(namespace) === client) {
        this.#clients.delete(namespace);
      }
    });
    if (epoch === this.#epoch) {
      this.#clients.set(namespace, client);
    }
    return client;
  }

  getDefaultNamespace(): string {
    return this.#options.defaultNamespace;
  }

  isNamespaceAllowed(namespace: string): boolean {
    return this.#options.namespaces.includes(namespace);
  }

  getSearchAttributeNames(): TemporalSearchAttributeNames {
    return { ...this.#options.searchAttributes };
  }

  getWebUiUrl(ref: WorkflowRef): string | undefined {
    const base = this.#options.webUiBaseUrl;
    if (!base) return undefined;
    const path = buildWorkflowPath({
      namespace: ref.namespace,
      workflowId: ref.workflowId,
    });
    // The Web UI addresses a run as /workflows/:workflowId/:runId/history.
    return ref.runId
      ? `${base}${path}/${encodeURIComponent(ref.runId)}/history`
      : `${base}${path}`;
  }

  /** Closes the connection; the next call opens a new one. */
  async close(): Promise<void> {
    this.#epoch += 1;
    const connection = this.#connection;
    this.#connection = undefined;
    this.#clients.clear();
    if (!connection) return;
    try {
      await (await connection).close();
    } catch {
      // A connection that failed to open, or one already closed because its
      // epoch ended, has nothing left to close.
    }
  }
}

/**
 * Service reference of the shared Temporal connection. Root scoped, so all
 * plugins share one connection.
 *
 * @public
 */
export const temporalServiceRef = createServiceRef<TemporalService>({
  id: 'temporal.client',
  scope: 'root',
  defaultFactory: async service =>
    createServiceFactory({
      service,
      deps: {
        config: coreServices.rootConfig,
        logger: coreServices.rootLogger,
        lifecycle: coreServices.rootLifecycle,
      },
      factory({ config, logger, lifecycle }) {
        const temporal = new DefaultTemporalService(
          readTemporalServiceOptions(config, logger),
          logger,
        );
        lifecycle.addShutdownHook(() => temporal.close());
        return temporal;
      },
    }),
});
