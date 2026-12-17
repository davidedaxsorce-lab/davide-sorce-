interface PlayerStarsProps {
  label: string;
  rating: number | null;
  onChange?: (rating: number | null) => void;
  compact?: boolean;
}

export default function PlayerStars({ label, rating, onChange, compact = false }: PlayerStarsProps) {
  return (
    <div className={`player-stars${compact ? " compact" : ""}`}>
      <span className="player-stars-label">{label}</span>
      <span className="player-stars-control" aria-label={`${label}: ${rating ?? "non valutato"} su 5`}>
        {[1, 2, 3, 4, 5].map((star) => onChange ? (
          <button
            className={`player-star${rating !== null && star <= rating ? " filled" : ""}`}
            type="button"
            key={star}
            aria-label={`${label}: ${star} ${star === 1 ? "stella" : "stelle"}`}
            aria-pressed={rating === star}
            onClick={() => onChange(rating === star ? null : star)}
          >
            {rating !== null && star <= rating ? "★" : "☆"}
          </button>
        ) : (
          <span className={`player-star${rating !== null && star <= rating ? " filled" : ""}`} key={star}>
            {rating !== null && star <= rating ? "★" : "☆"}
          </span>
        ))}
      </span>
      {onChange && <button className="player-stars-clear" type="button" onClick={() => onChange(null)} disabled={rating === null}>Rimuovi</button>}
    </div>
  );
}
