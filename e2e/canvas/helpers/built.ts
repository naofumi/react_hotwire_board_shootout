import { test, type TestInfo } from "@playwright/test";

/**
 * Scenario ids that already pass for each Playwright project.
 * React and Hotwire slices update only their own set.
 */
export const CANVAS_BUILT: Record<"react" | "hotwire", ReadonlySet<string>> = {
  react: new Set(),
  hotwire: new Set(),
};

export function expectFailUntilBuilt(
  testInfo: TestInfo,
  scenario: string,
  reason: string,
): void {
  const project = testInfo.project.name;
  const built =
    project === "react" || project === "hotwire" ? CANVAS_BUILT[project] : new Set<string>();
  test.fail(!built.has(scenario), reason);
}
