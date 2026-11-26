import hljs from 'highlight.js';
import DOMPurify from 'dompurify';
import { marked } from 'marked';
import { markedHighlight } from 'marked-highlight';
import 'highlight.js/styles/github.css';   // 浅色主题：浅底深字（GitHub 同款）

// 全局只配置一次
marked.use(markedHighlight({
  langPrefix: 'hljs language-',
  highlight(code: string, lang: string) {
    if (lang && hljs.getLanguage(lang)) {
      return hljs.highlight(code, { language: lang }).value;
    }
    return hljs.highlightAuto(code).value;
  },
}));
marked.use({ breaks: true, gfm: true });

export function simpleMarkdown(md: string): string {
  return marked.parse(md) as string;
}

// 链接一律新标签页打开（sanitize 后统一挂，防 target 被剥离）
DOMPurify.addHook('afterSanitizeAttributes', node => {
  if (node.tagName === 'A') {
    node.setAttribute('target', '_blank');
    node.setAttribute('rel', 'noopener noreferrer');
  }
});

/**
 * 清洗版渲染 —— 不可信内容（LLM 输出、访客输入）专用。
 * 与 simpleMarkdown 同栈（marked + highlight.js），外加 DOMPurify：
 *  · 剥掉 script/on* 等一切注入向量（prompt injection 不能往访客浏览器里塞代码）
 *  · 禁 img/svg/style —— 聊天里用不上，还防追踪像素
 *  · 链接强制 target=_blank rel=noopener
 */
export function safeMarkdown(md: string): string {
  return DOMPurify.sanitize(simpleMarkdown(md), {
    FORBID_TAGS: ['img', 'svg', 'style', 'form', 'input', 'button'],
    FORBID_ATTR: ['style'],
  });
}
