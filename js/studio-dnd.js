/**
 * GlassWeb 5.0 — Палитра блоков (9 категорий), перетаскивание существующих блоков и репортёров
 * внутри дерева скриптов, защита от циклов, блоки смещения камеры и W×H, и пиксельные скины.
 */

import {
    escapeHtml,
    showToast,
    uid,
    buildKeyOptionsHtml
} from "./ast-engine.js";

import {
    getAllAvailablePixelAssets
} from "./pixel-editor.js";

import {
    studioState,
    registerStudioCallbacks,
    reassignTreeIds,
    pushUndoSnapshot,
    beginUndoEdit,
    commitUndoEdit,
    getActiveScene,
    getSelectedSprite
} from "./scenes.js";

/* ============================================================================
 * 1. КАТЕГОРИИ И ПАЛИТРА БЛОКОВ (9 КАТЕГОРИЙ)
 * ============================================================================ */

export const BLOCK_CATEGORIES = [
    { id: "events", label: "События", dot: "bg-yellow-400" },
    { id: "motion", label: "Движение", dot: "bg-blue-500" },
    { id: "scenes", label: "Сцены", dot: "bg-teal-400" },
    { id: "looks", label: "Внешность", dot: "bg-purple-500" },
    { id: "control", label: "Управление", dot: "bg-orange-500" },
    { id: "sensing", label: "Сенсоры", dot: "bg-sky-400" },
    { id: "operators", label: "Операторы", dot: "bg-emerald-500" },
    { id: "variables", label: "Переменные", dot: "bg-rose-500" },
    { id: "lists", label: "Списки", dot: "bg-red-600" }
];

