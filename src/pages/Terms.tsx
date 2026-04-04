import { Link } from 'react-router-dom';

export default function Terms() {
  return (
    <div className="min-h-screen bg-gray-50 px-4 py-8">
      <div className="max-w-lg mx-auto space-y-6">
        <h1 className="text-2xl font-bold text-gray-900">利用規約</h1>

        <div className="space-y-6 text-sm leading-relaxed text-gray-700">
          <section>
            <h2 className="mb-2 text-base font-bold text-gray-900">第1条（適用）</h2>
            <p>本規約は、店つなぎ（以下「本サービス」）の利用に関する条件を定めるものです。ユーザーは本サービスを利用することにより、本規約に同意したものとみなします。</p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-bold text-gray-900">第2条（アカウント）</h2>
            <p>ユーザーはメールアドレスとパスワードで登録を行います。アカウント情報の管理はユーザー自身の責任とします。</p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-bold text-gray-900">第3条（禁止事項）</h2>
            <ul className="list-disc space-y-1 pl-5">
              <li>他のユーザーへの誹謗中傷、嫌がらせ</li>
              <li>暴力的、性的、差別的な内容の投稿</li>
              <li>虚偽の情報の投稿</li>
              <li>他者の著作権を侵害する行為</li>
              <li>本サービスの運営を妨げる行為</li>
              <li>法令に違反する行為</li>
            </ul>
          </section>

          <section>
            <h2 className="mb-2 text-base font-bold text-gray-900">第4条（投稿コンテンツ）</h2>
            <p>ユーザーが投稿したコンテンツの著作権はユーザーに帰属します。ただし、本サービス内での表示・共有に必要な範囲で利用を許諾するものとします。</p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-bold text-gray-900">第5条（アカウント削除）</h2>
            <p>ユーザーはマイページからいつでもアカウントを削除できます。削除すると、すべてのユーザーデータが削除されます。</p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-bold text-gray-900">第6条（サービスの変更・終了）</h2>
            <p>運営者は、事前の通知なく本サービスの内容を変更、または提供を終了することがあります。</p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-bold text-gray-900">第7条（免責事項）</h2>
            <p>本サービスは現状有姿で提供されます。本サービスの利用により生じた損害について、運営者は一切の責任を負いません。</p>
          </section>

          <p className="text-xs text-gray-400">制定日：2026年3月29日</p>
        </div>

        <Link to="/" className="inline-block text-blue-500 underline text-sm">ホームに戻る</Link>
      </div>
    </div>
  );
}
