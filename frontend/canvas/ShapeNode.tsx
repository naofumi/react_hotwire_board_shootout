import { memo } from "react";
import type { Shape } from "./types";

export const ShapeNode = memo(function ShapeNode({ shape }: { readonly shape: Shape }) {
  const attributes = {
    "data-testid": "shape",
    "data-shape-id": shape.id,
    "data-shape-type": shape.type,
    "data-selected": "false",
  };

  switch (shape.type) {
    case "rectangle":
      return (
        <rect {...attributes} x={shape.x} y={shape.y} width={shape.width} height={shape.height} />
      );
    case "ellipse":
      return (
        <ellipse
          {...attributes}
          cx={shape.x + shape.width / 2}
          cy={shape.y + shape.height / 2}
          rx={shape.width / 2}
          ry={shape.height / 2}
        />
      );
    case "text":
      return (
        <text {...attributes} x={shape.x} y={shape.y} dominantBaseline="hanging">
          {shape.text}
        </text>
      );
  }
});

export const ShapeLayer = memo(function ShapeLayer({
  shapes,
}: {
  readonly shapes: readonly Shape[];
}) {
  return shapes.map((shape) => <ShapeNode key={shape.id} shape={shape} />);
});
