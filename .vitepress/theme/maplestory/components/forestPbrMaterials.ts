import ironUrl from '../assets/grove-forged-iron.webp?url'
import ironNormalUrl from '../assets/grove-forged-iron-n.webp?url'
import ironRoughUrl from '../assets/grove-forged-iron-r.webp?url'
import stoneCarvedUrl from '../assets/pbr/stone-carved.webp?url'
import stoneCarvedNormalUrl from '../assets/pbr/stone-carved-n.webp?url'
import stoneCarvedRoughUrl from '../assets/pbr/stone-carved-r.webp?url'
import stoneCobbleUrl from '../assets/pbr/stone-cobble.webp?url'
import stoneCobbleNormalUrl from '../assets/pbr/stone-cobble-n.webp?url'
import stoneCobbleRoughUrl from '../assets/pbr/stone-cobble-r.webp?url'
import plasterCreamUrl from '../assets/grove-plaster-cream.webp?url'
import plasterCreamNormalUrl from '../assets/grove-plaster-cream-n.webp?url'
import plasterCreamRoughUrl from '../assets/grove-plaster-cream-r.webp?url'
import woodPlankUrl from '../assets/pbr/wood-plank.webp?url'
import woodPlankNormalUrl from '../assets/pbr/wood-plank-n.webp?url'
import woodPlankRoughUrl from '../assets/pbr/wood-plank-r.webp?url'
import woodBarkUrl from '../assets/grove-wood-bark.webp?url'
import woodBarkNormalUrl from '../assets/grove-wood-bark-n.webp?url'
import woodBarkRoughUrl from '../assets/grove-wood-bark-r.webp?url'
import mushroomCapUrl from '../assets/pbr/mushroom-cap.webp?url'
import mushroomCapNormalUrl from '../assets/pbr/mushroom-cap-n.webp?url'
import mushroomCapRoughUrl from '../assets/pbr/mushroom-cap-r.webp?url'
import meadowGrassUrl from '../assets/pbr/meadow-grass.webp?url'
import meadowGrassNormalUrl from '../assets/pbr/meadow-grass-n.webp?url'
import meadowGrassRoughUrl from '../assets/pbr/meadow-grass-r.webp?url'
import fabricWovenUrl from '../assets/pbr/fabric-woven.webp?url'
import fabricWovenNormalUrl from '../assets/pbr/fabric-woven-n.webp?url'
import fabricWovenRoughUrl from '../assets/pbr/fabric-woven-r.webp?url'
import roofShingleUrl from '../assets/grove-roof-shingle.webp?url'
import roofShingleNormalUrl from '../assets/grove-roof-shingle-n.webp?url'
import roofShingleRoughUrl from '../assets/grove-roof-shingle-r.webp?url'
import cottageBrickUrl from '../assets/pbr/cottage-brick.webp?url'
import cottageBrickNormalUrl from '../assets/pbr/cottage-brick-n.webp?url'
import cottageBrickRoughUrl from '../assets/pbr/cottage-brick-r.webp?url'
import timberCarvedUrl from '../assets/grove-timber-carved.webp?url'
import timberCarvedNormalUrl from '../assets/grove-timber-carved-n.webp?url'
import timberCarvedRoughUrl from '../assets/grove-timber-carved-r.webp?url'
import stoneCrazyWallUrl from '../assets/pbr/stone-crazy-wall.webp?url'
import stoneCrazyWallNormalUrl from '../assets/pbr/stone-crazy-wall-n.webp?url'
import stoneCrazyWallRoughUrl from '../assets/pbr/stone-crazy-wall-r.webp?url'
import stoneFlagstoneUrl from '../assets/pbr/stone-flagstone.webp?url'
import stoneFlagstoneNormalUrl from '../assets/pbr/stone-flagstone-n.webp?url'
import stoneFlagstoneRoughUrl from '../assets/pbr/stone-flagstone-r.webp?url'
import agedBrassUrl from '../assets/pbr/aged-brass.webp?url'
import agedBrassNormalUrl from '../assets/pbr/aged-brass-n.webp?url'
import agedBrassRoughUrl from '../assets/pbr/aged-brass-r.webp?url'
import riverbedPebblesUrl from '../assets/pbr/riverbed-pebbles.webp?url'
import riverbedPebblesNormalUrl from '../assets/pbr/riverbed-pebbles-n.webp?url'
import riverbedPebblesRoughUrl from '../assets/pbr/riverbed-pebbles-r.webp?url'
import clockEnamelUrl from '../assets/pbr/clock-enamel.webp?url'
import clockEnamelNormalUrl from '../assets/pbr/clock-enamel-n.webp?url'
import clockEnamelRoughUrl from '../assets/pbr/clock-enamel-r.webp?url'
import forestCanopyUrl from '../assets/pbr/forest-canopy.webp?url'
import forestCanopyNormalUrl from '../assets/pbr/forest-canopy-n.webp?url'
import forestCanopyRoughUrl from '../assets/pbr/forest-canopy-r.webp?url'
import ancientBarkUrl from '../assets/pbr/ancient-bark.webp?url'
import ancientBarkNormalUrl from '../assets/pbr/ancient-bark-n.webp?url'
import ancientBarkRoughUrl from '../assets/pbr/ancient-bark-r.webp?url'
import ancientMossUrl from '../assets/pbr/ancient-moss.webp?url'
import ancientMossNormalUrl from '../assets/pbr/ancient-moss-n.webp?url'
import ancientMossRoughUrl from '../assets/pbr/ancient-moss-r.webp?url'

import {
  ClampToEdgeWrapping, Color, DataTexture, LinearFilter, MeshStandardMaterial, NoColorSpace,
  RepeatWrapping, RGBAFormat, SRGBColorSpace, TextureLoader, UnsignedByteType,
  Vector2, Vector3, Vector4,
  type IUniform, type MeshStandardMaterialParameters, type Side,
  type Texture, type WebGLProgramParametersWithUniforms, type WebGLRenderer
} from 'three'

export type PbrTextureKind =
  | 'forged-iron'
  | 'stone-carved'
  | 'stone-cobble'
  | 'plaster-cream'
  | 'wood-plank'
  | 'wood-bark'
  | 'mushroom-cap'
  | 'meadow-grass'
  | 'fabric-woven'
  | 'roof-shingle'
  | 'cottage-brick'
  | 'timber-carved'
  | 'stone-crazy-wall'
  | 'stone-flagstone'
  | 'aged-brass'
  | 'riverbed-pebbles'
  | 'clock-enamel'
  | 'forest-canopy'
  | 'ancient-bark'
  | 'ancient-moss'

export type PbrGroup =
  | 'wood'
  | 'plank'
  | 'stone'
  | 'plaster'
  | 'metal'
  | 'foliage'
  | 'mushroom'
  | 'roof'
  | 'fabric'
  | 'smoke'
  | 'brick'
  | 'timber'
  | 'crazyWall'
  | 'flagstone'
  | 'emissive'

export type QualityTier = 'high' | 'mid' | 'low'

export interface PbrMaterialOpts {
  kind?: PbrTextureKind | null
  color?: number
  roughness?: number
  metalness?: number
  envMapIntensity?: number
  normalScale?: number
  tileScale?: number // 世界空間每公尺重複次數，例如 0.45..1.6
  triplanar?: boolean // 預設 true（若 uvMapped 為 true 或無 kind 則自動關閉）
  uvMapped?: boolean // 預設 false；啟用時改以幾何連續 UV 採樣並用 Cotangent Frame 擾動法線（優先於 triplanar）
  albedoStrength?: number // 0..1，控制 albedo 貼圖與 1.0 白底的混合比例（避免過強壓暗或搶戲，預設 0.85）
  normalOnly?: boolean // 僅套用 Triplanar 法線與粗度，不動 diffuseColor（用於已有 CanvasTexture 文字/漸層的材質）
  flatShading?: boolean
  vertexColors?: boolean
  side?: Side
  transparent?: boolean
  opacity?: number
  alphaTest?: number
  depthWrite?: boolean
  map?: Texture | null
  emissive?: number
  emissiveIntensity?: number
  emissiveMap?: Texture | null
  subsurface?: number // 0..0.45，用於 foliage/mushroom 的簡易逆光透光
  base?: MeshStandardMaterialParameters // 允許透傳額外參數
}

export interface PbrLibraryOpts {
  tier: QualityTier
  maxAnisotropy?: number
  onTextureLoad?: () => void
}

