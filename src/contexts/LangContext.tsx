import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { Lang } from '../lib/i18n';
import { t as translate } from '../lib/i18n';

interface LangContextType {
  lang: Lang;
  t: (key: string) => string;
}

const LangContext = createContext<LangContextType>({
  lang: 'ja',
  t: (key) => translate(key, 'ja'),
});

export function useLang() {
  return useContext(LangContext);
}

export function LangProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [lang, setLang] = useState<Lang>('ja');

  useEffect(() => {
    if (!user) return;
    const unsubscribe = onSnapshot(doc(db, 'users', user.uid), (snap) => {
      const data = snap.data();
      if (data?.lang) setLang(data.lang as Lang);
    });
    return unsubscribe;
  }, [user]);

  const tFn = (key: string) => translate(key, lang);

  return (
    <LangContext.Provider value={{ lang, t: tFn }}>
      {children}
    </LangContext.Provider>
  );
}
