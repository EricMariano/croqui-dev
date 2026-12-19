import { ExternalLink, Search } from 'lucide-preact'
import { shapeOf, type Piece } from '../model/catalog'
import { brl } from '../model/format'
import { OFFERS, SEARCH, storeLinks, type Offer, type StoreLink } from '../model/stores'
import { kindName, locale, t } from '../i18n'

const linksOf = (p: Piece) => storeLinks(p.kind, OFFERS, SEARCH, p.size)
const atOf = (l: StoreLink) => t('store.at', { store: l.store })

const rel = 'nofollow noopener'
const day = (iso: string) => new Date(iso).toLocaleDateString(locale(), { day: '2-digit', month: '2-digit' })

const sizeNote = (l: StoreLink, piece: Piece) => {
  const k = shapeOf(piece)
  const s = l.offer?.size
  return s && (s[0] !== k.w || s[1] !== k.d || s[2] !== k.h) ? `, ${t('store.size', { size: s.join(' × ') })}` : ''
}

const offerLabel = (l: StoreLink, o: Offer) => (o.price === undefined ? t('store.see', { at: atOf(l) }) : `${o.store}, ${brl(o.price)}`)
const offerNote = (l: StoreLink, piece: Piece) => {
  const size = sizeNote(l, piece)
  return l.offer!.price === undefined ? size.replace(/^, /, '') : `${t('store.seen', { day: day(l.offer!.seen) })}${size}`
}

const linkAria = (l: StoreLink, piece: Piece) =>
  l.offer ? t('store.offer', { product: l.offer.product, at: atOf(l) })
  : t('store.search', { name: kindName(shapeOf(piece)), at: atOf(l) })

export const StoreLinks = ({ piece }: { piece: Piece }) => {
  const links = linksOf(piece)
  if (!links.length) return null
  return (
    <div class="stores">
      {links.map((l) => (
        <a key={l.url} href={l.url} target="_blank" rel={rel} aria-label={linkAria(l, piece)}>
          {l.offer ? <ExternalLink /> : <Search />}
          <span>{l.offer ? <>{offerLabel(l, l.offer)}<small>{offerNote(l, piece)}</small></> : t('store.searchAt', { at: atOf(l) })}</span>
        </a>
      ))}
    </div>
  )
}

export const StoreChip = ({ piece }: { piece: Piece }) => {
  const l = linksOf(piece)[0]
  if (!l) return null
  return (
    <a class="store-chip" href={l.url} target="_blank" rel={rel}
      aria-label={l.offer ? t('store.see', { at: atOf(l) }) : t('store.search', { name: kindName(shapeOf(piece)), at: atOf(l) })}>
      {l.offer ? <ExternalLink /> : <Search />}<span>{l.offer ? t('store.shop') : t('store.find')}</span>
    </a>
  )
}
