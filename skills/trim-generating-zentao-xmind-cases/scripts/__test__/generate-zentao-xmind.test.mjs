import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, test } from 'node:test';
import { generateZentaoXMind } from '../generate-zentao-xmind.mjs';

const createdDirs = [];
const currentDir = dirname(fileURLToPath(import.meta.url));
const sampleCasesFile = resolve(currentDir, '../../assets/sample-cases.json');

const registerCleanup = (targetPath) => {
  const root = dirname(targetPath);
  createdDirs.push(root);
  return targetPath;
};

after(() => {
  while (createdDirs.length) {
    const current = createdDirs.pop();
    if (current) {
      rmSync(current, { recursive: true, force: true });
    }
  }
});

test('generateZentaoXMind creates a zentao-importable xmind archive and companion json', async () => {
  const outputDir = mkdtempSync(join(tmpdir(), 'trim-zentao-xmind-'));
  const outputFile = registerCleanup(join(outputDir, 'media-center-i18n-cases.xmind'));

  const result = await generateZentaoXMind({
    inputFile: sampleCasesFile,
    outputFile,
    rootTitle: '影视中心测试用例',
    projectName: '影视中心',
  });

  assert.equal(existsSync(outputFile), true);
  assert.equal(readFileSync(outputFile).subarray(0, 2).toString(), 'PK');

  assert.equal(result.xmindFile, outputFile);
  assert.equal(result.jsonFile, join(outputDir, 'media-center-i18n-cases.json'));
  assert.equal(existsSync(result.jsonFile), true);

  const companion = JSON.parse(readFileSync(result.jsonFile, 'utf-8'));
  assert.equal(companion.projectName, '影视中心');
  assert.equal(companion.rootTitle, '影视中心测试用例');
  assert.equal(companion.automationDecision, 'decide-at-consumption');
  assert.equal(Array.isArray(companion.cases), true);
  assert.match(companion.cases[0].title, /未初始化环境通过 NAS 授权登录后进入初始化页/);
  assert.match(companion.cases[1].title, /搜索关键词为空时提示输入关键词/);
});
