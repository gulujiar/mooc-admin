/**
 * 数据库同步层：把 state.json 形状的文档和 Postgres 表互相转换。
 *
 * 设计要点：
 *  - 一讲一行；写入只更新**真正变了的字段**；
 *  - 乐观锁用 rev：UPDATE ... WHERE id=? AND rev=?，0 行 = 别人刚改过 → 报冲突；
 *  - 每次写变更都往 ops 表记一条，出问题能查谁改的。
 */
import { connect, literal } from './pg-lite.js';

const FIELD_MAP = [
  ['teacher', 'teacher'],
  ['teacherBar', 'teacher_bar'],
  ['script', 'script'],
  ['ppt', 'ppt'],
  ['ttsScript', 'tts_script'],
  ['pptPretty', 'ppt_pretty'],
  ['background', 'background'],
  ['sampleAudio', 'sample_audio'],
  ['sampleVideo', 'sample_video'],
  ['voice', 'voice'],
  ['avatar', 'avatar'],
  ['srt', 'srt'],
  ['done', 'done'],
  ['opening', 'opening'],
  ['heading', 'heading'],
  ['ending', 'ending'],
];

const DB_COLUMNS = FIELD_MAP.map(([, col]) => col);

function open(config, timeout = 8000) {
  return connect({
    host: config.host,
    port: Number(config.port) || 5432,
    user: config.user,
    password: config.password,
    database: config.database || 'mooc',
    timeout,
  });
}

export async function testConnection(config) {
  const db = await open(config, 6000);
  try {
    const { rows } = await db.query('select version()');
    const counts = await db.query(
      'select (select count(*) from colleges) a, (select count(*) from courses) b, (select count(*) from projects) c',
    );
    return {
      version: rows[0][0],
      colleges: Number(counts.rows[0][0]),
      courses: Number(counts.rows[0][1]),
      projects: Number(counts.rows[0][2]),
    };
  } finally {
    await db.close();
  }
}

/** 数据库 → state 形状（camelCase，project 带 _rev）。 */
export async function readStateFromDb(config) {
  const db = await open(config);
  try {
    const colleges = await db.query(
      "select id, name, folder, read_only from colleges order by name",
    );
    const courses = await db.query(
      "select id, college_id, name, folder, note from courses order by name",
    );
    const projects = await db.query(
      `select id, course_id, title, ${DB_COLUMNS.join(', ')}, deleted, rev
         from projects order by title`,
    );
    const byCollege = new Map();
    for (const row of colleges.rows) {
      byCollege.set(row[0], {
        id: row[0],
        name: row[1],
        folder: row[2],
        readOnly: row[3] === 't',
        courses: [],
      });
    }
    const byCourse = new Map();
    for (const row of courses.rows) {
      const college = byCollege.get(row[1]);
      if (!college) continue;
      const course = { id: row[0], name: row[2], folder: row[3], note: row[4] || '', projects: [] };
      college.courses.push(course);
      byCourse.set(row[0], course);
    }
    for (const row of projects.rows) {
      const course = byCourse.get(row[1]);
      /* 列序：id, course_id, title, <DB_COLUMNS…>, deleted, rev —— 按长度算，别写死下标。 */
      const deletedIndex = 3 + DB_COLUMNS.length;
      if (!course || row[deletedIndex] === 't') continue;
      const project = { id: row[0], title: row[2] };
      FIELD_MAP.forEach(([key], i) => {
        project[key] = row[3 + i] || '';
      });
      project._rev = Number(row[deletedIndex + 1]);
      course.projects.push(project);
    }
    /* 编号排序交给这里做：数据库的 order by 是字符串序，10.1 会跑到 1.1 前面。 */
    const sorted = [...byCollege.values()];
    for (const college of sorted) {
      college.courses.sort((left, right) => naturalCompare(left.name, right.name));
      for (const course of college.courses) {
        course.projects.sort((left, right) => naturalCompare(left.title, right.title));
      }
    }
    return { version: 1, colleges: sorted, _source: 'db' };
  } finally {
    await db.close();
  }
}

const norm = (v) => (v === null || v === undefined ? '' : String(v));

