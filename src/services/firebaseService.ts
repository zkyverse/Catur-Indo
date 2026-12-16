import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { getRankForTrophies, isCreatorEmail } from '../game/rankSystem';
import type { MatchRecordData, PlayerProfileData } from '../game/types';

const app = initializeApp(firebaseConfig);
export const db = getFirestoreWithDbId();
export const auth = getAuth(app);

import { getFirestore } from 'firebase/firestore';
function getFirestoreWithDbId() {
  return getFirestore(app, firebaseConfig.firestoreDatabaseId);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function subscribeAuth(
  cb: (user: User | null) => void,
): () => void {
  return onAuthStateChanged(auth, cb);
}

export function formatFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: string }).code || '')
      : '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'Email Gmail ini sudah terdaftar. Silakan masuk atau reset password.';
    case 'auth/invalid-email':
      return 'Format alamat email Gmail tidak valid.';
    case 'auth/weak-password':
      return 'Password minimal harus 6 karakter.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Email atau password salah.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.';
    case 'auth/operation-not-allowed':
      return 'Login Email/Password belum diaktifkan di Firebase Console (Authentication -> Sign-in method). Silakan aktifkan atau gunakan Masuk Google.';
    case 'auth/popup-closed-by-user':
      return 'Jendela login Google ditutup sebelum selesai.';
    default:
      return err instanceof Error ? err.message : 'Gagal memproses akun.';
  }
}

export async function signInWithGoogle(): Promise<User | null> {
  const provider = new GoogleAuthProvider();
  const res = await signInWithPopup(auth, provider);
  return res.user;
}

export async function registerWithEmailAccount(
  nicknameId: string,
  email: string,
  password: string,
): Promise<User> {
  const cleanName = nicknameId.trim().slice(0, 32) || 'Pemain';
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await updateProfile(cred.user, { displayName: cleanName });
  await sendEmailVerification(cred.user);
  return cred.user;
}

