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
  'approvalDrawer.ambiguous':
    '有多個 TemporalWorkflow 實體描述這個 workflow，無法在這裡核准。請開啟 workflow 圖。',
  'approvalDrawer.sends':
    '將送出 {{kind}} {{name}}。實體：{{entityRef}}。固定參數：{{args}}',
  'approvalDrawer.controlsDisabled':
    'Workflow 的操作已停用（temporal.control.enabled 是 false）。',
  'approvalDrawer.notConfigured':
    '這個 workflow type 沒有設定 spec.approval。請開啟 workflow 的流程圖來送出 signal 或 update。',
  'approvalDrawer.sent': '已對 {{workflowId}} 送出 {{label}}。',
  'approvalDrawer.sentApproval': '已對 {{workflowId}} 送出核准。',
  'approvalDrawer.sentRejection': '已對 {{workflowId}} 送出拒絕。',
  'approvalDrawer.sentResponse': '已對 {{workflowId}} 送出回應。',
  'approvalsPage.attributesError': '有些核准用的 search attribute 無法列出。',
  'approvalsPage.empty': '沒有等待核准的 workflow。',
  'approvalsPage.search': '搜尋 workflow ID、type、發起人或核准人',
  'approvalsPage.truncated': '只顯示前 {{max}} 個等待中的 workflow。',
  'myRequestsPage.approvalsEmpty': '沒有等待你核准的 workflow。',
  'myRequestsPage.attributesError':
    '有些核准用的 search attribute 無法列出：{{message}}',
  'myRequestsPage.empty': '沒有符合條件的申請。',
  'myRequestsPage.entitiesError':
    '無法載入 TemporalWorkflow entity：{{message}}',
  'myRequestsPage.search': '搜尋申請的名稱、狀態或階段',
  'myRequestsPage.searchApprovals': '搜尋 workflow ID、type、發起人或核准人',
  'myRequestsPage.sourcesError': '有些申請的來源無法載入。',
  'myRequestsPage.tasksError': '無法載入 Scaffolder task：{{message}}',
  'myRequestsPage.workflowsError': '無法載入 Temporal workflow：{{message}}',
  'pendingApprovalsCard.attributesError': '無法列出：{{attributes}}。',
  'pendingApprovalsCard.empty': '{{namespace}} 沒有等待中的核准。',
};

export default messages;
