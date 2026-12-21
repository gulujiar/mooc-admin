/**
 * Host half of the MOOC Management bundle.
 *
 * Owns the 学院 → 课程 → 项目 hierarchy and serves it to the page over the web
 * server, so the tree survives restarts and port changes instead of living in
 * one browser origin's storage.
 *
 *   GET  /mooc-admin/api/state  → { ok: true, state }
 *   POST /mooc-admin/api/state  ← { state } → { ok: true, state, marks }
 *
 * The document is a plain JSON file under the Harness storage directory. A
 * college that has a bound folder also keeps a Markdown record inside that
 * folder (`<学院名>.md`), rewritten on every save. When the folder already
 * holds a `.md` — one written by another machine or another college — that
 * file is adopted instead of creating a second one.
 */
import { mkdir, open as openFile, readFile, readdir, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { basename, dirname, join } from 'node:path';
import { homedir } from 'node:os';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { hostname } from 'node:os';
import {
  readStateFromDb,
  writeStateToDb,
  testConnection,
  applyPatches,
  upsertTree,
  deleteRows,
  applyCourseNotes,
} from './db-sync.js';

const HOST_TAG = 'mooc-admin-24-folderstop';

const ROUTE_PATH = '/mooc-admin/api/state';
const MARK_ROUTE_PATH = '/mooc-admin/api/mark';
const POLL_ROUTE_PATH = '/mooc-admin/api/poll';
const CHAT_ROUTE_PATH = '/mooc-admin/api/chat';
const DEBUG_ROUTE_PATH = '/mooc-admin/api/debug';
const OPEN_ROUTE_PATH = '/mooc-admin/api/open';
const ADOPT_ROUTE_PATH = '/mooc-admin/api/adopt';
const PICK_ROUTE_PATH = '/mooc-admin/api/pick-md';
const DB_ROUTE_PATH = '/mooc-admin/api/db';
const EXPORT_ROUTE_PATH = '/mooc-admin/api/export-md';
const DURATION_ROUTE_PATH = '/mooc-admin/api/durations';
const BODY_LIMIT = 4 * 1024 * 1024;
const TEXT_LIMIT = 2000;

/**
 * Stored project fields, with the names they were saved under before the
 * 教师名 / 文稿 rename: `people` and `content` are read, then rewritten under
 * the new names on the next save.
 */
const PROJECT_FIELDS = [
  ['title', ['title']],
  ['heading', ['heading']],
  ['opening', ['opening']],
  ['ending', ['ending']],
  ['teacher', ['teacher', 'people']],
  ['teacherBar', ['teacherBar']],
  ['script', ['script', 'content']],
  ['ppt', ['ppt']],
  ['ttsScript', ['ttsScript']],
  ['pptPretty', ['pptPretty']],
  ['background', ['background']],
  ['srt', ['srt']],
  ['avatar', ['avatar']],
  ['sampleAudio', ['sampleAudio']],
  ['sampleVideo', ['sampleVideo']],
  ['voice', ['voice']],
  ['done', ['done']],
];

const MARK_LABELS = [
  ['teacher', '教师名'],
  ['teacherBar', '人名条'],
  ['script', '文稿'],
  ['ppt', 'PPT'],
  ['ttsScript', '数字人讲稿'],
  ['pptPretty', '美化PPT'],
  ['background', '机位底图'],
  ['sampleAudio', '采样声音'],
  ['sampleVideo', '采样视频'],
  ['voice', '计算声音'],
  ['avatar', '数字人'],
  ['srt', 'SRT'],
  ['opening', '片头'],
  ['heading', '标题'],
  ['ending', '片尾'],
  ['done', '完成'],
];

function stateFile() {
  const home = process.env.DSH_HOME || join(homedir(), '.dsh');
  return join(home, 'storages', 'mooc-admin', 'state.json');
}

/** 数据库连接配置（每台机器一份，不进共享目录）。 */
function dbConfigFile() {
  return join(dirname(stateFile()), 'db.json');
}

/** 写库失败时留个标记：下次刷新别用库里的旧数据把这批改动盖掉。 */
function dirtyFile() {
  return join(dirname(stateFile()), 'db-dirty.json');
}

async function markDirty(reason) {
  try {
    await writeFile(dirtyFile(), JSON.stringify({ at: Date.now(), reason: String(reason || '') }), 'utf8');
  } catch (_error) {
    /* 标记写不下也不影响主流程 */
  }
}

async function clearDirty() {
  try {
    await unlink(dirtyFile());
  } catch (error) {
    if (!error || error.code !== 'ENOENT') throw error;
  }
}

async function readDirty() {
  try {
    return JSON.parse(await readFile(dirtyFile(), 'utf8'));
  } catch (_error) {
    return null;
  }
}

async function readJsonConfig(file) {
  try {
    const parsed = JSON.parse(await readFile(file, 'utf8'));
    if (!parsed || !parsed.host) return null;
    return parsed;
  } catch (_error) {
    return null;
  }
}

/** 只读本机这份：密码不外流到共享目录，每台机器各自配一次。 */
async function readDbConfig() {
  return readJsonConfig(dbConfigFile());
}

async function writeDbConfig(config) {
  const file = dbConfigFile();
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(config, null, 2), 'utf8');
  return file;
}


function maskDbConfig(config) {
  if (!config) return null;
  return { ...config, password: config.password ? '••••••' : '' };
}

function text(value, limit = TEXT_LIMIT) {
  return typeof value === 'string' ? value.slice(0, limit) : '';
}

function identifier(value) {
  const id = text(value, 120);
  return id || Math.random().toString(36).slice(2) + Date.now().toString(36);
}

