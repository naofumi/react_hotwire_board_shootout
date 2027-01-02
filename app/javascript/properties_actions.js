import "@hotwired/turbo-rails"
import { Application } from "@hotwired/stimulus"
import MountController from "controllers/properties_actions/mount_controller"
import FieldsController from "controllers/properties_actions/fields_controller"

const panel = document.querySelector("[data-testid='properties-panel']")
if (!(panel instanceof HTMLElement)) {
  throw new Error("Missing properties-panel")
}

const application = Application.start(panel)
application.debug = false
window.Stimulus = application

application.register("properties-actions--mount", MountController)
application.register("properties-actions--fields", FieldsController)
