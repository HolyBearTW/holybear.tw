export const MANUAL_APPEARANCE_KEY = 'holybear-appearance-manual'

// Keep this self-contained. The head script runs the same function before Vue loads.
// null leaves VitePress (or the Halloween lock) in control.
export function resolveVillageAppearance(
  theme: string,
  weather: string | null,
  now: Date,
  manual: boolean,
  leavingVillage = false,
): boolean | null {
  if (manual || theme === 'halloween') return null
  if (theme === 'mapleforest' || theme === 'henesys') {
    if (weather === 'starry') return true
    if (weather === 'sunny' || weather === 'sunset' || weather === 'clear') return false
  } else if (theme !== 'uponthesky') {
    return leavingVillage ? false : null
  }

  const h = now.getHours() + now.getMinutes() / 60
  return h < 6 || h >= 18.5
}
