// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  parseVersionFromTag,
  syncReleaseVersion,
  updateCargoTomlPackageVersion,
} from './sync-release-version.mjs';
import { prepareUpdaterRelease } from './prepare-updater-release.mjs';

const tempDirs: string[] = [];

function createTempDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'promptclip-release-test-'));
  tempDirs.push(dir);
  return dir;
}

function writeFile(filePath: string, content: string) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('sync-release-version script', () => {
  it('parses valid semver tags and rejects invalid tags', () => {
    expect(parseVersionFromTag('v1.2.3')).toBe('1.2.3');
    expect(parseVersionFromTag('v1.2.3-beta.1')).toBe('1.2.3-beta.1');
    expect(() => parseVersionFromTag('1.2.3')).toThrow();
    expect(() => parseVersionFromTag('release-1')).toThrow();
  });

  it('only updates [package] version in Cargo.toml without touching dependencies', () => {
    const sampleCargo = [
      '[package]',
      'name = "promptclip"',
      'version = "1.1.12"',
      '',
      '[dependencies]',
      'tauri = { version = "2.11.2" }',
      '',
    ].join('\n');

    const updated = updateCargoTomlPackageVersion(sampleCargo, '1.2.0');
    expect(updated).toContain('version = "1.2.0"');
    expect(updated).toContain('tauri = { version = "2.11.2" }');
  });

  it('syncs package.json, tauri.conf.json, and Cargo.toml together', () => {
    const rootDir = createTempDir();
    writeFile(path.join(rootDir, 'package.json'), JSON.stringify({ name: 'app', version: '1.0.0' }));
    writeFile(
      path.join(rootDir, 'src-tauri', 'tauri.conf.json'),
      JSON.stringify({ productName: 'PromptClip', version: '0.1.0' })
    );
    writeFile(
      path.join(rootDir, 'src-tauri', 'Cargo.toml'),
      '[package]\nname = "promptclip"\nversion = "0.1.0"\n'
    );

    const synced = syncReleaseVersion({ rootDir, tag: 'v1.2.5' });

    expect(synced).toBe('1.2.5');
    expect(JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8')).version).toBe(
      '1.2.5'
    );
    expect(
      JSON.parse(fs.readFileSync(path.join(rootDir, 'src-tauri', 'tauri.conf.json'), 'utf8'))
        .version
    ).toBe('1.2.5');
    expect(fs.readFileSync(path.join(rootDir, 'src-tauri', 'Cargo.toml'), 'utf8')).toContain(
      'version = "1.2.5"'
    );
  });
});

