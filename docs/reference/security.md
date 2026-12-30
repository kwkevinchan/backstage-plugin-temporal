# Security

Threat model, credential boundaries, and safe deployment settings. To report a vulnerability, see [SECURITY.md](../../SECURITY.md). Terminology follows the [Glossary](../glossary.md).

- **Secrets stay in the backend.** The Temporal token
  (`connection.auth.token`) is marked as a secret in the config schema and
  is never sent to the browser. Read them from
  environment variables or mounted secrets, not from files in git.
- **Access is open by default, operations included.** The operations that
  change workflows are on by default (`temporal.control.enabled`). With the
  allow-all policy, or with the permission framework off, every signed-in
  user can read every workflow of the configured namespaces (including
  inputs and results) and start, cancel and terminate workflows.
  `control.allowedSignals` and `control.allowedUpdates` only limit the
  names of signals and updates. They do not stop cancel or terminate.
  Write a permission policy before you enable the plugin for people who
  should not have that (see [Permissions](permissions.md#permissions)), or set
  `temporal.control.enabled: false` to keep the plugin read-only.
- **Inputs and results can contain personal or secret data.** Whoever may
  read a workflow (`temporal.workflow.read` on its entity, or
  `temporal.workflow.list` without one) sees its contents too: the inputs
  and results, the event history, the whole failures and the records of
  its model calls. To limit who sees the contents, limit who may read the
  workflow: write a policy for `temporal.workflow.read` on the entities
  (for example with `isEntityOwner`), and keep `temporal.workflow.list` for
  people who may read every workflow it allows. The plugin has no way today
  to show a workflow to someone without its contents. A codec that
  encrypts payloads in the workers keeps them unreadable for everyone in
  Backstage.
- **Least privilege towards Temporal.** The token only needs the read
  role on the namespaces in `connection.namespaces` (plus the write role if
  you use the operations). List only the namespaces Backstage should see.
- **No access to your buckets.** The plugin does not read payloads in
  External Storage and has no AWS credentials or SDK. It shows the
  location from the reference in the history. The bucket and the key come
  from the workflow history, so the optional link template
  (`externalStorage.objectUrl`) encodes them and accepts only `https:`
  templates. A codec that encrypts payloads in the workers limits what a
  leaked object shows.
- **TLS is off by default.** Without `connection.tls: true`, a bearer token
  (`auth.type: bearer`) is sent without TLS, for a Temporal server inside a
  private network. Turn TLS on for any server across an untrusted network.
- **Content Security Policy.** The form of a message definition with an
  `inputSchema` validates with `@rjsf/validator-ajv8` (5.24), and ajv 8
  compiles every schema into a function with `new Function`, so it needs
  `'unsafe-eval'` in `script-src`. Backstage's default policy has it
  (`@backstage/backend-defaults` 0.18.1 sets
  `script-src 'self' 'unsafe-eval'` for the ajv validation of the
  frontend). With a stricter
  `backend.csp`, the browser refuses the compile, and the signal, update
  and query dialogs show the JSON field with a note instead of the form.
- **Operations are recorded.** Every operation is checked with the
  permission framework and recorded with the auditor, and the Temporal
  history shows the user as the identity. Limit signal and update names
  with `control.allowedSignals` and `control.allowedUpdates`, or turn the
  operations off with `control.enabled: false`.
- **Trust boundaries.** The plugin relies on clear boundaries across the
  catalog, Temporal, URL readers, external storage links and Scaffolder:

  - **Entity-to-workflow mappings are declared by catalog authors.** Workflow
    type, task queue and namespace annotations (`temporal.io/*`),
    `TemporalWorkflow` `spec` fields, and `spec.dependsOn` references are
    declared in catalog YAML files. Permissions are checked against those
    declared entities (and matched `TemporalWorkflow` entities for
    `dependsOn`), so restrict who can register or edit catalog entities:
    someone who can register an entity that points at a task queue can read
    every workflow on it, inputs and results included, and with a policy that
    goes by the entity (such as `isEntityOwner`) can also operate them.
    A workflow that records an entity in `searchAttributes.entityRef` is only
    operated when the policy allows the operation on that entity too, so
    configure that attribute. A workflow without it is protected only by who
    can register entities. Starting from an entity needs the entity to declare
    a workflow type and a task queue.
  - **Search attributes trust anyone who can write to Temporal.**
    `temporal.searchAttributes.entityRef` and `temporal.searchAttributes.initiator`
    are trusted by entity ownership matching and the `IS_INITIATOR` permission
    rule to the same extent as callers that can start workflows or set search
    attributes in the configured Temporal namespaces. Restrict write access to
    Temporal namespaces accordingly, or omit those keys if external writers
    should not determine ownership or `IS_INITIATOR`.
  - **Zigflow definition reading (`temporal.definitions.*`).** If a
    `temporal.definitions.allow` entry specifies a `host` without `paths`,
    every path on that host is allowed. On hosts with a configured Backstage
    integration, entity authors can read any repository accessible to that
    integration's credentials. You must set **`paths` on integration-backed
    hosts**. At startup, `DefinitionReader.fromConfig` logs a warning if an
    integration-backed entry omits `paths`. `serverless-workflow` definitions read only `.yaml` and `.yml` files
    within the allowed scope (the entity's repository/folder for relative
    targets, or the allowed `host` and `paths` for absolute URLs) up to
    `maxBytes`, and return their text, parsed data and tasks only when they are
    valid definitions. Successful
    URL reads are cached in memory for `definitions.cacheTtlSeconds` (default 30 s, per
    process), and concurrent and per-minute reads are capped, so page views do not use
    up the API quota of the source host. `file:` targets
    (`definitions.readFileLocations: true`) must be regular files in the
    folder of the entity file, also after symlinks are resolved. Keep
    `readFileLocations: false` outside local development. HTTP
    redirects are governed by Backstage's `UrlReader` rather than
    re-checking `temporal.definitions.allow` (`@backstage/backend-defaults@0.18.1`:
    `FetchUrlReader` validates up to 5 redirects against
    `backend.reading.allow`, `HarnessUrlReader` allows same-origin redirects
    or `backend.reading.allow`, and SCM integration readers such as GitHub,
    GitLab, Bitbucket, Azure and Gitea follow redirects with `fetch`). For relative targets, URL parsing treats only the first path
    segment after the ref marker (`/blob/`, `/tree/`, `/raw/`, `/edit/`,
    `/src/branch/`, or `/<owner>/<repo>/` on `raw.githubusercontent.com`) as
    the ref, matching `@backstage/integration`. If an entity lives on a branch
    whose name contains `/` (such as `feature/x`), `feature` is treated as
    the ref and `x` as a folder: relative targets still cannot leave the same
    repository (`repoKey` must match), authenticated GitHub/GitLab/Gitea API
    reads query `?ref=feature` and return 404, while unauthenticated or raw
    endpoints that resolve slash-containing refs server-side (such as
    `raw.githubusercontent.com` or a tokenless GitHub integration falling back
    to `rawBaseUrl`) can follow `../y/wf.yaml` onto a sibling `feature/y`
    branch in the same repository. Avoid registering catalog entities on branch
    names containing `/` when branch-level isolation within the same
    repository is required.
  - **External Storage link templates (`externalStorage.objectUrl`).** Putting
    `{bucket}` in the path (`https://console.example.com/s3/{bucket}?prefix={key}`)
    or as a subdomain under a fixed domain (`https://{bucket}.s3.example.com/{key}`)
    keeps links on that domain. Using `{bucket}` as the entire host
    (`https://{bucket}/...`) or before fewer than two fixed domain labels
    (`https://{bucket}.com/...`) lets the workflow history value choose the
    domain. Keep a fixed trusted host or domain suffix (at least two fixed
    domain labels after `{bucket}`/`{key}`) in `objectUrl`. Otherwise the
    frontend warns once in the browser console and produces no link. A
    fixed domain does not fix the bucket: on a domain shared by many
    tenants (`*.s3.amazonaws.com`, `s3.amazonaws.com/{bucket}`,
    `*.blob.core.windows.net`, `storage.googleapis.com/{bucket}`) a link
    with `{bucket}` can point to a bucket of anyone, so write your own
    bucket into the template there. A bucket or key that is `.` or `..`
    in a path segment, or a link whose path no longer starts with the
    template's path up to the first placeholder, gives no link.
  - **Memo entries shown as stored payloads.** The memo gives JSON entries
    as they are, so the details page shows an entry as stored in External
    Storage only when it has exactly the form the backend writes for a
    reference (`encoding: json/protobuf`, an `s3` store, a lowercase hex
    SHA-256, a size and no other keys). Whoever writes the memo can still
    write that form, as a worker can write any reference: the link
    template above decides where such a link can go.
  - **Scaffolder `temporal:workflow:wait` outputs.** `temporal:workflow:wait`
    writes `searchAttributes` and (when `includeResult: true`) `result` to
    Scaffolder task outputs. `result` is the decoded payload shell from
    `GET .../result`. A JSON value is `result.value`. While the action reads
    Temporal as the caller who runs the template, once stored in task outputs,
    who can view them is decided by Scaffolder task permissions rather than
    `temporal.workflow.read`. Restrict Scaffolder task visibility or
    avoid `includeResult: true` and sensitive search attributes in shared
    templates.

  - **Browser-side Codec Server (`temporal.codec.*`).** The Backstage backend
    never holds decryption keys and never decodes encrypted payloads. When
    `temporal.codec.endpoint` is set (`http:` or `https:` only), the browser
    lazily fetches raw base64 payloads from `GET .../events/:eventId/payloads`
    (capped at the first 5,000 history events) and posts them directly to
    `<endpoint>/decode`. The default `TemporalCodecClient` **never** sends the
    Backstage `Authorization` token to the Codec Server. Because
    `temporal.codec.includeCredentials` defaults to `true`, the Codec Server
    must return `Access-Control-Allow-Credentials: true` and an explicit
    `Access-Control-Allow-Origin` (not `*`), and strict deployments must add
    the Codec Server origin to `backend.csp.connect-src`.
  - **Hybrid `TemporalTemplate` execution (`in-process` worker vs deprecated `external-task` templates).**
    - **Recommended (`spec.scaffolderExecution: in-process`):**
      `@kwkevinchan/backstage-plugin-temporal-backend-module-scaffolder-worker`
      runs each `scaffolder:` block directly inside Backstage without emitting
      hidden templates. The worker verifies `templateRef`, `blockId`,
      transpile-time SHA-256 `blockHash`, `workflowType`, `namespace`, and
      `spec.parameters` JSON Schema, and enforces an explicit `allowedActions`
      allowlist (empty by default). **Trust boundary:** the block hash stops
      post-start template mutations from running silently, but anyone with
      write access to the configured Temporal namespace can still start a
      workflow that invokes a registered block directly with valid parameters
      under the Temporal plugin's service identity. Treat Temporal namespace
      write access accordingly, and never add privileged Actions Registry write
      actions (such as `temporal:start-workflow`, `temporal:signal-workflow`,
      or `temporal:update-workflow`) to `allowedActions` unless you accept
      service-level execution from any workflow in that namespace. Steps never
      receive `secrets.backstageToken` and fail when
      `scaffolder.requireScmUserCredentials: true` requires a user token.
      Namespaces using custom payload codecs or Temporal External Storage for
      activity inputs are not supported. Because Temporal throttles outgoing
      heartbeats, a hard crash (`SIGKILL`/OOM) immediately after a checkpoint
      completes can lose that final heartbeat before it reaches Temporal,
      causing a retry to re-run that checkpoint.
    - **Deprecated (`external-task` default):** `internal-only` is only a
      catalog tag. `TemporalTemplateEntityProcessor` is disabled by default
      (`temporal.templates.enabled: false`). Before enabling it for
      `external-task` templates, configure a Permission Policy denying
      `catalogEntityReadPermission` on
      `temporal.io/internal-execution-template: 'true'` for regular users.
      Service principals bypass `PermissionPolicy` via
      `ServerPermissionClient`. See
      [Locking internal execution templates](permissions.md#locking-internal-execution-templates).
  - **Approval `userField` attribution.** `userField` is filled in by the
    frontend with the signed-in Backstage user ref, in the Signal or Update
    object payload (only for object-argument handlers). The backend passes the
    arguments on as they are, so a caller who may send the message can put
    any value there. For audit, go by the `identity` in the Temporal history.
    Do not treat `userField` as an authorization boundary. Enforce approver
    eligibility in your Backstage Permission Policy.
  - **No separation of duties by default.** A user who may start a workflow
    and send its approval can approve their own run, and
    `spec.approval.approvers` only filters the inbox. With
    `spec.approval.allowSelfApproval: false`, the backend refuses the
    `approve` Signal or Update (by name, so also a rejection that uses the
    same name) from the user who started the run. It needs
    `temporal.searchAttributes.initiator`: a run without an initiator is not
    checked, and whoever can write to Temporal can set that attribute. The
    check covers the signal and update routes, not custom actions or other
    message names.
  - **Links from Scaffolder task outputs (`scaffolder-module-temporal` and the
    My Requests page).** The automatic redirect, and the link of a finished
    task on My Requests, only go to same-origin paths under the Temporal page
    (`/temporal/...`, or `temporal.pagePath`), validated with
    `new URL(url, window.location.origin)`. Protocol-relative, backslash and
    cross-origin links are left out. When `app.baseUrl` differs in origin from
    the user's browser URL (for example behind a reverse proxy), the task page
    stays on the default Scaffolder outputs, and My Requests links to the
    task.

Please report vulnerabilities privately, see [SECURITY.md](../../SECURITY.md).