export function getPaletteBlocks(cat) {
    const defSp = getActiveScene().sprites[0]?.name || "Игрок";
    const defSc = studioState.project.scenes[0]?.name || "Комната 1";
    const defVar = studioState.project.variables[0]?.name || "Очки";
    const defList = studioState.project.variables.find(v => v.type === "list")?.name || "Инвентарь";

    const map = {
        events: [
            { kind: "hat", cat: "events", text: "Когда игра запущена", make: () => ({ id: uid(), type: "on_start", children: [] }) },
            { kind: "hat", cat: "events", text: "Когда сцена открыта", make: () => ({ id: uid(), type: "when_scene_enter", children: [] }) },
            { kind: "hat", cat: "events", text: "Когда зажата клавиша [...]", make: () => ({ id: uid(), type: "on_key", key: "KeyD", children: [] }) },
            { kind: "hat", cat: "events", text: "При нажатии клавиши [...]", make: () => ({ id: uid(), type: "on_key_pressed", key: "Space", children: [] }) },
            { kind: "hat", cat: "events", text: "Когда кликнули по спрайту", make: () => ({ id: uid(), type: "on_click", children: [] }) },
            { kind: "hat", cat: "events", text: "Когда касаюсь [Спрайт]", make: () => ({ id: uid(), type: "on_touch", target: defSp, children: [] }) },
            { kind: "hat", cat: "events", text: "Каждые [1] сек", make: () => ({ id: uid(), type: "on_timer", sec: 1, children: [] }) },
            { kind: "hat", cat: "events", text: "Когда я начинаю как клон", make: () => ({ id: uid(), type: "on_clone_start", children: [] }) }
        ],
        motion: [
            { kind: "cmd", cat: "motion", text: "Идти [5] шагов", make: () => ({ id: uid(), type: "move_steps", steps: 5 }) },
            { kind: "cmd", cat: "motion", text: "Изменить X на [5]", make: () => ({ id: uid(), type: "change_x", val: 5 }) },
            { kind: "cmd", cat: "motion", text: "Изменить Y на [5]", make: () => ({ id: uid(), type: "change_y", val: 5 }) },
            { kind: "cmd", cat: "motion", text: "Перейти в X:[400] Y:[250]", make: () => ({ id: uid(), type: "go_xy", x: 400, y: 250 }) },
            { kind: "cmd", cat: "motion", text: "Случайная позиция", make: () => ({ id: uid(), type: "go_random" }) },
            { kind: "cmd", cat: "motion", text: "Повернуть на [15]°", make: () => ({ id: uid(), type: "turn", deg: 15 }) },
            { kind: "cmd", cat: "motion", text: "Повернуться к [Мышь]", make: () => ({ id: uid(), type: "point_towards", target: "mouse" }) },
            { kind: "cmd", cat: "motion", text: "Оттолкнуться от края", make: () => ({ id: uid(), type: "bounce_edge" }) },
            { kind: "cmd", cat: "motion", text: "Прыжок силой [13]", make: () => ({ id: uid(), type: "jump_impulse", power: 13 }) },
            { kind: "cmd", cat: "camera", text: "Фокус камеры на [Спрайт]", make: () => ({ id: uid(), type: "cam_focus", target: defSp, smooth: 0.15 }) },
            { kind: "cmd", cat: "camera", text: "Смещение камеры X:[0] Y:[0]", make: () => ({ id: uid(), type: "cam_offset", offsetX: 0, offsetY: -40 }) },
            { kind: "cmd", cat: "camera", text: "Зум камеры [100]%", make: () => ({ id: uid(), type: "cam_zoom", zoom: 100 }) },
            { kind: "cmd", cat: "camera", text: "Тряска камеры [8]", make: () => ({ id: uid(), type: "cam_shake", intensity: 8, sec: 0.25 }) }
        ],
        scenes: [
            { kind: "cmd", cat: "scenes", text: "На сцену [...] в X, Y", make: () => ({ id: uid(), type: "switch_scene", sceneName: defSc, x: 160, y: 250 }) },
            { kind: "cmd", cat: "scenes", text: "Следующая сцена", make: () => ({ id: uid(), type: "next_scene" }) },
            { kind: "rep", cat: "scenes", text: "Имя текущей сцены", make: () => ({ id: uid(), type: "rep_scene_name" }) },
            { kind: "rep", cat: "scenes", text: "Номер текущей сцены", make: () => ({ id: uid(), type: "rep_scene_index" }) }
        ],
        looks: [
            { kind: "cmd", cat: "looks", text: "Сказать [Привет!] (2с)", make: () => ({ id: uid(), type: "say", text: "Привет!", sec: 2 }) },
            { kind: "cmd", cat: "looks", text: "Сюжетный выбор A / B", make: () => ({ id: uid(), type: "story_choice", prompt: "Куда пойдём?", optA: "Налево", optB: "Направо", childrenA: [], childrenB: [] }) },
            { kind: "cmd", cat: "looks", text: "Изменить размер на [5]", make: () => ({ id: uid(), type: "change_size", val: 5 }) },
            { kind: "cmd", cat: "looks", text: "Установить размер [52]", make: () => ({ id: uid(), type: "set_size", size: 52 }) },
            { kind: "cmd", cat: "looks", text: "Размер по осям W:[64] H:[64]", make: () => ({ id: uid(), type: "set_scale_xy", width: 64, height: 64 }) },
            { kind: "cmd", cat: "looks", text: "Сменить пиксельный скин", make: () => ({ id: uid(), type: "set_skin", target: "себя", assetId: "px-cyber-knight" }) },
            { kind: "cmd", cat: "looks", text: "Показать", make: () => ({ id: uid(), type: "show" }) },
            { kind: "cmd", cat: "looks", text: "Спрятать", make: () => ({ id: uid(), type: "hide" }) },
            { kind: "cmd", cat: "sound", text: "Звук [coin/jump/laser/win]", make: () => ({ id: uid(), type: "play_sound", sound: "coin" }) }
        ],
        control: [
            { kind: "cmd", cat: "control", text: "Повторять всегда", make: () => ({ id: uid(), type: "forever", children: [] }) },
            { kind: "cmd", cat: "control", text: "Повторить [10] раз", make: () => ({ id: uid(), type: "repeat", times: 10, children: [] }) },
            { kind: "cmd", cat: "control", text: "Повторять пока не <...>", make: () => ({ id: uid(), type: "repeat_until", cond: null, children: [] }) },
            { kind: "cmd", cat: "control", text: "Ждать [0.5] сек", make: () => ({ id: uid(), type: "wait", sec: 0.5 }) },
            { kind: "cmd", cat: "control", text: "Если <...> то", make: () => ({ id: uid(), type: "if_then", cond: null, children: [] }) },
            { kind: "cmd", cat: "control", text: "Если <...> то / Иначе", make: () => ({ id: uid(), type: "if_else", cond: null, children: [], elseChildren: [] }) },
            { kind: "cmd", cat: "control", text: "Создать клон [себя]", make: () => ({ id: uid(), type: "create_clone", target: "себя" }) },
            { kind: "cmd", cat: "control", text: "Удалить этот клон", make: () => ({ id: uid(), type: "delete_clone" }) },
            { kind: "cmd", cat: "control", text: "Стоп игра", make: () => ({ id: uid(), type: "stop_all" }) }
        ],
        sensing: [
            { kind: "bool", cat: "sensing", text: "Касается [Спрайт]?", make: () => ({ id: uid(), type: "rep_touching", target: defSp }) },
            { kind: "bool", cat: "sensing", text: "Клавиша [...] нажата?", make: () => ({ id: uid(), type: "rep_key", key: "Space" }) },
            { kind: "bool", cat: "sensing", text: "Мышь нажата?", make: () => ({ id: uid(), type: "rep_mouse_down" }) },
            { kind: "rep", cat: "sensing", text: "Свойство спрайта (X/Y/W/H)", make: () => ({ id: uid(), type: "rep_sprite_prop", target: "себя", prop: "x" }) },
            { kind: "rep", cat: "sensing", text: "Расстояние до [Мышь]", make: () => ({ id: uid(), type: "rep_distance", target: "mouse" }) },
            { kind: "rep", cat: "sensing", text: "Мышь X (в мире)", make: () => ({ id: uid(), type: "rep_mouse_x" }) },
            { kind: "rep", cat: "sensing", text: "Мышь Y (в мире)", make: () => ({ id: uid(), type: "rep_mouse_y" }) },
            { kind: "rep", cat: "sensing", text: "Таймер игры (сек)", make: () => ({ id: uid(), type: "rep_timer" }) },
            { kind: "rep", cat: "sensing", text: "Активных клонов", make: () => ({ id: uid(), type: "rep_clones_count" }) },
            { kind: "cmd", cat: "sensing", text: "Сбросить таймер", make: () => ({ id: uid(), type: "reset_timer" }) }
        ],
        operators: [
            { kind: "rep", cat: "operators", text: "( A + B ) Математика", make: () => ({ id: uid(), type: "rep_math", a: 1, op: "+", b: 1 }) },
            { kind: "rep", cat: "operators", text: "Случайное от [1] до [10]", make: () => ({ id: uid(), type: "rep_random", min: 1, max: 10, floatMode: false }) },
            { kind: "rep", cat: "operators", text: "Round / Abs / Sqrt / Sin", make: () => ({ id: uid(), type: "rep_math_fn", fn: "round", val: 3.7 }) },
            { kind: "bool", cat: "operators", text: "< A > B > Сравнение", make: () => ({ id: uid(), type: "rep_cmp", a: 0, op: ">", b: 10 }) },
            { kind: "bool", cat: "operators", text: "< A И / ИЛИ B >", make: () => ({ id: uid(), type: "rep_logic", a: null, op: "AND", b: null }) },
            { kind: "bool", cat: "operators", text: "< НЕ (...) >", make: () => ({ id: uid(), type: "rep_not", val: null }) },
            { kind: "rep", cat: "operators", text: "Объединить строки A и B", make: () => ({ id: uid(), type: "rep_str_join", a: "Счёт: ", b: 10 }) },
            { kind: "rep", cat: "operators", text: "Длина строки (...)", make: () => ({ id: uid(), type: "rep_str_len", val: "GlassWeb" }) },
            { kind: "bool", cat: "operators", text: "Строка содержит (...) ?", make: () => ({ id: uid(), type: "rep_str_contains", str: "Привет", sub: "При" }) }
        ],
        variables: [
            { kind: "cmd", cat: "variables", text: "Задать [Переменная] = [0]", make: () => ({ id: uid(), type: "set_var", name: defVar, val: 0 }) },
            { kind: "cmd", cat: "variables", text: "Изменить [Переменная] на [1]", make: () => ({ id: uid(), type: "change_var", name: defVar, val: 1 }) },
            { kind: "cmd", cat: "variables", text: "Установить флаг [true/false]", make: () => ({ id: uid(), type: "set_bool", name: defVar, val: true }) },
            { kind: "rep", cat: "variables", text: "Значение переменной", make: () => ({ id: uid(), type: "rep_var", name: defVar }) }
        ],
        lists: [
            { kind: "cmd", cat: "lists", text: "Добавить [предмет] в список", make: () => ({ id: uid(), type: "list_add", name: defList, item: "Артефакт" }) },
            { kind: "cmd", cat: "lists", text: "Удалить элемент №[1]", make: () => ({ id: uid(), type: "list_delete", name: defList, idx: 1 }) },
            { kind: "cmd", cat: "lists", text: "Очистить список", make: () => ({ id: uid(), type: "list_clear", name: defList }) },
            { kind: "rep", cat: "lists", text: "Элемент №[1] из списка", make: () => ({ id: uid(), type: "rep_list_item", name: defList, idx: 1 }) },
            { kind: "rep", cat: "lists", text: "Длина списка", make: () => ({ id: uid(), type: "rep_list_len", name: defList }) }
        ]
    };
    return map[cat] || [];
}

export function setActiveBlockCategory(catId) {
    studioState.activeBlockCategory = catId;
    renderPaletteList();
}

export function renderPaletteList() {
    const catBar = document.getElementById("block-categories-bar");
    if (!catBar) return;

    catBar.innerHTML = BLOCK_CATEGORIES.map(c => `
        <button type="button" onclick="setActiveBlockCategory('${c.id}')"
                class="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold flex items-center gap-1.5 transition-all ${studioState.activeBlockCategory === c.id ? 'bg-white text-slate-950 shadow' : 'bg-white/5 text-zinc-300 hover:bg-white/15 border border-white/5'}">
            <span class="w-2 h-2 rounded-full ${c.dot} shrink-0"></span>
            <span class="truncate">${c.label}</span>
        </button>
    `).join("");

    const items = getPaletteBlocks(studioState.activeBlockCategory);
    const listEl = document.getElementById("block-palette-list");
    if (!listEl) return;
    listEl.innerHTML = items.map((it, idx) => {
        const shapeCls = it.kind === "hat" ? "scratch-block scratch-hat"
            : (it.kind === "bool" ? "scratch-boolean" : (it.kind === "rep" ? "scratch-reporter" : "scratch-block"));
        return `
        <div draggable="true"
             ondragstart="onPaletteDragStart(event, '${studioState.activeBlockCategory}', ${idx})"
             ondragend="onAnyDragEnd(event)"
             onclick="addPaletteBlockToSelectedSprite('${studioState.activeBlockCategory}', ${idx})"
             class="${shapeCls} cat-${it.cat} cursor-grab active:cursor-grabbing w-full justify-between">
            <span class="flex items-center gap-1.5 min-w-0">
                <span class="block-drag-grip shrink-0">⋮⋮</span>
                <span class="truncate">${escapeHtml(it.text)}</span>
            </span>
            <span class="opacity-75 text-[11px] font-mono shrink-0">+</span>
        </div>`;
    }).join("");
}

