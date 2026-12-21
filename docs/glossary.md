# Glossary

English | [繁體中文](zh-TW/glossary.md)

This glossary defines the terms used across all three documentation layers
(user docs, guides, and code tour) and in the codebase.

Reference commit: `df66215`.

- [Writing conventions](#writing-conventions)
- [Easily confused terms](#easily-confused-terms): query, namespace, workflow, worker, message/handler/definition, operation/action, permissions
- [Temporal terms](#temporal-terms)
- [Backstage terms](#backstage-terms)
- [Plugin terms](#plugin-terms)
- [Codebase terms](#codebase-terms)

## Writing conventions

- Use one term for one meaning across every document.
- Keep Temporal and Backstage proper nouns in their official capitalization
  (for example, `Workflow ID`, `Task Queue`, `Search Attribute`).
- Wrap code identifiers, config keys, paths, and commands in backticks.
- When "workflow" appears alone, it means a Workflow Execution. Write
  "workflow type" for a Workflow Type and "run" for a single Run.
- In Traditional Chinese docs, follow [the Chinese glossary](zh-TW/glossary.md)
  to decide which terms stay in English and which use Chinese.
- Add new terms to this glossary before using them in other documents.

## Easily confused terms

The same word means different things in different layers. Use the distinct
terms in the **Use** column.

### query

| Meaning                                                      | Target                   | Use              | Code examples                                                                                                                                                                          |
| ------------------------------------------------------------ | ------------------------ | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Temporal Query: calls a workflow handler and returns a value | Temporal Server → Worker | Query            | Route `POST .../query`, permission `temporal.workflow.query`, `plugins/temporal-backend/src/services/WorkflowQueries.ts#query`                                                         |
| SQL-like filter that searches workflows                      | Visibility search index  | visibility query | `plugins/temporal-backend/src/services/visibilityQuery.ts#buildEntityVisibilityQuery`, `plugins/temporal-backend/src/access/DefaultTemporalAccessService.ts#criteriaToVisibilityQuery` |
| Read-side service class (contrasted with `WorkflowCommands`) | Internal                 | query service    | `WorkflowQueries`, `WorkflowListQueries`, `CatalogWorkflowQueries`, `LlmWorkflowQueries` (LLM module)                                                                                  |
| Lookup against the Backstage catalog                         | Catalog backend          | catalog query    | `catalog.getEntityByRef`, `catalog.getEntities`                                                                                                                                        |

### namespace

| Meaning                                  | Use              | Examples                                                                                    |
| ---------------------------------------- | ---------------- | ------------------------------------------------------------------------------------------- |
| Isolation unit on a Temporal Server      | Namespace        | `default`; config `temporal.connection.namespaces`                                          |
| Middle segment of a Backstage entity ref | entity namespace | `default` in `component:default/orders`; `:namespace` in `/entities/:kind/:namespace/:name` |

Both default to `default`, but they are unrelated.

### workflow, execution, run, chain

| Term                      | Meaning                                                                              | Identifier                    |
| ------------------------- | ------------------------------------------------------------------------------------ | ----------------------------- |
| Workflow Type             | Name of a Workflow Definition                                                        | Name, such as `orderWorkflow` |
| Workflow Execution        | One started instance of a Workflow Type                                              | Workflow ID                   |
| Run                       | One segment of an execution; Continue-As-New, retry, cron, or Reset starts a new Run | Run ID                        |
| Workflow Execution Chain  | Ordered sequence of Runs sharing one Workflow ID                                     | First Run's Run ID            |
| `TemporalWorkflow` entity | Catalog entity that represents one Workflow Type                                     | Entity ref                    |

When "workflow" appears alone, it means a Workflow Execution.

### worker

| Meaning                                                                     | Use                                        |
| --------------------------------------------------------------------------- | ------------------------------------------ |
| Process that runs workflow and Activity code, deployed by the workflow team | Worker                                     |
| Sample worker in this repository for demos and tests                        | example worker (`packages/example-worker`) |

The plugin is not a Worker and does not connect directly to Workers.

### message, handler, definition

All three are official Temporal terms with distinct roles:

| Term       | Meaning                                                        | Code example                                   |
| ---------- | -------------------------------------------------------------- | ---------------------------------------------- |
| message    | External interaction with a workflow: Signal, Query, or Update | Payload `{ name, args }` sent by the plugin    |
| definition | Name and type signature of a message                           | `defineSignal('approve')`                      |
| handler    | Function inside workflow code that handles a message           | `setHandler(defineSignal('approve'), () => …)` |

A workflow accepts only the messages registered with `setHandler`. The
built-in `__temporal_workflow_metadata` Query returns their definitions
(`signalDefinitions`, `queryDefinitions`, `updateDefinitions`).

The plugin route `GET .../message-definitions` returns
`WorkflowMessageDefinition` items. It merges metadata from the workflow with
descriptions in the entity's `spec.messages`.

### operation, action

| Meaning                                                         | Use               | Examples                                                                                       |
| --------------------------------------------------------------- | ----------------- | ---------------------------------------------------------------------------------------------- |
| Built-in command that changes a workflow or schedule            | operation         | Start, Signal, Update, Pause, Unpause, Cancel, Terminate, Rerun, Schedule Pause/Resume/Trigger |
| Custom workflow command added through a backend extension point | control action    | `temporalControlExtensionPoint`, `POST .../actions/:actionId`                                  |
| Single step inside a Scaffolder template                        | Scaffolder action | `temporal:workflow:start`, `temporal:workflow:wait`, `temporal:workflow:signal`                |
| Action in the Backstage actions registry for AI and MCP clients | registry action   | `temporal:start-workflow`, `temporal:get-workflow`                                             |
| Work that a Temporal Schedule runs on each trigger              | Schedule action   | Start a workflow execution                                                                     |

### permissions: read, list

The plugin defines 10 permissions in
`plugins/temporal-common/src/permissions.ts`. The two read permissions split
entity-scoped reads from namespace-wide browsing:

| Term | Permission               | Resource type       | Meaning                                                                          |
| ---- | ------------------------ | ------------------- | -------------------------------------------------------------------------------- |
| read | `temporal.workflow.read` | `catalog-entity`    | Read workflow details, Event History, graph, and result through a catalog entity |
| list | `temporal.workflow.list` | `temporal-workflow` | List and open workflows directly on the Temporal page without a catalog entity   |

The remaining 8 permissions are `catalog-entity` resource permissions for
queries and operations:

- `temporal.workflow.query`
- `temporal.workflow.start`
- `temporal.workflow.signal`
- `temporal.workflow.pause` (covers both Pause and Unpause)
- `temporal.workflow.update`
- `temporal.workflow.cancel`
- `temporal.workflow.terminate`
- `temporal.workflow.rerun`

## Temporal terms

This section introduces Temporal terms for readers new to Temporal. See
[Temporal Primer](temporal-primer.md) for a walkthrough and
[From Temporal concepts to the plugin](concepts-to-plugin.md) for UI mappings.

Temporal provides durable execution for long-running workflows. You write a
multi-step process (such as order → approval → charge → ship) as regular code.
Temporal records every step result and resumes from that history after crashes
or restarts.

### Quick reference

| Term                                                 | Summary                                                                   | Official documentation                                                                                    |
| ---------------------------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| [Temporal Service](#temporal-service)                | Records workflow state and dispatches tasks; does not run user code       | [Temporal Service](https://docs.temporal.io/temporal-service)                                             |
| [Frontend](#frontend)                                | Sole external gRPC entry point of the Temporal Service                    | [Temporal Service](https://docs.temporal.io/temporal-service)                                             |
| [Client](#client)                                    | Program that sends requests to Temporal; the plugin backend is a Client   | [How Temporal works](https://docs.temporal.io/encyclopedia/architecture/how-temporal-works)               |
| [Worker](#worker-1)                                  | Process that executes workflow and Activity code                          | [Workers](https://docs.temporal.io/workers)                                                               |
| [Task Queue](#task-queue)                            | Named queue the server uses to dispatch tasks to Workers                  | [Task Queue](https://docs.temporal.io/task-queue)                                                         |
| [Namespace](#namespace-1)                            | Isolation unit on a Temporal Service                                      | [Namespaces](https://docs.temporal.io/namespaces)                                                         |
| [Workflow Definition](#workflow-definition)          | Code that defines the steps of a workflow                                 | [Workflow Definition](https://docs.temporal.io/workflow-definition)                                       |
| [Workflow Type](#workflow-type)                      | Name of a Workflow Definition                                             | [Workflow Definition](https://docs.temporal.io/workflow-definition)                                       |
| [Workflow Execution](#workflow-execution)            | One started execution of a Workflow Type                                  | [Workflow Execution](https://docs.temporal.io/workflow-execution)                                         |
| [Workflow ID](#workflow-id)                          | Business identifier assigned by the caller                                | [Workflow Execution](https://docs.temporal.io/workflow-execution)                                         |
| [Run, Run ID](#run-run-id)                           | One segment of an execution and its server-generated UUID                 | [Workflow Execution](https://docs.temporal.io/workflow-execution)                                         |
| [Activity](#activity)                                | Single step that interacts with external systems                          | [Activity Execution](https://docs.temporal.io/activity-execution)                                         |
| [Pending Activity](#pending-activity)                | Scheduled Activity that has not finished yet                              | [Activity Execution](https://docs.temporal.io/activity-execution)                                         |
| [Timer](#timer)                                      | Server-managed wait inside a workflow                                     | [Timers](https://docs.temporal.io/workflow-execution/timers-delays)                                       |
| [Retry Policy](#retry-policy)                        | Rules for retry backoff, maximum attempts, and non-retryable errors       | [Retry Policies](https://docs.temporal.io/encyclopedia/retry-policies)                                    |
| [Child Workflow](#child-workflow)                    | Independent workflow started by another workflow                          | [Child Workflows](https://docs.temporal.io/child-workflows)                                               |
| [Event, Event History](#event-event-history)         | Append-only log of everything that happened in a Run                      | [Event History](https://docs.temporal.io/encyclopedia/event-history)                                      |
| [Workflow Task](#workflow-task)                      | Task instructing a Worker to advance workflow code                        | [Tasks](https://docs.temporal.io/tasks)                                                                   |
| [Replay, determinism](#replay-determinism)           | Rebuilding in-memory workflow state from Event History                    | [Event History](https://docs.temporal.io/encyclopedia/event-history)                                      |
| [message, handler](#message-handler)                 | External interaction mechanisms and their workflow callbacks              | [Message Passing](https://docs.temporal.io/encyclopedia/workflow-message-passing)                         |
| [Signal](#signal)                                    | Asynchronous notification sent to a workflow without waiting for a result | [Message Passing](https://docs.temporal.io/encyclopedia/workflow-message-passing)                         |
| [Query](#query-1)                                    | Synchronous read of current workflow state with no side effects           | [Message Passing](https://docs.temporal.io/encyclopedia/workflow-message-passing)                         |
| [Update](#update)                                    | Synchronous write to a workflow that returns a result or error            | [Message Passing](https://docs.temporal.io/encyclopedia/workflow-message-passing)                         |
| [Pause, Unpause](#pause-unpause)                     | Halt and resume workflow progress without closing the execution           | [Workflow Pause](https://docs.temporal.io/encyclopedia/workflow/workflow-pause)                           |
| [Cancel, Terminate](#cancel-terminate)               | Request cooperative shutdown, or stop the execution immediately           | [Cancellation & Termination](https://docs.temporal.io/encyclopedia/workflow/cancellation-and-termination) |
| [Reset](#reset)                                      | Terminate the current Run and start a new Run from an earlier event       | [Glossary](https://docs.temporal.io/glossary)                                                             |
| [Continue-As-New](#continue-as-new)                  | Close the current Run and start a fresh Run with the same Workflow ID     | [Continue-As-New](https://docs.temporal.io/workflow-execution/continue-as-new)                            |
| [Schedule, overlap policy](#schedule-overlap-policy) | Recurring workflow trigger and rule for overlapping executions            | [Schedule](https://docs.temporal.io/schedule)                                                             |
| [Visibility, List Filter](#visibility-list-filter)   | Search and count index plus its SQL-like query syntax                     | [Visibility](https://docs.temporal.io/visibility)                                                         |
| [Search Attribute](#search-attribute)                | Indexed metadata field searchable in Visibility                           | [Search Attributes](https://docs.temporal.io/search-attribute)                                            |
| [Memo](#memo)                                        | Non-indexed metadata attached to a workflow                               | [Glossary](https://docs.temporal.io/glossary)                                                             |
| [describe](#describe)                                | Strongly consistent API that reads one execution's current state          | [Visibility](https://docs.temporal.io/visibility)                                                         |
| [Payload, Data Converter](#payload-data-converter)   | Serialized data envelope and conversion layer                             | [Data Conversion](https://docs.temporal.io/dataconversion)                                                |
| [Codec](#codec)                                      | Optional encryption or compression layer after the Data Converter         | [Codecs & Encryption](https://docs.temporal.io/production-deployment/data-encryption)                     |
| [External Storage](#external-storage)                | Stores large Payloads in object storage and leaves a reference in history | [External Storage](https://docs.temporal.io/external-storage)                                             |
| [Event Group](#event-group)                          | Experimental step grouping emitted by workflow code                       | [Glossary](https://docs.temporal.io/glossary)                                                             |
| [gRPC status codes](#grpc-status-codes)              | Standard gRPC error codes returned by the Temporal Server                 | [Temporal Service](https://docs.temporal.io/temporal-service)                                             |

### Architecture participants

#### Temporal Service

- **What it is.** The Temporal Server ([docs](https://docs.temporal.io/temporal-service)).
  It records every workflow event and places pending tasks onto queues. It never
  runs user application code.
- **Why it is separate.** Your application code, libraries, and credentials stay
  inside your own Worker processes.
- **Analogy.** A durable state store combined with a task queue.
- **In this plugin.** The backend talks only to the Temporal Service, whether
  self-hosted or Temporal Cloud.

#### Frontend

- **What it is.** The single external gRPC entry point of the Temporal Service
  ([docs](https://docs.temporal.io/temporal-service)). Clients, Workers, CLI
  tools, and Web UI all connect only to Frontend.
- **In this plugin.** Set `temporal.connection.address` to the Frontend host and
  port. Frontend enforces rate limits and returns `RESOURCE_EXHAUSTED` when
  throttled.

#### Client

- **What it is.** Any program that calls the Temporal Service to start, signal,
  query, or list workflows
  ([docs](https://docs.temporal.io/encyclopedia/architecture/how-temporal-works)).
  A Client does not execute workflow code.
- **In this plugin.** The backend plugin is a Client built on
  `@temporalio/client`. Published packages never depend on Temporal Worker
  packages.

#### Worker

- **What it is.** A process operated by the workflow team that executes workflow
  and Activity code ([docs](https://docs.temporal.io/workers)). It registers its
  workflow types and Activities, then long-polls a Task Queue for tasks.
- **Properties.**
  - Workers open outbound connections only. Neither the server nor this plugin
    calls a Worker directly.
  - Multiple Workers can poll the same Task Queue to share load and survive
    failures.
  - If all Workers stop, workflows stay queued and resume when a Worker returns.
- **Analogy.** A queue consumer such as Sidekiq or Celery.
- **In this plugin.** The plugin does not list Workers or monitor Worker health.
  An unassigned Activity shows `Waiting for a worker`. Only Query and Update
  require an online Worker. `packages/example-worker` is the repository's sample
  Worker.

#### Task Queue

- **What it is.** A named queue on the Temporal Service that routes tasks to
  Workers ([docs](https://docs.temporal.io/task-queue)).
- **Properties.**
  - Task Queues are created automatically on first use.
  - Starting a workflow requires a Task Queue, which chooses the Worker pool.
  - One Task Queue name backs two internal queues: Workflow Tasks and Activity
    Tasks.
- **Analogy.** A named message queue or topic.
- **In this plugin.** Entity annotation `temporal.io/task-queue` or
  `spec.taskQueue` matches workflows to an entity and defaults new starts.

#### Namespace

- **What it is.** An isolation boundary on the Temporal Service
  ([docs](https://docs.temporal.io/namespaces)). Each Namespace has separate
  workflows, retention periods, and access controls.
- **Retention.** After a workflow closes, the server deletes its history once the
  Namespace retention period expires (for example, 7 days). Missing old workflows
  usually mean retention expired.
- **Analogy.** A database schema or multi-tenant partition.
- **In this plugin.** The backend serves only Namespaces listed in
  `temporal.connection.namespaces` and rejects all others. The plugin never
  creates or modifies Namespaces. It is unrelated to Backstage entity namespaces
  (see [namespace](#namespace)).

### Workflows and runs

#### Workflow Definition

- **What it is.** The code that describes workflow steps
  ([docs](https://docs.temporal.io/workflow-definition)). In TypeScript, it is an
  `async` function:

  ```ts
  export async function orderWorkflow(order: Order) {
    await approve(order); // Activity
    await sleep('5 minutes'); // Timer
    await charge(order); // Activity
  }
  ```

- **Constraint.** Workflow code must be deterministic (see
  [Replay, determinism](#replay-determinism)). Put external calls inside
  Activities.
- **In this plugin.** The core plugin does not read workflow source code. The
  optional Zigflow module displays YAML workflow definitions on the
  **Definition** tab.

#### Workflow Type

- **What it is.** The name of a Workflow Definition, usually the function name
  such as `orderWorkflow` ([docs](https://docs.temporal.io/workflow-definition)).
- **Analogy.** A class name.
- **In this plugin.** Mapped to `spec.workflowType` on a `TemporalWorkflow`
  entity or to `temporal.io/workflow-type`. One `TemporalWorkflow` entity
  represents one Workflow Type.

#### Workflow Execution

- **What it is.** One started execution of a Workflow Type
  ([docs](https://docs.temporal.io/workflow-execution)), such as processing order 123.
- **Analogy.** An object instance of a class.
- **Statuses.** Statuses fall into open and closed groups:
  - Open: `Running`, `Paused` (requires Temporal Server 1.30 or newer)
  - Closed: `Completed`, `Failed`, `Canceled`, `Terminated`, `TimedOut`,
    `ContinuedAsNew`
  - Runtime fallback: `Unknown` (list endpoints reject `?status=Unknown`)
- **In this plugin.** One row in a workflow list and its detail page. Throughout
  the docs, "workflow" alone means a Workflow Execution.

#### Workflow ID

- **What it is.** A caller-chosen business identifier such as `order-123`
  ([docs](https://docs.temporal.io/workflow-execution)). If omitted, the SDK
  generates one.
- **Why it matters.** At most one open execution in a Namespace may hold a given
  Workflow ID at any time. Using a business key prevents duplicate processing.
  After the execution closes, `workflowIdReusePolicy` controls reuse.
- **In this plugin.** Shown in the **Workflow ID** column and embedded in detail
  page URLs.

#### Run, Run ID

- **What it is.** One segment of a Workflow Execution, with its own Event History
  and server-generated UUID ([docs](https://docs.temporal.io/workflow-execution)).
- **When a new Run starts.** Continue-As-New, Reset, Cron schedules, and workflow
  retries keep the same Workflow ID and assign a new Run ID.
- **Relationship.** Workflow ID identifies the business process. Run ID
  identifies one segment of it. Queries without a Run ID target the latest Run.
- **In this plugin.** Shown in the detail header as **Run ID** and `Run 2 of 3`.
  The backend pins the Run ID after loading a workflow so reads stay consistent.

### Steps inside a workflow

#### Activity

- **What it is.** One step that performs external I/O, such as calling an API,
  writing a database, or calling an LLM
  ([docs](https://docs.temporal.io/activity-execution)). Activities have no
  determinism restriction.
- **Why separate.** Workflow code must replay safely. Placing side effects in
  Activities lets Temporal record each outcome and reuse it during replay.
- **Properties.** Activities support retries, timeouts, and heartbeats for
  long-running work.
- **Analogy.** A gateway call in clean architecture.
- **In this plugin.** Most boxes in the step graph represent Activities. Select a
  step to inspect inputs, outputs, attempts, and errors.

#### Pending Activity

- **What it is.** A scheduled Activity that has not finished yet
  ([docs](https://docs.temporal.io/activity-execution)). It may wait for a
  Worker, run now, or wait between retries.
- **In this plugin.** Returned by `describe`. The plugin uses it to show current
  progress, `Waiting for a worker`, retry backoff, and the **Pending activities**
  table on the **Details** tab.

#### Timer

- **What it is.** A server-managed wait such as `sleep('24 hours')` or a Signal
  timeout ([docs](https://docs.temporal.io/workflow-execution/timers-delays)).
- **Properties.** The server tracks the timer with no Worker memory held during
  the wait.
- **In this plugin.** Shown as a `Timer 24h` box with its scheduled firing time.

#### Retry Policy

- **What it is.** Failure retry rules covering initial interval, backoff
  coefficient, maximum interval, maximum attempts, and non-retryable errors
  ([docs](https://docs.temporal.io/encyclopedia/retry-policies)).
- **Caution.** Activities retry forever by default (starting at 1 second,
  doubling up to 100 seconds). Workflows do not retry by default.
- **In this plugin.** The plugin shows outcomes rather than policy definitions:
  `×3` badges on steps and attempt spans on the timeline. Temporal keeps only the
  latest attempt and previous failure.

#### Child Workflow

- **What it is.** An independent workflow started by another workflow in the same
  Namespace ([docs](https://docs.temporal.io/child-workflows)). It has its own
  Workflow ID, Run, and Event History.
- **Why use it.** Split large workloads across separate histories, or delegate a
  sub-process to another Task Queue.
- **In this plugin.** Rendered as a child workflow step linking to the child's
  detail page.

### History and replay

#### Event, Event History

- **What it is.** Every state transition in a Run is a numbered Event
  ([docs](https://docs.temporal.io/encyclopedia/event-history)). The full
  sequence of Events for one Run is its Event History.
- **Properties.**
  - Append-only until Namespace retention deletes the entire history.
  - Single source of truth for workflow state.
  - Capped per Run (51,200 events or 50 MB, see official docs). Use
    Continue-As-New for long-lived loops.
- **Analogy.** An event-sourcing stream or write-ahead log.
- **In this plugin.** The **Events** tab lists raw Events. The step graph,
  timeline, and **Steps** table derive from Event History.

#### Workflow Task

- **What it is.** A task instructing a Worker to run workflow logic until the
  next suspension point ([docs](https://docs.temporal.io/tasks)). The server
  enqueues one when a workflow starts, an Activity finishes, or a Signal arrives.
- **Difference from Activity.** Workflow Tasks run fast deterministic decision
  code. Activities run external work.
- **In this plugin.** `WorkflowTaskScheduled`, `WorkflowTaskStarted`, and
  `WorkflowTaskCompleted` events are hidden by default. Enable **Show workflow
  tasks** to display them.

#### Replay, determinism

- **What it is.** When a Worker restarts or moves a workflow, a new Worker
  re-executes workflow code using recorded Event History results instead of
  repeating external calls
  ([docs](https://docs.temporal.io/encyclopedia/event-history)).
- **Determinism.** Workflow code must produce the same commands on every replay.
  Avoid direct network calls, file I/O, or environment reads inside workflow
  code. The TypeScript SDK replaces `Date.now()` and `Math.random()` with
  deterministic versions.
- **Code updates.** Incompatible workflow code changes cause non-determinism
  errors on open Runs. Handle them with Temporal versioning.
- **In this plugin.** Querying a closed workflow is slower because a Worker must
  replay its entire Event History first.

### Communicating with workflows

#### message, handler

- **What it is.** Signals, Queries, and Updates are the three workflow message
  types ([docs](https://docs.temporal.io/encyclopedia/workflow-message-passing)).
  Workflow code handles them with functions registered via `setHandler`:

  ```ts
  setHandler(defineSignal('approve'), () => {
    approved = true;
  });
  setHandler(defineQuery('getStatus'), () => status);
  setHandler(defineUpdate('changeAddress'), (addr: string) => {
    address = addr;
    return 'ok';
  });
  ```

- **Comparison.**

  | Property               | Signal                                      | Query              | Update                         |
  | ---------------------- | ------------------------------------------- | ------------------ | ------------------------------ |
  | Purpose                | Notify the workflow                         | Read current state | Mutate state and return result |
  | Mutates state          | Yes                                         | No                 | Yes                            |
  | Returns a value        | No                                          | Yes                | Yes                            |
  | Recorded in history    | Yes                                         | No                 | Yes                            |
  | Requires online Worker | No; server queues it until a Worker returns | Yes                | Yes                            |
  | CQRS analogy           | Asynchronous command                        | Query              | Synchronous command            |

- **In this plugin.** Exposed via **Signal…**, **Query…**, and **Update…**
  buttons. Name suggestions come from `GET .../message-definitions`, merging
  workflow metadata with entity `spec.messages`.

#### Signal

- **What it is.** An asynchronous message delivered to a workflow without waiting
  for a result
  ([docs](https://docs.temporal.io/encyclopedia/workflow-message-passing)). The
  server records it in Event History and returns immediately.
- **Typical use.** Sending an `approve` Signal to unblock a human-approval step.
- **Analogy.** Fire-and-forget queue message.
- **In this plugin.** **Signal…** button. Signals sent to a `Paused` workflow are
  accepted and queued until Unpause. Restrict names with
  `temporal.control.allowedSignals`.

#### Query

- **What it is.** A synchronous, read-only request answered by a Worker's query
  handler
  ([docs](https://docs.temporal.io/encyclopedia/workflow-message-passing)).
- **Why needed.** Event History records events, not derived in-memory variables.
  Query asks a Worker to read current workflow state directly.
- **Properties.** With no Worker polling the Task Queue, the server rejects or
  times out the Query (mapped to HTTP 503). Closed workflows remain queryable if
  a Worker still polls their Task Queue. Paused workflows reject Queries (mapped
  to HTTP 409).
- **Analogy.** A read-only GET call or object getter.
- **In this plugin.** **Query…** button, gated by `temporal.workflow.query` and
  audited on every call. Query remains available when `temporal.control.enabled`
  is `false`. Distinct from a visibility query (see [query](#query)).

#### Update

- **What it is.** A synchronous message that mutates workflow state and returns a
  value or error
  ([docs](https://docs.temporal.io/encyclopedia/workflow-message-passing)). A
  validator can reject invalid requests before anything enters Event History.
- **Typical use.** Changing a shipping address and confirming validation right
  away.
- **Analogy.** A synchronous POST call.
- **In this plugin.** **Update…** button, showing the return value or validator
  rejection. Rejected Updates do not appear in history or the graph. The UI
  disables **Update…** while a workflow is `Paused`, and the backend returns 409.
  Restrict names with `temporal.control.allowedUpdates`.

#### Pause, Unpause

- **What it is.** Stops and resumes workflow progress without closing the
  execution or losing state
  ([docs](https://docs.temporal.io/encyclopedia/workflow/workflow-pause)). Pause
  is a pre-release feature on Temporal Server 1.30 or newer and requires
  `frontend.WorkflowPauseEnabled` on the server.
- **Behavior while Paused.**
  - The server dispatches no new Workflow Tasks, Activity Tasks, or Activity
    retries. In-flight Activity attempts are not interrupted.
  - Signals are queued, Timers keep ticking, and Cancel requests are recorded.
    Workflow code processes them after Unpause.
  - Queries and Updates are rejected. Terminate still closes the execution right
    away.
  - Pause and Unpause write `WorkflowExecutionPaused` and
    `WorkflowExecutionUnpaused` events with identity, reason, and request ID.
- **In this plugin.** `temporal.control.pauseEnabled` defaults to `false`. When
  set to `true` and the caller has `temporal.workflow.pause`, running workflows
  show **Pause** and paused workflows show **Unpause**. If the server feature is
  off, the backend returns HTTP 501. Recognizing `Paused` as an open status does
  not depend on `pauseEnabled`.

#### Cancel, Terminate

- **Cancel** requests cooperative shutdown
  ([docs](https://docs.temporal.io/encyclopedia/workflow/cancellation-and-termination)).
  Workflow code can run cleanup logic and close as `Canceled`, or ignore the
  request.
- **Terminate** ends the execution immediately as `Terminated`. Workflow code
  runs no cleanup, and the reason is recorded in Event History.
- **When to choose each.** Prefer Cancel for normal stops. Use Terminate only
  when a workflow is stuck or unresponsive.
- **In this plugin.** **Cancel** and **Terminate** buttons both require
  confirmation. The plugin also provides **Rerun** (see
  [Plugin terms](#plugin-terms)).

#### Reset

- **What it is.** Terminates the current Run and starts a new Run copying Event
  History up to a chosen event
  ([docs](https://docs.temporal.io/glossary)). Useful after fixing a bug in
  workflow code.
- **In this plugin.** Not exposed by the plugin. Use Temporal Web UI or CLI.

### Long-running workflows

#### Continue-As-New

- **What it is.** Closes the current Run and atomically starts a new Run with the
  same Workflow ID, carried state, and an empty Event History
  ([docs](https://docs.temporal.io/workflow-execution/continue-as-new)).
- **Why needed.** Prevents long-running loops or batch workflows from hitting the
  per-Run Event History limit.
- **Analogy.** Log rotation or tail recursion.
- **In this plugin.** Earlier Runs show status `ContinuedAsNew`. The detail
  header shows `Run 2 of 3` with links to previous and next Runs. Lists hide
  intermediate Runs until **Show all runs** is enabled.

### Scheduling

#### Schedule, overlap policy

- **What it is.** A server-managed schedule that starts workflows on a cron or
  interval ([docs](https://docs.temporal.io/schedule)). Each Schedule has a
  Schedule ID and supports Pause, Resume, and immediate Trigger.
- **Overlap policy** decides what happens when the previous execution is still
  open (`Running` or `Paused`):

  - `Skip` (default): skip the new run
  - `BufferOne`: buffer one run until the previous execution closes
  - `BufferAll`: buffer all triggered runs
  - `CancelOther`: cancel the open execution and wait for it to close
  - `TerminateOther`: terminate the open execution and start immediately
  - `AllowAll`: allow concurrent executions

- **Analogy.** A managed cron job with explicit overlap and backfill semantics.
- **In this plugin.** Listed on the Temporal page and entity Temporal tab with
  **Pause**, **Resume**, and **Run now** actions. Creating or editing Schedules
  is outside the plugin.

### Searching workflows

#### Visibility, List Filter

- **What it is.** Temporal's search and count subsystem backed by SQL,
  Elasticsearch, or OpenSearch ([docs](https://docs.temporal.io/visibility)).
  Queries use a SQL-like `WHERE` syntax called a List Filter:

  ```text
  WorkflowType = 'orderWorkflow' AND ExecutionStatus = 'Running'
  ```

- **Properties.**
  - Eventually consistent: newly started workflows can lag by a few seconds.
  - Filters indexed fields and Search Attributes only, never Event History.
  - Scoped to one Namespace per query.
- **Analogy.** Running `SELECT` against a read-only reporting index.
- **In this plugin.** Powers every workflow list, count, and statistics query.
  Written as "visibility query" to distinguish it from Temporal Query (see
  [query](#query)).

#### Search Attribute

- **What it is.** An indexed metadata field searchable in Visibility
  ([docs](https://docs.temporal.io/search-attribute)). Built-in fields include
  `WorkflowType`, `ExecutionStatus`, and `StartTime`. Custom fields must be
  registered with a type (`Keyword`, `KeywordList`, `Text`, `Int`, `Double`,
  `Bool`, `Datetime`) and set on start or via `upsertSearchAttributes`.
- **Analogy.** An indexed table column.
- **In this plugin.** Two optional `Keyword` attributes store the owning entity
  and initiator, and one optional `KeywordList` attribute stores explicit
  approver references (`temporal.searchAttributes`). Boolean (`Bool`) attributes
  such as `ApprovalPending` drive `/temporal-approvals` (`spec.approval`), and
  attributes ending in `Pending` render as `Waiting for …`. The **Details** tab
  lists all attributes.

#### Memo

- **What it is.** Unindexed metadata attached to a workflow
  ([docs](https://docs.temporal.io/glossary)). It cannot be searched in
  Visibility.
- **Analogy.** An unindexed JSON column.
- **In this plugin.** Shown on the **Details** tab.

#### describe

- **What it is.** The strongly consistent `DescribeWorkflowExecution` API for one
  execution ([docs](https://docs.temporal.io/visibility)). It returns type,
  status, timestamps, Task Queue, Search Attributes, Memo, and Pending Activities
  directly from the server without a Worker.
- **Difference from Visibility.** `describe` reads one execution immediately with
  Pending Activities. Visibility searches many executions with eventual
  consistency.
- **In this plugin.** Always the first backend call when opening a workflow.

### Payloads and storage

#### Payload, Data Converter

- **What it is.** Every workflow input, output, Activity argument, and Signal
  argument is stored as a Payload: metadata (such as `encoding: json/plain`) plus
  bytes ([docs](https://docs.temporal.io/dataconversion)). A Data Converter
  converts between objects and Payloads, defaulting to JSON.
- **Why it matters.** The server stores raw bytes. The plugin decodes JSON
  Payloads using the same rules to display step inputs and outputs.
- **In this plugin.** Decodable Payloads render as JSON in the step drawer.

#### Codec

- **What it is.** An optional layer after the Data Converter that encrypts or
  compresses Payloads
  ([docs](https://docs.temporal.io/production-deployment/data-encryption)).
  Encrypted Payloads require a team-hosted
  [Codec Server](https://docs.temporal.io/codec-server) to read.
- **In this plugin.** The backend never holds decryption keys and never decrypts
  Payloads. Without `temporal.codec.endpoint`, undecodable Payloads display only
  their encoding and byte size. When `temporal.codec.endpoint` is configured, the
  browser lazily fetches raw base64 Payloads from `GET .../events/:eventId/payloads`
  (or uses inline `raw` Payloads on Query and Update results) and decodes them
  directly against your Codec Server (`POST <endpoint>/decode`).

#### External Storage

- **What it is.** An SDK feature that stores Payloads above a size threshold in
  object storage such as S3 ([docs](https://docs.temporal.io/external-storage)).
  Event History keeps only a reference with bucket, key, SHA-256, and size.
- **In this plugin.** The plugin never reads object storage. It parses the
  reference and shows location metadata, a copy button, and an optional link from
  `temporal.externalStorage.objectUrl`.

### Other Temporal terms

#### Event Group

- **What it is.** An experimental Temporal feature allowing a workflow to group
  steps into collapsible sections, including nested groups
  ([docs](https://docs.temporal.io/glossary)).
- **In this plugin.** Rendered as collapsible frames in the step graph and listed
  on the **Event Groups** tab.

#### gRPC status codes

- **What it is.** Standard gRPC error codes returned by the Temporal Service.
  `plugins/temporal-backend/src/repositories/errors.ts` maps them to HTTP
  statuses:

  | Code                                   | Meaning                                                         | Mapped HTTP status                                                                                                                     |
  | -------------------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
  | `NOT_FOUND`                            | Workflow, Schedule, or Namespace does not exist                 | `404`; chain cancel/terminate/update returns `409` if the chain closed or changed                                                      |
  | `INVALID_ARGUMENT`                     | Invalid parameters, filter syntax, or unknown query name        | `400`                                                                                                                                  |
  | `ALREADY_EXISTS`                       | Another open execution holds the same Workflow ID               | `409`                                                                                                                                  |
  | `FAILED_PRECONDITION`                  | Workflow state rejects the call (for example, closed or paused) | `409` by default. `mapQueryError` maps no-poller to `503`. `mapPauseError` maps disabled pause to `501` and keeps other cases as `409` |
  | `UNIMPLEMENTED`                        | Server lacks the RPC or `frontend.WorkflowPauseEnabled` is off  | `501` for Pause and Unpause only (`mapPauseError`)                                                                                     |
  | `PERMISSION_DENIED`, `UNAUTHENTICATED` | Backend Temporal credentials lack access                        | `503`                                                                                                                                  |
  | `DEADLINE_EXCEEDED`                    | Call timed out before receiving an answer                       | `503`                                                                                                                                  |
  | `RESOURCE_EXHAUSTED`                   | Backend connection was rate-limited by Temporal                 | `503`                                                                                                                                  |
  | `UNAVAILABLE`                          | Temporal Server is unreachable                                  | `503`                                                                                                                                  |

## Backstage terms

| Term                   | Meaning                                                                                                      | Official documentation                                                          |
| ---------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| catalog                | Backstage software catalog that stores all entities                                                          | [Software Catalog](https://backstage.io/docs/features/software-catalog/)        |
| entity                 | Single catalog record such as a Component, System, API, or `TemporalWorkflow`                                | [Software Catalog](https://backstage.io/docs/features/software-catalog/)        |
| kind                   | Entity type such as `Component`; this plugin adds `TemporalWorkflow` and optional `TemporalTemplate`         | [Software Catalog](https://backstage.io/docs/features/software-catalog/)        |
| entity ref             | Unique entity identifier in `kind:namespace/name` form                                                       | [Software Catalog](https://backstage.io/docs/features/software-catalog/)        |
| annotation             | Key-value pair in `metadata.annotations`; this plugin defines `temporal.io/*` keys for mapping and templates | [Software Catalog](https://backstage.io/docs/features/software-catalog/)        |
| relation, `dependsOn`  | Directed link between entities; `dependsOn` links an entity to `TemporalWorkflow` entities                   | [Software Catalog](https://backstage.io/docs/features/software-catalog/)        |
| processor              | Catalog ingestion step that validates and transforms entities                                                | [Software Catalog](https://backstage.io/docs/features/software-catalog/)        |
| backend plugin         | Backend package that mounts its own HTTP router                                                              | [Backend System](https://backstage.io/docs/backend-system/)                     |
| backend module         | Package that extends an existing backend plugin                                                              | [Backend System](https://backstage.io/docs/backend-system/)                     |
| feature loader         | Wrapper that registers multiple backend plugins and modules together                                         | [Backend System](https://backstage.io/docs/backend-system/)                     |
| extension point        | Interface a backend plugin exposes for modules to register extensions                                        | [Backend System](https://backstage.io/docs/backend-system/)                     |
| service ref            | Identifier object used to declare backend service dependencies                                               | [Backend System](https://backstage.io/docs/backend-system/)                     |
| credentials            | Caller identity token object passed across backend services                                                  | [Backend System](https://backstage.io/docs/backend-system/)                     |
| New Frontend System    | Declarative frontend architecture using `/alpha` entry points and blueprints                                 | [Frontend System](https://backstage.io/docs/frontend-system/)                   |
| Legacy Frontend System | Component-based frontend architecture wired manually in React routes                                         | [Frontend System](https://backstage.io/docs/frontend-system/)                   |
| permission framework   | Authorization layer where plugins ask and policies decide                                                    | [Permissions](https://backstage.io/docs/permissions/overview/)                  |
| permission             | Named action that a policy can allow or deny                                                                 | [Permission Concepts](https://backstage.io/docs/permissions/concepts)           |
| resource permission    | Permission bound to a resource type so policies can inspect resource attributes                              | [Permission Concepts](https://backstage.io/docs/permissions/concepts)           |
| policy                 | Deployment-defined authorization rules deciding each permission request                                      | [Writing a Policy](https://backstage.io/docs/permissions/writing-a-policy/)     |
| conditional decision   | Policy reply returning filter conditions for the plugin to apply                                             | [Permission Concepts](https://backstage.io/docs/permissions/concepts)           |
| rule                   | Single predicate inside a conditional decision, such as entity ownership                                     | [Custom Rules](https://backstage.io/docs/permissions/custom-rules/)             |
| auditor                | Backstage core service that logs structured audit events                                                     | [Backend System](https://backstage.io/docs/backend-system/)                     |
| metrics service        | Backstage metrics service (`metricsServiceRef`) for counters and histograms                                  | [OpenTelemetry Setup](https://backstage.io/docs/tutorials/setup-opentelemetry/) |
| Scaffolder             | Backstage Software Templates engine executing sequences of actions                                           | [Software Templates](https://backstage.io/docs/features/software-templates/)    |
| actions registry       | Backstage registry of typed actions callable by AI agents and MCP clients                                    | [Backend System](https://backstage.io/docs/backend-system/)                     |
| `config.d.ts`          | TypeScript config schema declaring keys, types, frontend visibility, and secrets                             | [Backend System](https://backstage.io/docs/backend-system/)                     |
| `/alpha` entry point   | Secondary package export for evolving APIs and New Frontend System extensions                                | [Frontend System](https://backstage.io/docs/frontend-system/)                   |
| API report             | Generated `report*.api.md` snapshot detecting public API surface changes                                     | [Backend System](https://backstage.io/docs/backend-system/)                     |

## Plugin terms

| Term                                  | Meaning                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TemporalWorkflow` entity             | Custom catalog kind where one entity represents one Workflow Type                                                                                                                                                                                                                                                                                                         |
| `TemporalTemplate` entity             | Optional hybrid catalog kind (`temporal.templates.enabled: true`) transpiled into a user-facing `Template`, a `TemporalWorkflow`, Zigflow YAML, and (only in deprecated `external-task` mode) hidden `internal-only` execution `Template`s; with `spec.scaffolderExecution: in-process`, `scaffolder:` blocks run directly in `temporal-backend-module-scaffolder-worker` |
| primary entity                        | Catalog entity named directly in the request URL                                                                                                                                                                                                                                                                                                                          |
| related entities                      | `TemporalWorkflow` entities linked from the primary entity via `dependsOn` (at most 20, `MAX_RELATED_WORKFLOW_ENTITIES`)                                                                                                                                                                                                                                                  |
| matched entity                        | Entity a workflow actually matches: the primary entity or one related entity. Operations check both when they differ (`matchedEntityRef` / `workflowEntityRef`)                                                                                                                                                                                                           |
| `workflowTypeEntityRef`               | `TemporalWorkflow` entity matched by Namespace, Workflow Type, and Task Queue for UI links only; never used in authorization                                                                                                                                                                                                                                              |
| source                                | Tuple of Namespace, Task Queue, and Workflow Type defining which workflows belong to an entity                                                                                                                                                                                                                                                                            |
| `entityRef`, `initiator`, `approvers` | Optional Search Attributes recording the owning entity, starting user, and explicit Backstage approver references (`group:...` / `user:...`)                                                                                                                                                                                                                              |
| `…Pending` attribute                  | Search Attribute ending in `Pending`, rendered as `Waiting for …`                                                                                                                                                                                                                                                                                                         |
| Rerun                                 | Plugin-implemented operation that starts a new Workflow ID with the same input                                                                                                                                                                                                                                                                                            |
| `workflowIdReusePolicy`               | Optional start setting: `ALLOW_DUPLICATE`, `ALLOW_DUPLICATE_FAILED_ONLY`, or `REJECT_DUPLICATE`                                                                                                                                                                                                                                                                           |
| step                                  | Single node in the workflow graph representing an Activity, Timer, Child Workflow, Signal, Update, Pause/Unpause, or wait state                                                                                                                                                                                                                                           |
| graph                                 | Step nodes and directed edges computed from one Run's Event History                                                                                                                                                                                                                                                                                                       |
| progress                              | Summary shown in lists: completed step count and current step label                                                                                                                                                                                                                                                                                                       |
| stats                                 | Visibility counts (running, succeeded, failed over `windowDays`) and average duration sampled from up to 50 recent closed runs                                                                                                                                                                                                                                            |
| run chain, run position               | Sequence of Runs sharing one Workflow ID and a Run's index in it (`Run 2 of 3`)                                                                                                                                                                                                                                                                                           |
| `spec.messages`                       | Entity-level descriptions, JSON Schemas, and examples for Signals, Updates, and Queries                                                                                                                                                                                                                                                                                   |
| `spec.approval`                       | Entity-level approval configuration (`searchAttribute`, `summaryQuery`, `approvers`, `approve`, `reject`) read by `/temporal-approvals`                                                                                                                                                                                                                                   |
| storage reference                     | External Storage pointer (bucket, key, SHA-256, size) stored inside Event History                                                                                                                                                                                                                                                                                         |
| cause chain                           | Linked list of `cause` errors on a failure; the plugin unwraps at most 20 levels (`MAX_CAUSE_DEPTH`)                                                                                                                                                                                                                                                                      |
| close event                           | Final Event of a closed Run (Completed, Failed, TimedOut, Canceled, Terminated, or ContinuedAsNew), used by `/result` and truncated-history progress                                                                                                                                                                                                                      |
| control action                        | Custom workflow operation registered through `temporalControlExtensionPoint`                                                                                                                                                                                                                                                                                              |
| model call, tool call                 | AI workflow steps recognized in Event History by the optional LLM modules (`temporal-backend-module-llm`, `temporal-module-llm`)                                                                                                                                                                                                                                          |
| Zigflow                               | YAML workflow definition tool supported by two optional modules                                                                                                                                                                                                                                                                                                           |
| Temporal page                         | Standalone sidebar page (list heading `Workflow executions`) for browsing workflows with `temporal.workflow.list`                                                                                                                                                                                                                                                         |
| Approvals page                        | Standalone `/temporal-approvals` inbox page (`temporal-module-approvals`) for reviewing and approving or rejecting pending workflows                                                                                                                                                                                                                                      |
| shared library packages               | Three foundation packages: `temporal-common`, `temporal-node`, and `temporal-react`                                                                                                                                                                                                                                                                                       |
| core plugin                           | `temporal-backend` and `temporal` packages, excluding the eight optional modules                                                                                                                                                                                                                                                                                          |

## Codebase terms

These terms appear in the source tree and [Architecture](architecture.md). See
[`CONTRIBUTING.md`](../CONTRIBUTING.md) for the backend class map.

| Term                   | Meaning                                                                                                                                                                                                                                 | Location                                                                                                                                                                     |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| route                  | Express HTTP handler that validates parameters, calls access checks, invokes a service, and sends JSON                                                                                                                                  | `plugins/temporal-backend/src/routes/`                                                                                                                                       |
| access service         | `TemporalAccessService`: evaluates permissions, reads the catalog, and checks workflow ownership                                                                                                                                        | `plugins/temporal-node/src/alpha.ts`, `plugins/temporal-backend/src/access/DefaultTemporalAccessService.ts`                                                                  |
| service                | Use-case class building visibility queries, converting data, building graphs, and running operations                                                                                                                                    | `plugins/temporal-backend/src/services/`                                                                                                                                     |
| repository             | Gateway layer making gRPC calls to the Temporal Server                                                                                                                                                                                  | `plugins/temporal-backend/src/repositories/`                                                                                                                                 |
| `TemporalService`      | Backend service (`temporalServiceRef`) managing the shared Temporal gRPC connection and namespace clients                                                                                                                               | `plugins/temporal-node/src/TemporalService.ts`                                                                                                                               |
| `TemporalPluginClient` | HTTP client used by backend modules to call the plugin routes on behalf of the original caller                                                                                                                                          | `plugins/temporal-node/src/client.ts`                                                                                                                                        |
| `TemporalApi`          | Frontend API interface (`temporalApiRef`) used by components and frontend modules                                                                                                                                                       | `plugins/temporal-react/src/api.ts`                                                                                                                                          |
| `TemporalCodecApi`     | Browser-side Codec Server interface (`temporalCodecApiRef`) and default `TemporalCodecClient` posting encrypted Payloads to `POST <endpoint>/decode` without Backstage tokens                                                           | `plugins/temporal-react/src/api.ts#TemporalCodecApi`, `plugins/temporal/src/api/TemporalCodecClient.ts#TemporalCodecClient`                                                  |
| `TemporalMetrics`      | Wrapper around `metricsServiceRef` emitting `temporal.call.duration` and `temporal.limiter.rejected`                                                                                                                                    | `plugins/temporal-backend/src/lib/metrics.ts`                                                                                                                                |
| composition root       | Entry file that constructs and wires all services, repositories, and routers                                                                                                                                                            | `plugins/temporal-backend/src/plugin.ts`                                                                                                                                     |
| entity context         | Result of loading an entity through the access service: primary entity, Namespace, and related entities                                                                                                                                 | `plugins/temporal-node/src/alpha.ts#TemporalEntityContext`                                                                                                                   |
| loaded workflow        | Result of loading a workflow through access and route helpers: workflow detail, entity context, matched entity, and credentials                                                                                                         | `plugins/temporal-node/src/alpha.ts#TemporalAccessibleWorkflow`, `plugins/temporal-backend/src/routes/shared.ts#LoadedWorkflow`                                              |
| LLM adapter            | Parser inside the optional LLM backend module turning AI SDK events into model-call and tool-call steps (internal, not a public extension point)                                                                                        | `plugins/temporal-backend-module-llm/src/service/llm/`                                                                                                                       |
| graph enricher         | Backend module hook (`TemporalGraphEnricher`) added through `temporalGraphExtensionPoint`; annotates steps and Event Groups under `extensions` while the graph is built                                                                 | `plugins/temporal-node/src/alpha.ts#temporalGraphExtensionPoint`, `plugins/temporal-backend/src/services/graph.ts#buildWorkflowGraph`                                        |
| history steps service  | Service (`temporalHistoryStepsServiceRef`) that reads one authorized Run's history with the plugin's caps and decoder and returns parsed steps, for module routes                                                                       | `plugins/temporal-node/src/alpha.ts#temporalHistoryStepsServiceRef`, `plugins/temporal-backend/src/temporalHistoryStepsServiceFactory.ts#temporalHistoryStepsServiceFactory` |
| step extension         | Frontend hook (`TemporalStepExtensionDef`) that renders, sizes, labels, and links enriched steps in the graph, drawer, timeline, and Event Groups; registered with `TemporalStepExtensionBlueprint` or the legacy `stepExtensions` prop | `plugins/temporal-react/src/extensions.ts#TemporalStepExtensionDef`, `plugins/temporal-react/src/blueprints.tsx#TemporalStepExtensionBlueprint`                              |
| `DecodedPayload`       | Unified payload wrapper distinguishing decoded JSON (`value`), undecodable bytes (`undecodable: true`, with optional inline `raw` base64), and External Storage (`external`)                                                            | `plugins/temporal-common/src/types.ts#DecodedPayload`                                                                                                                        |
| audit event            | Structured record created before permission checks on every plugin operation or Query. Invalid path values log `<invalid>`; module pre-checks do not emit one                                                                           | `plugins/temporal-backend/src/routes/shared.ts#audited`, `plugins/temporal-backend/src/routes/shared.ts#requestWorkflowMeta`                                                 |
| service principal      | Service-authenticated caller (such as static `externalAccess` tokens) authorized by `ServerPermissionClient` without entering `PermissionPolicy`. Actions and Scaffolder modules block writes unless `allowServiceWrites` is `true`     | `plugins/temporal-backend-module-actions/src/actions.ts`, `plugins/temporal-backend/src/access/internalTemplates.ts#restrictInternalTemporalTemplates`                       |
| layout baseline        | Golden coordinate files guarding unframed step graphs and Zigflow definition graphs                                                                                                                                                     | `plugins/temporal/src/components/graph/layoutBaseline.ts`, `plugins/temporal-module-zigflow/src/components/definition/definitionLayoutBaseline.ts`                           |
| detail state           | URL query state on the detail page (`?tab=…&step=…`)                                                                                                                                                                                    | `plugins/temporal/src/components/detailState.ts`                                                                                                                             |
| deadline               | Maximum wait time for one Temporal call (for example, 10 s read, 35 s query, 60 s custom action)                                                                                                                                        | `plugins/temporal-backend/src/lib/deadlines.ts#TEMPORAL_DEADLINES`                                                                                                           |
| `callTemporal`         | Shared wrapper for every Temporal call: acquires the client, sets a deadline, records metrics and logs, and maps errors                                                                                                                 | `plugins/temporal-backend/src/repositories/temporalCall.ts#callTemporal`                                                                                                     |
| error mapping          | Converts Temporal gRPC codes and client errors into fixed-message Backstage HTTP errors                                                                                                                                                 | `plugins/temporal-backend/src/repositories/errors.ts`                                                                                                                        |
| page token             | Opaque `nextPageToken` returned by Temporal pagination and forwarded to the frontend                                                                                                                                                    | `plugins/temporal-backend/src/repositories/TemporalReadRepository.ts`                                                                                                        |
| truncated              | Flag (`truncated: true`) set when a read hits its cap; truncated history progress falls back to `describe` and the close event                                                                                                          | `plugins/temporal-common/src/graph.ts`, `plugins/temporal-common/src/schedules.ts`                                                                                           |
| allowlist              | Configured allowed lists for Namespaces, Signal names, and Update names                                                                                                                                                                 | `temporal.connection.namespaces`, `temporal.control`                                                                                                                         |
