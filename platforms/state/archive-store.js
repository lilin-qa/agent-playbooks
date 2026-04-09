const fs = require('node:fs');
const path = require('node:path');

function writeResolvedArchive({ project, archiveRoot, items }) {
  if (!project) {
    throw new Error('project is required');
  }

  const root = archiveRoot || path.join(process.cwd(), '.state');
  const now = new Date();
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const time = [
    String(now.getHours()).padStart(2, '0'),
    String(now.getMinutes()).padStart(2, '0'),
    String(now.getSeconds()).padStart(2, '0'),
  ].join('');

  const dir = path.join(root, project, 'archive', year, month, day);
  fs.mkdirSync(dir, { recursive: true });

  const payload = {
    project,
    archivedAt: now.toISOString(),
    itemCount: Array.isArray(items) ? items.length : 0,
    items: Array.isArray(items) ? items : [],
  };

  const filePath = path.join(dir, `${time}-resolved.json`);
  fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf8');
  return filePath;
}

module.exports = {
  writeResolvedArchive,
};
