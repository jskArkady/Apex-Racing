// Fit the X/Z plane without stretching the circuit in either direction.
export function fitTrackBounds(bounds, width, height, padding) {
  const availableWidth = width - padding * 2
  const availableHeight = height - padding * 2
  const scale = Math.min(availableWidth / bounds.width, availableHeight / bounds.depth)
  return {
    scale,
    left: padding + (availableWidth - bounds.width * scale) / 2,
    top: padding + (availableHeight - bounds.depth * scale) / 2,
  }
}
