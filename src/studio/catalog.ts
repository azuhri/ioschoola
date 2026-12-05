export type Theme = 'hutan' | 'laut' | 'senja';
export const interactionTypes = {
  note: { title: 'Petunjuk', label: 'Baca petunjuk' },
  materi: { title: 'Materi belajar', label: 'Buka materi' },
  ujian: { title: 'Ujian', label: 'Buka ujian' },
  forum: { title: 'Forum kelas', label: 'Buka forum' },
  presensi: { title: 'Kehadiran', label: 'Buka presensi' },
} as const;
export type InteractionKind = keyof typeof interactionTypes;
export type AssetInteraction = {
  kind: InteractionKind;
  label: string;
  text?: string;
};
export type PlacedAsset = {
  id: string;
  asset: string;
  x: number;
  y: number;
  rotation: number;
  interaction?: AssetInteraction;
};
export type RoomEnvironment = {
  name: string;
  welcome: string;
  accent: string;
  theme: Theme;
  objects: PlacedAsset[];
};

export const catalog = [
  { id: 'meja', label: 'Meja kelompok', group: 'Perabot', w: 16, d: 9, h: 6 },
  { id: 'kursi', label: 'Kursi belajar', group: 'Perabot', w: 5, d: 5, h: 6 },
  { id: 'papan', label: 'Papan tulis', group: 'Belajar', w: 22, d: 4.5, h: 15 },
  { id: 'rak', label: 'Rak buku', group: 'Perabot', w: 16, d: 5, h: 12 },
  { id: 'tanaman', label: 'Tanaman pot', group: 'Dekorasi', w: 7, d: 7, h: 12 },
  { id: 'sofa', label: 'Sofa baca', group: 'Perabot', w: 16, d: 8, h: 6.5 },
  {
    id: 'karpet',
    label: 'Karpet tenun',
    group: 'Dekorasi',
    w: 24,
    d: 17,
    h: 0.3,
  },
  { id: 'globe', label: 'Globe dunia', group: 'Belajar', w: 7, d: 7, h: 12 },
  { id: 'mikroskop', label: 'Mikroskop', group: 'Belajar', w: 7, d: 7, h: 10 },
  { id: 'podium', label: 'Podium guru', group: 'Belajar', w: 8, d: 6, h: 9 },
] as const;
export type AssetId = (typeof catalog)[number]['id'];
export const assetInfo = (id: string) => catalog.find((item) => item.id === id);
export const themes = {
  hutan: {
    label: 'Hutan',
    wall: '#d0dcc2',
    side: '#efe0c6',
    edge: '#afc4a7',
    floor: ['#ead3b1', '#edd9bd', '#e8ceab', '#f0dabc'],
    back: '#e3eadb',
  },
  laut: {
    label: 'Pesisir',
    wall: '#bbd8db',
    side: '#d8e8e5',
    edge: '#96bbc2',
    floor: ['#d4d7cd', '#e0dfcf', '#cdd3c9', '#d8dbce'],
    back: '#dfedef',
  },
  senja: {
    label: 'Senja',
    wall: '#e7c6aa',
    side: '#f0ddc6',
    edge: '#d3a889',
    floor: ['#e8c29e', '#e7c8aa', '#e4bd9e', '#efd2af'],
    back: '#f3e7da',
  },
} as const;

const items = (
  spec: Array<[AssetId, number, number, number?, AssetInteraction?]>,
): PlacedAsset[] =>
  spec.map(([asset, x, y, rotation = 0, interaction], i) => ({
    id: asset + '-' + (i + 1),
    asset,
    x,
    y,
    rotation,
    ...(interaction ? { interaction } : {}),
  }));
export const templates = [
  {
    id: 'diskusi',
    label: 'Kelas diskusi',
    theme: 'hutan' as Theme,
    objects: items([
      ['papan', 46, 5],
      ['rak', 80, 6, 0, { kind: 'materi', label: 'Buka materi' }],
      ['tanaman', 8, 9],
      ['sofa', 10, 68, 90],
      ['karpet', 15, 69, 90],
      ['podium', 29, 17],
      ['meja', 66, 35],
      ['kursi', 61, 44],
      ['kursi', 71, 44],
      ['kursi', 66, 26, 180],
      ['meja', 76, 70],
      ['kursi', 71, 79],
      ['kursi', 81, 79],
      ['kursi', 76, 61, 180],
      ['tanaman', 92, 10],
    ]),
  },
  {
    id: 'sains',
    label: 'Laboratorium',
    theme: 'laut' as Theme,
    objects: items([
      ['papan', 57, 6],
      ['rak', 20, 7],
      [
        'globe',
        79,
        14,
        0,
        {
          kind: 'note',
          label: 'Amati globe',
          text: 'Carilah garis khatulistiwa pada globe. Di belahan bumi mana kamu tinggal? Bagikan jawabanmu dengan teman semeja.',
        },
      ],
      ['mikroskop', 23, 24],
      ['mikroskop', 70, 42],
      ['meja', 42, 45],
      ['kursi', 41, 55],
      ['meja', 72, 69],
      ['kursi', 70, 78],
      ['tanaman', 9, 88],
    ]),
  },
  {
    id: 'baca',
    label: 'Sudut baca',
    theme: 'senja' as Theme,
    objects: items([
      ['rak', 25, 6],
      ['rak', 46, 6],
      ['rak', 8, 29, 90],
      ['karpet', 34, 40],
      ['sofa', 15, 44, 90],
      ['sofa', 35, 24],
      ['meja', 66, 66],
      ['kursi', 66, 75],
      ['globe', 84, 16],
      ['tanaman', 11, 79],
      ['tanaman', 83, 8],
    ]),
  },
  {
    id: 'kosong',
    label: 'Ruang kosong',
    theme: 'hutan' as Theme,
    objects: [] as PlacedAsset[],
  },
];
export const defaultEnvironment: RoomEnvironment = {
  name: 'Studio belajar',
  welcome: 'Selamat datang di kelas bersama.',
  accent: '#653483',
  theme: 'hutan',
  objects: templates[0].objects.map((item) => ({ ...item })),
};
export function footprint(obj: PlacedAsset): [number, number, number, number] {
  const a = assetInfo(obj.asset);
  if (!a) return [obj.x, obj.y, obj.x, obj.y];
  const side = obj.rotation % 180 !== 0;
  const w = (side ? a.d : a.w) / 2,
    d = (side ? a.w : a.d) / 2;
  return [obj.x - w, obj.y - d, obj.x + w, obj.y + d];
}
export const accents = [
  '#653483',
  '#32674f',
  '#216d79',
  '#3c628b',
  '#77518a',
  '#98523a',
  '#816126',
];
export function positionAsset(
  obj: PlacedAsset,
  x: number,
  y: number,
): PlacedAsset {
  const [l, t, r, b] = footprint(obj);
  const limit = (n: number, a: number, z: number) =>
    Math.max(a, Math.min(z, Math.round(n)));
  return {
    ...obj,
    x: limit(x, (r - l) / 2 + 1, 99 - (r - l) / 2),
    y: limit(y, (b - t) / 2 + 1, 99 - (b - t) / 2),
  };
}
