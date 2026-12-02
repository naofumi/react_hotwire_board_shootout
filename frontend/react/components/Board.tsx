import type { BoardData } from "../types"
import Column from "./Column"

type Props = {
  board: BoardData
  focusedCardId: string | null
  onCardClick: (cardId: string) => void
}

export default function Board({ board, focusedCardId, onCardClick }: Props) {
  return (
    <div data-testid="board" className="board">
      {board.columns.map((column) => (
        <Column
          key={column.id}
          column={column}
          focusedCardId={focusedCardId}
          onCardClick={onCardClick}
        />
      ))}
    </div>
  )
}
