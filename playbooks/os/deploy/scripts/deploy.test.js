const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { mkdtempSync, writeFileSync, mkdirSync, readFileSync } = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const repoRoot = path.resolve(__dirname, '..', '..', '..');
const scriptPath = path.join(__dirname, 'deploy.sh');

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function mergeConfig(base, overrides) {
  if (!isPlainObject(overrides)) {
    return overrides === undefined ? base : overrides;
  }

  const result = { ...base };
  for (const [key, value] of Object.entries(overrides)) {
    if (isPlainObject(value) && isPlainObject(base[key])) {
      result[key] = mergeConfig(base[key], value);
      continue;
    }
    result[key] = value;
  }
  return result;
}

function splitBootstrapOverrides(bootstrapOverrides = {}) {
  if (!isPlainObject(bootstrapOverrides)) {
    return {
      deployBootstrap: {},
      authBootstrap: {},
    };
  }

  const deployBootstrap = {};
  const authBootstrap = {};

  for (const [key, value] of Object.entries(bootstrapOverrides)) {
    if (key === 'enableRootLogin' || key === 'ensureNginxDevMode') {
      deployBootstrap[key] = value;
      continue;
    }
    authBootstrap[key] = value;
  }

  return { deployBootstrap, authBootstrap };
}

function toBusinessesConfig(businessMap) {
  return {
    items: Object.entries(businessMap).map(([key, value]) => ({
      key,
      label: value.label || key,
      ...value,
    })),
  };
}

function makeConfig(overrides = {}) {
  const tempDir = mkdtempSync(path.join(os.tmpdir(), 'os-deploy-config-'));
  const distDir = path.join(tempDir, 'apps', 'os', 'dist');
  const configDir = path.join(tempDir, 'config', 'os');
  const { deployBootstrap, authBootstrap } = splitBootstrapOverrides(overrides.bootstrap);
  const indexConfig = {
    $schema: '../../configs/schemas/os/index.schema.json',
    project: 'os',
    workspace: mergeConfig({
      root: tempDir,
      artifactPath: 'apps/os/dist',
    }, overrides.workspace || {}),
    includes: {
      deploy: './deploy.json',
      businesses: './businesses.json',
      auth: './auth.local.json',
    },
  };
  const deployConfig = mergeConfig({
    $schema: '../../configs/schemas/os/deploy.schema.json',
      targetDir: '/usr/trim/',
      releaseDir: '/usr/trim/www/',
      bootstrap: {
        enableRootLogin: true,
        ensureNginxDevMode: true,
      },
      channels: {
        mainland: {
          buildCommand: 'echo build-mainland',
        },
        international: {
          buildCommand: 'VITE_OS_I18N=true echo build-international',
        },
      },
    }, mergeConfig(overrides.deploy || {}, { bootstrap: deployBootstrap }));
  const authConfig = mergeConfig({
    $schema: '../../configs/schemas/os/auth.schema.json',
    sshUser: 'root',
    bootstrap: {
      adminUser: 'anna',
      adminPassword: 'pass',
      rootPassword: 'pass',
    },
  }, mergeConfig(overrides.auth || {}, { bootstrap: authBootstrap }));
  const businessMap = mergeConfig({
      'storage-space': {
        scopeRoots: ['apps/os/src/applications/Setting/StorageSpace'],
        channels: {
          mainland: {
            servers: ['server-main'],
          },
          international: {
            servers: ['server-intl-a', 'server-intl-b'],
          },
        },
      },
    }, overrides.businesses || {});
  const businessesConfig = {
    $schema: '../../configs/schemas/os/businesses.schema.json',
    ...toBusinessesConfig(businessMap),
  };
  mkdirSync(path.join(distDir, 'assets'), { recursive: true });
  writeFileSync(
    path.join(distDir, 'index.html'),
    '<!doctype html><html><body><script src="/assets/index-test.js"></script></body></html>',
    'utf8',
  );
  writeFileSync(path.join(distDir, 'assets', 'index-test.js'), 'console.log("test build");\n', 'utf8');
  mkdirSync(configDir, { recursive: true });
  writeFileSync(path.join(configDir, 'index.json'), JSON.stringify(indexConfig, null, 2));
  writeFileSync(path.join(configDir, 'deploy.json'), JSON.stringify(deployConfig, null, 2));
  writeFileSync(path.join(configDir, 'auth.local.json'), JSON.stringify(authConfig, null, 2));
  writeFileSync(path.join(configDir, 'businesses.json'), JSON.stringify(businessesConfig, null, 2));
  return { configDir, cleanupDir: tempDir };
}

