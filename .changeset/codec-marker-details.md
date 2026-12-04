---
'@kwkevinchan/backstage-plugin-temporal-backend': patch
'@kwkevinchan/backstage-plugin-temporal': patch
---

Support browser-side Codec Server decoding for `MarkerRecorded` event `details` maps (local activities and side effects):

- `temporal-backend`: extract `markerRecordedEventAttributes.details.<name>.payloads` under `details.<name>` in `GET .../events/:eventId/payloads`.
- `temporal`: decode map-shaped marker `input` payloads key-by-key in `useDecodedPayload` and merge decoded payloads back into their original keys.
