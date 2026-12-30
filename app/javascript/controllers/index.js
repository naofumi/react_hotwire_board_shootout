import { application } from "controllers/application"
import BoardController from "controllers/board_controller"
import CardDetailController from "controllers/card_detail_controller"

application.register("board", BoardController)
application.register("card-detail", CardDetailController)