export interface PbrAtmosphereStyleOpts {
  shadowTint?: Color
  rimColor?: Color
  topBounceColor?: Color
  stylizeWeight?: number
  fogBaseY?: number
  fogHeightFalloff?: number
  sunScatterColor?: Color
  sunScatterStrength?: number
  groundAoStrength?: number
}

export interface PbrLibrary {
  create: (opts: PbrMaterialOpts) => MeshStandardMaterial
  getGroupMaterial: (group: Exclude<PbrGroup, 'emissive'>, flat?: boolean) => MeshStandardMaterial
  setSun: (dir: Vector3, color: Color, intensity: number) => void
  setTier: (tier: QualityTier) => void
  setGobo?: (strength: number, time?: number, maxZ?: number) => void
  setAtmosphereStyle?: (opts: PbrAtmosphereStyleOpts) => void
  setTerrainHeightMap?: (
    tex: DataTexture,
    bounds: readonly [minX: number, maxX: number, minZ: number, maxZ: number],
    minY: number,
    maxY: number
  ) => void
  dispose: () => void
}

interface TextureUrls {
  albedo: string
  normal: string
  rough: string
}

const PBR_URLS: Record<PbrTextureKind, TextureUrls> = {
  'forged-iron': { albedo: ironUrl, normal: ironNormalUrl, rough: ironRoughUrl },
  'stone-carved': { albedo: stoneCarvedUrl, normal: stoneCarvedNormalUrl, rough: stoneCarvedRoughUrl },
  'stone-cobble': { albedo: stoneCobbleUrl, normal: stoneCobbleNormalUrl, rough: stoneCobbleRoughUrl },
  'plaster-cream': { albedo: plasterCreamUrl, normal: plasterCreamNormalUrl, rough: plasterCreamRoughUrl },
  'wood-plank': { albedo: woodPlankUrl, normal: woodPlankNormalUrl, rough: woodPlankRoughUrl },
  'wood-bark': { albedo: woodBarkUrl, normal: woodBarkNormalUrl, rough: woodBarkRoughUrl },
  'mushroom-cap': { albedo: mushroomCapUrl, normal: mushroomCapNormalUrl, rough: mushroomCapRoughUrl },
  'meadow-grass': { albedo: meadowGrassUrl, normal: meadowGrassNormalUrl, rough: meadowGrassRoughUrl },
  'fabric-woven': { albedo: fabricWovenUrl, normal: fabricWovenNormalUrl, rough: fabricWovenRoughUrl },
  'roof-shingle': { albedo: roofShingleUrl, normal: roofShingleNormalUrl, rough: roofShingleRoughUrl },
  'cottage-brick': { albedo: cottageBrickUrl, normal: cottageBrickNormalUrl, rough: cottageBrickRoughUrl },
  'timber-carved': { albedo: timberCarvedUrl, normal: timberCarvedNormalUrl, rough: timberCarvedRoughUrl },
  'stone-crazy-wall': { albedo: stoneCrazyWallUrl, normal: stoneCrazyWallNormalUrl, rough: stoneCrazyWallRoughUrl },
  'stone-flagstone': { albedo: stoneFlagstoneUrl, normal: stoneFlagstoneNormalUrl, rough: stoneFlagstoneRoughUrl },
  'aged-brass': { albedo: agedBrassUrl, normal: agedBrassNormalUrl, rough: agedBrassRoughUrl },
  'riverbed-pebbles': { albedo: riverbedPebblesUrl, normal: riverbedPebblesNormalUrl, rough: riverbedPebblesRoughUrl },
  'clock-enamel': { albedo: clockEnamelUrl, normal: clockEnamelNormalUrl, rough: clockEnamelRoughUrl },
  'forest-canopy': { albedo: forestCanopyUrl, normal: forestCanopyNormalUrl, rough: forestCanopyRoughUrl },
  'ancient-bark': { albedo: ancientBarkUrl, normal: ancientBarkNormalUrl, rough: ancientBarkRoughUrl },
  'ancient-moss': { albedo: ancientMossUrl, normal: ancientMossNormalUrl, rough: ancientMossRoughUrl }
}

interface TierScale {
  albedo: number
  normal: number
  rough: number
  env: number
  sss: number
}

const TIER_SCALE: Record<QualityTier, TierScale> = {
  high: { albedo: 1, normal: 1, rough: 1, env: 1, sss: 1 },
  mid: { albedo: 1, normal: 0.85, rough: 0, env: 0.85, sss: 0.8 },
  low: { albedo: 1, normal: 0, rough: 0, env: 0.80, sss: 0 }
}

interface GroupPreset extends PbrMaterialOpts {
  flatShading: boolean
  roughStrength?: number
  skipStylize?: boolean
}

const GROUP_PRESETS: Record<Exclude<PbrGroup, 'emissive'>, GroupPreset> = {
  plank: {
    kind: 'wood-plank', color: 0xe6c192, roughness: 0.84, metalness: 0, envMapIntensity: 0.24,
    normalScale: 0.72, tileScale: 0.66, albedoStrength: 0.68, flatShading: false, roughStrength: 0.45
  },
  wood: {
    kind: 'wood-bark', color: 0xf4e3cc, roughness: 0.84, metalness: 0, envMapIntensity: 0.30,
    normalScale: 0.75, tileScale: 0.85, albedoStrength: 0.68, flatShading: false
  },
  stone: {
    kind: 'stone-carved', roughness: 0.91, metalness: 0, envMapIntensity: 0.5,
    normalScale: 0.66, tileScale: 0.54, albedoStrength: 0.68, flatShading: true, roughStrength: 0.48
  },
  plaster: {
    kind: 'plaster-cream', color: 0xfff4e0, roughness: 0.88, metalness: 0, envMapIntensity: 0.38,
    normalScale: 0.45, tileScale: 1.1, albedoStrength: 0.55, flatShading: false
  },
  metal: {
    kind: 'aged-brass', roughness: 0.40, metalness: 0.70, envMapIntensity: 0.76,
    normalScale: 1.00, tileScale: 1.05, albedoStrength: 0.65, flatShading: false, roughStrength: 0.65
  },
  foliage: {
    kind: 'meadow-grass', roughness: 0.86, metalness: 0, envMapIntensity: 0.38,
    normalScale: 0.48, tileScale: 0.50, albedoStrength: 0.58, subsurface: 0.22, flatShading: true
  },
  mushroom: {
    kind: 'mushroom-cap', roughness: 0.68, metalness: 0, envMapIntensity: 0.42,
    normalScale: 1.25, tileScale: 0.68, albedoStrength: 0.65, subsurface: 0.14, flatShading: false, roughStrength: 0.65
  },
  roof: {
    // 升級為童話圓弧魚鱗木瓦；albedoStrength 0.68 保留屋頂原色明度（依 henesys-engine-v3-spec §6.2）。
    kind: 'roof-shingle', color: 0xffffff, roughness: 0.70, metalness: 0, envMapIntensity: 0.60,
    normalScale: 0.80, tileScale: 0.90, albedoStrength: 0.68, flatShading: false, roughStrength: 0.65
  },
  fabric: {
    kind: 'fabric-woven', roughness: 0.94, metalness: 0, envMapIntensity: 0.45,
    normalScale: 0.52, tileScale: 1.00, albedoStrength: 0.64, flatShading: false, roughStrength: 0.45
  },
  smoke: {
    kind: null, roughness: 0.98, metalness: 0, envMapIntensity: 0.25, flatShading: false, skipStylize: true
  },
  brick: {
    kind: 'cottage-brick', color: 0xe8d5c2, roughness: 0.88, metalness: 0, envMapIntensity: 0.42,
    normalScale: 0.65, tileScale: 0.72, albedoStrength: 0.70, flatShading: false, roughStrength: 0.55
  },
  timber: {
    kind: 'timber-carved', color: 0xe6c79c, roughness: 0.82, metalness: 0, envMapIntensity: 0.28,
    normalScale: 0.82, tileScale: 0.90, albedoStrength: 0.72, flatShading: false, roughStrength: 0.80
  },
  crazyWall: {
    kind: 'stone-crazy-wall', color: 0xf2eee6, roughness: 0.90, metalness: 0, envMapIntensity: 0.45,
    normalScale: 0.92, tileScale: 0.72, albedoStrength: 0.80, flatShading: false, roughStrength: 0.80
  },
  flagstone: {
    kind: 'stone-flagstone', color: 0xeeece6, roughness: 0.84, metalness: 0, envMapIntensity: 0.50,
    normalScale: 0.78, tileScale: 0.65, albedoStrength: 0.74, flatShading: false, roughStrength: 0.80
  }
}

