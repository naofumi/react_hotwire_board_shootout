import { expect, type Page, type Request, type Route } from "@playwright/test";
import { serverOrigin } from "../../helpers/app";

// Test-only routes for the shared canvas-backend PR.
export const RESET_CANVAS_PATH = "/test/canvas/reset";

export type PersistedShape = {
  id: string;
  type: string;
  x: number;
  y: number;
  width?: number | null;
  height?: number | null;
  text?: string | null;
  z_index: number;
};

export type PersistedDocument = {
  id: string;
  title: string;
  save_seq: number;
  save_epoch: number;
  shapes: PersistedShape[];
};

export async function fetchCanvasDocument(
  page: Page,
  documentId: string,
): Promise<PersistedDocument> {
  const response = await page.request.get(
    `${serverOrigin()}/api/canvas/documents/${documentId}`,
    { headers: { Accept: "application/json" } },
  );
  if (!response.ok()) {
    throw new Error(
      `GET /api/canvas/documents/${documentId} failed: ${response.status()} ${await response.text()}`,
    );
  }
  const body = (await response.json()) as { document: PersistedDocument };
  return body.document;
}

function shapeById(
  document: PersistedDocument,
  shapeId: string,
): PersistedShape | undefined {
  return document.shapes.find((entry) => String(entry.id) === String(shapeId));
}

export async function waitForPersistedShape(
  page: Page,
  documentId: string,
  shapeId: string,
  expected: { x?: number; y?: number; width?: number; height?: number; text?: string },
): Promise<void> {
  await expect
    .poll(async () => {
      const document = await fetchCanvasDocument(page, documentId);
      const shape = shapeById(document, shapeId);
      if (!shape) return null;
      return {
        x: shape.x,
        y: shape.y,
        width: shape.width ?? undefined,
        height: shape.height ?? undefined,
        text: shape.text ?? undefined,
      };
    })
    .toMatchObject(expected);
}

export async function waitForPersistedShapeCount(
  page: Page,
  documentId: string,
  count: number,
): Promise<void> {
  await expect
    .poll(async () => {
      const document = await fetchCanvasDocument(page, documentId);
      return document.shapes.length;
    })
    .toBe(count);
}

export async function waitForPersistedSaveSeq(
  page: Page,
  documentId: string,
  saveSeq: number,
): Promise<void> {
  await expect
    .poll(async () => {
      const document = await fetchCanvasDocument(page, documentId);
      return document.save_seq;
    })
    .toBe(saveSeq);
}

function isMutating(request: Request): boolean {
  const method = request.method().toUpperCase();
  return method !== "GET" && method !== "HEAD" && method !== "OPTIONS";
}

const FORCE_SAVE_ERROR_TIMEOUT_MS = 5_000;

export type ForceSaveErrorHandle = {
  whenForced: Promise<void>;
  disarm: () => Promise<void>;
};

// Inject X-Force-Error: save on the next mutating request.
export async function forceNextSaveError(page: Page): Promise<ForceSaveErrorHandle> {
  let pending = true;
  let resolveForced!: () => void;
  const whenForced = new Promise<void>((resolve) => {
    resolveForced = resolve;
  });

  const handler = async (route: Route) => {
    const request = route.request();
    if (pending && isMutating(request)) {
      pending = false;
      const headers = {
        ...request.headers(),
        "x-force-error": "save",
      };
      await route.continue({ headers });
      resolveForced();
      return;
    }
    await route.continue();
  };

  await page.route("**/*", handler);

  return {
    whenForced,
    disarm: async () => {
      await page.unroute("**/*", handler);
    },
  };
}

export async function withForceSaveError(
  page: Page,
  action: () => Promise<void>,
): Promise<void> {
  const { disarm, whenForced } = await forceNextSaveError(page);
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await action();
    await Promise.race([
      whenForced,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(
            new Error(
              `withForceSaveError: no mutating request received within ${FORCE_SAVE_ERROR_TIMEOUT_MS}ms`,
            ),
          );
        }, FORCE_SAVE_ERROR_TIMEOUT_MS);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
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
