#!/bin/zsh
# Sanity checks for the ResumeFlow app. Usage: zsh check.sh
export PATH=/opt/homebrew/opt/node@26/bin:$PATH
cd "$(dirname "$0")" || exit 1

node --check app.js && node --check seed.js && echo "syntax OK" || exit 1

node -e '
global.window = {}; require("./seed.js"); const s = window.SEED;
const total = Object.values(s.master.sections).reduce((a, b) => a + b.length, 0);
console.log("master items:", total, "| versions:", s.versions.map(v => v.id + " (hidden items: " + Object.keys(v.hidden).length + ")").join(", "));
const ids = new Set(); let dup = 0;
for (const k in s.master.sections) for (const i of s.master.sections[k]) {
  if (ids.has(i.id)) dup++; ids.add(i.id);
  for (const b of i.bullets || []) { if (ids.has(b.id)) dup++; ids.add(b.id); }
}
console.log("duplicate ids:", dup);
for (const v of s.versions) {
  const refs = [...Object.keys(v.hidden), ...Object.keys(v.ov).map(x => x.split("|")[0])];
  console.log(v.id, "dangling refs:", refs.filter(x => !ids.has(x)));
}
'

curl -s -o /dev/null -w "server on :5173 -> HTTP %{http_code}\n" http://127.0.0.1:5173/seed.js \
  || echo "server not running; start it with: python3 -m http.server 5173 --bind 127.0.0.1"
