type Props = { id?: string; value: string; onChange: (digits: string) => void };

export default function MoneyInput({ id, value, onChange }: Props) {
  const shown = value ? Number(value).toLocaleString("vi-VN") : "";
  return (
    <input
      id={id}
      className="pg-input num"
      inputMode="numeric"
      autoComplete="off"
      placeholder="0"
      value={shown}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 12))}
    />
  );
}
