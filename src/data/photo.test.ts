import { describe, expect, it } from 'vitest'
import { fitWithin } from './photo'

describe('fitWithin', () => {
  it('shrinks by the longer edge, whichever that is', () => {
    expect(fitWithin(3000, 4000, 2000)).toEqual({ width: 1500, height: 2000 })
    expect(fitWithin(4000, 3000, 2000)).toEqual({ width: 2000, height: 1500 })
  })

  it('leaves a small photo alone', () => {
    expect(fitWithin(600, 800, 2000)).toEqual({ width: 600, height: 800 })
  })
})
