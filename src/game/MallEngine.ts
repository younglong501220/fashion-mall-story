import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  BASE_MALL_UPKEEP_1F,
  BASE_MALL_UPKEEP_2F,
  CELL_SIZE,
  COMBOS,
  CUSTOMER_TYPES,
  FLOOR2_Y,
  FLOOR_OFFSET,
  GRID_SIZE,
  MAINTENANCE_TIERS,
  SHOPS_CONFIG,
  type CustomerEntity,
  type CustomerTypeKey,
  type GridSlot,
  type HUDState,
  type MaintenanceLineItem,
  type MaintenanceTier,
  type ShopEntity,
  type ShopType,
  type ToolType,
} from './constants';
import {
  buildFloor2Glass,
  buildMallEnvironment,
  createCustomerMesh,
  createShopMesh,
  type EscalatorStepRef,
} from './models';
import { findGridPath, gridToWorld, isReservedEntrance, worldToGrid } from './pathfinding';
import { playSFX } from './sound';

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  gravity: number;
  spin: number;
  life: number;
  maxLife: number;
}

interface FloatingText {
  el: HTMLDivElement;
  pos: THREE.Vector3;
  life: number;
}

interface BounceAnim {
  mesh: THREE.Group;
  time: number;
  duration: number;
}

export interface MallEngineCallbacks {
  onHUDUpdate: (hud: HUDState) => void;
  onToast: (message: string, isGold?: boolean) => void;
  onContextLostChange?: (lost: boolean) => void;
}

