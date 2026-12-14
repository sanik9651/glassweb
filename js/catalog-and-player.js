/**
 * GlassWeb 5.0 — Точка входа портала: 4 пиксельные демо-игры (без Emoji и без ремиксов),
 * каталог Топ-1, промо-слот, донаты, 60 FPS плеер, Firebase Auth & Cloud Firestore
 * (личный профиль, облачное сохранение проектов и пиксельных ассетов) и глобальный API.
 */

import {
    escapeHtml,
    formatNumber,
    showToast,
    uid,
    normalizeProjectStructure,
    drawStageBackground,
    drawSpriteEntity,
    ScratchGameEngine
} from "./ast-engine.js";

import {
    BUILTIN_PIXEL_ASSETS,
    findPixelAsset,
    getAllAvailablePixelAssets,
    getPixelAssetDataUrl,
    registerPixelAssetResolver,
    registerPixelEditorHooks,
    initPixelEditorControls,
    loadAssetIntoPixelEditor,
    createNewPixelAssetDraft,
    setPixelTool,
    setPixelBrushSize,
    setPixelColor,
    setPixelPalettePreset,
    togglePixelOption,
    resizePixelCanvas,
    applyPixelSizePreset,
    transformPixelCanvas,
    pixelUndo,
    pixelRedo,
    savePixelEditorAsset,
    applyPixelAssetToSelectedSprite,
    applyPixelAssetToActiveSceneBg,
    exportPixelAssetPng,
    renderPixelAssetBrowser,
    renderPixelEditorCanvas,
    syncPixelEditorUI
} from "./pixel-editor.js";

import {
    subscribeAuthState,
    signInWithGoogle,
    signOutUser,
    ensureUserProfile,
    updateUserProfileData,
    listUserProjects,
    saveCloudProject,
    deleteCloudProject,
    listUserPixelAssets,
    saveUserPixelAsset,
    deleteUserPixelAsset,
    listPublishedGames,
    publishGameToCloud,
    incrementPublishedGameStat
} from "./firebase-cloud.js";

import {
    studioState,
    registerStudioCallbacks,
    pushUndoSnapshot,
    beginUndoEdit,
    commitUndoEdit,
    clearUndoHistory,
    performUndo,
    performRedo,
    getActiveScene,
    getSelectedSprite,
    selectStudioSprite,
    upsertProjectAsset,
    switchStudioScene,
    addNewScene,
    duplicateActiveScene,
    moveActiveScene,
    openRenameSceneModal,
    closeRenameSceneModal,
    confirmRenameScene,
    deleteActiveScene,
    setStageTool,
    zoomStudioCamera,
    resetStudioCamera,
    fitStudioCameraToScene,
    applyCanvasSizePreset,
    updateSceneDimensions,
    updateSceneCameraProp,
    updateSceneProp,
    syncStudioHeaderControls,
    openSelectedSpriteInPixelEditor,
    openSceneBgInPixelEditor,
    renderStudioRightAndLeft,
    updateSpKind,
    updateSpDimension,
    scaleSelectedSpriteUniform,
    updateSpProp,
    deleteStudioSprite,
    drawStudioEditorFrame,
    toggleDebuggerPanel,
    initStudioCanvasControls,
    toggleStudioTest,
    renderStudioAll,
    resetToBlankProject,
    populateAddSpriteAssetOptions,
    openAddSpriteModal,
    closeAddSpriteModal,
    confirmAddSprite,
    openVariablesModal,
    closeVariablesModal,
    createStudioVariable,
    deleteStudioVariable
} from "./scenes.js";

import {
    setActiveBlockCategory,
    onPaletteDragStart,
    onWorkspaceBlockDragStart,
    onWorkspaceReporterDragStart,
    onAnyDragEnd,
    addPaletteBlockToSelectedSprite,
    captureKeyForBlock,
    mutateBlockProp,
    deleteBlockById,
    duplicateStack,
    autoAlignStacks,
    changeWorkspaceZoom,
    handleSlotDrop,
    openSlotPicker,
    pickReporterForSlot,
    closeSlotPicker,
    handleInsertIntoArray,
    handleWorkspaceDragOver,
    handleWorkspaceDragLeave,
    handleWorkspaceDrop,
    renderScriptWorkspace,
    handleInsertIntoStack,
    startDragStack
} from "./studio-dnd.js";

/* ============================================================================
 * 1. 4 ПИКСЕЛЬНЫЕ ДЕМО-ИГРЫ (100% ПИКСЕЛЬ-АРТ, БЕЗ EMOJI И БЕЗ РЕМИКСОВ)
 * ============================================================================ */

