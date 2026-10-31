type Props = {
  value: number;
  sign?: "+" | "−";
  animate?: boolean; // giữ lại cho tương thích, không còn tác dụng
  className?: string;
  hidden?: boolean; // true: che số
  unit?: string; // mặc định ₫
};

const fmt = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 });

export default function Money({
  value,
  sign,
  className = "",
  hidden = false,
  unit = "₫",
}: Props) {
  return (
    <span className={`money ${className}`}>
      {hidden ? (
        <span className="money-mask" role="img" aria-label="Số tiền đã ẩn">
          *** ***
        </span>
      ) : (
        <>
          {sign}
          {fmt.format(Math.round(value))}
        </>
      )}
      <span className="money-unit">{unit}</span>
    </span>
  );
}
