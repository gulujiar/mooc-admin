import { gunzipSync, gzipSync, strFromU8, strToU8 } from 'fflate';

// Premiere's native format is private. This adapter deliberately reuses a
// user-supplied project for the SAME course, retaining its media and effects.
// It does not manufacture importer metadata or pretend to support new assets.
const TICKS = 254016000000n;
const PRIVATE_TYPES = new Set(['VideoClipTrackItem', 'AudioClipTrackItem', 'SubClip', 'VideoClip', 'AudioClip',
  'VideoComponentChain', 'AudioComponentChain', 'VideoFilterComponent', 'AudioFilterComponent',
  'VideoComponentParam', 'PointComponentParam', 'ArbVideoComponentParam', 'AudioComponentParam', 'SecondaryContent']);
const children = (e: Element, tag: string) => Array.from(e.children).filter(n => n.tagName === tag);
const one = (e: Element, path: string): Element => {
  let n: Element | undefined = e;
  for (const part of path.split('/')) n = n && children(n, part)[0];
  if (!n) throw new Error(`PR 模板结构不支持：缺少 ${path}。`);
  return n;
};
const optional = (e: Element, path: string) => { try { return one(e, path); } catch { return undefined; } };
const value = (e: Element, path: string) => one(e, path).textContent ?? '';
const set = (e: Element, path: string, text: string) => { one(e, path).textContent = text; };
const add = (e: Element, tag: string, text?: string) => {
  const n = e.ownerDocument.createElement(tag); if (text !== undefined) n.textContent = text; e.appendChild(n); return n;
};
const uuid = () => crypto.randomUUID();
function parse(text: string, root: string) {
  const d = new DOMParser().parseFromString(text, 'application/xml');
  if (d.querySelector('parsererror') || d.documentElement.tagName !== root) throw new Error(`文件不是有效的 ${root} 工程。`);
  return d;
}
function normalizedPath(s: string) {
  let p = s.trim();
  if (/^file:\/\//i.test(p)) {
    const u = new URL(p);
    p = (u.hostname && u.hostname !== 'localhost' ? `//${u.hostname}` : '') + decodeURIComponent(u.pathname);
    if (/^\/[a-z]:/i.test(p)) p = p.slice(1);
  }
  return p.replace(/^\\\\\?\\/, '').replace(/\\/g, '/').toLowerCase();
}
function rate(e: Element) {
  const base = Number(value(e, 'rate/timebase'));
  if (!Number.isSafeInteger(base) || base < 1) throw new Error('时间线帧率无效。');
  return { numerator: BigInt(base * (value(e, 'rate/ntsc').toUpperCase() === 'TRUE' ? 1000 : 1)),
    denominator: value(e, 'rate/ntsc').toUpperCase() === 'TRUE' ? 1001n : 1n };
}
function ticks(frame: string, fps: ReturnType<typeof rate>) {
  if (!/^-?\d+$/.test(frame)) throw new Error(`时间线帧数无效：${frame}`);
  const numerator = BigInt(frame) * TICKS * fps.denominator;
  return ((numerator + fps.numerator / 2n) / fps.numerator).toString();
}

export interface NativePremiereResult {
  bytes: Uint8Array;
  report: { sequence: string; videoTracks: number; audioTracks: number; videoClips: number; audioClips: number;
    markers: number; durationTicks: string; mode: 'same-course-template'; effects: 'preserved-from-template';
    keyedVideoClips: number; maskedVideoClips: number; appliedCameraEffectClips: number;
    cameraEffectPresets: { videoTrack: number; sourceItem: string; masks: number }[] };
}
export interface NativePremiereOptions { unifyCameraEffects?: boolean }

