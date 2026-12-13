/**
 * 极简 PostgreSQL 客户端（只用 node:net / node:crypto，不引入第三方依赖）。
 *
 * 只覆盖这个插件需要的：Startup、SCRAM-SHA-256 / MD5 认证、简单查询协议。
 * 查询参数一律由调用方拼成字面量（l() 负责转义），避免依赖扩展协议。
 */
import net from 'node:net';
import crypto from 'node:crypto';

const PROTOCOL = 196608;

export function literal(value) {
  if (value === null || value === undefined) return 'NULL';
  return "'" + String(value).replace(/'/g, "''") + "'";
}

export function connect({ host, port = 5432, user, password, database, timeout = 10000 }) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port });
    const state = { buf: Buffer.alloc(0), socket, closed: false };
    socket.setTimeout(timeout);
    socket.on('timeout', () => {
      socket.destroy();
      reject(new Error('连接超时'));
    });
    socket.on('error', (error) => {
      if (!state.closed) reject(error);
    });
    socket.once('connect', async () => {
      try {
        await startup(state, { user, password, database });
        resolve(makeClient(state));
      } catch (error) {
        socket.destroy();
        reject(error);
      }
    });
  });
}

function readExact(state, n) {
  return new Promise((resolve, reject) => {
    const tryTake = () => {
      if (state.buf.length >= n) {
        const out = state.buf.subarray(0, n);
        state.buf = state.buf.subarray(n);
        resolve(Buffer.from(out));
        return true;
      }
      return false;
    };
    if (tryTake()) return;
    const onData = (chunk) => {
      state.buf = Buffer.concat([state.buf, chunk]);
      if (tryTake()) {
        state.socket.off('data', onData);
        state.socket.off('error', onError);
      }
    };
    const onError = (error) => {
      state.socket.off('data', onData);
      reject(error);
    };
    state.socket.on('data', onData);
    state.socket.once('error', onError);
  });
}

async function readMessage(state) {
  const head = await readExact(state, 5);
  const kind = head.subarray(0, 1).toString();
  const length = head.readUInt32BE(1);
  const body = length > 4 ? await readExact(state, length - 4) : Buffer.alloc(0);
  return { kind, body };
}

function send(state, kind, body) {
  const head = Buffer.alloc(5);
  head.write(kind, 0, 'latin1');
  head.writeUInt32BE(body.length + 4, 1);
  state.socket.write(Buffer.concat([head, body]));
}

function errorText(body) {
  const fields = {};
  let i = 0;
  while (i < body.length && body[i] !== 0) {
    const code = String.fromCharCode(body[i]);
    const end = body.indexOf(0, i + 1);
    fields[code] = body.subarray(i + 1, end < 0 ? body.length : end).toString('utf8');
    i = end < 0 ? body.length : end + 1;
  }
  return `${fields.M || '?'} (${fields.C || '?'})`;
}

async function startup(state, { user, password, database }) {
  const parts = [
    Buffer.from('user\0', 'utf8'), Buffer.from(user, 'utf8'), Buffer.from([0]),
    Buffer.from('database\0', 'utf8'), Buffer.from(database, 'utf8'), Buffer.from([0]),
    Buffer.from('client_encoding\0UTF8\0application_name\0mooc-admin\0', 'utf8'),
    Buffer.from([0]),
  ];
  const params = Buffer.concat(parts);
  const head = Buffer.alloc(8);
  head.writeUInt32BE(params.length + 8, 0);
  head.writeUInt32BE(PROTOCOL, 4);
  state.socket.write(Buffer.concat([head, params]));

  for (;;) {
    const { kind, body } = await readMessage(state);
    if (kind === 'E') throw new Error(errorText(body));
    if (kind === 'R') {
      const code = body.readUInt32BE(0);
      if (code === 0) continue;
      if (code === 5) {
        const salt = body.subarray(4, 8);
        const inner = crypto.createHash('md5').update(password + user).digest('hex');
        const outer = crypto.createHash('md5').update(Buffer.from(inner + Buffer.from(salt).toString('latin1'))).digest('hex');
        send(state, 'p', Buffer.concat([Buffer.from('md5' + outer + '\0', 'latin1')]));
        continue;
      }
      if (code === 10) {
        await scram(state, password);
        continue;
      }
      if (code === 11 || code === 12) continue;
      throw new Error('不支持的认证方式 ' + code);
    }
    if (kind === 'Z') return;
  }
}

