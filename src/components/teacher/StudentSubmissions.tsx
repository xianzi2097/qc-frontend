import { Code2, ExternalLink, Inbox, WifiOff } from 'lucide-react';
import { openSubmission, useSubmissionFeed } from '../../lib/submissions';

const fmtSize = (n: number): string =>
  n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;

/**
 * 学生提交列表（死库存）：机位号 + 最新提交时间，点「查看」新标签页只读打开。
 * 数据由 useSubmissionFeed 提供（5s 自动刷新；在场即已读，红点自动熄灭）。
 */
export default function StudentSubmissions() {
  const { items, offline } = useSubmissionFeed(true);

  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-500 leading-relaxed">
        学生在 Scratch <b className="text-slate-700">左上角机位码按钮</b> 点一下即提交（一码一行只留最新）；
        本页 5 秒自动刷新，点「查看」在新标签页打开只读代码，不影响你当前页面。
      </p>

      {offline && (
        <div className="flex items-center gap-2 text-rose-500 text-sm bg-rose-50 border border-rose-200 rounded-xl px-4 py-3">
          <WifiOff size={16} /> 后端离线，正在重试…
        </div>
      )}

      {items.length === 0 && !offline && (
        <div className="flex flex-col items-center justify-center gap-3 py-16 bg-white border-dashed border-slate-300 border rounded-2xl text-slate-400">
          <Inbox size={40} />
            <p className="text-sm">还没有学生提交——看到好代码，让 学生点一下按钮</p>
        </div>
      )}

      <div className="space-y-2">
        {items.map((row) => (
          <div
            key={row.code}
            className="flex items-center gap-4 bg-white border border-slate-200 rounded-xl px-4 py-3 hover:border-geek-green/40 transition-colors"
          >
            <span className="w-20 text-center py-1.5 rounded-lg bg-slate-900 text-geek-green font-mono font-bold text-lg tracking-wider shrink-0">
              {row.code}
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-slate-800">
                最新提交 <span className="font-mono font-normal text-slate-500">{row.updated_at}</span>
              </p>
              <p className="text-xs text-slate-400 font-mono">
                首次 {row.created_at} · {fmtSize(row.size)}
              </p>
            </div>
            <button
              onClick={() => openSubmission(row.code)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-geek-green text-black text-sm font-bold hover:shadow-[0_0_16px_rgba(16,185,129,0.4)] transition-all shrink-0"
            >
              <Code2 size={15} /> 查看 <ExternalLink size={13} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
