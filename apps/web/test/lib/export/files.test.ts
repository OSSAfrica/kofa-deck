import assert from 'node:assert/strict'
import test from 'node:test'
import { unzipSync } from 'fflate'
import {
  safeFileName,
  slideImageName,
  zipFiles,
} from '../../../src/lib/export/files.ts'

test('titles become safe, readable file names', () => {
  assert.equal(safeFileName('Q3 / Q4: plan?'), 'Q3 Q4 plan')
  assert.equal(safeFileName('   '), 'Presentation')
  assert.equal(safeFileName('..hidden'), 'hidden')
  assert.equal(safeFileName('a'.repeat(200)).length, 80)
})

test('slide images are numbered so they sort in order', () => {
  assert.equal(slideImageName(2, 12, 'Our plan'), '03 Our plan.png')
  assert.equal(slideImageName(0, 120, ''), '001 Slide 1.png')
  assert.equal(slideImageName(0, 3, 'Make ideas visible.'), '01 Make ideas visible.png')
})

test('the ZIP holds every file, and repeated names get a number', () => {
  const zip = zipFiles([
    { name: '01 Intro.png', bytes: new Uint8Array([1, 2]) },
    { name: '01 Intro.png', bytes: new Uint8Array([3]) },
  ])
  const back = unzipSync(zip)
  assert.deepEqual(Object.keys(back).sort(), ['01 Intro (2).png', '01 Intro.png'])
  assert.deepEqual([...back['01 Intro.png']!], [1, 2])
})
