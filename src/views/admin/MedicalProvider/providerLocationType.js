// Which list a medical provider belongs to on the Medical request form.
// Shared by the provider admin page and the Medical form so they can never
// disagree again (they used to: the form treated codes 49–51 as Addis Ababa,
// the selected-value check did not).

export const PROVIDER_LOCATION_TYPES = [
  { key: 'addis_ababa', label: 'Addis Ababa' },
  { key: 'outside_addis', label: 'Outside Addis Ababa' },
]

const KEYS = PROVIDER_LOCATION_TYPES.map((t) => t.key)

export const hasStoredLocationType = (provider) =>
  !!provider && KEYS.includes(provider.location_type)

// Before providers carried a type, Addis Ababa was "short code 1–36 or 49–51".
// That rule now only covers providers saved before the field existed, until an
// admin stores their type.
const legacyLocationType = (shortCode) => {
  const n = parseInt(shortCode, 10)
  return !Number.isNaN(n) && ((n >= 1 && n <= 36) || n === 49 || n === 50 || n === 51)
    ? 'addis_ababa'
    : 'outside_addis'
}

export const providerLocationType = (provider) =>
  hasStoredLocationType(provider)
    ? provider.location_type
    : legacyLocationType(provider && provider.short_code)

export const locationTypeLabel = (key) => {
  const type = PROVIDER_LOCATION_TYPES.find((t) => t.key === key)
  return type ? type.label : ''
}
