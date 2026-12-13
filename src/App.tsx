import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, RefreshCw, RotateCcw, Volume2, VolumeX, Wrench } from 'lucide-react';
import { GuideModal } from './components/GuideModal';
import { MaintenanceModal } from './components/MaintenanceModal';
import {
  SHOPS_CONFIG,
  type HUDState,
  type MaintenanceTier,
  type ShopCategory,
  type ShopType,
  type ToastItem,
  type ToolType,
} from './game/constants';
import { MallEngine } from './game/MallEngine';
import { readSave, writeSave, clearSave, startAutoSave, showSaveToast } from './saveGame';

// 本機存檔：所有專櫃位置、資金、星級、維護方案與年月週
const SAVE_KEY = 'fashion-mall-story-save-v1';
let savingDisabled = false;

const INITIAL_HUD: HUDState = {
  money: 2500,
  maxMoneyReached: 2500,
  appeal: 0,
  crowd: 0,
  starLevel: 1,
  year: 1,
  month: 4,
  week: 1,
  gameSpeed: 1,
  selectedTool: 'tee',
  activeFloor: 0,
  escalatorUnlocked: false,
  floor2Unlocked: false,
  feverActive: false,
  feverTimer: 0,
  feverCooldown: 0,
  soundEnabled: true,
  vipActive: false,
  vipVisited: 0,
  vipSatisfied: 0,
  shopCount: 0,
  comboCount: 0,
  hasRestroom: false,
  maintenanceTier: 'standard',
  monthlyUpkeep: 80,
  monthlyRevenue: 0,
  lastMonthRevenue: 0,
  lastMonthUpkeep: 0,
  upkeepBreakdown: [],
};

const ALL_SHOP_KEYS: ShopType[] = [
  'tee',
  'cosmetics',
  'dress',
  'bag',
  'jewelry',
  'sports',
  'watch',
  'tech',
  'tea',
  'snack',
  'icecream',
  'bakery',
  'choco',
  'cafe',
  'plant',
  'restroom',
];

