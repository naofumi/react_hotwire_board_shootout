import "@hotwired/turbo-rails"
import { application } from "controllers/application"
import MountController from "controllers/properties_actions/mount_controller"
import FieldsController from "controllers/properties_actions/fields_controller"

application.register("properties-actions--mount", MountController)
application.register("properties-actions--fields", FieldsController)
