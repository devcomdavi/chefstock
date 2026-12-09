// src/components/ui/ConfirmDialog.tsx
'use client';

import { AlertTriangle } from 'lucide-react';
import Modal from './Modal';
import Button from './Button';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Substitui o window.confirm() nativo por um diálogo no padrão visual do app. */
export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Sim, excluir',
  cancelLabel = 'Cancelar',
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onCancel} title={title} size="sm" busy={loading}>
      <div className="px-5 sm:px-6 py-5">
        <div className="flex gap-3">
          <div className="shrink-0 size-10 rounded-full bg-red-50 text-red-600 flex items-center justify-center">
            <AlertTriangle className="size-5" />
          </div>
          <p className="text-sm text-stone-600 pt-1">{description}</p>
        </div>
        <div className="flex flex-col-reverse sm:flex-row gap-2 mt-6">
          <Button variant="secondary" fullWidth onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button variant="danger" fullWidth onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
