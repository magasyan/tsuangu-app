/** Pro機能であることを示す小さなバッジ */
export default function ProBadge({ className = '' }: { className?: string }) {
  return (
    <span className={`text-[9px] font-bold text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded ${className}`}>
      Pro
    </span>
  );
}
