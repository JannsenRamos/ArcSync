import { useEffect, useState } from 'react'
import { FIBONACCI } from '../lib/spec'

const MAX = 13
// Semicircle from (10,50) to (110,50), radius 50, centre (60,50).
const ARC = 'M 10 50 A 50 50 0 0 1 110 50'

export function complexityTone(points: number): 'low' | 'mid' | 'high' {
  if (points <= 3) return 'low'
  if (points <= 8) return 'mid'
  return 'high'
}

function pointOnArc(fraction: number, r: number) {
  const angle = Math.PI * (1 - fraction)
  return { x: 60 + r * Math.cos(angle), y: 50 - r * Math.sin(angle) }
}

/** The Fibonacci complexity gauge: an arc filled to points/13. */
export function ComplexityGauge({ points }: { points: number | null }) {
  const [fill, setFill] = useState(0)
  const target = points == null ? 0 : Math.min(points, MAX) / MAX

  useEffect(() => {
    const id = requestAnimationFrame(() => setFill(target))
    return () => cancelAnimationFrame(id)
  }, [target])

  const tone = points == null ? 'none' : complexityTone(points)

  return (
    <figure className={`gauge gauge-${tone}`} role="img" aria-label={points == null ? 'Complexity unknown' : `Fibonacci complexity ${points} out of 13`}>
      <svg viewBox="-6 -14 132 76" aria-hidden="true">
        <path className="gauge-track" d={ARC} pathLength={100} />
        <path className="gauge-fill" d={ARC} pathLength={100} style={{ strokeDasharray: `${fill * 100} 100` }} />
        {FIBONACCI.map((n) => {
          const inner = pointOnArc(n / MAX, 41)
          const outer = pointOnArc(n / MAX, 59)
          const label = pointOnArc(n / MAX, 67)
          const reached = points != null && n <= points
          return (
            <g key={n} className={reached ? 'tick tick-on' : 'tick'}>
              <line x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} />
              <text x={label.x} y={label.y + 1.5} textAnchor="middle">
                {n}
              </text>
            </g>
          )
        })}
      </svg>
      <figcaption>
        <span className="gauge-value num">
          {points ?? '—'}
          <span className="gauge-max">/13</span>
        </span>
        <span className="gauge-label">Fibonacci complexity</span>
      </figcaption>
    </figure>
  )
}
