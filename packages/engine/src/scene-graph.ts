import type {
  GroupNode,
  Point,
  PresentationDocument,
  SceneNode,
  Size,
  Slide,
  TextNode,
  Transform,
} from './index.ts'
import {
  evaluateAnimationTrack,
  resolveTimelineStartTimes,
  type AnimatableProperty,
  type AnimationPhase,
  type AnimationTrack,
  type TimelineSchedule,
} from './motion.ts'

/**
 * Scene graph for nested groups (ADR 0008). Pure functions over the document:
 * traversal, 2D affine matrices, world/local conversion, bounds, and the
 * commands that create, dissolve and resize groups.
 *
 * Coordinates: a node's transform is in its parent's local space. A group's
 * local origin is the top-left of its box; its children are positioned from
 * there. Rotation is in degrees about the node's own centre. A group's size is
 * derived from its children and kept current by `normalizeGroup`.
 */

// ---------------------------------------------------------------------------
// Matrices

/** 2D affine matrix [a, b, c, d, e, f]: x' = a·x + c·y + e, y' = b·x + d·y + f (same as DOMMatrix). */
export type Matrix = readonly [number, number, number, number, number, number]
export type Rect = { x: number; y: number; width: number; height: number }

export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0]

/** `multiply(m, n)` applies `n` first, then `m`. */
export function multiply(m: Matrix, n: Matrix): Matrix {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ]
}

export function invert(m: Matrix): Matrix {
  const det = m[0] * m[3] - m[1] * m[2]
  if (det === 0 || !Number.isFinite(det)) throw new Error('Matrix is not invertible')
  return [
    m[3] / det,
    -m[1] / det,
    -m[2] / det,
    m[0] / det,
    (m[2] * m[5] - m[3] * m[4]) / det,
    (m[1] * m[4] - m[0] * m[5]) / det,
  ]
}

export function applyToPoint(m: Matrix, point: Point): Point {
  return {
    x: m[0] * point.x + m[2] * point.y + m[4],
    y: m[1] * point.x + m[3] * point.y + m[5],
  }
}

/** Applies only the linear part, for deltas such as a pointer drag. */
export function applyToVector(m: Matrix, vector: Point): Point {
  return { x: m[0] * vector.x + m[2] * vector.y, y: m[1] * vector.x + m[3] * vector.y }
}

const radians = (degrees: number) => (degrees * Math.PI) / 180

/** Maps a node's local space (0..width, 0..height) into its parent's space. */
export function nodeMatrix(transform: Transform): Matrix {
  const { x, y, width, height, rotation } = transform
  if (!rotation) return [1, 0, 0, 1, x, y]
  const cos = Math.cos(radians(rotation))
  const sin = Math.sin(radians(rotation))
  const cx = width / 2
  const cy = height / 2
  // translate(x + cx, y + cy) · rotate · translate(-cx, -cy)
  return [
    cos,
    sin,
    -sin,
    cos,
    x + cx - cos * cx + sin * cy,
    y + cy - sin * cx - cos * cy,
  ]
}

/** The four corners of a node's box, in its parent's space. */
export function nodeCorners(transform: Transform): Point[] {
  const m = nodeMatrix(transform)
  const { width, height } = transform
  return [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: height },
    { x: 0, y: height },
  ].map((corner) => applyToPoint(m, corner))
}

export function boundsOfPoints(points: readonly Point[]): Rect {
  const xs = points.map((point) => point.x)
  const ys = points.map((point) => point.y)
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }
}

// ---------------------------------------------------------------------------
// Traversal

export type NodeEntry = {
  node: SceneNode
  /** Ancestor groups, outermost first. */
  parents: GroupNode[]
  /** Child indexes from the slide root down to this node. */
  path: number[]
}

export const isGroup = (node: SceneNode): node is GroupNode => node.type === 'group'

/** Any node that draws something itself: everything except groups. */
export type LeafNode =
  | Exclude<SceneNode, GroupNode>
  | (GroupNode & { frame: NonNullable<GroupNode['frame']> })

/** Depth-first, in document order: each group before its children. */
export function* walkNodes(
  root: readonly SceneNode[],
  parents: GroupNode[] = [],
  path: number[] = [],
): Generator<NodeEntry> {
  for (let index = 0; index < root.length; index += 1) {
    const node = root[index]!
    const entry = { node, parents, path: [...path, index] }
    yield entry
    if (isGroup(node)) yield* walkNodes(node.children, [...parents, node], entry.path)
  }
}

