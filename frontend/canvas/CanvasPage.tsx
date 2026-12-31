import { useCallback, useEffect, useRef, useState } from "react";
import { fetchDocument } from "./api";
import { CanvasViewport } from "./CanvasViewport";
import {
  bringForward,
  createTextShape,
  deleteShapes,
  duplicateShapes,
  sendBackward,
  type Tool,
} from "./documentOps";
import { nudgeShapes } from "./geometry";
import { LayersPanel } from "./LayersPanel";
import { PropertiesPanel } from "./PropertiesPanel";
import { clearSelectionIds, selectOnly, toggleSelection } from "./selection";
import { Toolbar } from "./Toolbar";
import type { CanvasDocument, Point, Shape } from "./types";

type LoadState =
  | { readonly status: "loading" }
  | { readonly status: "loaded"; readonly document: CanvasDocument }
  | { readonly status: "failed"; readonly message: string };

export function CanvasPage({ documentId }: { readonly documentId: string }) {
  const [load, setLoad] = useState<LoadState>({ status: "loading" });
  const [shapes, setShapes] = useState<readonly Shape[]>([]);
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(clearSelectionIds);
  const [tool, setTool] = useState<Tool>("select");
  const [focusTextToken, setFocusTextToken] = useState(0);
  const viewportRef = useRef<HTMLDivElement>(null);
  const shapesRef = useRef(shapes);
  const selectedIdsRef = useRef(selectedIds);
  shapesRef.current = shapes;
  selectedIdsRef.current = selectedIds;

  useEffect(() => {
    const controller = new AbortController();
    fetchDocument(documentId, controller.signal).then(
      (document) => {
        setLoad({ status: "loaded", document });
        setShapes(document.shapes);
        setSelectedIds(clearSelectionIds());
        setTool("select");
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setLoad({
          status: "failed",
          message: error instanceof Error ? error.message : "Failed to load document",
        });
      },
    );
    return () => controller.abort();
  }, [documentId]);

  /**
   * Single commit point for document-changing actions. Step 12 hooks save and
   * undo onto this path; camera and in-progress gestures stay out.
   */
  const commitDocument = useCallback(
    (nextShapes: readonly Shape[], nextSelection?: ReadonlySet<string>) => {
      setShapes(nextShapes);
      if (nextSelection) setSelectedIds(nextSelection);
    },
    [],
  );

  const focusCanvas = useCallback(() => {
    viewportRef.current?.focus();
  }, []);

  const onLayerSelect = useCallback(
    (shapeId: string, shift: boolean) => {
      setSelectedIds((current) => (shift ? toggleSelection(current, shapeId) : selectOnly(shapeId)));
      focusCanvas();
    },
    [focusCanvas],
  );

  const onNudge = useCallback(
    (key: string, shift: boolean) => {
      const ids = selectedIdsRef.current;
      if (ids.size === 0) return;
      // Commit point: nudge keypress
      commitDocument(nudgeShapes(shapesRef.current, ids, key, shift));
    },
    [commitDocument],
  );

  const onDuplicate = useCallback(() => {
    const ids = selectedIdsRef.current;
    if (ids.size === 0) return;
    // Commit point: duplicate
    const result = duplicateShapes(shapesRef.current, ids);
    commitDocument(result.shapes, result.selectedIds);
  }, [commitDocument]);

  const onDelete = useCallback(() => {
    const ids = selectedIdsRef.current;
    if (ids.size === 0) return;
    // Commit point: delete
    commitDocument(deleteShapes(shapesRef.current, ids), clearSelectionIds());
  }, [commitDocument]);

  const onBringForward = useCallback(() => {
    const ids = selectedIdsRef.current;
    if (ids.size === 0) return;
    // Commit point: z-order bring forward
    commitDocument(bringForward(shapesRef.current, ids));
  }, [commitDocument]);

  const onSendBackward = useCallback(() => {
    const ids = selectedIdsRef.current;
    if (ids.size === 0) return;
    // Commit point: z-order send backward
    commitDocument(sendBackward(shapesRef.current, ids));
  }, [commitDocument]);

  const onCreateText = useCallback(
    (point: Point) => {
      // Commit point: text creation
      const created = createTextShape(shapesRef.current, point);
      commitDocument(created.shapes, selectOnly(created.shape.id));
      setTool("select");
      setFocusTextToken((token) => token + 1);
    },
    [commitDocument],
  );

  const onShapesCommit = useCallback(
    (next: readonly Shape[]) => {
      // Commit point: move/resize/create-drag end
      commitDocument(next);
    },
    [commitDocument],
  );

  const onPropertyCommit = useCallback(
    (next: readonly Shape[]) => {
      // Commit point: committed property edit (including text commit)
      commitDocument(next);
    },
    [commitDocument],
  );

  if (load.status === "loading") return null;
  if (load.status === "failed") {
    return (
      <p className="canvas-load-error" role="alert">
        {load.message}
      </p>
    );
  }

  return (
    <div className="canvas-root" data-testid="canvas-root">
      <Toolbar
        tool={tool}
        onToolChange={setTool}
        onBringForward={onBringForward}
        onSendBackward={onSendBackward}
        onDuplicate={onDuplicate}
        onDelete={onDelete}
        onRequestCanvasFocus={focusCanvas}
      />
      <div className="canvas-body">
        <CanvasViewport
          shapes={shapes}
          selectedIds={selectedIds}
          tool={tool}
          onShapesCommit={onShapesCommit}
          onSelectedIdsChange={setSelectedIds}
          onToolChange={setTool}
          onNudge={onNudge}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
          onBringForward={onBringForward}
          onSendBackward={onSendBackward}
          onCreateText={onCreateText}
          viewportRef={viewportRef}
        />
        <aside className="canvas-sidebar">
          <LayersPanel shapes={shapes} selectedIds={selectedIds} onSelect={onLayerSelect} />
          <PropertiesPanel
            shapes={shapes}
            selectedIds={selectedIds}
            focusTextToken={focusTextToken}
            onCommit={onPropertyCommit}
            onRequestCanvasFocus={focusCanvas}
          />
        </aside>
      </div>
    </div>
  );
}