const DEFAULT_ROUGH_STRENGTH = 0.8
const DEFAULT_GOBO_MAX_Z = 4.5
const NOTIFY_DEBOUNCE_MS = 40
const DEFAULT_STYLIZE_LOW_SCALE = 0.65
const DEFAULT_FOG_BASE_Y = -1.6
const DEFAULT_FOG_HEIGHT_FALLOFF = 0.085
const DEFAULT_SUN_SCATTER_STRENGTH = 0.18

// GLSL 注入片段（對應 three@0.187.0 ShaderLib.standard / meshphysical.glsl.js）。
const TRI_VERT_PARS = /* glsl */`
#include <common>
varying vec3 vTriPos;
varying vec3 vTriNorm;
`

const UV_VERT_PARS = /* glsl */`
#include <common>
uniform float uTriScale;
varying vec2 vPbrUv;
varying vec3 vTriPos;
varying vec3 vTriNorm;
`

const UV_VERT_POS = /* glsl */`
#include <uv_vertex>
vPbrUv = uv * uTriScale;
`

const TRI_VERT_NORM = /* glsl */`
#include <defaultnormal_vertex>
float triNormLen = length( transformedNormal );
vec3 triViewN = triNormLen > 1e-6 ? transformedNormal / triNormLen : vec3( 0.0, 1.0, 0.0 );
// 等價於 transformDirectionByInverseViewMatrix（避免已棄用別名並加零長度 NaN 防護），保留 instancing 與負縮放鏡像法線。
vec3 triWorldNRaw = ( vec4( triViewN, 0.0 ) * viewMatrix ).xyz;
float triWorldNLen = length( triWorldNRaw );
vTriNorm = triWorldNLen > 1e-6 ? triWorldNRaw / triWorldNLen : vec3( 0.0, 1.0, 0.0 );
`

const TRI_VERT_POS = /* glsl */`
#include <worldpos_vertex>
#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined( USE_SHADOWMAP ) || defined( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vTriPos = worldPosition.xyz;
#else
	vec4 triWorldPos = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		triWorldPos = batchingMatrix * triWorldPos;
	#endif
	#ifdef USE_INSTANCING
		triWorldPos = instanceMatrix * triWorldPos;
	#endif
	triWorldPos = modelMatrix * triWorldPos;
	vTriPos = triWorldPos.xyz;
#endif
`

const TRI_FRAG_BASE_PARS = /* glsl */`
varying vec3 vTriPos;
varying vec3 vTriNorm;
uniform float uTriScale;
uniform float uTriNormalStrength;
uniform float uTriRoughStrength;
uniform sampler2D uTriNormal;
uniform sampler2D uTriRough;
`

const UV_FRAG_BASE_PARS = /* glsl */`
varying vec2 vPbrUv;
varying vec3 vTriPos;
varying vec3 vTriNorm;
uniform float uTriNormalStrength;
uniform float uTriRoughStrength;
uniform sampler2D uTriNormal;
uniform sampler2D uTriRough;
`

const WORLD_FRAG_VARYINGS = /* glsl */`
varying vec3 vTriPos;
varying vec3 vTriNorm;
`

const TRI_FRAG_ALBEDO_PARS = /* glsl */`
uniform float uTriAlbedoStrength;
uniform sampler2D uTriMap;
`

const SUN_DIR_FRAG_PARS = /* glsl */`
uniform vec3 uSunDir;
`

const GOBO_FRAG_PARS = /* glsl */`
uniform float uGoboStrength;
uniform float uSunTime;
uniform float uGoboMaxZ;
`

const SSS_FRAG_PARS = /* glsl */`
uniform vec3 uSunColor;
uniform float uSubsurface;
`

const BOTW_FRAG_PARS = /* glsl */`
uniform vec3 uShadowTint;
uniform vec3 uRimColor;
uniform vec3 uTopBounceColor;
uniform float uStylizeWeight;
uniform sampler2D uTerrainHeightMap;
uniform vec4 uTerrainBounds;
uniform vec2 uTerrainYRange;
uniform float uGroundAoStrength;
`

const HEIGHT_FOG_FRAG_PARS = /* glsl */`
uniform float uFogBaseY;
uniform float uFogHeightFalloff;
uniform vec3 uSunScatterColor;
uniform float uSunScatterStrength;
`

const TRI_FRAG_WEIGHTS = /* glsl */`
#include <map_fragment>
float triVNLen = length( vTriNorm );
vec3 triAbsN = abs( triVNLen > 1e-6 ? vTriNorm / triVNLen : vec3( 0.0, 1.0, 0.0 ) );
vec3 triW = pow( max( triAbsN, vec3( 1e-4 ) ), vec3( 4.5 ) );
triW /= max( triW.x + triW.y + triW.z, 1e-6 );
vec2 triUvX = vTriPos.zy * uTriScale;
vec2 triUvY = vTriPos.xz * uTriScale;
vec2 triUvZ = vTriPos.xy * uTriScale;
`

const TRI_FRAG_ALBEDO = /* glsl */`
if ( uTriAlbedoStrength > 0.0001 ) {
	vec3 triA = texture2D( uTriMap, triUvX ).rgb * triW.x
		+ texture2D( uTriMap, triUvY ).rgb * triW.y
		+ texture2D( uTriMap, triUvZ ).rgb * triW.z;
	diffuseColor.rgb *= mix( vec3( 1.0 ), triA, uTriAlbedoStrength );
}
{
	// 零採樣世界空間低頻巨觀手繪色溫擾動（±5% 暖黃／柔青漂移），打破大面積牆面與草坡的平鋪重複感。
	float mW1 = sin( vTriPos.x * 0.23 + vTriPos.z * 0.19 + vTriPos.y * 0.15 );
	float mW2 = cos( vTriPos.x * 0.13 - vTriPos.z * 0.27 + 1.37 );
	float macroShift = clamp( mW1 * 0.62 + mW2 * 0.38, -1.0, 1.0 );
	vec3 macroTint = vec3( 1.0 ) + vec3( 0.048, 0.024, -0.048 ) * macroShift;
	diffuseColor.rgb *= macroTint;
}
`

const UV_FRAG_ALBEDO = /* glsl */`
#include <map_fragment>
if ( uTriAlbedoStrength > 0.0001 ) {
	vec3 uvA = texture2D( uTriMap, vPbrUv ).rgb;
	diffuseColor.rgb *= mix( vec3( 1.0 ), uvA, uTriAlbedoStrength );
}
`

const TRI_FRAG_ROUGH = /* glsl */`
#include <roughnessmap_fragment>
if ( uTriRoughStrength > 0.0001 ) {
	float triR = texture2D( uTriRough, triUvX ).g * triW.x
		+ texture2D( uTriRough, triUvY ).g * triW.y
		+ texture2D( uTriRough, triUvZ ).g * triW.z;
	roughnessFactor = clamp( mix( roughnessFactor, triR, uTriRoughStrength ), 0.08, 1.0 );
}
`

const UV_FRAG_ROUGH = /* glsl */`
#include <roughnessmap_fragment>
if ( uTriRoughStrength > 0.0001 ) {
	float uvR = texture2D( uTriRough, vPbrUv ).g;
	roughnessFactor = clamp( mix( roughnessFactor, uvR, uTriRoughStrength ), 0.08, 1.0 );
}
`

const TRI_FRAG_NORMAL = /* glsl */`
#include <normal_fragment_maps>
if ( uTriNormalStrength > 0.0001 ) {
	// normal 於 normal_fragment_begin 已納入 FLAT_SHADED、FLIP_SIDED 與 DOUBLE_SIDED 的 faceDirection。
	float triNLen = length( normal );
	vec3 triBaseV = triNLen > 1e-6 ? normal / triNLen : vec3( 0.0, 0.0, 1.0 );
	vec3 triBaseWRaw = ( vec4( triBaseV, 0.0 ) * viewMatrix ).xyz;
	float triBaseWLen = length( triBaseWRaw );
	vec3 triBaseW = triBaseWLen > 1e-6 ? triBaseWRaw / triBaseWLen : vec3( 0.0, 1.0, 0.0 );
	vec3 tnX = texture2D( uTriNormal, triUvX ).xyz * 2.0 - 1.0;
	vec3 tnY = texture2D( uTriNormal, triUvY ).xyz * 2.0 - 1.0;
	vec3 tnZ = texture2D( uTriNormal, triUvZ ).xyz * 2.0 - 1.0;
	tnX = vec3( tnX.xy * uTriNormalStrength, max( tnX.z, 0.0 ) );
	tnY = vec3( tnY.xy * uTriNormalStrength, max( tnY.z, 0.0 ) );
	tnZ = vec3( tnZ.xy * uTriNormalStrength, max( tnZ.z, 0.0 ) );
	// Whiteout 世界空間法線混合：三軸切線擾動對應 uv (zy / xz / xy)，軸向分量乘以 triBaseW 保留正負面與 faceDirection。
	vec3 triNX = vec3( tnX.z * triBaseW.x, tnX.y + triBaseW.y, tnX.x + triBaseW.z );
	vec3 triNY = vec3( tnY.x + triBaseW.x, tnY.z * triBaseW.y, tnY.y + triBaseW.z );
	vec3 triNZ = vec3( tnZ.x + triBaseW.x, tnZ.y + triBaseW.y, tnZ.z * triBaseW.z );
	vec3 triWorldN = triNX * triW.x + triNY * triW.y + triNZ * triW.z;
	vec3 triPerturbedV = ( viewMatrix * vec4( triWorldN, 0.0 ) ).xyz;
	float triPerturbedLen = length( triPerturbedV );
	if ( triPerturbedLen > 1e-6 ) normal = triPerturbedV / triPerturbedLen;
}
`

