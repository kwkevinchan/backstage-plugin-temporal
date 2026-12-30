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

/**
 * The `TemporalWorkflow` sources that describe a run, out of the ones of its
 * namespace: those of its workflow type and task queue, else those of its
 * workflow type without a task queue. More than one result means the run has
 * no single description.
 *
 * @alpha
 */
export function matchingTypeSources<
  T extends { workflowTypes: string[]; taskQueue?: string },
>(sources: T[], run: { workflowType: string; taskQueue?: string }): T[] {
  const matches = sources.filter(
    source =>
      source.workflowTypes.includes(run.workflowType) &&
      (!source.taskQueue || source.taskQueue === run.taskQueue),
  );
  const exact = matches.filter(source => source.taskQueue);
  return exact.length > 0 ? exact : matches;
}
