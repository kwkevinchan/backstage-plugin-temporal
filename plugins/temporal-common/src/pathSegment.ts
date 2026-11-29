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
 * Encodes one URL path segment for the path builders in this package.
 *
 * `encodeURIComponent` leaves `.` and `..` unchanged. A relative path that
 * contains either is normalized by the WHATWG URL parser, which drops that
 * segment or the one before it, so `fetch` hits a different route. Only a
 * segment that is exactly empty, `.`, or `..` is rejected. An id that
 * contains a dot, such as `order.v2`, is encoded as usual.
 */
export function encodePathSegment(value: string, name: string): string {
  if (value === '' || value === '.' || value === '..') {
    throw new Error(
      `Invalid ${name}: path segment must not be empty, "." or ".."`,
    );
  }
  return encodeURIComponent(value);
}
