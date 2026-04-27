const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { loadProjectConfig } = require('../lib/load-project-config');

const repoRoot = path.resolve(__dirname, '..', '..', '..');
const printShellExportsScript = path.join(
  repoRoot,
  'platforms',
  'config',
  'scripts',
  'print-shell-exports.js',
);

function writeJson(filePath, value) {
  mkdirSync(path.dirname(filePath), { recursive: true });
  writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

function makeConfigDir(project, overrides = {}) {
  const tempRoot = mkdtempSync(path.join(os.tmpdir(), `${project}-config-`));
  const configDir = path.join(tempRoot, project);
  const indexConfig = {
    project,
    workspace: {
      root: `/tmp/${project}-workspace`,
      artifactPath: `apps/${project}/dist`,
    },
    includes: {
      deploy: './deploy.json',
      businesses: './businesses.json',
      auth: './auth.local.json',
    },
  };
  const deployConfig = {
    targetDir: `/srv/${project}`,
    releaseDir: `/srv/${project}/releases`,
    bootstrap: {
      enableRootLogin: true,
      ensureNginxDevMode: true,
    },
    channels: {
      mainland: {
        buildCommand: `pnpm build --filter ${project}`,
      },
      international: {
        buildCommand: `VITE_I18N=true pnpm build --filter ${project}`,
      },
    },
  };
  const authConfig = {
    sshUser: 'root',
    bootstrap: {
      adminUser: 'anna',
      adminPassword: 'secret',
      rootPassword: 'secret',
    },
  };
  const businessesConfig = {
    items: [
      {
        key: 'alpha',
        label: 'Alpha',
        scopeRoots: [`apps/${project}/src/alpha`],
        channels: {
          mainland: {
            servers: ['10.0.0.1'],
          },
          international: {
            servers: ['10.0.0.2'],
          },
        },
      },
    ],
  };

  writeJson(path.join(configDir, 'index.json'), { ...indexConfig, ...overrides.index });
  writeJson(path.join(configDir, 'deploy.json'), { ...deployConfig, ...overrides.deploy });
  writeJson(path.join(configDir, 'auth.local.json'), { ...authConfig, ...overrides.auth });
  writeJson(
    path.join(configDir, 'businesses.json'),
    { ...businessesConfig, ...overrides.businesses },
  );

  return { tempRoot, configDir };
}

test('loadProjectConfig loads included config files and normalizes business lookup structures', () => {
  const { tempRoot, configDir } = makeConfigDir('os');
  try {
    const config = loadProjectConfig({ project: 'os', configDir });

    assert.equal(config.project, 'os');
    assert.equal(config.workspace.root, '/tmp/os-workspace');
    assert.equal(config.deploy.channels.mainland.buildCommand, 'pnpm build --filter os');
    assert.equal(config.deploy.sshUser, 'root');
    assert.equal(config.deploy.bootstrap.adminUser, 'anna');
    assert.equal(config.deploy.bootstrap.adminPassword, 'secret');
    assert.equal(config.businesses.length, 1);
    assert.equal(config.businesses[0].key, 'alpha');
    assert.equal(config.businessesByKey.alpha.label, 'Alpha');
    assert.deepEqual(config.businessOrder, ['alpha']);
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
});

test('loadProjectConfig preserves optional OS business knowledge metadata', () => {
  const { tempRoot, configDir } = makeConfigDir('os', {
    businesses: {
      sharedKnowledge: {
        sharedImports: ['@fn/utils'],
      },
      items: [
        {
          key: 'alpha',
          label: 'Alpha',
          scopeRoots: ['apps/os/src/alpha'],
          knowledge: {
            configs: ['apps/os/src/alpha/config'],
            utils: ['apps/os/src/alpha/utils'],
          },
          channels: {
            mainland: { servers: ['10.0.0.1'] },
            international: { servers: ['10.0.0.2'] },
          },
        },
      ],
    },
  });
  try {
    const config = loadProjectConfig({ project: 'os', configDir });

    assert.deepEqual(config.sharedKnowledge, {
      sharedImports: ['@fn/utils'],
    });
    assert.deepEqual(config.businesses[0].knowledge, {
      configs: ['apps/os/src/alpha/config'],
      utils: ['apps/os/src/alpha/utils'],
    });
    assert.deepEqual(config.businessesByKey.alpha.knowledge, {
      configs: ['apps/os/src/alpha/config'],
      utils: ['apps/os/src/alpha/utils'],
    });
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
});

test('loadProjectConfig rejects missing include files', () => {
  const { tempRoot, configDir } = makeConfigDir('os', {
    index: {
      includes: {
        deploy: './missing-deploy.json',
        businesses: './businesses.json',
        auth: './auth.local.json',
      },
    },
  });
  try {
    assert.throws(
      () => loadProjectConfig({ project: 'os', configDir }),
      /missing-deploy\.json/,
    );
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
});

test('loadProjectConfig rejects missing auth include files', () => {
  const { tempRoot, configDir } = makeConfigDir('os', {
    index: {
      includes: {
        deploy: './deploy.json',
        businesses: './businesses.json',
        auth: './missing-auth.local.json',
      },
    },
  });
  try {
    assert.throws(
      () => loadProjectConfig({ project: 'os', configDir }),
      /missing-auth\.local\.json/,
    );
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
});

test('loadProjectConfig rejects duplicate business keys', () => {
  const { tempRoot, configDir } = makeConfigDir('os', {
    businesses: {
      items: [
        {
          key: 'alpha',
          label: 'Alpha',
          channels: {
            mainland: { servers: ['10.0.0.1'] },
          },
        },
        {
          key: 'alpha',
          label: 'Alpha 2',
          channels: {
            mainland: { servers: ['10.0.0.2'] },
          },
        },
      ],
    },
  });
  try {
    assert.throws(
      () => loadProjectConfig({ project: 'os', configDir }),
      /Duplicate business key: alpha/,
    );
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
});

test('loadProjectConfig rejects schema-invalid index config', () => {
  const { tempRoot, configDir } = makeConfigDir('media', {
    index: {
      workspace: {
        artifactPath: 'apps/media-center/dist',
      },
    },
  });
  try {
    assert.throws(
      () => loadProjectConfig({ project: 'media', configDir }),
      /workspace/,
    );
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
});

test('print-shell-exports outputs OS deploy variables from merged deploy and auth config', () => {
  const { tempRoot, configDir } = makeConfigDir('os');
  try {
    const result = spawnSync(
      'node',
      [
        printShellExportsScript,
        '--project', 'os',
        '--config-dir', configDir,
        '--mode', 'deploy',
        '--business', 'alpha',
        '--channel', 'mainland',
      ],
      {
        cwd: repoRoot,
        encoding: 'utf8',
      },
    );

    assert.equal(result.status, 0, result.stderr || result.stdout);
    assert.match(result.stdout, /export OS_PROJECT_ROOT='\/tmp\/os-workspace'/);
    assert.match(result.stdout, /export OS_BUILD_COMMAND='pnpm build --filter os'/);
    assert.match(result.stdout, /export OS_SSH_USER='root'/);
    assert.match(result.stdout, /export OS_BOOTSTRAP_ADMIN_USER='anna'/);
    assert.match(result.stdout, /export OS_BOOTSTRAP_ADMIN_PASSWORD='secret'/);
    assert.match(result.stdout, /export OS_SERVERS='10\.0\.0\.1'/);
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
});
