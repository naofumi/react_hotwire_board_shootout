import { useEffect, useRef } from "react";
import type { Card } from "./types";

type CardDetailProps = {
  card: Card;
  onClose: () => void;
};

export function CardDetail({ card, onClose }: CardDetailProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();

    const handleClose = () => {
      onCloseRef.current();
    };
    dialog.addEventListener("close", handleClose);
    return () => {
      dialog.removeEventListener("close", handleClose);
      if (dialog.open) dialog.close();
    };
  }, []);

  return (
    <dialog ref={dialogRef} data-testid="card-detail" aria-labelledby="card-detail-heading">
      <div className="card-detail-header">
        <h1 id="card-detail-heading" data-testid="card-detail-title">
          {card.title}
        </h1>
        <button
          type="button"
          className="card-detail-close"
          data-testid="card-detail-close"
          autoFocus
          onClick={() => dialogRef.current?.close()}
        >
          Close
        </button>
      </div>
    </dialog>
  );
}
