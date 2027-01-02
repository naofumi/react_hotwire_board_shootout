import "@hotwired/turbo-rails"
import { Application } from "@hotwired/stimulus"
import FieldsController from "controllers/properties_actions/fields_controller"
import { bootPropertiesPage, readEmbeddedDocument } from "shared/properties/boot"

const root = document.querySelector("[data-testid='properties-root']")
if (!(root instanceof HTMLElement)) {
  throw new Error("Missing properties-root")
}

bootPropertiesPage(root, readEmbeddedDocument())

const panel = document.querySelector("[data-testid='properties-panel']")
if (panel instanceof HTMLElement) {
  const application = Application.start(panel)
  application.debug = false
  window.Stimulus = application
  application.register("properties-actions--fields", FieldsController)
}
