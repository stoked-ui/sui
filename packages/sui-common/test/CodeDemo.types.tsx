import * as React from 'react';
import { CodeDemo, type CodeDemoProps, type CodeDemoSnippet } from '../src/index';

const snippet: CodeDemoSnippet = { language: 'html', code: '<button>Run</button>' };
const props: CodeDemoProps = { snippets: [snippet], preview: <button type="button">Run</button> };

export const preview = <CodeDemo {...props} />;
export const codeOnly = <CodeDemo snippets={[snippet]} codeOnly />;