export const BUILTIN_GAMES = [
    {
        id: "game-chrono-quest",
        title: "Chrono Quest: 3 Комнаты",
        description: "Пройди 3 разные по размеру комнаты (800×500 → 1200×650 → 800×500). Открой сундук, смени пиксельный скин героя и пройди через порталы с переносом статов.",
        author: "@story_weaver",
        views: 19450,
        likes: 1820,
        createdAt: Date.now() - 86400000 * 1,
        assets: [],
        variables: [
            { name: "Монеты", type: "number", scope: "global", value: 0, showHud: true },
            { name: "Ключ", type: "boolean", scope: "global", value: false, showHud: true },
            { name: "Инвентарь", type: "list", scope: "global", value: ["Компас"], showHud: false }
        ],
        activeSceneId: "sc-room-1",
        scenes: [
            {
                id: "sc-room-1",
                name: "Комната 1: Шлюз",
                worldMode: "bounded",
                width: 800,
                height: 500,
                bgTheme: "dungeon-dark",
                bgAssetId: "bg-dungeon-wall",
                bgMode: "stretch",
                showGrid: false,
                camera: { target: "Герой", smooth: 0.16, zoom: 100, offsetX: 0, offsetY: 0, deadzone: 0, clampToBounds: true },
                sprites: [
                    {
                        id: "sp-hero-1", name: "Герой", kind: "pixel", assetId: "px-detective", color: "#38bdf8",
                        x: 140, y: 250, size: 54, width: 54, height: 54, lockAspect: true, rotation: 0, physics: "free", visible: true, persistAcrossScenes: true,
                        stacks: [
                            {
                                id: "st-r1-1", x: 16, y: 16,
                                blocks: [
                                    {
                                        id: "b-r1-1", type: "on_start", children: [
                                            { id: "b-r1-2", type: "say", text: "WASD — ходьба. Возьми сундук и иди в портал!", sec: 3 },
                                            {
                                                id: "b-r1-3", type: "forever", children: [
                                                    { id: "b-r1-4", type: "if_then", cond: { type: "rep_key", key: "KeyD" }, children: [{ id: "b-r1-5", type: "change_x", val: 5 }] },
                                                    { id: "b-r1-6", type: "if_then", cond: { type: "rep_key", key: "KeyA" }, children: [{ id: "b-r1-7", type: "change_x", val: -5 }] },
                                                    { id: "b-r1-8", type: "if_then", cond: { type: "rep_key", key: "KeyW" }, children: [{ id: "b-r1-9", type: "change_y", val: -5 }] },
                                                    { id: "b-r1-10", type: "if_then", cond: { type: "rep_key", key: "KeyS" }, children: [{ id: "b-r1-11", type: "change_y", val: 5 }] }
                                                ]
                                            }
                                        ]
                                    }
                                ]
                            }
                        ]
                    },
                    {
                        id: "sp-chest-1", name: "Сундук_Апгрейда", kind: "pixel", assetId: "px-chest", color: "#f59e0b",
                        x: 420, y: 250, size: 56, width: 56, height: 56, lockAspect: true, rotation: 0, physics: "free", visible: true, persistAcrossScenes: false,
                        stacks: [
                            {
                                id: "st-ch1", x: 16, y: 16,
                                blocks: [
                                    {
                                        id: "ch1", type: "on_touch", target: "Герой", children: [
                                            { id: "ch2", type: "play_sound", sound: "coin" },
                                            {
                                                id: "ch3", type: "story_choice",
                                                prompt: "Сундук открыт! Выбери награду перед переходом в Большой Зал (1200×650):",
                                                optA: "Скин Кибер-Рыцаря + 100 монет",
                                                optB: "Мастер-ключ + 50 монет",
                                                childrenA: [
                                                    { id: "ch4", type: "change_var", name: "Монеты", val: 100 },
                                                    { id: "ch5", type: "set_bool", name: "Ключ", val: true },
                                                    { id: "ch6", type: "list_add", name: "Инвентарь", item: "Кибер-Меч" },
                                                    { id: "ch6b", type: "set_skin", target: "Герой", assetId: "px-cyber-knight" },
                                                    { id: "ch7", type: "play_sound", sound: "win" },
                                                    { id: "ch7b", type: "hide" }
                                                ],
                                                childrenB: [
                                                    { id: "ch8", type: "change_var", name: "Монеты", val: 50 },
                                                    { id: "ch9", type: "set_bool", name: "Ключ", val: true },
                                                    { id: "ch10", type: "list_add", name: "Инвентарь", item: "Мастер-ключ" },
                                                    { id: "ch11", type: "play_sound", sound: "win" },
                                                    { id: "ch11b", type: "hide" }
                                                ]
                                            }
                                        ]
                                    }
                                ]
                            }
                        ]
                    },
                    {
                        id: "sp-portal-12", name: "Портал_Зал", kind: "pixel", assetId: "px-portal", color: "#38bdf8",
                        x: 700, y: 250, size: 68, width: 68, height: 68, lockAspect: true, rotation: 0, physics: "free", visible: true, persistAcrossScenes: false,
                        stacks: [
                            {
                                id: "st-p12", x: 16, y: 16,
                                blocks: [
                                    {
                                        id: "p12-1", type: "on_touch", target: "Герой", children: [
                                            { id: "p12-2", type: "play_sound", sound: "portal" },
                                            { id: "p12-3", type: "switch_scene", sceneName: "Комната 2: Большой Зал", x: 140, y: 320 }
                                        ]
                                    }
                                ]
                            }
                        ]
                    }
                ]
            },
            {
                id: "sc-room-2",
                name: "Комната 2: Большой Зал",
                worldMode: "bounded",
                width: 1200,
                height: 650,
                bgTheme: "cyber-grid",
                bgAssetId: "bg-cyber-city",
                bgMode: "stretch",
                showGrid: false,
                camera: { target: "Герой", smooth: 0.16, zoom: 100, offsetX: 40, offsetY: 0, deadzone: 10, clampToBounds: true },
                sprites: [
                    {
                        id: "sp-hero-2", name: "Герой", kind: "pixel", assetId: "px-detective", color: "#38bdf8",
                        x: 140, y: 320, size: 54, width: 54, height: 54, lockAspect: true, rotation: 0, physics: "free", visible: true, persistAcrossScenes: true,
                        stacks: [
                            {
                                id: "st-r2-ent", x: 16, y: 16,
                                blocks: [
                                    {
                                        id: "r2e1", type: "when_scene_enter", children: [
                                            { id: "r2e2", type: "say", text: "Комната 2 (1200×650)! Статы и скин перенесены!", sec: 3 }
                                        ]
                                    }
                                ]
                            },
                            {
                                id: "st-r2-mv", x: 16, y: 120,
                                blocks: [
                                    {
                                        id: "r2m1", type: "on_start", children: [
                                            {
                                                id: "r2m2", type: "forever", children: [
                                                    { id: "r2m3", type: "if_then", cond: { type: "rep_key", key: "KeyD" }, children: [{ id: "r2m4", type: "change_x", val: 5.5 }] },
                                                    { id: "r2m5", type: "if_then", cond: { type: "rep_key", key: "KeyA" }, children: [{ id: "r2m6", type: "change_x", val: -5.5 }] },
                                                    { id: "r2m7", type: "if_then", cond: { type: "rep_key", key: "KeyW" }, children: [{ id: "r2m8", type: "change_y", val: -5.5 }] },
                                                    { id: "r2m9", type: "if_then", cond: { type: "rep_key", key: "KeyS" }, children: [{ id: "r2m10", type: "change_y", val: 5.5 }] }
                                                ]
                                            }
                                        ]
                                    }
                                ]
                            }
                        ]
                    },
                    {
                        id: "sp-crystal-2", name: "Кристалл_Силы", kind: "pixel", assetId: "px-crystal", color: "#a855f7",
                        x: 620, y: 320, size: 58, width: 58, height: 58, lockAspect: true, rotation: 0, physics: "free", visible: true, persistAcrossScenes: false,
                        stacks: [
                            {
                                id: "st-cr2", x: 16, y: 16,
                                blocks: [
                                    {
                                        id: "cr2-1", type: "on_touch", target: "Герой", children: [
                                            { id: "cr2-2", type: "play_sound", sound: "coin" },
                                            { id: "cr2-3", type: "change_var", name: "Монеты", val: 250 },
                                            { id: "cr2-4", type: "hide" }
                                        ]
                                    }
                                ]
                            }
                        ]
                    },
                    {
                        id: "sp-portal-23", name: "Портал_Финал", kind: "pixel", assetId: "px-portal", color: "#34d399",
                        x: 1080, y: 320, size: 68, width: 68, height: 68, lockAspect: true, rotation: 0, physics: "free", visible: true, persistAcrossScenes: false,
                        stacks: [
                            {
                                id: "st-p23", x: 16, y: 16,
                                blocks: [
                                    {
                                        id: "p23-1", type: "on_touch", target: "Герой", children: [
                                            { id: "p23-2", type: "play_sound", sound: "portal" },
                                            { id: "p23-3", type: "switch_scene", sceneName: "Комната 3: Сокровищница", x: 150, y: 250 }
                                        ]
                                    }
                                ]
                            }
                        ]
                    }
                ]
            },
            {
                id: "sc-room-3",
                name: "Комната 3: Сокровищница",
                worldMode: "bounded",
                width: 800,
                height: 500,
                bgTheme: "neon-night",
                bgAssetId: "bg-starfield-nebula",
                bgMode: "stretch",
                showGrid: false,
                camera: { target: "Герой", smooth: 0.16, zoom: 100, offsetX: 0, offsetY: 0, deadzone: 0, clampToBounds: true },
                sprites: [
                    {
                        id: "sp-hero-3", name: "Герой", kind: "pixel", assetId: "px-detective", color: "#38bdf8",
                        x: 150, y: 250, size: 54, width: 54, height: 54, lockAspect: true, rotation: 0, physics: "free", visible: true, persistAcrossScenes: true,
                        stacks: [
                            {
                                id: "st-r3-ent", x: 16, y: 16,
                                blocks: [
                                    {
                                        id: "r3e1", type: "when_scene_enter", children: [
                                            { id: "r3e2", type: "say", text: "Комната 3! Коснись Короны Чемпиона!", sec: 3 }
                                        ]
                                    }
                                ]
                            },
                            {
                                id: "st-r3-mv", x: 16, y: 120,
                                blocks: [
                                    {
                                        id: "r3m1", type: "on_start", children: [
                                            {
                                                id: "r3m2", type: "forever", children: [
                                                    { id: "r3m3", type: "if_then", cond: { type: "rep_key", key: "KeyD" }, children: [{ id: "r3m4", type: "change_x", val: 5 }] },
                                                    { id: "r3m5", type: "if_then", cond: { type: "rep_key", key: "KeyA" }, children: [{ id: "r3m6", type: "change_x", val: -5 }] },
                                                    { id: "r3m7", type: "if_then", cond: { type: "rep_key", key: "KeyW" }, children: [{ id: "r3m8", type: "change_y", val: -5 }] },
                                                    { id: "r3m9", type: "if_then", cond: { type: "rep_key", key: "KeyS" }, children: [{ id: "r3m10", type: "change_y", val: 5 }] }
                                                ]
                                            }
                                        ]
                                    }
                                ]
                            }
                        ]
                    },
                    {
                        id: "sp-crown-3", name: "Корона_Чемпиона", kind: "pixel", assetId: "px-crown", color: "#facc15",
                        x: 600, y: 250, size: 70, width: 70, height: 70, lockAspect: true, rotation: 0, physics: "free", visible: true, persistAcrossScenes: false,
                        stacks: [
                            {
                                id: "st-cw3", x: 16, y: 16,
                                blocks: [
                                    {
                                        id: "cw3-1", type: "on_touch", target: "Герой", children: [
                                            { id: "cw3-2", type: "play_sound", sound: "win" },
                                            { id: "cw3-3", type: "change_var", name: "Монеты", val: 500 },
                                            { id: "cw3-4", type: "say", text: "КВЕСТ ПРОЙДЕН! +500 монет!", sec: 4 }
                                        ]
                                    }
                                ]
                            }
                        ]
                    }
                ]
            }
        ]
    },
    {
        id: "game-cell-io",
        title: "Cell.io Arena",
        description: "Безрамочный бесконечный мир с пиксельной графикой! Управляй клеткой курсором, поглощай клонированную энергию и убегай от вируса-охотника.",
        author: "@agar_master",
        views: 17820,
        likes: 1590,
        createdAt: Date.now() - 86400000 * 4,
        assets: [],
        variables: [
            { name: "Масса", type: "number", scope: "global", value: 44, showHud: true },
            { name: "Съедено", type: "number", scope: "global", value: 0, showHud: true }
        ],
        activeSceneId: "sc-cell-1",
        scenes: [
            {
                id: "sc-cell-1",
                name: "Безграничная Арена",
                worldMode: "borderless",
                width: 1600,
                height: 900,
                bgTheme: "cyber-grid",
                bgAssetId: "",
                bgMode: "stretch",
                showGrid: true,
                camera: { target: "Клетка", smooth: 0.14, zoom: 100, offsetX: 0, offsetY: 0, deadzone: 0, clampToBounds: false },
                sprites: [
                    {
                        id: "sp-cell", name: "Клетка", kind: "pixel", assetId: "px-bio-cell", color: "#38bdf8",
                        x: 400, y: 250, size: 44, width: 44, height: 44, lockAspect: true, rotation: 0, physics: "free", visible: true, persistAcrossScenes: true,
                        stacks: [
                            {
                                id: "st-c1", x: 16, y: 16,
                                blocks: [
                                    {
                                        id: "c1", type: "on_start", children: [
                                            { id: "c2", type: "say", text: "Веди мышь и поглощай сферы энергии!", sec: 2.5 },
                                            {
                                                id: "c3", type: "forever", children: [
                                                    { id: "c4", type: "point_towards", target: "mouse" },
                                                    { id: "c5", type: "move_steps", steps: 4.5 },
                                                    { id: "c6", type: "set_size", size: { type: "rep_var", name: "Масса" } }
                                                ]
                                            }
                                        ]
                                    }
                                ]
                            }
                        ]
                    },
                    {
                        id: "sp-food", name: "Энергия", kind: "pixel", assetId: "px-energy-orb", color: "#a855f7",
                        x: 520, y: 210, size: 22, width: 22, height: 22, lockAspect: true, rotation: 0, physics: "free", visible: true, persistAcrossScenes: false,
                        stacks: [
                            {
                                id: "st-f1", x: 16, y: 16,
                                blocks: [
                                    {
                                        id: "f1", type: "on_start", children: [
                                            {
                                                id: "f2", type: "repeat", times: 28, children: [
                                                    { id: "f3", type: "create_clone", target: "себя" }
                                                ]
                                            }
                                        ]
                                    }
                                ]
                            },
                            {
                                id: "st-f2", x: 16, y: 160,
                                blocks: [
                                    {
                                        id: "f4", type: "on_clone_start", children: [
                                            {
                                                id: "f5", type: "go_xy",
                                                x: { type: "rep_random", min: -900, max: 1700 },
                                                y: { type: "rep_random", min: -700, max: 1200 }
                                            },
                                            {
                                                id: "f6", type: "forever", children: [
                                                    {
                                                        id: "f7", type: "if_then",
                                                        cond: { type: "rep_touching", target: "Клетка" },
                                                        children: [
                                                            { id: "f8", type: "play_sound", sound: "coin" },
                                                            { id: "f9", type: "change_var", name: "Масса", val: 3 },
                                                            { id: "f10", type: "change_var", name: "Съедено", val: 1 },
                                                            {
                                                                id: "f11", type: "go_xy",
                                                                x: { type: "rep_random", min: -900, max: 1700 },
                                                                y: { type: "rep_random", min: -700, max: 1200 }
                                                            }
                                                        ]
                                                    }
                                                ]
                                            }
                                        ]
                                    }
                                ]
                            }
                        ]
                    },
                    {
                        id: "sp-bot", name: "Вирус_Охотник", kind: "pixel", assetId: "px-virus", color: "#f43f5e",
                        x: 820, y: 140, size: 56, width: 56, height: 56, lockAspect: true, rotation: 0, physics: "free", visible: true, persistAcrossScenes: false,
                        stacks: [
                            {
                                id: "st-b1", x: 16, y: 16,
                                blocks: [
                                    {
                                        id: "b1", type: "on_start", children: [
                                            {
                                                id: "b2", type: "forever", children: [
                                                    { id: "b3", type: "point_towards", target: "Клетка" },
                                                    { id: "b4", type: "move_steps", steps: 2.1 },
                                                    {
                                                        id: "b5", type: "if_then",
                                                        cond: { type: "rep_touching", target: "Клетка" },
                                                        children: [
                                                            { id: "b6", type: "play_sound", sound: "boom" },
                                                            { id: "b7", type: "cam_shake", intensity: 10, sec: 0.25 },
                                                            { id: "b8", type: "set_var", name: "Масса", val: 44 },
                                                            { id: "b9", type: "go_xy", x: { type: "rep_random", min: -600, max: 1400 }, y: { type: "rep_random", min: -500, max: 900 } }
                                                        ]
                                                    }
                                                ]
                                            }
                                        ]
                                    }
                                ]
                            }
                        ]
                    }
                ]
            }
        ]
    },
    {
        id: "game-cyber-mario",
        title: "Super Cyber Mario",
        description: "Платформер с тайловыми пиксельными текстурами платформ, смещённой вперёд камерой, физикой гравитации и прыжками на Пробел / W.",
        author: "@pixel_jumper",
        views: 15190,
        likes: 1320,
        createdAt: Date.now() - 86400000 * 3,
        assets: [],
        variables: [
            { name: "Монеты", type: "number", scope: "global", value: 0, showHud: true }
        ],
        activeSceneId: "sc-mario-1",
        scenes: [
            {
                id: "sc-mario-1",
                name: "Кибер-Уровень 1",
                worldMode: "bounded",
                width: 1280,
                height: 600,
                bgTheme: "neon-night",
                bgAssetId: "bg-cyber-city",
                bgMode: "stretch",
                showGrid: false,
                camera: { target: "Марио", smooth: 0.18, zoom: 100, offsetX: 80, offsetY: -35, deadzone: 15, clampToBounds: true },
                sprites: [
                    {
                        id: "sp-mario", name: "Марио", kind: "pixel", assetId: "px-runner", color: "#ef4444",
                        x: 160, y: 340, size: 48, width: 48, height: 48, lockAspect: true, rotation: 0, physics: "platformer", visible: true, persistAcrossScenes: true,
                        stacks: [
                            {
                                id: "st-m1", x: 16, y: 16,
                                blocks: [
                                    {
                                        id: "m1", type: "on_start", children: [
                                            { id: "m2", type: "say", text: "A/D — бег, Пробел — прыжок к трофею!", sec: 2.5 },
                                            {
                                                id: "m3", type: "forever", children: [
                                                    {
                                                        id: "m4", type: "if_then",
                                                        cond: { type: "rep_logic", a: { type: "rep_key", key: "KeyD" }, op: "OR", b: { type: "rep_key", key: "ArrowRight" } },
                                                        children: [{ id: "m5", type: "change_x", val: 5.5 }]
                                                    },
                                                    {
                                                        id: "m6", type: "if_then",
                                                        cond: { type: "rep_logic", a: { type: "rep_key", key: "KeyA" }, op: "OR", b: { type: "rep_key", key: "ArrowLeft" } },
                                                        children: [{ id: "m7", type: "change_x", val: -5.5 }]
                                                    },
                                                    {
                                                        id: "m8", type: "if_then",
                                                        cond: { type: "rep_logic", a: { type: "rep_key", key: "Space" }, op: "OR", b: { type: "rep_key", key: "KeyW" } },
                                                        children: [{ id: "m9", type: "jump_impulse", power: 13.5 }]
                                                    }
                                                ]
                                            }
                                        ]
                                    }
                                ]
                            }
                        ]
                    },
                    { id: "sp-floor1", name: "Земля_1", kind: "texture", textureId: "tx-cyber-brick", tileScale: 2, color: "#38bdf8", x: 340, y: 480, size: 286, width: 540, height: 32, lockAspect: false, rotation: 0, physics: "solid", visible: true, persistAcrossScenes: false, stacks: [] },
                    { id: "sp-plat2", name: "Платформа_2", kind: "texture", textureId: "tx-neon-steel", tileScale: 2, color: "#a855f7", x: 740, y: 380, size: 154, width: 280, height: 28, lockAspect: false, rotation: 0, physics: "solid", visible: true, persistAcrossScenes: false, stacks: [] },
                    { id: "sp-plat3", name: "Платформа_3", kind: "texture", textureId: "tx-emerald-circuit", tileScale: 2, color: "#34d399", x: 1080, y: 290, size: 164, width: 300, height: 28, lockAspect: false, rotation: 0, physics: "solid", visible: true, persistAcrossScenes: false, stacks: [] },
                    {
                        id: "sp-coin1", name: "Монета", kind: "pixel", assetId: "px-coin", color: "#facc15",
                        x: 740, y: 325, size: 38, width: 38, height: 38, lockAspect: true, rotation: 0, physics: "free", visible: true, persistAcrossScenes: false,
                        stacks: [
                            {
                                id: "st-mc1", x: 16, y: 16,
                                blocks: [
                                    {
                                        id: "mc1", type: "on_touch", target: "Марио", children: [
                                            { id: "mc2", type: "play_sound", sound: "coin" },
                                            { id: "mc3", type: "change_var", name: "Монеты", val: 10 },
                                            { id: "mc4", type: "hide" }
                                        ]
                                    }
                                ]
                            }
                        ]
                    },
                    {
                        id: "sp-flag1", name: "Трофей", kind: "pixel", assetId: "px-trophy", color: "#34d399",
                        x: 1140, y: 235, size: 52, width: 52, height: 52, lockAspect: true, rotation: 0, physics: "free", visible: true, persistAcrossScenes: false,
                        stacks: [
                            {
                                id: "st-fl1", x: 16, y: 16,
                                blocks: [
                                    {
                                        id: "fl1", type: "on_touch", target: "Марио", children: [
                                            { id: "fl2", type: "play_sound", sound: "win" },
                                            { id: "fl3", type: "change_var", name: "Монеты", val: 50 },
                                            { id: "fl4", type: "say", text: "УРОВЕНЬ ПРОЙДЕН!", sec: 4 }
                                        ]
                                    }
                                ]
                            }
                        ]
                    }
                ]
            }
        ]
    },
    {
        id: "game-laser-survival",
        title: "Laser Grid Survival",
        description: "Космическая арена с пиксельным истребителем, клонированием плазменных импульсов на Пробел и отскоком дрона.",
        author: "@vector_arc",
        views: 11240,
        likes: 940,
        createdAt: Date.now() - 86400000 * 2,
        assets: [],
        variables: [
            { name: "Сбито", type: "number", scope: "global", value: 0, showHud: true }
        ],
        activeSceneId: "sc-laser-1",
        scenes: [
            {
                id: "sc-laser-1",
                name: "Орбита",
                worldMode: "bounded",
                width: 800,
                height: 500,
                bgTheme: "deep-space",
                bgAssetId: "bg-starfield-nebula",
                bgMode: "stretch",
                showGrid: false,
                camera: { target: "none", smooth: 0.15, zoom: 100, offsetX: 0, offsetY: 0, deadzone: 0, clampToBounds: false },
                sprites: [
                    {
                        id: "sp-turret", name: "Истребитель", kind: "pixel", assetId: "px-starfighter", color: "#38bdf8",
                        x: 400, y: 430, size: 52, width: 52, height: 52, lockAspect: true, rotation: 0, physics: "free", visible: true, persistAcrossScenes: true,
                        stacks: [
                            {
                                id: "st-ls1", x: 16, y: 16,
                                blocks: [
                                    {
                                        id: "ls1", type: "on_start", children: [
                                            {
                                                id: "ls2", type: "forever", children: [
                                                    { id: "ls3", type: "if_then", cond: { type: "rep_logic", a: { type: "rep_key", key: "KeyA" }, op: "OR", b: { type: "rep_key", key: "ArrowLeft" } }, children: [{ id: "ls4", type: "change_x", val: -6.5 }] },
                                                    { id: "ls5", type: "if_then", cond: { type: "rep_logic", a: { type: "rep_key", key: "KeyD" }, op: "OR", b: { type: "rep_key", key: "ArrowRight" } }, children: [{ id: "ls6", type: "change_x", val: 6.5 }] }
                                                ]
                                            }
                                        ]
                                    }
                                ]
                            },
                            {
                                id: "st-ls2", x: 16, y: 195,
                                blocks: [
                                    {
                                        id: "ls7", type: "on_key_pressed", key: "Space", children: [
                                            { id: "ls8", type: "play_sound", sound: "laser" },
                                            { id: "ls9", type: "create_clone", target: "Импульс" }
                                        ]
                                    }
                                ]
                            }
                        ]
                    },
                    {
                        id: "sp-pulse", name: "Импульс", kind: "pixel", assetId: "px-plasma-bolt", color: "#fde047",
                        x: -200, y: -200, size: 28, width: 22, height: 34, lockAspect: false, rotation: 0, physics: "free", visible: false, persistAcrossScenes: false,
                        stacks: [
                            {
                                id: "st-p1", x: 16, y: 16,
                                blocks: [
                                    {
                                        id: "p1", type: "on_clone_start", children: [
                                            { id: "p2", type: "go_to_sprite", target: "Истребитель" },
                                            { id: "p3", type: "show" },
                                            {
                                                id: "p4", type: "forever", children: [
                                                    { id: "p5", type: "change_y", val: -11 },
                                                    {
                                                        id: "p6", type: "if_then",
                                                        cond: { type: "rep_touching", target: "Дрон" },
                                                        children: [
                                                            { id: "p7", type: "play_sound", sound: "boom" },
                                                            { id: "p8", type: "cam_shake", intensity: 8, sec: 0.2 },
                                                            { id: "p9", type: "change_var", name: "Сбито", val: 1 },
                                                            { id: "p10", type: "delete_clone" }
                                                        ]
                                                    },
                                                    {
                                                        id: "p11", type: "if_then",
                                                        cond: { type: "rep_cmp", a: { type: "rep_sprite_prop", target: "себя", prop: "y" }, op: "<", b: 10 },
                                                        children: [{ id: "p12", type: "delete_clone" }]
                                                    }
                                                ]
                                            }
                                        ]
                                    }
                                ]
                            }
                        ]
                    },
                    {
                        id: "sp-drone", name: "Дрон", kind: "pixel", assetId: "px-alien-drone", color: "#f43f5e",
                        x: 400, y: 95, size: 54, width: 54, height: 54, lockAspect: true, rotation: 0, physics: "free", visible: true, persistAcrossScenes: false,
                        stacks: [
                            {
                                id: "st-d1", x: 16, y: 16,
                                blocks: [
                                    {
                                        id: "d1", type: "on_start", children: [
                                            {
                                                id: "d2", type: "forever", children: [
                                                    { id: "d3", type: "move_steps", steps: 5.5 },
                                                    { id: "d4", type: "bounce_edge" }
                                                ]
                                            }
                                        ]
                                    }
                                ]
                            }
                        ]
                    }
                ]
            }
        ]
    }
];