export function findNode(
  root: readonly SceneNode[],
  id: string,
): NodeEntry | undefined {
  for (const entry of walkNodes(root)) if (entry.node.id === id) return entry
  return undefined
}

/** Finds a node on any slide. */
export function findNodeInDocument(
  document: Pick<PresentationDocument, 'slides'>,
  id: string,
): (NodeEntry & { slide: Slide }) | undefined {
  for (const slide of document.slides) {
    const entry = findNode(slide.root, id)
    if (entry) return { ...entry, slide }
  }
  return undefined
}

/** Every leaf (non-group) node, depth-first. */
export function leafNodes(root: readonly SceneNode[]): SceneNode[] {
  return [...walkNodes(root)]
    .map((entry) => entry.node)
    .filter((node) => !isGroup(node))
}

// ---------------------------------------------------------------------------
// World and local space

/** Maps the parent space of the node at `entry` into world (slide) space. */
export function parentMatrix(entry: Pick<NodeEntry, 'parents'>): Matrix {
  return entry.parents.reduce<Matrix>(
    (matrix, group) => multiply(matrix, nodeMatrix(group.transform)),
    IDENTITY,
  )
}

/** Maps a node's own local space into world space. */
export function worldMatrix(entry: NodeEntry): Matrix {
  return multiply(parentMatrix(entry), nodeMatrix(entry.node.transform))
}

/** Converts a world point (for example a pointer) into the node's parent space, where its x/y live. */
export function worldToParent(entry: Pick<NodeEntry, 'parents'>, point: Point): Point {
  return applyToPoint(invert(parentMatrix(entry)), point)
}

/** Converts a world delta (for example a drag) into the node's parent space. */
export function worldDeltaToParent(
  entry: Pick<NodeEntry, 'parents'>,
  delta: Point,
): Point {
  return applyToVector(invert(parentMatrix(entry)), delta)
}

/** Axis-aligned world-space box of the node, for selection outlines, snapping and hit-testing. */
export function worldBounds(entry: NodeEntry): Rect {
  const m = worldMatrix(entry)
  const { width, height } = entry.node.transform
  return boundsOfPoints(
    [
      { x: 0, y: 0 },
      { x: width, y: 0 },
      { x: width, y: height },
      { x: 0, y: height },
    ].map((corner) => applyToPoint(m, corner)),
  )
}

/** Opacity after multiplying down the tree. */
export function worldOpacity(entry: NodeEntry): number {
  return entry.parents.reduce(
    (opacity, group) => opacity * group.transform.opacity,
    entry.node.transform.opacity,
  )
}

/** Hidden if the node or any ancestor is hidden. */
export function isEffectivelyVisible(entry: NodeEntry): boolean {
  return entry.node.visible && entry.parents.every((group) => group.visible)
}

/** Locked if the node or any ancestor is locked. */
export function isEffectivelyLocked(entry: NodeEntry): boolean {
  return entry.node.locked || entry.parents.some((group) => group.locked)
}

// ---------------------------------------------------------------------------
// Group geometry

/** Bounds of the children's (possibly rotated) boxes in the group's local space. */
export function childBounds(children: readonly SceneNode[]): Rect {
  return boundsOfPoints(children.flatMap((child) => nodeCorners(child.transform)))
}

/**
 * Makes a group's box fit its children exactly, with children's bounds
 * starting at (0, 0), without moving anything in world space. Works for
 * rotated groups: the rotation pivot (the box centre) moves with the box, so
 * the group's origin is corrected for that.
 */
export function normalizeGroup(group: GroupNode): GroupNode {
  if (group.frame) return group
  if (group.children.length === 0) return group
  const bounds = childBounds(group.children)
  const { x, y, width, height, rotation } = group.transform
  if (
    bounds.x === 0 &&
    bounds.y === 0 &&
    bounds.width === width &&
    bounds.height === height
  )
    return group

  // Solve M'(p - b) = M(p) for the new origin: (x', y') = (x, y) + (c - c') + R(b + c' - c).
  const c = { x: width / 2, y: height / 2 }
  const next = { x: bounds.width / 2, y: bounds.height / 2 }
  const offset = { x: bounds.x + next.x - c.x, y: bounds.y + next.y - c.y }
  const cos = Math.cos(radians(rotation))
  const sin = Math.sin(radians(rotation))
  return {
    ...group,
    transform: {
      ...group.transform,
      x: x + c.x - next.x + (cos * offset.x - sin * offset.y),
      y: y + c.y - next.y + (sin * offset.x + cos * offset.y),
      width: bounds.width,
      height: bounds.height,
    },
    children: group.children.map((child) =>
      bounds.x === 0 && bounds.y === 0
        ? child
        : {
            ...child,
            transform: {
              ...child.transform,
              x: child.transform.x - bounds.x,
              y: child.transform.y - bounds.y,
            },
          },
    ),
  }
}

