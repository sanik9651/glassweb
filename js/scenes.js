/**
 * GlassWeb 5.0 — Управление мультисценами, состоянием студии, исправленный Undo/Redo (50 шагов),
 * инспектор спрайтов с независимыми осями W×H, интерактивные ручки масштабирования на холсте,
 * удобная камера сцены (Pan/Zoom/Reset/Fit) и гибкая привязка камеры со смещением Offset X/Y.
 */

import {
    escapeHtml,
    showToast,
    uid,
    normalizeProjectStructure,
    normalizeSpriteEntity,
    normalizeCameraConfig,
    getSpriteDimensions,
    getResizeHandleOffsets,
    drawStageBackground,
    drawInfiniteWorldGrid,
    drawSpriteEntity,
    drawHudVariables,
    ScratchGameEngine
} from "./ast-engine.js";

import {
    findPixelAsset,
    getAllAvailablePixelAssets,
    getPixelAssetDataUrl,
    invalidatePixelAssetCache
} from "./pixel-editor.js";

/* ============================================================================
 * 1. СОСТОЯНИЕ СТУДИИ И СТАРТОВЫЙ ПРОЕКТ (100% ПИКСЕЛЬ-АРТ, БЕЗ EMOJI)
 * ============================================================================ */

export function createDefaultStudioProject() {
    return normalizeProjectStructure({
        id: "proj-" + Math.random().toString(36).slice(2, 9),
        title: "Космический Проект",
        description: "Стартовый пиксельный проект GlassWeb 5.0",
        assets: [],
        variables: [
            { name: "Очки", type: "number", scope: "global", value: 0, showHud: true }
        ],
        activeSceneId: "sc-studio-1",
        scenes: [
            {
                id: "sc-studio-1",
                name: "Комната 1",
                worldMode: "bounded",
                width: 800,
                height: 500,
                bgTheme: "cyber-grid",
                bgAssetId: "bg-starfield-nebula",
                bgMode: "stretch",
                showGrid: true,
                camera: { target: "Игрок", smooth: 0.15, zoom: 100, offsetX: 0, offsetY: 0, deadzone: 0, clampToBounds: false },
                sprites: [
                    {
                        id: "sp-hero-init",
                        name: "Игрок",
                        kind: "pixel",
                        assetId: "px-fox-hero",
                        textureId: "",
                        tileScale: 2,
                        color: "#38bdf8",
                        x: 240,
                        y: 340,
                        size: 56,
                        width: 56,
                        height: 56,
                        lockAspect: true,
                        rotation: 0,
                        physics: "platformer",
                        visible: true,
                        persistAcrossScenes: true,
                        stacks: [
                            {
                                id: "st-init-1",
                                x: 18,
                                y: 18,
                                blocks: [
                                    {
                                        id: "b-init-1",
                                        type: "on_start",
                                        children: [
                                            {
                                                id: "b-init-2",
                                                type: "forever",
                                                children: [
                                                    { id: "b-init-3", type: "if_then", cond: { type: "rep_key", key: "KeyD" }, children: [{ id: "b-init-4", type: "change_x", val: 5 }] },
                                                    { id: "b-init-5", type: "if_then", cond: { type: "rep_key", key: "KeyA" }, children: [{ id: "b-init-6", type: "change_x", val: -5 }] },
                                                    { id: "b-init-7", type: "if_then", cond: { type: "rep_key", key: "Space" }, children: [{ id: "b-init-8", type: "jump_impulse", power: 13 }] }
                                                ]
                                            }
                                        ]
                                    }
                                ]
                            }
                        ]
                    },
                    {
                        id: "sp-plat-init",
                        name: "Платформа",
                        kind: "texture",
                        assetId: "",
                        textureId: "tx-cyber-brick",
                        tileScale: 2,
                        color: "#38bdf8",
                        x: 400,
                        y: 448,
                        size: 260,
                        width: 520,
                        height: 36,
                        lockAspect: false,
                        rotation: 0,
                        physics: "solid",
                        visible: true,
                        persistAcrossScenes: false,
                        stacks: []
                    }
                ]
            }
        ]
    });
}

export const studioState = {
    project: createDefaultStudioProject(),
    selectedSpriteId: "sp-hero-init",
    activeBlockCategory: "events",
    testing: false,
    testEngine: null,
    editorCamera: { x: 400, y: 250, zoom: 1 },
    stageTool: "select", // "select" | "pan"
    spacePanHeld: false,
    workspaceZoom: 1,
    draggedPaletteItem: null,
    draggedWorkspaceBlock: null,
    draggedWorkspaceReporter: null,
    activeSlotPickerTarget: null,
    slotPickerCache: [],
    undoStack: [],
    redoStack: [],
    pendingEditSnapshot: null
};

const studioCallbacks = {
    renderPaletteList: () => {},
    renderScriptWorkspace: () => {},
    openPixelEditorForAsset: () => {}
};

export function registerStudioCallbacks(callbacks = {}) {
    if (typeof callbacks.renderPaletteList === "function") {
        studioCallbacks.renderPaletteList = callbacks.renderPaletteList;
    }
    if (typeof callbacks.renderScriptWorkspace === "function") {
        studioCallbacks.renderScriptWorkspace = callbacks.renderScriptWorkspace;
    }
    if (typeof callbacks.openPixelEditorForAsset === "function") {
        studioCallbacks.openPixelEditorForAsset = callbacks.openPixelEditorForAsset;
    }
}

/* ============================================================================
 * 2. РЕКУРСИВНОЕ ПЕРЕНАЗНАЧЕНИЕ ID В AST-ДЕРЕВЕ
 * ============================================================================ */

export function reassignTreeIds(nodeOrList) {
    if (!nodeOrList || typeof nodeOrList !== "object") return;
    if (Array.isArray(nodeOrList)) {
        nodeOrList.forEach(item => reassignTreeIds(item));
        return;
    }
    if ("id" in nodeOrList) {
        nodeOrList.id = uid();
    }
    for (const key of Object.keys(nodeOrList)) {
        const val = nodeOrList[key];
        if (val && typeof val === "object") {
            reassignTreeIds(val);
        }
    }
}

/* ============================================================================
 * 3. ИСПРАВЛЕННЫЙ UNDO / REDO СТЕК (50 ШАГОВ, СНИМКИ ДО МУТАЦИИ + ДЕДУПЛИКАЦИЯ)
 * ============================================================================ */

function captureUndoStateString() {
    const titleInput = document.getElementById("studio-game-title");
    if (titleInput && titleInput.value) {
        studioState.project.title = titleInput.value;
    }
    return JSON.stringify({
        project: studioState.project,
        selectedSpriteId: studioState.selectedSpriteId
    });
}

export function pushUndoSnapshot(explicitSnapshotStr = null) {
    const snap = explicitSnapshotStr || captureUndoStateString();
    const last = studioState.undoStack[studioState.undoStack.length - 1];
    if (last === snap) return;
    studioState.undoStack.push(snap);
    if (studioState.undoStack.length > 50) studioState.undoStack.shift();
    studioState.redoStack = [];
    updateUndoRedoButtons();
}

export function beginUndoEdit() {
    if (!studioState.pendingEditSnapshot) {
        studioState.pendingEditSnapshot = captureUndoStateString();
    }
}

export function commitUndoEdit() {
    if (!studioState.pendingEditSnapshot) return;
    const current = captureUndoStateString();
    const before = studioState.pendingEditSnapshot;
    studioState.pendingEditSnapshot = null;
    if (before !== current) {
        pushUndoSnapshot(before);
    }
}