/* ============================================================================
 * 2. СОСТОЯНИЕ ПОРТАЛА, ПРОФИЛЯ И ОБЛАЧНОГО/ЛОКАЛЬНОГО ХРАНИЛИЩА
 * ============================================================================ */

export const appState = {
    projects: [],
    promotedProjectId: "game-chrono-quest",
    promoExpiresAt: Date.now() + 24 * 3600 * 1000,
    upvotedIds: [],
    sortBy: "top",
    activeView: "catalog"
};

export const userState = {
    user: null,
    profile: null,
    savedProjects: [],
    cloudAssets: [],
    localProjects: [],
    localAssets: [],
    saving: false
};

let activePlayerEngine = null;
let activePlayerProjectId = null;
let activeDonateAuthor = "@creator";

const LOCAL_PORTAL_KEY = "glassweb_v50_portal";
const LOCAL_SAVES_KEY = "glassweb_v50_local_projects";
const LOCAL_ASSETS_KEY = "glassweb_v50_local_assets";

function loadLocalSaves() {
    try {
        const rawP = localStorage.getItem(LOCAL_SAVES_KEY);
        userState.localProjects = rawP ? JSON.parse(rawP).map(p => normalizeProjectStructure(p)) : [];
    } catch (_) {
        userState.localProjects = [];
    }
    try {
        const rawA = localStorage.getItem(LOCAL_ASSETS_KEY);
        userState.localAssets = rawA ? JSON.parse(rawA) : [];
    } catch (_) {
        userState.localAssets = [];
    }
}

