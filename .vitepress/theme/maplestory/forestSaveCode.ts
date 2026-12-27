export interface ForestRpgSaveData {
  mesos: number
  ownedGear: string[]
  equippedWeapon: string
  equippedArmor: string
  redPotions: number
  bonusHearts: number
  shopHeartsBought: number
  defeatedBossKeys: string[]
  claimedRewards: string[]
  passThroughMobs: boolean
}

export const FOREST_SAVE_PREFIX = 'HB1-'
const MAX_CODE_LENGTH = 4096
const MAX_LIST_ITEMS = 64
const MAX_KEY_LENGTH = 64
const MAX_MESOS = 999_999_999
const MAX_POTIONS = 999
const MAX_BONUS_HEARTS = 8
const MAX_SHOP_HEARTS = 2

const VALID_WEAPONS = new Set(['mapleSword', 'elvenBow', 'workGlove', 'beginnerSword'])
const VALID_ARMORS = new Set(['featherBoots', 'paladinPlate', 'beginnerTunic'])
const VALID_GEAR = new Set([...VALID_WEAPONS, ...VALID_ARMORS])

function fnv1a32Hex(input: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i])
  const b64 = typeof btoa === 'function'
    ? btoa(binary)
    : Buffer.from(bytes).toString('base64')
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function base64UrlToBytes(input: string): Uint8Array | null {
  if (!/^[A-Za-z0-9\-_]+$/.test(input)) return null
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (input.length % 4)) % 4)
  try {
    if (typeof atob === 'function') {
      const binary = atob(padded)
      const out = new Uint8Array(binary.length)
      for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)
      return out
    }
    return new Uint8Array(Buffer.from(padded, 'base64'))
  } catch {
    return null
  }
}

function sanitizeStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of value) {
    if (typeof item !== 'string') continue
    const trimmed = item.trim()
    if (!trimmed || trimmed.length > MAX_KEY_LENGTH || seen.has(trimmed)) continue
    seen.add(trimmed)
    out.push(trimmed)
    if (out.length >= MAX_LIST_ITEMS) break
  }
  return out
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.max(min, Math.min(max, Math.round(value)))
}

export function sanitizeForestSaveData(raw: Partial<ForestRpgSaveData>): ForestRpgSaveData {
  const ownedGear = sanitizeStringList(raw.ownedGear).filter((id) => VALID_GEAR.has(id))
  const ownedSet = new Set(ownedGear)
  const equippedWeapon = typeof raw.equippedWeapon === 'string' && VALID_WEAPONS.has(raw.equippedWeapon) && ownedSet.has(raw.equippedWeapon)
    ? raw.equippedWeapon
    : ''
  const equippedArmor = typeof raw.equippedArmor === 'string' && VALID_ARMORS.has(raw.equippedArmor) && ownedSet.has(raw.equippedArmor)
    ? raw.equippedArmor
    : ''
  return {
    mesos: clampInt(raw.mesos, 0, MAX_MESOS, 0),
    ownedGear,
    equippedWeapon,
    equippedArmor,
    redPotions: clampInt(raw.redPotions, 0, MAX_POTIONS, 1),
    bonusHearts: clampInt(raw.bonusHearts, 0, MAX_BONUS_HEARTS, 0),
    shopHeartsBought: clampInt(raw.shopHeartsBought, 0, MAX_SHOP_HEARTS, 0),
    defeatedBossKeys: sanitizeStringList(raw.defeatedBossKeys),
    claimedRewards: sanitizeStringList(raw.claimedRewards),
    passThroughMobs: typeof raw.passThroughMobs === 'boolean' ? raw.passThroughMobs : true,
  }
}

export function encodeForestSaveCode(data: ForestRpgSaveData): string {
  const clean = sanitizeForestSaveData(data)
  const payload = JSON.stringify({
    v: 1,
    m: clean.mesos,
    g: clean.ownedGear,
    w: clean.equippedWeapon,
    a: clean.equippedArmor,
    p: clean.redPotions,
    h: clean.bonusHearts,
    s: clean.shopHeartsBought,
    b: clean.defeatedBossKeys,
    r: clean.claimedRewards,
    t: clean.passThroughMobs ? 1 : 0,
  })
  const checksum = fnv1a32Hex(payload)
  const bytes = new TextEncoder().encode(payload)
  return `${FOREST_SAVE_PREFIX}${checksum}-${bytesToBase64Url(bytes)}`
}

export type ForestSaveDecodeResult =
  | { ok: true; data: ForestRpgSaveData }
  | { ok: false; reason: 'empty' | 'format' | 'checksum' | 'corrupt' }

export function decodeForestSaveCode(rawInput: string): ForestSaveDecodeResult {
  const trimmed = rawInput.replace(/\s+/g, '')
  if (!trimmed) return { ok: false, reason: 'empty' }
  if (trimmed.length > MAX_CODE_LENGTH || !trimmed.startsWith(FOREST_SAVE_PREFIX)) {
    return { ok: false, reason: 'format' }
  }
  const rest = trimmed.slice(FOREST_SAVE_PREFIX.length)
  const dash = rest.indexOf('-')
  if (dash !== 8) return { ok: false, reason: 'format' }
  const checksum = rest.slice(0, 8).toLowerCase()
  const encoded = rest.slice(9)
  if (!/^[0-9a-f]{8}$/.test(checksum) || !encoded) return { ok: false, reason: 'format' }

  const bytes = base64UrlToBytes(encoded)
  if (!bytes) return { ok: false, reason: 'format' }

  let payload: string
  try {
    payload = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return { ok: false, reason: 'corrupt' }
  }
  if (fnv1a32Hex(payload) !== checksum) return { ok: false, reason: 'checksum' }

  let parsed: unknown
  try {
    parsed = JSON.parse(payload)
  } catch {
    return { ok: false, reason: 'corrupt' }
  }
  if (!parsed || typeof parsed !== 'object' || (parsed as { v?: unknown }).v !== 1) {
    return { ok: false, reason: 'corrupt' }
  }
  const obj = parsed as Record<string, unknown>
  return {
    ok: true,
    data: sanitizeForestSaveData({
      mesos: obj.m as number,
      ownedGear: obj.g as string[],
      equippedWeapon: obj.w as string,
      equippedArmor: obj.a as string,
      redPotions: obj.p as number,
      bonusHearts: obj.h as number,
      shopHeartsBought: obj.s as number,
      defeatedBossKeys: obj.b as string[],
      claimedRewards: obj.r as string[],
      passThroughMobs: obj.t !== 0,
    }),
  }
}