export function clearUndoHistory() {
    studioState.undoStack = [];
    studioState.redoStack = [];
    studioState.pendingEditSnapshot = null;
    updateUndoRedoButtons();
}

export function performUndo() {
    commitUndoEdit();
    if (!studioState.undoStack.length) return;
    if (studioState.testing) toggleStudioTest();
    studioState.redoStack.push(captureUndoStateString());
    const prev = JSON.parse(studioState.undoStack.pop());
    studioState.project = normalizeProjectStructure(prev.project);
    studioState.selectedSpriteId = prev.selectedSpriteId;
    const titleEl = document.getElementById("studio-game-title");
    if (titleEl && studioState.project.title) titleEl.value = studioState.project.title;
    syncStudioHeaderControls();
    renderStudioAll();
    updateUndoRedoButtons();
    showToast("Действие отменено", "UNDO");
}

export function performRedo() {
    commitUndoEdit();
    if (!studioState.redoStack.length) return;
    if (studioState.testing) toggleStudioTest();
    studioState.undoStack.push(captureUndoStateString());
    const next = JSON.parse(studioState.redoStack.pop());
    studioState.project = normalizeProjectStructure(next.project);
    studioState.selectedSpriteId = next.selectedSpriteId;
    const titleEl = document.getElementById("studio-game-title");
    if (titleEl && studioState.project.title) titleEl.value = studioState.project.title;
    syncStudioHeaderControls();
    renderStudioAll();
    updateUndoRedoButtons();
    showToast("Действие возвращено", "REDO");
}

export function updateUndoRedoButtons() {
    const u = document.getElementById("btn-undo");
    const r = document.getElementById("btn-redo");
    const uc = document.getElementById("undo-count-badge");
    const rc = document.getElementById("redo-count-badge");
    if (u) u.disabled = studioState.undoStack.length === 0;
    if (r) r.disabled = studioState.redoStack.length === 0;
    if (uc) uc.textContent = studioState.undoStack.length ? String(studioState.undoStack.length) : "";
    if (rc) rc.textContent = studioState.redoStack.length ? String(studioState.redoStack.length) : "";
}

/* ============================================================================
 * 4. ДОСТУП К АКТИВНОЙ СЦЕНЕ, СПРАЙТУ И АССЕТАМ ПРОЕКТА
 * ============================================================================ */

export function getActiveScene() {
    return studioState.project.scenes.find(s => s.id === studioState.project.activeSceneId)
        || studioState.project.scenes[0];
}

export function getSelectedSprite() {
    const sc = getActiveScene();
    return sc.sprites.find(s => s.id === studioState.selectedSpriteId) || sc.sprites[0];
}

export function selectStudioSprite(spriteId) {
    studioState.selectedSpriteId = spriteId;
    renderStudioAll();
}

export function upsertProjectAsset(asset) {
    if (!asset || !asset.id) return;
    if (!Array.isArray(studioState.project.assets)) studioState.project.assets = [];
    const idx = studioState.project.assets.findIndex(a => a.id === asset.id);
    if (idx >= 0) {
        studioState.project.assets[idx] = asset;
    } else {
        studioState.project.assets.push(asset);
    }
    invalidatePixelAssetCache(asset.id);
}

/* ============================================================================
 * 5. УПРАВЛЕНИЕ МУЛЬТИСЦЕНАМИ
 * ============================================================================ */

export function switchStudioScene(sceneId) {
    if (studioState.testing) toggleStudioTest();
    const found = studioState.project.scenes.find(s => s.id === sceneId);
    if (!found) return;
    studioState.project.activeSceneId = found.id;
    studioState.selectedSpriteId = found.sprites[0]?.id || null;
    studioState.editorCamera = { x: (found.width || 800) / 2, y: (found.height || 500) / 2, zoom: 1 };
    syncStudioHeaderControls();
    renderStudioAll();
}

export function addNewScene() {
    if (studioState.testing) toggleStudioTest();
    pushUndoSnapshot();
    const num = studioState.project.scenes.length + 1;
    const newId = uid();
    const currentSc = getActiveScene();
    const carriedSprites = currentSc.sprites
        .filter(s => s.persistAcrossScenes || s.persistent)
        .map(s => ({
            ...JSON.parse(JSON.stringify(s)),
            id: uid(),
            x: 160,
            y: 250,
            stacks: [
                {
                    id: uid(),
                    x: 18,
                    y: 18,
                    blocks: [
                        {
                            id: uid(),
                            type: "when_scene_enter",
                            children: [
                                { id: uid(), type: "say", text: `Комната ${num}!`, sec: 2 }
                            ]
                        }
                    ]
                }
            ]
        }));

    const sc = {
        id: newId,
        name: `Комната ${num}`,
        worldMode: currentSc.worldMode || "bounded",
        width: currentSc.width || 800,
        height: currentSc.height || 500,
        bgTheme: currentSc.bgTheme || "cyber-grid",
        bgAssetId: currentSc.bgAssetId || "",
        bgMode: currentSc.bgMode || "stretch",
        showGrid: true,
        camera: normalizeCameraConfig({ target: carriedSprites[0]?.name || "none", smooth: 0.15, zoom: 100 }),
        sprites: carriedSprites.length ? carriedSprites : [normalizeSpriteEntity({
            id: uid(),
            name: "Объект_1",
            kind: "pixel",
            assetId: "px-fox-hero",
            color: "#38bdf8",
            x: 400,
            y: 250,
            size: 52,
            width: 52,
            height: 52,
            rotation: 0,
            physics: "free",
            visible: true,
            persistAcrossScenes: false,
            stacks: []
        })]
    };
    studioState.project.scenes.push(sc);
    switchStudioScene(newId);
    showToast(`Создана «Комната ${num}»`, "СЦЕНА");
}

export function duplicateActiveScene() {
    if (studioState.testing) toggleStudioTest();
    pushUndoSnapshot();
    const cur = getActiveScene();
    const copy = JSON.parse(JSON.stringify(cur));
    copy.id = uid();
    copy.name = cur.name + " (копия)";
    copy.sprites.forEach(sp => {
        sp.id = uid();
        sp.stacks.forEach(st => {
            st.id = uid();
            reassignTreeIds(st.blocks);
        });
    });
    studioState.project.scenes.push(copy);
    switchStudioScene(copy.id);
    showToast(`Сцена «${cur.name}» продублирована`, "КОПИЯ");
}

export function moveActiveScene(dir) {
    const idx = studioState.project.scenes.findIndex(s => s.id === studioState.project.activeSceneId);
    const target = idx + dir;
    if (target < 0 || target >= studioState.project.scenes.length) return;
    pushUndoSnapshot();
    const [item] = studioState.project.scenes.splice(idx, 1);
    studioState.project.scenes.splice(target, 0, item);
    renderStudioRightAndLeft();
}

export function openRenameSceneModal() {
    document.getElementById("rename-scene-input").value = getActiveScene().name;
    const m = document.getElementById("rename-scene-modal");
    m.classList.remove("hidden");
    m.classList.add("flex");
}

export function closeRenameSceneModal() {
    const m = document.getElementById("rename-scene-modal");
    m.classList.add("hidden");
    m.classList.remove("flex");
}

export function confirmRenameScene() {
    const val = document.getElementById("rename-scene-input").value.trim();
    if (val) {
        pushUndoSnapshot();
        getActiveScene().name = val;
        renderStudioAll();
    }
    closeRenameSceneModal();
}

