---
'@kwkevinchan/backstage-plugin-temporal': patch
'@kwkevinchan/backstage-plugin-scaffolder-module-temporal': patch
'@kwkevinchan/backstage-plugin-temporal-module-zigflow': patch
'@kwkevinchan/backstage-plugin-temporal-react': patch
'@kwkevinchan/backstage-plugin-temporal-node': patch
---

Leaving a workflow page while it is still loading no longer requests the step graph. Switching workflow, namespace, or run resets the run-list page, event-group view, timeline zoom, and LLM panel so the previous run is not reused. An empty workflow-picker status lists running workflows, and a failed picker says so instead of staying on "Loading". Timeline keyboard focus stays visible on model and tool bars, and the active event-group pulse turns off when reduced motion is requested. A definition with Windows line endings no longer jumps to the top when a line is selected, arrow keys stay inside the document, a fork with no branches still meets its join, a switch with no matching case follows its own `then`, and `listen.to.all` waits for both a signal and an update that share a name. A blank workflow-section title is rejected, a page size of zero is sent, and a malformed entity reference fails as a rejected promise.