/** Accept only the declared shape; anything unknown is dropped, not trusted. */
function normalize(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const colleges = Array.isArray(source.colleges) ? source.colleges : [];
  return {
    version: 1,
    colleges: colleges.slice(0, 200).map((college) => ({
      id: identifier(college && college.id),
      name: text(college && college.name, 200),
      folder: text(college && college.folder, 1000),
      /* 本机自己的开关：只读学院不写记录文件，不算记录内容，也不进 md。 */
      readOnly: Boolean(college && college.readOnly === true),
      courses: (Array.isArray(college && college.courses) ? college.courses : []).slice(0, 500).map((course) => ({
        id: identifier(course && course.id),
        name: text(course && course.name, 200),
        folder: text(course && course.folder, 1000),
        note: text(course && course.note, 1000),
        projects: (Array.isArray(course && course.projects) ? course.projects : [])
          .slice(0, 1000)
          .map((project) => {
            const next = { id: identifier(project && project.id) };
            for (const field of PROJECT_FIELDS) {
              const [name, sources] = field;
              let value = '';
              for (const source of sources) {
                const candidate = project && project[source];
                if (typeof candidate === 'string' && candidate !== '') {
                  value = candidate;
                  break;
                }
              }
              next[name] = text(value);
            }
            /* 数据库模式带回来的版本号，原样透传，写回时用来做乐观锁。 */
            const rev = Number(project && (project._rev ?? project.rev));
            if (Number.isFinite(rev) && rev > 0) next._rev = rev;
            return next;
          }),
      })),
    })),
  };
}

const emptyDocument = () => ({ version: 1, colleges: [] });

async function readDocument() {
  try {
    const raw = await readFile(stateFile(), 'utf8');
    return normalize(JSON.parse(raw));
  } catch (error) {
    if (error && error.code === 'ENOENT') return emptyDocument();
    throw error;
  }
}

/** Serialized writes: two quick edits must not land as an older-then-newer pair. */
let writeChain = Promise.resolve();

function writeDocument(state) {
  const run = async () => {
    const file = stateFile();
    await mkdir(dirname(file), { recursive: true });
    const temporary = file + '.' + process.pid + '.tmp';
    await writeFile(temporary, JSON.stringify(state, null, 2), 'utf8');
    await rename(temporary, file);
  };
  writeChain = writeChain.then(run, run);
  return writeChain;
}

/* ---------------------------------------------------------------- Markdown */

/**
 * `marks.json` remembers the fingerprint of the record written last, per
 * college, so a change made by someone else on the shared folder is visible:
 * the file no longer matches what this machine wrote.
 */
let markIndexCache = null;
const MARK_INDEX_VERSION = 2;

function markIndexFile() {
  return join(dirname(stateFile()), 'marks.json');
}

async function markIndex() {
  if (markIndexCache) return markIndexCache;
  try {
    const raw = await readFile(markIndexFile(), 'utf8');
    const parsed = JSON.parse(raw);
    /* An older fingerprint shape hashes differently; dropping the index once
       avoids phantom conflicts on the first save after an upgrade. */
    markIndexCache =
      parsed && parsed.version === MARK_INDEX_VERSION && parsed.entries && typeof parsed.entries === 'object'
        ? parsed.entries
        : {};
  } catch (_error) {
    markIndexCache = {};
  }
  return markIndexCache;
}

async function saveMarkIndex(index) {
  try {
    const file = markIndexFile();
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, JSON.stringify({ version: MARK_INDEX_VERSION, entries: index }, null, 2), 'utf8');
  } catch (_error) {
    /* the index is an optimisation, not the data */
  }
}

/** A stable digest of what a record says, timestamps excluded. */
function fingerprintOf(document) {
  const source = document && typeof document === 'object' ? document : {};
  const courses = Array.isArray(source.courses) ? source.courses : [];
  const canonical = JSON.stringify({
    name: String(source.name || ''),
    courses: courses.map((course) => ({
      name: String((course && course.name) || ''),
      folder: String((course && course.folder) || ''),
      projects: ((course && course.projects) || []).map((project) => [
        String((project && project.title) || ''),
        String((project && project.teacher) || ''),
        String((project && project.teacherBar) || ''),
        String((project && project.script) || ''),
        String((project && project.ppt) || ''),
        String((project && project.srt) || ''),
        String((project && project.avatar) || ''),
      ]),
    })),
  });
  return createHash('sha1').update(canonical).digest('hex');
}

/** Keep the version we are about to overwrite, under the folder's .mooc-backup. */
async function backupMark(college, markPath, content) {
  const dir = join(String(college.folder || ''), '.mooc-backup');
  await mkdir(dir, { recursive: true });
  const base = preferredMarkName(college).replace(/\.md$/i, '');
  const digest = createHash('sha1').update(String(content)).digest('hex').slice(0, 8);
  /* 同一份内容只留一份备份，免得每次自动保存都堆一个新文件。 */
  const existing = await readdir(dir).catch(() => []);
  const twin = existing.find((name) => name.includes('-' + digest + '.md'));
  if (twin) return join(dir, twin);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const file = join(dir, base + '-' + stamp + '-' + digest + '.md');
  await writeFile(file, content, 'utf8');
  return file;
}

/** 只把「本插件写的记录」当成可接管的记录，别人的随手 md 不碰。 */
function looksLikeRecord(content) {
  const raw = String(content || '');
  if (!raw.trim()) return false;
  if (raw.includes('慕课管理')) return true;
  return /^###\s+\S/m.test(raw) || /^##\s+\S/m.test(raw);
}

function preferredMarkName(college) {
  const clean = String(college.name || '')
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
  return (clean || '未命名学院') + '.md';
}

async function listMarks(dir) {
  try {
    const entries = await readdir(dir, { withFileTypes: true });
    return entries
      .filter((entry) => entry.isFile() && /\.md$/i.test(entry.name))
      .map((entry) => entry.name)
      .sort();
  } catch (_error) {
    return null;
  }
}

/**
 * The Markdown record this college writes into its bound folder. Adopt an
 * existing file first: same name, or the folder's only `.md` (someone else's
 * record); otherwise use the college's own name.
 */
async function resolveMarkPath(college) {
  const dir = String(college.folder || '').trim();
  if (!dir) return '';
  const preferred = preferredMarkName(college);
  const marks = await listMarks(dir);
  if (!marks) return join(dir, preferred);
  const sameName = marks.find((name) => name.toLowerCase() === preferred.toLowerCase());
  if (sameName) return join(dir, sameName);
  /* 文件名和学院名不一致时（改过名、被搬过），认「一级标题就是学院名」的那份。 */
  const wanted = String(college.name || '').trim().toLowerCase();
  if (wanted) {
    for (const name of marks) {
      const text = await readMarkText(join(dir, name));
      if (!looksLikeRecord(text)) continue;
      const head = parseMarkDocument(text).name.trim().toLowerCase();
      if (head && head === wanted) return join(dir, name);
    }
  }
  if (marks.length === 1 && looksLikeRecord(await readMarkText(join(dir, marks[0])))) {
    return join(dir, marks[0]);
  }
  return join(dir, preferred);
}

