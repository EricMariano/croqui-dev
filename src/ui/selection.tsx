import { useEffect, useState } from 'preact/hooks'
import { Check, Columns3, Copy, FlipHorizontal2, Move, Palette, RotateCcw, RotateCw, Ruler, Trash2 } from 'lucide-preact'
import { dims, kindOf, pointCenter, shapeOf } from '../model/catalog'
import { brl } from '../model/format'
import { elevation, heightsOf, itemBounds, priceOf, wallOf } from '../model/rules'
import type { Size } from '../model/types'
import { act, selectedItem, set, useApp } from '../app/store'
import { Slider, Stepper, Swatches } from './controls'
import { PlanEditor } from './plan-editor'
import { StoreChip } from './store-links'
import { kindName, slotLabel, t, useI18n } from '../i18n'

export const SelectionBar = () => {
  useI18n()
  const item = useApp(selectedItem)
  const room = useApp((s) => s.project.room)
  const prices = useApp((s) => s.project.prices)
  const [more, setMore] = useState<'plan' | 'size' | 'finish' | 'place' | null>(null)
  useEffect(() => { if (!item) setMore(null) }, [!item])
  if (!item) return null
  const k = shapeOf(item)
  const base = kindOf(item.kind)
  const resize = (axis: 0 | 1 | 2, v: number) => {
    const size: Size = [k.w, k.d, k.h]
    size[axis] = v
    act.resize(item.id, size)
  }
  const b = itemBounds(item)
  const hung = k.wall !== undefined
  const wall = wallOf(item)
  const toggle = (m: 'plan' | 'size' | 'finish' | 'place') => setMore(more === m ? null : m)
  
  const spot = k.ceiling ? t('select.ceiling') : t('select.centerFloor', { n: pointCenter(k, elevation(item)) })
  return (
    <div class="selection" role="group" aria-label={kindName(k)}>
      <header>
        <div>
          <p><b>{kindName(k)}</b><small>{k.point ? t('select.point') : brl(priceOf(prices, item))}</small></p>
          {k.point
            ? <button type="button" class="size" aria-label={t('select.place', { spot })} aria-expanded={more === 'place'} onClick={() => toggle('place')}><Move />{spot}</button>
            : <button type="button" class="size" aria-label={t('select.size', { dims: dims(k) })} aria-expanded={more === 'size'} onClick={() => toggle('size')}><Ruler />{dims(k)}</button>}
        </div>
        <StoreChip piece={item} />
        <button type="button" class="round" aria-label={t('select.done')} onClick={() => set({ selected: null })}><Check /></button>
      </header>
      {more === 'plan' && k.modules && <PlanEditor key={`m${item.id}`} id={item.id} shape={k} />}
      {more === 'size' && (
        <div class="more place" key={`s${item.id}`}>
          <div class="pair sizes">
            <Stepper id="med-largura" label={k.round ? t('select.diameter') : t('select.width')} value={k.w} min={k.range.w[0]} max={k.range.w[1]} onChange={(v) => resize(0, v)} />
            {!k.round && <Stepper id="med-fundo" label={t('select.depth')} value={k.d} min={k.range.d[0]} max={k.range.d[1]} onChange={(v) => resize(1, v)} />}
            {!k.flat && <Stepper id="med-altura" label={t('select.height')} value={k.h} min={k.range.h[0]} max={k.range.h[1]} onChange={(v) => resize(2, v)} />}
          </div>
          <p class="note">{k.modules ? t('select.plannedNote') : t('select.sizeNote')}{' '}
            {item.size && !k.modules && <button type="button" class="link" onClick={() => act.resize(item.id, [base.w, base.d, base.h])}><RotateCcw />{t('select.resetSize', { dims: dims(base) })}</button>}
          </p>
        </div>
      )}
      {more === 'finish' && (
        <div class="more" key={`f${k.id}`}>
          {k.slots.filter((s) => s.id !== 'nicho' || k.modules?.some((m) => m.parts.some((q) => q.fill === 'nicho'))).map((s) => <Swatches label={slotLabel(s.label)} group={s.group} value={item.finish[s.id]} onChange={(v) => act.finish(item.id, s.id, v)} />)}
        </div>
      )}
      {more === 'place' && (
        <div class="more place" key="p">
          <div class="pair">
            {(!hung || wall === 'n' || wall === 's') && <Stepper id="dist-esq" label={t('select.fromLeft')} value={b.x0} min={-50} max={room.width} onChange={(v) => act.move(item.id, item.x + v - b.x0, item.y, `px:${item.id}`)} />}
            {(!hung || wall === 'e' || wall === 'w') && <Stepper id="dist-fundo" label={t('select.fromBack')} value={b.y0} min={-50} max={room.length} onChange={(v) => act.move(item.id, item.x, item.y + v - b.y0, `py:${item.id}`)} />}
            {hung && !k.point && <Stepper id="dist-chao" label={t('select.fromFloor')} value={elevation(item)} min={0} max={heightsOf(room).ceiling - k.h} onChange={(v) => act.raise(item.id, v)} />}
            {hung && k.point && <Stepper id="dist-chao" label={t('select.fromFloorCenter')} value={pointCenter(k, elevation(item))} min={Math.ceil(k.h / 2)} max={heightsOf(room).ceiling - Math.ceil(k.h / 2)} onChange={(v) => act.raise(item.id, v - k.h / 2)} />}
          </div>
          {!hung && !k.ceiling && <Slider id="angulo" label={t('select.angle')} value={Math.round(item.rot)} min={0} max={355} step={5} text={`${Math.round(item.rot)}°`} onChange={(v) => act.turn(item.id, v, `rot:${item.id}`)} />}
        </div>
      )}
      <div class="actions">
        {!k.ceiling && <button type="button" onClick={() => act.quarter(item.id)}><RotateCw />{hung ? t('select.otherWall') : t('select.turn')}</button>}
        {k.modules && <button type="button" aria-pressed={more === 'plan'} onClick={() => toggle('plan')}><Columns3 />{t('select.modules')}</button>}
        {k.flippable && <button type="button" onClick={() => act.flip(item.id)}><FlipHorizontal2 />{t('select.mirror')}</button>}
        <button type="button" aria-pressed={more === 'finish'} onClick={() => toggle('finish')}><Palette />{t('select.colors')}</button>
        <button type="button" aria-pressed={more === 'place'} onClick={() => toggle('place')}><Move />{t('select.adjust')}</button>
        <button type="button" onClick={() => act.duplicate(item.id)}><Copy />{t('select.duplicate')}</button>
        <button type="button" class="danger" onClick={() => act.remove(item.id)}><Trash2 />{t('select.remove')}</button>
      </div>
    </div>
  )
}
