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

export interface Config {
  /** Configuration of the unofficial Temporal plugin. */
  temporal?: {
    /**
     * Path of the Temporal page in the app, `/temporal` by default. A finished
     * Scaffolder task only redirects to links under it.
     * @visibility frontend
     */
    pagePath?: string;
    connection?: {
      /**
       * Namespace used when an entity has none. Defaults to `default`.
       * @visibility frontend
       */
      defaultNamespace?: string;
      /**
       * Namespaces offered in namespace switchers (for example on the
       * approvals page).
       * @visibility frontend
       */
      namespaces?: string[];
    };
    /**
     * The operations that change workflows. The backend reads the same
     * settings and checks them again.
     */
    control?: {
      /**
       * Show the buttons that change workflows (Signal, Update, Cancel,
       * Terminate, Rerun, Pause, Unpause, custom actions, Start workflow,
       * and Pause, Resume and Run now on schedules). Defaults to true. Set
       * it to false together with the backend, which then serves none of
       * those routes.
       * @visibility frontend
       */
      enabled?: boolean;
      /**
       * Signal names offered in the Signal dialog. Empty or absent allows
       * every name.
       * @visibility frontend
       */
      allowedSignals?: string[];
      /**
       * Update names offered in the Update dialog. Empty or absent allows
       * every name.
       * @visibility frontend
       */
      allowedUpdates?: string[];
      /**
       * Show Pause on a running workflow and Unpause on a paused one.
       * Defaults to false. Set it together with the backend. Needs
       * Temporal Server 1.30 or newer with `frontend.WorkflowPauseEnabled`.
       * A paused workflow is still shown, and still treated as open, when
       * this is false.
       * @visibility frontend
       */
      pauseEnabled?: boolean;
    };
    /** Temporal Web UI, used for "Open in Temporal UI" links. */
    webUi?: {
      /**
       * For example `http://localhost:8080`. Only `http:` and `https:` URLs
       * make links.
       * @visibility frontend
       */
      baseUrl?: string;
    };
    /**
     * Temporal External Storage: payloads that workers store outside the
     * workflow history. The plugin shows where they are stored.
     */
    externalStorage?: {
      /**
       * Template of a link to a stored payload, for example
       * `https://console.example.com/s3/{bucket}?prefix={key}`. `{bucket}`
       * and `{key}` are replaced with the URL-encoded bucket and key. Only
       * `https:` templates are used. Without it there is no link.
       * @visibility frontend
       */
      objectUrl?: string;
    };
    /**
     * Browser-side payload decoding through a Temporal Codec Server. The
     * endpoint must come from app-config, never from catalog annotations.
     */
    codec?: {
      /**
       * Base URL of the Codec Server, for example `https://codec.example.com`.
       * The browser posts `{ payloads }` to `<endpoint>/decode` with the
       * `X-Namespace` header. Only `http:` and `https:` URLs are used.
       * @visibility frontend
       */
      endpoint?: string;
      /**
       * Send cookies (`credentials: 'include'`) to the Codec Server. Defaults
       * to true. Backstage tokens are never sent by the default client.
       * @visibility frontend
       */
      includeCredentials?: boolean;
    };
  };
}
