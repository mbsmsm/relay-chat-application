import { useCallback, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { auth, db, googleProvider, isFirebaseConfigured } from '../firebase';
import {
  formatAuthError,
  handleFirestoreError,
  isPermissionError,
  OperationType,
} from '../utils/firestoreErrors';

async function syncUserRecord(user: User, overrideName?: string): Promise<void> {
  if (!isFirebaseConfigured || !user.email) return;

  const normalizedEmail = user.email.trim().toLowerCase().slice(0, 254);
  const displayName = (
    overrideName ||
    user.displayName ||
    normalizedEmail.split('@')[0] ||
    'User'
  )
    .trim()
    .slice(0, 100);
  const photoURL = (user.photoURL || '').slice(0, 500);

  const userPath = `users/${user.uid}`;
  try {
    await setDoc(
      doc(db, 'users', user.uid),
      {
        name: displayName,
        email: normalizedEmail,
        photoURL,
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, userPath);
  }
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  if (fatalError) {
    throw fatalError;
  }

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        try {
          await syncUserRecord(currentUser);
        } catch (err) {
          if (isPermissionError(err) || (err instanceof Error && err.message.startsWith('{'))) {
            setFatalError(err instanceof Error ? err : new Error(String(err)));
          } else {
            setError(
              err instanceof Error ? err.message : 'Failed to synchronize your user profile.'
            );
          }
        }
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    if (!isFirebaseConfigured) return;
    setError(null);
    setActionLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await syncUserRecord(cred.user);
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('{')) {
        setFatalError(err);
      } else {
        setError(formatAuthError(err));
      }
    } finally {
      setActionLoading(false);
    }
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    if (!isFirebaseConfigured) return;
    setError(null);
    setActionLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
      await syncUserRecord(cred.user);
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('{')) {
        setFatalError(err);
      } else {
        setError(formatAuthError(err));
      }
    } finally {
      setActionLoading(false);
    }
  }, []);

  const signUpWithEmail = useCallback(async (name: string, email: string, password: string) => {
    if (!isFirebaseConfigured) return;
    setError(null);
    const trimmedName = name.trim().slice(0, 100);
    if (!trimmedName) {
      setError('Please enter your display name.');
      return;
    }
    setActionLoading(true);
    try {
      const cred = await createUserWithEmailAndPassword(
        auth,
        email.trim().toLowerCase(),
        password
      );
      await updateProfile(cred.user, { displayName: trimmedName });
      await reload(cred.user);
      await syncUserRecord(cred.user, trimmedName);
      setUser(auth.currentUser);
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('{')) {
        setFatalError(err);
      } else {
        setError(formatAuthError(err));
      }
    } finally {
      setActionLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    if (!isFirebaseConfigured) return;
    setError(null);
    try {
      await signOut(auth);
    } catch (err) {
      setError(formatAuthError(err));
    }
  }, []);

  return {
    user,
    loading,
    actionLoading,
    error,
    clearError,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    logout,
  };
}