export function onPaletteDragStart(e, cat, idx) {
    const items = getPaletteBlocks(cat);
    if (!items[idx]) return;
    studioState.draggedWorkspaceBlock = null;
    studioState.draggedWorkspaceReporter = null;
    studioState.draggedPaletteItem = { kind: items[idx].kind, block: items[idx].make() };
    e.dataTransfer.effectAllowed = "copy";
    e.dataTransfer.setData("text/plain", "palette");
}

export function onWorkspaceBlockDragStart(e, blockId, stackId) {
    if (["INPUT", "SELECT", "BUTTON"].includes(e.target.tagName)) {
        e.preventDefault();
        return;
    }
    e.stopPropagation();
    studioState.draggedPaletteItem = null;
    studioState.draggedWorkspaceReporter = null;
    studioState.draggedWorkspaceBlock = { blockId, stackId };
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", "ws-block:" + blockId);
    if (e.currentTarget) e.currentTarget.classList.add("block-dragging");
}

export function onWorkspaceReporterDragStart(e, parentId, propName) {
    if (["INPUT", "SELECT", "BUTTON"].includes(e.target.tagName)) {
        e.preventDefault();
        return;
    }
    e.stopPropagation();
    const parent = findBlockById(parentId);
    if (!parent || !parent[propName] || typeof parent[propName] !== "object") return;
    studioState.draggedPaletteItem = null;
    studioState.draggedWorkspaceBlock = null;
    studioState.draggedWorkspaceReporter = {
        parentId,
        propName,
        reporter: JSON.parse(JSON.stringify(parent[propName]))
    };
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", "ws-rep:" + parentId + ":" + propName);
}

export function onAnyDragEnd(e) {
    if (e?.currentTarget) e.currentTarget.classList.remove("block-dragging");
    document.querySelectorAll(".drag-over, .workspace-drag-over").forEach(el => {
        el.classList.remove("drag-over", "workspace-drag-over");
    });
}

export function addPaletteBlockToSelectedSprite(cat, idx) {
    const items = getPaletteBlocks(cat);
    if (!items[idx]) return;
    const item = items[idx];
    if (item.kind === "rep" || item.kind === "bool") {
        showToast("Перетащи репортёр в слот аргумента или нажми «+» в слоте", "ПОДСКАЗКА");
        return;
    }
    const sp = getSelectedSprite();
    if (!sp) return;
    pushUndoSnapshot();
    const newBlk = item.make();
    if (item.kind === "hat" || !sp.stacks.length) {
        sp.stacks.push({
            id: uid(),
            x: 20 + (sp.stacks.length * 28) % 280,
            y: 20 + sp.stacks.length * 95,
            blocks: [newBlk]
        });
    } else {
        const lastStack = sp.stacks[sp.stacks.length - 1];
        const firstBlk = lastStack.blocks[0];
        if (firstBlk && Array.isArray(firstBlk.children) && isHatBlockType(firstBlk.type)) {
            firstBlk.children.push(newBlk);
        } else {
            lastStack.blocks.push(newBlk);
        }
    }
    renderScriptWorkspace();
}

/* ============================================================================
 * 2. ЗАХВАТ КЛАВИШ ПО KeyboardEvent.code И УТИЛИТЫ ДЕРЕВА БЛОКОВ
 * ============================================================================ */

function isHatBlockType(type) {
    return ["on_start", "when_scene_enter", "on_key", "on_key_pressed", "on_click", "on_touch", "on_timer", "on_clone_start"].includes(type);
}

export function captureKeyForBlock(blockId) {
    showToast("Нажмите любую клавишу на клавиатуре...", "КЛАВИША");
    const handler = (e) => {
        e.preventDefault();
        e.stopPropagation();
        window.removeEventListener("keydown", handler, true);
        pushUndoSnapshot();
        mutateBlockProp(blockId, "key", e.code);
        renderScriptWorkspace();
        showToast(`Назначена клавиша: ${e.code}`, "OK");
    };
    window.addEventListener("keydown", handler, true);
}

export function findBlockById(id) {
    const sp = getSelectedSprite();
    if (!sp) return null;
    let found = null;
    const scanObj = (obj) => {
        if (!obj || typeof obj !== "object" || found) return;
        if (obj.id === id) { found = obj; return; }
        for (const k of Object.keys(obj)) {
            const v = obj[k];
            if (Array.isArray(v)) v.forEach(scanObj);
            else if (v && typeof v === "object") scanObj(v);
        }
    };
    (sp.stacks || []).forEach(st => (st.blocks || []).forEach(scanObj));
    return found;
}

function containsBlockId(node, targetId) {
    if (!node || typeof node !== "object") return false;
    if (node.id === targetId) return true;
    for (const key of ["children", "elseChildren", "childrenA", "childrenB"]) {
        if (Array.isArray(node[key]) && node[key].some(ch => containsBlockId(ch, targetId))) {
            return true;
        }
    }
    return false;
}

function detachBlockById(sp, blockId) {
    let detached = null;
    const extractFromArr = (arr) => {
        for (let i = 0; i < arr.length; i++) {
            if (arr[i].id === blockId) {
                detached = arr.splice(i, 1)[0];
                return true;
            }
            for (const key of ["children", "elseChildren", "childrenA", "childrenB"]) {
                if (Array.isArray(arr[i][key]) && extractFromArr(arr[i][key])) {
                    return true;
                }
            }
        }
        return false;
    };

    for (let i = sp.stacks.length - 1; i >= 0; i--) {
        if (extractFromArr(sp.stacks[i].blocks)) {
            if (sp.stacks[i].blocks.length === 0) {
                sp.stacks.splice(i, 1);
            }
            break;
        }
    }
    return detached;
}

export function mutateBlockProp(id, prop, value) {
    const blk = findBlockById(id);
    if (blk) blk[prop] = value;
}

export function deleteBlockById(id) {
    const sp = getSelectedSprite();
    if (!sp) return;
    pushUndoSnapshot();
    detachBlockById(sp, id);
    renderScriptWorkspace();
}

export function duplicateStack(stackId) {
    const sp = getSelectedSprite();
    if (!sp) return;
    const st = sp.stacks.find(s => s.id === stackId);
    if (!st) return;
    pushUndoSnapshot();
    const copy = JSON.parse(JSON.stringify(st));
    copy.id = uid();
    copy.x += 28;
    copy.y += 28;
    reassignTreeIds(copy.blocks);
    sp.stacks.push(copy);
    renderScriptWorkspace();
    showToast("Цепочка блоков продублирована", "КОПИЯ");
}

export function autoAlignStacks() {
    const sp = getSelectedSprite();
    if (!sp) return;
    pushUndoSnapshot();
    let curY = 18;
    sp.stacks.forEach(st => {
        st.x = 18;
        st.y = curY;
        curY += 145;
    });
    renderScriptWorkspace();
}

export function changeWorkspaceZoom(delta) {
    studioState.workspaceZoom = Math.max(0.6, Math.min(1.4, Number((studioState.workspaceZoom + delta).toFixed(2))));
    const lbl = document.getElementById("ws-zoom-label");
    const layer = document.getElementById("script-stacks-layer");
    if (lbl) lbl.textContent = `${Math.round(studioState.workspaceZoom * 100)}%`;
    if (layer) layer.style.transform = `scale(${studioState.workspaceZoom})`;
}