// ---------------------------------------------------------------------------
// Structure-sharing updates

type RootUpdate = (root: SceneNode[]) => SceneNode[]

function updateSlideRoots(
  document: PresentationDocument,
  update: (slide: Slide) => SceneNode[],
): PresentationDocument {
  let changed = false
  const slides = document.slides.map((slide) => {
    const root = update(slide)
    if (root === slide.root) return slide
    changed = true
    return { ...slide, root }
  })
  return changed ? { ...document, slides } : document
}

/**
 * Replaces the node `id` wherever it is in the tree, re-normalizing every
 * ancestor group so their boxes stay fitted. Unchanged slides, siblings and
 * subtrees keep their identity, so history and memoized views can skip them.
 * Locked nodes, including descendants of locked groups, are left alone.
 */
export function updateNodeDeep(
  document: PresentationDocument,
  id: string,
  update: (node: SceneNode) => SceneNode,
): PresentationDocument {
  const visit = (nodes: SceneNode[]): SceneNode[] => {
    let changed = false
    const next = nodes.map((node) => {
      if (node.id === id) {
        if (node.locked) return node
        const updated = update(node)
        if (updated !== node) changed = true
        return updated
      }
      if (!isGroup(node) || node.locked) return node
      const children = visit(node.children)
      if (children === node.children) return node
      changed = true
      return children.length === 0 && !node.frame
        ? null
        : normalizeGroup({ ...node, children })
    })
    if (!changed) return nodes
    return next.filter((node): node is SceneNode => node !== null)
  }
  return updateSlideRoots(document, (slide) => visit(slide.root))
}

/** Runs `update` on the children array of `parentId`, or the slide root when `parentId` is null. */
function updateChildren(
  document: PresentationDocument,
  slideId: string,
  parentId: string | null,
  update: RootUpdate,
): PresentationDocument {
  return updateSlideRoots(document, (slide) => {
    if (slide.id !== slideId) return slide.root
    if (parentId === null) return update(slide.root)
    const visit = (nodes: SceneNode[]): SceneNode[] => {
      let changed = false
      const next = nodes.map((node) => {
        if (!isGroup(node)) return node
        if (node.id === parentId) {
          changed = true
          const children = update(node.children)
          return children.length === 0 && !node.frame
            ? null
            : normalizeGroup({ ...node, children })
        }
        const children = visit(node.children)
        if (children === node.children) return node
        changed = true
        return children.length === 0 && !node.frame
          ? null
          : normalizeGroup({ ...node, children })
      })
      return changed ? next.filter((node): node is SceneNode => node !== null) : nodes
    }
    return visit(slide.root)
  })
}

// ---------------------------------------------------------------------------
// Commands

export type GroupProps = { id: string; name?: string }

/**
 * Wraps sibling nodes in a new group without moving anything on screen. The
 * group takes the place of the first selected node, keeps the children in
 * their existing order, and takes the highest `zIndex` among them. Returns the
 * document unchanged if the ids are missing, not siblings, locked, or the
 * group id is already taken.
 */
