'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');

const {
  JenkinsClient,
  credentialsFromEnv,
  encodeJobPath,
  formatHumanSummary,
  mergeConfig,
  parseArgs,
  resolvePlan,
} = require('./build-seek');

const config = {
  jenkinsUrl: 'https://jks.example.com/',
  writeArtifactsDir: '.state/jenkins-seek-build',
  frontend: {
    job: 'seek-web',
    defaultBranch: 'origin/dev',
  },
  backend: {
    job: 'folder/trim-seek',
    defaultBranch: 'origin/v3',
    pkgmode: 'dev',
    buildTag: 'Mainland',
    ARCH: 'x86',
    frontendpkg: 'v1.0.5',
    sharefrontendpkg: 'share_static_dev.tgz',
  },
};

test('parseArgs reads branch, wait, and package options', () => {
  const args = parseArgs([
    '--frontend-branch',
    'origin/main',
    '--backend-branch',
    'origin/v3',
    '--frontendpkg',
    'static_main.tgz',
    '--build-tag',
    'International',
    '--arch',
    'arm',
    '--wait',
  ]);

  assert.equal(args.frontendBranch, 'origin/main');
  assert.equal(args.backendBranch, 'origin/v3');
  assert.equal(args.frontendpkg, 'static_main.tgz');
  assert.equal(args.buildTag, 'International');
  assert.equal(args.arch, 'arm');
  assert.equal(args.wait, true);
});

test('resolvePlan defaults to both jobs and config branches', () => {
  const plan = resolvePlan(parseArgs([]), config);

  assert.equal(plan.frontend.run, true);
  assert.equal(plan.frontend.branch, 'origin/dev');
  assert.equal(plan.backend.run, true);
  assert.equal(plan.backend.branch, 'origin/v3');
  assert.equal(plan.backend.buildTag, 'Mainland');
  assert.equal(plan.backend.ARCH, 'x86');
  assert.equal(plan.backend.frontendpkg, 'v1.0.5');
});

test('resolvePlan supports buildTag and ARCH overrides', () => {
  const plan = resolvePlan(parseArgs(['--build-tag', 'International', '--arch', 'arm']), config);

  assert.equal(plan.backend.buildTag, 'International');
  assert.equal(plan.backend.ARCH, 'arm');
});

test('resolvePlan supports backend-only', () => {
  const plan = resolvePlan(parseArgs(['--backend-only', '--backend-branch', 'origin/main']), config);

  assert.equal(plan.frontend.run, false);
  assert.equal(plan.backend.run, true);
  assert.equal(plan.backend.branch, 'origin/main');
});

test('resolvePlan normalizes short branch names', () => {
  const plan = resolvePlan(parseArgs(['--frontend-branch', 'dev', '--backend-branch', 'main']), config);

  assert.equal(plan.frontend.branch, 'origin/dev');
  assert.equal(plan.backend.branch, 'origin/main');
});

test('resolvePlan normalizes slash branch names', () => {
  const plan = resolvePlan(parseArgs(['--backend-only', '--backend-branch', 'patch/v4']), config);

  assert.equal(plan.backend.branch, 'origin/patch/v4');
});

test('resolvePlan keeps version branches without origin prefix', () => {
  const plan = resolvePlan(parseArgs(['--backend-only', '--backend-branch', 'v0.4']), config);

  assert.equal(plan.backend.branch, 'v0.4');
});

test('resolvePlan prefixes bare semantic versions with v', () => {
  const plan = resolvePlan(parseArgs(['--backend-only', '--backend-branch', '1.0.2']), config);

  assert.equal(plan.backend.branch, 'v1.0.2');
});

test('resolvePlan normalizes single-number v branches', () => {
  const plan = resolvePlan(parseArgs(['--frontend-branch', 'v4', '--backend-branch', 'v4']), config);

  assert.equal(plan.frontend.branch, 'origin/v4');
  assert.equal(plan.backend.branch, 'origin/v4');
  assert.equal(plan.backend.frontendpkg, 'v1.0.5');
});

test('resolvePlan keeps explicit backend frontend package override', () => {
  const plan = resolvePlan(
    parseArgs(['--frontend-branch', 'dev', '--backend-branch', 'v4', '--frontendpkg', 'static_custom.tgz']),
    config,
  );

  assert.equal(plan.backend.frontendpkg, 'static_custom.tgz');
});

test('resolvePlan extracts origin branch from accidental label input', () => {
  const plan = resolvePlan(
    parseArgs(['--frontend-branch', 'seek-web origin/dev', '--backend-branch', 'trim-seek origin/v3']),
    config,
  );

  assert.equal(plan.frontend.branch, 'origin/dev');
  assert.equal(plan.backend.branch, 'origin/v3');
});

test('resolvePlan rejects empty scope', () => {
  assert.throws(
    () => resolvePlan(parseArgs(['--skip-frontend', '--skip-backend']), config),
    /Nothing to build/,
  );
});

test('encodeJobPath supports nested Jenkins folders', () => {
  assert.equal(encodeJobPath('folder/trim-seek'), 'job/folder/job/trim-seek');
});

test('mergeConfig keeps nested defaults', () => {
  const merged = mergeConfig(config, { backend: { defaultBranch: 'origin/release' } });

  assert.equal(merged.frontend.defaultBranch, 'origin/dev');
  assert.equal(merged.backend.defaultBranch, 'origin/release');
  assert.equal(merged.backend.pkgmode, 'dev');
});

test('credentialsFromEnv accepts username/password or token aliases', () => {
  assert.deepEqual(
    credentialsFromEnv({ JENKINS_USERNAME: 'admin', JENKINS_PASSWORD: 'pw' }),
    { username: 'admin', password: 'pw' },
  );
  assert.deepEqual(
    credentialsFromEnv({ JENKINS_USER: 'admin', JENKINS_TOKEN: 'token' }),
    { username: 'admin', password: 'token' },
  );
});

test('JenkinsClient stores cookies for crumb-protected POST requests', () => {
  const client = new JenkinsClient({
    baseUrl: 'https://jks.example.com',
    username: 'admin',
    password: 'pw',
  });

  client.storeCookies([
    'JSESSIONID=node01abc; Path=/; Secure; HttpOnly',
    'remember-me=deleted; Max-Age=0; Path=/',
  ]);

  assert.equal(client.cookieHeader(), 'JSESSIONID=node01abc; remember-me=deleted');
});

test('formatHumanSummary prints readable Chinese result', () => {
  const text = formatHumanSummary({
    dryRun: false,
    wait: true,
    runDir: 'C:\\state\\run',
    sensitiveDataStored: false,
    frontend: {
      job: 'seek-web',
      params: { branch: 'origin/dev' },
      build: { number: 155, result: 'SUCCESS', building: false, duration: 61290, url: 'https://example/job/155/' },
    },
    backend: { skipped: true },
  });

  assert.match(text, /Jenkins 打包结果/);
  assert.match(text, /前端：成功/);
  assert.match(text, /构建号：#155/);
  assert.match(text, /后端：已跳过/);
});
