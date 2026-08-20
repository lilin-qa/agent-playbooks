#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const https = require('node:https');
const path = require('node:path');
const { URL, URLSearchParams } = require('node:url');

const ROOT_DIR = path.resolve(__dirname, '../../..');
const DEFAULT_CONFIG = path.join(ROOT_DIR, 'configs/jenkins-seek-build.local.json');
const DEFAULT_EXAMPLE_CONFIG = path.join(ROOT_DIR, 'configs/examples/jenkins-seek-build.example.json');

function usage() {
  return [
    'Usage: node platforms/jenkins/scripts/build-seek.js [options]',
    '',
    'Options:',
    '  --frontend-branch <branch>       Frontend branch, for example origin/dev',
    '  --backend-branch <branch>        Backend branch, for example origin/v3',
    '  --frontend-only                  Trigger only seek-web',
    '  --backend-only                   Trigger only trim-seek',
    '  --skip-frontend                  Skip seek-web',
    '  --skip-backend                   Skip trim-seek',
    '  --pkgmode <value>                Backend pkgmode, default from config',
    '  --build-tag <value>              Backend buildTag, default from config',
    '  --arch <value>                   Backend ARCH, default from config',
    '  --frontendpkg <value>            Backend frontend package parameter, default from config',
    '  --sharefrontendpkg <value>       Backend share frontend package parameter, default from config',
    '  --wait                           Wait until triggered builds finish',
    '  --timeout-sec <seconds>          Build wait timeout, default 1800',
    '  --poll-sec <seconds>             Poll interval, default 10',
    '  --config <path>                  Config path, default configs/jenkins-seek-build.local.json',
    '  --dry-run                        Print plan without triggering builds',
    '  --json                           Print raw JSON summary',
    '  --help                           Show this help',
    '',
    'Credentials:',
    '  Set JENKINS_USERNAME and JENKINS_PASSWORD in your shell before running.',
  ].join('\n');
}

function parseArgs(argv) {
  const args = {
    wait: false,
    dryRun: false,
    timeoutSec: 1800,
    pollSec: 10,
    config: DEFAULT_CONFIG,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = () => {
      const value = argv[i + 1];
      if (!value || value.startsWith('--')) {
        throw new Error(`Missing value for ${arg}`);
      }
      i += 1;
      return value;
    };

    switch (arg) {
      case '--frontend-branch':
        args.frontendBranch = next();
        break;
      case '--backend-branch':
        args.backendBranch = next();
        break;
      case '--frontend-only':
        args.frontendOnly = true;
        break;
      case '--backend-only':
        args.backendOnly = true;
        break;
      case '--skip-frontend':
        args.skipFrontend = true;
        break;
      case '--skip-backend':
        args.skipBackend = true;
        break;
      case '--pkgmode':
        args.pkgmode = next();
        break;
      case '--build-tag':
      case '--buildTag':
        args.buildTag = next();
        break;
      case '--arch':
      case '--ARCH':
        args.arch = next();
        break;
      case '--frontendpkg':
        args.frontendpkg = next();
        break;
      case '--sharefrontendpkg':
        args.sharefrontendpkg = next();
        break;
      case '--wait':
        args.wait = true;
        break;
      case '--timeout-sec':
        args.timeoutSec = Number(next());
        break;
      case '--poll-sec':
        args.pollSec = Number(next());
        break;
      case '--config':
        args.config = path.resolve(next());
        break;
      case '--dry-run':
        args.dryRun = true;
        break;
      case '--json':
        args.json = true;
        break;
      case '--help':
      case '-h':
        args.help = true;
        break;
      default:
        throw new Error(`Unknown argument: ${arg}`);
    }
  }

  if (!Number.isFinite(args.timeoutSec) || args.timeoutSec <= 0) {
    throw new Error(`Invalid --timeout-sec: ${args.timeoutSec}`);
  }
  if (!Number.isFinite(args.pollSec) || args.pollSec <= 0) {
    throw new Error(`Invalid --poll-sec: ${args.pollSec}`);
  }

  return args;
}

