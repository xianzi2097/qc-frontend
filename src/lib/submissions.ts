/**
 * lib/submissions.ts — 学生机位提交（死库存）的数据源
 *
 * 红点套路对齐站内信邮箱：5s 轮询列表 + 本机 localStorage 记 lastSeen。
 * 后端不存已读态——每台老师机器各记各的；同格式时间串字典序即时间序。
 */
import { useEffect, useState } from 'react';
import { apiV2 } from './api';

export interface SubmissionRow {
  code: string;
  size: number;
  created_at: string;
  updated_at: string;
}

const LAST_SEEN_KEY = 'scratch_last_seen';
const TICK_MS = 5000;

/** 与后端 now_str 同格式的本地时间（"YYYY-MM-DD HH:MM:SS"） */
export function fmtNow(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

export function loadSubmissions(): Promise<SubmissionRow[]> {
  return apiV2<{ items: SubmissionRow[] }>('/api/scratch-codes').then((d) => d.items);
}

/** 新标签页打开完整 GUI（index.html + ?code=，载入学生 sb3；不动老师当前页面） */
export function openSubmission(code: string): void {
  window.open(`/Scratch/index.html?code=${encodeURIComponent(code)}`, '_blank');
}

/** 红点计数：比本机 lastSeen 更新的提交数（空串 = 从没见过，全算新） */
export function countUnseen(items: SubmissionRow[], lastSeen: string): number {
  return items.filter((i) => i.updated_at > lastSeen).length;
}

/**
 * 5s 轮询提交列表。
 * markSeen=true（列表页在场）：每轮把本机 lastSeen 推到当前——看着的都算已读；
 * markSeen=false（侧栏红点）：每轮重读 localStorage，列表页标记的已读能及时熄灭红点。
 */
export function useSubmissionFeed(markSeen = false): {
  items: SubmissionRow[];
  newCount: number;
  offline: boolean;
} {
  const [items, setItems] = useState<SubmissionRow[]>([]);
  const [lastSeen, setLastSeen] = useState(() => localStorage.getItem(LAST_SEEN_KEY) || '');
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const list = await loadSubmissions();
        if (!alive) return;
        setItems(list);
        setOffline(false);
        if (markSeen) {
          const now = fmtNow();
          localStorage.setItem(LAST_SEEN_KEY, now);
          setLastSeen(now);
        } else {
          setLastSeen(localStorage.getItem(LAST_SEEN_KEY) || '');
        }
      } catch {
        if (alive) setOffline(true);
      }
    };
    tick();
    const timer = setInterval(tick, TICK_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [markSeen]);

  return { items, newCount: countUnseen(items, lastSeen), offline };
}