function runDeploy(args, env = {}) {
  return spawnSync('bash', [scriptPath, ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
    env: {
      ...process.env,
      ...env,
    },
  });
}

function writeExecutable(filePath, contents) {
  writeFileSync(filePath, contents, { encoding: 'utf8', mode: 0o755 });
}

test('deploy requires --business', () => {
  const { configDir } = makeConfig();
  const result = runDeploy(['--channel', 'mainland', '--dry-run'], {
    OS_CONFIG_DIR: configDir,
  });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /--business/);
});

test('dry run prints config summary for storage-space mainland', () => {
  const { configDir } = makeConfig();
  const result = runDeploy(['--business', 'storage-space', '--channel', 'mainland', '--dry-run'], {
    OS_CONFIG_DIR: configDir,
  });

  assert.equal(result.status, 0);
  assert.match(result.stdout, /business: storage-space/);
  assert.match(result.stdout, /channel: mainland/);
  assert.match(result.stdout, /buildCommand: echo build-mainland/);
  assert.match(result.stdout, /servers \(\d+\):/);
});

test('international dry run keeps VITE_OS_I18N=true in build command', () => {
  const { configDir } = makeConfig();
  const result = runDeploy(['--business', 'storage-space', '--channel', 'international', '--dry-run'], {
    OS_CONFIG_DIR: configDir,
  });

  assert.equal(result.status, 0);
  assert.match(result.stdout, /VITE_OS_I18N=true echo build-international/);
});

test('deploy rejects missing business config', () => {
  const { configDir } = makeConfig();
  const result = runDeploy(['--business', 'hardware', '--channel', 'mainland', '--dry-run'], {
    OS_CONFIG_DIR: configDir,
  });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Unknown business: hardware/);
});

test('deploy accepts an explicit server override without requiring a business key', () => {
  const { configDir } = makeConfig();
  const result = runDeploy(['--channel', 'mainland', '--dry-run'], {
    OS_CONFIG_DIR: configDir,
    OS_DEPLOY_SERVERS_OVERRIDE: 'server-a\nserver-b\nserver-a',
    OS_DEPLOY_BATCH_LABEL: 'desktop, storage-space',
  });

  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /business: desktop, storage-space/);
  assert.match(result.stdout, /servers \(2\):/);
  assert.match(result.stdout, /server-a/);
  assert.match(result.stdout, /server-b/);
});

test('per-server failure summary continues after a failure', () => {
  const { configDir } = makeConfig({
    businesses: {
      'storage-space': {
        channels: {
          mainland: {
            servers: ['good-server', 'bad-server'],
          },
        },
      },
    },
  });

  const result = runDeploy(['--business', 'storage-space', '--channel', 'mainland'], {
    OS_CONFIG_DIR: configDir,
    OS_FAIL_SERVERS: 'bad-server',
    OS_FAIL_STAGE: 'preflight',
    OS_PREFLIGHT_COMMAND: 'true',
    OS_BOOTSTRAP_COMMAND: 'true',
    OS_DEPLOY_COMMAND: 'true',
    OS_VERIFY_COMMAND: 'true',
  });

  assert.notEqual(result.status, 0);
  assert.match(result.stdout, /failures:\s*1/);
  assert.match(result.stdout, /bad-server/);
  assert.match(result.stdout, /preflight/);
  assert.match(result.stdout, /successfully deployed servers:\s*1/);
});

