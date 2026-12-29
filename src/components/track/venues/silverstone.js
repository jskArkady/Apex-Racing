import { PIT_COMPLEX_STRUCTURE_LAYOUTS } from '../geometry/layout.js'
import { pushTrackBox } from '../geometry/primitives.js'
import { addGrandstands } from '../geometry/grandstands.js'

export function addSilverstoneSignature(parts, curve) {
  addGrandstands(parts, curve, 'silverstone')
  const pit = PIT_COMPLEX_STRUCTURE_LAYOUTS.silverstone
  for (const box of [pit.building, pit.roof]) {
    pushTrackBox(parts, curve, pit.progress, box.lateral, box.centerY, box.size, '#d6dce0')
  }
  // Low airfield service hangars sit beyond the outside of the long straight.
  for (const progress of [0.765, 0.795]) {
    pushTrackBox(parts, curve, progress, -48, 3, [14, 6, 24], '#aab4b7')
    pushTrackBox(parts, curve, progress, -48, 6.15, [15, 0.3, 25], '#d6dce0')
  }
}
