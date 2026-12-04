"use client";

import { useCallback, useRef, useState, type FormEvent } from "react";
import { Modal } from "@/components/ui/modal";
import type { AdminUserListItem } from "@/lib/admin/users";
import { formatStorageQuotaInput, parseStorageQuota, type StorageQuotaUnit } from "@/lib/storage/quota";

export function AdminStorageLimitModal({
  user,
  onClose,
  onSaved,
}: {
  user: AdminUserListItem;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState(() => formatStorageQuotaInput(user.storageLimit));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submitting = useRef(false);
  const bytes = parseStorageQuota(draft.amount, draft.unit);
  const requestClose = useCallback(() => {
    if (!submitting.current) onClose();
  }, [onClose]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    if (bytes === null) {
      setError("请输入有效的非负整数，或选用较小的容量数值。");
      return;
    }

    submitting.current = true;
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/users/${user.id}/actions`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storageLimit: bytes.toString() }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        setError(result?.error ?? "保存失败，请重试");
        return;
      }
      onSaved();
    } catch {
      setError("保存失败，请重试");
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  return (
    <Modal open title="设置空间上限" description={user.nickname ? `${user.nickname} · ${user.email}` : user.email} onClose={requestClose}>
      <form className="space-y-4" onSubmit={(event) => void save(event)}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
          <label className="space-y-2 text-sm font-semibold">
            <span>最大空间</span>
            <input
              type="text"
              inputMode="numeric"
              value={draft.amount}
              disabled={saving}
              onChange={(event) => { setDraft({ ...draft, amount: event.target.value }); setError(null); }}
              className="block min-h-11 w-full rounded-lg border border-[var(--border-strong)] bg-black/30 px-3"
            />
          </label>
          <label className="space-y-2 text-sm font-semibold">
            <span>单位</span>
            <select
              value={draft.unit}
              disabled={saving}
              onChange={(event) => { setDraft({ ...draft, unit: event.target.value as StorageQuotaUnit }); setError(null); }}
              className="block min-h-11 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-strong)] px-3"
            >
              <option value="GiB">GiB</option>
              <option value="MiB">MiB</option>
              <option value="B">字节</option>
            </select>
          </label>
        </div>
        <p className="text-sm text-[var(--muted)]" aria-live="polite">
          {bytes !== null && bytes > 0n && bytes < BigInt(user.storageUsed)
            ? "新上限低于已用空间。现有文件会保留，腾出足够空间后可继续上传。"
            : "设为 0 可暂停上传。"}
        </p>
        {error ? <p role="alert" className="text-sm text-[var(--danger)]">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <button type="button" disabled={saving} onClick={requestClose} className="min-h-11 rounded-lg border border-[var(--border-strong)] px-4 text-sm">取消</button>
          <button type="submit" disabled={saving} className="min-h-11 rounded-lg bg-[var(--accent)] px-4 text-sm font-bold text-black disabled:opacity-60">{saving ? "保存中…" : "保存上限"}</button>
        </div>
      </form>
    </Modal>
  );
}