function readJsonIfExists(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return {};
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function loadConfig(configPath) {
  const example = readJsonIfExists(DEFAULT_EXAMPLE_CONFIG);
  const local = readJsonIfExists(configPath);
  return mergeConfig(example, local);
}

function mergeConfig(base, override) {
  return {
    ...base,
    ...override,
    browser: { ...(base.browser || {}), ...(override.browser || {}) },
    frontend: { ...(base.frontend || {}), ...(override.frontend || {}) },
    backend: { ...(base.backend || {}), ...(override.backend || {}) },
  };
}

function requireValue(value, name) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`Missing ${name}`);
  }
  return value.trim();
}

function normalizeBranch(value) {
  const branch = requireValue(value, 'branch');
  if (branch.includes(' ')) {
    const originPart = branch.split(/\s+/).find((part) => part.startsWith('origin/'));
    if (originPart) return originPart;
  }
  if (/^\d+\.\d+(?:\.\d+)*$/i.test(branch)) {
    return `v${branch}`;
  }
  if (/^v\d+\.\d+(?:\.\d+)*$/i.test(branch)) {
    return branch;
  }
  if (branch.includes('/') && !branch.startsWith('origin/')) {
    return `origin/${branch}`;
  }
  if (/^[\w.-]+$/.test(branch) && !branch.startsWith('origin/')) {
    return `origin/${branch}`;
  }
  return branch;
}

function branchNameForPackage(branch) {
  const normalized = normalizeBranch(branch);
  return normalized.startsWith('origin/') ? normalized.slice('origin/'.length) : normalized;
}

function frontendPackageForBranch(branch) {
  const name = branchNameForPackage(branch);
  if (/^[A-Za-z0-9_.-]+$/.test(name)) {
    return `static_${name}.tgz`;
  }
  return 'v1.0.5';
}

function resolveBackendFrontendPackage(args, config, frontendBranch) {
  const configured = config.backend?.frontendpkg || '';
  if (args.frontendpkg) return args.frontendpkg;
  if (!configured || configured === 'auto') return frontendPackageForBranch(frontendBranch);
  return configured;
}

function resolvePlan(args, config) {
  if (args.frontendOnly && args.backendOnly) {
    throw new Error('Cannot combine --frontend-only and --backend-only');
  }

  let runFrontend = true;
  let runBackend = true;

  if (args.frontendOnly) runBackend = false;
  if (args.backendOnly) runFrontend = false;
  if (args.skipFrontend) runFrontend = false;
  if (args.skipBackend) runBackend = false;

  if (!runFrontend && !runBackend) {
    throw new Error('Nothing to build after applying scope options');
  }

  const frontend = {
    run: runFrontend,
    job: requireValue(config.frontend?.job, 'frontend.job'),
    branch: normalizeBranch(args.frontendBranch || requireValue(config.frontend?.defaultBranch, 'frontend.defaultBranch')),
  };

  const backend = {
    run: runBackend,
    job: requireValue(config.backend?.job, 'backend.job'),
    branch: normalizeBranch(args.backendBranch || requireValue(config.backend?.defaultBranch, 'backend.defaultBranch')),
    pkgmode: args.pkgmode || config.backend?.pkgmode || '',
    buildTag: args.buildTag || config.backend?.buildTag || '',
    ARCH: args.arch || config.backend?.ARCH || '',
    frontendpkg: resolveBackendFrontendPackage(args, config, frontend.branch),
    sharefrontendpkg: args.sharefrontendpkg || config.backend?.sharefrontendpkg || '',
  };

  return {
    jenkinsUrl: requireValue(config.jenkinsUrl, 'jenkinsUrl').replace(/\/+$/, ''),
    wait: args.wait,
    timeoutSec: args.timeoutSec,
    pollSec: args.pollSec,
    dryRun: args.dryRun,
    artifactRoot: path.resolve(ROOT_DIR, config.writeArtifactsDir || '.state/jenkins-seek-build'),
    frontend,
    backend,
  };
}

function createRunDir(artifactRoot) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const runDir = path.join(artifactRoot, timestamp);
  fs.mkdirSync(runDir, { recursive: true });
  return runDir;
}

