import assert from 'node:assert/strict'
import test from 'node:test'
import { hotkeyParts } from '../../src/lib/hotkey-parts.ts'

test('hotkeys split into one key per cap, in a consistent case', () => {
  assert.deepEqual(hotkeyParts('Mod+Shift+G'), ['Mod', 'Shift', 'G'])
  assert.deepEqual(hotkeyParts('mod+shift+z'), ['Mod', 'Shift', 'Z'])
  assert.deepEqual(hotkeyParts('Mod+='), ['Mod', '='])
  assert.deepEqual(hotkeyParts('Delete'), ['Delete'])
  assert.deepEqual(hotkeyParts('Mod++'), ['Mod', '+'])
})
