/**
 * GlassWeb 5.0 — Ядро AST-движка, пиксельного рендеринга, независимого масштабирования X/Y,
 * гибкой камеры со смещением/deadzone и Web Audio синтезатора.
 */

import { findPixelAsset, getPixelAssetCanvas } from "./pixel-editor.js";

/* ============================================================================
 * 1. БАЗОВЫЕ УТИЛИТЫ И WEB AUDIO СИНТЕЗАТОР
 * ============================================================================ */

export function escapeHtml(str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

export function formatNumber(num) {
    const n = Number(num) || 0;
    if (n >= 1000000) return (n / 1000000).toFixed(1) + "M";
    if (n >= 1000) return (n / 1000).toFixed(1) + "K";
    return String(n);
}

export function showToast(msg, badge = "") {
    const box = document.getElementById("toast-container");
    if (!box) return;
    const el = document.createElement("div");
    el.className = "vision-glass-elevated px-4 py-2.5 rounded-2xl text-xs font-semibold text-white flex items-center gap-2.5 border border-white/20 shadow-xl transition-all duration-300";
    const prefix = badge ? `<span class="text-sky-300 font-mono text-[11px]">${escapeHtml(badge)}</span>` : `<span class="w-2 h-2 rounded-full bg-sky-400 shrink-0"></span>`;
    el.innerHTML = `${prefix}<span>${escapeHtml(msg)}</span>`;
    box.appendChild(el);
    setTimeout(() => {
        el.style.opacity = "0";
        el.style.transform = "translateY(8px)";
        setTimeout(() => el.remove(), 280);
    }, 2600);
}

let audioCtx = null;
export function playSynthSound(type = "coin", customHz = 520) {
    try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === "suspended") audioCtx.resume();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        const now = audioCtx.currentTime;

        if (type === "coin") {
            osc.type = "sine";
            osc.frequency.setValueAtTime(660, now);
            osc.frequency.exponentialRampToValueAtTime(1180, now + 0.14);
            gain.gain.setValueAtTime(0.14, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
            osc.start(now); osc.stop(now + 0.16);
        } else if (type === "jump") {
            osc.type = "triangle";
            osc.frequency.setValueAtTime(220, now);
            osc.frequency.exponentialRampToValueAtTime(560, now + 0.18);
            gain.gain.setValueAtTime(0.14, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
            osc.start(now); osc.stop(now + 0.19);
        } else if (type === "laser") {
            osc.type = "sawtooth";
            osc.frequency.setValueAtTime(920, now);
            osc.frequency.exponentialRampToValueAtTime(190, now + 0.14);
            gain.gain.setValueAtTime(0.11, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
            osc.start(now); osc.stop(now + 0.15);
        } else if (type === "boom") {
            osc.type = "square";
            osc.frequency.setValueAtTime(140, now);
            osc.frequency.exponentialRampToValueAtTime(38, now + 0.28);
            gain.gain.setValueAtTime(0.16, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.29);
            osc.start(now); osc.stop(now + 0.29);
        } else if (type === "portal") {
            osc.type = "sine";
            osc.frequency.setValueAtTime(320, now);
            osc.frequency.exponentialRampToValueAtTime(880, now + 0.25);
            gain.gain.setValueAtTime(0.13, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
            osc.start(now); osc.stop(now + 0.26);
        } else if (type === "win") {
            osc.type = "triangle";
            osc.frequency.setValueAtTime(523, now);
            osc.frequency.setValueAtTime(659, now + 0.09);
            osc.frequency.setValueAtTime(784, now + 0.18);
            gain.gain.setValueAtTime(0.15, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
            osc.start(now); osc.stop(now + 0.34);
        } else {
            osc.type = "sine";
            osc.frequency.setValueAtTime(Number(customHz) || 520, now);
            gain.gain.setValueAtTime(0.12, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
            osc.start(now); osc.stop(now + 0.18);
        }
    } catch (_) {
        // Web Audio может быть заблокирован до первого клика
    }
}

export function uid() {
    return "id-" + Math.random().toString(36).slice(2, 9);
}

/* ============================================================================
 * 2. ПОЛНАЯ КАРТА КЛАВИШ (НЕЗАВИСИМАЯ ОТ РАСКЛАДКИ — KeyboardEvent.code)
 * ============================================================================ */

export const KEY_LIST = [
    { code: "Any", label: "Любая клавиша" },
    { code: "Space", label: "Пробел (Space)" },
    { code: "KeyW", label: "W (Вверх)" },
    { code: "KeyA", label: "A (Влево)" },
    { code: "KeyS", label: "S (Вниз)" },
    { code: "KeyD", label: "D (Вправо)" },
    { code: "ArrowUp", label: "Стрелка Вверх" },
    { code: "ArrowDown", label: "Стрелка Вниз" },
    { code: "ArrowLeft", label: "Стрелка Влево" },
    { code: "ArrowRight", label: "Стрелка Вправо" },
    { code: "ShiftLeft", label: "Shift" },
    { code: "ControlLeft", label: "Ctrl" },
    { code: "Enter", label: "Enter" },
    { code: "Escape", label: "Esc" },
    { code: "KeyE", label: "E" },
    { code: "KeyQ", label: "Q" },
    { code: "KeyF", label: "F" },
    { code: "KeyR", label: "R" },
    { code: "KeyZ", label: "Z" },
    { code: "KeyX", label: "X" },
    { code: "KeyC", label: "C" },
    { code: "Digit1", label: "1" },
    { code: "Digit2", label: "2" },
    { code: "Digit3", label: "3" },
    { code: "Digit4", label: "4" },
    { code: "Digit5", label: "5" },
    { code: "Digit6", label: "6" },
    { code: "Digit7", label: "7" },
    { code: "Digit8", label: "8" },
    { code: "Digit9", label: "9" },
    { code: "Digit0", label: "0" },
    { code: "Mouse0", label: "ЛКМ (Клик мыши)" },
    { code: "Mouse2", label: "ПКМ (Правая кнопка)" }
];

export function buildKeyOptionsHtml(selectedCode) {
    const exists = KEY_LIST.some(k => k.code === selectedCode);
    let html = KEY_LIST.map(k =>
        `<option value="${k.code}" ${k.code === selectedCode ? "selected" : ""}>${k.label}</option>`
    ).join("");
    if (!exists && selectedCode) {
        html += `<option value="${escapeHtml(selectedCode)}" selected>${escapeHtml(selectedCode)}</option>`;
    }
    return html;
}

/* ============================================================================
 * 3. НОРМАЛИЗАЦИЯ ПРОЕКТА, РАЗМЕРОВ СПРАЙТОВ (W × H) И НАСТРОЕК КАМЕРЫ
 * ============================================================================ */

export function getSpriteDimensions(sp) {
    if (!sp) return { w: 48, h: 48 };
    const baseSize = Math.max(8, Number(sp.size) || 48);
    if (sp.kind === "rect" || sp.kind === "texture") {
        const w = Math.max(8, Number(sp.width) || baseSize || 120);
        const h = Math.max(8, Number(sp.height) || 28);
        return { w, h };
    }
    const w = Math.max(8, Number(sp.width) || baseSize);
    const h = Math.max(8, Number(sp.height) || baseSize);
    return { w, h };
}

export function normalizeSpriteEntity(sp) {
    if (!sp) return sp;
    // Полный отказ от emoji: legacy-спрайты переводятся в пиксельный режим
    if (!sp.kind || sp.kind === "emoji") {
        sp.kind = "pixel";
    }
    if (sp.kind === "pixel" && !sp.assetId) {
        sp.assetId = "px-fox-hero";
    }
    if (sp.kind === "texture" && !sp.textureId) {
        sp.textureId = "tx-cyber-brick";
    }
    const dims = getSpriteDimensions(sp);
    sp.width = Math.round(dims.w);
    sp.height = Math.round(dims.h);
    sp.size = Math.round((sp.width + sp.height) / 2);
    if (sp.tileScale === undefined) sp.tileScale = 2;
    if (sp.lockAspect === undefined) {
        sp.lockAspect = sp.kind !== "rect" && sp.kind !== "texture";
    }
    if (sp.visible === undefined) sp.visible = true;
    if (sp.rotation === undefined) sp.rotation = 0;
    if (!Array.isArray(sp.stacks)) sp.stacks = [];
    return sp;
}

export function normalizeCameraConfig(cam) {
    const src = cam || {};
    return {
        target: src.target || "none",
        smooth: Math.max(0.02, Math.min(1, Number(src.smooth) || 0.15)),
        zoom: Math.max(25, Math.min(300, Number(src.zoom) || 100)),
        offsetX: Math.max(-1500, Math.min(1500, Number(src.offsetX) || 0)),
        offsetY: Math.max(-1500, Math.min(1500, Number(src.offsetY) || 0)),
        deadzone: Math.max(0, Math.min(400, Number(src.deadzone) || 0)),
        clampToBounds: Boolean(src.clampToBounds)
    };
}

export function normalizeProjectStructure(proj) {
    if (!proj) return proj;
    if (!proj.id) proj.id = "proj-" + Math.random().toString(36).slice(2, 9);
    if (!Array.isArray(proj.assets)) proj.assets = [];
    if (!Array.isArray(proj.scenes) || proj.scenes.length === 0) {
        const scId = "sc-" + (proj.id || uid());
        proj.scenes = [{
            id: scId,
            name: "Комната 1",
            worldMode: proj.worldMode || "bounded",
            width: proj.width || 800,
            height: proj.height || 500,
            bgTheme: proj.bgTheme || "deep-space",
            bgAssetId: proj.bgAssetId || "",
            bgMode: proj.bgMode || "stretch",
            showGrid: proj.showGrid !== undefined ? proj.showGrid : true,
            camera: normalizeCameraConfig(proj.camera),
            sprites: proj.sprites || []
        }];
        proj.activeSceneId = scId;
    }
    if (!proj.activeSceneId || !proj.scenes.some(s => s.id === proj.activeSceneId)) {
        proj.activeSceneId = proj.scenes[0].id;
    }
    if (!Array.isArray(proj.variables)) {
        proj.variables = [];
    }
    proj.scenes.forEach((sc, i) => {
        if (!sc.name) sc.name = `Комната ${i + 1}`;
        sc.width = Math.max(320, Math.min(4000, Number(sc.width) || 800));
        sc.height = Math.max(320, Math.min(4000, Number(sc.height) || 500));
        sc.bgAssetId = sc.bgAssetId || "";
        sc.bgMode = sc.bgMode === "tile" ? "tile" : "stretch";
        sc.camera = normalizeCameraConfig(sc.camera);
        if (!Array.isArray(sc.sprites)) sc.sprites = [];
        sc.sprites.forEach(sp => normalizeSpriteEntity(sp));
    });
    return proj;
}

/* ============================================================================
 * 4. ОТРИСОВКА ФОНОВ, ТЕКСТУР, ПИКСЕЛЬНЫХ СПРАЙТОВ И РУЧЕК МАСШТАБИРОВАНИЯ
 * ============================================================================ */

export function drawStageBackground(ctx, w, h, theme, bgAsset = null, bgMode = "stretch") {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    if (theme === "cyber-grid") {
        grad.addColorStop(0, "#050b18");
        grad.addColorStop(1, "#0f172a");
    } else if (theme === "neon-night") {
        grad.addColorStop(0, "#140724");
        grad.addColorStop(1, "#090d1e");
    } else if (theme === "frosted-light") {
        grad.addColorStop(0, "#e2e8f0");
        grad.addColorStop(1, "#cbd5e1");
    } else if (theme === "dungeon-dark") {
        grad.addColorStop(0, "#111015");
        grad.addColorStop(1, "#1e1b24");
    } else {
        grad.addColorStop(0, "#04060d");
        grad.addColorStop(1, "#0c1226");
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    if (bgAsset) {
        const bgCanvas = getPixelAssetCanvas(bgAsset);
        if (bgCanvas) {
            ctx.save();
            ctx.imageSmoothingEnabled = false;
            if (bgMode === "tile") {
                const scale = 3;
                const tw = bgCanvas.width * scale;
                const th = bgCanvas.height * scale;
                for (let y = 0; y < h; y += th) {
                    for (let x = 0; x < w; x += tw) {
                        ctx.drawImage(bgCanvas, x, y, tw, th);
                    }
                }
            } else {
                ctx.drawImage(bgCanvas, 0, 0, w, h);
            }
            ctx.restore();
        }
    }
}

export function drawInfiniteWorldGrid(ctx, cam, viewW, viewH, theme) {
    const step = 50;
    const halfW = (viewW / 2) / cam.zoom;
    const halfH = (viewH / 2) / cam.zoom;
    const left = Math.floor((cam.x - halfW) / step) * step;
    const right = Math.ceil((cam.x + halfW) / step) * step;
    const top = Math.floor((cam.y - halfH) / step) * step;
    const bottom = Math.ceil((cam.y + halfH) / step) * step;

    ctx.strokeStyle = theme === "frosted-light" ? "rgba(15, 23, 42, 0.08)" : "rgba(56, 189, 248, 0.09)";
    ctx.lineWidth = 1 / cam.zoom;
    ctx.beginPath();
    for (let x = left; x <= right; x += step) {
        ctx.moveTo(x, top);
        ctx.lineTo(x, bottom);
    }
    for (let y = top; y <= bottom; y += step) {
        ctx.moveTo(left, y);
        ctx.lineTo(right, y);
    }
    ctx.stroke();
}

export function getResizeHandleOffsets(w, h) {
    const hw = w / 2;
    const hh = h / 2;
    return [
        { id: "nw", dx: -hw, dy: -hh },
        { id: "n",  dx: 0,   dy: -hh },
        { id: "ne", dx: hw,  dy: -hh },
        { id: "e",  dx: hw,  dy: 0   },
        { id: "se", dx: hw,  dy: hh  },
        { id: "s",  dx: 0,   dy: hh  },
        { id: "sw", dx: -hw, dy: hh  },
        { id: "w",  dx: -hw, dy: 0   }
    ];
}

export function drawSpriteEntity(ctx, sp, isSelected = false, extraAssets = [], showHandles = false, viewZoom = 1) {
    const { w, h } = getSpriteDimensions(sp);

    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.rotate(((sp.rotation || 0) * Math.PI) / 180);

    const textureAsset = sp.textureId ? findPixelAsset(sp.textureId, extraAssets) : null;
    const pixelAsset = sp.assetId ? findPixelAsset(sp.assetId, extraAssets) : null;

    if (sp.kind === "texture" || (sp.kind === "rect" && textureAsset)) {
        const radius = Math.min(8, w / 4, h / 4);
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2, w, h, radius);
        ctx.clip();

        if (textureAsset) {
            const tileCanvas = getPixelAssetCanvas(textureAsset);
            if (tileCanvas) {
                ctx.imageSmoothingEnabled = false;
                const scale = Math.max(1, Number(sp.tileScale) || 2);
                const tw = tileCanvas.width * scale;
                const th = tileCanvas.height * scale;
                for (let ty = -h / 2; ty < h / 2; ty += th) {
                    for (let tx = -w / 2; tx < w / 2; tx += tw) {
                        ctx.drawImage(tileCanvas, tx, ty, tw, th);
                    }
                }
            }
        } else {
            ctx.fillStyle = sp.color || "#38bdf8";
            ctx.fillRect(-w / 2, -h / 2, w, h);
        }
        ctx.restore();

        ctx.strokeStyle = "rgba(255, 255, 255, 0.24)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2, w, h, radius);
        ctx.stroke();
    } else if (sp.kind === "rect") {
        const radius = Math.min(8, w / 4, h / 4);
        ctx.fillStyle = sp.color || "#38bdf8";
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2, w, h, radius);
        ctx.fill();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
    } else if (sp.kind === "circle") {
        ctx.fillStyle = sp.color || "#38bdf8";
        ctx.beginPath();
        ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
        ctx.lineWidth = 2;
        ctx.stroke();
        if (pixelAsset) {
            const pxCanvas = getPixelAssetCanvas(pixelAsset);
            if (pxCanvas) {
                ctx.imageSmoothingEnabled = false;
                ctx.drawImage(pxCanvas, -w * 0.36, -h * 0.36, w * 0.72, h * 0.72);
            }
        }
    } else {
        // Пиксельный спрайт (основной режим вместо emoji)
        const resolved = pixelAsset || findPixelAsset("px-fox-hero", extraAssets);
        const pxCanvas = resolved ? getPixelAssetCanvas(resolved) : null;
        if (pxCanvas) {
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(pxCanvas, -w / 2, -h / 2, w, h);
        } else {
            ctx.fillStyle = sp.color || "#38bdf8";
            ctx.beginPath();
            ctx.roundRect(-w / 2, -h / 2, w, h, 6);
            ctx.fill();
        }
    }

    if (isSelected) {
        const pad = 6 / Math.max(0.3, viewZoom);
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 2 / Math.max(0.3, viewZoom);
        ctx.setLineDash([5 / Math.max(0.3, viewZoom), 4 / Math.max(0.3, viewZoom)]);
        ctx.strokeRect(-w / 2 - pad, -h / 2 - pad, w + pad * 2, h + pad * 2);
        ctx.setLineDash([]);

        if (showHandles) {
            const hs = 8 / Math.max(0.3, viewZoom);
            const handles = getResizeHandleOffsets(w + pad * 2, h + pad * 2);
            handles.forEach(pt => {
                ctx.fillStyle = "#ffffff";
                ctx.strokeStyle = "#0284c7";
                ctx.lineWidth = 1.5 / Math.max(0.3, viewZoom);
                ctx.fillRect(pt.dx - hs / 2, pt.dy - hs / 2, hs, hs);
                ctx.strokeRect(pt.dx - hs / 2, pt.dy - hs / 2, hs, hs);
            });
        }
    }

    ctx.restore();

    // Облачко речи
    if (sp.sayText) {
        ctx.save();
        ctx.font = "600 12px 'Plus Jakarta Sans', sans-serif";
        const textW = ctx.measureText(sp.sayText).width;
        const padX = 12;
        const bw = textW + padX * 2;
        const bh = 28;
        const bx = sp.x - bw / 2;
        const by = sp.y - h * 0.55 - bh - 8;

        ctx.fillStyle = "rgba(10, 14, 26, 0.94)";
        ctx.strokeStyle = "rgba(56, 189, 248, 0.7)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 10);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#f8fafc";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(sp.sayText, sp.x, by + bh / 2);
        ctx.restore();
    }
}

export function drawHudVariables(ctx, varDefs, globalVars) {
    const visibleVars = (varDefs || []).filter(v => v.showHud && v.scope !== "local");
    if (!visibleVars.length) return;
    ctx.save();
    let offsetY = 14;
    visibleVars.forEach(v => {
        const val = globalVars[v.name] !== undefined ? globalVars[v.name] : v.value;
        const label = `${v.name}: ${Array.isArray(val) ? val.join(", ") : val}`;
        ctx.font = "700 12px 'JetBrains Mono', monospace";
        const w = ctx.measureText(label).width + 20;
        ctx.fillStyle = "rgba(9, 13, 24, 0.82)";
        ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(14, offsetY, w, 26, 9);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#38bdf8";
        ctx.textBaseline = "middle";
        ctx.fillText(label, 24, offsetY + 13);
        offsetY += 32;
    });
    ctx.restore();
}

/* ============================================================================
 * 5. ЯДРО SCRATCH AST 5.0 (МУЛЬТИСЦЕНЫ, КАМЕРА С OFFSET/DEADZONE, ОСИ X/Y)
 * ============================================================================ */

export class ScratchGameEngine {
    constructor(canvas, projectData, uiHooks = {}) {
        this.canvas = canvas;
        this.ctx = canvas.getContext("2d");
        this.viewW = canvas.width;
        this.viewH = canvas.height;
        this.source = normalizeProjectStructure(JSON.parse(JSON.stringify(projectData)));
        this.uiHooks = uiHooks;

        this.running = false;
        this.rafId = null;
        this.startTime = performance.now();
        this.fps = 60;
        this.keysDown = new Set();
        this.keysJustPressed = new Set();
        this.mouse = { screenX: this.viewW / 2, screenY: this.viewH / 2, worldX: 400, worldY: 250, down: false };

        this.globalVars = {};
        (this.source.variables || []).forEach(v => {
            if (v.scope !== "local") {
                this.globalVars[v.name] = this._cloneVarVal(v);
            }
        });

        this.persistedSprites = {};
        this.currentSceneIndex = Math.max(0, this.source.scenes.findIndex(s => s.id === this.source.activeSceneId));
        this.scene = null;
        this.worldW = 800;
        this.worldH = 500;
        this.camera = {
            x: 400,
            y: 250,
            target: "none",
            smooth: 0.15,
            zoom: 1,
            offsetX: 0,
            offsetY: 0,
            deadzone: 0,
            clampToBounds: false,
            shakeTime: 0,
            shakeIntensity: 0
        };
        this.sprites = [];
        this.threads = [];
        this.activeChoice = null;

        this._bindInputs();
        this.loadSceneByIndex(this.currentSceneIndex, null, true);
    }

    _cloneVarVal(v) {
        if (v.type === "list") return Array.isArray(v.value) ? [...v.value] : [];
        if (v.type === "boolean") return Boolean(v.value);
        if (v.type === "string") return String(v.value ?? "");
        return Number(v.value) || 0;
    }

    _savePersistentSnapshots() {
        if (!this.sprites) return;
        this.sprites.forEach(sp => {
            if (!sp.isClone && (sp.persistAcrossScenes || sp.persistent)) {
                this.persistedSprites[sp.name] = {
                    kind: sp.kind,
                    assetId: sp.assetId,
                    textureId: sp.textureId,
                    tileScale: sp.tileScale,
                    color: sp.color,
                    size: sp.size,
                    width: sp.width,
                    height: sp.height,
                    rotation: sp.rotation,
                    visible: sp.visible,
                    localVars: JSON.parse(JSON.stringify(sp.localVars || {}))
                };
            }
        });
    }

    _clampCameraToBounds() {
        if (!this.camera.clampToBounds || this.scene.worldMode !== "bounded") return;
        const halfViewW = (this.viewW / 2) / this.camera.zoom;
        const halfViewH = (this.viewH / 2) / this.camera.zoom;
        if (this.worldW <= halfViewW * 2) {
            this.camera.x = this.worldW / 2;
        } else {
            this.camera.x = Math.max(halfViewW, Math.min(this.worldW - halfViewW, this.camera.x));
        }
        if (this.worldH <= halfViewH * 2) {
            this.camera.y = this.worldH / 2;
        } else {
            this.camera.y = Math.max(halfViewH, Math.min(this.worldH - halfViewH, this.camera.y));
        }
    }

    loadSceneByIndex(index, spawnOverride = null, isInitialBoot = false) {
        if (!this.source.scenes || !this.source.scenes.length) return;
        const safeIdx = ((index % this.source.scenes.length) + this.source.scenes.length) % this.source.scenes.length;

        if (!isInitialBoot) {
            this._savePersistentSnapshots();
        }

        this.currentSceneIndex = safeIdx;
        this.scene = JSON.parse(JSON.stringify(this.source.scenes[safeIdx]));
        this.worldW = Number(this.scene.width) || 800;
        this.worldH = Number(this.scene.height) || 500;

        const camCfg = normalizeCameraConfig(this.scene.camera);
        this.camera = {
            x: this.worldW / 2 + camCfg.offsetX,
            y: this.worldH / 2 + camCfg.offsetY,
            target: camCfg.target,
            smooth: camCfg.smooth,
            zoom: camCfg.zoom / 100,
            offsetX: camCfg.offsetX,
            offsetY: camCfg.offsetY,
            deadzone: camCfg.deadzone,
            clampToBounds: camCfg.clampToBounds,
            shakeTime: 0,
            shakeIntensity: 0
        };

        this.threads = [];
        this.activeChoice = null;
        if (this.uiHooks.onChoiceHide) this.uiHooks.onChoiceHide();

        this.sprites = (this.scene.sprites || []).map(sp => {
            const rt = this._initRuntimeSprite(sp, false);
            const isPersist = rt.persistAcrossScenes || rt.persistent;
            if (isPersist && this.persistedSprites[rt.name]) {
                const saved = this.persistedSprites[rt.name];
                rt.kind = saved.kind;
                rt.assetId = saved.assetId;
                rt.textureId = saved.textureId;
                rt.tileScale = saved.tileScale;
                rt.color = saved.color;
                rt.size = saved.size;
                rt.width = saved.width;
                rt.height = saved.height;
                rt.rotation = saved.rotation;
                rt.visible = saved.visible;
                rt.localVars = { ...rt.localVars, ...saved.localVars };
                if (spawnOverride && typeof spawnOverride.x === "number" && typeof spawnOverride.y === "number") {
                    rt.x = spawnOverride.x;
                    rt.y = spawnOverride.y;
                }
            }
            return rt;
        });

        if (this.camera.target && this.camera.target !== "none") {
            const tSp = this.sprites.find(s => s.name === this.camera.target);
            if (tSp) {
                this.camera.x = tSp.x + this.camera.offsetX;
                this.camera.y = tSp.y + this.camera.offsetY;
            }
        }
        this._clampCameraToBounds();

        if (this.uiHooks.onSceneChange) {
            this.uiHooks.onSceneChange(this.scene, this.currentSceneIndex);
        }

        if (this.running) {
            this.sprites.forEach(sp => {
                this._triggerSpriteHat(sp, "on_start");
                this._triggerSpriteHat(sp, "when_scene_enter");
            });
        }
    }

    switchSceneByName(targetName, spawnOverride = null) {
        const idx = this.source.scenes.findIndex(s => s.name === targetName || s.id === targetName);
        if (idx !== -1) {
            this.loadSceneByIndex(idx, spawnOverride, false);
        }
    }

    _initRuntimeSprite(sp, isClone) {
        const normalized = normalizeSpriteEntity({ ...sp });
        const localVars = {};
        (this.source.variables || []).forEach(v => {
            if (v.scope === "local") localVars[v.name] = this._cloneVarVal(v);
        });
        return {
            ...normalized,
            isClone,
            vx: 0,
            vy: 0,
            grounded: false,
            sayText: "",
            sayTimer: 0,
            touchCooldowns: {},
            timers: {},
            localVars
        };
    }

    _bindInputs() {
        this._onKeyDown = (e) => {
            if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
            if (!this.keysDown.has(e.code)) {
                this.keysJustPressed.add(e.code);
                this.sprites.forEach(sp => {
                    this._triggerSpriteHat(sp, "on_key_pressed", (hat) => hat.key === "Any" || hat.key === e.code);
                });
            }
            this.keysDown.add(e.code);
            if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
                e.preventDefault();
            }
        };
        this._onKeyUp = (e) => {
            this.keysDown.delete(e.code);
        };
        this._onPointerMove = (e) => {
            const rect = this.canvas.getBoundingClientRect();
            this.mouse.screenX = ((e.clientX - rect.left) / rect.width) * this.viewW;
            this.mouse.screenY = ((e.clientY - rect.top) / rect.height) * this.viewH;
            this._updateWorldMouse();
        };
        this._onPointerDown = (e) => {
            this._onPointerMove(e);
            this.mouse.down = true;
            const code = e.button === 2 ? "Mouse2" : "Mouse0";
            this.keysDown.add(code);
            this.keysJustPressed.add(code);
            this.sprites.forEach(sp => {
                this._triggerSpriteHat(sp, "on_key_pressed", (hat) => hat.key === "Any" || hat.key === code);
                if (!sp.visible) return;
                const { w, h } = getSpriteDimensions(sp);
                if (Math.abs(this.mouse.worldX - sp.x) <= w * 0.55 && Math.abs(this.mouse.worldY - sp.y) <= h * 0.55) {
                    this._triggerSpriteHat(sp, "on_click");
                }
            });
        };
        this._onPointerUp = (e) => {
            this.mouse.down = false;
            const code = e.button === 2 ? "Mouse2" : "Mouse0";
            this.keysDown.delete(code);
        };

        window.addEventListener("keydown", this._onKeyDown);
        window.addEventListener("keyup", this._onKeyUp);
        this.canvas.addEventListener("pointermove", this._onPointerMove);
        this.canvas.addEventListener("pointerdown", this._onPointerDown);
        window.addEventListener("pointerup", this._onPointerUp);
    }

    destroy() {
        this.running = false;
        if (this.rafId) cancelAnimationFrame(this.rafId);
        window.removeEventListener("keydown", this._onKeyDown);
        window.removeEventListener("keyup", this._onKeyUp);
        this.canvas.removeEventListener("pointermove", this._onPointerMove);
        this.canvas.removeEventListener("pointerdown", this._onPointerDown);
        window.removeEventListener("pointerup", this._onPointerUp);
    }

    _updateWorldMouse() {
        this.mouse.worldX = (this.mouse.screenX - this.viewW / 2) / this.camera.zoom + this.camera.x;
        this.mouse.worldY = (this.mouse.screenY - this.viewH / 2) / this.camera.zoom + this.camera.y;
    }

    start() {
        this.running = true;
        this.startTime = performance.now();
        this.sprites.forEach(sp => {
            this._triggerSpriteHat(sp, "on_start");
            this._triggerSpriteHat(sp, "when_scene_enter");
        });

        let last = performance.now();
        const loop = (now) => {
            if (!this.running) return;
            const rawDt = (now - last) / 1000;
            const dt = Math.min(0.05, Math.max(0.001, rawDt));
            this.fps = Math.round(1 / Math.max(0.008, rawDt));
            last = now;

            this.update(dt);
            this.render();
            this.keysJustPressed.clear();

            if (this.uiHooks.onDebugTick) {
                const clonesCount = this.sprites.filter(s => s.isClone).length;
                this.uiHooks.onDebugTick({
                    vars: this.globalVars,
                    fps: this.fps,
                    clones: clonesCount,
                    cam: this.camera,
                    scene: this.scene
                });
            }
            this.rafId = requestAnimationFrame(loop);
        };
        this.rafId = requestAnimationFrame(loop);
    }

    _triggerSpriteHat(sp, hatType, filterFn = null) {
        (sp.stacks || []).forEach(stack => {
            const hat = stack.blocks?.[0];
            if (hat && hat.type === hatType && (!filterFn || filterFn(hat))) {
                if (hat.children && hat.children.length) {
                    this.threads.push({
                        sprite: sp,
                        frames: [{ list: JSON.parse(JSON.stringify(hat.children)), index: 0 }],
                        waitTimer: 0
                    });
                }
            }
        });
    }

    update(dt) {
        if (this.activeChoice) return;

        this.sprites.forEach(sp => {
            if (!sp.visible && sp.physics !== "solid") return;
            (sp.stacks || []).forEach(stack => {
                const hat = stack.blocks?.[0];
                if (!hat) return;
                if (hat.type === "on_key") {
                    const pressed = hat.key === "Any" ? this.keysDown.size > 0 : this.keysDown.has(hat.key);
                    if (pressed && hat.children?.length) {
                        this._execSyncList(hat.children, sp);
                    }
                } else if (hat.type === "on_touch") {
                    const cd = sp.touchCooldowns[hat.id] || 0;
                    if (cd > 0) sp.touchCooldowns[hat.id] = Math.max(0, cd - dt);
                    if (cd <= 0 && this._checkTouching(sp, hat.target)) {
                        sp.touchCooldowns[hat.id] = 0.6;
                        this.threads.push({
                            sprite: sp,
                            frames: [{ list: JSON.parse(JSON.stringify(hat.children || [])), index: 0 }],
                            waitTimer: 0
                        });
                    }
                } else if (hat.type === "on_timer") {
                    const interval = Math.max(0.05, Number(this.evalExpr(hat.sec, sp)) || 1);
                    sp.timers[hat.id] = (sp.timers[hat.id] || 0) + dt;
                    if (sp.timers[hat.id] >= interval) {
                        sp.timers[hat.id] = 0;
                        this.threads.push({
                            sprite: sp,
                            frames: [{ list: JSON.parse(JSON.stringify(hat.children || [])), index: 0 }],
                            waitTimer: 0
                        });
                    }
                }
            });

            if (sp.sayTimer > 0) {
                sp.sayTimer -= dt;
                if (sp.sayTimer <= 0) sp.sayText = "";
            }
        });

        // Физика платформера и твёрдых платформ (учёт независимых width × height)
        const solids = this.sprites.filter(s => s.visible && s.physics === "solid");
        this.sprites.forEach(sp => {
            if (sp.physics === "platformer" && sp.visible) {
                sp.vy += 0.65;
                sp.y += sp.vy;
                sp.grounded = false;
                const spDims = getSpriteDimensions(sp);
                const halfH = spDims.h * 0.5;
                const halfW = spDims.w * 0.42;

                solids.forEach(plat => {
                    const pDims = getSpriteDimensions(plat);
                    const pw = pDims.w * 0.5;
                    const ph = pDims.h * 0.5;
                    if (Math.abs(sp.x - plat.x) < halfW + pw) {
                        if (sp.vy >= 0 && sp.y + halfH >= plat.y - ph && sp.y + halfH - sp.vy <= plat.y - ph + 16) {
                            sp.y = plat.y - ph - halfH;
                            sp.vy = 0;
                            sp.grounded = true;
                        }
                    }
                });

                if (this.scene.worldMode === "bounded" && sp.y + halfH >= this.worldH) {
                    sp.y = this.worldH - halfH;
                    sp.vy = 0;
                    sp.grounded = true;
                }
            }
            this._clampBounded(sp);
        });

        // Выполнение потоков скриптов
        for (let i = this.threads.length - 1; i >= 0; i--) {
            const th = this.threads[i];
            if (th.waitTimer > 0) {
                th.waitTimer -= dt;
                continue;
            }
            let steps = 0;
            let sceneSwitched = false;
            while (th.frames.length > 0 && steps < 120 && th.waitTimer <= 0 && !this.activeChoice) {
                steps++;
                const frame = th.frames[th.frames.length - 1];
                if (frame.index >= frame.list.length) {
                    if (frame.loopType === "forever") {
                        frame.index = 0;
                        break;
                    } else if (frame.loopType === "repeat") {
                        frame.remaining--;
                        if (frame.remaining > 0) {
                            frame.index = 0;
                            break;
                        } else {
                            th.frames.pop();
                        }
                    } else if (frame.loopType === "repeat_until") {
                        if (!this.evalExpr(frame.cond, th.sprite)) {
                            frame.index = 0;
                            break;
                        } else {
                            th.frames.pop();
                        }
                    } else {
                        th.frames.pop();
                    }
                    continue;
                }

                const blk = frame.list[frame.index++];
                const res = this._execBlock(blk, th);
                if (res === "SCENE_SWITCHED") {
                    sceneSwitched = true;
                    break;
                }
                if (res === "DELETE_CLONE" || res === "STOP_ALL") {
                    th.frames = [];
                    break;
                }
            }
            if (sceneSwitched) break;
            if (th.frames.length === 0) {
                this.threads.splice(i, 1);
            }
        }

        // Гибкая камера: привязка + смещение Offset X/Y + мёртвая зона + ограничение границами
        if (this.camera.target && this.camera.target !== "none") {
            const tSp = this.sprites.find(s => s.name === this.camera.target && !s.isClone);
            if (tSp) {
                const desiredX = tSp.x + (this.camera.offsetX || 0);
                const desiredY = tSp.y + (this.camera.offsetY || 0);
                const dx = desiredX - this.camera.x;
                const dy = desiredY - this.camera.y;
                const dz = Math.max(0, Number(this.camera.deadzone) || 0);
                const sm = Math.max(0.01, Math.min(1, this.camera.smooth));
                if (Math.abs(dx) > dz) {
                    this.camera.x += (dx - Math.sign(dx) * dz) * sm;
                }
                if (Math.abs(dy) > dz) {
                    this.camera.y += (dy - Math.sign(dy) * dz) * sm;
                }
            }
        }
        this._clampCameraToBounds();

        if (this.camera.shakeTime > 0) {
            this.camera.shakeTime = Math.max(0, this.camera.shakeTime - dt);
        }
        this._updateWorldMouse();
    }

    _execSyncList(list, sp) {
        for (const blk of list) {
            if (blk.type === "if_then") {
                if (this.evalExpr(blk.cond, sp)) this._execSyncList(blk.children || [], sp);
            } else if (blk.type === "if_else") {
                if (this.evalExpr(blk.cond, sp)) this._execSyncList(blk.children || [], sp);
                else this._execSyncList(blk.elseChildren || [], sp);
            } else {
                this._execBlock(blk, { sprite: sp, frames: [], waitTimer: 0 });
            }
        }
    }

    _getVar(name, sp) {
        if (sp && sp.localVars && name in sp.localVars) return sp.localVars[name];
        return this.globalVars[name];
    }

    _setVar(name, val, sp) {
        if (sp && sp.localVars && name in sp.localVars) {
            sp.localVars[name] = val;
        } else {
            this.globalVars[name] = val;
        }
    }

    evalExpr(expr, sp) {
        if (expr === null || expr === undefined) return 0;
        if (typeof expr !== "object") return expr;

        switch (expr.type) {
            case "rep_var":
                return this._getVar(expr.name, sp) ?? 0;
            case "rep_random": {
                const a = Number(this.evalExpr(expr.min, sp)) || 0;
                const b = Number(this.evalExpr(expr.max, sp)) || 10;
                const lo = Math.min(a, b), hi = Math.max(a, b);
                if (expr.floatMode) return Number((Math.random() * (hi - lo) + lo).toFixed(2));
                return Math.floor(Math.random() * (hi - lo + 1)) + Math.floor(lo);
            }
            case "rep_math": {
                const a = Number(this.evalExpr(expr.a, sp)) || 0;
                const b = Number(this.evalExpr(expr.b, sp)) || 0;
                switch (expr.op) {
                    case "+": return a + b;
                    case "-": return a - b;
                    case "*": return a * b;
                    case "/": return b === 0 ? 0 : a / b;
                    case "%": return b === 0 ? 0 : a % b;
                    case "^": return Math.pow(a, b);
                    case "min": return Math.min(a, b);
                    case "max": return Math.max(a, b);
                    default: return a + b;
                }
            }
            case "rep_math_fn": {
                const v = Number(this.evalExpr(expr.val, sp)) || 0;
                switch (expr.fn) {
                    case "round": return Math.round(v);
                    case "abs": return Math.abs(v);
                    case "sqrt": return Math.sqrt(Math.max(0, v));
                    case "sin": return Number(Math.sin((v * Math.PI) / 180).toFixed(4));
                    case "cos": return Number(Math.cos((v * Math.PI) / 180).toFixed(4));
                    default: return v;
                }
            }
            case "rep_cmp": {
                const a = this.evalExpr(expr.a, sp);
                const b = this.evalExpr(expr.b, sp);
                const na = Number(a), nb = Number(b);
                const bothNum = !isNaN(na) && !isNaN(nb) && a !== "" && b !== "" && typeof a !== "boolean" && typeof b !== "boolean";
                switch (expr.op) {
                    case "=": return bothNum ? na === nb : String(a) === String(b);
                    case "!=": return bothNum ? na !== nb : String(a) !== String(b);
                    case ">": return na > nb;
                    case "<": return na < nb;
                    case ">=": return na >= nb;
                    case "<=": return na <= nb;
                    default: return false;
                }
            }
            case "rep_logic": {
                const a = Boolean(this.evalExpr(expr.a, sp));
                const b = Boolean(this.evalExpr(expr.b, sp));
                return expr.op === "OR" ? (a || b) : (a && b);
            }
            case "rep_not":
                return !Boolean(this.evalExpr(expr.val, sp));
            case "rep_str_join":
                return String(this.evalExpr(expr.a, sp)) + String(this.evalExpr(expr.b, sp));
            case "rep_str_len":
                return String(this.evalExpr(expr.val, sp)).length;
            case "rep_str_char": {
                const s = String(this.evalExpr(expr.str, sp));
                const idx = Math.max(1, Math.floor(Number(this.evalExpr(expr.idx, sp)) || 1));
                return s.charAt(idx - 1) || "";
            }
            case "rep_str_contains": {
                const s = String(this.evalExpr(expr.str, sp));
                const sub = String(this.evalExpr(expr.sub, sp));
                return s.includes(sub);
            }
            case "rep_key":
                return expr.key === "Any" ? this.keysDown.size > 0 : this.keysDown.has(expr.key);
            case "rep_mouse_down":
                return this.mouse.down;
            case "rep_touching": {
                const { w, h } = getSpriteDimensions(sp);
                if (expr.target === "mouse") {
                    return Math.abs(this.mouse.worldX - sp.x) <= w * 0.55 && Math.abs(this.mouse.worldY - sp.y) <= h * 0.55;
                }
                if (expr.target === "edge") {
                    return sp.x <= w * 0.5 + 4 || sp.x >= this.worldW - w * 0.5 - 4 || sp.y <= h * 0.5 + 4 || sp.y >= this.worldH - h * 0.5 - 4;
                }
                return this._checkTouching(sp, expr.target);
            }
            case "rep_distance": {
                if (expr.target === "mouse") {
                    return Math.round(Math.hypot(this.mouse.worldX - sp.x, this.mouse.worldY - sp.y));
                }
                const t = this.sprites.find(s => s.name === expr.target && !s.isClone);
                return t ? Math.round(Math.hypot(t.x - sp.x, t.y - sp.y)) : 0;
            }
            case "rep_sprite_prop": {
                const t = expr.target === "себя" ? sp : this.sprites.find(s => s.name === expr.target && !s.isClone);
                if (!t) return 0;
                const d = getSpriteDimensions(t);
                if (expr.prop === "x") return Math.round(t.x);
                if (expr.prop === "y") return Math.round(t.y);
                if (expr.prop === "size") return Math.round(t.size || (d.w + d.h) / 2);
                if (expr.prop === "width") return Math.round(d.w);
                if (expr.prop === "height") return Math.round(d.h);
                if (expr.prop === "dir") return Math.round(t.rotation || 0);
                return 0;
            }
            case "rep_mouse_x": return Math.round(this.mouse.worldX);
            case "rep_mouse_y": return Math.round(this.mouse.worldY);
            case "rep_timer": return Number(((performance.now() - this.startTime) / 1000).toFixed(1));
            case "rep_clones_count": return this.sprites.filter(s => s.isClone).length;
            case "rep_scene_name": return this.scene ? this.scene.name : "";
            case "rep_scene_index": return this.currentSceneIndex + 1;
            case "rep_list_item": {
                const arr = this._getVar(expr.name, sp);
                if (!Array.isArray(arr)) return "";
                const idx = Math.max(1, Math.floor(Number(this.evalExpr(expr.idx, sp)) || 1));
                return arr[idx - 1] ?? "";
            }
            case "rep_list_len": {
                const arr = this._getVar(expr.name, sp);
                return Array.isArray(arr) ? arr.length : 0;
            }
            default:
                return 0;
        }
    }

    _execBlock(blk, th) {
        const sp = th.sprite;
        switch (blk.type) {
            case "move_steps": {
                const st = Number(this.evalExpr(blk.steps, sp)) || 0;
                const rad = ((sp.rotation || 0) * Math.PI) / 180;
                sp.x += Math.cos(rad) * st;
                sp.y += Math.sin(rad) * st;
                break;
            }
            case "change_x":
                sp.x += Number(this.evalExpr(blk.val, sp)) || 0;
                break;
            case "change_y":
                sp.y += Number(this.evalExpr(blk.val, sp)) || 0;
                break;
            case "go_xy":
                sp.x = Number(this.evalExpr(blk.x, sp)) || 0;
                sp.y = Number(this.evalExpr(blk.y, sp)) || 0;
                break;
            case "go_random":
                sp.x = Math.round(Math.random() * this.worldW);
                sp.y = Math.round(Math.random() * this.worldH);
                break;
            case "turn":
                sp.rotation = (sp.rotation || 0) + (Number(this.evalExpr(blk.deg, sp)) || 0);
                break;
            case "point_dir":
                sp.rotation = Number(this.evalExpr(blk.deg, sp)) || 0;
                break;
            case "point_towards": {
                if (blk.target === "mouse") {
                    sp.rotation = (Math.atan2(this.mouse.worldY - sp.y, this.mouse.worldX - sp.x) * 180) / Math.PI;
                } else {
                    const t = this.sprites.find(s => s.name === blk.target && !s.isClone);
                    if (t) sp.rotation = (Math.atan2(t.y - sp.y, t.x - sp.x) * 180) / Math.PI;
                }
                break;
            }
            case "bounce_edge": {
                const { w, h } = getSpriteDimensions(sp);
                const rx = w * 0.5;
                const ry = h * 0.5;
                if (sp.x < rx || sp.x > this.worldW - rx) {
                    sp.rotation = 180 - (sp.rotation || 0);
                    sp.x = Math.max(rx, Math.min(this.worldW - rx, sp.x));
                }
                if (sp.y < ry || sp.y > this.worldH - ry) {
                    sp.rotation = -(sp.rotation || 0);
                    sp.y = Math.max(ry, Math.min(this.worldH - ry, sp.y));
                }
                break;
            }
            case "go_to_sprite": {
                const t = this.sprites.find(s => s.name === blk.target && !s.isClone);
                if (t) { sp.x = t.x; sp.y = t.y; }
                break;
            }
            case "jump_impulse": {
                if (sp.grounded || sp.physics !== "platformer") {
                    sp.vy = -(Number(this.evalExpr(blk.power, sp)) || 13);
                    sp.grounded = false;
                    playSynthSound("jump");
                }
                break;
            }
            case "cam_focus":
                this.camera.target = blk.target || "none";
                if (blk.smooth !== undefined) this.camera.smooth = Math.max(0.01, Math.min(1, Number(this.evalExpr(blk.smooth, sp)) || 0.15));
                break;
            case "cam_offset":
                this.camera.offsetX = Math.max(-1500, Math.min(1500, Number(this.evalExpr(blk.offsetX, sp)) || 0));
                this.camera.offsetY = Math.max(-1500, Math.min(1500, Number(this.evalExpr(blk.offsetY, sp)) || 0));
                break;
            case "cam_pos":
                this.camera.target = "none";
                this.camera.x = Number(this.evalExpr(blk.x, sp)) || this.worldW / 2;
                this.camera.y = Number(this.evalExpr(blk.y, sp)) || this.worldH / 2;
                break;
            case "cam_zoom":
                this.camera.zoom = Math.max(0.25, Math.min(3, (Number(this.evalExpr(blk.zoom, sp)) || 100) / 100));
                break;
            case "cam_shake":
                this.camera.shakeIntensity = Number(this.evalExpr(blk.intensity, sp)) || 8;
                this.camera.shakeTime = Number(this.evalExpr(blk.sec, sp)) || 0.25;
                break;
            case "switch_scene": {
                const hasCoords = blk.x !== undefined && blk.x !== "" && blk.y !== undefined && blk.y !== "";
                const spawn = hasCoords ? {
                    x: Number(this.evalExpr(blk.x, sp)),
                    y: Number(this.evalExpr(blk.y, sp))
                } : null;
                this.switchSceneByName(blk.sceneName, spawn);
                return "SCENE_SWITCHED";
            }
            case "next_scene":
                this.loadSceneByIndex(this.currentSceneIndex + 1, null, false);
                return "SCENE_SWITCHED";
            case "say":
                sp.sayText = String(this.evalExpr(blk.text, sp));
                sp.sayTimer = Number(this.evalExpr(blk.sec, sp)) || 2;
                break;
            case "story_choice": {
                if (this.uiHooks.onChoiceShow) {
                    this.activeChoice = blk;
                    this.uiHooks.onChoiceShow(
                        String(this.evalExpr(blk.prompt, sp)),
                        String(blk.optA || "Вариант A"),
                        String(blk.optB || "Вариант B"),
                        (picked) => {
                            this.activeChoice = null;
                            const branch = picked === "B" ? (blk.childrenB || []) : (blk.childrenA || []);
                            if (branch.length) {
                                th.frames.push({ list: JSON.parse(JSON.stringify(branch)), index: 0 });
                            }
                        }
                    );
                }
                break;
            }
            case "change_size": {
                const delta = Number(this.evalExpr(blk.val, sp)) || 0;
                const d = getSpriteDimensions(sp);
                const ratio = d.h / Math.max(1, d.w);
                sp.width = Math.max(8, Math.min(1200, Math.round(d.w + delta)));
                sp.height = Math.max(8, Math.min(1200, Math.round(sp.width * ratio)));
                sp.size = Math.round((sp.width + sp.height) / 2);
                break;
            }
            case "set_size": {
                const targetSize = Math.max(8, Math.min(1200, Number(this.evalExpr(blk.size, sp)) || 48));
                const d = getSpriteDimensions(sp);
                const ratio = d.h / Math.max(1, d.w);
                sp.width = Math.round(targetSize);
                sp.height = Math.max(8, Math.round(targetSize * ratio));
                sp.size = Math.round((sp.width + sp.height) / 2);
                break;
            }
            case "set_scale_xy": {
                sp.width = Math.max(8, Math.min(2000, Math.round(Number(this.evalExpr(blk.width, sp)) || sp.width || 64)));
                sp.height = Math.max(8, Math.min(2000, Math.round(Number(this.evalExpr(blk.height, sp)) || sp.height || 64)));
                sp.size = Math.round((sp.width + sp.height) / 2);
                break;
            }
            case "set_skin":
            case "set_emoji": {
                const targetSp = (blk.target && blk.target !== "себя")
                    ? this.sprites.find(s => s.name === blk.target && !s.isClone)
                    : sp;
                if (targetSp) {
                    const nextId = String(this.evalExpr(blk.assetId || blk.emoji, sp));
                    const found = findPixelAsset(nextId, this.source.assets);
                    targetSp.assetId = found ? found.id : nextId;
                    if (targetSp.kind !== "texture") targetSp.kind = "pixel";
                }
                break;
            }
            case "set_color":
                sp.color = String(blk.color || "#38bdf8");
                break;
            case "show":
                sp.visible = true;
                break;
            case "hide":
                sp.visible = false;
                break;
            case "play_sound":
                playSynthSound(blk.sound || "coin");
                break;
            case "forever":
                if (blk.children?.length) {
                    th.frames.push({ list: JSON.parse(JSON.stringify(blk.children)), index: 0, loopType: "forever" });
                }
                break;
            case "repeat": {
                const times = Math.max(1, Math.floor(Number(this.evalExpr(blk.times, sp)) || 1));
                if (blk.children?.length) {
                    th.frames.push({ list: JSON.parse(JSON.stringify(blk.children)), index: 0, loopType: "repeat", remaining: times });
                }
                break;
            }
            case "repeat_until":
                if (blk.children?.length && !this.evalExpr(blk.cond, sp)) {
                    th.frames.push({ list: JSON.parse(JSON.stringify(blk.children)), index: 0, loopType: "repeat_until", cond: blk.cond });
                }
                break;
            case "wait":
                th.waitTimer = Math.max(0.01, Number(this.evalExpr(blk.sec, sp)) || 0.5);
                break;
            case "if_then":
                if (this.evalExpr(blk.cond, sp) && blk.children?.length) {
                    th.frames.push({ list: JSON.parse(JSON.stringify(blk.children)), index: 0 });
                }
                break;
            case "if_else":
                if (this.evalExpr(blk.cond, sp)) {
                    if (blk.children?.length) th.frames.push({ list: JSON.parse(JSON.stringify(blk.children)), index: 0 });
                } else if (blk.elseChildren?.length) {
                    th.frames.push({ list: JSON.parse(JSON.stringify(blk.elseChildren)), index: 0 });
                }
                break;
            case "create_clone": {
                const proto = blk.target === "себя" ? sp : this.sprites.find(s => s.name === blk.target && !s.isClone);
                if (proto && this.sprites.length < 250) {
                    const clone = this._initRuntimeSprite(JSON.parse(JSON.stringify(proto)), true);
                    this.sprites.push(clone);
                    this._triggerSpriteHat(clone, "on_clone_start");
                }
                break;
            }
            case "delete_clone":
                if (sp.isClone) {
                    this.sprites = this.sprites.filter(s => s !== sp);
                    return "DELETE_CLONE";
                }
                break;
            case "stop_all":
                this.running = false;
                return "STOP_ALL";
            case "reset_timer":
                this.startTime = performance.now();
                break;
            case "set_var":
                this._setVar(blk.name, this.evalExpr(blk.val, sp), sp);
                break;
            case "change_var": {
                const cur = Number(this._getVar(blk.name, sp)) || 0;
                this._setVar(blk.name, cur + (Number(this.evalExpr(blk.val, sp)) || 0), sp);
                break;
            }
            case "set_bool":
                this._setVar(blk.name, Boolean(blk.val), sp);
                break;
            case "list_add": {
                const arr = this._getVar(blk.name, sp);
                if (Array.isArray(arr)) arr.push(this.evalExpr(blk.item, sp));
                break;
            }
            case "list_delete": {
                const arr = this._getVar(blk.name, sp);
                if (Array.isArray(arr)) {
                    const idx = Math.floor(Number(this.evalExpr(blk.idx, sp)) || 1) - 1;
                    if (idx >= 0 && idx < arr.length) arr.splice(idx, 1);
                }
                break;
            }
            case "list_clear": {
                const arr = this._getVar(blk.name, sp);
                if (Array.isArray(arr)) arr.length = 0;
                break;
            }
        }
        return null;
    }

    _clampBounded(sp) {
        if (this.scene.worldMode !== "bounded") return;
        const { w, h } = getSpriteDimensions(sp);
        const rx = w * 0.5;
        const ry = h * 0.5;
        sp.x = Math.max(rx, Math.min(this.worldW - rx, sp.x));
        sp.y = Math.max(ry, Math.min(this.worldH - ry, sp.y));
    }

    _checkTouching(sp, targetName) {
        const d1 = getSpriteDimensions(sp);
        return this.sprites.some(other => {
            if (other === sp || !other.visible || other.name !== targetName) return false;
            const d2 = getSpriteDimensions(other);
            const overlapX = Math.abs(sp.x - other.x) < (d1.w * 0.46 + d2.w * 0.46);
            const overlapY = Math.abs(sp.y - other.y) < (d1.h * 0.46 + d2.h * 0.46);
            return overlapX && overlapY;
        });
    }

    render() {
        const ctx = this.ctx;
        const bgAsset = this.scene.bgAssetId ? findPixelAsset(this.scene.bgAssetId, this.source.assets) : null;

        ctx.save();
        drawStageBackground(ctx, this.viewW, this.viewH, this.scene.bgTheme, this.scene.worldMode === "infinite" ? bgAsset : null, this.scene.bgMode);

        ctx.translate(this.viewW / 2, this.viewH / 2);
        if (this.camera.shakeTime > 0) {
            const s = this.camera.shakeIntensity;
            ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
        }
        ctx.scale(this.camera.zoom, this.camera.zoom);
        ctx.translate(-this.camera.x, -this.camera.y);

        if (this.scene.worldMode === "bounded" && bgAsset) {
            drawStageBackground(ctx, this.worldW, this.worldH, this.scene.bgTheme, bgAsset, this.scene.bgMode);
        }

        if (this.scene.showGrid) {
            drawInfiniteWorldGrid(ctx, this.camera, this.viewW, this.viewH, this.scene.bgTheme);
        }
        if (this.scene.worldMode === "bounded") {
            ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
            ctx.lineWidth = 2.5 / this.camera.zoom;
            ctx.strokeRect(0, 0, this.worldW, this.worldH);
        }

        this.sprites.forEach(sp => {
            if (sp.visible) drawSpriteEntity(ctx, sp, false, this.source.assets, false, this.camera.zoom);
        });

        ctx.restore();
        drawHudVariables(ctx, this.source.variables || [], this.globalVars);
    }
}