function renderMark(college, markPath) {
  const stamp = new Date().toLocaleString('zh-CN', { hour12: false });
  const lines = [
    '# ' + (college.name || '未命名学院'),
    '',
    '> 本文件由 DeepSeek Harness「慕课管理」自动维护，每次保存整份覆盖，请不要手工编辑。',
    '',
    '- 学院：' + (college.name || '未命名学院'),
    '- 绑定文件夹：' + (college.folder || '（未绑定）'),
    '- 记录文件：' + markPath,
    '- 数据文件：' + stateFile(),
    '- 课程数：' + (college.courses || []).length,
    '- 更新时间：' + stamp,
  ];

  const courses = college.courses || [];
  if (courses.length === 0) {
    lines.push('', '## 课程', '', '（还没有课程）');
  }
  for (const course of courses) {
    lines.push('', '## ' + (course.name || '未命名课程'), '');
    if (course.folder) lines.push('- 制作内容：' + course.folder, '');
    const projects = course.projects || [];
    if (projects.length === 0) {
      lines.push('（还没有项目）');
      continue;
    }
    for (const project of projects) {
      lines.push('### ' + (project.title || '未命名项目'), '');
      for (const [key, label] of MARK_LABELS) {
        lines.push('- ' + label + '：' + (project[key] || '—'));
      }
      if (course.folder && project.title) {
        lines.push('- 目录：' + join(course.folder, safeSegment(project.title, '')));
      }
      lines.push('');
    }
  }
  lines.push('');
  return lines.join('\n');
}

async function syncMarks(state, previous, index, resolvedIds) {
  const resolved = new Set(resolvedIds || []);
  const results = [];
  const pendingImport = [];
  const conflicts = [];
  for (const college of state.colleges || []) {
    if (!college.folder) {
      results.push({ id: college.id, name: college.name, path: '', ok: true });
      continue;
    }
    /* 只读学院：记录文件是别人的成果，只读不写。 */
    if (college.readOnly === true) {
      let readOnlyPath = '';
      try {
        readOnlyPath = await resolveMarkPath(college);
      } catch (_error) {
        readOnlyPath = '';
      }
      results.push({ id: college.id, name: college.name, path: readOnlyPath, ok: true, readOnly: true });
      continue;
    }
    let markPath = '';
    try {
      markPath = await resolveMarkPath(college);
      const existing = await readMarkText(markPath);
      const rendered = renderMark(college, markPath);
      const targetFingerprint = fingerprintOf({ name: college.name, courses: college.courses });
      /* Never overwrite a record this installation cannot prove it wrote.
         Judging only by "the folder just changed" is not enough: the save that
         binds the folder is deferred, and the next automatic save arrives with
         the folder already known and no stored fingerprint — that save used to
         rewrite the file and wipe the other machine's records. */
      if (existing && existing.trim() !== rendered.trim() && !resolved.has(college.id)) {
        const parsed = parseMarkDocument(existing);
        const stored = index[college.id];
        const existingFingerprint = fingerprintOf(parsed);
        const ours = Boolean(stored && stored.fingerprint) && stored.fingerprint === existingFingerprint;
        /* 空壳记录（渲染出来的「（还没有课程）」占位）挡不住写入，
           否则一个空 md 会把保存永久卡住；真有项目或真有课程目录才算别人的记录。 */
        const hasRecords = parsed.courses.some((item) => (item.projects || []).length > 0 || item.folder);
        if (!ours && hasRecords) {
          const backupPath = await backupMark(college, markPath, existing);
          if (stored && stored.fingerprint) {
            /* We wrote this file before and somebody changed it since: hand the
               other version to the page to merge and leave the bytes alone. */
            conflicts.push({
              collegeId: college.id,
              name: college.name,
              path: markPath,
              courses: parsed.courses,
              backupPath,
            });
            results.push({ id: college.id, name: college.name, path: markPath, ok: true, conflicted: true });
          } else {
            /* A folder that already carries someone's record: keep the bytes,
               read it back, and let the page decide what to do with it. */
            pendingImport.push({
              collegeId: college.id,
              name: college.name,
              path: markPath,
              courses: parsed.courses,
              backupPath,
            });
            results.push({ id: college.id, name: college.name, path: markPath, ok: true, deferred: true });
          }
          continue;
        }
      }
      await mkdir(college.folder, { recursive: true });
      await writeFile(markPath, rendered, 'utf8');
      index[college.id] = { path: markPath, fingerprint: targetFingerprint };
      results.push({ id: college.id, name: college.name, path: markPath, ok: true });
    } catch (error) {
      results.push({
        id: college.id,
        name: college.name,
        path: markPath,
        ok: false,
        error: error && error.message ? error.message : String(error),
      });
    }
  }
  return { results, pendingImport, conflicts };
}

/**
 * The folder convention every course and project follows:
 *
 *   <课程 · 制作内容>/
 *     通用/                    片头、片尾、标题、人名条、音效
 *     <项目>/
 *       A_工程  B_素材  C_拍摄  D_合成  F_文档  G_输出
 *
 * They are created whether or not anything is stored in them, so a shared
 * folder always has the same skeleton on every machine.
 */
const SHARED_FOLDER = '通用';
const PROJECT_FOLDERS = ['A_工程', 'B_素材', 'C_拍摄', 'D_合成', 'F_文档', 'G_输出'];

function safeSegment(name, fallback) {
  const clean = String(name || '')
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
  return clean || fallback;
}

async function syncFolders(state) {
  /* 测试/脚本用：设 MOOC_SKIP_FOLDERS=1 就不在磁盘上建任何目录，
     免得测试库里的旧课程路径又把 Z: 下的空壳目录造出来。 */
  if (process.env.MOOC_SKIP_FOLDERS === '1') return [];
  const results = [];
  for (const college of state.colleges || []) {
    for (const course of college.courses || []) {
      const root = String(course.folder || '').trim();
      if (!root) continue;
      try {
        await mkdir(join(root, SHARED_FOLDER), { recursive: true });
        for (const project of course.projects || []) {
          const name = safeSegment(project.title, '');
          if (!name) continue;
          const base = join(root, name);
          for (const folder of PROJECT_FOLDERS) {
            await mkdir(join(base, folder), { recursive: true });
          }
        }
        results.push({ courseId: course.id, path: root, ok: true });
      } catch (error) {
        results.push({
          courseId: course.id,
          path: root,
          ok: false,
          error: error && error.message ? error.message : String(error),
        });
      }
    }
  }
  return results;
}