export function groupNodes(
  document: PresentationDocument,
  slideId: string,
  nodeIds: readonly string[],
  props: GroupProps,
): PresentationDocument {
  const slide = document.slides.find((item) => item.id === slideId)
  if (!slide || nodeIds.length === 0 || findNode(slide.root, props.id)) return document
  const entries = nodeIds.map((id) => findNode(slide.root, id))
  if (entries.some((entry) => !entry || isEffectivelyLocked(entry))) return document
  const parentKey = (entry: NodeEntry) => entry.parents.at(-1)?.id ?? null
  const parentId = parentKey(entries[0]!)
  if (entries.some((entry) => parentKey(entry!) !== parentId)) return document

  const selected = new Set(nodeIds)
  return updateChildren(document, slideId, parentId, (siblings) => {
    const members = siblings.filter((node) => selected.has(node.id))
    const bounds = childBounds(members)
    const group: GroupNode = {
      id: props.id,
      type: 'group',
      name: props.name ?? 'Group',
      visible: true,
      locked: false,
      transform: {
        x: bounds.x,
        y: bounds.y,
        width: bounds.width,
        height: bounds.height,
        rotation: 0,
        opacity: 1,
        zIndex: Math.max(...members.map((node) => node.transform.zIndex)),
      },
      children: members.map((node) => ({
        ...node,
        transform: {
          ...node.transform,
          x: node.transform.x - bounds.x,
          y: node.transform.y - bounds.y,
        },
      })),
    }
    const firstIndex = siblings.findIndex((node) => selected.has(node.id))
    const rest = siblings.filter((node) => !selected.has(node.id))
    const insertAt = siblings
      .slice(0, firstIndex)
      .filter((node) => !selected.has(node.id)).length
    return [...rest.slice(0, insertAt), group, ...rest.slice(insertAt)]
  })
}

/**
 * Returns a child of a group as it would sit in the group's parent space:
 * position and rotation composed with the group's, opacity multiplied,
 * visibility and locking inherited. Children have no scale, so size is kept.
 */
export function bakeIntoParent(group: GroupNode, child: SceneNode): SceneNode {
  const m = nodeMatrix(group.transform)
  const { width, height } = child.transform
  const centre = applyToPoint(multiply(m, nodeMatrix(child.transform)), {
    x: width / 2,
    y: height / 2,
  })
  return {
    ...child,
    visible: child.visible && group.visible,
    locked: child.locked || group.locked,
    transform: {
      ...child.transform,
      x: centre.x - width / 2,
      y: centre.y - height / 2,
      rotation: group.transform.rotation + child.transform.rotation,
      opacity: group.transform.opacity * child.transform.opacity,
      zIndex: group.transform.zIndex,
    },
  }
}

/** Dissolves a group, placing its children in its parent without moving anything on screen. */
export function ungroupNode(
  document: PresentationDocument,
  groupId: string,
): PresentationDocument {
  const found = findNodeInDocument(document, groupId)
  if (!found || !isGroup(found.node) || found.parents.some((parent) => parent.locked))
    return document
  const group = found.node
  if (group.locked) return document
  // Tracks aimed at the dissolved group itself are dropped (ADR 0009).
  return pruneChangedSlides(
    document,
    updateChildren(
      document,
      found.slide.id,
      found.parents.at(-1)?.id ?? null,
      (siblings) =>
        siblings.flatMap((node) =>
          node.id === groupId
            ? group.children.map((child) => bakeIntoParent(group, child))
            : [node],
        ),
    ),
  )
}

/**
 * Scales a node's contents to a new box size. For groups, every descendant's
 * position and size scale with the group, and text scales its font size, letter
 * spacing and run metrics by the smaller of the two factors so it still fits.
 * Exact for unrotated children and uniform scaling; a rotated child under
 * non-uniform scaling keeps its rotation and scales its own box (no shear).
 */
export function scaleNode<T extends SceneNode>(node: T, size: Size): T {
  const sx = node.transform.width === 0 ? 1 : size.width / node.transform.width
  const sy = node.transform.height === 0 ? 1 : size.height / node.transform.height
  return scaleBy(node, sx, sy, false)
}

function scaleBy<T extends SceneNode>(
  node: T,
  sx: number,
  sy: number,
  scalePosition: boolean,
): T {
  const t = node.transform
  const transform: Transform = {
    ...t,
    x: scalePosition ? t.x * sx : t.x,
    y: scalePosition ? t.y * sy : t.y,
    width: t.width * sx,
    height: t.height * sy,
  }
  if (node.type === 'group') {
    return {
      ...node,
      transform,
      children: node.children.map((child) => scaleBy(child, sx, sy, true)),
    }
  }
  if (node.type === 'text') {
    return { ...scaleText(node, Math.min(sx, sy)), transform } as T
  }
  if (node.type === 'image' && node.backgroundFrame) {
    const backgroundTransform = node.backgroundFrame.transform
    return {
      ...node,
      transform,
      backgroundFrame: {
        ...node.backgroundFrame,
        transform: {
          ...backgroundTransform,
          x: scalePosition ? backgroundTransform.x * sx : backgroundTransform.x,
          y: scalePosition ? backgroundTransform.y * sy : backgroundTransform.y,
          width: backgroundTransform.width * sx,
          height: backgroundTransform.height * sy,
        },
      },
    } as T
  }
  return { ...node, transform }
}

