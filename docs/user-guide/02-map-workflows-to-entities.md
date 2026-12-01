# 2. Map workflows to catalog entities

English | [繁體中文](../zh-TW/user-guide/02-map-workflows-to-entities.md)

## Goal

Connect Temporal workflows to Backstage catalog entities using `TemporalWorkflow` entities, `temporal.io/*` annotations, or Search Attributes.

## Prerequisites

- Complete [1. Install the backend and frontend](01-install-and-connect.md).
- Ensure you can edit the target entity's `catalog-info.yaml`.
- Know the workflow Namespace, Task Queue, and Workflow Type.
- See [Workflow entities](../reference/configuration.md#workflow-entities), [Annotations](../reference/configuration.md#annotations), and [How workflows map to the catalog](../catalog-model.md).
- See [Glossary — Searching workflows](../glossary.md#searching-workflows) for Task Queue and Search Attribute terms.

## Steps

1. Allow the `TemporalWorkflow` kind in `app-config.yaml` if you want dedicated catalog pages and overview cards:

   ```yaml
   catalog:
     rules:
       - allow: [Component, System, API, Resource, Location, TemporalWorkflow]
   ```

2. Create a `TemporalWorkflow` entity for the Workflow Type:

   ```yaml
   apiVersion: temporal.io/v1alpha1
   kind: TemporalWorkflow
   metadata:
     name: order-workflow
     title: Order workflow
   spec:
     lifecycle: production
     owner: group:default/orders-team
     workflowType: orderWorkflow
     taskQueue: orders-queue
     namespace: default
   ```

3. Link the `TemporalWorkflow` entity from the owning component's `catalog-info.yaml` with `spec.dependsOn`:

   ```yaml
   apiVersion: backstage.io/v1alpha1
   kind: Component
   metadata:
     name: orders-service
   spec:
     type: service
     lifecycle: production
     owner: group:default/orders-team
     dependsOn:
       - temporalworkflow:default/order-workflow
   ```

4. Alternatively, add `temporal.io/*` annotations directly to the entity instead of creating a `TemporalWorkflow` entity:

   ```yaml
   metadata:
     annotations:
       temporal.io/namespace: default
       temporal.io/task-queue: orders-queue
       temporal.io/workflow-type: orderWorkflow,paymentWorkflow
   ```

5. If multiple entities share one Task Queue and Workflow Type, configure the entity Search Attribute in `app-config.yaml`:

   ```yaml
   temporal:
     searchAttributes:
       entityRef: BackstageEntityRef
   ```

6. Register that Keyword Search Attribute in Temporal and pass the entity ref (such as `component:default/orders-service`) when starting workflows.

7. Open the target component in Backstage and select the **Temporal** tab to verify that runs appear.

<!-- screenshot-id: ug-02-entity-mapping -->

![Temporal tab of Example checkout service. Number 7 marks the Temporal tab; the orange outline marks the Workflow types card merged through dependsOn.](../images/user-guide/ug-02-entity-mapping.excalidraw.svg)

## Result

- A `TemporalWorkflow` entity shows the **Workflow type** card, the **Temporal** tab, and execution statistics.
- A component linked with `dependsOn` shows the **Workflow types** card and merges up to 20 related workflow types.
- Any annotated entity kind (such as `Component` or `Resource`) displays the **Temporal** tab.

## Troubleshooting

| Symptom                                      | Cause and fix                                                                                           |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| No **Temporal** tab on the entity            | Add `temporal.io/task-queue` or link a `TemporalWorkflow` entity via `dependsOn`.                       |
| Merged list stops at 20 workflow types       | The plugin merges at most 20 `TemporalWorkflow` entities per page; open others from **Workflow types**. |
| Indirect `dependsOn` workflows do not appear | The plugin follows one hop of `dependsOn` and does not expand transitive dependencies.                  |
| Annotated Namespace returns no workflows     | Add that Namespace to `temporal.connection.namespaces`.                                                 |

Previous: [1. Install the backend and frontend, and connect to Temporal](01-install-and-connect.md) | Next: [3. Configure permissions and enable controls](03-configure-permissions-and-controls.md)
