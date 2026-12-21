export type TemplateValues = Record<string, string | number>

/**
 * Mengganti placeholder {nama} pada template kamus.
 * Contoh: interpolate('Total {count} posisi', { count: 6 }) → 'Total 6 posisi'.
 */
export function interpolate(template: string, values: TemplateValues = {}): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    if (!(key in values)) return match
    return String(values[key])
  })
}
