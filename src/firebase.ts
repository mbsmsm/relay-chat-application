import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore, type Firestore } from 'firebase/firestore';

const requiredEnv = {
  VITE_FIREBASE_API_KEY: import.meta.env.VITE_FIREBASE_API_KEY,
  VITE_FIREBASE_AUTH_DOMAIN: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  VITE_FIREBASE_PROJECT_ID: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  VITE_FIREBASE_STORAGE_BUCKET: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  VITE_FIREBASE_MESSAGING_SENDER_ID: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  VITE_FIREBASE_APP_ID: import.meta.env.VITE_FIREBASE_APP_ID,
} as const;

export const missingFirebaseVars = Object.entries(requiredEnv)
  .filter(([, value]) => typeof value !== 'string' || value.trim() === '')
  .map(([key]) => key);

export const isFirebaseConfigured = missingFirebaseVars.length === 0;

export const firebaseConfigError = isFirebaseConfigured
  ? null
  : `Missing required Firebase environment ${
      missingFirebaseVars.length === 1 ? 'variable' : 'variables'
    }: ${missingFirebaseVars.join(', ')}`;

let app: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let googleProviderInstance: GoogleAuthProvider | null = null;

if (isFirebaseConfigured) {
  const firebaseConfig = {
    apiKey: requiredEnv.VITE_FIREBASE_API_KEY,
    authDomain: requiredEnv.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: requiredEnv.VITE_FIREBASE_PROJECT_ID,
    storageBucket: requiredEnv.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: requiredEnv.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: requiredEnv.VITE_FIREBASE_APP_ID,
  };

  app = initializeApp(firebaseConfig);
  authInstance = getAuth(app);
  googleProviderInstance = new GoogleAuthProvider();
  googleProviderInstance.setCustomParameters({ prompt: 'select_account' });

  const databaseId = import.meta.env.VITE_FIREBASE_DATABASE_ID;
  dbInstance =
    typeof databaseId === 'string' && databaseId.trim() !== ''
      ? getFirestore(app, databaseId.trim())
      : getFirestore(app);

  async function testConnection(firestore: Firestore) {
    try {
      await getDocFromServer(doc(firestore, 'test', 'connection'));
    } catch (error) {
      if (error instanceof Error && error.message.includes('the client is offline')) {
        console.error('Please check your Firebase configuration.');
      }
    }
  }

  void testConnection(dbInstance);
}

export const auth = authInstance as Auth;
export const db = dbInstance as Firestore;
export const googleProvider = googleProviderInstance as GoogleAuthProvider;
