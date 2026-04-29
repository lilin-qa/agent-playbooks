const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const Ajv = require('ajv');

const repoRoot = path.resolve(__dirname, '..', '..', '..');
const schemasRoot = path.join(repoRoot, 'configs', 'schemas');
const commonSchemaPath = path.join(schemasRoot, 'shared', 'common.schema.json');

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function compileSchema(schemaRelativePath) {
  const schemaPath = path.join(schemasRoot, schemaRelativePath);
  const ajv = new Ajv({ allErrors: true, strict: false });

  ajv.addSchema(readJson(commonSchemaPath), pathToFileURL(commonSchemaPath).href);
  ajv.addSchema(readJson(schemaPath), pathToFileURL(schemaPath).href);

  const validate = ajv.getSchema(pathToFileURL(schemaPath).href);
  assert.ok(validate, `Missing validator for schema: ${schemaRelativePath}`);
  return validate;
}

test('schema files use local references instead of fake remote ids', () => {
  const mediaIndexSchema = readJson(path.join(schemasRoot, 'media', 'index.schema.json'));
  const commonSchema = readJson(commonSchemaPath);

  assert.equal(Object.hasOwn(mediaIndexSchema, '$id'), false);
  assert.equal(Object.hasOwn(commonSchema, '$id'), false);
  assert.match(
    mediaIndexSchema.properties.workspace.$ref,
    /^\.\.\/shared\/common\.schema\.json#\/\$defs\/workspace$/,
  );
});

test('media index schema compiles through local file URLs and validates a representative config', () => {
  const validate = compileSchema(path.join('media', 'index.schema.json'));
  const valid = validate({
    project: 'media',
    workspace: {
      root: '/tmp/media-workspace',
      artifactPath: 'apps/media-center/dist',
    },
    includes: {
      deploy: './deploy.json',
      businesses: './businesses.json',
      auth: './auth.local.json',
      bugResolution: './bug-resolution.json',
    },
  });

  assert.equal(valid, true, JSON.stringify(validate.errors, null, 2));
});

test('os businesses schema rejects development-only scope roots', () => {
  const validate = compileSchema(path.join('os', 'businesses.schema.json'));
  const valid = validate({
    items: [
      {
        key: 'storage-space',
        scopeRoots: ['apps/os/src/applications/Setting/StorageSpace'],
        channels: {
          mainland: {
            servers: ['192.168.9.89'],
          },
        },
      },
    ],
  });

  assert.equal(valid, false, 'expected OS local business config to reject scopeRoots');
  assert.match(JSON.stringify(validate.errors), /scopeRoots|additionalProperties/);
});

test('os businesses schema accepts key-only deploy business metadata', () => {
  const validate = compileSchema(path.join('os', 'businesses.schema.json'));
  const valid = validate({
    items: [
      {
        key: 'storage-space',
        channels: {
          mainland: {
            servers: ['192.168.9.89'],
          },
        },
      },
    ],
  });

  assert.equal(valid, true, JSON.stringify(validate.errors, null, 2));
});

test('bug-resolution schema rejects unsupported assignTo kinds', () => {
  const validate = compileSchema(path.join('media', 'bug-resolution.schema.json'));
  const valid = validate({
    bugResolution: {
      defaultAssignTo: 'openedBy',
      rules: [
        {
          name: 'invalid-kind',
          when: {
            titleIncludes: ['用户反馈'],
          },
          assignTo: {
            kind: 'team',
          },
        },
      ],
    },
  });

  assert.equal(valid, false, 'expected schema validation to reject unsupported assignTo.kind');
  assert.match(JSON.stringify(validate.errors), /assignTo|kind/);
});
