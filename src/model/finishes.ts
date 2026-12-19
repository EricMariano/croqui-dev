export type FinishGroup = 'wood' | 'metal' | 'fabric' | 'ceramic' | 'art' | 'floor' | 'paint'

export interface Finish {
  id: string
  name: string
  
  swatch: string
}

export const FINISHES: Record<FinishGroup, Finish[]> = {
  wood: [
    { id: 'carvalho', name: 'Carvalho', swatch: '#c99f6e' },
    { id: 'freijo', name: 'Freijó', swatch: '#a8733f' },
    { id: 'nogueira', name: 'Nogueira', swatch: '#6b432c' },
    { id: 'laca', name: 'Laca branca', swatch: '#ece8e2' },
    { id: 'ebano', name: 'Ebanizado', swatch: '#2e2725' },
  ],
  metal: [
    { id: 'preto', name: 'Preto fosco', swatch: '#26262a' },
    { id: 'branco', name: 'Branco', swatch: '#eeecea' },
    { id: 'aco', name: 'Aço escovado', swatch: '#a9acb0' },
    { id: 'latao', name: 'Latão', swatch: '#bd9550' },
  ],
  fabric: [
    { id: 'linho', name: 'Linho cru', swatch: '#d8cbb8' },
    { id: 'grafite', name: 'Grafite', swatch: '#4a4b52' },
    { id: 'indigo', name: 'Índigo', swatch: '#3a5288' },
    { id: 'terracota', name: 'Terracota', swatch: '#b55b3f' },
    { id: 'mostarda', name: 'Mostarda', swatch: '#c8952f' },
    { id: 'oliva', name: 'Oliva', swatch: '#6d7048' },
  ],
  ceramic: [
    { id: 'barro', name: 'Barro', swatch: '#b8694a' },
    { id: 'porcelana', name: 'Porcelana', swatch: '#ece7de' },
    { id: 'carvao', name: 'Carvão', swatch: '#3f3d40' },
    { id: 'azul', name: 'Azul esmaltado', swatch: '#3f5f93' },
    { id: 'musgo', name: 'Musgo', swatch: '#6f7a58' },
  ],
  art: [
    { id: 'arcos', name: 'Arcos', swatch: '#c9684a' },
    { id: 'serra', name: 'Serra', swatch: '#587aa3' },
    { id: 'folhas', name: 'Folhas', swatch: '#5d7350' },
    { id: 'linhas', name: 'Linhas', swatch: '#e9dfcf' },
    { id: 'ondas', name: 'Ondas', swatch: '#2f5f7a' },
    { id: 'sol', name: 'Sol poente', swatch: '#e0874f' },
    { id: 'bauhaus', name: 'Formas', swatch: '#d4a536' },
  ],
  floor: [
    { id: 'piso-carvalho', name: 'Carvalho claro', swatch: '#cfae84' },
    { id: 'piso-tauari', name: 'Tauari', swatch: '#b0804f' },
    { id: 'piso-imbuia', name: 'Imbuia', swatch: '#6a4731' },
    { id: 'piso-espinha', name: 'Espinha de peixe', swatch: '#c39a6b' },
    { id: 'piso-cimento', name: 'Cimento queimado', swatch: '#b5b1ab' },
    { id: 'piso-porcelanato', name: 'Porcelanato claro', swatch: '#e2ddd4' },
    { id: 'piso-porcelanato-grafite', name: 'Porcelanato grafite', swatch: '#5b5c60' },
    { id: 'piso-marmore', name: 'Mármore branco', swatch: '#eceae6' },
    { id: 'piso-granilite', name: 'Granilite', swatch: '#d3cdc3' },
    { id: 'piso-ceramica', name: 'Cerâmica terracota', swatch: '#b56a4c' },
    { id: 'piso-hidraulico', name: 'Ladrilho hidráulico', swatch: '#d9d1c2' },
    { id: 'piso-carpete', name: 'Carpete grafite', swatch: '#6b6a6e' },
  ],
  paint: [
    { id: 'branco-gelo', name: 'Branco gelo', swatch: '#f3f0ea' },
    { id: 'areia', name: 'Areia', swatch: '#dfcfb9' },
    { id: 'argila', name: 'Argila', swatch: '#c98f74' },
    { id: 'nevoa', name: 'Azul névoa', swatch: '#a9bac6' },
    { id: 'salvia', name: 'Sálvia', swatch: '#a8b39a' },
    { id: 'vinho', name: 'Vinho', swatch: '#6d3440' },
    { id: 'cinza-claro', name: 'Cinza claro', swatch: '#d4d3cf' },
    { id: 'grafite', name: 'Grafite', swatch: '#5c5f63' },
    { id: 'preto', name: 'Preto suave', swatch: '#303034' },
    { id: 'oliva', name: 'Verde oliva', swatch: '#8e8c5e' },
    { id: 'floresta', name: 'Verde floresta', swatch: '#3f5a48' },
    { id: 'petroleo', name: 'Azul petróleo', swatch: '#2f5561' },
    { id: 'marinho', name: 'Azul marinho', swatch: '#2e3d5b' },
    { id: 'terracota', name: 'Terracota', swatch: '#b4684a' },
    { id: 'rosa', name: 'Rosa queimado', swatch: '#c99b91' },
    { id: 'mostarda', name: 'Mostarda', swatch: '#cfa043' },
    { id: 'lilas', name: 'Lilás', swatch: '#b4a7c3' },
  ],
}

export const finish = (group: FinishGroup, id: string): Finish =>
  FINISHES[group].find((f) => f.id === id) ?? FINISHES[group][0]