export function deleteActiveScene() {
    if (studioState.project.scenes.length <= 1) return;
    if (studioState.testing) toggleStudioTest();
    pushUndoSnapshot();
    const idx = studioState.project.scenes.findIndex(s => s.id === studioState.project.activeSceneId);
    studioState.project.scenes.splice(idx, 1);
    switchStudioScene(studioState.project.scenes[Math.max(0, idx - 1)].id);
    showToast("Сцена удалена");
}

/* ============================================================================
 * 6. УПРАВЛЕНИЕ КАМЕРОЙ СЦЕНЫ В РЕЖИМЕ РЕДАКТИРОВАНИЯ (PAN / ZOOM / RESET / FIT)
 * ============================================================================ */

export function setStageTool(tool) {
    studioState.stageTool = tool === "pan" ? "pan" : "select";
    syncStageHudUI();
}

export function syncStageHudUI() {
    const btnSel = document.getElementById("btn-stage-tool-select");
    const btnPan = document.getElementById("btn-stage-tool-pan");
    const zoomLbl = document.getElementById("stage-zoom-label");
    const canvas = document.getElementById("studio-canvas");

    if (btnSel) {
        const active = studioState.stageTool === "select" && !studioState.spacePanHeld;
        btnSel.classList.toggle("bg-sky-500", active);
        btnSel.classList.toggle("text-slate-950", active);
        btnSel.classList.toggle("text-zinc-300", !active);
    }
    if (btnPan) {
        const active = studioState.stageTool === "pan" || studioState.spacePanHeld;
        btnPan.classList.toggle("bg-sky-500", active);
        btnPan.classList.toggle("text-slate-950", active);
        btnPan.classList.toggle("text-zinc-300", !active);
    }
    if (zoomLbl) {
        zoomLbl.textContent = `${Math.round(studioState.editorCamera.zoom * 100)}%`;
    }
    if (canvas && !studioState.testing) {
        canvas.style.cursor = (studioState.stageTool === "pan" || studioState.spacePanHeld) ? "grab" : "default";
    }
}

export function zoomStudioCamera(delta, anchorWorld = null) {
    const prevZoom = studioState.editorCamera.zoom;
    const nextZoom = Math.max(0.25, Math.min(3, Number((prevZoom + delta).toFixed(2))));
    if (nextZoom === prevZoom) return;
    if (anchorWorld) {
        const ratio = prevZoom / nextZoom;
        studioState.editorCamera.x = anchorWorld.x + (studioState.editorCamera.x - anchorWorld.x) * ratio;
        studioState.editorCamera.y = anchorWorld.y + (studioState.editorCamera.y - anchorWorld.y) * ratio;
    }
    studioState.editorCamera.zoom = nextZoom;
    syncStageHudUI();
    if (!studioState.testing) drawStudioEditorFrame();
}

export function resetStudioCamera() {
    const sc = getActiveScene();
    studioState.editorCamera = {
        x: (sc.width || 800) / 2,
        y: (sc.height || 500) / 2,
        zoom: 1
    };
    syncStageHudUI();
    if (!studioState.testing) drawStudioEditorFrame();
}

export function fitStudioCameraToScene() {
    const sc = getActiveScene();
    const w = sc.width || 800;
    const h = sc.height || 500;
    const fitZoom = Math.max(0.25, Math.min(1.5, Math.min(760 / w, 460 / h)));
    studioState.editorCamera = {
        x: w / 2,
        y: h / 2,
        zoom: Number(fitZoom.toFixed(2))
    };
    syncStageHudUI();
    if (!studioState.testing) drawStudioEditorFrame();
}

/* ============================================================================
 * 7. ГИБКИЙ РАЗМЕР ПОЛОТНА, НАСТРОЙКИ ИГРОВОЙ КАМЕРЫ И ФОНА
 * ============================================================================ */

export function applyCanvasSizePreset(val) {
    if (val === "custom") return;
    const [w, h] = val.split("x").map(Number);
    if (!w || !h) return;
    pushUndoSnapshot();
    updateSceneDimensions(w, h);
}

export function updateSceneDimensions(newW, newH) {
    const sc = getActiveScene();
    if (newW !== null && !isNaN(newW)) sc.width = Math.max(320, Math.min(4000, newW));
    if (newH !== null && !isNaN(newH)) sc.height = Math.max(320, Math.min(4000, newH));

    const wEl = document.getElementById("st-world-w");
    const hEl = document.getElementById("st-world-h");
    const badge = document.getElementById("st-world-size-badge");
    const presetSel = document.getElementById("st-size-preset");

    if (wEl) wEl.value = sc.width;
    if (hEl) hEl.value = sc.height;
    if (badge) badge.textContent = `${sc.width}×${sc.height}`;
    if (presetSel) {
        const presetKey = `${sc.width}x${sc.height}`;
        const hasOpt = Array.from(presetSel.options).some(o => o.value === presetKey);
        presetSel.value = hasOpt ? presetKey : "custom";
    }

    if (!studioState.testing) drawStudioEditorFrame();
}

export function updateSceneCameraProp(prop, val) {
    const sc = getActiveScene();
    sc.camera = normalizeCameraConfig({ ...sc.camera, [prop]: val });
    if (!studioState.testing) drawStudioEditorFrame();
}

export function updateSceneProp(prop, val) {
    const sc = getActiveScene();
    sc[prop] = val;
    if (!studioState.testing) drawStudioEditorFrame();
}

export function syncStudioHeaderControls() {
    const sc = getActiveScene();
    sc.camera = normalizeCameraConfig(sc.camera);
    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
    const setChk = (id, v) => { const el = document.getElementById(id); if (el) el.checked = Boolean(v); };

    setVal("st-world-mode", sc.worldMode);
    setVal("st-bg-theme", sc.bgTheme);
    setVal("st-bg-mode", sc.bgMode || "stretch");
    setChk("st-grid-toggle", sc.showGrid);
    setVal("st-cam-smooth", sc.camera.smooth);
    setVal("st-cam-zoom", sc.camera.zoom);
    setVal("st-cam-offset-x", sc.camera.offsetX);
    setVal("st-cam-offset-y", sc.camera.offsetY);
    setVal("st-cam-deadzone", sc.camera.deadzone);
    setChk("st-cam-clamp", sc.camera.clampToBounds);
    updateSceneDimensions(sc.width, sc.height);
    syncStageHudUI();
}

export function openSelectedSpriteInPixelEditor() {
    const sp = getSelectedSprite();
    if (!sp) return;
    const assetId = sp.kind === "texture" ? (sp.textureId || "tx-cyber-brick") : (sp.assetId || "px-fox-hero");
    studioCallbacks.openPixelEditorForAsset(assetId, { type: "sprite", spriteId: sp.id });
}

export function openSceneBgInPixelEditor() {
    const sc = getActiveScene();
    studioCallbacks.openPixelEditorForAsset(sc.bgAssetId || "bg-starfield-nebula", { type: "background" });
}

/* ============================================================================
 * 8. ВКЛАДКИ СЦЕН, СПИСОК СПРАЙТОВ И ИНСПЕКТОР (W×H + ПИКСЕЛЬНЫЕ АССЕТЫ)
 * ============================================================================ */

