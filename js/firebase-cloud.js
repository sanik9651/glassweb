/**
 * GlassWeb 5.0 — Firebase Auth (Google Sign-In) и Cloud Firestore
 * Личный профиль, облачное сохранение проектов, библиотека пиксельных ассетов
 * и публикация игр в каталог.
 */

import { initializeApp, getApps, getApp } from "firebase/app";
import {
    getAuth,
    GoogleAuthProvider,
    signInWithPopup,
    signOut,
    onAuthStateChanged
} from "firebase/auth";
import {
    getFirestore,
    doc,
    getDoc,
    getDocFromServer,
    setDoc,
    updateDoc,
    deleteDoc,
    collection,
    query,
    where,
    limit,
    getDocs,
    serverTimestamp
} from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export const OperationType = Object.freeze({
    CREATE: "create",
    UPDATE: "update",
    DELETE: "delete",
    LIST: "list",
    GET: "get",
    WRITE: "write"
});

export function handleFirestoreError(error, operationType, path) {
    const errInfo = {
        error: error instanceof Error ? error.message : String(error),
        authInfo: {
            userId: auth.currentUser?.uid ?? null,
            email: auth.currentUser?.email ?? null,
            emailVerified: auth.currentUser?.emailVerified ?? null,
            isAnonymous: auth.currentUser?.isAnonymous ?? null,
            tenantId: auth.currentUser?.tenantId ?? null,
            providerInfo: auth.currentUser?.providerData?.map(provider => ({
                providerId: provider.providerId,
                email: provider.email
            })) || []
        },
        operationType,
        path
    };
    console.error("Firestore Error: ", JSON.stringify(errInfo));
    throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
    try {
        await getDocFromServer(doc(db, "test", "connection"));
    } catch (error) {
        if (error instanceof Error && error.message.includes("the client is offline")) {
            console.error("Please check your Firebase configuration.");
        }
    }
}

if (typeof window !== "undefined") {
    testConnection();
}

/* ============================================================================
 * САНИТИЗАЦИЯ ДАННЫХ ПЕРЕД ЗАПИСЬЮ В FIRESTORE (СООТВЕТСТВИЕ BLUEPRINT)
 * ============================================================================ */

function sanitizeId(raw, prefix = "id") {
    const cleaned = String(raw || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 120);
    if (cleaned.length >= 2) return cleaned;
    return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function sanitizeHandle(raw, fallbackName = "creator") {
    const base = String(raw || fallbackName)
        .replace(/^@+/, "")
        .replace(/[^a-zA-Z0-9_-]/g, "")
        .slice(0, 31);
    return "@" + (base || "creator");
}

function sanitizeVariables(vars) {
    return (Array.isArray(vars) ? vars : []).slice(0, 100).map(v => {
        const type = ["number", "string", "boolean", "list"].includes(v.type) ? v.type : "number";
        let value = v.value;
        if (type === "list") {
            value = Array.isArray(v.value)
                ? v.value.slice(0, 100).map(item => (typeof item === "object" ? JSON.stringify(item) : String(item)))
                : [];
        } else if (type === "boolean") {
            value = Boolean(v.value);
        } else if (type === "string") {
            value = String(v.value ?? "").slice(0, 500);
        } else {
            value = Number(v.value) || 0;
        }
        return {
            name: String(v.name || "var").slice(0, 64),
            type,
            scope: v.scope === "local" ? "local" : "global",
            value,
            showHud: Boolean(v.showHud)
        };
    });
}

function sanitizePixelAssetPayload(asset, ownerId) {
    const id = sanitizeId(asset.id, "px");
    const width = Math.max(4, Math.min(96, Math.round(Number(asset.width) || 16)));
    const height = Math.max(4, Math.min(96, Math.round(Number(asset.height) || 16)));
    const category = ["sprite", "texture", "background"].includes(asset.category) ? asset.category : "sprite";
    const palette = (Array.isArray(asset.palette) ? asset.palette : []).slice(0, 64).map(c => String(c).slice(0, 16));
    const pixels = String(asset.pixels || "").slice(0, 40000);
    return {
        id,
        ownerId,
        name: String(asset.name || "Спрайт").trim().slice(0, 64) || "Спрайт",
        category,
        width,
        height,
        palette,
        pixels
    };
}

function stripUndefinedDeep(obj) {
    if (obj === null || obj === undefined) return null;
    if (Array.isArray(obj)) {
        return obj.map(item => {
            if (Array.isArray(item)) return item.map(sub => String(sub));
            return stripUndefinedDeep(item);
        });
    }
    if (typeof obj === "object") {
        const out = {};
        for (const [k, v] of Object.entries(obj)) {
            if (v !== undefined) out[k] = stripUndefinedDeep(v);
        }
        return out;
    }
    return obj;
}

/* ============================================================================
 * АВТОРИЗАЦИЯ И ЛИЧНЫЙ ПРОФИЛЬ
 * ============================================================================ */

export function subscribeAuthState(callback) {
    return onAuthStateChanged(auth, callback);
}

export async function signInWithGoogle() {
    return signInWithPopup(auth, googleProvider);
}

export async function signOutUser() {
    return signOut(auth);
}

export async function ensureUserProfile(user) {
    if (!user?.uid) return null;
    const userPath = `users/${user.uid}`;
    const publicPath = `publicProfiles/${user.uid}`;
    try {
        const snap = await getDoc(doc(db, "users", user.uid));
        if (snap.exists()) {
            return snap.data();
        }
        const displayName = (user.displayName || "Creator").trim().slice(0, 64) || "Creator";
        const defaultHandle = sanitizeHandle(
            (user.email ? user.email.split("@")[0] : displayName),
            "creator"
        );
        const privatePayload = {
            uid: user.uid,
            email: (user.email || "user@example.com").slice(0, 254),
            displayName,
            handle: defaultHandle,
            bio: "Создаю пиксельные игры в GlassWeb Studio.",
            avatarAssetId: "",
            photoURL: (user.photoURL || "").slice(0, 512),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
        };
        const publicPayload = {
            uid: user.uid,
            displayName,
            handle: defaultHandle,
            bio: privatePayload.bio,
            avatarAssetId: "",
            updatedAt: serverTimestamp()
        };
        await setDoc(doc(db, "users", user.uid), privatePayload);
        await setDoc(doc(db, "publicProfiles", user.uid), publicPayload);
        return { ...privatePayload, createdAt: Date.now(), updatedAt: Date.now() };
    } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, userPath);
    }
}

