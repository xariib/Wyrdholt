import { useState } from "react";
import { session, type SaveIntent } from "../../game/session";
import { Modal } from "../components/Common";
import { NavIcon } from "../components/icons";
import { actionFailureText } from "./SaveRecovery";

export function ResetSave({ name, onReset }: { name: string; onReset: () => void }) {
  const [intent, setIntent] = useState<SaveIntent | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  function review() {
    const result = session.prepareReset();
    setError(result.status === "ready" ? "" : actionFailureText(result));
    if (result.status === "ready") setIntent(result.intent);
  }

  async function confirm(resetIntent: SaveIntent) {
    setDeleting(true);
    setError("");
    try {
      const result = await session.resetSave(resetIntent);
      if (result.status === "reset") onReset();
      else setError(actionFailureText(result));
    } catch {
      setError("The save could not be reset. Check your saved adventure before trying again.");
    } finally {
      setDeleting(false);
      setIntent(null);
    }
  }

  return <section className="stack" aria-label="Local save">
    <button className="btn block ghost reset-entry" onClick={review}><NavIcon name="reset" />Reset save</button>
    {error && <p className="small" role="alert">{error}</p>}
    {intent && <Modal label="Reset local save" onClose={deleting ? undefined : () => setIntent(null)}>
      <div className="stack">
        <h2>Reset local save?</h2>
        <p>This permanently deletes {name}, all progress, and the local backup on this device.</p>
        <button className="btn block" disabled={deleting} onClick={() => setIntent(null)}>Cancel</button>
        <button className="btn block delete-save" disabled={deleting} onClick={() => void confirm(intent)}>
          {deleting ? "Resetting…" : "Delete character and save"}
        </button>
      </div>
    </Modal>}
  </section>;
}