test('hooked phases run in order and skip later phases for failed servers', () => {
  const { configDir } = makeConfig({
    businesses: {
      'storage-space': {
        channels: {
          mainland: {
            servers: ['good-server', 'bad-server'],
          },
        },
      },
    },
  });
  const tempDir = mkdtempSync(path.join(os.tmpdir(), 'os-deploy-hooks-'));
  const phaseLog = path.join(tempDir, 'phases.log');

  const result = runDeploy(['--business', 'storage-space', '--channel', 'mainland'], {
    OS_CONFIG_DIR: configDir,
    OS_PHASE_LOG: phaseLog,
    OS_BUILD_STEP: 'printf "build\\n" >> "$OS_PHASE_LOG"',
    OS_PREFLIGHT_COMMAND:
      'printf "preflight:$SERVER\\n" >> "$OS_PHASE_LOG"; if [[ "$SERVER" == "bad-server" ]]; then exit 1; fi',
    OS_BOOTSTRAP_COMMAND: 'printf "bootstrap:$SERVER\\n" >> "$OS_PHASE_LOG"',
    OS_DEPLOY_COMMAND: 'printf "deploy:$SERVER\\n" >> "$OS_PHASE_LOG"',
    OS_VERIFY_COMMAND: 'printf "verify:$SERVER\\n" >> "$OS_PHASE_LOG"',
  });

  assert.notEqual(result.status, 0);
  const log = require('node:fs').readFileSync(phaseLog, 'utf8');
  assert.match(log, /^build/m);
  assert.match(log, /preflight:good-server/);
  assert.match(log, /bootstrap:good-server/);
  assert.match(log, /deploy:good-server/);
  assert.match(log, /verify:good-server/);
  assert.match(log, /preflight:bad-server/);
  assert.doesNotMatch(log, /bootstrap:bad-server/);
  assert.doesNotMatch(log, /deploy:bad-server/);
  assert.doesNotMatch(log, /verify:bad-server/);
});

test('bootstrap failures are reported instead of being masked by later success', () => {
  const { configDir } = makeConfig({
    bootstrap: {
      adminUser: 'anna',
      adminPassword: 'pass',
      rootPassword: 'pass',
      enableRootLogin: false,
      ensureNginxDevMode: false,
    },
    businesses: {
      'storage-space': {
        channels: {
          international: {
            servers: ['intl-server'],
          },
        },
      },
    },
  });
  const tempDir = mkdtempSync(path.join(os.tmpdir(), 'os-deploy-bootstrap-fail-'));
  const binDir = path.join(tempDir, 'bin');
  mkdirSync(binDir, { recursive: true });
  const logPath = path.join(tempDir, 'phases.log');

  writeExecutable(
    path.join(binDir, 'sshpass'),
    `#!/usr/bin/env bash
set -euo pipefail
if [[ "$1" == "-p" ]]; then
  shift 2
fi
"$@"
`,
  );
  writeExecutable(
    path.join(binDir, 'ssh'),
    `#!/usr/bin/env bash
set -euo pipefail
command="\${@: -1}"
printf 'ssh:%s\\n' "$command" >> "${logPath}"
if [[ "$*" == *'root@intl-server'* ]]; then
  exit 1
fi
if [[ "$command" == *'chpasswd'* ]]; then
  exit 1
fi
`,
  );

  const result = runDeploy(['--business', 'storage-space', '--channel', 'international'], {
    OS_CONFIG_DIR: configDir,
    OS_PREFLIGHT_COMMAND: 'true',
    OS_DEPLOY_COMMAND: 'printf "deploy:$SERVER\\n" >> "$OS_PHASE_LOG"',
    OS_PHASE_LOG: logPath,
    PATH: `${binDir}:${process.env.PATH}`,
  });

  assert.notEqual(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /successfully deployed servers:\s*0/);
  assert.match(result.stdout, /failures:\s*1/);
  assert.match(result.stdout, /intl-server \(bootstrap\): command failed/);
  const log = readFileSync(logPath, 'utf8');
  assert.match(log, /chpasswd/);
  assert.doesNotMatch(log, /deploy:intl-server/);
});