const _projVec = new THREE.Vector3();
const _hitPoint = new THREE.Vector3();
const _plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class MallEngine {
  private container: HTMLElement;
  private floatingLayer: HTMLElement;
  private callbacks: MallEngineCallbacks;

  private isSoftwareGl: boolean;
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;
  private frustumSize = 24;

  private slidingDoorL: THREE.Mesh;
  private slidingDoorR: THREE.Mesh;
  private floor2Group: THREE.Group;
  private floor2GridHelper: THREE.GridHelper;
  private previewMesh: THREE.Mesh;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };

  private frameId = 0;
  private disposed = false;
  private contextLost = false;
  private lastTime = performance.now();
  private hudThrottleAccum = 0;
  private feverConfettiAccum = 0;
  private lastHoverRaycast = 0;

  private coinGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.06, 8);
  private coinMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.75, roughness: 0.25 });
  private sparkGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
  private confettiGeo = new THREE.BoxGeometry(0.18, 0.04, 0.18);

  // Game state
  private money = 2500;
  private maxMoneyReached = 2500;
  private appeal = 0;
  private starLevel = 1;
  private gameSpeed: 1 | 2 = 1;
  private selectedTool: ToolType = 'tee';
  private activeFloor: 0 | 1 = 0;
  private escalatorUnlocked = false;
  private floor2Unlocked = false;
  private feverActive = false;
  private feverTimer = 0;
  private feverCooldown = 0;
  private soundEnabled = true;

  // Maintenance & Finance state
  private maintenanceTier: MaintenanceTier = 'standard';
  private monthlyRevenue = 0;
  private lastMonthRevenue = 0;
  private lastMonthUpkeep = 0;

  private tickAccum = 0;
  private year = 1;
  private month = 4;
  private week = 1;

  private grid: GridSlot[][][] = [
    Array.from({ length: GRID_SIZE }, () => Array<GridSlot>(GRID_SIZE).fill(null)),
    Array.from({ length: GRID_SIZE }, () => Array<GridSlot>(GRID_SIZE).fill(null)),
  ];
  private shops: ShopEntity[] = [];
  private customers: CustomerEntity[] = [];
  private activeCombos = new Set<string>();
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private bounceAnims: BounceAnim[] = [];
  private escalatorSteps: EscalatorStepRef[] = [];

  private spawnTimer = 1.0;
  private vipTimer = 18.0;
  private vipActive: CustomerEntity | null = null;
  private nextShopId = 1;

  constructor(container: HTMLElement, floatingLayer: HTMLElement, callbacks: MallEngineCallbacks) {
    this.container = container;
    this.floatingLayer = floatingLayer;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xcce9ff);
    this.scene.fog = new THREE.Fog(0xcce9ff, 52, 130);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const aspect = width / height;
    this.camera = new THREE.OrthographicCamera(
      (-this.frustumSize * aspect) / 2,
      (this.frustumSize * aspect) / 2,
      this.frustumSize / 2,
      -this.frustumSize / 2,
      0.1,
      200,
    );
    this.camera.position.set(26, 24, 26);
    this.camera.lookAt(0, 1.5, 0);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const hemiLight = new THREE.HemisphereLight(0xf0f9ff, 0xcbd5e1, 0.72);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.15);
    keyLight.position.set(22, 36, 18);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 5;
    keyLight.shadow.camera.far = 90;
    const d = 22;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xdbeafe, 0.35);
    rimLight.position.set(-20, 18, -20);
    this.scene.add(rimLight);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 1.2, 0);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI / 2.25;
    this.controls.minPolarAngle = Math.PI / 6;
    this.controls.minZoom = 0.6;
    this.controls.maxZoom = 2.6;
    this.controls.update();

    const env = buildMallEnvironment();
    this.scene.add(env.mallGroup);
    this.slidingDoorL = env.slidingDoorL;
    this.slidingDoorR = env.slidingDoorR;

    const f2 = buildFloor2Glass();
    this.floor2Group = f2.floor2Group;
    this.floor2GridHelper = f2.floor2GridHelper;
    this.scene.add(this.floor2Group);

    this.previewMesh = new THREE.Mesh(
      new THREE.BoxGeometry(CELL_SIZE * 0.94, 0.35, CELL_SIZE * 0.94),
      new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.55 }),
    );
    this.previewMesh.visible = false;
    this.scene.add(this.previewMesh);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHUD();
    this.callbacks.onToast(
      '👋 歡迎來到時尚購物中心！可建造服飾、美食甜點、男女廁所，並注意每月維護管理費用！',
      true,
    );

    this.lastTime = performance.now();
    this.scheduleNextTick();
  }

  private onResize = (): void => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const aspect = width / height;
    this.camera.left = (-this.frustumSize * aspect) / 2;
    this.camera.right = (this.frustumSize * aspect) / 2;
    this.camera.top = this.frustumSize / 2;
    this.camera.bottom = -this.frustumSize / 2;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.selectedTool === 'none') {
      this.previewMesh.visible = false;
      return;
    }
    const now = performance.now();
    if (now - this.lastHoverRaycast < 24) return;
    this.lastHoverRaycast = now;

    const cell = this.getHoveredCell(e.clientX, e.clientY);
    if (!cell) {
      this.previewMesh.visible = false;
      return;
    }

    const wp = gridToWorld(cell.gx, cell.gz, this.activeFloor);
    this.previewMesh.position.set(wp.x, wp.y + 0.2, wp.z);
    this.previewMesh.visible = true;

    const mat = this.previewMesh.material as THREE.MeshBasicMaterial;
    if (this.selectedTool === 'demolish') {
      const occupied = this.grid[this.activeFloor][cell.gx][cell.gz] !== null;
      mat.color.setHex(occupied ? 0xf97316 : 0x94a3b8);
    } else {
      const valid = this.canPlaceAt(this.selectedTool, this.activeFloor, cell.gx, cell.gz);
      const afford = this.money >= SHOPS_CONFIG[this.selectedTool].cost;
      mat.color.setHex(valid && afford ? 0x22c55e : 0xef4444);
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (dist > 6) return;
    if (this.selectedTool === 'none') return;

    const cell = this.getHoveredCell(e.clientX, e.clientY);
    if (!cell) return;

    if (this.selectedTool === 'demolish') {
      this.demolishAt(this.activeFloor, cell.gx, cell.gz);
    } else {
      this.placeShop(this.selectedTool, this.activeFloor, cell.gx, cell.gz);
    }
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.callbacks.onContextLostChange?.(true);
  };

  private onContextRestored = (): void => {
    this.contextLost = false;
    this.callbacks.onContextLostChange?.(false);
    this.lastTime = performance.now();
    this.scheduleNextTick();
  };

  private bindEvents(): void {
    const canvas = this.renderer.domElement;
    window.addEventListener('resize', this.onResize);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('webglcontextlost', this.onContextLost);
    canvas.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  private getHoveredCell(clientX: number, clientY: number): { gx: number; gz: number } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const planeY = this.activeFloor * FLOOR2_Y;
    _plane.constant = -planeY;
    if (this.raycaster.ray.intersectPlane(_plane, _hitPoint)) {
      const { gx, gz } = worldToGrid(_hitPoint.x, _hitPoint.z);
      if (gx >= 0 && gx < GRID_SIZE && gz >= 0 && gz < GRID_SIZE) {
        return { gx, gz };
      }
    }
    return null;
  }

  // Public API
  public selectTool(tool: ToolType): void {
    if (tool === 'escalator' && !this.escalatorUnlocked) {
      this.callbacks.onToast('🔒 資金曾經達到 $5,000 即可解鎖建造手扶梯！');
      return;
    }
    this.selectedTool = tool;
    if (tool === 'none') {
      this.previewMesh.visible = false;
    }
    if (tool === 'escalator' && this.activeFloor !== 0) {
      this.setActiveFloor(0);
      this.callbacks.onToast('手扶梯需建於 1F 大廳，已切換回 1F！');
    }
    this.emitHUD();
  }

  public setActiveFloor(floor: 0 | 1): void {
    if (floor === 1 && !this.floor2Unlocked) return;
    this.activeFloor = floor;
    const mat = this.floor2GridHelper.material as THREE.Material;
    mat.opacity = floor === 1 ? 0.65 : 0.25;
    if (floor === 1 && this.selectedTool === 'escalator') {
      this.selectedTool = 'none';
      this.previewMesh.visible = false;
    }
    this.emitHUD();
  }

  public setGameSpeed(speed: 1 | 2): void {
    this.gameSpeed = speed;
    this.emitHUD();
  }

  public setMaintenanceTier(tier: MaintenanceTier): void {
    if (this.maintenanceTier === tier) return;
    this.maintenanceTier = tier;
    this.recalculateAllStats();
    const info = MAINTENANCE_TIERS[tier];
    this.callbacks.onToast(`🔧 已切換維護方案：【${info.label}】（${info.desc}）`);
    this.emitHUD();
  }

  public toggleSound(): void {
    this.soundEnabled = !this.soundEnabled;
    this.emitHUD();
  }

  public resetCamera(): void {
    this.camera.position.set(26, 24, 26);
    this.camera.zoom = 1;
    this.camera.updateProjectionMatrix();
    this.controls.target.set(0, this.activeFloor === 1 ? 3.4 : 1.2, 0);
    this.controls.update();
  }

  public triggerFever(): void {
    if (this.feverActive || this.feverCooldown > 0) return;
    this.feverActive = true;
    this.feverTimer = 10.0;
    this.feverCooldown = 28.0;
    this.callbacks.onToast('🎉🔥 時尚大特賣開始！全館狂熱加速、消費收益UP (10秒)！', true);
    playSFX('vip', this.soundEnabled);

    for (let i = 0; i < 4; i++) {
      this.spawnConfettiBurst(
        new THREE.Vector3(
          (Math.random() - 0.5) * 16,
          6 + (this.floor2Unlocked ? 3 : 0),
          (Math.random() - 0.5) * 16,
        ),
        20,
      );
    }
    this.emitHUD();
  }

  private canPlaceAt(tool: ShopType, floor: number, gx: number, gz: number): boolean {
    if (gx < 0 || gx >= GRID_SIZE || gz < 0 || gz >= GRID_SIZE) return false;
    if (isReservedEntrance(gx, gz, floor)) return false;
    if (this.grid[floor][gx][gz] !== null) return false;
    if (tool === 'escalator') {
      if (floor !== 0) return false;
      if (this.grid[1][gx][gz] !== null) return false;
    }
    return true;
  }

  private computeMaintenanceSummary(): {
    monthlyUpkeep: number;
    breakdown: MaintenanceLineItem[];
  } {
    const tierMult = MAINTENANCE_TIERS[this.maintenanceTier].costMult;
    const breakdown: MaintenanceLineItem[] = [];

    const base1F = Math.round(BASE_MALL_UPKEEP_1F * tierMult);
    breakdown.push({
      key: 'base_1f',
      icon: '🏢',
      name: '1F 大廳空調・照明・保全清潔',
      count: 1,
      unitCost: base1F,
      subtotal: base1F,
    });

    if (this.floor2Unlocked) {
      const base2F = Math.round(BASE_MALL_UPKEEP_2F * tierMult);
      breakdown.push({
        key: 'base_2f',
        icon: '✨',
        name: '2F 玻璃層清潔與空調系統',
        count: 1,
        unitCost: base2F,
        subtotal: base2F,
      });
    }

    const counts = new Map<ShopType, number>();
    this.shops.forEach((s) => {
      counts.set(s.type, (counts.get(s.type) ?? 0) + 1);
    });

    (Object.keys(SHOPS_CONFIG) as ShopType[]).forEach((shopType) => {
      const count = counts.get(shopType) ?? 0;
      if (count <= 0) return;
      const cfg = SHOPS_CONFIG[shopType];
      const unitCost = Math.round(cfg.upkeep * tierMult);
      breakdown.push({
        key: `shop_${shopType}`,
        icon: cfg.icon,
        name: `${cfg.name}維護費`,
        count,
        unitCost,
        subtotal: unitCost * count,
      });
    });

    const monthlyUpkeep = breakdown.reduce((sum, item) => sum + item.subtotal, 0);
    return { monthlyUpkeep, breakdown };
  }

  private recalculateAllStats(): void {
    this.shops.forEach((s) => {
      s.comboMultiplier = 1.0;
      s.plantAura = 0;
    });

    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    let totalAppeal = 0;

    this.shops.forEach((shop) => {
      dirs.forEach(([dx, dz]) => {
        const nx = shop.gx + dx;
        const nz = shop.gz + dz;
        if (nx < 0 || nx >= GRID_SIZE || nz < 0 || nz >= GRID_SIZE) return;
        const nb = this.grid[shop.floor][nx][nz];
        if (!nb || nb.isEscalatorLanding) return;

        if (nb.type === 'plant' && shop.type !== 'plant') {
          shop.plantAura += 10;
        }
        COMBOS.forEach((c) => {
          if (
            (c.pair[0] === shop.type && c.pair[1] === nb.type) ||
            (c.pair[1] === shop.type && c.pair[0] === nb.type)
          ) {
            shop.comboMultiplier += c.bonus;
          }
        });
      });

      if (!shop.isEscalator) {
        totalAppeal += Math.round(shop.appeal * shop.comboMultiplier + shop.plantAura);
      }
    });

    const tierAppealMult = MAINTENANCE_TIERS[this.maintenanceTier].appealMult;
    const hasRestroom = this.shops.some((s) => s.isRestroom);
    const restroomSanitationBonus = hasRestroom ? 15 : 0;

    this.appeal = Math.round((totalAppeal + restroomSanitationBonus) * tierAppealMult);
  }

  private checkNewCombos(newShop: ShopEntity): boolean {
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    let triggered = false;

    dirs.forEach(([dx, dz]) => {
      const nx = newShop.gx + dx;
      const nz = newShop.gz + dz;
      if (nx < 0 || nx >= GRID_SIZE || nz < 0 || nz >= GRID_SIZE) return;
      const nb = this.grid[newShop.floor][nx][nz];
      if (!nb || nb.isEscalatorLanding) return;

      COMBOS.forEach((c) => {
        if (
          (c.pair[0] === newShop.type && c.pair[1] === nb.type) ||
          (c.pair[1] === newShop.type && c.pair[0] === nb.type)
        ) {
          const pairKey = [Math.min(newShop.id, nb.id), Math.max(newShop.id, nb.id)].join('_');
          if (!this.activeCombos.has(pairKey)) {
            this.activeCombos.add(pairKey);
            const midPos = this.spawnComboBeam(newShop, nb);
            this.spawnFloatingText(midPos.add(new THREE.Vector3(0, 0.5, 0)), c.label, 'combo');
            this.callbacks.onToast(`✨ 專櫃契合度發現！【${c.title}】${c.label}`, true);
            playSFX('combo', this.soundEnabled);
            triggered = true;
          }
        }
      });
    });

    this.recalculateAllStats();
    return triggered;
  }

  // ==================== 存檔 ====================
  public toSaveData() {
    return {
      v: 1 as const,
      shops: this.shops.map((sh) => [sh.type, sh.floor, sh.gx, sh.gz] as [ShopType, number, number, number]),
      money: this.money,
      maxMoneyReached: this.maxMoneyReached,
      starLevel: this.starLevel,
      escalatorUnlocked: this.escalatorUnlocked,
      maintenanceTier: this.maintenanceTier,
      monthlyRevenue: this.monthlyRevenue,
      lastMonthRevenue: this.lastMonthRevenue,
      lastMonthUpkeep: this.lastMonthUpkeep,
      year: this.year,
      month: this.month,
      week: this.week,
    };
  }

  /** 讀取存檔：依序重新擺放專櫃（手扶梯先蓋，好開放二樓），再還原資金與日期 */
  public applySaveData(d: ReturnType<MallEngine['toSaveData']> | null): boolean {
    if (!d || d.v !== 1 || !Array.isArray(d.shops)) return false;
    const realToast = this.callbacks.onToast;
    const realSound = this.soundEnabled;
    this.callbacks = { ...this.callbacks, onToast: () => {} };
    this.soundEnabled = false;
    try {
      this.money = Number.MAX_SAFE_INTEGER;
      this.escalatorUnlocked = true;
      const ordered = [...d.shops].sort((a, b) => (a[0] === 'escalator' ? -1 : 0) - (b[0] === 'escalator' ? -1 : 0) || a[1] - b[1]);
      ordered.forEach(([type, floor, gx, gz]) => {
        try { this.placeShop(type, floor, gx, gz); } catch { /* 單一專櫃失敗不影響其他 */ }
      });
    } finally {
      this.callbacks = { ...this.callbacks, onToast: realToast };
      this.soundEnabled = realSound;
    }
    this.money = d.money;
    this.maxMoneyReached = d.maxMoneyReached;
    this.starLevel = d.starLevel;
    this.escalatorUnlocked = d.escalatorUnlocked;
    this.maintenanceTier = d.maintenanceTier;
    this.monthlyRevenue = d.monthlyRevenue;
    this.lastMonthRevenue = d.lastMonthRevenue;
    this.lastMonthUpkeep = d.lastMonthUpkeep;
    this.year = d.year;
    this.month = d.month;
    this.week = d.week;
    this.recalculateAllStats();
    this.emitHUD();
    return true;
  }

  private placeShop(tool: ShopType, floor: number, gx: number, gz: number): void {
    const cfg = SHOPS_CONFIG[tool];
    if (!cfg) return;
    if (this.money < cfg.cost) {
      this.callbacks.onToast('💸 資金不足！等待顧客結帳賺取更多金幣吧！');
      return;
    }
    if (!this.canPlaceAt(tool, floor, gx, gz)) return;

    this.money -= cfg.cost;
    const worldPos = gridToWorld(gx, gz, floor);
    const mesh = createShopMesh(tool, this.escalatorSteps);
    mesh.position.set(worldPos.x, worldPos.y, worldPos.z);
    mesh.scale.set(1, 0.05, 1);
    this.scene.add(mesh);

    const shopObj: ShopEntity = {
      id: this.nextShopId++,
      type: tool,
      name: cfg.name,
      floor,
      gx,
      gz,
      price: cfg.price,
      appeal: cfg.appeal,
      comboMultiplier: 1.0,
      plantAura: 0,
      mesh,
      currentCustomer: null,
      queue: [],
      isLounge: !!cfg.isLounge,
      isRestroom: !!cfg.isRestroom,
      isEscalator: !!cfg.isEscalator,
    };

    this.grid[floor][gx][gz] = shopObj;
    this.shops.push(shopObj);
    this.bounceAnims.push({ mesh, time: 0, duration: 0.38 });
    playSFX('build', this.soundEnabled);

    if (tool === 'escalator') {
      this.grid[1][gx][gz] = {
        id: -shopObj.id,
        isEscalatorLanding: true,
        linkedEscalator: shopObj,
        floor: 1,
        gx,
        gz,
      };
      if (!this.floor2Unlocked) {
        this.floor2Unlocked = true;
        this.floor2Group.visible = true;
        this.spawnConfettiBurst(new THREE.Vector3(worldPos.x, FLOOR2_Y + 1, worldPos.z), 40);
        this.callbacks.onToast(
          '🎉 百貨二樓半透明玻璃樓層正式開啟！底部工具列可切換 1F/2F 建造！',
          true,
        );
        playSFX('vip', this.soundEnabled);
      } else {
        this.callbacks.onToast('🪜 已增設一座雙向手扶梯！');
      }
      this.recalculateAllStats();
    } else {
      this.checkNewCombos(shopObj);
      if (tool === 'restroom') {
        this.callbacks.onToast('🚻 男女用廁所已啟用！全館衛生魅力 +15！');
      }
    }

    this.emitHUD();
  }

  private demolishAt(floor: number, gx: number, gz: number): void {
    if (gx < 0 || gx >= GRID_SIZE || gz < 0 || gz >= GRID_SIZE) return;
    const target = this.grid[floor][gx][gz];
    if (!target) return;

    if (target.isEscalatorLanding) {
      this.callbacks.onToast('⚠️ 請切換至 1F 拆除手扶梯本體！');
      return;
    }

    if (target.type === 'escalator') {
      const escCount = this.shops.filter((s) => s.type === 'escalator').length;
      const has2FItems = this.shops.some((s) => s.floor === 1);
      const has2FCustomers = this.customers.some(
        (c) => c.floor === 1 || c.state === 'RIDING_ESCALATOR',
      );
      if (escCount <= 1 && (has2FItems || has2FCustomers)) {
        this.callbacks.onToast('⚠️ 二樓仍有專櫃或顧客，無法拆除最後一座手扶梯！');
        return;
      }
      this.grid[1][gx][gz] = null;
      this.escalatorSteps = this.escalatorSteps.filter((st) => st.mesh.parent !== target.mesh);
    }

    if (target.currentCustomer) {
      target.currentCustomer.state = 'DECIDING';
      target.currentCustomer.targetShop = null;
    }
    target.queue.forEach((c) => {
      c.state = 'DECIDING';
      c.targetShop = null;
    });

    for (const key of Array.from(this.activeCombos)) {
      const parts = key.split('_').map(Number);
      if (parts.includes(target.id)) this.activeCombos.delete(key);
    }

    const refund = Math.round(SHOPS_CONFIG[target.type].cost * 0.5);
    this.money += refund;
    this.disposeObjectTree(target.mesh);
    this.scene.remove(target.mesh);
    this.grid[floor][gx][gz] = null;
    this.shops = this.shops.filter((s) => s.id !== target.id);

    const p = gridToWorld(gx, gz, floor);
    this.spawnFloatingText(new THREE.Vector3(p.x, p.y + 1.2, p.z), `+$${refund}`, 'normal', '#fde047');
    this.recalculateAllStats();
    this.emitHUD();
  }

  private disposeObjectTree(root: THREE.Object3D): void {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  }

  // Particles & Floating Labels
  private spawnFloatingText(
    worldPos: THREE.Vector3,
    text: string,
    type: 'normal' | 'combo' | 'emoji' = 'normal',
    color = '#ffffff',
  ): void {
    const el = document.createElement('div');
    el.className =
      'float-msg' +
      (type === 'combo' ? ' float-combo' : type === 'emoji' ? ' float-emoji' : '');
    el.textContent = text;
    if (type === 'normal') {
      el.style.color = color;
      el.style.fontSize = '15px';
    }
    this.floatingLayer.appendChild(el);

    this.floatingTexts.push({
      el,
      pos: worldPos.clone(),
      life: type === 'combo' ? 2.4 : type === 'emoji' ? 1.2 : 1.5,
    });
  }

  private updateFloatingTexts(dt: number): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        ft.el.remove();
        this.floatingTexts.splice(i, 1);
        continue;
      }
      _projVec.copy(ft.pos).project(this.camera);
      const sx = (_projVec.x * 0.5 + 0.5) * w;
      const sy = (-_projVec.y * 0.5 + 0.5) * h;
      ft.el.style.left = `${sx}px`;
      ft.el.style.top = `${sy}px`;
    }
  }

  private spawnCoinBurst(pos: THREE.Vector3, count = 6): void {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.coinGeo, this.coinMat);
      m.position.copy(pos);
      m.position.y += 1.3;
      m.rotation.x = Math.PI / 2;
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 3.2,
          3.8 + Math.random() * 2.5,
          (Math.random() - 0.5) * 3.2,
        ),
        gravity: -11,
        spin: 8,
        life: 0.85,
        maxLife: 0.85,
      });
    }
  }

  private spawnComboBeam(shopA: ShopEntity, shopB: ShopEntity): THREE.Vector3 {
    const pA = gridToWorld(shopA.gx, shopA.gz, shopA.floor);
    const pB = gridToWorld(shopB.gx, shopB.gz, shopB.floor);
    _tmpVecA.set(pA.x, pA.y + 1.4, pA.z);
    _tmpVecB.set(pB.x, pB.y + 1.4, pB.z);
    const mid = _tmpVecA.clone().lerp(_tmpVecB, 0.5);

    for (let i = 0; i < 20; i++) {
      const t = i / 19;
      const m = new THREE.Mesh(
        this.sparkGeo,
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xfde047 : 0xfb923c }),
      );
      m.position.copy(_tmpVecA).lerp(_tmpVecB, t);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 2.5,
          1.8 + Math.random() * 2.4,
          (Math.random() - 0.5) * 2.5,
        ),
        gravity: -4,
        spin: 6,
        life: 1.15,
        maxLife: 1.15,
      });
    }
    return mid;
  }

  private spawnConfettiBurst(center: THREE.Vector3, count = 25): void {
    const palette = [0xff5c93, 0xfacc15, 0x38bdf8, 0x4ade80, 0xc084fc];
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(
        this.confettiGeo,
        new THREE.MeshBasicMaterial({ color: palette[i % palette.length] }),
      );
      m.position.copy(center);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 6,
          4 + Math.random() * 4,
          (Math.random() - 0.5) * 6,
        ),
        gravity: -5.5,
        spin: 10,
        life: 1.6,
        maxLife: 1.6,
      });
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        if (
          p.mesh.geometry !== this.coinGeo &&
          p.mesh.geometry !== this.sparkGeo &&
          p.mesh.geometry !== this.confettiGeo
        ) {
          p.mesh.geometry.dispose();
        }
        if (p.mesh.material !== this.coinMat) {
          (p.mesh.material as THREE.Material).dispose();
        }
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y += p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.y += p.spin * dt;
      p.mesh.rotation.z += p.spin * 0.5 * dt;
      const s = Math.max(0.01, p.life / p.maxLife);
      p.mesh.scale.setScalar(s);
    }
  }

  // Customer & VIP Logic
  private getRetailShops(): ShopEntity[] {
    return this.shops.filter((s) => !s.isEscalator);
  }

  private spawnCustomer(forceType: CustomerTypeKey | null = null): CustomerEntity | null {
    const retailShops = this.getRetailShops();
    if (retailShops.length === 0) return null;

    const normalPool: CustomerTypeKey[] = ['student', 'ol', 'lady', 'hipster'];
    const typeKey = forceType ?? normalPool[Math.floor(Math.random() * normalPool.length)];
    const cfg = CUSTOMER_TYPES[typeKey];

    const mesh = createCustomerMesh(typeKey);
    const startGx = Math.random() < 0.5 ? 6 : 7;
    const startPos = gridToWorld(startGx, 13, 0);
    mesh.position.set(startPos.x, 0, startPos.z + 1.8);
    this.scene.add(mesh);

    const desiredCount = cfg.isVIP
      ? 3
      : Math.min(retailShops.length, 2 + Math.floor(Math.random() * 2));
    const shuffled = [...retailShops].sort(() => Math.random() - 0.5);
    if (!cfg.isVIP) {
      shuffled.sort((a, b) => {
        const aLike = cfg.likes.includes(a.type) ? 1 : 0;
        const bLike = cfg.likes.includes(b.type) ? 1 : 0;
        return bLike - aLike + (Math.random() - 0.5) * 0.8;
      });
    }
    const itinerary = shuffled.slice(0, desiredCount);

    const cust: CustomerEntity = {
      id: Math.random().toString(36).slice(2),
      typeKey,
      cfg,
      mesh,
      floor: 0,
      gx: startGx,
      gz: 13,
      state: 'DECIDING',
      itinerary,
      visitedIds: new Set<number>(),
      targetShop: null,
      targetEscalator: null,
      afterEscalatorAction: null,
      rideProgress: 0,
      rideDir: 1,
      waypoints: [],
      shopTimer: 0,
      walkPhase: Math.random() * 6,
      vipVisited: 0,
      vipSatisfied: 0,
    };

    this.customers.push(cust);

    if (cfg.isVIP) {
      this.vipActive = cust;
      this.callbacks.onToast(
        '🕶️ 【VIP 事件】時尚雜誌主編蒞臨視察！目標：3家專櫃魅力 >= 25！',
        true,
      );
      playSFX('vip', this.soundEnabled);
      this.emitHUD();
    }

    return cust;
  }

  private setCustomerPathToGrid(cust: CustomerEntity, destGx: number, destGz: number): void {
    const cells = findGridPath(this.grid, cust.floor, cust.gx, cust.gz, destGx, destGz);
    cust.waypoints = cells.map((c) => {
      const wp = gridToWorld(c.gx, c.gz, cust.floor);
      return { x: wp.x, z: wp.z, gx: c.gx, gz: c.gz };
    });
  }

  private getQueueWorldPos(shop: ShopEntity, qIndex: number): { x: number; z: number } {
    const base = gridToWorld(shop.gx, shop.gz, shop.floor);
    const col = qIndex % 2;
    const row = Math.floor(qIndex / 2);
    return {
      x: base.x + (col === 0 ? -0.28 : 0.28),
      z: base.z + 1.05 + row * 0.55,
    };
  }

  private finishShopping(cust: CustomerEntity): void {
    const shop = cust.targetShop;
    if (shop) {
      if (shop.currentCustomer === cust) shop.currentCustomer = null;
      cust.visitedIds.add(shop.id);

      const starBonus = 1 + (this.starLevel - 1) * 0.25;
      const feverBonus = this.feverActive ? 1.5 : 1.0;
      const tierAppealMult = MAINTENANCE_TIERS[this.maintenanceTier].appealMult;

      if (cust.cfg.isVIP) {
        const effectiveAppeal =
          (shop.appeal * shop.comboMultiplier + shop.plantAura + (this.feverActive ? 15 : 0)) *
          tierAppealMult;
        const isSatisfied = effectiveAppeal >= 25;
        cust.vipVisited += 1;
        if (isSatisfied) cust.vipSatisfied += 1;

        const p = gridToWorld(shop.gx, shop.gz, shop.floor);
        if (isSatisfied) {
          this.spawnFloatingText(new THREE.Vector3(p.x, p.y + 2.2, p.z), '🕶️ 主編超滿意！', 'combo');
          this.spawnCoinBurst(new THREE.Vector3(p.x, p.y, p.z), 8);
          playSFX('coin', this.soundEnabled);
        } else {
          this.spawnFloatingText(
            new THREE.Vector3(p.x, p.y + 2.0, p.z),
            '🤔 魅力略嫌不足...',
            'normal',
            '#fdba74',
          );
        }

        const spend = Math.round(shop.price * shop.comboMultiplier * 1.5);
        if (spend > 0) {
          this.money += spend;
          this.monthlyRevenue += spend;
        }
        this.emitHUD();
      } else if (shop.isRestroom) {
        const p = gridToWorld(shop.gx, shop.gz, shop.floor);
        const tip = shop.price;
        this.money += tip;
        this.monthlyRevenue += tip;
        const label = cust.cfg.gender === 'M' ? '♂ 舒暢！' : '♀ 乾淨！';
        this.spawnFloatingText(new THREE.Vector3(p.x, p.y + 1.85, p.z), label, 'emoji');
      } else {
        const spend = Math.round(
          shop.price * shop.comboMultiplier * cust.cfg.budget * starBonus * feverBonus,
        );
        const p = gridToWorld(shop.gx, shop.gz, shop.floor);
        if (spend > 0) {
          this.money += spend;
          this.monthlyRevenue += spend;
          this.spawnCoinBurst(new THREE.Vector3(p.x, p.y, p.z), this.feverActive ? 9 : 5);
          this.spawnFloatingText(new THREE.Vector3(p.x, p.y + 1.8, p.z), `+$${spend}`, 'normal', '#fde047');
          playSFX('coin', this.soundEnabled);
        } else {
          this.spawnFloatingText(new THREE.Vector3(p.x, p.y + 1.8, p.z), '🌿 舒暢！', 'emoji');
        }
      }
    }

    cust.targetShop = null;
    cust.state = 'DECIDING';
  }

  private findNearestEscalator(gx: number, gz: number): ShopEntity | null {
    const escs = this.shops.filter((s) => s.type === 'escalator');
    if (escs.length === 0) return null;
    escs.sort(
      (a, b) => Math.abs(a.gx - gx) + Math.abs(a.gz - gz) - (Math.abs(b.gx - gx) + Math.abs(b.gz - gz)),
    );
    return escs[0];
  }

  private updateCustomers(dt: number): void {
    const speedMult = this.feverActive ? 2.0 : 1.0;

    for (let i = this.customers.length - 1; i >= 0; i--) {
      const c = this.customers[i];
      const moveSpeed = c.cfg.speed * speedMult;

      if (c.state === 'DECIDING') {
        c.itinerary = c.itinerary.filter((s) => this.shops.includes(s) && !c.visitedIds.has(s.id));

        if (c.itinerary.length === 0) {
          if (c.cfg.isVIP && !c.vipSettled) {
            c.vipSettled = true;
            if (c.vipVisited >= 3 && c.vipSatisfied >= 3) {
              const bonus = 2000 + this.starLevel * 1000;
              this.money += bonus;
              this.monthlyRevenue += bonus;
              this.starLevel = Math.min(5, this.starLevel + 1);
              const center = c.mesh.position.clone().add(new THREE.Vector3(0, 2, 0));
              this.spawnConfettiBurst(center, 55);
              this.callbacks.onToast(
                `🌟 時尚雜誌特輯大成功！獲得獎金 $${bonus.toLocaleString()}，全館晉升 ★${this.starLevel} 星級！`,
                true,
              );
              playSFX('vip', this.soundEnabled);
            } else {
              this.money += 300;
              this.monthlyRevenue += 300;
              this.callbacks.onToast(
                `🕶️ 主編視察結束 (${c.vipSatisfied}/3 滿意)，贈與鼓勵金 $300！多湊相性 Combo 拿滿分吧！`,
              );
            }
            this.vipActive = null;
            this.emitHUD();
          }

          if (c.floor === 1) {
            const esc = this.findNearestEscalator(c.gx, c.gz);
            if (esc) {
              c.targetEscalator = esc;
              c.afterEscalatorAction = 'LEAVE';
              c.rideDir = -1;
              this.setCustomerPathToGrid(c, esc.gx, esc.gz);
              c.state = 'GOING_ESCALATOR';
              continue;
            }
          }
          const exitGx = Math.random() < 0.5 ? 6 : 7;
          this.setCustomerPathToGrid(c, exitGx, 13);
          c.state = 'LEAVING';
          continue;
        }

        const nextShop = c.itinerary[0];
        c.targetShop = nextShop;

        if (nextShop.floor !== c.floor) {
          const esc = this.findNearestEscalator(c.gx, c.gz);
          if (!esc) {
            c.itinerary.shift();
            c.targetShop = null;
            continue;
          }
          c.targetEscalator = esc;
          c.afterEscalatorAction = 'SHOP';
          c.rideDir = nextShop.floor > c.floor ? 1 : -1;
          this.setCustomerPathToGrid(c, esc.gx, esc.gz);
          c.state = 'GOING_ESCALATOR';
        } else {
          this.setCustomerPathToGrid(c, nextShop.gx, nextShop.gz);
          c.state = 'WALKING';
        }
      }

      if (c.state === 'WALKING' || c.state === 'GOING_ESCALATOR' || c.state === 'LEAVING') {
        if (c.state === 'WALKING' && (!c.targetShop || !this.shops.includes(c.targetShop))) {
          c.state = 'DECIDING';
          continue;
        }

        if (c.waypoints.length > 0) {
          const wp = c.waypoints[0];
          const dx = wp.x - c.mesh.position.x;
          const dz = wp.z - c.mesh.position.z;
          const dist = Math.hypot(dx, dz);

          if (dist < 0.14) {
            c.gx = wp.gx;
            c.gz = wp.gz;
            c.waypoints.shift();
          } else {
            const step = Math.min(dist, moveSpeed * dt);
            c.mesh.position.x += (dx / dist) * step;
            c.mesh.position.z += (dz / dist) * step;
            c.mesh.rotation.y = Math.atan2(dx, dz);
            c.walkPhase += dt * moveSpeed * 4.2;
            c.mesh.position.y = c.floor * FLOOR2_Y + Math.abs(Math.sin(c.walkPhase)) * 0.22;
            c.mesh.rotation.z = Math.sin(c.walkPhase) * 0.08;
          }
        } else {
          c.mesh.rotation.z = 0;
          c.mesh.position.y = c.floor * FLOOR2_Y;

          if (c.state === 'LEAVING') {
            const exitZ = FLOOR_OFFSET + 2.2;
            const dz = exitZ - c.mesh.position.z;
            if (Math.abs(dz) < 0.2) {
              this.disposeObjectTree(c.mesh);
              this.scene.remove(c.mesh);
              this.customers.splice(i, 1);
              continue;
            } else {
              c.mesh.position.z += Math.sign(dz) * moveSpeed * dt;
              c.mesh.rotation.y = 0;
              c.walkPhase += dt * moveSpeed * 4.2;
              c.mesh.position.y = Math.abs(Math.sin(c.walkPhase)) * 0.2;
            }
          } else if (c.state === 'GOING_ESCALATOR') {
            c.state = 'RIDING_ESCALATOR';
            c.rideProgress = 0;
          } else if (c.state === 'WALKING') {
            const shop = c.targetShop!;
            if (shop.queue.length >= 6 && !c.cfg.isVIP) {
              c.itinerary.shift();
              c.targetShop = null;
              c.state = 'DECIDING';
            } else {
              if (c.cfg.isVIP) {
                shop.queue.unshift(c);
              } else {
                shop.queue.push(c);
              }
              c.state = 'QUEUING';
            }
          }
        }
      }

      if (c.state === 'RIDING_ESCALATOR') {
        const esc = c.targetEscalator;
        if (!esc || !this.shops.includes(esc)) {
          c.floor = 0;
          c.mesh.position.y = 0;
          c.state = 'DECIDING';
          continue;
        }
        c.rideProgress += dt * (this.feverActive ? 1.35 : 0.75);
        const t = Math.min(1, c.rideProgress);
        const escW = gridToWorld(esc.gx, esc.gz, 0);

        if (c.rideDir === 1) {
          c.mesh.position.x = escW.x - 0.41;
          c.mesh.position.y = t * FLOOR2_Y;
          c.mesh.position.z = escW.z + 0.85 - t * 1.7;
          c.mesh.rotation.y = Math.PI;
        } else {
          c.mesh.position.x = escW.x + 0.41;
          c.mesh.position.y = (1 - t) * FLOOR2_Y;
          c.mesh.position.z = escW.z - 0.85 + t * 1.7;
          c.mesh.rotation.y = 0;
        }

        if (t >= 1) {
          c.floor = c.rideDir === 1 ? 1 : 0;
          c.gx = esc.gx;
          c.gz = esc.gz;
          c.mesh.position.y = c.floor * FLOOR2_Y;
          if (c.afterEscalatorAction === 'LEAVE') {
            const exitGx = Math.random() < 0.5 ? 6 : 7;
            this.setCustomerPathToGrid(c, exitGx, 13);
            c.state = 'LEAVING';
          } else if (c.targetShop && this.shops.includes(c.targetShop)) {
            this.setCustomerPathToGrid(c, c.targetShop.gx, c.targetShop.gz);
            c.state = 'WALKING';
          } else {
            c.state = 'DECIDING';
          }
        }
      }

      if (c.state === 'QUEUING') {
        const shop = c.targetShop;
        if (!shop || !this.shops.includes(shop)) {
          c.state = 'DECIDING';
          continue;
        }
        const qIdx = shop.queue.indexOf(c);
        if (qIdx === -1) {
          c.state = 'DECIDING';
          continue;
        }
        if (qIdx === 0 && shop.currentCustomer === null) {
          shop.queue.shift();
          shop.currentCustomer = c;
          c.state = 'SHOPPING';
          c.shopTimer = c.cfg.isVIP ? 2.2 : shop.isRestroom ? 1.5 : this.feverActive ? 1.0 : 2.0;
          const emojis = ['！', '♥', '♪'];
          const pick = c.cfg.isVIP
            ? '🧐'
            : shop.isRestroom
              ? c.cfg.gender === 'M'
                ? '♂'
                : '♀'
              : emojis[Math.floor(Math.random() * emojis.length)];
          const sp = gridToWorld(shop.gx, shop.gz, shop.floor);
          this.spawnFloatingText(new THREE.Vector3(sp.x, sp.y + 2.0, sp.z), pick, 'emoji');
        } else {
          const slot = this.getQueueWorldPos(shop, qIdx);
          const dx = slot.x - c.mesh.position.x;
          const dz = slot.z - c.mesh.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.08) {
            const step = Math.min(dist, moveSpeed * dt);
            c.mesh.position.x += (dx / dist) * step;
            c.mesh.position.z += (dz / dist) * step;
            c.mesh.rotation.y = Math.atan2(dx, dz);
            c.walkPhase += dt * 10;
            c.mesh.position.y = c.floor * FLOOR2_Y + Math.abs(Math.sin(c.walkPhase)) * 0.14;
          } else {
            c.mesh.position.y = c.floor * FLOOR2_Y;
            c.mesh.rotation.y = Math.PI;
          }
        }
      }

      if (c.state === 'SHOPPING') {
        const shop = c.targetShop;
        if (!shop || !this.shops.includes(shop)) {
          c.state = 'DECIDING';
          continue;
        }
        const sp = gridToWorld(shop.gx, shop.gz, shop.floor);
        // Men's (left -0.42) vs Women's (right +0.42) restroom booth alignment
        const targetX = shop.isRestroom ? sp.x + (c.cfg.gender === 'M' ? -0.42 : 0.42) : sp.x;
        c.mesh.position.x += (targetX - c.mesh.position.x) * Math.min(1, dt * 8);
        c.mesh.position.z += (sp.z + 0.35 - c.mesh.position.z) * Math.min(1, dt * 8);
        c.mesh.rotation.y = Math.PI;
        c.walkPhase += dt * 12;
        c.mesh.position.y = c.floor * FLOOR2_Y + Math.abs(Math.sin(c.walkPhase)) * 0.16;

        c.shopTimer -= dt;
        if (c.shopTimer <= 0) {
          this.finishShopping(c);
        }
      }
    }
  }

  private settleMonthlyUpkeep(): void {
    const { monthlyUpkeep } = this.computeMaintenanceSummary();
    this.lastMonthRevenue = this.monthlyRevenue;
    this.lastMonthUpkeep = monthlyUpkeep;
    const net = this.monthlyRevenue - monthlyUpkeep;
    this.money -= monthlyUpkeep;
    this.monthlyRevenue = 0;

    const sign = net >= 0 ? '+' : '-';
    this.callbacks.onToast(
      `🧾 月底維護結算：維護費 -$${monthlyUpkeep.toLocaleString()}（本月營收 $${this.lastMonthRevenue.toLocaleString()} · 淨利 ${sign}$${Math.abs(net).toLocaleString()}）`,
      net > 0,
    );
  }

  private emitHUD(): void {
    if (this.money > this.maxMoneyReached) {
      this.maxMoneyReached = this.money;
    }

    if (!this.escalatorUnlocked && this.maxMoneyReached >= 5000) {
      this.escalatorUnlocked = true;
      this.callbacks.onToast(
        '🪜 資金突破 $5,000！已解鎖【建造手扶梯】，可擴建二樓玻璃樓層！',
        true,
      );
      playSFX('vip', this.soundEnabled);
    }

    const { monthlyUpkeep, breakdown } = this.computeMaintenanceSummary();

    this.callbacks.onHUDUpdate({
      money: this.money,
      maxMoneyReached: this.maxMoneyReached,
      appeal: this.appeal,
      crowd: this.customers.length,
      starLevel: this.starLevel,
      year: this.year,
      month: this.month,
      week: this.week,
      gameSpeed: this.gameSpeed,
      selectedTool: this.selectedTool,
      activeFloor: this.activeFloor,
      escalatorUnlocked: this.escalatorUnlocked,
      floor2Unlocked: this.floor2Unlocked,
      feverActive: this.feverActive,
      feverTimer: this.feverTimer,
      feverCooldown: this.feverCooldown,
      soundEnabled: this.soundEnabled,
      vipActive: !!this.vipActive,
      vipVisited: this.vipActive?.vipVisited ?? 0,
      vipSatisfied: this.vipActive?.vipSatisfied ?? 0,
      shopCount: this.getRetailShops().length,
      comboCount: this.activeCombos.size,
      hasRestroom: this.shops.some((s) => s.isRestroom),
      maintenanceTier: this.maintenanceTier,
      monthlyUpkeep,
      monthlyRevenue: this.monthlyRevenue,
      lastMonthRevenue: this.lastMonthRevenue,
      lastMonthUpkeep: this.lastMonthUpkeep,
      upkeepBreakdown: breakdown,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private scheduleNextTick(): void {
    if (this.disposed || this.contextLost) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = (): void => {
    if (this.disposed || this.contextLost) return;

    const now = performance.now();
    const rawDt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const dt = rawDt * this.gameSpeed;

    for (let i = this.bounceAnims.length - 1; i >= 0; i--) {
      const b = this.bounceAnims[i];
      b.time += rawDt;
      const t = Math.min(1, b.time / b.duration);
      const overshoot = Math.sin(t * Math.PI) * 0.25;
      b.mesh.scale.y = t + overshoot * (1 - t);
      if (t >= 1) {
        b.mesh.scale.y = 1;
        this.bounceAnims.splice(i, 1);
      }
    }

    for (let i = 0; i < this.escalatorSteps.length; i++) {
      const st = this.escalatorSteps[i];
      st.phase = (st.phase + dt * 0.35 * st.dir + 1) % 1;
      const p = st.phase;
      st.mesh.position.y = 0.08 + p * (FLOOR2_Y - 0.14);
      st.mesh.position.z = 0.8 - p * 1.6;
    }

    const nearDoor = this.customers.some(
      (c) => c.floor === 0 && c.mesh.position.z > FLOOR_OFFSET - 2.5,
    );
    const targetDoorX = nearDoor ? 1.85 : 0.65;
    const doorLerp = 1 - Math.exp(-8 * rawDt);
    this.slidingDoorL.position.x += (-targetDoorX - this.slidingDoorL.position.x) * doorLerp;
    this.slidingDoorR.position.x += (targetDoorX - this.slidingDoorR.position.x) * doorLerp;

    // Calendar & Monthly Maintenance Settlement (3s = 1 week, 4 weeks = 1 month)
    this.tickAccum += dt;
    if (this.tickAccum >= 3.0) {
      this.tickAccum -= 3.0;
      this.week++;
      if (this.week > 4) {
        this.week = 1;
        this.settleMonthlyUpkeep();
        this.month++;
        if (this.month > 12) {
          this.month = 1;
          this.year++;
        }
        this.emitHUD();
      }
    }

    if (this.feverActive) {
      this.feverTimer -= dt;
      this.feverConfettiAccum += dt;
      if (this.feverConfettiAccum >= 0.35) {
        this.feverConfettiAccum = 0;
        this.spawnConfettiBurst(
          new THREE.Vector3(
            (Math.random() - 0.5) * 18,
            6.5 + (this.floor2Unlocked ? 3 : 0),
            (Math.random() - 0.5) * 18,
          ),
          8,
        );
      }
      if (this.feverTimer <= 0) {
        this.feverActive = false;
        this.feverTimer = 0;
        this.callbacks.onToast('🎉 時尚大特賣圓滿結束！');
        this.emitHUD();
      }
    } else if (this.feverCooldown > 0) {
      this.feverCooldown = Math.max(0, this.feverCooldown - dt);
    }

    const retailCount = this.getRetailShops().length;
    const maxCrowd = Math.min(
      42,
      4 + retailCount * 3 + this.starLevel * 3 + (this.feverActive ? 10 : 0),
    );
    this.spawnTimer -= dt * (this.feverActive ? 2.2 : 1.0);
    if (this.spawnTimer <= 0) {
      if (retailCount > 0 && this.customers.length < maxCrowd) {
        this.spawnCustomer();
      }
      this.spawnTimer = Math.max(0.7, 2.8 - retailCount * 0.14 - this.starLevel * 0.2);
    }

    if (retailCount >= 3 && !this.vipActive) {
      this.vipTimer -= dt;
      if (this.vipTimer <= 0) {
        this.spawnCustomer('vip');
        this.vipTimer = 38.0;
      }
    }

    this.updateCustomers(dt);
    this.updateParticles(rawDt);
    this.updateFloatingTexts(rawDt);

    const desiredTargetY = this.activeFloor === 1 ? 3.4 : 1.2;
    this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, desiredTargetY, 5, rawDt);
    this.controls.update();

    this.hudThrottleAccum += rawDt;
    if (this.hudThrottleAccum >= 0.16) {
      this.hudThrottleAccum = 0;
      this.emitHUD();
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextTick();
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    const canvas = this.renderer.domElement;
    window.removeEventListener('resize', this.onResize);
    canvas.removeEventListener('pointerdown', this.onPointerDown);
    canvas.removeEventListener('pointermove', this.onPointerMove);
    canvas.removeEventListener('pointerup', this.onPointerUp);
    canvas.removeEventListener('webglcontextlost', this.onContextLost);
    canvas.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.floatingTexts.forEach((ft) => ft.el.remove());
    this.floatingTexts = [];

    this.disposeObjectTree(this.scene);
    this.coinGeo.dispose();
    this.coinMat.dispose();
    this.sparkGeo.dispose();
    this.confettiGeo.dispose();

    this.controls.dispose();
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
