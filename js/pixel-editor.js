/**
 * GlassWeb 5.0 — Пиксельный редактор спрайтов, тайловых текстур и задних фонов.
 * Полная замена Emoji: компактное векторно-индексное хранение, кэширование на offscreen-canvas,
 * выбор произвольного размера холста, симметрия, слои/заливка/фигуры/оттенки и 3×3 тайлинг-превью.
 */

const PIXEL_CHARS = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

/* ============================================================================
 * 1. КОДИРОВАНИЕ, ДЕКОДИРОВАНИЕ И КЭШ РЕНДЕРА ПИКСЕЛЬНЫХ АССЕТОВ
 * ============================================================================ */

const assetCanvasCache = new Map();
const assetDataUrlCache = new Map();

export function encodePixelGrid(grid, width, height) {
    const palette = [];
    const colorToIdx = new Map();
    let out = "";
    for (let i = 0; i < width * height; i++) {
        const col = grid[i];
        if (!col) {
            out += ".";
            continue;
        }
        const norm = col.toLowerCase();
        let idx = colorToIdx.get(norm);
        if (idx === undefined) {
            if (palette.length >= PIXEL_CHARS.length) {
                idx = palette.length - 1;
            } else {
                idx = palette.length;
                palette.push(norm);
                colorToIdx.set(norm, idx);
            }
        }
        out += PIXEL_CHARS[idx];
    }
    return { palette, pixels: out };
}

export function decodePixelGrid(asset) {
    const w = Math.max(4, Math.min(96, Number(asset?.width) || 16));
    const h = Math.max(4, Math.min(96, Number(asset?.height) || 16));
    const grid = new Array(w * h).fill(null);
    const palette = Array.isArray(asset?.palette) ? asset.palette : [];
    const pixels = String(asset?.pixels || "");
    for (let i = 0; i < Math.min(pixels.length, w * h); i++) {
        const ch = pixels[i];
        if (ch === ".") continue;
        const idx = PIXEL_CHARS.indexOf(ch);
        if (idx >= 0 && palette[idx]) {
            grid[i] = palette[idx];
        }
    }
    return { width: w, height: h, grid };
}

function makeAssetFromRows(id, name, category, colorMap, rows) {
    const height = rows.length;
    const width = rows[0].length;
    const grid = [];
    for (let y = 0; y < height; y++) {
        const row = rows[y];
        for (let x = 0; x < width; x++) {
            const ch = row[x];
            grid.push(colorMap[ch] || null);
        }
    }
    const { palette, pixels } = encodePixelGrid(grid, width, height);
    return { id, name, category, width, height, palette, pixels };
}

export function invalidatePixelAssetCache(assetId) {
    for (const key of assetCanvasCache.keys()) {
        if (key.startsWith(assetId + ":")) assetCanvasCache.delete(key);
    }
    for (const key of assetDataUrlCache.keys()) {
        if (key.startsWith(assetId + ":")) assetDataUrlCache.delete(key);
    }
}

export function getPixelAssetCanvas(asset) {
    if (!asset || !asset.pixels) return null;
    const key = `${asset.id}:${asset.width}x${asset.height}:${asset.pixels.length}:${asset.pixels.slice(0, 24)}:${asset.pixels.slice(-16)}`;
    if (assetCanvasCache.has(key)) return assetCanvasCache.get(key);

    const { width, height, grid } = decodePixelGrid(asset);
    const c = document.createElement("canvas");
    c.width = width;
    c.height = height;
    const ctx = c.getContext("2d");
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const col = grid[y * width + x];
            if (col) {
                ctx.fillStyle = col;
                ctx.fillRect(x, y, 1, 1);
            }
        }
    }
    assetCanvasCache.set(key, c);
    return c;
}

export function getPixelAssetDataUrl(asset) {
    if (!asset || !asset.pixels) return "";
    const key = `${asset.id}:${asset.width}x${asset.height}:${asset.pixels.slice(0, 24)}:${asset.pixels.slice(-16)}`;
    if (assetDataUrlCache.has(key)) return assetDataUrlCache.get(key);
    const canvas = getPixelAssetCanvas(asset);
    if (!canvas) return "";
    const url = canvas.toDataURL("image/png");
    assetDataUrlCache.set(key, url);
    return url;
}

/* ============================================================================
 * 2. ВСТРОЕННАЯ БИБЛИОТЕКА ПИКСЕЛЬНЫХ СПРАЙТОВ, ТЕКСТУР И ФОНОВ (БЕЗ EMOJI)
 * ============================================================================ */

function buildProceduralBackground(id, name, width, height, painterFn) {
    const grid = new Array(width * height).fill(null);
    const set = (x, y, col) => {
        if (x >= 0 && x < width && y >= 0 && y < height) grid[y * width + x] = col;
    };
    painterFn(set, width, height);
    const { palette, pixels } = encodePixelGrid(grid, width, height);
    return { id, name, category: "background", width, height, palette, pixels };
}

