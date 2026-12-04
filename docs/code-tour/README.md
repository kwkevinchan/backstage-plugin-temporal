# Code tour

English | [繁體中文](../zh-TW/code-tour/README.md)

This code tour explains the repository from 10 focused perspectives. Each page
answers one question, traces one concrete scenario through an SVG diagram, and
lists the invariants with their guarding tests.

Reference commit: `df66215`. Terminology follows the [Glossary](../glossary.md).

| #   | Perspective                                  | Question                                                                                        | Reading depth |
| --- | -------------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------- |
| 1   | [Package map](01-map.md)                     | Where does each of the 13 packages start, and who may import whom?                              | Structure     |
| 2   | [Read request](02-read-request.md)           | How does a read request travel from the router to Temporal?                                     | Structure     |
| 3   | [Operation request](03-operation-request.md) | How does an operation check permissions, resolve the run chain, and write an audit?             | Line-by-line  |
| 4   | [History to graph](04-history-to-graph.md)   | How does Event History turn into a step graph and progress summary?                             | Structure     |
| 5   | [Security boundaries](05-security.md)        | Where can a request be stopped?                                                                 | Line-by-line  |
| 6   | [Frontend data flow](06-frontend-data.md)    | How does a page fetch data and display errors?                                                  | Structure     |
| 7   | [Graph layout](07-graph-layout.md)           | How is a workflow step graph laid out?                                                          | Behavior      |
| 8   | [Catalog matching](08-catalog.md)            | How are workflows matched to catalog entities?                                                  | Structure     |
| 9   | [Optional modules](09-modules.md)            | How do the Approvals, Zigflow, Scaffolder, Actions, and LLM modules connect to the core plugin? | Line-by-line  |
| 10  | [Tests and CI](10-tests-and-ci.md)           | What gets checked on a pull request?                                                            | Structure     |

Every `path#symbol` reference in these pages and diagrams is verified in CI by
`yarn check:docs` (`scripts/check-code-tour-refs.mjs`). See
[`CONTRIBUTING.md`](../../CONTRIBUTING.md#writing-docs) for the template and
update workflow.
