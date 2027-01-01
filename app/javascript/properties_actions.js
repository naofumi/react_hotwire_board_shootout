import "@hotwired/turbo-rails"
import { application } from "controllers/application"
import MountController from "controllers/properties_actions/mount_controller"

application.register("properties-actions--mount", MountController)