export async function updateUserProfileData(user, updates) {
    if (!user?.uid) return null;
    const displayName = String(updates.displayName || user.displayName || "Creator").trim().slice(0, 64) || "Creator";
    const handle = sanitizeHandle(updates.handle, displayName);
    const bio = String(updates.bio || "").trim().slice(0, 240);
    const avatarAssetId = String(updates.avatarAssetId || "").slice(0, 128);
    const photoURL = String(updates.photoURL ?? user.photoURL ?? "").slice(0, 512);

    const userPath = `users/${user.uid}`;
    const publicPath = `publicProfiles/${user.uid}`;
    try {
        await updateDoc(doc(db, "users", user.uid), {
            displayName,
            handle,
            bio,
            avatarAssetId,
            photoURL,
            updatedAt: serverTimestamp()
        });
        await setDoc(doc(db, "publicProfiles", user.uid), {
            uid: user.uid,
            displayName,
            handle,
            bio,
            avatarAssetId,
            updatedAt: serverTimestamp()
        }, { merge: true });
        return { uid: user.uid, email: user.email, displayName, handle, bio, avatarAssetId, photoURL };
    } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `${userPath} | ${publicPath}`);
    }
}

/* ============================================================================
 * ОБЛАЧНОЕ СОХРАНЕНИЕ ПРОЕКТОВ (CRUD)
 * ============================================================================ */

export async function listUserProjects(uid) {
    if (!uid) return [];
    const path = "projects";
    try {
        const q = query(collection(db, path), where("ownerId", "==", uid), limit(50));
        const snap = await getDocs(q);
        return snap.docs
            .map(d => ({ id: d.id, ...d.data() }))
            .sort((a, b) => (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0));
    } catch (error) {
        handleFirestoreError(error, OperationType.LIST, path);
    }
}

export async function saveCloudProject(uid, projectData) {
    if (!uid) return null;
    const id = sanitizeId(projectData.id, "proj");
    const path = `projects/${id}`;
    const scenes = stripUndefinedDeep((projectData.scenes || []).slice(0, 30));
    const assets = (Array.isArray(projectData.assets) ? projectData.assets : [])
        .slice(0, 120)
        .map(a => ({
            id: sanitizeId(a.id, "px"),
            name: String(a.name || "Ассет").slice(0, 64),
            category: ["sprite", "texture", "background"].includes(a.category) ? a.category : "sprite",
            width: Math.max(4, Math.min(96, Math.round(Number(a.width) || 16))),
            height: Math.max(4, Math.min(96, Math.round(Number(a.height) || 16))),
            palette: (Array.isArray(a.palette) ? a.palette : []).slice(0, 64).map(c => String(c).slice(0, 16)),
            pixels: String(a.pixels || "").slice(0, 40000)
        }));

    const baseFields = {
        title: String(projectData.title || "Без названия").trim().slice(0, 100) || "Без названия",
        description: String(projectData.description || "").trim().slice(0, 500),
        activeSceneId: String(projectData.activeSceneId || scenes[0]?.id || "sc-1").slice(0, 128),
        variables: sanitizeVariables(projectData.variables),
        scenes,
        assets,
        sceneCount: Math.max(1, scenes.length),
        updatedAt: serverTimestamp()
    };

    try {
        const ref = doc(db, "projects", id);
        const existingSnap = await getDoc(ref);
        if (existingSnap.exists()) {
            await updateDoc(ref, baseFields);
        } else {
            await setDoc(ref, {
                id,
                ownerId: uid,
                ...baseFields,
                createdAt: serverTimestamp()
            });
        }
        return { id, ownerId: uid, ...baseFields };
    } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
    }
}

