// Обёртка над движком TinyASR (WebAssembly). Данные передаются через его память: указатель и длина.
import {
  CHUNK_SAMPLES,
  ENGINE_ERROR_BYTES,
  SPEECH_LANGUAGE,
} from '../constants/speech-engine';
import type {
  SpeechEngine,
  SpeechJob,
  SpeechWord,
} from '../types/transcription';

/** Память движка: после роста прежний взгляд на неё недействителен, поэтому каждый раз новый */
function getBytes(engine: SpeechEngine): Uint8Array {
  return new Uint8Array(engine.memory.buffer);
}

/** Положить данные в память движка */
function put(engine: SpeechEngine, data: Uint8Array): [number, number] {
  const pointer = engine.tinyasr_alloc(data.length);
  getBytes(engine).set(data, pointer);

  return [pointer, data.length];
}

/** Строка из памяти движка: до нулевого байта */
function readText(engine: SpeechEngine, pointer: number): string {
  const bytes = getBytes(engine);

  return new TextDecoder().decode(
    bytes.slice(pointer, bytes.indexOf(0, pointer))
  );
}

/** Вызов, который при неудаче возвращает 0 и пишет причину */
function call(
  engine: SpeechEngine,
  run: (error: number, errorLength: number) => number
): number {
  const error = put(engine, new Uint8Array(ENGINE_ERROR_BYTES));
  const result = run(...error);

  if (result === 0) {
    throw new Error(readText(engine, error[0]) || 'движок не запустился');
  }

  engine.tinyasr_dealloc(...error);

  return result;
}

/** Слова - в текст: абзацы с новой строки, без лишних пробелов */
function getText(words: readonly SpeechWord[]): string {
  return words
    .map((word) => word.text)
    .join(' ')
    .replace(/\s*\n\s*/g, '\n')
    .trim();
}

/** Расшифровать запись. Память движка не освобождается: поток живёт одну расшифровку */
export function recognizeSpeech(
  { files, samples }: SpeechJob,
  onProgress: (fraction: number) => void
): string {
  const engine = new WebAssembly.Instance(
    new WebAssembly.Module(files.engine),
    { env: { now: () => performance.now() / 1000 } }
  ).exports as unknown as SpeechEngine;
  const model = put(engine, new Uint8Array(files.model));
  const pauses = put(engine, new Uint8Array(files.pauses));
  const paragraphs = put(engine, new Uint8Array(files.paragraphs));
  const models = call(engine, (...error) =>
    engine.tinyasr_load(...model, ...pauses, ...error)
  );
  // без деления на абзацы текст просто идёт сплошь, поэтому ошибка здесь не важна
  engine.tinyasr_set_para(
    models,
    ...paragraphs,
    ...put(engine, new Uint8Array(ENGINE_ERROR_BYTES))
  );
  const [language] = put(
    engine,
    new TextEncoder().encode(`${SPEECH_LANGUAGE}\0`)
  );
  const file = call(engine, (...error) =>
    engine.tinyasr_file_new(models, language, 1, ...error)
  );
  const words: SpeechWord[] = [];
  const readWords = (): void => {
    let pointer = engine.tinyasr_file_next(file);
    while (pointer !== 0) {
      words.push(...(JSON.parse(readText(engine, pointer)) as SpeechWord[]));
      pointer = engine.tinyasr_file_next(file);
    }
  };

  for (let start = 0; start < samples.length; start += CHUNK_SAMPLES) {
    const chunk = samples.subarray(start, start + CHUNK_SAMPLES);
    const pointer = engine.tinyasr_alloc(chunk.byteLength);
    new Float32Array(engine.memory.buffer, pointer, chunk.length).set(chunk);
    engine.tinyasr_file_push(file, pointer, chunk.length);
    engine.tinyasr_dealloc(pointer, chunk.byteLength);
    readWords();
    onProgress(Math.min(1, (start + chunk.length) / samples.length));
  }

  engine.tinyasr_file_finish(file);
  readWords();

  return getText(words);
}
