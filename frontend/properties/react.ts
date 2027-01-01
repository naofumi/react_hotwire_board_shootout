import "../../app/assets/stylesheets/properties.css";
import { bootPropertiesPage, readEmbeddedDocument } from "shared/properties/boot";

const root = document.querySelector("[data-testid='properties-root']");
if (!(root instanceof HTMLElement)) {
  throw new Error("Missing properties-root");
}

bootPropertiesPage(root, readEmbeddedDocument());
