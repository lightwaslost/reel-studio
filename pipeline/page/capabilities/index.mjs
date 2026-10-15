// The capability registry.
// Static imports, not a directory scan: the registry must be inspectable without touching the filesystem,
// and a missing module should be an import error at load time rather than a silent gap at validation time.
import * as researchTwitter from "./research/twitter.mjs";
import * as researchRss from "./research/rss.mjs";
import * as researchNone from "./research/none.mjs";
import * as voiceTts from "./voice/tts.mjs";
import * as voiceElevenlabs from "./voice/elevenlabs.mjs";
import * as presenterNone from "./presenter/none.mjs";
import * as presenterHeygen from "./presenter/heygen.mjs";
import * as stylePacks from "./style/packs.mjs";
import * as publisherFolder from "./publisher/folder.mjs";
import * as policyDraftQueue from "./policy/draft-queue.mjs";
import * as memoryStandard from "./memory/standard.mjs";

export const SLOTS = ["research", "voice", "presenter", "style", "publisher", "policy", "memory"];

const MODULES = [
  researchTwitter, researchRss, researchNone,
  voiceTts, voiceElevenlabs,
  presenterNone, presenterHeygen,
  stylePacks, publisherFolder, policyDraftQueue, memoryStandard
];

const REGISTRY = new Map(MODULES.map((m) => [`${m.descriptor.slot}/${m.descriptor.id}`, m]));

export const allDescriptors = () => MODULES.map((m) => m.descriptor);
export const descriptorFor = (slot, kind) => REGISTRY.get(`${slot}/${kind}`)?.descriptor;
export const moduleFor = (slot, kind) => REGISTRY.get(`${slot}/${kind}`);
export const kindsFor = (slot) => allDescriptors().filter((d) => d.slot === slot).map((d) => d.id);