async function scram(state, password) {
  const nonce = crypto.randomBytes(18).toString('base64').replace(/[+/=]/g, '').slice(0, 22);
  const firstBare = `n=,r=${nonce}`;
  const first = `n,,${firstBare}`;
  const payload = Buffer.concat([
    Buffer.from('SCRAM-SHA-256\0', 'utf8'),
    (() => {
      const b = Buffer.alloc(4);
      b.writeUInt32BE(Buffer.byteLength(first), 0);
      return b;
    })(),
    Buffer.from(first, 'utf8'),
  ]);
  send(state, 'p', payload);

  const cont = await readMessage(state);
  if (cont.kind === 'E') throw new Error(errorText(cont.body));
  const serverFirst = cont.body.subarray(4).toString();
  const parts = {};
  for (const kv of serverFirst.split(',')) {
    const at = kv.indexOf('=');
    parts[kv.slice(0, at)] = kv.slice(at + 1);
  }
  const salt = Buffer.from(parts.s, 'base64');
  const salted = crypto.pbkdf2Sync(password, salt, parseInt(parts.i, 10), 32, 'sha256');
  const clientKey = crypto.createHmac('sha256', salted).update('Client Key').digest();
  const storedKey = crypto.createHash('sha256').update(clientKey).digest();
  const finalNoProof = `c=biws,r=${parts.r}`;
  const authMessage = `${firstBare},${serverFirst},${finalNoProof}`;
  const clientSig = crypto.createHmac('sha256', storedKey).update(authMessage).digest();
  const proof = Buffer.alloc(clientKey.length);
  for (let i = 0; i < clientKey.length; i += 1) proof[i] = clientKey[i] ^ clientSig[i];
  send(state, 'p', Buffer.from(`${finalNoProof},p=${proof.toString('base64')}`, 'utf8'));

  const fin = await readMessage(state);
  if (fin.kind === 'E') throw new Error(errorText(fin.body));
}

function makeClient(state) {
  const queue = [];
  let busy = false;

  const run = async (sql) => {
    send(state, 'Q', Buffer.concat([Buffer.from(sql, 'utf8'), Buffer.from([0])]));
    let cols = [];
    let rows = [];
    let error = null;
    for (;;) {
      const { kind, body } = await readMessage(state);
      if (kind === 'T') {
        const count = body.readUInt16BE(0);
        let pos = 2;
        cols = [];
        for (let i = 0; i < count; i += 1) {
          const end = body.indexOf(0, pos);
          cols.push(body.subarray(pos, end).toString('utf8'));
          pos = end + 1 + 18;
        }
        rows = [];
      } else if (kind === 'D') {
        const count = body.readUInt16BE(0);
        let pos = 2;
        const row = [];
        for (let i = 0; i < count; i += 1) {
          const len = body.readInt32BE(pos);
          pos += 4;
          if (len < 0) row.push(null);
          else {
            row.push(body.subarray(pos, pos + len).toString('utf8'));
            pos += len;
          }
        }
        rows.push(row);
      } else if (kind === 'E') {
        error = errorText(body);
      } else if (kind === 'Z') {
        if (error) throw new Error(error);
        return { cols, rows };
      }
    }
  };

  return {
    /** 串行执行，避免协议错位。 */
    query(sql) {
      return new Promise((resolve, reject) => {
        queue.push({ sql, resolve, reject });
        const next = () => {
          if (busy) return;
          const job = queue.shift();
          if (!job) return;
          busy = true;
          run(job.sql)
            .then(job.resolve, job.reject)
            .finally(() => {
              busy = false;
              next();
            });
        };
        next();
      });
    },
    async close() {
      state.closed = true;
      try {
        send(state, 'X', Buffer.alloc(0));
      } catch (_error) {
        /* 忽略 */
      }
      state.socket.end();
    },
  };
}
