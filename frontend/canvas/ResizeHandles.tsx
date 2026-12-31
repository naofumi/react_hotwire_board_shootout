import type { PointerEvent } from "react";
import type { ResizeHandleId } from "./geometry";
import { RESIZE_HANDLES, handleAnchor } from "./geometry";
import type { Rect } from "./selection";

const HANDLE_SCREEN_SIZE = 8;

export function ResizeHandles({
  bounds,
  zoom,
  onHandlePointerDown,
}: {
  readonly bounds: Rect;
  readonly zoom: number;
  readonly onHandlePointerDown: (
    handle: ResizeHandleId,
    event: PointerEvent<SVGRectElement>,
  ) => void;
}) {
  const size = HANDLE_SCREEN_SIZE / zoom;
  const half = size / 2;

  return (
    <g className="resize-handles" pointerEvents="all">
      {RESIZE_HANDLES.map((handle) => {
        const anchor = handleAnchor(bounds, handle);
        return (
          <rect
            key={handle}
            className="resize-handle"
            data-testid="resize-handle"
            data-handle={handle}
            x={anchor.x - half}
            y={anchor.y - half}
            width={size}
            height={size}
            onPointerDown={(event) => onHandlePointerDown(handle, event)}
          />
        );
      })}
    </g>
  );
}
