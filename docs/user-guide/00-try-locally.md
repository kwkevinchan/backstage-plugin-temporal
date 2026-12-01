# 0. Try it locally

English | [繁體中文](../zh-TW/user-guide/00-try-locally.md)

## Goal

Start a local Temporal dev server, the Backstage dev app, and the example Worker to try every screen and action.

## Prerequisites

- Install Node.js 22 or 24 and enable Yarn 4 through Corepack.
- Install the [Temporal CLI](https://docs.temporal.io/cli). You can also use Docker; see [Development](../../CONTRIBUTING.md#development).
- Read the first half of the [Temporal primer](../temporal-primer.md) to learn Workflow Execution, Activity, Signal, Query, and Update.
- Install local Docker if you plan to try the optional External Storage and Zigflow steps.
- See [Glossary — Workflows and runs](../glossary.md#workflows-and-runs) for core workflow terms.

## Steps

1. Install dependencies:

   ```sh
   corepack enable
   yarn install
   ```

2. Start the Temporal dev server in terminal 1 with three Search Attributes:

   ```sh
   temporal server start-dev \
     --search-attribute BackstageEntityRef=Keyword \
     --search-attribute BackstageInitiator=Keyword \
     --search-attribute ApprovalPending=Bool
   ```

3. Set the Temporal Web UI URL so **Open in Temporal UI** links locally:

   ```sh
   export TEMPORAL_UI_URL=http://localhost:8233
   ```

4. Start the backend and legacy frontend app in terminal 2. Run `yarn start:next` for the new frontend system:

   ```sh
   yarn start
   ```

5. Open `http://localhost:3000` in your browser and select **Enter** to sign in as guest.

6. Seed a batch of example workflows in terminal 3:

   ```sh
   yarn workspace example-worker start
   ```

7. Keep the example Worker running so Signals, Updates, Queries, and new workflows advance:

   ```sh
   yarn workspace example-worker serve
   ```

8. Open **Catalog**, select **Example orders service**, and open its **Temporal** tab.

<!-- screenshot-id: ug-00-entity-tab -->

![Temporal tab of Example orders service. Number 8 marks the Temporal tab; the orange outline marks the Workflow executions list.](../images/user-guide/ug-00-entity-tab.excalidraw.svg)

9. Press `Ctrl+C` in each terminal when you finish.

## Result

- The Temporal dev server listens on `localhost:7233`, and its Web UI runs at `http://localhost:8233`.
- The Backstage frontend runs at `http://localhost:3000`, and the backend runs at `http://localhost:7007` with an allow-all policy.
- The **Temporal** tab on **Example orders service** lists succeeded, failed, running, retrying, child, and AI example runs.
- For a full two-hour hands-on tour, read the [Walkthrough](../walkthrough.md).

## Troubleshooting

| Symptom                          | Cause and fix                                                                         |
| -------------------------------- | ------------------------------------------------------------------------------------- |
| `Temporal is not reachable`      | Verify `temporal server start-dev` from step 2 is still running on `localhost:7233`.  |
| New workflows do not appear      | Verify step 6 finished, then wait a few seconds for Visibility indexing.              |
| Update or Query returns HTTP 503 | Verify `yarn workspace example-worker serve` from step 7 is still running.            |
| **Open in Temporal UI** fails    | Verify you exported `TEMPORAL_UI_URL` in the same terminal that started `yarn start`. |

Next: [1. Install the backend and frontend, and connect to Temporal](01-install-and-connect.md) | Back to [User guide](README.md)
