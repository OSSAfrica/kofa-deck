/** "Mod+Shift+G" → ["Mod", "Shift", "G"]; a literal "+" key survives ("Mod++"). */
export function hotkeyParts(hotkey: string): string[] {
  const parts = hotkey.split('+')
  const keys: string[] = []
  for (let index = 0; index < parts.length; index += 1) {
    const part = parts[index]!
    if (part === '' && index === parts.length - 1 && keys.length > 0) keys.push('+')
    else if (part !== '')
      keys.push(part.length === 1 ? part.toUpperCase() : capitalise(part))
  }
  return keys
}

const capitalise = (word: string) =>
  word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
