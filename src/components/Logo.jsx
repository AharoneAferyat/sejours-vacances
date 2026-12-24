// Logo Wagon 9 : le mot + le numéro sur une plaque de voiture
export default function Logo({ size = 34, color = '#fff' }) {
  return (
    <span className="q9-logo" role="img" aria-label="Wagon 9" style={{ fontSize: size, color }}>
      <span aria-hidden="true">Wagon</span><b aria-hidden="true">9</b>
    </span>
  )
}
