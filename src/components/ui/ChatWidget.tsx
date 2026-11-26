import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { apiV2 } from '../../lib/api';
import { safeMarkdown } from '../../lib/markdown';
import OrangeMark from './OrangeMark';

/** 小橙同学 — 公开 AI 聊天浮窗（无登录、无持久记忆，上下文只在本组件 state 里） */

interface Msg {
  role: 'user' | 'assistant';
  content: string;
}

const GREETING: Msg = {
  role: 'assistant',
  content: '我是小橙 🍊 编程、课程、或者随便什么，都可以问我～',
};

const MAX_CONTEXT = 12; // 与后端 §3.13 上限一致

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([GREETING]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [msgs, busy, open]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const send = async () => {
    const text = input.trim();
    if (!text || busy) return;
    const next: Msg[] = [...msgs, { role: 'user', content: text }];
    setMsgs(next);
    setInput('');
    setBusy(true);
    setError('');
    try {
      const data = await apiV2<{ reply: string }>('/api/chat', {
        method: 'POST',
        body: JSON.stringify({ messages: next.slice(-MAX_CONTEXT) }),
      });
      setMsgs(m => [...m, { role: 'assistant', content: data.reply }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : '小橙睡着了，稍后再试');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {/* 浮球按钮（bottom-12 避开右下角备案号页脚） */}
      <button
        onClick={() => setOpen(v => !v)}
        title="小橙"
        aria-label="小橙"
        className="fixed bottom-12 right-6 z-40 w-12 h-12 rounded-full bg-gradient-to-br from-orange-400 to-orange-600 text-white shadow-lg shadow-orange-500/30 flex items-center justify-center hover:scale-110 active:scale-95 transition-transform cursor-pointer"
      >
        {open ? <X className="w-5 h-5" strokeWidth={2.4} /> : <OrangeMark className="w-7 h-7 drop-shadow-sm" />}
      </button>

      {/* 聊天面板 */}
      {open && (
        <div className="fixed bottom-28 right-6 z-40 w-[22rem] max-w-[calc(100vw-3rem)] h-[32rem] max-h-[calc(100vh-7rem)] rounded-2xl border border-ed-line bg-card shadow-2xl flex flex-col overflow-hidden animate-fadeIn">
          <div className="flex items-center gap-2.5 px-4 py-3 border-b border-ed-line">
            <span className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-400 to-orange-600 shadow-sm flex items-center justify-center">
              <OrangeMark className="w-6 h-6" />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-ed-ink leading-tight">小橙</div>
              <div className="text-[0.7rem] text-ed-muted flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
                赛博同学
              </div>
            </div>
            <button
              onClick={() => setOpen(false)}
              title="关闭"
              className="ml-auto p-1.5 rounded-md text-ed-muted hover:text-ed-ink hover:bg-black/[0.05] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div ref={listRef} className="flex-1 overflow-y-auto p-3 space-y-2.5 text-[0.7rem]">
            {msgs.map((m, i) => (
              m.role === 'user' ? (
                <div key={i} className="ml-auto w-fit bg-emerald-100 text-emerald-900 rounded-2xl rounded-br-sm px-3.5 py-2 max-w-[68%] whitespace-pre-wrap break-words">
                  {m.content}
                </div>
              ) : (
                <div key={i} className="bg-orange-50 text-ed-ink rounded-2xl rounded-bl-sm px-3.5 py-2 w-fit max-w-[68%] break-words">
                  <div className="chat-md" dangerouslySetInnerHTML={{ __html: safeMarkdown(m.content) }} />
                </div>
              )
            ))}
            {busy && (
              <div className="bg-orange-50 rounded-2xl rounded-bl-sm px-3.5 py-2.5 w-fit">
                <span className="flex gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-ed-muted animate-bounce [animation-delay:0ms]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-ed-muted animate-bounce [animation-delay:150ms]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-ed-muted animate-bounce [animation-delay:300ms]" />
                </span>
              </div>
            )}
            {error && (
              <div className="text-[0.78rem] text-red-500 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {error}
              </div>
            )}
          </div>

          <div className="border-t border-ed-line p-2.5 flex gap-2">
            <input
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) send(); }}
              placeholder="和小橙聊点什么…"
              maxLength={500}
              disabled={busy}
              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-black/[0.04] text-[0.7rem] text-ed-ink placeholder:text-ed-muted outline-none focus:ring-2 focus:ring-brand/40 transition-shadow disabled:opacity-60"
            />
            <button
              onClick={send}
              disabled={busy || !input.trim()}
              className="px-3.5 py-2 rounded-xl bg-brand text-white text-[0.7rem] font-medium hover:opacity-90 transition-opacity disabled:opacity-40 cursor-pointer disabled:cursor-default"
            >
              发送
            </button>
          </div>
        </div>
      )}
    </>
  );
}