function scaleText(node: TextNode, factor: number): TextNode {
  if (factor === 1) return node
  return {
    ...node,
    typography: {
      ...node.typography,
      fontSize: node.typography.fontSize * factor,
      letterSpacing: node.typography.letterSpacing * factor,
    },
    ...(node.runs
      ? {
          runs: node.runs.map((run) => ({
            ...run,
            style: {
              ...run.style,
              ...(run.style.fontSize === undefined
                ? {}
                : { fontSize: run.style.fontSize * factor }),
              ...(run.style.letterSpacing === undefined
                ? {}
                : { letterSpacing: run.style.letterSpacing * factor }),
            },
          })),
        }
      : {}),
  }
}

/** Resizes a group (or any node) to `size`, scaling a group's contents; see `scaleNode`. */
export function resizeGroup(
  document: PresentationDocument,
  id: string,
  size: Size,
): PresentationDocument {
  return updateNodeDeep(document, id, (node) => scaleNode(node, size))
}

// ---------------------------------------------------------------------------
// Flattening (continuity, export)

/**
 * Every visible leaf in world space, groups baked away: position and rotation
 * composed, opacity multiplied, hidden subtrees dropped. Top-level leaves come
 * back unchanged (same objects). Leaves inside a group take the group's
 * stacking slot with a fractional `zIndex`, so painting order is preserved
 * when sorted by `zIndex`.
 */
export function flattenScene(root: readonly SceneNode[]): LeafNode[] {
  const leaves: LeafNode[] = []
  for (const node of root) {
    if (!node.visible) continue
    if (!isGroup(node)) {
      leaves.push(node)
      continue
    }
    if (node.frame) {
      leaves.push(node as GroupNode & { frame: NonNullable<GroupNode['frame']> })
      continue
    }
    const inner = flattenGroup(node)
    inner.forEach((leaf, index) => {
      leaves.push({
        ...leaf,
        transform: {
          ...leaf.transform,
          zIndex: node.transform.zIndex + (index + 1) / (inner.length + 1),
        },
      })
    })
  }
  return leaves
}

/** Leaves of a group in the group's parent space, in painting order. */
function flattenGroup(group: GroupNode): LeafNode[] {
  const ordered = group.children
    .map((child, index) => ({ child, index }))
    .filter(({ child }) => child.visible)
    .sort(
      (a, b) =>
        a.child.transform.zIndex - b.child.transform.zIndex || a.index - b.index,
    )
  return ordered.flatMap(({ child }) => {
    const baked = bakeIntoParent(group, child)
    if (!isGroup(baked)) return [baked as LeafNode]
    if (baked.frame)
      return [baked as GroupNode & { frame: NonNullable<GroupNode['frame']> }]
    return flattenGroup(baked)
  })
}

// ---------------------------------------------------------------------------
// Timelines follow structure (ADR 0009)

/**
 * Drops tracks whose target is no longer on the slide and renumbers on-click
 * steps to 1…n, keeping their order, so the saved timeline stays valid.
 * Returns the slide unchanged when nothing needs pruning.
 */
export function pruneTimeline(slide: Slide): Slide {
  if (!slide.timeline) return slide
  const ids = new Set([...walkNodes(slide.root)].map((entry) => entry.node.id))
  const kept = slide.timeline.tracks.filter((track) => ids.has(track.targetNodeId))
  const sequences = [
    ...new Set(
      kept.flatMap((track) =>
        track.trigger.type === 'on-click' ? [track.trigger.sequence] : [],
      ),
    ),
  ].sort((a, b) => a - b)
  const renumber = new Map(sequences.map((sequence, index) => [sequence, index + 1]))
  const resequenced = sequences.some((sequence, index) => sequence !== index + 1)
  if (kept.length === slide.timeline.tracks.length && !resequenced) return slide
  return {
    ...slide,
    timeline: {
      ...slide.timeline,
      tracks: kept.map((track) =>
        track.trigger.type === 'on-click' &&
        renumber.get(track.trigger.sequence) !== track.trigger.sequence
          ? {
              ...track,
              trigger: {
                ...track.trigger,
                sequence: renumber.get(track.trigger.sequence)!,
              },
            }
          : track,
      ),
    },
  }
}

