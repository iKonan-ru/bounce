// Схема, правила доступа и 2FA на настоящем PocketBase: временный каталог данных, миграции и
// хуки проекта, свободный порт. Бинарник - pocketbase/bin/pocketbase (tools/pocketbase.sh
// скачивает его); без него прогон падает. Пропустить эти тесты можно только явно:
// BOUNCE_SKIP_PB=1.
import { type ChildProcess, execFileSync, spawn } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import PocketBase, { ClientResponseError } from 'pocketbase';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createNote,
  EMPTY_NOTES_FILTER,
  getNotesFilter,
  NoteLevel,
  type NotesFilter,
} from '@/entities/note';
import { type Post, PostAnchor, PostStatus } from '@/entities/post';
import { createPost } from '@/entities/post';
import { type Project } from '@/entities/project';
import {
  createProject,
  ProjectDirection,
  ProjectRole,
} from '@/entities/project';
import {
  type Song,
  SongStatus,
  StageStatus,
  type StageTemplate,
} from '@/entities/song';
import {
  createSong,
  createSongFromNote,
  createStagesFromTemplate,
} from '@/entities/song';
import { type Task } from '@/entities/task';
import { createTask } from '@/entities/task';
import {
  getSendVerdict,
  Collections,
  getCollection,
  savePositions,
} from '@/shared/api';
import type { EventsResponse, PromoTemplatesResponse } from '@/shared/api';
import type { AbstractObject } from '@/shared/types';
import { ContentDirection, SendVerdict } from '@/shared/types';
import {
  checkHasStringField,
  getField,
  getNewRecordId,
  moveItemById,
} from '@/shared/utils';

/** Бинарник PocketBase */
const PB_BINARY = join(process.cwd(), 'pocketbase/bin/pocketbase');

/** Миграции проекта */
const MIGRATIONS_DIR = join(process.cwd(), 'pocketbase/pb_migrations');

/** Хуки проекта */
const HOOKS_DIR = join(process.cwd(), 'pocketbase/pb_hooks');

/**
 * Тесты на сервере пропущены явно (BOUNCE_SKIP_PB=1)
 *
 * Без бинарника интеграционные тесты не должны пропасть незаметно: прогон падает на проверке
 * ниже, а сами тесты пропускаются, чтобы не сыпать одинаковыми ошибками запуска
 */
const IS_PB_SKIPPED = process.env.BOUNCE_SKIP_PB === '1';

/** Бинарника PocketBase нет */
const IS_BINARY_MISSING = !existsSync(PB_BINARY);

/** Тесты на запущенном сервере не выполняются */
const SHOULD_SKIP_SERVER_TESTS = IS_PB_SKIPPED || IS_BINARY_MISSING;

/** Суперпользователь временного сервера */
const SUPERUSER = { email: 'admin@example.com', password: 'admin-password-1' };

/** Пароль всех тестовых пользователей */
const PASSWORD = 'user-password-1';

/** Заведомо неверный пароль */
const WRONG_PASSWORD = 'wrong-password';

/** Пароль, который главный задаёт другому */
const NEW_PASSWORD = 'new-password-2';

/** Пароль, заданный при сбросе 2FA главного */
const RESET_PASSWORD = 'new-password-3';

/** Адрес, на котором слушает временный сервер */
const LOCALHOST = '127.0.0.1';

/** Попыток дождаться запуска сервера */
const HEALTH_ATTEMPTS = 100;

/** Пауза между попытками дождаться запуска сервера, мс */
const HEALTH_POLL_MS = 100;

/** Пауза перед ожиданием сервера после восстановления копии (он перезапускается), мс */
const RESTART_DELAY_MS = 1000;

/** Длина шага TOTP, секунды */
const TOTP_STEP_SECONDS = 30;

/** Миллисекунд в секунде */
const MS_PER_SECOND = 1000;

/** Миллисекунд в сутках */
const MS_PER_DAY = 24 * 60 * 60 * MS_PER_SECOND;

/** Байтов в мегабайте */
const BYTES_PER_MB = 1024 * 1024;

/** Байтов в гигабайте */
const GIGABYTE = 1024 * BYTES_PER_MB;

/** Размер короткого тестового аудио, байты */
const SMALL_AUDIO_SIZE = 1024;

/** Поле ошибки, в котором хуки 2FA отдают код отказа */
const TOTP_ERROR_FIELD = 'code';

/** Метод запросов к своим маршрутам хуков */
const POST_METHOD = 'POST';

/** Получить ключ для подключения 2FA */
const TOTP_SETUP_PATH = '/api/bounce/totp/setup';

/** Подключить 2FA кодом из приложения */
const TOTP_ENABLE_PATH = '/api/bounce/totp/enable';

/** Отключить 2FA кодом из приложения */
const TOTP_DISABLE_PATH = '/api/bounce/totp/disable';

/** Статус отказа в праве */
const FORBIDDEN_STATUS = 403;

/** Собрать резервную копию */
const BACKUP_PATH = '/api/bounce/backup';

/** Id коллекции суперпользователей (вход по id вместо имени) */
const SUPERUSERS_COLLECTION_ID = 'pbc_3142635823';

/** Адрес клиента за прокси в X-Forwarded-For (из блока для документации) */
const PROXY_CLIENT_IP = '203.0.113.5';

/** Размер превью файла */
const THUMB_SIZE = '96x96';

/** MIME-тип PNG */
const PNG_TYPE = 'image/png';

/** MIME-тип архива резервной копии */
const ZIP_TYPE = 'application/zip';

/** MIME-тип WAV */
const WAV_TYPE = 'audio/wav';

/** Сторона обложки для релиза, пиксели */
const COVER_SIZE = 3000;

/** Сколько человек одновременно входят одним кодом */
const PARALLEL_LOGINS = 8;

/** Сколько раз одновременно подтверждается ключ 2FA */
const PARALLEL_ENABLES = 20;

/** Кругов по два запроса (setup и enable) до предела частоты: 10 запросов */
const RATE_LIMIT_ROUNDS = 5;

/** Миграция, которая сделала исполнителей списком */
const ASSIGNEES_MIGRATION = '1762600000';

/** Функции TOTP из хуков PocketBase (pb_hooks/lib/totp.js) */
interface Totp {
  getCode(secret: string, unixSeconds: number): string;
}

/** Размер картинки */
interface JpegSize {
  width: number;
  height: number;
}

/** Функции JPEG из хуков PocketBase (pb_hooks/lib/jpeg.js) */
interface JpegLib {
  /** Размер из заголовка кадра; read читает length байтов с offset */
  getJpegSize(
    read: (offset: number, length: number) => ArrayLike<number>
  ): JpegSize | null;
}

/** Параметры тестового JPEG */
interface GrayJpegOptions {
  /** Маркер кадра (SOFn), по умолчанию SOF0 */
  sof?: number;
  /** Сырые байты после SOI (сегменты APPn, заполнители 0xFF и т.п.) */
  head?: readonly number[];
}

/** Итог чтения размера JPEG */
interface JpegMeasure {
  size: JpegSize | null;
  /** Сколько байтов прочитано */
  readCount: number;
}

/** Ответ на запрос ключа 2FA */
interface TotpSetupResponse {
  secret: string;
}

/** Ответ на создание одноразовой ссылки */
interface AccessLinkResponse {
  id: string;
  token: string;
}

/** Ответ на сборку или загрузку резервной копии */
interface BackupResponse {
  name: string;
}

/** Тестовый пользователь: свой клиент, id и ключ 2FA (пустой - 2FA не подключена) */
interface TestUser {
  client: PocketBase;
  id: string;
  secret: string;
}

/** Пользователь без ключа 2FA под рукой: клиент и id */
interface TestMember {
  client: PocketBase;
  id: string;
}

/** Маркеры JPEG, из которых собираются тестовые файлы */
enum JpegMarker {
  /** Начало файла */
  Soi = 0xd8,
  /** Конец файла */
  Eoi = 0xd9,
  /** Таблица квантования */
  Dqt = 0xdb,
  /** Кадр baseline */
  Sof0 = 0xc0,
  /** Таблица Хаффмана */
  Dht = 0xc4,
  /** Условия арифметического кодирования */
  Dac = 0xcc,
  /** Начало данных скана */
  Sos = 0xda,
  /** Сегмент приложения APP0; APPn - App0 + n */
  App0 = 0xe0,
}

/** Класс таблицы Хаффмана */
enum HuffmanTableClass {
  /** Для коэффициентов DC */
  Dc = 0x00,
  /** Для коэффициентов AC */
  Ac = 0x10,
}

/** Байт перед каждым маркером JPEG */
const MARKER_PREFIX = 0xff;

/** Маска одного байта */
const BYTE_MASK = 0xff;

/** Битов в байте */
const BITS_PER_BYTE = 8;

/** Длина поля длины сегмента: два байта, входят в длину */
const SEGMENT_LENGTH_SIZE = 2;

/** Сторона блока JPEG, пиксели */
const BLOCK_SIZE = 8;

/** Битов на блок: код "разность DC = 0" и код "конец блока" по 1 биту */
const BITS_PER_BLOCK = 2;

/** Таблица квантования 0: точность 8 бит, все 64 коэффициента - 1 */
const QUANT_TABLE = [0, ...new Array(64).fill(1)];

/** Число кодов каждой длины от 1 до 16 бит: один код длиной 1 бит */
const SINGLE_CODE_LENGTHS = [1, ...new Array(15).fill(0)];

/** Символ единственного кода: "разность DC = 0" для DC, "конец блока" для AC */
const SINGLE_CODE_SYMBOL = 0;

/** Точность отсчётов кадра, бит */
const SAMPLE_PRECISION = 8;

/** Компоненты кадра: одна, id 1, без субдискретизации (0x11), таблица квантования 0 */
const FRAME_COMPONENTS = [1, 1, 0x11, 0];

/** Заголовок скана: одна компонента, таблицы Хаффмана 0, коэффициенты 0..63 */
const SCAN_HEADER = [1, 1, 0, 0, 63, 0];

/** Конец файла JPEG */
const END_MARKER = [MARKER_PREFIX, JpegMarker.Eoi];

/** Байт-заполнитель содержимого сегментов APPn ("A") */
const FILLER_BYTE = 0x41;

/** Размер заголовка WAV, байты */
const WAV_HEADER_SIZE = 44;

/** Заголовок блока RIFF (метка и длина) не входит в длину блока, байты */
const RIFF_CHUNK_HEADER_SIZE = 8;

/** Длина блока "fmt " для PCM, байты */
const WAV_FMT_SIZE = 16;

/** Формат PCM */
const WAV_PCM_FORMAT = 1;

/** Каналов: стерео */
const WAV_CHANNELS = 2;

/** Частота дискретизации, Гц */
const WAV_SAMPLE_RATE = 44100;

/** Байтов на отсчёт всех каналов: 2 канала по 16 бит */
const WAV_BLOCK_ALIGN = 4;

/** Битов на отсчёт одного канала */
const WAV_BITS_PER_SAMPLE = 16;

/** Числа в WAV записываются младшим байтом вперёд */
const LITTLE_ENDIAN = true;

/** Ширина числа в дате: месяц и день - две цифры */
const DATE_PART_LENGTH = 2;

/** Картинка 1x1 PNG */
const PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48,
  0x44, 0x52, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0, 0x1f, 0x15, 0xc4, 0x89, 0,
  0, 0, 0, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
]);

/** 0,1 с тишины в MP3 (ffmpeg, libmp3lame 32 кбит/с), base64 */
const MP3_SILENCE =
  '//NAxAAAAANIAAAAAExBTUUzLjEwMFVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80LEWwAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80DEpAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQsSjAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQMSkAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NCxKMAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV';

/**
 * Команды для проверки отката миграций
 *
 * test-seed заводит людей, этап и задачу с двумя исполнителями, test-dump пишет в файл, кто
 * остался исполнителем после отката к одному исполнителю
 */
/** Старые этапы и заметки проверяются после миграции в другом процессе. */
const PROJECT_TASKS_SEED = `$app.rootCmd.addCommand(new Command({use: 'test-task-seed', run: (_cmd, args) => {
  const user = new Record($app.findCollectionByNameOrId('users'));
  user.set('username', 'tasktest'); user.set('name', 'Тест'); user.setPassword('password-123'); $app.save(user);
  const project = new Record($app.findCollectionByNameOrId('projects'));
  project.set('name', 'Проект задач'); project.set('owner', user.id); project.set('directions', ['other']); $app.save(project);
  const stage = new Record($app.findCollectionByNameOrId('other_stages'));
  stage.set('project', project.id); stage.set('title', 'Встреча'); stage.set('status', 'in_progress'); stage.set('position', 3);
  stage.set('deadline', '2026-11-15 12:00:00.000Z'); stage.set('assignees', [user.id]); stage.set('substeps', [{id:'check',title:'Согласовать',done:true}]); $app.save(stage);
  const noteIds = [];
  for (const visibility of ['project','private','selected']) {
    const note = new Record($app.findCollectionByNameOrId('notes'));
    note.set('project', project.id); note.set('author', user.id); note.set('other', true); note.set('visibility', visibility); note.set('text', visibility);
    if (visibility === 'selected') { note.set('recipients', [user.id]); }
    if (visibility !== 'project') { note.set('other_stage', stage.id); }
    $app.save(note); noteIds.push(note.id);
  }
  $os.writeFile(args[0], JSON.stringify({project:project.id,stage:stage.id,user:user.id,notes:noteIds}), 0o644);
}}));
$app.rootCmd.addCommand(new Command({use:'test-task-dump',run:(_cmd,args)=>{
  const stage=$app.findAllRecords('other_stages')[0];
  const task=$app.findRecordById('project_tasks',stage.getString('project_task'));
  const notes=$app.findAllRecords('notes');
  $os.writeFile(args[0],JSON.stringify({task:task,stage:stage,notes:notes}),0o644);
}}));
`;

/** Файлы до учёта места: картинка проекта (100 байт) и аудио чужой заметки в нём (300 байт) */
const STORED_FILES_SEED = `$app.rootCmd.addCommand(new Command({use: 'test-files-seed', run: () => {
  const getFile = (head, size, name) => {
    const bytes = new Array(size).fill(0); head.forEach((byte, index) => { bytes[index] = byte; });
    return $filesystem.fileFromBytes(bytes, name);
  };
  const createUser = (username) => {
    const user = new Record($app.findCollectionByNameOrId('users'));
    user.set('username', username); user.set('name', username); user.setPassword('password-123'); $app.save(user);
    return user.id;
  };
  const owner = createUser('owner'); const author = createUser('author');
  const project = new Record($app.findCollectionByNameOrId('projects'));
  project.set('name', 'Файлы'); project.set('owner', owner); project.set('editors', [author]); project.set('directions', ['music']);
  project.set('avatar', getFile([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 100, 'a.png')); $app.save(project);
  const note = new Record($app.findCollectionByNameOrId('notes'));
  note.set('project', project.id); note.set('author', author); note.set('visibility', 'project');
  note.set('audio', [getFile([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45], 300, 'a.wav')]); $app.save(note);
}}));
$app.rootCmd.addCommand(new Command({use: 'test-files-dump', run: (_cmd, args) => {
  const rows = $app.findRecordsByFilter('stored_files', 'id != ""', 'collection').map((row) => ({
    user: $app.findRecordById('users', row.getString('user')).getString('username'),
    collection: row.getString('collection'), size: row.getInt('size'),
  }));
  $os.writeFile(args[0], JSON.stringify(rows), 0o644);
}}));
`;

const SEED = `
$app.rootCmd.addCommand(new Command({
  use: 'test-seed',
  run: (_cmd, args) => {
    const findCollection = (name) => $app.findCollectionByNameOrId(name);
    const ids = [];
    for (const name of ['ann', 'ben']) {
      const user = new Record(findCollection('users'));
      user.set('username', name);
      user.set('name', name);
      user.setPassword('password-123');
      $app.save(user);
      ids.push(user.id);
    }
    const project = new Record(findCollection('projects'));
    project.set('name', 'P');
    project.set('owner', ids[0]);
    project.set('editors', [ids[1]]);
    project.set('links', [{service: 'youtube', url: 'https://youtube.com/@old'}, {service: 'other', name: 'Сайт', url: 'https://example.com'}, {service: 'other', name: 'А'.repeat(40), url: 'https://example.com/long'}]);
    if (findCollection('projects').fields.getByName('directions')) {
      project.set('directions', ['music']);
    }
    $app.save(project);
    const song = new Record(findCollection('songs'));
    song.set('project', project.id);
    song.set('title', 'S');
    song.set('status', 'active');
    $app.save(song);
    const stage = new Record(findCollection('song_stages'));
    stage.set('song', song.id);
    stage.set('title', 'E');
    stage.set('status', 'not_started');
    stage.set('assignees', [ids[0], ids[1]]);
    $app.save(stage);
    const task = new Record(findCollection('tasks'));
    task.set('project', project.id);
    task.set('title', 'T');
    task.set('author', ids[0]);
    task.set('assignees', [ids[1], ids[0]]);
    $app.save(task);
    const note = new Record(findCollection('notes'));
    note.set('project', project.id);
    note.set('author', ids[0]);
    note.set('text', 'Existing note');
    note.set('visibility', 'project');
    $app.save(note);
    const out = { ann: ids[0], ben: ids[1], stage: stage.id, task: task.id };
    $os.writeFile(args[0], JSON.stringify(out), 0o644);
  },
}));
$app.rootCmd.addCommand(new Command({
  use: 'test-directions',
  run: (_cmd, args) => {
    const project = $app.findFirstRecordByFilter('projects', 'name = "P"');
    const out = { links: JSON.parse(project.getString('links')), directions: project.getStringSlice('directions'), owner: project.getString('owner'), releaseEnabled: project.getBool('music_release_enabled'), noteVisibility: $app.findFirstRecordByFilter('notes', 'text = "Existing note"').getString('visibility') };
    $os.writeFile(args[0], JSON.stringify(out), 0o644);
  },
}));
$app.rootCmd.addCommand(new Command({
  use: 'test-dump',
  run: (_cmd, args) => {
    const ids = JSON.parse(toString($os.readFile(args[0])));
    const stage = $app.findRecordById('song_stages', ids.stage);
    const task = $app.findRecordById('tasks', ids.task);
    const out = { stage: stage.getString('assignee'), task: task.getString('assignee') };
    $os.writeFile(args[1], JSON.stringify(out), 0o644);
  },
}));
`;

/** Расписание уведомлений в заданный момент: вместо отправки они записываются в файл */
const PUSH_SPY = `
$app.rootCmd.addCommand(new Command({
  use: 'test-push',
  run: (_cmd, args) => {
    const sent = [];
    Date.now = () => Number(args[0]);
    require(__hooks + '/lib/web-push.js').send = (device, _keys, _subject, message, ttl) => {
      sent.push({ endpoint: device.getString('endpoint'), message, ttl });
      return 201;
    };
    require(__hooks + '/lib/reminders.js').sendDue($app);
    require(__hooks + '/lib/push.js').sendDue($app);
    $os.writeFile(args[1], JSON.stringify(sent), 0o644);
  },
}));
`;

/** Старые зависимые публикации для проверки переноса без изменения времени */
const VIDEO_DATES_SEED = `
$app.rootCmd.addCommand(new Command({
  use: 'test-video-seed',
  run: () => {
    const project = $app.findFirstRecordByFilter('projects', 'name = "P"');
    const video = new Record($app.findCollectionByNameOrId('videos'));
    video.set('project', project.id);
    video.set('title', 'Старое видео');
    video.set('status', 'active');
    $app.save(video);
    for (const [title, timezone, scheduledAt, time] of [
      ['Нью-Йорк', 'America/New_York', '2026-03-09 04:30:00.000Z', '00:30'],
      ['Токио', 'Asia/Tokyo', '2026-03-09 16:00:00.000Z', '01:00'],
      ['Без даты', 'UTC', '', '18:00'],
    ]) {
      const post = new Record($app.findCollectionByNameOrId('video_posts'));
      post.set('project', project.id);
      post.set('video', video.id);
      post.set('author', project.getString('owner'));
      post.set('title', title);
      post.set('status', 'ready');
      post.set('account', 'account00000001');
      post.set('timezone', timezone);
      post.set('anchor', 'main');
      post.set('offset', -2);
      post.set('time', time);
      post.set('scheduled_at', scheduledAt);
      post.set('source_template', post.id);
      $app.save(post);
      video.set('main_publication', post.id);
    }
    $app.save(video);
  },
}));
$app.rootCmd.addCommand(new Command({
  use: 'test-video-dump',
  run: (_cmd, args) => {
    const posts = $app.findRecordsByFilter('video_posts', 'title != ""', 'title', 0, 0);
    const video = $app.findFirstRecordByFilter('videos', 'title = "Старое видео"');
    $os.writeFile(args[0], JSON.stringify({ main: video.getString('main_publication'), posts: posts.map(post => ({
      title: post.getString('title'), anchor: post.getString('anchor'), date: post.getString('date'),
      scheduledAt: post.getString('scheduled_at'), timezone: post.getString('timezone'), time: post.getString('time'),
      offset: post.getInt('offset'), status: post.getString('status'), account: post.getString('account'), id: post.id,
    })) }), 0o644);
  },
}));
`;

/** require для CommonJS-модулей хуков */
const requireModule = createRequire(import.meta.url);

/** TOTP из хуков PocketBase */
const totp: Totp = requireModule('../pocketbase/pb_hooks/lib/totp.js');

/** Чтение размера JPEG из хуков PocketBase */
const jpegLib: JpegLib = requireModule('../pocketbase/pb_hooks/lib/jpeg.js');

/** Текущее время в секундах Unix */
function getUnixNow(): number {
  return Math.floor(Date.now() / MS_PER_SECOND);
}

/** Число в два байта, старшим вперёд */
function toUint16Bytes(value: number): number[] {
  return [value >> BITS_PER_BYTE, value & BYTE_MASK];
}

/** Сегмент JPEG: маркер, длина (вместе с собой) и содержимое */
function createSegment(marker: number, body: readonly number[]): number[] {
  const length = body.length + SEGMENT_LENGTH_SIZE;

  return [MARKER_PREFIX, marker, ...toUint16Bytes(length), ...body];
}

/** Содержимое DHT: таблица из одного кода длиной 1 бит */
function createSingleCodeTable(tableClass: HuffmanTableClass): number[] {
  return [tableClass, ...SINGLE_CODE_LENGTHS, SINGLE_CODE_SYMBOL];
}

/**
 * Настоящий однотонный серый JPEG (baseline, одна компонента)
 *
 * Таблицы Хаффмана - по одному коду длиной 1 бит: "разность DC = 0" и "конец блока", так что
 * блок 8x8 - 2 бита, а 3000x3000 весит около 35 КБ
 */
function createGrayJpeg(
  width: number,
  height: number,
  options: GrayJpegOptions = {}
): Uint8Array<ArrayBuffer> {
  const blockCount =
    Math.ceil(width / BLOCK_SIZE) * Math.ceil(height / BLOCK_SIZE);
  const bitCount = blockCount * BITS_PER_BLOCK;
  const scanData = new Uint8Array(Math.ceil(bitCount / BITS_PER_BYTE));
  // хвост последнего байта добивается единицами, как требует формат
  const tailBitCount = bitCount % BITS_PER_BYTE;

  if (tailBitCount > 0) {
    scanData[scanData.length - 1] = (1 << (BITS_PER_BYTE - tailBitCount)) - 1;
  }

  const extraHead = options.head ?? [];
  const frameMarker = options.sof ?? JpegMarker.Sof0;
  const frameHeader = [
    SAMPLE_PRECISION,
    ...toUint16Bytes(height),
    ...toUint16Bytes(width),
    ...FRAME_COMPONENTS,
  ];
  const head = [
    MARKER_PREFIX,
    JpegMarker.Soi,
    ...extraHead,
    ...createSegment(JpegMarker.Dqt, QUANT_TABLE),
    ...createSegment(frameMarker, frameHeader),
    ...createSegment(
      JpegMarker.Dht,
      createSingleCodeTable(HuffmanTableClass.Dc)
    ),
    ...createSegment(
      JpegMarker.Dht,
      createSingleCodeTable(HuffmanTableClass.Ac)
    ),
    ...createSegment(JpegMarker.Sos, SCAN_HEADER),
  ];
  const jpeg = new Uint8Array(
    head.length + scanData.length + END_MARKER.length
  );
  jpeg.set(head);
  jpeg.set(scanData, head.length);
  jpeg.set(END_MARKER, head.length + scanData.length);

  return jpeg;
}

/** Размер JPEG чтением по кускам, как в хуке; readCount - сколько байтов прочитано */
function measureJpeg(bytes: Uint8Array): JpegMeasure {
  let readCount = 0;
  const size = jpegLib.getJpegSize((offset, length) => {
    const part = bytes.subarray(offset, offset + length);
    readCount += part.length;

    return part;
  });

  return { size, readCount };
}

/** Сегмент APPn из length байтов-заполнителей */
function createAppSegment(index: number, length: number): number[] {
  return createSegment(
    JpegMarker.App0 + index,
    new Array(length).fill(FILLER_BYTE)
  );
}

/** Обложка для релиза: JPEG width x height */
function createCoverFile(width = COVER_SIZE, height = COVER_SIZE): File {
  return new File([createGrayJpeg(width, height)], 'cover.jpg', {
    type: 'image/jpeg',
  });
}

/** Число в дате с ведущим нулём */
function padDatePart(part: number): string {
  return String(part).padStart(DATE_PART_LENGTH, '0');
}

/** День через offset дней от сегодня в формате PocketBase (полдень UTC) */
function getDayFromNow(offset: number): string {
  const date = new Date(Date.now() + offset * MS_PER_DAY);
  const month = padDatePart(date.getMonth() + 1);
  const day = padDatePart(date.getDate());

  return `${date.getFullYear()}-${month}-${day} 12:00:00.000Z`;
}

/** Свободный порт на localhost */
function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.listen(0, LOCALHOST, () => {
      const address = server.address();
      server.close(() => {
        const hasPort = typeof address === 'object' && address !== null;

        if (!hasPort) {
          reject();

          return;
        }

        resolve(address.port);
      });
    });
  });
}

/** Сервер отвечает на проверку здоровья; ещё не слушает - нет */
function checkIsHealthy(baseUrl: string): Promise<boolean> {
  return fetch(`${baseUrl}/api/health`)
    .then((response) => response.ok)
    .catch(() => false);
}

/** Дождаться, пока сервер начнёт отвечать */
async function waitForHealth(baseUrl: string): Promise<void> {
  for (let attempt = 0; attempt < HEALTH_ATTEMPTS; attempt++) {
    if (await checkIsHealthy(baseUrl)) {
      return;
    }

    await new Promise((resolve) => setTimeout(resolve, HEALTH_POLL_MS));
  }
  throw new Error('PocketBase не поднялся');
}

/** Код ошибки поля из ответа 400 (по умолчанию - поля code у ошибок 2FA) */
function getErrorCode(error: unknown, field = TOTP_ERROR_FIELD): string {
  if (!(error instanceof ClientResponseError)) {
    return '';
  }

  const fieldError = getField(error.response.data, field);

  if (!checkHasStringField(fieldError, 'code')) {
    return '';
  }

  return fieldError.code;
}

/** Статус ответа сервера из ошибки; не ответ сервера - 0 */
function getResponseStatus(error: unknown): number {
  if (!(error instanceof ClientResponseError)) {
    return 0;
  }

  return error.status;
}

/** Текст ответа сервера из ошибки; не ответ сервера - пусто */
function getResponseMessage(error: unknown): string {
  if (!(error instanceof ClientResponseError)) {
    return '';
  }

  return error.response.message;
}

/** Ошибка, с которой отклонён запрос; запрос прошёл - тест падает */
async function getRejection(request: Promise<unknown>): Promise<unknown> {
  try {
    await request;
  } catch (error) {
    return error;
  }
  throw new Error('ожидалась ошибка');
}

/** Статус ответа, с которым отклонён запрос */
async function getRejectionStatus(request: Promise<unknown>): Promise<number> {
  return getResponseStatus(await getRejection(request));
}

/** Подключить 2FA текущему пользователю клиента; возвращает ключ */
async function enrollTotp(client: PocketBase): Promise<string> {
  const setup: TotpSetupResponse = await client.send(TOTP_SETUP_PATH, {
    method: POST_METHOD,
  });
  await client.send(TOTP_ENABLE_PATH, {
    method: POST_METHOD,
    body: { code: totp.getCode(setup.secret, getUnixNow()) },
  });
  await client.collection(Collections.Users).authRefresh();

  return setup.secret;
}

/** Из параллельных запросов: сколько прошло */
async function countFulfilled(requests: Promise<unknown>[]): Promise<number> {
  const results = await Promise.allSettled(requests);

  return results.filter((result) => result.status === 'fulfilled').length;
}

/** WAV-заголовок и тишина: PocketBase распознаёт файл как audio/wav */
function createWav(dataSize: number): Blob {
  const header = new Uint8Array(WAV_HEADER_SIZE);
  const view = new DataView(header.buffer);
  const writeAscii = (offset: number, text: string): void => {
    for (let index = 0; index < text.length; index++) {
      header[offset + index] = text.charCodeAt(index);
    }
  };
  // смещения полей - по формату WAV
  writeAscii(0, 'RIFF');
  view.setUint32(
    4,
    WAV_HEADER_SIZE - RIFF_CHUNK_HEADER_SIZE + dataSize,
    LITTLE_ENDIAN
  );
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, WAV_FMT_SIZE, LITTLE_ENDIAN);
  view.setUint16(20, WAV_PCM_FORMAT, LITTLE_ENDIAN);
  view.setUint16(22, WAV_CHANNELS, LITTLE_ENDIAN);
  view.setUint32(24, WAV_SAMPLE_RATE, LITTLE_ENDIAN);
  view.setUint32(28, WAV_SAMPLE_RATE * WAV_BLOCK_ALIGN, LITTLE_ENDIAN);
  view.setUint16(32, WAV_BLOCK_ALIGN, LITTLE_ENDIAN);
  view.setUint16(34, WAV_BITS_PER_SAMPLE, LITTLE_ENDIAN);
  writeAscii(36, 'data');
  view.setUint32(40, dataSize, LITTLE_ENDIAN);

  return new Blob([header, new Uint8Array(dataSize)], { type: WAV_TYPE });
}

/** Файл WAV с тишиной: dataSize байтов данных */
function createWavFile(dataSize: number, name: string): File {
  return new File([createWav(dataSize)], name, { type: WAV_TYPE });
}

/** Файл картинки 1x1 PNG */
function createPngFile(name: string): File {
  return new File([PNG_BYTES], name, { type: PNG_TYPE });
}

/** Сброс 2FA пользователя главным */
function getTotpResetPath(userId: string): string {
  return `/api/bounce/users/${userId}/totp-reset`;
}

/** Фильтр записей проекта */
function getProjectFilter(client: PocketBase, projectId: string): string {
  return client.filter('project = {:projectId}', { projectId });
}

/** Фильтр записей песни */
function getSongFilter(client: PocketBase, songId: string): string {
  return client.filter('song = {:songId}', { songId });
}

/** Ключи --dir, --migrationsDir и --hooksDir для команд pocketbase */
function getDirArgs(dataDir: string, hooksDir = HOOKS_DIR): string[] {
  return [
    '--dir',
    join(dataDir, 'pb_data'),
    '--migrationsDir',
    MIGRATIONS_DIR,
    '--hooksDir',
    hooksDir,
  ];
}

/**
 * Запустить сервер PocketBase на порту
 *
 * Без суперпользователя PocketBase сам открывает в браузере страницу установки; с пустым PATH
 * программу для этого он не найдёт
 */
function spawnServer(port: number, dirArgs: string[]): ChildProcess {
  return spawn(
    PB_BINARY,
    ['serve', '--http', `${LOCALHOST}:${port}`, ...dirArgs],
    {
      stdio: 'ignore',
      env: { ...process.env, PATH: '' },
    }
  );
}

