import { useState, useCallback } from 'react'
import {
  Box,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Typography,
  Snackbar,
  Alert,
} from '@mui/material'
import { ContentCopy as CopyIcon } from '@mui/icons-material'

export type ReadOnlyJsonPreviewModalProps = {
  open: boolean
  onClose: () => void
  title: string
  /** زیرنویس کوتاه زیر عنوان (اختیاری) */
  subtitle?: string
  /** رشتهٔ JSON از پیش فرمت‌شده (با indent) */
  jsonText: string
}

/**
 * مودال فقط‌خواندنی برای پیش‌نمایش JSON و کپی دستی به کلیپ‌بورد (بدون ویرایش).
 */
export function ReadOnlyJsonPreviewModal({
  open,
  onClose,
  title,
  subtitle,
  jsonText,
}: ReadOnlyJsonPreviewModalProps) {
  const [snack, setSnack] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false,
    message: '',
    severity: 'success',
  })

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(jsonText)
      setSnack({ open: true, message: 'در کلیپ‌بورد کپی شد', severity: 'success' })
    } catch {
      setSnack({ open: true, message: 'کپی ناموفق بود', severity: 'error' })
    }
  }, [jsonText])

  return (
    <>
      <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth dir="rtl">
        <DialogTitle>{title}</DialogTitle>
        <DialogContent dividers>
          {subtitle ? (
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
              {subtitle}
            </Typography>
          ) : null}
          <Box dir="ltr" sx={{ width: '100%', textAlign: 'left' }}>
            <TextField
              fullWidth
              multiline
              value={jsonText}
              InputProps={{
                readOnly: true,
              }}
              minRows={14}
              maxRows={28}
              sx={{
                '& .MuiInputBase-root': {
                  direction: 'ltr',
                },
                '& .MuiInputBase-input': {
                  direction: 'ltr',
                  textAlign: 'left',
                  unicodeBidi: 'plaintext',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                  fontSize: '0.8rem',
                  lineHeight: 1.5,
                },
              }}
            />
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2, gap: 1 }}>
          <Button onClick={onClose} color="inherit">
            بستن
          </Button>
          <Button variant="contained" startIcon={<CopyIcon />} onClick={handleCopy}>
            کپی در کلیپ‌بورد
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={snack.open}
        autoHideDuration={3000}
        onClose={() => setSnack((s) => ({ ...s, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity={snack.severity} onClose={() => setSnack((s) => ({ ...s, open: false }))} sx={{ width: '100%' }}>
          {snack.message}
        </Alert>
      </Snackbar>
    </>
  )
}
