import { COLORS, MAJOR_CORNER_PROGRESS, ROAD_WIDTH, VENUE_CORNER_PROGRESS } from './layout.js'
import { buildTrackPanelGeometry, pushTrackBox } from './primitives.js'

export const BRAKING_BOARD_LABELS = Object.freeze([150, 100, 50])

// The circuits are compressed to roughly one third of real-world length, so
// scale the printed metre references into the same playable world units.
export const BRAKING_BOARD_WORLD_SCALE = 0.32
export const BRAKING_BOARD_PANEL = Object.freeze({
  centerY: 1.65,
  width: 1.25,
  height: 1.1,
  depth: 0.14,
  poleCenterY: 0.75,
  poleWidth: 0.12,
  poleHeight: 1.5,
  poleDepth: 0.12,
  lateralClearance: 2.15,
})

export function getBrakingBoardLayout(curve, venue = 'apex', roadWidth = ROAD_WIDTH) {
  if (
    !curve
    || typeof curve.getLength !== 'function'
    || typeof curve.getPointAt !== 'function'
    || typeof curve.getTangentAt !== 'function'
  ) {
    throw new TypeError('Braking-board layout requires a finite track curve')
  }
  const curveLength = curve.getLength()
  if (!Number.isFinite(curveLength) || curveLength <= 0) {
    throw new RangeError('Braking-board layout requires a positive track length')
  }

  const corners = VENUE_CORNER_PROGRESS[venue] ?? MAJOR_CORNER_PROGRESS
  const lateral = roadWidth / 2 + BRAKING_BOARD_PANEL.lateralClearance
  return Object.freeze(corners.flatMap((cornerProgress, cornerIndex) => (
    BRAKING_BOARD_LABELS.map((label, variant) => Object.freeze({
      cornerIndex,
      cornerProgress,
      label,
      progress: (
        (cornerProgress - label * BRAKING_BOARD_WORLD_SCALE / curveLength) % 1 + 1
      ) % 1,
      lateral,
      variant,
    }))
  )))
}

export function getBrakingBoardGraphicsLayout(
  curve,
  venue = 'apex',
  roadWidth = ROAD_WIDTH,
) {
  const faceOffset = 0.012
  const serviceVariant = 3
  const {
    centerY,
    width: boardWidth,
    height: boardHeight,
    depth: boardDepth,
  } = BRAKING_BOARD_PANEL

  return Object.freeze(getBrakingBoardLayout(curve, venue, roadWidth).flatMap(board => (
    [
      {
        surface: 'front',
        lateral: board.lateral,
        along: -(boardDepth / 2 + faceOffset),
        centerY,
        width: boardWidth,
        height: boardHeight,
        normalAxis: 'along',
        normalSign: -1,
        variant: board.variant,
      },
      {
        surface: 'rear',
        lateral: board.lateral,
        along: boardDepth / 2 + faceOffset,
        centerY,
        width: boardWidth,
        height: boardHeight,
        normalAxis: 'along',
        normalSign: 1,
        variant: serviceVariant,
      },
      ...[-1, 1].map(normalSign => ({
        surface: normalSign < 0 ? 'nearEnd' : 'farEnd',
        lateral: board.lateral + normalSign * (boardWidth / 2 + faceOffset),
        along: 0,
        centerY,
        width: boardDepth,
        height: boardHeight,
        normalAxis: 'lateral',
        normalSign,
        atlasCropU: boardDepth / boardHeight,
        variant: serviceVariant,
      })),
      ...[-1, 1].map(normalSign => ({
        surface: normalSign < 0 ? 'bottom' : 'top',
        lateral: board.lateral,
        along: 0,
        centerY: centerY + normalSign * (boardHeight / 2 + faceOffset),
        width: boardWidth,
        height: boardDepth,
        normalAxis: 'vertical',
        normalSign,
        atlasCropV: boardDepth / boardWidth,
        variant: serviceVariant,
      })),
    ].map(face => Object.freeze({
      ...board,
      ...face,
    }))
  )))
}

export function addBrakingBoards(parts, curve, venue, roadWidth = ROAD_WIDTH) {
  for (const board of getBrakingBoardLayout(curve, venue, roadWidth)) {
    pushTrackBox(
      parts,
      curve,
      board.progress,
      board.lateral,
      BRAKING_BOARD_PANEL.poleCenterY,
      [
        BRAKING_BOARD_PANEL.poleWidth,
        BRAKING_BOARD_PANEL.poleHeight,
        BRAKING_BOARD_PANEL.poleDepth,
      ],
      COLORS.steel,
    )
    pushTrackBox(
      parts,
      curve,
      board.progress,
      board.lateral,
      BRAKING_BOARD_PANEL.centerY,
      [
        BRAKING_BOARD_PANEL.width,
        BRAKING_BOARD_PANEL.height,
        BRAKING_BOARD_PANEL.depth,
      ],
      COLORS.white,
    )
  }
}

export function createBrakingBoardGraphicsGeometry(
  curve,
  venue = 'apex',
  roadWidth = ROAD_WIDTH,
) {
  const layout = getBrakingBoardGraphicsLayout(curve, venue, roadWidth)
  return buildTrackPanelGeometry(curve, layout)
}
