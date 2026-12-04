---
name: plugin-docs
description: >
  Create, update, and verify bilingual (EN + zh-TW) documentation for
  backstage-plugin-temporal following its layered documentation architecture,
  ASD-STE100 style rules, glossary conventions, npm README absolute-link rules,
  editable Excalidraw SVG standards, equal-density optional module code tours,
  and automated repository checks.
---

# `plugin-docs`: Bilingual Documentation Architecture & Verification

Use this skill when adding features or packages, updating documentation for a
release, auditing documentation drift, or creating code-tour pages and diagrams
in `backstage-plugin-temporal`.

All prose written or updated with this skill must also follow
[`../asd-ste100-docs/SKILL.md`](../asd-ste100-docs/SKILL.md) and
[`CONTRIBUTING.md#writing-docs`](../../../CONTRIBUTING.md#writing-docs).

## 1. Public Repository Boundaries (Mandatory)

Every file committed to this repository is public:

- **No local paths or personal data**: never write `/Users/...`, `/home/...`,
  hostnames, or personal emails.
- **No internal process chatter**: describe software behavior, never agent
  workflows, private issue trackers, or review back-and-forth.
- **Neutral technical tone**: apply `asd-ste100-docs` for both English and
  Traditional Chinese (`zh-TW`), and align all terms with `docs/glossary.md`
  and `docs/zh-TW/glossary.md`.

## 2. Layered Bilingual Architecture (EN `docs/` + `docs/zh-TW/`)

Every English documentation page has a mirrored Traditional Chinese counterpart
under `docs/zh-TW/` with top-of-file language switcher links
(`English | [繁體中文](...)` and `[English](...) | 繁體中文`) and glossary links.

### 2.1 Entry & Concept Guides (`Plain` STE mode)

- Root `README.md`: concise package install table, quick start, and links into
  `docs/`.
- `docs/README.md` and `docs/zh-TW/README.md`: full documentation index.
- `docs/walkthrough.md` and `docs/zh-TW/walkthrough.md`: end-to-end local
  walkthrough with `1920 × 1080` light-theme screenshots.
- `docs/temporal-primer.md`, `docs/concepts-to-plugin.md`,
  `docs/compared-to-temporal-ui.md` (and `zh-TW` mirrors): conceptual guides.
  When adding a capability (such as browser-side Codec Server decoding), check
  and update any "What the plugin does not do" statements.

### 2.2 Task-Oriented User Guide (`Strict` STE mode)

- Location: `docs/user-guide/` and `docs/zh-TW/user-guide/`.
- One task per numbered page (`00-` .. `19-`), linked in a continuous
  Previous/Next chain (`Previous: ... | Next: ... | Back to [User Guide](README.md)`
  and `zh-TW` `上一篇：... ｜ 下一篇：... ｜ 回到[使用手冊索引](README.md)`).
- Fixed five-section template:
  - English: `## Goal`, `## Prerequisites`, `## Steps`, `## Result`,
    `## Troubleshooting`
  - Traditional Chinese: `## 你要做的事`, `## 前提`, `## 步驟`, `## 結果`,
    `## 出問題時`
- Screenshots: capture locally at **1920 × 1080** in light theme (never pull
  from CI artifacts) and maintain callout overlays with
  `e2e-tests/user-guide-screenshots.test.ts` and
  `scripts/update-user-guide-overlays.mjs`.

### 2.3 Reference & Contracts (`Strict` STE mode)

- `docs/reference/configuration.md` (and `zh-TW`): align every key with all
  packages' `config.d.ts` files (key name, backend/frontend reader, default,
  security constraints).
- `docs/reference/permissions.md`: all permissions, conditional rules
  (`temporalWorkflowConditions`), and Permission Policy examples.
- `docs/reference/screens-and-features.md` and `docs/reference/security.md`:
  UI capabilities, limits, and threat model.
- `docs/catalog-model.md` (at `docs/` root, not under `docs/reference/`):
  `TemporalWorkflow` (`spec.messages`, `spec.approval`, `spec.definition`),
  `TemporalTemplate`, and annotations.
