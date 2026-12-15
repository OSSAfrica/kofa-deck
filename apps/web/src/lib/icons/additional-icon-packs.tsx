import type { ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

export type CatalogIconComponent = ComponentType<any>

export type CatalogIcon = {
  name: string
  Icon: CatalogIconComponent
}

export function renderCatalogIconSvg(
  icon: CatalogIcon,
  style: {
    weight?: 'Outline' | 'Filled'
    stroke?: number
    strokeWidth?: number
  } = {},
) {
  const markup = renderToStaticMarkup(
    <icon.Icon color="#282925" size={256} {...style} aria-hidden="true" />,
  )
  return markup.includes('xmlns=')
    ? markup
    : markup.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')
}
