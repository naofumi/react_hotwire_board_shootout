import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { BrowserRouter, Outlet, Route, Routes, useNavigate, useParams } from "react-router";
import { fetchBoard, postMove } from "./api";
import { findCard } from "./boardModel";
import { CardDetail } from "./CardDetail";
import { useBoardDrag } from "./drag";
import {
  boardReducer,
  initialBoardState,
  keyAction,
  visibleBoard,
  type BoardAction,
  type MoveRequest,
} from "./state";
import { asCardId, type Card, type CardId, type Column, type ColumnId, type FocusTarget } from "./types";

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
  const stateRef = useRef(state);
  stateRef.current = state;
  const controllers = useRef(new Map<number, AbortController>());
  const sendRef = useRef<(move: MoveRequest) => void>(() => {});

  const dispatchState = useCallback((action: BoardAction) => {
    const before = stateRef.current.pending.length;
    stateRef.current = boardReducer(stateRef.current, action);
    dispatch(action);
    const pending = stateRef.current.pending;
    if (pending.length > before) {
      const move = pending[pending.length - 1];
      if (move) sendRef.current(move);
    }
  }, []);

  const sendMove = useCallback((move: MoveRequest) => {
    if (controllers.current.has(move.id)) return;
    const controller = new AbortController();
    controllers.current.set(move.id, controller);
    void postMove(move, controller.signal).then(
      (board) => {
        controllers.current.delete(move.id);
        dispatchState({ type: "moveSucceeded", id: move.id, board });
      },
      (error: unknown) => {
        controllers.current.delete(move.id);
        if (!(error instanceof DOMException && error.name === "AbortError")) {
          for (const [pendingId, pending] of [...controllers.current]) {
            if (pendingId > move.id) {
              controllers.current.delete(pendingId);
              pending.abort();
            }
          }
        }
        dispatchState({ type: "moveFailed", id: move.id });
      },
    );
  }, [dispatchState]);
  sendRef.current = sendMove;

  useBoardDrag(dispatchState);

  useEffect(() => {
    const controller = new AbortController();
    fetchBoard(controller.signal)
      .then((board) => {
        dispatchState({ type: "replaceBoard", board });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setLoadError(error instanceof Error ? error.message : "Could not load the board");
      });
    return () => controller.abort();
  }, [dispatchState]);

  useEffect(() => {
    if (!cardIdParam) return;
    dispatchState({ type: "focus", target: { kind: "card", cardId: asCardId(cardIdParam) } });
  }, [cardIdParam, dispatchState]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof HTMLElement && target.closest("input, textarea, [contenteditable='true']")) {
        return;
      }
      if (event.key === "Escape" && stateRef.current.drag) {
        event.preventDefault();
        dispatchState({ type: "cancelDrag" });
        return;
      }
      const result = keyAction(stateRef.current, {
        key: event.key,
        ctrl: event.ctrlKey,
        meta: event.metaKey,
        alt: event.altKey,
        shift: event.shiftKey,
        detailOpen: detailIsOpen(),
      });
      if (!result.handled) return;
      event.preventDefault();
      if (!result.action) return;
      dispatchState(result.action);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [dispatchState]);

  const board = visibleBoard(state);

  useEffect(() => {
    if (cardIdParam || !state.focus) return;
    const handle = focusHandle(state.focus);
    if (!handle || document.activeElement === handle) return;
    handle.focus({ preventScroll: true });
    handle.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [board, cardIdParam, state.focus]);

  const closeDetail = useCallback(() => {
    navigate("/");
  }, [navigate]);

  const openCard = useCallback(
    (cardId: CardId) => {
      dispatchState({ type: "focus", target: { kind: "card", cardId } });
      navigate(`/cards/${cardId}`);
    },
    [dispatchState, navigate],
  );

  const focusCard = useCallback(
    (cardId: CardId) => {
      dispatchState({ type: "focus", target: { kind: "card", cardId } });
    },
    [dispatchState],
  );

  const toggleCard = useCallback(
    (cardId: CardId) => {
      dispatchState({ type: "toggleSelected", cardId });
    },
    [dispatchState],
  );

  if (loadError) return <p role="alert">{loadError}</p>;
  if (!board) return <p>Loading board</p>;

  const routeCardId = cardIdParam ? asCardId(cardIdParam) : null;
  const detailCard = routeCardId ? findCard(board, routeCardId) : null;
  const firstCardId = board.columns.find((column) => column.cards.length > 0)?.cards[0]?.id ?? null;
  const firstColumnId = board.columns[0]?.id ?? null;

  return (
    <>
      <main data-testid="board">
        <h1 className="visually-hidden">{board.title}</h1>
        {state.error ? (
          <p className="error-banner" role="alert" data-testid="error-banner">
            Move failed
          </p>
        ) : null}
        <div className="board-columns">
          {board.columns.map((column) => (
            <ColumnView
              key={column.id}
              column={column}
              focus={state.focus}
              selectedIds={state.selectedIds}
              draggingCardId={state.drag?.cardId ?? null}
              firstCardId={firstCardId}
              firstColumnId={firstColumnId}
              onOpenCard={openCard}
              onFocusCard={focusCard}
              onToggleCard={toggleCard}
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
  firstCardId: CardId | null;
  firstColumnId: ColumnId | null;
  onOpenCard: (cardId: CardId) => void;
  onFocusCard: (cardId: CardId) => void;
  onToggleCard: (cardId: CardId) => void;
};

function ColumnView({
  column,
  focus,
  selectedIds,
  draggingCardId,
  firstCardId,
  firstColumnId,
  onOpenCard,
  onFocusCard,
  onToggleCard,
}: ColumnViewProps) {
  const focused = focus?.kind === "column" && focus.columnId === column.id;
  const tabIndex = focused || (focus === null && firstCardId === null && column.id === firstColumnId) ? 0 : -1;
  return (
    <section
      data-testid="column"
      data-column-id={column.id}
      tabIndex={tabIndex}
      className="column"
    >
      <h2>{column.title}</h2>
      <ol role="list">
        {column.cards.map((card) => (
          <li key={card.id} role="listitem">
            <CardView
              card={card}
              focused={focus?.kind === "card" && focus.cardId === card.id}
              selected={selectedIds.has(card.id)}
              dragging={draggingCardId === card.id}
              tabIndex={cardTabIndex(card.id, focus, firstCardId)}
              onOpen={onOpenCard}
              onFocus={onFocusCard}
              onToggle={onToggleCard}
            />
          </li>
        ))}
      </ol>
    </section>
  );
}

function cardTabIndex(cardId: CardId, focus: FocusTarget | null, firstCardId: CardId | null): number {
  if (focus?.kind === "card" && focus.cardId === cardId) return 0;
  if (focus === null && cardId === firstCardId) return 0;
  return -1;
}

type CardViewProps = {
  card: Card;
  focused: boolean;
  selected: boolean;
  dragging: boolean;
  tabIndex: number;
  onOpen: (cardId: CardId) => void;
  onFocus: (cardId: CardId) => void;
  onToggle: (cardId: CardId) => void;
};

function CardView({ card, focused, selected, dragging, tabIndex, onOpen, onFocus, onToggle }: CardViewProps) {
  return (
    <button
      type="button"
      className={dragging ? "card is-dragging-card" : "card"}
      data-testid="card"
      data-card-id={card.id}
      data-selected={selected ? "true" : "false"}
      data-focused={focused ? "true" : "false"}
      aria-pressed={selected}
      tabIndex={tabIndex}
      onFocus={() => onFocus(card.id)}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey) {
          event.preventDefault();
          onFocus(card.id);
          onToggle(card.id);
          return;
        }
        onOpen(card.id);
      }}
    >
      {card.title}
    </button>
  );
}

function detailIsOpen(): boolean {
  const dialog = document.querySelector<HTMLDialogElement>('[data-testid="card-detail"]');
  return dialog?.open === true;
}

function focusHandle(target: FocusTarget): HTMLElement | null {
  const selector =
    target.kind === "card"
      ? `[data-testid="card"][data-card-id="${CSS.escape(target.cardId)}"]`
      : `[data-testid="column"][data-column-id="${CSS.escape(target.columnId)}"]`;
  return document.querySelector<HTMLElement>(selector);
}