/* ============================================================================
 * 3. СЛОТЫ АРГУМЕНТОВ, ПЕРЕТАСКИВАЕМЫЕ РЕПОРТЁРЫ И ВЫБОР ОПЕРАТОРА (+)
 * ============================================================================ */

export function renderArgSlot(parentId, propName, val, slotType = "number") {
    if (val && typeof val === "object") {
        return `
        <span class="inline-flex items-center gap-1"
              draggable="true"
              ondragstart="onWorkspaceReporterDragStart(event, '${parentId}', '${propName}')"
              ondragend="onAnyDragEnd(event)"
              ondragover="event.preventDefault(); event.stopPropagation(); this.classList.add('ring-2','ring-white')"
              ondragleave="this.classList.remove('ring-2','ring-white')"
              ondrop="handleSlotDrop(event, '${parentId}', '${propName}')">
            ${renderReporterNode(val)}
            <button type="button" onclick="event.stopPropagation(); pushUndoSnapshot(); mutateBlockProp('${parentId}', '${propName}', ${slotType === "bool" ? "null" : "0"}); renderScriptWorkspace()" title="Очистить слот" class="text-[10px] opacity-75 hover:opacity-100 px-1">×</button>
        </span>`;
    }

    if (slotType === "bool") {
        return `
        <span class="arg-slot cursor-pointer px-2 text-[10px] text-white/80"
              ondragover="event.preventDefault(); event.stopPropagation(); this.classList.add('drag-over')"
              ondragleave="this.classList.remove('drag-over')"
              ondrop="handleSlotDrop(event, '${parentId}', '${propName}')"
              onclick="event.stopPropagation(); openSlotPicker('${parentId}', '${propName}', 'bool')">
            &lt; + &gt;
        </span>`;
    }

    const widthCls = slotType === "text" ? "w-20" : "w-11";
    return `
    <span class="arg-slot"
          ondragover="event.preventDefault(); event.stopPropagation(); this.classList.add('drag-over')"
          ondragleave="this.classList.remove('drag-over')"
          ondrop="handleSlotDrop(event, '${parentId}', '${propName}')">
        <input type="text" value="${escapeHtml(val ?? "")}"
               onmousedown="event.stopPropagation()"
               onfocus="beginUndoEdit()"
               onblur="commitUndoEdit()"
               oninput="mutateBlockProp('${parentId}', '${propName}', this.value)"
               class="${widthCls} text-center">
        <button type="button" onclick="event.stopPropagation(); openSlotPicker('${parentId}', '${propName}', 'rep')" title="Вставить оператор/переменную" class="text-[10px] font-black text-sky-200 hover:text-white px-1">+</button>
    </span>`;
}

export function renderReporterNode(rep) {
    if (!rep || typeof rep !== "object") return "";
    if (!rep.id) rep.id = uid();
    const rid = rep.id;
    const curSprites = getActiveScene().sprites;
    const spOpts = `<option value="себя" ${rep.target === "себя" ? "selected" : ""}>себя</option>` +
        curSprites.map(s => `<option value="${escapeHtml(s.name)}" ${rep.target === s.name ? "selected" : ""}>${escapeHtml(s.name)}</option>`).join("");
    const varOpts = studioState.project.variables.map(v =>
        `<option value="${escapeHtml(v.name)}" ${rep.name === v.name ? "selected" : ""}>${escapeHtml(v.name)}</option>`
    ).join("");
    const listOpts = studioState.project.variables.filter(v => v.type === "list").map(v =>
        `<option value="${escapeHtml(v.name)}" ${rep.name === v.name ? "selected" : ""}>${escapeHtml(v.name)}</option>`
    ).join("") || `<option value="Инвентарь">Инвентарь</option>`;

    switch (rep.type) {
        case "rep_var":
            return `<span class="scratch-reporter cat-variables"><select onmousedown="event.stopPropagation()" onchange="pushUndoSnapshot(); mutateBlockProp('${rid}','name',this.value)">${varOpts}</select></span>`;
        case "rep_random":
            return `<span class="scratch-reporter cat-operators">случ. от ${renderArgSlot(rid, "min", rep.min, "number")} до ${renderArgSlot(rid, "max", rep.max, "number")}</span>`;
        case "rep_math":
            return `<span class="scratch-reporter cat-operators">${renderArgSlot(rid, "a", rep.a, "number")} <select onmousedown="event.stopPropagation()" onchange="pushUndoSnapshot(); mutateBlockProp('${rid}','op',this.value)">${["+", "-", "*", "/", "%", "^", "min", "max"].map(o => `<option value="${o}" ${rep.op === o ? "selected" : ""}>${o}</option>`).join("")}</select> ${renderArgSlot(rid, "b", rep.b, "number")}</span>`;
        case "rep_math_fn":
            return `<span class="scratch-reporter cat-operators"><select onmousedown="event.stopPropagation()" onchange="pushUndoSnapshot(); mutateBlockProp('${rid}','fn',this.value)">${["round", "abs", "sqrt", "sin", "cos"].map(f => `<option value="${f}" ${rep.fn === f ? "selected" : ""}>${f}</option>`).join("")}</select> (${renderArgSlot(rid, "val", rep.val, "number")})</span>`;
        case "rep_cmp":
            return `<span class="scratch-boolean cat-operators">${renderArgSlot(rid, "a", rep.a, "number")} <select onmousedown="event.stopPropagation()" onchange="pushUndoSnapshot(); mutateBlockProp('${rid}','op',this.value)">${["=", "!=", ">", "<", ">=", "<="].map(o => `<option value="${o}" ${rep.op === o ? "selected" : ""}>${o}</option>`).join("")}</select> ${renderArgSlot(rid, "b", rep.b, "number")}</span>`;
        case "rep_logic":
            return `<span class="scratch-boolean cat-operators">${renderArgSlot(rid, "a", rep.a, "bool")} <select onmousedown="event.stopPropagation()" onchange="pushUndoSnapshot(); mutateBlockProp('${rid}','op',this.value)"><option value="AND" ${rep.op === "AND" ? "selected" : ""}>И</option><option value="OR" ${rep.op === "OR" ? "selected" : ""}>ИЛИ</option></select> ${renderArgSlot(rid, "b", rep.b, "bool")}</span>`;
        case "rep_not":
            return `<span class="scratch-boolean cat-operators">НЕ ${renderArgSlot(rid, "val", rep.val, "bool")}</span>`;
        case "rep_str_join":
            return `<span class="scratch-reporter cat-operators">соединить ${renderArgSlot(rid, "a", rep.a, "text")} и ${renderArgSlot(rid, "b", rep.b, "text")}</span>`;
        case "rep_str_len":
            return `<span class="scratch-reporter cat-operators">длина ${renderArgSlot(rid, "val", rep.val, "text")}</span>`;
        case "rep_str_char":
            return `<span class="scratch-reporter cat-operators">символ №${renderArgSlot(rid, "idx", rep.idx, "number")} в ${renderArgSlot(rid, "str", rep.str, "text")}</span>`;
        case "rep_str_contains":
            return `<span class="scratch-boolean cat-operators">${renderArgSlot(rid, "str", rep.str, "text")} содержит ${renderArgSlot(rid, "sub", rep.sub, "text")}?</span>`;
        case "rep_touching":
            return `<span class="scratch-boolean cat-sensing">Касается <select onmousedown="event.stopPropagation()" onchange="pushUndoSnapshot(); mutateBlockProp('${rid}','target',this.value)"><option value="mouse" ${rep.target === "mouse" ? "selected" : ""}>Мыши</option><option value="edge" ${rep.target === "edge" ? "selected" : ""}>Края</option>${curSprites.map(s => `<option value="${escapeHtml(s.name)}" ${rep.target === s.name ? "selected" : ""}>${escapeHtml(s.name)}</option>`).join("")}</select>?</span>`;
        case "rep_key":
            return `<span class="scratch-boolean cat-sensing">Клавиша <select onmousedown="event.stopPropagation()" onchange="pushUndoSnapshot(); mutateBlockProp('${rid}','key',this.value)">${buildKeyOptionsHtml(rep.key)}</select>?</span>`;
        case "rep_mouse_down":
            return `<span class="scratch-boolean cat-sensing">Мышь нажата?</span>`;
        case "rep_scene_name":
            return `<span class="scratch-reporter cat-scenes">Имя сцены</span>`;
        case "rep_scene_index":
            return `<span class="scratch-reporter cat-scenes">№ сцены</span>`;
        case "rep_sprite_prop":
            return `<span class="scratch-reporter cat-sensing"><select onmousedown="event.stopPropagation()" onchange="pushUndoSnapshot(); mutateBlockProp('${rid}','prop',this.value)"><option value="x" ${rep.prop === "x" ? "selected" : ""}>X</option><option value="y" ${rep.prop === "y" ? "selected" : ""}>Y</option><option value="width" ${rep.prop === "width" ? "selected" : ""}>Ширина</option><option value="height" ${rep.prop === "height" ? "selected" : ""}>Высота</option><option value="size" ${rep.prop === "size" ? "selected" : ""}>Размер</option><option value="dir" ${rep.prop === "dir" ? "selected" : ""}>Угол</option></select> от <select onmousedown="event.stopPropagation()" onchange="pushUndoSnapshot(); mutateBlockProp('${rid}','target',this.value)">${spOpts}</select></span>`;
        case "rep_distance":
            return `<span class="scratch-reporter cat-sensing">Дист. до <select onmousedown="event.stopPropagation()" onchange="pushUndoSnapshot(); mutateBlockProp('${rid}','target',this.value)"><option value="mouse" ${rep.target === "mouse" ? "selected" : ""}>Мыши</option>${curSprites.map(s => `<option value="${escapeHtml(s.name)}" ${rep.target === s.name ? "selected" : ""}>${escapeHtml(s.name)}</option>`).join("")}</select></span>`;
        case "rep_mouse_x":
            return `<span class="scratch-reporter cat-sensing">Мышь X</span>`;
        case "rep_mouse_y":
            return `<span class="scratch-reporter cat-sensing">Мышь Y</span>`;
        case "rep_timer":
            return `<span class="scratch-reporter cat-sensing">Таймер</span>`;
        case "rep_clones_count":
            return `<span class="scratch-reporter cat-sensing">Клонов</span>`;
        case "rep_list_item":
            return `<span class="scratch-reporter cat-lists">элемент ${renderArgSlot(rid, "idx", rep.idx, "number")} из <select onmousedown="event.stopPropagation()" onchange="pushUndoSnapshot(); mutateBlockProp('${rid}','name',this.value)">${listOpts}</select></span>`;
        case "rep_list_len":
            return `<span class="scratch-reporter cat-lists">длина <select onmousedown="event.stopPropagation()" onchange="pushUndoSnapshot(); mutateBlockProp('${rid}','name',this.value)">${listOpts}</select></span>`;
        default:
            return `<span class="scratch-reporter cat-operators">${escapeHtml(rep.type)}</span>`;
    }
}