function writeJson(filePath, data) {
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

function appendLog(runDir, event) {
  fs.appendFileSync(
    path.join(runDir, 'action-log.jsonl'),
    `${JSON.stringify({ at: new Date().toISOString(), ...event })}\n`,
    'utf8',
  );
}

function encodeJobPath(job) {
  return String(job)
    .split('/')
    .filter(Boolean)
    .map((part) => `job/${encodeURIComponent(part)}`)
    .join('/');
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function resultLabel(result, building) {
  if (building) return '构建中';
  if (result === 'SUCCESS') return '成功';
  if (result === 'FAILURE') return '失败';
  if (result === 'ABORTED') return '已取消';
  if (result === 'UNSTABLE') return '不稳定';
  return result || '未知';
}

function formatDuration(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return '未知';
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds} 秒`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return rest ? `${minutes} 分 ${rest} 秒` : `${minutes} 分`;
}

function formatJobSummary(title, job) {
  if (!job || job.skipped) {
    return [`${title}：已跳过`];
  }

  const build = job.build || {};
  const params = job.params || {};
  const lines = [
    `${title}：${resultLabel(build.result, build.building)}`,
    `  项目：${job.job}`,
    `  分支：${params.branch || '-'}`,
  ];

  if (params.pkgmode || params.buildTag || params.ARCH || params.frontendpkg || params.sharefrontendpkg) {
    lines.push(`  包参数：pkgmode=${params.pkgmode || '-'}，buildTag=${params.buildTag || '-'}，ARCH=${params.ARCH || '-'}，frontendpkg=${params.frontendpkg || '-'}，sharefrontendpkg=${params.sharefrontendpkg || '-'}`);
  }

  if (build.number) lines.push(`  构建号：#${build.number}`);
  if (build.duration) lines.push(`  耗时：${formatDuration(build.duration)}`);
  if (build.url) lines.push(`  链接：${build.url}`);
  return lines;
}

function formatHumanSummary(summary) {
  const lines = [
    '',
    'Jenkins 打包结果',
    `状态：${summary.dryRun ? '预演完成，未触发 Jenkins' : '执行完成'}`,
    `等待结果：${summary.wait ? '是' : '否'}`,
    '',
    ...formatJobSummary('前端', summary.frontend),
    '',
    ...formatJobSummary('后端', summary.backend),
    '',
    `本地记录：${summary.runDir}`,
    `敏感信息写入：${summary.sensitiveDataStored ? '是' : '否'}`,
  ];
  return lines.join('\n');
}

function summarizeHttpError(method, pathname, status, text) {
  if (status === 401) {
    return `${method} ${pathname} returned 401 Unauthorized. Check Jenkins username/password.`;
  }
  if (status === 403) {
    return `${method} ${pathname} returned 403 Forbidden. Jenkins rejected authentication or crumb validation.`;
  }

  const title = String(text || '').match(/<title>([^<]+)<\/title>/i)?.[1];
  const plain = String(title || text || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300);
  return `${method} ${pathname} returned ${status}${plain ? `: ${plain}` : ''}`;
}

class JenkinsClient {
  constructor({ baseUrl, username, password }) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.username = username;
    this.password = password;
    this.crumb = null;
    this.cookies = new Map();
  }

  async request(method, requestPath, { headers = {}, body = null, okStatuses = [200] } = {}) {
    const url = new URL(requestPath, `${this.baseUrl}/`);
    const auth = Buffer.from(`${this.username}:${this.password}`, 'utf8').toString('base64');
    const requestHeaders = {
      Authorization: `Basic ${auth}`,
      ...headers,
    };
    const cookieHeader = this.cookieHeader();
    if (cookieHeader && !requestHeaders.Cookie) {
      requestHeaders.Cookie = cookieHeader;
    }
    if (body && !requestHeaders['Content-Length']) {
      requestHeaders['Content-Length'] = Buffer.byteLength(body);
    }

    return new Promise((resolve, reject) => {
      const req = https.request(
        url,
        {
          method,
          headers: requestHeaders,
          rejectUnauthorized: false,
        },
        (res) => {
          const chunks = [];
          res.on('data', (chunk) => chunks.push(chunk));
          res.on('end', () => {
            this.storeCookies(res.headers['set-cookie']);
            const text = Buffer.concat(chunks).toString('utf8');
            const result = {
              status: res.statusCode,
              headers: res.headers,
              text,
              json: null,
            };
            if ((res.headers['content-type'] || '').includes('application/json') && text) {
              try {
                result.json = JSON.parse(text);
              } catch (error) {
                reject(new Error(`Failed to parse JSON from ${url}: ${error.message}`));
                return;
              }
            }
            if (!okStatuses.includes(res.statusCode)) {
              reject(new Error(summarizeHttpError(method, url.pathname, res.statusCode, text)));
              return;
            }
            resolve(result);
          });
        },
      );
      req.on('error', reject);
      if (body) req.write(body);
      req.end();
    });
  }

  storeCookies(setCookieHeaders) {
    const values = Array.isArray(setCookieHeaders)
      ? setCookieHeaders
      : setCookieHeaders
        ? [setCookieHeaders]
        : [];

    for (const value of values) {
      const firstPart = String(value).split(';', 1)[0];
      const separator = firstPart.indexOf('=');
      if (separator <= 0) continue;
      const name = firstPart.slice(0, separator).trim();
      const cookieValue = firstPart.slice(separator + 1).trim();
      if (!name) continue;
      this.cookies.set(name, cookieValue);
    }
  }

  cookieHeader() {
    return Array.from(this.cookies.entries())
      .map(([name, value]) => `${name}=${value}`)
      .join('; ');
  }

  async getCrumb() {
    if (this.crumb) return this.crumb;
    const res = await this.request('GET', '/crumbIssuer/api/json', { okStatuses: [200, 404] });
    if (res.status === 404) {
      this.crumb = {};
      return this.crumb;
    }
    this.crumb = {
      field: res.json.crumbRequestField,
      value: res.json.crumb,
    };
    return this.crumb;
  }

  async getLastBuild(job) {
    const jobPath = encodeJobPath(job);
    const res = await this.request('GET', `/${jobPath}/lastBuild/api/json`, { okStatuses: [200, 404] });
    if (res.status === 404) return null;
    return {
      number: res.json.number,
      result: res.json.result,
      building: res.json.building,
      url: res.json.url,
    };
  }

  async getBuild(job, number) {
    const jobPath = encodeJobPath(job);
    const res = await this.request('GET', `/${jobPath}/${number}/api/json`);
    return {
      number: res.json.number,
      result: res.json.result,
      building: res.json.building,
      url: res.json.url,
      duration: res.json.duration,
      timestamp: res.json.timestamp,
    };
  }

  async triggerBuild(job, params) {
    const crumb = await this.getCrumb();
    const headers = {
      'Content-Type': 'application/x-www-form-urlencoded',
    };
    if (crumb.field && crumb.value) {
      headers[crumb.field] = crumb.value;
    }
    const body = new URLSearchParams(params).toString();
    const jobPath = encodeJobPath(job);
    return this.request('POST', `/${jobPath}/buildWithParameters`, {
      headers,
      body,
      okStatuses: [200, 201, 302],
    });
  }

  async getQueueItem(location) {
    if (!location) return null;
    const url = new URL(location);
    const res = await this.request('GET', `${url.pathname.replace(/\/+$/, '')}/api/json`);
    return res.json;
  }
}

