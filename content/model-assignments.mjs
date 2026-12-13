import {readFileSync} from 'node:fs';

// Generated locally with scripts/generate-teaching-models.py; keyed to curriculum IDs.
// Add or override assignments here, then run npm run build:curriculum.
export const modelAssignments = JSON.parse(readFileSync(new URL('./generated-models.json', import.meta.url),'utf8'));