export function handleSlotDrop(e, parentId, propName) {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget) {
        e.currentTarget.classList.remove("drag-over", "ring-2", "ring-white");
    }

    // Перенос существующего репортёра из другого слота
    if (studioState.draggedWorkspaceReporter) {
        const src = studioState.draggedWorkspaceReporter;
        studioState.draggedWorkspaceReporter = null;
        if (src.parentId === parentId && src.propName === propName) return;
        pushUndoSnapshot();
        mutateBlockProp(src.parentId, src.propName, 0);
        mutateBlockProp(parentId, propName, src.reporter);
        renderScriptWorkspace();
        return;
    }

    if (!studioState.draggedPaletteItem) return;
    if (studioState.draggedPaletteItem.kind !== "rep" && studioState.draggedPaletteItem.kind !== "bool") {
        showToast("В этот слот вставляются только репортёры и условия", "СЛОТ");
        return;
    }
    pushUndoSnapshot();
    mutateBlockProp(parentId, propName, JSON.parse(JSON.stringify(studioState.draggedPaletteItem.block)));
    studioState.draggedPaletteItem = null;
    renderScriptWorkspace();
}

export function openSlotPicker(parentId, propName, mode) {
    studioState.activeSlotPickerTarget = { parentId, propName, mode };
    const allReporters = [
        ...getPaletteBlocks("operators"),
        ...getPaletteBlocks("sensing"),
        ...getPaletteBlocks("variables"),
        ...getPaletteBlocks("lists"),
        ...getPaletteBlocks("scenes")
    ].filter(it => it.kind === "rep" || it.kind === "bool");

    const list = document.getElementById("slot-picker-list");
    list.innerHTML = allReporters.map((it, i) => `
        <button type="button" onclick="pickReporterForSlot(${i})" class="scratch-block cat-${it.cat} w-full justify-between text-left">
            <span>${escapeHtml(it.text)}</span>
            <span class="text-[10px] opacity-75">Выбрать</span>
        </button>
    `).join("");
    studioState.slotPickerCache = allReporters;

    const m = document.getElementById("slot-picker-modal");
    m.classList.remove("hidden");
    m.classList.add("flex");
}

export function pickReporterForSlot(idx) {
    const item = studioState.slotPickerCache?.[idx];
    if (item && studioState.activeSlotPickerTarget) {
        pushUndoSnapshot();
        mutateBlockProp(studioState.activeSlotPickerTarget.parentId, studioState.activeSlotPickerTarget.propName, item.make());
        renderScriptWorkspace();
    }
    closeSlotPicker();
}

export function closeSlotPicker() {
    const m = document.getElementById("slot-picker-modal");
    m.classList.add("hidden");
    m.classList.remove("flex");
}

/* ============================================================================
 * 4. РЕНДЕР БЛОКОВ С DRAG-AND-DROP ПЕРЕМЕЩЕНИЕМ СУЩЕСТВУЮЩИХ БЛОКОВ
 * ============================================================================ */