test('preflight and bootstrap prefer root when root login already works', () => {
  const { configDir } = makeConfig({
    businesses: {
      'storage-space': {
        channels: {
          international: {
            servers: ['intl-server'],
          },
        },
      },
    },
  });
  const tempDir = mkdtempSync(path.join(os.tmpdir(), 'os-deploy-root-first-'));
  const binDir = path.join(tempDir, 'bin');
  mkdirSync(binDir, { recursive: true });
  const logPath = path.join(tempDir, 'remote.log');

  writeExecutable(
    path.join(binDir, 'sshpass'),
    `#!/usr/bin/env bash
set -euo pipefail
if [[ "$1" == "-p" ]]; then
  shift 2
fi
"$@"
`,
  );
  writeExecutable(
    path.join(binDir, 'ssh'),
    `#!/usr/bin/env bash
set -euo pipefail
printf '%s\\n' "$*" >> "${logPath}"
if [[ "$*" == *'anna@intl-server'* ]]; then
  exit 97
fi
`,
  );

  const result = runDeploy(['--business', 'storage-space', '--channel', 'international'], {
    OS_CONFIG_DIR: configDir,
    OS_DEPLOY_COMMAND: 'true',
    OS_VERIFY_COMMAND: 'true',
    PATH: `${binDir}:${process.env.PATH}`,
  });

  assert.equal(result.status, 0, result.stderr || result.stdout);
  const log = readFileSync(logPath, 'utf8');
  assert.match(log, /root@intl-server echo preflight-ok/);
  assert.match(log, /root@intl-server echo root login successful/);
  assert.doesNotMatch(log, /anna@intl-server/);
});

test('deploy copy failures are reported instead of being masked by later success', () => {
  const { configDir } = makeConfig({
    businesses: {
      'storage-space': {
        channels: {
          international: {
            servers: ['intl-server'],
          },
        },
      },
    },
  });
  const tempDir = mkdtempSync(path.join(os.tmpdir(), 'os-deploy-copy-fail-'));
  const binDir = path.join(tempDir, 'bin');
  mkdirSync(binDir, { recursive: true });
  const logPath = path.join(tempDir, 'remote.log');

  writeExecutable(
    path.join(binDir, 'sshpass'),
    `#!/usr/bin/env bash
set -euo pipefail
if [[ "$1" == "-p" ]]; then
  shift 2
fi
"$@"
`,
  );
  writeExecutable(
    path.join(binDir, 'scp'),
    `#!/usr/bin/env bash
set -euo pipefail
printf 'scp:%s\\n' "$*" >> "${logPath}"
exit 1
`,
  );
  writeExecutable(
    path.join(binDir, 'ssh'),
    `#!/usr/bin/env bash
set -euo pipefail
printf 'ssh:%s\\n' "$*" >> "${logPath}"
`,
  );

  const result = runDeploy(['--business', 'storage-space', '--channel', 'international'], {
    OS_CONFIG_DIR: configDir,
    OS_PREFLIGHT_COMMAND: 'true',
    OS_BOOTSTRAP_COMMAND: 'true',
    PATH: `${binDir}:${process.env.PATH}`,
  });

  assert.notEqual(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /successfully deployed servers:\s*0/);
  assert.match(result.stdout, /failures:\s*1/);
  assert.match(result.stdout, /intl-server \(deploy\): command failed/);
  const log = readFileSync(logPath, 'utf8');
  assert.match(log, /scp:/);
});

test('remote index mismatch is reported as a verify failure', () => {
  const { configDir } = makeConfig({
    businesses: {
      'storage-space': {
        channels: {
          international: {
            servers: ['intl-server'],
          },
        },
      },
    },
  });
  const tempDir = mkdtempSync(path.join(os.tmpdir(), 'os-deploy-verify-fail-'));
  const binDir = path.join(tempDir, 'bin');
  mkdirSync(binDir, { recursive: true });
  const logPath = path.join(tempDir, 'remote.log');

  writeExecutable(
    path.join(binDir, 'sshpass'),
    `#!/usr/bin/env bash
set -euo pipefail
if [[ "$1" == "-p" ]]; then
  shift 2
fi
"$@"
`,
  );
  writeExecutable(
    path.join(binDir, 'scp'),
    `#!/usr/bin/env bash
set -euo pipefail
printf 'scp:%s\\n' "$*" >> "${logPath}"
`,
  );
  writeExecutable(
    path.join(binDir, 'ssh'),
    `#!/usr/bin/env bash
set -euo pipefail
command="\${@: -1}"
printf 'ssh:%s\\n' "$command" >> "${logPath}"
if [[ "$command" == *"cksum '/usr/trim/www/index.html'"* ]]; then
  printf '123 456 /usr/trim/www/index.html\\n'
fi
`,
  );

  const result = runDeploy(['--business', 'storage-space', '--channel', 'international'], {
    OS_CONFIG_DIR: configDir,
    OS_PREFLIGHT_COMMAND: 'true',
    OS_BOOTSTRAP_COMMAND: 'true',
    PATH: `${binDir}:${process.env.PATH}`,
  });

  assert.notEqual(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /successfully deployed servers:\s*0/);
  assert.match(result.stdout, /failures:\s*1/);
  assert.match(result.stdout, /intl-server \(verify\): release signature mismatch/);
  const log = readFileSync(logPath, 'utf8');
  assert.match(log, /cksum '\/usr\/trim\/www\/+index.html'/);
});