function saveLocalSaves() {
    try {
        localStorage.setItem(LOCAL_SAVES_KEY, JSON.stringify(userState.localProjects));
        localStorage.setItem(LOCAL_ASSETS_KEY, JSON.stringify(userState.localAssets));
    } catch (_) {
        // Игнорируем ограничения квоты браузера
    }
}

export function loadAppState() {
    loadLocalSaves();
    try {
        const raw = localStorage.getItem(LOCAL_PORTAL_KEY);
        if (raw) {
            const data = JSON.parse(raw);
            const loaded = (data.projects && data.projects.length) ? data.projects : JSON.parse(JSON.stringify(BUILTIN_GAMES));
            appState.projects = loaded.map(p => normalizeProjectStructure(p));
            appState.promotedProjectId = data.promotedProjectId || appState.projects[0].id;
            appState.promoExpiresAt = data.promoExpiresAt || (Date.now() + 24 * 3600 * 1000);
            appState.upvotedIds = data.upvotedIds || [];
        } else {
            appState.projects = JSON.parse(JSON.stringify(BUILTIN_GAMES)).map(p => normalizeProjectStructure(p));
        }
    } catch (_) {
        appState.projects = JSON.parse(JSON.stringify(BUILTIN_GAMES)).map(p => normalizeProjectStructure(p));
    }
}

export function saveAppState() {
    try {
        localStorage.setItem(LOCAL_PORTAL_KEY, JSON.stringify({
            projects: appState.projects,
            promotedProjectId: appState.promotedProjectId,
            promoExpiresAt: appState.promoExpiresAt,
            upvotedIds: appState.upvotedIds
        }));
    } catch (_) {
        // Игнорируем ограничения localStorage
    }
}

export function updatePromoCountdown() {
    const el = document.getElementById("promo-countdown");
    if (!el) return;
    const diff = Math.max(0, appState.promoExpiresAt - Date.now());
    const h = String(Math.floor(diff / 3600000)).padStart(2, "0");
    const m = String(Math.floor((diff % 3600000) / 60000)).padStart(2, "0");
    const s = String(Math.floor((diff % 60000) / 1000)).padStart(2, "0");
    el.textContent = `${h}:${m}:${s}`;
}

/* ============================================================================
 * 3. FIREBASE AUTH, ЛИЧНЫЙ ПРОФИЛЬ И ОБЛАЧНЫЕ СОХРАНЕНИЯ ПРОЕКТОВ
 * ============================================================================ */

export async function handleGoogleLogin() {
    try {
        await signInWithGoogle();
        showToast("Вход выполнен! Проекты синхронизируются с облаком", "CLOUD");
    } catch (err) {
        const msg = err?.code === "auth/popup-closed-by-user"
            ? "Окно входа было закрыто"
            : "Не удалось выполнить вход через Google";
        showToast(msg, "AUTH");
    }
}

export async function handleSignOut() {
    try {
        await signOutUser();
        showToast("Вы вышли из аккаунта", "AUTH");
    } catch (_) {
        showToast("Ошибка выхода из аккаунта", "AUTH");
    }
}

async function syncCloudDataForUser(user) {
    if (!user?.uid) {
        userState.profile = null;
        userState.savedProjects = [];
        userState.cloudAssets = [];
        renderHeaderAccountWidget();
        if (appState.activeView === "profile") renderProfileView();
        return;
    }
    try {
        const [profile, projects, assets] = await Promise.all([
            ensureUserProfile(user),
            listUserProjects(user.uid),
            listUserPixelAssets(user.uid)
        ]);
        userState.profile = profile;
        userState.savedProjects = (projects || []).map(p => normalizeProjectStructure(p));
        userState.cloudAssets = assets || [];

        const pubAuthor = document.getElementById("pub-author");
        if (pubAuthor && profile?.handle) pubAuthor.value = profile.handle;

        renderHeaderAccountWidget();
        renderPixelAssetBrowser();
        if (appState.activeView === "profile") renderProfileView();
        if (appState.activeView === "studio") renderStudioRightAndLeft();
    } catch (err) {
        console.error("Cloud sync error:", err);
        showToast("Не удалось загрузить облачные данные", "CLOUD");
    }
}

async function syncPublishedCatalogFromCloud() {
    try {
        const cloudGames = await listPublishedGames();
        if (Array.isArray(cloudGames) && cloudGames.length) {
            const byId = new Map();
            BUILTIN_GAMES.forEach(g => byId.set(g.id, normalizeProjectStructure(JSON.parse(JSON.stringify(g)))));
            appState.projects.forEach(g => byId.set(g.id, normalizeProjectStructure(g)));
            cloudGames.forEach(g => byId.set(g.id, normalizeProjectStructure(g)));
            appState.projects = Array.from(byId.values());
            if (appState.activeView === "catalog") renderCatalogFeed();
        }
    } catch (_) {
        // Публичный каталог работает с локальными/встроенными играми даже без сети
    }
}

export async function saveProfileSettings() {
    if (!userState.user) {
        showToast("Войдите через Google, чтобы сохранить профиль в облаке", "AUTH");
        return;
    }
    const displayName = document.getElementById("prof-display-name")?.value.trim() || userState.user.displayName || "Creator";
    const handle = document.getElementById("prof-handle")?.value.trim() || "@creator";
    const bio = document.getElementById("prof-bio")?.value.trim() || "";
    const avatarAssetId = userState.profile?.avatarAssetId || "";

    try {
        const updated = await updateUserProfileData(userState.user, { displayName, handle, bio, avatarAssetId });
        userState.profile = { ...userState.profile, ...updated };
        const pubAuthor = document.getElementById("pub-author");
        if (pubAuthor && updated?.handle) pubAuthor.value = updated.handle;
        renderHeaderAccountWidget();
        renderProfileView();
        showToast("Профиль обновлён", "OK");
    } catch (_) {
        showToast("Ошибка при сохранении профиля", "ERR");
    }
}

export async function selectProfileAvatar(assetId) {
    if (!userState.profile) return;
    userState.profile.avatarAssetId = assetId;
    renderProfileView();
    renderHeaderAccountWidget();
    if (userState.user) {
        try {
            await updateUserProfileData(userState.user, userState.profile);
            showToast("Пиксельный аватар обновлён", "OK");
        } catch (_) {
            showToast("Не удалось обновить аватар в облаке", "ERR");
        }
    }
}