export const BUILTIN_PIXEL_ASSETS = [
    // --- ПЕРСОНАЖИ И ОБЪЕКТЫ (16×16) ---
    makeAssetFromRows("px-detective", "Детектив", "sprite", {
        k: "#0b1120", h: "#334155", b: "#475569", c: "#38bdf8",
        s: "#f8d5b0", t: "#1e293b", g: "#f59e0b", l: "#94a3b8"
    }, [
        "....kkkkkkkk....",
        "...khhhhhhhhk...",
        "..khhbbbbbbhhk..",
        ".khhhhhhhhhhhhk.",
        "...kssssssssk...",
        "...ksccccccsk...",
        "...kssssssssk...",
        "....kssssssk....",
        "..kkttttttttkk..",
        ".ktttggttggtttk.",
        ".kttttttttttttk.",
        ".kttbttttttbttk.",
        "..kttbbbbbbttk..",
        "...kttt..tttk...",
        "...khhk..khhk...",
        "...kkkk..kkkk..."
    ]),

    makeAssetFromRows("px-cyber-knight", "Кибер-Рыцарь", "sprite", {
        k: "#090d16", a: "#e2e8f0", m: "#64748b", c: "#06b6d4",
        v: "#22d3ee", p: "#8b5cf6", g: "#fbbf24"
    }, [
        ".....kkppkk.....",
        "....kpaaaapk....",
        "...kaaaaaaaak...",
        "...kavvvvvvak...",
        "...kaaccccaak...",
        "....kammmaak....",
        "..kkpaaaaaapkk..",
        ".kpaamgvvgmaapk.",
        ".kpaamgvvgmaapk.",
        ".kmmkaaaaaakmmk.",
        "..kk.kaaaak.kk..",
        ".....kammak.....",
        "....kammamak....",
        "....kaak.kaak...",
        "...kmmk...kmmk..",
        "...kkkk...kkkk.."
    ]),

    makeAssetFromRows("px-chest", "Сундук", "sprite", {
        k: "#1c1208", w: "#92400e", d: "#78350f", g: "#fbbf24", l: "#fef08a", c: "#38bdf8"
    }, [
        "................",
        "................",
        "..kkkkkkkkkkkk..",
        ".kgwwwwwwwwwwgk.",
        ".kgddddddddddgk.",
        ".kggggggggggggk.",
        ".kgddddggddddgk.",
        ".kgwwwglcgwwwgk.",
        ".kggggglcgggggk.",
        ".kgddddggddddgk.",
        ".kgwwwwwwwwwwgk.",
        ".kgddddddddddgk.",
        ".kggggggggggggk.",
        "..kkkkkkkkkkkk..",
        "................",
        "................"
    ]),

    makeAssetFromRows("px-portal", "Портал", "sprite", {
        d: "#1e1b4b", p: "#6366f1", b: "#38bdf8", c: "#67e8f9", w: "#f0f9ff"
    }, [
        ".....pppppp.....",
        "...ppbbbbbbpp...",
        "..pbbccccccbbp..",
        ".pbccddppddccbp.",
        ".pbcdppbbppdcbp.",
        "pbcdpbbwwbbpdcbp",
        "pbcdpbwccwbpdcbp",
        "pbcdpbwcwwbpdcbp",
        "pbcdpbwwcwbpdcbp",
        "pbcdpbwccwbpdcbp",
        "pbcdpbbwwbbpdcbp",
        ".pbcdppbbppdcbp.",
        ".pbccddppddccbp.",
        "..pbbccccccbbp..",
        "...ppbbbbbbpp...",
        ".....pppppp....."
    ]),

    makeAssetFromRows("px-crystal", "Кристалл", "sprite", {
        k: "#2e1065", d: "#7e22ce", p: "#a855f7", l: "#d8b4fe", w: "#faf5ff"
    }, [
        ".......kk.......",
        "......kllk......",
        ".....klwwlk.....",
        "....klwppplk....",
        "...klwppppddk...",
        "..klwppppddddk..",
        "..klppppppdddk..",
        "..klppppppdddk..",
        "...kppppddddk...",
        "...kppppddddk...",
        "....kppddddk....",
        ".....kpdddk.....",
        "......kddk......",
        ".......kk.......",
        "................",
        "................"
    ]),

    makeAssetFromRows("px-crown", "Корона", "sprite", {
        k: "#422006", g: "#facc15", d: "#ca8a04", l: "#fef08a", r: "#ef4444", b: "#38bdf8"
    }, [
        "................",
        "................",
        ".kk....kk....kk.",
        ".klk..kllk..klk.",
        ".kglkkglglkkgdk.",
        ".kgglgggggggddk.",
        ".kgrggbggbggddk.",
        ".kggggbggbggddk.",
        ".kggggggggggddk.",
        ".kddddddddddddk.",
        ".kglglglglglddk.",
        ".kddddddddddddk.",
        "..kkkkkkkkkkkk..",
        "................",
        "................",
        "................"
    ]),

    makeAssetFromRows("px-bio-cell", "Био-Клетка", "sprite", {
        o: "#0284c7", b: "#38bdf8", l: "#7dd3fc", w: "#e0f2fe", c: "#22d3ee"
    }, [
        ".....oooooo.....",
        "...oobbbbbboo...",
        "..obbbllllbbbo..",
        ".obllbbbbbbllbo.",
        ".oblbbccccbblbo.",
        "obblbcwwwwcblbbo",
        "obblbcwllwcblbbo",
        "obblbcwwwwcblbbo",
        "obblbcwwwwcblbbo",
        "obblbbccccbblbbo",
        "obllbbbbbbbbllbo",
        ".obbbbbbbbbbbbo.",
        ".obbbbbbbbbbbbo.",
        "..obbbbbbbbbbo..",
        "...oobbbbbboo...",
        ".....oooooo....."
    ]),

    makeAssetFromRows("px-energy-orb", "Сфера энергии", "sprite", {
        p: "#7e22ce", m: "#c084fc", c: "#38bdf8", w: "#ffffff"
    }, [
        "................",
        "................",
        ".....pppppp.....",
        "....pmmmmmmp....",
        "...pmmccccmmp...",
        "..pmmcwwwwcmmp..",
        "..pmmcwwwwcmmp..",
        "..pmmcwwwwcmmp..",
        "..pmmcwwwwcmmp..",
        "...pmmccccmmp...",
        "....pmmmmmmp....",
        ".....pppppp.....",
        "................",
        "................",
        "................",
        "................"
    ]),

    makeAssetFromRows("px-virus", "Вирус-Охотник", "sprite", {
        k: "#4c0519", r: "#e11d48", l: "#fb7185", y: "#fde047", w: "#ffffff"
    }, [
        ".......rr.......",
        "..r...rllr...r..",
        "...r.rllllr.r...",
        "....rllrrllr....",
        "...rlrrrrrrlr...",
        "..rlrkkrrkkrlr..",
        ".rrlrkyrrkyrlrr.",
        "rllrrkwrkkwrrllr",
        ".rrlrrrrrrrrlrr.",
        "..rlrrkrrkrrlr..",
        "...rlrkkkkrlr...",
        "....rllrrllr....",
        "...r.rllllr.r...",
        "..r...rllr...r..",
        ".......rr.......",
        "................"
    ]),

    makeAssetFromRows("px-runner", "Кибер-Бегун", "sprite", {
        k: "#090d16", r: "#ef4444", d: "#b91c1c", s: "#fed7aa",
        c: "#38bdf8", b: "#1d4ed8", w: "#f8fafc"
    }, [
        "....kkkkkkkk....",
        "...krrrrrrrrk...",
        "..krrrrrrddddk..",
        "...kssssssssk...",
        "...ksccssccsk...",
        "...kssssssssk...",
        "....kssssssk....",
        "..kkbbbbbbbbkk..",
        ".krrbbbbbbbbrrk.",
        ".krrbbwwwwbbrrk.",
        "..kkbbbbbbbbkk..",
        "....kbbbbbbk....",
        "...kbbk..kbbk...",
        "..kbbk....kbbk..",
        "..krrk....krrk..",
        "..kkkk....kkkk.."
    ]),

    makeAssetFromRows("px-coin", "Золотая монета", "sprite", {
        k: "#713f12", d: "#ca8a04", g: "#facc15", l: "#fef08a", w: "#ffffff"
    }, [
        ".....kkkkkk.....",
        "...kkggggggkk...",
        "..kggllllllggk..",
        ".kglggddddgglgk.",
        ".kglgdwwwwdglgk.",
        "kglggdwggwdgglgk",
        "kglggdwggwdgglgk",
        "kglggdwggwdgglgk",
        "kglggdwggwdgglgk",
        "kglggdwggwdgglgk",
        ".kglgdwwwwdglgk.",
        ".kglggddddgglgk.",
        "..kggddddddggk..",
        "...kkddddddkk...",
        ".....kkkkkk.....",
        "................"
    ]),

    makeAssetFromRows("px-trophy", "Трофей", "sprite", {
        k: "#422006", d: "#ca8a04", g: "#facc15", l: "#fef08a", b: "#38bdf8"
    }, [
        "................",
        "..kkkkkkkkkkkk..",
        ".kgllllllllllgk.",
        "kkggggggggggggkk",
        "kdkggggbbggggkdk",
        "kdkggggbbggggkdk",
        "kkggggggggggggkk",
        "..kggggggggddk..",
        "...kggggggddk...",
        "....kkggddkk....",
        "......kgdk......",
        "......kgdk......",
        "....kkggggkk....",
        "...kddddddddk...",
        "...kkkkkkkkkk...",
        "................"
    ]),

    makeAssetFromRows("px-starfighter", "Истребитель", "sprite", {
        k: "#090d16", w: "#e2e8f0", m: "#94a3b8", d: "#475569",
        c: "#38bdf8", b: "#0284c7", f: "#f97316", y: "#fde047"
    }, [
        ".......kk.......",
        "......kwwk......",
        "......kwwk......",
        ".....kwccwk.....",
        ".....kwccwk.....",
        "....kwwbbwwk....",
        "...kwwwmmwwwk...",
        "..kmmwwwwwwmmk..",
        ".kmddwwwwwwddmk.",
        "kmdddwwwwwwdddmk",
        "kmmddwwmmwwddmmk",
        "kk.kkwmmmmwkk.kk",
        ".....kddddk.....",
        ".....kfyfyk.....",
        "......kffk......",
        ".......yy......."
    ]),

    makeAssetFromRows("px-plasma-bolt", "Плазма-импульс", "sprite", {
        c: "#38bdf8", y: "#fde047", w: "#ffffff"
    }, [
        ".......cc.......",
        "......cyyc......",
        "......cyyc......",
        ".....cywwyc.....",
        ".....cywwyc.....",
        ".....cywwyc.....",
        ".....cywwyc.....",
        ".....cywwyc.....",
        "......cyyc......",
        "......cyyc......",
        "......cyyc......",
        ".......cc.......",
        ".......cc.......",
        "................",
        "................",
        "................"
    ]),

    makeAssetFromRows("px-alien-drone", "Дрон", "sprite", {
        k: "#1f0914", r: "#f43f5e", d: "#be123c", c: "#38bdf8", g: "#4ade80", l: "#fda4af"
    }, [
        "................",
        "...kk......kk...",
        "....kk....kk....",
        "...krrrrrrrrk...",
        "..krllllllllrk..",
        ".krrkkrrrrkkrrk.",
        ".krrkgrrrrkgrrk.",
        "krrrrrrrrrrrrrrk",
        "krrddddddddddrrk",
        "krkrrddddddrkrkk",
        ".k.krkrrrrkrk.k.",
        "...kk.kkkk.kk...",
        "....k......k....",
        "................",
        "................",
        "................"
    ]),

    makeAssetFromRows("px-fox-hero", "Кибер-Лис", "sprite", {
        k: "#181016", o: "#f97316", l: "#fb923c", w: "#f8fafc",
        c: "#38bdf8", d: "#c2410c", p: "#6366f1"
    }, [
        "..kk........kk..",
        ".kook......kook.",
        ".koolk....klook.",
        ".koolokkkkolook.",
        "..koollllllook..",
        "..kolllolllllk..",
        "..kllkkllkkllk..",
        "..kllkcllkcllk..",
        "..kwwwllllwwwk..",
        "...kwwwkkwwwk...",
        "....kwwwwwwk....",
        "...kkppppppkk...",
        "..kpppoooopppk..",
        "...kkpoooopkk...",
        "....kdd..ddk....",
        "....kkk..kkk...."
    ]),

    // --- ТАЙЛОВЫЕ ТЕКСТУРЫ ДЛЯ ПЛАТФОРМ И СТЕН (16×16) ---
    makeAssetFromRows("tx-cyber-brick", "Кибер-кирпич", "texture", {
        d: "#0f172a", m: "#1e293b", l: "#334155", c: "#38bdf8", g: "#0284c7"
    }, [
        "cccccccccccccccc",
        "gggggggggggggggg",
        "dmmmmmmddmmmmmmd",
        "dmllllmddmllllmd",
        "dmmmmmmddmmmmmmd",
        "dmmmmmmddmmmmmmd",
        "dddddddddddddddd",
        "mmmddmmmmmmddmmm",
        "llmddmllllmddmll",
        "mmmddmmmmmmddmmm",
        "mmmddmmmmmmddmmm",
        "dddddddddddddddd",
        "dmmmmmmddmmmmmmd",
        "dmllllmddmllllmd",
        "dmmmmmmddmmmmmmd",
        "dddddddddddddddd"
    ]),

    makeAssetFromRows("tx-neon-steel", "Неоновая сталь", "texture", {
        d: "#1e1b4b", m: "#312e81", l: "#4338ca", p: "#a855f7", c: "#c084fc"
    }, [
        "cccccccccccccccc",
        "pppppppppppppppp",
        "dmmmmmmmmmmmmmmd",
        "dmllmmmmmmmmllmd",
        "dmllmmmmmmmmllmd",
        "dmmmmmmmmmmmmmmd",
        "dmmmmmmmmmmmmmmd",
        "dmmmmmmmmmmmmmmd",
        "dddddddddddddddd",
        "dmmmmmmmmmmmmmmd",
        "dmmmmmmmmmmmmmmd",
        "dmllmmmmmmmmllmd",
        "dmllmmmmmmmmllmd",
        "dmmmmmmmmmmmmmmd",
        "dddddddddddddddd",
        "dddddddddddddddd"
    ]),

    makeAssetFromRows("tx-emerald-circuit", "Изумрудная плата", "texture", {
        d: "#052e16", m: "#064e3b", l: "#047857", e: "#34d399", b: "#a7f3d0"
    }, [
        "bbbbbbbbbbbbbbbb",
        "eeeeeeeeeeeeeeee",
        "dmmmmmmmmmmmmmmd",
        "dmmmeemmmmmeemmd",
        "dmmemmmmmmmmemmd",
        "dmmemmmllmmmemmd",
        "dmmemmmllmmmemmd",
        "dmmmeemmmmmeemmd",
        "dmmmmmmmmmmmmmmd",
        "dddddddddddddddd",
        "dmmmmmmmmmmmmmmd",
        "dmllmmmeemmmllmd",
        "dmllmmmmmmmmllmd",
        "dmmmmmmmmmmmmmmd",
        "dmmmmmmmmmmmmmmd",
        "dddddddddddddddd"
    ]),

    makeAssetFromRows("tx-dungeon-stone", "Камень подземелья", "texture", {
        k: "#18181b", d: "#27272a", m: "#3f3f46", l: "#52525b", h: "#71717a"
    }, [
        "kkkkkkkkkkkkkkkk",
        "khhhhhkhhhkkhhhk",
        "kmmmmmkmmmkkmmmk",
        "kmmmmmkmmmkkmmmk",
        "kdddddkdddkkdddk",
        "kkkkkkkkkkkkkkkk",
        "khhkkhhhhhhkhhhk",
        "kmmkkmmmmmmkmmmk",
        "kmmkkmmmmmmkmmmk",
        "kddkkddddddkdddk",
        "kkkkkkkkkkkkkkkk",
        "khhhhhkhhhhkhhhk",
        "kmmmmmkmmmmkmmmk",
        "kdddddkddddkdddk",
        "kkkkkkkkkkkkkkkk",
        "kdddddkddddkdddk"
    ]),

    makeAssetFromRows("tx-grass-earth", "Трава и земля", "texture", {
        l: "#4ade80", g: "#22c55e", d: "#15803d", b: "#92400e", m: "#78350f", k: "#451a03"
    }, [
        "llllllllllllllll",
        "gggggggggggggggg",
        "ggdgggdggggdggdg",
        "ddbdddbddddbddbd",
        "bbbbbbbbbbbbbbbb",
        "bbmbbbbbbbmbbbbb",
        "bbbbbbkbbbbbbmbb",
        "bmmbbbbbbbbbbbbb",
        "bbbbbbmbbbbkbbbb",
        "bbbbbbbbbbbbbmbb",
        "bbkbbbbbbmbbbbbb",
        "bbbbbbbbbbbbbbbb",
        "bbmbbbbbbbkbbbbb",
        "bbbbmbbbbbbbbmbb",
        "mmmmmmmmmmmmmmmm",
        "kkkkkkkkkkkkkkkk"
    ]),

    // --- ЗАДНИЕ ФОНЫ (48×30 ПИКСЕЛЬ-АРТ) ---
    buildProceduralBackground("bg-starfield-nebula", "Космическая туманность", 48, 30, (set, W, H) => {
        for (let y = 0; y < H; y++) {
            const col = y < 8 ? "#040712" : (y < 16 ? "#080f24" : (y < 24 ? "#0f1736" : "#171433"));
            for (let x = 0; x < W; x++) set(x, y, col);
        }
        // Туманность
        for (let y = 8; y < 22; y++) {
            for (let x = 6; x < 42; x++) {
                const d = Math.hypot((x - 24) * 0.7, y - 14);
                if (d < 8) set(x, y, "#312e81");
                if (d < 4.5) set(x, y, "#4338ca");
            }
        }
        // Планета
        for (let y = 4; y < 14; y++) {
            for (let x = 32; x < 42; x++) {
                const d = Math.hypot(x - 37, y - 9);
                if (d <= 4.3) set(x, y, d < 2.2 ? "#38bdf8" : "#0284c7");
            }
        }
        // Звёзды
        const stars = [[3,3],[11,5],[19,2],[27,6],[44,4],[6,12],[15,18],[29,21],[41,17],[9,25],[22,26],[35,24],[45,27],[14,9],[25,13]];
        stars.forEach(([sx, sy], i) => set(sx, sy, i % 3 === 0 ? "#e0f2fe" : (i % 2 === 0 ? "#7dd3fc" : "#c084fc")));
    }),

    buildProceduralBackground("bg-cyber-city", "Кибер-Город", 48, 30, (set, W, H) => {
        for (let y = 0; y < H; y++) {
            const col = y < 10 ? "#0f0720" : (y < 18 ? "#1e1038" : "#2b124c");
            for (let x = 0; x < W; x++) set(x, y, col);
        }
        // Горизонт и небоскрёбы
        const towers = [
            { x: 1, w: 6, h: 14, c: "#13172b" },
            { x: 8, w: 7, h: 19, c: "#0f172a" },
            { x: 16, w: 5, h: 12, c: "#1e1b4b" },
            { x: 22, w: 8, h: 21, c: "#0f172a" },
            { x: 31, w: 6, h: 15, c: "#13172b" },
            { x: 38, w: 9, h: 18, c: "#0f172a" }
        ];
        towers.forEach(t => {
            for (let y = H - t.h; y < H; y++) {
                for (let x = t.x; x < t.x + t.w && x < W; x++) {
                    set(x, y, t.c);
                    if (y > H - t.h + 1 && (y % 2 === 0) && ((x - t.x) % 2 === 1) && (x + y) % 3 !== 0) {
                        set(x, y, (x + y) % 5 === 0 ? "#f43f5e" : "#38bdf8");
                    }
                }
            }
        });
        for (let x = 0; x < W; x++) set(x, H - 1, "#38bdf8");
    }),

    buildProceduralBackground("bg-dungeon-wall", "Стена подземелья", 48, 30, (set, W, H) => {
        for (let y = 0; y < H; y++) {
            for (let x = 0; x < W; x++) {
                const row = Math.floor(y / 5);
                const offset = (row % 2) * 4;
                const isMortar = (y % 5 === 0) || ((x + offset) % 8 === 0);
                set(x, y, isMortar ? "#0d0c12" : ((x + y) % 7 === 0 ? "#1f1d29" : "#181621"));
            }
        }
        // Факелы на стене
        [12, 36].forEach(tx => {
            set(tx, 10, "#fef08a");
            set(tx, 9, "#f97316");
            set(tx - 1, 10, "#f97316");
            set(tx + 1, 10, "#f97316");
            set(tx, 11, "#78350f");
            set(tx, 12, "#78350f");
        });
    })
];

