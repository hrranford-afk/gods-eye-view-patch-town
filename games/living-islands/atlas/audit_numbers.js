// Prints the code values cited in ATLAS_AUDIT.md: file:line and the matching line. Read-only. Run: node audit_numbers.js
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const SPECS = [
  ['robot size (collector, m)', 'COLLECTOR_MODEL.md', /dog-sized tracked machine/],
  ['robot draw scale', 'robots.js', /const E_ROBOT/],
  ['robot polish scale', 'polish_robots.js', /const K = \{ scale/],
  ['arm joint limits (low pose)', 'custody_arm.js', /LIM: \[\[/],
  ['arm reach cap ahead', 'custody_arm.js', /AHEAD_MAX/],
  ['robot speeds by kind', 'camp_start.js', /const KIND_V/],
  ['speed multiplier', 'camp_start.js', /const SPEED_K/],
  ['robotMax speed', 'physical.js', /const SPEED = /],
  ['pontoon excluded from camp', 'camp_start.js', /r\.plan === 'pontoon'/],
  ['pontoon kind in robots.js', 'robots.js', /pontoon: \{ v/],
  ['frame S (game tokens)', 'workshop/mounts.js', /S: \{ name: 'Little relic'/],
  ['frame M (game tokens)', 'workshop/mounts.js', /M: \{ name: 'Workshop mule'/],
  ['light tool table', 'workshop/mounts.js', /\['jaw', 'W1', 1\]/],
  ['heavy tool table', 'workshop/mounts.js', /\['heavy_blade'/],
  ['fork/gantry/winch', 'workshop/mounts.js', /\['fork', 'D2'/],
  ['basket/tank/cradle/saddle', 'workshop/mounts.js', /\['basket', 'D1'/],
  ['trailer hitch', 'workshop/mounts.js', /\['trailer', 'H1'/],
  ['workshop loaded by page? (NOT FOUND means NO)', 'islands_look.html', /workshop\//],
  ['team tools per load', 'team/team.js', /const TOOLS_FOR/],
  ['team tool ids', 'team/team.js', /const TOOL_IDS/],
  ['team solo length', 'team/team.js', /const SOLO_LENGTH/],
  ['team faults', 'team/team.js', /const FAULTS/],
  ['crew carrier capacity', 'crew/crew_model.js', /registerCarrier/],
  ['crew beam load mass/shares', 'crew/crew_model.js', /addLoad\(\{ loadId: p\.id, kind: 'beam'/],
  ['crew tuning (beam 3 m, team speed .9)', 'crew/crew_model.js', /LONG: 3\.0/],
  ['physical beam lengths', 'physical.js', /const BEAM_LEN/],
  ['hoist jib (tender derrick)', 'custody_arm.js', /JIB: 1\.9/],
  ['hoist mast', 'custody_arm.js', /MAST: 1\.35/],
  ['paths slope max', 'paths/terrain.js', /const SLOPE_MAX/],
  ['paths wet min', 'paths/terrain.js', /const WET_MIN/],
  ['paths surface costs', 'paths/terrain.js', /const SURFACE_COST/],
  ['paths finished cost', 'paths/terrain.js', /const FINISHED_COST/],
  ['paths base cost', 'paths/terrain.js', /SURFACE_COST\[c\.surface\] \+ Math\.floor/],
  ['paths rubble per cell kg', 'paths/paths.js', /const RUBBLE_PER_CELL/],
  ['paths passes', 'paths/paths.js', /const PASSES_REQUIRED/],
  ['paths max cells', 'paths/paths.js', /const MAX_PATH_CELLS/],
  ['menu slope is percent', 'menu.js', /const slope = Math\.max\(0/],
  ['menu: no robot can do this', 'menu.js', /No robot can do this yet/],
  ['soil bucket default', 'soil/soil.js', /bucketCapacity: a\.bucketCapacity === undefined/],
  ['soil trailer default', 'soil/soil.js', /trailerCapacity: a\.trailerCapacity === undefined/],
  ['grow rain tank', 'grow/grow.js', /collectRain: tank|has room for only/],
  ['grow shore pine (sapling)', 'grow/grow.js', /shorepine: \{/],
  ['cistern build needs', 'gift_day.js', /const BUILD_NEEDS/],
  ['drone cruise height', 'drones/drones.js', /agl: 6/],
  ['drone link', 'drones/drones.js', /link: 28/],
  ['drones survey only (plan)', 'GIFT_MASTER_PLAN.md', /survey only, never weapons/]
];
for (const [label, file, re] of SPECS) {
  let out = 'NOT FOUND';
  try {
    const L = fs.readFileSync(path.join(root, file), 'utf8').split('\n');
    const i = L.findIndex(l => re.test(l));
    if (i >= 0) out = file + ':' + (i + 1) + '  ' + L[i].trim().slice(0, 150);
  } catch (e) { out = 'NOT FOUND (' + file + ' missing)'; }
  console.log(label + ' | ' + out);
}
console.log('atlas sheets present here? | ' + (fs.existsSync(path.join(__dirname, 'sheet01_core_platform.jpg')) ? 'yes' : 'no (they live on origin/g-atlas-05)'));
