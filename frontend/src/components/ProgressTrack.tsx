type Props = {
  percent: number;
  /** Vị trí vạch mốc theo kế hoạch (0-100). Bỏ trống thì không vẽ vạch. */
  pace?: number | null;
  label: string;
};

export default function ProgressTrack({ percent, pace, label }: Props) {
  const p = Math.max(0, Math.min(100, percent));
  return (
    <div
      className="pl-track"
      role="progressbar"
      aria-valuenow={Math.round(p)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <i className="pl-fill" style={{ width: `${p}%` }} />
      {pace != null && pace > 0 && pace < 100 && (
        <i
          className="pl-pace"
          style={{ left: `${pace}%` }}
          title="Mốc dự kiến đến hôm nay"
        />
      )}
    </div>
  );
}