const UV_FRAG_NORMAL = /* glsl */`
#include <normal_fragment_maps>
if ( uTriNormalStrength > 0.0001 ) {
	// 螢幕空間 Cotangent Frame（對 scale.x = -1、DoubleSide、零法線與退化 UV 安全）。
	float uvNLen = length( normal );
	vec3 baseN = uvNLen > 1e-5 ? normal / uvNLen : vec3( 0.0, 0.0, 1.0 );
	vec3 dp1 = dFdx( -vViewPosition );
	vec3 dp2 = dFdy( -vViewPosition );
	vec2 duv1 = dFdx( vPbrUv );
	vec2 duv2 = dFdy( vPbrUv );
	vec3 dp2perp = cross( dp2, baseN );
	vec3 dp1perp = cross( baseN, dp1 );
	vec3 T = dp2perp * duv1.x + dp1perp * duv2.x;
	vec3 B = dp2perp * duv1.y + dp1perp * duv2.y;
	float max2 = max( dot( T, T ), dot( B, B ) );
	if ( max2 > 1e-10 ) {
		float invmax = inversesqrt( max2 );
		mat3 TBN = mat3( T * invmax, B * invmax, baseN );
		vec3 uvMapN = texture2D( uTriNormal, vPbrUv ).xyz * 2.0 - 1.0;
		uvMapN.xy *= uTriNormalStrength;
		uvMapN.z = max( uvMapN.z, 0.05 );
		vec3 perturbed = TBN * uvMapN;
		float pLen = length( perturbed );
		if ( pLen > 1e-6 ) normal = perturbed / pLen;
	}
}
`

const GOBO_FRAG_BODY = /* glsl */`
if ( uGoboStrength > 0.001 ) {
	// 依真實太陽方向斜投影樹影，僅調變直射光並以帶符號法線與 Z 遮罩排除背光面與南側區域。
	float gSunLen = length( uSunDir );
	vec3 gSun = gSunLen > 1e-5 ? uSunDir / gSunLen : vec3( 0.0, 1.0, 0.0 );
	vec2 gSlope = clamp( gSun.xz / max( gSun.y, 0.28 ), vec2( -1.8 ), vec2( 1.8 ) );
	vec2 gPos = vTriPos.xz - vTriPos.y * gSlope;
	float gW1 = sin( gPos.x * 0.58 + uSunTime * 0.14 ) * cos( gPos.y * 0.49 - uSunTime * 0.11 );
	float gW2 = sin( ( gPos.x * 0.37 - gPos.y * 0.63 ) * 1.45 - uSunTime * 0.19 )
		* cos( ( gPos.x * 0.61 + gPos.y * 0.33 ) * 1.25 + uSunTime * 0.13 );
	float gobo = mix( 0.66, 1.08, smoothstep( 0.25, 0.78, 0.5 + 0.32 * gW1 + 0.18 * gW2 ) );
	float gNLen = length( vTriNorm );
	vec3 gN = gNLen > 1e-5 ? vTriNorm / gNLen : vec3( 0.0, 1.0, 0.0 );
	float gZone = ( 1.0 - smoothstep( uGoboMaxZ - 2.5, uGoboMaxZ, vTriPos.z ) )
		* smoothstep( 0.0, 0.28, dot( gN, gSun ) );
	float gMul = mix( 1.0, gobo, clamp( uGoboStrength * gZone, 0.0, 1.0 ) );
	reflectedLight.directDiffuse *= gMul;
	reflectedLight.directSpecular *= gMul;
}
`

const SSS_FRAG_BODY = /* glsl */`
if ( uSubsurface > 0.0001 ) {
	vec3 triSunDirViewRaw = ( viewMatrix * vec4( uSunDir, 0.0 ) ).xyz;
	float triSunDirViewLen = length( triSunDirViewRaw );
	vec3 triSunDirView = triSunDirViewLen > 1e-6 ? triSunDirViewRaw / triSunDirViewLen : vec3( 0.0, 1.0, 0.0 );
	float triSssDot = clamp( dot( -geometryViewDir, triSunDirView ), 0.0, 1.0 );
	float triSss = triSssDot * triSssDot * triSssDot;
	reflectedLight.directDiffuse += triSss * uSubsurface * uSunColor * diffuseColor.rgb * RECIPROCAL_PI;
}
`

const BOTW_FRAG_BODY = /* glsl */`
{
	float botwNLen = length( normal );
	vec3 botwViewN = botwNLen > 1e-5 ? normal / botwNLen : vec3( 0.0, 0.0, 1.0 );
	vec3 botwWNRaw = ( vec4( botwViewN, 0.0 ) * viewMatrix ).xyz;
	float botwWNLen = length( botwWNRaw );
	vec3 wN = botwWNLen > 1e-5 ? botwWNRaw / botwWNLen : vec3( 0.0, 1.0, 0.0 );
	float botwSunLen = length( uSunDir );
	vec3 sunW = botwSunLen > 1e-5 ? uSunDir / botwSunLen : vec3( 0.0, 1.0, 0.0 );
	float nonMetal = clamp( 1.0 - metalnessFactor, 0.0, 1.0 );

	if ( uStylizeWeight > 0.001 ) {
		float nDotS = dot( wN, sunW );
		// 1) 冷暖陰影填充：僅注入暗面漫反射，完全保留 PBR 高光。
		float shadowMask = 1.0 - smoothstep( -0.22, 0.36, nDotS );
		reflectedLight.indirectDiffuse += uShadowTint * diffuseColor.rgb * nonMetal * ( 0.30 * shadowMask * uStylizeWeight );

		// 2) Top-Down 上層天光暖彈跳：營造「上暖下冷」BOTW 雕塑感。
		float upMask = smoothstep( 0.25, 0.92, wN.y );
		reflectedLight.indirectDiffuse += uTopBounceColor * diffuseColor.rgb * nonMetal * ( 0.14 * upMask * uStylizeWeight );

		// 3) 方向性暖金 Fresnel Rim Light：結合迎太陽斜側與背光方向＋朝上遮罩＋金屬衰減與軟壓縮，防止衝破 Bloom。
		float nDotV = clamp( dot( botwViewN, geometryViewDir ), 0.0, 1.0 );
		float rimFresnel = pow( 1.0 - nDotV, 3.0 );
		vec3 botwToCam = cameraPosition - vTriPos;
		float botwCamLen = length( botwToCam );
		vec3 viewW = botwCamLen > 1e-5 ? botwToCam / botwCamLen : vec3( 0.0, 0.0, 1.0 );
		float rimBack = smoothstep( -0.25, 0.85, dot( -viewW, sunW ) );
		float rimSide = smoothstep( -0.20, 0.45, nDotS );
		float rimDirMask = clamp( rimSide * 0.65 + rimBack * 0.55, 0.0, 1.0 );
		float rimUpMask = smoothstep( -0.15, 0.60, wN.y );
		float rimMetal = 1.0 - metalnessFactor * 0.75;
		vec3 safeRimColor = min( uRimColor, vec3( 1.30 ) );
		vec3 rimContrib = safeRimColor * ( rimFresnel * rimDirMask * rimUpMask * rimMetal * 0.28 * uStylizeWeight );
		reflectedLight.indirectDiffuse += min( rimContrib, vec3( 0.42 ) );
	}

	if ( uGroundAoStrength > 0.001 ) {
		// 4) 世界空間地形高度圖 Ground Contact AO（僅作用於離地 0.02..0.58m 的垂直／斜向牆腳、柱腳、樹根）＋草地微反彈光。
		vec2 hSpan = max( vec2( uTerrainBounds.y - uTerrainBounds.x, uTerrainBounds.w - uTerrainBounds.z ), vec2( 1e-4 ) );
		vec2 hUv = ( vTriPos.xz - vec2( uTerrainBounds.x, uTerrainBounds.z ) ) / hSpan;
		float inBounds = step( 0.0, hUv.x ) * step( hUv.x, 1.0 ) * step( 0.0, hUv.y ) * step( hUv.y, 1.0 );
		vec2 edgeFade = smoothstep( vec2( 0.0 ), vec2( 0.02 ), hUv ) * ( 1.0 - smoothstep( vec2( 0.98 ), vec2( 1.0 ), hUv ) );
		float boundsMask = inBounds * edgeFade.x * edgeFade.y;
		if ( boundsMask > 0.001 ) {
			float hNorm = texture2D( uTerrainHeightMap, clamp( hUv, vec2( 0.0 ), vec2( 1.0 ) ) ).r;
			float groundY = mix( uTerrainYRange.x, uTerrainYRange.y, hNorm );
			float hAbove = vTriPos.y - groundY;
			float wallMask = 1.0 - smoothstep( 0.65, 0.90, wN.y );
			float contactBand = smoothstep( -0.10, 0.02, hAbove ) * ( 1.0 - smoothstep( 0.02, 0.58, hAbove ) );
			float contactAo = contactBand * wallMask * boundsMask * clamp( uGroundAoStrength, 0.0, 2.0 );
			float aoMul = clamp( 1.0 - contactAo * 0.42, 0.48, 1.0 );
			reflectedLight.indirectDiffuse *= aoMul;
			reflectedLight.directDiffuse *= mix( 1.0, aoMul, 0.45 );

			float downMask = smoothstep( 0.15, -0.65, wN.y );
			float bounceBand = smoothstep( -0.05, 0.10, hAbove ) * ( 1.0 - smoothstep( 0.45, 3.60, hAbove ) );
			float grassBounce = downMask * bounceBand * boundsMask * clamp( uGroundAoStrength, 0.0, 1.5 );
			reflectedLight.indirectDiffuse += vec3( 0.16, 0.28, 0.10 ) * diffuseColor.rgb * nonMetal * ( grassBounce * 0.32 );
		}
	}
}
`

