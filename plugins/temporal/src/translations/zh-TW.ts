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
  'allWorkflowsList.empty': '沒有符合篩選條件的 Temporal workflow。',
  'allWorkflowsList.invalidWorkflowId':
    'Workflow ID 只能用英文字母、數字和 _ . : / -。',
  'allWorkflowsList.invalidWorkflowType': '這不是有效的 workflow type。',
  'argsField.help': 'JSON 陣列會當成引數清單；其他的值會當成唯一的引數。',
  'argsField.invalidJson': '不是有效的 JSON：{{message}}',
  'cancelDialog.title': '要取消這個 workflow 嗎？',
  'cancelDialog.description':
    '要求這個 workflow 目前執行中的 run 取消（這個 run 之後 continue as new 也算在內）。Workflow 可以先清理再結束，也可以忽略這個要求。',
  'cancelDialog.descriptionContinuedAsNew':
    '這個 run 已經 continue as new。如果這個 workflow 還有執行中的 run，會對那個 run 提出取消要求；它可以先清理再結束，也可以忽略這個要求。如果整個 workflow 已經結束，就不會有任何作用。',
  'cancelDialog.descriptionPaused':
    '這個 workflow 已暫停。取消要求會先記錄下來，恢復執行後才生效。Workflow 可以先清理再結束，也可以忽略這個要求。',
  'controlError.continuedAsNew': '這個 run 已經 continue as new。',
  'current.failedAt': '在 {{step}} 失敗',
  'current.historyLong': '事件紀錄很長，只顯示開頭',
  'current.more': '{{list}}（還有 {{number}} 個）',
  'current.separator': '；',
  'current.step': '{{step}}：{{text}}',
  'current.workflowTaskFailing': 'Workflow task 失敗：{{message}}',
  'deadline.firesIn': '{{time}} 後觸發',
  'deadline.firesNow': '現在觸發',
  'deadline.timesOutIn': '{{time}} 後逾時',
  'deadline.timesOutNow': '現在逾時',
  'error.backendMissing':
    'Backstage 後端沒有提供 Temporal 外掛：請在後端安裝 @kwkevinchan/backstage-plugin-temporal-backend（或檢查這個 App 連到的是不是有安裝它的後端）',
  'error.notFound': '在 Temporal 找不到',
  'error.requestInvalid': 'Temporal 認為這個請求無效，已拒絕',
  'error.alreadyExists': '這個資源在 Temporal 已經存在',
  'error.wrongState': '這個資源目前的狀態不允許這個操作',
  'error.notReachable': '連不上 Temporal',
  'error.deadlineExceeded': 'Temporal 沒有及時回應',
  'error.rateLimited': 'Temporal 正在限制後端的請求速率',
  'error.credentialsRefused': 'Temporal 拒絕了後端的憑證',
  'error.noWorker': '沒有 worker 及時回應',
  'error.queryFailed': 'Workflow 執行這個 query 失敗',
  'error.queryRejected': 'Workflow 拒絕了這個 query',
  'error.updateTimeout': '這個 update 沒有及時完成',
  'error.pauseNotSupported':
    'Temporal Server 不支援暫停 workflow，或 frontend.WorkflowPauseEnabled 已關閉。暫停 workflow 需要 Temporal Server 1.30 以上，並啟用這個動態設定。',
  'error.workflowNotRunning':
    'Workflow {{workflowId}} 不在執行中（{{status}}）',
  'error.workflowStillRunning':
    'Workflow {{workflowId}} 還在執行；只有已結束的 run 才能重新執行',
  'error.workflowPausedNotEnded':
    'Workflow {{workflowId}} 已暫停，還沒結束；只有已結束的 run 才能重新執行',
  'error.workflowPausedNoUpdates':
    'Workflow {{workflowId}} 已暫停，不接受 update',
  'error.workflowPausedNoQueries':
    'Workflow {{workflowId}} 已暫停，不接受 query',
  'error.workflowNotPaused': 'Workflow {{workflowId}} 沒有暫停（{{status}}）',
  'error.workflowAlreadyEnded': 'Workflow {{workflowId}} 已經結束',
  'error.workflowOtherChain': 'Workflow {{workflowId}} 現在屬於另一條執行鏈',
  'error.operationNotServed':
    'Temporal 後端沒有提供這個操作：後端的 temporal.control.enabled 設成 false，或是後端沒有安裝 @kwkevinchan/backstage-plugin-temporal-backend',
  'eventGroupsTab.description':
    'Workflow 用來歸類步驟的 group（Temporal Event Groups）。Group 之間的包含關係是從它們的步驟判讀的。',
  'eventGroupsTab.labelsInGraph': '在流程圖中以標籤顯示在它的步驟上',
  'eventGroupsTab.notInGraph': '不在流程圖中',
  'externalPayload.stored': '存放在 External Storage',
  'graphCard.groupsTruncated':
    '這個 run 的 event group 超過後端讀取的上限，有些 group 沒有顯示。',
  'graphCard.loading': '正在載入流程圖',
  'graphCard.refreshError': '無法重新整理流程圖',
  'graphCard.truncated': '事件紀錄很長，流程圖只顯示最前面的事件。',
  'groupNode.collapse': '收合。標題列最後的按鈕會顯示這個 {{source}}。',
  'groupNode.nextButton': '下一個按鈕會顯示這個 {{source}}',
  'groupNode.showSource': '顯示啟動這個 group 的 {{source}}',
  'groupNode.unreadableLabel':
    '無法讀取標籤（可能經過 payload codec 編碼），所以顯示 group ID。',
  'groupNotice.framesFailed':
    '無法排出 event group 的外框，所以每個 group 都以標籤顯示在步驟上。Timeline 和 Event Groups 分頁會顯示所有 group。',
  'groupNotice.oneName': '「{{name}}」',
  'groupNotice.refused':
    '無法展開「{{name}}」：你展開的 group 已經有 {{limit}} 個方塊。請先收合其中一個，或到 Timeline 或 Event Groups 分頁查看步驟。',
  'groupNotice.severalNames':
    '「{{first}}」、「{{second}}」和另外 {{more}} 個 group',
  'groupNotice.tooBig_one': null,
  'groupNotice.tooBig_other':
    '{{names}} 的方塊超過 {{limit}} 個，所以以標籤顯示在步驟上，不畫外框。',
  'groupNotice.tooLong':
    '流程圖太長，無法畫出外框，所以展開的 group 以標籤顯示在步驟上。Timeline 和 Event Groups 分頁會顯示所有 group。',
  'groupNotice.twoNames': '「{{first}}」和「{{second}}」',
  'loading.label': '載入中',
  'messageDialog.noResult': '沒有結果',
  'pauseDialog.title': '要暫停這個 workflow 嗎？',
  'pauseDialog.description':
    '暫停這個 workflow。暫停期間，signal 會排隊，取消要求會等到恢復執行，query 和 update 會被拒絕。原因會保留在事件紀錄中。',
  'payloadView.custom': '經過 payload codec 或自訂的 data converter 編碼。',
  'payloadView.decodeError': 'Codec 解碼失敗：{{message}}',
  'payloadView.decoding': '正在用 codec server 解碼 payload...',
  'payloadView.encrypted': '經過 payload codec 加密。外掛不會解密 payload。',
  'payloadView.encryptedWithKey':
    '經過 payload codec 加密（key ID {{keyId}}）。外掛不會解密 payload。',
  'payloadView.fetchError': '無法取得原始 payload：{{message}}',
  'payloadView.invalidJson': '內容不是有效的 JSON。',
  'payloadView.notText': '不是文字，所以只顯示大小。',
  'payloadView.protobuf': '需要 protobuf schema 才能讀取。',
  'payloadView.protobufWithType':
    '訊息型別是 {{type}}。需要 protobuf schema 才能讀取。',
  'permissionButton.deniedAction': '你沒有權限執行這個操作（{{permission}}）',
  'permissionButton.deniedSchedule':
    '你沒有權限對這個 schedule 執行 {{action}}（{{permission}}）',
  'permissionButton.deniedWorkflow':
    '你沒有權限對這個 workflow 執行 {{action}}（{{permission}}）',
  'queryDialog.done': 'Query {{name}} 已回覆',
  'queryDialog.help': 'Query 會讀取 workflow 的狀態，不會改變它。',
  'relatedWorkflowsCard.description':
    '這個 entity 依賴的 workflow type（spec.dependsOn 中的 TemporalWorkflow entity）；它們的執行紀錄列在下方。',
  'relatedWorkflowsCard.empty':
    '這個 entity 沒有依賴任何 TemporalWorkflow entity。',
  'rerunDialog.title': '要再執行一次這個 workflow 嗎？',
  'rerunDialog.description':
    '會用這個 run 的輸入、type、task queue 和 search attribute 啟動新的 workflow，並使用新的 workflow ID。這個 run 保持原樣。',
  'runHelp.text':
    '這個 workflow 已經 continue as new：執行很久的 workflow 會重新開始一個新的 run（Workflow ID 相同，Run ID 不同），讓事件紀錄不會太大。',
  'schedulePauseDialog.title': '要暫停這個 schedule 嗎？',
  'schedulePauseDialog.description':
    '恢復之前不會再啟動 workflow。已經啟動的 workflow 會繼續執行。',
  'scheduleResumeDialog.title': '要恢復這個 schedule 嗎？',
  'scheduleResumeDialog.description': '會在接下來的排定時間再次啟動 workflow。',
  'scheduleRunDialog.title': '要現在啟動這個 schedule 的 workflow 嗎？',
  'scheduleRunDialog.description':
    'Schedule 會立刻啟動一個 workflow，和到了排定時間一樣，並套用它的 overlap policy。',
  'schedulesCard.description': '預設 namespace 的 Temporal schedule',
  'schedulesCard.descriptionEntity': '會啟動這些 workflow 的 Temporal schedule',
  'schedulesCard.empty': '沒有 schedule。',
  'schedulesCard.truncated':
    '只會讀取這個 namespace 的前 {{max}} 個 schedule。',
  'schemaField.formFailed':
    '無法顯示 input schema 的表單。請用 JSON 輸入引數。',
  'schemaField.notCompiled': '無法編譯 input schema。請用 JSON 輸入引數。',
  'schemaField.tooDeep':
    'Input schema 的巢狀超過 {{max}} 層。請用 JSON 輸入引數。',
  'schemaField.tooLarge':
    'Input schema 超過 {{max}} 個字元。請用 JSON 輸入引數。',
  'signalDialog.done': 'Signal {{name}} 已送出',
  'signalDialog.help':
    'Workflow 會在下次執行時收到這個 signal；signal 沒有結果。',
  'signalDialog.helpPaused':
    '這個 workflow 已暫停。Signal 會先排隊，恢復執行後才處理。',
  'startDialog.noTaskQueue': '這個 workflow 沒有指定 task queue。',
  'startDialog.starts': '會啟動 {{workflowType}}。',
  'startDialog.startsOnTaskQueue':
    '會在 task queue {{taskQueue}} 啟動 {{workflowType}}。',
  'startDialog.workflowIdHelp': '留空的話，會用 workflow type 產生一個。',
  'step.continuesInNewRun': '在新的 run 繼續',
  'step.continuesInRun': '在 run {{run}} 繼續',
  'stepDrawer.attemptsKept':
    'Temporal 只保留最後一次嘗試，和它之前的那次失敗。',
  'stepsTable.empty': '沒有步驟',
  'terminateDialog.title': '要強制終止這個 workflow 嗎？',
  'terminateDialog.description':
    '立刻停止這個 workflow 目前執行中的 run（這個 run 之後 continue as new 也算在內），不會再執行任何程式碼。原因會保留在事件紀錄中。',
  'terminateDialog.descriptionContinuedAsNew':
    '這個 run 已經 continue as new。強制終止會立刻停止這個 workflow 目前執行中的 run，不會再執行任何程式碼。原因會保留在事件紀錄中。',
  'terminateDialog.descriptionPaused':
    '這個 workflow 已暫停。強制終止會立刻停止它，不會再執行任何程式碼。原因會保留在事件紀錄中。',
  'timelineTab.truncated': '事件紀錄很長，時間軸只顯示最前面的事件。',
  'unpauseDialog.title': '要恢復執行這個 workflow 嗎？',
  'unpauseDialog.description':
    '從暫停的地方繼續執行 workflow，並處理排隊中的 signal 和已記錄的取消要求。原因會保留在事件紀錄中。',
  'updateDialog.disabledPaused': '暫停中的 workflow 不接受 update',
  'updateDialog.done': 'Update {{name}} 已完成',
  'updateDialog.help':
    '會套用到這個 workflow 目前執行中的 run（這個 run 之後 continue as new 也算在內）。Workflow 會處理 update 並回傳結果，或拒絕它。',
  'updateDialog.helpContinuedAsNew':
    '這個 run 已經 continue as new。Update 會送到這個 workflow 目前執行中的 run，由它回傳結果或拒絕。',
  'waiting.activityPaused': 'Activity 已暫停',
  'waiting.forAttribute': '等待 {{name}}',
  'waiting.forAttributeValue': '等待 {{name}}：{{value}}',
  'waiting.forChild': '等待子 workflow {{workflowId}}',
  'waiting.forEvent': '等待外部事件（signal 或 update）',
  'waiting.forWorker': '等待 worker',
  'waiting.retrying': '第 {{attempt}} 次嘗試失敗，重試中：{{message}}',
  'waiting.running': '執行中',
  'waiting.runningAttempt': '正在執行第 {{attempt}} 次嘗試',
  'waiting.signaling': '正在送 signal 給 {{workflowId}}',
  'waiting.startingChild': '正在啟動子 workflow {{workflowId}}',
  'waiting.updateNotAccepted': 'Update 等待被接受',
  'waiting.updateRunning': 'Update handler 執行中',
  'workflowDetailPage.loading': '正在載入 workflow',
  'workflowDetailPage.notFound': '找不到 workflow',
  'workflowGraph.layoutError': '無法排出流程圖',
  'workflowGraph.tooManySteps':
    '這個 run 連續的步驟太多，無法排成流程圖。請到 Steps 分頁查看。',
  'workflowHeader.continuedAsNew': '這個 run 已經 continue as new。',
  'workflowHeader.notLatest': '這不是這個 workflow ID 最新的 run。',
  'workflowHeader.refreshError': '無法重新整理',
  'workflowHistory.allLoaded': '已載入所有事件',
  'workflowList.empty': '這個 entity 沒有 Temporal workflow。',
  'workflowList.emptyStatus': '沒有狀態為 {{status}} 的 workflow。',
  'workflowList.lostPage': '無法再次開啟第 {{page}} 頁，所以顯示第一頁。',
  'workflowList.relatedTruncated':
    '共有 {{total}} 個 workflow type，只顯示前 {{queried}} 個的執行紀錄。開啟上方的 workflow type 可以查看它的執行紀錄。',
  'workflowProgress.noSteps': '沒有步驟',
  'workflowProgress.truncated': '部分計數 · 只算最前面的事件',
  'workflowProgress.truncatedHelp':
    '事件紀錄很長，只讀取了最前面的事件，所以步驟數不完整。',
  'workflowRunsPage.description':
    '一個 workflow ID 可以有好幾個 run：continue as new、reset，或之後用同一個 ID 再次啟動。最新的 run 排在最前面。',
  'workflowRunsPage.empty':
    '沒有可以顯示的 run。這個 workflow 可能不存在、它的 run 可能已經超過保留期限，或是你沒有存取權限。',
  'workflowRunsPage.loading': '正在載入 run…',
  'workflowRunsPage.subtitle':
    '這個 workflow ID 的 run · Namespace: {{namespace}}',
  'workflowStatsCard.description_one': null,
  'workflowStatsCard.description_other':
    '最近 {{days}} 天完成和失敗的次數；平均時間取自最近 {{count}} 個 run',
  'workflowStatsCard.empty': '沒有統計資料',
  'workflowSummaryCard.description':
    '這個 entity 代表一個 Temporal Workflow Type 和它的 Workflow Definition（workflow 的程式碼）。',
  'workflowSummaryCard.wrongEntityTitle': '這不是 TemporalWorkflow entity',
  'workflowSummaryCard.wrongEntityDescription':
    '這張卡片只適用於 kind 是 TemporalWorkflow 的 entity。',
  'workflowTimeline.help':
    '在圖上拖曳可以放大範圍；Ctrl + 捲動可以縮放，Shift + 捲動可以平移。',
  'workflowTypesList.averageHelp':
    '最近 50 個 run 之中，已結束的 run 的平均執行時間。',
  'workflowTypesList.countsHelp':
    '目前執行中／最近 {{days}} 天完成／最近 {{days}} 天失敗、逾時或被強制終止。這是約略的數字：Temporal 的 visibility store 是最終一致，而且數字最多可能是一分鐘前的。',
  'workflowTypesList.description':
    '你看得到的 TemporalWorkflow entity，和它們的 run 數量。',
  'workflowTypesList.empty': '沒有符合篩選條件的 TemporalWorkflow entity。',
  'workflowTypesList.noRuns': '沒有 run',
  'workflowTypesList.numbersError': '無法讀取 workflow 的數字',
  'workflowTypesList.rateLimitedTitle': 'Temporal 正在限制後端的請求頻率',
  'workflowTypesList.rateLimitedDescription':
    '有些數字無法讀取，請稍後再試一次。',
};

export default messages;