async function waitForBuildNumber(client, job, beforeNumber, queueLocation, timeoutSec, pollSec, log) {
  const start = Date.now();
  while ((Date.now() - start) / 1000 < timeoutSec) {
    if (queueLocation) {
      try {
        const queue = await client.getQueueItem(queueLocation);
        if (queue?.executable?.number) {
          return queue.executable.number;
        }
      } catch (error) {
        log({ type: 'queue-poll-error', job, message: error.message });
      }
    }

    const latest = await client.getLastBuild(job);
    if (latest?.number && (!beforeNumber || latest.number > beforeNumber)) {
      return latest.number;
    }

    await sleep(pollSec * 1000);
  }
  throw new Error(`Timed out waiting for ${job} build number`);
}

async function waitForBuildFinish(client, job, number, timeoutSec, pollSec, log) {
  const start = Date.now();
  while ((Date.now() - start) / 1000 < timeoutSec) {
    const build = await client.getBuild(job, number);
    log({ type: 'build-poll', job, number, building: build.building, result: build.result });
    if (!build.building) return build;
    await sleep(pollSec * 1000);
  }
  throw new Error(`Timed out waiting for ${job} #${number} to finish`);
}

async function runJob({ client, job, params, wait, timeoutSec, pollSec, log }) {
  const before = await client.getLastBuild(job);
  log({ type: 'before-build', job, before });
  const trigger = await client.triggerBuild(job, params);
  const queueLocation = trigger.headers.location || '';
  log({ type: 'triggered', job, status: trigger.status, queueLocation });

  const number = await waitForBuildNumber(
    client,
    job,
    before?.number || 0,
    queueLocation,
    Math.min(timeoutSec, 120),
    pollSec,
    log,
  );
  const build = wait
    ? await waitForBuildFinish(client, job, number, timeoutSec, pollSec, log)
    : await client.getBuild(job, number);

  return {
    job,
    params,
    before,
    triggered: true,
    queueLocation,
    build,
  };
}

