import { test, type TestInfo } from "@playwright/test";

export const CANVAS_NOT_BUILT = "Canvas backend and UIs are not built";

/** Mark the scenario expected to fail on projects that have not built this slice yet. */
export function failUnless(
  testInfo: TestInfo,
  builtProjects: readonly string[],
  reason = CANVAS_NOT_BUILT,
): void {
  test.fail(!builtProjects.includes(testInfo.project.name), reason);
}
