import { memo } from "react";
import type { Tool } from "./documentOps";

export const Toolbar = memo(function Toolbar({
  tool,
  onToolChange,
  onBringForward,
  onSendBackward,
  onDuplicate,
  onDelete,
  onUndo,
  onRedo,
  onRequestCanvasFocus,
}: {
  readonly tool: Tool;
  readonly onToolChange: (tool: Tool) => void;
  readonly onBringForward: () => void;
  readonly onSendBackward: () => void;
  readonly onDuplicate: () => void;
  readonly onDelete: () => void;
  readonly onUndo: () => void;
  readonly onRedo: () => void;
  readonly onRequestCanvasFocus: () => void;
}) {
  const run = (action: () => void) => {
    action();
    onRequestCanvasFocus();
  };

  return (
    <div className="canvas-toolbar">
      <div className="toolbar-group">
        <button
          type="button"
          data-testid="tool-select"
          className={tool === "select" ? "is-active" : undefined}
          aria-pressed={tool === "select"}
          onClick={() => run(() => onToolChange("select"))}
        >
          Select
        </button>
        <button
          type="button"
          data-testid="tool-rectangle"
          className={tool === "rectangle" ? "is-active" : undefined}
          aria-pressed={tool === "rectangle"}
          onClick={() => run(() => onToolChange("rectangle"))}
        >
          Rectangle
        </button>
        <button
          type="button"
          data-testid="tool-ellipse"
          className={tool === "ellipse" ? "is-active" : undefined}
          aria-pressed={tool === "ellipse"}
          onClick={() => run(() => onToolChange("ellipse"))}
        >
          Ellipse
        </button>
        <button
          type="button"
          data-testid="tool-text"
          className={tool === "text" ? "is-active" : undefined}
          aria-pressed={tool === "text"}
          onClick={() => run(() => onToolChange("text"))}
        >
          Text
        </button>
      </div>
      <div className="toolbar-group">
        <button type="button" data-testid="btn-bring-forward" onClick={() => run(onBringForward)}>
          Bring forward
        </button>
        <button type="button" data-testid="btn-send-backward" onClick={() => run(onSendBackward)}>
          Send backward
        </button>
        <button type="button" data-testid="btn-duplicate" onClick={() => run(onDuplicate)}>
          Duplicate
        </button>
        <button type="button" data-testid="btn-delete" onClick={() => run(onDelete)}>
          Delete
        </button>
        <button type="button" data-testid="btn-undo" onClick={() => run(onUndo)}>
          Undo
        </button>
        <button type="button" data-testid="btn-redo" onClick={() => run(onRedo)}>
          Redo
        </button>
      </div>
    </div>
  );
});
