import "@hotwired/turbo-rails"
import { application } from "controllers/application"
import CameraController from "controllers/canvas/camera_controller"
import SelectionController from "controllers/canvas/selection_controller"

application.register("canvas--camera", CameraController)
application.register("canvas--selection", SelectionController)