/* ============================================================================
 * 3. ПОИСК АССЕТОВ (ПРОЕКТ + ЛИЧНАЯ БИБЛИОТЕКА + ВСТРОЕННЫЕ)
 * ============================================================================ */

let assetResolverFn = () => BUILTIN_PIXEL_ASSETS;

export function registerPixelAssetResolver(fn) {
    if (typeof fn === "function") assetResolverFn = fn;
}

export function getAllAvailablePixelAssets() {
    const custom = assetResolverFn() || [];
    const byId = new Map();
    BUILTIN_PIXEL_ASSETS.forEach(a => byId.set(a.id, a));
    custom.forEach(a => {
        if (a && a.id) byId.set(a.id, a);
    });
    return Array.from(byId.values());
}

export function findPixelAsset(assetId, extraAssets = []) {
    if (!assetId) return null;
    if (Array.isArray(extraAssets)) {
        const localHit = extraAssets.find(a => a && (a.id === assetId || a.name === assetId));
        if (localHit) return localHit;
    }
    const all = getAllAvailablePixelAssets();
    return all.find(a => a.id === assetId || a.name === assetId) || null;
}

/* ============================================================================
 * 4. КУРИРУЕМЫЕ ПАЛИТРЫ И СОСТОЯНИЕ ПИКСЕЛЬНОГО РЕДАКТОРА
 * ============================================================================ */

