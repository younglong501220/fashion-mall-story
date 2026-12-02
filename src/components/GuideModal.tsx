import { X } from 'lucide-react';
import { COMBOS, SHOPS_CONFIG } from '../game/constants';

interface GuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function GuideModal({ open, onClose }: GuideModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0a1c3a]/60 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-modal-title"
    >
      <div className="w-full max-w-[560px] overflow-hidden rounded-2xl border-4 border-[#133c73] bg-[#fffdf5] text-[#133c73] shadow-[0_8px_0_#0d274d,0_18px_36px_rgba(0,0,0,0.4)]">
        <div className="flex items-center justify-between border-b-[3px] border-[#133c73] bg-gradient-to-b from-[#3583eb] to-[#1d56b0] px-5 py-3 text-white">
          <h2 id="guide-modal-title" className="text-base font-black tracking-tight">
            百貨經營＆相性契合度秘笈
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉秘笈視窗"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border-2 border-white bg-[#ff5c93] text-white transition-transform hover:scale-105 active:translate-y-0.5"
          >
            <X className="h-4 w-4 stroke-[3]" />
          </button>
        </div>

        <div className="max-h-[72vh] space-y-4 overflow-y-auto p-5 text-[13.5px] leading-relaxed">
          <div>
            <p className="mb-2.5 font-bold text-[#133c73]">
              ✨ 設施相性連鎖（Combo）：將特定專櫃或設施建在上下左右相鄰格位，會噴發金色粒子連線並永久提升單價與魅力。
            </p>
            <div className="space-y-1.5">
              {COMBOS.map((combo) => {
                const a = SHOPS_CONFIG[combo.pair[0]];
                const b = SHOPS_CONFIG[combo.pair[1]];
                return (
                  <div
                    key={combo.title}
                    className="flex items-center justify-between rounded-xl border-2 border-[#bfdbfe] bg-[#eff6ff] px-3 py-2 font-bold"
                  >
                    <span className="truncate">
                      {a.icon} {a.name} ＋ {b.icon} {b.name}
                    </span>
                    <span className="ml-2 shrink-0 rounded-md border border-[#ca8a04] bg-[#fef08a] px-2 py-0.5 text-xs font-black text-[#854d0e] tabular-nums">
                      {combo.title} · +{Math.round(combo.bonus * 100)}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <hr className="border-t-2 border-dashed border-slate-300" />

          <div className="space-y-2.5">
            <p>
              <span className="font-black">🚻 男女用廁所：</span>
              男女顧客會依性別走入左藍（♂）/ 右粉（♀）洗手間隔間！興建廁所可獲得全館衛生魅力 +15，並可與小吃部、綠意休息區觸發相性。
            </p>
            <p>
              <span className="font-black">🔧 維護管理費：</span>
              每月底（第 4 週結束）會結算全館基礎空調保全與各專櫃維護費，可點擊上方「維護管理」查看明細或切換節能/標準/精裝保養策略。
            </p>
            <p>
              <span className="font-black">🪜 二樓玻璃擴建：</span>
              當持有資金曾達到 <span className="font-black text-amber-700 tabular-nums">$5,000</span>{' '}
              時，解鎖「建造手扶梯」（成本 $1,200）。在一樓放置手扶梯後，二樓半透明玻璃樓層立即開啟。
            </p>
            <p>
              <span className="font-black">🕶️ VIP 時尚雜誌主編：</span>
              館內達 3 家專櫃後，主編會定期戴墨鏡登場！若他考察的 3 間專櫃魅力皆達{' '}
              <span className="font-black text-rose-600 tabular-nums">25</span> 以上，將獲得鉅額獎金並永久提升全館星級 ★！
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
