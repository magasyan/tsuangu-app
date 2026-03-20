import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import Home from './pages/Home';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Memos from './pages/Memos';
import Tasks from './pages/Tasks';
import Profile from './pages/Profile';
import MemoCreate from './pages/MemoCreate';
import TaskCreate from './pages/TaskCreate';
import MemoDetail from './pages/MemoDetail';
import StoreSetup from './pages/StoreSetup';

function Loading() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <p className="text-gray-500">読み込み中...</p>
    </div>
  );
}

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const { user, profile, loading } = useAuth();

  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" />;
  // 店舗未所属 → 店舗セットアップへ
  if (!profile?.storeId) return <Navigate to="/store-setup" />;

  return <>{children}</>;
}

function StoreSetupRoute({ children }: { children: React.ReactNode }) {
  const { user, profile, loading } = useAuth();

  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" />;
  // すでに店舗に所属していたらホームへ
  if (profile?.storeId) return <Navigate to="/" />;

  return <>{children}</>;
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) return <Loading />;
  return user ? <Navigate to="/" /> : <>{children}</>;
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<PrivateRoute><Home /></PrivateRoute>} />
          <Route path="/memos" element={<PrivateRoute><Memos /></PrivateRoute>} />
          <Route path="/memos/new" element={<PrivateRoute><MemoCreate /></PrivateRoute>} />
          <Route path="/memos/:id" element={<PrivateRoute><MemoDetail /></PrivateRoute>} />
          <Route path="/tasks" element={<PrivateRoute><Tasks /></PrivateRoute>} />
          <Route path="/tasks/new" element={<PrivateRoute><TaskCreate /></PrivateRoute>} />
          <Route path="/profile" element={<PrivateRoute><Profile /></PrivateRoute>} />
          <Route path="/store-setup" element={<StoreSetupRoute><StoreSetup /></StoreSetupRoute>} />
          <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
          <Route path="/signup" element={<PublicRoute><Signup /></PublicRoute>} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
