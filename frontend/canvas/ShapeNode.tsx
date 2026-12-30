import type { Shape } from "./types";

const SHAPE_FILL = "#93c5fd";
const SHAPE_STROKE = "#1d4ed8";
const TEXT_FILL = "#111827";

type Props = {
  readonly shape: Shape;
};

export function ShapeNode({ shape }: Props) {
  const common = {
    "data-testid": "shape",
    "data-shape-id": shape.id,
    "data-shape-type": shape.type,
    "data-selected": "false",
  } as const;

  if (shape.type === "rectangle") {
    const width = shape.width ?? 0;
    const height = shape.height ?? 0;
    return (
      <rect
        {...common}
        x={shape.x}
        y={shape.y}
        width={width}
        height={height}
        fill={SHAPE_FILL}
        stroke={SHAPE_STROKE}
        strokeWidth={1}
        vectorEffect="non-scaling-stroke"
      />
    );
  }

  if (shape.type === "ellipse") {
    const width = shape.width ?? 0;
    const height = shape.height ?? 0;
    return (
      <ellipse
        {...common}
        cx={shape.x + width / 2}
        cy={shape.y + height / 2}
        rx={width / 2}
        ry={height / 2}
        fill={SHAPE_FILL}
        stroke={SHAPE_STROKE}
        strokeWidth={1}
        vectorEffect="non-scaling-stroke"
      />
    );
  }

  return (
    <text
      {...common}
      x={shape.x}
      y={shape.y}
      fill={TEXT_FILL}
      fontSize={16}
      fontFamily="system-ui, sans-serif"
      dominantBaseline="hanging"
    >
      {shape.text ?? ""}
    </text>
  );
}
