import { useEffect, useState } from 'preact/hooks'
import { FlipHorizontal2, Plus, RotateCcw, Ruler } from 'lucide-preact'
import { CATALOG, dims, furnitureOf, kindOf } from '../model/catalog'
import { pointsOf } from '../model/assembly'
import { finish, type FinishGroup } from '../model/finishes'
import { brl, meters } from '../model/format'
import { resizeRoom, setHeights } from '../model/project'
import { BUDGET, budgetLeft, CEILING, clampOpening, heightsOf, LIMITS, linesOf, priceKey, priceOf, totalOf, wallLength, type Line } from '../model/rules'
import type { Door, Heights, Wall, Window } from '../model/types'
import { act, commit, get, layoutOf, set, useApp, type SpacePart } from '../app/store'
import { Segmented, Slider, Stepper, Swatches } from './controls'
import { StoreLinks } from './store-links'
import { catName, kindName, t, useI18n } from '../i18n'

const WALLS = (): { value: Wall; label: string }[] => [
  { value: 'n', label: t('space.wallN') }, { value: 'e', label: t('space.wallE') }, { value: 's', label: t('space.wallS') }, { value: 'w', label: t('space.wallW') },
]

export const SpacePanel = () => {
  useI18n()
  const room = useApp((s) => s.project.room)
  const opening = useApp((s) => s.opening)
  const part: SpacePart = opening ?? 'medidas'
  const size = (w: number, l: number, key: string) => commit(resizeRoom(get().project, w, l), key)
  const patch = (which: 'door' | 'window', o: Partial<Door & Window>, key = '') => {
    const p = get().project
    commit({ ...p, room: { ...p.room, [which]: clampOpening(p.room, { ...p.room[which], ...o }) } }, key)
  }
  const tall = heightsOf(room)
  const raise = (o: Partial<Heights>) => commit(setHeights(get().project, o), `room:${Object.keys(o).join()}`)
  const open = part === 'medidas' ? null : room[part]
  const len = open ? wallLength(room, open.wall) : 0
  return (
    <div class="panel space">
      <Segmented label={t('space.what')} value={part}
        options={[{ value: 'medidas', label: t('space.measures') }, { value: 'door', label: t('space.door') }, { value: 'window', label: t('space.window') }]}
        onChange={(v) => set({ opening: v === 'medidas' ? null : v, selected: null })} />
      {part === 'medidas' && (
        <div class="pair room-size" key="medidas">
          <div>
            <Stepper id="largura" label={t('space.width')} value={room.width} min={LIMITS.min} max={LIMITS.max} step={5} onChange={(v) => size(v, get().project.room.length, 'room:w')} />
            <Slider id="largura-faixa" label={t('space.width')} value={room.width} min={LIMITS.min} max={LIMITS.max} step={5} text={meters(room.width)} onChange={(v) => size(v, get().project.room.length, 'room:w')} />
          </div>
          <div>
            <Stepper id="comprimento" label={t('space.length')} value={room.length} min={LIMITS.min} max={LIMITS.max} step={5} onChange={(v) => size(get().project.room.width, v, 'room:l')} />
            <Slider id="comprimento-faixa" label={t('space.length')} value={room.length} min={LIMITS.min} max={LIMITS.max} step={5} text={meters(room.length)} onChange={(v) => size(get().project.room.width, v, 'room:l')} />
          </div>
          <button type="button" class="measure-go" onClick={() => set({ sheet: 'medir', selected: null })}><Ruler />{t('space.measure')}</button>
          <div>
            <Stepper id="teto" label={t('space.ceiling')} value={tall.ceiling} min={CEILING.min} max={CEILING.max} step={5} onChange={(ceiling) => raise({ ceiling })} />
            <Slider id="teto-faixa" label={t('space.ceiling')} value={tall.ceiling} min={CEILING.min} max={CEILING.max} step={5} text={meters(tall.ceiling)} onChange={(ceiling) => raise({ ceiling })} />
          </div>
        </div>
      )}
      {open && part !== 'medidas' && (
        <div class="opening" key={part}>
          <Segmented label={t('space.wall')} value={open.wall} options={WALLS()} onChange={(wall) => patch(part, { wall, offset: wallLength(room, wall) / 2 })} />
          <Slider id="posicao" label={t('space.position')} value={open.offset} min={Math.round(open.width / 2 + 8)} max={Math.round(len - open.width / 2 - 8)}
            text={t('space.center', { n: Math.round(open.offset) })} onChange={(offset) => patch(part, { offset }, `${part}:offset`)} />
          {part === 'window' ? (<>
            <Slider id="vao" label={t('space.windowWidth')} value={open.width} min={60} max={Math.min(280, len - 20)} step={5} text={`${open.width} cm`} onChange={(width) => patch(part, { width }, 'window:width')} />
            <div class="pair">
              <Stepper id="peitoril" label={t('space.sill')} value={tall.sill} min={0} max={tall.ceiling - 5 - (tall.windowTop - tall.sill)} step={5}
                onChange={(sill) => raise({ sill, windowTop: sill + tall.windowTop - tall.sill })} />
              <Stepper id="altura-janela" label={t('space.windowHeight')} value={tall.windowTop - tall.sill} min={30} max={tall.ceiling - 5 - tall.sill} step={5}
                onChange={(v) => raise({ windowTop: tall.sill + v })} />
            </div>
          </>) : (<>
            <div class="door-options">
              <Segmented label={t('space.doorWidth')} value={String(room.door.width)} options={['70', '80', '90'].map((v) => ({ value: v, label: v, aria: `${v} cm` }))} onChange={(v) => patch('door', { width: Number(v) })} />
              <Segmented label={t('space.doorSwing')} value={room.door.swing} options={[{ value: 'in', label: t('space.inside'), aria: t('space.swingIn') }, { value: 'out', label: t('space.outside'), aria: t('space.swingOut') }]} onChange={(swing) => patch('door', { swing })} />
              <button type="button" class="ghost" aria-label={t('space.hinge')} title={t('space.hingeTitle')} onClick={() => patch('door', { hinge: room.door.hinge === 'start' ? 'end' : 'start' })}><FlipHorizontal2 /></button>
              <small>{t('space.widthCm')}</small><small>{t('space.opens')}</small><small>{t('space.side')}</small>
            </div>
            <Stepper id="altura-porta" label={t('space.doorHeight')} value={tall.door} min={180} max={tall.ceiling - 5} step={5} onChange={(door) => raise({ door })} />
          </>)}
        </div>
      )}
    </div>
  )
}

