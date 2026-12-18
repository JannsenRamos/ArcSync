import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ComplexityGauge, complexityTone } from './ComplexityGauge'

describe('ComplexityGauge', () => {
  it('shows the score out of 13 with its Fibonacci ticks', () => {
    const { container } = render(<ComplexityGauge points={8} />)
    expect(screen.getByRole('img', { name: 'Fibonacci complexity 8 out of 13' })).toBeInTheDocument()
    expect(screen.getByText('Fibonacci complexity')).toBeInTheDocument()
    expect(container.querySelectorAll('.tick')).toHaveLength(6)
    expect(container.querySelectorAll('.tick-on')).toHaveLength(5)
  })
  it('colours by size like the original gauge', () => {
    expect(complexityTone(3)).toBe('low')
    expect(complexityTone(8)).toBe('mid')
    expect(complexityTone(13)).toBe('high')
  })
  it('handles an unknown score', () => {
    render(<ComplexityGauge points={null} />)
    expect(screen.getByRole('img', { name: 'Complexity unknown' })).toBeInTheDocument()
  })
})