export const PIXEL_PALETTES = {
    pico8: {
        name: "PICO-8 Классика",
        colors: [
            "#000000", "#1d2b53", "#7e2553", "#008751",
            "#ab5236", "#5f574f", "#c2c3c7", "#fff1e8",
            "#ff004d", "#ffa300", "#ffec27", "#00e436",
            "#29adff", "#83769c", "#ff77a8", "#ffccaa"
        ]
    },
    cyber: {
        name: "VisionOS Неон",
        colors: [
            "#07090f", "#0f172a", "#1e293b", "#475569",
            "#94a3b8", "#f8fafc", "#38bdf8", "#0284c7",
            "#6366f1", "#8b5cf6", "#ec4899", "#f43f5e",
            "#f59e0b", "#facc15", "#34d399", "#10b981"
        ]
    },
    dungeon: {
        name: "Подземелье и Земля",
        colors: [
            "#0d0c12", "#1f1d29", "#3f3f46", "#71717a",
            "#d4d4d8", "#451a03", "#78350f", "#92400e",
            "#d97706", "#fbbf24", "#14532d", "#15803d",
            "#22c55e", "#4ade80", "#991b1b", "#ef4444"
        ]
    }
};

const editorState = {
    assetId: null,
    name: "Новый спрайт",
    category: "sprite", // "sprite" | "texture" | "background"
    width: 16,
    height: 16,
    grid: new Array(16 * 16).fill(null),
    tool: "pencil", // pencil | eraser | bucket | eyedropper | line | rect | circle | shade
    shapeFilled: false,
    brushSize: 1,
    color: "#38bdf8",
    paletteKey: "cyber",
    recentColors: ["#38bdf8", "#8b5cf6", "#f43f5e", "#facc15", "#34d399", "#ffffff", "#0f172a"],
    mirrorX: false,
    mirrorY: false,
    showGrid: true,
    isDrawing: false,
    drawButton: 0,
    dragStart: null,
    dragCurrent: null,
    undoStack: [],
    redoStack: [],
    targetContext: null // { type: "sprite" | "background", spriteId?: string }
};