- `docs/public-interfaces.md` (at `docs/` root, EN + `zh-TW`):
  - Export counts per package must match actual `^export ` counts in
    `report*.api.md`.
  - HTTP route table must match `plugins/temporal-backend/src/schema/openapi.yaml`
    and Express routers 1:1.

### 2.4 Architecture & Observability (`Plain` STE mode)

- `docs/architecture.md`, `docs/how-it-works.md` (and `zh-TW`): package layer
  map matching `.dependency-cruiser.cjs` and request flows.
- `docs/observability.md` (and `zh-TW`): metrics design rationale,
  OpenTelemetry fields, and warning/error log table matching actual log text in
  source code.

### 2.5 Contributor Code Tour & Equal Module Density (`Plain` STE mode)

- Location: `docs/code-tour/` and `docs/zh-TW/code-tour/`.
- **Equal-density rule**: optional module families must have the same depth of
  code-tour documentation as core plugin flows. Keep `09-modules.md` as the
  Hub-and-Spoke overview and give each optional module family its own dedicated
  code-tour page (`11-module-approvals.md`, `12-module-scaffolder.md`,
  `13-module-actions.md`, `14-module-zigflow.md`, `15-module-llm.md`, and new
  pages for future module families).
- Every code-tour page uses the seven-section template from
  `CONTRIBUTING.md#code-tour-pages`: `Question`, `Summary`, `Narrative`,
  `Diagram`, `Step-by-step`, `Rules`, and `Related`, with `Covered paths`,
  `Reference commit`, and `Reading depth` metadata.
- Every `path#symbol` reference in markdown and SVGs must resolve against real
  source files (checked by `yarn check:docs`).

### 2.6 Editable Excalidraw SVG Diagrams (Mandatory for All Diagrams)

- Every architecture and code-tour diagram must be an **editable
  `.excalidraw.svg`** file (`docs/images/` for EN, `docs/zh-TW/images/` for
  `zh-TW`). **Do not use Mermaid** or non-editable static SVGs.
- Embed full `application/vnd.excalidraw+json` scene metadata and `Xiaolai` /
  `Excalifont` fonts so the SVG opens cleanly in Excalidraw.
- Match the diagram topology to the topic (layered, two-column, hub-and-spoke,
  or data flow — avoid flat 1-2-3 straight lines).
- Prevent arrows from crossing text boxes. Label boxes with `path#symbol` and
  number arrows to match `Step-by-step`.

### 2.7 Glossary & Published Package npm READMEs (`Strict` STE mode)

- Add every new domain term to `docs/glossary.md` and `docs/zh-TW/glossary.md`
  before using it elsewhere.
- **No relative `../` links in `plugins/*/README.md`**: npm package pages
  cannot resolve links outside the package directory. Use absolute GitHub URLs
  (`https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/...`).
- Every publishable package must include `README.md`, `LICENSE`, and
  `CHANGELOG.md`.

## 3. New Published Package Checklist

When adding a new published package under `plugins/<pkg>/`:

1. Add `plugins/<pkg>/README.md` (absolute links only), `LICENSE`, and
   `CHANGELOG.md`.
2. Update root `README.md`, `docs/README.md`, `docs/public-interfaces.md`,
   `docs/architecture.md`, `docs/images/package-map.excalidraw.svg`, and all
   `zh-TW` mirrors.
3. Add a dedicated code-tour page and editable `.excalidraw.svg` diagram
   (EN + `zh-TW`) covering the package's request/UI flow and invariants, and
   link it from `docs/code-tour/README.md` and `09-modules.md`.
4. Update `.dependency-cruiser.cjs`, root `package.json`
   (`build:api-reports:only`), and `.changeset/config.json` (`fixed` group).

## 4. Mandatory Verification Commands

Run before opening or updating any documentation PR:

```bash
yarn prettier:check
yarn check:docs:selftest && yarn check:docs
node scripts/check-boundaries.mjs --tracked
```

When code, API exports, schemas, or packages also changed, run:

```bash
yarn build:api-reports:only --ci
yarn lint:deps
yarn lint:openapi
yarn check:examples:temporal-template
```
