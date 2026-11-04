import {
  Dialog,
  DialogTitle,
  DialogContent,
  IconButton,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';

export interface ModalProps {
  title: string;
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /** استایل اضافی برای کاغذ دیالوگ (مثلاً maxWidth برای عرض بیشتر) */
  paperSx?: object;
}

export function Modal({ title, open, onClose, children, paperSx }: ModalProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth={paperSx ? false : 'sm'}
      fullWidth
      sx={{ '& .MuiDialog-paper': { borderRadius: 2, ...paperSx } }}
    >
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        {title}
        <IconButton onClick={onClose} aria-label="بستن" size="small" sx={{ position: 'absolute', left: 8, top: 8 }}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>{children}</DialogContent>
    </Dialog>
  );
}
