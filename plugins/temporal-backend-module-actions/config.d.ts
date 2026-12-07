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

export interface Config {
  temporal?: {
    /** Actions registry module (`temporal-backend-module-actions`). */
    actions?: {
      /**
       * Allow principals that are not signed-in users (for example service
       * tokens from `backend.auth.externalAccess`) to call workflow-changing
       * actions (`start-workflow`, `signal-workflow`, `update-workflow`).
       * Defaults to false so those callers cannot start, signal or update
       * workflows through these actions. This key does not restrict the HTTP
       * routes of the Temporal backend plugin. Read actions
       * (`list-workflows`, `get-workflow`) stay available.
       */
      allowServiceWrites?: boolean;
      /**
       * Lets `get-workflow` return a bounded `summary` and `artifacts` of a
       * completed run. Off unless `workflowTypes` lists the type of the run:
       * the action then reads the result of that run as the caller (the
       * permission checks of the Temporal plugin apply) and takes only a text
       * `summary` (at most 2000 characters) and up to 20 `artifacts` with
       * `http` or `https` links from the top of the result or from its
       * `report` object. Nothing else of the result is returned. Defaults to
       * no workflow type, so no result is read.
       */
      resultSummary?: {
        /** Exact workflow type names, for example `["incidentInvestigation"]`. */
        workflowTypes?: string[];
      };
      /**
       * The search attributes with which `get-workflow` tells that a running
       * run waits for approval (`inputRequired`, `awaited`).
       */
      approvalSignal?: {
        /** Bool attribute that is true while the run waits. Defaults to `ApprovalPending`. */
        pendingAttribute?: string;
        /**
         * KeywordList attribute that names who has to approve; the approvers
         * of the run (`temporal.searchAttributes.approvers`) when the run has
         * none. Defaults to `ApprovalGroups`.
         */
        groupsAttribute?: string;
      };
    };
  };
}