const CATEGORY_TABS: Array<{ key: ShopCategory; label: string }> = [
  { key: 'all', label: '全部專櫃' },
  { key: 'fashion', label: '時尚服飾' },
  { key: 'lifestyle', label: '運動3C鐘錶' },
  { key: 'food', label: '餐飲甜點' },
  { key: 'facility', label: '公共設施' },
];

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const floatingLayerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MallEngine | null>(null);

  const [hud, setHud] = useState<HUDState>(INITIAL_HUD);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [guideOpen, setGuideOpen] = useState(false);
  const [maintenanceOpen, setMaintenanceOpen] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [activeCategory, setActiveCategory] = useState<ShopCategory>('all');
  const [contextLost, setContextLost] = useState(false);

  const pushToast = useCallback((message: string, isGold = false) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, isGold }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  useEffect(() => {
    if (!canvasMountRef.current || !floatingLayerRef.current) return;

    const engine = new MallEngine(canvasMountRef.current, floatingLayerRef.current, {
      onHUDUpdate: (nextHud) => setHud(nextHud),
      onToast: pushToast,
      onContextLostChange: (lost) => setContextLost(lost),
    });
    engineRef.current = engine;
    if (engine.applySaveData(readSave(SAVE_KEY))) showSaveToast('已讀取上次的百貨公司進度');
    const stopAutoSave = startAutoSave(() => {
      if (!savingDisabled) writeSave(SAVE_KEY, engine.toSaveData());
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'Escape') {
        setGuideOpen(false);
        setMaintenanceOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      stopAutoSave();
      window.removeEventListener('keydown', handleKeyDown);
      engine.dispose();
      engineRef.current = null;
    };
  }, [pushToast]);

  const visibleShopKeys = useMemo(() => {
    if (activeCategory === 'all') return ALL_SHOP_KEYS;
    return ALL_SHOP_KEYS.filter((k) => SHOPS_CONFIG[k].category === activeCategory);
  }, [activeCategory]);

  const handleSelectTool = (tool: ToolType) => {
    engineRef.current?.selectTool(tool);
  };

  const handleSetFloor = (floor: 0 | 1) => {
    engineRef.current?.setActiveFloor(floor);
  };

  const handleSetSpeed = (speed: 1 | 2) => {
    engineRef.current?.setGameSpeed(speed);
  };

  const handleSelectMaintenanceTier = (tier: MaintenanceTier) => {
    engineRef.current?.setMaintenanceTier(tier);
  };

  const handleToggleSound = () => {
    engineRef.current?.toggleSound();
  };

  const handleTriggerFever = () => {
    engineRef.current?.triggerFever();
  };

  const handleResetCamera = () => {
    engineRef.current?.resetCamera();
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden">
      {/* Isolated WebGL Canvas Mount */}
      <div ref={canvasMountRef} className="fixed inset-0 z-[1]" />

      {/* Projected 3D Floating Coin / Combo Labels */}
      <div
        ref={floatingLayerRef}
        className="pointer-events-none fixed inset-0 z-[5] overflow-hidden"
      />

      {/* WebGL Context Lost Graceful Fallback */}
      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#e8f5ff]/95 p-6 text-center text-[#133c73]">
          <div className="max-w-md rounded-2xl border-4 border-[#133c73] bg-white p-6 shadow-[0_6px_0_#133c73]">
            <h2 className="mb-2 text-lg font-black">3D 畫面暫時中斷</h2>
            <p className="text-sm font-bold text-slate-600">
              正在重新恢復圖形渲染環境，請稍候或重新整理頁面。
            </p>
          </div>
        </div>
      )}

      {/* Top HUD Bar */}
      <header className="pointer-events-none fixed top-2.5 left-1/2 z-20 flex w-[calc(100%-20px)] max-w-[1260px] -translate-x-1/2 flex-wrap items-center justify-center gap-2">
        {/* Mall Identity & Core Economy */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-[14px] border-[3px] border-[#133c73] bg-gradient-to-b from-white to-[#eef6ff] px-3 py-1.5 font-extrabold text-[#133c73] shadow-[0_4px_0_#133c73]">
          <div className="flex items-center gap-1.5 whitespace-nowrap rounded-[10px] border-2 border-[#133c73] bg-gradient-to-b from-[#3c8eff] to-[#1d5bb8] px-2.5 py-1 text-[13.5px] font-black text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]">
            <span>🏬 時尚購物中心</span>
            <span className="text-[#ffd43b] tabular-nums drop-shadow-[0_1px_0_#7a5200]">
              ★{hud.starLevel}
            </span>
          </div>

          <div className="flex items-center gap-2.5 px-1 text-[13.5px] tabular-nums">
            <span className="whitespace-nowrap font-black text-[#d97706]" title="持有資金">
              💰 ${hud.money.toLocaleString()}
            </span>
            <span className="text-slate-300" aria-hidden="true">
              |
            </span>
            <span className="whitespace-nowrap font-black text-[#e11d48]" title="全館魅力">
              💖 {hud.appeal}
            </span>
            <span className="text-slate-300" aria-hidden="true">
              |
            </span>
            <span className="whitespace-nowrap font-black text-[#0284c7]" title="館內顧客數">
              👥 {hud.crowd}
            </span>
            <span className="text-slate-300" aria-hidden="true">
              |
            </span>
            <span className="whitespace-nowrap font-black text-[#dc2626]" title="每月維護管理費">
              🔧 -${hud.monthlyUpkeep.toLocaleString()}/月
            </span>
          </div>
        </div>

        {/* Time, Speed & Utility Actions */}
        <div className="pointer-events-auto flex items-center gap-1.5 rounded-[14px] border-[3px] border-[#133c73] bg-gradient-to-b from-white to-[#eef6ff] px-3 py-1.5 font-extrabold text-[#133c73] shadow-[0_4px_0_#133c73]">
          <span className="mr-1 whitespace-nowrap text-[13.5px] font-black tabular-nums">
            第{hud.year}年 {hud.month}月 第{hud.week}週
          </span>

          <button
            type="button"
            onClick={() => handleSetSpeed(1)}
            className={`cursor-pointer whitespace-nowrap rounded-lg border-2 border-[#133c73] px-2.5 py-1 text-xs font-black shadow-[0_2px_0_#133c73] transition-transform active:translate-y-0.5 active:shadow-none ${
              hud.gameSpeed === 1
                ? 'bg-gradient-to-b from-[#ff7eb3] to-[#ff4785] text-white'
                : 'bg-gradient-to-b from-[#fff6cf] to-[#ffd43b] text-[#133c73]'
            }`}
          >
            1x
          </button>
          <button
            type="button"
            onClick={() => handleSetSpeed(2)}
            className={`cursor-pointer whitespace-nowrap rounded-lg border-2 border-[#133c73] px-2.5 py-1 text-xs font-black shadow-[0_2px_0_#133c73] transition-transform active:translate-y-0.5 active:shadow-none ${
              hud.gameSpeed === 2
                ? 'bg-gradient-to-b from-[#ff7eb3] to-[#ff4785] text-white'
                : 'bg-gradient-to-b from-[#fff6cf] to-[#ffd43b] text-[#133c73]'
            }`}
          >
            2x
          </button>

          <button
            type="button"
            onClick={() => setMaintenanceOpen(true)}
            className="flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border-2 border-[#133c73] bg-gradient-to-b from-[#fef3c7] to-[#fde68a] px-2.5 py-1 text-xs font-black text-[#133c73] shadow-[0_2px_0_#133c73] transition-transform active:translate-y-0.5 active:shadow-none"
          >
            <Wrench className="h-3.5 w-3.5" />
            <span>維護管理</span>
          </button>

          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border-2 border-[#133c73] bg-gradient-to-b from-[#e0f2fe] to-[#bae6fd] px-2.5 py-1 text-xs font-black text-[#133c73] shadow-[0_2px_0_#133c73] transition-transform active:translate-y-0.5 active:shadow-none"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>秘笈</span>
          </button>

          <button
            type="button"
            onClick={handleResetCamera}
            title="重設鏡頭視角"
            aria-label="重設鏡頭視角"
            className="flex cursor-pointer items-center justify-center rounded-lg border-2 border-[#133c73] bg-gradient-to-b from-[#e0f2fe] to-[#bae6fd] p-1.5 text-[#133c73] shadow-[0_2px_0_#133c73] transition-transform active:translate-y-0.5 active:shadow-none"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              if (!window.confirm('確定要重新開始嗎？所有專櫃與資金都會清除。')) return;
              savingDisabled = true;
              clearSave(SAVE_KEY);
              window.location.reload();
            }}
            title="重新開始（清除存檔）"
            aria-label="重新開始（清除存檔）"
            className="flex cursor-pointer items-center justify-center rounded-lg border-2 border-[#133c73] bg-gradient-to-b from-[#e0f2fe] to-[#bae6fd] p-1.5 text-[#133c73] shadow-[0_2px_0_#133c73] transition-transform active:translate-y-0.5 active:shadow-none"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={handleToggleSound}
            title={hud.soundEnabled ? '關閉音效' : '開啟音效'}
            aria-label={hud.soundEnabled ? '關閉音效' : '開啟音效'}
            className="flex cursor-pointer items-center justify-center rounded-lg border-2 border-[#133c73] bg-gradient-to-b from-[#e0f2fe] to-[#bae6fd] p-1.5 text-[#133c73] shadow-[0_2px_0_#133c73] transition-transform active:translate-y-0.5 active:shadow-none"
          >
            {hud.soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-slate-500" />
            )}
          </button>
        </div>
      </header>

      {/* Event Stack & VIP Tracker */}
      <div className="pointer-events-none fixed top-[66px] left-1/2 z-[18] flex w-[90%] max-w-[620px] -translate-x-1/2 flex-col items-center gap-1.5">
        {hud.vipActive && (
          <div className="flex items-center gap-2.5 rounded-[14px] border-[3px] border-[#facc15] bg-gradient-to-r from-[#1e1b4b] via-[#312e81] to-[#1e1b4b] px-4 py-1.5 text-[13.5px] font-black text-[#fde047] shadow-[0_4px_0_#0f172a]">
            <span>🕶️ 時尚雜誌主編視察中：</span>
            <span className="tabular-nums">
              已考察 {hud.vipVisited}/3 店 (滿意 {hud.vipSatisfied})
            </span>
          </div>
        )}

        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`toast-enter rounded-xl border-[3px] px-4 py-1.5 text-center text-[13.5px] font-black shadow-[0_5px_14px_rgba(0,0,0,0.22)] outline-2 outline-[#133c73] ${
              toast.isGold
                ? 'border-[#fffbeb] bg-gradient-to-b from-[#ffd43b] to-[#f59f00] text-[#422006]'
                : 'border-white bg-gradient-to-b from-[#2b79e3] to-[#1a4f9e] text-white'
            }`}
          >
            {toast.message}
          </div>
        ))}
      </div>

      {/* Unified Collapsible Bottom Build Dock */}
      <div
        className={`fixed bottom-3 left-1/2 z-20 flex max-w-[calc(100vw-20px)] -translate-x-1/2 flex-col items-center transition-transform duration-200 ease-out ${
          dockCollapsed ? 'translate-y-[calc(100%-36px)]' : 'translate-y-0'
        }`}
      >
        {/* Dock Top Handle: Category Tabs + 1F/2F Floor Switcher + Collapse Toggle */}
        <div className="mb-1.5 flex flex-wrap items-center justify-center gap-2">
          {!dockCollapsed && (
            <div className="flex items-center gap-1 rounded-xl border-2 border-[#133c73] bg-white p-1 shadow-[0_3px_0_#133c73]">
              {CATEGORY_TABS.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveCategory(tab.key)}
                  className={`cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-black transition-colors ${
                    activeCategory === tab.key
                      ? 'bg-[#1d56b0] text-white'
                      : 'text-[#133c73] hover:bg-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          {hud.floor2Unlocked && (
            <div className="flex items-center gap-1 rounded-xl border-2 border-[#133c73] bg-white p-1 shadow-[0_3px_0_#133c73]">
              <button
                type="button"
                onClick={() => handleSetFloor(0)}
                className={`cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-black transition-colors ${
                  hud.activeFloor === 0
                    ? 'bg-[#0284c7] text-white'
                    : 'text-[#133c73] hover:bg-slate-100'
                }`}
              >
                🏢 1F 大廳
              </button>
              <button
                type="button"
                onClick={() => handleSetFloor(1)}
                className={`cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-black transition-colors ${
                  hud.activeFloor === 1
                    ? 'bg-[#0284c7] text-white'
                    : 'text-[#133c73] hover:bg-slate-100'
                }`}
              >
                ✨ 2F 玻璃層
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setDockCollapsed((prev) => !prev)}
            className="flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-xl border-2 border-[#133c73] bg-white px-3 py-1.5 text-xs font-black text-[#133c73] shadow-[0_3px_0_#133c73] transition-transform hover:bg-[#fffbeb] active:translate-y-0.5 active:shadow-none"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                <span>展開建造列 (H)</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                <span>收合建造列 (H)</span>
              </>
            )}
          </button>
        </div>

        {/* Main Build Cards & Fever Dock */}
        <div className="dock-scroll flex max-w-[calc(100vw-20px)] items-stretch gap-2 overflow-x-auto rounded-[18px] border-[3px] border-white bg-gradient-to-b from-[#3583eb] to-[#1d56b0] px-3 py-2 shadow-[0_8px_20px_rgba(10,35,75,0.35)] outline-[3px] outline-[#133c73]">
          {visibleShopKeys.map((shopKey) => {
            const cfg = SHOPS_CONFIG[shopKey];
            const selected = hud.selectedTool === shopKey;
            return (
              <button
                key={shopKey}
                type="button"
                onClick={() => handleSelectTool(shopKey)}
                className={`flex min-w-[94px] shrink-0 cursor-pointer flex-col items-center justify-between gap-0.5 rounded-xl border-[2.5px] px-2 py-1.5 transition-transform ${
                  selected
                    ? '-translate-y-1 border-[#d9480f] bg-gradient-to-b from-[#fff3bf] to-[#ffe066] shadow-[0_4px_0_#9c340a]'
                    : 'border-[#133c73] bg-gradient-to-b from-white to-[#f0f7ff] shadow-[0_3px_0_#0f2f5c] hover:-translate-y-0.5 hover:bg-[#fffbeb]'
                }`}
              >
                <div
                  className="flex h-7 w-7 items-center justify-center rounded-[7px] border-2 border-[#133c73] text-base shadow-[inset_0_-2px_0_rgba(0,0,0,0.18)]"
                  style={{ backgroundColor: cfg.hexBg }}
                >
                  {cfg.icon}
                </div>
                <span className="whitespace-nowrap text-center text-xs font-black leading-tight text-[#133c73]">
                  {cfg.name}
                </span>
                <span className="rounded-md border border-[#f59e0b] bg-[#fef3c7] px-1.5 py-0.5 text-[11px] font-black text-[#b45309] tabular-nums">
                  ${cfg.cost.toLocaleString()}
                </span>
                <span className="whitespace-nowrap text-[10px] font-extrabold text-slate-600 tabular-nums">
                  {cfg.subLabel}
                </span>
              </button>
            );
          })}

          {/* Escalator Card (visible in All or Facility tab) */}
          {(activeCategory === 'all' || activeCategory === 'facility') && (
            <button
              type="button"
              onClick={() => handleSelectTool('escalator')}
              className={`flex min-w-[96px] shrink-0 flex-col items-center justify-between gap-0.5 rounded-xl border-[2.5px] px-2 py-1.5 transition-transform ${
                !hud.escalatorUnlocked
                  ? 'cursor-not-allowed border-[#133c73] bg-slate-300 opacity-80 shadow-[0_3px_0_#0f2f5c]'
                  : hud.selectedTool === 'escalator'
                    ? '-translate-y-1 cursor-pointer border-[#d9480f] bg-gradient-to-b from-[#fff3bf] to-[#ffe066] shadow-[0_4px_0_#9c340a]'
                    : 'cursor-pointer border-[#133c73] bg-gradient-to-b from-white to-[#f0f7ff] shadow-[0_3px_0_#0f2f5c] hover:-translate-y-0.5 hover:bg-[#fffbeb]'
              }`}
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-[7px] border-2 border-[#133c73] bg-[#0ea5e9] text-base text-white shadow-[inset_0_-2px_0_rgba(0,0,0,0.18)]">
                🪜
              </div>
              <span className="whitespace-nowrap text-center text-xs font-black leading-tight text-[#133c73]">
                建造手扶梯
              </span>
              <span className="whitespace-nowrap rounded-md border border-[#f59e0b] bg-[#fef3c7] px-1.5 py-0.5 text-[11px] font-black text-[#b45309] tabular-nums">
                {hud.escalatorUnlocked ? '$1,200' : '🔒 $5,000解鎖'}
              </span>
              <span className="whitespace-nowrap text-[10px] font-extrabold text-slate-600">
                {hud.escalatorUnlocked ? '點擊1F · 維護$90' : '開啟2F玻璃層'}
              </span>
            </button>
          )}

          {/* Demolish Card */}
          <button
            type="button"
            onClick={() => handleSelectTool('demolish')}
            className={`flex min-w-[88px] shrink-0 cursor-pointer flex-col items-center justify-between gap-0.5 rounded-xl border-[2.5px] px-2 py-1.5 transition-transform ${
              hud.selectedTool === 'demolish'
                ? '-translate-y-1 border-[#d9480f] bg-gradient-to-b from-[#fff3bf] to-[#ffe066] shadow-[0_4px_0_#9c340a]'
                : 'border-[#133c73] bg-gradient-to-b from-white to-[#f0f7ff] shadow-[0_3px_0_#0f2f5c] hover:-translate-y-0.5 hover:bg-[#fffbeb]'
            }`}
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-[7px] border-2 border-[#133c73] bg-[#ef4444] text-base text-white shadow-[inset_0_-2px_0_rgba(0,0,0,0.18)]">
              🔨
            </div>
            <span className="whitespace-nowrap text-center text-xs font-black leading-tight text-[#133c73]">
              拆除專櫃
            </span>
            <span className="whitespace-nowrap rounded-md border border-[#f59e0b] bg-[#fef3c7] px-1.5 py-0.5 text-[11px] font-black text-[#b45309]">
              退還50%
            </span>
            <span className="whitespace-nowrap text-[10px] font-extrabold text-slate-600">
              清除格位
            </span>
          </button>

          {/* Observe Mode Card */}
          <button
            type="button"
            onClick={() => handleSelectTool('none')}
            className={`flex min-w-[88px] shrink-0 cursor-pointer flex-col items-center justify-between gap-0.5 rounded-xl border-[2.5px] px-2 py-1.5 transition-transform ${
              hud.selectedTool === 'none'
                ? '-translate-y-1 border-[#d9480f] bg-gradient-to-b from-[#fff3bf] to-[#ffe066] shadow-[0_4px_0_#9c340a]'
                : 'border-[#133c73] bg-gradient-to-b from-white to-[#f0f7ff] shadow-[0_3px_0_#0f2f5c] hover:-translate-y-0.5 hover:bg-[#fffbeb]'
            }`}
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-[7px] border-2 border-[#133c73] bg-[#e2e8f0] text-base text-slate-800 shadow-[inset_0_-2px_0_rgba(0,0,0,0.18)]">
              👀
            </div>
            <span className="whitespace-nowrap text-center text-xs font-black leading-tight text-[#133c73]">
              純粹觀賞
            </span>
            <span className="whitespace-nowrap rounded-md border border-[#f59e0b] bg-[#fef3c7] px-1.5 py-0.5 text-[11px] font-black text-[#b45309]">
              取消選取
            </span>
            <span className="whitespace-nowrap text-[10px] font-extrabold text-slate-600">
              自由巡視
            </span>
          </button>

          {/* Fashion Fever Button */}
          <button
            type="button"
            disabled={hud.feverActive || hud.feverCooldown > 0}
            onClick={handleTriggerFever}
            className={`flex min-w-[120px] shrink-0 flex-col items-center justify-center rounded-xl border-[2.5px] border-white px-2.5 py-1.5 font-black outline-2 transition-transform ${
              hud.feverActive
                ? 'cursor-not-allowed bg-gradient-to-b from-[#facc15] to-[#f97316] text-[#431407] outline-[#881337] shadow-[0_4px_0_#881337]'
                : hud.feverCooldown > 0
                  ? 'cursor-not-allowed bg-gradient-to-b from-slate-400 to-slate-500 text-white outline-slate-700 shadow-[0_3px_0_#334155]'
                  : 'cursor-pointer bg-gradient-to-b from-[#ff70a6] to-[#e11d48] text-white outline-[#881337] shadow-[0_4px_0_#881337] hover:-translate-y-0.5'
            }`}
          >
            <span className="whitespace-nowrap text-[14px]">🎉 時尚大特賣</span>
            <span className="mt-0.5 whitespace-nowrap text-[11px] tabular-nums">
              {hud.feverActive
                ? `狂熱中 ${hud.feverTimer.toFixed(1)}s`
                : hud.feverCooldown > 0
                  ? `冷卻 ${Math.ceil(hud.feverCooldown)}s`
                  : '狂熱模式 Ready!'}
            </span>
          </button>
        </div>

        {/* Subtle Single-Line Controls Hint */}
        <div className="mt-1 text-[11px] font-extrabold text-[#133c73]/80">
          左鍵點擊建造 · 拖曳旋轉視角 · 滾輪縮放 · H 收合面板
        </div>
      </div>

      {/* Strategy & Combo Guide Modal */}
      <GuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />

      {/* Maintenance Management & Monthly Upkeep Modal */}
      <MaintenanceModal
        open={maintenanceOpen}
        hud={hud}
        onSelectTier={handleSelectMaintenanceTier}
        onClose={() => setMaintenanceOpen(false)}
      />
    </div>
  );
}
