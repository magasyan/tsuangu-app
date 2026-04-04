import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import type { User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import type { UserProfile } from '../types';

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  storeDeleted: boolean;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  loading: true,
  storeDeleted: false,
});

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [storeDeleted, setStoreDeleted] = useState(false);

  useEffect(() => {
    // Firestoreが応答しなくても10秒で強制的にloading解除
    const timeout = setTimeout(() => setLoading(false), 10000);
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        clearTimeout(timeout);
        setProfile(null);
        setLoading(false);
        setStoreDeleted(false);
      }
    });
    return () => {
      clearTimeout(timeout);
      unsubscribe();
    };
  }, []);

  // ユーザープロフィールをリアルタイム監視
  useEffect(() => {
    if (!user) return;
    const unsubscribe = onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        if (snap.exists()) {
          setProfile({ uid: snap.id, ...snap.data() } as UserProfile);
        } else {
          setProfile(null);
        }
        setLoading(false);
      },
      (error) => {
        console.error('Failed to load user profile:', error);
        setProfile(null);
        setLoading(false);
      },
    );
    return unsubscribe;
  }, [user]);

  // 所属店舗が削除済みかチェック
  useEffect(() => {
    if (!profile?.storeId) {
      setStoreDeleted(false);
      return;
    }
    const unsubscribe = onSnapshot(doc(db, 'stores', profile.storeId), (snap) => {
      if (!snap.exists() || snap.data()?.isDeleted) {
        setStoreDeleted(true);
      } else {
        setStoreDeleted(false);
      }
    });
    return unsubscribe;
  }, [profile?.storeId]);

  return (
    <AuthContext.Provider value={{ user, profile, loading, storeDeleted }}>
      {children}
    </AuthContext.Provider>
  );
}
