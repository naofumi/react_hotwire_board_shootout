import type { TestInfo } from "@playwright/test";

export type AppPrefix = "/react" | "/hotwire";

export function appPrefix(testInfo: TestInfo): AppPrefix {
  if (testInfo.project.name === "hotwire") return "/hotwire";
  if (testInfo.project.name === "react") return "/react";
  throw new Error(`Unknown project ${testInfo.project.name}; expected react or hotwire`);
}

export function boardPath(testInfo: TestInfo): string {
  return appPrefix(testInfo);
}

export function cardPath(testInfo: TestInfo, cardId: string): string {
  return `${appPrefix(testInfo)}/cards/${cardId}`;
}

export function serverOrigin(): string {
  return process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000";
}
