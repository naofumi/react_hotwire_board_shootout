import type { CanvasDocument, Shape, ShapeType } from "./types";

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

function optionalNumber(value: unknown, label: string): number | undefined {
  if (value === undefined || value === null) return undefined;
  return requiredNumber(value, label);
}

function optionalString(value: unknown, label: string): string | undefined {
  if (value === undefined || value === null) return undefined;
  return requiredString(value, label);
}

function parseShapeType(value: unknown, label: string): ShapeType {
  const type = requiredString(value, label);
  if (type !== "rectangle" && type !== "ellipse" && type !== "text") {
    throw new Error(`Expected ${label} to be a shape type`);
  }
  return type;
}

export function parseShape(value: unknown, label: string): Shape {
  if (!isRecord(value)) throw new Error(`Expected ${label} to be an object`);
  return {
    id: requiredString(value.id, `${label}.id`),
    type: parseShapeType(value.type, `${label}.type`),
    x: requiredNumber(value.x, `${label}.x`),
    y: requiredNumber(value.y, `${label}.y`),
    zIndex: requiredNumber(value.z_index, `${label}.z_index`),
    width: optionalNumber(value.width, `${label}.width`),
    height: optionalNumber(value.height, `${label}.height`),
    text: optionalString(value.text, `${label}.text`),
  };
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
    shapes: document.shapes.map((shape, index) => parseShape(shape, `document.shapes[${index}]`)),
  };
}

export async function fetchDocument(
  documentId: string,
  signal: AbortSignal,
): Promise<CanvasDocument> {
  const response = await fetch(`/api/canvas/documents/${documentId}`, {
    headers: { Accept: "application/json" },
    signal,
  });
  if (!response.ok) {
    throw new Error(`Document request failed (${response.status})`);
  }
  return parseDocument(await response.json());
}
