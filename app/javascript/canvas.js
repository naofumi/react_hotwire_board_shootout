import "@hotwired/turbo-rails"
import { application } from "controllers/application"
import CameraController from "controllers/canvas/camera_controller"
import SelectionController from "controllers/canvas/selection_controller"
import ToolsController from "controllers/canvas/tools_controller"
import LayersController from "controllers/canvas/layers_controller"
import PropertiesController from "controllers/canvas/properties_controller"

application.register("canvas--camera", CameraController)
application.register("canvas--selection", SelectionController)
application.register("canvas--tools", ToolsController)
application.register("canvas--layers", LayersController)
application.register("canvas--properties", PropertiesController)