export function renderStudioRightAndLeft() {
    const sc = getActiveScene();
    const activeIdx = studioState.project.scenes.findIndex(s => s.id === sc.id);
    const counterEl = document.getElementById("st-scene-counter");
    const delScBtn = document.getElementById("btn-del-scene");
    const varsBadge = document.getElementById("vars-count-badge");

    if (counterEl) counterEl.textContent = `${activeIdx + 1} / ${studioState.project.scenes.length}`;
    if (delScBtn) delScBtn.disabled = studioState.project.scenes.length <= 1;
    if (varsBadge) varsBadge.textContent = studioState.project.variables.length;

    const tabsBox = document.getElementById("st-scenes-tabs");
    if (tabsBox) {
        tabsBox.innerHTML = studioState.project.scenes.map((sceneItem, idx) => {
            const isAct = sceneItem.id === sc.id;
            return `
            <button type="button" onclick="switchStudioScene('${sceneItem.id}')"
                    class="px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 transition-all ${isAct ? 'bg-white text-slate-950 shadow' : 'bg-white/5 text-zinc-300 hover:bg-white/15 border border-white/10'}">
                <span class="text-[10px] opacity-65 font-mono">#${idx + 1}</span>
                <span>${escapeHtml(sceneItem.name)}</span>
                <span class="text-[9.5px] font-mono opacity-60">${sceneItem.width}×${sceneItem.height}</span>
            </button>`;
        }).join("");
    }

    const camSel = document.getElementById("st-cam-target");
    if (camSel) {
        camSel.innerHTML = `<option value="none">Нет привязки</option>` + sc.sprites.map(s =>
            `<option value="${escapeHtml(s.name)}" ${sc.camera.target === s.name ? "selected" : ""}>${escapeHtml(s.name)}</option>`
        ).join("");
    }

    const allAssets = getAllAvailablePixelAssets();
    const bgAssets = allAssets.filter(a => a.category === "background" || a.category === "texture");
    const bgSel = document.getElementById("st-bg-asset");
    if (bgSel) {
        bgSel.innerHTML = `<option value="">Градиент темы (без картинки)</option>` + bgAssets.map(a =>
            `<option value="${escapeHtml(a.id)}" ${sc.bgAssetId === a.id ? "selected" : ""}>${escapeHtml(a.name)} (${a.width}×${a.height})</option>`
        ).join("");
    }

    const spList = document.getElementById("st-sprites-list");
    if (spList) {
        spList.innerHTML = sc.sprites.map(sp => {
            const act = sp.id === studioState.selectedSpriteId;
            const isPersist = sp.persistAcrossScenes || sp.persistent;
            const previewAsset = sp.kind === "texture"
                ? findPixelAsset(sp.textureId, studioState.project.assets)
                : findPixelAsset(sp.assetId, studioState.project.assets);
            const thumbHtml = previewAsset
                ? `<img src="${getPixelAssetDataUrl(previewAsset)}" alt="" class="w-5 h-5 object-contain pixelated shrink-0">`
                : `<span class="w-4 h-4 rounded shrink-0 border border-white/25" style="background:${escapeHtml(sp.color || '#38bdf8')}"></span>`;
            return `
            <div onclick="selectStudioSprite('${sp.id}')" class="p-2 rounded-xl border cursor-pointer flex items-center justify-between gap-1.5 transition-all ${act ? 'bg-sky-500/20 border-sky-400 text-white' : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'}">
                <div class="flex items-center gap-2 min-w-0">
                    <div class="w-6 h-6 rounded-lg bg-black/40 border border-white/10 flex items-center justify-center shrink-0 overflow-hidden">${thumbHtml}</div>
                    <span class="text-xs font-semibold truncate">${escapeHtml(sp.name)}</span>
                    ${isPersist ? '<span title="Сквозной персонаж между сценами" class="text-[9px] font-mono px-1 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">SYNC</span>' : ""}
                </div>
                ${sc.sprites.length > 1 ? `<button type="button" onclick="event.stopPropagation(); deleteStudioSprite('${sp.id}')" class="text-zinc-400 hover:text-rose-400 text-xs px-1 shrink-0">✕</button>` : ""}
            </div>`;
        }).join("");
    }

    const sp = getSelectedSprite();
    const insp = document.getElementById("st-sprite-inspector");
    if (sp && insp) {
        normalizeSpriteEntity(sp);
        const dims = getSpriteDimensions(sp);
        const isPersist = Boolean(sp.persistAcrossScenes || sp.persistent);
        const spriteAssets = allAssets.filter(a => a.category === "sprite");
        const textureAssets = allAssets.filter(a => a.category === "texture" || a.category === "sprite");
        const activeAsset = sp.kind === "texture"
            ? findPixelAsset(sp.textureId, studioState.project.assets)
            : findPixelAsset(sp.assetId, studioState.project.assets);
        const previewUrl = activeAsset ? getPixelAssetDataUrl(activeAsset) : "";

        insp.innerHTML = `
        <div class="space-y-2.5">
            <div class="flex items-center gap-2.5 p-2 rounded-xl bg-black/35 border border-white/10">
                <div class="w-11 h-11 rounded-lg pixel-checker border border-white/15 flex items-center justify-center overflow-hidden shrink-0">
                    ${previewUrl
                        ? `<img src="${previewUrl}" alt="" class="w-9 h-9 object-contain pixelated">`
                        : `<div class="w-7 h-7 rounded" style="background:${escapeHtml(sp.color || '#38bdf8')}"></div>`}
                </div>
                <div class="min-w-0 flex-1">
                    <input type="text" value="${escapeHtml(sp.name)}"
                           onfocus="beginUndoEdit()" onblur="commitUndoEdit()"
                           oninput="updateSpProp('name', this.value)"
                           class="w-full bg-black/45 border border-white/15 rounded-lg px-2 py-1 text-xs font-semibold text-white">
                    <button type="button" onclick="openSelectedSpriteInPixelEditor()"
                            class="mt-1.5 w-full px-2 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/35 text-[10.5px] font-semibold text-sky-200 transition-colors">
                        Открыть в Пиксель-редакторе
                    </button>
                </div>
            </div>

            <div class="grid grid-cols-2 gap-1.5">
                <div>
                    <label class="text-[10px] text-zinc-400">Тип графики</label>
                    <select onchange="pushUndoSnapshot(); updateSpKind(this.value)" class="w-full bg-zinc-900 border border-white/15 rounded-lg px-2 py-1 text-[11px] text-white">
                        <option value="pixel" ${sp.kind === "pixel" ? "selected" : ""}>Пиксельный спрайт</option>
                        <option value="texture" ${sp.kind === "texture" ? "selected" : ""}>Тайловая текстура</option>
                        <option value="rect" ${sp.kind === "rect" ? "selected" : ""}>Прямоугольник</option>
                        <option value="circle" ${sp.kind === "circle" ? "selected" : ""}>Эллипс / Круг</option>
                    </select>
                </div>
                <div>
                    <label class="text-[10px] text-zinc-400">Физика</label>
                    <select onchange="pushUndoSnapshot(); updateSpProp('physics', this.value)" class="w-full bg-zinc-900 border border-white/15 rounded-lg px-2 py-1 text-[11px] text-white">
                        <option value="free" ${sp.physics === "free" ? "selected" : ""}>Свободная</option>
                        <option value="platformer" ${sp.physics === "platformer" ? "selected" : ""}>Платформер</option>
                        <option value="solid" ${sp.physics === "solid" ? "selected" : ""}>Твёрдая платформа</option>
                    </select>
                </div>

                ${sp.kind === "pixel" || sp.kind === "circle" ? `
                <div class="col-span-2">
                    <label class="text-[10px] text-zinc-400">Пиксельный спрайт</label>
                    <select onchange="pushUndoSnapshot(); updateSpProp('assetId', this.value); renderStudioRightAndLeft()" class="w-full bg-zinc-900 border border-white/15 rounded-lg px-2 py-1 text-[11px] text-white">
                        ${sp.kind === "circle" ? `<option value="" ${!sp.assetId ? "selected" : ""}>Без эмблемы</option>` : ""}
                        ${spriteAssets.map(a => `<option value="${escapeHtml(a.id)}" ${sp.assetId === a.id ? "selected" : ""}>${escapeHtml(a.name)} (${a.width}×${a.height})</option>`).join("")}
                    </select>
                </div>` : ""}

                ${sp.kind === "texture" ? `
                <div class="col-span-2 grid grid-cols-3 gap-1.5">
                    <div class="col-span-2">
                        <label class="text-[10px] text-zinc-400">Текстура (тайлинг)</label>
                        <select onchange="pushUndoSnapshot(); updateSpProp('textureId', this.value); renderStudioRightAndLeft()" class="w-full bg-zinc-900 border border-white/15 rounded-lg px-2 py-1 text-[11px] text-white">
                            ${textureAssets.map(a => `<option value="${escapeHtml(a.id)}" ${sp.textureId === a.id ? "selected" : ""}>${escapeHtml(a.name)}</option>`).join("")}
                        </select>
                    </div>
                    <div>
                        <label class="text-[10px] text-zinc-400">Масштаб тайла</label>
                        <input type="number" min="1" max="8" step="1" value="${sp.tileScale || 2}"
                               onfocus="beginUndoEdit()" onblur="commitUndoEdit()"
                               oninput="updateSpProp('tileScale', Math.max(1, Math.min(8, Number(this.value) || 2)))"
                               class="w-full bg-black/40 border border-white/15 rounded-lg px-2 py-1 text-xs font-mono text-white">
                    </div>
                </div>` : ""}

                ${sp.kind === "rect" || sp.kind === "circle" ? `
                <div class="col-span-2 flex items-center justify-between gap-2 bg-white/5 px-2.5 py-1.5 rounded-lg border border-white/10">
                    <span class="text-[11px] text-zinc-300">Цвет заливки</span>
                    <input type="color" value="${escapeHtml(sp.color || '#38bdf8')}"
                           onfocus="beginUndoEdit()" onblur="commitUndoEdit()"
                           oninput="updateSpProp('color', this.value)"
                           class="w-8 h-6 bg-transparent border-0 cursor-pointer">
                </div>` : ""}

                <div>
                    <label class="text-[10px] text-zinc-400">Позиция X</label>
                    <input type="number" value="${Math.round(sp.x)}"
                           onfocus="beginUndoEdit()" onblur="commitUndoEdit()"
                           oninput="updateSpProp('x', Number(this.value))"
                           class="w-full bg-black/40 border border-white/15 rounded-lg px-2 py-1 text-xs font-mono text-white">
                </div>
                <div>
                    <label class="text-[10px] text-zinc-400">Позиция Y</label>
                    <input type="number" value="${Math.round(sp.y)}"
                           onfocus="beginUndoEdit()" onblur="commitUndoEdit()"
                           oninput="updateSpProp('y', Number(this.value))"
                           class="w-full bg-black/40 border border-white/15 rounded-lg px-2 py-1 text-xs font-mono text-white">
                </div>

                <!-- Независимое масштабирование по осям X (Width) и Y (Height) -->
                <div>
                    <label class="text-[10px] text-sky-300 font-semibold">Ширина (W)</label>
                    <input type="number" min="8" max="2000" value="${Math.round(dims.w)}"
                           onfocus="beginUndoEdit()" onblur="commitUndoEdit()"
                           oninput="updateSpDimension('width', Number(this.value))"
                           class="w-full bg-black/40 border border-sky-400/35 rounded-lg px-2 py-1 text-xs font-mono text-white">
                </div>
                <div>
                    <label class="text-[10px] text-purple-300 font-semibold">Высота (H)</label>
                    <input type="number" min="8" max="2000" value="${Math.round(dims.h)}"
                           onfocus="beginUndoEdit()" onblur="commitUndoEdit()"
                           oninput="updateSpDimension('height', Number(this.value))"
                           class="w-full bg-black/40 border border-purple-400/35 rounded-lg px-2 py-1 text-xs font-mono text-white">
                </div>

                <div class="col-span-2 flex items-center justify-between gap-1 pt-0.5">
                    <label class="flex items-center gap-1.5 text-[10.5px] text-zinc-300 cursor-pointer">
                        <input type="checkbox" ${sp.lockAspect ? "checked" : ""} onchange="pushUndoSnapshot(); updateSpProp('lockAspect', this.checked)" class="accent-sky-400">
                        <span>Сохранять пропорции</span>
                    </label>
                    <div class="flex items-center gap-1">
                        <button type="button" onclick="scaleSelectedSpriteUniform(0.9)" class="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] font-mono text-zinc-200">-10%</button>
                        <button type="button" onclick="scaleSelectedSpriteUniform(1.1)" class="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] font-mono text-zinc-200">+10%</button>
                    </div>
                </div>

                <div>
                    <label class="text-[10px] text-zinc-400">Поворот (°)</label>
                    <input type="number" value="${Math.round(sp.rotation || 0)}"
                           onfocus="beginUndoEdit()" onblur="commitUndoEdit()"
                           oninput="updateSpProp('rotation', Number(this.value))"
                           class="w-full bg-black/40 border border-white/15 rounded-lg px-2 py-1 text-xs font-mono text-white">
                </div>
                <div class="flex items-end pb-1">
                    <label class="flex items-center gap-1.5 text-[11px] text-zinc-300 cursor-pointer">
                        <input type="checkbox" ${sp.visible ? "checked" : ""} onchange="pushUndoSnapshot(); updateSpProp('visible', this.checked)" class="accent-sky-400">
                        <span>Видимый</span>
                    </label>
                </div>

                <div class="col-span-2 pt-1.5 border-t border-white/10">
                    <label class="flex items-center gap-1.5 text-[11px] text-emerald-300 cursor-pointer">
                        <input type="checkbox" ${isPersist ? "checked" : ""} onchange="pushUndoSnapshot(); updateSpProp('persistAcrossScenes', this.checked)" class="accent-emerald-400">
                        <span>Переносить между сценами (скин, W×H, статы)</span>
                    </label>
                </div>
            </div>
        </div>`;
    }
}

