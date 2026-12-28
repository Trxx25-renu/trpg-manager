import { CHARACTER_SOURCES } from "../../data/characters/index.js";
import { parseImportPayload } from "./parser.js";

export async function loadSampleCharacter(id) {
  const src = CHARACTER_SOURCES.find((s) => s.id === id) || CHARACTER_SOURCES[0];
  if (!src) throw new Error("サンプルデータが見つかりません。");
  const res = await fetch(src.path);
  if (!res.ok) throw new Error("JSONの読み込みに失敗しました。");
  const text = await res.text();
  const payload = parseImportPayload(text);
  return payload.characters[0];
}