let editorHooks = {
    onSaveAsset: () => {},
    onApplyToSprite: () => {},
    onApplyToSceneBg: () => {},
    onToast: () => {}
};

export function registerPixelEditorHooks(hooks = {}) {
    editorHooks = { ...editorHooks, ...hooks };
}

/* ============================================================================
 * 5. ОПЕРАЦИИ С ПИКСЕЛЯМИ, ОТТЕНКАМИ, ЗАЛИВКОЙ И UNDO/REDO РЕДАКТОРА
 * ============================================================================ */

function pushPixelUndo() {
    editorState.undoStack.push({
        width: editorState.width,
        height: editorState.height,
        grid: [...editorState.grid]
    });
    if (editorState.undoStack.length > 35) editorState.undoStack.shift();
    editorState.redoStack = [];
    updatePixelUndoButtons();
}

export function pixelUndo() {
    if (!editorState.undoStack.length) return;
    editorState.redoStack.push({
        width: editorState.width,
        height: editorState.height,
        grid: [...editorState.grid]
    });
    const prev = editorState.undoStack.pop();
    editorState.width = prev.width;
    editorState.height = prev.height;
    editorState.grid = prev.grid;
    syncPixelEditorUI();
    renderPixelEditorCanvas();
}

export function pixelRedo() {
    if (!editorState.redoStack.length) return;
    editorState.undoStack.push({
        width: editorState.width,
        height: editorState.height,
        grid: [...editorState.grid]
    });
    const next = editorState.redoStack.pop();
    editorState.width = next.width;
    editorState.height = next.height;
    editorState.grid = next.grid;
    syncPixelEditorUI();
    renderPixelEditorCanvas();
}

function updatePixelUndoButtons() {
    const u = document.getElementById("px-btn-undo");
    const r = document.getElementById("px-btn-redo");
    if (u) u.disabled = editorState.undoStack.length === 0;
    if (r) r.disabled = editorState.redoStack.length === 0;
}

function adjustHexBrightness(hex, delta) {
    if (!hex || !hex.startsWith("#") || hex.length !== 7) return hex;
    const clamp = (v) => Math.max(0, Math.min(255, v));
    const r = clamp(parseInt(hex.slice(1, 3), 16) + delta);
    const g = clamp(parseInt(hex.slice(3, 5), 16) + delta);
    const b = clamp(parseInt(hex.slice(5, 7), 16) + delta);
    return "#" + [r, g, b].map(v => v.toString(16).padStart(2, "0")).join("");
}

function setSinglePixelRaw(grid, w, h, x, y, col) {
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    grid[y * w + x] = col;
}

function plotBrush(grid, w, h, cx, cy, col, size, mirrorX, mirrorY) {
    const half = Math.floor((size - 1) / 2);
    const points = [];
    for (let dy = 0; dy < size; dy++) {
        for (let dx = 0; dx < size; dx++) {
            const px = cx - half + dx;
            const py = cy - half + dy;
            points.push([px, py]);
            if (mirrorX) points.push([w - 1 - px, py]);
            if (mirrorY) points.push([px, h - 1 - py]);
            if (mirrorX && mirrorY) points.push([w - 1 - px, h - 1 - py]);
        }
    }
    points.forEach(([x, y]) => setSinglePixelRaw(grid, w, h, x, y, col));
}

function computeLinePixels(x0, y0, x1, y1) {
    const pts = [];
    let dx = Math.abs(x1 - x0);
    let dy = Math.abs(y1 - y0);
    let sx = x0 < x1 ? 1 : -1;
    let sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    let x = x0;
    let y = y0;
    while (true) {
        pts.push([x, y]);
        if (x === x1 && y === y1) break;
        const e2 = 2 * err;
        if (e2 > -dy) { err -= dy; x += sx; }
        if (e2 < dx) { err += dx; y += sy; }
    }
    return pts;
}

function computeRectPixels(x0, y0, x1, y1, filled) {
    const pts = [];
    const minX = Math.min(x0, x1), maxX = Math.max(x0, x1);
    const minY = Math.min(y0, y1), maxY = Math.max(y0, y1);
    for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
            if (filled || x === minX || x === maxX || y === minY || y === maxY) {
                pts.push([x, y]);
            }
        }
    }
    return pts;
}

function computeEllipsePixels(x0, y0, x1, y1, filled) {
    const pts = [];
    const minX = Math.min(x0, x1), maxX = Math.max(x0, x1);
    const minY = Math.min(y0, y1), maxY = Math.max(y0, y1);
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const rx = Math.max(0.5, (maxX - minX) / 2);
    const ry = Math.max(0.5, (maxY - minY) / 2);
    for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
            const nx = (x - cx) / rx;
            const ny = (y - cy) / ry;
            const d = nx * nx + ny * ny;
            if (filled) {
                if (d <= 1.05) pts.push([x, y]);
            } else if (d <= 1.15 && d >= 0.55) {
                pts.push([x, y]);
            }
        }
    }
    return pts;
}

function floodFill(x, y, fillColor) {
    const { width: w, height: h, grid } = editorState;
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    const targetColor = grid[y * w + x];
    if (targetColor === fillColor) return;
    const stack = [[x, y]];
    const visited = new Uint8Array(w * h);
    while (stack.length) {
        const [cx, cy] = stack.pop();
        if (cx < 0 || cx >= w || cy < 0 || cy >= h) continue;
        const idx = cy * w + cx;
        if (visited[idx] || grid[idx] !== targetColor) continue;
        visited[idx] = 1;
        grid[idx] = fillColor;
        stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
    }
}

function addRecentColor(hex) {
    if (!hex) return;
    const norm = hex.toLowerCase();
    editorState.recentColors = [norm, ...editorState.recentColors.filter(c => c !== norm)].slice(0, 12);
    renderPixelPaletteUI();
}

/* ============================================================================
 * 6. ПУБЛИЧНЫЕ КОМАНДЫ ПИКСЕЛЬНОГО РЕДАКТОРА
 * ============================================================================ */

export function setPixelTool(tool) {
    editorState.tool = tool;
    syncPixelEditorUI();
}

export function setPixelBrushSize(size) {
    editorState.brushSize = Math.max(1, Math.min(4, Number(size) || 1));
    syncPixelEditorUI();
}

export function setPixelColor(hex) {
    editorState.color = hex;
    addRecentColor(hex);
    const picker = document.getElementById("px-color-picker");
    if (picker) picker.value = hex;
    const hexLbl = document.getElementById("px-color-hex");
    if (hexLbl) hexLbl.textContent = hex.toUpperCase();
    renderPixelPaletteUI();
}

