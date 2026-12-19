import { kindOf } from './catalog'
import type { Size } from './types'

export interface Offer {
  store: string
  product: string
  url: string
  price?: number
  seen: string
  size: [number, number, number]
}

export const OFFERS: Record<string, Offer[]> = {
  'mesa-120': [],
  'mesa-160': [],
  'mesa-l': [],
  'cadeira': [],
  'estante-alta': [],
  'estante-baixa': [],
  'gaveteiro': [],
  'luminaria-piso': [],
  'luminaria-mesa': [],
  'tapete': [],
  'tapete-redondo': [],
  'escrivaninha': [],
  'escrivaninha-gavetas': [],
  'planta-piso': [],
  'planta-espada': [],
  'planta-mesa': [],
  'vaso': [],
  'quadro': [],
  'quadro-largo': [],
  'ar-condicionado': [],
  'ventilador-coluna': [],
  'ventilador-mesa': [],
  'notebook': [],
  'monitor': [],
  'cafeteira': [],
  'mesa-redonda': [],
  'mesa-apoio': [],
  'cadeira-visita': [],
  'poltrona': [],
  'prateleira': [],
  'armario-alto': [],
  'armario-baixo': [],
  'armario-aereo': [],
  'arquivo': [],
  'quadro-branco': [],
  'impressora': [],
  'braco-monitor': [],
  'suporte-notebook': [],
  'teclado-mouse': [],
  'caixas-som': [],
  'suporte-headset': [],
  'ring-light': [],
  'cadeira-gamer': [],
  'puff': [],
  'puff-bau': [],
  'banqueta': [],
  'sofa-2l': [],
  'pegboard': [],
  'nicho': [],
  'estante-nichos': [],
  'estante-escada': [],
  'gaveteiro-volante': [],
  'aparador': [],
  'armario-vitrine': [],
  'luminaria-arco': [],
  'pendente': [],
  'trilho-spots': [],
  'arandela': [],
  'luminaria-cogumelo': [],
  'tapete-felpudo': [],
  'tapete-geometrico': [],
  'tapete-sisal': [],
  'passadeira': [],
  'planta-ficus': [],
  'planta-palmeira': [],
  'planta-zamioculca': [],
  'samambaia': [],
  'cacto': [],
  'poster': [],
  'trio-quadros': [],
  'espelho': [],
  'cortica': [],
  'cortina': [],
  'cortina-voil': [],
  'persiana-rolo': [],
  'persiana-horizontal': [],
}

export interface StoreSearch { store: string; at: string; url: (terms: string) => string }

export const SEARCH: StoreSearch | null = {
  store: 'Amazon',
  at: 'na Amazon',
  url: (terms) => `https://www.amazon.com.br/s?k=${encodeURIComponent(terms)}`,
}

