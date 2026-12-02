import type { ColumnData } from "../types"
import Card from "./Card"

type Props = {
  column: ColumnData
  focusedCardId: string | null
  onCardClick: (cardId: string) => void
}

export default function Column({ column, focusedCardId, onCardClick }: Props) {
  return (
    <section data-testid="column" data-column-id={column.id} className="column">
      <h2>{column.title}</h2>
      <div className="column-cards">
        {column.cards.map((card) => (
          <Card
            key={card.id}
            card={card}
            focused={focusedCardId === card.id}
            onClick={onCardClick}
          />
        ))}
      </div>
    </section>
  )
}
