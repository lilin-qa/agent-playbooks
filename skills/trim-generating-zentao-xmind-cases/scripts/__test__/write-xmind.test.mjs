import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { buildCaseModel } from '../build-case-model.mjs';
import { writeXMindWorkspace } from '../write-xmind.mjs';

const createdDirs = [];

after(() => {
  while (createdDirs.length) {
    const current = createdDirs.pop();
    if (current) {
      rmSync(current, { recursive: true, force: true });
    }
  }
});

test('writeXMindWorkspace writes approved topic hierarchy and notes', () => {
  const outputDir = mkdtempSync(join(tmpdir(), 'trim-zentao-workspace-'));
  createdDirs.push(outputDir);

  const cases = buildCaseModel([
    {
      module: '偏好设置',
      title: '已初始化环境可保存语言偏好',
      preconditions: ['影视服务已初始化', '测试账号可正常登录'],
      steps: [
        {
          step: '登录后进入偏好设置页面',
          expected: '偏好设置页面可正常打开并展示语言相关选项',
        },
      ],
    },
  ]);

  writeXMindWorkspace({
    cases,
    outputDir,
    rootTitle: '影视中心测试用例',
    projectName: '影视中心',
  });

  const contentXml = readFileSync(join(outputDir, 'content.xml'), 'utf-8');
  assert.match(contentXml, /影视中心测试用例/);
  assert.match(contentXml, /影视中心-偏好设置-已初始化环境可保存语言偏好/);
  assert.match(contentXml, /<notes><plain>影视服务已初始化\n测试账号可正常登录<\/plain><\/notes>/);
  assert.match(contentXml, /登录后进入偏好设置页面/);
  assert.match(contentXml, /偏好设置页面可正常打开并展示语言相关选项/);

  const manifestXml = readFileSync(join(outputDir, 'META-INF', 'manifest.xml'), 'utf-8');
  assert.match(manifestXml, /content.xml/);
  assert.match(manifestXml, /styles.xml/);
  assert.match(manifestXml, /meta.xml/);
});
