

export type Wall = 'n' | 'e' | 's' | 'w'
export type LayoutKey = 'a' | 'b'

export interface Door {
  wall: Wall
  
  offset: number
  width: number
  
  hinge: 'start' | 'end'
  swing: 'in' | 'out'
}

export interface Window {
  wall: Wall
  offset: number
  width: number
}

export interface Heights {
  ceiling: number
  door: number
  
  sill: number
  windowTop: number
}

export interface Room {
  width: number
  length: number
  door: Door
  window: Window
  
  heights?: Heights
}

export type Size = [number, number, number]

export type Fill = 'portas' | 'gavetas' | 'aberto' | 'vao' | 'basculante' | 'nicho' | 'sapateira' | 'cabideiro'

export interface Section {
  fill: Fill
  
  h: number
  
  n: number
}
export interface Module {
  
  w: number
  
  h?: number
  
  parts: Section[]
}

export interface Item {
  id: string
  kind: string
  x: number
  y: number
  
  rot: number
  flip?: boolean
  
  size?: Size
  
  plan?: Module[]
  
  up?: number
  finish: Record<string, string>
}

export interface Layout {
  items: Item[]
  floor: string
  paint: string
}

export interface Project {
  version: 1
  
  id?: string
  name: string
  room: Room
  active: LayoutKey
  layouts: Record<LayoutKey, Layout>
  
  prices: Record<string, number>
  
  budget?: number
}

export interface Pt {
  x: number
  y: number
}

export interface Solid {
  poly: Pt[]
  z0: number
  z1: number
}
