# 16. When data is missing: permissions, undecodable payloads, External Storage

English | [繁體中文](../zh-TW/user-guide/16-troubleshoot-missing-data.md)

## Goal

Diagnose why a page shows an empty list, a permission error, an undecodable payload, or an External Storage pointer.

## Prerequisites

- Sign in to Backstage and open the affected entity or workflow details page.
- See [Permissions](../reference/permissions.md#permissions), [Payloads the plugin cannot decode](../reference/screens-and-features.md#payloads-the-plugin-cannot-decode), and [Large payloads (External Storage)](../reference/configuration.md#large-payloads-external-storage).
- See [Glossary — Payloads and storage](../glossary.md#payloads-and-storage) for Payload Codec and External Storage terms.

## Steps

1. **Case A: HTTP 403 or 404 (missing workflows or blocked details page)**

   - If a direct URL returns 404, verify the workflow belongs to that `entityRef`. Shared Namespaces return 404 to prevent probing.
   - If the page returns 403, ask your platform team to grant `temporal.workflow.read` or `temporal.workflow.list`.
   - If the **Temporal** page is empty, verify `temporal.connection.namespaces` includes the target Namespace.

2. **Case B: Undecodable payload**

   - Select the step node to open the right panel and check the encoding name (such as `binary/encrypted`) and byte size.
   - The backend holds no decryption keys and runs no custom Data Converter. To decode encrypted payloads in Backstage, configure `temporal.codec.endpoint` for browser-side decoding (see [Task 17](17-configure-codec-server.md)). You can also select **Open in Temporal UI** to view via your Codec Server.

<!-- screenshot-id: ug-16-undecodable-payload -->

![Step panel of a Start step whose payload the plugin cannot decode. Number 2 marks the Encrypted (binary/encrypted) encoding, the size in bytes, and encryption-key-id.](../images/user-guide/ug-16-undecodable-payload.excalidraw.svg)

3. **Case C: `Stored in External Storage`**

   - Select the step node to inspect the size, object location (such as `s3://bucket/key`), and SHA-256 hash.
   - Use the copy buttons beside each field to copy the location or hash.
   - If `temporal.externalStorage.objectUrl` is configured, select **Open** to open your storage console with your own console permissions.

<!-- screenshot-id: ug-16-external-storage -->

![Step panel of buildReport. Number 3 marks Stored in External Storage, the size, the s3:// location, SHA-256, the copy buttons, and the Open link.](../images/user-guide/ug-16-external-storage.excalidraw.svg)

## Result

- You can distinguish expired or missing runs, missing permissions, encrypted Payload Codecs, and External Storage pointers.
- You know when to request permissions, adjust config, or switch to the Temporal Web UI or storage console.

## Troubleshooting

| Symptom                                              | Cause and fix                                                                                |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| No **Open** link next to External Storage            | Configure `temporal.externalStorage.objectUrl`, or copy the `s3://` location manually.       |
| HTTP 503 `Temporal did not answer in time`           | Temporal exceeded the read (10 s) or list (15 s) deadline, or returned `RESOURCE_EXHAUSTED`. |
| **Open in Temporal UI** is missing or points wrongly | Check `temporal.webUi.baseUrl` in `app-config.yaml`.                                         |

Previous: [15. View YAML workflow definitions and run status (Zigflow)](15-view-yaml-definition.md) | Next: [17. Decode encrypted payloads with a Codec Server](17-configure-codec-server.md)
