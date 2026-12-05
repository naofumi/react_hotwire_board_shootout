import { flushSync } from "react-dom";
import { useEffect, type Dispatch } from "react";
import { insertionIndex } from "./boardModel";
import type { BoardAction, DragPlace } from "./state";
import { asCardId, asColumnId, type CardId } from "./types";

const dragStartDistancePx = 4;

type Session = {
  pointerId: number;
  cardId: CardId;
  startX: number;
  startY: number;
  moved: boolean;
  place: DragPlace | null;
};

export function useBoardDrag(dispatch: Dispatch<BoardAction>): void {
  useEffect(() => {
    let session: Session | null = null;
    let suppressClick = false;

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0 || session) return;
      const element = event.target instanceof Element ? event.target : null;
      const card = element?.closest('[data-testid="card"]');
      if (!(card instanceof HTMLElement)) return;
      const cardId = card.getAttribute("data-card-id");
      if (!cardId) return;
      session = {
        pointerId: event.pointerId,
        cardId: asCardId(cardId),
        startX: event.clientX,
        startY: event.clientY,
        moved: false,
        place: null,
      };
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!session || event.pointerId !== session.pointerId) return;
      if (!session.moved) {
        const dx = event.clientX - session.startX;
        const dy = event.clientY - session.startY;
        if (dx * dx + dy * dy < dragStartDistancePx * dragStartDistancePx) return;
        session.moved = true;
        document.body.classList.add("is-dragging");
      }
      const place = placeAt(session.cardId, event.clientX, event.clientY);
      if (!place || samePlace(session.place, place)) return;
      session.place = place;
      flushSync(() => {
        dispatch({ type: "previewDrag", place });
      });
    };

    const onPointerUp = (event: PointerEvent) => {
      if (!session || event.pointerId !== session.pointerId) return;
      const moved = session.moved;
      session = null;
      document.body.classList.remove("is-dragging");
      if (!moved) return;
      suppressClick = true;
      dispatch({ type: "commitDrag" });
    };

    const onPointerCancel = (event: PointerEvent) => {
      if (!session || event.pointerId !== session.pointerId) return;
      session = null;
      document.body.classList.remove("is-dragging");
      dispatch({ type: "cancelDrag" });
    };

    const onClickCapture = (event: MouseEvent) => {
      if (!suppressClick) return;
      suppressClick = false;
      event.preventDefault();
      event.stopPropagation();
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("pointermove", onPointerMove);
    document.addEventListener("pointerup", onPointerUp);
    document.addEventListener("pointercancel", onPointerCancel);
    document.addEventListener("click", onClickCapture, true);
    return () => {
      document.body.classList.remove("is-dragging");
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerup", onPointerUp);
      document.removeEventListener("pointercancel", onPointerCancel);
      document.removeEventListener("click", onClickCapture, true);
    };
  }, [dispatch]);
}

function samePlace(current: DragPlace | null, next: DragPlace): boolean {
  return (
    current !== null &&
    current.cardId === next.cardId &&
    current.columnId === next.columnId &&
    current.index === next.index
  );
}

function placeAt(cardId: CardId, clientX: number, clientY: number): DragPlace | null {
  const hit = document.elementFromPoint(clientX, clientY);
  const column = hit?.closest('[data-testid="column"]');
  if (!(column instanceof HTMLElement)) return null;
  const columnId = column.getAttribute("data-column-id");
  if (!columnId) return null;
  const cards = [...column.querySelectorAll('[data-testid="card"]')].filter(
    (card) => card.getAttribute("data-card-id") !== cardId,
  );
  const midpoints = cards.map((card) => {
    const rect = card.getBoundingClientRect();
    return rect.top + rect.height / 2;
  });
  return {
    cardId,
    columnId: asColumnId(columnId),
    index: insertionIndex(clientY, midpoints),
  };
}
