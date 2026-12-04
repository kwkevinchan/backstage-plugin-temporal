---
name: asd-ste100-docs
description: >
  Write, rewrite, and review bilingual (English and Traditional Chinese)
  technical documentation using ASD-STE100 (Simplified Technical English,
  Issue 9) principles. Enforces short sentences, active voice, one fact per
  sentence, glossary consistency, and meaning fidelity across user guides,
  references, package READMEs, and code tours.
---

# ASD-STE100 Documentation Style Guide (EN + zh-TW)

Use this skill when writing, rewriting, or reviewing documentation in this
repository. It adapts ASD-STE100 (Issue 9, January 2025) principles for
bilingual software documentation in English (`docs/`, root `*.md`,
`plugins/*/README.md`) and Traditional Chinese (`docs/zh-TW/`).

## Source and Scope

This skill paraphrases the structural and grammatical principles of ASD-STE100
Issue 9 and adapts them to this repository's bilingual documentation standards
(`CONTRIBUTING.md#writing-docs`). It draws inspiration from open-source
ASD-STE100 agent skills (`AminBlg/SimpleEnglish` and `danyuchn/asd-ste100-skill`,
both MIT).

- It does **not** reproduce ASD's copyrighted ~900-word approved dictionary.
- ASD-STE100 defines English only; the Traditional Chinese (`zh-TW`) rules below
  are a structural adaptation of the same principles.
- Unofficial adaptation, not affiliated with or endorsed by ASD or STEMG.
  ASD-STE100 is a registered trademark of ASD.

See [`references/writing-rules.md`](references/writing-rules.md) for the full
rule catalog and before/after examples.

## Two Modes by Documentation Layer

Pick the mode that matches the target file before writing or editing:

| Mode                     | Applies to                                                                                                                                                                                                                                                                            | Rule strength                                                                                                                                                                            |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Strict**               | `docs/user-guide/`, `docs/reference/`, `docs/catalog-model.md`, `docs/public-interfaces.md`, `plugins/*/README.md` (and `zh-TW` mirrors)                                                                                                                                              | Enforce all sentence-length caps, active voice, simple tenses, condition-before-action, and zero hedging or filler adjectives.                                                           |
| **Plain (STE-flavored)** | `README.md`, `CONTRIBUTING.md`, `docs/README.md`, `docs/walkthrough.md`, `docs/temporal-primer.md`, `docs/concepts-to-plugin.md`, `docs/compared-to-temporal-ui.md`, `docs/architecture.md`, `docs/how-it-works.md`, `docs/observability.md`, `docs/code-tour/` (and `zh-TW` mirrors) | Keep all sentence-length caps, active voice, one-fact-per-sentence, and list structure. Allow natural software explanations and brief transition sentences where needed for readability. |

## Workflow: Meaning Fidelity First

Follow this order on every rewrite:

1. **Read for exact technical meaning.** Identify every config key, default
   value, permission, HTTP status, security boundary, `path#symbol` reference,
   and link in the original text.
2. **Preserve every technical fact.** Never drop a precondition, edge case,
   default value, or security qualifier just to shorten a sentence. Split one
   long sentence into two short sentences instead.
3. **Apply the language-specific rules below.** Check sentence length, voice,
   tense, word choice, and list formatting.
4. **Preserve verbatim literals.** Keep UI labels, button names, config keys,
   commands, paths, and `path#symbol` references exact in backticks or bold
   text.
5. **Check glossary alignment.** Match every technical term to
   `docs/glossary.md` (English) or `docs/zh-TW/glossary.md` (Traditional
   Chinese).

## Core Rules — English (`docs/`, `README.md`, `plugins/*/README.md`)

- **E1 — Sentence length**:
  - Procedural sentences (instructions / steps): at most **20 words**.
  - Descriptive sentences (explanations / facts): at most **25 words**.
  - Count whitespace-separated words; exclude inline code tokens if a single
    long path or symbol forces an exception, and split surrounding prose.
- **E2 — One fact or one action per sentence.** Split compound sentences joined
  by semicolons, em-dashes, or chained clauses.
- **E3 — Active voice and simple tenses.** Name the actor (`The backend checks
permissions`, not `Permissions are checked`). Prefer simple present, simple
  past, or simple future over progressive or perfect forms (`updates`, not
  `has been updating`).
- **E4 — Condition before action.** Write `If the namespace is not allowed, the
backend returns HTTP 400.` Do not trail the condition at the end of an
  instruction.
- **E5 — One word for one meaning.** Use the same verb and noun throughout a
  document (do not rotate `check` / `verify` / `confirm` / `validate` for the
  same operation). Follow `docs/glossary.md`.
- **E6 — Keep articles and `that`.** Write `Select the workflow that matches
the entity`, not telegraph style (`Select workflow matching entity`).
- **E7 — No hedging or marketing adjectives.** Avoid `should`, `would`, `may`,
  and `might` when stating deterministic behavior; use `can`, `will`, or `must`.
  Remove empty adjectives such as `robust`, `seamless`, `powerful`, `crucial`,
  and `effortless`.
- **E8 — Short noun clusters.** Limit noun stacks to at most 3 nouns
  (`the approval workflow entity processor` → `the entity processor for
approval workflows`).
- **E9 — No open-ended `etc.`.** List every item, or link to the complete list.

## Core Rules — Traditional Chinese (`docs/zh-TW/`)

- **Z1 — Sentence length**:
  - Procedural sentences (步驟句): at most **30 units**.
  - Descriptive sentences (描述句): at most **40 units**.
  - Counting rule: 1 Chinese character = 1 unit; 1 English word, number, or
    code identifier = 1 unit; punctuation = 0 units.
- **Z2 — One fact or one action per sentence (一句一事).** Split long sentences
  connected by semicolons (`；`) or multiple commas into separate sentences.
- **Z3 — Active voice (主動語態).** State who performs the action (`後端檢查權限`,
  not `權限會被檢查`), unless the actor is unknown or irrelevant.
- **Z4 — Concrete verbs (具體動詞).** Do not wrap actions in empty verbs
  (`修改設定`, not `對設定進行修改`; `驗證欄位`, not `執行欄位驗證`).
- **Z5 — Condition before action (條件在前，動作在後).** Write `Namespace 不在白名單內時，後端回傳 HTTP 400。`
- **Z6 — Fixed modal verbs.** Use `必須` (must), `不得` (must not), and `可以`
  (can). Avoid double negatives (`必須確認`, not `不能不確認`).
- **Z7 — Short noun clusters.** Limit stacked nouns to at most 3 nouns.
- **Z8 — No open-ended markers (`等` or `之類`).** List every item, or link to
  the full list.
- **Z9 — Glossary consistency.** Use the exact Traditional Chinese terms in
  `docs/zh-TW/glossary.md` (Taiwan technical phrasing).

## Shared Structure Rules (Both Languages)

- **S1 — Key information first.** Start each section or summary with the direct
  answer. Put details and caveats after the main point.
- **S2 — One topic per paragraph, at most 6 sentences.** Break dense blocks
  into smaller paragraphs or lists.
- **S3 — Lists for three or more parallel items.** Replace long inline lists
  with bullet lists.
- **S4 — Numbered lists for procedures.** Use imperative mood, one action per
  step, and put the expected result in a second short sentence when needed.
- **S5 — Warnings state the rule first.** First sentence: what you must or must
  not do. Second sentence: the consequence if ignored.

## Never Break Repository Gates

After any documentation edit, verify:

```bash
yarn prettier:check
yarn check:docs:selftest && yarn check:docs
node scripts/check-boundaries.mjs --tracked
```
