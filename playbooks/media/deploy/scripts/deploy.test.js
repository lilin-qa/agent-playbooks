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

function runDeploy(config, args = []) {
  const tempDir = makeTempDir('media-deploy-test-');
  const configPath = path.join(tempDir, 'media.local.json');
  writeFileSync(configPath, JSON.stringify(config, null, 2));

  return spawnSync('bash', [deployScript, ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
    env: {
      ...process.env,
      MEDIA_CONFIG_FILE: configPath,
    },
  });
}

test('deploy rejects turbo wrapper build commands during dry run', () => {
  const projectRoot = makeTempDir('media-project-');
  const result = runDeploy(
    {
      workspace: {
        root: projectRoot,
        artifactPath: 'apps/media-center/dist',
      },
      deploy: {
        sshUser: 'root',
        targetDir: '/var/apps/trim.media/target/static',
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
      workspace: {
        root: projectRoot,
        artifactPath: 'apps/media-center/dist',
      },
      deploy: {
        sshUser: 'root',
        targetDir: '/var/apps/trim.media/target/static',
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
      project: 'media',
      workspace: {
        root: projectRoot,
        artifactPath: 'apps/media-center/dist',
      },
      deploy: {
        sshUser: 'root',
        targetDir: '/var/apps/trim.media/target/static',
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
      project: 'media',
      workspace: {
        root: projectRoot,
        artifactPath: 'apps/media-center/dist',
      },
      deploy: {
        sshUser: 'root',
        targetDir: '/var/apps/trim.media/target/static',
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
