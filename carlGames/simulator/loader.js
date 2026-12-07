// loader.js — Simulator App translation from engine-format data.
//
// This is APP code (carlGames/simulator), not an engine module. Engine JSON stores
// definitions as a map of key -> definition (characters.json, builder/templates/*.json).
// The Simulator loads one definition at a time, with its key as `id`. Engine registries
// and imported files both go through fromEngineEntry, so engine data loads as-is.

import { PLAYER_TYPE } from "./playerMode.js";

// Entity template image paths are relative to builder/templates/, but the Simulator sends them as a
// game payload, which resolves paths against this page. Rewrite them to absolute URLs on a copy.
const TEMPLATE_ASSET_BASE = new URL("../../engine/v1/builder/templates/", import.meta.url);
function resolveTemplateImages(def) {
    const copy = structuredClone(def);
    const rewrite = (decal) => {
        if (decal.decalType === "image") decal.imagePath = new URL(decal.imagePath, TEMPLATE_ASSET_BASE).href;
        if (decal.sources !== null) Object.values(decal.sources).forEach(rewrite);
    };
    copy.model.parts.forEach((part) => part.texture.custom.forEach(rewrite));
    return copy;
}

// Object templates nest root fields under `shared`; the Simulator loads them as a flat level-object payload.
// Root shape is required but unused once parts exist; null part textures take the shared one.
const toObjectPayload = (key, template, objectType) => ({
    id: key, type: objectType, shape: "cube", position: { x: 0, y: 0, z: 0 }, ...template.shared,
    parts: template.parts.map((part) => part.texture === null ? { ...part, texture: structuredClone(template.shared.texture) } : part),
});

// Translate one engine-format entry into the definition the Simulator loads in this mode.
export function fromEngineEntry(key, def, mode) {
    if (mode === "player") return { id: key, type: PLAYER_TYPE, ...def };
    if (mode === "entity") return { id: key, ...resolveTemplateImages(def) };
    return toObjectPayload(key, def, mode);
}