/** Read-only variant for GET: name the record each college would write. */
async function withMarkPaths(state) {
  const colleges = [];
  for (const college of state.colleges || []) {
    const markPath = college.folder ? await resolveMarkPath(college) : '';
    colleges.push({ ...college, markPath });
  }
  return { ...state, colleges };
}

/* ---------------------------------------------------------- Read it back */

const MARK_FIELDS = {
  片头: 'opening',
  标题: 'heading',
  片尾: 'ending',
  采样声音: 'sampleAudio',
  采样视频: 'sampleVideo',
  采样: 'sample',
  计算声音: 'voice',
  教师名: 'teacher',
  人名条: 'teacherBar',
  文稿: 'script',
  PPT: 'ppt',
  数字人讲稿: 'ttsScript',
  美化PPT: 'pptPretty',
  机位底图: 'background',
  SRT: 'srt',
  数字人: 'avatar',
  完成: 'done',
};

/**
 * Parse a record written by this plugin — or any Markdown that uses `#`, `##`
 * and `###` headings the same way — into courses and projects.
 */
function parseMarkDocument(raw) {
  const result = { name: '', courses: [] };
  let course = null;
  let project = null;
  for (const rawLine of String(raw || '').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('>')) continue;

    const projectHeading = /^###\s+(.+)$/.exec(line);
    if (projectHeading) {
      if (!course) {
        course = { name: '', projects: [] };
        result.courses.push(course);
      }
      project = {
        title: projectHeading[1].trim(),
        teacher: '',
        teacherBar: '',
        script: '',
        ppt: '',
        srt: '',
        avatar: '',
      };
      course.projects.push(project);
      continue;
    }

    const courseHeading = /^##\s+(.+)$/.exec(line);
    if (courseHeading) {
      course = { name: courseHeading[1].trim(), folder: '', projects: [] };
      result.courses.push(course);
      project = null;
      continue;
    }

    const collegeHeading = /^#\s+(.+)$/.exec(line);
    if (collegeHeading) {
      result.name = collegeHeading[1].trim();
      continue;
    }

    const item = /^[-*]\s*([^：:]+)[：:]\s*(.*)$/.exec(line);
    if (item) {
      const label = item[1].trim();
      const rawValue = item[2].trim();
      const value = rawValue === '—' || rawValue === '-' ? '' : rawValue;
      if (label === '制作内容' && course && !project) {
        course.folder = value;
        continue;
      }
      if (project) {
        const key = MARK_FIELDS[label];
        if (key) project[key] = value;
      }
    }
  }
  return result;
}

async function readMarkText(path) {
  if (!path) return '';
  try {
    return await readFile(path, 'utf8');
  } catch (error) {
    if (error && error.code === 'ENOENT') return '';
    throw error;
  }
}

async function readMarkForCollege(college) {
  const path = await resolveMarkPath(college);
  const raw = await readMarkText(path);
  const parsed = raw ? parseMarkDocument(raw) : { name: '', courses: [] };
  return { path, name: parsed.name, courses: parsed.courses };
}

/* ------------------------------------------------------------------- Route */

function send(response, status, payload) {
  const body = JSON.stringify(payload);
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body),
  });
  response.end(body);
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    request.on('data', (chunk) => {
      size += chunk.length;
      if (size > BODY_LIMIT) {
        reject(new Error('request body too large'));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    request.on('error', reject);
  });
}

/**
 * POST /mooc-admin/api/open — 在资源管理器里打开一个文件夹。
 *
 * 页面只需要「点一下把目录弹出来」，不关心是谁打开；走自己的路由比借用会话级
 * 桌面能力稳：面板可能不在某个会话作用域里，会话接口会拒绝。
 */
async function handleOpen(request, response) {
  try {
    if (request.method !== 'POST') {
      response.writeHead(405, { allow: 'POST' });
      response.end();
      return;
    }
    const raw = await readBody(request);
    const parsed = JSON.parse(raw || '{}');
    const target = String((parsed && parsed.path) || '').trim();
    if (!target) {
      send(response, 400, { ok: false, error: 'empty path' });
      return;
    }
    let info;
    try {
      info = await stat(target);
    } catch (error) {
      send(response, 404, { ok: false, error: 'path not found: ' + target });
      return;
    }
    const folder = info.isDirectory() ? target : dirname(target);
    const child = spawn('explorer.exe', [folder], { detached: true, stdio: 'ignore' });
    child.unref();
    send(response, 200, { ok: true, path: folder });
  } catch (error) {
    const message = error && error.message ? error.message : String(error);
    send(response, 500, { ok: false, error: message });
	}
}

/* --------------------------------------------------- 音频时长（底栏统计） */

const durationCache = new Map();

