# 17. Decode encrypted payloads with a Codec Server

English | [繁體中文](../zh-TW/user-guide/17-configure-codec-server.md)

## Goal

Configure browser-side Temporal Payload decoding so users can view encrypted step inputs, outputs, and Query or Update results directly in Backstage without giving decryption keys to the Backstage backend.

## Prerequisites

- A running [Temporal Codec Server](https://docs.temporal.io/codec-server) reachable from users' browsers at an `http://` or `https://` URL.
- `@kwkevinchan/backstage-plugin-temporal` and `@kwkevinchan/backstage-plugin-temporal-backend` installed (see [Task 1](01-install-and-connect.md)).
- See [Payload decoding (Codec Server)](../reference/configuration.md#payload-decoding-codec-server) and [Security](../reference/security.md) for CORS, CSP, and credential rules.
- See [Glossary — Payloads and storage](../glossary.md#payloads-and-storage) for Payload Codec terms.
- To try it in the development environment, run `yarn workspace example-worker codec`: it starts a Codec Server on `http://localhost:8888` (CORS for `http://localhost:3000`) and one encrypted run, `example-codec-…`. Start Backstage with `APP_CONFIG_temporal_codec_endpoint=http://localhost:8888`. The key of that Codec Server is a fixed example value for local use only.

## Steps

1. Add `temporal.codec` to `app-config.yaml`:

   ```yaml
   temporal:
     codec:
       endpoint: https://codec.example.com
       includeCredentials: true
   ```

   `temporal.codec.endpoint` only accepts `http:` or `https:` URLs. `temporal.codec.includeCredentials` defaults to `true` so browser cookies or SSO sessions are sent to the Codec Server.

2. Configure CORS on your Codec Server for the Backstage frontend origin:

   - `Access-Control-Allow-Origin`: exact Backstage origin (for example `https://backstage.example.com`). When `includeCredentials` is `true`, `*` is rejected by browsers.
   - `Access-Control-Allow-Credentials: true` (required when `includeCredentials: true`; if your Codec Server does not use cookies and responds with `*`, set `temporal.codec.includeCredentials: false`).
   - `Access-Control-Allow-Methods`: `POST, OPTIONS`.
   - `Access-Control-Allow-Headers`: `Content-Type` (plus any custom auth header if you override `temporalCodecApiRef`).

3. If your Backstage deployment configures a strict Content Security Policy, allow the Codec Server origin in `backend.csp.connect-src`:

   ```yaml
   backend:
     csp:
       connect-src: ["'self'", 'http:', 'https:', 'https://codec.example.com']
   ```

4. _(Optional)_ If your Codec Server requires a custom bearer token or header instead of browser cookies, override `temporalCodecApiRef` in your Backstage frontend app. The default `TemporalCodecClient` never forwards the Backstage `Authorization` token to the Codec Server.

5. Open a workflow execution whose payloads use a custom Payload Codec (such as `binary/encrypted`), select a step node to open the right drawer, or run a Query or Update that returns an encrypted payload.

<!-- screenshot-id: ug-17-codec-decoded -->

![Step panel of reserveStock in the encrypted example-codec run. Number 5 marks the Input and Output that the browser decoded through the Codec Server.](../images/user-guide/ug-17-codec-decoded.excalidraw.svg)

## Result

- The Backstage backend never holds decryption keys and never decodes encrypted payloads.
- Opening an encrypted step lazily fetches the raw base64 payloads from `GET /api/temporal/.../events/:eventId/payloads` (limited to the first 5,000 history events) and sends them directly from the browser to `POST <endpoint>/decode`.
- Encrypted Query and Update results decode inline from the response `raw` payloads.
- Decoded plaintext stays in browser memory only.

## Troubleshooting

| Symptom                                                  | Cause and fix                                                                                                                                              |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Browser console reports a CORS error                     | Verify `Access-Control-Allow-Origin` matches the Backstage origin (not `*` when `includeCredentials: true`) and `Access-Control-Allow-Credentials: true`.  |
| Request blocked by CSP (`connect-src`)                   | Add the Codec Server origin to `backend.csp.connect-src` in `app-config.yaml`.                                                                             |
| Step drawer shows raw encrypted metadata instead of JSON | Check that `temporal.codec.endpoint` is set to an `http:` or `https:` URL and reachable from the browser.                                                  |
| Codec decode error banner in the step drawer             | Check whether the Codec Server returned HTTP 401/403 (missing session cookie or custom `temporalCodecApiRef` header) or could not find the encryption key. |
| Event beyond 5,000 history events cannot decode          | Open the run in the Temporal Web UI via **Open in Temporal UI**; the lazy raw payload endpoint caps history scans at 5,000 events.                         |

Previous: [16. When data is missing: permissions, undecodable payloads, External Storage](16-troubleshoot-missing-data.md) | Next: [18. Approve or reject workflows from `/temporal-approvals`](18-approve-workflows.md)
