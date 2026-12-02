// Builds the files of a release into dist/ and checks that the version is the same everywhere.
//
//   node scripts/release.js
//
//   dist/google-ad-disable-<version>.zip   the Chrome extension: unzip, then "Load unpacked"; or upload it to the Chrome Web Store
//   dist/google-ad-disable.user.js         the same script, named so a userscript manager offers to install it
//   dist/SHA256SUMS.txt                checksums of the two files above
//   dist/notes.md                      the release page: announcements/<version>.md if there is one,
//                                      then this version's section of CHANGELOG.md
//
// No dependencies beyond Node and the `zip` command.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const fail = (message) => { console.error(`release: ${message}`); process.exit(1); };

// The version is written in four places. A release with two different numbers is a broken release.
const version = JSON.parse(read('package.json')).version;
const script = read('google-ad-disable.js');
const places = {
  'package.json': version,
  'package-lock.json': JSON.parse(read('package-lock.json')).version,
  'manifest.json': JSON.parse(read('manifest.json')).version,
  'google-ad-disable.js (@version)': (script.match(/^\/\/ @version\s+(\S+)/m) || [])[1],
  'google-ad-disable.js (VERSION)': (script.match(/const VERSION = '([^']+)'/) || [])[1],
};
for (const [place, found] of Object.entries(places)) {
  if (found !== version) fail(`${place} says ${found}, package.json says ${version}`);
}
if (!/^\d+\.\d+\.\d+$/.test(version)) fail(`"${version}" is not a version like 1.2.3`);

// The release notes are this version's section of the changelog.
const section = read('CHANGELOG.md').split(/^## /m).find((part) => part.startsWith(`[${version}]`));
if (!section) fail(`CHANGELOG.md has no section for ${version}`);
const repo = 'https://github.com/privaterra/google-ad-disable';
// A link to a file in this repository only works on the release page as a full address, at this version.
const fullLinks = (text) => text.replace(/\]\((?![a-z]+:|#|\/)([^)\s]+)\)/g, `](${repo}/blob/v${version}/$1)`);
const changes = fullLinks(section.split('\n').slice(1).join('\n').trim());
if (!changes) fail(`the CHANGELOG.md section for ${version} is empty`);

// An announcement for this version, if one was written, goes first. Its own "# Title" line is
// left out: the release page has the version as its title.
const announcementFile = `announcements/${version}.md`;
const announcement = fs.existsSync(path.join(root, announcementFile))
  ? fullLinks(read(announcementFile).replace(/^# [^\n]*\n/, '').trim()) : '';
if (fs.existsSync(path.join(root, announcementFile)) && !announcement) fail(`${announcementFile} is empty`);
const notes = announcement ? `${announcement}\n\n---\n\n## Changelog for ${version}\n\n${changes}` : changes;

const dist = path.join(root, 'dist');
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist);

// Only what the extension needs: no tests, no tooling.
const zip = `google-ad-disable-${version}.zip`;
// The icons named in manifest.json go in too: the Chrome Web Store refuses a package without them.
const icons = Object.values(JSON.parse(read('manifest.json')).icons || {});
for (const icon of icons) if (!fs.existsSync(path.join(root, icon))) fail(`manifest.json names ${icon}, which does not exist (npm run store-assets draws it)`);
execFileSync('zip', ['-X', '-q', path.join('dist', zip), 'manifest.json', 'background.js', 'google-ad-disable.js', ...icons, 'LICENSE', 'README.md', 'PRIVACY.md'], { cwd: root });
fs.copyFileSync(path.join(root, 'google-ad-disable.js'), path.join(dist, 'google-ad-disable.user.js'));

const sums = [zip, 'google-ad-disable.user.js']
  .map((file) => `${crypto.createHash('sha256').update(fs.readFileSync(path.join(dist, file))).digest('hex')}  ${file}`);
fs.writeFileSync(path.join(dist, 'SHA256SUMS.txt'), sums.join('\n') + '\n');
fs.writeFileSync(path.join(dist, 'notes.md'), notes + '\n');

if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `version=${version}\n`);
console.log(`release ${version}${announcement ? ` (with ${announcementFile})` : ''}`);
for (const line of sums) console.log(`  ${line}`);
