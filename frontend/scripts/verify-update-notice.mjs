import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = readFileSync(path.join(root, 'src/components/common/AppUpdateNotice.jsx'), 'utf8');
const standalone = readFileSync(path.join(root, 'public/update-notice.html'), 'utf8');

assert.match(source, /background:var\(--bg\)/, 'update screen must use its own dark background');
assert.match(source, /background:var\(--bg\)!important/, 'live update background must remain opaque');
assert.match(source, /color-scheme:dark/, 'update screen must opt into dark native controls');
assert.match(source, /pendingUpdateRef/, 'a confirmed update must remain pending while the user has unsaved work');
assert.match(source, /hasUnsavedChanges\(\)/, 'update screen must check for unsaved form/editor state');
assert.match(source, /addEventListener\('input', onDraftChange, true\)/, 'draft changes must re-check whether an update can safely appear');
assert.match(source, /addEventListener\('change', onDraftChange, true\)/, 'select and checkbox changes must re-check update safety');
assert.match(source, /setInterval\(checkVersion, 300000\)/, 'background version polling must be limited to five-minute intervals');
assert.match(source, /addEventListener\('online', checkVersion\)/, 'reconnection must trigger an immediate version check');
assert.match(source, /visibilitychange/, 'returning to the app must trigger a version check');
assert.match(source, /cache: 'no-store'/, 'version checks must not reuse a stale cached response');
assert.doesNotMatch(source, /fonts\.googleapis\.com/, 'update screen must not request third-party web fonts');
assert.match(source, /window\.location\.reload\(\)/, 'the update action must refresh the current app');
assert.match(source, /src="\/logo-light\.png"/, 'live update notice must display the LearnAfrica brand logo');
assert.match(standalone, /background:#03050c!important/, 'standalone update page must also use an opaque dark canvas');
assert.match(standalone, /background:#03050c;color:var\(--text\)/, 'standalone update card overlay must not be transparent');
assert.doesNotMatch(standalone, /fonts\.googleapis\.com/, 'standalone update page must not request third-party web fonts');
assert.match(standalone, /location\.reload\(\)/, 'standalone update action must reload the current app');
assert.match(standalone, /src="\/logo-light\.png"/, 'standalone update notice must display the LearnAfrica brand logo');
console.log('ALL UPDATE NOTICE SOURCE CHECKS PASSED');
