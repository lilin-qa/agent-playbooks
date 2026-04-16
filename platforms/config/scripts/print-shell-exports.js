#!/usr/bin/env node

const { loadProjectConfig } = require('../lib/load-project-config');

function fail(message) {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}

function clean(value) {
  if (typeof value !== 'string') {
    return '';
  }
  const trimmed = value.trim();
  if (!trimmed || trimmed === 'fill-me' || trimmed.startsWith('//')) {
    return '';
  }
  return trimmed;
}

function quote(value) {
  return `'${String(value).replace(/'/g, `'\\''`)}'`;
}

function parseArgs(argv) {
  const result = {};
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token.startsWith('--')) {
      fail(`Unknown argument: ${token}`);
    }

    const key = token.slice(2);
    const value = argv[index + 1];
    if (value === undefined || value.startsWith('--')) {
      fail(`Missing value for --${key}`);
    }
    result[key] = value;
    index += 1;
  }
  return result;
}

function requireArg(args, key) {
  const value = clean(args[key]);
  if (!value) {
    fail(`Missing required argument: --${key}`);
  }
  return value;
}

function getServers(channelConfig) {
  return Array.isArray(channelConfig?.servers)
    ? channelConfig.servers.map((entry) => clean(entry)).filter(Boolean)
    : [];
}

function getOverrideServers(value) {
  return Array.from(new Set(
    String(value || '')
      .split(/[\n,]/)
      .map((entry) => clean(entry))
      .filter(Boolean)
  ));
}

function printExport(name, value) {
  process.stdout.write(`export ${name}=${quote(value)}\n`);
}

function printOsDeployExports(config, business, channel, options = {}) {
  const businessConfig = business ? config.businessesByKey[business] : null;
  if (business && !businessConfig) {
    fail(`Unknown business: ${business}`);
  }

  const channelConfig = businessConfig?.channels?.[channel];
  if (!options.serversOverride?.length && business && !channelConfig) {
    fail(`Missing channel config for business: ${business} / ${channel}`);
  }

  const deployChannel = config.deploy.channels?.[channel];
  if (!deployChannel) {
    fail(`Missing required buildCommand for channel: ${channel}`);
  }

  const servers = options.serversOverride?.length
    ? options.serversOverride
    : getServers(channelConfig);
  const projectRoot = clean(config.workspace.root);
  const artifactPath = clean(config.workspace.artifactPath);
  const buildCommand = clean(deployChannel.buildCommand);
  const targetDir = clean(config.deploy.targetDir);
  const releaseDir = clean(config.deploy.releaseDir);
  const sshUser = clean(config.deploy.sshUser || 'root');
  const bootstrap = config.deploy.bootstrap || {};
  const adminUser = clean(bootstrap.adminUser);
  const adminPassword = clean(bootstrap.adminPassword);
  const rootPassword = clean(bootstrap.rootPassword);
  const enableRootLogin = bootstrap.enableRootLogin ?? false;
  const ensureNginxDevMode = bootstrap.ensureNginxDevMode ?? false;

  if (!projectRoot) fail('Missing required field: workspace.root');
  if (!artifactPath) fail('Missing required field: workspace.artifactPath');
  if (!buildCommand) fail(`Missing required buildCommand for channel: ${channel}`);
  if (!targetDir) fail('Missing required field: deploy.targetDir');
  if (!releaseDir) fail('Missing required field: deploy.releaseDir');
  if (servers.length === 0) fail(`Missing servers for channel: ${channel}`);

  printExport('OS_BUSINESS_KEY', options.batchLabel || business || '');
  printExport('OS_CHANNEL_NAME', channel);
  printExport('OS_PROJECT_ROOT', projectRoot);
  printExport('OS_ARTIFACT_PATH', artifactPath);
  printExport('OS_BUILD_COMMAND', buildCommand);
  printExport('OS_TARGET_DIR', targetDir);
  printExport('OS_RELEASE_DIR', releaseDir);
  printExport('OS_SSH_USER', sshUser);
  printExport('OS_BOOTSTRAP_ADMIN_USER', adminUser);
  printExport('OS_BOOTSTRAP_ADMIN_PASSWORD', adminPassword);
  printExport('OS_ROOT_PASSWORD', rootPassword);
  printExport('OS_ENABLE_ROOT_LOGIN', enableRootLogin ? 'true' : 'false');
  printExport('OS_ENSURE_NGINX_DEV_MODE', ensureNginxDevMode ? 'true' : 'false');
  printExport('OS_SERVERS', servers.join('\n'));
}

function printMediaDeployExports(config, channel) {
  const deployChannel = config.deploy.channels?.[channel];
  if (!deployChannel) {
    fail(`Unknown channel: ${channel}`);
  }

  const projectRoot = clean(config.workspace.root);
  const artifactPath = clean(config.workspace.artifactPath);
  const buildCommand = clean(deployChannel.buildCommand);
  const targetDir = clean(config.deploy.targetDir);
  const sshUser = clean(config.deploy.sshUser || 'root');
  const servers = getServers(deployChannel);

  if (!projectRoot) fail('Missing required field: workspace.root');
  if (!artifactPath) fail('Missing required field: workspace.artifactPath');
  if (!buildCommand) fail(`Missing required buildCommand for channel: ${channel}`);
  if (!targetDir) fail('Missing required field: deploy.targetDir');
  if (servers.length === 0) fail(`Missing servers for channel: ${channel}`);

  printExport('MEDIA_PROJECT_ROOT', projectRoot);
  printExport('MEDIA_ARTIFACT_PATH', artifactPath);
  printExport('MEDIA_BUILD_COMMAND', buildCommand);
  printExport('MEDIA_TARGET_DIR', targetDir);
  printExport('MEDIA_SSH_USER', sshUser);
  printExport('MEDIA_SERVERS', servers.join('\n'));
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const project = requireArg(args, 'project');
  const configDir = requireArg(args, 'config-dir');
  const mode = requireArg(args, 'mode');
  const channel = requireArg(args, 'channel');
  const config = loadProjectConfig({ project, configDir });

  if (mode !== 'deploy') {
    fail(`Unsupported mode: ${mode}`);
  }

  if (project === 'os') {
    const serversOverride = getOverrideServers(args['servers-override']);
    const business = clean(args.business);
    if (!business && serversOverride.length === 0) {
      fail('Missing required argument: --business');
    }
    printOsDeployExports(config, business, channel, {
      serversOverride,
      batchLabel: clean(args['batch-label']),
    });
    return;
  }

  if (project === 'media') {
    printMediaDeployExports(config, channel);
    return;
  }

  fail(`Unsupported project: ${project}`);
}

main();
