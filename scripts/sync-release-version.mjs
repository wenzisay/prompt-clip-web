#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const TAG_PATTERN = /^v(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/;

export function parseVersionFromTag(tag) {
  if (typeof tag !== 'string') {
    throw new Error('Release tag is required (expected format: vX.Y.Z)');
  }
  const match = tag.trim().match(TAG_PATTERN);
  if (!match) {
    throw new Error(`Invalid release tag "${tag}". Expected format like v1.2.3`);
  }
  return match[1];
}

export function updateCargoTomlPackageVersion(content, version) {
  const packageSectionPattern = /(\[package\][\s\S]*?\nversion\s*=\s*")([^"]+)(")/;
  if (!packageSectionPattern.test(content)) {
    throw new Error('Could not locate [package] version in Cargo.toml');
  }
  return content.replace(packageSectionPattern, `$1${version}$3`);
}

export function syncReleaseVersion({ rootDir, tag }) {
  const version = parseVersionFromTag(tag);

  const packageJsonPath = path.join(rootDir, 'package.json');
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  packageJson.version = version;
  fs.writeFileSync(packageJsonPath, `${JSON.stringify(packageJson, null, 2)}\n`, 'utf8');

  const tauriConfPath = path.join(rootDir, 'src-tauri', 'tauri.conf.json');
  const tauriConf = JSON.parse(fs.readFileSync(tauriConfPath, 'utf8'));
  tauriConf.version = version;
  fs.writeFileSync(tauriConfPath, `${JSON.stringify(tauriConf, null, 2)}\n`, 'utf8');

  const cargoTomlPath = path.join(rootDir, 'src-tauri', 'Cargo.toml');
  const cargoToml = fs.readFileSync(cargoTomlPath, 'utf8');
  const updatedCargoToml = updateCargoTomlPackageVersion(cargoToml, version);
  fs.writeFileSync(cargoTomlPath, updatedCargoToml, 'utf8');

  return version;
}

function parseCliArgs(argv) {
  let tag = process.env.GITHUB_REF_NAME ?? '';
  let rootDir = process.cwd();

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--tag') {
      tag = argv[index + 1] ?? '';
      index += 1;
    } else if (arg === '--root') {
      rootDir = path.resolve(argv[index + 1] ?? rootDir);
      index += 1;
    }
  }

  return { rootDir, tag };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { rootDir, tag } = parseCliArgs(process.argv.slice(2));
  const version = syncReleaseVersion({ rootDir, tag });
  console.log(`Synced project version to ${version}`);
}
