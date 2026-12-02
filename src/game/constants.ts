import type * as THREE from 'three';

export const GRID_SIZE = 14;
export const CELL_SIZE = 2.0;
export const FLOOR_OFFSET = (GRID_SIZE * CELL_SIZE) / 2;
export const FLOOR2_Y = 4.2;

export type ShopType =
  | 'tee'
  | 'tea'
  | 'dress'
  | 'bag'
  | 'plant'
  | 'restroom'
  | 'snack'
  | 'icecream'
  | 'choco'
  | 'bakery'
  | 'cafe'
  | 'sports'
  | 'watch'
  | 'tech'
  | 'jewelry'
  | 'cosmetics'
  | 'escalator';

export type ToolType = ShopType | 'demolish' | 'none';
export type CustomerTypeKey = 'student' | 'ol' | 'lady' | 'hipster' | 'vip';
export type MaintenanceTier = 'eco' | 'standard' | 'premium';
export type ShopCategory = 'all' | 'fashion' | 'food' | 'lifestyle' | 'facility';

export interface ShopConfig {
  type: ShopType;
  category: Exclude<ShopCategory, 'all'>;
  name: string;
  cost: number;
  upkeep: number;
  price: number;
  appeal: number;
  color: number;
  hexBg: string;
  icon: string;
  subLabel: string;
  isLounge?: boolean;
  isRestroom?: boolean;
  isEscalator?: boolean;
}

export const MAINTENANCE_TIERS: Record<
  MaintenanceTier,
  { label: string; costMult: number; appealMult: number; desc: string }
> = {
  eco: {
    label: '節能省電',
    costMult: 0.75,
    appealMult: 0.92,
    desc: '維護費 75% · 全館魅力 -8%',
  },
  standard: {
    label: '標準營運',
    costMult: 1.0,
    appealMult: 1.0,
    desc: '維護費 100% · 標準魅力',
  },
  premium: {
    label: '精裝保養',
    costMult: 1.3,
    appealMult: 1.15,
    desc: '維護費 130% · 全館魅力 +15%',
  },
};

export const BASE_MALL_UPKEEP_1F = 80;
export const BASE_MALL_UPKEEP_2F = 110;

