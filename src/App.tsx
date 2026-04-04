import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import Home from './pages/Home';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Posts from './pages/Posts';
import PostCreate from './pages/PostCreate';
import Tasks from './pages/Tasks';
import Profile from './pages/Profile';
import MemoDetail from './pages/MemoDetail';
import MemoEdit from './pages/MemoEdit';
import TaskCreate from './pages/TaskCreate';
import TaskDetail from './pages/TaskDetail';
import TaskEdit from './pages/TaskEdit';
import Members from './pages/Members';
import Archive from './pages/Archive';
import Calendar from './pages/Calendar';
import MonthlyReport from './pages/MonthlyReport';
import Search from './pages/Search';
import RecurringTasks from './pages/RecurringTasks';
import Shifts from './pages/Shifts';
import DailyCost from './pages/DailyCost';
import Export from './pages/Export';
import PlanSelect from './pages/PlanSelect';
import StoreSettings from './pages/StoreSettings';
import StoreSetup from './pages/StoreSetup';
import JoinByLink from './pages/JoinByLink';
import Manuals from './pages/Manuals';
import ManualCreate from './pages/ManualCreate';
import ManualEdit from './pages/ManualEdit';
import Terms from './pages/Terms';
import Privacy from './pages/Privacy';
import { LangProvider } from './contexts/LangContext';

function Loading() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50">
      <h1 className="text-2xl font-extrabold text-gray-900 mb-4">店つなぎ</h1>
      <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-3" />
      <p className="text-gray-500 text-sm">読み込み中...</p>
    </div>
  );
}

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const { user, profile, loading, storeDeleted } = useAuth();

  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" />;
  if (!profile?.storeId || storeDeleted) return <Navigate to="/store-setup" />;

  return <>{children}</>;
}

function StoreSetupRoute({ children }: { children: React.ReactNode }) {
  const { user, profile, loading, storeDeleted } = useAuth();

  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" />;
  if (profile?.storeId && !storeDeleted) return <Navigate to="/" />;

  return <>{children}</>;
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) return <Loading />;
  if (!user) return <>{children}</>;

  const pendingCode = sessionStorage.getItem('pendingInviteCode');
  if (pendingCode) {
    sessionStorage.removeItem('pendingInviteCode');
    return <Navigate to={`/join/${pendingCode}`} />;
  }

  return <Navigate to="/" />;
}

function App() {
  return (
    <AuthProvider>
      <LangProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<PrivateRoute><Home /></PrivateRoute>} />
          {/* 共有投稿 */}
          <Route path="/posts" element={<PrivateRoute><Posts /></PrivateRoute>} />
          <Route path="/posts/new" element={<PrivateRoute><PostCreate /></PrivateRoute>} />
          {/* 投稿詳細（/memos/:id は既存データ互換） */}
          <Route path="/memos/:id" element={<PrivateRoute><MemoDetail /></PrivateRoute>} />
          <Route path="/memos/:id/edit" element={<PrivateRoute><MemoEdit /></PrivateRoute>} />
          {/* 旧ルート互換 */}
          <Route path="/memos" element={<Navigate to="/posts" replace />} />
          <Route path="/memos/new" element={<Navigate to="/posts/new" replace />} />
          {/* タスク */}
          <Route path="/tasks" element={<PrivateRoute><Tasks /></PrivateRoute>} />
          <Route path="/tasks/new" element={<PrivateRoute><TaskCreate /></PrivateRoute>} />
          <Route path="/tasks/:id" element={<PrivateRoute><TaskDetail /></PrivateRoute>} />
          <Route path="/tasks/:id/edit" element={<PrivateRoute><TaskEdit /></PrivateRoute>} />
          {/* マニュアル */}
          <Route path="/manuals" element={<PrivateRoute><Manuals /></PrivateRoute>} />
          <Route path="/manuals/new" element={<PrivateRoute><ManualCreate /></PrivateRoute>} />
          <Route path="/manuals/:id/edit" element={<PrivateRoute><ManualEdit /></PrivateRoute>} />
          {/* その他 */}
          <Route path="/members" element={<PrivateRoute><Members /></PrivateRoute>} />
          <Route path="/archive" element={<PrivateRoute><Archive /></PrivateRoute>} />
          <Route path="/calendar" element={<PrivateRoute><Calendar /></PrivateRoute>} />
          <Route path="/report" element={<PrivateRoute><MonthlyReport /></PrivateRoute>} />
          <Route path="/search" element={<PrivateRoute><Search /></PrivateRoute>} />
          <Route path="/recurring" element={<PrivateRoute><RecurringTasks /></PrivateRoute>} />
          <Route path="/shifts" element={<PrivateRoute><Shifts /></PrivateRoute>} />
          <Route path="/daily-cost" element={<PrivateRoute><DailyCost /></PrivateRoute>} />
          <Route path="/export" element={<PrivateRoute><Export /></PrivateRoute>} />
          <Route path="/plan" element={<PrivateRoute><PlanSelect /></PrivateRoute>} />
          <Route path="/store-settings" element={<PrivateRoute><StoreSettings /></PrivateRoute>} />
          <Route path="/profile" element={<PrivateRoute><Profile /></PrivateRoute>} />
          <Route path="/store-setup" element={<StoreSetupRoute><StoreSetup /></StoreSetupRoute>} />
          <Route path="/join/:code" element={<JoinByLink />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
          <Route path="/signup" element={<PublicRoute><Signup /></PublicRoute>} />
        </Routes>
      </BrowserRouter>
      </LangProvider>
    </AuthProvider>
  );
}

export default App;
