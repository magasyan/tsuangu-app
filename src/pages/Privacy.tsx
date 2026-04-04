import { Link } from 'react-router-dom';

export default function Privacy() {
  return (
    <div className="min-h-screen bg-gray-50 px-4 py-8">
      <div className="max-w-lg mx-auto space-y-6">
        <h1 className="text-2xl font-bold text-gray-900">プライバシーポリシー</h1>

        <div className="space-y-6 text-sm leading-relaxed text-gray-700">
          <section>
            <h2 className="mb-2 text-base font-bold text-gray-900">1. 収集する情報</h2>
            <ul className="list-disc space-y-1 pl-5">
              <li>メールアドレス（アカウント登録・認証のため）</li>
              <li>表示名（チーム内での識別のため）</li>
              <li>投稿した共有・タスクデータ</li>
              <li>店舗の所属情報</li>
            </ul>
          </section>

          <section>
            <h2 className="mb-2 text-base font-bold text-gray-900">2. 情報の利用目的</h2>
            <ul className="list-disc space-y-1 pl-5">
              <li>アカウント認証</li>
              <li>サービスの提供・改善</li>
              <li>チーム内のコミュニケーション機能の提供</li>
            </ul>
          </section>

          <section>
            <h2 className="mb-2 text-base font-bold text-gray-900">3. 第三者への提供</h2>
            <p>法令に基づく場合を除き、ユーザーの個人情報を第三者に提供することはありません。</p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-bold text-gray-900">4. データの保管</h2>
            <p>データはFirebase（Google Cloud）に安全に保管されます。通信はSSL/TLSにより暗号化されています。</p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-bold text-gray-900">5. データの削除</h2>
            <p>ユーザーはマイページからアカウントを削除できます。削除すると、メールアドレス・表示名などの個人情報が削除されます。</p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-bold text-gray-900">6. Cookieの使用</h2>
            <p>本サービスはログイン状態の維持のためにCookieを使用します。</p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-bold text-gray-900">7. お問い合わせ</h2>
            <p>プライバシーに関するお問い合わせは、アプリ内からご連絡ください。</p>
          </section>

          <p className="text-xs text-gray-400">制定日：2026年3月29日</p>
        </div>

        <Link to="/" className="inline-block text-blue-500 underline text-sm">ホームに戻る</Link>
      </div>
    </div>
  );
}