const CATS = ['Tudo', ...new Set(CATALOG.map((k) => k.category))]

export const CatalogPanel = () => {
  useI18n()
  const [cat, setCat] = useState('Tudo')
  const thumbs = useThumbs()
  const prices = useApp((s) => s.project.prices)
  const items = useApp((s) => layoutOf(s.project).items)
  return (
    <div class="panel catalog">
      <div class="chips" role="radiogroup" aria-label={t('catalog.category')}>
        {CATS.map((c) => <button type="button" role="radio" aria-checked={c === cat} onClick={() => setCat(c)}>{c === 'Tudo' ? t('catalog.all') : catName(c)}</button>)}
      </div>
      <ul class="cards" key={cat}>
        {CATALOG.filter((k) => cat === 'Tudo' || k.category === cat).map((k) => {
          const n = items.filter((i) => i.kind === k.id).length
          return (
            <li>
              <button type="button" onClick={() => act.add(k.id)} aria-label={t('catalog.add', { name: kindName(k), dims: dims(k), price: k.point ? t('catalog.point') : brl(priceOf(prices, { kind: k.id })) })}>
                <span class="thumb">{thumbs[k.id] ? <img src={thumbs[k.id]} alt="" width="132" height="132" /> : <i />}</span>
                <b>{kindName(k)}</b>
                <small>{dims(k)}</small>
                <span class="price">{k.point ? t('catalog.install') : brl(priceOf(prices, { kind: k.id }))}</span>
                <span class="add" aria-hidden="true"><Plus /></span>
                {n > 0 && <span class="badge" key={n}>{n}</span>}
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

const thumbs: Record<string, string> = {}
const thumbListeners = new Set<() => void>()
export const setThumb = (id: string, url: string) => {
  thumbs[id] = url
  thumbListeners.forEach((f) => f())
}
const useThumbs = () => {
  const [, tick] = useState(0)
  useEffect(() => {
    const f = () => tick((n) => n + 1)
    thumbListeners.add(f)
    f()
    return () => void thumbListeners.delete(f)
  }, [])
  return thumbs
}

export const FinishPanel = () => {
  useI18n()
  const layout = useApp((s) => layoutOf(s.project))
  const common = (group: FinishGroup) => {
    const used = new Set(layout.items.flatMap((i) => kindOf(i.kind).slots.filter((s) => s.group === group && !s.own).map((s) => i.finish[s.id])))
    return { any: used.size > 0, value: used.size === 1 ? [...used][0] : null }
  }
  const groups: [FinishGroup, string][] = [['wood', t('finish.wood')], ['fabric', t('finish.fabric')], ['metal', t('finish.metal')], ['ceramic', t('finish.ceramic')]]
  return (
    <div class="panel finishes">
      <Swatches label={t('finish.floor')} group="floor" value={layout.floor} onChange={(floor) => act.look({ floor })} />
      <Swatches label={t('finish.paint')} group="paint" value={layout.paint} onChange={(paint) => act.look({ paint })} />
      {groups.map(([g, label]) => {
        const c = common(g)
        return c.any ? <Swatches label={label} group={g} value={c.value} onChange={(v) => act.finishAll(g, v)} /> : null
      })}
      <p class="note">{t('finish.note')}</p>
    </div>
  )
}

const PriceField = ({ line }: { line: Line }) => {
  const price = useApp((s) => priceOf(s.project.prices, line))
  const [text, setText] = useState<string | null>(null)
  const done = () => {
    const v = parseFloat((text ?? '').replace(/\./g, '').replace(',', '.'))
    if (Number.isFinite(v) && v >= 0) act.price(line, Math.round(v))
    setText(null)
  }
  return (
    <label class="price-field">
      <span>R$</span>
      <input inputMode="numeric" autocomplete="off" id={`preco-${priceKey(line)}`} aria-label={t('list.unitPrice', { name: kindName(line.shape) })} value={text ?? price.toLocaleString('pt-BR')}
        onFocus={(e) => { setText(String(price)); const t = e.currentTarget; requestAnimationFrame(() => t.select()) }}
        onInput={(e) => setText(e.currentTarget.value)} onBlur={done} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
    </label>
  )
}

export const ListPanel = () => {
  useI18n()
  const project = useApp((s) => s.project)
  const layout = layoutOf(project)
  const lines = linesOf(layout, project.prices)
  const wide = matchMedia('(min-width: 900px)').matches
  if (!lines.length) return (
    <div class="panel empty">
      <p>{t('list.empty', { key: project.active.toUpperCase() })}</p>
      <button type="button" class="primary" onClick={() => set({ tab: 'moveis' })}><Plus />{t('empty.add')}</button>
    </div>
  )
  return (
    <div class="panel list">
      <div class="total">
        <span>{t('list.estimate', { count: t(furnitureOf(layout.items).length === 1 ? 'list.piece_one' : 'list.piece_other', { count: furnitureOf(layout.items).length }) })}</span>
        <b>{brl(totalOf(layout, project.prices))}</b>
      </div>
      <Budget />
      <ul>
        {lines.map((l) => {
          const k = l.shape
          return (
            <li key={l.key}>
              <button type="button" class="line" onClick={() => set({ selected: l.ids[0], opening: null, tab: wide ? 'lista' : null })}>
                <span class="dots">{k.slots.map((s) => <i style={{ background: finish(s.group, l.finish[s.id]).swatch }} />)}</span>
                <span><b>{l.ids.length > 1 ? `${l.ids.length} × ` : ''}{kindName(k)}</b><small>{dims(k)}</small></span>
              </button>
              <PriceField line={l} />
              <StoreLinks piece={l} />
            </li>
          )
        })}
      </ul>
      <Points />
      <p class="note">{t('list.note')}
        {Object.keys(project.prices).length > 0 && (
          <button type="button" class="link" onClick={() => commit({ ...get().project, prices: {} })}><RotateCcw />{t('list.reset')}</button>
        )}
      </p>
      <button type="button" class="primary" onClick={() => set({ sheet: 'resumo' })}>{t('list.summary')}</button>
    </div>
  )
}

const Points = () => {
  const project = useApp((s) => s.project)
  const rows = pointsOf(project.room, layoutOf(project), project.prices)
  const wide = matchMedia('(min-width: 900px)').matches
  if (!rows.length) return null
  return (
    <section class="points" aria-label={t('list.points')}>
      <h3>{t('list.points')}</h3>
      <ul>
        {rows.map((r) => (
          <li key={r.item.id}>
            <button type="button" class="line" onClick={() => set({ selected: r.item.id, opening: null, tab: wide ? 'lista' : null })}>
              <em>{r.tag}</em>
              <span><b>{kindName(r.shape)}</b><small>{r.wall
                ? t('list.pointWall', { wall: t(`summary.wall${r.wall.toUpperCase()}`), from: Math.round(r.from), height: r.height })
                : t('list.pointCeiling', { left: Math.round(r.left), back: Math.round(r.back) })}</small></span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

const Budget = () => {
  const project = useApp((s) => s.project)
  const [text, setText] = useState<string | null>(null)
  const left = budgetLeft(project, layoutOf(project))
  const save = () => {
    const v = Math.round(parseFloat((text ?? '').replace(/\./g, '').replace(',', '.')))
    const { budget, ...rest } = get().project
    if (Number.isFinite(v) && v >= 1) commit({ ...rest, budget: Math.min(BUDGET.max, v) }, 'budget')
    
    else if (budget !== undefined && text !== null && !text.trim()) commit(rest, 'budget')
    setText(null)
  }
  if (text !== null || project.budget !== undefined && left !== null) {
    const used = project.budget ? Math.min(1, (project.budget - (left ?? 0)) / project.budget) : 0
    const over = left !== null && left < 0
    return (
      <div class="budget" data-over={over}>
        <label class="price-field">
          <span>{t('list.budget')}</span>
          <input inputMode="numeric" autocomplete="off" id="orcamento" aria-label={t('list.budgetAria')}
            value={text ?? project.budget?.toLocaleString('pt-BR') ?? ''} placeholder="0"
            ref={(el) => { if (el && text === '' && document.activeElement !== el) el.focus() }}
            onFocus={(e) => { setText(project.budget ? String(project.budget) : text ?? ''); const t = e.currentTarget; requestAnimationFrame(() => t.select()) }}
            onInput={(e) => setText(e.currentTarget.value)} onBlur={save} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
        </label>
        {left !== null && text === null && (<>
          <span class="meter" role="meter" aria-label={t('list.budgetUsed')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(used * 100)}><i style={{ width: `${used * 100}%` }} /></span>
          <small>{over ? t('list.over', { value: brl(-left!) }) : t('list.left', { value: brl(left!) })}</small>
        </>)}
      </div>
    )
  }
  return <button type="button" class="link budget-add" onClick={() => setText('')}><Plus />{t('list.setBudget')}</button>
}
