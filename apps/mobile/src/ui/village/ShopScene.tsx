import { LanternSprite, type SpiritId } from "./VillageCompanion";

// Bespoke backdrops for the well and the still. Keep the central 40 units
// clear at narrow phone widths so the lantern and its silhouette read first.
function Still() {
  return <>
    <path fill="#191c29" d="M0 0h44v42H0zM116 0h44v42h-44z"/>
    {[0, 116].map(x => <g key={x} transform={`translate(${x})`}>
      <path fill="#382834" d="M1 0h2v40H1zm8 0h3v40H9zm10 0h2v40h-2zm10 0h3v40h-3zm9 0h3v40h-3z"/>
      {[0, 15].map(y => <g key={y} transform={`translate(0 ${y})`}>
        <path fill="#67403c" d="M0 14h44v3H0z"/>
        <path fill="#956945" d="M2 14h36v1H2zM9 17h3v2H9zm26 0h2v2h-2z"/>
        <path fill="#4a6565" d="M14 5h4v4h2v5h-8V9h2zm14 3h6v6h-6z"/>
        <path fill="#ad7550" d="M13 5h6v1h-6zM28 7h6v1h-6zM22 6h3v3h1v5h-5V9h1z"/>
        <path fill="#a5ccbd" d="M13 9h2v2h-2zm16 0h1v2h-1zm-6-2h1v2h-1z"/>
      </g>)}
    </g>)}
    {[48, 105].map(x => <g key={x} transform={`translate(${x})`}>
      <path fill="#ac805a" d="M3 0h1v8H3zM0 8h7v2H0z"/>
      <path fill="#445e50" d="M1 10h6v2h2v3h2v5H9v-2H7v6H5v-6H3v4H1v-5h-3v-4h3z"/>
      <path fill="#89935d" d="M1 11h2v3H1zM4 13h2v5H4zm4 1h1v3H8z"/>
    </g>)}
    <path fill="#271f2d" d="M0 36h27v1h15v-1h78v1h18v-1h22v16H0z"/>
    <path fill="#62403a" d="M0 38h160v4H0zm12 6h138v3H12z"/>
    <path fill="#a06c45" d="M16 38h123v1H16zm8 3h18v1H24zm92 4h26v1h-26z"/>
    <path fill="#4e2c34" d="M44 38h74v3h9v10H30V41h14z"/>
    <path fill="#a26c49" d="M44 39h73v1H44zM33 44h3v3h-3zm88 0h3v3h-3z"/>
  </>;
}

function Grove() {
  return <>
    <path fill="#304749" d="M0 0h10v22h4v-9h9v8h6v-8h6v-4h6v19h8v-6h5v9h5v7h42v-9h4v-5h7v-9h4V6h6v7h6v16h8v-7h4V11h6v9h7V0h7v48H0z"/>
    <path fill="#181e2a" d="M0 0h56v3h-9v3h-9v3h-5v5h-6v15h3v4h5v3h10v4h73v-4h7v-3h4V18h-4v-5h-4v-3h-8V7h-5V0h52v52H0z"/>
    <path fill="#3c3b39" d="M12 0h13v6h-5v12h3v9h-4v4H8v-6h6zm128 0h12v28h-5v-7h-2v-6h-4V9h-4V4h3z"/>
    <path fill="#546547" d="M7 1h19v3h6v1H20v4h-5V6H7zM34 0h10v3h-5v2h-5zM116 1h24v4h-6v3h-9V6h-4V4h-5z"/>
    <path fill="#415343" d="M14 38h6v-6h5v2h2v3h6v-6h3v3h3v3h5v6H14zm104 0h7v-5h3v-4h3v6h5v-2h4v-3h3v4h5v7h-30z"/>
    <path fill="#283a42" d="M0 43h160v9H0z"/>
    <path fill="#53797a" d="M12 44h21v1H12zm22 5h14v1H34zm72-2h15v1h-15zm20-3h14v1h-14z"/>
    <path fill="#e1c47b" d="M42 13h2v2h-2zm75 9h2v2h-2zM32 26h1v1h-1zm17 4h1v1h-1zm59-18h1v1h-1zm22 8h1v1h-1z"/>
  </>;
}

export function ShopScene({ id }: { id: SpiritId | "tonic" }) {
  return <div className="village-still" data-still={id === "tonic"} aria-hidden="true">
    <svg viewBox="0 0 160 52" preserveAspectRatio="none" shapeRendering="crispEdges">
      {id === "tonic" ? <Still/> : <Grove/>}
      <path fill="#171820" d="M51 40h58v3h5v4H46v-4h5z"/>
      <path fill="#535464" d="M54 38h52v2h5v4H49v-4h5z"/>
      <path fill="#94968a" d="M55 38h51v2H55zm-4 2h58v1H51z"/>
      <path fill="#373241" d="M57 40h1v2h2v2h-2v-1h-1zm42 1h2v3h-2zM67 39h26v2H67z"/>
      <path fill="#dbb56a" d="M74 43h4v1h-4zm8 0h4v1h-4zm-3-1h2v3h-2z"/>
    </svg>
    <LanternSprite key={id} id={id}/>
  </div>;
}