export async function saveCurrentProjectToCloud() {
    commitUndoEdit();
    if (userState.saving) return;
    userState.saving = true;

    const titleEl = document.getElementById("studio-game-title");
    const title = titleEl?.value.trim() || studioState.project.title || "Без названия";
    studioState.project.title = title;
    if (!studioState.project.id) studioState.project.id = "proj-" + uid();

    const snapshot = normalizeProjectStructure(JSON.parse(JSON.stringify(studioState.project)));
    snapshot.updatedAtLocal = Date.now();

    // Всегда обновляем локальную резервную копию
    const lIdx = userState.localProjects.findIndex(p => p.id === snapshot.id);
    if (lIdx >= 0) userState.localProjects[lIdx] = snapshot;
    else userState.localProjects.unshift(snapshot);
    saveLocalSaves();

    const saveBtn = document.getElementById("btn-save-project");
    if (saveBtn) saveBtn.textContent = "Сохранение...";

    try {
        if (userState.user?.uid) {
            await saveCloudProject(userState.user.uid, snapshot);
            userState.savedProjects = (await listUserProjects(userState.user.uid)).map(p => normalizeProjectStructure(p));
            showToast(`Проект «${title}» сохранён в облако`, "CLOUD");
        } else {
            showToast(`Проект «${title}» сохранён локально (войдите для облака)`, "LOCAL");
        }
        if (appState.activeView === "profile") renderProfileView();
    } catch (err) {
        console.error(err);
        showToast("Локальная копия сохранена, но облако недоступно", "LOCAL");
    } finally {
        userState.saving = false;
        if (saveBtn) saveBtn.textContent = "Сохранить";
    }
}

function getAllUserSavedProjects() {
    const byId = new Map();
    userState.localProjects.forEach(p => byId.set(p.id, { ...p, _source: "local" }));
    userState.savedProjects.forEach(p => byId.set(p.id, { ...p, _source: "cloud" }));
    return Array.from(byId.values()).sort((a, b) => {
        const ta = a.updatedAt?.toMillis?.() || a.updatedAtLocal || 0;
        const tb = b.updatedAt?.toMillis?.() || b.updatedAtLocal || 0;
        return tb - ta;
    });
}

export function openSavedProjectInStudio(projectId) {
    const found = getAllUserSavedProjects().find(p => p.id === projectId);
    if (!found) return;
    if (studioState.testing) toggleStudioTest();
    const cloned = normalizeProjectStructure(JSON.parse(JSON.stringify(found)));
    delete cloned._source;
    studioState.project = cloned;
    studioState.selectedSpriteId = cloned.scenes[0]?.sprites[0]?.id || null;
    studioState.editorCamera = {
        x: (cloned.scenes[0]?.width || 800) / 2,
        y: (cloned.scenes[0]?.height || 500) / 2,
        zoom: 1
    };
    clearUndoHistory();
    const titleEl = document.getElementById("studio-game-title");
    if (titleEl) titleEl.value = cloned.title || "Без названия";
    switchMainView("studio");
    syncStudioHeaderControls();
    renderStudioAll();
    showToast(`Открыт проект «${cloned.title}»`, "ПРОЕКТ");
}

export async function duplicateSavedProject(projectId) {
    const found = getAllUserSavedProjects().find(p => p.id === projectId);
    if (!found) return;
    const copy = normalizeProjectStructure(JSON.parse(JSON.stringify(found)));
    delete copy._source;
    copy.id = "proj-" + uid();
    copy.title = (copy.title || "Проект") + " (копия)";
    copy.updatedAtLocal = Date.now();
    userState.localProjects.unshift(copy);
    saveLocalSaves();
    if (userState.user?.uid) {
        try {
            await saveCloudProject(userState.user.uid, copy);
            userState.savedProjects = (await listUserProjects(userState.user.uid)).map(p => normalizeProjectStructure(p));
        } catch (_) {}
    }
    renderProfileView();
    showToast(`Создана копия «${copy.title}»`, "КОПИЯ");
}

export async function deleteSavedProject(projectId) {
    userState.localProjects = userState.localProjects.filter(p => p.id !== projectId);
    saveLocalSaves();
    if (userState.user?.uid && userState.savedProjects.some(p => p.id === projectId)) {
        try {
            await deleteCloudProject(projectId);
            userState.savedProjects = userState.savedProjects.filter(p => p.id !== projectId);
        } catch (_) {
            showToast("Не удалось удалить проект из облака", "ERR");
        }
    }
    renderProfileView();
    showToast("Проект удалён");
}

export async function deleteSavedPixelAsset(assetId) {
    userState.localAssets = userState.localAssets.filter(a => a.id !== assetId);
    studioState.project.assets = (studioState.project.assets || []).filter(a => a.id !== assetId);
    saveLocalSaves();
    if (userState.user?.uid && userState.cloudAssets.some(a => a.id === assetId)) {
        try {
            await deleteUserPixelAsset(assetId);
            userState.cloudAssets = userState.cloudAssets.filter(a => a.id !== assetId);
        } catch (_) {}
    }
    renderProfileView();
    renderPixelAssetBrowser();
    showToast("Пиксельный ассет удалён");
}

export function exportCurrentProjectJson() {
    const title = document.getElementById("studio-game-title")?.value.trim() || studioState.project.title || "glassweb_project";
    const data = normalizeProjectStructure(JSON.parse(JSON.stringify(studioState.project)));
    data.title = title;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${title.replace(/\s+/g, "_").toLowerCase()}.glassweb.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    showToast("Проект экспортирован в JSON", "JSON");
}

export function triggerImportProjectJson() {
    document.getElementById("import-project-file")?.click();
}

export function handleImportProjectJsonFile(e) {
    const file = e.target?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
        try {
            const parsed = JSON.parse(String(reader.result || "{}"));
            const proj = normalizeProjectStructure(parsed);
            if (!proj.id) proj.id = "proj-" + uid();
            studioState.project = proj;
            studioState.selectedSpriteId = proj.scenes[0]?.sprites[0]?.id || null;
            clearUndoHistory();
            const titleEl = document.getElementById("studio-game-title");
            if (titleEl) titleEl.value = proj.title || "Импортированный проект";
            switchMainView("studio");
            syncStudioHeaderControls();
            renderStudioAll();
            showToast(`Импортирован проект «${proj.title}»`, "JSON");
        } catch (_) {
            showToast("Некорректный JSON-файл проекта", "ERR");
        }
    };
    reader.readAsText(file);
    e.target.value = "";
}

export function renderHeaderAccountWidget() {
    const slot = document.getElementById("header-account-slot");
    if (!slot) return;
    if (!userState.user) {
        slot.innerHTML = `
            <button type="button" onclick="handleGoogleLogin()" class="vision-pill px-3.5 py-2 rounded-2xl text-xs font-bold text-white flex items-center gap-2">
                <span>Войти (Google)</span>
            </button>`;
        return;
    }
    const name = userState.profile?.displayName || userState.user.displayName || "Creator";
    const avatarAsset = userState.profile?.avatarAssetId ? findPixelAsset(userState.profile.avatarAssetId) : null;
    const avatarHtml = avatarAsset
        ? `<img src="${getPixelAssetDataUrl(avatarAsset)}" alt="" class="w-6 h-6 rounded-lg object-contain pixelated bg-black/50 p-0.5">`
        : (userState.user.photoURL
            ? `<img src="${escapeHtml(userState.user.photoURL)}" alt="" class="w-6 h-6 rounded-full object-cover" referrerpolicy="no-referrer">`
            : `<span class="w-6 h-6 rounded-full bg-sky-500/30 text-sky-200 flex items-center justify-center text-[11px] font-bold">${escapeHtml(name.charAt(0).toUpperCase())}</span>`);

    slot.innerHTML = `
        <button type="button" onclick="switchMainView('profile')" class="vision-pill pl-1.5 pr-3 py-1.5 rounded-2xl text-xs font-semibold text-white flex items-center gap-2">
            ${avatarHtml}
            <span class="max-w-[110px] truncate hidden sm:inline">${escapeHtml(name)}</span>
        </button>`;
}