export const SHOPS_CONFIG: Record<ShopType, ShopConfig> = {
  tee: {
    type: 'tee',
    category: 'fashion',
    name: '平價潮T店',
    cost: 300,
    upkeep: 35,
    price: 65,
    appeal: 15,
    color: 0x3b82f6,
    hexBg: '#3b82f6',
    icon: '👕',
    subLabel: '魅力15 · 維護$35',
  },
  tea: {
    type: 'tea',
    category: 'food',
    name: '網美手搖飲',
    cost: 450,
    upkeep: 45,
    price: 90,
    appeal: 22,
    color: 0x2ed573,
    hexBg: '#2ed573',
    icon: '🧋',
    subLabel: '魅力22 · 維護$45',
  },
  snack: {
    type: 'snack',
    category: 'food',
    name: '小吃部',
    cost: 420,
    upkeep: 50,
    price: 85,
    appeal: 20,
    color: 0xf97316,
    hexBg: '#f97316',
    icon: '🍢',
    subLabel: '魅力20 · 維護$50',
  },
  icecream: {
    type: 'icecream',
    category: 'food',
    name: '冰淇淋店',
    cost: 520,
    upkeep: 48,
    price: 110,
    appeal: 25,
    color: 0x38bdf8,
    hexBg: '#38bdf8',
    icon: '🍦',
    subLabel: '魅力25 · 維護$48',
  },
  bakery: {
    type: 'bakery',
    category: 'food',
    name: '麵包蛋糕店',
    cost: 620,
    upkeep: 58,
    price: 135,
    appeal: 28,
    color: 0xf59e0b,
    hexBg: '#f59e0b',
    icon: '🥐',
    subLabel: '魅力28 · 維護$58',
  },
  choco: {
    type: 'choco',
    category: 'food',
    name: '巧克力店',
    cost: 760,
    upkeep: 65,
    price: 165,
    appeal: 32,
    color: 0x78350f,
    hexBg: '#78350f',
    icon: '🍫',
    subLabel: '魅力32 · 維護$65',
  },
  cafe: {
    type: 'cafe',
    category: 'food',
    name: '咖啡廳',
    cost: 850,
    upkeep: 72,
    price: 190,
    appeal: 36,
    color: 0x92400e,
    hexBg: '#92400e',
    icon: '☕',
    subLabel: '魅力36 · 維護$72',
  },
  dress: {
    type: 'dress',
    category: 'fashion',
    name: '高訂禮服',
    cost: 800,
    upkeep: 85,
    price: 180,
    appeal: 35,
    color: 0xff5e99,
    hexBg: '#ff5e99',
    icon: '👗',
    subLabel: '魅力35 · 維護$85',
  },
  bag: {
    type: 'bag',
    category: 'fashion',
    name: '精品名牌包',
    cost: 1200,
    upkeep: 110,
    price: 280,
    appeal: 45,
    color: 0xffd43b,
    hexBg: '#ffd43b',
    icon: '👜',
    subLabel: '魅力45 · 維護$110',
  },
  sports: {
    type: 'sports',
    category: 'lifestyle',
    name: '運動用品店',
    cost: 580,
    upkeep: 55,
    price: 145,
    appeal: 26,
    color: 0x16a34a,
    hexBg: '#16a34a',
    icon: '👟',
    subLabel: '魅力26 · 維護$55',
  },
  watch: {
    type: 'watch',
    category: 'lifestyle',
    name: '手錶店',
    cost: 1100,
    upkeep: 95,
    price: 250,
    appeal: 42,
    color: 0x0f766e,
    hexBg: '#0f766e',
    icon: '⌚',
    subLabel: '魅力42 · 維護$95',
  },
  tech: {
    type: 'tech',
    category: 'lifestyle',
    name: '3C用品店',
    cost: 950,
    upkeep: 88,
    price: 220,
    appeal: 38,
    color: 0x0284c7,
    hexBg: '#0284c7',
    icon: '📱',
    subLabel: '魅力38 · 維護$88',
  },
  cosmetics: {
    type: 'cosmetics',
    category: 'fashion',
    name: '化妝品專櫃',
    cost: 720,
    upkeep: 68,
    price: 175,
    appeal: 34,
    color: 0xec4899,
    hexBg: '#ec4899',
    icon: '💄',
    subLabel: '魅力34 · 維護$68',
  },
  jewelry: {
    type: 'jewelry',
    category: 'fashion',
    name: '金飾用品店',
    cost: 1350,
    upkeep: 120,
    price: 320,
    appeal: 48,
    color: 0xeab308,
    hexBg: '#eab308',
    icon: '💍',
    subLabel: '魅力48 · 維護$120',
  },
  plant: {
    type: 'plant',
    category: 'facility',
    name: '綠意休息區',
    cost: 200,
    upkeep: 15,
    price: 15,
    appeal: 30,
    color: 0x10b981,
    hexBg: '#10b981',
    icon: '🌿',
    subLabel: '周圍+10 · 維護$15',
    isLounge: true,
  },
  restroom: {
    type: 'restroom',
    category: 'facility',
    name: '男女用廁所',
    cost: 350,
    upkeep: 30,
    price: 10,
    appeal: 18,
    color: 0x6366f1,
    hexBg: '#6366f1',
    icon: '🚻',
    subLabel: '衛生必備 · 維護$30',
    isRestroom: true,
  },
  escalator: {
    type: 'escalator',
    category: 'facility',
    name: '手扶梯',
    cost: 1200,
    upkeep: 90,
    price: 0,
    appeal: 10,
    color: 0x0ea5e9,
    hexBg: '#0ea5e9',
    icon: '🪜',
    subLabel: '開啟2F · 維護$90',
    isEscalator: true,
  },
};

export interface ComboRule {
  pair: [ShopType, ShopType];
  title: string;
  bonus: number;
  label: string;
}

