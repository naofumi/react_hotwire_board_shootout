import type { TestInfo } from "@playwright/test";
import { appPrefix } from "../../helpers/app";

export function canvasPath(testInfo: TestInfo, documentId: string): string {
  return `${appPrefix(testInfo)}/canvas/${documentId}`;
}
