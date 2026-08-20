import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const CONTENT_NS = 'urn:xmind:xmap:xmlns:content:2.0';
const META_NS = 'urn:xmind:xmap:xmlns:meta:2.0';
const STYLE_NS = 'urn:xmind:xmap:xmlns:style:2.0';
const MANIFEST_NS = 'urn:xmind:xmap:xmlns:manifest:1.0';
const FO_NS = 'http://www.w3.org/1999/XSL/Format';
const SVG_NS = 'http://www.w3.org/2000/svg';

let idCounter = 0;

const nextId = (prefix) => `${prefix}-${++idCounter}`;

const escapeXml = (value) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');

const createTopicXml = (node, depth, topicStyleMap) => {
  const styleId =
    depth === 0
      ? topicStyleMap.root
      : depth === 1
        ? topicStyleMap.level1
        : depth === 2
          ? topicStyleMap.level2
          : null;

  const childrenXml =
    node.children && node.children.length
      ? `<children><topics type="attached">${node.children
          .map((child) => createTopicXml(child, depth + 1, topicStyleMap))
          .join('')}</topics></children>`
      : '';

  const notesXml = node.note ? `<notes><plain>${escapeXml(node.note)}</plain></notes>` : '';
  const markerXml = node.marker ? `<marker-refs><marker-ref marker-id="${node.marker}"/></marker-refs>` : '';

  return [
    `<topic id="${nextId('topic')}"`,
    styleId ? ` style-id="${styleId}"` : '',
    depth === 0 ? ' structure-class="org.xmind.ui.logic.right"' : '',
    ` timestamp="${Date.now()}">`,
    `<title>${escapeXml(node.title)}</title>`,
    notesXml,
    markerXml,
    childrenXml,
    '</topic>',
  ].join('');
};

const PRIORITY_MARKER = { P1: 'priority-1', P2: 'priority-2', P3: 'priority-3' };

const buildCaseNode = (record, projectName) => ({
  title: `${projectName}-${record.module}-${record.title}`,
  note: record.preconditions.join('\n'),
  marker: PRIORITY_MARKER[record.priority] || null,
  children: record.steps.map((item) => ({
    title: item.step,
    children: [{ title: item.expected }],
  })),
});

export const buildTopicTree = (cases, options = {}) => {
  const rootTitle = options.rootTitle || '测试用例';
  const projectName = options.projectName || '测试对象';

  const moduleMap = new Map();
  for (const record of cases) {
    if (!moduleMap.has(record.module)) {
      moduleMap.set(record.module, []);
    }
    moduleMap.get(record.module).push(buildCaseNode(record, projectName));
  }

  return {
    title: rootTitle,
    children: Array.from(moduleMap.entries()).map(([module, caseNodes]) => ({
      title: module,
      children: caseNodes,
    })),
  };
};

export const createContentXml = (rootNode) => {
  const topicStyleMap = {
    root: 'style-central-topic',
    level1: 'style-main-topic',
    level2: 'style-sub-topic',
  };

  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="no"?>',
    `<xmap-content xmlns="${CONTENT_NS}" version="2.0">`,
    `<sheet id="${nextId('sheet')}" theme="theme-professional" timestamp="${Date.now()}">`,
    '<title>画布 1</title>',
    createTopicXml(rootNode, 0, topicStyleMap),
    '</sheet>',
    '</xmap-content>',
  ].join('');
};

const createMetaXml = () => {
  const now = new Date();
  const time = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()} ${now
    .getHours()
    .toString()
    .padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now
    .getSeconds()
    .toString()
    .padStart(2, '0')}`;

  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="no"?>',
    `<meta xmlns="${META_NS}" version="2.0">`,
    '<Author><Name>Codex</Name><Email/><Org/></Author>',
    `<Create><Time>${time}</Time></Create>`,
    '<Creator><Name>Codex</Name><Version>GPT-5</Version></Creator>',
    '<Thumbnail><Origin><X>149</X><Y>413</Y></Origin><BackgroundColor>#FFFFFF</BackgroundColor></Thumbnail>',
    '</meta>',
  ].join('');
};

const createStylesXml = () =>
  [
    '<?xml version="1.0" encoding="UTF-8" standalone="no"?>',
    `<xmap-styles xmlns="${STYLE_NS}" xmlns:fo="${FO_NS}" xmlns:svg="${SVG_NS}" version="2.0">`,
    '<automatic-styles>',
    '<style id="style-sub-topic" type="topic"><topic-properties border-line-color="#558ED5" border-line-width="2pt" fo:font-family="Microsoft YaHei" line-class="org.xmind.branchConnection.curve" line-color="#558ED5" line-width="1pt"/></style>',
    '<style id="style-central-topic" type="topic"><topic-properties border-line-color="#558ED5" border-line-width="5pt" fo:color="#376092" fo:font-family="Microsoft YaHei" line-class="org.xmind.branchConnection.curve" line-color="#558ED5" line-width="1pt" shape-class="org.xmind.topicShape.roundedRect" svg:fill="#DCE6F2"/></style>',
    '<style id="style-main-topic" type="topic"><topic-properties border-line-color="#558ED5" border-line-width="2pt" fo:color="#17375E" fo:font-family="Microsoft YaHei" line-class="org.xmind.branchConnection.curve" line-color="#558ED5" line-width="1pt" shape-class="org.xmind.topicShape.roundedRect" svg:fill="#DCE6F2"/></style>',
    '<style id="style-map" type="map"><map-properties color-gradient="none" line-tapered="none" multi-line-colors="none" svg:fill="#FFFFFF"/></style>',
    '</automatic-styles>',
    '<master-styles>',
    '<style id="theme-professional" name="专业" type="theme"><theme-properties>',
    '<default-style style-family="subTopic" style-id="style-sub-topic"/>',
    '<default-style style-family="centralTopic" style-id="style-central-topic"/>',
    '<default-style style-family="mainTopic" style-id="style-main-topic"/>',
    '<default-style style-family="map" style-id="style-map"/>',
    '</theme-properties></style>',
    '</master-styles>',
    '</xmap-styles>',
  ].join('');

const createManifestXml = () =>
  [
    '<?xml version="1.0" encoding="UTF-8" standalone="no"?>',
    `<manifest xmlns="${MANIFEST_NS}" password-hint="">`,
    '<file-entry full-path="content.xml" media-type="text/xml"/>',
    '<file-entry full-path="META-INF/" media-type=""/>',
    '<file-entry full-path="META-INF/manifest.xml" media-type="text/xml"/>',
    '<file-entry full-path="meta.xml" media-type="text/xml"/>',
    '<file-entry full-path="styles.xml" media-type="text/xml"/>',
    '</manifest>',
  ].join('');

export const writeXMindWorkspace = ({ cases, outputDir, rootTitle, projectName }) => {
  idCounter = 0;

  const rootNode = buildTopicTree(cases, { rootTitle, projectName });
  const metaInfDir = join(outputDir, 'META-INF');

  mkdirSync(metaInfDir, { recursive: true });
  writeFileSync(join(outputDir, 'content.xml'), createContentXml(rootNode));
  writeFileSync(join(outputDir, 'meta.xml'), createMetaXml());
  writeFileSync(join(outputDir, 'styles.xml'), createStylesXml());
  writeFileSync(join(metaInfDir, 'manifest.xml'), createManifestXml());

  return outputDir;
};
