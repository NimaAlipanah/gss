import type { LoginRequiredPageProps } from '../../types';


export function LoginRequiredPageFactory({ Box, Typography, Button, LoginIcon }: any) {
  return (function LoginRequiredPage({ loginHref, message = 'برای ادامه وارد شوید.' }: LoginRequiredPageProps) {
    return (
      <Box
        sx={{
          position: 'fixed',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          bgcolor: 'background.default',
          px: 2,
        }}
      >
        <Typography variant="h6" color="text.primary" sx={{ mb: 2, textAlign: 'center' }}>
          {message}
        </Typography>
        <Button
          component="a"
          href={loginHref}
          variant="contained"
          startIcon={<LoginIcon />}
          size="large"
          aria-label="ورود"
        >
          ورود
        </Button>
      </Box>
    );
  });

}