describe('prepare-updater-release script', () => {
  it('renames macOS tarballs by arch and generates a complete latest.json manifest', () => {
    const workDir = createTempDir();
    const inputDir = path.join(workDir, 'raw-artifacts');
    const outputDir = path.join(workDir, 'release-assets');

    // macOS arm64 + x64 both produce identical PromptClip.app.tar.gz names by default
    writeFile(path.join(inputDir, 'macos-arm64', 'dmg', 'PromptClip_1.2.0_aarch64.dmg'), 'dmg-arm');
    writeFile(path.join(inputDir, 'macos-arm64', 'macos', 'PromptClip.app.tar.gz'), 'tar-arm');
    writeFile(
      path.join(inputDir, 'macos-arm64', 'macos', 'PromptClip.app.tar.gz.sig'),
      'SIG_ARM64\n'
    );

    writeFile(path.join(inputDir, 'macos-x64', 'dmg', 'PromptClip_1.2.0_x64.dmg'), 'dmg-x64');
    writeFile(path.join(inputDir, 'macos-x64', 'macos', 'PromptClip.app.tar.gz'), 'tar-x64');
    writeFile(path.join(inputDir, 'macos-x64', 'macos', 'PromptClip.app.tar.gz.sig'), 'SIG_X64\n');

    writeFile(
      path.join(inputDir, 'windows-x64', 'nsis', 'PromptClip_1.2.0_x64-setup.exe'),
      'win-exe'
    );
    writeFile(
      path.join(inputDir, 'windows-x64', 'nsis', 'PromptClip_1.2.0_x64-setup.exe.sig'),
      'SIG_WIN_NSIS\n'
    );
    writeFile(
      path.join(inputDir, 'windows-x64', 'msi', 'PromptClip_1.2.0_x64_en-US.msi'),
      'win-msi'
    );
    writeFile(
      path.join(inputDir, 'windows-x64', 'msi', 'PromptClip_1.2.0_x64_en-US.msi.sig'),
      'SIG_WIN_MSI\n'
    );

    const { manifest, files } = prepareUpdaterRelease({
      inputDir,
      outputDir,
      tag: 'v1.2.0',
      repo: 'wenzisay/prompt-clip-web',
      pubDate: '2026-12-07T12:00:00.000Z',
    });

    expect(manifest).toEqual({
      version: '1.2.0',
      notes: 'See the GitHub release page for details.',
      pub_date: '2026-12-07T12:00:00.000Z',
      platforms: {
        'darwin-aarch64': {
          signature: 'SIG_ARM64',
          url: 'https://github.com/wenzisay/prompt-clip-web/releases/download/v1.2.0/PromptClip_1.2.0_aarch64.app.tar.gz',
        },
        'darwin-x86_64': {
          signature: 'SIG_X64',
          url: 'https://github.com/wenzisay/prompt-clip-web/releases/download/v1.2.0/PromptClip_1.2.0_x64.app.tar.gz',
        },
        'windows-x86_64': {
          signature: 'SIG_WIN_NSIS',
          url: 'https://github.com/wenzisay/prompt-clip-web/releases/download/v1.2.0/PromptClip_1.2.0_x64-setup.exe',
        },
        'windows-x86_64-nsis': {
          signature: 'SIG_WIN_NSIS',
          url: 'https://github.com/wenzisay/prompt-clip-web/releases/download/v1.2.0/PromptClip_1.2.0_x64-setup.exe',
        },
        'windows-x86_64-msi': {
          signature: 'SIG_WIN_MSI',
          url: 'https://github.com/wenzisay/prompt-clip-web/releases/download/v1.2.0/PromptClip_1.2.0_x64_en-US.msi',
        },
      },
    });

    expect(files).toContain('latest.json');
    expect(files).toContain('PromptClip_1.2.0_aarch64.app.tar.gz');
    expect(files).toContain('PromptClip_1.2.0_aarch64.app.tar.gz.sig');
    expect(files).toContain('PromptClip_1.2.0_x64.app.tar.gz');
    expect(files).toContain('PromptClip_1.2.0_x64.app.tar.gz.sig');
    expect(files).toContain('PromptClip_1.2.0_aarch64.dmg');
    expect(files).toContain('PromptClip_1.2.0_x64.dmg');
    expect(files).toContain('PromptClip_1.2.0_x64-setup.exe');
    expect(files).toContain('PromptClip_1.2.0_x64_en-US.msi');
    expect(
      fs.readFileSync(path.join(outputDir, 'PromptClip_1.2.0_aarch64.app.tar.gz'), 'utf8')
    ).toBe('tar-arm');
    expect(fs.readFileSync(path.join(outputDir, 'PromptClip_1.2.0_x64.app.tar.gz'), 'utf8')).toBe(
      'tar-x64'
    );
  });

  it('fails fast when any required signature file is missing', () => {
    const workDir = createTempDir();
    const inputDir = path.join(workDir, 'raw-artifacts');
    const outputDir = path.join(workDir, 'release-assets');

    writeFile(path.join(inputDir, 'macos-arm64', 'macos', 'PromptClip.app.tar.gz'), 'tar-arm');

    expect(() =>
      prepareUpdaterRelease({
        inputDir,
        outputDir,
        tag: 'v1.2.0',
        repo: 'wenzisay/prompt-clip-web',
      })
    ).toThrow(/Missing updater signature file/);
  });
});
