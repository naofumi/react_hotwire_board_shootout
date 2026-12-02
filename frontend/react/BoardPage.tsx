import { useEffect, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import Board from "./components/Board"
import CardDetail from "./components/CardDetail"
import type { BoardData, BoardResponse } from "./types"

export default function BoardPage() {
  const { id: routeCardId } = useParams<{ id?: string }>()
  const navigate = useNavigate()
  const [board, setBoard] = useState<BoardData | null>(null)
  const [focusedCardId, setFocusedCardId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetch("/api/board")
      .then((res) => {
        if (!res.ok) throw new Error(`GET /api/board failed: ${res.status}`)
        return res.json() as Promise<BoardResponse>
      })
      .then((payload) => {
        if (!cancelled) setBoard(payload.board)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (routeCardId) setFocusedCardId(routeCardId)
  }, [routeCardId])

  useEffect(() => {
    if (!routeCardId) return

    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return
      event.preventDefault()
      navigate("/")
    }

    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [routeCardId, navigate])

  if (!board) return null

  const openCard = routeCardId
    ? board.columns.flatMap((column) => column.cards).find((card) => card.id === routeCardId)
    : undefined

  function openCardDetail(cardId: string) {
    setFocusedCardId(cardId)
    navigate(`/cards/${cardId}`)
  }

  function closeCardDetail() {
    navigate("/")
  }

  return (
    <>
      <Board
        board={board}
        focusedCardId={focusedCardId}
        onCardClick={openCardDetail}
      />
      {openCard ? (
        <CardDetail title={openCard.title} onClose={closeCardDetail} />
      ) : null}
    </>
  )
}
