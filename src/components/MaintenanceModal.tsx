import { Wrench, X } from 'lucide-react';
import {
  MAINTENANCE_TIERS,
  type HUDState,
  type MaintenanceTier,
} from '../game/constants';

interface MaintenanceModalProps {
  open: boolean;
  hud: HUDState;
  onSelectTier: (tier: MaintenanceTier) => void;
  onClose: () => void;
}

const TIER_KEYS: MaintenanceTier[] = ['eco', 'standard', 'premium'];

export function MaintenanceModal({
  open,
  hud,
  onSelectTier,
  onClose,
}: MaintenanceModalProps) {
  if (!open) return null;

  const projectedNet = hud.monthlyRevenue - hud.monthlyUpkeep;
  const lastMonthNet = hud.lastMonthRevenue - hud.lastMonthUpkeep;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0a1c3a]/60 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="maintenance-modal-title"
    >
      <div className="w-full max-w-[580px] overflow-hidden rounded-2xl border-4 border-[#133c73] bg-[#fffdf5] text-[#133c73] shadow-[0_8px_0_#0d274d,0_18px_36px_rgba(0,0,0,0.4)]">
        <div className="flex items-center justify-between border-b-[3px] border-[#133c73] bg-gradient-to-b from-[#3583eb] to-[#1d56b0] px-5 py-3 text-white">
          <div className="flex items-center gap-2">
            <Wrench className="h-4 w-4" />
            <h2 id="maintenance-modal-title" className="text-base font-black tracking-tight">
              百貨維護管理與每月費用明細
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉維護管理視窗"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border-2 border-white bg-[#ff5c93] text-white transition-transform hover:scale-105 active:translate-y-0.5"
          >
            <X className="h-4 w-4 stroke-[3]" />
          </button>
        </div>

        <div className="max-h-[75vh] space-y-4 overflow-y-auto p-5 text-[13.5px]">
          {/* Monthly Financial Overview */}
          <div className="grid grid-cols-3 gap-2.5 tabular-nums">
            <div className="rounded-xl border-2 border-[#bfdbfe] bg-[#eff6ff] p-3">
              <div className="text-[11px] font-bold text-slate-500">本月累積營收</div>
              <div className="mt-0.5 text-base font-black text-[#0284c7]">
                ${hud.monthlyRevenue.toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl border-2 border-[#fecaca] bg-[#fef2f2] p-3">
              <div className="text-[11px] font-bold text-slate-500">本月維護管理費</div>
              <div className="mt-0.5 text-base font-black text-[#dc2626]">
                -${hud.monthlyUpkeep.toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl border-2 border-[#fde68a] bg-[#fffbeb] p-3">
              <div className="text-[11px] font-bold text-slate-500">本月預估淨利</div>
              <div
                className={`mt-0.5 text-base font-black ${
                  projectedNet >= 0 ? 'text-[#16a34a]' : 'text-[#dc2626]'
                }`}
              >
                {projectedNet >= 0 ? '+' : '-'}${Math.abs(projectedNet).toLocaleString()}
              </div>
            </div>
          </div>

          {hud.lastMonthUpkeep > 0 && (
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-600 tabular-nums">
              <span>上月結算紀錄</span>
              <span>
                營收 ${hud.lastMonthRevenue.toLocaleString()} · 維護 -${hud.lastMonthUpkeep.toLocaleString()} · 淨利{' '}
                <span className={lastMonthNet >= 0 ? 'text-emerald-700' : 'text-rose-600'}>
                  {lastMonthNet >= 0 ? '+' : '-'}${Math.abs(lastMonthNet).toLocaleString()}
                </span>
              </span>
            </div>
          )}

          {/* Maintenance Tier Selector */}
          <div>
            <div className="mb-2 text-xs font-black text-[#133c73]">
              維護保養策略（每月第 4 週結束自動扣款結算）
            </div>
            <div className="grid grid-cols-3 gap-2">
              {TIER_KEYS.map((tierKey) => {
                const info = MAINTENANCE_TIERS[tierKey];
                const active = hud.maintenanceTier === tierKey;
                return (
                  <button
                    key={tierKey}
                    type="button"
                    onClick={() => onSelectTier(tierKey)}
                    className={`cursor-pointer rounded-xl border-2 px-3 py-2 text-left transition-transform active:translate-y-0.5 ${
                      active
                        ? 'border-[#d9480f] bg-gradient-to-b from-[#fff3bf] to-[#ffe066] shadow-[0_3px_0_#9c340a]'
                        : 'border-[#bfdbfe] bg-white hover:bg-[#f0f7ff]'
                    }`}
                  >
                    <div className="text-xs font-black text-[#133c73]">{info.label}</div>
                    <div className="mt-0.5 text-[11px] font-bold text-slate-600">{info.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Itemized Maintenance Expense Table */}
          <div>
            <div className="mb-2 flex items-center justify-between text-xs font-black text-[#133c73]">
              <span>維護管理項目與費用明細</span>
              <span className="text-slate-500">共 {hud.upkeepBreakdown.length} 項</span>
            </div>
            <div className="overflow-hidden rounded-xl border-2 border-[#bfdbfe] bg-white">
              <table className="w-full text-left text-xs tabular-nums">
                <thead className="border-b-2 border-[#bfdbfe] bg-[#eff6ff] text-[11px] font-black text-[#133c73]">
                  <tr>
                    <th className="px-3 py-2">維護項目</th>
                    <th className="px-2 py-2 text-right">數量</th>
                    <th className="px-2 py-2 text-right">單項月費</th>
                    <th className="px-3 py-2 text-right">小計</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-bold">
                  {hud.upkeepBreakdown.map((item) => (
                    <tr key={item.key} className="hover:bg-slate-50">
                      <td className="px-3 py-2">
                        <span className="mr-1.5">{item.icon}</span>
                        <span>{item.name}</span>
                      </td>
                      <td className="px-2 py-2 text-right text-slate-600">{item.count}</td>
                      <td className="px-2 py-2 text-right text-slate-600">
                        ${item.unitCost.toLocaleString()}
                      </td>
                      <td className="px-3 py-2 text-right font-black text-[#dc2626]">
                        -${item.subtotal.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t-2 border-[#bfdbfe] bg-[#fffbeb] font-black">
                  <tr>
                    <td colSpan={3} className="px-3 py-2 text-right text-[#133c73]">
                      每月維護管理費合計
                    </td>
                    <td className="px-3 py-2 text-right text-sm text-[#dc2626]">
                      -${hud.monthlyUpkeep.toLocaleString()}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
