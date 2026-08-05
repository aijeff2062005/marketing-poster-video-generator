import fs from 'fs';
import path from 'path';

const configFileName = process.argv[2];

if (!configFileName) {
  throw new Error('Missing config file argument.');
}

const configPath = path.resolve(configFileName);
if (!fs.existsSync(configPath)) {
  throw new Error(`Config file "${configFileName}" was not found.`);
}

const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
const absoluteTemplatePath = path.resolve(config.templatePath);

if (!fs.existsSync(absoluteTemplatePath)) {
  throw new Error(`Template HTML file "${config.templatePath}" was not found.`);
}

function resolveSoundSrc(sound) {
  const src = sound?.src || '';
  if (!src || src.startsWith('assets/')) {
    return src;
  }

  const sourcePath = path.resolve(src);
  if (!fs.existsSync(sourcePath)) {
    return src;
  }

  const soundDir = path.resolve('assets', 'sounds');
  fs.mkdirSync(soundDir, { recursive: true });

  const soundName = path.basename(sourcePath);
  fs.copyFileSync(sourcePath, path.join(soundDir, soundName));
  return `assets/sounds/${soundName}`;
}

function injectCompositionSize(templateHtml, duration, width, height) {
  return templateHtml.replace(
    /data-composition-id="([^"]+)"([^>]*)/,
    (match, compId, rest) => {
      let next = rest;
      next = next.includes('data-duration=')
        ? next.replace(/data-duration="[^"]+"/, `data-duration="${duration}"`)
        : `${next} data-duration="${duration}"`;
      next = next.includes('data-width=')
        ? next.replace(/data-width="[^"]+"/, `data-width="${width}"`)
        : `${next} data-width="${width}"`;
      next = next.includes('data-height=')
        ? next.replace(/data-height="[^"]+"/, `data-height="${height}"`)
        : `${next} data-height="${height}"`;
      return `data-composition-id="${compId}"${next}`;
    }
  );
}

function injectTemplateTextLayout(templateHtml) {
  const helperPath = path.resolve('assets', 'template-text-layout.js');
  if (!fs.existsSync(helperPath)) {
    return templateHtml;
  }

  const helperScript = fs.readFileSync(helperPath, 'utf-8');
  const inlineHelper = `\n  <script>\n${helperScript}\n  </script>\n`;
  const bootScript = `\n  <script>\n    window.__videoStudioTextLayoutBoot && window.__videoStudioTextLayoutBoot();\n  </script>\n`;

  let nextHtml = templateHtml.replace('</head>', `${inlineHelper}</head>`);
  nextHtml = nextHtml.replace('</body>', `${bootScript}</body>`);
  return nextHtml;
}

let templateHtml = fs.readFileSync(absoluteTemplatePath, 'utf-8');
const duration = config.duration || 5;
const width = config.width || 1080;
const height = config.height || 600;
const soundSrc = resolveSoundSrc(config.sound);
const mockScript = `\n    window.__hyperframes = {\n      getVariables: () => (${JSON.stringify(config.variables || {})})\n    };\n    `;

templateHtml = templateHtml.replace(/<script(?![^>]*\bsrc\b)[^>]*>/i, (match) => `${match}${mockScript}`);
templateHtml = templateHtml.replace(/<html([^>]*)data-composition-variables='[^']*'/, '<html$1');
templateHtml = templateHtml.replace(/<html([^>]*)data-composition-variables="[^"]*"/, '<html$1');

if (soundSrc) {
  const audioTag = `\n  <audio id="audio" src="${soundSrc}" data-start="${config.sound?.start || 0}" data-duration="${config.sound?.duration || 0}" data-track-index="99" data-volume="1"></audio>\n`;
  templateHtml = templateHtml.replace('</body>', `${audioTag}</body>`);
}

templateHtml = templateHtml.replace('<head>', `<head>\n    <!-- config: ${configFileName} -->`);
templateHtml = injectCompositionSize(templateHtml, duration, width, height);
templateHtml = injectTemplateTextLayout(templateHtml);
templateHtml = templateHtml.replace(
  /(html,\s*body\s*\{[^}]+background:)[^;]+(;)/,
  `$1 ${config.hasBackground ? '#000000' : 'transparent'}$2`
);
templateHtml = templateHtml.replace(
  /(html,\s*body\s*\{[^}]+width:)[^;]+(;)/,
  `$1 ${width}px$2`
);
templateHtml = templateHtml.replace(
  /(html,\s*body\s*\{[^}]+height:)[^;]+(;)/,
  `$1 ${height}px$2`
);
templateHtml = templateHtml.replace(
  /<meta\s+name="viewport"\s+content="width=[^"]+"/,
  `<meta name="viewport" content="width=${width}, height=${height}"`
);

fs.writeFileSync(path.resolve('index.html'), templateHtml, 'utf-8');
