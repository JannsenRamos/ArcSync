import { describe, expect, it } from 'vitest'
import { cleanPath, conditions, estimatedEffort, parseComplexity, reasoningParagraphs, sizeLabel, verdictInfo } from './spec'

const SPEC = `# 🚀 Feature Blueprint: Social login

| **Complexity Score** | \`8/13\` — **Complex** |
| **Estimated Effort** | ~1 week |

---

### Feasibility Verdict
**FEASIBLE_WITH_CAVEATS**

This feature can be implemented within the existing architecture.

Some modifications to existing modules will be required.

### Risk Analysis
**Risk 1: Schema Changes**
New fields may need to be added.

**Risk 2: Integration Complexity**
Reuse the existing auth middleware.

### Proposed Changes
**1. Route Handlers**
`

describe('verdictInfo', () => {
  it('maps every API verdict to plain words', () => {
    expect(verdictInfo('FEASIBLE').label).toBe('Fits')
    expect(verdictInfo('FEASIBLE_WITH_CAVEATS').label).toBe('Fits with conditions')
    expect(verdictInfo('NOT_FEASIBLE').kind).toBe('refused')
  })
  it('falls back for unknown or missing verdicts instead of throwing', () => {
    expect(verdictInfo('ANALYZING').kind).toBe('unknown')
    expect(verdictInfo(undefined).kind).toBe('unknown')
  })
})

describe('parseComplexity', () => {
  it('reads N/13 with or without spaces', () => {
    expect(parseComplexity('8/13')).toBe(8)
    expect(parseComplexity('13 / 13')).toBe(13)
  })
  it('returns null for garbage', () => {
    expect(parseComplexity('')).toBeNull()
    expect(parseComplexity('n/a')).toBeNull()
  })
  it('labels the Fibonacci sizes', () => {
    expect(sizeLabel(5)).toBe('Moderate')
    expect(sizeLabel(null)).toBe('Unknown')
  })
})

describe('spec parsing', () => {
  it('pulls the reasoning without the verdict keyword', () => {
    expect(reasoningParagraphs(SPEC)).toEqual([
      'This feature can be implemented within the existing architecture.',
      'Some modifications to existing modules will be required.',
    ])
  })
  it('turns risks into numbered conditions', () => {
    expect(conditions(SPEC)).toEqual([
      { title: 'Schema Changes', detail: 'New fields may need to be added.' },
      { title: 'Integration Complexity', detail: 'Reuse the existing auth middleware.' },
    ])
  })
  it('has no conditions when the spec has no risk section', () => {
    expect(conditions('# Spec\n\nNothing here')).toEqual([])
  })
  it('reads the effort estimate', () => {
    expect(estimatedEffort(SPEC)).toBe('~1 week')
  })
  it('normalizes Windows paths from the API', () => {
    expect(cleanPath('src\\models\\user.js')).toBe('src/models/user.js')
  })
})
