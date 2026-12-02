type Props = {
  title: string
  onClose: () => void
}

export default function CardDetail({ title, onClose }: Props) {
  return (
    <aside data-testid="card-detail" className="card-detail">
      <div data-testid="card-detail-title">{title}</div>
      <button type="button" data-testid="card-detail-close" onClick={onClose}>
        Close
      </button>
    </aside>
  )
}
