import { test, type TestInfo } from "@playwright/test";

export const PROPERTIES_PANEL_NOT_BUILT = "Properties panel is not built";

/** Projects whose compared properties panel is built enough for panel scenarios. */
export const PROPERTIES_PANEL_BUILT: readonly string[] = [];

/** Mark the scenario expected to fail on projects that have not built the panel yet. */
export function failUnless(
  testInfo: TestInfo,
  builtProjects: readonly string[],
  reason = PROPERTIES_PANEL_NOT_BUILT,
): void {
  test.fail(!builtProjects.includes(testInfo.project.name), reason);
}

export function requirePanel(testInfo: TestInfo): void {
  failUnless(testInfo, PROPERTIES_PANEL_BUILT);
}