/** Prunes the timelines of slides that an edit replaced; unchanged slides keep their identity. */
function pruneChangedSlides(
  before: PresentationDocument,
  after: PresentationDocument,
): PresentationDocument {
  if (before === after) return after
  let changed = false
  const slides = after.slides.map((slide, index) => {
    if (slide === before.slides[index]) return slide
    const pruned = pruneTimeline(slide)
    if (pruned !== slide) changed = true
    return pruned
  })
  return changed ? { ...after, slides } : after
}

// ---------------------------------------------------------------------------
// Structure editing (layers panel, delete, drag in and out of groups)

/**
 * Removes nodes anywhere in the tree. A group left empty is removed too
 * (ADR 0008 allows no empty groups); other ancestors are refitted. Locked
 * nodes, and nodes inside locked groups, are kept.
 */
export function removeNodes(
  document: PresentationDocument,
  ids: readonly string[],
): PresentationDocument {
  return pruneChangedSlides(document, removeWithoutPruning(document, ids))
}

/** Removal without timeline pruning, for moves where the node comes straight back. */
function removeWithoutPruning(
  document: PresentationDocument,
  ids: readonly string[],
): PresentationDocument {
  const doomed = new Set(ids)
  const visit = (nodes: SceneNode[]): SceneNode[] => {
    let changed = false
    const next: SceneNode[] = []
    for (const node of nodes) {
      if (doomed.has(node.id) && !node.locked) {
        changed = true
        continue
      }
      if (isGroup(node) && !node.locked) {
        const children = visit(node.children)
        if (children !== node.children) {
          changed = true
          if (children.length > 0 || node.frame) {
            next.push(normalizeGroup({ ...node, children }))
          }
          continue
        }
      }
      next.push(node)
    }
    return changed ? next : nodes
  }
  return updateSlideRoots(document, (slide) => visit(slide.root))
}

/**
 * Moves a node to `toIndex` among its siblings (0 = back) and renumbers the
 * siblings' `zIndex` to match, since stacking follows `zIndex` first.
 */
export function reorderNode(
  document: PresentationDocument,
  id: string,
  toIndex: number,
): PresentationDocument {
  const found = findNodeInDocument(document, id)
  if (!found || isEffectivelyLocked(found)) return document
  return updateChildren(
    document,
    found.slide.id,
    found.parents.at(-1)?.id ?? null,
    (siblings) => {
      const ordered = paintOrdered(siblings)
      const from = ordered.findIndex((node) => node.id === id)
      const to = Math.max(0, Math.min(ordered.length - 1, Math.round(toIndex)))
      if (
        from === to &&
        ordered.every((node, index) => node.transform.zIndex === index)
      )
        return siblings
      const moved = [...ordered]
      const [node] = moved.splice(from, 1)
      moved.splice(to, 0, node!)
      return moved.map((item, index) =>
        item.transform.zIndex === index
          ? item
          : { ...item, transform: { ...item.transform, zIndex: index } },
      )
    },
  )
}

/** Siblings back to front: by `zIndex`, then document order. */
export function paintOrdered<T extends SceneNode>(nodes: readonly T[]): T[] {
  return nodes
    .map((node, index) => ({ node, index }))
    .sort(
      (a, b) => a.node.transform.zIndex - b.node.transform.zIndex || a.index - b.index,
    )
    .map(({ node }) => node)
}

/**
 * Moves a node into another group (or to the slide root with `null`) on the
 * same slide, without moving it on screen. Position and rotation are
 * re-expressed in the new parent's space; opacity is divided by the new
 * ancestors' opacity so the result looks the same (capped at 1). The node
 * lands on top of its new siblings. Refuses locked nodes or targets, other
 * slides, and moving a group into itself or its own descendant.
 */
