import { test, type TestInfo } from "@playwright/test";

export type PanelSlice = "core" | "live" | "sections";

/**
 * Per-project panel slices that are built enough for their scenarios to pass.
 * Panel PRs add only their own project's slice (`core` | `live` | `sections`).
 */
export const PROPERTIES_PANEL_SLICES: Record<string, readonly PanelSlice[]> = {
<<<<<<< HEAD
  react: [],
  hotwire: ["core"],
=======
  react: ["core"],
  hotwire: [],
>>>>>>> origin/cursor/properties-playwright-suite-e4f5
};

/** Mark the scenario expected to fail until every listed slice is built for this project. */
export function requireSlices(
  testInfo: TestInfo,
  slices: readonly PanelSlice[],
): void {
  const built = PROPERTIES_PANEL_SLICES[testInfo.project.name] ?? [];
  const missing = slices.filter((slice) => !built.includes(slice));
  test.fail(
    missing.length > 0,
    `Properties panel slices not built: ${missing.join(", ") || "unknown"}`,
  );
}
