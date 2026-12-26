import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const work = fileURLToPath(new URL('.', import.meta.url));
const ff = resolve(work, 'package/ffmpeg.exe');
const exportPath = resolve(work, '../trailer/Wyrdholt-Idle-Trailer.mp4');
const shots = resolve(work, 'shots');
mkdirSync(shots, { recursive: true });
const edit = JSON.parse(readFileSync(resolve(work, 'plates/edit.json')));
const fps = 30;

function render(args, quiet = true) {
  return execFileSync(ff, ['-hide_banner', ...(quiet ? ['-loglevel', 'error'] : []), '-y', ...args], { cwd: work, stdio: quiet ? 'inherit' : 'pipe' });
}

const requested = new Set(process.argv.slice(2));
const mux = requested.delete('--mux');
for (const scene of edit) {
  if (requested.size && !requested.has(scene.id)) continue;
  console.log('Rendering', scene.id);
  const inputs = ['-i', `plates/${scene.id}.png`];
  const graph = ['[0:v]scale=out_color_matrix=bt709,format=yuv420p,loop=loop=-1:size=1:start=0,settb=1/30,setpts=N[plate]'];
  let composite = 'plate';
  for (const [index, slot] of scene.footage.entries()) {
    const [x, y, width, height] = slot.crop;
    const speed = slot.speed ?? 1;
    const filtering = scene.style === 'phone' || scene.style === 'gear' || scene.style === 'crown' ? 'lanczos' : 'neighbor';
    inputs.push('-ss', String(slot.start), '-t', String(scene.length * speed + 0.14), '-i', `footage/${slot.file}.webm`);
    graph.push(`[${index + 1}:v]crop=${width}:${height}:${x}:${y},scale=${slot.w}:${slot.h}:flags=${filtering}:in_color_matrix=bt601:out_color_matrix=bt709,setsar=1,setpts=(PTS-STARTPTS)/${speed},fps=${fps}[capture${index}]`);
    graph.push(`[${composite}][capture${index}]overlay=${slot.x}:${slot.y}:eof_action=repeat[comp${index}]`);
    composite = `comp${index}`;
  }
  const fades = scene.id === 'prologue' ? ',fade=t=in:st=0:d=0.32' : scene.id === 'outro' ? ',fade=t=out:st=3.54:d=0.66' : '';
  graph.push(`[${composite}]setsar=1,format=yuv420p${fades}[output]`);
  render([...inputs, '-filter_complex_threads', '2', '-filter_complex', graph.join(';'), '-map', '[output]', '-frames:v', String(Math.round(scene.length * fps)),
    '-r', String(fps), '-an', '-c:v', 'libx264', '-threads', '5', '-preset', 'fast', '-crf', '16', '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', `shots/${scene.id}.mp4`]);
}

if (requested.size && !mux) process.exit(0);
const length = edit.reduce((sum, scene) => sum + scene.length, 0).toFixed(3);
writeFileSync(resolve(shots, 'concat.txt'), edit.map(scene => `file '${scene.id}.mp4'`).join('\n'));
render(['-f', 'concat', '-safe', '0', '-i', 'shots/concat.txt', '-i', 'score.wav', '-map', '0:v:0', '-map', '1:a:0',
  '-t', length, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-af', 'loudnorm=I=-16:LRA=8:TP=-1.5',
  '-movflags', '+faststart', '-metadata', 'title=Wyrdholt: Idle | Gameplay Trailer', '-metadata', 'comment=Browser gameplay from Wyrdholt main (6ccd60a). Original score.', exportPath]);
console.log(`Exported ${length} seconds to ${exportPath}`);
