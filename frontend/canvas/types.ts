export type ShapeType = "rectangle" | "ellipse" | "text";

export type Shape = {
  readonly id: string;
  readonly type: ShapeType;
  readonly x: number;
  readonly y: number;
  readonly zIndex: number;
  readonly width?: number;
  readonly height?: number;
  readonly text?: string;
};

export type CanvasDocument = {
  readonly id: string;
  readonly title: string;
  readonly saveSeq: number;
  readonly saveEpoch: number;
  readonly shapes: readonly Shape[];
};

export type Camera = {
  readonly x: number;
  readonly y: number;
  readonly zoom: number;
};

export const DEFAULT_CAMERA: Camera = { x: 0, y: 0, zoom: 1 };

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 4;
