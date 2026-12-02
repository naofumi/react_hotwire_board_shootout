export type CardData = {
  id: string
  title: string
  position: number
}

export type ColumnData = {
  id: string
  title: string
  position: number
  cards: CardData[]
}

export type BoardData = {
  id: string
  title: string
  columns: ColumnData[]
}

export type BoardResponse = {
  board: BoardData
}
