export type Lang = 'ja' | 'en' | 'vi' | 'my' | 'th' | 'bn';

export const LANGUAGES: { code: Lang; label: string; native: string }[] = [
  { code: 'ja', label: '日本語', native: '日本語' },
  { code: 'en', label: '英語', native: 'English' },
  { code: 'vi', label: 'ベトナム語', native: 'Tiếng Việt' },
  { code: 'my', label: 'ミャンマー語', native: 'မြန်မာ' },
  { code: 'th', label: 'タイ語', native: 'ภาษาไทย' },
  { code: 'bn', label: 'ベンガル語', native: 'বাংলা' },
];

type Dict = Record<string, Record<Lang, string>>;

const dict: Dict = {
  // --- ナビゲーション ---
  'nav.home': { ja: 'ホーム', en: 'Home', vi: 'Trang chủ', my: 'ပင်မ', th: 'หน้าแรก', bn: 'হোম' },
  'nav.posts': { ja: '共有', en: 'Share', vi: 'Chia sẻ', my: 'မျှဝေ', th: 'แชร์', bn: 'শেয়ার' },
  'nav.tasks': { ja: 'タスク', en: 'Tasks', vi: 'Nhiệm vụ', my: 'တာဝန်', th: 'งาน', bn: 'কাজ' },
  'nav.mypage': { ja: 'マイページ', en: 'My Page', vi: 'Trang cá nhân', my: 'ကိုယ်ပိုင်စာမျက်နှာ', th: 'หน้าของฉัน', bn: 'আমার পেজ' },

  // --- 優先度 ---
  'priority.urgent': { ja: '至急', en: 'Urgent', vi: 'Khẩn cấp', my: 'အရေးပေါ်', th: 'ด่วน', bn: 'জরুরি' },
  'priority.today': { ja: '今日中', en: 'Today', vi: 'Trong hôm nay', my: 'ဒီနေ့အတွင်း', th: 'วันนี้', bn: 'আজ' },
  'priority.later': { ja: '明日対応', en: 'Tomorrow', vi: 'Ngày mai', my: 'မနက်ဖြန်', th: 'พรุ่งนี้', bn: 'আগামীকাল' },
  'priority.ok': { ja: '後でOK', en: 'Later OK', vi: 'Sau cũng được', my: 'နောက်မှလုပ်', th: 'ทำทีหลังได้', bn: 'পরে ঠিক আছে' },

  // --- タスク状態 ---
  'status.unstarted': { ja: '未着手', en: 'Not Started', vi: 'Chưa bắt đầu', my: 'မစတင်ရသေး', th: 'ยังไม่เริ่ม', bn: 'শুরু হয়নি' },
  'status.inProgress': { ja: '対応中', en: 'In Progress', vi: 'Đang xử lý', my: 'ဆောင်ရွက်နေ', th: 'กำลังดำเนินการ', bn: 'চলমান' },
  'status.reported': { ja: '完了報告', en: 'Reported Done', vi: 'Đã báo cáo', my: 'အပြီးသတ်ပြီ', th: 'รายงานเสร็จ', bn: 'সম্পন্ন রিপোর্ট' },
  'status.confirmed': { ja: '責任者確認済み', en: 'Confirmed', vi: 'Đã xác nhận', my: 'အတည်ပြုပြီ', th: 'ยืนยันแล้ว', bn: 'নিশ্চিত' },

  // --- 共有投稿状態 ---
  'post.unread': { ja: '未確認', en: 'Unread', vi: 'Chưa xác nhận', my: 'မဖတ်ရသေး', th: 'ยังไม่อ่าน', bn: 'অপঠিত' },
  'post.read': { ja: '確認済み', en: 'Read', vi: 'Đã xác nhận', my: 'ဖတ်ပြီ', th: 'อ่านแล้ว', bn: 'পঠিত' },
  'post.taskified': { ja: 'タスク化済み', en: 'Task Created', vi: 'Đã tạo nhiệm vụ', my: 'တာဝန်ဖန်တီးပြီ', th: 'สร้างงานแล้ว', bn: 'কাজ তৈরি হয়েছে' },
  'post.hold': { ja: '保留', en: 'On Hold', vi: 'Tạm giữ', my: 'ဆိုင်းငံ့', th: 'พักไว้', bn: 'স্থগিত' },

  // --- ボタン ---
  'btn.confirm': { ja: '確認した', en: 'Confirmed', vi: 'Đã xác nhận', my: 'အတည်ပြု', th: 'ยืนยัน', bn: 'নিশ্চিত' },
  'btn.complete': { ja: '完了報告する', en: 'Report Done', vi: 'Báo cáo hoàn thành', my: 'ပြီးကြောင်းအစီရင်ခံ', th: 'รายงานเสร็จ', bn: 'সম্পন্ন রিপোর্ট' },
  'btn.start': { ja: '対応中にする', en: 'Start', vi: 'Bắt đầu', my: 'စတင်', th: 'เริ่มทำ', bn: 'শুরু করুন' },
  'btn.submit': { ja: '気づきを送る', en: 'Share', vi: 'Chia sẻ', my: 'မျှဝေ', th: 'แชร์', bn: 'শেয়ার করুন' },
  'btn.cancel': { ja: 'キャンセル', en: 'Cancel', vi: 'Hủy', my: 'ပယ်ဖျက်', th: 'ยกเลิก', bn: 'বাতিল' },
  'btn.save': { ja: '保存', en: 'Save', vi: 'Lưu', my: 'သိမ်းဆည်း', th: 'บันทึก', bn: 'সংরক্ষণ' },
  'btn.login': { ja: 'ログイン', en: 'Login', vi: 'Đăng nhập', my: 'ဝင်ရောက်', th: 'เข้าสู่ระบบ', bn: 'লগইন' },
  'btn.signup': { ja: '新規登録', en: 'Sign Up', vi: 'Đăng ký', my: 'စာရင်းသွင်း', th: 'สมัคร', bn: 'নিবন্ধন' },
  'btn.logout': { ja: 'ログアウト', en: 'Logout', vi: 'Đăng xuất', my: 'ထွက်', th: 'ออกจากระบบ', bn: 'লগআউট' },

  // --- ホーム ---
  'home.important': { ja: '重要な共有', en: 'Important', vi: 'Quan trọng', my: 'အရေးကြီး', th: 'สำคัญ', bn: 'গুরুত্বপূর্ণ' },
  'home.todayTasks': { ja: '対応中のタスク', en: 'Active Tasks', vi: 'Nhiệm vụ đang xử lý', my: 'လုပ်ဆောင်နေသောတာဝန်', th: 'งานที่กำลังดำเนินการ', bn: 'চলমান কাজ' },
  'home.unread': { ja: '対応中の共有', en: 'Active Posts', vi: 'Đang xử lý', my: 'လုပ်ဆောင်နေ', th: 'กำลังดำเนินการ', bn: 'চলমান পোস্ট' },
  'home.noImportant': { ja: '重要な共有はありません', en: 'No important posts', vi: 'Không có bài quan trọng', my: 'အရေးကြီးသည်မရှိ', th: 'ไม่มีโพสต์สำคัญ', bn: 'কোনো গুরুত্বপূর্ণ পোস্ট নেই' },
  'home.noTasks': { ja: '対応中のタスクはありません', en: 'No active tasks', vi: 'Không có nhiệm vụ đang xử lý', my: 'လုပ်ဆောင်နေသောတာဝန်မရှိ', th: 'ไม่มีงานที่กำลังดำเนินการ', bn: 'কোনো চলমান কাজ নেই' },
  'home.allRead': { ja: '対応中の共有はありません', en: 'No active posts', vi: 'Không có bài đang xử lý', my: 'လုပ်ဆောင်နေသည်မရှိ', th: 'ไม่มีโพสต์ที่กำลังดำเนินการ', bn: 'কোনো চলমান পোস্ট নেই' },
  'home.members': { ja: 'メンバー', en: 'Members', vi: 'Thành viên', my: 'အဖွဲ့ဝင်', th: 'สมาชิก', bn: 'সদস্য' },

  // --- 投稿画面 ---
  'post.titlePlaceholder': { ja: 'ひとことタイトル（なくてもOK）', en: 'Title (optional)', vi: 'Tiêu đề (tùy chọn)', my: 'ခေါင်းစဉ် (ရွေးချယ်)', th: 'หัวข้อ (ไม่จำเป็น)', bn: 'শিরোনাম (ঐচ্ছিক)' },
  'post.bodyPlaceholder': { ja: '気づいたことを入力', en: 'What did you notice?', vi: 'Bạn nhận thấy gì?', my: 'ဘာသတိပြုမိလဲ?', th: 'คุณสังเกตเห็นอะไร?', bn: 'আপনি কি লক্ষ্য করেছেন?' },
  'post.photoHint': { ja: '写真だけでも、一言だけでもOKです', en: 'Photo only or just a note is OK', vi: 'Chỉ ảnh hoặc ghi chú ngắn cũng được', my: 'ဓာတ်ပုံသာ သို့ မှတ်စု', th: 'แค่รูปหรือข้อความสั้นก็ได้', bn: 'শুধু ছবি বা ছোট নোটও চলবে' },
  'post.addPhoto': { ja: '写真で共有する', en: 'Share a photo', vi: 'Chia sẻ ảnh', my: 'ဓာတ်ပုံမျှဝေ', th: 'แชร์รูป', bn: 'ছবি শেয়ার করুন' },
};

export function t(key: string, lang: Lang): string {
  return dict[key]?.[lang] ?? dict[key]?.ja ?? key;
}
