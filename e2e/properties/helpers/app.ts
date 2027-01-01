import type { TestInfo } from "@playwright/test";
import { appPrefix } from "../../helpers/app";

export function propertiesPath(testInfo: TestInfo, documentId: string): string {
  return `${appPrefix(testInfo)}/properties/${documentId}`;
}
