import { mountPropertiesCanvas } from "shared/properties/renderer";
import { hydrate } from "shared/properties/store";

/**
 * @param {HTMLElement} root
 * @param {unknown} documentPayload
 */
export function bootPropertiesPage(root, documentPayload) {
  const payload =
    documentPayload && typeof documentPayload === "object"
      ? /** @type {{ shapes?: unknown }} */ (documentPayload)
      : {};
  const shapes = Array.isArray(payload.shapes) ? payload.shapes : [];
  hydrate(/** @type {import("shared/properties/store").Shape[]} */ (shapes));

  const canvasHost = root.querySelector("[data-testid='properties-canvas']");
  if (!(canvasHost instanceof HTMLElement)) {
    throw new Error("Missing properties-canvas host");
  }

  return mountPropertiesCanvas(canvasHost);
}

/**
 * Read the embedded JSON document from the page.
 * @param {ParentNode} [scope]
 */
export function readEmbeddedDocument(scope = document) {
  const node = scope.querySelector("#properties-document-data");
  if (!(node instanceof HTMLScriptElement)) {
    throw new Error("Missing #properties-document-data");
  }
  return JSON.parse(node.textContent || "{}");
}
