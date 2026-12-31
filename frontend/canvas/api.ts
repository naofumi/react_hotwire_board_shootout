import type { ShapeUpsert } from "./saveState";
import type { CanvasDocument, Shape } from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredString(value: unknown, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Expected ${label} to be a non-empty string`);
  }
  return value;
}

function requiredNumber(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`Expected ${label} to be a number`);
  }
  return value;
}

export function parseShape(value: unknown, label: string): Shape {
  if (!isRecord(value)) throw new Error(`Expected ${label} to be an object`);
  const base = {
    id: requiredString(value.id, `${label}.id`),
    x: requiredNumber(value.x, `${label}.x`),
    y: requiredNumber(value.y, `${label}.y`),
    zIndex: requiredNumber(value.z_index, `${label}.z_index`),
  };
  switch (value.type) {
    case "rectangle":
    case "ellipse":
      return {
        ...base,
        type: value.type,
        width: requiredNumber(value.width, `${label}.width`),
        height: requiredNumber(value.height, `${label}.height`),
      };
    case "text":
      return { ...base, type: "text", text: requiredString(value.text, `${label}.text`) };
    default:
      throw new Error(`Expected ${label}.type to be a shape type`);
  }
}

export function parseDocument(payload: unknown): CanvasDocument {
  if (!isRecord(payload) || !isRecord(payload.document)) {
    throw new Error("Expected a document payload");
  }
  const document = payload.document;
  if (!Array.isArray(document.shapes)) {
    throw new Error("Expected document.shapes to be an array");
  }
  return {
    id: requiredString(document.id, "document.id"),
    title: requiredString(document.title, "document.title"),
    saveSeq: requiredNumber(document.save_seq, "document.save_seq"),
    saveEpoch: requiredNumber(document.save_epoch, "document.save_epoch"),
    shapes: document.shapes
      .map((shape, index) => parseShape(shape, `document.shapes[${index}]`))
      .sort((a, b) => a.zIndex - b.zIndex),
  };
}

export async function fetchDocument(
  documentId: string,
  signal: AbortSignal,
): Promise<CanvasDocument> {
  const response = await fetch(`/api/canvas/documents/${encodeURIComponent(documentId)}`, {
    headers: { Accept: "application/json" },
    signal,
  });
  if (!response.ok) {
    throw new Error(`Document request failed (${response.status})`);
  }
  return parseDocument(await response.json());
}

export type SaveSuccess = {
  readonly ok: true;
  readonly document: CanvasDocument;
};

export type SaveFailure = {
  readonly ok: false;
  readonly kind:
    | "predecessor_pending"
    | "stale_epoch"
    | "seq_stale"
    | "forced_save_failure"
    | "invalid"
    | "http";
  readonly saveSeq?: number;
  readonly saveEpoch?: number;
  readonly message?: string;
};

export type SaveResult = SaveSuccess | SaveFailure;

export type SavePayload = {
  readonly seq: number;
  readonly epoch: number;
  readonly upserts: readonly ShapeUpsert[];
  readonly deletes: readonly number[];
};

// Playwright's withForceSaveError unroutes when the triggering action
// resolves. A fetch started in pointerup often isn't paused by page.route
// until after mouse.up returns. A sync GET probe keeps that handler alive
// long enough for CDP to see the POST (GET is ignored by the force route).
function flushSaveRequestToPlaywright(): void {
  try {
    const probe = new XMLHttpRequest();
    probe.open("GET", "/up", false);
    probe.send();
  } catch {
    // Probe is best-effort; vitest and offline contexts may lack /up.
  }
}

export async function postShapes(
  documentId: string,
  payload: SavePayload,
  signal: AbortSignal,
): Promise<SaveResult> {
  const responsePromise = fetch(
    `/api/canvas/documents/${encodeURIComponent(documentId)}/shapes`,
    {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        seq: payload.seq,
        epoch: payload.epoch,
        upserts: payload.upserts,
        deletes: payload.deletes,
      }),
      signal,
    },
  );
  flushSaveRequestToPlaywright();
  const response = await responsePromise;

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (response.ok) {
    return { ok: true, document: parseDocument(body) };
  }

  if (isRecord(body) && typeof body.error === "string") {
    const saveSeq = typeof body.save_seq === "number" ? body.save_seq : undefined;
    const saveEpoch = typeof body.save_epoch === "number" ? body.save_epoch : undefined;
    switch (body.error) {
      case "predecessor_pending":
      case "stale_epoch":
      case "seq_stale":
      case "forced_save_failure":
        return { ok: false, kind: body.error, saveSeq, saveEpoch };
      default:
        return {
          ok: false,
          kind: response.status === 422 ? "invalid" : "http",
          saveSeq,
          saveEpoch,
          message: body.error,
        };
    }
  }

  return { ok: false, kind: "http", message: `Save failed (${response.status})` };
}