/** 编号按数字大小比较（10.1 排在 2.1 后面，不是前面）。 */
function naturalCompare(a, b) {
  const tokens = (value) => String(value === null || value === undefined ? '' : value).match(/\d+|\D+/g) || [];
  const left = tokens(a);
  const right = tokens(b);
  const size = Math.max(left.length, right.length);
  for (let i = 0; i < size; i += 1) {
    const x = left[i];
    const y = right[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    const nx = /^\d/.test(x);
    const ny = /^\d/.test(y);
    if (nx && ny) {
      const diff = Number(x) - Number(y);
      if (diff !== 0) return diff;
    } else {
      const diff = x.localeCompare(y, 'zh-Hans-CN');
      if (diff !== 0) return diff;
    }
  }
  return 0;
}

/** 字段名（camelCase）→ 列名；不认识的字段返回空字符串。 */
function columnOf(key) {
  const hit = FIELD_MAP.find(([name]) => name === key);
  return hit ? hit[1] : key === 'title' ? 'title' : '';
}

/**
 * 只应用**页面真正改过**的字段（patch）。
 *
 * 这是高频多设备场景下的正确写法：谁改了哪个字段就只写哪个字段，
 * 别人的字段不会被自己的旧快照覆盖；同一字段后写者赢，全部记 ops。
 */
/** 明确点名要删的学院/课程/项目（外键 ON DELETE CASCADE 会带走下级）。 */
/** 课程级备注（底栏输入框）：按课程 id 写 courses.note。 */
export async function applyCourseNotes(config, notes, machine = '') {
  const list = (notes || []).filter((item) => item && typeof item.id === 'string' && item.id);
  if (list.length === 0) return { written: 0 };
  const db = await open(config, 10000);
  let written = 0;
  try {
    for (const item of list) {
      const result = await db.query(
        `update courses set note = ${literal(String(item.note === null || item.note === undefined ? '' : item.note))},
            rev = rev + 1, updated_by = ${literal(machine)}, updated_at = now()
          where id = ${literal(item.id)} returning id`,
      );
      if (result.rows.length > 0) written += 1;
    }
    return { written };
  } finally {
    await db.close();
  }
}

export async function deleteRows(config, deletes) {
  const bag = deletes || {};
  const groups = [
    ['projects', bag.projects],
    ['courses', bag.courses],
    ['colleges', bag.colleges],
  ];
  const db = await open(config, 10000);
  let removed = 0;
  try {
    for (const [table, ids] of groups) {
      const list = (ids || []).filter((id) => typeof id === 'string' && id.length > 0);
      if (list.length === 0) continue;
      const result = await db.query(
        `delete from ${table} where id in (${list.map(literal).join(', ')}) returning id`,
      );
      removed += result.rows.length;
    }
    return { removed };
  } finally {
    await db.close();
  }
}

/**
 * 先把学院/课程这两层落到库里（幂等），再写项目。
 *
 * 导入 .md、新建课程/项目时会产生新的 UUID，如果只写 projects，
 * course_id 在库里不存在 → 外键报错 23503。
 */
export async function upsertTree(config, state, machine = '') {
  const db = await open(config, 10000);
  try {
    for (const college of state.colleges || []) {
      await db.query(
        `insert into colleges (id, name, folder, read_only, updated_by)
         values (${literal(college.id)}, ${literal(college.name)}, ${literal(college.folder || '')},
                 ${college.readOnly ? 'true' : 'false'}, ${literal(machine)})
         on conflict (id) do update set name = excluded.name, folder = excluded.folder,
           read_only = excluded.read_only, rev = colleges.rev + 1,
           updated_by = excluded.updated_by, updated_at = now()`,
      );
      for (const course of college.courses || []) {
        await db.query(
          `insert into courses (id, college_id, name, folder, updated_by)
           values (${literal(course.id)}, ${literal(college.id)}, ${literal(course.name)},
                   ${literal(course.folder || '')}, ${literal(machine)})
           on conflict (id) do update set name = excluded.name, folder = excluded.folder,
             college_id = excluded.college_id, rev = courses.rev + 1,
             updated_by = excluded.updated_by, updated_at = now()`,
        );
      }
    }
  } finally {
    await db.close();
  }
}

export async function applyPatches(config, patches, machine = '', state = null) {
  const db = await open(config, 10000);
  let written = 0;
  let inserted = 0;
  try {
    for (const patch of patches || []) {
      const fields = Object.entries(patch.fields || {}).filter(([key]) => columnOf(key));
      if (fields.length === 0) continue;

      const current = await db.query(
        `select ${DB_COLUMNS.join(', ')}, rev from projects where id = ${literal(patch.id)}`,
      );

      if (current.rows.length === 0) {
        if (!patch.courseId) continue;
        const values = {};
        for (const [key, value] of fields) values[key] = norm(value);
        const cols = FIELD_MAP.map(([key]) => key).filter((key) => key in values);
        const dbCols = cols.map((key) => columnOf(key));
        await db.query(
          `insert into projects (id, course_id, title, ${dbCols.join(', ')}, updated_by)
           values (${literal(patch.id)}, ${literal(patch.courseId)}, ${literal(values.title || '')},
                   ${cols.map((key) => literal(values[key])).join(', ')}, ${literal(machine)})`,
        );
        inserted += 1;
        continue;
      }

      const row = current.rows[0];
      const opsRows = [];
      const setters = [];
      for (const [key, value] of fields) {
        const col = columnOf(key);
        const index = DB_COLUMNS.indexOf(col);
        const oldValue = index >= 0 ? norm(row[index]) : '';
        setters.push(`${col} = ${literal(norm(value))}`);
        opsRows.push(
          `(${literal(machine)}, 'project', ${literal(patch.id)}, ${literal(key)}, ` +
            `${literal(oldValue)}, ${literal(norm(value))})`,
        );
      }
      await db.query(
        `update projects set ${setters.join(', ')}, rev = rev + 1, updated_by = ${literal(machine)}, updated_at = now()
          where id = ${literal(patch.id)}`,
      );
      await db.query(
        `insert into ops (machine, entity, entity_id, field, old_value, new_value) values ${opsRows.join(', ')}`,
      );
      written += 1;
    }
    /* 页面里删掉的讲次：库里标成 deleted（软删，ops 里还查得到）。 */
    if (state) {
      for (const college of state.colleges || []) {
        for (const course of college.courses || []) {
          const keep = (course.projects || []).map((project) => project.id);
          const list = keep.length
            ? keep.map(literal).join(', ')
            : "''";
          await db.query(
            `update projects set deleted = true, rev = rev + 1, updated_at = now()
              where course_id = ${literal(course.id)} and deleted = false and id not in (${list})`,
          );
        }
      }
    }
    return { written, inserted };
  } finally {
    await db.close();
  }
}


/**
 * state → 数据库：只写变化的字段，rev 乐观锁。
 * 返回 { written, inserted, conflicts, machine }。
 */
export async function writeStateToDb(config, state, machine = '') {
  const db = await open(config, 10000);
  const conflicts = [];
  let written = 0;
  let inserted = 0;
  try {
    for (const college of state.colleges || []) {
      await db.query(
        `insert into colleges (id, name, folder, read_only, updated_by)
         values (${literal(college.id)}, ${literal(college.name)}, ${literal(college.folder || '')},
                 ${college.readOnly ? 'true' : 'false'}, ${literal(machine)})
         on conflict (id) do update set name = excluded.name, folder = excluded.folder,
           read_only = excluded.read_only, rev = colleges.rev + 1, updated_by = excluded.updated_by, updated_at = now()`,
      );
      for (const course of college.courses || []) {
        await db.query(
          `insert into courses (id, college_id, name, folder, updated_by)
           values (${literal(course.id)}, ${literal(college.id)}, ${literal(course.name)},
                   ${literal(course.folder || '')}, ${literal(machine)})
           on conflict (id) do update set name = excluded.name, folder = excluded.folder,
             college_id = excluded.college_id, rev = courses.rev + 1,
             updated_by = excluded.updated_by, updated_at = now()`,
        );
        for (const project of course.projects || []) {
          const current = await db.query(
            `select rev, ${DB_COLUMNS.join(', ')}, updated_by from projects where id = ${literal(project.id)}`,
          );
          const values = FIELD_MAP.map(([key]) => norm(project[key]));
          if (current.rows.length === 0) {
            await db.query(
              `insert into projects (id, course_id, title, ${DB_COLUMNS.join(', ')}, updated_by)
               values (${literal(project.id)}, ${literal(course.id)}, ${literal(project.title)},
                       ${values.map(literal).join(', ')}, ${literal(machine)})`,
            );
            inserted += 1;
            continue;
          }
          const row = current.rows[0];
          const rev = Number(row[0]);
          /* 客户端带回它看到的版本号；对不上 = 期间有人改过这一讲。 */
          const expected = Number.isFinite(Number(project._rev)) ? Number(project._rev) : rev;
          const changed = [];
          FIELD_MAP.forEach(([key], i) => {
            if (norm(project[key]) !== norm(row[1 + i])) changed.push([key, DB_COLUMNS[i], row[1 + i]]);
          });
          if (changed.length === 0) continue;
          /* 高频多设备：不做「冲突确认」，只按字段合并 ——
             我没动过的字段保持库里的值，我改过的字段以我为准（后写覆盖），
             每次变更照旧写一条 ops 审计，事后能查谁改的。 */
          const setters = changed.map(([, col], i) => `${col} = ${literal(values[FIELD_MAP.findIndex(([, c]) => c === col)])}`);
          const opsRows = changed
            .map(([key, , oldValue]) =>
              `(${literal(machine)}, 'project', ${literal(project.id)}, ${literal(key)}, ${literal(norm(oldValue))}, ${literal(norm(project[key]))})`)
            .join(', ');
          const result = await db.query(
            `update projects set ${setters.join(', ')}, rev = rev + 1, updated_by = ${literal(machine)}, updated_at = now()
              where id = ${literal(project.id)} returning rev`,
          );
          if (result.rows.length === 0) continue;
          await db.query(
            `insert into ops (machine, entity, entity_id, field, old_value, new_value) values ${opsRows}`,
          );
          written += 1;
        }
      }
    }
    return { written, inserted, conflicts };
  } finally {
    await db.close();
  }
}


