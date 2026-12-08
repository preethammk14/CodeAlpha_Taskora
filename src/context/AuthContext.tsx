import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import type { ThemeMode, UserProfile } from '../types/taskora';
import { FIELD_LIMITS, sanitizePlainText, sanitizeSafeUrl } from '../utils/sanitize';
import { THEME_STORAGE_KEY, useTheme } from './ThemeContext';

const LOCAL_AVATAR_PREFIX = 'taskora_local_avatar_';

export function getLocalAvatarOverride(uid?: string | null): string | undefined {
  if (!uid) return undefined;
  try {
    return localStorage.getItem(`${LOCAL_AVATAR_PREFIX}${uid}`) || undefined;
  } catch {
    return undefined;
  }
}

export function setLocalAvatarOverride(uid: string, dataUrl: string | null): void {
  try {
    if (!dataUrl) {
      localStorage.removeItem(`${LOCAL_AVATAR_PREFIX}${uid}`);
    } else {
      localStorage.setItem(`${LOCAL_AVATAR_PREFIX}${uid}`, dataUrl);
    }
  } catch {
    // Ignore quota errors
  }
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  isVerified: boolean;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  sendResetEmail: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshUserSession: () => Promise<boolean>;
  changeThemeAndPersist: (mode: ThemeMode) => Promise<void>;
  updateUserProfile: (
    patch: Partial<
      Pick<
        UserProfile,
        'displayName' | 'photoURL' | 'theme' | 'showSampleProject' | 'starredProjectIds' | 'notificationPrefs'
      >
    >
  ) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const DEFAULT_PREFS = {
  assigned: true,
  mentioned: true,
  comment: true,
  dueSoon: true,
  invited: true,
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const { themeMode, setThemeMode } = useTheme();
  const initialThemeSyncedRef = useRef(false);

  const syncUserDocuments = useCallback(
    async (firebaseUser: User) => {
      const uid = firebaseUser.uid;
      const userRef = doc(db, 'users', uid);
      const privateRef = doc(db, 'users', uid, 'private', 'info');
      const localAvatar = getLocalAvatarOverride(uid);

      const fallbackProfile: UserProfile = {
        uid,
        displayName: sanitizePlainText(
          firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Teammate',
          FIELD_LIMITS.displayNameMax
        ),
        photoURL: localAvatar || sanitizeSafeUrl(firebaseUser.photoURL || undefined),
        theme: themeMode,
        showSampleProject: true,
        starredProjectIds: [],
        notificationPrefs: DEFAULT_PREFS,
      };

      if (!firebaseUser.emailVerified) {
        setProfile(fallbackProfile);
        return;
      }

      try {
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          const mergedPhoto = localAvatar || data.photoURL || fallbackProfile.photoURL;
          setProfile({
            ...fallbackProfile,
            ...data,
            photoURL: mergedPhoto,
          });
          if (!initialThemeSyncedRef.current && data.theme) {
            initialThemeSyncedRef.current = true;
            // Only apply Firestore theme if user hasn't set an explicit local override yet
            let hasLocal = false;
            try {
              hasLocal = Boolean(localStorage.getItem(THEME_STORAGE_KEY));
            } catch {
              hasLocal = false;
            }
            if (!hasLocal) {
              setThemeMode(data.theme);
            }
          }
        } else {
          const newProfile: Record<string, unknown> = {
            uid,
            displayName: fallbackProfile.displayName,
            theme: themeMode,
            showSampleProject: true,
            starredProjectIds: [],
            notificationPrefs: DEFAULT_PREFS,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (fallbackProfile.photoURL && !fallbackProfile.photoURL.startsWith('data:')) {
            newProfile.photoURL = fallbackProfile.photoURL;
          }
          await setDoc(userRef, newProfile);
          if (firebaseUser.email) {
            await setDoc(privateRef, {
              uid,
              email: firebaseUser.email.slice(0, 160),
              updatedAt: serverTimestamp(),
            });
          }
          setProfile(fallbackProfile);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `users/${uid}`);
      }
    },
    [setThemeMode, themeMode]
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        try {
          await syncUserDocuments(nextUser);
        } catch {
          // Handled safely
        }
      } else {
        initialThemeSyncedRef.current = false;
        setProfile(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [syncUserDocuments]);

  const loginWithGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const loginWithEmail = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const registerWithEmail = async (name: string, email: string, password: string) => {
    const cleanName = sanitizePlainText(name, FIELD_LIMITS.displayNameMax) || 'Workspace User';
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await updateProfile(cred.user, { displayName: cleanName });
    try {
      await sendEmailVerification(cred.user);
    } catch {
      // Verification email dispatch error is non-blocking
    }
  };

  const sendResetEmail = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const resendVerification = async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  };

  const refreshUserSession = async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    const refreshed = auth.currentUser;
    setUser({ ...refreshed } as User);
    if (refreshed.emailVerified) {
      await syncUserDocuments(refreshed);
    }
    return refreshed.emailVerified;
  };

  const updateUserProfile = useCallback(
    async (
      patch: Partial<
        Pick<
          UserProfile,
          'displayName' | 'photoURL' | 'theme' | 'showSampleProject' | 'starredProjectIds' | 'notificationPrefs'
        >
      >
    ) => {
      if (!user) return;
      const sanitizedPatch: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      const localPatch: Partial<UserProfile> = {};

      if (patch.displayName !== undefined) {
        const cleanName = sanitizePlainText(patch.displayName, FIELD_LIMITS.displayNameMax);
        if (cleanName) {
          sanitizedPatch.displayName = cleanName;
          localPatch.displayName = cleanName;
          if (auth.currentUser) {
            await updateProfile(auth.currentUser, { displayName: cleanName });
          }
        }
      }
      if (patch.photoURL !== undefined) {
        if (patch.photoURL.startsWith('data:image/')) {
          setLocalAvatarOverride(user.uid, patch.photoURL);
          localPatch.photoURL = patch.photoURL;
        } else {
          setLocalAvatarOverride(user.uid, null);
          const cleanUrl = sanitizeSafeUrl(patch.photoURL);
          sanitizedPatch.photoURL = cleanUrl;
          localPatch.photoURL = cleanUrl;
        }
      }
      if (patch.theme !== undefined) {
        sanitizedPatch.theme = patch.theme;
        localPatch.theme = patch.theme;
        setThemeMode(patch.theme);
      }
      if (patch.showSampleProject !== undefined) {
        sanitizedPatch.showSampleProject = Boolean(patch.showSampleProject);
        localPatch.showSampleProject = Boolean(patch.showSampleProject);
      }
      if (patch.starredProjectIds !== undefined) {
        const clamped = patch.starredProjectIds.slice(0, 50);
        sanitizedPatch.starredProjectIds = clamped;
        localPatch.starredProjectIds = clamped;
      }
      if (patch.notificationPrefs !== undefined) {
        sanitizedPatch.notificationPrefs = patch.notificationPrefs;
        localPatch.notificationPrefs = patch.notificationPrefs;
      }

      setProfile((prev) => (prev ? { ...prev, ...localPatch } : prev));

      if (!user.emailVerified) return;

      // Only write to Firestore if there are Firestore-persisted keys besides updatedAt
      if (Object.keys(sanitizedPatch).length <= 1) return;

      const userRef = doc(db, 'users', user.uid);
      try {
        await updateDoc(userRef, sanitizedPatch);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
      }
    },
    [setThemeMode, user]
  );

  const changeThemeAndPersist = useCallback(
    async (mode: ThemeMode) => {
      setThemeMode(mode);
      if (user && user.emailVerified) {
        try {
          await updateDoc(doc(db, 'users', user.uid), {
            theme: mode,
            updatedAt: serverTimestamp(),
          });
          setProfile((prev) => (prev ? { ...prev, theme: mode } : prev));
        } catch {
          // Theme is already applied and saved in localStorage
        }
      }
    },
    [setThemeMode, user]
  );

  const logout = async () => {
    await signOut(auth);
    setProfile(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        isVerified: Boolean(user?.emailVerified),
        loginWithGoogle,
        loginWithEmail,
        registerWithEmail,
        sendResetEmail,
        resendVerification,
        refreshUserSession,
        changeThemeAndPersist,
        updateUserProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
