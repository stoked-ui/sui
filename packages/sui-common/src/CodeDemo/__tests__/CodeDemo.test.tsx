import * as React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { CodeDemo, type CodeDemoSnippet } from '../../index';

const snippets: CodeDemoSnippet[] = [
  { language: 'javascript', label: 'JavaScript', code: 'const value = 1;' },
  { language: 'typescript', label: 'TypeScript', code: 'const value: number = 1;' },
];
const stackBlitzUrl = 'https://stackblitz.com/edit/example';
const codeSandboxUrl = 'https://codesandbox.io/p/sandbox/example';
const writeText = jest.fn().mockResolvedValue(undefined);
const clipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

beforeEach(() => {
  writeText.mockClear();
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
});

afterEach(() => {
  if (clipboardDescriptor) {
    Object.defineProperty(navigator, 'clipboard', clipboardDescriptor);
  } else {
    Reflect.deleteProperty(navigator, 'clipboard');
  }
});

async function switchAndCopy() {
  fireEvent.click(screen.getByRole('tab', { name: 'TypeScript' }));
  expect(screen.getByText(snippets[1].code)).toBeVisible();
  expect(screen.queryByText(snippets[0].code)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Copy code' }));
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Code copied'));
  expect(writeText).toHaveBeenCalledWith('const value: number = 1;');
}

it('renders the preview and sandbox links and lets readers show, switch, and copy code', async () => {
  render(
    <CodeDemo
      preview={<button type="button">Example preview</button>}
      snippets={snippets}
      stackBlitzUrl={stackBlitzUrl}
      codeSandboxUrl={codeSandboxUrl}
    />,
  );

  expect(screen.getByRole('button', { name: 'Example preview' })).toBeVisible();
  expect(screen.getByRole('link', { name: /stackblitz/i })).toHaveAttribute('href', stackBlitzUrl);
  expect(screen.getByRole('link', { name: /codesandbox/i })).toHaveAttribute('href', codeSandboxUrl);
  expect(screen.queryByText(snippets[0].code)).toBeNull();

  const toggle = screen.getByRole('button', { name: 'Show code' });
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(toggle);
  expect(screen.getByText(snippets[0].code)).toBeVisible();
  await switchAndCopy();
  fireEvent.click(screen.getByRole('button', { name: 'Hide code' }));
  expect(screen.queryByText(snippets[1].code)).toBeNull();
});

it('shows code immediately and omits demo controls in code-only mode', async () => {
  render(
    <CodeDemo
      codeOnly
      preview={<button type="button">Example preview</button>}
      snippets={snippets}
      stackBlitzUrl={stackBlitzUrl}
      codeSandboxUrl={codeSandboxUrl}
    />,
  );

  expect(screen.getByText(snippets[0].code)).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Example preview' })).toBeNull();
  expect(screen.queryByRole('button', { name: /show|hide code/i })).toBeNull();
  expect(screen.queryByRole('link', { name: /stackblitz/i })).toBeNull();
  expect(screen.queryByRole('link', { name: /codesandbox/i })).toBeNull();
  await switchAndCopy();
});

it('uses code-only mode when no preview is supplied and hides tabs for one snippet', () => {
  render(<CodeDemo snippets={snippets.slice(0, 1)} />);

  expect(screen.getByText(snippets[0].code)).toBeVisible();
  expect(screen.queryByRole('tablist')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Show code' })).toBeNull();
});
