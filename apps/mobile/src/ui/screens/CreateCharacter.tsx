import { classScene, MenuBackdrop } from "../components/MenuArt";
import { useEffect, useRef, useState } from "react";
import { session } from "../../game/session";
import { useUi } from "../hooks";
import { SpriteImage } from "../components/icons";
import { actionFailureText } from "./SaveRecovery";
import "../../styles/create-character.css";

const strengths: Record<string, string> = {
  monk: "Heals in combat", mage: "Builds a shield", warrior: "Inflicts Bleed", ranger: "Stacks Poison",
};

export function CreateCharacterScreen({ onOnline }: { onOnline?: () => void }) {
  const content = session.content;
  const classes = content.snapshot.classes.filter((c) => c.tier === 1);
  const [name, setName] = useState("Adventurer");
  const [active, setActive] = useState("monk");
  const [alternate, setAlternate] = useState("mage");
  const [error, setError] = useState<string | null>(null);
  const ui = useUi(), notice = ui.notice;
  const [pending, setPending] = useState(false);
  const [editing, setEditing] = useState<"Active" | "Alternate">("Active");
  const working = useRef(false), mounted = useRef(true), status = useRef<HTMLDivElement>(null);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => { if (error || pending) status.current?.focus(); }, [error, pending]);
  const create = async () => {
    if (working.current || !session.getSnapshot().save.gate.canCreate) return;
    working.current = true; setPending(true); setError(null);
    try {
      const result = await session.createCharacter(name, active, alternate);
      if (mounted.current && result.status !== "created") setError(actionFailureText(result));
    } catch {
      if (mounted.current) setError("Your character could not be created. Check the saved adventure before trying again.");
    } finally { working.current = false; if (mounted.current) setPending(false); }
  };

  const choose = (id: string) => {
    if (editing === "Active") {
      if (id === alternate) setAlternate(active);
      setActive(id);
    } else {
      if (id === active) setActive(alternate);
      setAlternate(id);
    }
  };

  return (
    <div className="create" aria-busy={pending}>
      <div className="logo camp-heading">
        <MenuBackdrop scene="greenfields" />
        <h1 className="brand-title"><img className="brand-wordmark" src="./brand/wordmark-brass@2x.png" width="206" height="84" alt="Wyrdholt: Idle" /></h1>
        {notice && (
          <div className="panel small" style={{ marginTop: 12, textAlign: "left", borderColor: "rgba(234,122,59,0.5)" }}>
            {notice}
          </div>
        )}
      </div>
      <section className="create-name">
        <label className="small muted" htmlFor="hero-name">Character name</label>
        <input
          id="hero-name"
          className="text-input"
          value={name}
          maxLength={16}
          autoComplete="off"
          disabled={pending}
          onChange={(e) => setName(e.target.value)}
        />
      </section>
      <section className="stack create-classes">
        <div className="class-slots" role="group" aria-label="Choose a class to edit" aria-live="polite">
          {(["Active", "Alternate"] as const).map(slot => (
            <button key={slot} type="button" aria-label={`Edit ${slot} class`} aria-pressed={editing === slot}
              aria-describedby={`choice-${slot}`} disabled={pending} onClick={() => setEditing(slot)}>
              <span>{slot}</span>
              <strong id={`choice-${slot}`}>{content.classDef(slot === "Active" ? active : alternate).name}</strong>
            </button>
          ))}
        </div>
        <div className="small class-prompt" id="class-prompt" aria-live="polite">
          {editing === "Active" ? "Choose your starting class" : "Choose a class to switch to later"}
        </div>
        <div className="class-pick" role="group" aria-labelledby="class-prompt">
          {classes.map((c) => {
            const role = c.id === active ? "active" : c.id === alternate ? "alt" : "";
            const selected = c.id === (editing === "Active" ? active : alternate);
            return (
              <button key={c.id} className={`class-option ${role}`} aria-pressed={selected} disabled={pending || !c.implemented} onClick={() => choose(c.id)}>
                <span className="class-art">
                  <MenuBackdrop scene={classScene(c.id)} />
                  <SpriteImage name={c.sprite} portrait />
                </span>
                <b>{c.name}</b>
                <span className="small muted">{c.implemented ? strengths[c.id] ?? c.identity[0] : "Later build"}</span>
                {role && <span className="class-seal">
                  {selected ? <span aria-hidden="true">✓</span> : "Swap"}
                  <span className="sr-only">{role === "active" ? " Active" : " Alternate"}</span>
                </span>}
              </button>
            );
          })}
        </div>
      </section>
      <div ref={status} tabIndex={-1} role={error ? "alert" : "status"} className="small" style={{ color: error ? "#ff8a80" : undefined }}>{pending ? "Creating your character…" : error}</div>
      <button
        className="btn primary block"
        disabled={pending || !ui.save.gate.canCreate}
        onClick={() => void create()}
      >
        Begin in Greenfields
      </button>
      {onOnline && <button className="btn block ghost" disabled={pending} onClick={onOnline}>Log in to restore</button>}
    </div>
  );
}
