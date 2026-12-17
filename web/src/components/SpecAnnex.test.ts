import { describe, expect, it } from 'vitest'
import { tidy } from './SpecAnnex'

describe('tidy', () => {
  it('strips emoji from headings', () => {
    expect(tidy('### 📊 Architectural Overview')).toBe('### Architectural Overview')
  })
  // Regression: the first version also ate the space after ###, so plain
  // headings rendered as literal "###Feasibility Verdict" text.
  it('leaves plain headings intact', () => {
    expect(tidy('### Feasibility Verdict\n## Risk Analysis')).toBe('### Feasibility Verdict\n## Risk Analysis')
  })
})

import { tableOfContents } from './SpecAnnex'

describe('tableOfContents', () => {
  it('lists ## and ### headings with unique ids, skipping code fences', () => {
    const toc = tableOfContents('## Overview\n### Risk Analysis\n```\n## not a heading\n```\n### Risk Analysis')
    expect(toc.map((t) => [t.text, t.level, t.id, t.line])).toEqual([
      ['Overview', 2, 'spec-overview', 1],
      ['Risk Analysis', 3, 'spec-risk-analysis', 2],
      ['Risk Analysis', 3, 'spec-risk-analysis-1', 6],
    ])
  })
})