export function renderSingleBlock(blk, stackId, isHat) {
    const curSprites = getActiveScene().sprites;
    const spOpts = curSprites.map(s => `<option value="${escapeHtml(s.name)}" ${blk.target === s.name ? "selected" : ""}>${escapeHtml(s.name)}</option>`).join("");
    const sceneOpts = studioState.project.scenes.map(sc => `<option value="${escapeHtml(sc.name)}" ${blk.sceneName === sc.name ? "selected" : ""}>${escapeHtml(sc.name)}</option>`).join("");
    const varOpts = studioState.project.variables.map(v => `<option value="${escapeHtml(v.name)}" ${blk.name === v.name ? "selected" : ""}>${escapeHtml(v.name)}</option>`).join("");
    const listOpts = studioState.project.variables.filter(v => v.type === "list").map(v => `<option value="${escapeHtml(v.name)}" ${blk.name === v.name ? "selected" : ""}>${escapeHtml(v.name)}</option>`).join("") || `<option value="Инвентарь">Инвентарь</option>`;
    const skinAssets = getAllAvailablePixelAssets().filter(a => a.category === "sprite");
    const activeSkinVal = blk.assetId || blk.emoji || "px-cyber-knight";
    const skinOpts = skinAssets.map(a => `<option value="${escapeHtml(a.id)}" ${activeSkinVal === a.id ? "selected" : ""}>${escapeHtml(a.name)}</option>`).join("");

    let catCls = "cat-motion";
    if (blk.type.startsWith("on_") || blk.type === "when_scene_enter") catCls = "cat-events";
    else if (blk.type.startsWith("cam_")) catCls = "cat-camera";
    else if (["switch_scene", "next_scene"].includes(blk.type)) catCls = "cat-scenes";
    else if (["say", "story_choice", "change_size", "set_size", "set_scale_xy", "set_skin", "set_emoji", "set_color", "show", "hide"].includes(blk.type)) catCls = "cat-looks";
    else if (blk.type === "play_sound") catCls = "cat-sound";
    else if (["forever", "repeat", "repeat_until", "wait", "if_then", "if_else", "create_clone", "delete_clone", "stop_all"].includes(blk.type)) catCls = "cat-control";
    else if (blk.type === "reset_timer") catCls = "cat-sensing";
    else if (["set_var", "change_var", "set_bool"].includes(blk.type)) catCls = "cat-variables";
    else if (blk.type.startsWith("list_")) catCls = "cat-lists";

    const hatCls = isHat ? "scratch-hat" : "";
    let body = "";

    switch (blk.type) {
        case "on_start": body = `Когда игра запущена`; break;
        case "when_scene_enter": body = `Когда сцена открыта`; break;
        case "on_key":
            body = `Когда зажата <select onmousedown="event.stopPropagation()" onchange="pushUndoSnapshot(); mutateBlockProp('${blk.id}','key',this.value)">${buildKeyOptionsHtml(blk.key)}</select> <button type="button" onclick="event.stopPropagation(); captureKeyForBlock('${blk.id}')" title="Нажмите, чтобы назначить клавишу с клавиатуры" class="px-1.5 py-0.5 rounded bg-black/30 hover:bg-black/50 text-[10px] font-mono">KEY</button>`;
            break;
        case "on_key_pressed":
            body = `При нажатии <select onmousedown="event.stopPropagation()" onchange="pushUndoSnapshot(); mutateBlockProp('${blk.id}','key',this.value)">${buildKeyOptionsHtml(blk.key)}</select> <button type="button" onclick="event.stopPropagation(); captureKeyForBlock('${blk.id}')" title="Нажмите, чтобы назначить клавишу с клавиатуры" class="px-1.5 py-0.5 rounded bg-black/30 hover:bg-black/50 text-[10px] font-mono">KEY</button>`;
            break;
        case "on_click": body = `Когда кликнули по спрайту`; break;
        case "on_touch": body = `Когда касаюсь <select onmousedown="event.stopPropagation()" onchange="pushUndoSnapshot(); mutateBlockProp('${blk.id}','target',this.value)">${spOpts}</select>`; break;
        case "on_timer": body = `Каждые ${renderArgSlot(blk.id, "sec", blk.sec, "number")} сек`; break;
        case "on_clone_start": body = `Когда я начинаю как клон`; break;
        case "move_steps": body = `Идти ${renderArgSlot(blk.id, "steps", blk.steps, "number")} шагов`; break;
        case "change_x": body = `Изменить X на ${renderArgSlot(blk.id, "val", blk.val, "number")}`; break;
        case "change_y": body = `Изменить Y на ${renderArgSlot(blk.id, "val", blk.val, "number")}`; break;
        case "go_xy": body = `Перейти в X:${renderArgSlot(blk.id, "x", blk.x, "number")} Y:${renderArgSlot(blk.id, "y", blk.y, "number")}`; break;
        case "go_random": body = `Перейти в случайную позицию`; break;
        case "turn": body = `Повернуть на ${renderArgSlot(blk.id, "deg", blk.deg, "number")}°`; break;
        case "point_dir": body = `Направление ${renderArgSlot(blk.id, "deg", blk.deg, "number")}°`; break;
        case "point_towards": body = `Повернуться к <select onmousedown="event.stopPropagation()" onchange="pushUndoSnapshot(); mutateBlockProp('${blk.id}','target',this.value)"><option value="mouse" ${blk.target === "mouse" ? "selected" : ""}>Мышь</option>${spOpts}</select>`; break;
        case "bounce_edge": body = `Оттолкнуться от края`; break;
        case "go_to_sprite": body = `Перейти к <select onmousedown="event.stopPropagation()" onchange="pushUndoSnapshot(); mutateBlockProp('${blk.id}','target',this.value)">${spOpts}</select>`; break;
        case "jump_impulse": body = `Прыжок силой ${renderArgSlot(blk.id, "power", blk.power, "number")}`; break;
        case "cam_focus": body = `Фокус камеры на <select onmousedown="event.stopPropagation()" onchange="pushUndoSnapshot(); mutateBlockProp('${blk.id}','target',this.value)"><option value="none">Нет</option>${spOpts}</select>`; break;
        case "cam_offset": body = `Смещение камеры X:${renderArgSlot(blk.id, "offsetX", blk.offsetX ?? 0, "number")} Y:${renderArgSlot(blk.id, "offsetY", blk.offsetY ?? 0, "number")}`; break;
        case "cam_pos": body = `Камера X:${renderArgSlot(blk.id, "x", blk.x, "number")} Y:${renderArgSlot(blk.id, "y", blk.y, "number")}`; break;
        case "cam_zoom": body = `Зум камеры ${renderArgSlot(blk.id, "zoom", blk.zoom, "number")}%`; break;
        case "cam_shake": body = `Тряска ${renderArgSlot(blk.id, "intensity", blk.intensity, "number")} на ${renderArgSlot(blk.id, "sec", blk.sec, "number")}с`; break;
        case "switch_scene": body = `На сцену <select onmousedown="event.stopPropagation()" onchange="pushUndoSnapshot(); mutateBlockProp('${blk.id}','sceneName',this.value)">${sceneOpts}</select> X:${renderArgSlot(blk.id, "x", blk.x ?? 160, "number")} Y:${renderArgSlot(blk.id, "y", blk.y ?? 250, "number")}`; break;
        case "next_scene": body = `Следующая сцена`; break;
        case "say": body = `Сказать ${renderArgSlot(blk.id, "text", blk.text, "text")} на ${renderArgSlot(blk.id, "sec", blk.sec, "number")}с`; break;
        case "story_choice": body = `Сюжетный выбор: ${renderArgSlot(blk.id, "prompt", blk.prompt, "text")}`; break;
        case "change_size": body = `Изменить размер на ${renderArgSlot(blk.id, "val", blk.val, "number")}`; break;
        case "set_size": body = `Размер = ${renderArgSlot(blk.id, "size", blk.size, "number")}`; break;
        case "set_scale_xy": body = `Размер W:${renderArgSlot(blk.id, "width", blk.width ?? 64, "number")} H:${renderArgSlot(blk.id, "height", blk.height ?? 64, "number")}`; break;
        case "set_skin":
        case "set_emoji": {
            const targetSelect = `<select onmousedown="event.stopPropagation()" onchange="pushUndoSnapshot(); mutateBlockProp('${blk.id}','target',this.value)"><option value="себя" ${(!blk.target || blk.target === "себя") ? "selected" : ""}>себя</option>${spOpts}</select>`;
            const assetSelect = `<select onmousedown="event.stopPropagation()" onchange="pushUndoSnapshot(); mutateBlockProp('${blk.id}','assetId',this.value)">${skinOpts}</select>`;
            body = `Скин ${targetSelect} → ${assetSelect}`;
            break;
        }
        case "set_color": body = `Цвет <input type="color" value="${escapeHtml(blk.color || "#38bdf8")}" onmousedown="event.stopPropagation()" onchange="pushUndoSnapshot(); mutateBlockProp('${blk.id}','color',this.value)" class="w-6 h-5 p-0 border-0 bg-transparent cursor-pointer">`; break;
        case "show": body = `Показать`; break;
        case "hide": body = `Спрятать`; break;
        case "play_sound": body = `Звук <select onmousedown="event.stopPropagation()" onchange="pushUndoSnapshot(); mutateBlockProp('${blk.id}','sound',this.value)">${["coin", "jump", "laser", "boom", "portal", "win"].map(s => `<option value="${s}" ${blk.sound === s ? "selected" : ""}>${s}</option>`).join("")}</select>`; break;
        case "forever": body = `Повторять всегда`; break;
        case "repeat": body = `Повторить ${renderArgSlot(blk.id, "times", blk.times, "number")} раз`; break;
        case "repeat_until": body = `Повторять пока не ${renderArgSlot(blk.id, "cond", blk.cond, "bool")}`; break;
        case "wait": body = `Ждать ${renderArgSlot(blk.id, "sec", blk.sec, "number")} сек`; break;
        case "if_then": body = `Если ${renderArgSlot(blk.id, "cond", blk.cond, "bool")} то`; break;
        case "if_else": body = `Если ${renderArgSlot(blk.id, "cond", blk.cond, "bool")} то`; break;
        case "create_clone": body = `Создать клон <select onmousedown="event.stopPropagation()" onchange="pushUndoSnapshot(); mutateBlockProp('${blk.id}','target',this.value)"><option value="себя">себя</option>${spOpts}</select>`; break;
        case "delete_clone": body = `Удалить этот клон`; break;
        case "stop_all": body = `Стоп игра`; break;
        case "reset_timer": body = `Сбросить таймер`; break;
        case "set_var": body = `Задать <select onmousedown="event.stopPropagation()" onchange="pushUndoSnapshot(); mutateBlockProp('${blk.id}','name',this.value)">${varOpts}</select> = ${renderArgSlot(blk.id, "val", blk.val, "number")}`; break;
        case "change_var": body = `Изменить <select onmousedown="event.stopPropagation()" onchange="pushUndoSnapshot(); mutateBlockProp('${blk.id}','name',this.value)">${varOpts}</select> на ${renderArgSlot(blk.id, "val", blk.val, "number")}`; break;
        case "set_bool": body = `Флаг <select onmousedown="event.stopPropagation()" onchange="pushUndoSnapshot(); mutateBlockProp('${blk.id}','name',this.value)">${varOpts}</select> = <select onmousedown="event.stopPropagation()" onchange="pushUndoSnapshot(); mutateBlockProp('${blk.id}','val',this.value === 'true')"><option value="true" ${blk.val === true ? "selected" : ""}>true</option><option value="false" ${blk.val === false ? "selected" : ""}>false</option></select>`; break;
        case "list_add": body = `Добавить ${renderArgSlot(blk.id, "item", blk.item, "text")} в <select onmousedown="event.stopPropagation()" onchange="pushUndoSnapshot(); mutateBlockProp('${blk.id}','name',this.value)">${listOpts}</select>`; break;
        case "list_delete": body = `Удалить №${renderArgSlot(blk.id, "idx", blk.idx, "number")} из <select onmousedown="event.stopPropagation()" onchange="pushUndoSnapshot(); mutateBlockProp('${blk.id}','name',this.value)">${listOpts}</select>`; break;
        case "list_clear": body = `Очистить <select onmousedown="event.stopPropagation()" onchange="pushUndoSnapshot(); mutateBlockProp('${blk.id}','name',this.value)">${listOpts}</select>`; break;
        default: body = escapeHtml(blk.type);
    }

    const isCBlock = ["on_start", "when_scene_enter", "on_key", "on_key_pressed", "on_click", "on_touch", "on_timer", "on_clone_start", "forever", "repeat", "repeat_until", "if_then", "if_else"].includes(blk.type);

    const renderDropZone = (propName, idx) =>
        `<div class="drop-zone w-full min-w-[140px]" ondragover="event.preventDefault(); event.stopPropagation(); this.classList.add('drag-over')" ondragleave="this.classList.remove('drag-over')" ondrop="handleInsertIntoArray(event, '${blk.id}', '${propName}', ${idx})"></div>`;

    let nestedHtml = "";
    if (isCBlock) {
        const kids = blk.children || [];
        nestedHtml += `
        <div class="c-nested my-0.5">
            ${kids.map((ch, idx) => `${renderDropZone("children", idx)}${renderSingleBlock(ch, stackId, false)}`).join("")}
            ${renderDropZone("children", kids.length)}
        </div>`;
    }

    if (blk.type === "if_else") {
        const elseKids = blk.elseChildren || [];
        nestedHtml += `
        <div class="scratch-block cat-control py-1 text-[11px] ml-2">Иначе</div>
        <div class="c-nested my-0.5">
            ${elseKids.map((ch, idx) => `${renderDropZone("elseChildren", idx)}${renderSingleBlock(ch, stackId, false)}`).join("")}
            ${renderDropZone("elseChildren", elseKids.length)}
        </div>`;
    }

    if (blk.type === "story_choice") {
        const aKids = blk.childrenA || [];
        const bKids = blk.childrenB || [];
        nestedHtml += `
        <div class="text-[10.5px] font-semibold text-purple-200 mt-1 ml-2">Ветка A: ${renderArgSlot(blk.id, "optA", blk.optA, "text")}</div>
        <div class="c-nested my-0.5">
            ${aKids.map((ch, idx) => `${renderDropZone("childrenA", idx)}${renderSingleBlock(ch, stackId, false)}`).join("")}
            ${renderDropZone("childrenA", aKids.length)}
        </div>
        <div class="text-[10.5px] font-semibold text-purple-200 mt-1 ml-2">Ветка B: ${renderArgSlot(blk.id, "optB", blk.optB, "text")}</div>
        <div class="c-nested my-0.5">
            ${bKids.map((ch, idx) => `${renderDropZone("childrenB", idx)}${renderSingleBlock(ch, stackId, false)}`).join("")}
            ${renderDropZone("childrenB", bKids.length)}
        </div>`;
    }

    if (isCBlock || blk.type === "story_choice") {
        nestedHtml += `<div class="c-footer-cap"></div>`;
    }

    return `
    <div class="flex flex-col items-start">
        <div draggable="true"
             ondragstart="onWorkspaceBlockDragStart(event, '${blk.id}', '${stackId}')"
             ondragend="onAnyDragEnd(event)"
             class="scratch-block workspace-block ${catCls} ${hatCls}">
            <span class="block-drag-grip" title="Перетащить блок">⋮⋮</span>
            ${body}
            <button type="button" onclick="event.stopPropagation(); deleteBlockById('${blk.id}')" title="Удалить блок" class="ml-0.5 px-1.5 py-0.5 rounded bg-black/25 hover:bg-rose-600 text-[10px]">✕</button>
        </div>
        ${nestedHtml}
    </div>`;
}

