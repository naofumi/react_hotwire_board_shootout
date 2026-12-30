import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { CanvasPage } from "./CanvasPage";
import "./canvas.css";

const root = document.getElementById("root");
const documentId = root?.dataset.documentId;
if (!root || !documentId) throw new Error("Missing #root with data-document-id");

createRoot(root).render(
  <StrictMode>
    <CanvasPage documentId={documentId} />
  </StrictMode>,
);
