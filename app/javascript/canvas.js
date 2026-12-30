import "@hotwired/turbo-rails"
import { application } from "controllers/application"
import CameraController from "controllers/canvas/camera_controller"

application.register("canvas--camera", CameraController)
