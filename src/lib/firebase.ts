import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: "AIzaSyDFBl3qGR0yEOr-W-MW3Cc3dFX9-8gPrx8",
  authDomain: "tsunagu-app.firebaseapp.com",
  projectId: "tsunagu-app",
  storageBucket: "tsunagu-app.firebasestorage.app",
  messagingSenderId: "830205398946",
  appId: "1:830205398946:web:8841cd5ad1edfc65b2acfb",
  measurementId: "G-GEF0N1WMJG",
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export default app;
