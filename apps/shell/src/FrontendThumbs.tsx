import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Box, Typography, TextField, Grid } from '@mui/material';
import { shellRoutesForNavigation, type ShellRoute } from './routes';
import { getFrontendUrl } from './frontendUrls';

const cardSx = {
  display: 'flex',
  flexDirection: 'column' as const,
  alignItems: 'center',
  justifyContent: 'center',
  gap: 1.5,
  p: 3,
  borderRadius: 2,
  border: 1,
  borderColor: 'divider',
  bgcolor: 'background.paper',
  textDecoration: 'none',
  color: 'text.primary',
  transition: 'all 0.2s',
  '&:hover': {
    borderColor: 'primary.light',
    boxShadow: 2,
  },
  '&:focus-visible': {
    outline: '2px solid',
    outlineColor: 'primary.main',
  },
};

function ThumbCard({ route }: { route: ShellRoute }) {
  const content = (
    <>
      <span className="material-icons" style={{ fontSize: 40, color: 'inherit' }}>{route.icon}</span>
      <Typography variant="body2" fontWeight={500} textAlign="center">
        {route.label}
      </Typography>
    </>
  );
  if (route.href) {
    const url = getFrontendUrl(route.href) ?? route.href;
    return (
      <Box
        component="a"
        href={url}
        sx={cardSx}
      >
        {content}
      </Box>
    );
  }
  return (
    <Box component={Link} to={route.path ?? '/'} sx={cardSx}>
      {content}
    </Box>
  );
}

export function FrontendThumbs() {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const routes = shellRoutesForNavigation();
    if (!q) return routes;
    return routes.filter((r) => r.label.toLowerCase().includes(q));
  }, [search]);

  return (
    <Box>
      <Typography variant="h5" fontWeight={600} sx={{ mb: 2 }}>
        فرانت‌ها
      </Typography>
      <Box sx={{ mb: 3 }}>
        <TextField
          id="shell-search"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="جستجو با عنوان فرانت..."
          size="small"
          fullWidth
          sx={{ maxWidth: 448 }}
          inputProps={{ 'aria-label': 'جستجو بر اساس عنوان فرانت' }}
        />
      </Box>
      <Grid container spacing={2} sx={{ maxWidth: 1200 }}>
        {filtered.map((r) => (
          <Grid item xs={6} sm={4} md={3} lg={2} key={r.path ?? r.href}>
            <ThumbCard route={r} />
          </Grid>
        ))}
      </Grid>
      {filtered.length === 0 && (
        <Typography color="text.secondary">هیچ فرانتی با این عنوان یافت نشد.</Typography>
      )}
    </Box>
  );
}
