/** Muestra una calificación de 0 a 5 con estrellas (admite medias estrellas). */
export default function Stars({ value, className = '' }) {
  return (
    <span className={`text-warning text-nowrap ${className}`} role="img" aria-label={`${value} de 5 estrellas`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <i
          key={n}
          className={`bi ${value >= n ? 'bi-star-fill' : value >= n - 0.5 ? 'bi-star-half' : 'bi-star'} me-1`}
          aria-hidden="true"
        ></i>
      ))}
    </span>
  )
}

/** Selector de 1 a 5 estrellas para escribir una reseña. */
export function StarInput({ value, onChange }) {
  return (
    <div role="radiogroup" aria-label="Calificación">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} ${n === 1 ? 'estrella' : 'estrellas'}`}
          className="btn btn-link p-0 me-1 text-warning fs-4"
          onClick={() => onChange(n)}
        >
          <i className={`bi ${value >= n ? 'bi-star-fill' : 'bi-star'}`}></i>
        </button>
      ))}
    </div>
  )
}
