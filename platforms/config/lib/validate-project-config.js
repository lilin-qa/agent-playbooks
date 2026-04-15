const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const Ajv = require('ajv');

const validatorCache = new Map();
const repoRoot = path.resolve(__dirname, '..', '..', '..');
const schemasRoot = path.join(repoRoot, 'configs', 'schemas');

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function getSchemaPath(project, kind) {
  return path.join(schemasRoot, project, `${kind}.schema.json`);
}

function listSchemaPaths(rootDir) {
  const schemaPaths = [];
  const queue = [rootDir];

  while (queue.length > 0) {
    const currentDir = queue.pop();
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });

    for (const entry of entries) {
      const entryPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        queue.push(entryPath);
        continue;
      }

      if (entry.isFile() && entry.name.endsWith('.schema.json')) {
        schemaPaths.push(entryPath);
      }
    }
  }

  return schemaPaths;
}

function getSchemaFileUrl(filePath) {
  return pathToFileURL(filePath).href;
}

function addLocalSchemas(ajv) {
  const schemaPaths = listSchemaPaths(schemasRoot);
  for (const schemaPath of schemaPaths) {
    ajv.addSchema(readJson(schemaPath), getSchemaFileUrl(schemaPath));
  }
}

function getValidator(project, kind) {
  const cacheKey = `${project}:${kind}`;
  if (validatorCache.has(cacheKey)) {
    return validatorCache.get(cacheKey);
  }

  const targetSchemaPath = getSchemaPath(project, kind);
  const ajv = new Ajv({ allErrors: true, strict: false });
  addLocalSchemas(ajv);

  const validate = ajv.getSchema(getSchemaFileUrl(targetSchemaPath));
  if (!validate) {
    throw new Error(`Failed to compile schema validator for: ${targetSchemaPath}`);
  }

  validatorCache.set(cacheKey, validate);
  return validate;
}

function formatValidationErrors(validate) {
  return (validate.errors || [])
    .map((error) => {
      const instancePath = error.instancePath || error.schemaPath || '';
      return `${instancePath} ${error.message}`.trim();
    })
    .join('; ');
}

function validateProjectConfig({ project, kind, config, sourcePath }) {
  const validate = getValidator(project, kind);
  if (validate(config)) {
    return;
  }

  throw new Error(
    `Invalid ${project} ${kind} config at ${sourcePath}: ${formatValidationErrors(validate)}`,
  );
}

module.exports = {
  validateProjectConfig,
};
