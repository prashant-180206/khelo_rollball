// Confirmation dialog. React Native's Alert does not work on web, so the app uses its own.
import React from 'react';
import { Button, Sheet, T } from './kit';

export function Confirm({ visible, title, body, confirmLabel = 'Confirm', tone = 'primary', onConfirm, onCancel }: { visible: boolean; title: string; body?: string; confirmLabel?: string; tone?: 'primary' | 'danger'; onConfirm: () => void; onCancel: () => void }) {
  return (
    <Sheet visible={visible} title={title} onClose={onCancel}
      footer={<><Button label="Cancel" size="lg" style={{ flex: 1 }} onPress={onCancel} /><Button label={confirmLabel} variant={tone} size="lg" style={{ flex: 1 }} onPress={onConfirm} testID="confirm-ok" /></>}>
      {body ? <T muted>{body}</T> : null}
    </Sheet>
  );
}
