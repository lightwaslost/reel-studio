// Runs automatically from pipeline/build.mjs: person matte for the behind-head title windows (cached).
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
execFileSync("node", [path.join(here, "matte.mjs"), process.argv[2]], { stdio: "inherit" });
