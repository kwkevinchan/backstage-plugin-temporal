---
'@kwkevinchan/backstage-plugin-temporal-common': minor
'@kwkevinchan/backstage-plugin-temporal-react': minor
'@kwkevinchan/backstage-plugin-temporal-backend': minor
'@kwkevinchan/backstage-plugin-temporal': minor
---

Add browser-side Temporal Codec Server decoding:

- `temporal-common`: add `RawTemporalPayload`, `WorkflowEventPayloadsResponse`, and optional `raw` base64 payload on the `undecodable` branch of `DecodedPayload`.
- `temporal-backend`: add `GET /namespaces/:namespace/workflows/:workflowId/runs/:runId/events/:eventId/payloads` (read-only, early-stopping pagination up to 5000 events) and include inline `raw` base64 payloads on undecodable non-history payloads (query results, schedule arguments).
- `temporal-react`: add `temporalCodecApiRef`, `TemporalCodecApi`, and `TemporalApi.getEventPayloads`.
- `temporal`: add `temporal.codec.endpoint` and `temporal.codec.includeCredentials` frontend configuration, default `TemporalCodecClient` (`POST <endpoint>/decode` with `X-Namespace`, never sending Backstage tokens), lazy decoding in `StepDrawer` / `PayloadView`, and export `useDecodedPayload` + `CodecDecodeContext` from `@kwkevinchan/backstage-plugin-temporal/ui` for companion modules.
