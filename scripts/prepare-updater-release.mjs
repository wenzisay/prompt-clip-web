#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseVersionFromTag } from './sync-release-version.mjs';

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(fullPath));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }
  return files;
}

function buildDownloadUrl(repo, tag, filename) {
  return `https://github.com/${repo}/releases/download/${encodeURIComponent(tag)}/${encodeURIComponent(filename)}`;
}

function copyAsset(sourcePath, outputDir, targetFilename = path.basename(sourcePath)) {
  const destinationPath = path.join(outputDir, targetFilename);
  fs.copyFileSync(sourcePath, destinationPath);
  return targetFilename;
}

function readSignature(sigPath) {
  const signature = fs.readFileSync(sigPath, 'utf8').trim();
  if (!signature) {
    throw new Error(`Signature file is empty: ${sigPath}`);
  }
  return signature;
}

function processMacArtifact({
  artifactDir,
  archSuffix,
  platformKey,
  version,
  tag,
  repo,
  outputDir,
  platforms,
}) {
  const files = walkFiles(artifactDir);
  if (files.length === 0) {
    throw new Error(`No build artifacts found in ${artifactDir}`);
  }

  // 复制 .dmg 安装镜像供首次下载使用
  for (const file of files) {
    if (file.endsWith('.dmg')) {
      copyAsset(file, outputDir);
    }
  }

  const tarGzPath = files.find((file) => file.endsWith('.app.tar.gz'));
  if (!tarGzPath) {
    throw new Error(`Missing .app.tar.gz updater bundle in ${artifactDir}`);
  }

  const sigPath = `${tarGzPath}.sig`;
  if (!fs.existsSync(sigPath)) {
    throw new Error(`Missing updater signature file: ${sigPath}`);
  }

  // 避免 macos-arm64 与 macos-x64 产出的 PromptClip.app.tar.gz 同名覆盖
  const renamedArchive = `PromptClip_${version}_${archSuffix}.app.tar.gz`;
  const renamedSig = `${renamedArchive}.sig`;

  copyAsset(tarGzPath, outputDir, renamedArchive);
  copyAsset(sigPath, outputDir, renamedSig);

  platforms[platformKey] = {
    signature: readSignature(sigPath),
    url: buildDownloadUrl(repo, tag, renamedArchive),
  };
}

function processWindowsArtifact({ artifactDir, tag, repo, outputDir, platforms }) {
  const files = walkFiles(artifactDir);
  if (files.length === 0) {
    throw new Error(`No build artifacts found in ${artifactDir}`);
  }

  for (const file of files) {
    if (
      file.endsWith('.exe') ||
      file.endsWith('.exe.sig') ||
      file.endsWith('.msi') ||
      file.endsWith('.msi.sig')
    ) {
      copyAsset(file, outputDir);
    }
  }

  const nsisExe = files.find((file) => file.endsWith('.exe') && fs.existsSync(`${file}.sig`));
  const msiInstaller = files.find((file) => file.endsWith('.msi') && fs.existsSync(`${file}.sig`));

  if (!nsisExe && !msiInstaller) {
    throw new Error(`Missing signed Windows updater bundle (.exe.sig or .msi.sig) in ${artifactDir}`);
  }

  if (nsisExe) {
    const nsisEntry = {
      signature: readSignature(`${nsisExe}.sig`),
      url: buildDownloadUrl(repo, tag, path.basename(nsisExe)),
    };
    platforms['windows-x86_64'] = nsisEntry;
    platforms['windows-x86_64-nsis'] = nsisEntry;
  }

  if (msiInstaller) {
    const msiEntry = {
      signature: readSignature(`${msiInstaller}.sig`),
      url: buildDownloadUrl(repo, tag, path.basename(msiInstaller)),
    };
    platforms['windows-x86_64-msi'] = msiEntry;
    if (!platforms['windows-x86_64']) {
      platforms['windows-x86_64'] = msiEntry;
    }
  }
}

export function prepareUpdaterRelease({
  inputDir,
  outputDir,
  tag,
  repo,
  notes = 'See the GitHub release page for details.',
  pubDate = new Date().toISOString(),
}) {
  const version = parseVersionFromTag(tag);
  if (!repo || !repo.includes('/')) {
    throw new Error(`Invalid repository "${repo}". Expected format "owner/repo".`);
  }

  fs.rmSync(outputDir, { recursive: true, force: true });
  fs.mkdirSync(outputDir, { recursive: true });

  const platforms = {};

  processMacArtifact({
    artifactDir: path.join(inputDir, 'macos-arm64'),
    archSuffix: 'aarch64',
    platformKey: 'darwin-aarch64',
    version,
    tag,
    repo,
    outputDir,
    platforms,
  });

  processMacArtifact({
    artifactDir: path.join(inputDir, 'macos-x64'),
    archSuffix: 'x64',
    platformKey: 'darwin-x86_64',
    version,
    tag,
    repo,
    outputDir,
    platforms,
  });

  processWindowsArtifact({
    artifactDir: path.join(inputDir, 'windows-x64'),
    tag,
    repo,
    outputDir,
    platforms,
  });

  const manifest = {
    version,
    notes,
    pub_date: pubDate,
    platforms,
  };

  const manifestPath = path.join(outputDir, 'latest.json');
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

  return {
    manifestPath,
    manifest,
    files: fs.readdirSync(outputDir).sort(),
  };
}

function parseCliArgs(argv) {
  let inputDir = 'raw-artifacts';
  let outputDir = 'release-assets';
  let tag = process.env.GITHUB_REF_NAME ?? '';
  let repo = process.env.GITHUB_REPOSITORY ?? '';
  let notes = 'See the GitHub release page for details.';

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--input') {
      inputDir = argv[index + 1] ?? inputDir;
      index += 1;
    } else if (arg === '--output') {
      outputDir = argv[index + 1] ?? outputDir;
      index += 1;
    } else if (arg === '--tag') {
      tag = argv[index + 1] ?? tag;
      index += 1;
    } else if (arg === '--repo') {
      repo = argv[index + 1] ?? repo;
      index += 1;
    } else if (arg === '--notes') {
      notes = argv[index + 1] ?? notes;
      index += 1;
    }
  }

  return {
    inputDir: path.resolve(inputDir),
    outputDir: path.resolve(outputDir),
    tag,
    repo,
    notes,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const options = parseCliArgs(process.argv.slice(2));
  const result = prepareUpdaterRelease(options);
  console.log(`Prepared ${result.files.length} release assets in ${options.outputDir}`);
  console.log(`Generated updater manifest: ${result.manifestPath}`);
}
