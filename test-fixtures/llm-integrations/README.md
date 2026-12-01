# Histories of the official Temporal AI integrations

Event histories of workflows that use the official Temporal AI
integrations, in the protobuf JSON form of
`temporal workflow show --output json`. The tests of the LLM adapters in the
LLM backend module
(`plugins/temporal-backend-module-llm/src/service/llm/adapters.test.ts`)
read them. The models and the MCP server were fakes: no model service was
called. Task queues, workflow types, workflow IDs and worker identities
were renamed, and stack traces cut to their first line.

The files are left as the CLI wrote them, where times are ISO strings
(`"eventTime": "2026-…Z"`) and durations are strings like `"2s"`. The plugin
reads `HistoryEvent.toJSON()`, where both are `{ seconds, nanos }`, so the
tests read the files through `readHistoryFixture`
(`plugins/temporal-backend/src/__testUtils__/fixtures.ts`), which converts
the time and duration fields and leaves payloads alone.

| File                                | Integration and versions                                                                      | What runs                                                                                                                                                                                                                                                 | Model calls (input/output tokens)                                                          |
| ----------------------------------- | --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `vercel-ai-sdk-agent.json`          | `@temporalio/vercel-ai-sdk` 1.0.0, `ai` 7.0.159, TypeScript SDK 1.24.0                        | Two rounds of `generateText`, three `invokeModel` calls each: asks for `search_docs` (a tool defined in the workflow that runs the `searchDocs` activity), asks for `read_file` (an MCP tool, `docs-callTool`, which fails once and is retried), answers. | 6: 121/30, 201/18, 321/42, 122/30, 202/18, 322/42; reasoning 12 and 12; cache read 20 each |
| `vercel-ai-sdk-parallel-tools.json` | same, TypeScript SDK 1.25.0                                                                   | The first call asks for `search_docs` twice and `read_file` twice with the same arguments, the second for each twice with different arguments.                                                                                                            | 3: 101/41, 202/52, 303/13; reasoning 9; cache read 20 each                                 |
| `vercel-ai-sdk-streaming.json`      | same, `@temporalio/workflow-streams` 1.25.0                                                   | `streamText`: one `invokeModelStreaming` call with the summary `streamed call`; the stream is 11 `__temporal_workflow_stream_publish` signals.                                                                                                            | 1: 77/22; reasoning 5; cache read 20                                                       |
| `vercel-ai-sdk-summary.json`        | same                                                                                          | One round like the agent above, with `languageModel.summary: 'plan call'` on every `invokeModel`.                                                                                                                                                         | 3: 121/30, 201/18, 321/42; reasoning 12; cache read 20 each                                |
| `openai-agents-agent.json`          | `@temporalio/openai-agents` 1.24.0, `@openai/agents-core` 0.14.3, TypeScript SDK 1.24.0       | Two runs of `TemporalOpenAIRunner.run`: asks for `searchDocs` (`activityAsTool`), answers.                                                                                                                                                                | 4: 111/25, 261/40, 112/25, 262/40                                                          |
| `openai-agents-parallel-tools.json` | same                                                                                          | The first call asks for `searchDocs` twice with the same arguments, the second twice with different arguments.                                                                                                                                            | 3: 101/21, 202/22, 303/23                                                                  |
| `openai-agents-reasoning.json`      | same                                                                                          | One call that returns a `reasoning` item; the token details are lists (`[{"cached_tokens":20}]`).                                                                                                                                                         | 1: 150/60; reasoning 12; cache read 20                                                     |
| `openai-agents-streaming.json`      | same, `@temporalio/workflow-streams` 1.24.0                                                   | `run(..., { stream: true })`: one `invokeModelStreamActivity` call that returns its stream events; the token details are records (`{"cached_tokens":10}`).                                                                                                | 1: 70/6; cache read 10                                                                     |
| `openai-agents-summary.json`        | same                                                                                          | Two runs, with the summaries `plan call` and `model call for DocsAgent (object)` (a `ModelSummaryProvider`).                                                                                                                                              | 4: 111/25, 261/40, 112/25, 262/40                                                          |
| `codec-vercel-ai-sdk-agent.json`    | `@temporalio/vercel-ai-sdk` 1.0.0, TypeScript SDK 1.25.0, the encryption codec of the samples | One round of the agent above, every payload encrypted with the test key of `temporalio/samples-typescript` (`encryption`).                                                                                                                                | 3, unreadable without the codec                                                            |

## Re-recording

The standalone offline workers, fake models, fake MCP servers, and CLI runners
live under [`scripts/record-fixtures/`](../../scripts/record-fixtures/README.md)
so no external API keys or network calls are required and root workspace
dependencies remain untouched.

1. Start a local Temporal dev server (`1.32.1` or newer):

   ```bash
   temporal server start-dev --headless --port 7233
   ```

2. Install the pinned SDK packages for the integration you want to record:

   ```bash
   npm install --prefix scripts/record-fixtures/sdk-1.24 --no-package-lock
   npm install --prefix scripts/record-fixtures/sdk-1.25 --no-package-lock
   ```

3. Run the integration runner (writes sanitized JSON to
   `/tmp/recorded-fixtures/llm-integrations/` by default; accepts `--only`,
   `--out-dir`, and `--address` / `TEMPORAL_ADDRESS`):

   ```bash
   node scripts/record-fixtures/sdk-1.24/openai-agents/record.mjs
   node scripts/record-fixtures/sdk-1.24/vercel-ai-sdk/record.mjs
   node scripts/record-fixtures/sdk-1.25/vercel-ai-sdk/record.mjs
   ```

4. When exporting a run manually with `temporal workflow show --output json`,
   pipe it through [`sanitize.mjs`](../../scripts/record-fixtures/sanitize.mjs)
   to normalize `identity` fields (`client` / `worker@host`), truncate failure
   `stackTrace` strings to their first line, and rename workflow types or task
   queues while leaving encoded payload subtrees untouched:

   ```bash
   temporal workflow show --workflow-id <id> --run-id <runId> --output json | \
     node scripts/record-fixtures/sanitize.mjs \
       --workflow-type <name> \
       --task-queue <queue> \
       --out /tmp/recorded-fixtures/llm-integrations/<name>.json
   ```

5. Compare event counts, event groups, model call counts, and token details
   against the committed fixture and backend/frontend tests, run
   `node scripts/check-boundaries.mjs --file <recorded-files>` before updating
   any committed file in `test-fixtures/llm-integrations/`, and clean up
   temporary `scripts/record-fixtures/sdk-*/node_modules` directories afterward.
