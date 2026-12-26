/**
 * Draws public/email/kofa-moves.gif: the shapes of the Kofa mark rearrange like
 * a Smart move, once, and settle back into the mark. The first and last frames
 * are the finished picture, for mail apps that don't play animations.
 * Needs ffmpeg. Run it with `pnpm email:art`.
 */
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
import { Resvg } from '@resvg/resvg-js'

const WIDTH = 972
const HEIGHT = 390
const FPS = 25
const MOVE = 0.8
const HOLD = 0.45

// panel: x y width height · circle: x y radius · bars: x y width of each
const MARK = {
  panel: [560, 0, 412, 390],
  circle: [766, 150, 74],
  bars: [92, 206, 214, 92, 262, 138],
}
const SUNRISE = {
  panel: [0, 262, 972, 128],
  circle: [268, 262, 128],
  bars: [610, 84, 270, 610, 140, 176],
}
const MOON = {
  panel: [0, 0, 300, 390],
  circle: [300, 195, 104],
  bars: [530, 150, 300, 530, 206, 196],
}
const STEPS = [MARK, SUNRISE, MOON, MARK]

const ease = (t) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2)
const between = (from, to, t) => from.map((value, i) => value + (to[i] - value) * t)

function frame(time) {
  const step = Math.min(STEPS.length - 2, Math.floor(time / (HOLD + MOVE)))
  const progress = Math.max(0, (time - step * (HOLD + MOVE) - HOLD) / MOVE)
  // The parts set off one after another, so the move reads as a sequence.
  const at = (delay) => ease(Math.min(1, Math.max(0, (progress - delay) / 0.76)))
  const [from, to] = [STEPS[step], STEPS[step + 1]]
  const [px, py, pw, ph] = between(from.panel, to.panel, at(0))
  const [cx, cy, r] = between(from.circle, to.circle, at(0.12))
  const [ax, ay, aw, bx, by, bw] = between(from.bars, to.bars, at(0.24))
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
    <rect width="${WIDTH}" height="${HEIGHT}" fill="#e9dfcd"/>
    <rect x="${px}" y="${py}" width="${pw}" height="${ph}" fill="#d5a17f"/>
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="#a45139"/>
    <rect x="${ax}" y="${ay}" width="${aw}" height="34" rx="17" fill="#282925"/>
    <rect x="${bx}" y="${by}" width="${bw}" height="34" rx="17" fill="#945b40"/>
  </svg>`
}

const output = fileURLToPath(new URL('../public/email/kofa-moves.gif', import.meta.url))
const filter =
  'split[a][b];[a]palettegen=max_colors=24:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle'
const args = `-v error -y -f image2pipe -framerate ${FPS} -c:v png -i - -vf ${filter} -loop -1`
const ffmpeg = spawn('ffmpeg', [...args.split(' '), output], {
  stdio: ['pipe', 'inherit', 'inherit'],
})
const frames = Math.round((STEPS.length - 1) * (HOLD + MOVE) * FPS)
for (let i = 0; i <= frames; i++)
  if (!ffmpeg.stdin.write(new Resvg(frame(i / FPS)).render().asPng()))
    await once(ffmpeg.stdin, 'drain')
ffmpeg.stdin.end()
const [status] = await once(ffmpeg, 'close')
process.exitCode = status ?? 1
