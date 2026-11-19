import { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, Code2, RefreshCw } from 'lucide-react';
import { apiV2, fileHref, type AssetRow } from '../../lib/api';

/**
 * HTML 演示画廊（D35）—— 一个可视化 = 一张卡，点开原地加载 iframe
 * 数据：GET /api/assets?bucket=viz（公开读面）；文件 = 资产根目录 index.html
 * 管理（上传/更换/删除）在 资源管理 → 可视化 TAB，本组件只管看
 * iframe 写死 sandbox="allow-scripts"（无 allow-same-origin：演示页脚本可跑、摸不到登录态）
 */
export default function VizGallery() {
  const [items, setItems] = useState<AssetRow[] | null>(null);   // null = 加载中
  const [openId, setOpenId] = useState<string | null>(null);
  const [frameKey, setFrameKey] = useState(0);                   // 重开同卡时强制重载

  const load = useCallback(() => {
    apiV2<{ items: AssetRow[] }>('/api/assets?bucket=viz')
      .then(d => setItems(d.items))
      .catch(() => setItems([]));
  }, []);

  useEffect(load, [load]);

  const open = (id: string) => { setOpenId(id); setFrameKey(k => k + 1); };
  const current = items?.find(a => a.id === openId) ?? null;

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* 头部 */}
      <header className="flex-shrink-0 flex items-center gap-4 px-6 h-14 border-b border-ed-line"
        style={{ background: 'var(--bookshelf-header-bg)' }}>
        {current ? (
          <button onClick={() => setOpenId(null)}
            className="flex items-center gap-1.5 text-sm text-ed-muted hover:text-ed-body transition-colors cursor-pointer">
            <ArrowLeft className="w-4 h-4" /> 返回列表
          </button>
        ) : (
          <span className="text-ed-title font-semibold text-ed-ink flex-shrink-0">HTML 演示</span>
        )}
        {current && (
          <span className="text-sm font-medium text-ed-ink truncate">{current.name}</span>
        )}
        <div className="flex items-center gap-3 ml-auto">
          {current && (
            <a href={fileHref(current.id, 'index.html')} target="_blank" rel="noreferrer"
              className="text-xs text-brand hover:underline">新窗口打开</a>
          )}
          <button onClick={load} title="刷新"
            className="text-ed-muted hover:text-ed-body p-1.5 rounded hover:bg-black/[0.04] transition-colors cursor-pointer">
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* 主体 */}
      {current ? (
        <iframe key={frameKey} src={fileHref(current.id, 'index.html')}
          sandbox="allow-scripts" title={`${current.name} 演示`}
          className="flex-1 w-full border-0 bg-white" />
      ) : (
        <div className="flex-1 overflow-y-auto px-6 py-6">
          {items === null ? (
            <div className="text-sm text-ed-muted text-center py-10">加载中…</div>
          ) : items.length === 0 ? (
            <div className="text-sm text-ed-muted text-center py-10">
              还没有演示——老师可在「资源管理 → 可视化」上传 HTML
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-4">
              {items.map(a => (
                <button key={a.id} onClick={() => open(a.id)}
                  className="group bg-white border border-ed-line rounded-2xl p-4 text-left cursor-pointer hover:border-brand transition-colors">
                  <div className="flex items-center gap-2">
                    <Code2 className="w-5 h-5 text-brand shrink-0" />
                    <span className="text-sm font-bold text-ed-ink truncate">{a.name}</span>
                  </div>
                  {a.description && (
                    <p className="text-xs text-ed-muted mt-1.5 line-clamp-2">{a.description}</p>
                  )}
                  <span className="block text-xs text-brand mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    点击查看 →
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
