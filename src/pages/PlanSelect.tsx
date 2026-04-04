import { Link } from 'react-router-dom';
import { usePlan } from '../hooks/usePlan';

export default function PlanSelect() {
  const { plan, isTrial, trialDaysLeft, isRestricted, store } = usePlan();

  const plans: { id: string; name: string; price: string; desc: string; color: string; btnColor: string; features: { icon: string; text: string }[] }[] = [
    {
      id: 'basic', name: 'Basic', price: '¥980', desc: '現場を回すための基本機能',
      color: 'border-gray-200 bg-white', btnColor: 'bg-blue-500 hover:bg-blue-600',
      features: [
        { icon: '✓', text: '共有投稿・写真投稿' },
        { icon: '✓', text: 'タスク管理・完了フロー' },
        { icon: '✓', text: '確認・アーカイブ' },
        { icon: '✓', text: '公開範囲・役職設定（各3つ）' },
        { icon: '✓', text: 'メンバー最大20人' },
      ],
    },
    {
      id: 'pro', name: 'Pro', price: '¥1,980', desc: '履歴・管理強化で効率的に',
      color: 'border-purple-300 bg-white', btnColor: 'bg-purple-500 hover:bg-purple-600',
      features: [
        { icon: '✓', text: 'Basicのすべて' },
        { icon: '★', text: 'メンバー最大100人' },
        { icon: '★', text: '完了タスクカレンダー' },
        { icon: '★', text: '月次レポート・コピー' },
        { icon: '★', text: '定期タスク（自動生成）' },
        { icon: '★', text: '検索機能' },
        { icon: '★', text: '多言語対応（6言語）' },
        { icon: '★', text: 'ラベル拡張（各8つ）' },
      ],
    },
    {
      id: 'premium', name: 'Premium', price: '¥3,480', desc: '数値管理・経営補助',
      color: 'border-amber-300 bg-white', btnColor: 'bg-amber-500 hover:bg-amber-600',
      features: [
        { icon: '✓', text: 'Proのすべて' },
        { icon: '★', text: 'メンバー最大200人' },
        { icon: '★', text: 'シフト管理・閲覧' },
        { icon: '★', text: '人件費・目標売上' },
        { icon: '★', text: '経費率設定' },
        { icon: '★', text: 'メンバー時給管理' },
      ],
    },
    {
      id: 'enterprise', name: 'Enterprise', price: '¥4,980', desc: '法人・複数店舗向け',
      color: 'border-gray-800 bg-white', btnColor: 'bg-gray-800 hover:bg-gray-900',
      features: [
        { icon: '✓', text: 'Premiumのすべて' },
        { icon: '★', text: 'メンバー最大500人' },
        { icon: '★', text: '帳票出力（CSV）' },
        { icon: '★', text: '税理士提出向けデータ' },
        { icon: '★', text: '社内マニュアル（予定）' },
        { icon: '★', text: '売上管理（予定）' },
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white px-4 pt-12 pb-3">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <Link to="/" className="text-blue-500 text-sm">← ホーム</Link>
          <h1 className="text-base font-bold text-gray-900">プラン</h1>
          <div className="w-16" />
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 py-6 space-y-5">
        {/* 状況 */}
        {isRestricted && (
          <section className="bg-white rounded-2xl shadow-sm p-6 text-center space-y-2">
            <p className="text-lg font-extrabold text-gray-900">トライアルが終了しました</p>
            <p className="text-sm text-gray-500 leading-relaxed">プランを選択して、引き続き店つなぎを利用しましょう</p>
          </section>
        )}
        {isTrial && (
          <section className="bg-white rounded-2xl shadow-sm p-6 text-center space-y-2">
            <p className="text-xs text-blue-600 font-semibold">トライアル中</p>
            <p className="text-3xl font-extrabold text-gray-900">残り {trialDaysLeft}日</p>
            <p className="text-xs text-gray-400">終了日: {store?.trialEndAt}</p>
            <p className="text-sm text-gray-500">すべての機能をお試しいただけます</p>
          </section>
        )}
        {!isTrial && !isRestricted && (
          <section className="bg-white rounded-2xl shadow-sm p-6 text-center space-y-1">
            <p className="text-xs text-green-600 font-semibold">利用中</p>
            <p className="text-xl font-extrabold text-gray-900">
              {plans.find((p) => p.id === plan)?.name ?? 'Basic'} プラン
            </p>
          </section>
        )}

        {/* プランカード */}
        {plans.map((p) => {
          const isCurrentPlan = plan === p.id && !isTrial && !isRestricted;
          return (
            <section key={p.id} className={`rounded-2xl shadow-sm p-5 border ${isCurrentPlan ? 'ring-2 ring-blue-400 bg-blue-50' : p.color}`}>
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-extrabold text-gray-900">{p.name}</h2>
                  {p.id === 'pro' && <span className="text-[10px] font-bold text-purple-700 bg-purple-100 px-2 py-0.5 rounded-full">人気</span>}
                  {p.id === 'premium' && <span className="text-[10px] font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">おすすめ</span>}
                </div>
                <p className="text-xl font-extrabold text-gray-900">{p.price}<span className="text-xs text-gray-400 font-normal">/月</span></p>
              </div>
              <p className="text-xs text-gray-400 mb-4">{p.desc}</p>

              <ul className="text-sm text-gray-700 space-y-2">
                {p.features.map((f, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span className={`mt-0.5 ${f.icon === '★' ? 'text-purple-500' : 'text-green-500'}`}>{f.icon}</span>
                    <span>{f.text}</span>
                  </li>
                ))}
              </ul>

              <button className={`w-full mt-5 py-3 text-white text-sm font-bold rounded-xl transition-colors ${p.btnColor}`}>
                {isRestricted ? `${p.name} で続ける` : isCurrentPlan ? '現在のプラン' : `${p.name} を選択`}
              </button>
            </section>
          );
        })}

        {/* 補足 */}
        <div className="space-y-2 pt-2 pb-8">
          {(isTrial || isRestricted) && (
            <p className="text-xs text-gray-400 text-center leading-relaxed">
              {isTrial
                ? 'トライアル中はEnterprise含むすべての機能を利用できます。'
                : 'Basicでも現場運用に必要な機能はすべて使えます。'}
            </p>
          )}
          <p className="text-xs text-gray-300 text-center">決済機能は近日公開予定です</p>
        </div>
      </main>
    </div>
  );
}