test('default deploy path builds a shell-safe remote command', () => {
  const { configDir } = makeConfig({
    businesses: {
      'storage-space': {
        channels: {
          international: {
            servers: ['intl-server'],
          },
        },
      },
    },
  });
  const tempDir = mkdtempSync(path.join(os.tmpdir(), 'os-deploy-bin-'));
  const binDir = path.join(tempDir, 'bin');
  mkdirSync(binDir, { recursive: true });
  const logPath = path.join(tempDir, 'remote.log');

  writeExecutable(
    path.join(binDir, 'sshpass'),
    `#!/usr/bin/env bash
set -euo pipefail
if [[ "$1" == "-p" ]]; then
  shift 2
fi
"$@"
`,
  );
  writeExecutable(
    path.join(binDir, 'scp'),
    `#!/usr/bin/env bash
set -euo pipefail
printf 'scp:%s\\n' "$*" >> "${logPath}"
`,
  );
  writeExecutable(
    path.join(binDir, 'ssh'),
    `#!/usr/bin/env bash
set -euo pipefail
printf 'ssh:%s\\n' "$*" >> "${logPath}"
command="\${@: -1}"
bash -n -c "$command"
`,
  );

  const result = runDeploy(['--business', 'storage-space', '--channel', 'international'], {
    OS_CONFIG_DIR: configDir,
    OS_PREFLIGHT_COMMAND: 'true',
    OS_BOOTSTRAP_COMMAND: 'true',
    OS_VERIFY_COMMAND: 'true',
    PATH: `${binDir}:${process.env.PATH}`,
  });

  assert.equal(result.status, 0, result.stderr || result.stdout);
  const log = readFileSync(logPath, 'utf8');
  assert.match(log, /scp:/);
  assert.match(log, /ssh:/);
  assert.doesNotMatch(log, /'[^']+'\/\.'/);
  assert.doesNotMatch(log, /unexpected EOF/);
});

test('dry run uses project-level defaults and business-specific servers only', () => {
  const { configDir } = makeConfig({
    businesses: {
      'storage-space': {
        scopeRoots: ['apps/os/src/applications/Setting/StorageSpace'],
        channels: {
          mainland: {
            servers: ['server-a', 'server-b'],
          },
        },
      },
    },
  });

  const result = runDeploy(['--business', 'storage-space', '--channel', 'mainland', '--dry-run'], {
    OS_CONFIG_DIR: configDir,
  });

  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /projectRoot: .*os-deploy-config-/);
  assert.match(result.stdout, /artifactPath: apps\/os\/dist/);
  assert.match(result.stdout, /targetDir: \/usr\/trim\//);
  assert.match(result.stdout, /releaseDir: \/usr\/trim\/www\//);
  assert.match(result.stdout, /buildCommand: echo build-mainland/);
  assert.match(result.stdout, /servers \(2\):/);
});

test('dry run ignores server entries commented with double slash', () => {
  const { configDir } = makeConfig({
    businesses: {
      'storage-space': {
        channels: {
          mainland: {
            servers: ['//server-commented-a', 'server-live', '  //server-commented-b  '],
          },
        },
      },
    },
  });

  const result = runDeploy(['--business', 'storage-space', '--channel', 'mainland', '--dry-run'], {
    OS_CONFIG_DIR: configDir,
  });

  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /servers \(1\):/);
  assert.match(result.stdout, /server-live/);
  assert.doesNotMatch(result.stdout, /server-commented-a/);
  assert.doesNotMatch(result.stdout, /server-commented-b/);
});
