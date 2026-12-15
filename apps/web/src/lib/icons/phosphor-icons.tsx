import type { Icon, IconWeight } from '@phosphor-icons/react'
import { renderToStaticMarkup } from 'react-dom/server'

export type PhosphorWeight = Extract<IconWeight, 'regular' | 'fill' | 'duotone'>

export type PhosphorIconEntry = {
  name: string
  Icon: Icon
}

export function renderPhosphorSvg(icon: PhosphorIconEntry, weight: PhosphorWeight) {
  const markup = renderToStaticMarkup(
    <icon.Icon color="#282925" size={256} weight={weight} aria-hidden="true" />,
  )
  return markup.includes('xmlns=')
    ? markup
    : markup.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')
}
