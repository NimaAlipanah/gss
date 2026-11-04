import { Box, Typography } from '@mui/material';

interface PlaceholderProps {
  title: string;
  path?: string;
}

export function Placeholder({ title, path }: PlaceholderProps) {
  return (
    <Box sx={{ maxWidth: 672 }}>
      <Typography variant="h5" fontWeight={600} sx={{ mb: 1 }}>
        {title}
      </Typography>
      {path && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          مسیر: <Box component="code" sx={{ bgcolor: 'action.hover', px: 0.5, borderRadius: 0.5 }}>{path}</Box>
        </Typography>
      )}
      <Typography color="text.secondary">
        میکروفرانت این بخش هنوز پیاده‌سازی نشده است. پس از اضافه شدن فرانت مربوطه، محتوا اینجا نمایش داده می‌شود.
      </Typography>
    </Box>
  );
}
