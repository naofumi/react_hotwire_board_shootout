import type { CardData } from "../types"

type Props = {
  card: CardData
  focused: boolean
  onClick: (cardId: string) => void
}

export default function Card({ card, focused, onClick }: Props) {
  return (
    <article
      data-testid="card"
      data-card-id={card.id}
      data-selected="false"
      data-focused={focused ? "true" : "false"}
      className="card"
      onClick={() => onClick(card.id)}
    >
      {card.title}
    </article>
  )
}
