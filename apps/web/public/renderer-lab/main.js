const initialScene = {
  id: 'cover-study',
  width: 1920,
  height: 1080,
  nodes: [
    {
      id: 'kicker',
      type: 'text',
      text: 'KOFA DECK  /  CREATIVE ENGINE LAB',
      x: 146,
      y: 184,
      width: 410,
      height: 22,
      style: { fontSize: 24, color: '#945b40' },
    },
    {
      id: 'headline',
      type: 'text',
      text: 'Make ideas\nvisible.',
      x: 140,
      y: 300,
      width: 780,
      height: 230,
      style: { fontSize: 112, color: '#292a23' },
    },
    {
      id: 'caption',
      type: 'text',
      text: 'A canvas for the thoughts\nthat move us forward.',
      x: 149,
      y: 610,
      width: 380,
      height: 78,
      style: { fontSize: 28, color: '#5f5c51' },
    },
    {
      id: 'shape',
      type: 'shape',
      shape: 'circle',
      x: 1435,
      y: 300,
      width: 210,
      height: 210,
      style: { color: '#c77d5c' },
    },
    {
      id: 'folio',
      type: 'text',
      text: '01  /  12',
      x: 1610,
      y: 900,
      width: 160,
      height: 28,
      style: { fontSize: 24, color: '#f6ede2' },
    },
  ],
}

let scene = structuredClone(initialScene)
let selectedId = 'headline'
let renderer = 'dom'
const stage = document.querySelector('#stage')
const objectList = document.querySelector('#objectList')
const labels = {
  kicker: 'Eyebrow',
  headline: 'Headline',
  caption: 'Caption',
  shape: 'Accent circle',
  folio: 'Slide number',
}
const symbols = { text: 'T', shape: '◯' }
const scale = () => stage.clientWidth / scene.width

function render() {
  stage.replaceChildren()
  stage.classList.toggle('svg-mode', renderer === 'svg')
  if (renderer === 'svg') renderSvg()
  else renderDom()
  renderInspector()
}

function renderDom() {
  for (const node of scene.nodes) {
    const el = document.createElement('div')
    el.className = `scene-item ${node.id === selectedId ? 'selected' : ''} ${node.type === 'shape' ? 'scene-circle' : `scene-${node.id}`}`
    el.dataset.id = node.id
    el.style.left = `${(node.x / scene.width) * 100}%`
    el.style.top = `${(node.y / scene.height) * 100}%`
    el.style.width = `${(node.width / scene.width) * 100}%`
    el.style.height = `${(node.height / scene.height) * 100}%`
    if (node.type === 'text') {
      el.textContent = node.text
      el.style.fontSize = `calc(${node.style.fontSize} / ${scene.width} * 100cqw)`
      el.style.color = node.style.color
      if (node.id === 'kicker') {
        el.style.fontFamily = 'var(--mono)'
        el.style.letterSpacing = '.2em'
      }
      if (node.id === 'headline') {
        el.style.fontFamily = "'Newsreader', serif"
        el.style.lineHeight = '.96'
        el.style.letterSpacing = '-.035em'
      }
      if (node.id === 'caption') {
        el.style.fontFamily = "'DM Sans', sans-serif"
        el.style.lineHeight = '1.5'
      }
      if (node.id === 'folio') {
        el.style.fontFamily = 'var(--mono)'
      }
    }
    el.addEventListener('pointerdown', startDrag)
    stage.append(el)
  }
}