const HEIGHT_FOG_FRAG_BODY = /* glsl */`
#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	float fogHAtten = mix( 0.55, 1.0, exp( -max( vTriPos.y - uFogBaseY, 0.0 ) * max( uFogHeightFalloff, 0.0 ) ) );
	float finalFogFactor = clamp( fogFactor * fogHAtten, 0.0, 1.0 );
	vec3 finalFogColor = fogColor;
	if ( uSunScatterStrength > 0.001 && finalFogFactor > 0.001 ) {
		vec3 fogViewRay = vTriPos - cameraPosition;
		float fogRayLen = length( fogViewRay );
		vec3 fogRayDir = fogRayLen > 1e-5 ? fogViewRay / fogRayLen : vec3( 0.0, 0.0, -1.0 );
		float fogSunLen = length( uSunDir );
		vec3 fogSunDir = fogSunLen > 1e-5 ? uSunDir / fogSunLen : vec3( 0.0, 1.0, 0.0 );
		float sunAlign = clamp( dot( fogRayDir, fogSunDir ), 0.0, 1.0 );
		float sunScatter = pow( sunAlign, 4.0 ) * clamp( uSunScatterStrength, 0.0, 1.5 ) * smoothstep( 0.08, 0.85, finalFogFactor );
		vec3 scatterOut = linearToOutputTexel( vec4( uSunScatterColor, 1.0 ) ).rgb;
		finalFogColor = mix( fogColor, scatterOut, clamp( sunScatter, 0.0, 0.65 ) );
	}
	gl_FragColor.rgb = mix( gl_FragColor.rgb, finalFogColor, finalFogFactor );
#endif
`

const BRASS_HEXES = new Set<number>([0xe5b856, 0xeec05f, 0xd99b43, 0xe6b246, 0xd5af67])
const SMOKE_HEXES = new Set<number>([0xdde8e6, 0xdbe9e6])
const EYE_HEXES = new Set<number>([0x1c281e, 0x261814, 0x2a1c18])

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v
}

function makePixelTexture(r: number, g: number, b: number, a: number, srgb: boolean): DataTexture {
  const tex = new DataTexture(new Uint8Array([r, g, b, a]), 1, 1, RGBAFormat, UnsignedByteType)
  tex.colorSpace = srgb ? SRGBColorSpace : NoColorSpace
  tex.wrapS = RepeatWrapping
  tex.wrapT = RepeatWrapping
  tex.needsUpdate = true
  return tex
}

function replaceChunk(source: string, marker: string, snippet: string): string {
  return source.includes(marker) ? source.replace(marker, () => snippet) : source
}

interface KindEntry {
  kind: PbrTextureKind
  uMap: IUniform<Texture>
  uNormal: IUniform<Texture>
  uRough: IUniform<Texture>
  reqAlbedo: boolean
  reqNormal: boolean
  reqRough: boolean
  hasAlbedo: boolean
  hasNormal: boolean
  hasRough: boolean
  albedoTex: Texture | null
  normalTex: Texture | null
  roughTex: Texture | null
  records: Set<TrackedMaterial>
}

interface TrackedMaterial {
  mat: MeshStandardMaterial
  kind: PbrTextureKind | null
  entry: KindEntry | null
  normalOnly: boolean
  hasTriplanarShader: boolean
  hasUvMapShader: boolean
  hasSssShader: boolean
  baseEnvMapIntensity: number
  targetAlbedo: number
  targetNormal: number
  targetRough: number
  targetSss: number
  uTriScale: IUniform<number>
  uTriAlbedoStrength: IUniform<number>
  uTriNormalStrength: IUniform<number>
  uTriRoughStrength: IUniform<number>
  uSubsurface: IUniform<number>
}

