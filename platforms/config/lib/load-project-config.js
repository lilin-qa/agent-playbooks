const fs = require('node:fs');
const path = require('node:path');
const { normalizeProjectConfig } = require('./normalize-project-config');
const { validateProjectConfig } = require('./validate-project-config');

function readJson(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (error) {
    throw new Error(`Failed to read JSON file: ${filePath}: ${error.message}`);
  }
}

function ensureFileExists(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing config file: ${filePath}`);
  }
}

function resolveIncludePath(configDir, includePath) {
  const resolvedPath = path.resolve(configDir, includePath);
  ensureFileExists(resolvedPath);
  return resolvedPath;
}

function loadProjectConfig({ project, configDir }) {
  if (!project) {
    throw new Error('Missing required option: project');
  }
  if (!configDir) {
    throw new Error('Missing required option: configDir');
  }

  const indexPath = path.join(configDir, 'index.json');
  ensureFileExists(indexPath);

  const indexConfig = readJson(indexPath);
  validateProjectConfig({ project, kind: 'index', config: indexConfig, sourcePath: indexPath });

  const deployPath = resolveIncludePath(configDir, indexConfig.includes.deploy);
  const businessesPath = resolveIncludePath(configDir, indexConfig.includes.businesses);
  const authPath = resolveIncludePath(configDir, indexConfig.includes.auth);

  const deployConfig = readJson(deployPath);
  const authConfig = readJson(authPath);
  const businessesConfig = readJson(businessesPath);

  validateProjectConfig({ project, kind: 'deploy', config: deployConfig, sourcePath: deployPath });
  validateProjectConfig({ project, kind: 'auth', config: authConfig, sourcePath: authPath });
  validateProjectConfig({
    project,
    kind: 'businesses',
    config: businessesConfig,
    sourcePath: businessesPath,
  });

  return normalizeProjectConfig({
    indexConfig,
    deployConfig,
    authConfig,
    businessesConfig,
  });
}

module.exports = {
  loadProjectConfig,
};