export function reparentNode(
  document: PresentationDocument,
  id: string,
  newParentId: string | null,
): PresentationDocument {
  const found = findNodeInDocument(document, id)
  if (!found || isEffectivelyLocked(found)) return document
  if ((found.parents.at(-1)?.id ?? null) === newParentId) return document
  if (newParentId !== null) {
    const target = findNode(found.slide.root, newParentId)
    if (!target || !isGroup(target.node) || isEffectivelyLocked(target)) return document
    if (newParentId === id || target.parents.some((parent) => parent.id === id))
      return document
  }

  const world = worldMatrix(found)
  const worldAlpha = worldOpacity(found)
  const { width, height } = found.node.transform
  const worldCentre = applyToPoint(world, { x: width / 2, y: height / 2 })
  const worldRotation = (Math.atan2(world[1], world[0]) * 180) / Math.PI

  // Remove without pruning: the node comes straight back, and its tracks with it.
  const removed = removeWithoutPruning(document, [id])
  const slide = removed.slides.find((item) => item.id === found.slide.id)!
  const parentEntry = newParentId === null ? null : findNode(slide.root, newParentId)
  if (newParentId !== null && !parentEntry) return document // the target dissolved when emptied
  const toParent = parentEntry ? worldMatrix(parentEntry) : IDENTITY
  const parentAlpha = parentEntry ? worldOpacity(parentEntry) : 1
  const parentRotation = (Math.atan2(toParent[1], toParent[0]) * 180) / Math.PI
  const centre = applyToPoint(invert(toParent), worldCentre)

  // Prune at the end: the moved node is back with its tracks, but a group it
  // emptied may have dissolved.
  const moved = updateChildren(removed, slide.id, newParentId, (siblings) => [
    ...siblings,
    {
      ...found.node,
      transform: {
        ...found.node.transform,
        x: centre.x - width / 2,
        y: centre.y - height / 2,
        rotation: worldRotation - parentRotation,
        opacity:
          parentAlpha === 0
            ? found.node.transform.opacity
            : Math.min(1, worldAlpha / parentAlpha),
        zIndex: Math.max(-1, ...siblings.map((node) => node.transform.zIndex)) + 1,
      },
    },
  ])
  return pruneChangedSlides(document, moved)
}

// ---------------------------------------------------------------------------
// Selection

function containsPoint(entry: NodeEntry, point: Point): boolean {
  const local = applyToPoint(invert(worldMatrix(entry)), point)
  const { width, height } = entry.node.transform
  return local.x >= 0 && local.y >= 0 && local.x <= width && local.y <= height
}

/** True if any visible leaf under (or at) `entry` contains the point; groups have no surface of their own. */
function hitsVisibleLeaf(entry: NodeEntry, point: Point): boolean {
  if (!entry.node.visible) return false
  if (!isGroup(entry.node)) return containsPoint(entry, point)
  const parents = [...entry.parents, entry.node]
  return entry.node.children.some((child, index) =>
    hitsVisibleLeaf({ node: child, parents, path: [...entry.path, index] }, point),
  )
}

/**
 * What a click at `point` (slide coordinates) selects, following ADR 0008:
 * outside any group, a click on a grouped element selects the outermost
 * group; after entering groups (`activeGroupPath`, outermost first), it
 * selects among the innermost group's children. Rotation is respected, the
 * topmost hit wins, hidden nodes are skipped, and locked nodes are skipped
 * unless `includeLocked`. Returns null when nothing at that level was hit, so
 * the editor can step out of the group.
 */
export function hitTestNode(
  root: readonly SceneNode[],
  point: Point,
  activeGroupPath: readonly string[] = [],
  options: { includeLocked?: boolean } = {},
): string | null {
  let level: readonly SceneNode[] = root
  let parents: GroupNode[] = []
  let path: number[] = []
  for (const groupId of activeGroupPath) {
    const index = level.findIndex((node) => node.id === groupId)
    const group = level[index]
    if (!group || !isGroup(group)) break
    parents = [...parents, group]
    path = [...path, index]
    level = group.children
  }
  const candidates = paintOrdered(
    level.map((node, index) => ({ ...node, __index: index })),
  )
  for (let i = candidates.length - 1; i >= 0; i -= 1) {
    const { __index, ...node } = candidates[i] as SceneNode & { __index: number }
    const entry: NodeEntry = {
      node: node as SceneNode,
      parents,
      path: [...path, __index],
    }
    if (!options.includeLocked && isEffectivelyLocked(entry)) continue
    if (hitsVisibleLeaf(entry, point)) return node.id
  }
  return null
}

/** The world-space box around several nodes, for a multi-selection outline. */
export function selectionBounds(
  root: readonly SceneNode[],
  ids: readonly string[],
): Rect | null {
  const corners = ids.flatMap((id) => {
    const entry = findNode(root, id)
    if (!entry) return []
    const b = worldBounds(entry)
    return [
      { x: b.x, y: b.y },
      { x: b.x + b.width, y: b.y + b.height },
    ]
  })
  return corners.length ? boundsOfPoints(corners) : null
}