/** Export native .prproj, with a same-course, same-track-layout PR template. */
export function exportNativePremiere(xmeml: string, template: Uint8Array, options: NativePremiereOptions = {}): NativePremiereResult {
  if (template.byteLength > 32 * 1024 * 1024) throw new Error('请选择小于 32 MB 的单课程 PR 模板。');
  let raw: string;
  try { raw = strFromU8(template[0] === 0x1f && template[1] === 0x8b ? gunzipSync(template) : template); }
  catch { throw new Error('PR 工程解压失败，请选择完整的 .prproj 文件。'); }
  const doc = parse(raw, 'PremiereData'), root = doc.documentElement;
  const source = parse(xmeml, 'xmeml');
  const sequences = children(root, 'Sequence');
  if (sequences.length !== 1 || children(source.documentElement, 'sequence').length !== 1)
    throw new Error('原生导出暂只支持单序列课程模板。');
  const seq = sequences[0]!, xs = one(source.documentElement, 'sequence'), fps = rate(xs);
  if (xs.querySelector('transitionitem, clipitem > sequence')) throw new Error('当前时间线包含不支持的转场或嵌套。');
  const objects = Array.from(root.children);
  const byId = new Map(objects.filter(e => e.hasAttribute('ObjectID')).map(e => [e.getAttribute('ObjectID')!, e]));
  const byUid = new Map(objects.filter(e => e.hasAttribute('ObjectUID')).map(e => [e.getAttribute('ObjectUID')!, e]));
  const identified = objects.filter(e => e.hasAttribute('ObjectID') || e.hasAttribute('ObjectUID'));
  if (byId.size + byUid.size !== identified.length) throw new Error('PR 模板包含重复的顶层对象标识。');
  const ref = (e: Element) => {
    const n = e.hasAttribute('ObjectRef') ? byId.get(e.getAttribute('ObjectRef')!) : byUid.get(e.getAttribute('ObjectURef')!);
    if (!n) throw new Error('PR 模板存在断开的对象引用。'); return n;
  };
  const groupRefs = children(one(seq, 'TrackGroups'), 'TrackGroup').map(e => ref(one(e, 'Second')));
  const videoGroup = groupRefs.find(e => e.tagName === 'VideoTrackGroup');
  const audioGroup = groupRefs.find(e => e.tagName === 'AudioTrackGroup');
  if (!videoGroup || !audioGroup) throw new Error('PR 模板缺少音视频轨道组。');
  if (value(videoGroup, 'TrackGroup/FrameRate') !== ticks('1', fps)) throw new Error('PR 模板帧率与当前课程不同。');
  const nativeRect = value(videoGroup, 'FrameRect').split(',').map(Number);
  const sample = one(xs, 'media/video/format/samplecharacteristics');
  if (nativeRect[2] !== Number(value(sample, 'width')) || nativeRect[3] !== Number(value(sample, 'height')))
    throw new Error('PR 模板画面尺寸与当前课程不同。');
  const files = new Map(Array.from(source.querySelectorAll('file[id]')).filter(e => optional(e, 'pathurl'))
    .map(e => [e.getAttribute('id')!, e]));
  const mediaOfNative = (item: Element) => {
    const sub = ref(one(item, 'ClipTrackItem/SubClip'));
    const clip = ref(one(sub, 'Clip'));
    const mediaSource = ref(one(clip, 'Clip/Source'));
    if (!['VideoMediaSource', 'AudioMediaSource'].includes(mediaSource.tagName))
      throw new Error('PR 模板包含嵌套或不支持的素材源，请使用展开图层的工程。');
    return ref(one(mediaSource, 'MediaSource/Media'));
  };
  const pathOfNative = (item: Element) => normalizedPath(value(mediaOfNative(item), 'FilePath'));
  type EffectInfo = { chain: Element; keyed: boolean; masks: number; stationary: boolean; geometry: string; signature: string };
  const effectCache = new Map<Element, EffectInfo>();
  const effectInfo = (item: Element): EffectInfo => {
    const cached = effectCache.get(item); if (cached) return cached;
    const chain = ref(one(item, 'ClipTrackItem/ComponentOwner/Components'));
    const graph: Element[] = [], seen = new Set<Element>();
    const visit = (node: Element) => {
      if (seen.has(node)) return; seen.add(node); graph.push(node);
      for (const link of node.querySelectorAll('[ObjectRef]')) visit(ref(link));
    };
    visit(chain);
    const graphIndex = new Map(graph.map((node, i) => [node.getAttribute('ObjectID')!, i]));
    const signature = graph.map(node => {
      const copy = node.cloneNode(true) as Element; copy.removeAttribute('ObjectID');
      // Active effect/parameter selection is UI state, not a preset setting.
      optional(copy, 'ComponentChain/Node')?.remove();
      optional(copy, 'Component/ID')?.remove();
      // Compare Motion's explicit parameters, while still copying the chosen
      // prototype's opaque native data verbatim into each exported instance.
      if (optional(copy, 'MatchName')?.textContent === 'AE.ADBE Motion') optional(copy, 'PremiereFilterPrivateData')?.remove();
      for (const n of [copy, ...copy.querySelectorAll('*')]) {
        n.removeAttribute('BinaryHash');
        if (n.hasAttribute('ObjectRef')) n.setAttribute('ObjectRef', String(graphIndex.get(n.getAttribute('ObjectRef')!)));
        for (const child of [...n.childNodes]) if (child.nodeType === 3) {
          if (!child.textContent?.trim()) child.remove(); else child.textContent = child.textContent.trim();
        }
      }
      return new XMLSerializer().serializeToString(copy);
    }).join('');
    const streamRef = optional(mediaOfNative(item), 'VideoStream');
    const stream = streamRef && ref(streamRef);
    const geometry = `${stream ? value(stream, 'FrameRect') : optional(item, 'FrameRect')?.textContent ?? ''}|${optional(item, 'PixelAspectRatio')?.textContent ?? '1,1'}`;
    const info: EffectInfo = { chain, geometry, signature,
      keyed: graph.some(n => optional(n, 'MatchName')?.textContent === 'AE.ADBE Ultra Key' && optional(n, 'Component/Bypass')?.textContent !== 'true'),
      masks: graph.filter(n => optional(n, 'MatchName')?.textContent === 'AE.ADBE AEMask').length,
      stationary: graph.every(n => PRIVATE_TYPES.has(n.tagName) && ![...n.querySelectorAll('IsTimeVarying')].some(v => /^(true|1)$/i.test(v.textContent ?? '')) &&
        ![...n.querySelectorAll('Keyframes')].some(v => v.children.length || v.textContent?.trim())) };
    effectCache.set(item, info); return info;
  };
  type Work = { nativeTrack: Element; xmlTrack: Element; kind: 'video' | 'audio'; pool: Map<string, Element[]>; presets: Map<string, Element> };
  const work: Work[] = [];
  const cameraEffectPresets: NativePremiereResult['report']['cameraEffectPresets'] = [];
  for (const [kind, group] of [['video', videoGroup], ['audio', audioGroup]] as const) {
    const nativeTracks = children(one(group, 'TrackGroup/Tracks'), 'Track').map(ref);
    const xmlTracks = children(one(xs, `media/${kind}`), 'track');
    if (nativeTracks.length !== xmlTracks.length) throw new Error(`PR 模板的${kind === 'video' ? '视频' : '音频'}轨道数与当前课程不同，请先导入本课程 XML 保存一次。`);
    nativeTracks.forEach((nativeTrack, i) => {
      const pool = new Map<string, Element[]>();
      const trackItems = optional(nativeTrack, 'ClipTrack/ClipItems/TrackItems');
      for (const entry of trackItems ? children(trackItems, 'TrackItem') : []) {
        const item = ref(entry), path = pathOfNative(item);
        pool.set(path, [...pool.get(path) ?? [], item]);
      }
      if (optional(nativeTrack, 'ClipTrack/TransitionItems/TrackItems')) throw new Error('PR 模板含轨道转场，暂不支持重排。');
      const presets = new Map<string, Element>();
      if (kind === 'video' && options.unifyCameraEffects !== false) {
        const candidates = [...pool.values()].flat().filter(item => { const info = effectInfo(item); return info.keyed && info.stationary; });
        for (const geometry of new Set(candidates.map(item => effectInfo(item).geometry))) {
          const matching = candidates.filter(item => effectInfo(item).geometry === geometry);
          const masks = Math.max(...matching.map(item => effectInfo(item).masks));
          const best = matching.filter(item => effectInfo(item).masks === masks);
          if (new Set(best.map(item => effectInfo(item).signature)).size !== 1)
            throw new Error(`V${i + 1} 有多套不同的人物效果，无法自动选择统一设置。请统一模板设置，或关闭“按机位复用用户 PR 效果”。`);
          presets.set(geometry, best[0]!);
          cameraEffectPresets.push({ videoTrack: i + 1, sourceItem: best[0]!.getAttribute('ObjectID')!, masks });
        }
      }
      work.push({ nativeTrack, xmlTrack: xmlTracks[i]!, kind, pool, presets });
    });
  }
  // Fail before changing anything when the asset library or layout differs.
  const missing = new Set<string>();
  const fileFor = (c: Element) => {
    const file = files.get(one(c, 'file').getAttribute('id')!);
    if (!file) throw new Error('时间线存在未定义的素材文件。'); return file;
  };
  for (const w of work) for (const c of children(w.xmlTrack, 'clipitem')) {
    if (!w.pool.has(normalizedPath(value(fileFor(c), 'pathurl')))) missing.add(value(c, 'name'));
  }
  if (missing.size) throw new Error(`PR 模板未包含当前轨道所需素材：${[...missing].slice(0, 4).join('、')}。请先把本课程 XML 导入 PR 并保存为模板。`);
  let nextId = Math.max(...[...byId.keys()].map(Number)) + 1;
  // Stage new objects off-document so creating thousands of effect parameters
  // does not repeatedly invalidate the project's live DOM collections.
  const pendingObjects = doc.createDocumentFragment();
  const appendObject = (n: Element) => { n.setAttribute('ObjectID', String(nextId++)); pendingObjects.appendChild(n); return n; };
  const clonePrivate = (prototype: Element, copies = new Map<string, Element>(), chainOverride?: Element): Element => {
    if (!PRIVATE_TYPES.has(prototype.tagName)) return prototype;
    const id = prototype.getAttribute('ObjectID')!;
    if (copies.has(id)) return copies.get(id)!;
    const copy = appendObject(prototype.cloneNode(true) as Element); copies.set(id, copy);
    const componentSlot = prototype.tagName === 'VideoClipTrackItem' ? one(copy, 'ClipTrackItem/ComponentOwner/Components') : undefined;
    for (const e of [copy, ...Array.from(copy.querySelectorAll('*'))]) {
      if (e.hasAttribute('ObjectRef')) {
        const target = e === componentSlot && chainOverride ? chainOverride : byId.get(e.getAttribute('ObjectRef')!);
        if (!target) throw new Error('PR 模板存在断开的组件引用。');
        if (PRIVATE_TYPES.has(target.tagName)) e.setAttribute('ObjectRef', clonePrivate(target, copies).getAttribute('ObjectID')!);
      }
      if (['ClipID', 'ID'].includes(e.tagName) && /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(e.textContent ?? '')) e.textContent = uuid();
    }
    return copy;
  };
  const generated = new Map<string, Element>();
  let videoClips = 0, audioClips = 0;
  let keyedVideoClips = 0, maskedVideoClips = 0, appliedCameraEffectClips = 0;
  for (const w of work) {
    const clipItems = one(w.nativeTrack, 'ClipTrack/ClipItems');
    const entries = optional(clipItems, 'TrackItems') ?? add(clipItems, 'TrackItems');
    entries.setAttribute('Version', '1'); entries.replaceChildren();
    for (const [i, c] of children(w.xmlTrack, 'clipitem').entries()) {
      const file = fileFor(c), pool = w.pool.get(normalizedPath(value(file, 'pathurl')))!;
      const start = ticks(value(c, 'start'), fps), end = ticks(value(c, 'end'), fps);
      if (BigInt(end) <= BigInt(start)) throw new Error('时间线片段时长无效。');
      const prototype = pool.reduce((a, b) => Math.abs(Number(value(a, 'ClipTrackItem/TrackItem/Start')) - Number(start)) <=
        Math.abs(Number(value(b, 'ClipTrackItem/TrackItem/Start')) - Number(start)) ? a : b);
      let chosenEffects: EffectInfo | undefined;
      let chainOverride: Element | undefined;
      if (w.kind === 'video') {
        chosenEffects = effectInfo(prototype);
        if (chosenEffects.stationary && pool.some(item => effectInfo(item).keyed)) {
          const preset = w.presets.get(chosenEffects.geometry);
          if (preset) { chosenEffects = effectInfo(preset); chainOverride = chosenEffects.chain; appliedCameraEffectClips++; }
        }
        if (chosenEffects.keyed) keyedVideoClips++;
        if (chosenEffects.masks) maskedVideoClips++;
      }
      const copies = new Map<string, Element>(), item = clonePrivate(prototype, copies, chainOverride);
      for (const copy of copies.values()) generated.set(copy.getAttribute('ObjectID')!, copy);
      set(item, 'ClipTrackItem/TrackItem/Start', start); set(item, 'ClipTrackItem/TrackItem/End', end);
      const owner = one(item, 'ClipTrackItem'); optional(owner, 'IsMuted')?.remove();
      if (optional(c, 'enabled')?.textContent?.toUpperCase() === 'FALSE') add(owner, 'IsMuted', 'true');
      const sub = generated.get(one(owner, 'SubClip').getAttribute('ObjectRef')!)!;
      const clip = generated.get(one(sub, 'Clip').getAttribute('ObjectRef')!)!;
      // Source in/out are native-source frames, NOT sequence frames. This also
      // avoids the differing-rate interpretation seen in imported XMEML clips.
      const sourceRate = optional(c, 'stillframe')?.textContent === 'TRUE' ? fps : rate(c);
      if (Number(value(c, 'in')) < 0 || Number(value(c, 'out')) <= Number(value(c, 'in'))) throw new Error('素材入出点无效。');
      set(clip, 'Clip/InPoint', ticks(value(c, 'in'), sourceRate));
      set(clip, 'Clip/OutPoint', ticks(value(c, 'out'), sourceRate));
      set(sub, 'Name', value(c, 'name'));
      const entry = add(entries, 'TrackItem'); entry.setAttribute('Index', String(i)); entry.setAttribute('ObjectRef', item.getAttribute('ObjectID')!);
      if (w.kind === 'video') videoClips++; else audioClips++;
    }
  }
  const markerContainer = ref(one(seq, 'MarkerOwner/Markers'));
  const oldMarkerList = optional(markerContainer, 'Markers');
  const markerPrototype = oldMarkerList && children(oldMarkerList, 'Marker')[0];
  const markerObject = markerPrototype ? ref(one(markerPrototype, 'Second')) : children(root, 'Marker')[0];
  const xmlMarkers = children(xs, 'marker');
  if (xmlMarkers.length && !markerObject) throw new Error('PR 模板缺少序列标记原型。');
  const list = oldMarkerList ?? add(markerContainer, 'Markers'); list.setAttribute('Version', '1'); list.replaceChildren();
  for (const [i, m] of xmlMarkers.entries()) {
    const markerId = uuid(), n = appendObject(markerObject!.cloneNode(true) as Element);
    set(n, 'DVAMarker', JSON.stringify({ DVAMarker: { mComment: optional(m, 'comment')?.textContent ?? '',
      mDuration: { ticks: Number(ticks(String(Number(value(m, 'out')) - Number(value(m, 'in'))), fps)) }, mMarkerID: markerId,
      mName: optional(m, 'name')?.textContent ?? '', mStartTime: { ticks: Number(ticks(value(m, 'in'), fps)) }, mType: 'Comment' } }));
    const entry = add(list, 'Marker'); entry.setAttribute('Version', '1'); entry.setAttribute('Index', String(i));
    add(entry, 'First', markerId); add(entry, 'Second').setAttribute('ObjectRef', n.getAttribute('ObjectID')!);
  }
  const name = value(xs, 'name'), oldName = value(seq, 'Name'), durationTicks = ticks(value(xs, 'duration'), fps);
  set(seq, 'Name', name);
  for (const e of root.querySelectorAll('ClipProjectItem > ProjectItem > Name, MasterClip > Name')) if (e.textContent === oldName) e.textContent = name;
  const props = one(seq, 'Node/Properties');
  for (const key of ['MZ.EditLine', 'Monitor.ProgramZoomIn']) if (optional(props, key)) set(props, key, '0');
  if (optional(props, 'Monitor.ProgramZoomOut')) set(props, 'Monitor.ProgramZoomOut', durationTicks);
  // Retain original objects as well: unknown native UI/metadata references
  // may still use them. The sequence tracks only reference the new instances.
  root.appendChild(pendingObjects);
  const serialized = '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(root);
  return { bytes: gzipSync(strToU8(serialized)), report: { sequence: name, videoTracks: work.filter(w => w.kind === 'video').length,
    audioTracks: work.filter(w => w.kind === 'audio').length, videoClips, audioClips, markers: xmlMarkers.length,
    durationTicks, mode: 'same-course-template', effects: 'preserved-from-template', keyedVideoClips, maskedVideoClips,
    appliedCameraEffectClips, cameraEffectPresets } };
}