export const COMBOS: ComboRule[] = [
  { pair: ['tee', 'tea'], title: '街頭潮流組合', bonus: 0.3, label: '相性UP！魅力+30%' },
  { pair: ['dress', 'bag'], title: '名媛盛裝組合', bonus: 0.4, label: '相性UP！魅力+40%' },
  { pair: ['tee', 'plant'], title: '舒壓逛街組合', bonus: 0.25, label: '相性UP！魅力+25%' },
  { pair: ['bag', 'tea'], title: '名流下午茶', bonus: 0.3, label: '相性UP！魅力+30%' },
  { pair: ['dress', 'plant'], title: '花園沙龍組合', bonus: 0.35, label: '相性UP！魅力+35%' },
  { pair: ['cafe', 'bakery'], title: '法式早午餐組合', bonus: 0.35, label: '相性UP！魅力+35%' },
  { pair: ['choco', 'icecream'], title: '甜蜜冰火組合', bonus: 0.35, label: '相性UP！魅力+35%' },
  { pair: ['snack', 'tea'], title: '人氣美食街組合', bonus: 0.3, label: '相性UP！魅力+30%' },
  { pair: ['cafe', 'choco'], title: '歐風精品下午茶', bonus: 0.35, label: '相性UP！魅力+35%' },
  { pair: ['bakery', 'icecream'], title: '夢幻甜點天堂', bonus: 0.3, label: '相性UP！魅力+30%' },
  { pair: ['cafe', 'plant'], title: '森林系咖啡廳', bonus: 0.3, label: '相性UP！魅力+30%' },
  { pair: ['snack', 'restroom'], title: '安心美食休憩區', bonus: 0.2, label: '相性UP！魅力+20%' },
  { pair: ['restroom', 'plant'], title: '飯店級花園盥洗', bonus: 0.25, label: '相性UP！魅力+25%' },
  { pair: ['sports', 'tee'], title: '街頭運動潮牌', bonus: 0.3, label: '相性UP！魅力+30%' },
  { pair: ['sports', 'tea'], title: '運動能量補給', bonus: 0.25, label: '相性UP！魅力+25%' },
  { pair: ['watch', 'bag'], title: '頂級奢華名品街', bonus: 0.4, label: '相性UP！魅力+40%' },
  { pair: ['watch', 'dress'], title: '紅毯尊榮盛典', bonus: 0.35, label: '相性UP！魅力+35%' },
  { pair: ['tech', 'watch'], title: '智慧穿戴科技', bonus: 0.35, label: '相性UP！魅力+35%' },
  { pair: ['tech', 'cafe'], title: '數位行動辦公', bonus: 0.3, label: '相性UP！魅力+30%' },
  { pair: ['tech', 'sports'], title: '極限運動攝影', bonus: 0.25, label: '相性UP！魅力+25%' },
  { pair: ['jewelry', 'watch'], title: '璀璨珠寶鐘錶殿堂', bonus: 0.4, label: '相性UP！魅力+40%' },
  { pair: ['jewelry', 'dress'], title: '皇室婚禮珠寶', bonus: 0.4, label: '相性UP！魅力+40%' },
  { pair: ['jewelry', 'bag'], title: '名媛極致奢華', bonus: 0.35, label: '相性UP！魅力+35%' },
  { pair: ['cosmetics', 'dress'], title: '完美妝容穿搭', bonus: 0.35, label: '相性UP！魅力+35%' },
  { pair: ['cosmetics', 'bag'], title: '都會時尚麗人', bonus: 0.3, label: '相性UP！魅力+30%' },
  { pair: ['cosmetics', 'plant'], title: '天然植萃美肌', bonus: 0.25, label: '相性UP！魅力+25%' },
  { pair: ['cosmetics', 'jewelry'], title: '閃耀名流彩妝珠寶', bonus: 0.35, label: '相性UP！魅力+35%' },
];

export interface CustomerConfig {
  name: string;
  gender: 'M' | 'F';
  hair: number;
  skin: number;
  top: number;
  bottom: number;
  accent: number;
  speed: number;
  budget: number;
  likes: ShopType[];
  isVIP?: boolean;
}

