/*
 * Copyright 2026 The backstage-plugin-temporal Authors
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

/** Traditional Chinese, as written in Taiwan. Terms stay in English. */
const messages = {
  'error.moduleMissing':
    'Temporal 後端沒有提供 LLM 呼叫紀錄：請在後端加入 @kwkevinchan/backstage-plugin-temporal-backend-module-llm',
  'llmPanel.loadError': '無法載入模型呼叫',
  'llmPanel.loading': '正在載入模型呼叫',
  'llmPanel.messagesHidden_one': null,
  'llmPanel.messagesHidden_other':
    '還有 {{hidden}} 則訊息沒有顯示。這個區塊的複製按鈕會複製全部內容。',
  'llmPanel.noInput': '沒有記錄輸入。',
  'llmPanel.noOutput': '沒有輸出。',
  'llmPanel.noReasoning': '輸出中沒有 reasoning。',
  'llmPanel.noTools': '模型沒有要求使用工具。',
  'llmPanel.noUsage': '沒有記錄 token 數量。',
  'llmPanel.partsHidden_one': null,
  'llmPanel.partsHidden_other':
    '這則訊息還有 {{hidden}} 個部分沒有顯示。這個區塊的複製按鈕會複製全部內容。',
  'llmPanel.pending': '模型呼叫還沒結束；結束時才會寫入紀錄。',
  'llmPanel.reasoningHidden_one': null,
  'llmPanel.reasoningHidden_other':
    '還有 {{hidden}} 段 reasoning 沒有顯示。這個區塊的複製按鈕會複製全部內容。',
  'llmPanel.reasoningNotReturned':
    '用了 {{tokens}} 個 reasoning token，但沒有回傳 reasoning 的內容。',
  'llmPanel.textTruncated': '共 {{total}} 個字元，只顯示前 {{shown}} 個。',
  'llmPanel.toolCallsHidden_one': null,
  'llmPanel.toolCallsHidden_other':
    '還有 {{hidden}} 個 tool call 沒有顯示。這個區塊的複製按鈕會複製全部內容。',
  'llmPanel.toolCallsOnly': '只有 tool call。',
  'llmPanel.toolInferred':
    '依工具名稱、引數和步驟順序比對：這個步驟沒有記錄 tool call ID',
  'model.missing': '沒有 LLM 紀錄',
  'model.pending': '正在呼叫模型',
  'model.unreadable': '無法在這裡讀取紀錄',
  'toolStep.inferred': '{{label}}：依名稱和順序連到模型呼叫',
  'toolStep.inferredLink': '{{label}}：依工具名稱、引數和步驟順序比對',
};

export default messages;