export function renderProfileView() {
    const authCard = document.getElementById("profile-account-card");
    const projectsGrid = document.getElementById("profile-projects-grid");
    const assetsGrid = document.getElementById("profile-assets-grid");
    const publishedGrid = document.getElementById("profile-published-grid");
    if (!authCard) return;

    if (!userState.user) {
        authCard.innerHTML = `
        <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div class="space-y-1">
                <h2 class="text-xl font-extrabold text-white tracking-tight">Личный профиль и облачные сохранения</h2>
                <p class="text-xs sm:text-sm text-zinc-400 max-w-xl">Войдите через Google, чтобы синхронизировать проекты, библиотеку пиксельных спрайтов и опубликованные игры между устройствами. Локальные сохранения доступны ниже без входа.</p>
            </div>
            <button type="button" onclick="handleGoogleLogin()" class="apple-btn px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-bold text-white shrink-0">
                Войти через Google
            </button>
        </div>`;
    } else {
        const p = userState.profile || {
            displayName: userState.user.displayName || "Creator",
            handle: "@creator",
            bio: "",
            avatarAssetId: ""
        };
        const spriteOptions = getAllAvailablePixelAssets().filter(a => a.category === "sprite").slice(0, 12);
        const curAvatar = p.avatarAssetId ? findPixelAsset(p.avatarAssetId) : null;
        const avatarPreview = curAvatar
            ? `<img src="${getPixelAssetDataUrl(curAvatar)}" alt="" class="w-16 h-16 object-contain pixelated">`
            : (userState.user.photoURL
                ? `<img src="${escapeHtml(userState.user.photoURL)}" alt="" class="w-16 h-16 rounded-2xl object-cover" referrerpolicy="no-referrer">`
                : `<span class="text-2xl font-black text-sky-300">${escapeHtml((p.displayName || "C").charAt(0).toUpperCase())}</span>`);

        authCard.innerHTML = `
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div class="lg:col-span-5 flex items-start gap-4">
                <div class="w-20 h-20 rounded-2xl pixel-checker border border-white/15 flex items-center justify-center overflow-hidden shrink-0">
                    ${avatarPreview}
                </div>
                <div class="space-y-1 min-w-0">
                    <div class="text-lg font-extrabold text-white truncate">${escapeHtml(p.displayName)}</div>
                    <div class="text-xs font-mono text-sky-300">${escapeHtml(p.handle || "@creator")}</div>
                    <div class="text-[11px] text-zinc-400 truncate">${escapeHtml(userState.user.email || "")}</div>
                    <div class="pt-1 flex items-center gap-2">
                        <span class="text-[10.5px] font-mono px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">Cloud Sync активен</span>
                        <button type="button" onclick="handleSignOut()" class="text-[11px] text-rose-300 hover:text-rose-200 underline">Выйти</button>
                    </div>
                </div>
            </div>

            <div class="lg:col-span-7 space-y-3">
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                        <label class="block text-[10.5px] text-zinc-400 mb-1">Имя профиля</label>
                        <input id="prof-display-name" type="text" value="${escapeHtml(p.displayName)}" class="w-full bg-black/40 border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white">
                    </div>
                    <div>
                        <label class="block text-[10.5px] text-zinc-400 mb-1">Никнейм (@handle)</label>
                        <input id="prof-handle" type="text" value="${escapeHtml(p.handle || "@creator")}" class="w-full bg-black/40 border border-white/15 rounded-xl px-3 py-1.5 text-xs font-mono text-white">
                    </div>
                    <div class="sm:col-span-2">
                        <label class="block text-[10.5px] text-zinc-400 mb-1">О себе</label>
                        <input id="prof-bio" type="text" value="${escapeHtml(p.bio || "")}" placeholder="Пишу игры на GlassWeb..." class="w-full bg-black/40 border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white">
                    </div>
                </div>
                <div class="space-y-1.5">
                    <div class="text-[10.5px] text-zinc-400">Пиксельный аватар профиля</div>
                    <div class="flex flex-wrap items-center gap-1.5">
                        ${spriteOptions.map(a => `
                            <button type="button" onclick="selectProfileAvatar('${a.id}')" title="${escapeHtml(a.name)}"
                                    class="w-9 h-9 rounded-lg p-1 border transition-all ${p.avatarAssetId === a.id ? 'bg-sky-500/25 border-sky-400 scale-105' : 'bg-white/5 border-white/10 hover:bg-white/15'}">
                                <img src="${getPixelAssetDataUrl(a)}" alt="" class="w-full h-full object-contain pixelated">
                            </button>
                        `).join("")}
                    </div>
                </div>
                <div class="flex justify-end">
                    <button type="button" onclick="saveProfileSettings()" class="apple-btn px-4 py-2 rounded-xl text-xs font-bold text-white">
                        Сохранить профиль
                    </button>
                </div>
            </div>
        </div>`;
    }

    // Сохранённые проекты (облачные + локальные)
    const saved = getAllUserSavedProjects();
    if (projectsGrid) {
        if (!saved.length) {
            projectsGrid.innerHTML = `<div class="col-span-full p-8 text-center rounded-2xl border border-dashed border-white/15 text-xs text-zinc-400">Пока нет сохранённых проектов. Откройте Студию и нажмите «Сохранить» (или Ctrl+S).</div>`;
        } else {
            projectsGrid.innerHTML = saved.map(proj => {
                const scCount = proj.scenes?.length || 1;
                const badge = proj._source === "cloud"
                    ? `<span class="text-[10px] font-mono px-2 py-0.5 rounded-lg bg-sky-500/20 text-sky-300 border border-sky-400/30">Cloud</span>`
                    : `<span class="text-[10px] font-mono px-2 py-0.5 rounded-lg bg-white/10 text-zinc-300 border border-white/15">Local</span>`;
                return `
                <article class="vision-glass rounded-2xl p-4 space-y-3 border border-white/12 flex flex-col justify-between">
                    <div class="space-y-1.5">
                        <div class="flex items-center justify-between gap-2">
                            <h4 class="text-sm font-bold text-white truncate">${escapeHtml(proj.title || "Без названия")}</h4>
                            ${badge}
                        </div>
                        <div class="text-[11px] font-mono text-zinc-400">Сцен: ${scCount} · Ассетов: ${(proj.assets || []).length}</div>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5 pt-1">
                        <button type="button" onclick="openSavedProjectInStudio('${proj.id}')" class="apple-btn flex-1 py-1.5 px-3 rounded-xl text-xs font-bold text-white">Открыть</button>
                        <button type="button" onclick="duplicateSavedProject('${proj.id}')" class="vision-pill px-2.5 py-1.5 rounded-xl text-xs font-semibold text-zinc-200">Копия</button>
                        <button type="button" onclick="deleteSavedProject('${proj.id}')" class="vision-pill px-2.5 py-1.5 rounded-xl text-xs font-semibold text-rose-300 hover:bg-rose-500/20">Удалить</button>
                    </div>
                </article>`;
            }).join("");
        }
    }

    // Личная библиотека пиксель-арта
    const customAssetsMap = new Map();
    userState.localAssets.forEach(a => customAssetsMap.set(a.id, a));
    userState.cloudAssets.forEach(a => customAssetsMap.set(a.id, a));
    const customAssets = Array.from(customAssetsMap.values());
    if (assetsGrid) {
        if (!customAssets.length) {
            assetsGrid.innerHTML = `<div class="col-span-full p-6 text-center rounded-2xl border border-dashed border-white/15 text-xs text-zinc-400">Ваши нарисованные спрайты, текстуры и фоны появятся здесь после сохранения в Пиксель-редакторе.</div>`;
        } else {
            const catLabels = { sprite: "Спрайт", texture: "Текстура", background: "Фон" };
            assetsGrid.innerHTML = customAssets.map(a => `
                <div class="vision-glass rounded-2xl p-3 border border-white/12 flex flex-col items-center gap-2">
                    <div class="w-16 h-16 rounded-xl pixel-checker border border-white/10 flex items-center justify-center overflow-hidden p-1.5">
                        <img src="${getPixelAssetDataUrl(a)}" alt="${escapeHtml(a.name)}" class="w-full h-full object-contain pixelated">
                    </div>
                    <div class="text-center w-full">
                        <div class="text-xs font-bold text-white truncate">${escapeHtml(a.name)}</div>
                        <div class="text-[10px] font-mono text-zinc-400">${catLabels[a.category] || a.category} · ${a.width}×${a.height}</div>
                    </div>
                    <div class="flex items-center gap-1 w-full">
                        <button type="button" onclick="switchMainView('pixel'); loadAssetIntoPixelEditor('${a.id}')" class="vision-pill flex-1 py-1 rounded-lg text-[11px] font-semibold text-sky-200">Редакт.</button>
                        <button type="button" onclick="deleteSavedPixelAsset('${a.id}')" class="vision-pill px-2 py-1 rounded-lg text-[11px] text-rose-300">✕</button>
                    </div>
                </div>
            `).join("");
        }
    }

    // Опубликованные игры пользователя
    if (publishedGrid) {
        const myHandle = userState.profile?.handle;
        const myGames = appState.projects.filter(p =>
            (userState.user?.uid && p.ownerId === userState.user.uid) ||
            (myHandle && p.author === myHandle)
        );
        if (!myGames.length) {
            publishedGrid.innerHTML = `<div class="col-span-full p-6 text-center rounded-2xl border border-dashed border-white/15 text-xs text-zinc-400">Опубликованных игр пока нет. Нажмите «Опубликовать» в Студии, чтобы попасть в Каталог Топ-1.</div>`;
        } else {
            publishedGrid.innerHTML = myGames.map(g => `
                <div class="vision-glass rounded-2xl p-4 border border-white/12 flex items-center justify-between gap-3">
                    <div class="min-w-0">
                        <div class="text-sm font-bold text-white truncate">${escapeHtml(g.title)}</div>
                        <div class="text-[11px] font-mono text-zinc-400">Просмотры: ${formatNumber(g.views)} · Лайки: ${formatNumber(g.likes)}</div>
                    </div>
                    <button type="button" onclick="openGamePlayer('${g.id}')" class="apple-btn px-3.5 py-1.5 rounded-xl text-xs font-bold text-white shrink-0">Играть</button>
                </div>
            `).join("");
        }
    }
}

/* ============================================================================
 * 4. НАВИГАЦИЯ (КАТАЛОГ / СТУДИЯ / ПИКСЕЛЬ-АРТ / ПРОФИЛЬ), КАТАЛОГ И ПЛЕЕР
 * ============================================================================ */

export function switchMainView(view) {
    appState.activeView = view;
    const views = {
        catalog: { el: "view-catalog", btn: "nav-catalog-btn" },
        studio: { el: "view-studio", btn: "nav-studio-btn" },
        pixel: { el: "view-pixel-editor", btn: "nav-pixel-btn" },
        profile: { el: "view-profile", btn: "nav-profile-btn" }
    };

    if (view !== "studio" && studioState.testing) {
        toggleStudioTest();
    }

    Object.entries(views).forEach(([key, cfg]) => {
        const el = document.getElementById(cfg.el);
        const btn = document.getElementById(cfg.btn);
        const active = key === view;
        if (el) el.classList.toggle("hidden", !active);
        if (btn) {
            btn.className = active
                ? "px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all bg-white text-slate-950 shadow"
                : "px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all text-zinc-300 hover:text-white";
        }
    });

    if (view === "studio") {
        syncStudioHeaderControls();
        renderStudioAll();
    } else if (view === "pixel") {
        syncPixelEditorUI();
        renderPixelEditorCanvas();
    } else if (view === "profile") {
        renderProfileView();
    } else {
        renderCatalogFeed();
    }
}

export function createBlankAndOpenStudio() {
    resetToBlankProject();
    switchMainView("studio");
    syncStudioHeaderControls();
    renderStudioAll();
    showToast("Новый пиксельный проект готов", "НОВЫЙ");
}

export function setCatalogSort(mode) {
    appState.sortBy = mode;
    const topBtn = document.getElementById("sort-top-btn");
    const newBtn = document.getElementById("sort-new-btn");
    if (mode === "top") {
        topBtn.className = "px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold bg-white text-slate-950 shadow transition-all";
        newBtn.className = "vision-pill px-4 py-2 rounded-2xl text-xs sm:text-sm font-semibold text-zinc-300";
    } else {
        newBtn.className = "px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold bg-white text-slate-950 shadow transition-all";
        topBtn.className = "vision-pill px-4 py-2 rounded-2xl text-xs sm:text-sm font-semibold text-zinc-300";
    }
    renderCatalogFeed();
}