export function updateSpKind(nextKind) {
    const sp = getSelectedSprite();
    if (!sp) return;
    sp.kind = nextKind;
    if (nextKind === "texture" && !sp.textureId) sp.textureId = "tx-cyber-brick";
    if (nextKind === "pixel" && !sp.assetId) sp.assetId = "px-fox-hero";
    if (nextKind === "texture" || nextKind === "rect") sp.lockAspect = false;
    renderStudioRightAndLeft();
    if (!studioState.testing) drawStudioEditorFrame();
}

export function updateSpDimension(axis, rawVal) {
    const sp = getSelectedSprite();
    if (!sp) return;
    const val = Math.max(8, Math.min(2000, Math.round(Number(rawVal) || 8)));
    const prevW = Math.max(8, sp.width || sp.size || 48);
    const prevH = Math.max(8, sp.height || sp.size || 48);

    if (axis === "width") {
        sp.width = val;
        if (sp.lockAspect) {
            sp.height = Math.max(8, Math.min(2000, Math.round(val * (prevH / prevW))));
        }
    } else {
        sp.height = val;
        if (sp.lockAspect) {
            sp.width = Math.max(8, Math.min(2000, Math.round(val * (prevW / prevH))));
        }
    }
    sp.size = Math.round((sp.width + sp.height) / 2);
    if (!studioState.testing) drawStudioEditorFrame();
}

