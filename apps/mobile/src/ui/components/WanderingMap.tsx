import { useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { quietCombat, watchMotion } from "../../platform/combatMotion";
import "../../styles/wandering-map.css";

interface Stop { kind: string; label: string; id: string }
interface Props {
  rows: readonly (readonly Stop[])[];
  visited: readonly string[];
  onChoose: (id: string) => void;
  disabled?: boolean;
}

// 18 × 18 cels in signs.png, drawn at twice native size.
const kinds = ["combat", "elite", "camp", "shrine", "secret", "boss"];
function position(row: number, col: number, count: number) {
  if (count === 1) return 50;
  if (count === 3) return 17 + 33 * col;
  return 30 + 40 * col + (row % 2 ? -7 : 7);
}

interface Point { x: number; y: number }
function trail(ctx: CanvasRenderingContext2D, a: Point, b: Point, walked: boolean, active: boolean) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const distance = Math.hypot(dx, dy);
  const count = Math.ceil(distance / (walked ? 6 : 5));
  const ink = walked ? "#ffdb86" : active ? "#ffd478" : "#c2b897";
  for (let i = 1; i < count; i++) {
    const t = i / count;
    const side = walked ? (i % 2 ? 1.6 : -1.6) : 0;
    const x = Math.round(a.x + t * dx + dy / distance * side);
    const y = Math.round(a.y + (t + .08 * Math.sin(2 * Math.PI * t)) * dy - dx / distance * side);
    if (walked) {
      // Alternating toes and heels, turned to follow the player's actual route.
      const heelX = x - Math.round(dx * 3 / distance);
      const heelY = y - Math.round(dy * 3 / distance);
      ctx.fillStyle = "#261d20";
      ctx.fillRect(x, y+1, 2, 2);
      ctx.fillRect(heelX, heelY+1, 1, 1);
      ctx.fillStyle = ink;
      ctx.fillRect(heelX, heelY, 1, 1);
      ctx.fillRect(x, y, 2, 2);
    } else {
      ctx.fillStyle = "#101820";
      ctx.fillRect(x, y+1, active ? 2 : 1, active ? 2 : 1);
      ctx.fillStyle = ink;
      ctx.fillRect(x, y, active ? 2 : 1, active ? 2 : 1);
    }
  }
}

/** Repaint tracks only on layout or route changes. Nodes remain real controls. */
function Tracks({ rows, visited }: Pick<Props, "rows" | "visited">) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = ref.current!;
    const board = canvas.parentElement!;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const paint = () => {
      const width = board.clientWidth;
      canvas.width = Math.ceil(width / 2);
      canvas.height = board.clientHeight / 2;
      canvas.style.width = canvas.width * 2 + "px";
      const points = rows.map((row, i) => row.flatMap((stop, col) => {
        if (i < visited.length && visited[i] !== stop.id) return [];
        return [{ x: width * position(i, col, row.length) / 200, y: canvas.height - 15 - i * 20 }];
      }));
      for (let i = 1; i < points.length; i++) {
        for (const a of points[i-1]!) for (const b of points[i]!) {
          trail(ctx, a, b, i < visited.length, i === visited.length);
        }
      }
    };
    const resize = new ResizeObserver(paint);
    resize.observe(board);
    paint();
    return () => resize.disconnect();
  }, [rows, visited]);
  return <canvas aria-hidden="true" ref={ref} />;
}

export function WanderingMap({ rows, visited, onChoose, disabled }: Props) {
  const quiet = useSyncExternalStore(watchMotion, quietCombat);
  return <div className="wandering-map" role="group" aria-label="Wandering Path route"
    style={{ height: rows.length * 40 + 20 }} data-quiet={quiet}>
    <Tracks rows={rows} visited={visited} />
    {rows.map((row, i) => row.map(({ id, label, kind }, col) => {
      const current = i === visited.length;
      const status = current ? "Choose" : i > visited.length ? "Ahead" : visited[i] === id ? "Visited" : "Skipped";
      const style = { left: position(i, col, row.length) + "%", bottom: 6 + 40 * i };
      const name = `${label} · ${kind} · Step ${i+1} of ${rows.length} · ${status}`;
      const sign = <span aria-hidden="true" style={{ backgroundPositionX: -36 * Math.max(0, kinds.indexOf(kind)) }} />;
      return current
        ? <button type="button" className="wandering-sign" key={id} style={style} aria-label={name}
          title={name} disabled={disabled} onClick={() => onChoose(id)}>{sign}</button>
        : <div className="wandering-sign" role="img" key={id} style={style} aria-label={name}
          title={name} data-stop={status}>{sign}</div>;
    }))}
  </div>;
}
