/*
 * Reference Backstage Permission Policy snippet locking hidden execution
 * templates (`temporal.io/internal-execution-template: 'true'` / tag
 * `internal-only`) so only the Temporal Worker service principal can execute
 * them, while regular users cannot bypass approval.
 */

import type { BackstageIdentityResponse } from '@backstage/plugin-auth-node';
import {
  catalogConditions,
  createCatalogConditionalDecision,
} from '@backstage/plugin-catalog-backend/alpha';
import {
  AuthorizeResult,
  isPermission,
  type PolicyDecision,
} from '@backstage/plugin-permission-common';
import type {
  PermissionPolicy,
  PolicyQuery,
} from '@backstage/plugin-permission-node';
import { templateParameterReadPermission } from '@backstage/plugin-scaffolder-common/alpha';
import {
  TEMPORAL_INTERNAL_EXECUTION_ANNOTATION,
  temporalWorkflowSignalPermission,
  temporalWorkflowUpdatePermission,
} from '@kwkevinchan/backstage-plugin-temporal-common';

const APPROVER_GROUP = 'group:default/platform-approvers';

export class TemporalApprovalPermissionPolicy implements PermissionPolicy {
  async handle(
    request: PolicyQuery,
    user?: BackstageIdentityResponse,
  ): Promise<PolicyDecision> {
    // 1. Hide internal-only execution templates from non-service callers.
    if (isPermission(request.permission, templateParameterReadPermission)) {
      if (!user) {
        // External service token (Temporal Worker) is allowed to execute Template 2+.
        return { result: AuthorizeResult.ALLOW };
      }
      return createCatalogConditionalDecision(request.permission, {
        not: catalogConditions.hasAnnotation({
          annotation: TEMPORAL_INTERNAL_EXECUTION_ANNOTATION,
          value: 'true',
        }),
      });
    }

    // 2. Only members of platform-approvers may send approve/reject signals or updates.
    if (
      isPermission(request.permission, temporalWorkflowSignalPermission) ||
      isPermission(request.permission, temporalWorkflowUpdatePermission)
    ) {
      const refs = user?.identity.ownershipEntityRefs ?? [];
      return refs.includes(APPROVER_GROUP)
        ? { result: AuthorizeResult.ALLOW }
        : { result: AuthorizeResult.DENY };
    }

    return { result: AuthorizeResult.ALLOW };
  }
}