export function scaleSelectedSpriteUniform(factor) {
    const sp = getSelectedSprite();
    if (!sp) return;
    pushUndoSnapshot();
    const { w, h } = getSpriteDimensions(sp);
    sp.width = Math.max(8, Math.min(2000, Math.round(w * factor)));
    sp.height = Math.max(8, Math.min(2000, Math.round(h * factor)));
    sp.size = Math.round((sp.width + sp.height) / 2);
    renderStudioRightAndLeft();
    if (!studioState.testing) drawStudioEditorFrame();
}

export function updateSpProp(prop, val) {
    const sp = getSelectedSprite();
    if (!sp) return;
    sp[prop] = val;
    if (prop === "name") renderStudioRightAndLeft();
    if (!studioState.testing) drawStudioEditorFrame();
}

export function deleteStudioSprite(id) {
    const sc = getActiveScene();
    if (sc.sprites.length <= 1) return;
    pushUndoSnapshot();
    sc.sprites = sc.sprites.filter(s => s.id !== id);
    if (studioState.selectedSpriteId === id) studioState.selectedSpriteId = sc.sprites[0].id;
    renderStudioAll();
}

/* ============================================================================
 * 9. ХОЛСТ РЕДАКТОРА, ПРЕВЬЮ КАМЕРЫ С OFFSET И ИНТЕРАКТИВНЫЕ РУЧКИ W×H
 * ============================================================================ */

