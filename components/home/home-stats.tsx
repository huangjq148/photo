import { Library, Image, HardDrive } from "lucide-react";

type HomeStatsProps = {
  albumCount: number;
  photoCount: number;
  storageUsed: string;
  storageLimit: string;
};

function formatStorage(bytes: string): string {
  const num = Number(bytes);
  if (!Number.isFinite(num) || num === 0) return "0 B";
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  if (num < 1024 * 1024 * 1024) return `${(num / (1024 * 1024)).toFixed(1)} MB`;
  return `${(num / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function HomeStats({ albumCount, photoCount, storageUsed, storageLimit }: HomeStatsProps) {
  const stats = [
    {
      Icon: Library,
      label: "相册",
      value: albumCount,
    },
    {
      Icon: Image,
      label: "照片",
      value: photoCount,
    },
    {
      Icon: HardDrive,
      label: "已用空间",
      value: `${formatStorage(storageUsed)} / ${formatStorage(storageLimit)}`,
    },
  ];

  return (
    <dl aria-label="图库统计" className="noir-glass-panel mx-auto flex max-w-5xl flex-wrap gap-x-5 gap-y-2 rounded-xl px-4 py-3 text-xs sm:gap-x-8 sm:text-sm">
      {stats.map(({ Icon, label, value }) => (
        <div key={label} className="flex items-center gap-2">
          <dt className="inline-flex items-center gap-1.5 text-[var(--muted)]">
            <Icon aria-hidden="true" size={15} className="text-[var(--film)]" />
            {label}
          </dt>
          <dd className="font-semibold tabular-nums text-[var(--text)]">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
