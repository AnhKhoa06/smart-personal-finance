import bg from "../assets/auth-bg.jpg";

export default function AuthArt() {
  return (
    <aside
      className="auth-art"
      aria-hidden="true"
      style={{ backgroundImage: `url(${bg})` }}
    >
      <div className="auth-copy">
        <h2>
          Chi tiêu rõ ràng,
          <br />
          lớn dần từng ngày.
        </h2>
        <p>Ghi lại thu chi mỗi ngày và biết mình còn được chi bao nhiêu.</p>
      </div>
    </aside>
  );
}
