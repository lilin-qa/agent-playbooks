import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, parse, resolve } from 'node:path';
import { loadCaseModel } from './build-case-model.mjs';
import { generateCaseDiff } from './generate-case-diff.mjs';
import { generateCoverageChecklist } from './generate-coverage-checklist.mjs';
import { packageXMind } from './package-xmind.mjs';
import { writeXMindWorkspace } from './write-xmind.mjs';

const parseCliArgs = (argv) => {
  const args = {};

  for (let index = 0; index < argv.length; index += 1) {
    const current = argv[index];
    if (!current.startsWith('--')) {
      continue;
    }

    const key = current.slice(2);
    const next = argv[index + 1];
    if (!next || next.startsWith('--')) {
      args[key] = true;
      continue;
    }

    args[key] = next;
    index += 1;
  }

  return args;
};

const getDefaultJsonOutputFile = (outputFile) => {
  const parsed = parse(resolve(outputFile));
  return join(parsed.dir, `${parsed.name}.json`);
};

const formatBackupTimestamp = (date = new Date()) => {
  const year = String(date.getFullYear());
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hour = String(date.getHours()).padStart(2, '0');
  const minute = String(date.getMinutes()).padStart(2, '0');
  const second = String(date.getSeconds()).padStart(2, '0');
  return `${year}${month}${day}-${hour}${minute}${second}`;
};

const createBackupPath = (filePath, timestamp) => {
  const parsed = parse(resolve(filePath));
  return join(parsed.dir, 'before', `${parsed.name}.before-${timestamp}${parsed.ext}`);
};

const createDiffPath = (filePath, timestamp, extension) => {
  const parsed = parse(resolve(filePath));
  return join(parsed.dir, 'diff', `${parsed.name}.diff-${timestamp}.${extension}`);
};

const createChecklistPath = (filePath, timestamp) => {
  const parsed = parse(resolve(filePath));
  return join(parsed.dir, 'checklist', `${parsed.name}.coverage-${timestamp}.md`);
};

const backupExistingFile = (filePath, timestamp) => {
  const resolvedFilePath = resolve(filePath);
  if (!existsSync(resolvedFilePath)) {
    return null;
  }

  const backupPath = createBackupPath(resolvedFilePath, timestamp);
  mkdirSync(dirname(backupPath), { recursive: true });
  copyFileSync(resolvedFilePath, backupPath);
  return backupPath;
};

const createCompanionPayload = ({ inputFile, projectName, rootTitle, cases }) => ({
  schemaVersion: '1.0',
  generatedAt: new Date().toISOString(),
  sourceFile: resolve(inputFile),
  projectName,
  rootTitle,
  automationDecision: 'decide-at-consumption',
  automationDecisionNote: '最终落到 e2e、component 还是 unit，由开发在消费这份 JSON 时根据断言粒度和实现层级决定。',
  cases,
});

const writeCompanionJson = ({ outputFile, payload }) => {
  mkdirSync(dirname(outputFile), { recursive: true });
  writeFileSync(outputFile, `${JSON.stringify(payload, null, 2)}
`);
  return outputFile;
};

export const generateZentaoXMind = async ({
  inputFile,
  outputFile,
  jsonOutputFile,
  rootTitle = '测试用例',
  projectName = '测试对象',
  caseIdPrefix = 'CASE',
}) => {
  if (!inputFile) {
    throw new Error('inputFile is required');
  }

  if (!outputFile) {
    throw new Error('outputFile is required');
  }

  const resolvedInputFile = resolve(inputFile);
  const resolvedXMindFile = resolve(outputFile);
  const resolvedJsonFile = jsonOutputFile ? resolve(jsonOutputFile) : getDefaultJsonOutputFile(outputFile);
  const cases = loadCaseModel(resolvedInputFile, { caseIdPrefix });
  const tempRoot = mkdtempSync(join(tmpdir(), 'trim-zentao-xmind-'));
  const backupTimestamp = formatBackupTimestamp();
  const backupXmindFile = backupExistingFile(resolvedXMindFile, backupTimestamp);
  const backupJsonFile = backupExistingFile(resolvedJsonFile, backupTimestamp);
  const backups = [backupXmindFile, backupJsonFile].filter(Boolean);

  try {
    writeXMindWorkspace({
      cases,
      outputDir: tempRoot,
      rootTitle,
      projectName,
    });

    const xmindFile = packageXMind({
      sourceDir: tempRoot,
      outputFile: resolvedXMindFile,
    });

    const jsonFile = writeCompanionJson({
      outputFile: resolvedJsonFile,
      payload: createCompanionPayload({
        inputFile: resolvedInputFile,
        projectName,
        rootTitle,
        cases,
      }),
    });

    let diffFiles = [];
    if (backupJsonFile) {
      const markdownDiffFile = createDiffPath(resolvedJsonFile, backupTimestamp, 'md');
      const htmlDiffFile = createDiffPath(resolvedJsonFile, backupTimestamp, 'html');
      generateCaseDiff({
        beforeJsonFile: backupJsonFile,
        afterJsonFile: jsonFile,
        markdownOutputFile: markdownDiffFile,
        htmlOutputFile: htmlDiffFile,
      });
      diffFiles = [markdownDiffFile, htmlDiffFile];
    }

    const checklistFile = createChecklistPath(resolvedInputFile, backupTimestamp);
    generateCoverageChecklist({
      inputFile: resolvedInputFile,
      outputFile: checklistFile,
    });

    return {
      xmindFile,
      jsonFile,
      backups,
      diffFiles,
      checklistFile,
    };
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
};

const printHelp = () => {
  console.log(
    'Usage: node scripts/generate-zentao-xmind.mjs --input <cases.json> --output <cases.xmind> [--json-output <cases.json>] [--root-title <title>] [--project-name <name>] [--case-id-prefix <prefix>]',
  );
};

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = parseCliArgs(process.argv.slice(2));

  if (args.help || args.h) {
    printHelp();
    process.exit(0);
  }

  if (!args.input || !args.output) {
    printHelp();
    process.exit(1);
  }

  generateZentaoXMind({
    inputFile: resolve(args.input),
    outputFile: resolve(args.output),
    jsonOutputFile: typeof args['json-output'] === 'string' ? resolve(args['json-output']) : undefined,
    rootTitle: typeof args['root-title'] === 'string' ? args['root-title'] : '测试用例',
    projectName: typeof args['project-name'] === 'string' ? args['project-name'] : '测试对象',
    caseIdPrefix:
      typeof args['case-id-prefix'] === 'string' ? args['case-id-prefix'] : 'CASE',
  })
    .then((result) => {
      console.log(`Generated XMind file at ${result.xmindFile}`);
      console.log(`Generated companion JSON at ${result.jsonFile}`);
      if (Array.isArray(result.backups) && result.backups.length) {
        for (const backupPath of result.backups) {
          console.log(`Created before backup at ${backupPath}`);
        }
      }
      if (Array.isArray(result.diffFiles) && result.diffFiles.length) {
        for (const diffFile of result.diffFiles) {
          console.log(`Created diff file at ${diffFile}`);
        }
      }
      if (result.checklistFile) {
        console.log(`Created coverage checklist at ${result.checklistFile}`);
      }
    })
    .catch((error) => {
      console.error(error instanceof Error ? error.message : String(error));
      process.exit(1);
    });
}
