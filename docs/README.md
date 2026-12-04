# Documentation

English | [繁體中文](zh-TW/README.md)

These guides explain what the plugin does and why it is built the way it is.
The [reference pages](reference/README.md) hold every configuration key, the
permission table, workflow controls, security boundaries, and screen details.
The [main README](../README.md) gives the overview, package table, and quick
installation.

| Guide                                                            | Read it when                                                                                                                                                                                           | For                                                 |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------- |
| [Reference](reference/README.md)                                 | You need configuration keys, permissions, workflow controls, security notes, or screen details.                                                                                                        | Platform engineers, everyone                        |
| [Glossary](glossary.md)                                          | You want the canonical term and definition for any Temporal, Backstage, plugin, or codebase concept.                                                                                                   | Everyone                                            |
| [Temporal primer](temporal-primer.md)                            | You have not used Temporal, or want the vocabulary before you open the plugin.                                                                                                                         | Anyone new to Temporal                              |
| [From Temporal concepts to the plugin](concepts-to-plugin.md)    | You know a Temporal concept and want to find it on a screen or in the configuration, or want to know what the plugin adds.                                                                             | Everyone                                            |
| [How it works](how-it-works.md)                                  | You want to follow a request from the browser to Temporal, or a Scaffolder run from start to finish, and see where permission checks and audit records happen.                                         | Platform engineers who install or extend the plugin |
| [Architecture](architecture.md)                                  | You are deciding which packages to install, writing a backend module or a permission policy, or contributing.                                                                                          | Platform engineers, contributors                    |
| [Code tour](code-tour/README.md)                                 | You want to read the codebase across 10 focused perspectives, each with a `path#symbol` diagram and invariant table.                                                                                   | Contributors, reviewers                             |
| [The plugin and the Temporal Web UI](compared-to-temporal-ui.md) | You wonder whether you still need the Temporal Web UI, or which one to use for a task.                                                                                                                 | Everyone                                            |
| [How workflows map to the catalog](catalog-model.md)             | You wonder why executions are not catalog entities, how a workflow is matched to an entity, or who can declare that.                                                                                   | Platform engineers, catalog owners                  |
| [Public interfaces](public-interfaces.md)                        | You install the plugin, extend it with a module, or call it from other code, and want every interface you can rely on, with examples.                                                                  | Integrators, module authors                         |
| [Observability](observability.md)                                | You want the metric table, or how to enable tracing with OpenTelemetry auto-instrumentation.                                                                                                           | Platform engineers who install the plugin           |
| [User guide](user-guide/README.md)                               | You want step-by-step instructions to install, configure, operate workflows, decode encrypted payloads, approve workflows, configure RBAC with Keycloak, or troubleshoot missing data (20 task pages). | Everyone                                            |
| [Walkthrough](walkthrough.md)                                    | You want to see every screen and operation on your own machine, with the example worker of this repository.                                                                                            | Everyone; about two hours                           |

A good order for a first read: the primer, the concepts guide, then the
walkthrough. Read "How it works" and "Architecture" before you change or
extend the plugin, and "Public interfaces" before you build on it.

The diagrams are SVG files in [`images/`](images/). Screenshots are shared
with the README.
