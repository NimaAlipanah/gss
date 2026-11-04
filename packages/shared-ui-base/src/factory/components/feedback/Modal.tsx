import type { BaseDialogProps, BaseDialogTitleProps, BaseDialogContentProps, BaseIconButtonProps, ModalProps } from '../../../types';


export function ModalFactory({ 
  BaseDialog,
  BaseDialogTitle,
  BaseDialogContent,
  BaseIconButton,
  CloseIcon
}: { 
  BaseDialog: React.ComponentType<BaseDialogProps>,
  BaseDialogTitle: React.ComponentType<BaseDialogTitleProps>,
  BaseDialogContent: React.ComponentType<BaseDialogContentProps>,
  BaseIconButton: React.ComponentType<BaseIconButtonProps>,
  CloseIcon: React.ReactElement
}) {
  return function Modal({ title, open, onClose, children, paperSx }: ModalProps) {
    return (
      <BaseDialog
        open={open}
        onClose={onClose}
        maxWidth={paperSx ? false : 'sm'}
        fullWidth
        sx={{ '& .MuiDialog-paper': { borderRadius: 2, ...paperSx } }}
      >
        <BaseDialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          {title}
          <BaseIconButton onClick={onClose} aria-label="بستن" size="small" sx={{ position: 'absolute', left: 8, top: 8 }}>
            {CloseIcon}
          </BaseIconButton>
        </BaseDialogTitle>
        <BaseDialogContent dividers>{children}</BaseDialogContent>
      </BaseDialog>
    );
  }

}
