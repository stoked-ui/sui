import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { compileFunction } from 'node:vm';

export function checkDocsDemo(root) {
  const rootRequire = createRequire(join(root, 'package.json'));
  const babel = rootRequire('@babel/core');
  const React = rootRequire('react');
  const { renderToStaticMarkup } = rootRequire('react-dom/server');
  const render = React.createElement;
  const passChildren = ({ children }) => children;
  const empty = () => null;

  function compile(relativePath, fixtures) {
    const filename = join(root, relativePath);
    const { code } = babel.transformFileSync(filename, {
      configFile: join(root, 'babel.config.js'),
      envName: 'node',
    });
    const fileRequire = createRequire(filename);
    const exports = {};
    const load = compileFunction(code, ['exports', 'require'], { filename });
    load(exports, (id) => (Object.hasOwn(fixtures, id) ? fixtures[id] : fileRequire(id)));
    return exports.default;
  }

  const collectionPath = 'docs/data/media/docs/media-viewer/MediaViewerCollection.js';
  const Collection = compile(collectionPath, { '@stoked-ui/media': { MediaViewer: empty } });

  // Keep the existing wrapper and collection real while replacing the Next.js contexts,
  // code editor, iframe, and lazy client toolbar boundary for this isolated render.
  const toolbar = ({ codeOpen, onCodeOpenChange }) =>
    render('button', { type: 'button', onClick: onCodeOpenChange }, codeOpen ? 'Hide code' : 'Show code');
  const styled = (tag) => () => ({ children, id }) =>
    typeof tag === 'string' ? render(tag, { id }, children) : render(tag, { id }, children);
  const Demo = compile('docs/src/modules/components/Demo.js', {
    react: { ...React, lazy: () => toolbar },
    'next/router': { useRouter: () => ({ asPath: '/media/docs/media-viewer' }) },
    '@mui/material/styles': { styled },
    '@mui/joy/styles': { styled },
    '@mui/material/NoSsr': passChildren,
    '@mui/material/Collapse': ({ in: open, children }) => (open ? children : null),
    'docs/src/modules/components/HighlightedCode': empty,
    'docs/src/modules/components/DemoSandbox': passChildren,
    'docs/src/modules/components/ReactRunner': empty,
    'docs/src/modules/components/DemoEditor': empty,
    'docs/src/modules/components/DemoEditorError': empty,
    'docs/src/modules/components/AdCarbon': { AdCarbonInline: empty },
    'docs/src/modules/components/DemoToolbarRoot': passChildren,
    'docs/src/modules/utils/helpers': { pathnameToLanguage: (canonicalAs) => ({ canonicalAs }) },
    'docs/src/modules/utils/codeVariant': { useCodeVariant: () => 'JS' },
    'docs/src/modules/utils/codeStylingSolution': { useCodeStyling: () => 'SYSTEM' },
    'docs/src/modules/utils/stylingSolutionMapping': {},
    'docs/src/modules/constants': { CODE_VARIANTS: { JS: 'JS' }, CODE_STYLING: { SYSTEM: 'SYSTEM' } },
    '@stoked-ui/docs/i18n': { useUserLanguage: () => 'en', useTranslate: () => (key) => key },
    '@stoked-ui/docs/branding': { BrandingProvider: passChildren },
  });

  const markup = renderToStaticMarkup(
    render(Demo, {
      demo: { js: Collection, raw: '' },
      demoOptions: { demo: 'MediaViewerCollection.js' },
      disableAd: true,
      githubLocation: collectionPath,
    }),
  );
  assert.match(markup, /Opening scene/);
  assert.match(markup, /Storyboard frame/);
  assert.match(markup, /<button[^>]*>Show code<\/button>/);
  return 0;
}
