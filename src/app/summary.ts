import { dims, kindOf } from '../model/catalog'
import { finishLabel, kindName, slotLabel, t } from '../i18n'
import { area, brl, meters } from '../model/format'
import { linesOf, totalOf, type Line } from '../model/rules'
import { OFFERS } from '../model/stores'
import type { Layout, LayoutKey, Project } from '../model/types'
import type { QuoteRequest } from '../model/quote'

export const finishText = (line: Pick<Line, 'kind' | 'finish'>) =>
  kindOf(line.kind).slots.map((s) => `${slotLabel(s.label).toLowerCase()} ${finishLabel(s.group, line.finish[s.id]).toLowerCase()}`).join(', ')

const FONT = '"Archivo Variable", Archivo, sans-serif'

export const composeSheet = (project: Project, layout: Layout, photo: HTMLCanvasElement, plan: HTMLCanvasElement): HTMLCanvasElement => {
  const W = 1240
  const M = 64
  const lines = linesOf(layout, project.prices)
  const photoH = Math.round((photo.height / photo.width) * W)
  const planH = Math.round((plan.height / plan.width) * (W - M * 2))
  const rowH = 76
  const H = photoH + 190 + planH + 90 + Math.max(1, lines.length) * rowH + 210
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const x = c.getContext('2d')!
  x.fillStyle = '#fff'
  x.fillRect(0, 0, W, H)
  x.drawImage(photo, 0, 0, W, photoH)
  x.textBaseline = 'alphabetic'
  const text = (s: string, px: number, py: number, size: number, weight = 450, color = '#2a1a20', align: CanvasTextAlign = 'left', max?: number) => {
    x.font = `${weight} ${size}px ${FONT}`
    x.fillStyle = color
    x.textAlign = align
    x.fillText(s, px, py, max)
  }
  let y = photoH + 82
  text(project.name, M, y, 50, 680, '#2a1a20', 'left', W - M * 2)
  y += 46
  text(`Alternativa ${project.active.toUpperCase()}, ${meters(project.room.width)} × ${meters(project.room.length)}, ${area((project.room.width * project.room.length) / 10000)}`, M, y, 25, 450, '#6b565c')
  y += 40
  x.drawImage(plan, M, y, W - M * 2, planH)
  y += planH + 62
  text(t('summary.pieces'), M, y, 34, 660)
  y += 26
  lines.forEach((l, i) => {
    const k = l.shape
    const shop = l.size ? undefined : OFFERS[l.kind]?.[0]
    x.fillStyle = '#e6dad4'
    x.fillRect(M, y, W - M * 2, 1.5)
    text(String(i + 1), M + 14, y + 46, 24, 650, '#27489c', 'center')
    text(`${l.ids.length} × ${kindName(k)}`, M + 52, y + 33, 25, 620)
    text(`${dims(k)}, ${finishText(l)}${shop ? `. Loja: ${shop.store}` : ''}`, M + 52, y + 61, 19, 430, '#6b565c', 'left', W - M * 2 - 270)
    text(brl(l.total), W - M, y + 46, 26, 600, '#2a1a20', 'right')
    y += rowH
  })
  x.fillStyle = '#2a1a20'
  x.fillRect(M, y, W - M * 2, 3)
  text(t('list.estimate', { count: '' }).replace(/, $/, ''), M, y + 54, 30, 660)
  text(brl(totalOf(layout, project.prices)), W - M, y + 56, 40, 700, '#2a1a20', 'right')
  text(t('summary.prices'), M, y + 108, 19, 430, '#6b565c')
  return c
}

const toBlob = (c: HTMLCanvasElement) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('sem imagem'))), 'image/png'))

const slug = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'home-office'

interface Downloads { save(o: { filename: string; data: Blob }): Promise<unknown> }
const host = () => (window as unknown as { claude?: { use(n: string): Promise<Downloads | null> } }).claude

export const embedded = (() => {
  try {
    return window.self !== window.top
  } catch {
    return true
  }
})()

export type Saved = 'saved' | 'shared' | 'cancelled' | 'blocked'

export const saveSheet = async (project: Project, sheet: HTMLCanvasElement) =>
  saveFile(project.name, `${slug(project.name)}-${project.active}.png`, await toBlob(sheet))

export const saveAssembly = async (project: Project, views: Partial<Record<LayoutKey, string>> = {}) => {
  const { assemblyPdf } = await import('../pdf/assembly')
  return saveFile(project.name, `${slug(project.name)}-montagem.pdf`, assemblyPdf(project, views).output('blob'))
}

export const saveQuote = async (project: Project, key: LayoutKey, request: QuoteRequest, message: string, view?: string) => {
  const { quotePdf } = await import('../pdf/quote')
  const blob = quotePdf(project, key, request, view).output('blob')
  return saveFile(`Pedido de orçamento, ${project.name}`, `${slug(project.name)}-orcamento.pdf`, blob, message)
}

export const savePhoto = async (project: Project, style: string, dataUrl: string) => {
  const blob = await (await fetch(dataUrl)).blob()
  const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg'
  return saveFile(project.name, `${slug(project.name)}-${style}.${ext}`, blob)
}

const saveFile = async (title: string, filename: string, blob: Blob, text?: string): Promise<Saved> => {
  const claude = host()
  if (claude) {
    const dl = await Promise.race([claude.use('downloads'), new Promise<null>((r) => setTimeout(() => r(null), 4000))])
    if (!dl) return 'blocked'
    try {
      await dl.save({ filename, data: blob })
      return 'saved'
    } catch {
      return 'cancelled'
    }
  }
  const file = new File([blob], filename, { type: blob.type })
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title, ...(text ? { text } : {}) })
      return 'shared'
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled'
    }
  }
  if (embedded) return 'blocked'
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
  return 'saved'
}