function renderSvg() {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('class', 'svg-renderer')
  svg.setAttribute('viewBox', `0 0 ${scene.width} ${scene.height}`)
  svg.setAttribute('preserveAspectRatio', 'none')
  const bg = document.createElementNS(ns, 'rect')
  bg.setAttribute('width', scene.width)
  bg.setAttribute('height', scene.height)
  bg.setAttribute('fill', '#e9dfcd')
  svg.append(bg)
  const split = document.createElementNS(ns, 'path')
  split.setAttribute(
    'd',
    `M ${scene.width * 0.56} 0 H ${scene.width} V ${scene.height} H ${scene.width * 0.56} Z`,
  )
  split.setAttribute('fill', '#d5a17f')
  svg.append(split)
  for (const node of scene.nodes) {
    const group = document.createElementNS(ns, 'g')
    group.setAttribute('class', `svg-item ${node.id === selectedId ? 'selected' : ''}`)
    group.dataset.id = node.id
    if (node.type === 'shape') {
      const circle = document.createElementNS(ns, 'circle')
      circle.setAttribute('cx', node.x + node.width / 2)
      circle.setAttribute('cy', node.y + node.height / 2)
      circle.setAttribute('r', node.width / 2)
      circle.setAttribute('fill', node.style.color)
      circle.setAttribute('style', 'mix-blend-mode:multiply')
      group.append(circle)
    } else {
      const text = document.createElementNS(ns, 'text')
      text.setAttribute('x', node.x)
      text.setAttribute('y', node.y + node.style.fontSize)
      text.setAttribute('fill', node.style.color)
      const kicker = node.id === 'kicker',
        headline = node.id === 'headline',
        folio = node.id === 'folio'
      text.setAttribute(
        'font-family',
        kicker || folio
          ? 'DM Mono, monospace'
          : headline
            ? 'Newsreader, serif'
            : 'DM Sans, sans-serif',
      )
      text.setAttribute('font-size', node.style.fontSize)
      if (headline) {
        text.setAttribute('font-weight', '500')
        text.setAttribute('letter-spacing', '-4')
      }
      if (kicker) text.setAttribute('letter-spacing', '4')
      if (node.id === 'caption') text.setAttribute('font-size', 28)
      for (const [i, line] of node.text.split('\n').entries()) {
        const tspan = document.createElementNS(ns, 'tspan')
        tspan.textContent = line
        tspan.setAttribute('x', node.x)
        tspan.setAttribute(
          'dy',
          i === 0 ? 0 : node.style.fontSize * (headline ? 0.96 : 1.5),
        )
        text.append(tspan)
      }
      group.append(text)
    }
    const outline = document.createElementNS(ns, 'rect')
    outline.setAttribute('class', 'selection-outline')
    outline.setAttribute('x', node.x - 9)
    outline.setAttribute('y', node.y - 9)
    outline.setAttribute('width', node.width + 18)
    outline.setAttribute('height', node.height + 18)
    group.append(outline)
    if (node.id === selectedId) {
      const handle = document.createElementNS(ns, 'rect')
      handle.setAttribute('class', 'svg-handle')
      handle.setAttribute('x', node.x + node.width + 5)
      handle.setAttribute('y', node.y + node.height + 5)
      handle.setAttribute('width', 12)
      handle.setAttribute('height', 12)
      group.append(handle)
    }
    group.addEventListener('pointerdown', startDrag)
    svg.append(group)
  }
  stage.append(svg)
}

function renderInspector() {
  objectList.replaceChildren()
  for (const node of scene.nodes) {
    const row = document.createElement('button')
    row.className = `object-row ${node.id === selectedId ? 'selected' : ''}`
    const swatch = document.createElement('span')
    swatch.className = 'object-swatch'
    swatch.textContent = symbols[node.type]
    const name = document.createElement('span')
    name.className = 'node-name'
    name.textContent = labels[node.id] || node.id
    const id = document.createElement('code')
    id.textContent = node.id
    row.append(swatch, name, id)
    row.addEventListener('click', () => {
      selectedId = node.id
      render()
    })
    objectList.append(row)
  }
  const selected = scene.nodes.find((node) => node.id === selectedId)
  document.querySelector('#objectId').textContent = selected.id
  document.querySelector('#posX').value = selected.x
  document.querySelector('#posY').value = selected.y
  document.querySelector('#sceneJson').textContent = JSON.stringify(scene, null, 2)
}

function startDrag(event) {
  const target = event.currentTarget
  const id = target.dataset.id
  selectedId = id
  const node = scene.nodes.find((item) => item.id === id)
  const startX = event.clientX,
    startY = event.clientY,
    x = node.x,
    y = node.y
  target.setPointerCapture(event.pointerId)
  target.onpointermove = (move) => {
    const s = scale()
    node.x = Math.max(
      0,
      Math.min(scene.width - node.width, Math.round(x + (move.clientX - startX) / s)),
    )
    node.y = Math.max(
      0,
      Math.min(scene.height - node.height, Math.round(y + (move.clientY - startY) / s)),
    )
    // Update position in place so dragging remains attached to the pointer.
    if (renderer === 'dom') {
      target.style.left = `${(node.x / scene.width) * 100}%`
      target.style.top = `${(node.y / scene.height) * 100}%`
    } else {
      target.setAttribute('transform', `translate(${node.x - x} ${node.y - y})`)
    }
    renderInspector()
  }
  target.onpointerup = () => {
    target.onpointermove = null
    target.onpointerup = null
    render()
  }
}

for (const input of ['posX', 'posY'])
  document.querySelector(`#${input}`).addEventListener('change', (event) => {
    const node = scene.nodes.find((item) => item.id === selectedId)
    node[input === 'posX' ? 'x' : 'y'] = Math.max(
      0,
      Math.min(scene.width, Number(event.target.value) || 0),
    )
    render()
  })
document.querySelectorAll('[data-renderer]').forEach((button) =>
  button.addEventListener('click', () => {
    renderer = button.dataset.renderer
    document
      .querySelectorAll('[data-renderer]')
      .forEach((item) => item.classList.toggle('selected', item === button))
    document.querySelector('#rendererLabel').textContent =
      renderer === 'dom' ? 'HTML renderer' : 'SVG renderer'
    render()
  }),
)
document.querySelector('#resetButton').addEventListener('click', () => {
  scene = structuredClone(initialScene)
  selectedId = 'headline'
  render()
})
render()