export const CUSTOMER_TYPES: Record<CustomerTypeKey, CustomerConfig> = {
  student: {
    name: '學生妹',
    gender: 'F',
    hair: 0x2d1b18,
    skin: 0xffdfc4,
    top: 0xffffff,
    bottom: 0x3b82f6,
    accent: 0xf43f5e,
    speed: 3.1,
    budget: 1.0,
    likes: ['tee', 'tea', 'icecream', 'snack', 'sports', 'tech', 'cosmetics', 'plant'],
  },
  ol: {
    name: '上班族OL',
    gender: 'F',
    hair: 0x4a2c20,
    skin: 0xffdfc4,
    top: 0xf8fafc,
    bottom: 0x334155,
    accent: 0xec4899,
    speed: 3.3,
    budget: 1.15,
    likes: ['tea', 'cafe', 'bakery', 'dress', 'bag', 'cosmetics', 'jewelry', 'watch', 'tech'],
  },
  lady: {
    name: '貴婦',
    gender: 'F',
    hair: 0x7c2d12,
    skin: 0xffe4cc,
    top: 0xd946ef,
    bottom: 0xa21caf,
    accent: 0xfacc15,
    speed: 2.7,
    budget: 1.4,
    likes: ['dress', 'bag', 'jewelry', 'cosmetics', 'watch', 'choco', 'cafe', 'plant'],
  },
  hipster: {
    name: '時尚潮男',
    gender: 'M',
    hair: 0x1e293b,
    skin: 0xf5cba7,
    top: 0xef4444,
    bottom: 0x1e293b,
    accent: 0x38bdf8,
    speed: 3.4,
    budget: 1.1,
    likes: ['tee', 'tea', 'snack', 'cafe', 'sports', 'tech', 'watch', 'bag'],
  },
  vip: {
    name: '時尚雜誌主編',
    gender: 'M',
    hair: 0x111827,
    skin: 0xffdfc4,
    top: 0x1e293b,
    bottom: 0x0f172a,
    accent: 0xfacc15,
    speed: 3.0,
    budget: 2.0,
    likes: [],
    isVIP: true,
  },
};

export interface GridCellLanding {
  id: number;
  isEscalatorLanding: true;
  linkedEscalator: ShopEntity;
  floor: number;
  gx: number;
  gz: number;
}

export interface ShopEntity {
  id: number;
  isEscalatorLanding?: false;
  type: ShopType;
  name: string;
  floor: number;
  gx: number;
  gz: number;
  price: number;
  appeal: number;
  comboMultiplier: number;
  plantAura: number;
  mesh: THREE.Group;
  currentCustomer: CustomerEntity | null;
  queue: CustomerEntity[];
  isLounge: boolean;
  isRestroom: boolean;
  isEscalator: boolean;
}

export type GridSlot = ShopEntity | GridCellLanding | null;

export interface CustomerEntity {
  id: string;
  typeKey: CustomerTypeKey;
  cfg: CustomerConfig;
  mesh: THREE.Group;
  floor: number;
  gx: number;
  gz: number;
  state:
    | 'DECIDING'
    | 'WALKING'
    | 'QUEUING'
    | 'SHOPPING'
    | 'GOING_ESCALATOR'
    | 'RIDING_ESCALATOR'
    | 'LEAVING';
  itinerary: ShopEntity[];
  visitedIds: Set<number>;
  targetShop: ShopEntity | null;
  targetEscalator: ShopEntity | null;
  afterEscalatorAction: 'SHOP' | 'LEAVE' | null;
  rideProgress: number;
  rideDir: 1 | -1;
  waypoints: Array<{ x: number; z: number; gx: number; gz: number }>;
  shopTimer: number;
  walkPhase: number;
  vipVisited: number;
  vipSatisfied: number;
  vipSettled?: boolean;
}

export interface MaintenanceLineItem {
  key: string;
  icon: string;
  name: string;
  count: number;
  unitCost: number;
  subtotal: number;
}

export interface HUDState {
  money: number;
  maxMoneyReached: number;
  appeal: number;
  crowd: number;
  starLevel: number;
  year: number;
  month: number;
  week: number;
  gameSpeed: 1 | 2;
  selectedTool: ToolType;
  activeFloor: 0 | 1;
  escalatorUnlocked: boolean;
  floor2Unlocked: boolean;
  feverActive: boolean;
  feverTimer: number;
  feverCooldown: number;
  soundEnabled: boolean;
  vipActive: boolean;
  vipVisited: number;
  vipSatisfied: number;
  shopCount: number;
  comboCount: number;
  hasRestroom: boolean;
  maintenanceTier: MaintenanceTier;
  monthlyUpkeep: number;
  monthlyRevenue: number;
  lastMonthRevenue: number;
  lastMonthUpkeep: number;
  upkeepBreakdown: MaintenanceLineItem[];
}

export interface ToastItem {
  id: string;
  message: string;
  isGold: boolean;
}