export function renderProjectThumb(canvas, proj) {
    if (!canvas) return;
    normalizeProjectStructure(proj);
    const firstScene = proj.scenes[0];
    const ctx = canvas.getContext("2d");
    const W = canvas.width;
    const H = canvas.height;
    const bgAsset = firstScene.bgAssetId ? findPixelAsset(firstScene.bgAssetId, proj.assets) : null;
    drawStageBackground(ctx, W, H, firstScene.bgTheme, bgAsset, firstScene.bgMode);
    ctx.save();
    ctx.scale(W / (firstScene.width || 800), H / (firstScene.height || 500));
    (firstScene.sprites || []).forEach(sp => {
        if (sp.visible) drawSpriteEntity(ctx, sp, false, proj.assets, false, 1);
    });
    ctx.restore();
}

export function renderCatalogFeed() {
    const promoProj = appState.projects.find(p => p.id === appState.promotedProjectId) || appState.projects[0];
    if (promoProj) {
        document.getElementById("promo-game-title").textContent = promoProj.title;
        document.getElementById("promo-game-desc").textContent = promoProj.description;
        document.getElementById("promo-author-badge").textContent = promoProj.author;
        document.getElementById("promo-play-btn").onclick = () => openGamePlayer(promoProj.id);
        renderProjectThumb(document.getElementById("promo-thumb-canvas"), promoProj);
    }

    const q = (document.getElementById("catalog-search")?.value || "").trim().toLowerCase();
    let list = [...appState.projects];
    if (q) {
        list = list.filter(p =>
            p.title.toLowerCase().includes(q) ||
            p.author.toLowerCase().includes(q) ||
            (p.description || "").toLowerCase().includes(q)
        );
    }

    if (appState.sortBy === "top") {
        list.sort((a, b) => (b.likes * 10 + b.views) - (a.likes * 10 + a.views));
    } else {
        list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    }

    const grid = document.getElementById("catalog-grid");
    if (!grid) return;
    grid.innerHTML = list.map((proj, idx) => {
        const rank = idx + 1;
        const isUpvoted = appState.upvotedIds.includes(proj.id);
        const rankBadge = rank === 1
            ? `<span class="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 text-[11px] font-extrabold shadow">ТОП #1</span>`
            : `<span class="px-2.5 py-0.5 rounded-full bg-black/70 border border-white/15 text-zinc-200 text-[11px] font-mono font-bold">#${rank}</span>`;
        const scCount = proj.scenes?.length || 1;
        const worldBadge = scCount > 1
            ? `${scCount} комнат`
            : (proj.scenes?.[0]?.worldMode === "borderless" ? "Безрамочный" : `${proj.scenes?.[0]?.width || 800}×${proj.scenes?.[0]?.height || 500}`);

        return `
        <article class="vision-glass rounded-[26px] overflow-hidden flex flex-col justify-between border border-white/12 hover:border-sky-400/40 transition-all group">
            <div>
                <div class="relative aspect-video bg-black/60 overflow-hidden cursor-pointer" onclick="openGamePlayer('${proj.id}')">
                    <canvas id="thumb-${proj.id}" width="480" height="270" class="w-full h-full object-cover pixelated group-hover:scale-105 transition-transform duration-300"></canvas>
                    <div class="absolute top-3 left-3">${rankBadge}</div>
                    <div class="absolute top-3 right-3 px-2.5 py-0.5 rounded-full bg-black/70 border border-white/15 text-[10.5px] font-mono text-zinc-200">
                        ${worldBadge}
                    </div>
                </div>

                <div class="p-4 space-y-2">
                    <div class="flex items-center justify-between text-xs text-zinc-400 font-mono">
                        <span>${escapeHtml(proj.author)}</span>
                        <span>Просм.: ${formatNumber(proj.views)}</span>
                    </div>
                    <h3 class="text-base sm:text-lg font-extrabold text-white leading-snug">${escapeHtml(proj.title)}</h3>
                    <p class="text-xs text-zinc-400 line-clamp-2">${escapeHtml(proj.description || "")}</p>
                </div>
            </div>

            <div class="px-4 pb-4 pt-1 flex items-center justify-between gap-2">
                <button type="button" onclick="openGamePlayer('${proj.id}')" class="apple-btn flex-1 py-2 px-3 rounded-xl text-xs font-bold text-white">
                    Играть
                </button>
                <button type="button" onclick="toggleUpvoteProject('${proj.id}')" class="vision-pill px-3 py-2 rounded-xl text-xs font-bold font-mono ${isUpvoted ? 'text-rose-400 border-rose-400/40 bg-rose-500/15' : 'text-zinc-200'}">
                    ♥ ${formatNumber(proj.likes)}
                </button>
                <button type="button" onclick="openDonateModal('${escapeHtml(proj.author)}')" title="Поддержать автора" class="vision-pill px-3 py-2 rounded-xl text-xs font-bold text-amber-300">
                    Донат
                </button>
            </div>
        </article>`;
    }).join("");

    list.forEach(proj => {
        renderProjectThumb(document.getElementById(`thumb-${proj.id}`), proj);
    });
}

export function toggleUpvoteProject(id) {
    const proj = appState.projects.find(p => p.id === id);
    if (!proj) return;
    const idx = appState.upvotedIds.indexOf(id);
    if (idx === -1) {
        appState.upvotedIds.push(id);
        proj.likes++;
        showToast("Голос учтён в рейтинге Топ-1", "♥");
    } else {
        appState.upvotedIds.splice(idx, 1);
        proj.likes = Math.max(0, proj.likes - 1);
    }
    saveAppState();
    if (proj.published && userState.user?.uid) {
        incrementPublishedGameStat(proj.id, proj.likes, proj.views).catch(() => {});
    }
    renderCatalogFeed();
}

/* ============================================================================
 * 5. МОДАЛЬНЫЙ ПЛЕЕР ИГРЫ (60 FPS)
 * ============================================================================ */

export function openGamePlayer(id) {
    const proj = appState.projects.find(p => p.id === id);
    if (!proj) return;
    activePlayerProjectId = id;
    proj.views = (proj.views || 0) + 1;
    saveAppState();
    if (proj.published && userState.user?.uid) {
        incrementPublishedGameStat(proj.id, proj.likes, proj.views).catch(() => {});
    }

    document.getElementById("pl-title").textContent = proj.title;
    document.getElementById("pl-author").textContent = proj.author;
    document.getElementById("pl-desc").textContent = proj.description || "";
    const likeBtn = document.getElementById("pl-like-btn");
    likeBtn.onclick = () => {
        toggleUpvoteProject(id);
        likeBtn.textContent = `♥ ${formatNumber(proj.likes)}`;
    };
    likeBtn.textContent = `♥ ${formatNumber(proj.likes)}`;
    document.getElementById("pl-donate-btn").onclick = () => openDonateModal(proj.author);

    const modal = document.getElementById("player-modal");
    modal.classList.remove("hidden");
    modal.classList.add("flex");

    startPlayerRuntime(proj);
}

export function startPlayerRuntime(proj) {
    if (activePlayerEngine) {
        activePlayerEngine.destroy();
        activePlayerEngine = null;
    }
    const canvas = document.getElementById("player-canvas");
    activePlayerEngine = new ScratchGameEngine(canvas, proj, {
        onSceneChange: (sc) => {
            document.getElementById("pl-scene-badge").textContent = `${sc.name} (${sc.width}×${sc.height})`;
        },
        onChoiceShow: (prompt, optA, optB, cb) => {
            const ov = document.getElementById("player-choice-overlay");
            document.getElementById("player-choice-prompt").textContent = prompt;
            const bA = document.getElementById("player-choice-btn-a");
            const bB = document.getElementById("player-choice-btn-b");
            bA.textContent = optA;
            bB.textContent = optB;
            ov.classList.remove("hidden");
            bA.onclick = () => { ov.classList.add("hidden"); cb("A"); };
            bB.onclick = () => { ov.classList.add("hidden"); cb("B"); };
        },
        onChoiceHide: () => document.getElementById("player-choice-overlay").classList.add("hidden")
    });
    activePlayerEngine.start();
}

export function restartPlayerGame() {
    const proj = appState.projects.find(p => p.id === activePlayerProjectId);
    if (proj) startPlayerRuntime(proj);
}

export function closePlayerModal() {
    if (activePlayerEngine) {
        activePlayerEngine.destroy();
        activePlayerEngine = null;
    }
    const modal = document.getElementById("player-modal");
    modal.classList.add("hidden");
    modal.classList.remove("flex");
    renderCatalogFeed();
}

/* ============================================================================
 * 6. ПРОМО-СЛОТ, ДОНАТЫ И ПУБЛИКАЦИЯ В КАТАЛОГ ТОП-1
 * ============================================================================ */

export function openPromoModal() {
    const sel = document.getElementById("promo-select-game");
    sel.innerHTML = appState.projects.map(p =>
        `<option value="${p.id}">${escapeHtml(p.title)} (${escapeHtml(p.author)})</option>`
    ).join("");
    const m = document.getElementById("promo-modal");
    m.classList.remove("hidden");
    m.classList.add("flex");
}

export function closePromoModal() {
    const m = document.getElementById("promo-modal");
    m.classList.add("hidden");
    m.classList.remove("flex");
}

export function confirmBuyPromo() {
    const id = document.getElementById("promo-select-game").value;
    if (id) {
        appState.promotedProjectId = id;
        appState.promoExpiresAt = Date.now() + 24 * 3600 * 1000;
        saveAppState();
        renderCatalogFeed();
        showToast("Игра закреплена в Промо-слоте на 24 часа", "ПРОМО");
    }
    closePromoModal();
}

export function openDonateModal(author) {
    activeDonateAuthor = author || "@creator";
    document.getElementById("donate-author-name").textContent = activeDonateAuthor;
    const m = document.getElementById("donate-modal");
    m.classList.remove("hidden");
    m.classList.add("flex");
}

