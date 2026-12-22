// Logo Quai 9 : le mot + le numéro sur un panneau de quai
export default function Logo({ size = 34, color = '#fff' }) {
  return (
    <span className="q9-logo" role="img" aria-label="Quai 9" style={{ fontSize: size, color }}>
      <span aria-hidden="true">Quai</span><b aria-hidden="true">9</b>
    </span>
  )
}
