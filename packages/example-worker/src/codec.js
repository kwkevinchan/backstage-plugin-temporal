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

/*
 * A local Codec Server and one encrypted run, to try browser-side payload
 * decoding (temporal.codec.endpoint):
 *
 *   1. Serves POST /decode and POST /encode on CODEC_PORT (default 8888),
 *      with CORS for CODEC_CORS_ORIGIN (default http://localhost:3000).
 *   2. Runs a worker on the `backstage-example-codec` task queue whose
 *      payloads are encrypted (AES-256-GCM, `binary/encrypted`), starts one
 *      orderWorkflow with the workflow ID `example-codec-<suffix>` and waits
 *      for it to complete.
 *   3. Keeps serving the Codec Server until Ctrl+C.
 *
 * Start Backstage with
 * APP_CONFIG_temporal_codec_endpoint=http://localhost:8888 so the step panels
 * of that run show the decrypted values.
 *
 * The key is derived from a fixed phrase in this file. It only protects the
 * payloads of this local example: it is not a secret, and a real Codec Server
 * keeps its keys out of the source and checks who calls it. The server only
 * decodes payloads with its own key ID (DEMO_KEY_ID) and returns the others
 * unchanged, so payloads encrypted with another key stay undecodable.
 *
 * Environment: TEMPORAL_ADDRESS (default localhost:7233), TEMPORAL_NAMESPACE
 * (default `default`), CODEC_PORT, CODEC_CORS_ORIGIN.
 */
const {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} = require('node:crypto');
const http = require('node:http');
const { Client, Connection } = require('@temporalio/client');
const { NativeConnection, Worker } = require('@temporalio/worker');
const { temporal } = require('@temporalio/proto');
const activities = require('./activities');

const { Payload } = temporal.api.common.v1;

const address = process.env.TEMPORAL_ADDRESS || 'localhost:7233';
const namespace = process.env.TEMPORAL_NAMESPACE || 'default';
const port = Number(process.env.CODEC_PORT || 8888);
const allowedOrigin = process.env.CODEC_CORS_ORIGIN || 'http://localhost:3000';
const taskQueue = 'backstage-example-codec';

const ENCRYPTED = 'binary/encrypted';
const DEMO_KEY_ID = 'example-local-demo';
// Local example only, not a secret (see the comment at the top).
const DEMO_KEY = createHash('sha256')
  .update('backstage-plugin-temporal example codec, local demo only')
  .digest();
const IV_LENGTH = 12;
const TAG_LENGTH = 16;

function text(bytes) {
  return bytes ? Buffer.from(bytes).toString('utf8') : undefined;
}

/** AES-256-GCM: data is `iv | ciphertext | auth tag`, as in the samples. */
const codec = {
  async encode(payloads) {
    return payloads.map(payload => {
      const iv = randomBytes(IV_LENGTH);
      const cipher = createCipheriv('aes-256-gcm', DEMO_KEY, iv);
      const encrypted = Buffer.concat([
        cipher.update(Payload.encode(payload).finish()),
        cipher.final(),
      ]);
      return {
        metadata: {
          encoding: Buffer.from(ENCRYPTED),
          'encryption-key-id': Buffer.from(DEMO_KEY_ID),
        },
        data: Buffer.concat([iv, encrypted, cipher.getAuthTag()]),
      };
    });
  },
  async decode(payloads) {
    return payloads.map(payload => {
      const metadata = payload.metadata ?? {};
      if (
        text(metadata.encoding) !== ENCRYPTED ||
        text(metadata['encryption-key-id']) !== DEMO_KEY_ID
      ) {
        return payload;
      }
      const buf = Buffer.from(payload.data);
      const decipher = createDecipheriv(
        'aes-256-gcm',
        DEMO_KEY,
        buf.subarray(0, IV_LENGTH),
      );
      decipher.setAuthTag(buf.subarray(buf.length - TAG_LENGTH));
      return Payload.decode(
        Buffer.concat([
          decipher.update(buf.subarray(IV_LENGTH, buf.length - TAG_LENGTH)),
          decipher.final(),
        ]),
      );
    });
  },
};

/** Payloads in the JSON of the Codec Server protocol: bytes as base64. */
function fromJson(payload) {
  return {
    metadata: Object.fromEntries(
      Object.entries(payload.metadata ?? {}).map(([k, v]) => [
        k,
        Buffer.from(v, 'base64'),
      ]),
    ),
    data: Buffer.from(payload.data ?? '', 'base64'),
  };
}

function toJson(payload) {
  return {
    metadata: Object.fromEntries(
      Object.entries(payload.metadata ?? {}).map(([k, v]) => [
        k,
        Buffer.from(v).toString('base64'),
      ]),
    ),
    data: Buffer.from(payload.data ?? []).toString('base64'),
  };
}

function startCodecServer() {
  const server = http.createServer((req, res) => {
    // Credentials (cookies) are allowed, so the origin must be exact.
    res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Namespace');
    res.setHeader('Vary', 'Origin');
    if (req.method === 'OPTIONS') {
      res.writeHead(204).end();
      return;
    }
    const route = { '/decode': codec.decode, '/encode': codec.encode }[req.url];
    if (req.method !== 'POST' || !route) {
      res.writeHead(404).end();
      return;
    }
    const chunks = [];
    req.on('data', chunk => chunks.push(chunk));
    req.on('end', async () => {
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        const payloads = await route((body.payloads ?? []).map(fromJson));
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ payloads: payloads.map(toJson) }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'text/plain' });
        res.end(String(err?.message ?? err));
      }
    });
  });
  return new Promise(resolve =>
    server.listen(port, () => {
      console.log(
        `Codec Server on http://localhost:${port} (CORS origin ${allowedOrigin})`,
      );
      resolve(server);
    }),
  );
}

async function runEncryptedWorkflow() {
  const dataConverter = { payloadCodecs: [codec] };
  const connection = await Connection.connect({ address });
  const client = new Client({ connection, namespace, dataConverter });
  const suffix = Date.now().toString(36);
  const handle = await client.workflow.start('orderWorkflow', {
    taskQueue,
    workflowId: `example-codec-${suffix}`,
    args: [{ orderId: `order-${suffix}-c`, sku: 'BOOK-1', quantity: 3 }],
  });
  console.log(`Started ${handle.workflowId}`);
  const workerConnection = await NativeConnection.connect({ address });
  const worker = await Worker.create({
    connection: workerConnection,
    namespace,
    taskQueue,
    workflowsPath: require.resolve('./workflows'),
    activities,
    dataConverter,
  });
  await worker.runUntil(async () => {
    console.log(
      `orderWorkflow result (decrypted here): ${JSON.stringify(
        await handle.result(),
      )}`,
    );
  });
  await workerConnection.close();
  await connection.close();
}

async function main() {
  const server = await startCodecServer();
  await runEncryptedWorkflow();
  console.log('Serving the Codec Server until Ctrl+C');
  const stop = () => server.close(() => process.exit(0));
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
