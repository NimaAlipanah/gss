import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  /** اگر `false` برگرداند، مودال باز می‌ماند (مثلاً خطای اعتبارسنجی/store). */
  onConfirm: () => boolean | void | Promise<boolean | void>;
  onClose: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = "تأیید",
  cancelLabel = "انصراف",
  danger,
  onConfirm,
  onClose,
}: ConfirmModalProps) {
  return (
    <Modal
      open={open}
      title={title}
      description={description}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={danger ? "danger" : "default"}
            onClick={() => {
              void (async () => {
                const result = await onConfirm();
                if (result !== false) onClose();
              })();
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <p className="text-sm leading-7 text-muted">
        این اقدام بر وضعیت پرونده یا داده‌های سامانه اثرگذار است. در صورت اطمینان، تأیید نمایید.
      </p>
    </Modal>
  );
}
