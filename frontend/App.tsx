import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { BrowserRouter, Outlet, Route, Routes, useNavigate, useParams } from "react-router";
import { fetchBoard, postMove } from "./api";
import { CardDetail } from "./CardDetail";
import { useBoardDrag } from "./drag";
import { findCard } from "./order";
import { boardReducer, displayBoard, initialBoardState } from "./state";
import { asCardId, type Card, type CardId, type Column, type FocusTarget } from "./types";

export function App() {
  return (
    <BrowserRouter basename="/react">
      <Routes>
        <Route element={<BoardPage />}>
          <Route index element={null} />
          <Route path="cards/:cardId" element={null} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

function BoardPage() {
  const { cardId: cardIdParam } = useParams();
  const navigate = useNavigate();
  const [state, dispatch] = useReducer(boardReducer, initialBoardState);
  const [loadError, setLoadError] = useState<string | null>(null);
  const detailWasOpen = useRef(false);
  const sentMoveIds = useRef(new Set<number>());

  useBoardDrag(dispatch);

  useEffect(() => {
    const controller = new AbortController();
    fetchBoard(controller.signal)
      .then((board) => {
        dispatch({ type: "replaceBoard", board });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setLoadError(error instanceof Error ? error.message : "Could not load the board");
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!cardIdParam) return;
    dispatch({ type: "focus", target: { kind: "card", cardId: asCardId(cardIdParam) } });
  }, [cardIdParam]);

  useEffect(() => {
    const open = cardIdParam !== undefined;
    if (detailWasOpen.current && !open && state.focus?.kind === "card") {
      const handle = document.querySelector<HTMLElement>(
        `[data-testid="card"][data-card-id="${CSS.escape(state.focus.cardId)}"]`,
      );
      if (handle && document.activeElement !== handle) handle.focus();
    }
    detailWasOpen.current = open;
  }, [cardIdParam, state.focus]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (document.querySelector("dialog[open]")) return;
      dispatch({ type: "dismissError" });
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    for (const move of state.pending) {
      if (move.result !== null || sentMoveIds.current.has(move.id)) continue;
      sentMoveIds.current.add(move.id);
      const moveId = move.id;
      postMove(move)
        .then((board) => {
          dispatch({ type: "settleMove", id: moveId, board });
        })
        .catch(() => {
          dispatch({ type: "failMove", id: moveId });
        });
    }
  }, [state.pending]);

  const closeDetail = useCallback(() => {
    navigate("/");
  }, [navigate]);

  const openCard = useCallback(
    (cardId: CardId) => {
      dispatch({ type: "focus", target: { kind: "card", cardId } });
      navigate(`/cards/${cardId}`);
    },
    [navigate],
  );

  const board = displayBoard(state);
  if (loadError) return <p role="alert">{loadError}</p>;
  if (!board) return <p>Loading board</p>;

  const routeCardId = cardIdParam ? asCardId(cardIdParam) : null;
  const detailCard = routeCardId ? findCard(board, routeCardId) : null;

  return (
    <>
      {state.error ? (
        <p className="error-banner" data-testid="error-banner" role="alert">
          {state.error}
        </p>
      ) : null}
      <main data-testid="board">
        <h1 className="visually-hidden">{board.title}</h1>
        <div className="board-columns">
          {board.columns.map((column) => (
            <ColumnView
              key={column.id}
              column={column}
              focus={state.focus}
              selectedIds={state.selectedIds}
              draggingCardId={state.drag?.cardId ?? null}
              onOpenCard={openCard}
            />
          ))}
        </div>
      </main>
      {detailCard ? <CardDetail card={detailCard} onClose={closeDetail} /> : null}
      <Outlet />
    </>
  );
}

type ColumnViewProps = {
  column: Column;
  focus: FocusTarget | null;
  selectedIds: ReadonlySet<CardId>;
  draggingCardId: CardId | null;
  onOpenCard: (cardId: CardId) => void;
};

function ColumnView({ column, focus, selectedIds, draggingCardId, onOpenCard }: ColumnViewProps) {
  const focused = focus?.kind === "column" && focus.columnId === column.id;
  return (
    <section
      data-testid="column"
      data-column-id={column.id}
      tabIndex={focused ? 0 : -1}
      className="column"
    >
      <h2>{column.title}</h2>
      <ol>
        {column.cards.map((card) => (
          <li key={card.id}>
            <CardView
              card={card}
              focused={focus?.kind === "card" && focus.cardId === card.id}
              selected={selectedIds.has(card.id)}
              dragging={draggingCardId === card.id}
              onOpen={onOpenCard}
            />
          </li>
        ))}
      </ol>
    </section>
  );
}

type CardViewProps = {
  card: Card;
  focused: boolean;
  selected: boolean;
  dragging: boolean;
  onOpen: (cardId: CardId) => void;
};

function CardView({ card, focused, selected, dragging, onOpen }: CardViewProps) {
  return (
    <button
      type="button"
      className={dragging ? "card is-dragging-card" : "card"}
      data-testid="card"
      data-card-id={card.id}
      data-selected={selected ? "true" : "false"}
      data-focused={focused ? "true" : "false"}
      tabIndex={focused ? 0 : -1}
      onClick={() => onOpen(card.id)}
    >
      {card.title}
    </button>
  );
}
