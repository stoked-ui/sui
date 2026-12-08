import * as React from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';

export interface CodeDemoSnippet {
  language: string;
  label?: string;
  code: string;
}

export interface CodeDemoProps {
  /** Each snippet must have a distinct language. */
  snippets: readonly CodeDemoSnippet[];
  preview?: React.ReactNode;
  codeOnly?: boolean;
  stackBlitzUrl?: string;
  codeSandboxUrl?: string;
}

export function CodeDemo({
  snippets,
  preview,
  codeOnly = false,
  stackBlitzUrl,
  codeSandboxUrl,
}: CodeDemoProps) {
  const id = React.useId();
  const [codeOpen, setCodeOpen] = React.useState(false);
  const [language, setLanguage] = React.useState<string>();
  const [copyResult, setCopyResult] = React.useState<{
    snippet: CodeDemoSnippet;
    message: string;
  }>();

  const activeSnippet = snippets.find((snippet) => snippet.language === language) ?? snippets[0];
  const hasPreview = !codeOnly && preview != null && typeof preview !== 'boolean';
  const showCode = !hasPreview || codeOpen;
  const showTabs = snippets.length > 1;
  const sourceId = `${id}-source`;

  if (!hasPreview && !activeSnippet) {
    return null;
  }

  async function copyCode(snippet: CodeDemoSnippet) {
    try {
      await navigator.clipboard.writeText(snippet.code);
      setCopyResult({ snippet, message: 'Code copied' });
    } catch {
      setCopyResult({ snippet, message: 'Could not copy code' });
    }
  }

  return (
    <Paper variant="outlined" sx={{ minWidth: 0, overflow: 'hidden' }}>
      {hasPreview && (
        <>
          <Box sx={{ p: { xs: 2, sm: 3 }, bgcolor: 'action.hover' }}>{preview}</Box>
          {(activeSnippet || stackBlitzUrl || codeSandboxUrl) && (
            <Stack
              direction="row"
              useFlexGap
              sx={{
                gap: 0.5,
                flexWrap: 'wrap',
                justifyContent: 'flex-end',
                p: 1,
                borderTop: 1,
                borderColor: 'divider',
              }}
            >
              {activeSnippet && (
                <Button
                  size="small"
                  aria-expanded={codeOpen}
                  aria-controls={sourceId}
                  onClick={() => {
                    setCodeOpen(!codeOpen);
                    setCopyResult(undefined);
                  }}
                >
                  {codeOpen ? 'Hide code' : 'Show code'}
                </Button>
              )}
              {stackBlitzUrl && (
                <Button size="small" href={stackBlitzUrl} target="_blank" rel="noopener noreferrer">
                  StackBlitz
                </Button>
              )}
              {codeSandboxUrl && (
                <Button size="small" href={codeSandboxUrl} target="_blank" rel="noopener noreferrer">
                  CodeSandbox
                </Button>
              )}
            </Stack>
          )}
        </>
      )}
      {activeSnippet && (
        <Box id={sourceId} hidden={!showCode}>
          {showCode && (
            <>
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 1,
                  px: 1,
                  borderTop: hasPreview ? 1 : 0,
                  borderBottom: 1,
                  borderColor: 'divider',
                }}
              >
                {showTabs ? (
                  <Tabs
                    aria-label="Code language"
                    value={activeSnippet.language}
                    onChange={(_event, nextLanguage: string) => {
                      setLanguage(nextLanguage);
                      setCopyResult(undefined);
                    }}
                    variant="scrollable"
                    scrollButtons="auto"
                    sx={{ minWidth: 0, flex: 1 }}
                  >
                    {snippets.map((snippet, index) => (
                      <Tab
                        key={snippet.language}
                        id={`${id}-tab-${index}`}
                        aria-controls={`${id}-panel-${index}`}
                        label={snippet.label ?? snippet.language}
                        value={snippet.language}
                      />
                    ))}
                  </Tabs>
                ) : (
                  <Typography variant="body2" color="text.secondary" sx={{ px: 1 }}>
                    {activeSnippet.label ?? activeSnippet.language}
                  </Typography>
                )}
                <Button
                  size="small"
                  aria-label="Copy code"
                  sx={{ whiteSpace: 'nowrap' }}
                  onClick={() => copyCode(activeSnippet)}
                >
                  {copyResult?.snippet === activeSnippet && copyResult.message === 'Code copied'
                    ? 'Copied'
                    : 'Copy'}
                </Button>
                <Box
                  role="status"
                  sx={{ position: 'absolute', width: '1px', height: '1px', clipPath: 'inset(50%)' }}
                >
                  {copyResult?.snippet === activeSnippet ? copyResult.message : ''}
                </Box>
              </Box>
              {snippets.map((snippet, index) => (
                <Box
                  key={snippet.language}
                  id={`${id}-panel-${index}`}
                  role={showTabs ? 'tabpanel' : undefined}
                  aria-labelledby={showTabs ? `${id}-tab-${index}` : undefined}
                  hidden={snippet !== activeSnippet}
                >
                  {snippet === activeSnippet && (
                    <Box
                      component="pre"
                      tabIndex={0}
                      sx={{ m: 0, p: 2, overflowX: 'auto', fontSize: '0.875rem', lineHeight: 1.6 }}
                    >
                      <code className={`language-${snippet.language}`}>{snippet.code}</code>
                    </Box>
                  )}
                </Box>
              ))}
            </>
          )}
        </Box>
      )}
    </Paper>
  );
}
