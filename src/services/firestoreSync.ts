import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { formatLocalDateISO } from '../data/foodDatabase';
import {
  FoodItem,
  LoggedEntry,
  ProgressCheckIn,
  UserProfile,
} from '../types/nutrition';

export interface CloudAccountMetadata {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  startWeightKg: number;
  createdAtIso: string | null;
  profile: UserProfile;
}

function sanitizeDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned.length > 0 ? cleaned : `id_${Date.now()}`;
}

function sanitizeProfile(p: UserProfile): UserProfile {
  return {
    name: (p.name || 'User').trim().slice(0, 100),
    sex: p.sex === 'female' ? 'female' : 'male',
    age: Math.min(120, Math.max(13, Number(p.age) || 30)),
    heightCm: Math.min(250, Math.max(100, Number(p.heightCm) || 175)),
    weightKg: Math.min(400, Math.max(25, Number(p.weightKg) || 75)),
    targetWeightKg: Math.min(400, Math.max(25, Number(p.targetWeightKg) || 70)),
    activityLevel: p.activityLevel,
    goal: p.goal,
    dietPreference: p.dietPreference,
    preferredUnit: p.preferredUnit === 'kcal' ? 'kcal' : 'kj',
    customTargetKj:
      p.customTargetKj !== null &&
      Number.isFinite(p.customTargetKj) &&
      p.customTargetKj >= 3000 &&
      p.customTargetKj <= 40000
        ? Math.round(p.customTargetKj)
        : null,
  };
}

