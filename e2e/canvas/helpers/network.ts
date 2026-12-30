import type { Page, Request, Route } from "@playwright/test";
import { serverOrigin } from "../../helpers/app";

// Test-only routes for the shared canvas-backend PR.
export const RESET_CANVAS_PATH = "/test/canvas/reset";

function isMutating(request: Request): boolean {
  const method = request.method().toUpperCase();
  return method !== "GET" && method !== "HEAD" && method !== "OPTIONS";
}

// Inject X-Force-Error: save on the next mutating request.
export async function forceNextSaveError(page: Page): Promise<() => Promise<void>> {
  let pending = true;

  const handler = async (route: Route) => {
    const request = route.request();
    if (pending && isMutating(request)) {
      pending = false;
      const headers = {
        ...request.headers(),
        "x-force-error": "save",
      };
      await route.continue({ headers });
      return;
    }
    await route.continue();
  };

  await page.route("**/*", handler);

  return async () => {
    await page.unroute("**/*", handler);
  };
}

export async function withForceSaveError(
  page: Page,
  action: () => Promise<void>,
): Promise<void> {
  const disarm = await forceNextSaveError(page);
  try {
    await action();
  } finally {
    await disarm();
  }
}

// Hold mutating requests, then release in order. failAt is 0-based.
export async function holdMutations(
  page: Page,
  options: { failAt?: number } = {},
): Promise<{
  held: () => number;
  releaseOne: () => Promise<void>;
  releaseAll: () => Promise<void>;
  dispose: () => Promise<void>;
}> {
  const queue: { route: Route }[] = [];
  let releaseCount = 0;

  const handler = async (route: Route) => {
    if (!isMutating(route.request())) {
      await route.continue();
      return;
    }
    queue.push({ route });
  };

  await page.route("**/*", handler);

  const releaseOne = async () => {
    const next = queue.shift();
    if (!next) throw new Error("No held mutation to release");
    const headers =
      options.failAt === releaseCount
        ? {
            ...next.route.request().headers(),
            "x-force-error": "save",
          }
        : undefined;
    releaseCount += 1;
    await next.route.continue(headers ? { headers } : undefined);
  };

  return {
    held: () => queue.length,
    releaseOne,
    releaseAll: async () => {
      while (queue.length > 0) await releaseOne();
    },
    dispose: async () => {
      await page.unroute("**/*", handler);
      while (queue.length > 0) {
        const held = queue.shift();
        if (held) await held.route.continue().catch(() => undefined);
      }
    },
  };
}

// Shared-backend PR implements POST /test/canvas/reset.
export async function resetCanvas(page: Page): Promise<void> {
  const response = await page.request.post(`${serverOrigin()}${RESET_CANVAS_PATH}`, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok()) {
    throw new Error(
      `POST ${RESET_CANVAS_PATH} failed: ${response.status()} ${await response.text()}`,
    );
  }
}