// ---------------------------------------------------------------------------
// Animation poses (ADR 0009)

/** Properties whose keyframes are offsets from the authored value; all others are absolute. */
const OFFSET_PROPERTIES = new Set<AnimatableProperty>(['x', 'y', 'rotation'])

const firstKeyframe = (track: AnimationTrack) => track.keyframes[0]?.value

/**
 * The slide as it looks at `timeMs` of its timeline, given the click times so
 * far. A pure copy: the saved slide is never changed. x, y and rotation
 * keyframes are offsets from the authored transform; scale keyframes multiply
 * authored scale (which defaults to 1); opacity is absolute. A track that
 * hasn't started yet, such as one waiting for a click, shows its first
 * keyframe. Tracks apply in order, so the last one wins for a shared property.
 * Missing targets are skipped. Locked nodes still animate, and groups are not
 * refitted, so animating one child never moves its siblings. Untouched slides
 * and subtrees keep their identity.
 */
export function poseSlide(
  slide: Slide,
  timeMs: number,
  schedule: TimelineSchedule = { clickTimes: [] },
  phase: AnimationPhase = 'enter',
): Slide {
  const tracks = slide.timeline?.tracks ?? []
  if (tracks.length === 0) return slide
  const starts = resolveTimelineStartTimes(slide.timeline, schedule, phase)
  const values = new Map<string, Partial<Record<AnimatableProperty, number>>>()
  for (const track of tracks) {
    if ((track.phase ?? 'enter') !== phase) continue
    if (
      phase === 'exit' &&
      track.trigger.type !== 'with-previous' &&
      track.trigger.type !== 'after-previous'
    )
      continue
    const start = starts[track.id]
    const value =
      start === undefined
        ? firstKeyframe(track)
        : (evaluateAnimationTrack(track, Math.max(0, timeMs - start)) ??
          firstKeyframe(track))
    if (value === undefined || !Number.isFinite(value)) continue
    const props = values.get(track.targetNodeId) ?? {}
    props[track.property] = value
    values.set(track.targetNodeId, props)
  }
  if (values.size === 0) return slide

  const visit = (nodes: SceneNode[]): SceneNode[] => {
    let changed = false
    const next = nodes.map((node) => {
      let posed = node
      const props = values.get(node.id)
      if (props) {
        const transform = { ...node.transform }
        for (const [property, value] of Object.entries(props) as [
          AnimatableProperty,
          number,
        ][]) {
          if (property === 'scale') {
            transform.scale = (node.transform.scale ?? 1) * value
          } else {
            transform[property] = OFFSET_PROPERTIES.has(property)
              ? node.transform[property] + value
              : value
          }
        }
        posed = { ...node, transform }
      }
      if (isGroup(posed)) {
        const children = visit(posed.children)
        if (children !== posed.children) posed = { ...posed, children }
      }
      if (posed !== node) changed = true
      return posed
    })
    return changed ? next : nodes
  }
  const root = visit(slide.root)
  return root === slide.root ? slide : { ...slide, root }
}

/** Number of click steps on a slide: on-click sequences run 1…n. */
export function clickStepCount(slide: Slide): number {
  const sequences = new Set(
    (slide.timeline?.tracks ?? []).flatMap((track) =>
      (track.phase ?? 'enter') === 'enter' && track.trigger.type === 'on-click'
        ? [track.trigger.sequence]
        : [],
    ),
  )
  return sequences.size
}

/** When the last scheduled track finishes, in timeline milliseconds (0 if nothing is scheduled). */
export function timelineEnd(
  slide: Slide,
  schedule: TimelineSchedule = { clickTimes: [] },
  phase: AnimationPhase = 'enter',
): number {
  const tracks = slide.timeline?.tracks ?? []
  if (tracks.length === 0) return 0
  const starts = resolveTimelineStartTimes(slide.timeline, schedule, phase)
  return tracks.reduce((end, track) => {
    if ((track.phase ?? 'enter') !== phase) return end
    const start = starts[track.id]
    return start === undefined
      ? end
      : Math.max(end, start + track.delayMs + track.durationMs)
  }, 0)
}

/** The slide once every click step has fired and every track has finished. */
export function settledPose(slide: Slide): Slide {
  const schedule = {
    clickTimes: Array.from({ length: clickStepCount(slide) }, () => 0),
  }
  return poseSlide(slide, timelineEnd(slide, schedule), schedule)
}
