import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const work = fileURLToPath(new URL('.', import.meta.url));
const ff = resolve(work, 'package/ffmpeg.exe');
const out = resolve(work, '../trailer/Wyrdholt-Idle-Trailer-v2.mp4');
const shots = resolve(work, 'shots-v2');
const plates = 'plates-v2';
const fps = 60;
const edit = JSON.parse(readFileSync(resolve(work, `${plates}/edit.json`)));
mkdirSync(shots, { recursive: true });

const render = args => execFileSync(ff, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { cwd: work, stdio: 'inherit' });
const selection = new Set(process.argv.slice(2));
const mux = selection.delete('--mux');
const muxOnly = mux && selection.size === 0;

for (const scene of edit) {
  if (muxOnly) break;
  if (selection.size && !selection.has(scene.id)) continue;
  console.log('Rendering', scene.id);
  const count = Math.round(scene.length * fps);
  const graph = [];
  const input = [];
  if (scene.frames) {
    const [x, y, w, h] = scene.crop;
    input.push('-framerate', String(fps), '-start_number', String(scene.start), '-i', `footage-v2/${scene.frames}/%05d.png`);
    graph.push(`[0:v]crop=${w}:${h}:${x}:${y},scale=1920:1080:flags=neighbor:out_color_matrix=bt709,format=yuv420p,setsar=1[base]`);
  } else {
    input.push('-i', `${plates}/${scene.id}-bg.png`);
    const move = scene.id === 'outro' ? 0.047 : 0.027;
    graph.push(`[0:v]scale=out_color_matrix=bt709,format=yuv420p,zoompan=z='1.015+${move}*on/${count}':x='iw/2-iw/(2*zoom)':y='ih*0.56-ih*0.56/zoom':d=${count}:s=1920x1080:fps=${fps},setsar=1[base]`);
  }

  input.push('-i', `${plates}/${scene.id}-overlay.png`);
  const titleFade = scene.frames && scene.id !== 'teaser' ? ':st=0.07:d=0.26' : ':st=0:d=0.21';
  graph.push(`[1:v]scale=out_color_matrix=bt709,format=yuva420p,loop=loop=-1:size=1:start=0,settb=1/${fps},setpts=N,fade=t=in${titleFade}:alpha=1[title]`);
  graph.push('[base][title]overlay=0:0:eof_action=repeat[designed]');
  let composite = 'designed';
  for (const [index, slot] of (scene.media || []).entries()) {
    const [x, y, w, h] = slot.crop;
    const [left, top, width, height] = slot.box;
    const still = slot.source.endsWith('.png');
    if (still) input.push('-i', `footage/${slot.source}`);
    else input.push('-ss', slot.start, '-t', String(scene.length + 0.1), '-i', `footage/${slot.source}.webm`);
    const colors = still ? 'out_color_matrix=bt709' : 'in_color_matrix=bt601:out_color_matrix=bt709';
    const timeline = still ? `loop=loop=-1:size=1:start=0,settb=1/${fps},setpts=N` : `setpts=PTS-STARTPTS,fps=${fps}`;
    const edges = slot.appear ? ',pad=w=iw+4:h=ih+4:x=2:y=2:color=0xc6a981' : '';
    const enter = slot.appear ? `,fade=t=in:st=${slot.appear}:d=0.32:alpha=1` : ',fade=t=in:st=0:d=0.19:alpha=1';
    graph.push(`[${index + 2}:v]crop=${w}:${h}:${x}:${y},scale=${width}:${height}:flags=lanczos:${colors},setsar=1,format=yuva420p${edges},${timeline}${enter}[media${index}]`);
    const clip = slot.appear ? 2 : 0;
    graph.push(`[${composite}][media${index}]overlay=${left - clip}:${top - clip}:eof_action=repeat[comp${index}]`);
    composite = `comp${index}`;
  }

  const fades = scene.id === 'teaser' ? ',fade=t=in:st=0:d=0.16' : scene.id === 'outro' ? ',fade=t=out:st=3.0:d=0.60' : '';
  graph.push(`[${composite}]format=yuv420p${fades}[output]`);
  render([...input, '-filter_complex_threads', '2', '-filter_complex', graph.join(';'), '-map', '[output]', '-frames:v', String(count),
    '-r', String(fps), '-an', '-c:v', 'libx264', '-threads', '6', '-preset', 'fast', '-crf', '16', '-pix_fmt', 'yuv420p',
    '-profile:v', 'high', '-level:v', '4.2', '-maxrate', '13M', '-bufsize', '26M',
    '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', `shots-v2/${scene.id}.mp4`]);
}

if (selection.size && !mux) process.exit(0);
const length = edit.reduce((sum, scene) => sum + scene.length, 0).toFixed(3);
writeFileSync(resolve(shots, 'concat.txt'), edit.map(scene => `file '${scene.id}.mp4'`).join('\n'));
render(['-f', 'concat', '-safe', '0', '-i', 'shots-v2/concat.txt', '-i', 'score-v2.wav', '-map', '0:v:0', '-map', '1:a:0',
  '-t', length, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-af', 'loudnorm=I=-16:LRA=8:TP=-1.5',
  '-movflags', '+faststart', '-metadata', 'title=Wyrdholt: Idle | Gameplay Trailer', '-metadata', 'comment=60 fps frame-by-frame browser combat from Wyrdholt main (6ccd60a). Original score and action effects.', out]);
console.log(`Exported ${length} seconds to ${out}`);
