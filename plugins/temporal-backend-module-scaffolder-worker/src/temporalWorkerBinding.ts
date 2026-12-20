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

export interface WorkerConnectionOptions {
  address: string;
  tls?: boolean;
  apiKey?: string;
}

export interface WorkerConnectionLike {
  close(): Promise<void>;
}

export interface WorkerCreateOptions {
  connection: WorkerConnectionLike;
  namespace: string;
  taskQueue: string;
  activities: Record<string, (...args: any[]) => Promise<any>>;
  maxConcurrentActivityTaskExecutions?: number;
  shutdownGraceTime?: number;
  shutdownForceTime?: number;
}

export interface WorkerLike {
  run(): Promise<void>;
  shutdown(): void;
}

export interface TemporalWorkerRuntime {
  NativeConnection: {
    connect(options: WorkerConnectionOptions): Promise<WorkerConnectionLike>;
  };
  Worker: {
    create(options: WorkerCreateOptions): Promise<WorkerLike>;
  };
}

// `@temporalio/worker@1.24.0` declares `EventEmitter<[never]>` in
// `lib/worker.d.ts`, which fails `tsc --skipLibCheck false` under
// `@types/node` 26. Loading via a runtime variable keeps the runtime module
// resolution intact without pulling that declaration into type checking.
const TEMPORAL_WORKER_MODULE = '@temporalio/worker';

export function loadTemporalWorkerRuntime(): TemporalWorkerRuntime {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  return require(TEMPORAL_WORKER_MODULE) as TemporalWorkerRuntime;
}