export const TERMS: Record<string, string> = {
  'mesa-120': 'mesa escritorio 120x60',
  'mesa-160': 'mesa escritorio 160x75',
  'mesa-l': 'mesa escritorio em l 160x140',
  'cadeira': 'cadeira escritorio ergonomica',
  'estante-alta': 'estante industrial 5 prateleiras 80cm',
  'estante-baixa': 'estante baixa nichos 120cm',
  'gaveteiro': 'gaveteiro escritorio 40cm',
  'luminaria-piso': 'luminaria de piso cupula',
  'luminaria-mesa': 'luminaria de mesa articulada',
  'tapete': 'tapete sala 200x140',
  'tapete-redondo': 'tapete redondo 150cm',
  'escrivaninha': 'escrivaninha 100x50',
  'escrivaninha-gavetas': 'escrivaninha com gavetas 120x55',
  'planta-piso': 'costela de adao planta vaso',
  'planta-espada': 'espada de sao jorge vaso',
  'planta-mesa': 'planta de mesa vaso pequeno',
  'vaso': 'vaso ceramica decorativo',
  'quadro': 'quadro decorativo moldura 50x70',
  'quadro-largo': 'quadro decorativo moldura 100x70',
  'ar-condicionado': 'ar condicionado split inverter',
  'ventilador-coluna': 'ventilador de coluna',
  'ventilador-mesa': 'ventilador de mesa',
  'notebook': 'notebook',
  'monitor': 'monitor',
  'cafeteira': 'cafeteira',
  'mesa-redonda': 'mesa redonda 90cm',
  'mesa-apoio': 'mesa de apoio lateral redonda 45cm',
  'cadeira-visita': 'cadeira fixa escritorio',
  'poltrona': 'poltrona decorativa',
  'prateleira': 'prateleira de parede 80cm',
  'armario-alto': 'armario escritorio alto com portas 80cm',
  'armario-baixo': 'armario baixo escritorio 120cm',
  'armario-aereo': 'armario aereo escritorio 80cm',
  'arquivo': 'arquivo de aco escritorio gavetas',
  'quadro-branco': 'quadro branco 120x80',
  'impressora': 'impressora multifuncional',
  'braco-monitor': 'braco articulado monitor mesa',
  'suporte-notebook': 'suporte notebook ergonomico aluminio',
  'teclado-mouse': 'kit teclado e mouse sem fio',
  'caixas-som': 'caixa de som para computador par',
  'suporte-headset': 'suporte para headset de mesa',
  'ring-light': 'ring light de mesa com tripe',
  'cadeira-gamer': 'cadeira gamer reclinavel',
  'puff': 'puff redondo 45cm',
  'puff-bau': 'puff bau 70cm',
  'banqueta': 'banqueta madeira 65cm',
  'sofa-2l': 'sofa 2 lugares 150cm',
  'pegboard': 'pegboard painel organizador 80x60',
  'nicho': 'nicho de parede madeira 40cm',
  'estante-nichos': 'estante 8 nichos 77cm',
  'estante-escada': 'estante escada madeira 60cm',
  'gaveteiro-volante': 'gaveteiro volante com rodinhas 3 gavetas',
  'aparador': 'aparador ripado 140cm',
  'armario-vitrine': 'armario com porta de vidro 80cm',
  'luminaria-arco': 'luminaria de piso arco',
  'pendente': 'pendente cupula metal 40cm',
  'trilho-spots': 'trilho eletrificado com spots',
  'arandela': 'arandela de parede',
  'luminaria-cogumelo': 'luminaria cogumelo de mesa',
  'tapete-felpudo': 'tapete felpudo 200x150',
  'tapete-geometrico': 'tapete kilim geometrico 230x160',
  'tapete-sisal': 'tapete sisal com borda 200x140',
  'passadeira': 'passadeira tapete 200x70',
  'planta-ficus': 'figueira lira planta vaso',
  'planta-palmeira': 'palmeira rafis vaso',
  'planta-zamioculca': 'zamioculca planta vaso',
  'samambaia': 'samambaia cuia suspensa',
  'cacto': 'cacto vaso pequeno',
  'poster': 'quadro poster moldura 60x90',
  'trio-quadros': 'kit 3 quadros decorativos 35x50',
  'espelho': 'espelho redondo 60cm',
  'cortica': 'quadro de cortica 90x60',
  'cortina': 'cortina linho 200x240',
  'cortina-voil': 'cortina blackout com voil 200x240',
  'persiana-rolo': 'persiana rolo 150x130',
  'persiana-horizontal': 'persiana horizontal madeira 150x130',
}

export interface StoreLink {
  kind: 'offer' | 'search'
  store: string
  
  at: string
  url: string
  offer?: Offer
}

const atOf = (store: string) => `na ${store}`

const termsFor = (kindId: string, size?: Size) =>
  size ? TERMS[kindId].replace(/\d+x\d+/, `${size[0]}x${kindOf(kindId).wall === undefined ? size[1] : size[2]}`).replace(/\d+cm/, `${size[0]}cm`) : TERMS[kindId]

const suits = (o: Offer, size: Size) => o.size.every((v, i) => Math.abs(v - size[i]) <= 2)

export const storeLinks = (kindId: string, offers = OFFERS, search: StoreSearch | null = SEARCH, size?: Size): StoreLink[] => {
  const own = (offers[kindId] ?? []).filter((o) => !size || suits(o, size))
  if (own.length) return own.map((offer) => ({ kind: 'offer', store: offer.store, at: atOf(offer.store), url: offer.url, offer }))
  
  if (!TERMS[kindId]) return []
  return search ? [{ kind: 'search', store: search.store, at: search.at, url: search.url(termsFor(kindId, size)) }] : []
}

export const offerProblems = (o: Offer): string[] => {
  const bad: string[] = []
  if (!o.store.trim() || !o.product.trim()) bad.push('falta a loja ou o produto')
  if (!/^https:\/\/[^\s]+\.[^\s]+$/.test(o.url)) bad.push('o link precisa começar com https://')
  if (!(Number.isInteger(o.price) && o.price! > 0)) bad.push('preço inválido')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(o.seen) || Number.isNaN(Date.parse(o.seen))) bad.push('data inválida')
  if (o.size.length !== 3 || o.size.some((v) => !(v > 0))) bad.push('medidas inválidas')
  return bad
}