function wavDuration(buffer, fileSize) {
  if (buffer.length < 44) return null;
  if (buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WAVE') return null;
  let offset = 12;
  let byteRate = 0;
  let dataSize = 0;
  let dataOffset = 0;
  while (offset + 8 <= buffer.length) {
    const id = buffer.toString('ascii', offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    if (id === 'fmt ' && offset + 20 <= buffer.length) byteRate = buffer.readUInt32LE(offset + 16);
    if (id === 'data') {
      dataSize = size;
      dataOffset = offset + 8;
      break;
    }
    offset += 8 + size + (size % 2);
  }
  /* 流式写出的 wav 里 data 大小可能写 0 或 0xFFFFFFFF：按文件剩余长度算。 */
  if (dataOffset && Number.isFinite(fileSize)) {
    const remaining = fileSize - dataOffset;
    if (remaining > 0 && (dataSize === 0 || dataSize >= 0xffffffff || dataSize > remaining)) dataSize = remaining;
  }
  if (!byteRate || !dataSize) return null;
  return dataSize / byteRate;
}

function ffprobeDuration(file) {
  return new Promise((resolve) => {
    const candidates = ['ffprobe', 'C:\\ffmpeg\\bin\\ffprobe.exe'];
    const tryOne = (index) => {
      if (index >= candidates.length) {
        resolve(null);
        return;
      }
      let settled = false;
      let out = '';
      let child;
      try {
        child = spawn(candidates[index], [
          '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file,
        ]);
      } catch (_error) {
        tryOne(index + 1);
        return;
      }
      child.stdout.on('data', (chunk) => {
        out += chunk;
      });
      child.on('error', () => {
        if (!settled) {
          settled = true;
          tryOne(index + 1);
        }
      });
      child.on('close', () => {
        if (settled) return;
        settled = true;
        const value = Number(String(out).trim());
        resolve(Number.isFinite(value) && value > 0 ? value : null);
      });
    };
    tryOne(0);
  });
}

async function wavFileDuration(file) {
  /* 只读文件头 64 KB：计算声音一讲 200–300 MB，整份 readFile 会吃爆内存。 */
  const info = await stat(file);
  const handle = await openFile(file, 'r');
  try {
    const length = Math.min(65536, info.size);
    const buffer = Buffer.alloc(length);
    await handle.read(buffer, 0, length, 0);
    return wavDuration(buffer, info.size);
  } finally {
    await handle.close();
  }
}

async function audioDuration(file) {
  if (typeof file !== 'string' || !file) return null;
  const hit = durationCache.get(file);
  if (hit !== undefined) return hit;
  let seconds = null;
  try {
    if (/\.wav$/i.test(file)) {
      seconds = await wavFileDuration(file);
    }
    if (seconds === null) seconds = await ffprobeDuration(file);
  } catch (_error) {
    seconds = null;
  }
  durationCache.set(file, seconds);
  return seconds;
}

/** POST /mooc-admin/api/durations — { paths: [...] } → { durations: { 路径: 秒 } } */
async function handleDurations(request, response) {
  try {
    if (request.method !== 'POST') {
      response.writeHead(405, { allow: 'POST' });
      response.end();
      return;
    }
    const payload = JSON.parse((await readBody(request)) || '{}');
    const paths = Array.isArray(payload && payload.paths) ? payload.paths : [];
    const wanted = [...new Set(paths.filter((item) => typeof item === 'string' && item).slice(0, 300))];
    const durations = {};
    for (const file of wanted) {
      durations[file] = await audioDuration(file);
    }
    send(response, 200, { ok: true, durations });
  } catch (error) {
    send(response, 500, { ok: false, error: error && error.message ? error.message : String(error) });
  }
}

/**
 * POST /mooc-admin/api/export-md — 把当前数据写回各学院的记录 md。
 *
 * 数据库模式下 md 不再是数据源，这个按钮是「导出一份给人看的报表」：
 * 用页面上的最新文档渲染，写盘后把指纹记进索引，守卫认得出它是自己写的。
 */
async function handleExportMark(request, response) {
  try {
    if (request.method !== 'POST') {
      response.writeHead(405, { allow: 'POST' });
      response.end();
      return;
    }
    const payload = JSON.parse((await readBody(request)) || '{}');
    let state = payload && payload.state ? normalize(payload.state) : null;
    if (!state) {
      const dbConfig = await readDbConfig();
      state = dbConfig ? await readStateFromDb(dbConfig) : await readDocument();
    }
    const index = await markIndex();
    const results = [];
    for (const college of state.colleges || []) {
      if (!college.folder) {
        results.push({ id: college.id, name: college.name, ok: false, error: '未绑定文件夹' });
        continue;
      }
      try {
        const markPath = await resolveMarkPath(college);
        const rendered = renderMark(college, markPath);
        await mkdir(dirname(markPath), { recursive: true });
        await writeFile(markPath, rendered, 'utf8');
        index[college.id] = {
          path: markPath,
          fingerprint: fingerprintOf({ name: college.name, courses: college.courses }),
          at: Date.now(),
        };
        results.push({
          id: college.id,
          name: college.name,
          path: markPath,
          ok: true,
          bytes: Buffer.byteLength(rendered, 'utf8'),
          readOnly: college.readOnly === true,
        });
      } catch (error) {
        results.push({
          id: college.id,
          name: college.name,
          ok: false,
          error: error && error.message ? error.message : String(error),
        });
      }
    }
    await saveMarkIndex(index);
    send(response, 200, { ok: true, results });
  } catch (error) {
    send(response, 500, { ok: false, error: error && error.message ? error.message : String(error) });
  }
}

/**
 * GET/POST /mooc-admin/api/db — 读写数据库连接配置，并试连一次。
 *
 * 配置只存在本机（`db.json`），不进共享目录；密码回传时打码，页面原样提交
 * 打码值表示「不修改」。
 */
async function handleDb(request, response) {
  try {
    if (request.method === 'GET' || request.method === 'HEAD') {
      const config = await readDbConfig();
      let status = null;
      let error = '';
      if (config) {
        try {
          status = await testConnection(config);
        } catch (problem) {
          error = problem && problem.message ? problem.message : String(problem);
        }
      }
      send(response, 200, {
        ok: true,
        configured: Boolean(config),
        config: maskDbConfig(config),
        status,
        error,
        host: HOST_TAG,
      });
      return;
    }
    if (request.method === 'POST') {
      const payload = JSON.parse((await readBody(request)) || '{}');
      if (payload && payload.clear === true) {
        try {
          await unlink(dbConfigFile());
        } catch (error) {
          if (!error || error.code !== 'ENOENT') throw error;
        }
        send(response, 200, { ok: true, configured: false });
        return;
      }
      const incoming = (payload && payload.config) || {};
      const current = await readDbConfig();
      const config = {
        host: String(incoming.host || '').trim(),
        port: Number(incoming.port) || 5433,
        database: String(incoming.database || 'mooc').trim(),
        user: String(incoming.user || '').trim(),
        password:
          incoming.password && incoming.password !== '••••••'
            ? String(incoming.password)
            : (current && current.password) || '',
      };
      if (!config.host || !config.user) {
        send(response, 400, { ok: false, error: '需要填写主机和用户名' });
        return;
      }
      let status = null;
      try {
        status = await testConnection(config);
      } catch (problem) {
        send(response, 200, {
          ok: false,
          saved: false,
          error: problem && problem.message ? problem.message : String(problem),
        });
        return;
      }
      await writeDbConfig(config);
      send(response, 200, {
        ok: true,
        saved: true,
        configured: true,
        config: maskDbConfig(config),
        status,
      });
      return;
    }
    response.writeHead(405, { allow: 'GET, HEAD, POST' });
    response.end();
  } catch (error) {
    send(response, 500, { ok: false, error: error && error.message ? error.message : String(error) });
  }
}

/**
 * POST /mooc-admin/api/pick-md — 弹一个原生的「选 .md 文件」对话框。
 *
 * 插件的宿主半跑在 Electron 主进程里，所以能直接用 dialog。返回选中的绝对路径，
 * 页面据此把文件所在文件夹当作学院文件夹（dir = 记录所在目录）。
 */
async function handlePickMark(request, response) {
  try {
    if (request.method !== 'POST') {
      response.writeHead(405, { allow: 'POST' });
      response.end();
      return;
    }
    const payload = JSON.parse((await readBody(request)) || '{}');
    const startDir = String((payload && payload.folder) || '').trim();
    const require = createRequire(import.meta.url);
    let electron;
    try {
      electron = require('electron');
    } catch (error) {
      send(response, 501, { ok: false, error: 'electron unavailable: ' + (error && error.message) });
      return;
    }
    const { dialog } = electron || {};
    if (!dialog || typeof dialog.showOpenDialog !== 'function') {
      send(response, 501, { ok: false, error: 'native dialog unavailable' });
      return;
    }
    const options = {
      title: '选择慕课管理的记录文件',
      properties: ['openFile'],
      filters: [
        { name: 'Markdown 记录', extensions: ['md'] },
        { name: '全部文件', extensions: ['*'] },
      ],
    };
    if (startDir) options.defaultPath = startDir;
    const result = await dialog.showOpenDialog(options);
    if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
      send(response, 200, { ok: true, canceled: true, path: '' });
      return;
    }
    send(response, 200, { ok: true, canceled: false, path: result.filePaths[0] });
  } catch (error) {
    send(response, 500, { ok: false, error: error && error.message ? error.message : String(error) });
  }
}

/**
 * POST /mooc-admin/api/adopt — 读一份记录，把里面的课程/项目原样交回页面。
 *
 * 传文件夹：用它里面那份记录（同名优先，其次是唯一的 .md），并把同目录
 * 其它 .md 一起列出来，方便用户挑；传 .md 文件：直接用这份。
 */
async function handleAdopt(request, response) {
	try {
		if (request.method !== 'POST') {
			response.writeHead(405, { allow: 'POST' });
			response.end();
			return;
		}
		const payload = JSON.parse((await readBody(request)) || '{}');
		const target = String((payload && payload.path) || '').trim();
		if (!target) {
			send(response, 400, { ok: false, error: 'empty path' });
			return;
		}
		let info;
		try {
			info = await stat(target);
		} catch (error) {
			send(response, 404, { ok: false, error: 'path not found: ' + target });
			return;
		}
		let markPath = target;
		let files = [];
		let folder = dirname(target);
		if (info.isDirectory()) {
			folder = target;
			files = (await listMarks(target)) || [];
			const preferred = preferredMarkName({ name: String((payload && payload.name) || target) });
			const order = [];
			const same = files.find((name) => name.toLowerCase() === preferred.toLowerCase());
			if (same) order.push(same);
			for (const name of files) if (!order.includes(name)) order.push(name);
			/* 取第一份「看起来像记录」的 md：有课程，或者带插件写的那句说明。 */
			markPath = '';
			for (const name of order) {
				const candidate = join(target, name);
				const probe = await readMarkText(candidate);
				if (probe.trim() && (parseMarkDocument(probe).courses.length > 0 || looksLikeRecord(probe))) {
					markPath = candidate;
					break;
				}
			}
			if (!markPath) {
				markPath = same
					? join(target, same)
					: files.length === 1
						? join(target, files[0])
						: join(target, preferred);
			}
		} else {
			files = [basename(target)];
		}
		const raw = await readMarkText(markPath);
		const parsed = parseMarkDocument(raw);
		send(response, 200, {
			ok: true,
			path: markPath,
			folder,
			files,
			name: parsed.name,
			courses: parsed.courses,
			empty: !raw.trim(),
		});
	} catch (error) {
		send(response, 500, { ok: false, error: error && error.message ? error.message : String(error) });
	}
}
/** Route handler shared by GET and POST. */
async function handle(request, response) {
  try {
    const dbConfig = await readDbConfig();
    if (request.method === 'GET' || request.method === 'HEAD') {
      if (dbConfig) {
        try {
          /* 上次写库失败过：先把本地这批改动补推上去，再读库。 */
          const dirty = await readDirty();
          if (dirty) {
            const local = await readDocument();
            await upsertTree(dbConfig, local, hostname());
            await writeStateToDb(dbConfig, local, hostname());
            await clearDirty();
          }
          const remote = await readStateFromDb(dbConfig);
          await writeDocument(remote);
          send(response, 200, {
            ok: true,
            host: HOST_TAG,
            dbMode: true,
            dbSynced: Boolean(dirty),
            state: await withMarkPaths(remote),
          });
          return;
        } catch (error) {
          /* 数据库连不上：退回本地缓存，断网也能看。 */
          const cached = await readDocument();
          send(response, 200, {
            ok: true,
            host: HOST_TAG,
            dbMode: true,
            dbPending: true,
            dbError: error && error.message ? error.message : String(error),
            state: await withMarkPaths(cached),
          });
          return;
        }
      }
      const state = await readDocument();
      send(response, 200, { ok: true, host: HOST_TAG, state: await withMarkPaths(state) });
      return;
    }
    if (request.method === 'POST') {
      const body = await readBody(request);
      const parsed = JSON.parse(body || '{}');
      const state = normalize(parsed && parsed.state !== undefined ? parsed.state : parsed);
      const resolved = Array.isArray(parsed && parsed.resolved)
        ? parsed.resolved.filter((id) => typeof id === 'string')
        : [];
      if (dbConfig) {
        try {
          /* 优先用「只提交改动字段」的 patch；没有 patch 的旧客户端才整份比对。 */
          const patches = Array.isArray(parsed && parsed.patches) ? parsed.patches : null;
          const deletes = (parsed && parsed.deletes) || null;
          /* 先删用户点掉的（学院/课程/项目），级联带走下级行。 */
          const removed = deletes ? await deleteRows(dbConfig, deletes) : { removed: 0 };
          /* 新建的学院/课程要先落库，否则项目的外键找不到 course_id。 */
          await upsertTree(dbConfig, state, hostname());
          const result = patches
            ? await applyPatches(dbConfig, patches, hostname(), state)
            : await writeStateToDb(dbConfig, state, hostname());
          /* 课程级备注（底栏输入框）：单独按 courses.note 写，不进项目 patch。 */
          const courseNotes = Array.isArray(parsed && parsed.courseNotes) ? parsed.courseNotes : [];
          if (courseNotes.length > 0) await applyCourseNotes(dbConfig, courseNotes, hostname());
          await writeDocument(state);
          await clearDirty();
          /* 数据库模式也顺手把目录骨架补齐（通用/、六子目录）。 */
          const folders = await syncFolders(state);
          send(response, 200, {
            ok: true,
            host: HOST_TAG,
            dbMode: true,
            state: await withMarkPaths(state),
            dbWritten: result.written,
            dbInserted: result.inserted,
            dbRemoved: removed.removed,
            folders,
          });
          return;
        } catch (error) {
          /* 写库失败：不要丢用户改动，落本地缓存并把错误报回去。 */
          await writeDocument(state);
          await markDirty(error && error.message ? error.message : String(error));
          send(response, 200, {
            ok: true,
            host: HOST_TAG,
            dbMode: true,
            dbPending: true,
            dbError: error && error.message ? error.message : String(error),
            state: await withMarkPaths(state),
          });
          return;
        }
      }
      const previous = await readDocument();
      await writeDocument(state);
      const index = await markIndex();
      const { results: marks, pendingImport, conflicts } = await syncMarks(state, previous, index, resolved);
      const folders = await syncFolders(state);
      await saveMarkIndex(index);
      const byId = new Map(marks.map((mark) => [mark.id, mark.path]));
      const colleges = state.colleges.map((college) => ({
        ...college,
        markPath: byId.get(college.id) || '',
      }));
      send(response, 200, {
        ok: true,
        state: { ...state, colleges },
        marks,
        pendingImport,
        conflicts,
        folders,
      });
      return;
    }
    response.writeHead(405, { allow: 'GET, HEAD, POST' });
    response.end();
  } catch (error) {
    const message = error && error.message ? error.message : String(error);
    send(response, 500, { ok: false, error: message });
  }
}

/**
 * POST /mooc-admin/api/poll — what changed on the shared folder.
 *
 * `external` means the record no longer matches the version this machine last
 * wrote: someone else (another machine, another person) saved it.
 */
async function handlePoll(request, response) {
  try {
    /* 数据库模式：md 只是历史记录，不再是数据源，别拿它报「外部改动」。 */
    const dbConfig = await readDbConfig();
    if (dbConfig) {
      send(response, 200, { ok: true, dbMode: true, colleges: [] });
      return;
    }
    const state = await readDocument();
    const index = await markIndex();
    const colleges = [];
    for (const college of state.colleges || []) {
      if (!college.folder) continue;
      const path = await resolveMarkPath(college);
      let raw = '';
      let mtimeMs = 0;
      try {
        const info = await stat(path);
        mtimeMs = info.mtimeMs;
        raw = await readFile(path, 'utf8');
      } catch (_error) {
        /* missing or unreachable (asleep NAS): nothing to report yet */
      }
      if (!raw) {
        colleges.push({ id: college.id, name: college.name, path, external: false, mtimeMs: 0 });
        continue;
      }
      const parsed = parseMarkDocument(raw);
      const stored = index[college.id];
      const external =
        Boolean(stored && stored.fingerprint) && fingerprintOf(parsed) !== stored.fingerprint;
      colleges.push({
        id: college.id,
        name: college.name,
        path,
        external,
        mtimeMs,
        courses: external ? parsed.courses : [],
      });
    }
    send(response, 200, { ok: true, colleges });
  } catch (error) {
    const message = error && error.message ? error.message : String(error);
    send(response, 500, { ok: false, error: message });
  }
}

/** POST /mooc-admin/api/mark — parse one college's record without applying it. */
async function handleMark(request, response) {
  try {
    const body = await readBody(request);
    const parsed = JSON.parse(body || '{}');
    const state = await readDocument();
    const college = (state.colleges || []).find((item) => item.id === parsed.collegeId);
    if (!college) {
      send(response, 404, { ok: false, error: 'college not found' });
      return;
    }
    const mark = await readMarkForCollege(college);
    send(response, 200, { ok: true, path: mark.path, name: mark.name, courses: mark.courses });
  } catch (error) {
    const message = error && error.message ? error.message : String(error);
    send(response, 500, { ok: false, error: message });
  }
}

/* --------------------------------------------------------- 学院对话记录 */

const CHAT_FOLDER = '对话';

function chatDir(college) {
  return join(String(college.folder || '').trim(), CHAT_FOLDER);
}

async function listChats(college) {
  const dir = chatDir(college);
  let names = [];
  try {
    names = (await readdir(dir)).filter((name) => /\.md$/i.test(name));
  } catch (_error) {
    return [];
  }
  const items = [];
  for (const name of names) {
    try {
      const info = await stat(join(dir, name));
      items.push({
        file: name,
        title: name.replace(/\.md$/i, ''),
        updatedAt: info.mtimeMs,
        size: info.size,
      });
    } catch (_error) {
      /* a file that vanished between readdir and stat is simply skipped */
    }
  }
  items.sort((left, right) => right.updatedAt - left.updatedAt);
  return items;
}

/** POST /mooc-admin/api/chat — the conversations kept in a college folder. */
async function handleChat(request, response) {
  try {
    const body = await readBody(request);
    const parsed = JSON.parse(body || '{}');
    const state = await readDocument();
    const college = (state.colleges || []).find((item) => item.id === parsed.collegeId);
    if (!college || !college.folder) {
      send(response, 400, { ok: false, error: 'college has no folder' });
      return;
    }
    const dir = chatDir(college);
    const action = String(parsed.action || '');

    if (action === 'list') {
      send(response, 200, { ok: true, dir, conversations: await listChats(college) });
      return;
    }

    if (action === 'create') {
      await mkdir(dir, { recursive: true });
      const base = safeSegment(parsed.title, '新对话');
      let file = base + '.md';
      let index = 2;
      for (;;) {
        try {
          await stat(join(dir, file));
          file = base + '-' + index + '.md';
          index += 1;
        } catch (_error) {
          break;
        }
      }
      const stamp = new Date().toLocaleString('zh-CN', { hour12: false });
      await writeFile(
        join(dir, file),
        '# ' + base + '\n\n> 创建于 ' + stamp + '，记录保存在学院文件夹下的「对话」目录。\n',
        'utf8',
      );
      send(response, 200, { ok: true, file, title: base });
      return;
    }

    if (action === 'read') {
      const file = basename(String(parsed.file || ''));
      const content = file ? await readMarkText(join(dir, file)) : '';
      send(response, 200, { ok: true, file, content });
      return;
    }

    if (action === 'meta') {
      const file = basename(String(parsed.file || ''));
      const sessionId = String(parsed.sessionId || '').trim();
      if (!file || !sessionId) {
        send(response, 400, { ok: false, error: 'file and sessionId required' });
        return;
      }
      const existing = await readMarkText(join(dir, file));
      const next = existing.replace(/\s*$/, '') + '\n\n- 会话：' + sessionId + '\n';
      await writeFile(join(dir, file), next, 'utf8');
      send(response, 200, { ok: true });
      return;
    }

    if (action === 'append') {
      const file = basename(String(parsed.file || ''));
      if (!file) {
        send(response, 400, { ok: false, error: 'file required' });
        return;
      }
      const text = String(parsed.text || '').trim();
      if (!text) {
        send(response, 400, { ok: false, error: 'text required' });
        return;
      }
      await mkdir(dir, { recursive: true });
      const existing = await readMarkText(join(dir, file));
      const heading = parsed.role === 'assistant' ? '助手' : '你';
      const header = existing
        ? existing.replace(/\s*$/, '') + '\n\n'
        : '# ' + file.replace(/\.md$/i, '') + '\n\n';
      const next = header + '## ' + heading + '\n\n' + text + '\n';
      await writeFile(join(dir, file), next, 'utf8');
      send(response, 200, { ok: true, content: next });
      return;
    }

    send(response, 400, { ok: false, error: 'unknown action' });
  } catch (error) {
    const message = error && error.message ? error.message : String(error);
    send(response, 500, { ok: false, error: message });
  }
}

/** POST /mooc-admin/api/debug — a scratch line the page can leave for the Host. */
async function handleDebug(request, response) {
  try {
    const file = join(dirname(stateFile()), 'debug.log');
    if (request.method === 'GET') {
      send(response, 200, { ok: true, text: await readMarkText(file) });
      return;
    }
    const body = await readBody(request);
    const parsed = JSON.parse(body || '{}');
    await mkdir(dirname(file), { recursive: true });
    const text = await readMarkText(file);
    await writeFile(
      file,
      text + JSON.stringify({ at: new Date().toISOString(), label: parsed.label, data: parsed.data }) + '\n',
      'utf8',
    );
    send(response, 200, { ok: true });
  } catch (error) {
    const message = error && error.message ? error.message : String(error);
    send(response, 500, { ok: false, error: message });
  }
}

export function apply(ctx) {
  ctx.inject(['webServer'], (scoped) => {
    scoped.effect(
      () =>
        scoped.webServer.register({
          kind: 'exact',
          path: ROUTE_PATH,
          handler: (request, response) => {
            handle(request, response);
          },
        }),
      'mooc-admin: state route',
    );
    scoped.effect(
      () =>
        scoped.webServer.register({
          kind: 'exact',
          path: MARK_ROUTE_PATH,
          handler: (request, response) => {
            handleMark(request, response);
          },
        }),
      'mooc-admin: mark route',
    );
    scoped.effect(
      () =>
        scoped.webServer.register({
          kind: 'exact',
          path: POLL_ROUTE_PATH,
          handler: (request, response) => {
            handlePoll(request, response);
          },
        }),
      'mooc-admin: poll route',
    );
    scoped.effect(
      () =>
        scoped.webServer.register({
          kind: 'exact',
          path: OPEN_ROUTE_PATH,
          handler: (request, response) => {
            handleOpen(request, response);
          },
        }),
      'mooc-admin: open route',
    );
    scoped.effect(
      () =>
        scoped.webServer.register({
          kind: 'exact',
          path: ADOPT_ROUTE_PATH,
          handler: (request, response) => {
            handleAdopt(request, response);
          },
        }),
      'mooc-admin: adopt route',
    );
    scoped.effect(
      () =>
        scoped.webServer.register({
          kind: 'exact',
          path: PICK_ROUTE_PATH,
          handler: (request, response) => {
            handlePickMark(request, response);
          },
        }),
      'mooc-admin: pick route',
    );
    scoped.effect(
      () =>
        scoped.webServer.register({
          kind: 'exact',
          path: DB_ROUTE_PATH,
          handler: (request, response) => {
            handleDb(request, response);
          },
        }),
      'mooc-admin: db route',
    );
    scoped.effect(
      () =>
        scoped.webServer.register({
          kind: 'exact',
          path: EXPORT_ROUTE_PATH,
          handler: (request, response) => {
            handleExportMark(request, response);
          },
        }),
      'mooc-admin: export route',
    );
    scoped.effect(
      () =>
        scoped.webServer.register({
          kind: 'exact',
          path: DURATION_ROUTE_PATH,
          handler: (request, response) => {
            handleDurations(request, response);
          },
        }),
      'mooc-admin: durations route',
    );
    scoped.effect(
      () =>
        scoped.webServer.register({
          kind: 'exact',
          path: CHAT_ROUTE_PATH,
          handler: (request, response) => {
            handleChat(request, response);
          },
        }),
      'mooc-admin: chat route',
    );
    scoped.effect(
      () =>
        scoped.webServer.register({
          kind: 'exact',
          path: DEBUG_ROUTE_PATH,
          handler: (request, response) => {
            handleDebug(request, response);
          },
        }),
      'mooc-admin: debug route',
    );
  });
}

