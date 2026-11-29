# Security policy

## Reporting a vulnerability

Please do not open a public issue for a security problem. Report it
privately with GitHub's private vulnerability reporting:

1. Open the [Security tab](https://github.com/kwkevinchan/backstage-plugin-temporal/security)
   of the repository.
2. Choose **Report a vulnerability** and describe the problem, the affected
   packages and versions, and how to reproduce it.

The maintainer will reply as soon as possible. Once a fix is released, the advisory
is published with credit to the reporter, unless you prefer otherwise.

## Supported versions

Only the latest released version of each package gets security fixes. The
project supports one Backstage release line at a time (see the
[compatibility table](README.md#compatibility)).

## Scope

In scope: the published packages in `plugins/` (the Backstage plugins and
their modules). The development packages in `packages/` are examples and
are not published.

Before you report: the operations that change workflows are on by default
(`temporal.control.enabled`). Without a permission policy (the allow-all
policy), every signed-in user may start, cancel and terminate workflows, and
`temporal.control.allowedSignals` and `allowedUpdates` only limit the names
of signals and updates. That is the documented default, not a
vulnerability; restrict the operations with a permission policy or turn
them off with `temporal.control.enabled: false`. Pause and unpause are
off unless `temporal.control.pauseEnabled` is true, and also need
Temporal Server 1.30 or newer with `frontend.WorkflowPauseEnabled`.

Problems in Temporal, Backstage or other dependencies should be reported to
those projects. See the [security notes](README.md#security) in the README
for how to run the plugin safely.
