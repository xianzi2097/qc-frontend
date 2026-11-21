import { useState } from 'react';
import { X } from 'lucide-react';

const AVATARS = [
  { bg: 'from-brand to-amber-500', icon: '🦊' },
  { bg: 'from-blue-500 to-cyan-400', icon: '🐱' },
  { bg: 'from-green-500 to-emerald-400', icon: '🐸' },
  { bg: 'from-purple-500 to-pink-400', icon: '🐙' },
  { bg: 'from-red-500 to-rose-400', icon: '🐼' },
  { bg: 'from-cyan-500 to-teal-400', icon: '🐳' },
  { bg: 'from-yellow-500 to-orange-400', icon: '🦁' },
  { bg: 'from-indigo-500 to-violet-400', icon: '🐲' },
  { bg: 'from-pink-500 to-fuchsia-400', icon: '🦄' },
  { bg: 'from-teal-500 to-green-400', icon: '🐢' },
  { bg: 'from-violet-500 to-purple-400', icon: '🐝' },
  { bg: 'from-rose-500 to-red-400', icon: '🦀' },
  { bg: 'from-amber-500 to-orange-400', icon: '🐶' },
  { bg: 'from-slate-400 to-gray-500', icon: '🐰' },
  { bg: 'from-orange-500 to-amber-600', icon: '🐹' },
  { bg: 'from-stone-500 to-stone-600', icon: '🦉' },
  { bg: 'from-fuchsia-500 to-pink-500', icon: '🦋' },
  { bg: 'from-sky-500 to-blue-600', icon: '🐬' },
  { bg: 'from-slate-500 to-slate-600', icon: '🐘' },
  { bg: 'from-yellow-400 to-amber-600', icon: '🦒' },
  { bg: 'from-zinc-400 to-gray-500', icon: '🐨' },
  { bg: 'from-rose-400 to-pink-500', icon: '🦩' },
  { bg: 'from-blue-600 to-indigo-500', icon: '🦸' },
  { bg: 'from-gray-600 to-slate-700', icon: '🤖' },
];

interface Props {
  currentAvatar?: string;
  onSelect: (avatarId: string) => void;
  onClose: () => void;
}

/** 预设头像选择 — 纸面卡片 + hairline 网格（杂志风，替代旧版新拟态） */
export default function AvatarPicker({ currentAvatar, onSelect, onClose }: Props) {
  const [selected, setSelected] = useState(currentAvatar || '0');

  return (
    <div
      className="fixed inset-0 flex items-center justify-center z-50 bg-black/25 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="avatar-modal bg-ed-paper border border-ed-line shadow-2xl w-[28rem] max-w-[90vw] p-8"
        onClick={e => e.stopPropagation()}
      >
        {/* 顶部：标题 + 关闭 */}
        <div className="flex items-start justify-between mb-1">
          <h2 className="ed-serif text-[1.6rem] font-bold text-ed-ink tracking-tight">更换头像</h2>
          <button
            onClick={onClose}
            title="关闭"
            className="p-1 -m-1 text-ed-muted hover:text-ed-ink transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>
        <p className="text-[0.68rem] text-ed-muted tracking-[0.25em] mb-6">
          AVATAR · 选一个代表你
        </p>

        <div className="grid grid-cols-5 gap-2.5 max-h-[17rem] overflow-y-auto pr-1">
          {AVATARS.map((a, i) => {
            const isSel = selected === String(i);
            return (
              <button
                key={i}
                onClick={() => setSelected(String(i))}
                title={a.icon}
                aria-pressed={isSel}
                className={`aspect-square rounded-lg flex items-center justify-center transition-all duration-150 cursor-pointer border ${
                  isSel
                    ? 'border-brand bg-brand/10 shadow-[0_0_0_1px_var(--color-brand)]'
                    : 'border-ed-line bg-white/60 hover:border-ed-ink/40'
                }`}
              >
                <span
                  className={`w-10 h-10 rounded-full bg-gradient-to-br ${a.bg} flex items-center justify-center text-xl select-none`}
                >
                  {a.icon}
                </span>
              </button>
            );
          })}
        </div>

        {/* 底部：保存 */}
        <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-ed-line">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs tracking-[0.2em] text-ed-muted hover:text-ed-ink transition-colors cursor-pointer"
          >
            取消
          </button>
          <button
            onClick={() => onSelect(selected)}
            className="px-6 py-2 text-xs tracking-[0.2em] bg-ed-ink text-white hover:bg-brand transition-colors cursor-pointer"
          >
            保存
          </button>
        </div>
      </div>
    </div>
  );
}

export { AVATARS };

export function getAvatarCfg() {
  try {
    const raw = localStorage.getItem('user');
    const user = raw ? JSON.parse(raw) : null;
    const idx = parseInt((user?.avatar_path || '').replace('avatar_', ''), 10);
    return AVATARS[isNaN(idx) ? 0 : idx % AVATARS.length];
  } catch { return AVATARS[0]; }
}
