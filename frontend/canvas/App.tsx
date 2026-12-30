import { BrowserRouter, Route, Routes, useParams } from "react-router";
import { CanvasPage } from "./CanvasPage";

export function App() {
  return (
    <BrowserRouter basename="/react">
      <Routes>
        <Route path="canvas/:documentId" element={<CanvasRoute />} />
      </Routes>
    </BrowserRouter>
  );
}

function CanvasRoute() {
  const { documentId } = useParams();
  if (!documentId) return null;
  return <CanvasPage documentId={documentId} />;
}
