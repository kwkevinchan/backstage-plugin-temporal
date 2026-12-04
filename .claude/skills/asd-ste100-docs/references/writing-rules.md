# ASD-STE100 Writing Rules Reference (EN + zh-TW)

Detailed rule reference and before/after examples for
[`SKILL.md`](../SKILL.md).

## 1. Rule Summary by Category

| Category               | English rule (ASD-STE100 Issue 9 principles)                                                                                                                                                                               | Traditional Chinese adaptation (`zh-TW`)                                                                                           |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| **Words**              | One word = one meaning across the document. Follow `docs/glossary.md`. Avoid phrasal verbs (`set up` → `configure`), nominalizations (`perform validation` → `validate`), and marketing adjectives (`seamless`, `robust`). | 一詞一義，對齊 `docs/zh-TW/glossary.md`。用具體動詞取代虛化動詞（`進行驗證` → `驗證`、`實施檢查` → `檢查`、`提供支援` → `支援`）。 |
| **Noun clusters**      | Maximum 3 nouns in a row. Use prepositions or relative clauses to break longer chains.                                                                                                                                     | 名詞串不超過 3 個名詞。超過時加上連接詞或拆成子句。                                                                                |
| **Verbs & voice**      | Active voice. Simple tenses (`checks`, `returned`, `will start`). Avoid passive voice unless the actor is unknown.                                                                                                         | 主動語態，寫出執行者（`後端`、`瀏覽器`、`外掛`）。避免不必要的「被」字句。                                                         |
| **Modality**           | Use `must`, `must not`, `can`, `will`. Avoid vague hedging (`should`, `would`, `may`, `might`) when stating deterministic code behavior.                                                                                   | 只用 `必須`、`不得`、`可以`。避免「應該」、「或許」、「可能可以」等模糊說法。                                                      |
| **Sentence length**    | Procedural: ≤ 20 words. Descriptive: ≤ 25 words.                                                                                                                                                                           | 步驟句：≤ 30 單位。描述句：≤ 40 單位（1 漢字 = 1 單位；1 英文詞／數字／識別字 = 1 單位；標點不計）。                               |
| **Sentence structure** | One fact or one action per sentence. Put the condition before the action. Keep articles (`a`, `the`) and `that`. Avoid semicolons and em-dashes joining independent thoughts.                                              | 一句一事。條件在前，動作在後。不用雙重否定。不用分號把兩件獨立事實硬塞成一句。                                                     |
| **Paragraphs & lists** | One topic per paragraph, at most 6 sentences. Use a bullet list for 3+ parallel items. Use a numbered list for procedures. Never end lists with `etc.`.                                                                    | 一段一個主題，不超過 6 句。3 個以上並列項改用項目清單。步驟用編號清單。不得用「等」或「之類」結束列舉。                            |
| **Warnings & notes**   | First sentence: the rule (`Do not…` / `You must…`). Second sentence: the consequence.                                                                                                                                      | 第一句寫必須做或不得做的事；第二句寫違反的後果。                                                                                   |
| **Literals**           | Keep UI labels, config keys, paths, commands, and `path#symbol` refs verbatim in backticks or bold text.                                                                                                                   | 介面文字、設定鍵、路徑、指令與 `path#symbol` 維持原文，以反引號或粗體標示。                                                        |

## 2. Empty Verbs to Replace (`zh-TW`)

| Avoid           | Use instead |
| --------------- | ----------- |
| 對 X 進行修改   | 修改 X      |
| 執行 Y 驗證     | 驗證 Y      |
| 進行 Z 的設定   | 設定 Z      |
| 完成 W 的載入   | 載入 W      |
| 做出核准決定    | 核准        |
| 提供對 A 的支援 | 支援 A      |

## 3. Before / After Examples

### Example A — Dense Module Summary (English)

**Before (too long, multiple facts per sentence):**

> The eight optional modules attach to the core plugin through public library boundaries; Scaffolder and registry actions never call Temporal directly because both call `/api/temporal/...` via `TemporalPluginClient` with `onBehalfOf` tokens so core permissions and audits apply, and both write-capable backend modules block non-user service principals by default (`allowServiceWrites: false`).

**After (short sentences + list):**

> The eight optional modules connect to the core plugin only through public boundaries: `temporal-common`, `temporal-node`, `temporal-react`, `temporal/ui`, and `temporalPlugin`.
>
> - **Scaffolder and Actions backend modules**: Call `/api/temporal/...` through `TemporalPluginClient` with `onBehalfOf` tokens instead of calling Temporal directly. Both block non-user writes by default (`allowServiceWrites: false`).

### Example B — Dense Module Summary (`zh-TW`)

**Before (single 280-unit paragraph):**

> 八個選用模組一律透過公開介面邊界接到核心外掛……Scaffolder 與 Actions 兩個後端模組絕不直連 Temporal，而是透過 `TemporalPluginClient` 帶 `onBehalfOf` token 呼叫 `/api/temporal/...`，共用核心權限與稽核；Scaffolder 前端模組另支援任務完成後自動跳轉至 `temporalWorkflowUrl`。

**After (short intro + bullet list):**

> 八個選用模組一律透過公開介面接到核心外掛。介面包含 `temporal-common`、`temporal-node`、`temporal-react`、`temporal/ui` 與 `temporalPlugin`。
>
> - **Scaffolder 與 Actions 後端模組**：透過 `TemporalPluginClient` 帶 `onBehalfOf` token 呼叫 `/api/temporal/...`，不直連 Temporal。兩者預設拒絕非使用者寫入（`allowServiceWrites: false`）。
> - **Scaffolder 前端模組**：提供流程選擇器，並在任務完成後自動跳轉至 `temporalWorkflowUrl`。

### Example C — Condition Before Action

**Before:**

> Set `temporal.codec.includeCredentials: true` if your Codec Server authenticates browser requests with cookies.

**After:**

> If your Codec Server authenticates browser requests with cookies, set `temporal.codec.includeCredentials: true`.

**zh-TW Before:**

> 設定 `temporal.codec.includeCredentials: true`，如果你的 Codec Server 用 cookie 驗證瀏覽器請求。

**zh-TW After:**

> 若 Codec Server 使用 cookie 驗證瀏覽器請求，請設定 `temporal.codec.includeCredentials: true`。

### Example D — Security Warning

**Before:**

> It is very important to remember that you should not configure `temporal.codec.endpoint` to send Backstage tokens, which could expose credentials to an external server.

**After:**

> Do not send Backstage credentials to an external Codec Server. Sending Backstage tokens to another host exposes user credentials outside Backstage.