function credentialsFromEnv(env = process.env) {
  return {
    username: env.JENKINS_USERNAME || env.JENKINS_USER || '',
    password: env.JENKINS_PASSWORD || env.JENKINS_TOKEN || '',
  };
}

async function main(argv = process.argv.slice(2), env = process.env) {
  const args = parseArgs(argv);
  if (args.help) {
    console.log(usage());
    return 0;
  }

  const config = loadConfig(args.config);
  const plan = resolvePlan(args, config);
  const runDir = createRunDir(plan.artifactRoot);
  const summary = {
    createdAt: new Date().toISOString(),
    runDir,
    dryRun: plan.dryRun,
    wait: plan.wait,
    frontend: plan.frontend.run
      ? { job: plan.frontend.job, branch: plan.frontend.branch, params: { branch: plan.frontend.branch } }
      : { skipped: true },
    backend: plan.backend.run
      ? {
          job: plan.backend.job,
          branch: plan.backend.branch,
          params: {
            branch: plan.backend.branch,
            pkgmode: plan.backend.pkgmode,
            buildTag: plan.backend.buildTag,
            ARCH: plan.backend.ARCH,
            frontendpkg: plan.backend.frontendpkg,
            sharefrontendpkg: plan.backend.sharefrontendpkg,
          },
        }
      : { skipped: true },
    sensitiveDataStored: false,
  };

  const summaryPath = path.join(runDir, 'summary.json');
  writeJson(summaryPath, summary);

  const log = (event) => appendLog(runDir, event);
  log({ type: 'plan', frontend: summary.frontend, backend: summary.backend, wait: plan.wait, dryRun: plan.dryRun });

  if (plan.dryRun) {
    console.log(args.json ? JSON.stringify(summary, null, 2) : formatHumanSummary(summary));
    return 0;
  }

  const credentials = credentialsFromEnv(env);
  if (!credentials.username || !credentials.password) {
    throw new Error('Missing Jenkins credentials. Set JENKINS_USERNAME and JENKINS_PASSWORD.');
  }

  const client = new JenkinsClient({
    baseUrl: plan.jenkinsUrl,
    username: credentials.username,
    password: credentials.password,
  });

  if (plan.frontend.run) {
    summary.frontend = await runJob({
      client,
      job: plan.frontend.job,
      params: { branch: plan.frontend.branch },
      wait: plan.wait,
      timeoutSec: plan.timeoutSec,
      pollSec: plan.pollSec,
      log,
    });
    writeJson(summaryPath, summary);
  }

  if (plan.backend.run) {
    summary.backend = await runJob({
      client,
      job: plan.backend.job,
      params: {
        branch: plan.backend.branch,
        pkgmode: plan.backend.pkgmode,
        buildTag: plan.backend.buildTag,
        ARCH: plan.backend.ARCH,
        frontendpkg: plan.backend.frontendpkg,
        sharefrontendpkg: plan.backend.sharefrontendpkg,
      },
      wait: plan.wait,
      timeoutSec: plan.timeoutSec,
      pollSec: plan.pollSec,
      log,
    });
    writeJson(summaryPath, summary);
  }

  console.log(args.json ? JSON.stringify(summary, null, 2) : formatHumanSummary(summary));
  return 0;
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}

module.exports = {
  JenkinsClient,
  credentialsFromEnv,
  encodeJobPath,
  formatHumanSummary,
  frontendPackageForBranch,
  loadConfig,
  mergeConfig,
  parseArgs,
  resolvePlan,
  usage,
};