export async function deleteCloudProject(projectId) {
    const id = sanitizeId(projectId, "proj");
    const path = `projects/${id}`;
    try {
        await deleteDoc(doc(db, "projects", id));
    } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
    }
}

/* ============================================================================
 * ЛИЧНАЯ БИБЛИОТЕКА ПИКСЕЛЬНЫХ АССЕТОВ (СПРАЙТЫ, ТЕКСТУРЫ, ФОНЫ)
 * ============================================================================ */

export async function listUserPixelAssets(uid) {
    if (!uid) return [];
    const path = "userAssets";
    try {
        const q = query(collection(db, path), where("ownerId", "==", uid), limit(100));
        const snap = await getDocs(q);
        return snap.docs.map(d => ({ id: d.id, ...d.data() }));
    } catch (error) {
        handleFirestoreError(error, OperationType.LIST, path);
    }
}

export async function saveUserPixelAsset(uid, asset) {
    if (!uid) return null;
    const clean = sanitizePixelAssetPayload(asset, uid);
    const path = `userAssets/${clean.id}`;
    try {
        const ref = doc(db, "userAssets", clean.id);
        const existingSnap = await getDoc(ref);
        if (existingSnap.exists()) {
            await updateDoc(ref, {
                name: clean.name,
                category: clean.category,
                width: clean.width,
                height: clean.height,
                palette: clean.palette,
                pixels: clean.pixels,
                updatedAt: serverTimestamp()
            });
        } else {
            await setDoc(ref, {
                ...clean,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            });
        }
        return clean;
    } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
    }
}

export async function deleteUserPixelAsset(assetId) {
    const id = sanitizeId(assetId, "px");
    const path = `userAssets/${id}`;
    try {
        await deleteDoc(doc(db, "userAssets", id));
    } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
    }
}

/* ============================================================================
 * ПУБЛИЧНЫЙ КАТАЛОГ ИГР (PUBLISHED GAMES)
 * ============================================================================ */

export async function listPublishedGames() {
    const path = "publishedGames";
    try {
        const q = query(collection(db, path), where("published", "==", true), limit(50));
        const snap = await getDocs(q);
        return snap.docs.map(d => {
            const data = d.data();
            return {
                ...data,
                id: d.id,
                author: data.authorHandle || "@creator",
                createdAt: data.createdAt?.toMillis?.() || Date.now()
            };
        });
    } catch (error) {
        handleFirestoreError(error, OperationType.LIST, path);
    }
}

export async function publishGameToCloud(uid, gameData) {
    if (!uid) return null;
    const id = sanitizeId(gameData.id, "game");
    const path = `publishedGames/${id}`;
    const scenes = stripUndefinedDeep((gameData.scenes || []).slice(0, 30));
    const assets = (Array.isArray(gameData.assets) ? gameData.assets : []).slice(0, 120).map(a => ({
        id: sanitizeId(a.id, "px"),
        name: String(a.name || "Ассет").slice(0, 64),
        category: ["sprite", "texture", "background"].includes(a.category) ? a.category : "sprite",
        width: Math.max(4, Math.min(96, Math.round(Number(a.width) || 16))),
        height: Math.max(4, Math.min(96, Math.round(Number(a.height) || 16))),
        palette: (Array.isArray(a.palette) ? a.palette : []).slice(0, 64).map(c => String(c).slice(0, 16)),
        pixels: String(a.pixels || "").slice(0, 40000)
    }));

    const payload = {
        id,
        ownerId: uid,
        authorHandle: sanitizeHandle(gameData.author, "creator"),
        title: String(gameData.title || "Авторская игра").trim().slice(0, 100) || "Авторская игра",
        description: String(gameData.description || "").trim().slice(0, 500),
        activeSceneId: String(gameData.activeSceneId || scenes[0]?.id || "sc-1").slice(0, 128),
        variables: sanitizeVariables(gameData.variables),
        scenes,
        assets,
        views: 1,
        likes: 1,
        published: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
    };

    try {
        await setDoc(doc(db, "publishedGames", id), payload);
        return { ...payload, author: payload.authorHandle, createdAt: Date.now() };
    } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
    }
}

export async function incrementPublishedGameStat(gameId, nextLikes, nextViews) {
    if (!auth.currentUser?.uid) return;
    const id = sanitizeId(gameId, "game");
    const path = `publishedGames/${id}`;
    try {
        await updateDoc(doc(db, "publishedGames", id), {
            likes: Math.max(0, Math.round(Number(nextLikes) || 0)),
            views: Math.max(0, Math.round(Number(nextViews) || 0))
        });
    } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
    }
}
