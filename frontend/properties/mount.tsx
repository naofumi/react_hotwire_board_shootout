import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../../app/assets/stylesheets/properties.css";
import { bootPropertiesPage, readEmbeddedDocument } from "shared/properties/boot";
import { PropertiesPanel } from "./PropertiesPanel";
import "./panel.css";

const root = document.querySelector("[data-testid='properties-root']");
if (!(root instanceof HTMLElement)) {
  throw new Error("Missing properties-root");
}

bootPropertiesPage(root, readEmbeddedDocument());

const panelHost = root.querySelector("[data-testid='properties-panel']");
if (!(panelHost instanceof HTMLElement)) {
  throw new Error("Missing properties-panel");
}

panelHost.removeAttribute("data-panel-empty");
createRoot(panelHost).render(
  <StrictMode>
    <PropertiesPanel />
  </StrictMode>,
);