/** Адрес временного сервера */
function getBaseUrl(port: number): string {
  return `http://${LOCALHOST}:${port}`;
}

describe('JPEG: размер из заголовка (lib/jpeg.js)', () => {
  it('ширина и высота из SOF0', () => {
    expect(measureJpeg(createGrayJpeg(COVER_SIZE, COVER_SIZE)).size).toEqual({
      width: 3000,
      height: 3000,
    });
    expect(measureJpeg(createGrayJpeg(2999, 3000)).size).toEqual({
      width: 2999,
      height: 3000,
    });
    expect(measureJpeg(createGrayJpeg(1, 1)).size).toEqual({
      width: 1,
      height: 1,
    });
  });

  it('прогрессивный и прочие SOFn; DHT, DAC и JPG кадром не считаются', () => {
    for (const sof of [0xc1, 0xc2, 0xc3, 0xc5, 0xc7, 0xc9, 0xcb, 0xcd, 0xcf]) {
      expect(measureJpeg(createGrayJpeg(640, 480, { sof })).size).toEqual({
        width: 640,
        height: 480,
      });
    }
    // DHT и DAC до кадра: у них свои данные, размер не из них
    const head = [
      ...createSegment(
        JpegMarker.Dht,
        createSingleCodeTable(HuffmanTableClass.Dc)
      ),
      ...createSegment(JpegMarker.Dac, [0, 1]),
    ];
    expect(
      measureJpeg(createGrayJpeg(COVER_SIZE, COVER_SIZE, { head })).size
    ).toEqual({
      width: 3000,
      height: 3000,
    });
  });

  it('большие EXIF и XMP перед кадром пропускаются, а не читаются', () => {
    const head = [
      ...createAppSegment(0, 14),
      ...createAppSegment(1, 60000),
      ...createAppSegment(1, 60000),
      ...createAppSegment(2, 30000),
    ];
    const { size, readCount } = measureJpeg(
      createGrayJpeg(COVER_SIZE, COVER_SIZE, { head })
    );
    expect(size).toEqual({ width: 3000, height: 3000 });
    expect(readCount).toBeLessThan(100);
  });

  it('заполнители 0xFF перед маркером и RST/TEM без длины', () => {
    const head = [0xff, 0xff, 0xff, 0xff, 0x01, 0xff, 0xd0];
    expect(
      measureJpeg(createGrayJpeg(COVER_SIZE, COVER_SIZE, { head })).size
    ).toEqual({
      width: 3000,
      height: 3000,
    });
  });

  it('файл из одних заполнителей 0xFF не перебирается до конца', () => {
    const head = new Array(BYTES_PER_MB).fill(MARKER_PREFIX);
    const { size, readCount } = measureJpeg(
      createGrayJpeg(COVER_SIZE, COVER_SIZE, { head })
    );
    expect(size).toBeNull();
    expect(readCount).toBeLessThan(20_000);
  });

  it('не JPEG, обрезанный файл, данные или конец без кадра - null', () => {
    const pngBytes = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d,
    ]);
    expect(measureJpeg(pngBytes).size).toBeNull();
    expect(measureJpeg(new Uint8Array()).size).toBeNull();
    const full = createGrayJpeg(COVER_SIZE, COVER_SIZE, {
      head: createAppSegment(1, 1000),
    });
    expect(measureJpeg(full.subarray(0, 600)).size).toBeNull();
    // обрыв посреди заголовка кадра
    expect(measureJpeg(full.subarray(0, 1080)).size).toBeNull();
    const noFrame = new Uint8Array([
      MARKER_PREFIX,
      JpegMarker.Soi,
      ...createSegment(JpegMarker.Sos, SCAN_HEADER),
      0,
      0,
    ]);
    expect(measureJpeg(noFrame).size).toBeNull();
    const startAndEnd = new Uint8Array([
      MARKER_PREFIX,
      JpegMarker.Soi,
      ...END_MARKER,
    ]);
    expect(measureJpeg(startAndEnd).size).toBeNull();
    // мусор вместо маркера
    expect(
      measureJpeg(new Uint8Array([MARKER_PREFIX, JpegMarker.Soi, 0x12, 0x34]))
        .size
    ).toBeNull();
  });
});

describe.skipIf(IS_PB_SKIPPED)('PocketBase: бинарник', () => {
  it('на месте', () => {
    if (IS_BINARY_MISSING) {
      throw new Error(
        'Нет pocketbase/bin/pocketbase, интеграционные тесты не запустить. Запустите ' +
          'tools/pocketbase.sh: при первом запуске он скачает PocketBase из pocketbase/VERSION ' +
          '(сервер после этого можно остановить). Пропустить эти тесты осознанно: BOUNCE_SKIP_PB=1.'
      );
    }
  });
});

