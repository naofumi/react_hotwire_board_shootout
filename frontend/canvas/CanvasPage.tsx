import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { fetchDocument, postShapes } from "./api";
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
import {
  commitChange,
  dismissErrorAndSelection,
  failSave,
  initialSaveState,
  redoChange,
  saveSucceeded,
  setSelection,
  undoChange,
  visibleShapes,
  type PendingSave,
  type SaveState,
} from "./saveState";
import { Toolbar } from "./Toolbar";
import type { Point, Shape } from "./types";

type LoadState =
  | { readonly status: "loading" }
  | { readonly status: "loaded" }
  | { readonly status: "failed"; readonly message: string };

export function CanvasPage({ documentId }: { readonly documentId: string }) {
  const [load, setLoad] = useState<LoadState>({ status: "loading" });
  const [save, setSave] = useState<SaveState | null>(null);
  const [tool, setTool] = useState<Tool>("select");
  const [focusTextToken, setFocusTextToken] = useState(0);
  const viewportRef = useRef<HTMLDivElement>(null);
  const saveRef = useRef<SaveState | null>(null);
  const controllers = useRef(new Map<number, AbortController>());
  const sendRef = useRef<(pending: PendingSave) => void>(() => {});

  saveRef.current = save;

  const applySave = useCallback((next: SaveState, enqueued: PendingSave | null) => {
    saveRef.current = next;
    flushSync(() => {
      setSave(next);
    });
    if (enqueued) sendRef.current(enqueued);
  }, []);

  const sendSave = useCallback(
    (pending: PendingSave) => {
      if (controllers.current.has(pending.id)) return;
      const controller = new AbortController();
      controllers.current.set(pending.id, controller);
      const payload = {
        seq: pending.seq,
        epoch: pending.epoch,
        upserts: pending.upserts,
        deletes: pending.deletes,
      };

      // Kick fetch before the pointer-up stack unwinds so Playwright's route
      // can attach X-Force-Error before withForceSaveError unroutes.
      const firstRequest = postShapes(documentId, payload, controller.signal);

      void (async () => {
        try {
          let result = await firstRequest;
          while (!controller.signal.aborted) {
            if (result.ok) {
              controllers.current.delete(pending.id);
              const current = saveRef.current;
              if (!current) return;
              applySave(saveSucceeded(current, pending.id, result.document), null);
              return;
            }
            if (result.kind === "predecessor_pending") {
              result = await postShapes(documentId, payload, controller.signal);
              continue;
            }
            controllers.current.delete(pending.id);
            if (result.kind === "stale_epoch" || result.kind === "seq_stale") return;
            for (const [pendingId, pendingController] of [...controllers.current]) {
              if (pendingId > pending.id) {
                controllers.current.delete(pendingId);
                pendingController.abort();
              }
            }
            const current = saveRef.current;
            if (!current) return;
            applySave(
              failSave(current, pending.id, {
                saveEpoch:
                  result.kind === "forced_save_failure" ? result.saveEpoch : undefined,
              }),
              null,
            );
            return;
          }
        } catch (error: unknown) {
          controllers.current.delete(pending.id);
          if (error instanceof DOMException && error.name === "AbortError") return;
          for (const [pendingId, pendingController] of [...controllers.current]) {
            if (pendingId > pending.id) {
              controllers.current.delete(pendingId);
              pendingController.abort();
            }
          }
          const current = saveRef.current;
          if (!current) return;
          applySave(failSave(current, pending.id), null);
        }
      })();
    },
    [applySave, documentId],
  );
  sendRef.current = sendSave;

  useEffect(() => {
    const controller = new AbortController();
    for (const pending of controllers.current.values()) pending.abort();
    controllers.current.clear();
    setLoad({ status: "loading" });
    setSave(null);
    saveRef.current = null;

    fetchDocument(documentId, controller.signal).then(
      (document) => {
        const next = initialSaveState(document);
        saveRef.current = next;
        setSave(next);
        setLoad({ status: "loaded" });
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

  const commitDocument = useCallback(
    (nextShapes: readonly Shape[], nextSelection?: ReadonlySet<string>) => {
      const current = saveRef.current;
      if (!current) return;
      const selection = nextSelection ?? current.selectedIds;
      const applied = commitChange(current, nextShapes, selection);
      applySave(applied.state, applied.enqueued);
    },
    [applySave],
  );

  const focusCanvas = useCallback(() => {
    viewportRef.current?.focus();
  }, []);

  const onSelectedIdsChange = useCallback((selectedIds: ReadonlySet<string>) => {
    const current = saveRef.current;
    if (!current) return;
    const next = setSelection(current, selectedIds);
    saveRef.current = next;
    setSave(next);
  }, []);

  const onLayerSelect = useCallback(
    (shapeId: string, shift: boolean) => {
      const current = saveRef.current;
      if (!current) return;
      const selectedIds = shift
        ? toggleSelection(current.selectedIds, shapeId)
        : selectOnly(shapeId);
      onSelectedIdsChange(selectedIds);
      focusCanvas();
    },
    [focusCanvas, onSelectedIdsChange],
  );

  const onNudge = useCallback(
    (key: string, shift: boolean) => {
      const current = saveRef.current;
      if (!current || current.selectedIds.size === 0) return;
      commitDocument(nudgeShapes(visibleShapes(current), current.selectedIds, key, shift));
    },
    [commitDocument],
  );

  const onDuplicate = useCallback(() => {
    const current = saveRef.current;
    if (!current || current.selectedIds.size === 0) return;
    const result = duplicateShapes(visibleShapes(current), current.selectedIds);
    commitDocument(result.shapes, result.selectedIds);
  }, [commitDocument]);

  const onDelete = useCallback(() => {
    const current = saveRef.current;
    if (!current || current.selectedIds.size === 0) return;
    commitDocument(deleteShapes(visibleShapes(current), current.selectedIds), clearSelectionIds());
  }, [commitDocument]);

  const onBringForward = useCallback(() => {
    const current = saveRef.current;
    if (!current || current.selectedIds.size === 0) return;
    commitDocument(bringForward(visibleShapes(current), current.selectedIds));
  }, [commitDocument]);

  const onSendBackward = useCallback(() => {
    const current = saveRef.current;
    if (!current || current.selectedIds.size === 0) return;
    commitDocument(sendBackward(visibleShapes(current), current.selectedIds));
  }, [commitDocument]);

  const onCreateText = useCallback(
    (point: Point) => {
      const current = saveRef.current;
      if (!current) return;
      const created = createTextShape(visibleShapes(current), point);
      commitDocument(created.shapes, selectOnly(created.shape.id));
      setTool("select");
      setFocusTextToken((token) => token + 1);
    },
    [commitDocument],
  );

  const onShapesCommit = useCallback(
    (next: readonly Shape[], nextSelection?: ReadonlySet<string>) => {
      commitDocument(next, nextSelection);
    },
    [commitDocument],
  );

  const onPropertyCommit = useCallback(
    (next: readonly Shape[]) => {
      commitDocument(next);
    },
    [commitDocument],
  );

  const onUndo = useCallback(() => {
    const current = saveRef.current;
    if (!current) return;
    const applied = undoChange(current);
    applySave(applied.state, applied.enqueued);
  }, [applySave]);

  const onRedo = useCallback(() => {
    const current = saveRef.current;
    if (!current) return;
    const applied = redoChange(current);
    applySave(applied.state, applied.enqueued);
  }, [applySave]);

  const onEscape = useCallback(() => {
    const current = saveRef.current;
    if (!current) return;
    if (current.error) {
      const next = dismissErrorAndSelection(current);
      saveRef.current = next;
      setSave(next);
      return;
    }
    onSelectedIdsChange(clearSelectionIds());
  }, [onSelectedIdsChange]);

  if (load.status === "loading" || !save) return null;
  if (load.status === "failed") {
    return (
      <p className="canvas-load-error" role="alert">
        {load.message}
      </p>
    );
  }

  const shapes = visibleShapes(save);

  return (
    <div className="canvas-root" data-testid="canvas-root">
      {save.error ? (
        <p className="error-banner" role="alert" data-testid="error-banner">
          Save failed
        </p>
      ) : null}
      <Toolbar
        tool={tool}
        onToolChange={setTool}
        onBringForward={onBringForward}
        onSendBackward={onSendBackward}
        onDuplicate={onDuplicate}
        onDelete={onDelete}
        onUndo={onUndo}
        onRedo={onRedo}
        onRequestCanvasFocus={focusCanvas}
      />
      <div className="canvas-body">
        <CanvasViewport
          shapes={shapes}
          selectedIds={save.selectedIds}
          tool={tool}
          onShapesCommit={onShapesCommit}
          onSelectedIdsChange={onSelectedIdsChange}
          onToolChange={setTool}
          onNudge={onNudge}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
          onBringForward={onBringForward}
          onSendBackward={onSendBackward}
          onCreateText={onCreateText}
          onUndo={onUndo}
          onRedo={onRedo}
          onEscape={onEscape}
          viewportRef={viewportRef}
        />
        <aside className="canvas-sidebar">
          <LayersPanel shapes={shapes} selectedIds={save.selectedIds} onSelect={onLayerSelect} />
          <PropertiesPanel
            shapes={shapes}
            selectedIds={save.selectedIds}
            focusTextToken={focusTextToken}
            onCommit={onPropertyCommit}
            onRequestCanvasFocus={focusCanvas}
          />
        </aside>
      </div>
    </div>
  );
}