export function drawStudioEditorFrame() {
    const canvas = document.getElementById("studio-canvas");
    if (!canvas) return;
    const sc = getActiveScene();
    const ctx = canvas.getContext("2d");
    const zoom = studioState.editorCamera.zoom || 1;
    const bgAsset = sc.bgAssetId ? findPixelAsset(sc.bgAssetId, studioState.project.assets) : null;

    ctx.save();
    drawStageBackground(ctx, 800, 500, sc.bgTheme, sc.worldMode === "infinite" ? bgAsset : null, sc.bgMode);
    ctx.translate(400, 250);
    ctx.scale(zoom, zoom);
    ctx.translate(-studioState.editorCamera.x, -studioState.editorCamera.y);

    if (sc.worldMode === "bounded" && bgAsset) {
        drawStageBackground(ctx, sc.width || 800, sc.height || 500, sc.bgTheme, bgAsset, sc.bgMode);
    }

    if (sc.showGrid) {
        drawInfiniteWorldGrid(ctx, { x: studioState.editorCamera.x, y: studioState.editorCamera.y, zoom }, 800, 500, sc.bgTheme);
    }
    if (sc.worldMode === "bounded") {
        ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
        ctx.lineWidth = 2.5 / zoom;
        ctx.strokeRect(0, 0, sc.width || 800, sc.height || 500);
    }

    sc.sprites.forEach(sp => {
        if (sp.visible) {
            const isSel = sp.id === studioState.selectedSpriteId;
            drawSpriteEntity(ctx, sp, isSel, studioState.project.assets, isSel, zoom);
        }
    });

    // Визуальный ориентир игровой камеры со смещением Offset X / Offset Y
    if (sc.camera && sc.camera.target && sc.camera.target !== "none") {
        const targetSp = sc.sprites.find(s => s.name === sc.camera.target);
        if (targetSp) {
            const cx = targetSp.x + (sc.camera.offsetX || 0);
            const cy = targetSp.y + (sc.camera.offsetY || 0);
            const gameZoom = Math.max(0.25, (Number(sc.camera.zoom) || 100) / 100);
            const frameW = 800 / gameZoom;
            const frameH = 500 / gameZoom;

            ctx.save();
            ctx.strokeStyle = "rgba(34, 211, 238, 0.45)";
            ctx.lineWidth = 1.5 / zoom;
            ctx.setLineDash([7 / zoom, 5 / zoom]);
            ctx.strokeRect(cx - frameW / 2, cy - frameH / 2, frameW, frameH);

            if (sc.camera.offsetX || sc.camera.offsetY) {
                ctx.beginPath();
                ctx.moveTo(targetSp.x, targetSp.y);
                ctx.lineTo(cx, cy);
                ctx.stroke();
            }
            ctx.setLineDash([]);
            ctx.fillStyle = "#22d3ee";
            ctx.beginPath();
            ctx.arc(cx, cy, 4 / zoom, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
    }

    ctx.restore();

    const initGlobals = {};
    studioState.project.variables.forEach(v => { initGlobals[v.name] = v.value; });
    drawHudVariables(ctx, studioState.project.variables, initGlobals);
    updateWatchersPanel(initGlobals, 0, { x: studioState.editorCamera.x, y: studioState.editorCamera.y, zoom }, sc);
}

export function updateWatchersPanel(varsObj, clonesCount = 0, cam = null, activeSc = null) {
    const box = document.getElementById("studio-watchers-content");
    const clBadge = document.getElementById("dbg-clones-badge");
    const scBadge = document.getElementById("dbg-scene-badge");
    const camBadge = document.getElementById("dbg-cam-coords");
    const sc = activeSc || getActiveScene();

    if (clBadge) clBadge.textContent = `Клонов: ${clonesCount}`;
    if (scBadge && sc) scBadge.textContent = `Сцена: ${sc.name} (${sc.width}×${sc.height})`;
    if (camBadge && cam) camBadge.textContent = `Камера: X:${Math.round(cam.x)} Y:${Math.round(cam.y)} · ${Math.round(cam.zoom * 100)}%`;

    if (!box) return;
    box.innerHTML = studioState.project.variables.map(v => {
        const val = varsObj[v.name] !== undefined ? varsObj[v.name] : v.value;
        return `<div class="flex justify-between font-mono text-[11px] bg-white/5 px-2.5 py-1 rounded-lg">
            <span class="text-zinc-300">${escapeHtml(v.name)} <span class="text-zinc-500">[${v.type}]</span></span>
            <span class="text-sky-400 font-bold truncate max-w-[130px]">${Array.isArray(val) ? JSON.stringify(val) : String(val)}</span>
        </div>`;
    }).join("") || `<span class="text-zinc-500 text-[11px]">Переменные не созданы</span>`;
}

export function toggleDebuggerPanel() {
    const card = document.getElementById("live-debugger-card");
    if (card) card.classList.toggle("hidden");
}

export function initStudioCanvasControls() {
    const canvas = document.getElementById("studio-canvas");
    if (!canvas) return;
    let dragSp = null;
    let dragOffset = { x: 0, y: 0 };
    let resizeState = null; // { sp, handleId, startLeft, startRight, startTop, startBottom, aspect }
    let panCam = false;
    let lastPtr = { x: 0, y: 0 };

    const toWorld = (e) => {
        const r = canvas.getBoundingClientRect();
        const sx = ((e.clientX - r.left) / r.width) * 800;
        const sy = ((e.clientY - r.top) / r.height) * 500;
        const zoom = studioState.editorCamera.zoom || 1;
        return {
            x: (sx - 400) / zoom + studioState.editorCamera.x,
            y: (sy - 250) / zoom + studioState.editorCamera.y,
            sx,
            sy
        };
    };

    const hitTestResizeHandle = (sp, worldPt) => {
        if (!sp || !sp.visible) return null;
        const zoom = studioState.editorCamera.zoom || 1;
        const { w, h } = getSpriteDimensions(sp);
        const pad = 6 / Math.max(0.3, zoom);
        const rad = -((sp.rotation || 0) * Math.PI) / 180;
        const rx = worldPt.x - sp.x;
        const ry = worldPt.y - sp.y;
        const lx = rx * Math.cos(rad) - ry * Math.sin(rad);
        const ly = rx * Math.sin(rad) + ry * Math.cos(rad);
        const hitR = 9 / Math.max(0.3, zoom);

        const handles = getResizeHandleOffsets(w + pad * 2, h + pad * 2);
        for (const hPt of handles) {
            if (Math.abs(lx - hPt.dx) <= hitR && Math.abs(ly - hPt.dy) <= hitR) {
                return hPt.id;
            }
        }
        return null;
    };

    const cursorForHandle = (hid) => {
        const map = {
            nw: "nwse-resize", se: "nwse-resize",
            ne: "nesw-resize", sw: "nesw-resize",
            n: "ns-resize", s: "ns-resize",
            e: "ew-resize", w: "ew-resize"
        };
        return map[hid] || "default";
    };

    canvas.addEventListener("contextmenu", e => e.preventDefault());

    canvas.addEventListener("wheel", (e) => {
        if (studioState.testing) return;
        e.preventDefault();
        const p = toWorld(e);
        const step = e.deltaY < 0 ? 0.12 : -0.12;
        zoomStudioCamera(step, p);
    }, { passive: false });

    canvas.addEventListener("pointerdown", (e) => {
        if (studioState.testing) return;
        const sc = getActiveScene();
        const p = toWorld(e);
        lastPtr = { x: p.sx, y: p.sy };

        const wantPan = studioState.stageTool === "pan"
            || studioState.spacePanHeld
            || e.button === 1
            || e.button === 2
            || e.shiftKey;

        if (wantPan) {
            panCam = true;
            canvas.style.cursor = "grabbing";
            return;
        }

        // 1. Проверяем захват ручек масштабирования выбранного спрайта (независимые оси W×H)
        const selectedSp = getSelectedSprite();
        if (selectedSp) {
            const handleId = hitTestResizeHandle(selectedSp, p);
            if (handleId) {
                beginUndoEdit();
                const dims = getSpriteDimensions(selectedSp);
                resizeState = {
                    sp: selectedSp,
                    handleId,
                    startLeft: selectedSp.x - dims.w / 2,
                    startRight: selectedSp.x + dims.w / 2,
                    startTop: selectedSp.y - dims.h / 2,
                    startBottom: selectedSp.y + dims.h / 2,
                    aspect: dims.w / Math.max(1, dims.h)
                };
                return;
            }
        }

        // 2. Проверяем попадание по телу спрайта (с учётом реальных width × height)
        for (let i = sc.sprites.length - 1; i >= 0; i--) {
            const sp = sc.sprites[i];
            if (!sp.visible) continue;
            const { w, h } = getSpriteDimensions(sp);
            const hitX = Math.max(16, w * 0.5);
            const hitY = Math.max(16, h * 0.5);
            if (Math.abs(p.x - sp.x) <= hitX && Math.abs(p.y - sp.y) <= hitY) {
                beginUndoEdit();
                dragSp = sp;
                dragOffset = { x: p.x - sp.x, y: p.y - sp.y };
                studioState.selectedSpriteId = sp.id;
                renderStudioAll();
                return;
            }
        }
    });

    canvas.addEventListener("pointermove", (e) => {
        const p = toWorld(e);
        const coordsEl = document.getElementById("st-cursor-coords");
        if (coordsEl) coordsEl.textContent = `X:${Math.round(p.x)} Y:${Math.round(p.y)}`;
        if (studioState.testing) return;

        if (panCam) {
            const zoom = studioState.editorCamera.zoom || 1;
            studioState.editorCamera.x -= (p.sx - lastPtr.x) / zoom;
            studioState.editorCamera.y -= (p.sy - lastPtr.y) / zoom;
            lastPtr = { x: p.sx, y: p.sy };
            drawStudioEditorFrame();
            return;
        }

        if (resizeState) {
            const { sp, handleId, startLeft, startRight, startTop, startBottom, aspect } = resizeState;
            let left = startLeft;
            let right = startRight;
            let top = startTop;
            let bottom = startBottom;
            const minSz = 12;

            if (handleId.includes("e")) right = Math.max(left + minSz, p.x);
            if (handleId.includes("w")) left = Math.min(right - minSz, p.x);
            if (handleId.includes("s")) bottom = Math.max(top + minSz, p.y);
            if (handleId.includes("n")) top = Math.min(bottom - minSz, p.y);

            let newW = Math.max(minSz, Math.min(2000, right - left));
            let newH = Math.max(minSz, Math.min(2000, bottom - top));

            const isCorner = handleId.length === 2;
            if (isCorner && (sp.lockAspect || e.shiftKey)) {
                newH = Math.max(minSz, newW / Math.max(0.1, aspect));
                if (handleId.includes("n")) top = bottom - newH;
                else bottom = top + newH;
            }

            sp.width = Math.round(newW);
            sp.height = Math.round(newH);
            sp.size = Math.round((sp.width + sp.height) / 2);
            sp.x = Math.round((left + right) / 2);
            sp.y = Math.round((top + bottom) / 2);
            renderStudioRightAndLeft();
            drawStudioEditorFrame();
            return;
        }

        if (dragSp) {
            dragSp.x = Math.round(p.x - dragOffset.x);
            dragSp.y = Math.round(p.y - dragOffset.y);
            renderStudioRightAndLeft();
            drawStudioEditorFrame();
            return;
        }

        // Курсор при наведении на ручки выбранного спрайта
        if (studioState.stageTool === "pan" || studioState.spacePanHeld) {
            canvas.style.cursor = "grab";
        } else {
            const hit = hitTestResizeHandle(getSelectedSprite(), p);
            canvas.style.cursor = hit ? cursorForHandle(hit) : "default";
        }
    });

    window.addEventListener("pointerup", () => {
        if (dragSp || resizeState) {
            commitUndoEdit();
        }
        dragSp = null;
        resizeState = null;
        if (panCam) {
            panCam = false;
            syncStageHudUI();
        }
    });

    // Пробел (удержание) временно включает режим "Рука" для панорамирования сцены
    window.addEventListener("keydown", (e) => {
        if (studioState.testing) return;
        if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
        const studioView = document.getElementById("view-studio");
        if (!studioView || studioView.classList.contains("hidden")) return;
        if (e.code === "Space" && !studioState.spacePanHeld) {
            e.preventDefault();
            studioState.spacePanHeld = true;
            syncStageHudUI();
        }
    });

    window.addEventListener("keyup", (e) => {
        if (e.code === "Space" && studioState.spacePanHeld) {
            studioState.spacePanHeld = false;
            syncStageHudUI();
        }
    });
}

export function toggleStudioTest() {
    const btn = document.getElementById("st-play-toggle");
    const statusText = document.getElementById("st-status-text");
    const fpsBadge = document.getElementById("st-fps-badge");
    const canvas = document.getElementById("studio-canvas");

    if (!studioState.testing) {
        commitUndoEdit();
        studioState.testing = true;
        if (btn) {
            btn.textContent = "Стоп";
            btn.className = "px-4 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-xs transition-all flex items-center gap-1.5 shadow-lg";
        }
        if (statusText) statusText.textContent = "Тест запущен";
        if (fpsBadge) fpsBadge.classList.remove("hidden");

        studioState.testEngine = new ScratchGameEngine(canvas, studioState.project, {
            onDebugTick: ({ vars, fps, clones, cam, scene }) => {
                if (fpsBadge) fpsBadge.textContent = `${fps} FPS`;
                updateWatchersPanel(vars, clones, cam, scene);
            },
            onChoiceShow: (prompt, optA, optB, cb) => {
                const ov = document.getElementById("studio-choice-overlay");
                document.getElementById("studio-choice-prompt").textContent = prompt;
                const bA = document.getElementById("studio-choice-btn-a");
                const bB = document.getElementById("studio-choice-btn-b");
                bA.textContent = optA;
                bB.textContent = optB;
                ov.classList.remove("hidden");
                bA.onclick = () => { ov.classList.add("hidden"); cb("A"); };
                bB.onclick = () => { ov.classList.add("hidden"); cb("B"); };
            },
            onChoiceHide: () => document.getElementById("studio-choice-overlay")?.classList.add("hidden")
        });
        studioState.testEngine.start();
    } else {
        studioState.testing = false;
        if (studioState.testEngine) {
            studioState.testEngine.destroy();
            studioState.testEngine = null;
        }
        if (btn) {
            btn.textContent = "Запустить тест";
            btn.className = "px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-all flex items-center gap-1.5 shadow-lg";
        }
        if (statusText) statusText.textContent = "Режим редактирования";
        if (fpsBadge) fpsBadge.classList.add("hidden");
        syncStageHudUI();
        drawStudioEditorFrame();
    }
}

export function renderStudioAll() {
    renderStudioRightAndLeft();
    studioCallbacks.renderPaletteList();
    studioCallbacks.renderScriptWorkspace();
    if (!studioState.testing) drawStudioEditorFrame();
}

export function resetToBlankProject() {
    if (studioState.testing) toggleStudioTest();
    pushUndoSnapshot();
    const blank = createDefaultStudioProject();
    blank.title = "Новая Игра";
    studioState.project = blank;
    studioState.selectedSpriteId = blank.scenes[0].sprites[0].id;
    studioState.editorCamera = { x: 400, y: 250, zoom: 1 };
    const titleInput = document.getElementById("studio-game-title");
    if (titleInput) titleInput.value = blank.title;
}

/* ============================================================================
 * 10. МОДАЛКИ: ДОБАВЛЕНИЕ ПИКСЕЛЬНОГО СПРАЙТА / ПЛАТФОРМЫ И ПЕРЕМЕННЫЕ
 * ============================================================================ */

export function populateAddSpriteAssetOptions() {
    const kindEl = document.getElementById("new-sp-kind");
    const assetEl = document.getElementById("new-sp-asset");
    const wEl = document.getElementById("new-sp-width");
    const hEl = document.getElementById("new-sp-height");
    if (!kindEl || !assetEl) return;

    const kind = kindEl.value;
    const all = getAllAvailablePixelAssets();
    const list = kind === "texture"
        ? all.filter(a => a.category === "texture" || a.category === "sprite")
        : all.filter(a => a.category === "sprite");

    assetEl.innerHTML = list.map(a =>
        `<option value="${escapeHtml(a.id)}">${escapeHtml(a.name)} (${a.width}×${a.height})</option>`
    ).join("");

    if (wEl && hEl) {
        if (kind === "texture" || kind === "rect") {
            wEl.value = 200;
            hEl.value = 32;
        } else {
            wEl.value = 52;
            hEl.value = 52;
        }
    }
}

export function openAddSpriteModal() {
    populateAddSpriteAssetOptions();
    const m = document.getElementById("add-sprite-modal");
    m.classList.remove("hidden");
    m.classList.add("flex");
}

export function closeAddSpriteModal() {
    const m = document.getElementById("add-sprite-modal");
    m.classList.add("hidden");
    m.classList.remove("flex");
}

export function confirmAddSprite() {
    pushUndoSnapshot();
    const sc = getActiveScene();
    const name = document.getElementById("new-sp-name").value.trim() || ("Объект_" + (sc.sprites.length + 1));
    const kind = document.getElementById("new-sp-kind").value;
    const physics = document.getElementById("new-sp-physics").value;
    const chosenAssetId = document.getElementById("new-sp-asset")?.value || (kind === "texture" ? "tx-cyber-brick" : "px-fox-hero");
    const color = document.getElementById("new-sp-color").value;
    const width = Math.max(8, Math.min(2000, Number(document.getElementById("new-sp-width")?.value) || (kind === "texture" || kind === "rect" ? 200 : 52)));
    const height = Math.max(8, Math.min(2000, Number(document.getElementById("new-sp-height")?.value) || (kind === "texture" || kind === "rect" ? 32 : 52)));
    const persistAcrossScenes = document.getElementById("new-sp-persistent").checked;

    const sp = normalizeSpriteEntity({
        id: uid(),
        name,
        kind,
        assetId: kind === "texture" ? "" : chosenAssetId,
        textureId: kind === "texture" ? chosenAssetId : "",
        tileScale: 2,
        color,
        x: Math.round(studioState.editorCamera.x + (Math.random() - 0.5) * 100),
        y: Math.round(studioState.editorCamera.y + (Math.random() - 0.5) * 80),
        width,
        height,
        size: Math.round((width + height) / 2),
        lockAspect: kind !== "texture" && kind !== "rect",
        rotation: 0,
        physics,
        visible: true,
        persistAcrossScenes,
        stacks: []
    });
    sc.sprites.push(sp);
    studioState.selectedSpriteId = sp.id;
    closeAddSpriteModal();
    renderStudioAll();
    showToast(`Добавлен «${name}»`, "СПРАЙТ");
}

export function openVariablesModal() {
    renderVarsModalList();
    const m = document.getElementById("vars-modal");
    m.classList.remove("hidden");
    m.classList.add("flex");
}

export function closeVariablesModal() {
    const m = document.getElementById("vars-modal");
    m.classList.add("hidden");
    m.classList.remove("flex");
}

export function renderVarsModalList() {
    const box = document.getElementById("vars-modal-list");
    if (!box) return;
    box.innerHTML = studioState.project.variables.map((v, i) => `
        <div class="flex items-center justify-between bg-white/5 px-3 py-2 rounded-xl border border-white/10 text-xs">
            <div>
                <span class="font-bold text-white">${escapeHtml(v.name)}</span>
                <span class="text-[10px] font-mono text-sky-300 ml-1">[${v.type} · ${v.scope}]</span>
                <span class="text-[11px] font-mono text-zinc-400 ml-2">= ${escapeHtml(JSON.stringify(v.value))}</span>
            </div>
            <button type="button" onclick="deleteStudioVariable(${i})" class="text-rose-400 hover:text-rose-300 font-bold px-2">✕</button>
        </div>
    `).join("") || `<p class="text-xs text-zinc-400">Список переменных пуст</p>`;
}

export function createStudioVariable() {
    const name = document.getElementById("new-var-name").value.trim();
    if (!name) return;
    const type = document.getElementById("new-var-type").value;
    const scope = document.getElementById("new-var-scope").value;
    const rawInit = document.getElementById("new-var-init").value.trim();
    const showHud = document.getElementById("new-var-hud").checked;

    let value = 0;
    if (type === "string") value = rawInit;
    else if (type === "boolean") value = rawInit.toLowerCase() === "true" || rawInit === "1";
    else if (type === "list") value = rawInit ? rawInit.split(",").map(s => s.trim()) : [];
    else value = Number(rawInit) || 0;

    pushUndoSnapshot();
    studioState.project.variables.push({ name, type, scope, value, showHud });
    document.getElementById("new-var-name").value = "";
    document.getElementById("new-var-init").value = "";
    renderVarsModalList();
    renderStudioAll();
    showToast(`Создана переменная «${name}»`, "VAR");
}

export function deleteStudioVariable(idx) {
    pushUndoSnapshot();
    studioState.project.variables.splice(idx, 1);
    renderVarsModalList();
    renderStudioAll();
}