describe.skipIf(SHOULD_SKIP_SERVER_TESTS)(
  'PocketBase: доступ, проекты, заметки, 2FA',
  () => {
    let dataDir = '';
    let baseUrl = '';
    let serverProcess: ChildProcess | undefined;
    // konan - главный, bob и carol - участники с 2FA, dave - без 2FA, erin - с 2FA, но проекты
    // создавать не может
    const testUsers: Record<string, TestUser> = {};
    let project: Project;
    let templates: StageTemplate[] = [];
    // --dir, --migrationsDir, --hooksDir: команды pocketbase рядом с запущенным сервером
    let dirArgs: string[] = [];

    beforeAll(async () => {
      dataDir = mkdtempSync(join(tmpdir(), 'bounce-pb-'));
      dirArgs = getDirArgs(dataDir);
      execFileSync(PB_BINARY, [
        'superuser',
        'upsert',
        SUPERUSER.email,
        SUPERUSER.password,
        ...dirArgs,
      ]);
      execFileSync(PB_BINARY, [
        'bounce-admin',
        'konan',
        PASSWORD,
        'Konan',
        ...dirArgs,
      ]);
      const port = await getFreePort();
      baseUrl = getBaseUrl(port);
      serverProcess = spawnServer(port, dirArgs);
      await waitForHealth(baseUrl);

      // тесты шлют запросы быстрее человека: ограничение частоты им мешает
      const superuserClient = new PocketBase(baseUrl);
      await superuserClient
        .collection(Collections.Superusers)
        .authWithPassword(SUPERUSER.email, SUPERUSER.password);
      await superuserClient.settings.update({ rateLimits: { enabled: false } });

      const konan = new PocketBase(baseUrl);
      const konanAuth = await konan
        .collection(Collections.Users)
        .authWithPassword('konan', PASSWORD);
      testUsers.konan = {
        client: konan,
        id: konanAuth.record.id,
        secret: await enrollTotp(konan),
      };

      for (const name of ['bob', 'carol', 'dave', 'erin']) {
        const created = await getCollection(konan, Collections.Users).create({
          username: name,
          name: name.toUpperCase(),
          password: PASSWORD,
          passwordConfirm: PASSWORD,
          can_create_projects: name !== 'erin',
        });
        const client = new PocketBase(baseUrl);
        await client
          .collection(Collections.Users)
          .authWithPassword(name, PASSWORD);
        let secret = '';

        if (name !== 'dave') {
          secret = await enrollTotp(client);
        }

        testUsers[name] = { client, id: created.id, secret };
      }

      const bob = testUsers.bob;

      if (!bob) {
        throw new Error('нет bob');
      }

      const konanId = testUsers.konan?.id ?? '';
      project = await createProject(bob.client, {
        isReleaseEnabled: true,
        name: 'Дуэт',
        owner: bob.id,
        roles: { [ProjectRole.Editor]: [konanId] },
      });
      // шаблон проекта сначала пустой; для тестов песен - два этапа
      const stageTemplates = getCollection(
        bob.client,
        Collections.StageTemplates
      );
      await stageTemplates.create({
        project: project.id,
        title: 'Демо',
        position: 0,
        substeps: [],
      });
      await stageTemplates.create({
        project: project.id,
        title: 'Запись',
        position: 1,
        substeps: [
          { id: 'sub000000000001', title: 'Бас' },
          { id: 'sub000000000002', title: 'Вокал' },
        ],
      });
      templates = await stageTemplates.getFullList<StageTemplate>({
        filter: getProjectFilter(bob.client, project.id),
        sort: 'position',
      });
    });

    afterAll(() => {
      if (serverProcess) {
        serverProcess.kill();
      }

      if (dataDir) {
        rmSync(dataDir, { recursive: true, force: true });
      }
    });

    /** Тестовый пользователь по имени */
    function getUser(name: string): TestUser {
      const user = testUsers[name];

      if (!user) {
        throw new Error(`нет ${name}`);
      }

      return user;
    }

    /** Новый клиент без входа */
    function createClient(): PocketBase {
      return new PocketBase(baseUrl);
    }

    /** Новый пользователь, вошедший паролем (2FA ещё не подключена) */
    async function createSignedInUser(username: string): Promise<PocketBase> {
      await getCollection(getUser('konan').client, Collections.Users).create({
        username,
        name: username,
        password: PASSWORD,
        passwordConfirm: PASSWORD,
      });
      const client = createClient();
      await client
        .collection(Collections.Users)
        .authWithPassword(username, PASSWORD);

      return client;
    }

    /** Новый пользователь с подключённой 2FA */
    async function createEnrolledUser(username: string): Promise<TestMember> {
      const client = await createSignedInUser(username);
      await enrollTotp(client);

      return { client, id: client.authStore.record?.id ?? '' };
    }

    describe('вход и 2FA', () => {
      it('с 2FA без кода токена нет, с неверным тоже; верный код - один раз', async () => {
        const client = createClient();
        const usersCollection = client.collection(Collections.Users);
        // SDK заменяет тело запроса целиком, поэтому логин и пароль - в нём же
        const loginWithCode = (code: string): Promise<unknown> =>
          usersCollection.authWithPassword('konan', PASSWORD, {
            body: { identity: 'konan', password: PASSWORD, code },
          });
        const withoutCode = await getRejection(
          usersCollection.authWithPassword('konan', PASSWORD)
        );
        expect(getErrorCode(withoutCode)).toBe('totp_required');
        expect(getErrorCode(await getRejection(loginWithCode('1')))).toBe(
          'totp_invalid'
        );
        // следующий шаг времени: код подключения уже израсходован
        const code = totp.getCode(
          getUser('konan').secret,
          getUnixNow() + TOTP_STEP_SECONDS
        );
        await loginWithCode(code);
        expect(client.authStore.isValid).toBe(true);
        expect(getErrorCode(await getRejection(loginWithCode(code)))).toBe(
          'totp_invalid'
        );
      });

      it('один код - один вход и при параллельных запросах', async () => {
        const secret = await enrollTotp(await createSignedInUser('gina'));
        const code = totp.getCode(secret, getUnixNow() + TOTP_STEP_SECONDS);
        const login = (): Promise<unknown> =>
          createClient()
            .collection(Collections.Users)
            .authWithPassword('gina', PASSWORD, {
              body: { identity: 'gina', password: PASSWORD, code },
            });
        expect(
          await countFulfilled(Array.from({ length: PARALLEL_LOGINS }, login))
        ).toBe(1);
        expect(getErrorCode(await getRejection(login()))).toBe('totp_invalid');
      });

      it('ключ 2FA подтверждается одним кодом один раз и при параллельных запросах', async () => {
        const client = await createSignedInUser('hana');
        const setup: TotpSetupResponse = await client.send(TOTP_SETUP_PATH, {
          method: POST_METHOD,
        });
        const code = totp.getCode(setup.secret, getUnixNow());
        // requestKey: null - иначе SDK сам отменяет одинаковые запросы, кроме последнего
        const enable = (): Promise<unknown> =>
          client.send(TOTP_ENABLE_PATH, {
            method: POST_METHOD,
            body: { code },
            requestKey: null,
          });
        // окно гонки здесь уже, чем при входе: запросов больше (без атомарной отметки - 2-4 из 20)
        expect(
          await countFulfilled(Array.from({ length: PARALLEL_ENABLES }, enable))
        ).toBe(1);
        await client.collection(Collections.Users).authRefresh();
        expect(client.authStore.record?.totp_enabled).toBe(true);
      });

      it('о 2FA не говорится, пока пароль неверный', async () => {
        const client = createClient();
        const error = await getRejection(
          client
            .collection(Collections.Users)
            .authWithPassword('konan', WRONG_PASSWORD)
        );
        expect(getErrorCode(error)).toBe('');
      });

      it('без подключённой 2FA данных нет', async () => {
        const dave = getUser('dave').client;
        expect(
          (await getCollection(dave, Collections.Projects).getList()).items
        ).toHaveLength(0);
        expect(
          (await getCollection(dave, Collections.Users).getList()).items
        ).toHaveLength(0);
        await expect(
          createProject(dave, { name: 'Свой', owner: getUser('dave').id })
        ).rejects.toThrow();
      });

      it('2FA нельзя выключить себе через API', async () => {
        const bob = getUser('bob');
        await expect(
          getCollection(bob.client, Collections.Users).update(bob.id, {
            totp_enabled: false,
          })
        ).rejects.toThrow();
      });
    });

    describe('2FA по желанию', () => {
      it('без прав создавать проекты вход и данные доступны без 2FA, с правами - только с ней', async () => {
        const bob = getUser('bob');
        const client = await createSignedInUser('noemi');
        const id = client.authStore.record?.id ?? '';
        const shared = await createProject(bob.client, {
          name: 'Без 2FA',
          owner: bob.id,
          roles: { [ProjectRole.Commenter]: [id] },
        });
        const projects = getCollection(client, Collections.Projects);
        expect((await projects.getOne(shared.id)).name).toBe('Без 2FA');
        await expect(
          createProject(client, { name: 'Свой', owner: id })
        ).rejects.toThrow();

        await getCollection(getUser('konan').client, Collections.Users).update(
          id,
          { can_create_projects: true }
        );
        expect((await projects.getList()).items).toHaveLength(0);
        await enrollTotp(client);
        expect((await projects.getOne(shared.id)).id).toBe(shared.id);
      });

      it('неподтверждённый ключ не меняется при повторном открытии экрана', async () => {
        const client = await createSignedInUser('petra');
        const getSetup = (): Promise<TotpSetupResponse> =>
          client.send(TOTP_SETUP_PATH, { method: POST_METHOD });
        const first = await getSetup();
        expect((await getSetup()).secret).toBe(first.secret);
      });

      it('отключает сам по коду, если она не обязательна', async () => {
        const client = await createSignedInUser('quinn');
        const secret = await enrollTotp(client);
        const disable = (code: string): Promise<unknown> =>
          client.send(TOTP_DISABLE_PATH, {
            method: POST_METHOD,
            body: { code },
          });
        expect(getErrorCode(await getRejection(disable('1')))).toBe(
          'totp_invalid'
        );
        await disable(totp.getCode(secret, getUnixNow() + TOTP_STEP_SECONDS));
        await createClient()
          .collection(Collections.Users)
          .authWithPassword('quinn', PASSWORD);

        const bob = getUser('bob');
        expect(
          await getRejectionStatus(
            bob.client.send(TOTP_DISABLE_PATH, {
              method: POST_METHOD,
              body: { code: '1' },
            })
          )
        ).toBe(FORBIDDEN_STATUS);
      });
    });

    describe('кто кого видит', () => {
      it('только участников общих проектов, в том числе ушедших; администратор - всех', async () => {
        const bob = getUser('bob');
        const one = await createEnrolledUser('rita');
        const two = await createEnrolledUser('sven');
        const other = await createEnrolledUser('tina');
        const shared = await createProject(bob.client, {
          name: 'Общий',
          owner: bob.id,
          roles: { [ProjectRole.Commenter]: [one.id, two.id] },
        });
        await createProject(bob.client, {
          name: 'Отдельный',
          owner: bob.id,
          roles: { [ProjectRole.Commenter]: [other.id] },
        });
        const getVisibleIds = async (client: PocketBase): Promise<string[]> =>
          (await getCollection(client, Collections.Users).getFullList())
            .map((user) => user.id)
            .sort();
        expect(await getVisibleIds(one.client)).toEqual(
          [one.id, two.id, bob.id].sort()
        );
        expect(await getVisibleIds(other.client)).toEqual(
          [other.id, bob.id].sort()
        );
        await expect(
          getCollection(one.client, Collections.Users).getOne(other.id)
        ).rejects.toThrow();
        expect(await getVisibleIds(getUser('konan').client)).toContain(
          other.id
        );

        // ушедший виден оставшимся, но сам проекта и его людей больше не видит
        await getCollection(bob.client, Collections.Projects).update(
          shared.id,
          { 'commenters-': two.id }
        );
        expect(await getVisibleIds(one.client)).toContain(two.id);
        expect(await getVisibleIds(two.client)).toEqual([two.id]);
      });

      it('список людей проекта не подменить запросом', async () => {
        const bob = getUser('bob');
        const outsider = await createEnrolledUser('ursula');
        const own = await createProject(bob.client, {
          name: 'Подмена',
          owner: bob.id,
        });
        await getCollection(bob.client, Collections.Projects).update(own.id, {
          people: [outsider.id],
        });
        await expect(
          getCollection(bob.client, Collections.Users).getOne(outsider.id)
        ).rejects.toThrow();
      });
    });

    describe('право загружать файлы', () => {
      it('приходит с ролью, владелец меняет его отдельно; сервер проверяет заметки', async () => {
        const bob = getUser('bob');
        const writer = await createEnrolledUser('vera');
        const worker = await createEnrolledUser('wim');
        const shared = await createProject(bob.client, {
          name: 'Файлы',
          owner: bob.id,
          roles: {
            [ProjectRole.Commenter]: [writer.id],
            [ProjectRole.Contributor]: [worker.id],
          },
        });
        const projects = getCollection(bob.client, Collections.Projects);
        const addFileNote = (member: TestMember): Promise<unknown> =>
          createNote(member.client, { project: shared.id }, member.id, {
            text: 'Запись',
            images: [createPngFile('a.png')],
            audio: [],
          });
        expect(shared.uploaders).toEqual([worker.id]);
        await addFileNote(worker);
        await expect(addFileNote(writer)).rejects.toThrow();

        await projects.update(shared.id, { 'uploaders+': writer.id });
        await projects.update(shared.id, { 'uploaders-': worker.id });
        await addFileNote(writer);
        await expect(addFileNote(worker)).rejects.toThrow();
        await createNote(worker.client, { project: shared.id }, worker.id, {
          text: 'Только текст',
          images: [],
          audio: [],
        });

        // выбор владельца переживает другие правки, а новая роль приносит своё значение
        const renamed = await projects.update(shared.id, { name: 'Файлы 2' });
        expect(renamed.uploaders).toEqual([writer.id]);
        const moved = await projects.update(shared.id, {
          'commenters-': writer.id,
          'viewers+': writer.id,
        });
        expect(moved.uploaders).toEqual([]);
        await expect(
          getCollection(writer.client, Collections.Projects).update(shared.id, {
            'uploaders+': writer.id,
          })
        ).rejects.toThrow();
      });
    });

    describe('одноразовые ссылки', () => {
      /** Приглашение в проект bob */
      function createInvite(
        client: PocketBase,
        projectId: string,
        body: AbstractObject = {}
      ): Promise<AccessLinkResponse> {
        return client.send(`/api/bounce/projects/${projectId}/invites`, {
          method: POST_METHOD,
          body: { name: 'Новый человек', role: 'commenter', ...body },
        });
      }

      /** Запрос по ссылке */
      function sendLink(
        client: PocketBase,
        action: string,
        body: AbstractObject
      ): Promise<AbstractObject> {
        return client.send(`/api/bounce/access-links/${action}`, {
          method: POST_METHOD,
          body,
          requestKey: null,
        });
      }

      it('приглашение: новая учётная запись попадает только в этот проект, ссылка - один раз', async () => {
        const bob = getUser('bob');
        const own = await createProject(bob.client, {
          name: 'По ссылке',
          owner: bob.id,
        });
        const { token } = await createInvite(bob.client, own.id, {
          can_upload: true,
        });
        const guest = createClient();
        expect(await sendLink(guest, 'view', { token })).toMatchObject({
          kind: 'invite',
          name: 'Новый человек',
          role: 'commenter',
          project: 'По ссылке',
        });
        const newUser = { token, name: 'Xenia', password: PASSWORD };
        expect(
          getErrorCode(
            await getRejection(
              sendLink(guest, 'register', { ...newUser, username: 'bob' })
            )
          )
        ).toBe('username_taken');
        // из параллельных регистраций по одной ссылке проходит одна
        const register = (index: number): Promise<unknown> =>
          sendLink(guest, 'register', {
            ...newUser,
            username: `xenia${index}`,
            is_admin: true,
            can_create_projects: true,
          });
        expect(
          await countFulfilled([register(1), register(2), register(3)])
        ).toBe(1);

        const saved = await getCollection(
          bob.client,
          Collections.Projects
        ).getOne(own.id);
        expect(saved.commenters).toHaveLength(1);
        expect(saved.uploaders).toEqual(saved.commenters);
        const created = await getCollection(
          bob.client,
          Collections.Users
        ).getOne(saved.commenters?.[0] ?? '');
        expect(created.is_admin).toBe(false);
        expect(created.can_create_projects).toBe(false);
        await guest
          .collection(Collections.Users)
          .authWithPassword(created.username, PASSWORD);
        expect(
          (await getCollection(guest, Collections.Projects).getFullList()).map(
            (item) => item.id
          )
        ).toEqual([own.id]);
        expect(
          getErrorCode(await getRejection(sendLink(guest, 'view', { token })))
        ).toBe('link_invalid');
      });

      it('приглашает владелец, а не редактор; отозванная и просроченная ссылки не действуют', async () => {
        const bob = getUser('bob');
        const konan = getUser('konan');
        expect(
          await getRejectionStatus(createInvite(konan.client, project.id))
        ).toBe(FORBIDDEN_STATUS);
        await expect(
          createInvite(bob.client, project.id, { role: 'owner' })
        ).rejects.toThrow();

        const links = getCollection(bob.client, Collections.AccessLinks);
        const revoked = await createInvite(bob.client, project.id);
        const listed = await links.getOne(revoked.id);
        expect(JSON.stringify(listed)).not.toContain('token');
        await expect(
          getCollection(konan.client, Collections.AccessLinks).getOne(
            revoked.id
          )
        ).rejects.toThrow();
        await links.delete(revoked.id);
        const guest = createClient();
        await expect(
          sendLink(guest, 'view', { token: revoked.token })
        ).rejects.toThrow();

        const expired = await createInvite(bob.client, project.id);
        const superuser = createClient();
        await superuser
          .collection(Collections.Superusers)
          .authWithPassword(SUPERUSER.email, SUPERUSER.password);
        await superuser
          .collection(Collections.AccessLinks)
          .update(expired.id, { expires_at: getDayFromNow(-1) });
        await expect(
          sendLink(guest, 'register', {
            token: expired.token,
            username: 'late',
            name: 'Late',
            password: PASSWORD,
          })
        ).rejects.toThrow();
        expect(
          (await links.getFullList()).some((link) => link.id === expired.id)
        ).toBe(false);
      });

      it('у кого учётная запись есть - вступает; уже участник ссылку не гасит', async () => {
        const bob = getUser('bob');
        const own = await createProject(bob.client, {
          name: 'Вступить',
          owner: bob.id,
        });
        const { token } = await createInvite(bob.client, own.id, {
          role: 'viewer',
        });
        await expect(
          sendLink(createClient(), 'join', { token })
        ).rejects.toThrow();
        expect(await sendLink(bob.client, 'join', { token })).toEqual({
          project: own.id,
        });
        const erin = getUser('erin');
        await sendLink(erin.client, 'join', { token });
        const saved = await getCollection(
          erin.client,
          Collections.Projects
        ).getOne(own.id);
        expect(saved.viewers).toEqual([erin.id]);
        await expect(
          sendLink(getUser('carol').client, 'join', { token })
        ).rejects.toThrow();
      });

      it('новый пароль: пригласивший выдаёт ссылку своим, пока у него есть право', async () => {
        const users = getCollection(getUser('konan').client, Collections.Users);
        const inviter = await createEnrolledUser('inna');
        await users.update(inviter.id, { can_create_projects: true });
        const own = await createProject(inviter.client, {
          name: 'Приглашённые',
          owner: inviter.id,
        });
        const { token } = await createInvite(inviter.client, own.id, {
          role: 'viewer',
        });
        const guest = createClient();
        await sendLink(guest, 'register', {
          token,
          username: 'petya',
          name: 'Петя',
          password: PASSWORD,
        });
        const petya = await users.getFirstListItem('username = "petya"');
        const requestLink = (client: PocketBase): Promise<AccessLinkResponse> =>
          client.send(`/api/bounce/users/${petya.id}/password-link`, {
            method: POST_METHOD,
            requestKey: null,
          });
        const checkIsRefused = async (client: PocketBase): Promise<void> => {
          expect(await getRejectionStatus(requestLink(client))).toBe(
            FORBIDDEN_STATUS
          );
        };
        // чужой создатель проектов - нет
        await checkIsRefused(getUser('bob').client);
        const stale = await requestLink(inviter.client);
        // приглашённый сам получил право: и новой ссылки нет, и прежняя не действует
        await users.update(petya.id, { can_create_projects: true });
        await checkIsRefused(inviter.client);
        await expect(
          sendLink(guest, 'password', {
            token: stale.token,
            password: NEW_PASSWORD,
          })
        ).rejects.toThrow();
        await users.update(petya.id, { can_create_projects: false });
        // право забрали у пригласившего
        await users.update(inviter.id, { can_create_projects: false });
        await checkIsRefused(inviter.client);
        await expect(
          sendLink(guest, 'view', { token: stale.token })
        ).rejects.toThrow();
        await users.update(inviter.id, { can_create_projects: true });
        const link = await requestLink(inviter.client);
        expect(
          await sendLink(guest, 'password', {
            token: link.token,
            password: NEW_PASSWORD,
          })
        ).toEqual({ username: 'petya' });
      });

      it('новый пароль: ссылку выдаёт администратор, сессии закрываются, 2FA остаётся', async () => {
        const member = await createEnrolledUser('yara');
        const path = `/api/bounce/users/${member.id}/password-link`;
        expect(
          await getRejectionStatus(
            getUser('bob').client.send(path, { method: POST_METHOD })
          )
        ).toBe(FORBIDDEN_STATUS);
        const konan = getUser('konan').client;
        const first: AccessLinkResponse = await konan.send(path, {
          method: POST_METHOD,
        });
        const second: AccessLinkResponse = await konan.send(path, {
          method: POST_METHOD,
        });
        const guest = createClient();
        await expect(
          sendLink(guest, 'view', { token: first.token })
        ).rejects.toThrow();
        await expect(
          sendLink(guest, 'register', {
            token: second.token,
            username: 'zoe',
            name: 'Zoe',
            password: PASSWORD,
          })
        ).rejects.toThrow();
        expect(
          await sendLink(guest, 'password', {
            token: second.token,
            password: NEW_PASSWORD,
          })
        ).toEqual({ username: 'yara' });
        await expect(
          member.client.collection(Collections.Users).authRefresh()
        ).rejects.toThrow();
        expect(
          getErrorCode(
            await getRejection(
              guest
                .collection(Collections.Users)
                .authWithPassword('yara', NEW_PASSWORD)
            )
          )
        ).toBe('totp_required');
        await expect(
          sendLink(guest, 'password', {
            token: second.token,
            password: PASSWORD,
          })
        ).rejects.toThrow();
      });
    });

    describe('удаление и блокировка учётной записи', () => {
      /** Запрос к маршруту учётной записи */
      function sendAccount(
        client: PocketBase,
        userId: string,
        action: string,
        body: AbstractObject = {}
      ): Promise<AbstractObject> {
        return client.send(`/api/bounce/users/${userId}/${action}`, {
          method: POST_METHOD,
          body,
          requestKey: null,
        });
      }

      /** Новый человек по приглашению владельца в его проект */
      async function inviteUser(
        owner: TestUser,
        projectId: string,
        username: string
      ): Promise<TestMember> {
        const { token } = await owner.client.send<AccessLinkResponse>(
          `/api/bounce/projects/${projectId}/invites`,
          {
            method: POST_METHOD,
            body: { name: username, role: 'contributor', can_upload: true },
          }
        );
        const client = createClient();
        await client.send('/api/bounce/access-links/register', {
          method: POST_METHOD,
          body: { token, username, name: username, password: PASSWORD },
        });
        await client
          .collection(Collections.Users)
          .authWithPassword(username, PASSWORD);

        return { client, id: client.authStore.record?.id ?? '' };
      }

      it('после удаления участника проект сохраняется, а список людей чист', async () => {
        const bob = getUser('bob');
        const member = await createEnrolledUser('wanda');
        const own = await createProject(bob.client, {
          name: 'Без Ванды',
          owner: bob.id,
          roles: { [ProjectRole.Contributor]: [member.id] },
        });
        await getCollection(getUser('konan').client, Collections.Users).delete(
          member.id
        );
        const saved = await getCollection(
          bob.client,
          Collections.Projects
        ).update(own.id, { name: 'Сохранился' });
        expect(saved.name).toBe('Сохранился');
      });

      it('удаляет пригласивший: личное стирается, общее остаётся с подписью', async () => {
        const bob = getUser('bob');
        const own = await createProject(bob.client, {
          name: 'С приглашённым',
          owner: bob.id,
        });
        const guest = await inviteUser(bob, own.id, 'yuri');
        const other = await inviteUser(bob, own.id, 'zoya');
        const shared = await createNote(
          guest.client,
          { project: own.id },
          guest.id,
          { text: 'общая' }
        );
        const hidden = await createNote(
          guest.client,
          { project: own.id },
          guest.id,
          { text: 'только мне', visibility: 'private' }
        );
        const task = await createTask(bob.client, {
          project: own.id,
          title: 'Дело',
          author: bob.id,
          assignees: [guest.id, other.id],
        });

        // не пригласивший, другой приглашённый и сам человек - нельзя
        for (const client of [
          getUser('carol').client,
          other.client,
          guest.client,
        ]) {
          expect(
            await getRejectionStatus(sendAccount(client, guest.id, 'remove'))
          ).toBe(FORBIDDEN_STATUS);
        }
        // блокирует только администратор
        expect(
          await getRejectionStatus(sendAccount(bob.client, guest.id, 'block'))
        ).toBe(FORBIDDEN_STATUS);
        // приписать себе чужого человека нельзя
        expect(
          await getRejectionStatus(
            getCollection(getUser('konan').client, Collections.Users).update(
              other.id,
              { invited_by: getUser('carol').id }
            )
          )
        ).toBe(404);

        await sendAccount(bob.client, guest.id, 'remove');
        const erased = await getCollection(
          other.client,
          Collections.Users
        ).getOne(guest.id);
        expect(
          await createClient().send(`/api/bounce/users/${erased.id}/state`, {})
        ).toEqual({ state: 'deleted' });
        expect([erased.name, erased.deleted, erased.disabled]).toEqual([
          'Удалённый пользователь',
          true,
          true,
        ]);
        expect(erased.username).toBe(`deleted-${guest.id}`);
        const notes = getCollection(bob.client, Collections.Notes);
        expect((await notes.getOne(shared.id)).author).toBe(guest.id);
        const superuser = createClient();
        await superuser
          .collection(Collections.Superusers)
          .authWithPassword(SUPERUSER.email, SUPERUSER.password);
        await expect(
          getCollection(superuser, Collections.Notes).getOne(hidden.id)
        ).rejects.toThrow();
        const saved = await getCollection(
          bob.client,
          Collections.Projects
        ).getOne(own.id);
        expect(saved.contributors).toEqual([other.id]);
        expect(saved.uploaders).toEqual([other.id]);
        expect(
          (await getCollection(bob.client, Collections.Tasks).getOne(task.id))
            .assignees
        ).toEqual([other.id]);
        await expect(
          guest.client.collection(Collections.Users).authRefresh()
        ).rejects.toThrow();
        await expect(
          createClient()
            .collection(Collections.Users)
            .authWithPassword('yuri', PASSWORD)
        ).rejects.toThrow();
        // удалённого не изменить даже администратору
        expect(
          await getRejectionStatus(
            getCollection(getUser('konan').client, Collections.Users).update(
              guest.id,
              { disabled: false }
            )
          )
        ).toBe(404);
        await getCollection(bob.client, Collections.Projects).update(own.id, {
          name: 'Сохраняется и потом',
        });

        // вместе с заметками: ссылаться больше некому - записи нет совсем
        const byOther = await createNote(
          other.client,
          { project: own.id },
          other.id,
          { text: 'тоже общая' }
        );
        await sendAccount(bob.client, other.id, 'remove', {
          delete_notes: true,
        });
        await expect(notes.getOne(byOther.id)).rejects.toThrow();
        await expect(
          getCollection(getUser('konan').client, Collections.Users).getOne(
            other.id
          )
        ).rejects.toThrow();
      });

      it('проекты человека: решает администратор, без решения - отказ целиком', async () => {
        const konan = getUser('konan');
        const bob = getUser('bob');
        const users = getCollection(konan.client, Collections.Users);
        const heir = await createEnrolledUser('heir_one');
        const boss = await createEnrolledUser('boss_one');
        await users.update(boss.id, { can_create_projects: true });
        const kept = await createProject(boss.client, {
          name: 'Передать',
          owner: boss.id,
          roles: { [ProjectRole.Contributor]: [heir.id] },
        });
        const dropped = await createProject(boss.client, {
          name: 'Стереть',
          owner: boss.id,
        });
        const described = await sendAccount(konan.client, boss.id, 'projects');
        expect(described).toEqual({
          has_projects: true,
          projects: [
            {
              id: kept.id,
              name: 'Передать',
              people: [{ id: heir.id, name: 'heir_one' }],
            },
            { id: dropped.id, name: 'Стереть', people: [] },
          ],
        });

        const bossProjects = getCollection(boss.client, Collections.Projects);
        // по второму проекту решения нет, а первый - не участнику: ничего не меняется
        for (const projects of [
          { [kept.id]: heir.id },
          { [kept.id]: bob.id, [dropped.id]: null },
        ]) {
          expect(
            await getRejectionStatus(
              sendAccount(konan.client, boss.id, 'remove', { projects })
            )
          ).toBe(400);
        }
        expect((await bossProjects.getOne(kept.id)).owner).toBe(boss.id);

        await sendAccount(konan.client, boss.id, 'remove', {
          projects: { [kept.id]: heir.id, [dropped.id]: null },
        });
        const saved = await getCollection(
          heir.client,
          Collections.Projects
        ).getOne(kept.id);
        expect([saved.owner, saved.editors, saved.contributors]).toEqual([
          heir.id,
          [],
          [],
        ]);
        await expect(users.getOne(boss.id)).rejects.toThrow();
      });

      it('блокировка передаёт проект, прежний владелец остаётся редактором', async () => {
        const konan = getUser('konan');
        const users = getCollection(konan.client, Collections.Users);
        const heir = await createEnrolledUser('heir_two');
        const boss = await createEnrolledUser('boss_two');
        await users.update(boss.id, { can_create_projects: true });
        const own = await createProject(boss.client, {
          name: 'Под блокировкой',
          owner: boss.id,
          roles: { [ProjectRole.Viewer]: [heir.id] },
        });
        await sendAccount(konan.client, boss.id, 'block', {
          projects: { [own.id]: heir.id },
        });
        expect((await users.getOne(boss.id)).disabled).toBe(true);
        await expect(
          boss.client.collection(Collections.Users).authRefresh()
        ).rejects.toThrow();
        const saved = await getCollection(
          heir.client,
          Collections.Projects
        ).getOne(own.id);
        expect([saved.owner, saved.editors, saved.viewers]).toEqual([
          heir.id,
          [boss.id],
          [],
        ]);
      });

      it('владелец передаёт проект только участнику', async () => {
        const bob = getUser('bob');
        const carol = getUser('carol');
        const own = await createProject(bob.client, {
          name: 'Передача',
          owner: bob.id,
          roles: { [ProjectRole.Editor]: [carol.id] },
        });
        const change = (client: PocketBase, owner: string): Promise<unknown> =>
          client.send(`/api/bounce/projects/${own.id}/owner`, {
            method: POST_METHOD,
            body: { owner },
          });
        expect(await getRejectionStatus(change(carol.client, carol.id))).toBe(
          FORBIDDEN_STATUS
        );
        expect(
          await getRejectionStatus(change(bob.client, getUser('erin').id))
        ).toBe(400);
        await change(bob.client, carol.id);
        const saved = await getCollection(
          carol.client,
          Collections.Projects
        ).getOne(own.id);
        expect([saved.owner, saved.editors]).toEqual([carol.id, [bob.id]]);
      });
    });

    describe('суперпользователь', () => {
      it('через прокси (X-Forwarded-For) не входит и не продлевает вход, напрямую - входит', async () => {
        const viaProxy = createClient();
        viaProxy.beforeSend = (requestUrl, options) => {
          options.headers = {
            ...options.headers,
            'X-Forwarded-For': PROXY_CLIENT_IP,
          };

          return { url: requestUrl, options };
        };
        const authSuperuser = (
          client: PocketBase,
          collection: string
        ): Promise<unknown> =>
          client
            .collection(collection)
            .authWithPassword(SUPERUSER.email, SUPERUSER.password);
        await expect(
          authSuperuser(viaProxy, Collections.Superusers)
        ).rejects.toThrow();
        await expect(
          authSuperuser(viaProxy, SUPERUSERS_COLLECTION_ID)
        ).rejects.toThrow();

        const direct = createClient();
        await authSuperuser(direct, Collections.Superusers);
        viaProxy.authStore.save(
          direct.authStore.token,
          direct.authStore.record
        );
        await expect(
          viaProxy.collection(Collections.Superusers).authRefresh()
        ).rejects.toThrow();

        // обычные пользователи через прокси входят как прежде
        const user = createClient();
        user.beforeSend = viaProxy.beforeSend;
        await user
          .collection(Collections.Users)
          .authWithPassword('dave', PASSWORD);
      });
    });

    describe('пользователи', () => {
      it('регистрации нет, заводит только главный', async () => {
        const anonClient = createClient();
        const newUserBody = {
          username: 'eve',
          name: 'Eve',
          password: PASSWORD,
          passwordConfirm: PASSWORD,
        };
        await expect(
          getCollection(anonClient, Collections.Users).create(newUserBody)
        ).rejects.toThrow();
        await expect(
          getCollection(getUser('bob').client, Collections.Users).create(
            newUserBody
          )
        ).rejects.toThrow();
      });

      it('себе - имя, но не права главного и не логин', async () => {
        const bob = getUser('bob');
        const usersCollection = getCollection(bob.client, Collections.Users);
        expect(
          (await usersCollection.update(bob.id, { name: 'Боб' })).name
        ).toBe('Боб');
        await expect(
          usersCollection.update(bob.id, { is_admin: true })
        ).rejects.toThrow();
        await expect(
          usersCollection.update(bob.id, { username: 'robert' })
        ).rejects.toThrow();
      });

      it('свой аватар: файл закрыт, с токеном открывается и уменьшается', async () => {
        const bob = getUser('bob');
        const avatarPng = Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
          'base64'
        );
        const form = new FormData();
        form.set('avatar', new Blob([avatarPng], { type: PNG_TYPE }), 'me.png');
        const me = await getCollection(bob.client, Collections.Users).update(
          bob.id,
          form
        );
        expect(me.avatar).toBeTruthy();
        const openResponse = await fetch(
          bob.client.files.getURL(me, me.avatar)
        );
        expect(openResponse.status).not.toBe(200);
        const token = await getUser('konan').client.files.getToken();
        const thumbUrl = bob.client.files.getURL(me, me.avatar, {
          token,
          thumb: THUMB_SIZE,
        });
        const thumb = await fetch(thumbUrl);
        expect(thumb.status).toBe(200);
        const otherForm = new FormData();
        otherForm.set(
          'avatar',
          new Blob([avatarPng], { type: PNG_TYPE }),
          'x.png'
        );
        await expect(
          getCollection(getUser('carol').client, Collections.Users).update(
            bob.id,
            otherForm
          )
        ).rejects.toThrow();
      });

      it('логин уникален', async () => {
        await expect(
          getCollection(getUser('konan').client, Collections.Users).create({
            username: 'bob',
            name: 'Второй',
            password: PASSWORD,
            passwordConfirm: PASSWORD,
          })
        ).rejects.toThrow();
      });

      it('главный задаёт пароль другому без старого; себе и не главный - только со старым', async () => {
        const konan = getUser('konan');
        const newPasswordBody = {
          password: NEW_PASSWORD,
          passwordConfirm: NEW_PASSWORD,
        };
        const frank = await getCollection(
          konan.client,
          Collections.Users
        ).create({
          username: 'frank',
          name: 'Frank',
          password: PASSWORD,
          passwordConfirm: PASSWORD,
        });
        const session = createClient();
        await session
          .collection(Collections.Users)
          .authWithPassword('frank', PASSWORD);

        // не главный: чужой пароль не задать, свой - только со старым
        await expect(
          getCollection(getUser('bob').client, Collections.Users).update(
            frank.id,
            newPasswordBody
          )
        ).rejects.toThrow();
        const bob = getUser('bob');
        await expect(
          getCollection(bob.client, Collections.Users).update(
            bob.id,
            newPasswordBody
          )
        ).rejects.toThrow();
        await getCollection(konan.client, Collections.Users).update(
          frank.id,
          newPasswordBody
        );

        // прежние сессии закрыты, вход - только с новым паролем
        await expect(
          session.collection(Collections.Users).authRefresh()
        ).rejects.toThrow();
        await expect(
          createClient()
            .collection(Collections.Users)
            .authWithPassword('frank', PASSWORD)
        ).rejects.toThrow();
        await createClient()
          .collection(Collections.Users)
          .authWithPassword('frank', NEW_PASSWORD);

        // себе - только со старым паролем; поля 2FA и скрытые поля главному по-прежнему закрыты
        await expect(
          getCollection(konan.client, Collections.Users).update(
            konan.id,
            newPasswordBody
          )
        ).rejects.toThrow();
        await expect(
          getCollection(konan.client, Collections.Users).update(frank.id, {
            totp_enabled: true,
          })
        ).rejects.toThrow();
        const seen = await getCollection(
          konan.client,
          Collections.Users
        ).getOne(frank.id);
        expect(seen).not.toHaveProperty('totp_secret');
        expect(seen.totp_enabled).toBe(false);
      });

      // Удаление из раздела "Пользователи" (pages/admin-users): при отказе интерфейс пишет
      // "возможно, он владелец проекта или автор записей". Связи на users: owner проекта и author
      // заметок, задач и публикаций - обязательные и без каскада, поэтому PocketBase отказывает
      // (400); роли в проектах и исполнители - необязательные, человек из них просто убирается.
      it('удаление: только главный и не себя; из ролей и исполнителей убирается, владельца и автора - нет', async () => {
        const konan = getUser('konan');
        const usersCollection = getCollection(konan.client, Collections.Users);
        const kate = await createEnrolledUser('kate');
        const liam = await createEnrolledUser('liam');
        const mona = await createEnrolledUser('mona');
        await usersCollection.update(mona.id, { can_create_projects: true });
        const ownProject = await createProject(mona.client, {
          isReleaseEnabled: true,
          name: 'Удаление',
          owner: mona.id,
          roles: {
            [ProjectRole.Editor]: [kate.id],
            [ProjectRole.Contributor]: [liam.id],
          },
        });
        const song = await createSong(mona.client, ownProject.id, 'Песня', []);
        const stages = getCollection(mona.client, Collections.SongStages);
        const stage = await stages.create({
          song: song.id,
          title: 'Запись',
          position: 0,
          status: StageStatus.not_started,
          assignees: [kate.id, liam.id],
        });
        const tasks = getCollection(mona.client, Collections.Tasks);
        const task = await createTask(mona.client, {
          project: ownProject.id,
          title: 'Задача',
          author: mona.id,
          // единственный исполнитель: каскад по списку удалил бы задачу только при пустом списке
          assignees: [kate.id],
        });
        const posts = getCollection(mona.client, Collections.Posts);
        const post = await createPost(mona.client, {
          project: ownProject.id,
          title: 'Пост',
          author: mona.id,
          anchor: PostAnchor.date,
          offset: 0,
          platforms: [],
          assignees: [kate.id, liam.id],
        });
        const projects = getCollection(mona.client, Collections.Projects);

        // не главный чужую запись не видит для удаления, себя не удалить никому, и главному тоже
        const bobUsers = getCollection(
          getUser('bob').client,
          Collections.Users
        );
        expect(await getRejectionStatus(bobUsers.delete(kate.id))).toBe(404);
        const kateUsers = getCollection(kate.client, Collections.Users);
        expect(await getRejectionStatus(kateUsers.delete(kate.id))).toBe(404);
        expect(await getRejectionStatus(usersCollection.delete(konan.id))).toBe(
          404
        );
        expect((await usersCollection.getOne(kate.id)).username).toBe('kate');

        // редактор и исполнитель без своих записей: удаляется, из ролей и исполнителей убран,
        // проект и записи на месте, его сессия закрыта
        await usersCollection.delete(kate.id);
        await expect(usersCollection.getOne(kate.id)).rejects.toThrow();
        await expect(
          kate.client.collection(Collections.Users).authRefresh()
        ).rejects.toThrow();
        const projectAfter = await projects.getOne(ownProject.id);
        expect([
          projectAfter.owner,
          projectAfter.editors,
          projectAfter.contributors,
        ]).toEqual([mona.id, [], [liam.id]]);
        expect((await stages.getOne(stage.id)).assignees).toEqual([liam.id]);
        expect((await tasks.getOne(task.id)).assignees).toEqual([]);
        expect((await posts.getOne(post.id)).assignees).toEqual([liam.id]);

        // автор заметки, задачи или публикации: отказ целиком - роль и назначения остаются
        const expectLiamRefused = async (): Promise<void> => {
          expect(
            await getRejectionStatus(usersCollection.delete(liam.id))
          ).toBe(400);
          expect((await usersCollection.getOne(liam.id)).username).toBe('liam');
          expect((await projects.getOne(ownProject.id)).contributors).toEqual([
            liam.id,
          ]);
          expect((await stages.getOne(stage.id)).assignees).toEqual([liam.id]);
          expect((await posts.getOne(post.id)).assignees).toEqual([liam.id]);
        };
        const note = await createNote(
          liam.client,
          { project: ownProject.id },
          liam.id,
          {
            text: 'от liam',
          }
        );
        await expectLiamRefused();
        await getCollection(liam.client, Collections.Notes).delete(note.id);
        const taskByLiam = await createTask(liam.client, {
          project: ownProject.id,
          title: 'от liam',
          author: liam.id,
        });
        await expectLiamRefused();
        await getCollection(liam.client, Collections.Tasks).delete(
          taskByLiam.id
        );
        const postByLiam = await createPost(liam.client, {
          project: ownProject.id,
          title: 'от liam',
          author: liam.id,
          anchor: PostAnchor.date,
          offset: 0,
          platforms: [],
        });
        await expectLiamRefused();
        await getCollection(liam.client, Collections.Posts).delete(
          postByLiam.id
        );
        // своих записей не осталось - удаляется
        await usersCollection.delete(liam.id);
        expect((await projects.getOne(ownProject.id)).contributors).toEqual([]);
        expect((await stages.getOne(stage.id)).assignees).toEqual([]);
        expect((await posts.getOne(post.id)).assignees).toEqual([]);

        // владелец проекта: отказ, проект с владельцем на месте; передать проект нельзя, так что
        // сначала владелец удаляет свои проекты сам. Своих задачи и публикации у mona уже нет:
        // отказ - именно из-за проекта
        await tasks.delete(task.id);
        await posts.delete(post.id);
        expect(await getRejectionStatus(usersCollection.delete(mona.id))).toBe(
          400
        );
        expect((await projects.getOne(ownProject.id)).owner).toBe(mona.id);
        await projects.delete(ownProject.id);
        await usersCollection.delete(mona.id);
        await expect(usersCollection.getOne(mona.id)).rejects.toThrow();
      });

      it('отключение: вход и сессии закрыты, записи и роли остаются; включает и отключает только главный, не себя', async () => {
        const konan = getUser('konan');
        const usersCollection = getCollection(konan.client, Collections.Users);
        const nina = await createSignedInUser('nina');
        const secret = await enrollTotp(nina);
        const ninaId = nina.authStore.record?.id ?? '';
        const omar = await createSignedInUser('omar');
        const omarId = omar.authStore.record?.id ?? '';
        const ownProject = await createProject(getUser('bob').client, {
          isReleaseEnabled: true,
          name: 'Отключение',
          owner: getUser('bob').id,
          roles: { [ProjectRole.Contributor]: [ninaId] },
        });
        const note = await createNote(
          nina,
          { project: ownProject.id },
          ninaId,
          { text: 'от nina' }
        );

        // поле не меняют ни себе, ни другим без прав главного; главный - не себе
        const ninaUsers = getCollection(nina, Collections.Users);
        await expect(
          ninaUsers.update(ninaId, { disabled: true })
        ).rejects.toThrow();
        expect(
          await getRejectionStatus(ninaUsers.update(omarId, { disabled: true }))
        ).toBe(404);
        await expect(
          usersCollection.update(konan.id, { disabled: true })
        ).rejects.toThrow();
        expect((await usersCollection.getOne(konan.id)).disabled).toBe(false);
        // своё имя главный по-прежнему меняет
        await usersCollection.update(konan.id, { name: 'Konan' });

        const getState = (id: string): Promise<unknown> =>
          createClient().send(`/api/bounce/users/${id}/state`, {});
        expect(await getState(ninaId)).toEqual({ state: 'active' });
        await usersCollection.update(ninaId, { disabled: true });
        // экран входа без сессии узнаёт, почему она закрылась
        expect(await getState(ninaId)).toEqual({ state: 'blocked' });
        expect(await getState('missing00000000')).toEqual({ state: 'deleted' });
        // прежняя сессия закрыта
        await expect(
          nina.collection(Collections.Users).authRefresh()
        ).rejects.toThrow();
        // вход: неверный пароль - обычный отказ, верные пароль и код - "отключена"
        const loginNina = (password: string): Promise<unknown> => {
          const code = totp.getCode(secret, getUnixNow() + TOTP_STEP_SECONDS);

          return createClient()
            .collection(Collections.Users)
            .authWithPassword('nina', password, {
              body: { identity: 'nina', password, code },
            });
        };
        expect(
          getErrorCode(await getRejection(loginNina(WRONG_PASSWORD)))
        ).toBe('');
        expect(getErrorCode(await getRejection(loginNina(PASSWORD)))).toBe(
          'user_disabled'
        );
        // записи и роль на месте
        const bobClient = getUser('bob').client;
        const savedNote = await getCollection(
          bobClient,
          Collections.Notes
        ).getOne(note.id);
        expect(savedNote.author).toBe(ninaId);
        const savedProject = await getCollection(
          bobClient,
          Collections.Projects
        ).getOne(ownProject.id);
        expect(savedProject.contributors).toEqual([ninaId]);

        // включение возвращает вход (omar - без 2FA, вход паролем)
        await usersCollection.update(omarId, { disabled: true });
        const disabledLogin = await getRejection(
          createClient()
            .collection(Collections.Users)
            .authWithPassword('omar', PASSWORD)
        );
        expect(getErrorCode(disabledLogin)).toBe('user_disabled');
        await usersCollection.update(omarId, { disabled: false });
        const back = createClient();
        await back
          .collection(Collections.Users)
          .authWithPassword('omar', PASSWORD);
        expect(back.authStore.isValid).toBe(true);
      });
    });

    describe('проекты', () => {
      it('проект видят владелец и участники, остальные - нет', async () => {
        const getVisibleProjectIds = async (
          name: string
        ): Promise<string[]> => {
          const visible = await getCollection(
            getUser(name).client,
            Collections.Projects
          ).getFullList();

          return visible.map((visibleProject) => visibleProject.id);
        };
        expect(await getVisibleProjectIds('bob')).toContain(project.id);
        expect(await getVisibleProjectIds('konan')).toContain(project.id);
        expect(await getVisibleProjectIds('carol')).not.toContain(project.id);
      });

      it('новый музыкальный проект пустой: этапы и промо не создаются', async () => {
        const bob = getUser('bob');
        const fresh = await createProject(bob.client, {
          name: 'Пустой',
          owner: bob.id,
        });
        const freshTemplates = await getCollection(
          bob.client,
          Collections.StageTemplates
        ).getFullList({ filter: getProjectFilter(bob.client, fresh.id) });
        expect(freshTemplates).toHaveLength(0);
        expect(fresh.directions).toEqual([ProjectDirection.music]);
        expect(fresh.music_release_enabled).toBe(false);
        const freshPromo = await getCollection(
          bob.client,
          Collections.PromoTemplates
        ).getFullList({ filter: getProjectFilter(bob.client, fresh.id) });
        expect(freshPromo).toHaveLength(0);
        const song = await createSong(bob.client, fresh.id, 'Без этапов', []);
        const stages = await getCollection(
          bob.client,
          Collections.SongStages
        ).getFullList({
          filter: getSongFilter(bob.client, song.id),
        });
        expect(stages).toHaveLength(0);
      });

      it('направления: совместимость старого клиента и запрет пустого или недоступного выбора', async () => {
        const bob = getUser('bob');
        const projects = getCollection(bob.client, Collections.Projects);
        const legacy = await projects.create({
          name: 'Старый клиент',
          owner: bob.id,
        });
        expect(legacy.directions).toEqual([ProjectDirection.music]);
        for (const directions of [[], ['unknown']]) {
          await expect(
            projects.create({ name: 'Нельзя', owner: bob.id, directions })
          ).rejects.toThrow();
          await expect(
            projects.update(legacy.id, { directions })
          ).rejects.toThrow();
        }
        await expect(
          projects.update(legacy.id, { 'directions-': 'music' })
        ).rejects.toThrow();
        await projects.update(legacy.id, { 'directions+': 'video' });
        await projects.update(legacy.id, { 'directions-': 'video' });
        const renamed = await projects.update(legacy.id, { name: 'Новое имя' });
        expect(renamed.directions).toEqual([ProjectDirection.music]);
        await expect(
          getCollection(getUser('konan').client, Collections.Projects).update(
            project.id,
            { directions: ['music'] }
          )
        ).rejects.toThrow();
        expect((await projects.getOne(legacy.id)).directions).toEqual([
          ProjectDirection.music,
        ]);
      });

      it('общие фильтры заметок различают видео, музыку и этапы, не открывая личные записи', async () => {
        const bob = getUser('bob');
        const carol = getUser('carol');
        const own = await getCollection(
          bob.client,
          Collections.Projects
        ).create({
          name: 'Фильтры',
          owner: bob.id,
          commenters: [carol.id],
          directions: ['music', 'video'],
        });
        const song = await createSong(bob.client, own.id, 'Песня', []);
        const video = await getCollection(
          bob.client,
          Collections.Videos
        ).create({ project: own.id, title: 'Клип' });
        const stage = await getCollection(
          bob.client,
          Collections.VideoStages
        ).create({ video: video.id, title: 'Монтаж', status: 'not_started' });
        const general = await createNote(
          bob.client,
          { project: own.id },
          bob.id,
          { text: 'Общая' }
        );
        const music = await createNote(
          bob.client,
          { project: own.id, song: song.id },
          bob.id,
          { text: 'Музыка' }
        );
        const clip = await createNote(
          bob.client,
          { project: own.id, video: video.id },
          bob.id,
          { text: 'Видео' }
        );
        const editing = await createNote(
          bob.client,
          { project: own.id, video: video.id, video_stage: stage.id },
          bob.id,
          { text: 'Этап' }
        );
        const personal = await createNote(
          carol.client,
          { project: own.id, video: video.id, video_stage: stage.id },
          carol.id,
          { text: 'Личная', visibility: 'private' }
        );
        const search = async (
          client: PocketBase,
          patch: Partial<NotesFilter>
        ): Promise<string[]> => {
          const rows = await getCollection(
            client,
            Collections.Notes
          ).getFullList({
            filter: getNotesFilter(client, own.id, {
              ...EMPTY_NOTES_FILTER,
              ...patch,
            }),
          });

          return rows.map((row) => row.id).sort();
        };
        expect(
          await search(bob.client, { direction: ContentDirection.General })
        ).toEqual([general.id]);
        expect(
          await search(bob.client, { direction: ContentDirection.Music })
        ).toEqual([music.id]);
        expect(
          await search(bob.client, { direction: ContentDirection.Video })
        ).toEqual([clip.id, editing.id].sort());
        expect(await search(bob.client, { level: NoteLevel.Video })).toEqual([
          clip.id,
        ]);
        expect(
          await search(bob.client, { level: NoteLevel.Stage, video: video.id })
        ).toEqual([editing.id]);
        expect(
          await search(bob.client, { video: video.id, author: carol.id })
        ).toEqual([]);
        expect(
          await search(carol.client, { level: NoteLevel.Stage, text: 'Личная' })
        ).toEqual([personal.id]);
        expect(await search(bob.client, { level: NoteLevel.Project })).toEqual([
          general.id,
        ]);
      });

      it('видеопубликации: независимые даты по поясу браузера, аккаунты и права', async () => {
        const bob = getUser('bob');
        const writer = getUser('carol');
        const outsider = getUser('erin');
        const projects = getCollection(bob.client, Collections.Projects);
        const own = await projects.create({
          name: 'Видеопубликации',
          owner: bob.id,
          directions: ['video'],
          music_release_enabled: false,
          commenters: [writer.id],
          links: [
            {
              service: 'youtube',
              name: 'Канал',
              url: 'https://youtube.com/@band',
              directions: ['video'],
            },
          ],
        });
        const account = (own.links as { id: string }[])[0]?.id ?? '';
        const videos = getCollection(bob.client, Collections.Videos);
        const video = await videos.create({ project: own.id, title: 'Клип' });
        const posts = getCollection(bob.client, Collections.VideoPosts);
        const main = await posts.create({
          project: own.id,
          video: video.id,
          author: bob.id,
          title: 'Премьера',
          account,
          timezone: 'America/New_York',
          anchor: 'date',
          date: '2026-03-07 12:00:00Z',
          time: '12:00',
        });
        expect(main.scheduled_at).toBe('2026-03-07 17:00:00.000Z');
        expect(main.status).toBe('idea');
        await expect(
          videos.update(video.id, { main_publication: main.id })
        ).rejects.toThrow();
        const relative = await posts.create({
          project: own.id,
          video: video.id,
          author: bob.id,
          title: 'На другой площадке',
          account,
          timezone: 'America/New_York',
          anchor: 'date',
          date: '2026-03-09 00:00:00Z',
          time: '12:00',
        });
        expect(relative.scheduled_at).toBe('2026-03-09 16:00:00.000Z');
        await posts.update(main.id, { date: '2026-03-10 12:00:00Z' });
        expect((await posts.getOne(relative.id)).scheduled_at).toBe(
          '2026-03-09 16:00:00.000Z'
        );
        await expect(
          posts.update(main.id, { anchor: 'main' })
        ).rejects.toThrow();
        await expect(
          posts.update(main.id, { date: '2026-03-08 12:00:00Z', time: '02:30' })
        ).rejects.toThrow();
        await expect(
          posts.update(main.id, { timezone: 'Not/A_Zone' })
        ).rejects.toThrow();
        await expect(
          posts.update(main.id, { account: 'anotheraccount1' })
        ).rejects.toThrow();
        await expect(
          getCollection(writer.client, Collections.VideoPosts).update(main.id, {
            status: 'published',
          })
        ).rejects.toThrow();
        await expect(
          getCollection(outsider.client, Collections.VideoPosts).getOne(main.id)
        ).rejects.toThrow();
        await expect(projects.update(own.id, { links: [] })).rejects.toThrow();
        await projects.update(own.id, {
          links: [
            {
              id: account,
              service: 'youtube',
              name: 'Новое имя',
              url: 'https://youtube.com/@band',
              directions: ['video'],
            },
          ],
        });
        expect((await posts.getOne(main.id)).account).toBe(account);
        const second = await videos.create({
          project: own.id,
          title: 'Другое видео',
        });
        await expect(
          videos.update(second.id, { main_publication: main.id })
        ).rejects.toThrow();
        const preview = new FormData();
        preview.set('preview', createPngFile('publication.png'));
        const withPreview = await posts.update(main.id, preview);
        const fileName = withPreview.preview ?? '';
        expect(
          (await fetch(bob.client.files.getURL(withPreview, fileName))).ok
        ).toBe(false);
        expect(
          (
            await fetch(
              bob.client.files.getURL(withPreview, fileName, {
                token: await bob.client.files.getToken(),
              })
            )
          ).ok
        ).toBe(true);
        expect(
          (
            await fetch(
              outsider.client.files.getURL(withPreview, fileName, {
                token: await outsider.client.files.getToken(),
              })
            )
          ).ok
        ).toBe(false);
        await expect(
          getCollection(writer.client, Collections.VideoPosts).create({
            project: own.id,
            video: video.id,
            author: writer.id,
            title: 'Нельзя',
            account,
            timezone: 'UTC',
          })
        ).rejects.toThrow();
        await expect(
          posts.create({
            project: own.id,
            video: video.id,
            author: bob.id,
            title: 'От основной',
            account,
            timezone: 'UTC',
            anchor: 'main',
          })
        ).rejects.toThrow();
        const forged = await posts.update(main.id, {
          scheduled_at: '2040-01-01 00:00:00Z',
        });
        expect(forged.scheduled_at).toBe('2026-03-10 16:00:00.000Z');
        await posts.delete(main.id);
        expect((await videos.getOne(video.id)).main_publication).toBe('');
        expect((await posts.getOne(relative.id)).scheduled_at).toBe(
          '2026-03-09 16:00:00.000Z'
        );
        expect((await posts.getOne(relative.id)).status).toBe('idea');
        const replacement = await posts.create({
          project: own.id,
          video: video.id,
          author: bob.id,
          title: 'Новая опора',
          account,
          timezone: 'UTC',
          anchor: 'date',
        });
        await videos.delete(video.id);
        await expect(posts.getOne(relative.id)).rejects.toThrow();
        await expect(posts.getOne(replacement.id)).rejects.toThrow();
      });

      it('старое видеопромо не применяется и не блокирует направление и аккаунт', async () => {
        const bob = getUser('bob');
        const projects = getCollection(bob.client, Collections.Projects);
        const own = await projects.create({
          name: 'Архив промо видео',
          owner: bob.id,
          directions: ['music', 'video'],
          links: [
            {
              service: 'vk',
              name: 'Группа',
              url: 'https://vk.com/group',
              directions: ['video'],
            },
          ],
        });
        const account = (own.links as { id: string }[])[0]?.id ?? '';
        const templates = getCollection(bob.client, Collections.PromoTemplates);
        const promo = {
          project: own.id,
          direction: 'video',
          title: 'Тизер',
          account,
          timezone: 'Europe/Moscow',
          anchor: 'main',
          offset: -2,
          time: '18:00',
          comment: 'Текст',
        };
        // Промо-плана у видео больше нет: пользователь его не создаёт
        await expect(templates.create(promo)).rejects.toThrow();
        // Суперпользователь моделирует запись, оставшуюся от прежней версии
        const admin = createClient();
        await admin
          .collection(Collections.Superusers)
          .authWithPassword(SUPERUSER.email, SUPERUSER.password);
        const template = await getCollection(
          admin,
          Collections.PromoTemplates
        ).create(promo);
        const videos = getCollection(bob.client, Collections.Videos);
        const video = await videos.create({ project: own.id, title: 'Ролик' });
        await expect(
          bob.client.send(`/api/bounce/videos/${video.id}/promo`, {
            method: 'POST',
          })
        ).rejects.toThrow();
        const posts = getCollection(bob.client, Collections.VideoPosts);
        expect(
          await posts.getFullList({
            filter: bob.client.filter('video = {:id}', { id: video.id }),
          })
        ).toEqual([]);
        await projects.update(own.id, { links: [] });
        await videos.delete(video.id);
        const blockers = await bob.client.send(
          `/api/bounce/projects/${own.id}/directions`,
          { method: 'GET' }
        );
        expect(blockers.video).toBeNull();
        await projects.update(own.id, { directions: ['music'] });
        expect((await templates.getOne(template.id)).comment).toBe('Текст');
      });

      it('задачи: карточки и этапы в проекте, права, заметки и запрет мультимедиа', async () => {
        const owner = getUser('bob');
        const worker = getUser('konan');
        const commenter = getUser('carol');
        const outsider = getUser('erin');
        const projects = getCollection(owner.client, Collections.Projects);
        const own = await projects.create({
          name: 'Без мультимедиа',
          owner: owner.id,
          directions: ['other'],
          contributors: [worker.id],
          commenters: [commenter.id],
        });
        const cards = getCollection(owner.client, Collections.ProjectTasks);
        const card = await cards.create({ project: own.id, title: 'Встреча' });
        const stages = getCollection(owner.client, Collections.OtherStages);
        const stage = await stages.create({
          project: own.id,
          project_task: card.id,
          title: 'Подготовить встречу',
          assignees: [worker.id],
          substeps: [{ id: 'step', title: 'Согласовать дату', done: false }],
        });
        const second = await cards.create({
          project: own.id,
          title: 'Другая задача',
        });
        const secondStage = await stages.create({
          project: own.id,
          project_task: second.id,
          title: 'Отдельный этап',
        });
        await cards.update(card.id, {
          title: 'Подготовка встречи',
          status: 'paused',
        });
        expect((await cards.getOne(card.id)).title).toBe('Подготовка встречи');
        expect((await cards.getOne(card.id)).status).toBe('paused');
        await cards.update(card.id, { status: 'not_started' });
        for (const member of [worker, commenter, outsider]) {
          await expect(
            getCollection(member.client, Collections.ProjectTasks).create({
              project: own.id,
              title: 'Нельзя',
            })
          ).rejects.toThrow();
          await expect(
            getCollection(member.client, Collections.ProjectTasks).update(
              card.id,
              { title: 'Нельзя' }
            )
          ).rejects.toThrow();
          await expect(
            getCollection(member.client, Collections.ProjectTasks).delete(
              card.id
            )
          ).rejects.toThrow();
        }
        await expect(
          stages.create({
            project: project.id,
            project_task: card.id,
            title: 'Чужой проект',
          })
        ).rejects.toThrow();
        await expect(
          stages.create({ project: own.id, title: 'Нет задачи' })
        ).rejects.toThrow();
        await expect(
          stages.update(stage.id, { project_task: second.id })
        ).rejects.toThrow();
        expect(stage.status).toBe('not_started');
        expect((await stages.getOne(stage.id)).project).toBe(own.id);
        await getCollection(worker.client, Collections.OtherStages).update(
          stage.id,
          { status: 'in_progress', deadline: '2026-11-15 12:00:00.000Z' }
        );
        expect((await cards.getOne(card.id)).status).toBe('active');
        expect((await stages.getOne(secondStage.id)).status).toBe(
          'not_started'
        );
        await stages.update(stage.id, {
          substeps: [{ id: 'step', title: 'Согласовать дату', done: true }],
        });
        const reloaded = createClient();
        reloaded.authStore.save(
          owner.client.authStore.token,
          owner.client.authStore.record
        );
        const savedStage = await getCollection(
          reloaded,
          Collections.OtherStages
        ).getOne(stage.id);
        expect(savedStage.substeps).toEqual([
          { id: 'step', title: 'Согласовать дату', done: true },
        ]);
        expect(savedStage.project_task).toBe(card.id);
        for (const client of [
          worker.client,
          commenter.client,
          outsider.client,
          getUser('dave').client,
        ]) {
          await expect(
            getCollection(client, Collections.OtherStages).create({
              project: own.id,
              title: 'Нельзя',
            })
          ).rejects.toThrow();
        }
        await expect(
          getCollection(commenter.client, Collections.OtherStages).update(
            stage.id,
            { status: 'done' }
          )
        ).rejects.toThrow();
        await expect(
          getCollection(outsider.client, Collections.OtherStages).getOne(
            stage.id
          )
        ).rejects.toThrow();
        await expect(
          stages.update(stage.id, { project: project.id })
        ).rejects.toThrow();
        await expect(
          stages.create({ project: project.id, title: 'Выключенный раздел' })
        ).rejects.toThrow();
        await expect(
          stages.update(stage.id, { assignees: [outsider.id] })
        ).rejects.toThrow();
        await projects.update(own.id, { contributors: [] });
        await stages.update(stage.id, { status: 'done' });
        await stages.update(stage.id, { assignees: [] });
        await expect(
          stages.update(stage.id, { assignees: [worker.id] })
        ).rejects.toThrow();
        const scope = { project: own.id, other: true, other_stage: stage.id };
        const note = await createNote(commenter.client, scope, commenter.id, {
          text: 'Личная заметка этапа',
          visibility: 'private',
        });
        await expect(
          getCollection(owner.client, Collections.Notes).getOne(note.id)
        ).rejects.toThrow();
        await expect(stages.delete(stage.id)).rejects.toThrow();
        await expect(cards.delete(card.id)).rejects.toThrow();
        await expect(
          createNote(
            owner.client,
            { ...scope, project_task: second.id },
            owner.id,
            { text: 'Чужая задача' }
          )
        ).rejects.toThrow();
        // файлы - как у песен и видео: по праву на загрузку
        const withFiles = await createNote(owner.client, scope, owner.id, {
          text: 'Файлы',
          images: [createPngFile('image.png')],
          audio: [createWavFile(SMALL_AUDIO_SIZE, 'audio.wav')],
        });
        expect(withFiles.images).toHaveLength(1);
        expect(withFiles.audio_names).toEqual(['audio.wav']);
        await getCollection(owner.client, Collections.Notes).delete(
          withFiles.id
        );
        await expect(
          createNote(commenter.client, scope, commenter.id, {
            text: 'Файл без права на загрузку',
            images: [createPngFile('image.png')],
          })
        ).rejects.toThrow();
        await expect(
          createNote(
            owner.client,
            { ...scope, project: project.id },
            owner.id,
            { text: 'Чужой этап' }
          )
        ).rejects.toThrow();
        await expect(
          getCollection(owner.client, Collections.Notes).create({
            project: own.id,
            author: owner.id,
            other_stage: stage.id,
            text: 'Нет раздела',
          })
        ).rejects.toThrow();
        await projects.update(own.id, {
          directions: ['music', 'video', 'other'],
        });
        const blockers = await owner.client.send(
          `/api/bounce/projects/${own.id}/directions`,
          { method: 'GET' }
        );
        expect(blockers.other.target).toBe('cards');
        await expect(
          projects.update(own.id, { directions: ['music', 'video'] })
        ).rejects.toThrow();
        await getCollection(commenter.client, Collections.Notes).update(
          note.id,
          { other: false, other_stage: '' }
        );
        await stages.delete(stage.id);
        const sectionNote = await createNote(
          commenter.client,
          { project: own.id, other: true },
          commenter.id,
          { text: 'Заметка раздела' }
        );
        await expect(
          projects.update(own.id, { directions: ['music', 'video'] })
        ).rejects.toThrow();
        const otherFilter = getNotesFilter(owner.client, own.id, {
          ...EMPTY_NOTES_FILTER,
          direction: ContentDirection.Tasks,
        });
        const found = await getCollection(
          owner.client,
          Collections.Notes
        ).getFullList({ filter: otherFilter });
        expect(found.map((item) => item.id)).toEqual([sectionNote.id]);
        await getCollection(commenter.client, Collections.Notes).delete(
          sectionNote.id
        );
        await cards.delete(card.id);
        await cards.delete(second.id);
        await expect(stages.getOne(secondStage.id)).rejects.toThrow();
        await projects.update(own.id, { directions: ['music', 'video'] });
        await expect(
          createNote(owner.client, { project: own.id, other: true }, owner.id, {
            text: 'Выключенный раздел',
          })
        ).rejects.toThrow();
        expect(
          (
            await getCollection(commenter.client, Collections.Notes).getOne(
              note.id
            )
          ).text
        ).toBe('Личная заметка этапа');
        await projects.delete(own.id);
      });

      it('видео: собственные карточки, этапы, права и независимые шаблоны', async () => {
        const bob = getUser('bob');
        const editor = getUser('konan');
        const commenter = getUser('carol');
        const outsider = getUser('erin');
        const projects = getCollection(bob.client, Collections.Projects);
        const own = await projects.create({
          name: 'Видео',
          owner: bob.id,
          directions: ['video'],
          editors: [editor.id],
          commenters: [commenter.id],
          music_release_enabled: false,
        });
        const videos = getCollection(bob.client, Collections.Videos);
        const video = await videos.create({
          project: own.id,
          title: 'Короткий ролик',
        });
        expect(video.status).toBe('not_started');
        await expect(
          getCollection(bob.client, Collections.Songs).create({
            project: own.id,
            title: 'Нельзя',
            status: 'not_started',
          })
        ).rejects.toThrow();
        await expect(
          videos.update(video.id, {
            song: (await createSong(bob.client, project.id, 'Чужая песня', []))
              .id,
          })
        ).rejects.toThrow();
        await expect(
          videos.update(video.id, {
            materials: [{ name: 'Источник', url: 'javascript:alert(1)' }],
          })
        ).rejects.toThrow();
        await videos.update(video.id, {
          materials: [{ name: 'Исходники', url: 'https://example.com/files' }],
        });
        await expect(
          getCollection(outsider.client, Collections.Videos).getOne(video.id)
        ).rejects.toThrow();
        await expect(
          getCollection(commenter.client, Collections.Videos).update(video.id, {
            title: 'Нельзя',
          })
        ).rejects.toThrow();
        await editor.client.send(`/api/bounce/videos/${video.id}/template`, {
          method: 'POST',
          body: { preset: 'short' },
        });
        const stages = await getCollection(
          bob.client,
          Collections.VideoStages
        ).getFullList({
          filter: bob.client.filter('video = {:id}', { id: video.id }),
          sort: 'position',
        });
        expect(stages.map((stage) => stage.title)).toEqual([
          'Идея',
          'Съемка',
          'Монтаж',
        ]);
        await expect(
          bob.client.send(`/api/bounce/videos/${video.id}/template`, {
            method: 'POST',
            body: { preset: 'full' },
          })
        ).rejects.toThrow();
        const stage = stages[0];

        if (!stage) {
          throw new Error('Нет этапа');
        }

        await expect(
          getCollection(bob.client, Collections.VideoStages).update(stage.id, {
            assignees: [commenter.id],
          })
        ).rejects.toThrow();
        await getCollection(bob.client, Collections.VideoStages).update(
          stage.id,
          { substeps: [{ id: 'sub1', title: 'Кадр', done: false }] }
        );
        await expect(
          getCollection(commenter.client, Collections.VideoStages).update(
            stage.id,
            { status: 'done' }
          )
        ).rejects.toThrow();
        await expect(
          getCollection(bob.client, Collections.VideoStages).update(stage.id, {
            assignees: [outsider.id],
          })
        ).rejects.toThrow();
        const note = await createNote(
          commenter.client,
          { project: own.id, video: video.id, video_stage: stage.id },
          commenter.id,
          { text: 'Личное', visibility: 'private' }
        );
        await expect(
          getCollection(bob.client, Collections.Notes).getOne(note.id)
        ).rejects.toThrow();
        await expect(videos.delete(video.id)).rejects.toThrow();
        await expect(
          getCollection(bob.client, Collections.VideoStages).delete(stage.id)
        ).rejects.toThrow();
        await expect(
          createNote(
            commenter.client,
            { project: own.id, video: video.id },
            commenter.id,
            { text: 'Файл', images: [createPngFile('x.png')] }
          )
        ).rejects.toThrow();
        await expect(
          createNote(
            bob.client,
            { project: project.id, video: video.id },
            bob.id,
            { text: 'Не тот проект' }
          )
        ).rejects.toThrow();
        await projects.update(own.id, { directions: ['music', 'video'] });
        await expect(
          projects.update(own.id, { directions: ['music'] })
        ).rejects.toThrow();
        const blockers = await bob.client.send(
          `/api/bounce/projects/${own.id}/directions`,
          { method: 'GET' }
        );
        expect(blockers.video.target).toBe('cards');
        await expect(
          commenter.client.send(`/api/bounce/projects/${own.id}/directions`, {
            method: 'GET',
          })
        ).rejects.toThrow();
        await getCollection(commenter.client, Collections.Notes).update(
          note.id,
          { video: '', video_stage: '' }
        );
        await videos.delete(video.id);
        await projects.update(own.id, { directions: ['music'] });
        expect(
          (
            await getCollection(commenter.client, Collections.Notes).getOne(
              note.id
            )
          ).text
        ).toBe('Личное');
      });

      it('исполнитель видеопубликации: посторонний и наблюдатель отклоняются, ушедший остаётся', async () => {
        const owner = getUser('bob');
        const worker = getUser('carol');
        const viewer = getUser('erin');
        const outsider = getUser('dave');
        const projects = getCollection(owner.client, Collections.Projects);
        const project = await projects.create({
          name: 'Исполнители публикаций',
          owner: owner.id,
          directions: ['video'],
          contributors: [worker.id],
          viewers: [viewer.id],
          links: [
            {
              service: 'youtube',
              name: 'Канал',
              url: 'https://youtube.com/@band',
              directions: ['video'],
            },
          ],
        });
        const account = (project.links as { id: string }[])[0]?.id ?? '';
        const video = await getCollection(
          owner.client,
          Collections.Videos
        ).create({
          project: project.id,
          title: 'Ролик',
        });
        const posts = getCollection(owner.client, Collections.VideoPosts);
        const post = await posts.create({
          project: project.id,
          video: video.id,
          author: owner.id,
          title: 'Анонс',
          account,
          timezone: 'UTC',
        });
        for (const user of [outsider, viewer]) {
          await expect(
            posts.update(post.id, { assignees: user.id })
          ).rejects.toThrow();
        }
        expect(
          (await posts.update(post.id, { assignees: worker.id })).assignees
        ).toBe(worker.id);
        await projects.update(project.id, { contributors: [] });
        const updated = await posts.update(post.id, { status: 'ready' });
        expect(updated.assignees).toBe(worker.id);
        expect(updated.status).toBe('ready');
      });

      it('этап видео сохраняется после ухода исполнителя, нового наблюдателя назначить нельзя', async () => {
        const owner = getUser('bob');
        const worker = getUser('carol');
        const viewer = getUser('erin');
        const projects = getCollection(owner.client, Collections.Projects);
        const project = await projects.create({
          name: 'Смена команды видео',
          owner: owner.id,
          directions: ['video'],
          contributors: [worker.id],
          viewers: [viewer.id],
        });
        const video = await getCollection(
          owner.client,
          Collections.Videos
        ).create({
          project: project.id,
          title: 'Ролик',
        });
        const stages = getCollection(owner.client, Collections.VideoStages);
        const stage = await stages.create({
          video: video.id,
          title: 'Монтаж',
          assignees: [worker.id],
        });
        await projects.update(project.id, { contributors: [] });
        const updated = await stages.update(stage.id, {
          status: 'in_progress',
        });
        expect(updated.assignees).toEqual([worker.id]);
        await expect(
          stages.update(stage.id, {
            assignees: [worker.id, viewer.id],
          })
        ).rejects.toThrow();
        await stages.update(stage.id, { assignees: [] });
        await expect(
          stages.update(stage.id, {
            assignees: [worker.id],
          })
        ).rejects.toThrow();
      });

      it('превью видео защищено, чужой этап и загрузка видеофайла запрещены', async () => {
        const bob = getUser('bob');
        const outsider = getUser('erin');
        const own = await getCollection(
          bob.client,
          Collections.Projects
        ).create({
          name: 'Защита видео',
          owner: bob.id,
          directions: ['music', 'video'],
        });
        const videos = getCollection(bob.client, Collections.Videos);
        const form = new FormData();
        form.set('project', own.id);
        form.set('title', 'Видео с превью');
        form.set('preview', createPngFile('preview.png'));
        const video = await videos.create(form);
        const file = video.preview ?? '';
        expect(file).not.toBe('');
        expect((await fetch(bob.client.files.getURL(video, file))).ok).toBe(
          false
        );
        expect(
          (
            await fetch(
              bob.client.files.getURL(video, file, {
                token: await bob.client.files.getToken(),
              })
            )
          ).ok
        ).toBe(true);
        expect(
          (
            await fetch(
              outsider.client.files.getURL(video, file, {
                token: await outsider.client.files.getToken(),
              })
            )
          ).ok
        ).toBe(false);
        const badFile = new FormData();
        badFile.set(
          'preview',
          new File(['video'], 'video.mp4', { type: 'video/mp4' })
        );
        await expect(videos.update(video.id, badFile)).rejects.toThrow();
        const second = await videos.create({
          project: own.id,
          title: 'Другое видео',
        });
        const stage = await getCollection(
          bob.client,
          Collections.VideoStages
        ).create({
          video: second.id,
          title: 'Чужой этап',
        });
        await expect(
          createNote(
            bob.client,
            { project: own.id, video: video.id, video_stage: stage.id },
            bob.id,
            { text: 'Перепутанный этап' }
          )
        ).rejects.toThrow();
        const song = await createSong(
          bob.client,
          own.id,
          'Связанная песня',
          []
        );
        await videos.update(video.id, { song: song.id });
        await expect(
          createNote(
            bob.client,
            { project: own.id, video: video.id, song: song.id },
            bob.id,
            { text: 'Два контекста' }
          )
        ).rejects.toThrow();
        await getCollection(bob.client, Collections.Songs).delete(song.id);
        expect((await videos.getOne(video.id)).song).toBe('');
        const projects = getCollection(bob.client, Collections.Projects);
        await projects.update(own.id, { music_release_enabled: true });
        await getCollection(bob.client, Collections.PromoTemplates).create({
          project: own.id,
          title: 'Анонс',
          platforms: ['youtube'],
        });
        await projects.update(own.id, { music_release_enabled: false });
        const blockers = await bob.client.send(
          `/api/bounce/projects/${own.id}/directions`,
          { method: 'GET' }
        );
        expect(blockers.music.target).toBe('release');
        await expect(
          projects.update(own.id, { directions: ['video'] })
        ).rejects.toThrow();
      });

      it('скрытые музыкальные ссылки ведут к включению выпуска и удерживают направление', async () => {
        const bob = getUser('bob');
        const projects = getCollection(bob.client, Collections.Projects);
        const own = await projects.create({
          name: 'Скрытые ссылки',
          owner: bob.id,
          directions: ['music', 'video'],
          music_release_enabled: false,
          links: [
            {
              service: 'youtube',
              name: 'Канал',
              url: 'https://youtube.com/@music',
              directions: ['music'],
            },
          ],
        });
        const endpoint = `/api/bounce/projects/${own.id}/directions`;
        const hidden = await bob.client.send(endpoint, { method: 'GET' });
        expect(hidden.music.target).toBe('release');
        await expect(
          projects.update(own.id, { directions: ['video'] })
        ).rejects.toThrow();
        await projects.update(own.id, { music_release_enabled: true });
        const visible = await bob.client.send(endpoint, { method: 'GET' });
        expect(visible.music.target).toBe('links');
        await projects.update(own.id, { links: [], directions: ['video'] });
        expect((await projects.getOne(own.id)).directions).toEqual(['video']);
      });

      it('направление удерживают шаблоны и ссылки, связанная песня остается после удаления видео', async () => {
        const bob = getUser('bob');
        const projects = getCollection(bob.client, Collections.Projects);
        const own = await projects.create({
          name: 'Оба направления',
          owner: bob.id,
          directions: ['music', 'video'],
          music_release_enabled: false,
        });
        const template = await getCollection(
          bob.client,
          Collections.StageTemplates
        ).create({
          project: own.id,
          direction: 'video',
          title: 'Мой этап',
          substeps: [{ id: 'one', title: 'Подэтап' }],
        });
        await expect(
          projects.update(own.id, { directions: ['music'] })
        ).rejects.toThrow();
        const song = await createSong(bob.client, own.id, 'Песня', []);
        const videos = getCollection(bob.client, Collections.Videos);
        const video = await videos.create({
          project: own.id,
          title: 'Клип',
          song: song.id,
        });
        await bob.client.send(`/api/bounce/videos/${video.id}/template`, {
          method: 'POST',
          body: { preset: 'project' },
        });
        await getCollection(bob.client, Collections.StageTemplates).update(
          template.id,
          { title: 'Измененный шаблон' }
        );
        const stages = await getCollection(
          bob.client,
          Collections.VideoStages
        ).getFullList({
          filter: bob.client.filter('video = {:id}', { id: video.id }),
        });
        expect(stages[0]?.title).toBe('Мой этап');
        await videos.delete(video.id);
        expect(
          (await getCollection(bob.client, Collections.Songs).getOne(song.id))
            .title
        ).toBe('Песня');
        await getCollection(bob.client, Collections.StageTemplates).delete(
          template.id
        );
        await projects.update(own.id, {
          links: [
            {
              service: 'youtube',
              name: 'Канал',
              url: 'https://youtube.com/@band',
              directions: ['music', 'video'],
            },
          ],
        });
        await expect(
          projects.update(own.id, { directions: ['music'] })
        ).rejects.toThrow();
        await projects.update(own.id, { links: [] });
        await projects.update(own.id, { directions: ['music'] });
      });

      it('выпуск выключается без потери данных и блокирует релизные изменения', async () => {
        const bob = getUser('bob');
        const projects = getCollection(bob.client, Collections.Projects);
        const songs = getCollection(bob.client, Collections.Songs);
        const fresh = await projects.create({
          name: 'Репетиции',
          owner: bob.id,
          directions: ['music'],
          music_release_enabled: false,
          editors: [getUser('konan').id],
        });
        expect(fresh.music_release_enabled).toBe(false);
        const song = await createSong(bob.client, fresh.id, 'Разучить', []);
        await songs.update(song.id, { lyrics: 'Текст', bpm: 120 });
        await expect(
          songs.update(song.id, { bandlink: 'https://example.com/song' })
        ).rejects.toThrow();
        await expect(
          songs.update(song.id, { status: SongStatus.sent })
        ).rejects.toThrow();
        await expect(
          getCollection(getUser('konan').client, Collections.Projects).update(
            fresh.id,
            { music_release_enabled: true }
          )
        ).rejects.toThrow();
        const posts = getCollection(bob.client, Collections.Posts);
        await expect(
          posts.create({
            project: fresh.id,
            title: 'Анонс',
            author: bob.id,
            status: 'idea',
          })
        ).rejects.toThrow();
        const promo = getCollection(bob.client, Collections.PromoTemplates);
        await expect(
          promo.create({ project: fresh.id, title: 'Шаг' })
        ).rejects.toThrow();
        await projects.update(fresh.id, { music_release_enabled: true });
        const post = await posts.create({
          project: fresh.id,
          title: 'Анонс',
          author: bob.id,
          status: 'idea',
        });
        const step = await promo.create({ project: fresh.id, title: 'Шаг' });
        await songs.update(song.id, {
          bandlink: 'https://example.com/song',
          target_release: '2020-01-01 12:00:00.000Z',
        });
        await projects.update(fresh.id, { music_release_enabled: false });
        const renamed = await songs.update(song.id, { title: 'Репетиция' });
        expect(renamed.bandlink).toBe('https://example.com/song');
        expect(renamed.target_release).toContain('2020-01-01');
        await expect(
          posts.update(post.id, { status: 'published' })
        ).rejects.toThrow();
        await expect(posts.delete(post.id)).rejects.toThrow();
        await expect(
          promo.update(step.id, { title: 'Другой шаг' })
        ).rejects.toThrow();
        await expect(promo.delete(step.id)).rejects.toThrow();
        await projects.update(fresh.id, { music_release_enabled: true });
        expect((await posts.getOne(post.id)).status).toBe('idea');
        expect((await promo.getOne(step.id)).title).toBe('Шаг');
      });

      it('аватар проекта меняет только владелец', async () => {
        const form = new FormData();
        form.set('avatar', createPngFile('logo.png'));
        const updated = await getCollection(
          getUser('bob').client,
          Collections.Projects
        ).update(project.id, form);
        expect(updated.avatar).toMatch(/\.png$/);
        const again = new FormData();
        again.set('avatar', createPngFile('other.png'));
        await expect(
          getCollection(getUser('konan').client, Collections.Projects).update(
            project.id,
            again
          )
        ).rejects.toThrow();
      });

      it('участниками управляет только владелец', async () => {
        const carol = getUser('carol');
        await expect(
          getCollection(getUser('konan').client, Collections.Projects).update(
            project.id,
            {
              'editors+': carol.id,
            }
          )
        ).rejects.toThrow();
        await expect(
          getCollection(getUser('bob').client, Collections.Projects).update(
            project.id,
            {
              owner: carol.id,
            }
          )
        ).rejects.toThrow();
      });

      it('чужой проект не создать', async () => {
        await expect(
          createProject(getUser('carol').client, {
            isReleaseEnabled: true,
            name: 'Подлог',
            owner: getUser('bob').id,
          })
        ).rejects.toThrow();
      });

      it('песня создаётся с этапами и подэтапами шаблона и видна только проекту', async () => {
        const song = await createSong(
          getUser('konan').client,
          project.id,
          'With me',
          templates
        );
        const stages = await getCollection(
          getUser('bob').client,
          Collections.SongStages
        ).getFullList({
          filter: getSongFilter(getUser('bob').client, song.id),
          sort: 'position',
        });
        expect(stages.map((stage) => stage.title)).toEqual(['Демо', 'Запись']);
        expect(stages[1]?.substeps).toMatchObject([
          { title: 'Бас', done: false },
          { title: 'Вокал', done: false },
        ]);
        const areAllNotStarted = stages.every(
          (stage) => stage.status === StageStatus.not_started
        );
        expect(areAllNotStarted).toBe(true);
        await expect(
          getCollection(getUser('carol').client, Collections.Songs).getOne(
            song.id
          )
        ).rejects.toThrow();
        await expect(
          createSong(getUser('carol').client, project.id, 'Чужая', templates)
        ).rejects.toThrow();
      });

      it('песне без этапов редактор добавляет этапы шаблона; не участник проекта - нет', async () => {
        const song = await createSong(
          getUser('konan').client,
          project.id,
          'Без этапов',
          []
        );
        await createStagesFromTemplate(
          getUser('konan').client,
          song.id,
          templates
        );
        const stages = await getCollection(
          getUser('bob').client,
          Collections.SongStages
        ).getFullList({
          filter: getSongFilter(getUser('bob').client, song.id),
          sort: 'position',
        });
        expect(
          stages.map((stage) => [stage.title, stage.position, stage.status])
        ).toEqual([
          ['Демо', 0, StageStatus.not_started],
          ['Запись', 1, StageStatus.not_started],
        ]);
        expect(stages[1]?.substeps).toMatchObject([
          { title: 'Бас' },
          { title: 'Вокал' },
        ]);
        await expect(
          createStagesFromTemplate(getUser('carol').client, song.id, templates)
        ).rejects.toThrow();
      });

      it('новая песня встаёт в начало ручного порядка', async () => {
        const first = await createSong(
          getUser('bob').client,
          project.id,
          'Первая',
          []
        );
        const second = await createSong(
          getUser('bob').client,
          project.id,
          'Вторая',
          []
        );
        expect(second.position).toBeLessThan(first.position ?? 0);
        await savePositions(getUser('bob').client, Collections.Songs, [
          { id: first.id, position: first.position ?? 0 },
          { id: second.id, position: second.position ?? 0 },
        ]);
        const list = await getCollection(
          getUser('bob').client,
          Collections.Songs
        ).getFullList({
          filter: getUser('bob').client.filter(
            'id = {:firstId} || id = {:secondId}',
            {
              firstId: first.id,
              secondId: second.id,
            }
          ),
          sort: 'position',
        });
        expect(list.map((song) => song.title)).toEqual(['Первая', 'Вторая']);
        await expect(
          getCollection(getUser('carol').client, Collections.Songs).update(
            first.id,
            { position: 5 }
          )
        ).rejects.toThrow();
      });

      it('статуса "на проверке" больше нет', async () => {
        const bob = getUser('bob');
        const song = await createSong(
          bob.client,
          project.id,
          'Статусы',
          templates
        );
        const stage = await getCollection(
          bob.client,
          Collections.SongStages
        ).getFirstListItem(getSongFilter(bob.client, song.id));
        await expect(
          getCollection(bob.client, Collections.SongStages).update(stage.id, {
            status: 'review',
          })
        ).rejects.toThrow();
        expect(
          (
            await getCollection(bob.client, Collections.SongStages).update(
              stage.id,
              {
                status: StageStatus.done,
              }
            )
          ).status
        ).toBe(StageStatus.done);
      });
    });

    describe('роли', () => {
      let shared: Project;
      let song: Song;
      let stageId = '';

      beforeAll(async () => {
        const bob = getUser('bob');
        shared = await createProject(bob.client, {
          isReleaseEnabled: true,
          name: 'Роли',
          owner: bob.id,
          roles: {
            [ProjectRole.Editor]: [getUser('konan').id],
            [ProjectRole.Contributor]: [getUser('carol').id],
            [ProjectRole.Viewer]: [getUser('erin').id],
          },
        });
        song = await createSong(
          bob.client,
          shared.id,
          'Общая',
          templates.slice(0, 1)
        );
        const stage = await getCollection(
          bob.client,
          Collections.SongStages
        ).getFirstListItem(getSongFilter(bob.client, song.id));
        stageId = stage.id;
      });

      it('промо-план: редактор создает и меняет шаги, участник и наблюдатель - нет', async () => {
        const getPromoSteps = (
          client: PocketBase
        ): Promise<PromoTemplatesResponse[]> =>
          getCollection(client, Collections.PromoTemplates).getFullList({
            filter: getProjectFilter(client, shared.id),
            sort: 'offset',
          });
        expect(await getPromoSteps(getUser('erin').client)).toEqual([]);
        const konanSteps = getCollection(
          getUser('konan').client,
          Collections.PromoTemplates
        );
        const first = await konanSteps.create({
          project: shared.id,
          title: 'Анонс релиза',
          offset: -14,
          platforms: ['vk'],
        });
        expect(await getPromoSteps(getUser('erin').client)).toHaveLength(1);
        const renamed = await konanSteps.update(first.id, {
          title: 'Анонс',
          offset: -10,
        });
        expect(renamed.offset).toBe(-10);
        await expect(
          getCollection(
            getUser('carol').client,
            Collections.PromoTemplates
          ).update(first.id, {
            title: 'x',
          })
        ).rejects.toThrow();
        await expect(
          getCollection(
            getUser('erin').client,
            Collections.PromoTemplates
          ).create({
            project: shared.id,
            title: 'x',
            offset: 0,
          })
        ).rejects.toThrow();
        await expect(
          konanSteps.update(first.id, { offset: 400 })
        ).rejects.toThrow();
        expect(await getPromoSteps(getUser('dave').client)).toEqual([]);
      });

      it('создавать проекты - главный и те, кому он разрешил; себе не разрешить', async () => {
        const erin = getUser('erin');
        await expect(
          createProject(erin.client, { name: 'Нельзя', owner: erin.id })
        ).rejects.toThrow();
        await expect(
          getCollection(erin.client, Collections.Users).update(erin.id, {
            can_create_projects: true,
          })
        ).rejects.toThrow();
        await getCollection(getUser('konan').client, Collections.Users).update(
          erin.id,
          {
            can_create_projects: true,
          }
        );
        const ownProject = await createProject(erin.client, {
          isReleaseEnabled: true,
          name: 'Можно',
          owner: erin.id,
        });
        expect(ownProject.owner).toBe(erin.id);
        await getCollection(erin.client, Collections.Projects).delete(
          ownProject.id
        );
        await getCollection(getUser('konan').client, Collections.Users).update(
          erin.id,
          {
            can_create_projects: false,
          }
        );
      });

      it('у человека в проекте одна роль', async () => {
        await expect(
          getCollection(getUser('bob').client, Collections.Projects).update(
            shared.id,
            {
              viewers: [getUser('erin').id, getUser('carol').id],
            }
          )
        ).rejects.toThrow();
        await expect(
          getCollection(getUser('bob').client, Collections.Projects).update(
            shared.id,
            {
              'editors+': getUser('bob').id,
            }
          )
        ).rejects.toThrow();
      });

      it('комментатор не бывает одновременно редактором, участником или наблюдателем', async () => {
        const bob = getUser('bob').client;
        const projects = getCollection(bob, Collections.Projects);
        const konan = getUser('konan').id;
        const carol = getUser('carol').id;
        const erin = getUser('erin').id;
        const dave = getUser('dave').id;

        for (const commenters of [[konan], [carol], [erin]]) {
          await expect(
            projects.update(shared.id, { commenters })
          ).rejects.toThrow();
        }
        await projects.update(shared.id, { commenters: [dave] });
        for (const patch of [
          { editors: [konan, dave] },
          { contributors: [carol, dave] },
          { viewers: [erin, dave] },
        ]) {
          await expect(projects.update(shared.id, patch)).rejects.toThrow();
        }
        await projects.update(shared.id, { commenters: [] });
      });

      it('наблюдатель только смотрит', async () => {
        const erin = getUser('erin').client;
        expect(
          (await getCollection(erin, Collections.Songs).getOne(song.id)).title
        ).toBe('Общая');
        await expect(
          getCollection(erin, Collections.SongStages).update(stageId, {
            status: StageStatus.in_progress,
          })
        ).rejects.toThrow();
        await expect(
          createNote(erin, { project: shared.id }, getUser('erin').id, {
            text: 'нельзя',
          })
        ).rejects.toThrow();
        await expect(
          createSong(erin, shared.id, 'Нельзя', [])
        ).rejects.toThrow();
      });

      it('участник: статус, срок и подэтапы этапа, заметки; песни и состав этапов - нет', async () => {
        const carol = getUser('carol').client;
        const stages = getCollection(carol, Collections.SongStages);
        expect(
          (await stages.update(stageId, { status: StageStatus.in_progress }))
            .status
        ).toBe(StageStatus.in_progress);
        await stages.update(stageId, {
          substeps: [{ id: 'x00000000000001', title: 'Дубль', done: true }],
        });
        await expect(
          stages.update(stageId, { title: 'Переименован' })
        ).rejects.toThrow();
        await expect(stages.update(stageId, { position: 5 })).rejects.toThrow();
        await expect(stages.delete(stageId)).rejects.toThrow();
        await expect(
          stages.create({
            song: song.id,
            title: 'Новый',
            position: 9,
            status: StageStatus.not_started,
          })
        ).rejects.toThrow();
        await expect(
          getCollection(carol, Collections.Songs).update(song.id, {
            title: 'Другое',
          })
        ).rejects.toThrow();
        await expect(
          createSong(carol, shared.id, 'Нельзя', [])
        ).rejects.toThrow();
        const note = await createNote(
          carol,
          { project: shared.id, song: song.id },
          getUser('carol').id,
          {
            text: 'дубль 3 лучший',
          }
        );
        expect(note.author).toBe(getUser('carol').id);
        await expect(
          getCollection(carol, Collections.StageTemplates).create({
            project: shared.id,
            title: 'x',
            position: 0,
          })
        ).rejects.toThrow();
      });

      it('редактор: песни и чужие заметки; участники и название проекта - только владелец', async () => {
        const konan = getUser('konan').client;
        const mine = await createSong(konan, shared.id, 'От редактора', []);
        await getCollection(konan, Collections.Songs).update(mine.id, {
          title: 'Переименована',
        });
        await getCollection(konan, Collections.SongStages).update(stageId, {
          title: 'Демо 2',
          position: 0,
        });
        const carol = getUser('carol');
        const carolNote = await createNote(
          carol.client,
          { project: shared.id },
          carol.id,
          {
            text: 'удалит редактор',
          }
        );
        await expect(
          getCollection(getUser('erin').client, Collections.Notes).delete(
            carolNote.id
          )
        ).rejects.toThrow();
        await getCollection(konan, Collections.Notes).delete(carolNote.id);
        await expect(
          getCollection(konan, Collections.Projects).update(shared.id, {
            name: 'Чужое',
          })
        ).rejects.toThrow();
        await expect(
          getCollection(konan, Collections.Projects).update(shared.id, {
            viewers: [],
          })
        ).rejects.toThrow();
      });

      it('наблюдатель, ставший из участника, свою заметку не правит', async () => {
        const carol = getUser('carol');
        const note = await createNote(
          carol.client,
          { project: shared.id },
          carol.id,
          {
            text: 'раз',
          }
        );
        await getCollection(getUser('bob').client, Collections.Projects).update(
          shared.id,
          {
            contributors: [],
            viewers: [getUser('erin').id, carol.id],
          }
        );
        await expect(
          getCollection(carol.client, Collections.Notes).update(note.id, {
            text: 'два',
          })
        ).rejects.toThrow();
        expect(
          (await getCollection(carol.client, Collections.Notes).getOne(note.id))
            .text
        ).toBe('раз');
        await getCollection(getUser('bob').client, Collections.Projects).update(
          shared.id,
          {
            contributors: [carol.id],
            viewers: [getUser('erin').id],
          }
        );
      });
    });

    describe('просмотр и текстовые заметки', () => {
      let shared: Project;
      let song: Song;
      let stageId = '';
      let ownNoteId = '';
      let otherNoteId = '';

      beforeAll(async () => {
        const bob = getUser('bob');
        shared = await createProject(bob.client, {
          name: 'Текстовые заметки',
          owner: bob.id,
          isReleaseEnabled: true,
          roles: {
            [ProjectRole.Commenter]: [getUser('carol').id],
            [ProjectRole.Viewer]: [getUser('erin').id],
          },
        });
        song = await createSong(
          bob.client,
          shared.id,
          'Упражнение',
          templates.slice(0, 1)
        );
        const stage = await getCollection(
          bob.client,
          Collections.SongStages
        ).getFirstListItem(getSongFilter(bob.client, song.id));
        stageId = stage.id;
        const otherNote = await createNote(
          bob.client,
          { project: shared.id },
          bob.id,
          {
            text: 'Задание',
            images: [createPngFile('example.png')],
          }
        );
        otherNoteId = otherNote.id;
      });

      it('читает проект, песни, этапы и файлы; пишет и правит свои заметки на всех уровнях', async () => {
        const carol = getUser('carol');
        expect(
          (
            await getCollection(carol.client, Collections.Projects).getOne(
              shared.id
            )
          ).id
        ).toBe(shared.id);
        expect(
          (await getCollection(carol.client, Collections.Songs).getOne(song.id))
            .id
        ).toBe(song.id);
        expect(
          (
            await getCollection(carol.client, Collections.SongStages).getOne(
              stageId
            )
          ).id
        ).toBe(stageId);
        const notes = getCollection(carol.client, Collections.Notes);
        const other = await notes.getOne(otherNoteId);
        const token = await carol.client.files.getToken();
        const url = carol.client.files.getURL(other, other.images?.[0] ?? '', {
          token,
        });
        expect((await fetch(url)).ok).toBe(true);
        for (const scope of [
          { project: shared.id },
          { project: shared.id, song: song.id },
          { project: shared.id, song: song.id, stage: stageId },
        ]) {
          const note = await createNote(carol.client, scope, carol.id, {
            text: 'Моя заметка',
          });
          const updated = await notes.update(note.id, { text: 'Уточнение' });
          expect(updated.text).toBe('Уточнение');
          await notes.delete(note.id);
        }
        const own = await createNote(
          carol.client,
          { project: shared.id },
          carol.id,
          { text: 'Черновик' }
        );
        ownNoteId = own.id;
      });

      it('не загружает файлы, не меняет чужое и не переносит свою заметку', async () => {
        const carol = getUser('carol');
        const notes = getCollection(carol.client, Collections.Notes);
        for (const input of [
          { text: 'Фото', images: [createPngFile('x.png')] },
          { text: 'Аудио', audio: [createWavFile(SMALL_AUDIO_SIZE, 'x.wav')] },
          { text: '   ' },
        ]) {
          await expect(
            createNote(carol.client, { project: shared.id }, carol.id, input)
          ).rejects.toThrow();
        }
        for (const body of [
          { 'images+': createPngFile('x.png') },
          { audio: createWavFile(SMALL_AUDIO_SIZE, 'x.wav') },
          { audio_names: ['x.wav'] },
          { became_song: song.id },
          { author: getUser('bob').id },
          { project: project.id },
          { song: song.id },
          { stage: stageId },
        ]) {
          await expect(notes.update(ownNoteId, body)).rejects.toThrow();
        }
        await expect(
          notes.update(otherNoteId, { text: 'Чужая' })
        ).rejects.toThrow();
        await expect(notes.delete(otherNoteId)).rejects.toThrow();
        await expect(
          createNote(carol.client, { project: shared.id }, getUser('bob').id, {
            text: 'От другого',
          })
        ).rejects.toThrow();
        await expect(
          createNote(carol.client, { project: project.id }, carol.id, {
            text: 'Чужой проект',
          })
        ).rejects.toThrow();
      });

      it('не назначается исполнителем и не меняет этапы, задачи, публикации и настройки', async () => {
        const bob = getUser('bob');
        const carol = getUser('carol');
        await expect(
          getCollection(bob.client, Collections.SongStages).update(stageId, {
            assignees: [carol.id],
          })
        ).rejects.toThrow();
        await expect(
          createTask(bob.client, {
            project: shared.id,
            title: 'Практика',
            author: bob.id,
            assignees: [carol.id],
          })
        ).rejects.toThrow();
        await expect(
          createPost(bob.client, {
            project: shared.id,
            title: 'Анонс',
            author: bob.id,
            anchor: PostAnchor.date,
            offset: 0,
            platforms: [],
            assignees: [carol.id],
          })
        ).rejects.toThrow();
        const task = await createTask(bob.client, {
          project: shared.id,
          title: 'Практика',
          author: bob.id,
        });
        const post = await createPost(bob.client, {
          project: shared.id,
          title: 'Анонс',
          author: bob.id,
          anchor: PostAnchor.date,
          offset: 0,
          platforms: [],
        });
        for (const [collection, id, body] of [
          [Collections.Projects, shared.id, { name: 'Другое' }],
          [Collections.Songs, song.id, { status: SongStatus.done }],
          [Collections.SongStages, stageId, { status: StageStatus.done }],
          [Collections.SongStages, stageId, { due: getDayFromNow(1) }],
          [
            Collections.SongStages,
            stageId,
            { substeps: [{ id: 'step', title: 'Шаг', done: true }] },
          ],
          [Collections.SongStages, stageId, { assignees: [] }],
          [Collections.Tasks, task.id, { done: true }],
          [Collections.Posts, post.id, { status: PostStatus.published }],
        ] as const) {
          const records = carol.client.collection(collection);
          expect((await records.getOne(id)).id).toBe(id);
          await expect(records.update(id, body)).rejects.toThrow();
          await expect(records.delete(id)).rejects.toThrow();
        }
        for (const collection of [
          Collections.StageTemplates,
          Collections.PromoTemplates,
        ]) {
          const record = await bob.client.collection(collection).create({
            project: shared.id,
            title: 'Шаблон',
            position: 0,
            offset: 0,
          });
          const records = carol.client.collection(collection);
          expect((await records.getOne(record.id)).id).toBe(record.id);
          await expect(
            records.update(record.id, { title: 'Изменение' })
          ).rejects.toThrow();
          await expect(
            records.create({ project: shared.id, title: 'Новый' })
          ).rejects.toThrow();
        }
        await expect(
          createSong(carol.client, shared.id, 'Новая', [])
        ).rejects.toThrow();
        await expect(
          createTask(carol.client, {
            project: shared.id,
            title: 'Новая',
            author: carol.id,
          })
        ).rejects.toThrow();
        await expect(
          carol.client
            .collection(Collections.Projects)
            .update(shared.id, { editors: [carol.id] })
        ).rejects.toThrow();
        await expect(
          bob.client
            .collection(Collections.Projects)
            .update(shared.id, { viewers: [carol.id] })
        ).rejects.toThrow();
      });

      it('ранее назначенный комментатор не мешает править запись', async () => {
        const bob = getUser('bob');
        const carol = getUser('carol');
        const projects = bob.client.collection(Collections.Projects);
        const stages = getCollection(bob.client, Collections.SongStages);
        await projects.update(shared.id, {
          commenters: [],
          contributors: [carol.id],
        });
        await stages.update(stageId, { assignees: [carol.id] });
        await projects.update(shared.id, {
          contributors: [],
          commenters: [carol.id],
        });
        const moved = await stages.update(stageId, {
          status: StageStatus.in_progress,
        });
        expect(moved.status).toBe(StageStatus.in_progress);
        expect(
          (await stages.update(stageId, { assignees: [] })).assignees
        ).toEqual([]);
      });

      it('понижение роли закрывает файлы, отзыв доступа закрывает заметки', async () => {
        const bob = getUser('bob');
        const carol = getUser('carol');
        const projects = bob.client.collection(Collections.Projects);
        await projects.update(shared.id, {
          commenters: [],
          contributors: [carol.id],
        });
        const withFile = await createNote(
          carol.client,
          { project: shared.id },
          carol.id,
          {
            text: 'С файлом',
            images: [createPngFile('old.png')],
          }
        );
        await projects.update(shared.id, {
          contributors: [],
          commenters: [carol.id],
        });
        const notes = carol.client.collection(Collections.Notes);
        await expect(
          notes.update(withFile.id, { 'images-': withFile.images })
        ).rejects.toThrow();
        await notes.update(withFile.id, { text: 'Только текст' });
        await notes.update(withFile.id, { visibility: 'private' });
        await notes.delete(withFile.id);
        await projects.update(shared.id, {
          commenters: [],
          viewers: [carol.id, getUser('erin').id],
        });
        await expect(
          notes.update(ownNoteId, { text: 'Правка' })
        ).rejects.toThrow();
        await expect(notes.delete(ownNoteId)).rejects.toThrow();
        await projects.update(shared.id, { viewers: [getUser('erin').id] });
        await expect(notes.getOne(ownNoteId)).rejects.toThrow();
        await expect(
          createNote(carol.client, { project: shared.id }, carol.id, {
            text: 'Из очереди',
          })
        ).rejects.toThrow();
      });
    });

    describe('планы и заметки только в проектах', () => {
      it('не позволяет создать запись без проекта или убрать проект у существующей', async () => {
        const bob = getUser('bob');
        const project = await createProject(bob.client, {
          owner: bob.id,
          name: 'Только проектные разделы',
        });
        const task = await createTask(bob.client, {
          project: project.id,
          author: bob.id,
          title: 'Проектная задача',
        });
        const note = await createNote(
          bob.client,
          { project: project.id },
          bob.id,
          {
            text: 'Приватная заметка проекта',
            visibility: 'private',
          }
        );
        for (const collection of [Collections.Tasks, Collections.Notes]) {
          const records = bob.client.collection(collection);
          await expect(
            records.create({
              project: '',
              author: bob.id,
              title: 'Без проекта',
              text: 'Без проекта',
              visibility: 'private',
            })
          ).rejects.toThrow();
          const record = collection === Collections.Tasks ? task : note;
          await expect(
            records.update(record.id, { project: '' })
          ).rejects.toThrow();
          expect((await records.getOne(record.id)).project).toBe(project.id);
          expect(await records.getFullList({ filter: 'project = ""' })).toEqual(
            []
          );
        }
        await bob.client
          .collection(Collections.Tasks)
          .update(task.id, { done: true });
        await bob.client
          .collection(Collections.Notes)
          .update(note.id, { text: 'Правка в проекте' });
        await expect(
          getUser('carol').client.collection(Collections.Notes).getOne(note.id)
        ).rejects.toThrow();
      });

      it('сохраняет старые записи без проекта, но закрывает доступ к ним и файлам', async () => {
        const bob = getUser('bob');
        const admin = createClient();
        await admin
          .collection(Collections.Superusers)
          .authWithPassword(SUPERUSER.email, SUPERUSER.password);
        // Суперпользователь моделирует записи, оставшиеся от прежней версии приложения.
        const task = await createTask(admin, {
          project: '',
          author: bob.id,
          title: 'Архивная задача',
        });
        const note = await createNote(admin, { project: '' }, bob.id, {
          text: 'Архивная заметка',
          images: [createPngFile('archive.png')],
        });
        for (const name of ['bob', 'konan', 'carol']) {
          const client = getUser(name).client;
          for (const collection of [Collections.Tasks, Collections.Notes]) {
            const records = client.collection(collection);
            const record = collection === Collections.Tasks ? task : note;
            expect(
              await records.getFullList({ filter: 'project = ""' })
            ).toEqual([]);
            await expect(records.getOne(record.id)).rejects.toThrow();
            await expect(
              records.update(record.id, { title: 'Правка', text: 'Правка' })
            ).rejects.toThrow();
            await expect(records.delete(record.id)).rejects.toThrow();
          }
          const token = await client.files.getToken();
          expect(
            (
              await fetch(
                client.files.getURL(note, note.images[0] ?? '', { token })
              )
            ).status
          ).toBe(404);
        }
        expect(
          (await admin.collection(Collections.Tasks).getOne(task.id)).title
        ).toBe('Архивная задача');
        expect(
          (await admin.collection(Collections.Notes).getOne(note.id)).text
        ).toBe('Архивная заметка');
      });
    });

    describe('приватность заметок', () => {
      let shared: Project;
      let hiddenId = '';
      let song: Song;
      let imageName = '';
      beforeAll(async () => {
        const bob = getUser('bob');
        shared = await createProject(bob.client, {
          owner: bob.id,
          name: 'Приватность',
          roles: {
            [ProjectRole.Editor]: [getUser('konan').id],
            [ProjectRole.Contributor]: [getUser('carol').id],
            [ProjectRole.Viewer]: [getUser('erin').id],
          },
        });
        song = await createSong(
          bob.client,
          shared.id,
          'Песня с заметкой',
          templates.slice(0, 1)
        );
        const carol = getUser('carol');
        const note = await createNote(
          carol.client,
          { project: shared.id, song: song.id },
          carol.id,
          { text: 'секрет-приватность', images: [createPngFile('hidden.png')] }
        );
        hiddenId = note.id;
        imageName = note.images?.[0] ?? '';
        await carol.client
          .collection(Collections.Notes)
          .update(note.id, { visibility: 'private' });
      });

      it('личное скрыто от владельца, редактора, поиска, счетчиков и прямых ссылок на файлы', async () => {
        for (const name of ['bob', 'konan', 'erin']) {
          const client = getUser(name).client;
          const notes = client.collection(Collections.Notes);
          await expect(notes.getOne(hiddenId)).rejects.toThrow();
          const found = await notes.getList(1, 10, {
            filter: client.filter('project = {:id} && text ~ {:text}', {
              id: shared.id,
              text: 'секрет-приватность',
            }),
          });
          expect(found.totalItems).toBe(0);
          await expect(
            notes.update(hiddenId, { text: 'правка' })
          ).rejects.toThrow();
          await expect(notes.delete(hiddenId)).rejects.toThrow();
          const token = await client.files.getToken();
          for (const thumb of ['', THUMB_SIZE]) {
            const url = client.files.getURL(
              { collectionId: 'pbc_3395098727', id: hiddenId },
              imageName,
              { token, thumb }
            );
            expect((await fetch(url)).status).toBe(404);
          }
        }
        expect(
          (
            await getUser('carol')
              .client.collection(Collections.Notes)
              .getOne(hiddenId)
          ).text
        ).toBe('секрет-приватность');
      });

      it('личную заметку не найти фильтром по обратной связи', async () => {
        for (const name of ['bob', 'konan', 'erin']) {
          const client = getUser(name).client;
          const bySong = await client
            .collection(Collections.Songs)
            .getList(1, 10, {
              filter: client.filter(
                'id = {:id} && notes_via_song.text ~ {:text}',
                { id: song.id, text: 'секрет-приватность' }
              ),
            });
          expect(bySong.totalItems).toBe(0);
          const byProject = await client
            .collection(Collections.Projects)
            .getList(1, 10, {
              filter: client.filter(
                'id = {:id} && notes_via_project.text ~ {:text}',
                { id: shared.id, text: 'секрет-приватность' }
              ),
            });
          expect(byProject.totalItems).toBe(0);
        }
        // Контроль: автору тот же фильтр находит заметку, значит запрос рабочий
        const carol = getUser('carol').client;
        const own = await carol.collection(Collections.Songs).getList(1, 10, {
          filter: carol.filter('id = {:id} && notes_via_song.text ~ {:text}', {
            id: song.id,
            text: 'секрет-приватность',
          }),
        });
        expect(own.totalItems).toBe(1);
      });

      it('realtime сообщает об отзыве без текста заметки прежнему получателю', async () => {
        const bob = getUser('bob');
        const notes = getUser('carol').client.collection(Collections.Notes);
        await notes.update(hiddenId, { visibility: 'project' });
        const response = await fetch(`${baseUrl}/api/realtime`, {
          signal: AbortSignal.timeout(5000),
        });
        const reader = response.body?.getReader();

        if (!reader) {
          throw new Error('Нет потока realtime');
        }

        const decoder = new TextDecoder();
        let buffered = '';
        const nextEvent = async (): Promise<string> => {
          while (!buffered.includes('\n\n')) {
            const chunk = await reader.read();

            if (chunk.done) {
              throw new Error('Поток закрыт');
            }

            buffered += decoder.decode(chunk.value, { stream: true });
          }
          const end = buffered.indexOf('\n\n');
          const event = buffered.slice(0, end);
          buffered = buffered.slice(end + 2);

          return event;
        };
        try {
          const connected = await nextEvent();
          const data =
            connected.split('\n').find((line) => line.startsWith('data:')) ??
            '';
          const { clientId } = JSON.parse(data.slice(5));
          const subscribed = await fetch(`${baseUrl}/api/realtime`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: bob.client.authStore.token,
            },
            body: JSON.stringify({
              clientId,
              subscriptions: ['notes-access', 'notes/*'],
            }),
          });
          expect(subscribed.ok).toBe(true);
          await notes.update(hiddenId, { visibility: 'private' });
          const message = await nextEvent();
          expect(message).toContain('event:notes-access');
          expect(message).not.toContain('секрет-приватность');
          expect(message).not.toContain(hiddenId);
        } finally {
          await reader.cancel();
        }
      });

      it('автор выбирает только людей проекта; упоминание не открывает доступ', async () => {
        const carol = getUser('carol');
        const notes = carol.client.collection(Collections.Notes);
        await expect(
          notes.update(hiddenId, { visibility: 'selected', recipients: [] })
        ).rejects.toThrow();
        await expect(
          notes.update(hiddenId, {
            visibility: 'selected',
            recipients: [getUser('dave').id],
          })
        ).rejects.toThrow();
        await notes.update(hiddenId, {
          text: 'секрет-приватность @bob',
          visibility: 'selected',
          recipients: [getUser('erin').id],
        });
        const erinNotes = getUser('erin').client.collection(Collections.Notes);
        expect((await erinNotes.getOne(hiddenId)).text).toContain('@bob');
        await expect(
          getUser('bob').client.collection(Collections.Notes).getOne(hiddenId)
        ).rejects.toThrow();
        await expect(
          erinNotes.update(hiddenId, { visibility: 'project' })
        ).rejects.toThrow();
        await expect(erinNotes.delete(hiddenId)).rejects.toThrow();
        await notes.update(hiddenId, {
          visibility: 'selected',
          recipients: [getUser('konan').id],
        });
        const editorNotes = getUser('konan').client.collection(
          Collections.Notes
        );
        await expect(
          editorNotes.update(hiddenId, { visibility: 'project' })
        ).rejects.toThrow();
        await expect(
          editorNotes.update(hiddenId, { 'recipients+': getUser('bob').id })
        ).rejects.toThrow();
        await expect(editorNotes.delete(hiddenId)).rejects.toThrow();
        await notes.update(hiddenId, { visibility: 'project' });
        expect(
          (
            await getUser('bob')
              .client.collection(Collections.Notes)
              .getOne(hiddenId)
          ).recipients
        ).toEqual([]);
        await notes.update(hiddenId, { visibility: 'private' });
      });

      it('перенос сохраняет личное, удаление песни не удаляет чужую личную заметку', async () => {
        const bob = getUser('bob');
        await expect(
          bob.client.collection(Collections.Songs).delete(song.id)
        ).rejects.toThrow();
        const notes = getUser('carol').client.collection(Collections.Notes);
        const moved = await notes.update(hiddenId, { song: '', stage: '' });
        expect(moved.visibility).toBe('private');
        await bob.client.collection(Collections.Songs).delete(song.id);
        expect((await notes.getOne(hiddenId)).id).toBe(hiddenId);
      });

      it('отзыв членства закрывает адресную заметку; наблюдатель-автор может скрыть свою', async () => {
        const bob = getUser('bob');
        const carol = getUser('carol');
        const erin = getUser('erin');
        const notes = carol.client.collection(Collections.Notes);
        await notes.update(hiddenId, {
          visibility: 'selected',
          recipients: [erin.id],
        });
        const projects = bob.client.collection(Collections.Projects);
        await projects.update(shared.id, { viewers: [] });
        await expect(
          erin.client.collection(Collections.Notes).getOne(hiddenId)
        ).rejects.toThrow();
        await projects.update(shared.id, {
          contributors: [],
          viewers: [carol.id],
        });
        await notes.update(hiddenId, { visibility: 'private' });
        await expect(
          notes.update(hiddenId, { text: 'правка' })
        ).rejects.toThrow();
        await projects.update(shared.id, { viewers: [] });
        await expect(notes.getOne(hiddenId)).rejects.toThrow();
      });
    });

    describe('планировщик', () => {
      let plan: Project;
      beforeAll(async () => {
        const bob = getUser('bob');
        plan = await createProject(bob.client, {
          isReleaseEnabled: true,
          name: 'План',
          owner: bob.id,
          roles: {
            [ProjectRole.Contributor]: [getUser('carol').id],
            [ProjectRole.Viewer]: [getUser('erin').id],
          },
        });
      });

      it('задачи ведут участники; наблюдатель только видит', async () => {
        const carol = getUser('carol');
        const task = await createTask(carol.client, {
          project: plan.id,
          title: 'Купить струны',
          author: carol.id,
          assignees: [carol.id, getUser('bob').id],
        });
        expect(task.done).toBe(false);
        const erin = getUser('erin').client;
        expect(
          (await getCollection(erin, Collections.Tasks).getOne(task.id)).title
        ).toBe('Купить струны');
        await expect(
          getCollection(erin, Collections.Tasks).update(task.id, { done: true })
        ).rejects.toThrow();
        await expect(
          createTask(erin, {
            project: plan.id,
            title: 'нельзя',
            author: getUser('erin').id,
          })
        ).rejects.toThrow();
        await expect(
          getCollection(getUser('dave').client, Collections.Tasks).getOne(
            task.id
          )
        ).rejects.toThrow();
        await expect(
          createTask(carol.client, {
            project: plan.id,
            title: 'за другого',
            author: getUser('bob').id,
          })
        ).rejects.toThrow();
      });

      it('время выполнения ставит сервер, снятие отметки его стирает', async () => {
        const bob = getUser('bob');
        const task = await createTask(bob.client, {
          project: plan.id,
          title: 'Сдать мастер',
          author: bob.id,
        });
        const done = await getCollection(bob.client, Collections.Tasks).update(
          task.id,
          {
            done: true,
          }
        );
        expect(done.done_at).toBeTruthy();
        const undone = await getCollection(
          bob.client,
          Collections.Tasks
        ).update(task.id, {
          done: false,
        });
        expect(undone.done_at).toBe('');
      });

      it('песня задачи - только из того же проекта; удалили песню - задача осталась', async () => {
        const bob = getUser('bob');
        const foreign = await createSong(
          bob.client,
          project.id,
          'Чужая для плана',
          []
        );
        await expect(
          createTask(bob.client, {
            project: plan.id,
            title: 'x',
            author: bob.id,
            song: foreign.id,
          })
        ).rejects.toThrow();
        const ownSong = await createSong(bob.client, plan.id, 'Своя', []);
        const task = await createTask(bob.client, {
          project: plan.id,
          title: 'Обложка',
          author: bob.id,
          song: ownSong.id,
        });
        const other = await createSong(bob.client, plan.id, 'Другая', []);
        const moved = await getCollection(bob.client, Collections.Tasks).update(
          task.id,
          {
            song: other.id,
          }
        );
        expect(moved.song).toBe(other.id);
        await expect(
          getCollection(bob.client, Collections.Tasks).update(task.id, {
            song: foreign.id,
          })
        ).rejects.toThrow();
        await getCollection(bob.client, Collections.Tasks).update(task.id, {
          song: ownSong.id,
        });
        await getCollection(bob.client, Collections.Songs).delete(ownSong.id);
        const after = await getCollection(bob.client, Collections.Tasks).getOne(
          task.id
        );
        expect(after.song).toBe('');
      });

      it('контекст задачи: песня, видео и проект переключаются одним запросом', async () => {
        const bob = getUser('bob');
        const own = await getCollection(
          bob.client,
          Collections.Projects
        ).create({
          name: 'Контекст задач',
          owner: bob.id,
          directions: ['music', 'video'],
          contributors: [getUser('carol').id],
          viewers: [getUser('erin').id],
          commenters: [getUser('konan').id],
        });
        const songs = getCollection(bob.client, Collections.Songs);
        const videos = getCollection(bob.client, Collections.Videos);
        const tasks = bob.client.collection(Collections.Tasks);
        const song = await createSong(bob.client, own.id, 'Песня', []);
        const video = await videos.create({ project: own.id, title: 'Видео' });
        const foreign = await videos.create({
          project: own.id,
          title: 'Чужое видео',
        });
        const task = await tasks.create({
          project: own.id,
          author: bob.id,
          title: 'Связанная задача',
          video: video.id,
          assignees: [getUser('carol').id],
          due: '2026-11-10 10:00:00.000Z',
          done: true,
        });
        expect(task.video).toBe(video.id);
        expect(task.song).toBe('');
        await expect(
          tasks.create({
            project: own.id,
            author: bob.id,
            title: 'Два контекста',
            song: song.id,
            video: video.id,
          })
        ).rejects.toThrow();
        await expect(
          tasks.update(task.id, { song: song.id })
        ).rejects.toThrow();
        const musical = await tasks.update(task.id, {
          song: song.id,
          video: '',
        });
        expect(musical.song).toBe(song.id);
        expect(musical.video).toBe('');
        const general = await tasks.update(task.id, { song: '', video: '' });
        expect(general.song).toBe('');
        expect(general.video).toBe('');
        const otherProject = await getCollection(
          bob.client,
          Collections.Projects
        ).create({
          name: 'Другой проект задач',
          owner: bob.id,
          directions: ['video'],
        });
        await expect(
          tasks.create({
            project: otherProject.id,
            author: bob.id,
            title: 'Чужая связь',
            video: foreign.id,
          })
        ).rejects.toThrow();
        const otherVideo = await videos.create({
          project: otherProject.id,
          title: 'Другой проект',
        });
        await expect(
          tasks.update(task.id, { video: otherVideo.id })
        ).rejects.toThrow();
        for (const name of ['erin', 'konan']) {
          const client = getUser(name).client.collection(Collections.Tasks);
          expect((await client.getOne(task.id)).title).toBe(task.title);
          await expect(
            client.update(task.id, { video: video.id })
          ).rejects.toThrow();
          await expect(
            client.create({
              project: own.id,
              author: getUser(name).id,
              title: 'Запрет роли',
              video: video.id,
            })
          ).rejects.toThrow();
        }
        await getUser('carol')
          .client.collection(Collections.Tasks)
          .update(task.id, { video: video.id });
        await videos.delete(video.id);
        const afterVideo = await tasks.getOne(task.id);
        expect(afterVideo.video).toBe('');
        expect(afterVideo.assignees).toEqual(task.assignees);
        expect(afterVideo.due).toBe(task.due);
        expect(afterVideo.done_at).toBe(task.done_at);
        expect(afterVideo.done).toBe(true);
        await tasks.update(task.id, { song: song.id });
        await songs.delete(song.id);
        const afterSong = await tasks.getOne(task.id);
        expect(afterSong.song).toBe('');
        expect(afterSong.done_at).toBe(task.done_at);
        expect(afterSong.assignees).toEqual(task.assignees);
      });

      it('отключенное направление запрещает привязку, общие задачи работают без медиа', async () => {
        const bob = getUser('bob');
        const own = await getCollection(
          bob.client,
          Collections.Projects
        ).create({
          name: 'Отключенные направления задач',
          owner: bob.id,
          directions: ['music', 'video'],
        });
        const song = await createSong(bob.client, own.id, 'Песня', []);
        const video = await getCollection(
          bob.client,
          Collections.Videos
        ).create({
          project: own.id,
          title: 'Видео',
        });
        // Сохранившиеся карточки отключенного направления имитируются вне пользовательского API.
        const hooksDir = join(dataDir, 'task-directions-hooks');
        mkdirSync(hooksDir);
        writeFileSync(
          join(hooksDir, 'directions.pb.js'),
          `$app.rootCmd.addCommand(new Command({ use: 'test-task-directions', run: () => { const project = $app.findRecordById('projects', '${own.id}'); project.set('directions', ['other']); $app.save(project); } }));`
        );
        execFileSync(PB_BINARY, [
          'test-task-directions',
          ...getDirArgs(dataDir, hooksDir),
        ]);
        const tasks = getCollection(bob.client, Collections.Tasks);
        const task = await createTask(bob.client, {
          project: own.id,
          author: bob.id,
          title: 'Общее дело',
        });
        for (const context of [{ song: song.id }, { video: video.id }]) {
          expect(
            getErrorCode(
              await getRejection(tasks.update(task.id, context)),
              Object.keys(context)[0]
            )
          ).toBe('direction_disabled');
          await expect(
            createTask(bob.client, {
              project: own.id,
              author: bob.id,
              title: 'Запрещенная привязка',
              ...context,
            })
          ).rejects.toThrow();
        }
        const done = await tasks.update(task.id, { done: true });
        expect(done.song).toBe('');
        expect(done.video).toBe('');
        expect(done.done).toBe(true);
      });

      it('исполнители - кто работает в проекте; назначенный раньше остаётся', async () => {
        const bob = getUser('bob');
        const carol = getUser('carol');
        const erin = getUser('erin');
        const team = await createProject(bob.client, {
          isReleaseEnabled: true,
          name: 'Исполнители',
          owner: bob.id,
          roles: {
            [ProjectRole.Editor]: [getUser('konan').id],
            [ProjectRole.Contributor]: [carol.id],
            [ProjectRole.Viewer]: [erin.id],
          },
        });
        const expectNotWorker = async (
          request: Promise<unknown>
        ): Promise<void> => {
          expect(getErrorCode(await getRejection(request), 'assignees')).toBe(
            'not_worker'
          );
        };
        const createTeamTask = (assignees: string[]): Promise<Task> =>
          createTask(bob.client, {
            project: team.id,
            title: 'x',
            author: bob.id,
            assignees,
          });
        // наблюдатель и посторонний (dave вне проекта) - нет
        await expectNotWorker(createTeamTask([bob.id, erin.id]));
        await expectNotWorker(createTeamTask([getUser('dave').id]));
        const createTeamPost = (assignees: string[]): Promise<Post> =>
          createPost(bob.client, {
            project: team.id,
            title: 'x',
            author: bob.id,
            anchor: PostAnchor.date,
            offset: 0,
            platforms: [],
            assignees,
          });
        await expectNotWorker(createTeamPost([erin.id]));
        const teamTask = await createTeamTask([
          bob.id,
          carol.id,
          getUser('konan').id,
        ]);
        const teamPost = await createTeamPost([carol.id]);
        const song = await createSong(
          bob.client,
          team.id,
          'Этап',
          templates.slice(0, 1)
        );
        const stages = getCollection(carol.client, Collections.SongStages);
        const stage = await stages.getFirstListItem(
          getSongFilter(carol.client, song.id)
        );
        await expectNotWorker(
          stages.update(stage.id, { assignees: [carol.id, erin.id] })
        );
        await stages.update(stage.id, { assignees: [carol.id] });
        await expectNotWorker(
          getCollection(bob.client, Collections.Posts).update(teamPost.id, {
            'assignees+': erin.id,
          })
        );

        // carol перевели в наблюдатели: там, где она уже исполнитель, она остаётся, и записи
        // правятся; заново её не назначить
        await getCollection(bob.client, Collections.Projects).update(team.id, {
          contributors: [],
          viewers: [erin.id, carol.id],
        });
        const tasks = getCollection(bob.client, Collections.Tasks);
        expect(
          (await tasks.update(teamTask.id, { title: 'Переименована' }))
            .assignees
        ).toContain(carol.id);
        const fewer = await tasks.update(teamTask.id, {
          assignees: [carol.id, bob.id],
        });
        expect(fewer.assignees).toEqual([carol.id, bob.id]);
        await expectNotWorker(
          tasks.update(teamTask.id, { assignees: [carol.id, bob.id, erin.id] })
        );
        const startedStage = await getCollection(
          bob.client,
          Collections.SongStages
        ).update(stage.id, {
          status: StageStatus.in_progress,
        });
        expect(startedStage.assignees).toEqual([carol.id]);
        const readyPost = await getCollection(
          bob.client,
          Collections.Posts
        ).update(teamPost.id, {
          status: PostStatus.ready,
        });
        expect(readyPost.status).toBe(PostStatus.ready);
        const cleared = await tasks.update(teamTask.id, {
          assignees: [bob.id],
        });
        await expectNotWorker(
          tasks.update(cleared.id, { 'assignees+': carol.id })
        );
      });

      it('исполнителей этапа (нескольких) ставит и участник', async () => {
        const bob = getUser('bob');
        const song = await createSong(
          bob.client,
          plan.id,
          'С этапом',
          templates.slice(0, 1)
        );
        const stage = await getCollection(
          bob.client,
          Collections.SongStages
        ).getFirstListItem(getSongFilter(bob.client, song.id));
        const updated = await getCollection(
          getUser('carol').client,
          Collections.SongStages
        ).update(stage.id, {
          assignees: [getUser('carol').id, getUser('bob').id],
        });
        expect(updated.assignees).toEqual([
          getUser('carol').id,
          getUser('bob').id,
        ]);
      });
    });

    describe('календарь', () => {
      let calendar: Project;
      let outsider: TestMember;
      beforeAll(async () => {
        const bob = getUser('bob');
        outsider = await createEnrolledUser('oleg');
        const created = await createProject(bob.client, {
          name: 'Календарь',
          owner: bob.id,
          roles: {
            [ProjectRole.Contributor]: [getUser('carol').id],
            [ProjectRole.Viewer]: [getUser('erin').id],
          },
        });
        calendar = await getCollection(
          bob.client,
          Collections.Projects
        ).update<Project>(created.id, { calendar_enabled: true });
      });

      /** Поля события: репетиция каждую неделю по вторникам и четвергам */
      function getEventFields(extra: AbstractObject = {}): AbstractObject {
        return {
          project: calendar.id,
          author: getUser('carol').id,
          title: 'Репетиция',
          day: '2026-12-01',
          start_time: '19:00',
          end_time: '21:00',
          timezone: 'Europe/Moscow',
          repeat: 'week',
          repeat_days: ['tue', 'thu'],
          everyone: true,
          ...extra,
        };
      }

      /** Создать событие от имени carol (исполнитель) */
      function createEvent(
        extra: AbstractObject = {}
      ): Promise<EventsResponse<number[], string[]>> {
        return getCollection(
          getUser('carol').client,
          Collections.Events
        ).create<EventsResponse<number[], string[]>>(getEventFields(extra));
      }

      /** Событие, как его видит carol */
      function readEvent(
        id: string
      ): Promise<EventsResponse<number[], string[]>> {
        return getCollection(
          getUser('carol').client,
          Collections.Events
        ).getOne<EventsResponse<number[], string[]>>(id);
      }

      /** Изменить или удалить повторяющееся событие */
      function changeEvent(
        id: string,
        body: AbstractObject,
        client = getUser('carol').client
      ): Promise<{ id: string }> {
        return client.send(`/api/bounce/events/${id}/change`, {
          method: POST_METHOD,
          body,
          requestKey: null,
        });
      }

      it('включает владелец; в выключенном события не меняются, но остаются', async () => {
        const bob = getUser('bob');
        const projects = getCollection(bob.client, Collections.Projects);
        const own = await createProject(bob.client, {
          name: 'Без календаря',
          owner: bob.id,
          roles: { [ProjectRole.Editor]: [getUser('konan').id] },
        });
        const events = getCollection(bob.client, Collections.Events);
        const fields = getEventFields({
          project: own.id,
          author: bob.id,
          repeat: '',
        });
        const rejection = await getRejection(events.create(fields));
        expect(getResponseMessage(rejection)).toBe(
          'Календарь выключен в настройках проекта.'
        );
        await expect(
          getCollection(getUser('konan').client, Collections.Projects).update(
            own.id,
            { calendar_enabled: true }
          )
        ).rejects.toThrow();
        await projects.update(own.id, { calendar_enabled: true });
        const event = await events.create(fields);
        const series = await events.create({ ...fields, repeat: 'day' });
        await projects.update(own.id, { calendar_enabled: false });
        await expect(
          events.update(event.id, { title: 'Другое' })
        ).rejects.toThrow();
        await expect(events.delete(event.id)).rejects.toThrow();
        await expect(
          changeEvent(
            series.id,
            { day: '2026-12-02', scope: 'one' },
            bob.client
          )
        ).rejects.toThrow();
        expect((await events.getOne(event.id)).title).toBe('Репетиция');
      });

      it('ведут исполнители, остальные участники видят, посторонние - нет', async () => {
        const erin = getUser('erin');
        const event = await createEvent({ repeat: '' });
        const series = await createEvent();
        const byErin = getCollection(erin.client, Collections.Events);
        expect((await byErin.getOne(event.id)).title).toBe('Репетиция');
        await expect(
          byErin.create(getEventFields({ author: erin.id }))
        ).rejects.toThrow();
        await expect(
          byErin.update(event.id, { title: 'Другое' })
        ).rejects.toThrow();
        await expect(byErin.delete(event.id)).rejects.toThrow();
        for (const client of [erin.client, outsider.client]) {
          expect(
            await getRejectionStatus(
              changeEvent(
                series.id,
                { day: '2026-12-03', scope: 'one' },
                client
              )
            )
          ).toBe(FORBIDDEN_STATUS);
        }
        await expect(
          getCollection(outsider.client, Collections.Events).getOne(event.id)
        ).rejects.toThrow();
        // за другого не создать, в другой проект и другому автору не передать
        await expect(
          createEvent({ author: getUser('bob').id })
        ).rejects.toThrow();
        const byCarol = getCollection(
          getUser('carol').client,
          Collections.Events
        );
        await expect(
          byCarol.update(event.id, { project: project.id })
        ).rejects.toThrow();
        await expect(
          byCarol.update(event.id, { author: getUser('bob').id })
        ).rejects.toThrow();
      });

      it('участник - любой человек проекта; ушедший не мешает править', async () => {
        const bob = getUser('bob');
        const guest = await createEnrolledUser('olga');
        const projects = getCollection(bob.client, Collections.Projects);
        await projects.update(calendar.id, { 'viewers+': guest.id });
        await expect(
          createEvent({ everyone: false, participants: [] })
        ).rejects.toThrow();
        await expect(
          createEvent({ everyone: false, participants: [outsider.id] })
        ).rejects.toThrow();
        const everyone = await createEvent({ participants: [guest.id] });
        expect(everyone.participants).toEqual([]);
        const people = [getUser('erin').id, guest.id];
        const event = await createEvent({
          repeat: '',
          everyone: false,
          participants: people,
        });
        const series = await createEvent({
          everyone: false,
          participants: people,
        });
        expect(event.participants).toEqual(people);

        await projects.update(calendar.id, { 'viewers-': guest.id });
        const events = getCollection(
          getUser('carol').client,
          Collections.Events
        );
        const renamed = await events.update(event.id, { title: 'Урок' });
        expect(renamed.participants).toEqual(people);
        const changed = await changeEvent(series.id, {
          day: '2026-12-08',
          scope: 'next',
          event: { title: 'Урок' },
        });
        expect((await readEvent(changed.id)).participants).toEqual(people);
        await events.update(event.id, { participants: [getUser('erin').id] });
        await expect(
          events.update(event.id, { participants: people })
        ).rejects.toThrow();
      });

      it('время, даты и повтор проверяет сервер', async () => {
        for (const wrong of [
          { title: '' },
          { day: '' },
          { day: '1950-01-01' },
          { end_time: '' },
          { end_time: '19:00' },
          { end_time: '25:00' },
          { timezone: '' },
          { timezone: 'Europe/Nowhere' },
          { repeat: 'hour' },
          { repeat_days: [] },
          { repeat_until: '2026-11-30' },
          // со среды по среду нет ни вторника, ни четверга
          { day: '2026-12-02', repeat_until: '2026-12-02' },
          { start_time: '', end_time: '', end_day: '2026-11-30' },
          { start_time: '', end_time: '', end_day: '2028-01-01' },
        ]) {
          await expect(
            createEvent(wrong),
            JSON.stringify(wrong)
          ).rejects.toThrow();
        }

        // первый день - тот, в который событие действительно есть
        const series = await createEvent({
          day: '2026-12-02',
          skipped: ['2026-12-03'],
        });
        expect(series.day).toContain('2026-12-03');
        expect(series.skipped).toEqual([]);
        const night = await createEvent({
          repeat: '',
          start_time: '22:00',
          end_time: '01:00',
          end_day: '2026-12-05',
        });
        expect(night.end_day).toBe('');
        expect(night.repeat_days).toEqual([]);
        const trip = await createEvent({
          repeat: 'year',
          start_time: '',
          end_time: '',
          end_day: '2026-12-03',
        });
        expect(trip.end_day).toContain('2026-12-03');
        expect(trip.repeat_days).toEqual([]);
      });

      it('повторяющееся событие не изменить и не удалить целиком в обход выбора дней', async () => {
        const events = getCollection(
          getUser('carol').client,
          Collections.Events
        );
        const series = await createEvent();
        await expect(
          events.update(series.id, { title: 'Другое' })
        ).rejects.toThrow();
        await expect(
          events.update(series.id, { repeat: '' })
        ).rejects.toThrow();
        await expect(events.delete(series.id)).rejects.toThrow();
        const single = await createEvent({ repeat: '' });
        await events.update(single.id, { repeat: 'day' });
        expect((await readEvent(single.id)).repeat).toBe('day');
        const other = await createEvent({ repeat: '' });
        await events.delete(other.id);
        await expect(readEvent(other.id)).rejects.toThrow();
      });

      it('только один день: серия его пропускает, правка - отдельное событие', async () => {
        const series = await createEvent({ text: 'Студия' });
        const moved = await changeEvent(series.id, {
          day: '2026-12-08',
          scope: 'one',
          event: { day: '2026-12-09', start_time: '18:00' },
        });
        const single = await readEvent(moved.id);
        expect(single.day).toContain('2026-12-09');
        expect([single.start_time, single.end_time]).toEqual([
          '18:00',
          '21:00',
        ]);
        expect([single.text, single.repeat, single.everyone]).toEqual([
          'Студия',
          '',
          true,
        ]);
        await changeEvent(series.id, { day: '2026-12-10', scope: 'one' });
        expect((await readEvent(series.id)).skipped).toEqual([
          '2026-12-08',
          '2026-12-10',
        ]);
        // этих дней в серии уже нет, как и дней не по расписанию
        for (const day of ['2026-12-08', '2026-12-09', '', '2026-12']) {
          await expect(
            changeEvent(series.id, { day, scope: 'one' })
          ).rejects.toThrow();
        }
        await expect(
          changeEvent(series.id, { day: '2026-12-15', scope: 'all' })
        ).rejects.toThrow();
        // ошибка в правке ничего не меняет
        await expect(
          changeEvent(series.id, {
            day: '2026-12-15',
            scope: 'one',
            event: { title: '' },
          })
        ).rejects.toThrow();
        expect((await readEvent(series.id)).skipped).toHaveLength(2);
      });

      it('удалили все дни серии по одному - её больше нет', async () => {
        const series = await createEvent({ repeat_until: '2026-12-03' });
        await changeEvent(series.id, { day: '2026-12-01', scope: 'one' });
        await changeEvent(series.id, { day: '2026-12-03', scope: 'one' });
        await expect(readEvent(series.id)).rejects.toThrow();
      });

      it('этот и все следующие: прошедшие дни остаются прежними', async () => {
        const series = await createEvent();
        await changeEvent(series.id, { day: '2026-12-03', scope: 'one' });
        await changeEvent(series.id, { day: '2026-12-17', scope: 'one' });
        const changed = await changeEvent(series.id, {
          day: '2026-12-08',
          scope: 'next',
          event: { start_time: '18:00' },
        });
        const before = await readEvent(series.id);
        expect(before.repeat_until).toContain('2026-12-07');
        expect(before.start_time).toBe('19:00');
        expect(before.skipped).toEqual(['2026-12-03']);
        const next = await readEvent(changed.id);
        expect(next.id).not.toBe(series.id);
        expect(next.day).toContain('2026-12-08');
        expect(next.start_time).toBe('18:00');
        expect(next.skipped).toEqual(['2026-12-17']);
        expect(next.author).toBe(getUser('carol').id);

        // с первого дня меняется сама серия, без второй записи
        const whole = await changeEvent(next.id, {
          day: '2026-12-08',
          scope: 'next',
          event: { title: 'Прогон', repeat: 'two_weeks', repeat_days: ['tue'] },
        });
        expect(whole.id).toBe(next.id);
        expect((await readEvent(next.id)).title).toBe('Прогон');
        await changeEvent(next.id, { day: '2026-12-22', scope: 'next' });
        expect((await readEvent(next.id)).repeat_until).toContain('2026-12-21');
        await changeEvent(next.id, { day: '2026-12-08', scope: 'next' });
        await expect(readEvent(next.id)).rejects.toThrow();
      });

      describe('напоминания и сообщения', () => {
        /** Отправленное уведомление */
        interface SentPush {
          endpoint: string;
          ttl?: number;
          message: {
            title: string;
            body: string;
            url: string;
            lateTitle?: string;
            local?: { timezone: string; start: number; end: number };
          };
        }

        let hooksDir = '';
        beforeAll(async () => {
          hooksDir = join(dataDir, 'push-hooks');
          cpSync(HOOKS_DIR, hooksDir, { recursive: true });
          writeFileSync(join(hooksDir, 'test-push.pb.js'), PUSH_SPY);
          for (const name of ['bob', 'carol', 'erin']) {
            await getUser(name).client.send('/api/bounce/push/device', {
              method: POST_METHOD,
              body: {
                endpoint: `https://fcm.googleapis.com/${name}`,
                keys: { p256dh: 'A'.repeat(87), auth: 'A'.repeat(22) },
              },
            });
          }
          runSchedule('2029-01-01T00:00:00Z');
        });

        /** Расписание сервера в этот момент; уведомления никуда не уходят, а возвращаются */
        function runSchedule(now: string): SentPush[] {
          const file = join(dataDir, 'pushes.json');
          execFileSync(PB_BINARY, [
            'test-push',
            String(Date.parse(now)),
            file,
            ...getDirArgs(dataDir, hooksDir),
          ]);

          return JSON.parse(readFileSync(file, 'utf8'));
        }

        /** Кому и с каким заголовком */
        function getTitles(pushes: SentPush[]): string[] {
          return pushes
            .map(
              ({ endpoint, message }) =>
                `${endpoint.split('/').at(-1)}: ${message.title}`
            )
            .sort();
        }

        /** Урок erin без повтора: понедельник, 7 января 2030 года, 19:00 по Москве (16:00 UTC) */
        const LESSON = {
          title: 'Урок',
          day: '2030-01-07',
          repeat: '',
          everyone: false,
        };

        it('приходят ко времени один раз, только участникам и тем, кто не выключил', async () => {
          const erin = getUser('erin');
          const event = await createEvent({
            ...LESSON,
            text: 'Взять **ноты**',
            participants: [getUser('bob').id, erin.id],
            reminders: [60, 1440, 60],
          });
          expect(event.reminders).toEqual([1440, 60]);
          expect(event).not.toHaveProperty('next_remind_at');
          runSchedule('2029-12-01T00:00:00Z');
          expect(runSchedule('2030-01-06T15:59:00Z')).toEqual([]);
          const created = runSchedule('2030-01-06T16:00:00Z');
          const [first] = created;
          expect(getTitles(created)).toEqual([
            'bob: Урок - завтра',
            'erin: Урок - завтра',
          ]);
          expect(first?.message.body).toBe(
            'Пн, 7 янв., 19:00 - 21:00\nВзять ноты'
          );
          expect(first?.message.url).toBe(
            `/p/${calendar.id}/calendar?view=month&day=2030-01-07&event=${event.id}`
          );
          expect(first?.message.local).toMatchObject({
            timezone: 'Europe/Moscow',
            start: Date.parse('2030-01-07T16:00:00Z'),
            end: Date.parse('2030-01-07T18:00:00Z'),
          });
          expect(runSchedule('2030-01-06T16:01:00Z')).toEqual([]);

          const mute = (client: PocketBase, muted: boolean): Promise<unknown> =>
            client.send(`/api/bounce/events/${event.id}/mute`, {
              method: POST_METHOD,
              body: { muted },
            });
          await mute(erin.client, true);
          expect((await readEvent(event.id)).muted).toEqual([erin.id]);
          await expect(mute(getUser('carol').client, true)).rejects.toThrow();
          await expect(mute(outsider.client, true)).rejects.toThrow();
          // за другого не выключить
          await expect(
            getCollection(getUser('carol').client, Collections.Events).update(
              event.id,
              { muted: [getUser('bob').id] }
            )
          ).rejects.toThrow();
          // событие пересохранили раньше срока: ближайшее - снова за день
          expect(getTitles(runSchedule('2030-01-07T15:00:00Z'))).toEqual([
            'bob: Урок - через час',
          ]);
          await mute(erin.client, false);
          expect((await readEvent(event.id)).muted).toEqual([]);
        });

        it('в повторяющемся - перед каждым днём, пропущенные дни молчат', async () => {
          const series = await createEvent({
            title: 'Сбор',
            day: '2030-02-05',
            everyone: false,
            participants: [getUser('bob').id],
            reminders: [0],
          });
          await changeEvent(series.id, { day: '2030-02-07', scope: 'one' });
          runSchedule('2030-01-20T00:00:00Z');
          const titles = [5, 7, 12].map((day) =>
            getTitles(
              runSchedule(`2030-02-${String(day).padStart(2, '0')}T16:00:20Z`)
            )
          );
          expect(titles).toEqual([
            ['bob: Сбор - сейчас'],
            [],
            ['bob: Сбор - сейчас'],
          ]);
          await changeEvent(series.id, { day: '2030-02-14', scope: 'next' });
          runSchedule('2030-02-13T00:00:00Z');
          expect(runSchedule('2030-02-14T16:00:00Z')).toEqual([]);
        });

        it('после простоя - пока не началось, с правдой о времени; выключенный календарь молчит', async () => {
          const fields = {
            ...LESSON,
            day: '2030-03-05',
            participants: [getUser('bob').id],
            reminders: [1440, 60],
          };
          await createEvent({ ...fields, title: 'Скоро' });
          await createEvent({
            ...fields,
            title: 'Прошло',
            start_time: '17:00',
            end_time: '18:00',
          });
          runSchedule('2030-03-01T00:00:00Z');
          const pushes = runSchedule('2030-03-05T15:25:00Z');
          expect(getTitles(pushes)).toEqual(['bob: Скоро - через 35 минут']);
          expect(pushes[0]?.ttl).toBe(40 * 60);
          expect(pushes[0]?.message.lateTitle).toBe('Скоро');

          const projects = getCollection(
            getUser('bob').client,
            Collections.Projects
          );
          await createEvent({ ...fields, title: 'Тишина', day: '2030-03-07' });
          runSchedule('2030-03-05T16:00:00Z');
          await projects.update(calendar.id, { calendar_enabled: false });
          expect(runSchedule('2030-03-06T16:00:00Z')).toEqual([]);
          await projects.update(calendar.id, { calendar_enabled: true });
          expect(getTitles(runSchedule('2030-03-07T15:00:00Z'))).toEqual([
            'bob: Тишина - через час',
          ]);
        });

        it('перевод часов и весь день: время по часам события', async () => {
          // в Берлине часы переводят вперёд 31 марта 2030 года, назад - 27 октября
          const fields = {
            ...LESSON,
            timezone: 'Europe/Berlin',
            participants: [getUser('bob').id],
          };
          await createEvent({
            ...fields,
            title: 'Завтрак',
            day: '2030-03-30',
            start_time: '09:00',
            end_time: '10:00',
            repeat: 'day',
            repeat_until: '2030-03-31',
            reminders: [60],
          });
          await createEvent({
            ...fields,
            title: 'Поездка',
            day: '2030-04-01',
            start_time: '',
            end_time: '',
            end_day: '2030-04-02',
            reminders: [300, -540],
          });
          runSchedule('2030-03-29T00:00:00Z');
          expect(runSchedule('2030-03-30T06:59:00Z')).toEqual([]);
          expect(runSchedule('2030-03-30T07:00:00Z')).toHaveLength(1);
          expect(runSchedule('2030-03-31T05:59:00Z')).toEqual([]);
          expect(runSchedule('2030-03-31T06:00:00Z')).toHaveLength(1);
          expect(runSchedule('2030-03-31T16:59:00Z')).toEqual([]);
          const [eve] = runSchedule('2030-03-31T17:00:00Z');
          expect(eve?.message.title).toBe('Поездка - завтра');
          expect(eve?.message.body).toBe('Пн, 1 апр. - вт, 2 апр.');
          expect(eve?.message.local).toBeUndefined();
          expect(getTitles(runSchedule('2030-04-01T07:00:00Z'))).toEqual([
            'bob: Поездка - сегодня',
          ]);
        });

        it('о новом, переносе и отмене - участникам, кроме автора правки', async () => {
          const bob = getUser('bob');
          const erin = getUser('erin');
          const later = '2029-06-01T00:00:00Z';
          const events = getCollection(
            getUser('carol').client,
            Collections.Events
          );
          const event = await createEvent({
            ...LESSON,
            participants: [bob.id, getUser('carol').id],
          });
          const [created, ...others] = runSchedule(later);
          expect(others).toEqual([]);
          expect(created?.message.title).toBe('CAROL: новое событие');
          expect(created?.message.body).toBe('Урок\nПн, 7 янв., 19:00 - 21:00');

          // название и подробности - не повод сообщать; вернули время - тоже
          await events.update(event.id, { title: 'Урок гитары', text: 'А' });
          await events.update(event.id, { start_time: '18:00' });
          await events.update(event.id, { start_time: '19:00' });
          expect(runSchedule(later)).toEqual([]);
          await events.update(event.id, {
            day: '2030-01-08',
            participants: [bob.id, erin.id],
          });
          expect(getTitles(runSchedule(later))).toEqual([
            'bob: CAROL: событие перенесено',
            'erin: CAROL: новое событие',
          ]);
          // убранному ничего, остальным - отмена
          await events.update(event.id, { participants: [bob.id] });
          expect(runSchedule(later)).toEqual([]);
          await events.delete(event.id);
          const [cancelled] = runSchedule(later);
          expect(cancelled?.message.title).toBe('CAROL: событие отменено');
          expect(cancelled?.message.body).toBe(
            'Урок гитары\nВт, 8 янв., 19:00 - 21:00'
          );

          // создали и сразу удалили; прошедшее
          const mistake = await createEvent({
            ...LESSON,
            participants: [bob.id],
          });
          await events.delete(mistake.id);
          await createEvent({
            ...LESSON,
            day: '2020-01-07',
            participants: [bob.id],
          });
          expect(runSchedule(later)).toEqual([]);
        });

        it('в повторяющемся сообщает про выбранный день или про него и следующие', async () => {
          const later = '2029-06-01T00:00:00Z';
          const series = await createEvent({
            title: 'Сбор',
            day: '2030-02-05',
            everyone: false,
            participants: [getUser('bob').id],
          });
          expect(runSchedule(later)[0]?.message.body).toBe(
            'Сбор\nВт, 5 февр., 19:00 - 21:00\nКаждую неделю: вт, чт'
          );
          await changeEvent(series.id, {
            day: '2030-02-07',
            scope: 'one',
            event: { title: 'Прогон' },
          });
          await changeEvent(series.id, {
            day: '2030-02-12',
            scope: 'next',
            event: { text: 'Студия' },
          });
          expect(runSchedule(later)).toEqual([]);
          await changeEvent(series.id, { day: '2030-02-05', scope: 'one' });
          expect(getTitles(runSchedule(later))).toEqual([
            'bob: CAROL: событие отменено',
          ]);

          const other = await createEvent({
            title: 'Хор',
            day: '2030-02-05',
            everyone: false,
            participants: [getUser('bob').id],
          });
          runSchedule(later);
          await changeEvent(other.id, { day: '2030-02-07', scope: 'one' });
          await changeEvent(other.id, { day: '2030-02-12', scope: 'one' });
          await changeEvent(other.id, {
            day: '2030-02-14',
            scope: 'one',
            event: { day: '2030-02-15' },
          });
          await changeEvent(other.id, {
            day: '2030-02-19',
            scope: 'next',
            event: { start_time: '18:00' },
          });
          expect(
            runSchedule(later)
              .map(({ message }) => `${message.title}: ${message.body}`)
              .sort()
          ).toEqual([
            'CAROL: событие отменено: Хор\nВт, 12 февр., 19:00 - 21:00',
            'CAROL: событие отменено: Хор\nЧт, 7 февр., 19:00 - 21:00',
            'CAROL: событие перенесено: Хор\nВт, 19 февр., 18:00 - 21:00\nКаждую неделю: вт, чт',
            'CAROL: событие перенесено: Хор\nПт, 15 февр., 19:00 - 21:00',
          ]);
        });

        it('неверные напоминания сервер не принимает; кому не придёт, видят ведущие события', async () => {
          for (const reminders of [
            [1, 2, 3, 4, 5, 6],
            [1.5],
            ['60'],
            [60 * 7 * 24 * 60 + 1],
            { 0: 60 },
          ]) {
            await expect(
              createEvent({ reminders }),
              JSON.stringify(reminders)
            ).rejects.toThrow();
          }
          expect(
            (await createEvent({ reminders: [-540, 10] })).reminders
          ).toEqual([10]);
          const path = `/api/bounce/projects/${calendar.id}/unreachable`;
          const guest = await createEnrolledUser('ostap');
          await getCollection(
            getUser('bob').client,
            Collections.Projects
          ).update(calendar.id, { 'viewers+': guest.id });
          await expect(getUser('carol').client.send(path, {})).resolves.toEqual(
            {
              users: [guest.id],
            }
          );
          await expect(getUser('erin').client.send(path, {})).rejects.toThrow();
        });

        afterAll(async () => {
          const superuser = new PocketBase(baseUrl);
          await superuser
            .collection(Collections.Superusers)
            .authWithPassword(SUPERUSER.email, SUPERUSER.password);
          const devices = superuser.collection('push_devices');
          for (const device of await devices.getFullList()) {
            await devices.delete(device.id);
          }
        });
      });

      it('удалили автора и участника - событие остаётся с подписью', async () => {
        const bob = getUser('bob');
        const member = await createEnrolledUser('oksana');
        await getCollection(bob.client, Collections.Projects).update(
          calendar.id,
          { 'contributors+': member.id }
        );
        const event = await getCollection(
          member.client,
          Collections.Events
        ).create(
          getEventFields({
            author: member.id,
            everyone: false,
            participants: [member.id, getUser('erin').id],
          })
        );
        await getUser('konan').client.send(
          `/api/bounce/users/${member.id}/remove`,
          { method: POST_METHOD, body: {} }
        );
        const saved = await readEvent(event.id);
        expect(saved.author).toBe(member.id);
        expect(saved.participants).toEqual([getUser('erin').id]);
      });
    });

    describe('песня и контент-план', () => {
      it('тональность - только из списка, темп - целое 20..400', async () => {
        const songs = getCollection(getUser('bob').client, Collections.Songs);
        const song = await createSong(
          getUser('bob').client,
          project.id,
          'Тон',
          []
        );
        for (const key of ['Am', 'F#', 'G#m', 'Bbm', '']) {
          expect((await songs.update(song.id, { key })).key).toBe(key);
        }
        for (const key of ['ля минор', 'H', 'Abm', 'Am7', 'что угодно']) {
          await expect(songs.update(song.id, { key })).rejects.toThrow();
        }
        for (const bpm of [10, 401, 120.5]) {
          await expect(songs.update(song.id, { bpm })).rejects.toThrow();
        }
        expect((await songs.update(song.id, { bpm: 128 })).bpm).toBe(128);
      });

      it('новая песня не начата; первый начатый этап - в работе', async () => {
        const bob = getUser('bob');
        const song = await createSong(
          bob.client,
          project.id,
          'Свежая',
          templates.slice(0, 1)
        );
        expect(song.status).toBe(SongStatus.not_started);
        const stage = await getCollection(
          bob.client,
          Collections.SongStages
        ).getFirstListItem(getSongFilter(bob.client, song.id));
        await getCollection(bob.client, Collections.SongStages).update(
          stage.id,
          {
            status: StageStatus.in_progress,
          }
        );
        expect(
          (await getCollection(bob.client, Collections.Songs).getOne(song.id))
            .status
        ).toBe(SongStatus.active);
        // вручную можно вернуть "не начата"
        expect(
          (
            await getCollection(bob.client, Collections.Songs).update(song.id, {
              status: SongStatus.not_started,
            })
          ).status
        ).toBe(SongStatus.not_started);
      });

      it('ссылки проекта правит владелец', async () => {
        const links = [
          { service: 'spotify', url: 'https://open.spotify.com/artist/x' },
        ];
        const updated = await getCollection(
          getUser('bob').client,
          Collections.Projects
        ).update(project.id, {
          links,
        });
        expect(updated.links).toEqual([
          expect.objectContaining({
            ...links[0],
            name: 'Spotify',
            directions: ['music'],
            id: expect.any(String),
          }),
        ]);
        await expect(
          getCollection(getUser('konan').client, Collections.Projects).update(
            project.id,
            {
              links: [],
            }
          )
        ).rejects.toThrow();
      });

      it('аккаунты одной площадки различаются названием и сохраняют id при переименовании', async () => {
        const projects = getCollection(
          getUser('bob').client,
          Collections.Projects
        );
        const links = [
          {
            id: 'account00000001',
            service: 'youtube',
            name: 'Группа',
            url: 'https://youtube.com/@band',
            directions: ['music'],
          },
          {
            id: 'account00000002',
            service: 'youtube',
            name: 'Личный',
            url: 'https://youtube.com/@me',
            directions: ['music'],
          },
        ];
        const saved = await projects.update(project.id, { links });
        expect(saved.links).toEqual(links);
        const renamed = await projects.update(project.id, {
          links: [{ ...links[0], name: 'Канал группы' }, links[1]],
        });
        expect(renamed.links).toEqual([
          { ...links[0], name: 'Канал группы' },
          links[1],
        ]);
        for (const patch of [
          { name: ' группа ' },
          { name: '' },
          { name: 'x'.repeat(41) },
          { id: links[0]?.id },
          { directions: [] },
          { directions: ['video'] },
          { url: 'javascript:alert(1)' },
          { service: 'unknown' },
        ]) {
          await expect(
            projects.update(project.id, {
              links: [links[0], { ...links[1], ...patch }],
            })
          ).rejects.toThrow();
        }
        expect((await projects.getOne(project.id)).links).toEqual(
          renamed.links
        );
      });

      it('одинаковые названия ссылок разрешены между направлениями, но не внутри одного', async () => {
        const bob = getUser('bob');
        const projects = getCollection(bob.client, Collections.Projects);
        const own = await projects.create({
          name: 'Раздельные ссылки',
          owner: bob.id,
          directions: ['music', 'video'],
        });
        const links = [
          {
            id: 'musicaccount001',
            service: 'youtube',
            name: 'Канал',
            url: 'https://youtube.com/@music',
            directions: ['music'],
          },
          {
            id: 'videoaccount001',
            service: 'youtube',
            name: 'Канал',
            url: 'https://youtube.com/@video',
            directions: ['video'],
          },
        ];
        expect((await projects.update(own.id, { links })).links).toEqual(links);
        await expect(
          projects.update(own.id, {
            links: [links[0], { ...links[1], directions: ['music', 'video'] }],
          })
        ).rejects.toThrow();
        expect((await projects.getOne(own.id)).links).toEqual(links);
      });

      it('шаблоны прежнего клиента принадлежат музыке, выключенное видео недоступно', async () => {
        for (const collection of [
          Collections.StageTemplates,
          Collections.PromoTemplates,
        ]) {
          const records = getCollection(getUser('bob').client, collection);
          const created = await records.create({
            project: project.id,
            title: 'Шаблон',
          });
          expect(created.direction).toBe('music');
          await expect(
            records.update(created.id, { direction: 'video' })
          ).rejects.toThrow();
          await records.delete(created.id);
        }
      });

      it('смена направления шаблона не обходит выключенный выпуск', async () => {
        const bob = getUser('bob');
        const projects = getCollection(bob.client, Collections.Projects);
        const own = await projects.create({
          name: 'Шаблоны и выпуск',
          owner: bob.id,
          directions: ['music', 'video'],
          links: [
            {
              service: 'vk',
              name: 'Группа',
              url: 'https://vk.com/group',
              directions: ['video'],
            },
          ],
        });
        const account = (own.links as { id: string }[])[0]?.id ?? '';
        const promos = getCollection(bob.client, Collections.PromoTemplates);
        const stages = getCollection(bob.client, Collections.StageTemplates);
        const promo = await promos.create({
          project: own.id,
          title: 'Тизер',
          anchor: 'main',
          offset: -2,
          time: '18:00',
          comment: 'Текст',
        });
        const stage = await stages.create({ project: own.id, title: 'Этап' });
        await projects.update(own.id, { music_release_enabled: false });
        await expect(
          promos.update(promo.id, {
            direction: 'video',
            account,
            timezone: 'Europe/Moscow',
          })
        ).rejects.toThrow();
        expect((await promos.getOne(promo.id)).direction).toBe('music');
        await expect(
          stages.update(stage.id, { direction: 'video' })
        ).rejects.toThrow();
        expect((await stages.getOne(stage.id)).direction).toBe('music');
      });

      it('публикации: от релиза своей песни, ведут участники проекта', async () => {
        const bob = getUser('bob');
        const song = await createSong(bob.client, project.id, 'Промо', []);
        const post = await createPost(bob.client, {
          project: project.id,
          title: 'Тизер',
          author: bob.id,
          song: song.id,
          anchor: PostAnchor.release,
          offset: -7,
          platforms: ['instagram', 'tiktok'],
        });
        expect(post.offset).toBe(-7);
        expect(post.platforms).toEqual(['instagram', 'tiktok']);
        const published = await getCollection(
          getUser('konan').client,
          Collections.Posts
        ).update(post.id, {
          status: PostStatus.published,
        });
        expect(published.status).toBe(PostStatus.published);
        await expect(
          getCollection(getUser('carol').client, Collections.Posts).getOne(
            post.id
          )
        ).rejects.toThrow();
        const other = await createProject(bob.client, {
          isReleaseEnabled: true,
          name: 'Другой',
          owner: bob.id,
        });
        const foreign = await createSong(bob.client, other.id, 'Чужая', []);
        await expect(
          getCollection(bob.client, Collections.Posts).update(post.id, {
            song: foreign.id,
          })
        ).rejects.toThrow();
      });
    });

    describe('заметки', () => {
      it('заметка у проекта, песни и этапа; раздел "Все заметки" находит все три', async () => {
        const bob = getUser('bob');
        const song = await createSong(
          bob.client,
          project.id,
          'Линии страсти',
          templates
        );
        const stage = await getCollection(
          bob.client,
          Collections.SongStages
        ).getFirstListItem(
          bob.client.filter('song = {:songId} && position = 1', {
            songId: song.id,
          })
        );
        const projectNote = await createNote(
          bob.client,
          { project: project.id },
          bob.id,
          {
            text: 'Кавер в 6/8',
          }
        );
        const songNote = await createNote(
          bob.client,
          { project: project.id, song: song.id },
          bob.id,
          {
            text: 'Припев длинноват',
          }
        );
        const stageNote = await createNote(
          bob.client,
          { project: project.id, song: song.id, stage: stage.id },
          bob.id,
          {
            text: 'Бас через Ampeg #тёплый',
            images: [createPngFile('amp.png')],
          }
        );
        expect([projectNote.song, songNote.song, stageNote.stage]).toEqual([
          '',
          song.id,
          stage.id,
        ]);
        expect(stageNote.expand?.stage?.title).toBe('Запись');

        const findNoteIds = async (
          patch: Partial<NotesFilter>
        ): Promise<string[]> => {
          const filter = getNotesFilter(bob.client, project.id, {
            ...EMPTY_NOTES_FILTER,
            ...patch,
          });
          const found = await getCollection(
            bob.client,
            Collections.Notes
          ).getFullList({ filter });

          return found.map((note) => note.id);
        };
        expect(await findNoteIds({ song: song.id })).toEqual(
          expect.arrayContaining([songNote.id, stageNote.id])
        );
        expect(await findNoteIds({ level: NoteLevel.Project })).toContain(
          projectNote.id
        );
        expect(await findNoteIds({ level: NoteLevel.Project })).not.toContain(
          songNote.id
        );
        expect(
          await findNoteIds({ level: NoteLevel.Stage, text: 'ampeg' })
        ).toEqual([stageNote.id]);
        expect(await findNoteIds({ hasImages: true, song: song.id })).toEqual([
          stageNote.id,
        ]);
        expect(await findNoteIds({ text: 'тёплый' })).toEqual([stageNote.id]);
      });

      it('автор - только сам пишущий; песня - из того же проекта', async () => {
        const bob = getUser('bob');
        await expect(
          createNote(bob.client, { project: project.id }, getUser('konan').id, {
            text: 'x',
          })
        ).rejects.toThrow();
        const other = await createProject(bob.client, {
          isReleaseEnabled: true,
          name: 'Другой',
          owner: bob.id,
        });
        const foreign = await createSong(bob.client, other.id, 'Не отсюда', []);
        await expect(
          createNote(
            bob.client,
            { project: project.id, song: foreign.id },
            bob.id,
            { text: 'x' }
          )
        ).rejects.toThrow();
      });

      it('чужую заметку не переписать (удалить может редактор - см. роли)', async () => {
        const bob = getUser('bob');
        const note = await createNote(
          bob.client,
          { project: project.id },
          bob.id,
          {
            text: 'Оригинал',
          }
        );
        const notes = getCollection(getUser('konan').client, Collections.Notes);
        await expect(
          notes.update(note.id, { text: 'Правка' })
        ).rejects.toThrow();
        await expect(
          notes.update(note.id, { 'images+': createPngFile('x.png') })
        ).rejects.toThrow();
        expect(
          (
            await getCollection(bob.client, Collections.Notes).update(note.id, {
              text: 'Правка',
            })
          ).text
        ).toBe('Правка');
      });

      it('"стала песней" - только песня того же проекта', async () => {
        const bob = getUser('bob');
        const other = await createProject(bob.client, {
          isReleaseEnabled: true,
          name: 'Соседний',
          owner: bob.id,
        });
        const foreign = await createSong(
          bob.client,
          other.id,
          'Из соседнего',
          []
        );
        const ownSong = await createSong(
          bob.client,
          project.id,
          'Своя из заметки',
          []
        );
        const note = await createNote(
          bob.client,
          { project: project.id },
          bob.id,
          { text: 'идея' }
        );
        const expectWrongProject = async (
          request: Promise<unknown>
        ): Promise<void> => {
          expect(getErrorCode(await getRejection(request), 'became_song')).toBe(
            'wrong_project'
          );
        };
        const foreignLink = { became_song: foreign.id };
        // автор и редактор
        await expectWrongProject(
          getCollection(bob.client, Collections.Notes).update(
            note.id,
            foreignLink
          )
        );
        await expectWrongProject(
          getCollection(getUser('konan').client, Collections.Notes).update(
            note.id,
            foreignLink
          )
        );
        // и при создании
        await expectWrongProject(
          getCollection(bob.client, Collections.Notes).create({
            project: project.id,
            author: bob.id,
            text: 'x',
            became_song: foreign.id,
          })
        );
        const linked = await getCollection(
          getUser('konan').client,
          Collections.Notes
        ).update(note.id, {
          became_song: ownSong.id,
        });
        expect(linked.became_song).toBe(ownSong.id);
      });

      it('заметка проекта становится песней у редактора', async () => {
        const bob = getUser('bob');
        const note = await createNote(
          bob.client,
          { project: project.id },
          bob.id,
          {
            text: 'Баллада про поезд',
          }
        );
        const song = await createSongFromNote(
          getUser('konan').client,
          note,
          'Поезд',
          templates
        );
        const after = await getCollection(bob.client, Collections.Notes).getOne(
          note.id
        );
        expect(after.became_song).toBe(song.id);
        expect(song.project).toBe(project.id);
      });

      it('у аудио сохраняется исходное имя, даже по-русски', async () => {
        const bob = getUser('bob');
        const note = await createNote(
          bob.client,
          { project: project.id },
          bob.id,
          {
            text: '',
            audio: [createWavFile(SMALL_AUDIO_SIZE, 'Линии страсти.wav')],
          }
        );
        expect(note.audio_names).toEqual(['Линии страсти.wav']);
        expect(note.audio?.[0]).toMatch(/\.wav$/);
      });

      it('имена аудио в чужой заметке редактор не меняет', async () => {
        const bob = getUser('bob');
        const note = await createNote(
          bob.client,
          { project: project.id },
          bob.id,
          {
            text: '',
            audio: [createWavFile(SMALL_AUDIO_SIZE, 'Дубль 1.wav')],
          }
        );
        await expect(
          getCollection(getUser('konan').client, Collections.Notes).update(
            note.id,
            {
              audio_names: ['Чужое.wav'],
            }
          )
        ).rejects.toThrow();
        const renamed = await getCollection(
          bob.client,
          Collections.Notes
        ).update(note.id, {
          audio_names: ['Дубль 2.wav'],
        });
        expect(renamed.audio_names).toEqual(['Дубль 2.wav']);
      });

      it('повторная отправка заметки с тем же id не создаёт вторую', async () => {
        const bob = getUser('bob');
        const noteId = getNewRecordId();
        const input = { id: noteId, text: 'из очереди' };
        await createNote(bob.client, { project: project.id }, bob.id, input);
        const again = await getRejection(
          createNote(bob.client, { project: project.id }, bob.id, input)
        );
        expect(getSendVerdict(again)).toBe(SendVerdict.Sent);
        const found = await getCollection(
          bob.client,
          Collections.Notes
        ).getFullList({
          filter: bob.client.filter('text = {:text}', { text: 'из очереди' }),
        });
        expect(found.map((note) => note.id)).toEqual([noteId]);
      });

      it('аудио 40 МБ загружается; файл открывается только участникам проекта', async () => {
        const bob = getUser('bob');
        const note = await createNote(
          bob.client,
          { project: project.id },
          bob.id,
          {
            text: 'Черновой микс',
            audio: [createWavFile(40 * BYTES_PER_MB, 'mix.wav')],
          }
        );
        const file = note.audio?.[0] ?? '';
        expect(file).toMatch(/\.wav$/);
        expect((await fetch(bob.client.files.getURL(note, file))).ok).toBe(
          false
        );
        const withToken = bob.client.files.getURL(note, file, {
          token: await bob.client.files.getToken(),
        });
        expect(
          (await fetch(withToken, { headers: { Range: 'bytes=0-15' } })).status
        ).toBe(206);
        const carol = getUser('carol').client;
        const carolUrl = carol.files.getURL(note, file, {
          token: await carol.files.getToken(),
        });
        expect((await fetch(carolUrl)).ok).toBe(false);
      });

      it('не аудио в поле аудио не принимается', async () => {
        const bob = getUser('bob');
        await expect(
          createNote(bob.client, { project: project.id }, bob.id, {
            text: 'x',
            audio: [
              new File(['not audio at all'], 'a.wav', { type: WAV_TYPE }),
            ],
          })
        ).rejects.toThrow();
      });

      it('удаление проекта удаляет песни, этапы и заметки', async () => {
        const bob = getUser('bob');
        const tempProject = await createProject(bob.client, {
          isReleaseEnabled: true,
          name: 'Временный',
          owner: bob.id,
        });
        const song = await createSong(bob.client, tempProject.id, 'x', []);
        await getCollection(bob.client, Collections.SongStages).create({
          song: song.id,
          title: 'Э',
          position: 0,
          status: StageStatus.not_started,
        });
        await createNote(
          bob.client,
          { project: tempProject.id, song: song.id },
          bob.id,
          {
            text: 'x',
          }
        );
        await getCollection(bob.client, Collections.Projects).delete(
          tempProject.id
        );
        const songFilter = getSongFilter(bob.client, song.id);
        expect(
          await getCollection(bob.client, Collections.SongStages).getFullList({
            filter: songFilter,
          })
        ).toHaveLength(0);
        expect(
          await getCollection(bob.client, Collections.Notes).getFullList({
            filter: songFilter,
          })
        ).toHaveLength(0);
      });
    });

    describe('песни и этапы', () => {
      it('песню и этап не перенести в другой проект или песню', async () => {
        const bob = getUser('bob');
        const other = await createProject(bob.client, {
          isReleaseEnabled: true,
          name: 'Чужой',
          owner: bob.id,
        });
        const song = await createSong(
          bob.client,
          project.id,
          'Своя',
          templates
        );
        await expect(
          getCollection(bob.client, Collections.Songs).update(song.id, {
            project: other.id,
          })
        ).rejects.toThrow();
        const second = await createSong(
          bob.client,
          project.id,
          'Вторая',
          templates
        );
        const stage = await getCollection(
          bob.client,
          Collections.SongStages
        ).getFirstListItem(getSongFilter(bob.client, song.id));
        await expect(
          getCollection(bob.client, Collections.SongStages).update(stage.id, {
            song: second.id,
          })
        ).rejects.toThrow();
      });

      it('этап песни с чужой личной заметкой не удалить, пока автор не вынес её из этапа', async () => {
        const bob = getUser('bob');
        const carol = getUser('carol');
        const own = await createProject(bob.client, {
          name: 'Этап с личной заметкой',
          owner: bob.id,
          roles: { [ProjectRole.Contributor]: [carol.id] },
        });
        const song = await createSong(
          bob.client,
          own.id,
          'Песня',
          templates.slice(0, 1)
        );
        const stages = getCollection(bob.client, Collections.SongStages);
        const stage = await stages.getFirstListItem(
          getSongFilter(bob.client, song.id)
        );
        const note = await createNote(
          carol.client,
          { project: own.id, song: song.id, stage: stage.id },
          carol.id,
          { text: 'Личное', visibility: 'private' }
        );
        await expect(stages.delete(stage.id)).rejects.toThrow();
        const notes = carol.client.collection(Collections.Notes);
        await notes.update(note.id, { song: '', stage: '' });
        await stages.delete(stage.id);
        expect((await notes.getOne(note.id)).text).toBe('Личное');
      });

      it('подэтапы этапа песни проверяются при создании и правке', async () => {
        const bob = getUser('bob');
        const song = await createSong(bob.client, project.id, 'Подэтапы', []);
        const stages = getCollection(bob.client, Collections.SongStages);
        const stage = await stages.create({
          song: song.id,
          title: 'Запись',
          status: StageStatus.not_started,
        });
        await expect(
          stages.update(stage.id, { substeps: [{ foo: 1 }] })
        ).rejects.toThrow();
        await expect(
          stages.create({
            song: song.id,
            title: 'Кривой',
            substeps: [{ id: 'a1', title: '', done: false }],
          })
        ).rejects.toThrow();
        const substeps = [{ id: 'a1', title: 'Шаг', done: false }];
        expect((await stages.update(stage.id, { substeps })).substeps).toEqual(
          substeps
        );
        const moved = await stages.update(stage.id, {
          status: StageStatus.in_progress,
        });
        expect(moved.status).toBe(StageStatus.in_progress);
      });

      it('порядок этапов после перетаскивания сохраняется одной транзакцией', async () => {
        const bob = getUser('bob');
        const song = await createSong(
          bob.client,
          project.id,
          'Порядок',
          templates
        );
        const stages = getCollection(bob.client, Collections.SongStages);
        await stages.create({
          song: song.id,
          title: 'Сведение',
          position: 2,
          status: StageStatus.not_started,
        });
        const filter = getSongFilter(bob.client, song.id);
        const before = await stages.getFullList({ filter, sort: 'position' });
        const [first, , third] = before;
        const areStagesMissing = !first || !third;

        if (areStagesMissing) {
          throw new Error('нет этапов');
        }

        const reordered = moveItemById(before, third.id, first.id);
        await savePositions(bob.client, Collections.SongStages, reordered);
        const after = await stages.getFullList({ filter, sort: 'position' });
        expect(after.map((stage) => stage.title)).toEqual([
          'Сведение',
          'Демо',
          'Запись',
        ]);
      });

      it('текст песни - одно поле песни', async () => {
        const bob = getUser('bob');
        const song = await createSong(bob.client, project.id, 'Слова', []);
        await getCollection(bob.client, Collections.Songs).update(song.id, {
          lyrics: '[Куплет]\nраз',
        });
        const updated = await getCollection(
          getUser('konan').client,
          Collections.Songs
        ).update(song.id, { lyrics: '[Куплет]\nдва' });
        expect(updated.lyrics).toBe('[Куплет]\nдва');
      });

      it('обложек несколько, основная - по имени файла', async () => {
        const bob = getUser('bob');
        const song = await createSong(bob.client, project.id, 'Обложки', []);
        const songs = getCollection(bob.client, Collections.Songs);
        const form = new FormData();
        form.append('covers', createPngFile('a.png'));
        form.append('covers', createPngFile('b.png'));
        const withCovers = await songs.update(song.id, form);
        expect(withCovers.covers).toHaveLength(2);
        const second = withCovers.covers?.[1] ?? '';
        const main = await songs.update(song.id, { main_cover: second });
        expect(main.main_cover).toBe(second);
        const fewer = await songs.update(song.id, { 'covers-': second });
        expect(fewer.covers).toHaveLength(1);
      });
    });

    describe('релиз', () => {
      it('на лейбл - только с датой релиза, текстом и обложкой для релиза', async () => {
        const bob = getUser('bob');
        const songs = getCollection(bob.client, Collections.Songs);
        const song = await createSong(bob.client, project.id, 'На лейбл', []);
        const sentEarly = await getRejection(
          songs.update(song.id, { status: SongStatus.sent })
        );
        expect(getResponseStatus(sentEarly)).toBe(400);
        await songs.update(song.id, { lyrics: '[Куплет]\nраз' });
        await expect(
          songs.update(song.id, { status: SongStatus.sent })
        ).rejects.toThrow();
        const form = new FormData();
        form.set('release_cover', createCoverFile());
        await songs.update(song.id, form);
        await expect(
          songs.update(song.id, { status: SongStatus.sent })
        ).rejects.toThrow();
        await songs.update(song.id, { target_release: getDayFromNow(30) });
        const sent = await songs.update(song.id, { status: SongStatus.sent });
        expect(sent.status).toBe(SongStatus.sent);
        // у отправленной песни дату, текст и обложку не убрать, а заменить обложку можно
        await expect(
          songs.update(song.id, { target_release: '' })
        ).rejects.toThrow();
        await expect(songs.update(song.id, { lyrics: '' })).rejects.toThrow();
        await expect(
          songs.update(song.id, { release_cover: '' })
        ).rejects.toThrow();
        const again = new FormData();
        again.set('release_cover', createCoverFile());
        expect((await songs.update(song.id, again)).release_cover).toBeTruthy();
        // финальную версию трека добавляют и заменяют и после отправки, но не убирают
        const master = new FormData();
        master.set(
          'release_audio',
          new File([createWav(SMALL_AUDIO_SIZE)], 'master.wav')
        );
        expect((await songs.update(song.id, master)).release_audio).toMatch(
          /\.wav$/
        );
        const remaster = new FormData();
        remaster.set(
          'release_audio',
          new File([createWav(2048)], 'remaster.wav')
        );
        expect((await songs.update(song.id, remaster)).release_audio).toMatch(
          /^remaster.*\.wav$/
        );
        await expect(
          songs.update(song.id, { release_audio: null, release_audio_name: '' })
        ).rejects.toThrow();
        // отправку отменили - убрать можно
        await songs.update(song.id, { status: SongStatus.done });
        const cleared = await songs.update(song.id, {
          release_audio: null,
          release_audio_name: '',
        });
        expect(cleared.release_audio).toBeFalsy();
      });

      it('текст, обложка и отправка - одним запросом', async () => {
        const bob = getUser('bob');
        const song = await createSong(bob.client, project.id, 'Сразу', []);
        const form = new FormData();
        form.set('lyrics', 'текст');
        form.set('release_cover', createCoverFile());
        form.set('target_release', getDayFromNow(30));
        form.set('status', SongStatus.sent);
        const sent = await getCollection(bob.client, Collections.Songs).update(
          song.id,
          form
        );
        expect(sent.status).toBe(SongStatus.sent);
      });

      it('обложка для релиза - ровно 3000x3000: размер сервер читает из файла', async () => {
        const bob = getUser('bob');
        const songs = getCollection(bob.client, Collections.Songs);
        const song = await createSong(
          bob.client,
          project.id,
          'Размер обложки',
          []
        );
        for (const [width, height] of [
          [1, 1],
          [2999, 3000],
          [3000, 2999],
          [3001, 3001],
        ]) {
          const form = new FormData();
          form.set('release_cover', createCoverFile(width, height));
          const error = await getRejection(songs.update(song.id, form));
          expect(getResponseStatus(error)).toBe(400);
          expect(getErrorCode(error, 'release_cover')).toBe('cover_size');
          expect(getResponseMessage(error)).toBe(
            `Обложка для релиза - JPEG ровно 3000x3000, у этого файла ${width}x${height}.`
          );
        }
        // и при создании песни
        const createForm = new FormData();
        createForm.set('project', project.id);
        createForm.set('title', 'Сразу с обложкой');
        createForm.set('status', SongStatus.not_started);
        createForm.set('release_cover', createCoverFile(1500, 1500));
        const createError = await getRejection(songs.create(createForm));
        expect(getErrorCode(createError, 'release_cover')).toBe('cover_size');

        const validForm = new FormData();
        validForm.set('release_cover', createCoverFile());
        const saved = await songs.update(song.id, validForm);
        expect(saved.release_cover).toMatch(/\.jpg$/);
        // файл - настоящая картинка: PocketBase (Go image/jpeg) уменьшает её для превью
        const token = await bob.client.files.getToken();
        const coverName = saved.release_cover ?? '';
        const thumbUrl = bob.client.files.getURL(saved, coverName, {
          token,
          thumb: THUMB_SIZE,
        });
        const thumb = await fetch(thumbUrl);
        expect(thumb.status).toBe(200);
        expect((await thumb.arrayBuffer()).byteLength).toBeLessThan(5000);
        // прежняя обложка не перечитывается при других правках
        expect(
          (await songs.update(song.id, { lyrics: 'текст' })).release_cover
        ).toBe(saved.release_cover);
      });

      it('обложка для релиза - только JPEG', async () => {
        const bob = getUser('bob');
        const song = await createSong(bob.client, project.id, 'PNG', []);
        const form = new FormData();
        form.set('release_cover', createPngFile('cover.png'));
        await expect(
          getCollection(bob.client, Collections.Songs).update(song.id, form)
        ).rejects.toThrow();
      });

      it('финальная версия: WAV или MP3 с исходным именем, другое не принимается, чужим не открывается', async () => {
        const bob = getUser('bob');
        const songs = getCollection(bob.client, Collections.Songs);
        const song = await createSong(bob.client, project.id, 'Мастер', []);
        const form = new FormData();
        const masterName = 'Линии страсти (master).wav';
        form.set(
          'release_audio',
          new File([createWav(50 * BYTES_PER_MB)], masterName)
        );
        form.set('release_audio_name', masterName);
        const next = await songs.update(song.id, form);
        expect(next.release_audio).toMatch(/\.wav$/);
        expect(next.release_audio_name).toBe('Линии страсти (master).wav');
        const carol = getUser('carol').client;
        const carolUrl = carol.files.getURL(next, next.release_audio ?? '', {
          token: await carol.files.getToken(),
        });
        expect((await fetch(carolUrl)).ok).toBe(false);
        const badForm = new FormData();
        badForm.set(
          'release_audio',
          new File(['not audio at all'], 'fake.wav', { type: WAV_TYPE })
        );
        await expect(songs.update(song.id, badForm)).rejects.toThrow();
        // MP3 тоже подходит: 0,1 с тишины (ffmpeg, libmp3lame 32 кбит/с)
        const mp3 = Uint8Array.from(atob(MP3_SILENCE), (char) =>
          char.charCodeAt(0)
        );
        const mp3Form = new FormData();
        mp3Form.set(
          'release_audio',
          new File([mp3], 'master.mp3', { type: 'audio/mpeg' })
        );
        expect((await songs.update(song.id, mp3Form)).release_audio).toMatch(
          /\.mp3$/
        );
        // а FLAC - нет
        const flacForm = new FormData();
        flacForm.set(
          'release_audio',
          new File([`fLaC${'\0'.repeat(64)}`], 'master.flac')
        );
        await expect(songs.update(song.id, flacForm)).rejects.toThrow();
        const cleared = await songs.update(song.id, {
          release_audio: null,
          release_audio_name: '',
        });
        expect(cleared.release_audio).toBeFalsy();
      });

      it('отправленная песня в день релиза становится выпущенной, перенос даты вперёд - обратно', async () => {
        const bob = getUser('bob');
        const songs = getCollection(bob.client, Collections.Songs);
        const song = await createSong(bob.client, project.id, 'Выпуск', []);
        const form = new FormData();
        form.set('release_cover', createCoverFile());
        form.set('lyrics', 'текст');
        form.set('target_release', getDayFromNow(7));
        await songs.update(song.id, form);
        const sent = await songs.update(song.id, { status: SongStatus.sent });
        expect(sent.status).toBe(SongStatus.sent);
        const releasedToday = await songs.update(song.id, {
          target_release: getDayFromNow(0),
        });
        expect(releasedToday.status).toBe(SongStatus.released);
        const postponed = await songs.update(song.id, {
          target_release: getDayFromNow(3),
        });
        expect(postponed.status).toBe(SongStatus.sent);
        const withLink = await songs.update(song.id, {
          bandlink: 'https://band.link/withme',
        });
        expect(withLink.bandlink).toBe('https://band.link/withme');
      });

      it('выключенный выпуск сохраняет отправленный статус даже после наступления даты', async () => {
        const bob = getUser('bob');
        const projects = getCollection(bob.client, Collections.Projects);
        const fresh = await projects.create({
          name: 'Пауза выпуска',
          owner: bob.id,
        });
        const songs = getCollection(bob.client, Collections.Songs);
        const song = await createSong(
          bob.client,
          fresh.id,
          'Сохранить релиз',
          []
        );
        const form = new FormData();
        form.set('release_cover', createCoverFile());
        form.set('lyrics', 'Текст');
        form.set('target_release', getDayFromNow(7));
        await songs.update(song.id, form);
        await songs.update(song.id, { status: SongStatus.sent });
        await projects.update(fresh.id, { music_release_enabled: false });
        // Административная запись даты имитирует наступление дня релиза без запроса пользователя.
        // Импорт через пакетный API также проходит хуки, поэтому дату меняем временной командой.
        const hooksDir = join(dataDir, 'release-test-hooks');
        mkdirSync(hooksDir);
        writeFileSync(
          join(hooksDir, 'due.pb.js'),
          `$app.rootCmd.addCommand(new Command({ use: 'test-due', run: () => { const song = $app.findRecordById('songs', '${song.id}'); song.set('target_release', '2020-01-01 12:00:00.000Z'); $app.save(song); } }));`
        );
        execFileSync(PB_BINARY, ['test-due', ...getDirArgs(dataDir, hooksDir)]);
        writeFileSync(
          join(hooksDir, 'cron.pb.js'),
          `$app.rootCmd.addCommand(new Command({ use: 'test-release', run: () => { require('${HOOKS_DIR}/lib/release.js').releaseDueSongs($app); } }));`
        );
        execFileSync(PB_BINARY, [
          'test-release',
          ...getDirArgs(dataDir, hooksDir),
        ]);
        const kept = await songs.update(song.id, { bpm: 130 });
        expect(kept.status).toBe(SongStatus.sent);
        const replace = new FormData();
        replace.set('release_cover', createCoverFile());
        await expect(songs.update(song.id, replace)).rejects.toThrow();
        await projects.update(fresh.id, { music_release_enabled: true });
        execFileSync(PB_BINARY, [
          'test-release',
          ...getDirArgs(dataDir, hooksDir),
        ]);
        const resumed = await songs.getOne(song.id);
        expect(resumed.status).toBe(SongStatus.released);
      });

      it('удаление этапа удаляет его заметки', async () => {
        const bob = getUser('bob');
        const song = await createSong(
          bob.client,
          project.id,
          'Этап с заметкой',
          templates
        );
        const stage = await getCollection(
          bob.client,
          Collections.SongStages
        ).getFirstListItem(getSongFilter(bob.client, song.id));
        const note = await createNote(
          bob.client,
          { project: project.id, song: song.id, stage: stage.id },
          bob.id,
          {
            text: 'x',
            images: [createPngFile('a.png')],
          }
        );
        await getCollection(
          getUser('konan').client,
          Collections.SongStages
        ).delete(stage.id);
        await expect(
          getCollection(bob.client, Collections.Notes).getOne(note.id)
        ).rejects.toThrow();
      });
    });

    describe('ограничения запросов', () => {
      it('загрузку до приёма файла разрешают только тем, кому можно файлы', async () => {
        const konan = getUser('konan');
        const guest = await getCollection(
          konan.client,
          Collections.Users
        ).create({
          username: 'upload-guest',
          name: 'Гость',
          password: PASSWORD,
          passwordConfirm: PASSWORD,
        });
        const guestClient = createClient();
        await guestClient
          .collection(Collections.Users)
          .authWithPassword('upload-guest', PASSWORD);
        const check = (client: PocketBase, target: string): Promise<unknown> =>
          client.send('/api/bounce/upload-check', {
            headers: { 'X-Forwarded-Uri': target },
          });
        const notesPath = '/api/collections/notes/records';
        const projects = getCollection(konan.client, Collections.Projects);
        const shared = await projects.create({
          name: 'Без файлов',
          owner: konan.id,
          viewers: [guest.id],
        });
        await expect(check(createClient(), notesPath)).rejects.toMatchObject({
          status: 401,
        });
        await expect(check(konan.client, notesPath)).resolves.toBeDefined();
        await expect(check(guestClient, notesPath)).rejects.toMatchObject({
          status: 400,
        });
        await expect(
          check(guestClient, `/api/collections/users/records/${guest.id}`)
        ).resolves.toBeDefined();

        await projects.update(shared.id, { viewers: [], editors: [guest.id] });
        await expect(check(guestClient, notesPath)).resolves.toBeDefined();
        await projects.delete(shared.id);
        await getCollection(konan.client, Collections.Users).delete(guest.id);
      });

      it('большой текст принимается только от вошедших', async () => {
        const path = '/api/bounce/text-check';
        await expect(createClient().send(path, {})).rejects.toMatchObject({
          status: 401,
        });
        await expect(
          getUser('erin').client.send(path, {})
        ).resolves.toBeDefined();
      });

      it('загрузку копии администратором проверка места и проектов не останавливает', async () => {
        const check = (
          client: PocketBase,
          size = 3 * GIGABYTE
        ): Promise<unknown> =>
          client.send('/api/bounce/upload-check', {
            headers: {
              'X-Forwarded-Uri': '/api/bounce/backup/upload',
              'X-Upload-Length': String(size),
            },
          });
        await expect(check(getUser('konan').client)).resolves.toBeDefined();
        await expect(check(getUser('bob').client)).rejects.toMatchObject({
          status: FORBIDDEN_STATUS,
        });
        // такая копия не поместится ни на какой диск
        await expect(
          check(getUser('konan').client, GIGABYTE * GIGABYTE)
        ).rejects.toMatchObject({
          status: 400,
          message: expect.stringContaining('не хватает места'),
        });
      });

      it('пакетный запрос с параметрами в адресе отклоняется', async () => {
        const bob = getUser('bob');
        await expect(
          bob.client.send('/api/batch', {
            method: POST_METHOD,
            body: {
              requests: [
                {
                  method: 'PATCH',
                  url: `/api/collections/users/records/${bob.id}?expand=notes_via_author`,
                  body: { name: 'BOB' },
                },
              ],
            },
          })
        ).rejects.toMatchObject({ status: 400 });
      });
    });

    describe('устройства для уведомлений', () => {
      it('у человека не больше 10; выпадает то, где приложение не открывали дольше всех', async () => {
        const bob = getUser('bob');
        const connect = (name: string): Promise<unknown> =>
          bob.client.send('/api/bounce/push/device', {
            method: POST_METHOD,
            body: {
              endpoint: `https://fcm.googleapis.com/${name}`,
              keys: { p256dh: 'A'.repeat(87), auth: 'A'.repeat(22) },
            },
          });
        const superuserClient = createClient();
        await superuserClient
          .collection(Collections.Superusers)
          .authWithPassword(SUPERUSER.email, SUPERUSER.password);
        const devices = superuserClient.collection(Collections.PushDevices);
        const names = Array.from({ length: 10 }, (_, index) => `d${index}`);
        for (const name of names) {
          await connect(name);
        }

        // первое устройство открыли снова: теперь дольше всех не открывали d1
        await connect('d0');
        await connect('new');
        const saved = await devices.getFullList({
          filter: `user = "${bob.id}"`,
        });
        expect(
          saved.map((device) => device.endpoint.split('/').pop()).sort()
        ).toEqual([...names.filter((name) => name !== 'd1'), 'new'].sort());
        for (const device of saved) {
          await devices.delete(device.id);
        }
      });
    });

    describe('место для файлов', () => {
      /** Место человека глазами администратора */
      async function getUsage(
        userId: string
      ): Promise<{ used: number; limit: number }> {
        const storage = await getUser('konan').client.send(
          '/api/bounce/storage',
          {}
        );

        return storage.users[userId];
      }

      /** Записать на человека уже занятое место */
      async function occupy(
        userId: string,
        size: number
      ): Promise<() => Promise<unknown>> {
        const superuserClient = createClient();
        await superuserClient
          .collection(Collections.Superusers)
          .authWithPassword(SUPERUSER.email, SUPERUSER.password);
        const rows = superuserClient.collection('stored_files');
        const row = await rows.create({
          user: userId,
          collection: 'notes',
          record: 'none',
          file: 'big.wav',
          size,
        });

        return () => rows.delete(row.id);
      }

      it('место считается за тем, кто загрузил, и возвращается с удалением файла', async () => {
        const bob = getUser('bob');
        const before = await getUsage(bob.id);
        const notes = getCollection(bob.client, Collections.Notes);
        const note = await createNote(
          bob.client,
          { project: project.id },
          bob.id,
          {
            text: 'два файла',
            audio: [
              createWavFile(SMALL_AUDIO_SIZE, '1.wav'),
              createWavFile(SMALL_AUDIO_SIZE, '2.wav'),
            ],
          }
        );
        const full = await getUsage(bob.id);
        const size = (full.used - before.used) / 2;
        expect(size).toBeGreaterThanOrEqual(SMALL_AUDIO_SIZE);

        await notes.update(note.id, { 'audio-': note.audio[0] });
        expect((await getUsage(bob.id)).used).toBe(before.used + size);
        await notes.delete(note.id);
        expect(await getUsage(bob.id)).toEqual(before);
      });

      it('непринятый файл места не занимает, причина отказа прежняя', async () => {
        const bob = getUser('bob');
        const before = await getUsage(bob.id);
        const form = new FormData();
        form.set('project', project.id);
        form.set('author', bob.id);
        form.set('audio', new File(['это не аудио'], 'a.wav'));
        await expect(
          getCollection(bob.client, Collections.Notes).create(form)
        ).rejects.toMatchObject({
          status: 400,
          response: { data: { audio: { code: expect.any(String) } } },
        });
        expect(await getUsage(bob.id)).toEqual(before);
      });

      it('место кончилось: файлы не принимаются, текст сохраняется', async () => {
        const bob = getUser('bob');
        const { limit, used } = await getUsage(bob.id);
        const free = await occupy(bob.id, limit - used);
        const scope = { project: project.id };
        await expect(
          createNote(bob.client, scope, bob.id, {
            text: 'с файлом',
            audio: [createWavFile(SMALL_AUDIO_SIZE, '1.wav')],
          })
        ).rejects.toMatchObject({
          status: 400,
          message: expect.stringContaining('не хватает места'),
        });
        await expect(
          bob.client.send('/api/bounce/upload-check', {
            headers: {
              'X-Forwarded-Uri': '/api/collections/notes/records',
              'X-Upload-Length': '1000',
            },
          })
        ).rejects.toMatchObject({ status: 400 });
        const note = await createNote(bob.client, scope, bob.id, {
          text: 'только текст',
        });
        expect(note.text).toBe('только текст');
        await free();
        await getCollection(bob.client, Collections.Notes).delete(note.id);
      });

      it('создателю проектов 2 ГБ, остальным 1 ГБ; список видит только администратор', async () => {
        const konan = getUser('konan');
        expect((await getUsage(konan.id)).limit).toBe(2 * GIGABYTE);
        const plain = await getCollection(
          konan.client,
          Collections.Users
        ).create({
          username: 'storage-plain',
          name: 'Без проектов',
          password: PASSWORD,
          passwordConfirm: PASSWORD,
        });
        expect(await getUsage(plain.id)).toEqual({ used: 0, limit: GIGABYTE });
        await getCollection(konan.client, Collections.Users).delete(plain.id);
        await expect(
          getUser('bob').client.send('/api/bounce/storage', {})
        ).rejects.toMatchObject({ status: FORBIDDEN_STATUS });
      });
    });

    describe('резервная копия', () => {
      /** Имена копий на сервере глазами суперпользователя */
      async function getServerBackupKeys(): Promise<string[]> {
        const superuserClient = createClient();
        await superuserClient
          .collection(Collections.Superusers)
          .authWithPassword(SUPERUSER.email, SUPERUSER.password);
        const backups = await superuserClient.backups.getFullList();

        return backups.map((backup) => backup.key);
      }

      it('только главный собирает, скачивает и восстанавливает копию', async () => {
        const bob = getUser('bob');
        await expect(
          bob.client.send(BACKUP_PATH, { method: POST_METHOD })
        ).rejects.toThrow();

        const konan = getUser('konan').client;
        const marker = await createNote(
          bob.client,
          { project: project.id },
          bob.id,
          {
            text: 'до копии',
          }
        );
        const first: BackupResponse = await konan.send(BACKUP_PATH, {
          method: POST_METHOD,
        });
        expect(first.name).toMatch(/^bounce-\d{8}-\d{6}-\d{3}\.zip$/);
        // вторая сборка подряд: новая копия, прежняя удалена
        const second: BackupResponse = await konan.send(BACKUP_PATH, {
          method: POST_METHOD,
        });
        expect(second.name).not.toBe(first.name);
        expect(await getServerBackupKeys()).toEqual([second.name]);

        // ссылка на скачивание - с файловым токеном главного; токен участника не подходит
        const getDownloadLink = (token: string): string =>
          `${baseUrl}${BACKUP_PATH}/${second.name}?token=${encodeURIComponent(token)}`;
        const bobLink = getDownloadLink(await bob.client.files.getToken());
        expect((await fetch(bobLink)).status).toBe(403);
        const response = await fetch(
          getDownloadLink(await konan.files.getToken())
        );
        expect(response.status).toBe(200);
        expect(response.headers.get('content-disposition')).toContain(
          second.name
        );
        const zip = new Blob([await response.arrayBuffer()], {
          type: ZIP_TYPE,
        });
        expect(zip.size).toBeGreaterThan(1000);

        await getCollection(bob.client, Collections.Notes).delete(marker.id);

        const form = new FormData();
        form.set('file', new File([zip], 'copy.zip', { type: ZIP_TYPE }));
        const uploaded: BackupResponse = await konan.send(
          `${BACKUP_PATH}/upload`,
          {
            method: POST_METHOD,
            body: form,
          }
        );
        // на сервере остаётся только загруженная копия, собранная перед ней удалена
        expect(uploaded.name).not.toBe(second.name);
        expect(await getServerBackupKeys()).toEqual([uploaded.name]);
        // восстановление перезапускает сервер: ответ может не дойти
        await konan
          .send(`${BACKUP_PATH}/restore`, {
            method: POST_METHOD,
            body: { name: uploaded.name },
          })
          .catch(() => undefined);
        await new Promise((resolve) => setTimeout(resolve, RESTART_DELAY_MS));
        await waitForHealth(baseUrl);
        const restored = await getCollection(
          bob.client,
          Collections.Notes
        ).getOne(marker.id);
        expect(restored.text).toBe('до копии');
      });
    });

    describe('сброс 2FA главным', () => {
      it('bounce-admin --reset-2fa: главный без аутентификатора входит по паролю', async () => {
        // stdin - через настоящий канал (cat |), как в docker compose exec -T: у Node это сокет, а
        // его PocketBase как /dev/stdin не откроет
        const runBounceAdmin = (extraArgs: string[], input = ''): Buffer =>
          execFileSync(
            'sh',
            [
              '-c',
              'cat | "$0" "$@"',
              PB_BINARY,
              'bounce-admin',
              'ivan',
              ...extraArgs,
              ...dirArgs,
            ],
            {
              input,
              stdio: 'pipe',
            }
          );
        // пароль - со stdin, а не аргументом
        runBounceAdmin(['--password-stdin', '--name', 'Иван'], `${PASSWORD}\n`);
        const before = createClient();
        await before
          .collection(Collections.Users)
          .authWithPassword('ivan', PASSWORD);
        expect(before.authStore.record?.is_admin).toBe(true);
        expect(before.authStore.record?.name).toBe('Иван');
        await enrollTotp(before);
        const withoutCode = await getRejection(
          createClient()
            .collection(Collections.Users)
            .authWithPassword('ivan', PASSWORD)
        );
        expect(getErrorCode(withoutCode)).toBe('totp_required');

        // сброс без пароля: пароль и имя прежние, сессии закрыты, вход без кода
        runBounceAdmin(['--reset-2fa']);
        await expect(
          before.collection(Collections.Users).authRefresh()
        ).rejects.toThrow();
        const after = createClient();
        await after
          .collection(Collections.Users)
          .authWithPassword('ivan', PASSWORD);
        expect(after.authStore.record?.totp_enabled).toBe(false);
        expect(after.authStore.record?.name).toBe('Иван');
        expect(
          (await getCollection(after, Collections.Projects).getList()).items
        ).toHaveLength(0);
        // 2FA подключается заново
        await enrollTotp(after);
        expect(after.authStore.record?.totp_enabled).toBe(true);

        // сброс вместе с новым паролем
        runBounceAdmin(
          ['--reset-2fa', '--password-stdin'],
          `${RESET_PASSWORD}\n`
        );
        await expect(
          createClient()
            .collection(Collections.Users)
            .authWithPassword('ivan', PASSWORD)
        ).rejects.toThrow();
        const third = createClient();
        await third
          .collection(Collections.Users)
          .authWithPassword('ivan', RESET_PASSWORD);
        expect(third.authStore.record?.totp_enabled).toBe(false);

        // без пароля нового главного не создать
        expect(() =>
          execFileSync(
            PB_BINARY,
            ['bounce-admin', 'nobody', '--reset-2fa', ...dirArgs],
            {
              stdio: 'pipe',
            }
          )
        ).toThrow();
      });

      it('участник не может сбросить чужую 2FA', async () => {
        await expect(
          getUser('carol').client.send(getTotpResetPath(getUser('bob').id), {
            method: POST_METHOD,
          })
        ).rejects.toThrow();
      });

      it('после сброса сессии пользователя закрыты, вход без кода, данных нет до подключения', async () => {
        const carol = getUser('carol');
        await getUser('konan').client.send(getTotpResetPath(carol.id), {
          method: POST_METHOD,
        });
        await expect(
          carol.client.collection(Collections.Users).authRefresh()
        ).rejects.toThrow();
        const carolProjects = await getCollection(
          carol.client,
          Collections.Projects
        ).getList();
        expect(carolProjects.items).toHaveLength(0);
        const fresh = createClient();
        await fresh
          .collection(Collections.Users)
          .authWithPassword('carol', PASSWORD);
        expect(fresh.authStore.record?.totp_enabled).toBe(false);
        expect(
          (await getCollection(fresh, Collections.Users).getList()).items
        ).toHaveLength(0);
      });
    });
  }
);

