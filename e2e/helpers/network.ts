import type { Page, Request, Route } from "@playwright/test";
import { serverOrigin } from "./app";

// Test-only routes for the shared-backend PR.
export const STALE_MOVE_PATH = "/test/board/move";
export const RESET_BOARD_PATH = "/test/board/reset";

export type StaleMoveBody = {
  card_id: string;
  column_id: string;
  index: number;
};

function isMutating(request: Request): boolean {
  const method = request.method().toUpperCase();
  return method !== "GET" && method !== "HEAD" && method !== "OPTIONS";
}

// Inject X-Force-Error: move on the next mutating request.
export async function forceNextMoveError(page: Page): Promise<() => Promise<void>> {
  let pending = true;

  const handler = async (route: Route) => {
    const request = route.request();
    if (pending && isMutating(request)) {
      pending = false;
      const headers = {
        ...request.headers(),
        "x-force-error": "move",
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

export async function withForceMoveError(
  page: Page,
  action: () => Promise<void>,
): Promise<void> {
  const disarm = await forceNextMoveError(page);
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
            "x-force-error": "move",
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

// Shared-backend PR implements POST /test/board/reset.
export async function resetBoard(page: Page): Promise<void> {
  const response = await page.request.post(`${serverOrigin()}${RESET_BOARD_PATH}`, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok()) {
    throw new Error(
      `POST ${RESET_BOARD_PATH} failed: ${response.status()} ${await response.text()}`,
    );
  }
}

// Shared-backend PR implements POST /test/board/move with this body.
export async function moveCardViaBackend(
  page: Page,
  body: StaleMoveBody,
): Promise<void> {
  const response = await page.request.post(`${serverOrigin()}${STALE_MOVE_PATH}`, {
    data: body,
    headers: { Accept: "application/json", "Content-Type": "application/json" },
  });
  if (!response.ok()) {
    throw new Error(
      `POST ${STALE_MOVE_PATH} failed: ${response.status()} ${await response.text()}`,
    );
  }
}