export function createPbrLibrary(opts: PbrLibraryOpts): PbrLibrary {
  let currentTier: QualityTier = opts.tier
  let disposed = false
  const isBrowser = typeof document !== 'undefined'
  const maxAniso = Math.max(1, opts.maxAnisotropy ?? 4)
  const anisotropyFor = (tier: QualityTier): number => Math.min(tier === 'high' ? 4 : 2, maxAniso)

  // 1×1 中性佔位貼圖：載入前維持原本色彩與平坦法線，絕不變黑；另含 1×1 預設佔位高度圖供 Ground AO 安全回退。
  const whiteAlbedo = makePixelTexture(255, 255, 255, 255, true)
  const flatNormal = makePixelTexture(128, 128, 255, 255, false)
  const whiteRough = makePixelTexture(255, 255, 255, 255, false)
  const defaultTerrainHeight = makePixelTexture(0, 0, 0, 255, false)
  defaultTerrainHeight.wrapS = ClampToEdgeWrapping
  defaultTerrainHeight.wrapT = ClampToEdgeWrapping
  defaultTerrainHeight.minFilter = LinearFilter
  defaultTerrainHeight.magFilter = LinearFilter
  defaultTerrainHeight.needsUpdate = true

  const uSunDir: IUniform<Vector3> = { value: new Vector3(5, 12, 5).normalize() }
  const uSunColor: IUniform<Color> = { value: new Color(0xffdfa3) }
  const uGoboStrength: IUniform<number> = { value: 0 }
  const uSunTime: IUniform<number> = { value: 0 }
  const uGoboMaxZ: IUniform<number> = { value: DEFAULT_GOBO_MAX_Z }
  let requestedGoboStrength = 0

  // BOTW 風格化光照、地形高度圖 Ground Contact AO 與高度霧共享全域 Uniforms（零新增貼圖採樣與編譯變體）。
  const uShadowTint: IUniform<Color> = { value: new Color(0x4ea2eb) }
  const uRimColor: IUniform<Color> = { value: new Color(0xffe2a6) }
  const uTopBounceColor: IUniform<Color> = { value: new Color(0xfff0cc) }
  let requestedStylizeWeight = 1.0
  const uStylizeWeight: IUniform<number> = {
    value: currentTier === 'low' ? DEFAULT_STYLIZE_LOW_SCALE : requestedStylizeWeight
  }
  const uTerrainHeightMap: IUniform<Texture> = { value: defaultTerrainHeight }
  const uTerrainBounds: IUniform<Vector4> = { value: new Vector4(-44, 44, 0.15, 48.75) }
  const uTerrainYRange: IUniform<Vector2> = { value: new Vector2(-4, 4) }
  const uGroundAoStrength: IUniform<number> = { value: 0 }
  let hasTerrainHeightMap = false
  let requestedGroundAoStrength: number | null = null

  const uFogBaseY: IUniform<number> = { value: DEFAULT_FOG_BASE_Y }
  const uFogHeightFalloff: IUniform<number> = { value: DEFAULT_FOG_HEIGHT_FALLOFF }
  const uSunScatterColor: IUniform<Color> = { value: new Color(0xffe6b8) }
  const uSunScatterStrength: IUniform<number> = { value: DEFAULT_SUN_SCATTER_STRENGTH }

  const syncStylizeWeight = (): void => {
    uStylizeWeight.value = requestedStylizeWeight * (currentTier === 'low' ? DEFAULT_STYLIZE_LOW_SCALE : 1.0)
  }

  let loader: TextureLoader | null = null
  const entries = new Map<PbrTextureKind, KindEntry>()
  const materials = new Set<MeshStandardMaterial>()
  const records = new Set<TrackedMaterial>()
  const textures = new Set<Texture>([whiteAlbedo, flatNormal, whiteRough, defaultTerrainHeight])
  const groupCache = new Map<string, MeshStandardMaterial>()

  let notifyTimer: ReturnType<typeof setTimeout> | null = null
  let notifyRaf: number | null = null
  let notifyPending = false

  const flushNotify = (): void => {
    notifyTimer = null
    notifyRaf = null
    if (!notifyPending || disposed) return
    notifyPending = false
    opts.onTextureLoad?.()
  }

  const scheduleNotify = (): void => {
    if (disposed || !opts.onTextureLoad) return
    notifyPending = true
    if (notifyTimer !== null || notifyRaf !== null) return
    notifyTimer = setTimeout(() => {
      notifyTimer = null
      if (disposed) return
      if (typeof requestAnimationFrame === 'function') {
        notifyRaf = requestAnimationFrame(flushNotify)
      } else {
        flushNotify()
      }
    }, NOTIFY_DEBOUNCE_MS)
  }

  const getLoader = (): TextureLoader | null => {
    if (!isBrowser || disposed) return null
    if (!loader) loader = new TextureLoader()
    return loader
  }

  const configureTexture = (tex: Texture, srgb: boolean): void => {
    tex.colorSpace = srgb ? SRGBColorSpace : NoColorSpace
    tex.wrapS = RepeatWrapping
    tex.wrapT = RepeatWrapping
    tex.anisotropy = anisotropyFor(currentTier)
    tex.needsUpdate = true
  }

  const syncRecord = (rec: TrackedMaterial): void => {
    const scale = TIER_SCALE[currentTier]
    const entry = rec.entry
    const canSample = (rec.hasTriplanarShader || rec.hasUvMapShader) && entry !== null
    rec.uTriAlbedoStrength.value = canSample && !rec.normalOnly && entry.hasAlbedo
      ? rec.targetAlbedo * scale.albedo
      : 0
    rec.uTriNormalStrength.value = canSample && entry.hasNormal
      ? rec.targetNormal * scale.normal
      : 0
    rec.uTriRoughStrength.value = canSample && entry.hasRough
      ? rec.targetRough * scale.rough
      : 0
    rec.uSubsurface.value = rec.hasSssShader ? rec.targetSss * scale.sss : 0
    rec.mat.envMapIntensity = rec.baseEnvMapIntensity * scale.env
  }

  const syncEntryRecords = (entry: KindEntry): void => {
    for (const rec of entry.records) syncRecord(rec)
  }

  const ensureEntry = (kind: PbrTextureKind): KindEntry => {
    let entry = entries.get(kind)
    if (!entry) {
      entry = {
        kind,
        uMap: { value: whiteAlbedo },
        uNormal: { value: flatNormal },
        uRough: { value: whiteRough },
        reqAlbedo: false,
        reqNormal: false,
        reqRough: false,
        hasAlbedo: false,
        hasNormal: false,
        hasRough: false,
        albedoTex: null,
        normalTex: null,
        roughTex: null,
        records: new Set<TrackedMaterial>()
      }
      entries.set(kind, entry)
    }
    return entry
  }

  const loadSlot = (
    url: string,
    srgb: boolean,
    onReady: (tex: Texture) => void
  ): Texture | null => {
    const texLoader = getLoader()
    if (!texLoader) return null
    const pending = texLoader.load(
      url,
      (loaded: Texture) => {
        if (disposed) {
          loaded.dispose()
          return
        }
        textures.add(loaded)
        configureTexture(loaded, srgb)
        onReady(loaded)
        scheduleNotify()
      },
      undefined,
      () => {
        // 載入失敗時維持 1×1 中性佔位貼圖與強度 0，避免材質變黑。
      }
    )
    textures.add(pending)
    return pending
  }

  const requestKindTextures = (entry: KindEntry, needAlbedo: boolean): void => {
    // Keep color maps on low. Only fetch normal and roughness maps on higher tiers.
    if (!isBrowser || disposed) return
    const urls = PBR_URLS[entry.kind]

    if (needAlbedo && !entry.reqAlbedo) {
      entry.reqAlbedo = true
      entry.albedoTex = loadSlot(urls.albedo, true, (tex: Texture) => {
        entry.uMap.value = tex
        entry.hasAlbedo = true
        syncEntryRecords(entry)
      })
    }
    if (currentTier !== 'low' && !entry.reqNormal) {
      entry.reqNormal = true
      entry.normalTex = loadSlot(urls.normal, false, (tex: Texture) => {
        entry.uNormal.value = tex
        entry.hasNormal = true
        syncEntryRecords(entry)
      })
    }
    if (currentTier === 'high' && !entry.reqRough) {
      entry.reqRough = true
      entry.roughTex = loadSlot(urls.rough, false, (tex: Texture) => {
        entry.uRough.value = tex
        entry.hasRough = true
        syncEntryRecords(entry)
      })
    }
  }

  const attachShader = (
    rec: TrackedMaterial,
    useTriplanar: boolean,
    useUvMap: boolean,
    useSss: boolean,
    useBotw: boolean
  ): void => {
    rec.hasTriplanarShader = useTriplanar
    rec.hasUvMapShader = useUvMap
    rec.hasSssShader = useSss
    const hasPbrMap = useTriplanar || useUvMap
    const useGobo = hasPbrMap
    const needWorldVaryings = hasPbrMap || useBotw
    const useHeightFog = needWorldVaryings
    if (!hasPbrMap && !useSss && !useBotw) return

    const { mat, normalOnly } = rec
    mat.customProgramCacheKey = (): string =>
      `forest-pbr:tri${useTriplanar ? 1 : 0}:uv${useUvMap ? 1 : 0}:no${hasPbrMap && normalOnly ? 1 : 0}:sss${useSss ? 1 : 0}:gobo${useGobo ? 1 : 0}:botw${useBotw ? 1 : 0}:flat${mat.flatShading ? 1 : 0}`

    mat.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms, _renderer: WebGLRenderer): void => {
      let fragPars = '#include <common>'
      if (hasPbrMap && rec.entry) {
        shader.uniforms.uTriScale = rec.uTriScale
        shader.uniforms.uTriNormalStrength = rec.uTriNormalStrength
        shader.uniforms.uTriRoughStrength = rec.uTriRoughStrength
        shader.uniforms.uTriNormal = rec.entry.uNormal
        shader.uniforms.uTriRough = rec.entry.uRough
        fragPars += useTriplanar ? TRI_FRAG_BASE_PARS : UV_FRAG_BASE_PARS

        if (!normalOnly) {
          shader.uniforms.uTriAlbedoStrength = rec.uTriAlbedoStrength
          shader.uniforms.uTriMap = rec.entry.uMap
          fragPars += TRI_FRAG_ALBEDO_PARS
        }

        if (useTriplanar) {
          shader.vertexShader = replaceChunk(shader.vertexShader, '#include <common>', TRI_VERT_PARS)
          shader.vertexShader = replaceChunk(shader.vertexShader, '#include <defaultnormal_vertex>', TRI_VERT_NORM)
          shader.vertexShader = replaceChunk(shader.vertexShader, '#include <worldpos_vertex>', TRI_VERT_POS)

          const mapSnippet = normalOnly ? TRI_FRAG_WEIGHTS : TRI_FRAG_WEIGHTS + TRI_FRAG_ALBEDO
          shader.fragmentShader = replaceChunk(shader.fragmentShader, '#include <map_fragment>', mapSnippet)
          shader.fragmentShader = replaceChunk(shader.fragmentShader, '#include <roughnessmap_fragment>', TRI_FRAG_ROUGH)
          shader.fragmentShader = replaceChunk(shader.fragmentShader, '#include <normal_fragment_maps>', TRI_FRAG_NORMAL)
        } else {
          shader.vertexShader = replaceChunk(shader.vertexShader, '#include <common>', UV_VERT_PARS)
          shader.vertexShader = replaceChunk(shader.vertexShader, '#include <uv_vertex>', UV_VERT_POS)
          shader.vertexShader = replaceChunk(shader.vertexShader, '#include <defaultnormal_vertex>', TRI_VERT_NORM)
          shader.vertexShader = replaceChunk(shader.vertexShader, '#include <worldpos_vertex>', TRI_VERT_POS)

          if (!normalOnly) {
            shader.fragmentShader = replaceChunk(shader.fragmentShader, '#include <map_fragment>', UV_FRAG_ALBEDO)
          }
          shader.fragmentShader = replaceChunk(shader.fragmentShader, '#include <roughnessmap_fragment>', UV_FRAG_ROUGH)
          shader.fragmentShader = replaceChunk(shader.fragmentShader, '#include <normal_fragment_maps>', UV_FRAG_NORMAL)
        }
      } else if (needWorldVaryings) {
        // 連 kind: null 或 triplanar: false 的非透明非發光材質也注入唯一一份 vTriPos / vTriNorm。
        shader.vertexShader = replaceChunk(shader.vertexShader, '#include <common>', TRI_VERT_PARS)
        shader.vertexShader = replaceChunk(shader.vertexShader, '#include <defaultnormal_vertex>', TRI_VERT_NORM)
        shader.vertexShader = replaceChunk(shader.vertexShader, '#include <worldpos_vertex>', TRI_VERT_POS)
        fragPars += WORLD_FRAG_VARYINGS
      }

      if (useGobo || useSss || useBotw || useHeightFog) {
        shader.uniforms.uSunDir = uSunDir
        fragPars += SUN_DIR_FRAG_PARS
      }

      if (useGobo || useSss || useBotw) {
        let lightsEnd = '#include <lights_fragment_end>'
        if (useGobo) {
          shader.uniforms.uGoboStrength = uGoboStrength
          shader.uniforms.uSunTime = uSunTime
          shader.uniforms.uGoboMaxZ = uGoboMaxZ
          fragPars += GOBO_FRAG_PARS
          lightsEnd += GOBO_FRAG_BODY
        }
        if (useSss) {
          shader.uniforms.uSunColor = uSunColor
          shader.uniforms.uSubsurface = rec.uSubsurface
          fragPars += SSS_FRAG_PARS
          lightsEnd += SSS_FRAG_BODY
        }
        if (useBotw) {
          shader.uniforms.uShadowTint = uShadowTint
          shader.uniforms.uRimColor = uRimColor
          shader.uniforms.uTopBounceColor = uTopBounceColor
          shader.uniforms.uStylizeWeight = uStylizeWeight
          shader.uniforms.uTerrainHeightMap = uTerrainHeightMap
          shader.uniforms.uTerrainBounds = uTerrainBounds
          shader.uniforms.uTerrainYRange = uTerrainYRange
          shader.uniforms.uGroundAoStrength = uGroundAoStrength
          fragPars += BOTW_FRAG_PARS
          lightsEnd += BOTW_FRAG_BODY
        }
        shader.fragmentShader = replaceChunk(shader.fragmentShader, '#include <lights_fragment_end>', lightsEnd)
      }

      if (useHeightFog) {
        shader.uniforms.uFogBaseY = uFogBaseY
        shader.uniforms.uFogHeightFalloff = uFogHeightFalloff
        shader.uniforms.uSunScatterColor = uSunScatterColor
        shader.uniforms.uSunScatterStrength = uSunScatterStrength
        fragPars += HEIGHT_FOG_FRAG_PARS
        shader.fragmentShader = replaceChunk(shader.fragmentShader, '#include <fog_fragment>', HEIGHT_FOG_FRAG_BODY)
      }

      shader.fragmentShader = replaceChunk(shader.fragmentShader, '#include <common>', fragPars)
    }
  }

  const createInternal = (
    matOpts: PbrMaterialOpts,
    roughStrength = DEFAULT_ROUGH_STRENGTH,
    skipStylize = false
  ): MeshStandardMaterial => {
    const base = matOpts.base
    const params: MeshStandardMaterialParameters = base ? { ...base } : {}

    if (matOpts.color !== undefined) params.color = matOpts.color
    params.roughness = matOpts.roughness ?? base?.roughness ?? 0.85
    params.metalness = matOpts.metalness ?? base?.metalness ?? 0
    const baseEnv = matOpts.envMapIntensity ?? base?.envMapIntensity ?? 0.7
    params.envMapIntensity = baseEnv * TIER_SCALE[currentTier].env
    if (matOpts.flatShading !== undefined) params.flatShading = matOpts.flatShading
    if (matOpts.vertexColors !== undefined) params.vertexColors = matOpts.vertexColors
    if (matOpts.side !== undefined) params.side = matOpts.side
    if (matOpts.transparent !== undefined) params.transparent = matOpts.transparent
    if (matOpts.opacity !== undefined) params.opacity = matOpts.opacity
    if (matOpts.alphaTest !== undefined) params.alphaTest = matOpts.alphaTest
    if (matOpts.depthWrite !== undefined) params.depthWrite = matOpts.depthWrite
    if (matOpts.map !== undefined) params.map = matOpts.map
    if (matOpts.emissive !== undefined) params.emissive = matOpts.emissive
    if (matOpts.emissiveIntensity !== undefined) params.emissiveIntensity = matOpts.emissiveIntensity
    if (matOpts.emissiveMap !== undefined) params.emissiveMap = matOpts.emissiveMap

    const mat = new MeshStandardMaterial(params)
    const kind = matOpts.kind ?? null
    const useUvMap = kind !== null && matOpts.uvMapped === true
    const useTriplanar = kind !== null && !useUvMap && matOpts.triplanar !== false
    const normalOnly = matOpts.normalOnly === true
    const targetSss = clamp(matOpts.subsurface ?? 0, 0, 0.45)
    const useSss = targetSss > 0
    const tileScale = matOpts.tileScale !== undefined && matOpts.tileScale > 0 ? matOpts.tileScale : 1

    const isTransparent = matOpts.transparent === true || base?.transparent === true
    const rawEmissive = matOpts.emissive ?? base?.emissive
    const hasEmissiveColor = rawEmissive !== undefined && (
      typeof rawEmissive === 'number'
        ? (rawEmissive & 0xffffff) !== 0
        : new Color(rawEmissive).getHex() !== 0
    )
    const emissiveIntensityVal = matOpts.emissiveIntensity ?? base?.emissiveIntensity ?? (hasEmissiveColor ? 1 : 0)
    const hasEmissiveMap = (matOpts.emissiveMap ?? base?.emissiveMap) != null
    const isStrongEmissive = base?.toneMapped === false
      || (hasEmissiveColor && emissiveIntensityVal >= 0.5)
      || (hasEmissiveMap && emissiveIntensityVal >= 0.5)
    const useBotw = !skipStylize && !isTransparent && !isStrongEmissive

    const entry = kind !== null && (useTriplanar || useUvMap) ? ensureEntry(kind) : null
    const rec: TrackedMaterial = {
      mat,
      kind,
      entry,
      normalOnly,
      hasTriplanarShader: false,
      hasUvMapShader: false,
      hasSssShader: false,
      baseEnvMapIntensity: baseEnv,
      targetAlbedo: clamp(matOpts.albedoStrength ?? 0.85, 0, 1),
      targetNormal: Math.max(0, matOpts.normalScale ?? 0.7),
      targetRough: clamp(roughStrength, 0, 1),
      targetSss,
      uTriScale: { value: tileScale },
      uTriAlbedoStrength: { value: 0 },
      uTriNormalStrength: { value: 0 },
      uTriRoughStrength: { value: 0 },
      uSubsurface: { value: 0 }
    }

    if (entry) {
      entry.records.add(rec)
      requestKindTextures(entry, !normalOnly)
    }

    attachShader(rec, useTriplanar, useUvMap, useSss, useBotw)
    syncRecord(rec)

    if (!disposed) {
      materials.add(mat)
      records.add(rec)
    }
    return mat
  }

  return {
    create(matOpts: PbrMaterialOpts): MeshStandardMaterial {
      return createInternal(matOpts)
    },

    getGroupMaterial(group: Exclude<PbrGroup, 'emissive'>, flat?: boolean): MeshStandardMaterial {
      const preset = GROUP_PRESETS[group]
      const useFlat = flat ?? preset.flatShading
      const key = `${group}:${useFlat ? 1 : 0}`
      const cached = groupCache.get(key)
      if (cached) return cached
      const mat = createInternal(
        { ...preset, color: preset.color ?? 0xffffff, flatShading: useFlat },
        preset.roughStrength,
        preset.skipStylize === true
      )
      if (!disposed) groupCache.set(key, mat)
      return mat
    },

    setSun(dir: Vector3, color: Color, intensity: number): void {
      if (dir.lengthSq() > 1e-8) uSunDir.value.copy(dir).normalize()
      uSunColor.value.copy(color).multiplyScalar(Math.max(0, intensity))
    },

    setTier(tier: QualityTier): void {
      if (tier === currentTier || disposed) return
      currentTier = tier
      uGoboStrength.value = tier === 'low' ? 0 : requestedGoboStrength
      syncStylizeWeight()
      const aniso = anisotropyFor(tier)

      for (const entry of entries.values()) {
        const ready: (Texture | null)[] = [
          entry.hasAlbedo ? entry.albedoTex : null,
          entry.hasNormal ? entry.normalTex : null,
          entry.hasRough ? entry.roughTex : null
        ]
        for (const tex of ready) {
          if (tex && tex.anisotropy !== aniso) {
            tex.anisotropy = aniso
            tex.needsUpdate = true
          }
        }
      }

      for (const rec of records) {
        if (rec.entry) requestKindTextures(rec.entry, !rec.normalOnly)
        syncRecord(rec)
      }
    },

    setGobo(strength: number, time?: number, maxZ?: number): void {
      if (disposed) return
      requestedGoboStrength = Number.isFinite(strength) ? clamp(strength, 0, 1) : 0
      if (time !== undefined && Number.isFinite(time)) uSunTime.value = time
      if (maxZ !== undefined && Number.isFinite(maxZ)) uGoboMaxZ.value = maxZ
      uGoboStrength.value = currentTier === 'low' ? 0 : requestedGoboStrength
    },

    setAtmosphereStyle(styleOpts: PbrAtmosphereStyleOpts): void {
      if (disposed || !styleOpts) return
      if (styleOpts.shadowTint) uShadowTint.value.copy(styleOpts.shadowTint)
      if (styleOpts.rimColor) uRimColor.value.copy(styleOpts.rimColor)
      if (styleOpts.topBounceColor) uTopBounceColor.value.copy(styleOpts.topBounceColor)
      if (styleOpts.stylizeWeight !== undefined && Number.isFinite(styleOpts.stylizeWeight)) {
        requestedStylizeWeight = clamp(styleOpts.stylizeWeight, 0, 2)
        syncStylizeWeight()
      }
      if (styleOpts.fogBaseY !== undefined && Number.isFinite(styleOpts.fogBaseY)) {
        uFogBaseY.value = styleOpts.fogBaseY
      }
      if (styleOpts.fogHeightFalloff !== undefined && Number.isFinite(styleOpts.fogHeightFalloff)) {
        uFogHeightFalloff.value = clamp(styleOpts.fogHeightFalloff, 0, 2)
      }
      if (styleOpts.sunScatterColor) uSunScatterColor.value.copy(styleOpts.sunScatterColor)
      if (styleOpts.sunScatterStrength !== undefined && Number.isFinite(styleOpts.sunScatterStrength)) {
        uSunScatterStrength.value = clamp(styleOpts.sunScatterStrength, 0, 1.5)
      }
      if (styleOpts.groundAoStrength !== undefined && Number.isFinite(styleOpts.groundAoStrength)) {
        requestedGroundAoStrength = clamp(styleOpts.groundAoStrength, 0, 2)
        uGroundAoStrength.value = hasTerrainHeightMap ? requestedGroundAoStrength : 0
      }
    },

    setTerrainHeightMap(
      tex: DataTexture,
      bounds: readonly [minX: number, maxX: number, minZ: number, maxZ: number],
      minY: number,
      maxY: number
    ): void {
      if (disposed || !tex || !bounds || bounds.length < 4) return
      const [b0, b1, b2, b3] = bounds
      if (
        !Number.isFinite(b0) || !Number.isFinite(b1)
        || !Number.isFinite(b2) || !Number.isFinite(b3)
        || !Number.isFinite(minY) || !Number.isFinite(maxY)
      ) {
        return
      }
      const minX = Math.min(b0, b1)
      const maxX = Math.max(b0, b1)
      const minZ = Math.min(b2, b3)
      const maxZ = Math.max(b2, b3)
      const loY = Math.min(minY, maxY)
      const hiY = Math.max(minY, maxY)
      uTerrainHeightMap.value = tex
      uTerrainBounds.value.set(minX, Math.max(maxX, minX + 1e-4), minZ, Math.max(maxZ, minZ + 1e-4))
      uTerrainYRange.value.set(loY, Math.max(hiY, loY + 1e-4))
      hasTerrainHeightMap = true
      uGroundAoStrength.value = requestedGroundAoStrength ?? 1.0
    },

    dispose(): void {
      if (disposed) return
      disposed = true
      notifyPending = false
      requestedGoboStrength = 0
      uGoboStrength.value = 0
      uStylizeWeight.value = 0
      hasTerrainHeightMap = false
      requestedGroundAoStrength = null
      uGroundAoStrength.value = 0
      uTerrainHeightMap.value = defaultTerrainHeight
      if (notifyTimer !== null) {
        clearTimeout(notifyTimer)
        notifyTimer = null
      }
      if (notifyRaf !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(notifyRaf)
        notifyRaf = null
      }

      for (const entry of entries.values()) {
        if (entry.albedoTex) textures.add(entry.albedoTex)
        if (entry.normalTex) textures.add(entry.normalTex)
        if (entry.roughTex) textures.add(entry.roughTex)
        entry.records.clear()
      }
      entries.clear()

      for (const mat of materials) mat.dispose()
      materials.clear()
      records.clear()
      groupCache.clear()

      for (const tex of textures) tex.dispose()
      textures.clear()
    }
  }
}

