/** 小橙同学的橙子 — 手绘 SVG（替代 emoji，任意尺寸清晰、可跟主题着色） */
export default function OrangeMark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="om-body" cx="35%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#FFB347" />
          <stop offset="55%" stopColor="#FB923C" />
          <stop offset="100%" stopColor="#EA580C" />
        </radialGradient>
        <radialGradient id="om-shine" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.75" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* 果身 */}
      <circle cx="16" cy="19" r="11" fill="url(#om-body)" />
      {/* 左上高光 */}
      <ellipse cx="11.5" cy="14.5" rx="4.2" ry="3" fill="url(#om-shine)" transform="rotate(-28 11.5 14.5)" />
      {/* 果蒂 */}
      <path d="M16 8.6 q0.2 -2.6 1.8 -4" stroke="#92603A" strokeWidth="1.7" strokeLinecap="round" fill="none" />
      {/* 叶子 */}
      <path d="M17.4 5.6 q3.6 -4.2 8.2 -2.6 q-0.6 4.6 -6.4 4.4 q-1.4 -0.1 -1.8 -1.8 z" fill="#22C55E" />
      <path d="M18.6 6.4 q2.6 -1.6 5.4 -1.6" stroke="#15803D" strokeWidth="0.9" strokeLinecap="round" fill="none" opacity="0.7" />
    </svg>
  );
}
