// Speaks the script with the Kokoro voice (runs on this computer): KOKORO=<folder with kokoro-js and models/> node demo/voice.mjs <out folder>
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const K = process.env.KOKORO, out = process.argv[2], need = createRequire(join(K, 'package.json'));
const hf = await import(pathToFileURL(join(K, 'node_modules/@huggingface/transformers/dist/transformers.node.mjs')));
hf.env.allowRemoteModels = false; hf.env.localModelPath = join(K, 'models/');
const { KokoroTTS } = await import(pathToFileURL(need.resolve('kokoro-js').replace('kokoro.cjs', 'kokoro.js')));
const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'fp32', device: 'cpu' });
// The voice is English. A stand-in word is spoken with the Swedish sounds instead.
const NAMES = [['Åre', 'Zorvik', 'ˈoːɹɛ'], ['Fjälla', 'Zelvik', 'fjˈɛla']], plain = tts.tokenizer;
let heard = '', swap = [];
tts.tokenizer = (ph, o) => { heard = swap.reduce((s, [from, to]) => s.replaceAll(from, to), ph); return plain(heard, o); };
const voice = process.env.KOKORO_VOICE || 'af_heart', speed = Number(process.env.KOKORO_SPEED || 1);
for (const [, word, sound] of NAMES) { await tts.generate(word, { voice }); swap.push([heard.trim(), sound]); }
const src = readFileSync(new URL('record.mjs', import.meta.url), 'utf8');
const parts = new Function(`${src.slice(src.indexOf('const ASK = '), src.indexOf('\n];\n', src.indexOf('const PARTS')) + 3)} return PARTS`)();
mkdirSync(out, { recursive: true });
for (const [i, p] of parts.entries()) for (const [k, [text]] of p.lines.entries()) {
  const say = NAMES.reduce((s, [name, word]) => s.replaceAll(name, word), text).replaceAll('1,204', 'twelve hundred and four').replaceAll('1,700', 'seventeen hundred').replaceAll('1,703', 'seventeen hundred and three').replaceAll('1,000', 'a thousand').replaceAll('600,000', 'six hundred thousand').replace('Over a thousand', 'More than a thousand');
  const a = await tts.generate(say, { voice, speed });
  if (/Zorvik|Zelvik|zˈ?[ɔoɛe]ː?[ɹl]?v/i.test(heard)) throw new Error(`A stand-in was left: ${heard}`);
  await a.save(join(out, `v${i}-${k}.wav`));
  console.log(i, k, (a.audio.length / a.sampling_rate).toFixed(1), heard);
}
