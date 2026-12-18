import themes from '../themes/index.js'

export { themes }
export const defaultTheme = 'common-wealth'

export function themeColors(name) {
  return themes[name ?? defaultTheme]?.colors ?? {}
}

export function isColor(value, theme) {
  return Object.hasOwn(themeColors(theme), value) || /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value)
}

export function color(value, theme) {
  return Object.hasOwn(themeColors(theme), value) ? themeColors(theme)[value] : value
}

export function resolveColors(config) {
  for (const layer of config.layers) {
    if (layer.style?.color) layer.style.color = color(layer.style.color, config.theme)
    if (layer.colorBy) {
      for (const key in layer.colorBy.map) layer.colorBy.map[key] = color(layer.colorBy.map[key], config.theme)
      if (layer.colorBy.default) layer.colorBy.default = color(layer.colorBy.default, config.theme)
    }
  }
}
