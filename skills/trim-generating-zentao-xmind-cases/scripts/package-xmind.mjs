import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';

const runZip = ({ sourceDir, outputFile }) => {
  execFileSync('zip', ['-qr', outputFile, 'content.xml', 'meta.xml', 'styles.xml', 'META-INF'], {
    cwd: sourceDir,
    stdio: 'pipe',
  });
};

const escapeForPowerShell = (value) => value.replaceAll("'", "''");

const runPowerShellZip = ({ sourceDir, outputFile }) => {
  const command = [
    'Add-Type -AssemblyName System.IO.Compression.FileSystem',
    `$source = '${escapeForPowerShell(sourceDir)}'`,
    `$target = '${escapeForPowerShell(outputFile)}'`,
    'if (Test-Path -LiteralPath $target) { Remove-Item -LiteralPath $target -Force }',
    '[System.IO.Compression.ZipFile]::CreateFromDirectory($source, $target)',
  ].join('; ');

  execFileSync('powershell.exe', ['-NoProfile', '-Command', command], {
    stdio: 'pipe',
  });
};

export const packageXMind = ({ sourceDir, outputFile, platform = process.platform }) => {
  mkdirSync(dirname(outputFile), { recursive: true });
  rmSync(outputFile, { force: true });

  try {
    if (platform === 'win32') {
      runPowerShellZip({ sourceDir, outputFile });
    } else {
      runZip({ sourceDir, outputFile });
    }
  } catch (error) {
    const helpMessage =
      platform === 'win32'
        ? 'Windows packaging requires PowerShell with System.IO.Compression available.'
        : 'macOS/Linux packaging requires the zip command to be available in PATH.';

    throw new Error(`${helpMessage}\n${error instanceof Error ? error.message : String(error)}`);
  }

  return outputFile;
};