export function setPixelPalettePreset(key) {
    if (PIXEL_PALETTES[key]) {
        editorState.paletteKey = key;
        renderPixelPaletteUI();
    }
}

export function togglePixelOption(opt) {
    if (opt === "mirrorX") editorState.mirrorX = !editorState.mirrorX;
    if (opt === "mirrorY") editorState.mirrorY = !editorState.mirrorY;
    if (opt === "grid") editorState.showGrid = !editorState.showGrid;
    if (opt === "filled") editorState.shapeFilled = !editorState.shapeFilled;
    syncPixelEditorUI();
    renderPixelEditorCanvas();
}

export function resizePixelCanvas(newW, newH) {
    const w = Math.max(4, Math.min(96, Math.round(Number(newW) || editorState.width)));
    const h = Math.max(4, Math.min(96, Math.round(Number(newH) || editorState.height)));
    if (w === editorState.width && h === editorState.height) return;
    pushPixelUndo();
    const nextGrid = new Array(w * h).fill(null);
    const copyW = Math.min(w, editorState.width);
    const copyH = Math.min(h, editorState.height);
    for (let y = 0; y < copyH; y++) {
        for (let x = 0; x < copyW; x++) {
            nextGrid[y * w + x] = editorState.grid[y * editorState.width + x];
        }
    }
    editorState.width = w;
    editorState.height = h;
    editorState.grid = nextGrid;
    syncPixelEditorUI();
    renderPixelEditorCanvas();
}

export function applyPixelSizePreset(val) {
    if (!val || val === "custom") return;
    const [w, h] = val.split("x").map(Number);
    if (w && h) resizePixelCanvas(w, h);
}

export function transformPixelCanvas(op) {
    const { width: w, height: h, grid } = editorState;
    pushPixelUndo();
    if (op === "clear") {
        editorState.grid = new Array(w * h).fill(null);
    } else if (op === "flipH") {
        const next = new Array(w * h).fill(null);
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) next[y * w + (w - 1 - x)] = grid[y * w + x];
        }
        editorState.grid = next;
    } else if (op === "flipV") {
        const next = new Array(w * h).fill(null);
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) next[(h - 1 - y) * w + x] = grid[y * w + x];
        }
        editorState.grid = next;
    } else if (op === "rotate90") {
        const nextW = h;
        const nextH = w;
        const next = new Array(nextW * nextH).fill(null);
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const nx = h - 1 - y;
                const ny = x;
                next[ny * nextW + nx] = grid[y * w + x];
            }
        }
        editorState.width = nextW;
        editorState.height = nextH;
        editorState.grid = next;
    } else if (op.startsWith("nudge:")) {
        const dir = op.split(":")[1];
        const dx = dir === "right" ? 1 : (dir === "left" ? -1 : 0);
        const dy = dir === "down" ? 1 : (dir === "up" ? -1 : 0);
        const next = new Array(w * h).fill(null);
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const nx = (x + dx + w) % w;
                const ny = (y + dy + h) % h;
                next[ny * w + nx] = grid[y * w + x];
            }
        }
        editorState.grid = next;
    }
    syncPixelEditorUI();
    renderPixelEditorCanvas();
}

export function createNewPixelAssetDraft(category = "sprite") {
    const isBg = category === "background";
    const w = isBg ? 48 : 16;
    const h = isBg ? 30 : 16;
    editorState.assetId = "px-" + Math.random().toString(36).slice(2, 9);
    editorState.category = category;
    editorState.name = category === "texture" ? "Новая текстура" : (isBg ? "Новый фон" : "Новый спрайт");
    editorState.width = w;
    editorState.height = h;
    editorState.grid = new Array(w * h).fill(null);
    editorState.undoStack = [];
    editorState.redoStack = [];
    syncPixelEditorUI();
    renderPixelEditorCanvas();
}

export function loadAssetIntoPixelEditor(assetId, targetContext = null) {
    const asset = findPixelAsset(assetId);
    editorState.targetContext = targetContext;
    if (!asset) {
        createNewPixelAssetDraft(targetContext?.type === "background" ? "background" : "sprite");
        return;
    }
    const { width, height, grid } = decodePixelGrid(asset);
    editorState.assetId = asset.id;
    editorState.name = asset.name;
    editorState.category = asset.category || "sprite";
    editorState.width = width;
    editorState.height = height;
    editorState.grid = grid;
    editorState.undoStack = [];
    editorState.redoStack = [];
    syncPixelEditorUI();
    renderPixelEditorCanvas();
}

export function buildCurrentPixelAssetObject() {
    const nameInput = document.getElementById("px-asset-name");
    const catSelect = document.getElementById("px-asset-category");
    const name = (nameInput?.value || editorState.name || "Спрайт").trim().slice(0, 64) || "Спрайт";
    const category = catSelect?.value || editorState.category || "sprite";
    editorState.name = name;
    editorState.category = category;

    // Если редактировали встроенный шаблон, сохраняем как пользовательскую копию с новым ID при необходимости,
    // но если это уже пользовательский ID — обновляем его in-place.
    const isBuiltin = BUILTIN_PIXEL_ASSETS.some(b => b.id === editorState.assetId);
    const id = (!editorState.assetId || isBuiltin)
        ? `px-custom-${Math.random().toString(36).slice(2, 9)}`
        : editorState.assetId;
    editorState.assetId = id;

    const { palette, pixels } = encodePixelGrid(editorState.grid, editorState.width, editorState.height);
    const asset = {
        id,
        name,
        category,
        width: editorState.width,
        height: editorState.height,
        palette,
        pixels
    };
    invalidatePixelAssetCache(id);
    return asset;
}

export function savePixelEditorAsset() {
    const asset = buildCurrentPixelAssetObject();
    editorHooks.onSaveAsset(asset);
    renderPixelAssetBrowser();
    editorHooks.onToast(`Ассет «${asset.name}» сохранён в библиотеку`, "🎨");
    return asset;
}

export function applyPixelAssetToSelectedSprite() {
    const asset = savePixelEditorAsset();
    editorHooks.onApplyToSprite(asset);
}

export function applyPixelAssetToActiveSceneBg() {
    const asset = buildCurrentPixelAssetObject();
    asset.category = "background";
    editorState.category = "background";
    editorHooks.onSaveAsset(asset);
    editorHooks.onApplyToSceneBg(asset);
    renderPixelAssetBrowser();
}

export function exportPixelAssetPng() {
    const asset = buildCurrentPixelAssetObject();
    const src = getPixelAssetCanvas(asset);
    if (!src) return;
    const scale = Math.max(4, Math.floor(256 / Math.max(asset.width, asset.height)));
    const out = document.createElement("canvas");
    out.width = asset.width * scale;
    out.height = asset.height * scale;
    const ctx = out.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(src, 0, 0, out.width, out.height);

    const a = document.createElement("a");
    a.href = out.toDataURL("image/png");
    a.download = `${asset.name.replace(/\s+/g, "_").toLowerCase()}.png`;
    a.click();
    editorHooks.onToast("PNG экспортирован", "⬇️");
}

