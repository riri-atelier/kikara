import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { generateIcons } from './icons.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const DIST = join(ROOT, 'dist');
const SRC = join(ROOT, 'src');

const baseManifest = JSON.parse(readFileSync(join(SRC, 'manifest.base.json'), 'utf8'));
const VERSION = baseManifest.version;

const argTarget = process.argv.find((a) => a.startsWith('--target='));
const targets = argTarget
  ? [argTarget.split('=')[1]]
  : ['chrome', 'firefox', 'thunderbird'];

function copyOrGenerateIcons(outIconsDir) {
  const srcIconsDir = join(SRC, 'icons');
  const sizes = [16, 32, 48, 128];
  const allExist = sizes.every((s) => existsSync(join(srcIconsDir, `icon${s}.png`)));
  if (allExist) {
    mkdirSync(outIconsDir, { recursive: true });
    for (const s of sizes) {
      copyFileSync(join(srcIconsDir, `icon${s}.png`), join(outIconsDir, `icon${s}.png`));
    }
    return;
  }
  generateIcons(outIconsDir);
}

function packageArchive(sourceDir, archiveName) {
  const outPath = join(DIST, archiveName);
  rmSync(outPath, { force: true });
  try {
    execFileSync('zip', ['-qr', outPath, '.'], { cwd: sourceDir });
    console.log(`Packaged: dist/${archiveName}`);
  } catch {
    console.warn(`zip command not available; skipped ${archiveName}`);
  }
}

function buildBrowserManifest(target) {
  const manifest = structuredClone(baseManifest);
  if (target === 'firefox') {
    manifest.browser_specific_settings = {
      gecko: {
        id: 'kikara@riri-atelier.dev',
        strict_min_version: '109.0',
        data_collection_permissions: {
          required: ['none'],
        },
      },
    };
  }
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

function buildThunderbirdManifest() {
  const tb = {
    manifest_version: 3,
    name: 'Kikara（キカラ）— 送信前の曜日ズレ・不適切語ポカヨケ',
    short_name: 'Kikara',
    version: VERSION,
    description:
      '問題がなければ完全無音。日付と曜日のズレ・ありえない日付・不適切語やNGワードがあるときだけ、送信前に確認ウィンドウでそっと知らせる 100% ローカル動作のポカヨケです。',
    permissions: ['compose', 'storage'],
    icons: baseManifest.icons,
    background: {
      scripts: ['background.js'],
    },
    action: {
      default_title: 'Kikara 設定',
      default_popup: 'popup.html',
      default_icon: baseManifest.action.default_icon,
    },
    compose_action: {
      default_title: 'Kikara 設定',
      default_popup: 'popup.html',
      default_icon: baseManifest.action.default_icon,
    },
    browser_specific_settings: {
      gecko: {
        id: 'kikara-tb@riri-atelier.dev',
        strict_min_version: '128.0',
      },
    },
  };
  return `${JSON.stringify(tb, null, 2)}\n`;
}

async function buildBrowserTarget(target) {
  const outDir = join(DIST, target);
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });

  await build({
    entryPoints: {
      content: join(SRC, 'content', 'index.ts'),
      popup: join(SRC, 'popup', 'popup.ts'),
    },
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: target === 'firefox' ? ['firefox109'] : ['chrome114'],
    outdir: outDir,
    minify: false,
    sourcemap: false,
    logLevel: 'info',
  });

  writeFileSync(join(outDir, 'manifest.json'), buildBrowserManifest(target), 'utf8');
  copyFileSync(join(SRC, 'popup', 'popup.html'), join(outDir, 'popup.html'));
  copyFileSync(join(SRC, 'popup', 'popup.css'), join(outDir, 'popup.css'));
  copyOrGenerateIcons(join(outDir, 'icons'));

  packageArchive(outDir, `kikara-${target}-v${VERSION}.zip`);
}

async function buildThunderbirdTarget() {
  const outDir = join(DIST, 'thunderbird');
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });

  await build({
    entryPoints: {
      background: join(SRC, 'thunderbird', 'background.ts'),
      confirm: join(SRC, 'thunderbird', 'confirm.ts'),
      popup: join(SRC, 'popup', 'popup.ts'),
    },
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: ['firefox128'],
    outdir: outDir,
    minify: false,
    sourcemap: false,
    logLevel: 'info',
  });

  writeFileSync(join(outDir, 'manifest.json'), buildThunderbirdManifest(), 'utf8');
  copyFileSync(join(SRC, 'popup', 'popup.html'), join(outDir, 'popup.html'));
  copyFileSync(join(SRC, 'popup', 'popup.css'), join(outDir, 'popup.css'));
  copyFileSync(join(SRC, 'thunderbird', 'confirm.html'), join(outDir, 'confirm.html'));
  copyFileSync(join(SRC, 'thunderbird', 'confirm.css'), join(outDir, 'confirm.css'));
  copyOrGenerateIcons(join(outDir, 'icons'));

  packageArchive(outDir, `kikara-thunderbird-v${VERSION}.xpi`);
}

async function buildDemo() {
  const demoOut = join(DIST, 'demo');
  mkdirSync(demoOut, { recursive: true });
  await build({
    entryPoints: {
      content: join(SRC, 'content', 'index.ts'),
    },
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: ['es2022'],
    outdir: demoOut,
    minify: false,
  });
  const html = readFileSync(join(ROOT, 'demo', 'playground.html'), 'utf8');
  const contentJs = readFileSync(join(demoOut, 'content.js'), 'utf8').replace(
    /<\/script>/gi,
    '<\\/script>'
  );
  const inlinedHtml = html.replace(
    '<script src="./content.js"></script>',
    () => `<script>\n${contentJs}\n</script>`
  );
  writeFileSync(join(demoOut, 'playground.html'), inlinedHtml, 'utf8');
}

async function main() {
  for (const t of targets) {
    if (t === 'chrome' || t === 'firefox') {
      await buildBrowserTarget(t);
    } else if (t === 'thunderbird') {
      await buildThunderbirdTarget();
    } else {
      throw new Error(`Unknown target: ${t}`);
    }
  }
  await buildDemo();
  console.log(`Built Kikara v${VERSION}: ${targets.join(', ')} + demo`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
