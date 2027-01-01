import "@hotwired/turbo-rails"
import { application } from "controllers/application"
import MountController from "controllers/properties/mount_controller"

application.register("properties--mount", MountController)
