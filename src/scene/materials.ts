import { Color, DoubleSide, MeshStandardMaterial, type Texture } from 'three'
import { finish, type FinishGroup } from '../model/finishes'
import {
  artMap, brushed, corkMap, FLOOR_ROUGH, floorMap, leafMap, pegHoles, screenMap, rugMap, shagBump, sisalMap, weaveBump, weaveMap, woodBump, woodMap,
  type RugStyle,
} from './textures'

const cache = new Map<string, MeshStandardMaterial>()
const memo = (key: string, make: () => MeshStandardMaterial) => {
  let m = cache.get(key)
  if (!m) cache.set(key, (m = make()))
  return m
}

const rugTex = new Map<RugStyle, Texture>()
let rugRelief: Texture | null = null
const rugBump = () => {
  if (!rugRelief) {
    rugRelief = weaveBump().clone()
    rugRelief.repeat.set(9, 7)
  }
  return rugRelief
}
const rugPattern = (style: RugStyle) => {
  if (!rugTex.has(style)) rugTex.set(style, rugMap(style))
  return rugTex.get(style)!
}

export const shades = new Set<MeshStandardMaterial>()

export const wood = (id: string) =>
  memo(`wood:${id}`, () =>
    id === 'laca'
      ? new MeshStandardMaterial({ color: '#e9e4dc', roughness: 0.42 })
      : new MeshStandardMaterial({
          map: woodMap(id), bumpMap: woodBump(), bumpScale: 0.35, roughness: id === 'ebano' ? 0.5 : 0.58,
        }))

export const metal = (id: string) =>
  memo(`metal:${id}`, () => {
    switch (id) {
      case 'branco': return new MeshStandardMaterial({ color: '#e8e5e0', roughness: 0.45, metalness: 0.05 })
      case 'aco': return new MeshStandardMaterial({ color: '#b9bcc0', roughness: 0.5, metalness: 0.95, roughnessMap: brushed() })
      case 'latao': return new MeshStandardMaterial({ color: '#c79a4b', roughness: 0.42, metalness: 0.95, roughnessMap: brushed() })
      default: return new MeshStandardMaterial({ color: '#25252a', roughness: 0.55, metalness: 0.35 })
    }
  })

export const casing = (id: string) =>
  id === 'aco' ? memo('casing:aco', () => new MeshStandardMaterial({ color: '#b9bcc1', roughness: 0.42, metalness: 0.55 })) : metal(id)

export const fabric = (id: string) =>
  memo(`fabric:${id}`, () =>
    new MeshStandardMaterial({
      color: new Color(finish('fabric', id).swatch).multiplyScalar(1.45), map: weaveMap(), bumpMap: weaveBump(), bumpScale: 1.1, roughness: 0.96,
    }))

export const shade = (id: string) =>
  memo(`shade:${id}`, () => {
    const c = new Color(finish('fabric', id).swatch)
    const m = new MeshStandardMaterial({
      color: c.clone().multiplyScalar(1.4), map: weaveMap(), roughness: 0.95,
      emissive: c.clone().lerp(new Color('#ffbe78'), 0.45), emissiveMap: weaveMap(), emissiveIntensity: 0,
    })
    shades.add(m)
    return m
  })

export const rug = (id: string, style: RugStyle) =>
  memo(`rug:${id}:${style}`, () => {
    const shag = style === 'felpudo'
    if (shag) shagBump().repeat.set(14, 10)
    return new MeshStandardMaterial({
      color: new Color(finish('fabric', id).swatch).multiplyScalar(shag ? 1.25 : 1.75), map: rugPattern(style),
      bumpMap: shag ? shagBump() : rugBump(), bumpScale: shag ? 3 : 1.5, roughness: 1,
    })
  })

export const sisal = () => memo('sisal', () => {
  const map = sisalMap()
  return new MeshStandardMaterial({ map, bumpMap: map, bumpScale: 1.4, roughness: 1 })
})

export const cork = () => memo('cork', () => new MeshStandardMaterial({ map: corkMap(), bumpMap: corkMap(), bumpScale: 0.8, roughness: 0.95 }))

export const glass = () =>
  memo('vidro', () => new MeshStandardMaterial({ color: '#d9e6ea', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.28, depthWrite: false }))

export const opal = (id: string) =>
  memo(`opal:${id}`, () => {
    const c = new Color(finish('ceramic', id).swatch)
    const m = new MeshStandardMaterial({ color: c, roughness: 0.4, emissive: c.clone().lerp(new Color('#ffcf8f'), 0.6), emissiveIntensity: 0 })
    shades.add(m)
    return m
  })

export const mirror = () => memo('espelho', () => new MeshStandardMaterial({ color: '#e9eef0', roughness: 0.03, metalness: 1 }))

export const holes = () => memo('furos', () => new MeshStandardMaterial({ color: '#1d1a19', roughness: 0.9, alphaMap: pegHoles(), alphaTest: 0.5 }))

export const drape = (id: string) =>
  memo(`drape:${id}`, () =>
    new MeshStandardMaterial({
      color: new Color(finish('fabric', id).swatch).multiplyScalar(1.45), map: weaveMap(), bumpMap: weaveBump(), bumpScale: 0.6, roughness: 0.95, side: DoubleSide,
    }))

export const sheer = () =>
  memo('voil', () => new MeshStandardMaterial({ color: '#fbf8f2', roughness: 0.9, transparent: true, opacity: 0.5, depthWrite: false, side: DoubleSide }))

export const ceramic = (id: string) =>
  memo(`ceramic:${id}`, () => new MeshStandardMaterial({ color: finish('ceramic', id).swatch, roughness: id === 'barro' ? 0.9 : 0.38 }))

export const art = (id: string) => memo(`art:${id}`, () => new MeshStandardMaterial({ map: artMap(id), roughness: 0.92 }))

const veins = new Map<boolean, Texture>()
export const leaf = (color: string, sword = false) =>
  memo(`leaf:${color}:${sword}`, () => {
    if (!veins.has(sword)) veins.set(sword, leafMap(sword))
    return new MeshStandardMaterial({ color, map: veins.get(sword), roughness: 0.55, side: DoubleSide })
  })

export const screen = () =>
  memo('screen', () => {
    const map = screenMap()
    return new MeshStandardMaterial({ color: '#555', map, emissive: '#fff', emissiveMap: map, emissiveIntensity: 0.55, roughness: 0.3 })
  })

export const floor = (id: string) =>
  memo(`floor:${id}`, () =>
    new MeshStandardMaterial({ map: floorMap(id), roughness: FLOOR_ROUGH[id] ?? 0.5, metalness: 0 }))

export const plain = (name: string, color: string, roughness = 0.8, metalness = 0) =>
  memo(`plain:${name}`, () => new MeshStandardMaterial({ color, roughness, metalness }))

export const forSlot = (group: FinishGroup, id: string) =>
  group === 'wood' ? wood(id) : group === 'metal' ? metal(id) : group === 'ceramic' ? ceramic(id) : fabric(id)
