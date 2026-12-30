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
