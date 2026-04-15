const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { mkdtempSync, mkdirSync, writeFileSync } = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..', '..', '..', '..');
const deployScript = path.join(__dirname, 'deploy.sh');

function makeTempDir(prefix) {
  return mkdtempSync(path.join(os.tmpdir(), prefix));
}

function mergeConfig(base, overrides) {
  if (!overrides || typeof overrides !== 'object' || Array.isArray(overrides)) {
    return overrides === undefined ? base : overrides;
  }

  const result = { ...base };
  for (const [key, value] of Object.entries(overrides)) {
    if (value && typeof value === 'object' && !Array.isArray(value) && result[key] && typeof result[key] === 'object' && !Array.isArray(result[key])) {
      result[key] = mergeConfig(result[key], value);
      continue;
    }
    result[key] = value;
  }
  return result;
}

function writeMediaConfig(dir, overrides = {}) {
  const configDir = path.join(dir, 'config', 'media');
  mkdirSync(configDir, { recursive: true });
  const indexConfig = mergeConfig({
    project: 'media',
    workspace: {
      root: '/tmp/media-project',
      artifactPath: 'apps/media-center/dist',
    },
    includes: {
      deploy: './deploy.json',
      businesses: './businesses.json',
      auth: './auth.local.json',
    },
  }, overrides.index || {});
  const deployConfig = mergeConfig({
    targetDir: '/var/apps/trim.media/target/static',
    channels: {
      mainland: {
        buildCommand: 'echo build-mainland',
        servers: ['192.168.9.167'],
      },
      international: {
        buildCommand: 'echo build-international',
        servers: ['192.168.9.80', '192.168.9.239'],
      },
    },
  }, overrides.deploy || {});
  const authConfig = mergeConfig({
    sshUser: 'root',
  }, overrides.auth || {});
  const businessesConfig = mergeConfig({
    items: [],
  }, overrides.businesses || {});

  writeFileSync(path.join(configDir, 'index.json'), JSON.stringify(indexConfig, null, 2));
  writeFileSync(path.join(configDir, 'deploy.json'), JSON.stringify(deployConfig, null, 2));
  writeFileSync(path.join(configDir, 'auth.local.json'), JSON.stringify(authConfig, null, 2));
  writeFileSync(path.join(configDir, 'businesses.json'), JSON.stringify(businessesConfig, null, 2));
  return configDir;
}

function runDeploy(configOverrides, args = []) {
  const tempDir = makeTempDir('media-deploy-test-');
  const configDir = writeMediaConfig(tempDir, configOverrides);

  return spawnSync('bash', [deployScript, ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
    env: {
      ...process.env,
      MEDIA_CONFIG_DIR: configDir,
    },
  });
}

test('deploy rejects turbo wrapper build commands during dry run', () => {
  const projectRoot = makeTempDir('media-project-');
  const result = runDeploy(
    {
      index: {
        workspace: {
          root: projectRoot,
          artifactPath: 'apps/media-center/dist',
        },
      },
      deploy: {
        channels: {
          mainland: {
            buildCommand: 'pnpm build:mc:mainland',
            servers: ['192.168.9.167'],
          },
        },
      },
    },
    ['--channel', 'mainland', '--dry-run'],
  );

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /unsafe buildCommand/i);
});

test('deploy aborts when mainland build artifacts still contain international namespace files', () => {
  const projectRoot = makeTempDir('media-project-');
  mkdirSync(path.join(projectRoot, 'apps', 'media-center'), { recursive: true });

  const result = runDeploy(
    {
      index: {
        workspace: {
          root: projectRoot,
          artifactPath: 'apps/media-center/dist',
        },
      },
      deploy: {
        channels: {
          mainland: {
            buildCommand:
              'mkdir -p apps/media-center/dist/locales/zh-CN && touch apps/media-center/dist/locales/zh-CN/international.json',
            servers: ['192.168.9.167'],
          },
        },
      },
    },
    ['--channel', 'mainland'],
  );

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /forbidden locale namespace files/i);
});

test('deploy accepts grouped config without business scopes during dry run', () => {
  const projectRoot = makeTempDir('media-project-');
  const result = runDeploy(
    {
      index: {
        project: 'media',
        workspace: {
          root: projectRoot,
          artifactPath: 'apps/media-center/dist',
        },
      },
      deploy: {
        channels: {
          mainland: {
            buildCommand: 'echo build-mainland',
            servers: ['192.168.9.167'],
          },
        },
      },
    },
    ['--channel', 'mainland', '--dry-run'],
  );

  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /projectRoot: .*media-project-/);
  assert.match(result.stdout, /artifactPath: apps\/media-center\/dist/);
  assert.match(result.stdout, /buildCommand: echo build-mainland/);
});

test('deploy dry run ignores server entries commented with double slash', () => {
  const projectRoot = makeTempDir('media-project-');
  const result = runDeploy(
    {
      index: {
        project: 'media',
        workspace: {
          root: projectRoot,
          artifactPath: 'apps/media-center/dist',
        },
      },
      deploy: {
        channels: {
          mainland: {
            buildCommand: 'echo build-mainland',
            servers: ['//192.168.9.22', '192.168.9.239', '  //192.168.9.89  '],
          },
        },
      },
    },
    ['--channel', 'mainland', '--dry-run'],
  );

  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /192\.168\.9\.239/);
  assert.doesNotMatch(result.stdout, /192\.168\.9\.22/);
  assert.doesNotMatch(result.stdout, /192\.168\.9\.89/);
});
