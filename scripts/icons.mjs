// Copies only the icons we use out of Phosphor (MIT), so the app stays small.
import { readFileSync, writeFileSync } from 'node:fs';
const names = 'house users stack wallet magnifying-glass plus paper-plane-tilt check x caret-right caret-left caret-down clock play stop link-simple copy envelope-simple whatsapp-logo gear-six file-text receipt shield-check trash pencil-simple arrow-up bell eye sun moon coins chat-text timer user-plus export image calendar-blank hand-coins check-circle circle note-pencil paperclip arrow-counter-clockwise lock-simple lock-simple-open microphone camera calculator star briefcase list-checks share-network sign-out cloud-check cloud-slash'.split(' ');
const out = {};
for (const n of names) for (const w of ['regular', 'fill']) {
  const svg = readFileSync(`node_modules/@phosphor-icons/core/assets/${w}/${n}${w === 'fill' ? '-fill' : ''}.svg`, 'utf8');
  (out[n] ??= []).push([...svg.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]).join(' '));
}
writeFileSync('src/ui/icon-paths.ts', `// Made by scripts/icons.mjs from Phosphor Icons (MIT licence).\nexport const paths = ${JSON.stringify(out, null, 1)} as const;\nexport type IconName = keyof typeof paths;\n`);