/* ============================================================================
 * 7. РЕНДЕР ХОЛСТА РЕДАКТОРА, 3×3 ТАЙЛИНГ-ПРЕВЬЮ И БРАУЗЕР АССЕТОВ
 * ============================================================================ */

export function renderPixelEditorCanvas() {
    const canvas = document.getElementById("pixel-editor-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const { width: w, height: h, grid } = editorState;

    const maxPx = 448;
    const cell = Math.max(4, Math.floor(Math.min(maxPx / w, maxPx / h)));
    canvas.width = w * cell;
    canvas.height = h * cell;

    // Шахматный фон прозрачности
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            ctx.fillStyle = (x + y) % 2 === 0 ? "#181d2c" : "#111522";
            ctx.fillRect(x * cell, y * cell, cell, cell);
            const col = grid[y * w + x];
            if (col) {
                ctx.fillStyle = col;
                ctx.fillRect(x * cell, y * cell, cell, cell);
            }
        }
    }

    // Live preview для фигур (line / rect / circle)
    if (editorState.isDrawing && editorState.dragStart && editorState.dragCurrent && ["line", "rect", "circle"].includes(editorState.tool)) {
        const { x: x0, y: y0 } = editorState.dragStart;
        const { x: x1, y: y1 } = editorState.dragCurrent;
        let pts = [];
        if (editorState.tool === "line") pts = computeLinePixels(x0, y0, x1, y1);
        else if (editorState.tool === "rect") pts = computeRectPixels(x0, y0, x1, y1, editorState.shapeFilled);
        else if (editorState.tool === "circle") pts = computeEllipsePixels(x0, y0, x1, y1, editorState.shapeFilled);

        ctx.fillStyle = editorState.drawButton === 2 ? "rgba(244,63,94,0.45)" : editorState.color;
        ctx.globalAlpha = 0.78;
        pts.forEach(([px, py]) => {
            if (px >= 0 && px < w && py >= 0 && py < h) {
                ctx.fillRect(px * cell, py * cell, cell, cell);
            }
        });
        ctx.globalAlpha = 1;
    }

    // Пиксельная сетка и оси симметрии
    if (editorState.showGrid && cell >= 6) {
        ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = 0; x <= w; x++) {
            ctx.moveTo(x * cell + 0.5, 0);
            ctx.lineTo(x * cell + 0.5, h * cell);
        }
        for (let y = 0; y <= h; y++) {
            ctx.moveTo(0, y * cell + 0.5);
            ctx.lineTo(w * cell, y * cell + 0.5);
        }
        ctx.stroke();
    }

    if (editorState.mirrorX) {
        ctx.strokeStyle = "rgba(56, 189, 248, 0.75)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo((w * cell) / 2, 0);
        ctx.lineTo((w * cell) / 2, h * cell);
        ctx.stroke();
        ctx.setLineDash([]);
    }
    if (editorState.mirrorY) {
        ctx.strokeStyle = "rgba(168, 85, 247, 0.75)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(0, (h * cell) / 2);
        ctx.lineTo(w * cell, (h * cell) / 2);
        ctx.stroke();
        ctx.setLineDash([]);
    }

    renderPixelPreviews();
}

function renderPixelPreviews() {
    const catSel = document.getElementById("px-asset-category");
    if (catSel && catSel.value) editorState.category = catSel.value;
    const { width: w, height: h, grid, category } = editorState;
    const singleCanvas = document.getElementById("px-preview-single");
    const tileCanvas = document.getElementById("px-preview-tile");
    const tileWrap = document.getElementById("px-preview-tile-wrap");

    const tmp = document.createElement("canvas");
    tmp.width = w;
    tmp.height = h;
    const tctx = tmp.getContext("2d");
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const col = grid[y * w + x];
            if (col) {
                tctx.fillStyle = col;
                tctx.fillRect(x, y, 1, 1);
            }
        }
    }

    if (singleCanvas) {
        const sctx = singleCanvas.getContext("2d");
        sctx.clearRect(0, 0, singleCanvas.width, singleCanvas.height);
        sctx.imageSmoothingEnabled = false;
        const scale = Math.min((singleCanvas.width - 12) / w, (singleCanvas.height - 12) / h);
        const dw = Math.round(w * scale);
        const dh = Math.round(h * scale);
        sctx.drawImage(tmp, Math.round((singleCanvas.width - dw) / 2), Math.round((singleCanvas.height - dh) / 2), dw, dh);
    }

    if (tileCanvas && tileWrap) {
        tileWrap.classList.toggle("hidden", category !== "texture");
        if (category === "texture") {
            const pctx = tileCanvas.getContext("2d");
            pctx.clearRect(0, 0, tileCanvas.width, tileCanvas.height);
            pctx.imageSmoothingEnabled = false;
            const tw = Math.floor(tileCanvas.width / 3);
            const th = Math.floor(tileCanvas.height / 3);
            for (let ty = 0; ty < 3; ty++) {
                for (let tx = 0; tx < 3; tx++) {
                    pctx.drawImage(tmp, tx * tw, ty * th, tw, th);
                }
            }
        }
    }
}

export function renderPixelPaletteUI() {
    const sw = document.getElementById("px-palette-swatches");
    const recent = document.getElementById("px-recent-swatches");
    const preset = PIXEL_PALETTES[editorState.paletteKey] || PIXEL_PALETTES.cyber;

    if (sw) {
        sw.innerHTML = preset.colors.map(hex => `
            <button type="button" onclick="setPixelColor('${hex}')" title="${hex}"
                    style="background:${hex}"
                    class="w-7 h-7 rounded-lg border transition-transform hover:scale-110 ${editorState.color.toLowerCase() === hex.toLowerCase() ? 'border-white ring-2 ring-sky-400 scale-110' : 'border-white/20'}">
            </button>
        `).join("");
    }
    if (recent) {
        recent.innerHTML = editorState.recentColors.map(hex => `
            <button type="button" onclick="setPixelColor('${hex}')" title="${hex}"
                    style="background:${hex}"
                    class="w-5 h-5 rounded-md border ${editorState.color.toLowerCase() === hex.toLowerCase() ? 'border-white ring-1 ring-sky-400' : 'border-white/20'}">
            </button>
        `).join("");
    }
}

export function renderPixelAssetBrowser(filterCat = null) {
    const listEl = document.getElementById("px-assets-library");
    if (!listEl) return;
    const activeFilter = filterCat || document.getElementById("px-lib-filter")?.value || "all";
    const assets = getAllAvailablePixelAssets().filter(a => activeFilter === "all" || a.category === activeFilter);

    const catLabels = { sprite: "Спрайт", texture: "Текстура", background: "Фон" };
    listEl.innerHTML = assets.map(a => {
        const url = getPixelAssetDataUrl(a);
        const isSelected = a.id === editorState.assetId;
        return `
        <button type="button" onclick="loadAssetIntoPixelEditor('${a.id}')"
                class="p-2 rounded-xl border text-left flex flex-col items-center gap-1.5 transition-all ${isSelected ? 'bg-sky-500/20 border-sky-400' : 'bg-white/5 border-white/10 hover:bg-white/10'}">
            <div class="w-12 h-12 rounded-lg bg-black/45 border border-white/10 flex items-center justify-center overflow-hidden p-1">
                <img src="${url}" alt="${a.name}" class="w-full h-full object-contain" style="image-rendering: pixelated;">
            </div>
            <div class="w-full text-center">
                <div class="text-[11px] font-semibold text-white truncate">${a.name}</div>
                <div class="text-[9.5px] font-mono text-zinc-400">${catLabels[a.category] || a.category} · ${a.width}×${a.height}</div>
            </div>
        </button>`;
    }).join("");
}