function getDraggedCommandBlockForMove(targetParentOrNull) {
    const sp = getSelectedSprite();
    if (!sp) return null;

    if (studioState.draggedWorkspaceBlock) {
        const { blockId } = studioState.draggedWorkspaceBlock;
        const movingNode = findBlockById(blockId);
        if (!movingNode) {
            studioState.draggedWorkspaceBlock = null;
            return null;
        }
        // Защита от циклической вложенности: нельзя положить блок внутрь самого себя или своего потомка
        if (targetParentOrNull && containsBlockId(movingNode, targetParentOrNull.id)) {
            showToast("Нельзя вложить блок внутрь самого себя", "ОГРАНИЧЕНИЕ");
            studioState.draggedWorkspaceBlock = null;
            return null;
        }
        pushUndoSnapshot();
        const detached = detachBlockById(sp, blockId);
        studioState.draggedWorkspaceBlock = null;
        return detached;
    }

    if (studioState.draggedPaletteItem && studioState.draggedPaletteItem.kind !== "rep" && studioState.draggedPaletteItem.kind !== "bool") {
        pushUndoSnapshot();
        const cloned = JSON.parse(JSON.stringify(studioState.draggedPaletteItem.block));
        studioState.draggedPaletteItem = null;
        return cloned;
    }
    return null;
}

