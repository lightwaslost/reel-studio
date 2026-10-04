// Per-user folders under DATA_DIR. The only place user ids become paths.
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "../../pipeline/lib/util.mjs";

export const ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
export const checkId = (id) => {
  if (!ID.test(String(id))) throw new Error(`bad id "${id}"`);
  return id;
};
export const dataDir = () => process.env.DATA_DIR || path.join(ROOT, "data");
export const userDir = (userId) => path.join(dataDir(), "users", checkId(userId));
export const projectsDir = (userId) => path.join(userDir(userId), "projects");
export const creatorsDir = (userId) => path.join(userDir(userId), "creators");

export function ensureUser(userId) {
  const dir = userDir(userId);
  fs.mkdirSync(path.join(dir, "projects"), { recursive: true });
  const me = path.join(dir, "creators", "me");
  if (!fs.existsSync(me)) fs.cpSync(path.join(ROOT, "creators", "default"), me, { recursive: true });
  const seed = (f, text) => fs.existsSync(path.join(dir, f)) || fs.writeFileSync(path.join(dir, f), text);
  seed("profile.md", "# style\n\n# always\n\n# never\n");
  seed("reels.md", "");
  return dir;
}
