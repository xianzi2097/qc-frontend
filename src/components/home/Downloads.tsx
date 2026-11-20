import { useEffect, useState } from 'react';
import { Code2, Cog, Download, Folder, Puzzle } from 'lucide-react';

import ResourceFileTree from './ResourceFileTree';
import { fetchResources, zipHref } from '../../lib/api';
import { FORMAT_LABEL } from '../../types/course';
import type { Course } from '../../types/course';



const TYPE_ICON = { scratch: Puzzle, python: Code2, cpp: Cog } as const;
const TYPE_COLOR: Record<string, string> = { scratch: 'var(--color-brand)', python: '#22c55e', cpp: '#94a3b8' };

/** 软件下载 — 内容区视图：竖版卡片网格（点卡片进文件树，悬停右上角直下 zip） */
export default function Downloads() {

  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Course | null>(null);

  // 进入目录页一次全量拉取（V2 /assets?bucket=download）
  useEffect(() => {
    let stale = false;
    setLoading(true);
    fetchResources('download')
      .then(list => { if (!stale) setCourses(list); })
      .catch(() => { if (!stale) setCourses([]); })
      .finally(() => { if (!stale) setLoading(false); });
    return () => { stale = true; };
  }, []);



  // 选中软件 → 整个内容区切换为内容视图（文件树）
  if (selected) {
    return <ResourceFileTree resource={selected} onBack={() => setSelected(null)} />;
  }

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* ── 头部：只保留标题 ── */}
      <header className="flex-shrink-0 flex items-center gap-4 px-6 h-14 border-b border-ed-line"
        style={{ background: 'var(--bookshelf-header-bg)' }}>
        <span className="text-ed-title font-semibold text-ed-ink flex-shrink-0">软件下载</span>
      </header>

      {/* ── 软件列表：竖版卡片网格 ── */}
      <div className="flex-1 overflow-y-auto min-h-0 px-8 py-6" style={{ scrollbarWidth: 'thin' }}>
        {loading ? (
          <CenterNote text="加载中…" />
        ) : courses.length === 0 ? (
          <CenterNote text="暂无软件" />
        ) : (
          <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 xl:grid-cols-10 gap-3">
            {courses.map((c) => {
              const Icon = TYPE_ICON[c.type as keyof typeof TYPE_ICON] ?? Folder;
              const color = TYPE_COLOR[c.type] ?? '#8a8f98';
              const label = c.format && FORMAT_LABEL[c.format] ? FORMAT_LABEL[c.format] : '';
              return (
                <div key={c.id} className="group relative">
                  <button
                    onClick={() => setSelected(c)}
                    className="w-full aspect-[3/4] flex flex-col items-center justify-center gap-2 p-2.5 rounded-xl border border-ed-line bg-card hover:border-brand hover:-translate-y-0.5 hover:shadow-md transition-all cursor-pointer text-center"
                  >
                    <span
                      className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                      style={{ backgroundColor: `${color}1a` }}
                    >
                      <Icon className="w-4 h-4" strokeWidth={1.5} style={{ color }} />
                    </span>
                    <div className="min-w-0 w-full">
                      <h3 className="text-xs font-semibold text-ed-ink truncate group-hover:text-brand transition-colors">
                        {c.name}
                      </h3>
                      {label && <p className="text-[0.6875rem] text-ed-muted mt-0.5">{label}</p>}
                    </div>
                  </button>
                  {/* 悬停卡片右上角：直接下载 zip（不用点进去） */}
                  <a
                    href={zipHref(c.id)}
                    title={`下载「${c.name}」`}
                    className="absolute top-2.5 right-2.5 p-2 rounded-lg border border-ed-line bg-white text-ed-muted opacity-0 group-hover:opacity-100 hover:text-brand hover:border-brand transition-all no-underline"
                  >
                    <Download className="w-4 h-4" />
                  </a>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/** 居中占位文案 */
function CenterNote({ text }: { text: string }) {
  return (
    <div className="h-full min-h-40 flex items-center justify-center text-sm text-ed-muted">
      {text}
    </div>
  );
}