function rgbHexToHsl(hex: number): [number, number, number] {
  const r = ((hex >> 16) & 0xff) / 255
  const g = ((hex >> 8) & 0xff) / 255
  const b = (hex & 0xff) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) * 0.5
  const d = max - min
  if (d === 0) return [0, 0, l * 100]
  const s = d / (1 - Math.abs(2 * l - 1))
  let h: number
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0)
  else if (max === g) h = (b - r) / d + 2
  else h = (r - g) / d + 4
  return [h * 60, s * 100, l * 100]
}

export function classifyPbr(shape: string, hex: number, w: number, h: number, d: number): PbrGroup {
  if (shape === 'glow' || shape === 'lightBox') return 'emissive'
  if (shape === 'plank') return 'plank'

  const c = hex & 0xffffff
  if (SMOKE_HEXES.has(c)) return 'smoke'
  if (BRASS_HEXES.has(c)) return 'metal'
  if (c === 0xffffff) return 'plaster'
  if (EYE_HEXES.has(c)) return 'mushroom'

  const [hue, sat, lum] = rgbHexToHsl(c)
  const aw = Math.abs(w)
  const ah = Math.abs(h)
  const ad = Math.abs(d)

  if (shape === 'rock') return sat >= 18 && hue >= 65 && hue <= 185 ? 'foliage' : 'stone'
  if (sat < 14) return 'stone'

  if (hue >= 32 && hue <= 50 && lum >= 70 && sat < 85) return 'plaster'
  if (Math.max(aw, ah, ad) < 0.6 && hue >= 33 && hue <= 45 && sat >= 55 && lum >= 48 && lum <= 68) return 'metal'

  if (hue >= 175 && hue <= 250) return 'roof'
  if (sat >= 47 && (hue >= 340 || hue <= 14)) return 'roof'
  if (hue >= 65 && hue < 175 && sat >= 18) return 'foliage'

  if (shape === 'log' && Math.min(aw, ad) <= 0.06 && hue >= 25 && hue <= 48 && sat >= 25 && sat <= 60) return 'fabric'
  if (hue >= 14 && hue < 65 && sat >= 68 && lum >= 35) return 'mushroom'
  if (hue > 250 && hue < 340) return 'fabric'

  return 'wood'
}

export function shouldRoundBox(w: number, h: number, d: number): boolean {
  const mn = Math.min(w, h, d)
  const mx = Math.max(w, h, d)
  return mn > 1e-4 && mx <= 3 && mx / mn <= 4
}
