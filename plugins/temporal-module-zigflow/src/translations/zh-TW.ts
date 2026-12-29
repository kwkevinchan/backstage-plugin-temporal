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
  'definition.empty': '沒有可以顯示的檔案。',
  'definition.loadError': '無法載入 definition',
  'definition.loading': '正在載入 definition',
  'definition.noGraph': '沒有流程圖：檔案裡沒有 task 清單。',
  'definition.notMarked': '沒有標示：事件紀錄中沒有事件提到這個 task',
  'definition.runLoadError': '無法載入 run',
  'definition.runsLoadError': '無法載入 run 清單',
  'definition.invalidSpec': 'spec.definition 無效',
  'definition.wrongEntityTitle': '這不是 TemporalWorkflow entity',
  'definition.wrongEntityDescription':
    'Definition 分頁只適用於 kind 是 TemporalWorkflow 的 entity。',
  'definitionError.format': '這個 definition 可能不是 Serverless Workflow',
  'definitionError.notYaml': '這個 definition 不是有效的 YAML',
  'definitionError.notYamlLine':
    '這個 definition 不是有效的 YAML（第 {{line}} 行）',
  'definitionError.tooLarge': 'Definition 檔案太大',
  'definitionError.unreadable': '無法讀取 definition',
  'definitionGraph.layoutError': '無法排出流程圖',
  'definitionGraph.tooManyArrows':
    '這個 definition 的箭頭太多，無法排成流程圖。',
  'error.moduleMissing':
    'Temporal 後端沒有提供 workflow definition：請在後端加入 @kwkevinchan/backstage-plugin-temporal-backend-module-zigflow',
  'legend.notMarked':
    '在事件紀錄中沒有事件的 task（set、switch、wait、raise）不會標示。',
  'legend.unmatched': '這個 run 有 {{steps}} 個步驟對不到 task。',
  'overlay.noMatchTitle': '沒有 task 對得上這個 run',
  'overlay.noMatchDescription':
    '這個 run 的事件都對不到 definition 中的 task。Worker 的 activity 名稱或 workflow type 可能和 definition 不同。',
  'overlay.noMatchTruncatedTitle': '沒有 task 對得上這個 run（事件紀錄不完整）',
  'overlay.noMatchTruncatedDescription':
    '事件紀錄只讀取了最前面的部分，其中的事件都對不到 definition 中的 task。Worker 的 activity 名稱或 workflow type 可能和 definition 不同，也可能是對得上的 task 在沒有讀取的部分才執行。',
  'overlay.truncatedTitle': '事件紀錄不完整：只比對了最前面的部分',
  'overlay.truncatedDescription':
    '事件紀錄太長，無法全部讀取，所以只拿最前面的事件和 definition 比對。標示為 Unknown 的 task 可能在後面才執行。',
  'sourceLinks.description': '這個 workflow 是用程式碼寫的。原始碼在這裡：',
  'sourceLinks.empty':
    '這個 entity 沒有 {{sourceLocation}} 或 {{viewUrl}} annotation。加上其中一個，就能在這裡連到程式碼；如果 workflow 是用 YAML 寫的，請加上 format 為 serverless-workflow 的 spec.definition。',
};

export default messages;
