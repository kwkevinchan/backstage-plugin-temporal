# Code tour

English | [繁體中文](../zh-TW/code-tour/README.md)

This code tour explains the repository from 15 focused perspectives. Each page
answers one question, traces one concrete scenario through an editable Excalidraw
SVG diagram, and lists the invariants with their guarding tests.

Reference commit: `df66215` (01–10), `5284fd2` (11–15). Terminology follows the [Glossary](../glossary.md).

| #   | Perspective                                     | Question                                                                                               | Reading depth |
| --- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------- |
| 1   | [Package map](01-map.md)                        | Where does each of the 13 packages start, and who may import whom?                                     | Structure     |
| 2   | [Read request](02-read-request.md)              | How does a read request travel from the router to Temporal?                                            | Structure     |
| 3   | [Operation request](03-operation-request.md)    | How does an operation check permissions, resolve the run chain, and write an audit?                    | Line-by-line  |
| 4   | [History to graph](04-history-to-graph.md)      | How does Event History turn into a step graph and progress summary?                                    | Structure     |
| 5   | [Security boundaries](05-security.md)           | Where can a request be stopped?                                                                        | Line-by-line  |
| 6   | [Frontend data flow](06-frontend-data.md)       | How does a page fetch data and display errors?                                                         | Structure     |
| 7   | [Graph layout](07-graph-layout.md)              | How is a workflow step graph laid out?                                                                 | Behavior      |
| 8   | [Catalog matching](08-catalog.md)               | How are workflows matched to catalog entities?                                                         | Structure     |
| 9   | [Optional modules overview](09-modules.md)      | How do the Approvals, Zigflow, Scaffolder, Actions, and LLM modules connect to the core plugin?        | Line-by-line  |
| 10  | [Tests and CI](10-tests-and-ci.md)              | What gets checked on a pull request?                                                                   | Structure     |
| 11  | [Approvals module](11-module-approvals.md)      | How does `temporal-module-approvals` list pending approvals, filter them per user, and send decisions? | Line-by-line  |
| 12  | [Scaffolder modules](12-module-scaffolder.md)   | How do the Scaffolder modules pick workflows, delegate actions, wait, and redirect tasks?              | Line-by-line  |
| 13  | [Actions Registry module](13-module-actions.md) | How does `temporal-backend-module-actions` expose Temporal actions to AI assistants and MCP safely?    | Line-by-line  |
| 14  | [Zigflow modules](14-module-zigflow.md)         | How do the Zigflow modules read YAML safely, lay out a definition graph, and overlay live runs?        | Line-by-line  |
| 15  | [LLM modules](15-module-llm.md)                 | How do the LLM modules enrich graphs, serve model-call details, and extend the UI?                     | Line-by-line  |

Every `path#symbol` reference in these pages and diagrams is verified in CI by
`yarn check:docs` (`scripts/check-code-tour-refs.mjs`). See
[`CONTRIBUTING.md`](../../CONTRIBUTING.md#writing-docs) for the template and
update workflow.