export async function signInWithEmailAccount(
  email: string,
  password: string,
): Promise<User> {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function resendVerificationEmail(): Promise<void> {
  if (!auth.currentUser) throw new Error('Tidak ada pengguna yang sedang masuk.');
  await sendEmailVerification(auth.currentUser);
}

export async function sendResetPasswordEmail(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function refreshCurrentUser(): Promise<User | null> {
  if (!auth.currentUser) return null;
  await auth.currentUser.reload();
  await auth.currentUser.getIdToken(true);
  return auth.currentUser;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function ensureCloudProfile(
  user: User,
): Promise<PlayerProfileData> {
  const path = `playerProfiles/${user.uid}`;
  const ref = doc(db, 'playerProfiles', user.uid);
  const shouldBeCreator = Boolean(user.emailVerified && isCreatorEmail(user.email));
  const googlePhoto =
    user.photoURL && user.photoURL.startsWith('https://') && user.photoURL.length <= 512
      ? user.photoURL
      : '';
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const d = snap.data();
      const trophies = Number(d.trophies ?? 0);
      const rank = getRankForTrophies(trophies);
      let isCreator = Boolean(d.isCreator ?? false);
      if (shouldBeCreator && !isCreator) {
        await updateDoc(ref, {
          isCreator: true,
          updatedAt: serverTimestamp(),
        });
        isCreator = true;
      }

      let resolvedPhoto = typeof d.photoUrl === 'string' ? d.photoUrl : '';
      if (resolvedPhoto === 'custom') {
        try {
          const avSnap = await getDoc(doc(db, 'playerAvatars', user.uid));
          resolvedPhoto = avSnap.exists()
            ? String(avSnap.data().avatarUrl || '')
            : '';
        } catch {
          resolvedPhoto = '';
        }
      } else if (!resolvedPhoto && googlePhoto) {
        resolvedPhoto = googlePhoto;
      }

      return {
        uid: String(d.uid || user.uid),
        displayName: String(d.displayName || user.displayName || 'Pemain'),
        photoUrl: resolvedPhoto || undefined,
        trophies,
        bestTrophies: Number(d.bestTrophies ?? trophies),
        wins: Number(d.wins ?? 0),
        losses: Number(d.losses ?? 0),
        draws: Number(d.draws ?? 0),
        winStreak: Number(d.winStreak ?? 0),
        rankId: String(d.rankId || rank.id),
        rankTitle: String(d.rankTitle || rank.title),
        isPublic: Boolean(d.isPublic ?? true),
        isCreator,
      };
    }

    const cleanName = (user.displayName || 'Grandmaster').trim().slice(0, 32) || 'Pemain';
    const baseRank = getRankForTrophies(0);
    await setDoc(ref, {
      uid: user.uid,
      displayName: cleanName,
      photoUrl: googlePhoto,
      trophies: 0,
      bestTrophies: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      winStreak: 0,
      rankId: baseRank.id,
      rankTitle: baseRank.title,
      isPublic: true,
      isCreator: shouldBeCreator,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      uid: user.uid,
      displayName: cleanName,
      photoUrl: googlePhoto || undefined,
      trophies: 0,
      bestTrophies: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      winStreak: 0,
      rankId: baseRank.id,
      rankTitle: baseRank.title,
      isPublic: true,
      isCreator: shouldBeCreator,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateCloudProfileDisplayName(
  uid: string,
  displayName: string,
): Promise<string> {
  const path = `playerProfiles/${uid}`;
  const clean = displayName.trim().slice(0, 32) || 'Pemain';
  try {
    if (auth.currentUser && auth.currentUser.uid === uid) {
      await updateProfile(auth.currentUser, { displayName: clean }).catch(() => {});
    }
    await updateDoc(doc(db, 'playerProfiles', uid), {
      displayName: clean,
      updatedAt: serverTimestamp(),
    });
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudProfilePhoto(
  uid: string,
  photoUrl: string,
): Promise<string> {
  const clean = photoUrl.trim();
  const profilePath = `playerProfiles/${uid}`;
  try {
    if (!clean) {
      await deleteDoc(doc(db, 'playerAvatars', uid)).catch(() => {});
      await updateDoc(doc(db, 'playerProfiles', uid), {
        photoUrl: '',
        updatedAt: serverTimestamp(),
      });
      return '';
    }

    if (clean.startsWith('data:image/')) {
      const safeDataUrl = clean.slice(0, 20000);
      await setDoc(doc(db, 'playerAvatars', uid), {
        uid,
        avatarUrl: safeDataUrl,
        isPublic: true,
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'playerProfiles', uid), {
        photoUrl: 'custom',
        updatedAt: serverTimestamp(),
      });
      return safeDataUrl;
    }

    const shortRef = clean.slice(0, 512);
    await deleteDoc(doc(db, 'playerAvatars', uid)).catch(() => {});
    await updateDoc(doc(db, 'playerProfiles', uid), {
      photoUrl: shortRef,
      updatedAt: serverTimestamp(),
    });
    return shortRef;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, profilePath);
  }
}

export async function saveCloudMatchProgression(
  updatedProfile: PlayerProfileData,
  matchRecord: Omit<MatchRecordData, 'createdAtMs'>,
): Promise<void> {
  const profilePath = `playerProfiles/${updatedProfile.uid}`;
  try {
    await updateDoc(doc(db, 'playerProfiles', updatedProfile.uid), {
      trophies: Math.round(updatedProfile.trophies),
      bestTrophies: Math.round(updatedProfile.bestTrophies),
      wins: Math.round(updatedProfile.wins),
      losses: Math.round(updatedProfile.losses),
      draws: Math.round(updatedProfile.draws),
      winStreak: Math.round(updatedProfile.winStreak),
      rankId: updatedProfile.rankId.slice(0, 32),
      rankTitle: updatedProfile.rankTitle.slice(0, 48),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, profilePath);
  }

  const matchPath = `matchHistory/${matchRecord.matchId}`;
  try {
    await setDoc(doc(db, 'matchHistory', matchRecord.matchId), {
      matchId: matchRecord.matchId,
      ownerId: matchRecord.ownerId,
      mode: matchRecord.mode,
      opponentName: matchRecord.opponentName.slice(0, 40),
      opponentRankTitle: matchRecord.opponentRankTitle.slice(0, 48),
      playerColor: matchRecord.playerColor,
      result: matchRecord.result,
      reason: matchRecord.reason.slice(0, 48),
      trophyDelta: Math.round(matchRecord.trophyDelta),
      trophiesAfter: Math.round(matchRecord.trophiesAfter),
      movesCount: Math.round(matchRecord.movesCount),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, matchPath);
  }
}

export async function fetchLeaderboard(): Promise<PlayerProfileData[]> {
  if (!auth.currentUser) return [];
  const path = 'playerProfiles';
  try {
    const q = query(
      collection(db, path),
      where('isPublic', '==', true),
      orderBy('trophies', 'desc'),
      limit(20),
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      const trophies = Number(d.trophies ?? 0);
      const rank = getRankForTrophies(trophies);
      const rawPhoto = typeof d.photoUrl === 'string' ? d.photoUrl : '';
      return {
        uid: String(d.uid || docSnap.id),
        displayName: String(d.displayName || 'Pemain'),
        photoUrl: rawPhoto && rawPhoto !== 'custom' ? rawPhoto : undefined,
        trophies,
        bestTrophies: Number(d.bestTrophies ?? trophies),
        wins: Number(d.wins ?? 0),
        losses: Number(d.losses ?? 0),
        draws: Number(d.draws ?? 0),
        winStreak: Number(d.winStreak ?? 0),
        rankId: String(d.rankId || rank.id),
        rankTitle: String(d.rankTitle || rank.title),
        isPublic: Boolean(d.isPublic ?? true),
        isCreator: Boolean(d.isCreator ?? false),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchRecentMatches(
  uid: string,
): Promise<MatchRecordData[]> {
  if (!auth.currentUser) return [];
  const path = 'matchHistory';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(12),
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      const ts = d.createdAt?.toMillis ? d.createdAt.toMillis() : Date.now();
      return {
        matchId: String(d.matchId || docSnap.id),
        ownerId: String(d.ownerId || uid),
        mode: d.mode === 'online' ? 'online' : 'ai',
        opponentName: String(d.opponentName || 'Lawan'),
        opponentRankTitle: String(d.opponentRankTitle || 'Pion Perunggu'),
        playerColor: d.playerColor === 'b' ? 'b' : 'w',
        result: d.result === 'win' || d.result === 'loss' ? d.result : 'draw',
        reason: String(d.reason || ''),
        trophyDelta: Number(d.trophyDelta ?? 0),
        trophiesAfter: Number(d.trophiesAfter ?? 0),
        movesCount: Number(d.movesCount ?? 0),
        createdAtMs: ts,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
