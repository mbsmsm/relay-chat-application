import { useCallback, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { auth, db, googleProvider } from '../firebase';
import { hashEmail } from '../utils/crypto';
import {
  formatAuthError,
  handleFirestoreError,
  isPermissionError,
  OperationType,
} from '../utils/firestoreErrors';

async function syncUserRecords(user: User): Promise<void> {
  if (!user.email || !user.emailVerified) return;

  const displayName = (user.displayName || user.email.split('@')[0] || 'User')
    .trim()
    .slice(0, 100);
  const email = user.email.trim().slice(0, 254);
  const photoURL = (user.photoURL || '').slice(0, 500);
  const emailHash = await hashEmail(email);

  const userPath = `users/${user.uid}`;
  try {
    await setDoc(doc(db, 'users', user.uid), {
      name: displayName,
      email,
      photoURL,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, userPath);
  }

  const publicPath = `publicProfiles/${user.uid}`;
  try {
    await setDoc(doc(db, 'publicProfiles', user.uid), {
      uid: user.uid,
      name: displayName,
      photoURL,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, publicPath);
  }

  const indexPath = `emailIndex/${emailHash}`;
  try {
    await setDoc(doc(db, 'emailIndex', emailHash), {
      uid: user.uid,
      name: displayName,
      photoURL,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, indexPath);
  }
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fatalError, setFatalError] = useState<Error | null>(null);
  const [verificationNotice, setVerificationNotice] = useState<string | null>(null);

  if (fatalError) {
    throw fatalError;
  }

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser && currentUser.emailVerified) {
        try {
          await syncUserRecords(currentUser);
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
    setVerificationNotice(null);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setError(null);
    setActionLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user.emailVerified) {
        await syncUserRecords(cred.user);
      }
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
    setError(null);
    setVerificationNotice(null);
    setActionLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      if (cred.user.emailVerified) {
        await syncUserRecords(cred.user);
      }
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
    setError(null);
    setVerificationNotice(null);
    const trimmedName = name.trim().slice(0, 100);
    if (!trimmedName) {
      setError('Please enter your display name.');
      return;
    }
    setActionLoading(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: trimmedName });
      await sendEmailVerification(cred.user);
      setUser({ ...cred.user });
      setVerificationNotice(
        `Verification link sent to ${cred.user.email}. Please check your inbox and verify before continuing.`
      );
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setActionLoading(false);
    }
  }, []);

  const resendVerification = useCallback(async () => {
    if (!auth.currentUser) return;
    setError(null);
    setVerificationNotice(null);
    setActionLoading(true);
    try {
      await sendEmailVerification(auth.currentUser);
      setVerificationNotice(`Verification email resent to ${auth.currentUser.email}.`);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setActionLoading(false);
    }
  }, []);

  const refreshVerification = useCallback(async () => {
    if (!auth.currentUser) return;
    setError(null);
    setVerificationNotice(null);
    setActionLoading(true);
    try {
      await reload(auth.currentUser);
      const refreshed = auth.currentUser;
      if (refreshed && refreshed.emailVerified) {
        await syncUserRecords(refreshed);
        setUser({ ...refreshed });
      } else {
        setVerificationNotice(
          'Email is not verified yet. Please click the link in your inbox, then try again.'
        );
      }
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
    setError(null);
    setVerificationNotice(null);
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
    verificationNotice,
    clearError,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    resendVerification,
    refreshVerification,
    logout,
  };
}
