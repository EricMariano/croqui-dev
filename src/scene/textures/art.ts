import { canvasOf, tileNoise, wrap } from './noise'
import { weave } from './surfaces'

const ART: Record<string, (c: CanvasRenderingContext2D, n: number) => void> = {
  arcos: (c, n) => {
    c.fillStyle = '#f1e6d4'
    c.fillRect(0, 0, n, n)
    c.fillStyle = '#d9993f'
    c.beginPath()
    c.arc(n * 0.64, n * 0.25, n * 0.095, 0, 7)
    c.fill()
    const arch = (x: number, r: number, tones: string[]) => tones.forEach((t, i) => {
      const k = r * (1 - i / (tones.length + 0.6))
      c.fillStyle = t
      c.beginPath()
      c.moveTo(x - k, n)
      c.lineTo(x - k, n * 0.66)
      c.arc(x, n * 0.66, k, Math.PI, 0)
      c.lineTo(x + k, n)
      c.fill()
    })
    arch(n * 0.42, n * 0.27, ['#c0573a', '#f1e6d4', '#d98b62', '#f1e6d4', '#7d2f2a'])
    arch(n * 0.71, n * 0.15, ['#2f4672', '#8fa3b8', '#f1e6d4'])
  },
  serra: (c, n) => {
    const sky = c.createLinearGradient(0, 0, 0, n)
    sky.addColorStop(0, '#e9c9a6')
    sky.addColorStop(0.6, '#f3e4cf')
    c.fillStyle = sky
    c.fillRect(0, 0, n, n)
    c.fillStyle = '#d9694a'
    c.beginPath()
    c.arc(n * 0.66, n * 0.38, n * 0.075, 0, 7)
    c.fill()
    ;['#a9bccb', '#7f9cb7', '#567a9f', '#355a82', '#1f3c5f'].forEach((tone, i) => {
      const ridge = tileNoise(5 + i, 1, 101 + i * 7)
      const fine = tileNoise(19, 1, 211 + i * 5)
      c.fillStyle = tone
      c.beginPath()
      c.moveTo(0, n)
      for (let x = 0; x <= n; x += 3) c.lineTo(x, n * (0.44 + i * 0.075 - (ridge(x / n, 0) - 0.5) * 0.16 - fine(x / n, 0) * 0.02))
      c.lineTo(n, n)
      c.fill()
    })
  },
  folhas: (c, n) => {
    c.fillStyle = '#efe8d8'
    c.fillRect(0, 0, n, n)
    const stem = (x: number, lean: number, top: number, tone: string, size: number) => {
      const at = (t: number) => [x + lean * t * t * n, n * (0.94 - (0.94 - top) * t)] as const
      c.strokeStyle = c.fillStyle = tone
      c.lineWidth = n * 0.006
      c.beginPath()
      for (let t = 0; t <= 1.001; t += 0.05) c.lineTo(...at(t))
      c.stroke()
      for (let i = 0; i < 9; i++) {
        const [px, py] = at(0.2 + i * 0.1)
        const s = size * n * (1.15 - i * 0.08)
        c.save()
        c.translate(px, py)
        c.rotate((i % 2 ? 1 : -1) * 0.95 + lean)
        c.beginPath()
        c.moveTo(0, 0)
        c.quadraticCurveTo(s * 0.34, -s * 0.5, 0, -s)
        c.quadraticCurveTo(-s * 0.34, -s * 0.5, 0, 0)
        c.fill()
        c.restore()
      }
    }
    stem(n * 0.6, 0.1, 0.18, '#8fa07c', 0.17)
    stem(n * 0.44, -0.07, 0.1, '#42593f', 0.19)
  },
  linhas: (c, n) => {
    c.fillStyle = '#e9dfcf'
    c.fillRect(0, 0, n, n)
    const blob = (x: number, y: number, r: number, tone: string, seed: number) => {
      const wob = tileNoise(5, 1, seed)
      c.fillStyle = tone
      c.beginPath()
      for (let a = 0; a < 64; a++) {
        const k = r * n * (0.8 + wob(a / 64, 0) * 0.45)
        c.lineTo(x * n + Math.cos((a / 64) * 6.2832) * k, y * n + Math.sin((a / 64) * 6.2832) * k)
      }
      c.fill()
    }
    blob(0.42, 0.36, 0.17, '#cf8a67', 3)
    blob(0.61, 0.62, 0.19, '#b9b39c', 8)
    c.strokeStyle = '#2b2a2e'
    c.lineWidth = n * 0.008
    c.lineCap = 'round'
    c.beginPath()
    for (let t = 0; t <= 1.001; t += 0.005) {
      const a = t * 11
      c.lineTo(n * (0.5 + Math.sin(a) * 0.17 + Math.sin(a * 0.41 + 1) * 0.06), n * (0.14 + t * 0.72 + Math.cos(a * 1.31) * 0.055))
    }
    c.stroke()
  },
}
Object.assign(ART, {
  ondas: (c: CanvasRenderingContext2D, n: number) => {
    c.fillStyle = '#efe6d6'
    c.fillRect(0, 0, n, n)
    ;['#a9c4cf', '#6e9bb0', '#2f5f7a', '#1e3d55', '#c9b48e'].forEach((tone, i) => {
      c.fillStyle = tone
      c.beginPath()
      c.moveTo(0, n)
      const base = n * (0.34 + i * 0.13)
      for (let x = 0; x <= n; x += 4) c.lineTo(x, base + Math.sin((x / n) * Math.PI * (2.2 + i * 0.3) + i * 1.7) * n * 0.045)
      c.lineTo(n, n)
      c.fill()
    })
    c.fillStyle = '#e07a4f'
    c.beginPath()
    c.arc(n * 0.3, n * 0.2, n * 0.07, 0, 7)
    c.fill()
  },
  sol: (c: CanvasRenderingContext2D, n: number) => {
    c.fillStyle = '#f3e7d3'
    c.fillRect(0, 0, n, n)
    const bands = ['#f0c27b', '#e9a25f', '#e0874f', '#cf6a45', '#a94e3e', '#6e3a3a']
    c.save()
    c.beginPath()
    c.arc(n / 2, n * 0.62, n * 0.34, Math.PI, 0)
    c.clip()
    bands.forEach((tone, i) => {
      c.fillStyle = tone
      c.fillRect(0, n * 0.28 + i * n * 0.058, n, n * 0.058)
    })
    c.restore()
    c.fillStyle = '#3c4f45'
    c.fillRect(n * 0.1, n * 0.62, n * 0.8, n * 0.012)
    c.fillStyle = '#c8b89c'
    for (let i = 0; i < 4; i++) c.fillRect(n * (0.22 + i * 0.07), n * (0.68 + i * 0.045), n * (0.56 - i * 0.14), n * 0.008)
  },
  bauhaus: (c: CanvasRenderingContext2D, n: number) => {
    c.fillStyle = '#efe7d8'
    c.fillRect(0, 0, n, n)
    c.fillStyle = '#d4a536'
    c.beginPath()
    c.arc(n * 0.36, n * 0.36, n * 0.22, 0, 7)
    c.fill()
    c.fillStyle = '#2d3d5b'
    c.fillRect(n * 0.5, n * 0.46, n * 0.32, n * 0.38)
    c.fillStyle = '#c0573a'
    c.beginPath()
    c.arc(n * 0.5, n * 0.84, n * 0.2, Math.PI, 0)
    c.fill()
    c.strokeStyle = '#26262a'
    c.lineWidth = n * 0.012
    c.beginPath()
    c.moveTo(n * 0.14, n * 0.66)
    c.lineTo(n * 0.86, n * 0.2)
    c.stroke()
  },
})

export const artMap = (id: string) => {
  const [c, ctx] = canvasOf(768, 768)
  ;(ART[id] ?? ART.arcos)(ctx, 768)
  const grain = weave()
  ctx.globalCompositeOperation = 'multiply'
  ctx.globalAlpha = 0.07
  for (let x = 0; x < 768; x += 384) for (let y = 0; y < 768; y += 384) ctx.drawImage(grain, x, y)
  return wrap(c, true)
}
