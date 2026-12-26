import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const work = fileURLToPath(new URL('.', import.meta.url));
const ff = resolve(work, 'package/ffmpeg.exe');
const out = resolve(work, '../trailer/Wyrdholt-Idle-Trailer-v3.mp4');
const shots = resolve(work, 'shots-v3');
const fps = 60;
mkdirSync(shots, { recursive: true });
const render = (args, level = 'error') => execFileSync(ff, ['-hide_banner', '-loglevel', level, '-y', ...args], { cwd: work, stdio: 'inherit' });
const encode = ['-an', '-c:v', 'libx264', '-threads', '6', '-preset', 'fast', '-crf', '16', '-pix_fmt', 'yuv420p',
  '-profile:v', 'high', '-level:v', '4.2', '-maxrate', '13M', '-bufsize', '26M',
  '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709'];

const plan = [
  { id: 'teaser', duration: 3.6, reuse: true },
  { id: 'classes', duration: 4.2, trim: true },
  { id: 'field', duration: 4.8, reuse: true },
  { id: 'gear', duration: 4.2, trim: true },
  { id: 'skills', duration: 3.6, trim: true },
  { id: 'wood', duration: 4.8, trim: true },
  { id: 'king', duration: 6.0, reuse: true },
  { id: 'crown', duration: 2.4, reuse: true },
  { id: 'mythic', duration: 4.2 },
  { id: 'spire', duration: 3.0 },
  { id: 'outro', duration: 3.6, reuse: true },
];

const selection = new Set(process.argv.slice(2));
const justMux = selection.delete('--mux');
for (const scene of plan) {
  if (scene.reuse || justMux || selection.size && !selection.has(scene.id)) continue;
  const count = String(Math.round(scene.duration * fps));
  let input;
  let graph = [];
  if (scene.trim) {
    input = ['-i', `shots-v2/${scene.id}.mp4`, '-map', '0:v'];
  } else {
    if (scene.id === 'mythic') {
      input = ['-i', 'plates-v3/mythic-bg.png', '-i', 'plates-v3/mythic-overlay.png',
        '-framerate', String(fps), '-i', 'plates-v3/mythic-motion/%05d.png'];
      graph = [
        `[0:v]scale=out_color_matrix=bt709,format=yuv420p,zoompan=z='1.016+0.026*on/${count}':x='iw*0.52-iw*0.52/zoom':y='ih*0.58-ih*0.58/zoom':d=${count}:s=1920x1080:fps=60,setsar=1[base]`,
        '[1:v]scale=out_color_matrix=bt709,format=yuva420p,loop=loop=-1:size=1:start=0,settb=1/60,setpts=N,fade=t=in:st=0:d=0.25:alpha=1[copy]',
        '[base][copy]overlay=0:0:eof_action=repeat[designed]',
        '[2:v]scale=out_color_matrix=bt709,format=yuva420p[hero]',
        '[designed][hero]overlay=952:0:shortest=1,format=yuv420p[output]',
      ];
    } else {
      input = ['-framerate', String(fps), '-start_number', '12', '-i', 'footage-v3/spire/%05d.png', '-i', 'plates-v3/spire-overlay.png'];
      graph = [
        '[0:v]crop=480:270:0:50,scale=1920:1080:flags=neighbor:out_color_matrix=bt709,format=yuv420p,setsar=1[base]',
        '[1:v]scale=out_color_matrix=bt709,format=yuva420p,loop=loop=-1:size=1:start=0,settb=1/60,setpts=N,fade=t=in:st=0.06:d=0.22:alpha=1[copy]',
        '[base][copy]overlay=0:0:eof_action=repeat,format=yuv420p[output]',
      ];
    }
    input.push('-filter_complex_threads', '2', '-filter_complex', graph.join(';'), '-map', '[output]');
  }
  console.log('Rendering', scene.id);
  render([...input, '-frames:v', count, '-r', String(fps), ...encode, `shots-v3/${scene.id}.mp4`]);
}

if (selection.size) process.exit(0);
const length = plan.reduce((sum, scene) => sum + scene.duration, 0).toFixed(3);
writeFileSync(resolve(shots, 'concat.txt'), plan.map(scene => `file '${scene.reuse ? '../shots-v2/' : ''}${scene.id}.mp4'`).join('\n'));
render(['-f', 'concat', '-safe', '0', '-i', 'shots-v3/concat.txt', '-i', 'score-v3.wav', '-map', '0:v:0', '-map', '1:a:0',
  '-t', length, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-af', 'loudnorm=I=-16:LRA=8:TP=-1.5',
  '-movflags', '+faststart', '-metadata', 'title=Wyrdholt: Idle | From Greenfields to Mythic',
  '-metadata', 'comment=60 fps browser combat from Wyrdholt main (6ccd60a). Staged late-game save and equipped gear art from the game.', out]);
console.log(`Exported ${length} seconds to ${out}`);
