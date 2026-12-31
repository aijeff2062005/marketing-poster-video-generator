import React from 'react';

export function ConfirmDeleteModal({
  title,
  itemName,
  warning,
  confirmLabel = 'Xóa',
  onCancel,
  onConfirm,
}: {
  title: string;
  itemName: string;
  warning?: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 140,
        padding: 16,
      }}
      onClick={onCancel}
    >
      <div
        className="panel"
        style={{ width: 'min(440px, 94vw)', padding: 0, borderRadius: 16, overflow: 'hidden' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="dh row sp"
          style={{ padding: '16px 22px', borderBottom: '1px solid var(--line)' }}
        >
          <h2 style={{ margin: 0, fontSize: 18 }}>{title}</h2>
          <button type="button" className="btn s" onClick={onCancel}>
            Đóng
          </button>
        </div>
        <div style={{ padding: 20 }}>
          <p style={{ margin: 0 }}>
            Xóa <b>{itemName}</b>? Không thể khôi phục sau khi xóa.
          </p>
          {warning && (
            <p className="note bad mts" style={{ marginTop: 12 }}>
              {warning}
            </p>
          )}
        </div>
        <div
          className="df row"
          style={{
            padding: '12px 22px',
            borderTop: '1px solid var(--line)',
            justifyContent: 'flex-end',
            gap: 8,
          }}
        >
          <button type="button" className="btn" onClick={onCancel}>
            Hủy
          </button>
          <button type="button" className="btn dng" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
