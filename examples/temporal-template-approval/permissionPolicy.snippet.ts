/*
 * @deprecated Needed only for `TemporalTemplate` entities using the deprecated
 * default `external-task` mode. Templates with
 * `spec.scaffolderExecution: in-process` emit no hidden execution templates and
 * do not require this policy helper.
 *
 * Reference Backstage Permission Policy snippet locking hidden execution
 * templates (`temporal.io/internal-execution-template: 'true'` / tag
 * `internal-only`) so only the Temporal Worker service principal can execute
 * them, while regular users cannot bypass approval.
 *
 * Enable `temporal.templates.enabled: true` in `app-config.yaml` only after
 * registering this policy (or an equivalent RBAC conditional policy).
 */

import {
  AuthorizeResult,
  isPermission,
  type PolicyDecision,
} from '@backstage/plugin-permission-common';
import type {
  PermissionPolicy,
  PolicyQuery,
  PolicyQueryUser,
} from '@backstage/plugin-permission-node';
import { restrictInternalTemporalTemplates } from '@kwkevinchan/backstage-plugin-temporal-backend/alpha';
import {
  temporalWorkflowSignalPermission,
  temporalWorkflowUpdatePermission,
} from '@kwkevinchan/backstage-plugin-temporal-common';

const APPROVER_GROUP = 'group:default/platform-approvers';

export class TemporalApprovalPermissionPolicy implements PermissionPolicy {
  async handle(
    request: PolicyQuery,
    user?: PolicyQueryUser,
  ): Promise<PolicyDecision> {
    // 1. Hide internal-only execution templates from signed-in human users
    //    (service principals such as the Temporal Worker bypass PermissionPolicy
    //    and are authorized directly by ServerPermissionClient; `!user` leaves
    //    unauthenticated calls untouched). Place this after any explicit DENY
    //    rules for `catalog.entity.read`, or combine
    //    `excludeInternalTemporalTemplatesCondition` with `allOf`.
    const internalTemplateDecision = restrictInternalTemporalTemplates(
      request,
      user,
    );
    if (internalTemplateDecision) {
      return internalTemplateDecision;
    }

    // 2. Only members of platform-approvers may send approve/reject signals or updates.
    if (
      isPermission(request.permission, temporalWorkflowSignalPermission) ||
      isPermission(request.permission, temporalWorkflowUpdatePermission)
    ) {
      const refs = user?.info.ownershipEntityRefs ?? [];
      return refs.includes(APPROVER_GROUP)
        ? { result: AuthorizeResult.ALLOW }
        : { result: AuthorizeResult.DENY };
    }

    return { result: AuthorizeResult.ALLOW };
  }
}
