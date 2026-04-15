const fs = require('node:fs');
const path = require('node:path');

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function mergeExtendedConfig(base, override) {
  if (Array.isArray(base) && Array.isArray(override)) {
    return [...override];
  }

  if (!isPlainObject(base) || !isPlainObject(override)) {
    return override;
  }

  const result = { ...base };
  for (const [key, value] of Object.entries(override)) {
    if (key === 'extends') {
      continue;
    }

    if (Array.isArray(value)) {
      result[key] = [...value];
      continue;
    }

    if (isPlainObject(value) && isPlainObject(result[key])) {
      result[key] = mergeExtendedConfig(result[key], value);
      continue;
    }

    result[key] = value;
  }
  return result;
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function loadJsonWithExtends(filePath, state = { stack: [] }) {
  const resolvedPath = path.resolve(filePath);
  if (state.stack.includes(resolvedPath)) {
    throw new Error(`Circular extends detected: ${[...state.stack, resolvedPath].join(' -> ')}`);
  }

  const current = readJson(resolvedPath);
  if (!current.extends) {
    return current;
  }

  if (typeof current.extends !== 'string' || !current.extends.trim()) {
    throw new Error(`Invalid extends value in ${resolvedPath}`);
  }

  const basePath = path.resolve(path.dirname(resolvedPath), current.extends);
  const base = loadJsonWithExtends(basePath, {
    stack: [...state.stack, resolvedPath],
  });

  return mergeExtendedConfig(base, current);
}

module.exports = {
  loadJsonWithExtends,
  mergeExtendedConfig,
};
