import "@hotwired/turbo-rails"
import { application } from "controllers/application"
import MountController from "controllers/properties/mount_controller"
import FieldsController from "controllers/properties/fields_controller"

application.register("properties--mount", MountController)
application.register("properties--fields", FieldsController)