export function handleInsertIntoArray(e, parentId, arrayProp, insertIndex) {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget) e.currentTarget.classList.remove("drag-over");
    const parent = findBlockById(parentId);
    if (!parent) return;

    // Если перемещаем блок внутри того же самого массива — корректируем индекс до извлечения
    let adjustedIndex = insertIndex;
    if (studioState.draggedWorkspaceBlock && Array.isArray(parent[arrayProp])) {
        const oldIdx = parent[arrayProp].findIndex(b => b.id === studioState.draggedWorkspaceBlock.blockId);
        if (oldIdx !== -1 && oldIdx < insertIndex) {
            adjustedIndex = Math.max(0, insertIndex - 1);
        }
    }

    const blk = getDraggedCommandBlockForMove(parent);
    if (!blk) return;
    if (!Array.isArray(parent[arrayProp])) parent[arrayProp] = [];
    parent[arrayProp].splice(Math.min(adjustedIndex, parent[arrayProp].length), 0, blk);
    renderScriptWorkspace();
}

export function handleInsertIntoStack(e, stackId, index) {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget) e.currentTarget.classList.remove("drag-over");
    const sp = getSelectedSprite();
    const st = sp?.stacks.find(s => s.id === stackId);
    if (!st) return;

    let adjustedIndex = index;
    if (studioState.draggedWorkspaceBlock) {
        const oldIdx = st.blocks.findIndex(b => b.id === studioState.draggedWorkspaceBlock.blockId);
        if (oldIdx !== -1 && oldIdx < index) {
            adjustedIndex = Math.max(0, index - 1);
        }
    }

    const blk = getDraggedCommandBlockForMove(null);
    if (!blk) return;
    // Перепроверяем наличие стека (если он был удалён при откреплении единственного блока)
    let targetStack = sp.stacks.find(s => s.id === stackId);
    if (!targetStack) {
        targetStack = { id: stackId, x: st.x, y: st.y, blocks: [] };
        sp.stacks.push(targetStack);
    }
    targetStack.blocks.splice(Math.min(adjustedIndex, targetStack.blocks.length), 0, blk);
    renderScriptWorkspace();
}

export function handleWorkspaceDragOver(e) {
    e.preventDefault();
    const canvas = document.getElementById("script-workspace-canvas");
    if (canvas) canvas.classList.add("workspace-drag-over");
}

export function handleWorkspaceDragLeave(e) {
    const canvas = document.getElementById("script-workspace-canvas");
    if (canvas && e.target === canvas) canvas.classList.remove("workspace-drag-over");
}

export function handleWorkspaceDrop(e) {
    e.preventDefault();
    const canvas = document.getElementById("script-workspace-canvas");
    if (canvas) canvas.classList.remove("workspace-drag-over");

    const sp = getSelectedSprite();
    if (!sp) return;
    const layer = document.getElementById("script-stacks-layer");
    const rect = layer.getBoundingClientRect();
    const x = Math.max(12, Math.round((e.clientX - rect.left) / studioState.workspaceZoom));
    const y = Math.max(12, Math.round((e.clientY - rect.top) / studioState.workspaceZoom));

    const blk = getDraggedCommandBlockForMove(null);
    if (!blk) return;
    sp.stacks.push({
        id: uid(),
        x,
        y,
        blocks: [blk]
    });
    renderScriptWorkspace();
}

export function renderScriptWorkspace() {
    const sp = getSelectedSprite();
    const badge = document.getElementById("ws-sprite-badge");
    if (badge) badge.textContent = sp ? sp.name : "—";

    const layer = document.getElementById("script-stacks-layer");
    if (!layer) return;
    if (!sp || !sp.stacks?.length) {
        layer.innerHTML = `<div class="text-xs text-zinc-400 p-8 text-center border border-dashed border-white/15 rounded-2xl max-w-md mx-auto mt-10">Перетащи блок из палитры слева в это поле или кликни по блоку. Существующие блоки можно перетаскивать за ручку ⋮⋮ между ветками и стеками.</div>`;
        return;
    }

    layer.innerHTML = sp.stacks.map(st => `
        <div style="left:${st.x}px; top:${st.y}px;"
             class="stack-card absolute flex flex-col items-start min-w-[210px]">
            <div onpointerdown="startDragStack(event, '${st.id}')"
                 class="w-full flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-white/10 cursor-move select-none">
                <span class="text-[10px] font-mono text-zinc-400 tracking-wide">СТЕК · перетащить</span>
                <div class="flex items-center gap-1">
                    <button type="button" onclick="event.stopPropagation(); duplicateStack('${st.id}')" title="Дублировать цепочку" class="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] text-zinc-200">Копия</button>
                </div>
            </div>
            <div class="drop-zone w-full min-w-[160px]" ondragover="event.preventDefault(); event.stopPropagation(); this.classList.add('drag-over')" ondragleave="this.classList.remove('drag-over')" ondrop="handleInsertIntoStack(event, '${st.id}', 0)"></div>
            ${(st.blocks || []).map((b, i) => `
                ${renderSingleBlock(b, st.id, i === 0)}
                <div class="drop-zone w-full min-w-[160px]" ondragover="event.preventDefault(); event.stopPropagation(); this.classList.add('drag-over')" ondragleave="this.classList.remove('drag-over')" ondrop="handleInsertIntoStack(event, '${st.id}', ${i + 1})"></div>
            `).join("")}
        </div>
    `).join("");
}

export function startDragStack(e, stackId) {
    if (["INPUT", "SELECT", "BUTTON"].includes(e.target.tagName)) return;
    const sp = getSelectedSprite();
    const st = sp?.stacks.find(s => s.id === stackId);
    if (!st) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = st.x;
    const origY = st.y;
    let moved = false;

    const onMove = (ev) => {
        if (!moved && Math.hypot(ev.clientX - startX, ev.clientY - startY) > 4) {
            beginUndoEdit();
            moved = true;
        }
        if (moved) {
            st.x = Math.max(8, Math.round(origX + (ev.clientX - startX) / studioState.workspaceZoom));
            st.y = Math.max(8, Math.round(origY + (ev.clientY - startY) / studioState.workspaceZoom));
            renderScriptWorkspace();
        }
    };
    const onUp = () => {
        if (moved) commitUndoEdit();
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
}

// Регистрация render-хуков в scenes.js
registerStudioCallbacks({
    renderPaletteList,
    renderScriptWorkspace
});