export function closeDonateModal() {
    const m = document.getElementById("donate-modal");
    m.classList.add("hidden");
    m.classList.remove("flex");
}

export function sendDonateTip(amount) {
    closeDonateModal();
    showToast(`Отправлено $${amount} автору ${activeDonateAuthor}`, "ДОНАТ");
}

export function openPublishModal() {
    const pubAuthor = document.getElementById("pub-author");
    if (pubAuthor && userState.profile?.handle) {
        pubAuthor.value = userState.profile.handle;
    }
    const m = document.getElementById("publish-modal");
    m.classList.remove("hidden");
    m.classList.add("flex");
}

export function closePublishModal() {
    const m = document.getElementById("publish-modal");
    m.classList.add("hidden");
    m.classList.remove("flex");
}

export async function confirmPublishGame() {
    if (studioState.testing) toggleStudioTest();
    const title = document.getElementById("studio-game-title").value.trim() || "Авторская Игра";
    const author = document.getElementById("pub-author").value.trim() || userState.profile?.handle || "@creator_pro";
    const description = document.getElementById("pub-desc").value.trim() || "Пиксельная игра, собранная в GlassWeb 5.0.";

    const newGame = normalizeProjectStructure({
        id: "game-" + uid(),
        title,
        description,
        author: author.startsWith("@") ? author : "@" + author,
        views: 1,
        likes: 1,
        createdAt: Date.now(),
        assets: JSON.parse(JSON.stringify(studioState.project.assets || [])),
        variables: JSON.parse(JSON.stringify(studioState.project.variables)),
        activeSceneId: studioState.project.scenes[0].id,
        scenes: JSON.parse(JSON.stringify(studioState.project.scenes))
    });

    if (userState.user?.uid) {
        try {
            const published = await publishGameToCloud(userState.user.uid, newGame);
            if (published) {
                newGame.ownerId = userState.user.uid;
                newGame.published = true;
            }
        } catch (_) {
            showToast("Опубликовано локально (облако недоступно)", "LOCAL");
        }
    }

    appState.projects.unshift(newGame);
    saveAppState();
    closePublishModal();
    switchMainView("catalog");
    showToast(`Игра «${title}» опубликована в Каталог Топ-1`, "ПУБЛИКАЦИЯ");
}

/* ============================================================================
 * 7. СВЯЗКА ПИКСЕЛЬНОГО РЕДАКТОРА, СТУДИИ И ГЛОБАЛЬНОГО API
 * ============================================================================ */

registerPixelAssetResolver(() => [
    ...(userState.localAssets || []),
    ...(userState.cloudAssets || []),
    ...(studioState.project?.assets || [])
]);

registerPixelEditorHooks({
    onSaveAsset: async (asset) => {
        upsertProjectAsset(asset);
        const lIdx = userState.localAssets.findIndex(a => a.id === asset.id);
        if (lIdx >= 0) userState.localAssets[lIdx] = asset;
        else userState.localAssets.unshift(asset);
        saveLocalSaves();

        if (userState.user?.uid) {
            try {
                const saved = await saveUserPixelAsset(userState.user.uid, asset);
                if (saved) {
                    const cIdx = userState.cloudAssets.findIndex(a => a.id === saved.id);
                    if (cIdx >= 0) userState.cloudAssets[cIdx] = saved;
                    else userState.cloudAssets.unshift(saved);
                }
            } catch (_) {}
        }
        renderStudioRightAndLeft();
        if (appState.activeView === "profile") renderProfileView();
    },
    onApplyToSprite: (asset) => {
        const sp = getSelectedSprite();
        if (!sp) {
            showToast("Выберите спрайт в Студии", "СПРАЙТ");
            return;
        }
        pushUndoSnapshot();
        if (asset.category === "texture") {
            sp.kind = "texture";
            sp.textureId = asset.id;
            sp.lockAspect = false;
        } else {
            sp.kind = "pixel";
            sp.assetId = asset.id;
        }
        switchMainView("studio");
        showToast(`Ассет «${asset.name}» применён к «${sp.name}»`, "ОК");
    },
    onApplyToSceneBg: (asset) => {
        pushUndoSnapshot();
        const sc = getActiveScene();
        sc.bgAssetId = asset.id;
        switchMainView("studio");
        showToast(`Фон «${asset.name}» применён к сцене`, "ФОН");
    },
    onToast: (msg, badge) => showToast(msg, badge || "PIXEL")
});

registerStudioCallbacks({
    openPixelEditorForAsset: (assetId, ctx) => {
        switchMainView("pixel");
        loadAssetIntoPixelEditor(assetId, ctx);
    }
});

const publicApi = {
    // Навигация, каталог и плеер
    switchMainView,
    createBlankAndOpenStudio,
    setCatalogSort,
    renderCatalogFeed,
    toggleUpvoteProject,
    openGamePlayer,
    restartPlayerGame,
    closePlayerModal,
    openPromoModal,
    closePromoModal,
    confirmBuyPromo,
    openDonateModal,
    closeDonateModal,
    sendDonateTip,
    openPublishModal,
    closePublishModal,
    confirmPublishGame,

    // Аккаунт, профиль и облачные сохранения
    handleGoogleLogin,
    handleSignOut,
    saveProfileSettings,
    selectProfileAvatar,
    saveCurrentProjectToCloud,
    openSavedProjectInStudio,
    duplicateSavedProject,
    deleteSavedProject,
    deleteSavedPixelAsset,
    exportCurrentProjectJson,
    triggerImportProjectJson,
    handleImportProjectJsonFile,

    // Сцены, история (исправленный Undo/Redo), камера, оси W×H и инспектор
    pushUndoSnapshot,
    beginUndoEdit,
    commitUndoEdit,
    performUndo,
    performRedo,
    getActiveScene,
    selectStudioSprite,
    switchStudioScene,
    addNewScene,
    duplicateActiveScene,
    moveActiveScene,
    openRenameSceneModal,
    closeRenameSceneModal,
    confirmRenameScene,
    deleteActiveScene,
    setStageTool,
    zoomStudioCamera,
    resetStudioCamera,
    fitStudioCameraToScene,
    applyCanvasSizePreset,
    updateSceneDimensions,
    updateSceneCameraProp,
    updateSceneProp,
    openSelectedSpriteInPixelEditor,
    openSceneBgInPixelEditor,
    renderStudioRightAndLeft,
    updateSpKind,
    updateSpDimension,
    scaleSelectedSpriteUniform,
    updateSpProp,
    deleteStudioSprite,
    drawStudioEditorFrame,
    toggleDebuggerPanel,
    toggleStudioTest,
    populateAddSpriteAssetOptions,
    openAddSpriteModal,
    closeAddSpriteModal,
    confirmAddSprite,
    openVariablesModal,
    closeVariablesModal,
    createStudioVariable,
    deleteStudioVariable,

    // Палитра, AST-редактор и перетаскивание существующих блоков
    setActiveBlockCategory,
    onPaletteDragStart,
    onWorkspaceBlockDragStart,
    onWorkspaceReporterDragStart,
    onAnyDragEnd,
    addPaletteBlockToSelectedSprite,
    captureKeyForBlock,
    mutateBlockProp,
    deleteBlockById,
    duplicateStack,
    autoAlignStacks,
    changeWorkspaceZoom,
    handleSlotDrop,
    openSlotPicker,
    pickReporterForSlot,
    closeSlotPicker,
    handleInsertIntoArray,
    handleWorkspaceDragOver,
    handleWorkspaceDragLeave,
    handleWorkspaceDrop,
    renderScriptWorkspace,
    handleInsertIntoStack,
    startDragStack,

    // Пиксельный редактор
    loadAssetIntoPixelEditor,
    createNewPixelAssetDraft,
    setPixelTool,
    setPixelBrushSize,
    setPixelColor,
    setPixelPalettePreset,
    togglePixelOption,
    resizePixelCanvas,
    applyPixelSizePreset,
    transformPixelCanvas,
    pixelUndo,
    pixelRedo,
    savePixelEditorAsset,
    applyPixelAssetToSelectedSprite,
    applyPixelAssetToActiveSceneBg,
    exportPixelAssetPng,
    renderPixelAssetBrowser,
    renderPixelEditorCanvas,
    BUILTIN_PIXEL_ASSETS
};

Object.assign(window, publicApi);
window.GlassWeb = {
    version: "5.0",
    appState,
    studioState,
    userState,
    api: publicApi
};

// Горячие клавиши: Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z (Undo/Redo в Студии и Пиксель-редакторе), Ctrl+S (Сохранить)
window.addEventListener("keydown", (e) => {
    const isInput = ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName);
    if ((e.ctrlKey || e.metaKey) && e.code === "KeyS") {
        e.preventDefault();
        if (appState.activeView === "pixel") {
            savePixelEditorAsset();
        } else {
            saveCurrentProjectToCloud();
        }
        return;
    }
    if (isInput) return;
    if ((e.ctrlKey || e.metaKey) && e.code === "KeyZ") {
        e.preventDefault();
        if (appState.activeView === "pixel") {
            if (e.shiftKey) pixelRedo();
            else pixelUndo();
        } else {
            if (e.shiftKey) performRedo();
            else performUndo();
        }
    } else if ((e.ctrlKey || e.metaKey) && e.code === "KeyY") {
        e.preventDefault();
        if (appState.activeView === "pixel") pixelRedo();
        else performRedo();
    }
});

// Инициализация приложения
function initGlassWebApp() {
    loadAppState();
    const titleEl = document.getElementById("studio-game-title");
    if (titleEl && studioState.project.title) titleEl.value = studioState.project.title;
    renderHeaderAccountWidget();
    renderCatalogFeed();
    syncStudioHeaderControls();
    initStudioCanvasControls();
    initPixelEditorControls();
    updatePromoCountdown();
    setInterval(updatePromoCountdown, 1000);

    subscribeAuthState((user) => {
        userState.user = user || null;
        syncCloudDataForUser(user);
    });
    syncPublishedCatalogFromCloud();
}

if (document.readyState === "loading") {
    window.addEventListener("DOMContentLoaded", initGlassWebApp);
} else {
    initGlassWebApp();
}