describe.skipIf(SHOULD_SKIP_SERVER_TESTS)(
  'PocketBase: откат миграций и ограничение частоты',
  () => {
    const tempDirs: string[] = [];
    afterAll(() => {
      for (const tempDir of tempDirs) {
        rmSync(tempDir, { recursive: true, force: true });
      }
    });
    /** Временный каталог, который удалится после тестов */
    function createTempDir(): string {
      const tempDir = mkdtempSync(join(tmpdir(), 'bounce-pb-'));
      tempDirs.push(tempDir);

      return tempDir;
    }

    it('учёт места: прежние файлы считаются за автором заметки и владельцем проекта', () => {
      const dataDir = createTempDir();
      const hooksDir = join(dataDir, 'hooks');
      mkdirSync(hooksDir);
      writeFileSync(join(hooksDir, 'seed.pb.js'), STORED_FILES_SEED);
      const runPb = (command: string[], input = ''): string =>
        execFileSync(
          PB_BINARY,
          [...command, ...getDirArgs(dataDir, hooksDir)],
          { encoding: 'utf8', input }
        );
      runPb(['migrate', 'up']);
      const rollbackCount = readdirSync(MIGRATIONS_DIR).filter(
        (file) => file.endsWith('.js') && file >= '1793707000_stored_files.js'
      ).length;
      runPb(['migrate', 'down', String(rollbackCount)], 'y\n');
      runPb(['test-files-seed']);
      runPb(['migrate', 'up']);
      const dumpPath = join(dataDir, 'dump.json');
      runPb(['test-files-dump', dumpPath]);
      expect(JSON.parse(readFileSync(dumpPath, 'utf8'))).toEqual([
        { user: 'author', collection: 'notes', size: 300 },
        { user: 'owner', collection: 'projects', size: 100 },
      ]);
    });

    it('перенос Другого в задачи сохраняет id, этапы, исполнителей и видимость заметок', () => {
      const dataDir = createTempDir();
      const hooksDir = join(dataDir, 'hooks');
      mkdirSync(hooksDir);
      writeFileSync(join(hooksDir, 'seed.pb.js'), PROJECT_TASKS_SEED);
      const runPb = (command: string[], input = ''): string =>
        execFileSync(
          PB_BINARY,
          [...command, ...getDirArgs(dataDir, hooksDir)],
          { encoding: 'utf8', input }
        );
      runPb(['migrate', 'up']);
      const rollbackCount = readdirSync(MIGRATIONS_DIR).filter(
        (file) => file.endsWith('.js') && file >= '1793602000_project_tasks.js'
      ).length;
      runPb(['migrate', 'down', String(rollbackCount)], 'y\n');
      const idsPath = join(dataDir, 'ids.json');
      const dumpPath = join(dataDir, 'dump.json');
      runPb(['test-task-seed', idsPath]);
      const ids = JSON.parse(readFileSync(idsPath, 'utf8'));
      runPb(['migrate', 'up']);
      runPb(['test-task-dump', dumpPath]);
      const dump = JSON.parse(readFileSync(dumpPath, 'utf8'));
      expect(dump.task).toMatchObject({
        project: ids.project,
        title: 'Задачи',
        status: 'active',
      });
      expect(dump.stage).toMatchObject({
        id: ids.stage,
        project: ids.project,
        project_task: dump.task.id,
        title: 'Встреча',
        status: 'in_progress',
        position: 3,
        deadline: '2026-11-15 12:00:00.000Z',
        assignees: [ids.user],
        substeps: [{ id: 'check', title: 'Согласовать', done: true }],
      });
      expect(dump.notes.map((note: { id: string }) => note.id).sort()).toEqual(
        ids.notes.sort()
      );
      for (const note of dump.notes) {
        expect(note.project_task).toBe(dump.task.id);
        expect(note.visibility).toBe(note.text);
        expect(note.other_stage).toBe(note.text === 'project' ? '' : ids.stage);
      }
      expect(() =>
        runPb(['migrate', 'down', String(rollbackCount)], 'y\n')
      ).toThrow();
    });

    it('перенос зависимых видеопубликаций сохраняет даты, часовые пояса и записи', () => {
      const dataDir = createTempDir();
      const hooksDir = join(dataDir, 'hooks');
      mkdirSync(hooksDir);
      writeFileSync(join(hooksDir, 'seed.pb.js'), SEED + VIDEO_DATES_SEED);
      const runPb = (command: string[], input = ''): string =>
        execFileSync(
          PB_BINARY,
          [...command, ...getDirArgs(dataDir, hooksDir)],
          { input, stdio: 'pipe', encoding: 'utf8' }
        );
      const dumpPath = join(dataDir, 'video-dump.json');
      runPb(['migrate', 'up']);
      const rollbackCount = readdirSync(MIGRATIONS_DIR).filter(
        (file) =>
          file.endsWith('.js') &&
          file >= '1793454000_video_publication_dates.js'
      ).length;
      runPb(['migrate', 'down', String(rollbackCount)], 'y\n');
      runPb(['test-seed', join(dataDir, 'ids.json')]);
      runPb(['test-video-seed']);
      runPb(['test-video-dump', dumpPath]);
      const before = JSON.parse(readFileSync(dumpPath, 'utf8'));
      runPb(['migrate', 'up']);
      runPb(['test-video-dump', dumpPath]);
      const after = JSON.parse(readFileSync(dumpPath, 'utf8'));
      const dates: Record<string, string> = {
        'Нью-Йорк': '2026-03-09 00:00:00.000Z',
        Токио: '2026-03-10 00:00:00.000Z',
      };
      expect(after.main).toBe('');
      expect(after.posts).toEqual(
        before.posts.map((post: { title: string }) => ({
          ...post,
          anchor: 'date',
          offset: 0,
          date: dates[post.title] ?? '',
        }))
      );
    });

    it('миграция контекста задач сохраняет существующую песню, сроки и выполнение', () => {
      const dataDir = createTempDir();
      const hooksDir = join(dataDir, 'hooks');
      mkdirSync(hooksDir);
      writeFileSync(join(hooksDir, 'seed.pb.js'), SEED);
      writeFileSync(
        join(hooksDir, 'task-media.pb.js'),
        `
        $app.rootCmd.addCommand(new Command({ use: 'test-task-media', run: (_cmd, args) => {
          const ids = JSON.parse(toString($os.readFile(args[0])));
          const task = $app.findRecordById('tasks', ids.task);
          if (args[1] === 'seed') {
            task.set('song', $app.findFirstRecordByFilter('songs', 'title = "S"').id);
            task.set('due', '2026-11-10 12:00:00.000Z');
            task.set('done', true);
            task.set('done_at', '2026-11-01 12:00:00.000Z');
            $app.save(task);
          }
          $os.writeFile(args[2], JSON.stringify({
            id: task.id, project: task.getString('project'), song: task.getString('song'),
            video: task.getString('video'), due: task.getString('due'), done: task.getBool('done'),
            doneAt: task.getString('done_at'), assignees: task.getStringSlice('assignees'),
            hasVideo: Boolean($app.findCollectionByNameOrId('tasks').fields.getByName('video')),
          }), 0o644);
        } }));
      `
      );
      const runPb = (command: string[], input = ''): string =>
        execFileSync(
          PB_BINARY,
          [...command, ...getDirArgs(dataDir, hooksDir)],
          { input, stdio: 'pipe', encoding: 'utf8' }
        );
      runPb(['migrate', 'up']);
      const rollbackCount = readdirSync(MIGRATIONS_DIR).filter(
        (file) => file.endsWith('.js') && file >= '1793601000_task_media.js'
      ).length;
      runPb(['migrate', 'down', String(rollbackCount)], 'y\n');
      const idsPath = join(dataDir, 'ids.json');
      const dumpPath = join(dataDir, 'task.json');
      runPb(['test-seed', idsPath]);
      runPb(['test-task-media', idsPath, 'seed', dumpPath]);
      const before = JSON.parse(readFileSync(dumpPath, 'utf8'));
      expect(before.hasVideo).toBe(false);
      expect(before.song).not.toBe('');
      runPb(['migrate', 'up']);
      runPb(['test-task-media', idsPath, 'dump', dumpPath]);
      expect(JSON.parse(readFileSync(dumpPath, 'utf8'))).toEqual({
        ...before,
        hasVideo: true,
      });
    });

    it('migrate down до первой миграции, исполнители - обратно, migrate up - снова', () => {
      const dataDir = createTempDir();
      const hooksDir = join(dataDir, 'hooks');
      mkdirSync(hooksDir);
      writeFileSync(join(hooksDir, 'seed.pb.js'), SEED);
      const runPb = (command: string[], input = ''): string =>
        execFileSync(
          PB_BINARY,
          [...command, ...getDirArgs(dataDir, hooksDir)],
          {
            input,
            stdio: 'pipe',
            encoding: 'utf8',
          }
        );
      const migrationFiles = readdirSync(MIGRATIONS_DIR)
        .filter((fileName) => fileName.endsWith('.js'))
        .sort();
      // откат спрашивает подтверждение y/N
      const migrateDown = (count: number): string =>
        runPb(['migrate', 'down', String(count)], 'y\n');

      runPb(['migrate', 'up']);
      const idsPath = join(dataDir, 'ids.json');
      const dumpPath = join(dataDir, 'dump.json');
      runPb(['test-seed', idsPath]);
      // Новый столбец убирается и заполняется вновь у уже существующего проекта.
      const directionsPath = join(dataDir, 'directions.json');
      const seeded = JSON.parse(readFileSync(idsPath, 'utf8'));
      const fromDirections = migrationFiles.filter(
        (fileName) => fileName >= '1793320000'
      ).length;
      expect(migrateDown(fromDirections)).toContain(
        'Reverted 1793320000_project_directions.js'
      );
      runPb(['migrate', 'up']);
      runPb(['test-directions', directionsPath]);
      expect(JSON.parse(readFileSync(directionsPath, 'utf8'))).toEqual({
        directions: [ProjectDirection.music],
        owner: seeded.ann,
        releaseEnabled: true,
        noteVisibility: 'project',
        links: [
          {
            id: expect.stringMatching(/^[a-z0-9]{15}$/),
            service: 'youtube',
            name: 'YouTube',
            url: 'https://youtube.com/@old',
            directions: ['music'],
          },
          {
            id: expect.stringMatching(/^[a-z0-9]{15}$/),
            service: 'other',
            name: 'Сайт',
            url: 'https://example.com',
            directions: ['music'],
          },
          {
            id: expect.stringMatching(/^[a-z0-9]{15}$/),
            service: 'other',
            name: 'А'.repeat(40),
            url: 'https://example.com/long',
            directions: ['music'],
          },
        ],
      });
      // сначала - до миграции, которая сделала исполнителей списком (включительно)
      const fromAssignees = migrationFiles.filter(
        (fileName) => fileName >= ASSIGNEES_MIGRATION
      ).length;
      expect(migrateDown(fromAssignees)).toContain(
        'Reverted 1762600000_assignees.js'
      );
      runPb(['test-dump', idsPath, dumpPath]);
      expect(JSON.parse(readFileSync(dumpPath, 'utf8'))).toEqual({
        stage: seeded.ann,
        task: seeded.ben,
      });
      // и дальше - до первой
      const rest = migrateDown(migrationFiles.length - fromAssignees);
      expect(rest).toContain('Reverted 1762400000_roles.js');
      expect(rest).toContain('Reverted 1762000000_bounce.js');
      const again = runPb(['migrate', 'up']);
      const firstMigration = migrationFiles[0];
      const lastMigration = migrationFiles[migrationFiles.length - 1];
      expect(again).toContain(`Applied ${firstMigration}`);
      expect(again).toContain(`Applied ${lastMigration}`);
    });

    it('/api/bounce/totp/: 10 запросов в минуту с адреса, 11-й - 429', async () => {
      const dataDir = createTempDir();
      const port = await getFreePort();
      const baseUrl = getBaseUrl(port);
      const serverProcess = spawnServer(port, getDirArgs(dataDir));
      try {
        await waitForHealth(baseUrl);
        const postTotp = async (action: string): Promise<number> => {
          const response = await fetch(`${baseUrl}/api/bounce/totp/${action}`, {
            method: POST_METHOD,
          });

          return response.status;
        };
        // без входа - 401, но запросы считаются; setup и enable - общий счёт
        const firstStatuses: number[] = [];
        for (let round = 0; round < RATE_LIMIT_ROUNDS; round++) {
          firstStatuses.push(await postTotp('setup'), await postTotp('enable'));
        }
        expect(firstStatuses).toEqual(new Array(10).fill(401));
        expect(await postTotp('setup')).toBe(429);
        expect(await postTotp('enable')).toBe(429);
        // остальное API это правило не задевает
        expect((await fetch(`${baseUrl}/api/health`)).status).toBe(200);
      } finally {
        serverProcess.kill();
      }
    });
  }
);
