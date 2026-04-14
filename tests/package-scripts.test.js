const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function readPackageJson() {
  const packagePath = path.join(__dirname, '..', 'package.json');
  return JSON.parse(fs.readFileSync(packagePath, 'utf8'));
}

test('package deploy shortcuts point at thin wrapper scripts', () => {
  const pkg = readPackageJson();
  const scripts = pkg.scripts || {};

  assert.ok(scripts['deploy:mc'], 'scripts["deploy:mc"] should exist');
  assert.equal(
    scripts['deploy:mc'],
    'bash playbooks/media/deploy/scripts/deploy-all-channels.sh'
  );

  assert.ok(scripts['deploy:os'], 'scripts["deploy:os"] should exist');
  assert.equal(
    scripts['deploy:os'],
    'bash playbooks/os/deploy/scripts/deploy-all-channels.sh'
  );
});
