import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Box,
  TextField,
  Typography,
  Paper,
  Tabs,
  Tab,
  useTheme,
  alpha,
} from '@mui/material';
import type { Components } from 'react-markdown';

const defaultMd = `# عنوان نمونه

متن **پررنگ** و *مورب* و \`کد اینلاین\`.

## لیست
- آیتم اول
- آیتم دوم
- آیتم سوم

## کد
\`\`\`js
function hello() {
  console.log("سلام");
}
\`\`\`

## جدول
| ستون۱ | ستون۲ |
|-------|-------|
| الف    | ب     |
| ج     | د     |
`;

function MarkdownViewer() {
  const [value, setValue] = useState(defaultMd);
  const [tab, setTab] = useState(0);
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const mdComponents: Components = {
    h1: ({ children }) => (
      <Typography variant="h4" component="h1" gutterBottom fontWeight={700} sx={{ mt: 3, mb: 1.5 }}>
        {children}
      </Typography>
    ),
    h2: ({ children }) => (
      <Typography variant="h5" component="h2" gutterBottom fontWeight={700} sx={{ mt: 2.5, mb: 1 }}>
        {children}
      </Typography>
    ),
    h3: ({ children }) => (
      <Typography variant="h6" component="h3" gutterBottom fontWeight={600} sx={{ mt: 2, mb: 0.75 }}>
        {children}
      </Typography>
    ),
    h4: ({ children }) => (
      <Typography variant="subtitle1" component="h4" fontWeight={600} sx={{ mt: 1.5, mb: 0.5 }}>
        {children}
      </Typography>
    ),
    p: ({ children }) => (
      <Typography component="p" variant="body1" paragraph sx={{ lineHeight: 1.8 }}>
        {children}
      </Typography>
    ),
    ul: ({ children }) => (
      <Box component="ul" sx={{ pl: 2.5, my: 1, '& ul': { my: 0.5 } }}>
        {children}
      </Box>
    ),
    ol: ({ children }) => (
      <Box component="ol" sx={{ pl: 2.5, my: 1, '& ol': { my: 0.5 } }}>
        {children}
      </Box>
    ),
    li: ({ children }) => (
      <Typography component="li" variant="body1" sx={{ mb: 0.5, lineHeight: 1.7 }}>
        {children}
      </Typography>
    ),
    blockquote: ({ children }) => (
      <Paper
        component="blockquote"
        variant="outlined"
        sx={{
          borderLeft: 4,
          borderColor: 'primary.main',
          pl: 2,
          py: 0.5,
          my: 1.5,
          bgcolor: alpha(theme.palette.primary.main, 0.04),
        }}
      >
        <Typography component="span" variant="body1" color="text.secondary">
          {children}
        </Typography>
      </Paper>
    ),
    code: ({ className, children, ref: _ref, ...rest }) => {
      const isBlock = className?.startsWith('language-');
      if (isBlock) {
        return (
          <Paper
            component="pre"
            variant="outlined"
            sx={{
              p: 2,
              overflow: 'auto',
              my: 1.5,
              bgcolor: isDark ? alpha(theme.palette.common.white, 0.06) : alpha(theme.palette.common.black, 0.04),
              '& code': { bgcolor: 'transparent', p: 0, fontSize: '0.9rem', fontFamily: 'monospace' },
            }}
          >
            <Box component="code" sx={{ fontFamily: 'ui-monospace, monospace', fontSize: '0.9rem' }}>
              {children}
            </Box>
          </Paper>
        );
      }
      return (
        <Box
          component="code"
          sx={{
            px: 0.75,
            py: 0.25,
            borderRadius: 0.75,
            fontFamily: 'ui-monospace, monospace',
            fontSize: '0.9em',
            bgcolor: isDark ? alpha(theme.palette.common.white, 0.1) : alpha(theme.palette.common.black, 0.08),
          }}
          {...rest}
        >
          {children}
        </Box>
      );
    },
    table: ({ children }) => (
      <Box sx={{ overflow: 'auto', my: 2 }}>
        <Box
          component="table"
          sx={{
            borderCollapse: 'collapse',
            minWidth: 280,
            '& th, & td': {
              border: 1,
              borderColor: 'divider',
              px: 1.5,
              py: 1,
              textAlign: 'right',
            },
            '& th': { bgcolor: alpha(theme.palette.primary.main, 0.08), fontWeight: 600 },
          }}
        >
          {children}
        </Box>
      </Box>
    ),
    thead: ({ children }) => <Box component="thead">{children}</Box>,
    tbody: ({ children }) => <Box component="tbody">{children}</Box>,
    tr: ({ children }) => <Box component="tr">{children}</Box>,
    th: ({ children }) => <Box component="th">{children}</Box>,
    td: ({ children }) => <Box component="td">{children}</Box>,
    a: ({ href, children }) => (
      <Typography
        component="a"
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        sx={{ color: 'primary.main', textDecoration: 'underline', '&:hover': { textDecoration: 'none' } }}
      >
        {children}
      </Typography>
    ),
    hr: () => <Box sx={{ border: 'none', borderTop: 1, borderColor: 'divider', my: 2 }} />,
  };

  return (
    <Box sx={{ maxWidth: 960, mx: 'auto' }}>
      <Typography variant="h5" fontWeight={700} sx={{ mb: 2 }}>
        نمایشگر Markdown
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        محتوای Markdown را در کادر زیر وارد کنید تا به‌صورت فرمت‌شده نمایش داده شود.
      </Typography>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ borderBottom: 1, borderColor: 'divider', mb: 2 }}>
        <Tab label="ویرایش" id="md-tab-0" aria-controls="md-panel-0" />
        <Tab label="پیش‌نمایش" id="md-tab-1" aria-controls="md-panel-1" />
      </Tabs>

      {tab === 0 && (
        <Box id="md-panel-0" role="tabpanel" aria-labelledby="md-tab-0">
          <TextField
            fullWidth
            multiline
            minRows={16}
            maxRows={32}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="متن Markdown را اینجا بنویسید..."
            variant="outlined"
            sx={{
              '& .MuiOutlinedInput-root': {
                fontFamily: 'ui-monospace, monospace',
                fontSize: '0.95rem',
              },
            }}
          />
        </Box>
      )}

      {tab === 1 && (
        <Paper
          id="md-panel-1"
          role="tabpanel"
          aria-labelledby="md-tab-1"
          variant="outlined"
          sx={{ p: 3, minHeight: 320, bgcolor: 'background.paper' }}
        >
          <Box sx={{ '& h1:first-of-type': { mt: 0 }, '& p:first-of-type': { mt: 0 } }}>
            <ReactMarkdown remarkPlugins={[remarkGfm]} components={mdComponents}>
              {value || '_محتوایی وارد نشده._'}
            </ReactMarkdown>
          </Box>
        </Paper>
      )}
    </Box>
  );
}

export default MarkdownViewer;
