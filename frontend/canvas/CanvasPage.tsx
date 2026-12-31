import { useEffect, useState } from "react";
import { fetchDocument } from "./api";
import { CanvasViewport } from "./CanvasViewport";
import type { CanvasDocument, Shape } from "./types";

type LoadState =
  | { readonly status: "loading" }
  | { readonly status: "loaded"; readonly document: CanvasDocument }
  | { readonly status: "failed"; readonly message: string };

export function CanvasPage({ documentId }: { readonly documentId: string }) {
  const [load, setLoad] = useState<LoadState>({ status: "loading" });
  const [shapes, setShapes] = useState<readonly Shape[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    fetchDocument(documentId, controller.signal).then(
      (document) => {
        setLoad({ status: "loaded", document });
        setShapes(document.shapes);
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
      <CanvasViewport shapes={shapes} onShapesChange={setShapes} />
    </div>
  );
}
