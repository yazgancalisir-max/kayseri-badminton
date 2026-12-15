import AthleteView from '../AthleteView'

export default function AthleteDetail({ id, back }) {
  return (
    <>
      <button className="link" onClick={back} style={{ marginBottom: 12 }}>← Tüm sporcular</button>
      <AthleteView id={id} coach />
    </>
  )
}
