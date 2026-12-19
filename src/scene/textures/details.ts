import { canvasOf, once, rng, wrap } from './noise'

export const pegHoles = once(() => {
  const [c, ctx] = canvasOf(32, 32)
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, 32, 32)
  ctx.fillStyle = '#fff'
  ctx.beginPath()
  ctx.arc(16, 16, 5.5, 0, 7)
  ctx.fill()
  const t = wrap(c, false)
  return t
})

export const leafMap = (sword: boolean) => {
  const [c, ctx] = canvasOf(128, 256)
  if (sword) {
    ctx.fillStyle = '#4f7350'
    ctx.fillRect(0, 0, 128, 256)
    const r = rng(17)
    for (let y = 0; y < 256; y += 5 + r() * 7) {
      ctx.strokeStyle = r() > 0.5 ? '#2c4a36' : '#86a578'
      ctx.lineWidth = 1.5 + r() * 2.5
      ctx.beginPath()
      for (let x = 12; x <= 116; x += 8) ctx.lineTo(x, y + (r() - 0.5) * 5)
      ctx.stroke()
    }
    ctx.fillStyle = '#cdbf62'
    ctx.fillRect(0, 0, 13, 256)
    ctx.fillRect(115, 0, 13, 256)
  } else {
    const g = ctx.createLinearGradient(0, 0, 128, 0)
    for (const [at, tone] of [[0, '#c9d6bd'], [0.5, '#f2f7ea'], [1, '#c9d6bd']] as const) g.addColorStop(at, tone)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 256)
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.moveTo(64, 0)
    ctx.lineTo(64, 256)
    ctx.lineWidth = 3
    for (let y = 20; y < 256; y += 34) for (const s of [0, 128]) {
      ctx.moveTo(64, y + 26)
      ctx.lineTo(s, y - 14)
    }
    ctx.stroke()
  }
  return wrap(c, true)
}

export const screenMap = () => {
  const [c, ctx] = canvasOf(640, 400)
  const g = ctx.createLinearGradient(0, 0, 640, 400)
  g.addColorStop(0, '#24305a')
  g.addColorStop(0.55, '#8d4a5c')
  g.addColorStop(1, '#e09a63')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 640, 400)
  ctx.fillStyle = '#ffffff14'
  for (const [x, y, r] of [[520, 70, 150], [90, 360, 190]]) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, 7)
    ctx.fill()
  }
  ctx.fillStyle = '#f6f1e9'
  ctx.beginPath()
  ctx.roundRect(110, 62, 420, 276, 12)
  ctx.fill()
  ctx.fillStyle = '#e4dacb'
  ctx.beginPath()
  ctx.roundRect(110, 62, 120, 276, [12, 0, 0, 12])
  ctx.fill()
  const r = rng(5)
  for (let y = 96; y < 310; y += 24) {
    ctx.fillStyle = '#b9a893'
    ctx.fillRect(128, y, 44 + r() * 38, 7)
    ctx.fillStyle = y === 96 ? '#2f4672' : '#cfc5b6'
    ctx.fillRect(256, y, y === 96 ? 130 : 150 + r() * 96, y === 96 ? 12 : 7)
  }
  return wrap(c, true)
}
