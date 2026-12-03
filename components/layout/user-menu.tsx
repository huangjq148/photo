import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useCallback } from "react";
import { Shield } from "lucide-react";

type CurrentUser = {
  id: string;
  email: string;
  nickname: string;
  storageUsed: string;
  storageLimit: string;
};

export function UserMenu() {
  const router = useRouter();
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function load() {
      const response = await fetch("/api/users/me");
      if (!response.ok) {
        if (mounted) {
          setUser(null);
          setLoading(false);
        }
        return;
      }
      const json = await response.json();
      if (mounted) {
        setUser(json.data);
        setLoading(false);
      }
    }

    void load();

    return () => {
      mounted = false;
    };
  }, []);

  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState(false);

  const logout = useCallback(async () => {
    setLoggingOut(true);
    setLogoutError(false);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } catch {
      setLogoutError(true);
    } finally {
      setLoggingOut(false);
    }
  }, [router]);

  if (!user) {
    if (loading) {
      return (
        <>
          <div className="inline-flex h-[50px] w-20 items-center justify-center rounded-xl noir-glass-chip p-1 lg:hidden" aria-hidden="true" />
          <div className="hidden h-10 w-20 rounded-lg noir-glass-chip lg:block" aria-hidden="true" />
        </>
      );
    }

    return (
      <>
        <Link
          href="/login"
          className="inline-flex h-[50px] items-center rounded-xl noir-glass-panel p-1 text-sm font-medium text-[var(--text)] transition hover:border-[var(--border-strong)] lg:hidden"
        >
          <span className="inline-flex h-[40px] items-center rounded-lg noir-glass-chip px-3.5">
            登录
          </span>
        </Link>
        <Link
          href="/login"
          className="hidden min-h-10 items-center rounded-lg noir-glass-panel-strong px-3.5 py-2 text-sm font-medium text-[var(--text)] transition hover:border-[var(--border-strong)] lg:inline-flex"
        >
          登录
        </Link>
      </>
    );
  }

  return (
    <>
      <Link
        href="/account/security"
        className="inline-flex min-h-[50px] max-w-[11rem] items-center gap-2 rounded-xl noir-glass-panel px-3 text-sm font-medium text-[var(--text)] transition active:bg-white/[0.06] lg:hidden"
        aria-label={`${user.nickname}，账号与安全`}
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg noir-glass-chip">
          <Shield size={17} aria-hidden="true" />
        </span>
        <span className="truncate">{user.nickname}</span>
      </Link>
      <div className="hidden items-center gap-3 rounded-lg noir-glass-panel px-3 py-2 lg:flex">
        <div className="hidden min-w-0 max-w-48 text-right leading-tight sm:block">
          <p className="truncate text-sm font-medium text-[var(--text)]" title={user.nickname}>{user.nickname}</p>
          <p className="truncate text-xs text-[var(--muted)]" title={user.email}>{user.email}</p>
        </div>
        <Link
          href="/account/security"
          className="inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-sm font-medium text-[var(--muted)] transition hover:bg-white/[0.08] hover:text-[var(--text)]"
        >
          <Shield size={14} />
          安全
        </Link>
        <button
          type="button"
          onClick={logout}
          disabled={loggingOut}
          className="rounded-md px-3 py-1.5 text-sm font-medium transition hover:bg-white/[0.08] disabled:opacity-60"
        >
          <span className={logoutError ? "text-[var(--danger)]" : "text-[var(--muted)]"}>
            {loggingOut ? "退出中…" : logoutError ? "退出失败，重试" : "退出"}
          </span>
        </button>
      </div>
    </>
  );
}
