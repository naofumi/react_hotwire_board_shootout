import "@hotwired/turbo-rails"
import { application } from "controllers/application"
import MountController from "controllers/properties/mount_controller"
import GeometryController from "controllers/properties/geometry_controller"

application.register("properties--mount", MountController)
application.register("properties--geometry", GeometryController)