export async function registerOrLoadUserAccount(
  user: User,
  seedProfile: UserProfile,
  seedEntries: LoggedEntry[],
  seedHydration: Record<string, number>,
  seedCustomFoods: FoodItem[]
): Promise<{ isNewAccount: boolean }> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (snap.exists()) {
    return { isNewAccount: false };
  }

  const displayName = (user.displayName || seedProfile.name || 'Member').slice(
    0,
    100
  );
  const initialProfile = sanitizeProfile({
    ...seedProfile,
    name: displayName,
  });

  try {
    await setDoc(userRef, {
      uid: user.uid,
      email: (user.email || '').slice(0, 254),
      displayName,
      photoURL: (user.photoURL || '').slice(0, 500),
      profile: initialProfile,
      startWeightKg: initialProfile.weightKg,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, userPath);
  }

  // Migrate session entries, hydration, custom foods, and create initial progress log
  try {
    const batch = writeBatch(db);
    let opCount = 0;

    for (const entry of seedEntries.slice(0, 120)) {
      const entryId = sanitizeDocId(entry.id);
      const entryRef = doc(db, 'users', user.uid, 'entries', entryId);
      batch.set(entryRef, {
        uid: user.uid,
        date: entry.date.slice(0, 10),
        meal: entry.meal,
        foodId: entry.foodId.slice(0, 128),
        name: entry.name.slice(0, 200),
        category: entry.category.slice(0, 60),
        servingLabel: entry.servingLabel.slice(0, 120),
        servings: Math.max(0.1, Math.min(100, entry.servings)),
        kj: Math.max(0, Math.min(50000, Math.round(entry.kj))),
        protein: Math.max(0, Math.min(1000, entry.protein)),
        carbs: Math.max(0, Math.min(2000, entry.carbs)),
        fat: Math.max(0, Math.min(1000, entry.fat)),
        fiber: Math.max(0, Math.min(500, entry.fiber)),
        sodiumMg: Math.max(0, Math.min(50000, Math.round(entry.sodiumMg))),
        loggedAt: entry.loggedAt.slice(0, 10),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      opCount++;
    }

    for (const [dateKey, waterMl] of Object.entries(seedHydration).slice(0, 60)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) continue;
      const hydRef = doc(db, 'users', user.uid, 'hydration', dateKey);
      batch.set(hydRef, {
        uid: user.uid,
        date: dateKey,
        waterMl: Math.max(0, Math.min(20000, Math.round(waterMl))),
        updatedAt: serverTimestamp(),
      });
      opCount++;
    }

    for (const food of seedCustomFoods.slice(0, 50)) {
      const foodId = sanitizeDocId(food.id);
      const foodRef = doc(db, 'users', user.uid, 'customFoods', foodId);
      batch.set(foodRef, {
        uid: user.uid,
        name: food.name.slice(0, 200),
        category: food.category.slice(0, 60),
        servingLabel: food.servingLabel.slice(0, 120),
        servingGrams: Math.max(1, Math.min(5000, food.servingGrams)),
        kj: Math.max(0, Math.min(50000, Math.round(food.kj))),
        protein: Math.max(0, Math.min(1000, food.protein)),
        carbs: Math.max(0, Math.min(2000, food.carbs)),
        fat: Math.max(0, Math.min(1000, food.fat)),
        fiber: Math.max(0, Math.min(500, food.fiber)),
        sodiumMg: Math.max(0, Math.min(50000, Math.round(food.sodiumMg))),
        createdAt: serverTimestamp(),
      });
      opCount++;
    }

    const todayISO = formatLocalDateISO(new Date());
    const initProgressRef = doc(
      db,
      'users',
      user.uid,
      'progressLogs',
      `checkin_${todayISO}`
    );
    batch.set(initProgressRef, {
      uid: user.uid,
      date: todayISO,
      weightKg: initialProfile.weightKg,
      note: 'Account registered — starting baseline',
      createdAt: serverTimestamp(),
    });
    opCount++;

    if (opCount > 0) {
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }

  return { isNewAccount: true };
}

export function subscribeUserAccount(
  uid: string,
  onData: (account: CloudAccountMetadata | null) => void,
  onError?: (err: unknown) => void
) {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const d = snap.data();
      const createdTs = d.createdAt instanceof Timestamp ? d.createdAt.toDate() : null;
      onData({
        uid: d.uid,
        email: d.email || '',
        displayName: d.displayName || '',
        photoURL: d.photoURL || '',
        startWeightKg: Number(d.startWeightKg) || Number(d.profile?.weightKg) || 75,
        createdAtIso: createdTs ? createdTs.toISOString() : null,
        profile: d.profile as UserProfile,
      });
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeUserEntries(
  uid: string,
  onData: (entries: LoggedEntry[]) => void,
  onError?: (err: unknown) => void
) {
  const path = `users/${uid}/entries`;
  const q = query(collection(db, 'users', uid, 'entries'), where('uid', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const list: LoggedEntry[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          date: d.date,
          meal: d.meal,
          foodId: d.foodId,
          name: d.name,
          category: d.category,
          servingLabel: d.servingLabel,
          servings: d.servings,
          kj: d.kj,
          protein: d.protein,
          carbs: d.carbs,
          fat: d.fat,
          fiber: d.fiber,
          sodiumMg: d.sodiumMg,
          loggedAt: d.loggedAt,
        };
      });
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeUserHydration(
  uid: string,
  onData: (byDate: Record<string, number>) => void,
  onError?: (err: unknown) => void
) {
  const path = `users/${uid}/hydration`;
  const q = query(collection(db, 'users', uid, 'hydration'), where('uid', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const map: Record<string, number> = {};
      for (const docSnap of snap.docs) {
        const d = docSnap.data();
        if (typeof d.date === 'string' && typeof d.waterMl === 'number') {
          map[d.date] = d.waterMl;
        }
      }
      onData(map);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeUserCustomFoods(
  uid: string,
  onData: (foods: FoodItem[]) => void,
  onError?: (err: unknown) => void
) {
  const path = `users/${uid}/customFoods`;
  const q = query(
    collection(db, 'users', uid, 'customFoods'),
    where('uid', '==', uid)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: FoodItem[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          name: d.name,
          category: d.category,
          servingLabel: d.servingLabel,
          servingGrams: d.servingGrams,
          kj: d.kj,
          protein: d.protein,
          carbs: d.carbs,
          fat: d.fat,
          fiber: d.fiber,
          sodiumMg: d.sodiumMg,
          isCustom: true,
        };
      });
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeUserProgressLogs(
  uid: string,
  onData: (logs: ProgressCheckIn[]) => void,
  onError?: (err: unknown) => void
) {
  const path = `users/${uid}/progressLogs`;
  const q = query(
    collection(db, 'users', uid, 'progressLogs'),
    where('uid', '==', uid)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: ProgressCheckIn[] = snap.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            date: d.date,
            weightKg: d.weightKg,
            note: d.note || '',
          };
        })
        .sort((a, b) => a.date.localeCompare(b.date));
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function updateCloudProfile(uid: string, profile: UserProfile) {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      profile: sanitizeProfile(profile),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createCloudEntry(uid: string, entry: LoggedEntry) {
  const entryId = sanitizeDocId(entry.id);
  const path = `users/${uid}/entries/${entryId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'entries', entryId), {
      uid,
      date: entry.date.slice(0, 10),
      meal: entry.meal,
      foodId: entry.foodId.slice(0, 128),
      name: entry.name.slice(0, 200),
      category: entry.category.slice(0, 60),
      servingLabel: entry.servingLabel.slice(0, 120),
      servings: Math.max(0.1, Math.min(100, entry.servings)),
      kj: Math.max(0, Math.min(50000, Math.round(entry.kj))),
      protein: Math.max(0, Math.min(1000, entry.protein)),
      carbs: Math.max(0, Math.min(2000, entry.carbs)),
      fat: Math.max(0, Math.min(1000, entry.fat)),
      fiber: Math.max(0, Math.min(500, entry.fiber)),
      sodiumMg: Math.max(0, Math.min(50000, Math.round(entry.sodiumMg))),
      loggedAt: entry.loggedAt.slice(0, 10),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudEntryServings(
  uid: string,
  entry: LoggedEntry
) {
  const entryId = sanitizeDocId(entry.id);
  const path = `users/${uid}/entries/${entryId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'entries', entryId), {
      servings: Math.max(0.1, Math.min(100, entry.servings)),
      kj: Math.max(0, Math.min(50000, Math.round(entry.kj))),
      protein: Math.max(0, Math.min(1000, entry.protein)),
      carbs: Math.max(0, Math.min(2000, entry.carbs)),
      fat: Math.max(0, Math.min(1000, entry.fat)),
      fiber: Math.max(0, Math.min(500, entry.fiber)),
      sodiumMg: Math.max(0, Math.min(50000, Math.round(entry.sodiumMg))),
      meal: entry.meal,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudEntry(uid: string, entryId: string) {
  const safeId = sanitizeDocId(entryId);
  const path = `users/${uid}/entries/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'entries', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function setCloudHydration(
  uid: string,
  date: string,
  waterMl: number
) {
  const path = `users/${uid}/hydration/${date}`;
  try {
    await setDoc(doc(db, 'users', uid, 'hydration', date), {
      uid,
      date,
      waterMl: Math.max(0, Math.min(20000, Math.round(waterMl))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createCloudCustomFood(uid: string, food: FoodItem) {
  const foodId = sanitizeDocId(food.id);
  const path = `users/${uid}/customFoods/${foodId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'customFoods', foodId), {
      uid,
      name: food.name.slice(0, 200),
      category: food.category.slice(0, 60),
      servingLabel: food.servingLabel.slice(0, 120),
      servingGrams: Math.max(1, Math.min(5000, food.servingGrams)),
      kj: Math.max(0, Math.min(50000, Math.round(food.kj))),
      protein: Math.max(0, Math.min(1000, food.protein)),
      carbs: Math.max(0, Math.min(2000, food.carbs)),
      fat: Math.max(0, Math.min(1000, food.fat)),
      fiber: Math.max(0, Math.min(500, food.fiber)),
      sodiumMg: Math.max(0, Math.min(50000, Math.round(food.sodiumMg))),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createCloudProgressLog(
  uid: string,
  checkIn: ProgressCheckIn
) {
  const logId = sanitizeDocId(checkIn.id);
  const path = `users/${uid}/progressLogs/${logId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'progressLogs', logId), {
      uid,
      date: checkIn.date.slice(0, 10),
      weightKg: Math.min(400, Math.max(25, Number(checkIn.weightKg))),
      note: (checkIn.note || '').slice(0, 300),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudProgressLog(uid: string, logId: string) {
  const safeId = sanitizeDocId(logId);
  const path = `users/${uid}/progressLogs/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'progressLogs', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