export function syncPixelEditorUI() {
    const nameEl = document.getElementById("px-asset-name");
    const catEl = document.getElementById("px-asset-category");
    const wEl = document.getElementById("px-canvas-w");
    const hEl = document.getElementById("px-canvas-h");
    const presetEl = document.getElementById("px-size-preset");
    const picker = document.getElementById("px-color-picker");
    const hexLbl = document.getElementById("px-color-hex");

    if (nameEl) nameEl.value = editorState.name;
    if (catEl) catEl.value = editorState.category;
    if (wEl) wEl.value = editorState.width;
    if (hEl) hEl.value = editorState.height;
    if (presetEl) {
        const key = `${editorState.width}x${editorState.height}`;
        const has = Array.from(presetEl.options).some(o => o.value === key);
        presetEl.value = has ? key : "custom";
    }
    if (picker) picker.value = editorState.color;
    if (hexLbl) hexLbl.textContent = editorState.color.toUpperCase();

    document.querySelectorAll("[data-px-tool]").forEach(btn => {
        const active = btn.getAttribute("data-px-tool") === editorState.tool;
        btn.classList.toggle("bg-sky-500", active);
        btn.classList.toggle("text-slate-950", active);
        btn.classList.toggle("bg-white/5", !active);
        btn.classList.toggle("text-zinc-200", !active);
    });

    document.querySelectorAll("[data-px-brush]").forEach(btn => {
        const active = Number(btn.getAttribute("data-px-brush")) === editorState.brushSize;
        btn.classList.toggle("bg-white", active);
        btn.classList.toggle("text-black", active);
        btn.classList.toggle("bg-white/5", !active);
        btn.classList.toggle("text-zinc-300", !active);
    });

    const toggleMap = [
        ["px-opt-mirror-x", editorState.mirrorX],
        ["px-opt-mirror-y", editorState.mirrorY],
        ["px-opt-grid", editorState.showGrid],
        ["px-opt-filled", editorState.shapeFilled]
    ];
    toggleMap.forEach(([id, active]) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.classList.toggle("bg-sky-500/30", active);
        el.classList.toggle("border-sky-400", active);
        el.classList.toggle("text-sky-200", active);
    });

    updatePixelUndoButtons();
    renderPixelPaletteUI();
    renderPixelAssetBrowser();
}

export function initPixelEditorControls() {
    const canvas = document.getElementById("pixel-editor-canvas");
    if (!canvas) return;

    const getCellCoords = (e) => {
        const r = canvas.getBoundingClientRect();
        const x = Math.floor(((e.clientX - r.left) / r.width) * editorState.width);
        const y = Math.floor(((e.clientY - r.top) / r.height) * editorState.height);
        return {
            x: Math.max(0, Math.min(editorState.width - 1, x)),
            y: Math.max(0, Math.min(editorState.height - 1, y))
        };
    };

    const applyStrokeAt = (x, y, button) => {
        const tool = button === 2 ? "eraser" : editorState.tool;
        if (tool === "pencil") {
            plotBrush(editorState.grid, editorState.width, editorState.height, x, y, editorState.color, editorState.brushSize, editorState.mirrorX, editorState.mirrorY);
        } else if (tool === "eraser") {
            plotBrush(editorState.grid, editorState.width, editorState.height, x, y, null, editorState.brushSize, editorState.mirrorX, editorState.mirrorY);
        } else if (tool === "shade") {
            const idx = y * editorState.width + x;
            const cur = editorState.grid[idx];
            if (cur) {
                editorState.grid[idx] = adjustHexBrightness(cur, button === 2 ? -24 : 24);
            }
        }
    };

    canvas.addEventListener("contextmenu", e => e.preventDefault());

    canvas.addEventListener("pointerdown", (e) => {
        const pt = getCellCoords(e);
        if (e.altKey || editorState.tool === "eyedropper") {
            const picked = editorState.grid[pt.y * editorState.width + pt.x];
            if (picked) {
                setPixelColor(picked);
                if (editorState.tool === "eyedropper") setPixelTool("pencil");
            }
            return;
        }
        if (editorState.tool === "bucket") {
            pushPixelUndo();
            floodFill(pt.x, pt.y, e.button === 2 ? null : editorState.color);
            renderPixelEditorCanvas();
            return;
        }

        pushPixelUndo();
        editorState.isDrawing = true;
        editorState.drawButton = e.button;
        editorState.dragStart = pt;
        editorState.dragCurrent = pt;

        if (["pencil", "eraser", "shade"].includes(editorState.tool) || e.button === 2) {
            applyStrokeAt(pt.x, pt.y, e.button);
        }
        renderPixelEditorCanvas();
    });

    canvas.addEventListener("pointermove", (e) => {
        const pt = getCellCoords(e);
        const coordsEl = document.getElementById("px-cursor-pos");
        if (coordsEl) coordsEl.textContent = `${pt.x}, ${pt.y}`;
        if (!editorState.isDrawing) return;

        if (["pencil", "eraser"].includes(editorState.tool) || editorState.drawButton === 2) {
            const prev = editorState.dragCurrent || pt;
            const line = computeLinePixels(prev.x, prev.y, pt.x, pt.y);
            line.forEach(([lx, ly]) => applyStrokeAt(lx, ly, editorState.drawButton));
        } else if (editorState.tool === "shade") {
            if (!editorState.dragCurrent || editorState.dragCurrent.x !== pt.x || editorState.dragCurrent.y !== pt.y) {
                applyStrokeAt(pt.x, pt.y, editorState.drawButton);
            }
        }
        editorState.dragCurrent = pt;
        renderPixelEditorCanvas();
    });

    window.addEventListener("pointerup", () => {
        if (!editorState.isDrawing) return;
        if (editorState.dragStart && editorState.dragCurrent && ["line", "rect", "circle"].includes(editorState.tool)) {
            const { x: x0, y: y0 } = editorState.dragStart;
            const { x: x1, y: y1 } = editorState.dragCurrent;
            const col = editorState.drawButton === 2 ? null : editorState.color;
            let pts = [];
            if (editorState.tool === "line") pts = computeLinePixels(x0, y0, x1, y1);
            else if (editorState.tool === "rect") pts = computeRectPixels(x0, y0, x1, y1, editorState.shapeFilled);
            else if (editorState.tool === "circle") pts = computeEllipsePixels(x0, y0, x1, y1, editorState.shapeFilled);

            pts.forEach(([px, py]) => {
                plotBrush(editorState.grid, editorState.width, editorState.height, px, py, col, 1, editorState.mirrorX, editorState.mirrorY);
            });
        }
        editorState.isDrawing = false;
        editorState.dragStart = null;
        editorState.dragCurrent = null;
        renderPixelEditorCanvas();
    });

    // Загружаем первый спрайт при инициализации
    loadAssetIntoPixelEditor("px-fox-hero");
}
