type ShapeBase = {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly zIndex: number;
};

export type BoxShape = ShapeBase & {
  readonly type: "rectangle" | "ellipse";
  readonly width: number;
  readonly height: number;
};

export type TextShape = ShapeBase & {
  readonly type: "text";
  readonly text: string;
};

export type Shape = BoxShape | TextShape;

export type CanvasDocument = {
  readonly id: string;
  readonly title: string;
  readonly saveSeq: number;
  readonly saveEpoch: number;
  readonly shapes: readonly Shape[];
};

export type Point = {
  readonly x: number;
  readonly y: number;
};

export type Camera = Point & {
  readonly zoom: number;
};
