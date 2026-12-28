import { useRef, useState } from "react";
import { brambleRecipe, BRAMBLE_RECIPE, type BrambleInput, type Profile } from "@emberbound/game-core";
import { session } from "../../game/session";
import { Modal } from "./Common";
import { ItemIcon } from "./icons";
import { gearDifferences } from "../gearModel";
import { number, rarityColor } from "../format";
import "../../styles/workshop.css";

export function BrambleRecipe({profile, compare}: {profile: Profile; compare:(base:string, id:number)=>void}) {
  const [open, show] = useState(false);
  const [choice, select] = useState<number>();
  const [review, setReview] = useState<BrambleInput>();
  const [result, setResult] = useState<number>();
  const [error, fail] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const offer = brambleRecipe(profile,session.content);
  if (!offer) return null;
  const { material, output, options, copies, gold, scrap, reason } = offer;
  const id = choice ?? options.at(-1)?.id;
  const keepId = copies.find(i=>i.id!==id)?.id;
  const valid = !reason && options.some(i=>i.id===id) && !!keepId;
  const close = () => {
    if (pending.current) return;
    if (review) { setReview(undefined); return; }
    show(false); setResult(undefined); select(undefined); fail("");
  };
  async function submit() {
    if (!review || pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      const paid = await session.craftBramble(review);
      if (paid.ok && paid.crafted) setResult(paid.crafted);
      else fail(paid.ok ? "Check your bag." : paid.error);
      setReview(undefined);
    } finally { pending.current=false; setBusy(false); }
  }
  return <>
    <button className="forge-secondary" onClick={()=>show(true)}>Recipes</button>
    {open && <Modal label="Brambleback recipe" className="workshop" onClose={close}>
      <div className="row spread"><h2>{result ? "Crafted" : review ? "Confirm craft" : "Hunt recipe"}</h2>
        <button className="btn" disabled={busy} onClick={close}>{review ? "Back" : "Done"}</button></div>
      <div className="craft-pair">{(result ? [output] : [material,output]).map(piece=>
        <div key={piece.id}>
          <ItemIcon item={piece} icon={piece.icon} size={48} rarityColor={rarityColor(session.content,piece.rarity)} />
          <small>{piece === material ? "Spend" : "Receive · Locked"}</small>
          <strong>{piece.name}</strong>
          <span>{piece.effect?.name}</span>
        </div>)}</div>
      {result ? <button className="btn gold" onClick={()=>compare(output.id,result)}>Compare copy #{result}</button> : <>
        <div className="craft-stats">{gearDifferences(material,output).stats.map(row=>
          <span key={row.key} className={row.delta>0?"gain":"loss"}>{row.value} {row.label}</span>)}</div>
        <details><summary>Ring effects</summary>
          {[material,output].map(piece=><p key={piece.id}><b>{piece.effect?.name}</b> {piece.effect?.description}</p>)}
          <p>Tempo needs two pieces. Crafting leaves your worn gear unchanged.</p>
        </details>
        {review ? <strong>Spend #{review.materialId} · Keep #{review.keepId}</strong> :
          options.length>0 && copies.length>=2 && <label>Spend copy
            <select value={id} onChange={e=>{select(Number(e.target.value));fail("");}}>
              {options.map(copy=><option key={copy.id} value={copy.id}>#{copy.id}</option>)}
            </select></label>}
        <div className="row spread"><span>{gold} Gold</span><span>{scrap} Forge Scrap</span></div>
        {review && <small>After crafting · {number(profile.gold-gold)} Gold · {number((profile.forgeScrap??0)-scrap)} Scrap</small>}
        {reason && <span className="small">{reason}</span>}
        {error && <span role="alert">{error}</span>}
        {review ? <button className="btn gold" disabled={busy || !valid || review.materialId!==id || review.keepId!==keepId}
          onClick={()=>void submit()}>{busy ? "Crafting…" : "Craft and lock"}</button> :
          <button className="btn gold" disabled={!valid} onClick={()=> {
            if (id && keepId) { fail(""); setReview({ version:BRAMBLE_RECIPE.version, materialId:id, keepId, output:output.id }); }
          }}>Review recipe</button>}
      </>}
    </Modal>}
  </>;
}
