import { memo } from "react";
import type { Tool } from "./documentOps";

export const Toolbar = memo(function Toolbar({
  tool,
  onToolChange,
  onBringForward,
  onSendBackward,
  onDuplicate,
  onDelete,
}: {
  readonly tool: Tool;
  readonly onToolChange: (tool: Tool) => void;
  readonly onBringForward: () => void;
  readonly onSendBackward: () => void;
  readonly onDuplicate: () => void;
  readonly onDelete: () => void;
}) {
  return (
    <div className="canvas-toolbar">
      <div className="toolbar-group">
        <button
          type="button"
          data-testid="tool-select"
          className={tool === "select" ? "is-active" : undefined}
          aria-pressed={tool === "select"}
          onClick={() => onToolChange("select")}
        >
          Select
        </button>
        <button
          type="button"
          data-testid="tool-rectangle"
          className={tool === "rectangle" ? "is-active" : undefined}
          aria-pressed={tool === "rectangle"}
          onClick={() => onToolChange("rectangle")}
        >
          Rectangle
        </button>
        <button
          type="button"
          data-testid="tool-ellipse"
          className={tool === "ellipse" ? "is-active" : undefined}
          aria-pressed={tool === "ellipse"}
          onClick={() => onToolChange("ellipse")}
        >
          Ellipse
        </button>
        <button
          type="button"
          data-testid="tool-text"
          className={tool === "text" ? "is-active" : undefined}
          aria-pressed={tool === "text"}
          onClick={() => onToolChange("text")}
        >
          Text
        </button>
      </div>
      <div className="toolbar-group">
        <button type="button" data-testid="btn-bring-forward" onClick={onBringForward}>
          Bring forward
        </button>
        <button type="button" data-testid="btn-send-backward" onClick={onSendBackward}>
          Send backward
        </button>
        <button type="button" data-testid="btn-duplicate" onClick={onDuplicate}>
          Duplicate
        </button>
        <button type="button" data-testid="btn-delete" onClick={onDelete}>
          Delete
        </button>
      </div>
    </div>
  );
});
