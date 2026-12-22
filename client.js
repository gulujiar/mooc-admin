/**

/**

/**
 * Client half of the MOOC Management bundle.
 *
 * A row in the sidebar's global panel list ("慕课管理") and the `main` panel it
 * opens: a three-level manager — 学院 (college) → 课程 (course) → 项目 (project).
 *
 * Navigation and editing are split: the left tree only browses, the right pane
 * holds the content of the selected node (course list, project list, or the six
 * project fields). Renaming and deleting live only in a row's context menu.
 *
 * State is persisted by the Host half over `/mooc-admin/api/state`. When that
 * route is not mounted yet (the Host module is only imported at boot), the page
 * keeps working from browser storage and says so.
 */
window.__ModuleLoader__.load({
  id: '@local/mooc-admin',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const NS = 'mooc-admin';
    const PANEL_ID = 'mooc-admin';
    const TAB_KIND = 'mooc';
    const TAB_ID = '@local/mooc-admin';
    const API = '/mooc-admin/api/state';
    const MARK_API = '/mooc-admin/api/mark';
    const POLL_API = '/mooc-admin/api/poll';
    const CHAT_API = '/mooc-admin/api/chat';
    const DEBUG_API = '/mooc-admin/api/debug';
    const OPEN_API = '/mooc-admin/api/open';
    const ADOPT_API = '/mooc-admin/api/adopt';
    const PICK_API = '/mooc-admin/api/pick-md';
    const DB_API = '/mooc-admin/api/db';
    const EXPORT_API = '/mooc-admin/api/export-md';
    const DURATION_API = '/mooc-admin/api/durations';
    /* 首次打开对话框时的默认值（本机固定环境；换机器改这里或直接在框里改）。 */
    const DB_DEFAULTS = { host: '192.168.3.10', port: '5433', database: 'mooc', user: 'mooc' };
    const LOCAL_KEY = 'mooc-admin:state:v1';

    const zh = {
      nav: '慕课管理',
      subtitle: '学院 · 课程 · 项目 三级编排',
      treeHead: '学院',
      newCollege: '新建学院',
      newCourse: '新建课程',
      newProject: '新建项目',
      courseShort: '课程',
      projectShort: '项目',
      untitled: '未命名',
      emptyColleges: '还没有学院，点右上角「新建学院」开始。',
      emptyCourses: '这个学院还没有课程。',
      emptyProjects: '这个课程还没有项目。',
      detailEmpty: '从左侧选择学院、课程或项目',
      detailHint: '右键点左侧任意一项，可以重命名或删除。',
      rename: '重命名',
      delete: '删除',
      confirmDelete: '确认删除记录？',
      deletedNotice: '已删除记录，文件夹和素材未动',
      fTitle: '项目',
      fHeading: '标题',
      fOpening: '片头',
      fEnding: '片尾',
      fDone: '完成',
      doneOn: '已完成（再点取消）',
      doneOff: '标记为完成',
      fTeacher: '教师名',
      fTeacherBar: '人名条',
      fScript: '文稿',
      fPpt: 'PPT',
      fTtsScript: '数字人讲稿',
      fPptPretty: '美化PPT',
      fSrt: 'SRT',
      fAvatar: '数字人',
      fBackground: '机位底图',
      fSampleAudio: '采样声音',
      fSampleVideo: '采样视频',
      fVoice: '计算声音',
      saving: '保存中…',
      saved: '已保存',
      localNotice:
        '后端接口尚未挂载，改动暂存在本机浏览器缓存；重启一次应用后会自动改用配置文件保存。',
      loading: '正在加载…',
      namePlaceholder: '输入名称，回车确认',
      pathPlaceholder: '粘贴或输入路径',
      pathHint: '只需填路径；回车确定，留空表示清除。',
      folder: '文件夹',
      folderUnbound: '未绑定文件夹',
      productionFolder: '制作内容',
      productionUnbound: '未绑定制作内容',
      folderHint: '填路径，或用「浏览」选文件夹；留空表示取消绑定。',
      markLine: '记录文件',
      refresh: '刷新',
      refreshHint: '检查共享文件夹里有没有别人的更新',
      upToDate: '已是最新',
      noFolder: '还没有绑定文件夹',
      refreshFailed: '读取失败，共享文件夹可能未连接',
      mergedNotice: '已合并对方的更新',
      markFailed: '记录文件写入失败',
      folderFailed: '目录创建失败',
      chatTitle: '学院对话',
      chatCreate: '创建对话',
      chatNoWorkspace: '找不到刚建的学院工作区',
      chatNew: '新建',
      chatBack: '全部',
      chatEmpty: '还没有对话，点「新建」开始。',
      chatEmptyThread: '这个对话还是空的。',
      chatPlaceholder: '写点什么…',
      chatSend: '发送',
      chatHint: '记录存在学院文件夹的「对话」里',
      chatPick: '选择对话',
      openDir: '打开目录',
      openDirHint: '在资源管理器中打开选中学院的文件夹',
      openDirFailed: '打不开这个文件夹',
      openChat: '打开新对话',
      openChatHint: '为选中学院创建工作区并打开新对话',
      openChatNoCollege: '先选中一个绑定了文件夹的学院',
      openChatDone: '已打开新对话',
      openChatUntitled: '已打开学院工作区的新对话',
      guideDesc: '在右侧栏查看学院、课程、项目与对话',
      guideNoSession: '先打开一个会话再使用慕课管理',
      drawerOpen: '在右侧打开慕课管理',
      drawerClose: '收起侧边栏',
      rightTab: '右栏',
      rightTabHint: '在右侧栏打开慕课管理（和文件/浏览器同一排标签）',
      chatRefresh: '刷新列表',
      chatRefreshHint: '重新读取文件夹，能看到别的设备建的对话',
      conflictChanged: '保存时发现外部修改，已合并，对方版本备份为',
      ignore: '忽略',
      externalChanged: '记录文件已被外部修改',
      readMark: '从记录读取',
      readOnlyBadge: '只读',
      readOnlyHint: '只读学院只从记录文件读取内容，不会写回，避免把别人的记录覆盖掉。',
      makeReadOnly: '设为只读',
      allowWrite: '允许写入',
      readOnlyOn: '已设为只读，本机不会再写这份记录',
      allowWriteDone: '已允许写入，保存时会更新记录文件',
      adoptNotice: '已从记录文件读入 {courses} 门课程 / {projects} 个项目（本学院为只读，不会覆盖原记录）',
      importCollege: '导入 .md',
      importCollegeHint: '选一份「慕课管理」写的 .md（或它所在的文件夹），把里面的课程和项目整份装进来。新学院默认只读，不会改原文件。',
      importPathLabel: '记录文件或文件夹',
      importPathPlaceholder: '例如 W:\\某学院\\某学院.md',
      importReadDone: '读到 {courses} 门课程 / {projects} 个项目',
      importFailed: '读取失败',
      importOtherFiles: '同目录还有其它记录',
      importCreate: '创建学院',
      browse: '浏览…',
      readFile: '读取',
      browseFile: '选 .md 文件…',
      importLoose: '这个 .md 是从浏览器直接读的，拿不到它所在的文件夹；创建后可以在学院里补绑文件夹。',
      dbButton: '数据库',
      dbTitle: '数据库连接',
      dbHint: '填 PostgreSQL 地址；连上后面板和数据库实时同步，断网自动退回本地缓存。',
      dbHost: '主机',
      dbPort: '端口',
      dbName: '数据库名',
      dbUser: '用户名',
      dbPassword: '密码',
      dbSave: '测试并保存',
      dbClear: '清除配置',
      dbSaved: '数据库已连接，正在按库里的数据刷新',
      dbCleared: '已取消数据库模式，改回本地文件',
      dbNotConfigured: '未配置数据库',
      dbConnected: '数据库已连接（{n} 个项目）',
      dbBroken: '数据库连不上',
      dbOffline: '数据库连不上，已用本地缓存',
      dbStatusLine: '{version} · {colleges} 学院 / {courses} 课程 / {projects} 项目',
      dbConflictTitle: '有讲次被别人改过',
      dbConflictSummary: '{projects} 讲 / {fields} 个字段冲突',
      dbConflictBy: '改过',
      dbTakeTheirs: '用他的（丢弃我的）',
      dbKeepMine: '保留我的（覆盖他的）',
      dbTookTheirs: '已改用数据库里的版本',
      hostTooOld: '宿主还是旧版本：完全退出应用再启动一次（新路由要重启才加载）',
      sampleAudioTotal: '计算声音总时长',
      minuteUnit: '分钟',
      sampleAudioFootSub: '去重 {n} 个文件 {m} 分钟',
      sampleAudioFootHint: '按讲次累加该课程每讲「计算声音」的时长；缺文件/无时长的讲次不计',
      courseNote: '备注',
      courseNotePlaceholder: '给这门课写备注（可回车换行，悬停展开，自动保存）',
      refreshedFromDb: '已从数据库刷新（数据库模式不再比对 md 记录）',
      syncMd: '同步 md',
      syncMdHint: '把当前数据写回各学院的记录 md（数据库模式下的报表导出）',
      syncMdDone: '已同步 {n} 份记录 md',
      syncMdFailed: '同步 md 失败',
      importTitle: '读取记录',
      importIntro: '这份记录里有',
      importCourses: '门课程',
      importProjects: '个项目',
      importApplyNote: '读入会与当前学院合并：同名课程/项目双方内容都保留，空字段由对方补齐。',
      overwrite: '用我的覆盖',
      overwriteHint: '用本机记录覆盖文件夹里的那一份（原文件已自动备份到 .mooc-backup）',
      importEmpty: '这份记录里没有课程。',
      read: '读入',
      browse: '浏览…',
      confirm: '确定',
      cancel: '取消',
      projectHint: '项目记录这一讲的素材与产出位置。',
      courseCount: '门课程',
      projectCount: '个项目',
    };

    const en = {
      nav: 'MOOC Management',
      subtitle: 'Colleges · courses · projects, three levels',
      treeHead: 'Colleges',
      newCollege: 'New college',
      newCourse: 'New course',
      newProject: 'New project',
      courseShort: 'Course',
      projectShort: 'Project',
      untitled: 'Untitled',
      emptyColleges: 'No college yet — start with “New college”.',
      emptyCourses: 'No course in this college yet.',
      emptyProjects: 'No project in this course yet.',
      detailEmpty: 'Pick a college, a course or a project on the left',
      detailHint: 'Right-click any row to rename or delete it.',
      rename: 'Rename',
      delete: 'Delete',
      confirmDelete: 'Delete the record?',
      deletedNotice: 'Record deleted; folders and files untouched',
      fTitle: 'Project',
      fHeading: 'Title',
      fOpening: 'Opening',
      fEnding: 'Ending',
      fDone: 'Done',
      doneOn: 'Done (click to undo)',
      doneOff: 'Mark as done',
      fTeacher: 'Teacher',
      fTeacherBar: 'Name bar',
      fScript: 'Script',
      fPpt: 'PPT',
      fTtsScript: 'TTS script',
      fPptPretty: 'Polished PPT',
      fSrt: 'SRT',
      fAvatar: 'Digital human',
      fSampleAudio: 'Sample audio',
      fBackground: 'Camera plate',
      fSampleVideo: 'Sample video',
      fVoice: 'Voice',
      saving: 'Saving…',
      saved: 'Saved',
      localNotice:
        'The Host endpoint is not mounted yet, so changes are kept in this browser. Restart the app once and it will persist to the config file.',
      loading: 'Loading…',
      namePlaceholder: 'Type a name, press Enter',
      pathPlaceholder: 'Paste or type a path',
      pathHint: 'Path only; Enter saves, empty clears it.',
      folder: 'Folder',
      folderUnbound: 'No folder bound',
      productionFolder: 'Production content',
      productionUnbound: 'No production folder bound',
      folderHint: 'Type a path or browse for a folder; empty unbinds it.',
      markLine: 'Record file',
      refresh: 'Refresh',
      refreshHint: 'Check the shared folder for updates from someone else',
      upToDate: 'Up to date',
      noFolder: 'No folder bound',
      refreshFailed: 'Could not read — is the share offline?',
      mergedNotice: 'Merged the other side’s update',
      markFailed: 'Could not write the record file',
      folderFailed: 'Could not create the folders',
      chatTitle: 'College chat',
      chatCreate: 'Create chat',
      chatNoWorkspace: 'The college workspace was not found',
      chatNew: 'New',
      chatBack: 'All',
      chatEmpty: 'No conversation yet — press “New”.',
      chatEmptyThread: 'Nothing in this conversation yet.',
      chatPlaceholder: 'Say something…',
      chatSend: 'Send',
      chatHint: 'Kept in the college folder under 对话',
      chatPick: 'Pick',
      openDir: 'Open folder',
      openDirHint: 'Reveal the selected college folder in Explorer',
      openDirFailed: 'Could not open that folder',
      openChat: 'New chat',
      openChatHint: 'Create the college workspace and open a new chat',
      openChatNoCollege: 'Select a college that has a folder first',
      openChatDone: 'New chat opened',
      openChatUntitled: 'Opened a new chat in the college workspace',
      guideDesc: 'Colleges, courses, projects and conversations in the right Sidebar',
      guideNoSession: 'Open a session first',
      drawerOpen: 'Open the MOOC manager on the right',
      drawerClose: 'Collapse the sidebar',
      rightTab: 'Right panel',
      rightTabHint: 'Open the MOOC manager in the right Sidebar, beside Files and Browser',
      chatRefresh: 'Reload list',
      chatRefreshHint: 'Re-reads the folder, so other devices show up',
      conflictChanged: 'Merged an external edit; their version is backed up as',
      ignore: 'Ignore',
      externalChanged: 'Record changed outside this app',
      readMark: 'Read record',
      readOnlyBadge: 'read-only',
      readOnlyHint: 'A read-only college only reads its record file; saving never writes it back, so nobody else records get overwritten.',
      makeReadOnly: 'Make read-only',
      allowWrite: 'Allow writes',
      readOnlyOn: 'Read-only now: this machine will not write that record',
      allowWriteDone: 'Writes allowed: saving updates the record file',
      adoptNotice: 'Imported {courses} course(s) / {projects} project(s) from the record; this college is read-only',
      importCollege: 'Import .md',
      importCollegeHint: 'Pick a 慕课管理 .md (or the folder holding it) to pull every course and project in. The new college is read-only, so the file is left untouched.',
      importPathLabel: 'Record file or folder',
      importPathPlaceholder: 'e.g. W:\\College\\College.md',
      importReadDone: 'Found {courses} course(s) / {projects} project(s)',
      importFailed: 'Read failed',
      importOtherFiles: 'Other records in that folder',
      importCreate: 'Create college',
      browse: 'Browse…',
      readFile: 'Read',
      browseFile: 'Choose .md file…',
      importLoose: 'This .md was read in the browser, so its folder is unknown; bind the folder later if you need it.',
      dbButton: 'Database',
      dbTitle: 'Database connection',
      dbHint: 'Point at PostgreSQL; the panel then syncs live with the database, and falls back to the local cache when offline.',
      dbHost: 'Host',
      dbPort: 'Port',
      dbName: 'Database',
      dbUser: 'User',
      dbPassword: 'Password',
      dbSave: 'Test and save',
      dbClear: 'Clear',
      dbSaved: 'Connected; refreshing from the database',
      dbCleared: 'Database mode off, back to local files',
      dbNotConfigured: 'No database',
      dbConnected: 'Database connected ({n} projects)',
      dbBroken: 'Database unreachable',
      dbOffline: 'Database unreachable, using the local cache',
      dbStatusLine: '{version} · {colleges} colleges / {courses} courses / {projects} projects',
      dbConflictTitle: 'Some lectures changed elsewhere',
      dbConflictSummary: '{projects} lecture(s) / {fields} field(s)',
      dbConflictBy: 'changed by',
      dbTakeTheirs: 'Take theirs',
      dbKeepMine: 'Keep mine',
      dbTookTheirs: 'Switched to the database version',
      hostTooOld: 'The host is still an older build: quit the app completely and start it again',
      sampleAudioTotal: 'Computed voice total',
      minuteUnit: 'min',
      sampleAudioFootSub: '{n} distinct file(s), {m} min',
      sampleAudioFootHint: 'Summed over lectures of this course from the \'Computed voice\' field; missing durations are skipped',
      courseNote: 'Note',
      courseNotePlaceholder: 'Note for this course (Enter for new line, hover to expand, auto-saved)',
      refreshedFromDb: 'Refreshed from the database (record .md is not compared in database mode)',
      syncMd: 'Sync .md',
      syncMdHint: 'Write the current data back to each college record .md (report export in database mode)',
      syncMdDone: 'Synced {n} record file(s)',
      syncMdFailed: 'Syncing .md failed',
      importTitle: 'Read record',
      importIntro: 'This record has',
      importCourses: 'courses',
      importProjects: 'projects',
      importApplyNote: 'Reading merges into this college: same-name items keep both sides, empty fields fill from the other side.',
      overwrite: 'Overwrite with mine',
      overwriteHint: 'Write this machine record over the folder copy (the original is backed up under .mooc-backup)',
      importEmpty: 'No course in this record.',
      read: 'Read',
      browse: 'Browse…',
      confirm: 'OK',
      cancel: 'Cancel',
      projectHint: 'A project records where this lesson’s material and cut live.',
      courseCount: 'courses',
      projectCount: 'projects',
    };

    const css = `
.dsh-mooc-root{box-sizing:border-box;height:100%;min-height:0;display:flex;flex-direction:column;padding:calc(28px + var(--dsh-frame-top-clearance,0px)) 0 0;color:var(--dsw-alias-label-primary)}
.dsh-mooc-inner{box-sizing:border-box;flex:1;min-height:0;width:100%;display:flex;flex-direction:column;gap:14px;padding-left:max(8px,min(1.2vw,16px));padding-right:max(8px,min(1.2vw,16px))}
.dsh-mooc-head{flex:none;display:flex;align-items:center;gap:10px;min-width:0}
.dsh-mooc-mark{flex:none;width:34px;height:34px;border-radius:10px;display:flex;align-items:center;justify-content:center;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-brand-primary)}
.dsh-mooc-headText{min-width:0}
.dsh-mooc-title{margin:0;font-size:15px;font-weight:600;line-height:22px;color:var(--dsw-alias-label-primary)}
.dsh-mooc-sub{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.dsh-mooc-status{margin-left:auto;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);white-space:nowrap}
.dsh-mooc-headActions{margin-left:auto;display:flex;align-items:center;gap:10px}
.dsh-mooc-headActions .dsh-mooc-status{margin-left:0}
.dsh-mooc-notice{flex:none;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);border-radius:10px;padding:8px 10px;font-size:12px;line-height:18px}
.dsh-mooc-banner{flex:none;display:flex;align-items:center;gap:10px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);border-radius:10px;padding:6px 8px 6px 12px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-primary)}
.dsh-mooc-bannerText{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary)}
.dsh-mooc-body{flex:1;min-height:0;display:flex;border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-layer-1);overflow:hidden}
.dsh-mooc-tree{flex:none;width:320px;min-width:0;display:flex;flex-direction:column;min-height:0;border-right:1px solid var(--dsw-alias-border-l1)}
.dsh-mooc-treeHead{flex:none;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px 8px 12px;border-bottom:1px solid var(--dsw-alias-border-l1);font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.dsh-mooc-treeBody{flex:1;min-height:0;overflow:auto;padding:6px}
.dsh-mooc-row{display:flex;align-items:center;gap:6px;height:30px;padding:0 6px 0 4px;border-radius:8px;cursor:pointer;font-size:13px;line-height:20px;color:var(--dsw-alias-label-primary)}
.dsh-mooc-row:hover{background:var(--dsw-alias-bg-layer-2)}
.dsh-mooc-row[data-on="true"]{background:rgba(47,111,237,.18);font-weight:700;box-shadow:inset 3px 0 0 #2f6fed}
.dsh-mooc-caret{flex:none;width:16px;text-align:center;font-size:10px;line-height:16px;color:var(--dsw-alias-label-secondary);border-radius:4px}
.dsh-mooc-caret:hover{background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary)}
.dsh-mooc-rowName{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsh-mooc-rowCount{flex:none;padding-right:2px;font-size:11px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.dsh-mooc-rename{flex:1;min-width:0;height:24px;box-sizing:border-box;padding:0 6px;border-radius:6px;border:1px solid var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;outline:none}
.dsh-mooc-children{padding-left:14px}
.dsh-mooc-emptyRow{padding:4px 8px 4px 20px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.dsh-mooc-draft{display:flex;align-items:center;gap:4px;padding:2px 0}
.dsh-mooc-draftInput{flex:1;min-width:0;height:26px;box-sizing:border-box;padding:0 8px;border-radius:7px;border:1px solid var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;outline:none}
.dsh-mooc-detail{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;overflow:auto}
.dsh-mooc-chat{flex:none;width:360px;min-width:0;display:flex;flex-direction:column;min-height:0;border-left:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.dsh-mooc-chatHead{flex:none;position:relative;display:flex;align-items:center;gap:8px;padding:8px 10px;border-bottom:1px solid var(--dsw-alias-border-l1)}
.dsh-mooc-chatMenuLayer{position:fixed;inset:0;z-index:58}
.dsh-mooc-chatMenu{position:absolute;right:8px;top:calc(100% + 4px);z-index:59;min-width:230px;max-height:320px;overflow:auto;display:flex;flex-direction:column;gap:2px;padding:4px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-overlay);box-shadow:0 10px 28px rgba(0,0,0,.18)}
.dsh-mooc-chatMenuItem{display:flex;flex-direction:column;gap:1px;width:100%;padding:6px 10px;border:none;border-radius:7px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;text-align:left;cursor:pointer}
.dsh-mooc-chatMenuItem:hover{background:var(--dsw-alias-bg-layer-2)}
.dsh-mooc-chatMenuItemName{font-size:13px;line-height:20px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsh-mooc-chatMenuItemMeta{font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary)}
.dsh-mooc-chatTitle{flex:1;min-width:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsh-mooc-chatBody{flex:1;min-height:0;overflow:auto;padding:10px}
.dsh-mooc-chatEmpty{margin:0;font-size:12px;line-height:19px;color:var(--dsw-alias-label-secondary)}
.dsh-mooc-chatItem{display:flex;flex-direction:column;gap:2px;width:100%;padding:8px 10px;margin-bottom:6px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;text-align:left;cursor:pointer}
.dsh-mooc-chatItem:hover{border-color:var(--dsw-alias-border-l2)}
.dsh-mooc-chatItemName{font-size:13px;line-height:20px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsh-mooc-chatItemMeta{font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary)}
.dsh-mooc-chatMsg{margin-bottom:10px}
.dsh-mooc-chatWho{margin:0 0 2px;font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary)}
.dsh-mooc-chatText{margin:0;font-size:13px;line-height:20px;color:var(--dsw-alias-label-primary);white-space:pre-wrap;word-break:break-word}
.dsh-mooc-chatFoot{flex:none;display:flex;flex-direction:column;gap:6px;padding:8px 10px;border-top:1px solid var(--dsw-alias-border-l1)}
.dsh-mooc-chatInput{box-sizing:border-box;width:100%;min-height:60px;resize:vertical;padding:8px 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px;outline:none}
.dsh-mooc-chatInput:focus{border-color:var(--dsw-alias-brand-primary)}
.dsh-mooc-chatRow{display:flex;align-items:center;gap:8px}
.dsh-mooc-chatHint{flex:1;min-width:0;font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsh-mooc-chatError{font-size:11px;line-height:16px;color:var(--dsw-alias-state-error-primary)}
.dsh-mooc-drawer{position:fixed;right:0;top:0;bottom:0;z-index:55;display:flex;flex-direction:column;width:min(640px,48vw);background:var(--dsw-alias-bg-base);border-left:1px solid var(--dsw-alias-border-l1);box-shadow:-10px 0 30px rgba(0,0,0,.10)}
.dsh-mooc-drawerBar{flex:none;display:flex;align-items:center;gap:8px;padding:calc(var(--dsh-frame-top-clearance,0px) + 8px) 10px 8px 14px;border-bottom:1px solid var(--dsw-alias-border-l1)}
.dsh-mooc-drawerBody{flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden}
.dsh-mooc-drawerBody .dsh-mooc-root{padding-top:10px}
.dsh-mooc-drawerBody .dsh-mooc-inner{padding-left:14px;padding-right:14px}
.dsh-mooc-drawerToggle{position:fixed;right:0;top:45%;z-index:54;display:flex;align-items:center;padding:10px 6px;border:1px solid var(--dsw-alias-border-l1);border-right:none;border-radius:8px 0 0 8px;background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;writing-mode:vertical-rl;letter-spacing:.08em;cursor:pointer;box-shadow:-4px 0 12px rgba(0,0,0,.08)}
.dsh-mooc-drawerToggle:hover{color:var(--dsw-alias-brand-primary)}
.dsh-mooc-detailHead{flex:none;display:flex;align-items:flex-start;gap:12px;padding:10px 8px 8px;border-bottom:1px solid var(--dsw-alias-border-l1)}
.dsh-mooc-crumb{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.dsh-mooc-crumbLink{padding:0;border:none;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:18px;cursor:pointer;border-radius:4px}
.dsh-mooc-crumbLink:hover{color:var(--dsw-alias-brand-primary);text-decoration:underline}
.dsh-mooc-detailTitle{margin:0;font-size:16px;font-weight:600;line-height:24px;color:var(--dsw-alias-label-primary);word-break:break-word}
.dsh-mooc-detailBody{padding:10px 8px 16px;display:flex;flex-direction:column;gap:12px;max-width:100%;min-width:0}
.dsh-mooc-field{display:flex;flex-direction:column;gap:6px}
.dsh-mooc-label{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.dsh-mooc-input{box-sizing:border-box;width:100%;height:32px;padding:0 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;outline:none}
.dsh-mooc-input:focus{border-color:var(--dsw-alias-brand-primary)}
.dsh-mooc-textarea{box-sizing:border-box;width:100%;min-height:88px;resize:vertical;padding:8px 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px;outline:none}
.dsh-mooc-textarea:focus{border-color:var(--dsw-alias-brand-primary)}
.dsh-mooc-btn{height:30px;padding:0 12px;font:inherit;font-size:12px;line-height:18px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);cursor:pointer;transition:background-color .12s,border-color .12s}
.dsh-mooc-btn:hover{background:var(--dsw-alias-bg-layer-2)}
.dsh-mooc-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dsh-mooc-newBtn{height:24px;padding:0 9px;font:inherit;font-size:12px;line-height:18px;border-radius:7px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);cursor:pointer;white-space:nowrap}
.dsh-mooc-newBtn:hover{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}
.dsh-mooc-blank{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:32px;text-align:center}
.dsh-mooc-blankTitle{margin:0;font-size:14px;font-weight:600;line-height:22px;color:var(--dsw-alias-label-primary)}
.dsh-mooc-blankText{margin:0;font-size:12px;line-height:19px;color:var(--dsw-alias-label-secondary);max-width:32em}
.dsh-mooc-meta{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.dsh-mooc-grid{display:flex;flex-direction:column;gap:6px}
.dsh-mooc-gridRow{display:grid;grid-template-columns:minmax(104px,1.5fr) minmax(72px,.7fr) repeat(14,minmax(38px,.75fr));gap:6px;align-items:center}
.dsh-mooc-gridHead{box-sizing:border-box;padding:6px 8px;border:1px solid transparent;border-radius:8px;font-size:11px;line-height:18px;color:var(--dsw-alias-label-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center;position:sticky;top:0;z-index:3;background:var(--dsw-alias-bg-layer-1)}
.dsh-mooc-gridRow:not(.dsh-mooc-gridHead){padding:6px 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-base)}
.dsh-mooc-gridRow:not(.dsh-mooc-gridHead):hover{border-color:var(--dsw-alias-border-l2)}
.dsh-mooc-gridTitle{display:flex;align-items:center;min-width:0;font-size:13px;line-height:20px;color:var(--dsw-alias-label-primary)}
.dsh-mooc-gridTitleText{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsh-mooc-gridHead>*:first-child,.dsh-mooc-gridHead>*:nth-child(2){text-align:left}
.dsh-mooc-cell{box-sizing:border-box;width:100%;height:28px;display:flex;align-items:center;gap:4px;padding:0 5px;border-radius:6px;border:1px solid transparent;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;text-align:left;cursor:text;outline:none;overflow:hidden}
.dsh-mooc-foot{position:sticky;bottom:0;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:8px 12px;margin-top:8px;border-top:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);z-index:2;border-radius:0 0 8px 8px}.dsh-mooc-footStat{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);white-space:nowrap}.dsh-mooc-footValue{font-size:13px;color:var(--dsw-alias-label-primary);margin:0 2px}.dsh-mooc-footSub{font-size:11px;color:var(--dsw-alias-label-secondary)}.dsh-mooc-footNote{display:flex;align-items:center;gap:6px;flex:1;min-width:220px;justify-content:flex-end}.dsh-mooc-footLabel{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);white-space:nowrap}.dsh-mooc-noteInput{flex:1;min-width:120px;max-width:520px;height:28px;min-height:28px;box-sizing:border-box;display:block;padding:4px 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:18px;resize:none;overflow:hidden;white-space:pre-wrap;overflow-wrap:anywhere;outline:none}.dsh-mooc-noteInput:focus{border-color:var(--dsw-alias-border-l2)}
.dsh-mooc-doneCell{justify-content:center}.dsh-mooc-doneBox{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border:1px solid rgba(128,128,128,.45);border-radius:4px;font-size:12px;line-height:1;color:transparent;background:transparent;box-sizing:border-box}.dsh-mooc-doneBoxOn{color:#fff;background:#2f6fed;border-color:transparent}
.dsh-mooc-cellText{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsh-mooc-cellDot{flex:none;width:5px;height:5px;margin-left:2px;border-radius:50%;background:var(--dsw-alias-brand-primary)}
.dsh-mooc-cellDotFilled{width:8px;height:8px;margin:0 auto;background:#22c55e;box-shadow:0 0 0 3px rgba(34,197,94,.16)}
.dsh-mooc-cell:hover{border-color:var(--dsw-alias-border-l1)}
.dsh-mooc-cell[data-empty="true"]{color:var(--dsw-alias-label-secondary)}
.dsh-mooc-cell:focus-visible{border-color:var(--dsw-alias-brand-primary)}
.dsh-mooc-dialogField{display:flex;flex-direction:column;gap:4px}
.dsh-mooc-dialogFieldLabel{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.dsh-mooc-dialogLayer{position:fixed;inset:0;z-index:70;display:flex;align-items:flex-start;justify-content:center;padding-top:12vh;background:rgba(0,0,0,.28)}
.dsh-mooc-dialog{box-sizing:border-box;width:min(560px,calc(100vw - 48px));display:flex;flex-direction:column;gap:10px;padding:16px 18px;border-radius:12px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-overlay);box-shadow:0 24px 64px rgba(0,0,0,.28)}
.dsh-mooc-dialogHead{display:flex;align-items:baseline;gap:8px;min-width:0}
.dsh-mooc-dialogTitle{flex:none;font-size:13px;font-weight:600;line-height:20px;color:var(--dsw-alias-label-primary)}
.dsh-mooc-dialogSub{min-width:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsh-mooc-dialogInput{box-sizing:border-box;width:100%;height:34px;padding:0 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;outline:none}
.dsh-mooc-dialogInput:focus{border-color:var(--dsw-alias-brand-primary)}
.dsh-mooc-dialogLine{display:flex;align-items:center;gap:8px}
.dsh-mooc-dialogLine>.dsh-mooc-dialogInput{flex:1 1 auto;min-width:0}
.dsh-mooc-dialogLine>.dsh-mooc-btn,.dsh-mooc-dialogLine>button{flex:0 0 auto;white-space:nowrap}
.dsh-mooc-pathField{box-sizing:border-box;width:100%;height:32px;display:flex;align-items:center;gap:8px;padding:0 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;text-align:left;cursor:text;outline:none}
.dsh-mooc-pathField:hover{border-color:var(--dsw-alias-border-l2)}
.dsh-mooc-pathField:focus-visible{border-color:var(--dsw-alias-brand-primary)}
.dsh-mooc-pathFieldText{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsh-mooc-pathField[data-empty="true"] .dsh-mooc-pathFieldText{color:var(--dsw-alias-label-secondary)}
.dsh-mooc-pathFieldGo{flex:none;font-size:11px;color:var(--dsw-alias-label-secondary)}
.dsh-mooc-dialogHint{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.dsh-mooc-dialogMeta{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.dsh-mooc-inlineActions{display:flex;align-items:center;gap:8px;padding-top:2px}
.dsh-mooc-dialogFoot{display:flex;justify-content:flex-end;gap:8px;padding-top:2px}
.dsh-mooc-btnPrimary{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}
.dsh-mooc-btnPrimary:hover{background:var(--dsw-alias-bg-layer-2)}
.dsh-mooc-section{display:flex;flex-direction:column;gap:8px}
.dsh-mooc-sectionHead{display:flex;align-items:center;justify-content:space-between;gap:8px}
.dsh-mooc-sectionTitle{font-size:13px;font-weight:600;line-height:20px;color:var(--dsw-alias-label-primary)}
.dsh-mooc-projRow{display:flex;align-items:center;gap:8px;min-height:34px;padding:6px 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);cursor:pointer;font-size:13px;line-height:20px;color:var(--dsw-alias-label-primary)}
.dsh-mooc-projRow:hover{background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-border-l2)}
.dsh-mooc-projRow:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.dsh-mooc-projName{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsh-mooc-projMeta{flex:none;font-size:11px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.dsh-mooc-projGo{flex:none;font-size:14px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.dsh-mooc-menuLayer{position:fixed;inset:0;z-index:60}
.dsh-mooc-menu{position:fixed;z-index:61;min-width:150px;display:flex;flex-direction:column;gap:2px;padding:4px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-overlay);box-shadow:0 10px 28px rgba(0,0,0,.18)}
.dsh-mooc-menuItem{display:flex;align-items:center;height:30px;padding:0 10px;border:none;border-radius:7px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px;text-align:left;white-space:nowrap;cursor:pointer}
.dsh-mooc-menuItem:hover{background:var(--dsw-alias-bg-layer-2)}
.dsh-mooc-menuItem[data-danger="true"]{color:var(--dsw-alias-state-error-primary)}
.dsh-mooc-menuSep{height:1px;margin:3px 6px;background:var(--dsw-alias-border-l1)}
`;

    const emptyState = () => ({ version: 1, colleges: [] });
    const clone = (value) => JSON.parse(JSON.stringify(value));

    function targetKey(target) {
      if (!target) return '';
      if (target.kind === 'college') return 'college:' + target.collegeId;
      if (target.kind === 'course') return 'course:' + target.courseId;
      return 'project:' + target.projectId;
    }

/**
 * 「1.2」「10.1」「11.3.1」这种编号要按数字大小排，不能按字符串排
 * （字符串里 '10.1' < '2.1'，因为先比第一个字符 '1' 和 '2'）。
 */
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

/** 按编号自然排序，不改动原数组。 */
function sortedByTitle(items) {
  return [...(items || [])].sort((left, right) => naturalCompare(left && left.title, right && right.title));
}

function newId() {
      try {
        return globalThis.crypto.randomUUID();
      } catch (_error) {
        return 'id-' + Math.random().toString(36).slice(2) + '-' + Date.now().toString(36);
      }
    }

    async function loadRemote() {
      const response = await fetch(API, { cache: 'no-store' });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const body = await response.json();
      if (!body || body.ok !== true || !body.state) throw new Error('bad payload');
      return body.state;
    }

    async function saveRemote(state, resolved, patches, deletes, courseNotes) {
      const payload = { state };
      if (resolved && resolved.length > 0) payload.resolved = resolved;
      if (Array.isArray(patches) && patches.length > 0) payload.patches = patches;
      if (deletes) {
        const any = (deletes.colleges || []).length + (deletes.courses || []).length + (deletes.projects || []).length;
        if (any > 0) payload.deletes = deletes;
      }
      if (Array.isArray(courseNotes) && courseNotes.length > 0) payload.courseNotes = courseNotes;
      const response = await fetch(API, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const body = await response.json();
      if (!body || body.ok !== true) throw new Error('bad payload');
      return body;
    }

    /** 只挑出「这次真正改过的字段」，写库时按 patch 提交（多设备高频也不互相覆盖）。 */
    /* 新增字段必须加进来，否则 patch 里不会带它 —— 前台看着改了、其实没保存。 */
    const DIFF_FIELDS = ['title', 'teacher', 'teacherBar', 'script', 'ppt', 'ttsScript',
      'pptPretty', 'background', 'sampleAudio', 'sampleVideo', 'voice', 'avatar', 'srt',
      'opening', 'heading', 'ending', 'done'];
    function buildPatches(next, base) {
      const before = new Map();
      for (const college of (base && base.colleges) || []) {
        for (const course of college.courses || []) {
          for (const project of course.projects || []) before.set(project.id, project);
        }
      }
      const patches = [];
      for (const college of next.colleges || []) {
        for (const course of college.courses || []) {
          for (const project of course.projects || []) {
            const prev = before.get(project.id);
            const fields = {};
            for (const key of DIFF_FIELDS) {
              if (!prev || String(prev[key] || '') !== String(project[key] || '')) {
                fields[key] = String(project[key] || '');
              }
            }
            if (Object.keys(fields).length > 0) {
              patches.push({ id: project.id, courseId: course.id, fields });
            }
          }
        }
      }
      return patches;
    }

    /** 读一份记录（文件夹或 .md 文件），拿到里面的课程和项目。 */
    async function adoptMark(target) {
      const response = await fetch(ADOPT_API, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ path: target }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok || !body || body.ok !== true) {
        throw new Error((body && body.error) || 'HTTP ' + response.status);
      }
      return body;
    }

    /** 宿主解析出来的课程 → 页面里的课程对象（补 id）。 */
    function toCourses(list) {
      return (list || []).map((course) => ({
        id: newId(),
        name: course.name || '',
        folder: course.folder || '',
        projects: (course.projects || []).map((project) => newProject(project.title, project)),
      }));
    }

    /** 前端兜底解析：拿不到真实路径时，直接在浏览器里把 .md 内容读成课程。 */
    const MD_FIELDS = {
      片头: 'opening', 标题: 'heading', 片尾: 'ending',
      采样声音: 'sampleAudio', 采样视频: 'sampleVideo', 计算声音: 'voice',
      教师名: 'teacher', 人名条: 'teacherBar', 文稿: 'script', PPT: 'ppt', SRT: 'srt', 数字人: 'avatar',
    };
    function parseMarkText(raw) {
      const result = { name: '', courses: [] };
      let course = null;
      let project = null;
      for (const rawLine of String(raw || '').split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith('>')) continue;
        let m = /^###\s+(.+)$/.exec(line);
        if (m) {
          if (!course) {
            course = { name: '', projects: [] };
            result.courses.push(course);
          }
          project = { title: m[1].trim() };
          course.projects.push(project);
          continue;
        }
        m = /^##\s+(.+)$/.exec(line);
        if (m) {
          course = { name: m[1].trim(), folder: '', projects: [] };
          result.courses.push(course);
          project = null;
          continue;
        }
        m = /^#\s+(.+)$/.exec(line);
        if (m) {
          result.name = m[1].trim();
          continue;
        }
        m = /^[-*]\s*([^：:]+)[：:]\s*(.*)$/.exec(line);
        if (m) {
          const label = m[1].trim();
          const value = m[2].trim() === '—' ? '' : m[2].trim();
          if (label === '制作内容' && course && !project) {
            course.folder = value;
            continue;
          }
          if (project && MD_FIELDS[label]) project[MD_FIELDS[label]] = value;
        }
      }
      return result;
    }

    function baseName(path) {
      const parts = String(path || '').split(/[\\/]/);
      return parts[parts.length - 1] || '';
    }

    const MERGE_FIELDS = ['heading', 'opening', 'ending', 'sampleAudio', 'sampleVideo', 'voice', 'teacher', 'teacherBar', 'script', 'ppt', 'srt', 'avatar'];

    function newProject(title, source) {
      const project = { id: newId(), title: title || '' };
      for (const key of MERGE_FIELDS) project[key] = (source && source[key]) || '';
      return project;
    }

    /**
     * Union by course name and project title: the other side's courses and
     * projects are added, and only fields we left empty are filled from theirs.
     * Nothing we already filled is replaced.
     */
    function mergeCourses(localCourses, remoteCourses) {
      const courses = (localCourses || []).map((course) => ({
        ...course,
        projects: (course.projects || []).map((project) => ({ ...project })),
      }));
      const sameName = (left, right) =>
        String(left || '').trim().toLowerCase() === String(right || '').trim().toLowerCase();

      for (const remote of remoteCourses || []) {
        const target = courses.find((course) => sameName(course.name, remote.name));
        const remoteProjects = remote.projects || [];
        if (!target) {
          courses.push({
            id: newId(),
            name: remote.name || '',
            folder: remote.folder || '',
            projects: remoteProjects.map((project) => newProject(project.title, project)),
          });
          continue;
        }
        if (!target.folder && remote.folder) target.folder = remote.folder;
        target.projects = target.projects || [];
        for (const remoteProject of remoteProjects) {
          const existing = target.projects.find((project) => sameName(project.title, remoteProject.title));
          if (!existing) {
            target.projects.push(newProject(remoteProject.title, remoteProject));
            continue;
          }
          for (const key of MERGE_FIELDS) {
            const mine = String(existing[key] || '').trim();
            const theirs = String(remoteProject[key] || '').trim();
            if (!mine && theirs) existing[key] = theirs;
          }
        }
      }
      return courses;
    }

    /** Ask the Host for the conversations kept in one college's folder. */
    async function chatApi(payload) {
      const response = await fetch(CHAT_API, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || !body || body.ok !== true) {
        throw new Error((body && body.error) || 'HTTP ' + response.status);
      }
      return body;
    }

    /** Own + inherited names of a service, for the one-time API probe. */
    function shapeOf(value) {
      if (value === undefined) return 'undefined';
      if (value === null) return 'null';
      if (typeof value !== 'object' && typeof value !== 'function') return typeof value;
      const names = new Set();
      let target = value;
      for (let depth = 0; depth < 3 && target; depth += 1) {
        try {
          for (const name of Object.getOwnPropertyNames(target)) names.add(name);
        } catch (_error) {
          /* a proxy that refuses ownKeys */
        }
        target = Object.getPrototypeOf(target);
      }
      names.delete('constructor');
      return Array.from(names).sort().slice(0, 140);
    }

    /** Markdown transcript → blocks of `{ role, text }`. */
    function parseTranscript(content) {
      const blocks = [];
      let current = null;
      for (const line of String(content || '').split(/\r?\n/)) {
        if (line.startsWith('## ')) {
          if (current) blocks.push(current);
          current = { role: line.slice(3).trim(), lines: [] };
        } else if (current) {
          current.lines.push(line);
        }
      }
      if (current) blocks.push(current);
      return blocks.map((block) => ({
        role: block.role,
        text: block.lines.join('\n').trim(),
      }));
    }

    /** Ask the Host whether the shared folder was changed by someone else. */
    async function pollMarks() {
      const response = await fetch(POLL_API, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{}',
      });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const body = await response.json();
      if (!body || body.ok !== true) throw new Error('bad payload');
      return body;
    }

    /** Ask the Host to parse one college's record; nothing is applied yet. */
    async function fetchMark(collegeId) {
      const response = await fetch(MARK_API, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ collegeId }),
      });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const body = await response.json();
      if (!body || body.ok !== true) throw new Error('bad payload');
      return body;
    }

    function loadLocal() {
      try {
        const raw = window.localStorage.getItem(LOCAL_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch (_error) {
        return null;
      }
    }

    function saveLocal(state) {
      try {
        window.localStorage.setItem(LOCAL_KEY, JSON.stringify(state));
      } catch (_error) {
        /* storage full or blocked: the in-memory state still works */
      }
    }

    /** Original artwork: a graduation cap, sized to the host's 16px row cell. */
    function CapMark(props) {
      const size = (props && props.size) || 16;
      return h(
        'svg',
        {
          viewBox: '0 0 24 24',
          width: size,
          height: size,
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.6,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': true,
          focusable: false,
          style: { display: 'block' },
        },
        h('path', { d: 'M3 9.4 12 5l9 4.4-9 4.4-9-4.4Z' }),
        h('path', { d: 'M6.6 11.6v4.2c0 1.3 2.4 2.4 5.4 2.4s5.4-1.1 5.4-2.4v-4.2' }),
        h('path', { d: 'M20.6 9.8v4.6' }),
      );
    }

    /**
     * 课程备注输入框：默认 28px 单行；鼠标悬停时按内容（回车换行 + 自动折行）展开，
     * 鼠标移开立即缩回 28px。Enter 直接换行，不拦截键盘事件。
     */
    function NoteField(props) {
      const value = props.value || '';
      const inputRef = React.useRef(null);
      const [hover, setHover] = React.useState(false);
      const fit = () => {
        const el = inputRef.current;
        if (!el) return;
        if (!hover) {
          el.style.height = '';
          return;
        }
        /* 先回到收起高度再量，内容变少时也能量到真实的 scrollHeight。 */
        el.style.height = '28px';
        const lineCount = value.replace(/\r\n?/g, '\n').split('\n').length;
        const explicitHeight = lineCount * 18 + 10; /* 行高 18 + 上下 padding 8 + 边框 2 */
        const needed = Math.max(28, explicitHeight, el.scrollHeight + 2);
        el.style.height = needed + 'px';
      };
      React.useLayoutEffect(fit, [hover, value]);
      React.useEffect(() => {
        if (!hover) return undefined;
        const onResize = () => fit();
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
      }, [hover, value]);
      return h('textarea', {
        ref: inputRef,
        rows: 1,
        className: 'dsh-mooc-noteInput',
        value,
        placeholder: props.placeholder,
        onChange: props.onChange,
        onFocus: props.onFocus,
        onBlur: props.onBlur,
        onMouseEnter: () => setHover(true),
        onMouseLeave: () => setHover(false),
        spellCheck: false,
      });
    }

    function Manager(props) {
      const t = props.t;
      const [state, setState] = React.useState(null);
      const [mode, setMode] = React.useState('idle');
      const [saveState, setSaveState] = React.useState('idle');
      const [draft, setDraft] = React.useState(null);
      const [selection, setSelection] = React.useState(null);
      const [expanded, setExpanded] = React.useState(() => new Set());
      const [menu, setMenu] = React.useState(null);
      const [renaming, setRenaming] = React.useState(null);
      const [editingCell, setEditingCell] = React.useState(null);
      const [pendingApply, setPendingApply] = React.useState(null);
      const [importDlg, setImportDlg] = React.useState(null);
      const [dbInfo, setDbInfo] = React.useState(null);
      const [dbDlg, setDbDlg] = React.useState(null);
      const [durations, setDurations] = React.useState({});
      const durationRef = React.useRef({});
      const noteFocusRef = React.useRef(false);
      const noteTimerRef = React.useRef(null);
      const stateRef = React.useRef(null);
      /** 上一次与宿主对齐时的文档，用来算「这次改了哪些字段」。 */
      const baselineRef = React.useRef(null);
      /** 有弹窗/正在保存时不做后台刷新，免得把手上的编辑冲掉。 */
      const busyRef = React.useRef(false);
      /** 待提交的删除清单（学院/课程/项目各一组 id）。 */
      const deletesRef = React.useRef({ colleges: [], courses: [], projects: [] });
      const [conflict, setConflict] = React.useState(null);
      const [notice, setNotice] = React.useState(null);
      const noticeTimer = React.useRef(null);
      const [chatList, setChatList] = React.useState([]);
      const [chatFile, setChatFile] = React.useState(null);
      const [chatContent, setChatContent] = React.useState('');
      const [chatDraft, setChatDraft] = React.useState('');
      const [chatBusy, setChatBusy] = React.useState(false);
      const [chatError, setChatError] = React.useState('');
      const [chatMenuOpen, setChatMenuOpen] = React.useState(false);
      const [pendingDelete, setPendingDelete] = React.useState(null);
      const saveTimer = React.useRef(null);
      const pendingState = React.useRef(null);
      const deleteTimer = React.useRef(null);

      /* a locale preference change must re-render the page */
      const [, bump] = React.useState(0);
      React.useEffect(() => {
        const stop = props.locale.subscribe(() => bump((n) => n + 1));
        return () => {
          if (typeof stop === 'function') stop();
        };
      }, []);

      React.useEffect(() => {
        const onState = (event) => {
          try {
            const next = JSON.parse(event.detail);
            if (next && Array.isArray(next.colleges)) setState(next);
          } catch (_error) {
            /* ignore malformed broadcasts */
          }
        };
        window.addEventListener('mooc-admin:state', onState);
        return () => window.removeEventListener('mooc-admin:state', onState);
      }, []);

      /* 数据库模式：每 12 秒悄悄对齐一次，几台设备之间接近实时。 */
      React.useEffect(() => {
        if (!dbInfo || !dbInfo.status) return undefined;
        const timer = setInterval(async () => {
          if (busyRef.current) return;
          try {
            const remote = await loadRemote();
            if (!remote || !Array.isArray(remote.colleges)) return;
            baselineRef.current = remote;
            setState(remote);
            setMode('host');
            setSaveState('saved');
          } catch (_error) {
            /* 断网就保持现状，下一次再试 */
          }
        }, 12000);
        return () => clearInterval(timer);
      }, [dbInfo]);

      /* 底栏「采样声音总时长」：把当前课程用到的采样音频时长问一次宿主。 */
      React.useEffect(() => {
        if (!state || !selection || !selection.courseId) return undefined;
        const college = (state.colleges || []).find((item) => item.id === selection.collegeId);
        const course = college && (college.courses || []).find((item) => item.id === selection.courseId);
        if (!course) return undefined;
        const need = [...new Set((course.projects || []).map((project) => project.voice).filter(Boolean))]
          .filter((item) => durationRef.current[item] === undefined);
        if (need.length === 0) return undefined;
        let cancelled = false;
        (async () => {
          try {
            const response = await fetch(DURATION_API, {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ paths: need }),
            });
            const body = await response.json();
            if (cancelled || !body || body.ok !== true) return;
            durationRef.current = { ...durationRef.current, ...(body.durations || {}) };
            setDurations(durationRef.current);
          } catch (_error) {
            /* 取不到时长就不显示数字，不影响别的 */
          }
        })();
        return () => {
          cancelled = true;
        };
      }, [state, selection]);

      React.useEffect(() => {
        let cancelled = false;
        (async () => {
          /* 顺带问一下宿主：这台机器配了数据库没、连不连得上。 */
          try {
            const response = await fetch(DB_API, { cache: 'no-store' });
            const info = await response.json();
            if (!cancelled && info && info.ok) setDbInfo(info);
          } catch (_error) {
            /* 数据库是可选能力，取不到就当没配 */
          }
          try {
            const remote = await loadRemote();
            if (cancelled) return;
            baselineRef.current = remote;
            setState(remote);
            setMode('host');
            setExpanded(
              new Set(
                (remote.colleges || [])
                  .filter((college) => college.courses && college.courses.length)
                  .map((college) => college.id),
              ),
            );
          } catch (_error) {
            if (cancelled) return;
            const local = loadLocal();
            setState(local || emptyState());
            setMode('local');
            setSaveState(local ? 'local' : 'idle');
          }
        })();
        return () => {
          cancelled = true;
        };
      }, []);

      React.useEffect(
        () => () => {
          if (saveTimer.current) clearTimeout(saveTimer.current);
          if (deleteTimer.current) clearTimeout(deleteTimer.current);
        },
        [],
      );

      /* the context menu closes on Escape and on any scroll */
      React.useEffect(() => {
        if (!menu) return undefined;
        const onKey = (event) => {
          if (event.key === 'Escape') setMenu(null);
        };
        const onScroll = () => setMenu(null);
        window.addEventListener('keydown', onKey);
        window.addEventListener('scroll', onScroll, true);
        return () => {
          window.removeEventListener('keydown', onKey);
          window.removeEventListener('scroll', onScroll, true);
        };
      }, [menu]);

      /* Reload is manual: the button asks the Host whether the shared folder
         changed, and nothing is polled on a timer. */
      const showNotice = (message) => {
        setNotice(message);
        if (noticeTimer.current) clearTimeout(noticeTimer.current);
        noticeTimer.current = setTimeout(() => setNotice(null), 2600);
      };

      const refreshMarks = async () => {
        if (!state) return;
        let current = state;
        /* Re-read the document the Host keeps on disk first: 刷新 must pick up
           changes someone else made to state.json, not just the record file. */
        if (saveState !== 'saving') {
          try {
            const remote = await loadRemote();
            if (remote && Array.isArray(remote.colleges)) {
              pendingState.current = null;
              baselineRef.current = remote;
              setState(remote);
              saveLocal(remote);
              current = remote;
            }
          } catch (_error) {
            showNotice(t('refreshFailed'));
            return;
          }
        }
        /* 数据库模式：数据源是库、不是 md，别再拿磁盘上的旧记录弹「读取记录」。
           （否则会去比对某个别的学院的 md，提示跟当前看到的完全对不上。） */
        if (dbInfo && dbInfo.status) {
          saveLocal(current);
          showNotice(t('refreshedFromDb'));
          return;
        }
        if (!(current.colleges || []).some((college) => college.folder)) {
          return;
        }
        try {
          const result = await pollMarks();
          /* 只认当前选中的那个学院；没选中就不打扰。 */
          const scopeId = selection && selection.collegeId;
          const changed = (result.colleges || []).find(
            (college) => college.external && (!scopeId || college.id === scopeId),
          );
          if (!changed) {
            showNotice(t('upToDate'));
            return;
          }
          setPendingApply({
            collegeId: changed.id,
            path: changed.path,
            courses: changed.courses || [],
          });
        } catch (_error) {
          showNotice(t('refreshFailed'));
        }
      };

      /**
       * The shared record moved on. Merge the other side into the newest local
       * state, then save with that college marked resolved so the merged
       * document is what lands on disk.
       */
      const resolveConflicts = async (conflicts, snapshot) => {
        const base = pendingState.current || snapshot;
        if (!base) return;
        const merged = clone(base);
        const resolved = [];
        for (const item of conflicts) {
          const college = (merged.colleges || []).find((entry) => entry.id === item.collegeId);
          if (!college) continue;
          college.courses = mergeCourses(college.courses, item.courses || []);
          resolved.push(item.collegeId);
        }
        if (resolved.length === 0) return;
        setState(merged);
        pendingState.current = merged;
        setConflict(conflicts[0]);
        try {
          await saveRemote(merged, resolved);
          setSaveState('saved');
          showNotice(t('mergedNotice'));
        } catch (_error) {
          saveLocal(merged);
          setMode('local');
          setSaveState('local');
        }
      };

      /* The right column belongs to the college of whatever is selected. */
      const startCollege = (() => {
        if (!state || !selection) return null;
        const college = (state.colleges || []).find((item) => item.id === selection.collegeId);
        return college && college.folder ? college : null;
      })();

      /* One-time shape probe so the Host side can learn the session API the
         running page actually exposes. */
      const runProbe = async () => {
        const api = props.api;
        const lookup = (name) => {
          try {
            return api && typeof api.get === 'function' ? api.get(name) : undefined;
          } catch (_error) {
            return undefined;
          }
        };
        let workspaceSample = 'n/a';
        try {
          const service = lookup('workspaces');
          if (service && typeof service.list === 'function') {
            const list = await service.list();
            workspaceSample = { count: (list || []).length, first: shapeOf((list || [])[0]) };
          }
        } catch (error) {
          workspaceSample = 'err:' + String((error && error.message) || error);
        }
        const data = {
          hasApi: Boolean(api),
          remote: shapeOf(lookup('remote')),
          sessions: shapeOf(lookup('sessions')),
          workspaces: shapeOf(lookup('workspaces')),
          uiWorkspace: shapeOf(lookup('uiWorkspace')),
          layout: shapeOf(lookup('layout')),
          rightSide: shapeOf(lookup('rightSide')),
          rightSidebar: shapeOf(lookup('rightSidebar')),
          dock: shapeOf(lookup('dock')),
          dockkit: shapeOf(lookup('dockkit')),
          workspaceSample,
        };
        fetch(DEBUG_API, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ label: 'chat-probe', data }),
        }).catch(() => {});
      };

      React.useEffect(() => {
        const timer = setTimeout(runProbe, 800);
        return () => clearTimeout(timer);
      }, []);

      const refreshChats = async () => {
        if (!chatCollege) return;
        try {
          const result = await chatApi({ action: 'list', collegeId: chatCollege.id });
          setChatList(result.conversations || []);
        } catch (error) {
          setChatError(String((error && error.message) || error));
        }
      };

      /** Register the college folder as a workspace and start a session in it. */
      const startConversation = async (college) => {
        const session = props.session;
        /* Reuse the workspace already registered for this folder: creating it
           again would leave duplicates behind. */
        let workspaceId = await session.findWorkspace(college.folder);
        if (!workspaceId) {
          const created = await session.createWorkspace(college.folder);
          workspaceId = session.workspaceIdOf(created);
        }
        if (!workspaceId) throw new Error(t('chatNoWorkspace'));
        const sessionId = await session.connect(workspaceId);
        /* connect creates the session; this is what navigates to it. */
        if (sessionId) session.open(sessionId);
        return { workspaceId, sessionId: sessionId || '' };
      };

      /** Header action: workspace for the selected college, then a new chat. */
      const openConversation = async () => {
        if (!startCollege) return;
        setChatBusy(true);
        setChatError('');
        try {
          const started = await startConversation(startCollege);
          /* Land on the conversation with the manager beside it. */
          if (props.openTab) props.openTab();
          showNotice(started.sessionId ? t('openChatDone') : t('openChatUntitled'));
        } catch (error) {
          setChatError(String((error && error.message) || error));
        } finally {
          setChatBusy(false);
        }
      };

      const createChat = async () => {
        if (!chatCollege) return;
        setChatBusy(true);
        setChatError('');
        try {
          const started = await startConversation(chatCollege);
          const stamp = new Date().toLocaleString('zh-CN', { hour12: false });
          const result = await chatApi({
            action: 'create',
            collegeId: chatCollege.id,
            title: t('chatTitle') + ' ' + stamp,
          });
          if (started.sessionId) {
            await chatApi({
              action: 'meta',
              collegeId: chatCollege.id,
              file: result.file,
              sessionId: started.sessionId,
            });
          }
          await refreshChats();
        } catch (error) {
          setChatError(String((error && error.message) || error));
        } finally {
          setChatBusy(false);
        }
      };

      const pickChat = async (item) => {
        if (!chatCollege) return;
        setChatMenuOpen(false);
        setChatBusy(true);
        setChatError('');
        try {
          const result = await chatApi({ action: 'read', collegeId: chatCollege.id, file: item.file });
          const match = /会话[：:]\s*([A-Za-z0-9_-]+)/.exec(result.content || '');
          if (match && props.session && props.session.open(match[1])) {
            return;
          }
          /* No session marker (made on another device, or older): open the same
             folder as a fresh conversation. */
          await createChat();
        } catch (error) {
          setChatError(String((error && error.message) || error));
        } finally {
          setChatBusy(false);
        }
      };

      const renderChat = () => {
        if (!chatCollege) return null;
        return h(
          'div',
          { className: 'dsh-mooc-chat' },
          h(
            'div',
            { className: 'dsh-mooc-chatHead' },
            h('span', { className: 'dsh-mooc-chatTitle' }, t('chatTitle')),
            h(
              'button',
              {
                type: 'button',
                className: 'dsh-mooc-btn dsh-mooc-btnPrimary',
                disabled: chatBusy,
                onClick: createChat,
              },
              '+ ' + t('chatCreate'),
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'dsh-mooc-newBtn',
                onClick: () => {
                  const next = !chatMenuOpen;
                  setChatMenuOpen(next);
                  if (next) refreshChats();
                },
              },
              t('chatPick') + ' ▾',
            ),
            chatMenuOpen
              ? h(
                  'div',
                  { className: 'dsh-mooc-chatMenuLayer', onMouseDown: () => setChatMenuOpen(false) },
                  h(
                    'div',
                    { className: 'dsh-mooc-chatMenu', onMouseDown: stop },
                    h(
                      'button',
                      { type: 'button', className: 'dsh-mooc-chatMenuItem', onClick: () => refreshChats() },
                      h('span', { className: 'dsh-mooc-chatMenuItemName' }, t('chatRefresh')),
                      h('span', { className: 'dsh-mooc-chatMenuItemMeta' }, t('chatRefreshHint')),
                    ),
                    chatList.length === 0
                      ? h(
                          'span',
                          { className: 'dsh-mooc-chatMenuItemMeta', style: { padding: '6px 10px' } },
                          t('chatEmpty'),
                        )
                      : chatList.map((item) =>
                          h(
                            'button',
                            {
                              key: item.file,
                              type: 'button',
                              className: 'dsh-mooc-chatMenuItem',
                              onClick: () => pickChat(item),
                            },
                            h('span', { className: 'dsh-mooc-chatMenuItemName' }, item.title),
                            h(
                              'span',
                              { className: 'dsh-mooc-chatMenuItemMeta' },
                              new Date(item.updatedAt).toLocaleString('zh-CN', { hour12: false }),
                            ),
                          ),
                        ),
                  ),
                )
              : null,
          ),
          h(
            'div',
            { className: 'dsh-mooc-chatBody' },
            chatList.length === 0
              ? h('p', { className: 'dsh-mooc-chatEmpty' }, t('chatEmpty'))
              : chatList.map((item) =>
                  h(
                    'button',
                    {
                      key: item.file,
                      type: 'button',
                      className: 'dsh-mooc-chatItem',
                      onClick: () => pickChat(item),
                    },
                    h('span', { className: 'dsh-mooc-chatItemName' }, item.title),
                    h(
                      'span',
                      { className: 'dsh-mooc-chatItemMeta' },
                      new Date(item.updatedAt).toLocaleString('zh-CN', { hour12: false }),
                    ),
                  ),
                ),
            chatError ? h('p', { className: 'dsh-mooc-chatError' }, chatError) : null,
          ),
        );
      };

      const renderChatLegacy = () => {
        if (!chatCollege) return null;
        const blocks = parseTranscript(chatContent);
        return h(
          'div',
          { className: 'dsh-mooc-chat' },
          h(
            'div',
            { className: 'dsh-mooc-chatHead' },
            chatFile
              ? h(
                  'button',
                  {
                    type: 'button',
                    className: 'dsh-mooc-newBtn',
                    onClick: () => {
                      setChatFile(null);
                      setChatContent('');
                    },
                  },
                  '‹ ' + t('chatBack'),
                )
              : null,
            h(
              'span',
              { className: 'dsh-mooc-chatTitle', title: chatFile || '' },
              chatFile ? chatFile.replace(/\.md$/i, '') : t('chatTitle'),
            ),
            h(
              'button',
              { type: 'button', className: 'dsh-mooc-newBtn', disabled: chatBusy, onClick: createChat },
              '+ ' + t('chatNew'),
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'dsh-mooc-newBtn',
                onClick: () => {
                  const next = !chatMenuOpen;
                  setChatMenuOpen(next);
                  if (next) refreshChats();
                },
              },
              t('chatPick') + ' ▾',
            ),
            chatMenuOpen
              ? h(
                  'div',
                  { className: 'dsh-mooc-chatMenuLayer', onMouseDown: () => setChatMenuOpen(false) },
                  h(
                    'div',
                    { className: 'dsh-mooc-chatMenu', onMouseDown: stop },
                    h(
                      'button',
                      {
                        type: 'button',
                        className: 'dsh-mooc-chatMenuItem',
                        onClick: () => refreshChats(),
                      },
                      h('span', { className: 'dsh-mooc-chatMenuItemName' }, t('chatRefresh')),
                      h('span', { className: 'dsh-mooc-chatMenuItemMeta' }, t('chatRefreshHint')),
                    ),
                    chatList.length === 0
                      ? h('span', { className: 'dsh-mooc-chatMenuItemMeta', style: { padding: '6px 10px' } }, t('chatEmpty'))
                      : chatList.map((item) =>
                          h(
                            'button',
                            {
                              key: item.file,
                              type: 'button',
                              className: 'dsh-mooc-chatMenuItem',
                              onClick: () => {
                                setChatMenuOpen(false);
                                openChat(item.file);
                              },
                            },
                            h('span', { className: 'dsh-mooc-chatMenuItemName' }, item.title),
                            h(
                              'span',
                              { className: 'dsh-mooc-chatMenuItemMeta' },
                              new Date(item.updatedAt).toLocaleString('zh-CN', { hour12: false }),
                            ),
                          ),
                        ),
                  ),
                )
              : null,
          ),
          h(
            'div',
            { className: 'dsh-mooc-chatBody' },
            chatFile
              ? blocks.length === 0
                ? h('p', { className: 'dsh-mooc-chatEmpty' }, t('chatEmptyThread'))
                : blocks.map((block, index) =>
                    h(
                      'div',
                      { key: index, className: 'dsh-mooc-chatMsg' },
                      h('p', { className: 'dsh-mooc-chatWho' }, block.role),
                      h('p', { className: 'dsh-mooc-chatText' }, block.text),
                    ),
                  )
              : chatList.length === 0
                ? h('p', { className: 'dsh-mooc-chatEmpty' }, t('chatEmpty'))
                : chatList.map((item) =>
                    h(
                      'button',
                      {
                        key: item.file,
                        type: 'button',
                        className: 'dsh-mooc-chatItem',
                        onClick: () => openChat(item.file),
                      },
                      h('span', { className: 'dsh-mooc-chatItemName' }, item.title),
                      h(
                        'span',
                        { className: 'dsh-mooc-chatItemMeta' },
                        new Date(item.updatedAt).toLocaleString('zh-CN', { hour12: false }),
                      ),
                    ),
                  ),
            chatError ? h('p', { className: 'dsh-mooc-chatError' }, chatError) : null,
          ),
          chatFile
            ? h(
                'div',
                { className: 'dsh-mooc-chatFoot' },
                h('textarea', {
                  className: 'dsh-mooc-chatInput',
                  value: chatDraft,
                  placeholder: t('chatPlaceholder'),
                  onChange: (event) => setChatDraft(event.target.value),
                }),
                h(
                  'div',
                  { className: 'dsh-mooc-chatRow' },
                  h('span', { className: 'dsh-mooc-chatHint' }, t('chatHint')),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'dsh-mooc-btn dsh-mooc-btnPrimary',
                      disabled: chatBusy || chatDraft.trim().length === 0,
                      onClick: sendChat,
                    },
                    t('chatSend'),
                  ),
                ),
              )
            : null,
        );
      };

      const commit = (next, resolvedIds) => {
        setState(next);
        pendingState.current = next;
        setSaveState('saving');
        if (saveTimer.current) clearTimeout(saveTimer.current);
        saveTimer.current = setTimeout(async () => {
          const snapshot = pendingState.current;
          if (!snapshot) return;
          try {
            const patches = buildPatches(snapshot, baselineRef.current);
            const pendingDeletes = {
              colleges: [...(deletesRef.current.colleges || [])],
              courses: [...(deletesRef.current.courses || [])],
              projects: [...(deletesRef.current.projects || [])],
            };
            const result = await saveRemote(snapshot, resolvedIds, patches, pendingDeletes);
            deletesRef.current = { colleges: [], courses: [], projects: [] };
            const echoed = result.state;
            baselineRef.current = echoed && Array.isArray(echoed.colleges) ? echoed : snapshot;
            setMode('host');
            setSaveState('saved');
            /* The other mount of this page (the right drawer) follows along. */
            try {
              window.dispatchEvent(
                new CustomEvent('mooc-admin:state', { detail: JSON.stringify(snapshot) }),
              );
            } catch (_error) {
              /* CustomEvent unavailable */
            }
            /* A folder that could not be written (offline share, permissions)
               must not fail silently. */
            if (Array.isArray(result.marks)) {
              const failed = result.marks.find((mark) => mark && mark.ok === false);
              if (failed) showNotice(t('markFailed') + '：' + (failed.error || failed.path || ''));
            }
            if (Array.isArray(result.folders)) {
              const failed = result.folders.find((folder) => folder && folder.ok === false);
              if (failed) showNotice(t('folderFailed') + '：' + (failed.error || failed.path || ''));
            }
            /* The Host writes the Markdown record on save and reports where it
               landed; show it without touching the saved document. */
            if (echoed && Array.isArray(echoed.colleges)) {
              setState((prev) => {
                if (!prev) return prev;
                let changed = false;
                const colleges = (prev.colleges || []).map((college) => {
                  const match = echoed.colleges.find((item) => item.id === college.id);
                  if (match && match.markPath !== undefined && match.markPath !== college.markPath) {
                    changed = true;
                    return { ...college, markPath: match.markPath };
                  }
                  return college;
                });
                return changed ? { ...prev, colleges } : prev;
              });
            }
            if (Array.isArray(echoed.pendingImport) && echoed.pendingImport.length > 0) {
              const first = echoed.pendingImport[0];
              setPendingApply({
                collegeId: first.collegeId,
                path: first.path,
                courses: first.courses || [],
              });
            }
            if (Array.isArray(echoed.conflicts) && echoed.conflicts.length > 0) {
              resolveConflicts(echoed.conflicts, snapshot);
            }
            /* 数据库模式：写库失败只提示，改动已落本地缓存。 */
            if (result.dbError) {
              showNotice(t('dbOffline') + '：' + result.dbError);
            }
          } catch (_error) {
            saveLocal(snapshot);
            setMode('local');
            setSaveState('local');
          }
        }, 320);
      };

      /**
       * 绑定文件夹：先把文件夹里已有的记录读进来（有就合并），并默认设为只读，
       * 这样「别人绑我的文件夹」只会读走内容，不会把记录写坏。
       */
      const findProjectById = (doc, projectId) => {
        for (const college of doc.colleges || []) {
          for (const course of college.courses || []) {
            const hit = (course.projects || []).find((project) => project.id === projectId);
            if (hit) return hit;
          }
        }
        return null;
      };

      const dbStatusText = (info) => {
        if (!info || !info.configured) return t('dbNotConfigured');
        if (info.status) return t('dbConnected').replace('{n}', String(info.status.projects));
        return t('dbBroken');
      };

      const openDbDialog = () => {
        const config = (dbInfo && dbInfo.config) || {};
        setDbDlg({
          host: config.host || DB_DEFAULTS.host,
          port: String(config.port || DB_DEFAULTS.port),
          database: config.database || DB_DEFAULTS.database,
          user: config.user || DB_DEFAULTS.user,
          password: config.password || '',
          busy: false,
          error: '',
          status: (dbInfo && dbInfo.status) || null,
        });
      };

      const saveDbConfig = async () => {
        if (!dbDlg) return;
        setDbDlg((prev) => ({ ...prev, busy: true, error: '' }));
        try {
          const response = await fetch(DB_API, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              config: {
                host: dbDlg.host,
                port: Number(dbDlg.port) || 5433,
                database: dbDlg.database,
                user: dbDlg.user,
                password: dbDlg.password,
              },
            }),
          });
          const text = await response.text();
          let body = null;
          try {
            body = text ? JSON.parse(text) : null;
          } catch (_error) {
            body = null;
          }
          if (!body || body.ok !== true) {
            /* 404 / 空响应 = 宿主还没加载数据库模块（新版才有的路由）。 */
            const fallback =
              response.status === 404 || !body ? t('hostTooOld') : 'HTTP ' + response.status;
            setDbDlg((prev) => ({
              ...prev,
              busy: false,
              error: (body && body.error) || fallback,
            }));
            return;
          }
          setDbInfo({ ok: true, configured: true, config: body.config, status: body.status, error: '' });
          setDbDlg(null);
          showNotice(t('dbSaved'));
          /* 立刻按新配置重新拉一次数据。 */
          const remote = await loadRemote();
          setState(remote);
          setMode('host');
        } catch (error) {
          setDbDlg((prev) => ({ ...prev, busy: false, error: String((error && error.message) || error) }));
        }
      };

      const clearDbConfig = async () => {
        try {
          await fetch(DB_API, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ clear: true }),
          });
        } catch (_error) {
          /* 忽略：清不掉也不影响本地 */
        }
        setDbInfo({ ok: true, configured: false, config: null, status: null, error: '' });
        setDbDlg(null);
        showNotice(t('dbCleared'));
      };

      /** 把当前数据写回各学院的记录 md（数据库模式下的「导出报表」）。 */
      const exportMarks = async () => {
        if (!state) return;
        try {
          const response = await fetch(EXPORT_API, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ state }),
          });
          const text = await response.text();
          let body = null;
          try {
            body = text ? JSON.parse(text) : null;
          } catch (_error) {
            body = null;
          }
          if (!body || body.ok !== true) {
            const hint =
              response.status === 404 || !body ? t('hostTooOld') : (body && body.error) || 'HTTP ' + response.status;
            showNotice(t('syncMdFailed') + '：' + hint);
            return;
          }
          const results = body.results || [];
          const done = results.filter((item) => item.ok);
          const failed = results.find((item) => !item.ok);
          let message = t('syncMdDone').replace('{n}', String(done.length));
          if (failed) message += '；' + (failed.name || '') + '：' + (failed.error || '失败');
          showNotice(message);
        } catch (error) {
          showNotice(t('syncMdFailed') + '：' + String((error && error.message) || error));
        }
      };

      const bindCollegeFolder = async (collegeId, folder) => {
        if (!state) return;
        let adopted = null;
        if (folder) {
          try {
            adopted = await adoptMark(folder);
          } catch (_error) {
            adopted = null;
          }
        }
        const next = clone(state);
        const target = (next.colleges || []).find((item) => item.id === collegeId);
        if (!target) return;
        target.folder = folder;
        const incoming = adopted ? toCourses(adopted.courses) : [];
        if (incoming.length > 0) {
          target.courses = mergeCourses(target.courses, incoming);
          target.readOnly = true;
          const nodes = incoming.reduce((sum, course) => sum + course.projects.length, 0);
          showNotice(
            t('adoptNotice')
              .replace('{courses}', String(incoming.length))
              .replace('{projects}', String(nodes)),
          );
        } else {
          target.readOnly = false;
        }
        commit(next);
      };

      const toggle = (id) => {
        setExpanded((prev) => {
          const next = new Set(prev);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          return next;
        });
      };

      const startDraft = (kind, collegeId, courseId) => {
        if (!state) return;
        setDraft({ kind, collegeId, courseId, value: '' });
        setPendingDelete(null);
      };

      const commitDraft = () => {
        const current = draft;
        if (!current) return;
        const name = String(current.value || '').trim();
        setDraft(null);
        if (!name) return;
        if (!state) return;
        const next = clone(state);
        if (current.kind === 'college') {
          const id = newId();
          next.colleges.unshift({ id, name, courses: [] });
          setExpanded((prev) => new Set(prev).add(id));
          setSelection({ kind: 'college', collegeId: id });
          commit(next);
          return;
        }
        const college = (next.colleges || []).find((item) => item.id === current.collegeId);
        if (!college) return;
        if (current.kind === 'course') {
          const id = newId();
          college.courses = college.courses || [];
          college.courses.push({ id, name, folder: '', projects: [] });
          setExpanded((prev) => new Set(prev).add(college.id));
          setSelection({ kind: 'course', collegeId: college.id, courseId: id });
          commit(next);
          return;
        }
        const course = (college.courses || []).find((item) => item.id === current.courseId);
        if (!course) return;
        const id = newId();
        course.projects = course.projects || [];
        course.projects.push({
          id,
          title: name,
          teacher: '',
          script: '',
          ppt: '',
          srt: '',
          avatar: '',
        });
        setExpanded((prev) => new Set(prev).add(college.id));
        /* Stay on the course: the new project joins the list below the button
           instead of replacing it with the project form. */
        setSelection({ kind: 'course', collegeId: college.id, courseId: course.id });
        commit(next);
      };

      const renameCollege = (collegeId, name) => {
        if (!state) return;
        const next = clone(state);
        const college = (next.colleges || []).find((item) => item.id === collegeId);
        if (!college) return;
        college.name = name;
        commit(next);
      };

      const renameCourse = (collegeId, courseId, name) => {
        if (!state) return;
        const next = clone(state);
        const college = (next.colleges || []).find((item) => item.id === collegeId);
        const course = college && (college.courses || []).find((item) => item.id === courseId);
        if (!course) return;
        course.name = name;
        commit(next);
      };

      const editProject = (collegeId, courseId, projectId, key, value) => {
        if (!state) return;
        const next = clone(state);
        const college = (next.colleges || []).find((item) => item.id === collegeId);
        const course = college && (college.courses || []).find((item) => item.id === courseId);
        const project = course && (course.projects || []).find((item) => item.id === projectId);
        if (!project) return;
        project[key] = value;
        commit(next);
      };

      /** Delete one node by its target coordinates. */
      const queueDelete = (kind, id) => {
        const bag = deletesRef.current;
        if (!bag[kind]) bag[kind] = [];
        if (!bag[kind].includes(id)) bag[kind].push(id);
      };

      const removeTarget = (target) => {
        if (!state || !target) return;
        const next = clone(state);
        /* 记下「明确点名要删」的 id：多设备下只删用户点掉的那些，
           不会因为自己的旧快照里没有别人新建的课程就把它删掉。 */
        if (target.kind === 'college') queueDelete('colleges', target.collegeId);
        else if (target.kind === 'course') queueDelete('courses', target.courseId);
        else queueDelete('projects', target.projectId);
        if (target.kind === 'college') {
          next.colleges = (next.colleges || []).filter((item) => item.id !== target.collegeId);
        } else {
          const college = (next.colleges || []).find((item) => item.id === target.collegeId);
          if (target.kind === 'course') {
            if (college) college.courses = (college.courses || []).filter((item) => item.id !== target.courseId);
          } else {
            const course = college && (college.courses || []).find((item) => item.id === target.courseId);
            if (course) course.projects = (course.projects || []).filter((item) => item.id !== target.projectId);
          }
        }
        if (selection && targetKey(selection) === targetKey(target)) setSelection(null);
        setPendingDelete(null);
        commit(next);
        showNotice(t('deletedNotice'));
      };

      const select = (next) => {
        setSelection(next);
        setPendingDelete(null);
        setDraft(null);
      };

      const openMenu = (event, target) => {
        event.preventDefault();
        event.stopPropagation();
        setPendingDelete(null);
        setMenu({ ...target, x: event.clientX, y: event.clientY });
      };

      const startRename = (target) => {
        setRenaming({ ...target, value: target.label || '' });
        setMenu(null);
      };

      const commitRename = () => {
        const current = renaming;
        if (!current) return;
        const value = String(current.value || '').trim();
        setRenaming(null);
        if (!value) return;
        if (current.kind === 'college') renameCollege(current.collegeId, value);
        else if (current.kind === 'course') renameCourse(current.collegeId, current.courseId, value);
        else editProject(current.collegeId, current.courseId, current.projectId, 'title', value);
      };

      const isRenaming = (target) => {
        if (!renaming || renaming.kind !== target.kind) return false;
        if (target.kind === 'college') return renaming.collegeId === target.collegeId;
        if (target.kind === 'course') return renaming.courseId === target.courseId;
        return renaming.projectId === target.projectId;
      };

      const renameInput = () =>
        h('input', {
          className: 'dsh-mooc-rename',
          autoFocus: true,
          value: renaming.value,
          onFocus: (event) => event.target.select(),
          onClick: (event) => event.stopPropagation(),
          onContextMenu: (event) => event.stopPropagation(),
          onChange: (event) => setRenaming((prev) => ({ ...prev, value: event.target.value })),
          onKeyDown: (event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              commitRename();
            } else if (event.key === 'Escape') {
              event.preventDefault();
              setRenaming(null);
            }
          },
          onBlur: () => setRenaming(null),
        });

      const draftRow = () =>
        h(
          'div',
          { className: 'dsh-mooc-draft' },
          h('input', {
            className: 'dsh-mooc-draftInput',
            autoFocus: true,
            value: draft.value,
            placeholder: t('namePlaceholder'),
            onChange: (event) => setDraft((prev) => ({ ...prev, value: event.target.value })),
            onKeyDown: (event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                commitDraft();
              } else if (event.key === 'Escape') {
                event.preventDefault();
                setDraft(null);
              }
            },
            onBlur: () => setDraft(null),
          }),
        );

      const keyActivate = (run) => (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          run();
        }
      };

      const stop = (event) => event.stopPropagation();

      const renderCourse = (college, course) => {
        const target = {
          kind: 'course',
          collegeId: college.id,
          courseId: course.id,
          label: course.name || '',
        };
        /* a project selection keeps its parent course highlighted */
        const on = selection && selection.courseId === course.id;
        const choose = () => select({ kind: 'course', collegeId: college.id, courseId: course.id });
        return h(
          'div',
          {
            key: course.id,
            className: 'dsh-mooc-row',
            'data-on': on ? 'true' : 'false',
            role: 'treeitem',
            tabIndex: 0,
            onClick: choose,
            onKeyDown: keyActivate(choose),
            onContextMenu: (event) => openMenu(event, target),
          },
          h('span', { className: 'dsh-mooc-caret' }),
          isRenaming(target)
            ? renameInput()
            : h('span', { className: 'dsh-mooc-rowName' }, course.name || t('untitled')),
          h('span', { className: 'dsh-mooc-rowCount' }, String((course.projects || []).length)),
        );
      };

      const renderCollege = (college) => {
        const target = {
          kind: 'college',
          collegeId: college.id,
          label: college.name || '',
        };
        const open = expanded.has(college.id);
        const on = selection && selection.kind === 'college' && selection.collegeId === college.id;
        const choose = () => select({ kind: 'college', collegeId: college.id });
        return h(
          'div',
          { key: college.id },
          h(
            'div',
            {
              className: 'dsh-mooc-row',
              'data-on': on ? 'true' : 'false',
              role: 'treeitem',
              tabIndex: 0,
              onClick: choose,
              onKeyDown: keyActivate(choose),
              onContextMenu: (event) => openMenu(event, target),
            },
            h(
              'span',
              {
                className: 'dsh-mooc-caret',
                onClick: (event) => {
                  stop(event);
                  toggle(college.id);
                },
              },
              open ? '▾' : '▸',
            ),
            isRenaming(target)
              ? renameInput()
              : h('span', { className: 'dsh-mooc-rowName' }, college.name || t('untitled')),
            h('span', { className: 'dsh-mooc-rowCount' }, String((college.courses || []).length)),
          ),
          open
            ? h(
                'div',
                { className: 'dsh-mooc-children' },
                (!college.courses || college.courses.length === 0)
                  ? h('div', { className: 'dsh-mooc-emptyRow' }, t('emptyCourses'))
                  : null,
                [...(college.courses || [])]
                  .sort((left, right) => naturalCompare(left && left.name, right && right.name))
                  .map((course) => renderCourse(college, course)),
              )
            : null,
        );
      };

      const field = (label, value, onChange, options) => {
        const shared = {
          value: value || '',
          placeholder: options && options.placeholder ? options.placeholder : '',
          onChange: (event) => onChange(event.target.value),
        };
        return h(
          'label',
          { className: 'dsh-mooc-field' },
          h('span', { className: 'dsh-mooc-label' }, label),
          options && options.multiline
            ? h('textarea', { className: 'dsh-mooc-textarea', ...shared })
            : h('input', { className: 'dsh-mooc-input', ...shared }),
        );
      };

      /* One dialog for every editable value group: project cells and a
         college's bound folder. */
      const openFieldsDialog = (title, subtitle, fields, apply, canPickFolder) =>
        setEditingCell({
          title,
          subtitle,
          fields,
          apply,
          canPickFolder: canPickFolder === true,
        });

      const renderCellDialog = () => {
        if (!editingCell) return null;
        const fields = editingCell.fields;
        const updateField = (index, value) =>
          setEditingCell((prev) => ({
            ...prev,
            fields: prev.fields.map((field, at) => (at === index ? { ...field, value } : field)),
          }));
        const close = () => setEditingCell(null);
        const commitCell = () => {
          const current = editingCell;
          close();
          if (current && typeof current.apply === 'function') current.apply(current.fields);
        };
        const onKey = (event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            commitCell();
          } else if (event.key === 'Escape') {
            event.preventDefault();
            close();
          }
        };
        const canBrowse = editingCell.canPickFolder === true && typeof props.pickDirectory === 'function';
        const browse = async () => {
          try {
            const picked = await props.pickDirectory();
            if (picked) updateField(0, picked);
          } catch (_error) {
            /* the picker is optional */
          }
        };
        return h(
          'div',
          { className: 'dsh-mooc-dialogLayer', onMouseDown: close },
          h(
            'div',
            {
              className: 'dsh-mooc-dialog',
              role: 'dialog',
              'aria-modal': 'true',
              'aria-label': editingCell.title,
              onMouseDown: stop,
            },
            h(
              'div',
              { className: 'dsh-mooc-dialogHead' },
              h('span', { className: 'dsh-mooc-dialogTitle' }, editingCell.title),
              editingCell.subtitle
                ? h('span', { className: 'dsh-mooc-dialogSub' }, editingCell.subtitle)
                : null,
            ),
            ...fields.map((field, index) =>
              h(
                'label',
                { key: field.key, className: 'dsh-mooc-dialogField' },
                fields.length > 1
                  ? h('span', { className: 'dsh-mooc-dialogFieldLabel' }, field.label)
                  : null,
                h(
                  'div',
                  { className: 'dsh-mooc-dialogLine' },
                  h('input', {
                    className: 'dsh-mooc-dialogInput',
                    autoFocus: index === 0,
                    spellCheck: false,
                    value: field.value,
                    placeholder: fields.length > 1 ? field.label : t('pathPlaceholder'),
                    onChange: (event) => updateField(index, event.target.value),
                    onKeyDown: onKey,
                  }),
                  index === 0 && canBrowse
                    ? h(
                        'button',
                        { type: 'button', className: 'dsh-mooc-btn', onClick: browse },
                        t('browse'),
                      )
                    : null,
                ),
              ),
            ),
            h(
              'p',
              { className: 'dsh-mooc-dialogHint' },
              editingCell.canPickFolder ? t('folderHint') : t('pathHint'),
            ),
            h(
              'div',
              { className: 'dsh-mooc-dialogFoot' },
              h(
                'button',
                { type: 'button', className: 'dsh-mooc-btn', onClick: close },
                t('cancel'),
              ),
              h(
                'button',
                { type: 'button', className: 'dsh-mooc-btn dsh-mooc-btnPrimary', onClick: commitCell },
                t('confirm'),
              ),
            ),
          ),
        );
      };

      const listRow = (key, label, meta, target, onOpen) =>
        h(
          'div',
          {
            key,
            className: 'dsh-mooc-projRow',
            role: 'button',
            tabIndex: 0,
            onClick: onOpen,
            onKeyDown: keyActivate(onOpen),
            onContextMenu: (event) => openMenu(event, target),
          },
          isRenaming(target) ? renameInput() : h('span', { className: 'dsh-mooc-projName' }, label),
          meta ? h('span', { className: 'dsh-mooc-projMeta' }, meta) : null,
          h('span', { className: 'dsh-mooc-projGo' }, '›'),
        );

      /** Replace one college's courses with what its record file says. */
      const applyImport = () => {
        const pending = pendingApply;
        setPendingApply(null);
        if (!pending || !state) return;
        const next = clone(state);
        const college = (next.colleges || []).find((item) => item.id === pending.collegeId);
        if (!college) return;
        college.courses = mergeCourses(college.courses, pending.courses || []);
        /* 明确告诉宿主：这个学院的文件已经处理过，可以写回。 */
        commit(next, [pending.collegeId]);
      };

      /** 用本机记录覆盖文件夹里的记录（宿主已把它备份到 .mooc-backup）。 */
      const overwriteMark = () => {
        const pending = pendingApply;
        setPendingApply(null);
        if (!pending || !state) return;
        commit(clone(state), [pending.collegeId]);
      };

      const readCollegeMark = async (college) => {
        try {
          const result = await fetchMark(college.id);
          setPendingApply({
            collegeId: college.id,
            path: result.path || '',
            courses: result.courses || [],
          });
        } catch (_error) {
          setPendingApply({ collegeId: college.id, path: '', courses: [] });
        }
      };

      const renderImportDialog = () => {
        if (!pendingApply) return null;
        const courses = pendingApply.courses || [];
        const projects = courses.reduce((total, course) => total + (course.projects || []).length, 0);
        const empty = courses.length === 0;
        return h(
          'div',
          { className: 'dsh-mooc-dialogLayer', onMouseDown: () => setPendingApply(null) },
          h(
            'div',
            {
              className: 'dsh-mooc-dialog',
              role: 'dialog',
              'aria-modal': 'true',
              'aria-label': t('importTitle'),
              onMouseDown: stop,
            },
            h(
              'div',
              { className: 'dsh-mooc-dialogHead' },
              h('span', { className: 'dsh-mooc-dialogTitle' }, t('importTitle')),
              pendingApply.path
                ? h('span', { className: 'dsh-mooc-dialogSub', title: pendingApply.path }, baseName(pendingApply.path))
                : null,
            ),
            h(
              'p',
              { className: 'dsh-mooc-dialogHint' },
              empty
                ? t('importEmpty')
                : t('importIntro') +
                    ' ' +
                    courses.length +
                    ' ' +
                    t('importCourses') +
                    ' / ' +
                    projects +
                    ' ' +
                    t('importProjects'),
            ),
            empty ? null : h('p', { className: 'dsh-mooc-dialogMeta' }, t('importApplyNote')),
            h(
              'div',
              { className: 'dsh-mooc-dialogFoot' },
              h(
                'button',
                { type: 'button', className: 'dsh-mooc-btn', onClick: () => setPendingApply(null) },
                t('cancel'),
              ),
              empty
                ? null
                : h(
                    'button',
                    {
                      type: 'button',
                      className: 'dsh-mooc-btn',
                      title: t('overwriteHint'),
                      onClick: overwriteMark,
                    },
                    t('overwrite'),
                  ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'dsh-mooc-btn dsh-mooc-btnPrimary',
                  disabled: empty,
                  style: empty ? { opacity: 0.5, cursor: 'not-allowed' } : undefined,
                  onClick: applyImport,
                },
                t('read'),
              ),
            ),
          ),
        );
      };

      /* One project is one row of path cells — there is no project page. */
      /* 从记录文件新建学院：可以选文件夹（再点里面的 .md）、直接选 .md 文件、或粘贴路径。 */
      /* 数据库连接设置 */
      const renderDbDialog = () => {
        if (!dbDlg) return null;
        const field = (label, key, extra) =>
          h(
            'div',
            { className: 'dsh-mooc-dialogField' },
            h('span', { className: 'dsh-mooc-dialogFieldLabel' }, label),
            h('input', {
              className: 'dsh-mooc-dialogInput',
              value: dbDlg[key],
              ...(extra || {}),
              onChange: (event) => setDbDlg((prev) => ({ ...prev, [key]: event.target.value, error: '' })),
            }),
          );
        return h(
          'div',
          { className: 'dsh-mooc-dialogLayer', onMouseDown: () => setDbDlg(null) },
          h(
            'div',
            {
              className: 'dsh-mooc-dialog',
              role: 'dialog',
              'aria-modal': 'true',
              'aria-label': t('dbTitle'),
              onMouseDown: stop,
            },
            h(
              'div',
              { className: 'dsh-mooc-dialogHead' },
              h('span', { className: 'dsh-mooc-dialogTitle' }, t('dbTitle')),
              h('span', { className: 'dsh-mooc-dialogSub' }, dbStatusText(dbInfo)),
            ),
            h(
              'div',
              { className: 'dsh-mooc-dialogField' },
              field(t('dbHost'), 'host', { placeholder: DB_DEFAULTS.host, autoFocus: true }),
              field(t('dbPort'), 'port', { placeholder: DB_DEFAULTS.port }),
              field(t('dbName'), 'database', { placeholder: DB_DEFAULTS.database }),
              field(t('dbUser'), 'user', { placeholder: DB_DEFAULTS.user }),
              field(t('dbPassword'), 'password', { type: 'password', placeholder: '••••••' }),
              dbDlg.status
                ? h(
                    'p',
                    { className: 'dsh-mooc-dialogMeta' },
                    t('dbStatusLine')
                      .replace('{version}', String(dbDlg.status.version || '').split(' ').slice(0, 2).join(' '))
                      .replace('{colleges}', String(dbDlg.status.colleges))
                      .replace('{courses}', String(dbDlg.status.courses))
                      .replace('{projects}', String(dbDlg.status.projects)),
                  )
                : h('p', { className: 'dsh-mooc-dialogHint' }, t('dbHint')),
              dbDlg.error
                ? h('p', { className: 'dsh-mooc-dialogHint' }, t('importFailed') + '：' + dbDlg.error)
                : null,
            ),
            h(
              'div',
              { className: 'dsh-mooc-dialogFoot' },
              h('button', { type: 'button', className: 'dsh-mooc-btn', onClick: () => setDbDlg(null) }, t('cancel')),
              (dbInfo && dbInfo.configured)
                ? h(
                    'button',
                    { type: 'button', className: 'dsh-mooc-btn', onClick: clearDbConfig },
                    t('dbClear'),
                  )
                : null,
              h(
                'button',
                {
                  type: 'button',
                  className: 'dsh-mooc-btn dsh-mooc-btnPrimary',
                  disabled: dbDlg.busy,
                  onClick: saveDbConfig,
                },
                dbDlg.busy ? t('saving') : t('dbSave'),
              ),
            ),
          ),
        );
      };

      const renderImportCollegeDialog = () => {
        if (!importDlg) return null;
        const close = () => setImportDlg(null);
        const join = (folder, name) =>
          String(folder || '').replace(/[\\/]+$/, '') + '\\' + String(name || '');
        const setPath = (value) =>
          setImportDlg((prev) => ({ ...prev, path: value, info: null, error: '' }));
        const readPath = async (target) => {
          const value = String(target || '').trim();
          if (!value) return;
          setImportDlg((prev) => ({ ...prev, path: value, busy: true, error: '' }));
          try {
            const info = await adoptMark(value);
            setImportDlg((prev) => ({ ...prev, busy: false, info }));
          } catch (error) {
            setImportDlg((prev) => ({
              ...prev,
              busy: false,
              info: null,
              error: error && error.message ? error.message : String(error),
            }));
          }
        };
        /** 弹原生「选 .md 文件」对话框；选完就用它所在文件夹当学院文件夹。 */
        const pickMarkFile = async () => {
          setImportDlg((prev) => ({ ...prev, busy: true, error: '' }));
          try {
            const response = await fetch(PICK_API, {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ folder: importDlg.info && importDlg.info.folder }),
            });
            const body = await response.json().catch(() => ({}));
            if (!response.ok || !body || body.ok !== true) {
              throw new Error((body && body.error) || 'HTTP ' + response.status);
            }
            if (body.canceled || !body.path) {
              setImportDlg((prev) => ({ ...prev, busy: false }));
              return;
            }
            await readPath(body.path);
          } catch (error) {
            /* 原生对话框不可用时，退回浏览器文件选择（拿不到路径就只读内容）。 */
            setImportDlg((prev) => ({ ...prev, busy: false }));
            const el = document.getElementById('dsh-mooc-import-file');
            if (el) el.click();
            else setImportDlg((prev) => ({ ...prev, error: String((error && error.message) || error) }));
          }
        };
        const onFileChosen = async (event) => {
          const file = event.target.files && event.target.files[0];
          event.target.value = '';
          if (!file) return;
          if (file.path) {
            await readPath(file.path);
            return;
          }
          try {
            const text = await file.text();
            const parsed = parseMarkText(text);
            setImportDlg((prev) => ({
              ...prev,
              path: file.name,
              busy: false,
              info: {
                path: file.name,
                folder: '',
                files: [file.name],
                name: parsed.name,
                courses: parsed.courses,
                loose: true,
              },
              error: '',
            }));
          } catch (error) {
            setImportDlg((prev) => ({ ...prev, error: String((error && error.message) || error) }));
          }
        };
        const create = () => {
          const info = importDlg.info;
          if (!info || !state) return;
          const next = clone(state);
          const name =
            (info.name || '').trim() ||
            baseName(info.path).replace(/\.md$/i, '') ||
            t('untitled');
          const college = {
            id: newId(),
            name,
            folder: info.folder || '',
            readOnly: true,
            courses: toCourses(info.courses),
          };
          next.colleges.unshift(college);
          setImportDlg(null);
          select({ kind: 'college', collegeId: college.id });
          commit(next);
        };
        const courses = (importDlg.info && importDlg.info.courses) || [];
        const projects = courses.reduce((sum, course) => sum + (course.projects || []).length, 0);
        const ready = Boolean(importDlg.info);
        const candidates = (importDlg.info && importDlg.info.files) || [];
        return h(
          'div',
          { className: 'dsh-mooc-dialogLayer', onMouseDown: close },
          h(
            'div',
            {
              className: 'dsh-mooc-dialog',
              role: 'dialog',
              'aria-modal': 'true',
              'aria-label': t('importCollege'),
              onMouseDown: stop,
            },
            h(
              'div',
              { className: 'dsh-mooc-dialogHead' },
              h('span', { className: 'dsh-mooc-dialogTitle' }, t('importCollege')),
              importDlg.info && importDlg.info.path
                ? h(
                    'span',
                    { className: 'dsh-mooc-dialogSub', title: importDlg.info.path },
                    baseName(importDlg.info.path),
                  )
                : null,
            ),
            h(
              'div',
              { className: 'dsh-mooc-dialogField' },
              h('span', { className: 'dsh-mooc-dialogFieldLabel' }, t('importPathLabel')),
              h(
                'div',
                { className: 'dsh-mooc-dialogLine' },
                h('input', {
                  className: 'dsh-mooc-dialogInput',
                  autoFocus: true,
                  value: importDlg.path || '',
                  placeholder: t('importPathPlaceholder'),
                  onChange: (event) => setPath(event.target.value),
                  onKeyDown: (event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      readPath(importDlg.path);
                    } else if (event.key === 'Escape') {
                      event.preventDefault();
                      close();
                    }
                  },
                }),
              ),
              h(
                'div',
                { className: 'dsh-mooc-dialogLine' },
                h(
                  'button',
                  { type: 'button', className: 'dsh-mooc-btn', onClick: pickMarkFile },
                  t('browseFile'),
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dsh-mooc-btn',
                    disabled: importDlg.busy || !String(importDlg.path || '').trim(),
                    onClick: () => readPath(importDlg.path),
                  },
                  t('readFile'),
                ),
                h('input', {
                  id: 'dsh-mooc-import-file',
                  type: 'file',
                  accept: '.md,text/markdown,text/plain',
                  style: { display: 'none' },
                  onChange: onFileChosen,
                }),
              ),
              importDlg.error
                ? h('p', { className: 'dsh-mooc-dialogHint' }, t('importFailed') + '：' + importDlg.error)
                : ready
                  ? h(
                      'p',
                      { className: 'dsh-mooc-dialogMeta' },
                      t('importReadDone')
                        .replace('{courses}', String(courses.length))
                        .replace('{projects}', String(projects)),
                    )
                  : h('p', { className: 'dsh-mooc-dialogHint' }, t('importCollegeHint')),
              importDlg.info && importDlg.info.loose
                ? h('p', { className: 'dsh-mooc-dialogHint' }, t('importLoose'))
                : null,
              candidates.length > 1
                ? h(
                    'div',
                    { className: 'dsh-mooc-dialogField' },
                    h('span', { className: 'dsh-mooc-dialogFieldLabel' }, t('importOtherFiles')),
                    h(
                      'div',
                      { className: 'dsh-mooc-dialogLine' },
                      candidates.map((name) =>
                        h(
                          'button',
                          {
                            key: name,
                            type: 'button',
                            className: 'dsh-mooc-btn',
                            title: join(importDlg.info.folder, name),
                            onClick: () => readPath(join(importDlg.info.folder, name)),
                          },
                          name,
                        ),
                      ),
                    ),
                  )
                : null,
            ),
            h(
              'div',
              { className: 'dsh-mooc-dialogFoot' },
              h('button', { type: 'button', className: 'dsh-mooc-btn', onClick: close }, t('cancel')),
              h(
                'button',
                {
                  type: 'button',
                  className: 'dsh-mooc-btn dsh-mooc-btnPrimary',
                  disabled: !ready,
                  style: ready ? undefined : { opacity: 0.5, cursor: 'not-allowed' },
                  onClick: create,
                },
                t('importCreate'),
              ),
            ),
          ),
        );
      };

      const renderProjectRow = (college, course, project) => {
        const target = {
          kind: 'project',
          collegeId: college.id,
          courseId: course.id,
          projectId: project.id,
          label: project.title || '',
        };
        const openCell = (title, fields) =>
          openFieldsDialog(title, project.title || t('untitled'), fields, (values) => {
            if (!state) return;
            const next = clone(state);
            const nextCollege = (next.colleges || []).find((item) => item.id === college.id);
            const nextCourse =
              nextCollege && (nextCollege.courses || []).find((item) => item.id === course.id);
            const nextProject =
              nextCourse && (nextCourse.projects || []).find((item) => item.id === project.id);
            if (!nextProject) return;
            for (const field of values) {
              nextProject[field.key] = String(field.value || '').trim();
            }
            commit(next);
          });

        /* 标题是给人看的文字（讲次名），照常显示；
           路径类字段（文稿 / PPT / SRT / 数字人）只打绿点不显示路径。 */
        const textCell = (key, label) =>
          h(
            'button',
            {
              type: 'button',
              className: 'dsh-mooc-cell',
              'data-empty': project[key] ? 'false' : 'true',
              title: project[key] || '',
              onClick: () => openCell(label, [{ key, label, value: project[key] || '' }]),
            },
            h('span', { className: 'dsh-mooc-cellText' }, project[key] || '—'),
          );

        /* 路径类字段不显示路径，填了就打一个绿点。
           完整路径仍然放在 title 里，鼠标悬停可见，点开格子也能改。 */
        const cell = (key, label) => {
          const filled = Boolean(project[key]);
          return h(
            'button',
            {
              type: 'button',
              className: 'dsh-mooc-cell',
              'data-empty': filled ? 'false' : 'true',
              title: filled ? project[key] : '',
              onClick: () => openCell(label, [{ key, label, value: project[key] || '' }]),
            },
            filled
              ? h('span', { className: 'dsh-mooc-cellDot dsh-mooc-cellDotFilled', 'aria-hidden': true })
              : h('span', { className: 'dsh-mooc-cellText' }, '—'),
          );
        };

        /* 「完成」是个开关：点一下打勾（存 ✓），再点清除。 */
        const doneCell = () => {
          const on = Boolean(project.done);
          return h(
            'button',
            {
              type: 'button',
              className: 'dsh-mooc-cell dsh-mooc-doneCell',
              'data-empty': on ? 'false' : 'true',
              'aria-pressed': on ? 'true' : 'false',
              title: on ? t('doneOn') : t('doneOff'),
              onClick: () => {
                if (!state) return;
                const next = clone(state);
                const nextCollege = (next.colleges || []).find((item) => item.id === college.id);
                const nextCourse =
                  nextCollege && (nextCollege.courses || []).find((item) => item.id === course.id);
                const nextProject =
                  nextCourse && (nextCourse.projects || []).find((item) => item.id === project.id);
                if (!nextProject) return;
                nextProject.done = on ? '' : '✓';
                commit(next);
              },
            },
            h('span', { className: 'dsh-mooc-doneBox' + (on ? ' dsh-mooc-doneBoxOn' : '') }, on ? '✓' : ''),
          );
        };

        /* 教师名 is two values: the name as text, and the 人名条 as a path. */
        const teacherCell = h(
          'button',
          {
            type: 'button',
            className: 'dsh-mooc-cell',
            'data-empty': project.teacher || project.teacherBar ? 'false' : 'true',
            title: [project.teacher, project.teacherBar].filter(Boolean).join('\n'),
            onClick: () =>
              openCell(t('fTeacher'), [
                { key: 'teacher', label: t('fTeacher'), value: project.teacher || '' },
                { key: 'teacherBar', label: t('fTeacherBar'), value: project.teacherBar || '' },
              ]),
          },
          h('span', { className: 'dsh-mooc-cellText' }, project.teacher || '—'),
          project.teacherBar
            ? h('span', { className: 'dsh-mooc-cellDot', 'aria-hidden': true })
            : null,
        );
        return h(
          'div',
          {
            key: project.id,
            className: 'dsh-mooc-gridRow',
            onContextMenu: (event) => {
              const tag = event.target && event.target.tagName;
              /* the row menu belongs to the title cell, not to a path cell */
              if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
              openMenu(event, target);
            },
          },
          h(
            'span',
            { className: 'dsh-mooc-gridTitle' },
            isRenaming(target) ? renameInput() : h('span', { className: 'dsh-mooc-gridTitleText' }, project.title || t('untitled')),
          ),
          teacherCell,
          cell('script', t('fScript')),
          cell('ppt', t('fPpt')),
          cell('pptPretty', t('fPptPretty')),
          cell('ttsScript', t('fTtsScript')),
          cell('sampleAudio', t('fSampleAudio')),
          cell('sampleVideo', t('fSampleVideo')),
          cell('voice', t('fVoice')),
          cell('avatar', t('fAvatar')),
          cell('background', t('fBackground')),
          cell('srt', t('fSrt')),
          cell('opening', t('fOpening')),
          cell('heading', t('fHeading')),
          cell('ending', t('fEnding')),
          doneCell(),
        );
      };

      /** 课程备注：改完 700ms 防抖或失焦时写库（courseNotes → courses.note）。 */
      const setCourseNote = (collegeId, courseId, value) => {
        setState((prev) => {
          if (!prev) return prev;
          const next = clone(prev);
          const college = (next.colleges || []).find((item) => item.id === collegeId);
          const course = college && (college.courses || []).find((item) => item.id === courseId);
          if (!course) return prev;
          course.note = value;
          return next;
        });
        if (noteTimerRef.current) clearTimeout(noteTimerRef.current);
        noteTimerRef.current = setTimeout(() => {
          const snapshot = stateRef.current;
          if (!snapshot) return;
          saveRemote(snapshot, null, [], null, [{ id: courseId, note: value }]).then(
            (body) => {
              if (body && body.state && Array.isArray(body.state.colleges)) baselineRef.current = body.state;
            },
            () => {},
          );
        }, 700);
      };

      /** 底栏：采样声音总时长 + 可编辑备注。 */
      const courseFoot = (college, course) => {
        const projects = course.projects || [];
        let total = 0;
        const seen = new Set();
        let unique = 0;
        for (const project of projects) {
          const path = project.voice;
          if (!path) continue;
          const seconds = durations[path];
          if (typeof seconds === 'number') total += seconds;
          if (!seen.has(path)) {
            seen.add(path);
            if (typeof seconds === 'number') unique += seconds;
          }
        }
        return h(
          'div',
          { className: 'dsh-mooc-foot' },
          h(
            'span',
            { className: 'dsh-mooc-footStat', title: t('sampleAudioFootHint') },
            t('sampleAudioTotal') + '：',
            h('strong', { className: 'dsh-mooc-footValue' }, (total / 60).toFixed(1) + ' ' + t('minuteUnit')),
            h(
              'span',
              { className: 'dsh-mooc-footSub' },
              '（' + t('sampleAudioFootSub').replace('{n}', String(seen.size)).replace('{m}', (unique / 60).toFixed(1)) + '）',
            ),
          ),
          h(
            'label',
            { className: 'dsh-mooc-footNote' },
            h('span', { className: 'dsh-mooc-footLabel' }, t('courseNote')),
            h(NoteField, {
              key: course.id,
              value: course.note || '',
              placeholder: t('courseNotePlaceholder'),
              onChange: (event) => setCourseNote(college.id, course.id, event.target.value),
              onFocus: () => {
                noteFocusRef.current = true;
              },
              onBlur: () => {
                noteFocusRef.current = false;
                const snapshot = stateRef.current;
                if (!snapshot) return;
                const collegeNow = (snapshot.colleges || []).find((item) => item.id === college.id);
                const courseNow = collegeNow && (collegeNow.courses || []).find((item) => item.id === course.id);
                if (!courseNow) return;
                if (noteTimerRef.current) {
                  clearTimeout(noteTimerRef.current);
                  noteTimerRef.current = null;
                }
                saveRemote(snapshot, null, [], null, [{ id: course.id, note: courseNow.note || '' }]).then(
                  (body) => {
                    if (body && body.state && Array.isArray(body.state.colleges)) baselineRef.current = body.state;
                  },
                  () => {},
                );
              },
            }),
          ),
        );
      };

      const renderDetail = () => {
        if (!state) {
          return h(
            'div',
            { className: 'dsh-mooc-blank' },
            h('p', { className: 'dsh-mooc-blankText' }, t('loading')),
          );
        }
        if (!selection) {
          return h(
            'div',
            { className: 'dsh-mooc-blank' },
            h('span', { className: 'dsh-mooc-mark' }, h(CapMark, { size: 20 })),
            h('p', { className: 'dsh-mooc-blankTitle' }, t('detailEmpty')),
            h('p', { className: 'dsh-mooc-blankText' }, t('detailHint')),
          );
        }
        const college = (state.colleges || []).find((item) => item.id === selection.collegeId);
        if (!college) {
          return h(
            'div',
            { className: 'dsh-mooc-blank' },
            h('p', { className: 'dsh-mooc-blankText' }, t('detailEmpty')),
          );
        }

        if (selection.kind === 'college') {
          const drafting = draft && draft.kind === 'course' && draft.collegeId === college.id;
          return h(
            'div',
            { className: 'dsh-mooc-detail' },
            h(
              'div',
              { className: 'dsh-mooc-detailHead' },
              h(
                'div',
                null,
                h('p', { className: 'dsh-mooc-crumb' }, t('treeHead')),
                h('h2', { className: 'dsh-mooc-detailTitle' }, college.name || t('untitled')),
              ),
              h('span', { className: 'dsh-mooc-status' }, (college.courses || []).length + ' ' + t('courseCount')),
            ),
            h(
              'div',
              { className: 'dsh-mooc-detailBody' },
              h(
                'div',
                { className: 'dsh-mooc-field' },
                h('span', { className: 'dsh-mooc-label' }, t('folder')),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dsh-mooc-pathField',
                    'data-empty': college.folder ? 'false' : 'true',
                    title: college.folder || '',
                    onClick: () =>
                      openFieldsDialog(
                        t('folder'),
                        college.name || t('untitled'),
                        [{ key: 'folder', label: t('folder'), value: college.folder || '' }],
                        (values) => {
                          bindCollegeFolder(college.id, String(values[0].value || '').trim());
                        },
                        true,
                      ),
                  },
                  h(
                    'span',
                    { className: 'dsh-mooc-pathFieldText' },
                    college.folder || t('folderUnbound'),
                  ),
                  h('span', { className: 'dsh-mooc-pathFieldGo' }, '…'),
                ),
                college.markPath
                  ? h(
                      'p',
                      { className: 'dsh-mooc-meta', title: college.markPath },
                      t('markLine') + '：' + baseName(college.markPath),
                    )
                  : null,
                college.folder
                  ? h(
                      'div',
                      { className: 'dsh-mooc-inlineActions' },
                      h(
                        'button',
                        {
                          type: 'button',
                          className: 'dsh-mooc-btn',
                          onClick: () => readCollegeMark(college),
                        },
                        t('readMark'),
                      ),
                      h(
                        'button',
                        {
                          type: 'button',
                          className: 'dsh-mooc-btn',
                          title: t('readOnlyHint'),
                          onClick: () => {
                            if (!state) return;
                            const next = clone(state);
                            const target = (next.colleges || []).find((item) => item.id === college.id);
                            if (!target) return;
                            target.readOnly = target.readOnly !== true;
                            commit(next);
                            showNotice(target.readOnly ? t('readOnlyOn') : t('allowWriteDone'));
                          },
                        },
                        college.readOnly === true ? t('allowWrite') : t('makeReadOnly'),
                      ),
                      college.readOnly === true
                        ? h('span', { className: 'dsh-mooc-status' }, t('readOnlyBadge'))
                        : null,
                    )
                  : null,
              ),
              h(
                'div',
                { className: 'dsh-mooc-section' },
                h(
                  'div',
                  { className: 'dsh-mooc-sectionHead' },
                  h('span', { className: 'dsh-mooc-sectionTitle' }, t('courseShort')),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'dsh-mooc-btn',
                      onClick: () => startDraft('course', college.id),
                    },
                    '+ ' + t('newCourse'),
                  ),
                ),
                drafting ? draftRow() : null,
                !drafting && (!college.courses || college.courses.length === 0)
                  ? h('p', { className: 'dsh-mooc-meta' }, t('emptyCourses'))
                  : null,
                [...(college.courses || [])]
                  .sort((left, right) => naturalCompare(left && left.name, right && right.name))
                  .map((item) =>
                  listRow(
                    item.id,
                    item.name || t('untitled'),
                    (item.projects || []).length + ' ' + t('projectCount'),
                    {
                      kind: 'course',
                      collegeId: college.id,
                      courseId: item.id,
                      label: item.name || '',
                    },
                    () => select({ kind: 'course', collegeId: college.id, courseId: item.id }),
                  ),
                ),
              ),
            ),
          );
        }

        const course = (college.courses || []).find((item) => item.id === selection.courseId);
        if (!course) {
          return h(
            'div',
            { className: 'dsh-mooc-blank' },
            h('p', { className: 'dsh-mooc-blankText' }, t('detailEmpty')),
          );
        }

        if (selection.kind === 'course' || selection.projectId) {
          const drafting = draft && draft.kind === 'project' && draft.courseId === course.id;
          return h(
            'div',
            { className: 'dsh-mooc-detail' },
            h(
              'div',
              { className: 'dsh-mooc-detailHead' },
              h(
                'div',
                null,
                h('p', { className: 'dsh-mooc-crumb' }, (college.name || t('untitled')) + ' · ' + t('courseShort')),
                h('h2', { className: 'dsh-mooc-detailTitle' }, course.name || t('untitled')),
              ),
              h('span', { className: 'dsh-mooc-status' }, (course.projects || []).length + ' ' + t('projectCount')),
            ),
            h(
              'div',
              { className: 'dsh-mooc-detailBody' },
              h(
                'div',
                { className: 'dsh-mooc-field' },
                h('span', { className: 'dsh-mooc-label' }, t('productionFolder')),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dsh-mooc-pathField',
                    'data-empty': course.folder ? 'false' : 'true',
                    title: course.folder || '',
                    onClick: () =>
                      openFieldsDialog(
                        t('productionFolder'),
                        (college.name || t('untitled')) + ' · ' + (course.name || t('untitled')),
                        [{ key: 'folder', label: t('productionFolder'), value: course.folder || '' }],
                        (values) => {
                          if (!state) return;
                          const next = clone(state);
                          const nextCollege = (next.colleges || []).find((item) => item.id === college.id);
                          const nextCourse =
                            nextCollege && (nextCollege.courses || []).find((item) => item.id === course.id);
                          if (!nextCourse) return;
                          nextCourse.folder = String(values[0].value || '').trim();
                          commit(next);
                        },
                        true,
                      ),
                  },
                  h(
                    'span',
                    { className: 'dsh-mooc-pathFieldText' },
                    course.folder || t('productionUnbound'),
                  ),
                  h('span', { className: 'dsh-mooc-pathFieldGo' }, '…'),
                ),
              ),
              h(
                'div',
                { className: 'dsh-mooc-section' },
                h(
                  'div',
                  { className: 'dsh-mooc-sectionHead' },
                  h('span', { className: 'dsh-mooc-sectionTitle' }, t('projectShort')),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'dsh-mooc-btn',
                      onClick: () => startDraft('project', college.id, course.id),
                    },
                    '+ ' + t('newProject'),
                  ),
                ),
                drafting ? draftRow() : null,
                !drafting && (!course.projects || course.projects.length === 0)
                  ? h('p', { className: 'dsh-mooc-meta' }, t('emptyProjects'))
                  : null,
                (course.projects || []).length > 0
                  ? h(
                      'div',
                      { className: 'dsh-mooc-grid' },
                      h(
                        'div',
                        { className: 'dsh-mooc-gridRow dsh-mooc-gridHead' },
                        h('span', null, t('fTitle')),
                        h('span', null, t('fTeacher')),
                        h('span', null, t('fScript')),
                        h('span', null, t('fPpt')),
                        h('span', null, t('fPptPretty')),
                        h('span', null, t('fTtsScript')),
                        h('span', null, t('fSampleAudio')),
                        h('span', null, t('fSampleVideo')),
                        h('span', null, t('fVoice')),
                        h('span', null, t('fAvatar')),
                        h('span', null, t('fBackground')),
                        h('span', null, t('fSrt')),
                        h('span', null, t('fOpening')),
                        h('span', null, t('fHeading')),
                        h('span', null, t('fEnding')),
                        h('span', null, t('fDone')),
                      ),
                      sortedByTitle(course.projects).map((item) => renderProjectRow(college, course, item)),
                    )
                  : null,
              ),
            ),
            courseFoot(college, course),
          );
        }
      };

      const renderMenu = () => {
        if (!menu) return null;
        const armed = pendingDelete === targetKey(menu);
        const items = [
          { label: t('rename'), run: () => startRename(menu) },
        ];
        if (menu.kind === 'college') {
          items.push({
            label: t('newCourse'),
            run: () => {
              setMenu(null);
              select({ kind: 'college', collegeId: menu.collegeId });
              startDraft('course', menu.collegeId);
            },
          });
        }
        if (menu.kind === 'course') {
          items.push({
            label: t('newProject'),
            run: () => {
              setMenu(null);
              select({ kind: 'course', collegeId: menu.collegeId, courseId: menu.courseId });
              startDraft('project', menu.collegeId, menu.courseId);
            },
          });
        }
        items.push({
          label: armed ? t('confirmDelete') : t('delete'),
          danger: true,
          run: () => {
            if (armed) {
              removeTarget(menu);
              setMenu(null);
              return;
            }
            setPendingDelete(targetKey(menu));
            if (deleteTimer.current) clearTimeout(deleteTimer.current);
            deleteTimer.current = setTimeout(() => setPendingDelete(null), 3000);
          },
        });

        const maxX = Math.max(8, (window.innerWidth || 1200) - 200);
        const maxY = Math.max(8, (window.innerHeight || 800) - 190);
        return h(
          'div',
          { className: 'dsh-mooc-menuLayer', onMouseDown: () => setMenu(null) },
          h(
            'div',
            {
              className: 'dsh-mooc-menu',
              role: 'menu',
              style: {
                left: Math.min(menu.x, maxX),
                top: Math.min(menu.y, maxY),
              },
              onMouseDown: stop,
              onContextMenu: (event) => event.preventDefault(),
            },
            items.map((item, index) =>
              h(
                'button',
                {
                  key: item.label + index,
                  type: 'button',
                  role: 'menuitem',
                  className: 'dsh-mooc-menuItem',
                  'data-danger': item.danger ? 'true' : 'false',
                  onClick: item.run,
                },
                item.label,
              ),
            ),
          ),
        );
      };

      const statusText =
        saveState === 'saving' ? t('saving') : saveState === 'saved' ? t('saved') : '';

      /* 有人正在编辑 / 有弹窗 / 正在保存时，后台刷新让路。 */
      stateRef.current = state;
      busyRef.current =
        saveState === 'saving' ||
        noteFocusRef.current ||
        Boolean(editingCell || draft || renaming || dbDlg || importDlg || pendingApply || pendingDelete);

      return h(
        'div',
        { className: 'dsh-mooc-root' },
        h('style', null, css),
        h(
          'div',
          { className: 'dsh-mooc-inner' },
          h(
            'header',
            { className: 'dsh-mooc-head' },
            h('span', { className: 'dsh-mooc-mark' }, h(CapMark, { size: 20 })),
            h(
              'div',
              { className: 'dsh-mooc-headText' },
              h('h1', { className: 'dsh-mooc-title' }, t('nav')),
              h('p', { className: 'dsh-mooc-sub' }, t('subtitle')),
            ),
            h(
              'div',
              { className: 'dsh-mooc-headActions' },
              notice
                ? h('span', { className: 'dsh-mooc-status' }, notice)
                : statusText
                  ? h('span', { className: 'dsh-mooc-status' }, statusText)
                  : null,
              startCollege
                ? h(
                    'button',
                    {
                      type: 'button',
                      className: 'dsh-mooc-newBtn',
                      title: t('openDirHint'),
                      onClick: async () => {
                        const opened = await props.openPath(startCollege.folder);
                        if (!opened) showNotice(t('openDirFailed'));
                      },
                    },
                    t('openDir'),
                  )
                : null,
              h(
                'button',
                {
                  type: 'button',
                  className: 'dsh-mooc-newBtn',
                  title: t('dbHint'),
                  onClick: openDbDialog,
                },
                (dbInfo && dbInfo.configured && dbInfo.status ? '● ' : '○ ') + t('dbButton'),
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'dsh-mooc-newBtn',
                  title: t('syncMdHint'),
                  onClick: exportMarks,
                },
                t('syncMd'),
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'dsh-mooc-newBtn',
                  disabled: !startCollege || chatBusy,
                  title: startCollege ? t('openChatHint') : t('openChatNoCollege'),
                  onClick: openConversation,
                },
                t('openChat'),
              ),
            ),
          ),
          conflict
            ? h(
                'div',
                { className: 'dsh-mooc-banner' },
                h(
                  'span',
                  { className: 'dsh-mooc-bannerText', title: conflict.backupPath },
                  t('conflictChanged') + ' · ' + baseName(conflict.backupPath),
                ),
                h(
                  'button',
                  { type: 'button', className: 'dsh-mooc-btn', onClick: () => setConflict(null) },
                  t('ignore'),
                ),
              )
            : null,
          mode === 'local' ? h('div', { className: 'dsh-mooc-notice' }, t('localNotice')) : null,
          h(
            'div',
            { className: 'dsh-mooc-body' },
            h(
              'div',
              { className: 'dsh-mooc-tree' },
              h(
                'div',
                { className: 'dsh-mooc-treeHead' },
                h('span', null, t('treeHead')),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dsh-mooc-newBtn',
                    onClick: () => startDraft('college'),
                  },
                  '+ ' + t('newCollege'),
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dsh-mooc-newBtn',
                    title: t('importCollegeHint'),
                    onClick: () => setImportDlg({ path: '', info: null, busy: false, error: '' }),
                  },
                  t('importCollege'),
                ),
              ),
              h(
                'div',
                { className: 'dsh-mooc-treeBody' },
                draft && draft.kind === 'college' ? draftRow() : null,
                state && (state.colleges || []).length === 0 && !(draft && draft.kind === 'college')
                  ? h('div', { className: 'dsh-mooc-emptyRow' }, t('emptyColleges'))
                  : null,
                (state ? state.colleges || [] : []).map(renderCollege),
              ),
            ),
            renderDetail(),
          ),
        ),
        renderMenu(),
        renderCellDialog(),
        renderImportDialog(),
        renderImportCollegeDialog(),
        renderDbDialog(),
      );
    }

    /**
     * The right-hand drawer: the same manager, mounted over the whole frame so
     * it can sit beside the conversation. Both mounts share one document
     * through the `mooc-admin:state` broadcast.
     */
    function Drawer(props) {
      const [open, setOpen] = React.useState(false);
      React.useEffect(() => {
        const onOpen = (event) => {
          if (event && event.detail) setOpen(true);
        };
        window.addEventListener('mooc-admin:drawer', onOpen);
        return () => window.removeEventListener('mooc-admin:drawer', onOpen);
      }, []);
      if (!open) {
        return h(
          'button',
          {
            type: 'button',
            className: 'dsh-mooc-drawerToggle',
            title: props.t('drawerOpen'),
            onClick: () => setOpen(true),
          },
          props.t('nav'),
        );
      }
      return h(
        'aside',
        { className: 'dsh-mooc-drawer' },
        h('style', null, css),
        h(
          'div',
          { className: 'dsh-mooc-drawerBar' },
          h('span', { className: 'dsh-mooc-title' }, props.t('nav')),
          h(
            'button',
            {
              type: 'button',
              className: 'dsh-mooc-newBtn',
              style: { marginLeft: 'auto' },
              title: props.t('drawerClose'),
              onClick: () => setOpen(false),
            },
            '✕',
          ),
        ),
        h(
          'div',
          { className: 'dsh-mooc-drawerBody' },
          h(Manager, {
            t: props.t,
            locale: props.locale,
            api: props.api,
            session: props.session,
            pickDirectory: props.pickDirectory,
          }),
        ),
      );
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        let openTabFor;
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'mooc-admin: dictionaries');
        const bound = ctx.locale.bind(NS);
        /* If the host's active locale has no dictionary, keep the page readable
           instead of printing raw keys. */
        const t = (key) => {
          const value = bound(key);
          if (typeof value === 'string' && value !== key) return value;
          return zh[key] !== undefined ? zh[key] : key;
        };

        /* Optional: the shell's own folder picker, used by a college's 文件夹. */
        let pickFolder;
        ctx.effect(
          () =>
            ctx.inject(['uiWorkspace'], (scoped) => {
              pickFolder = () => scoped.uiWorkspace.pickDirectory();
              return () => {
                pickFolder = undefined;
              };
            }),
          'mooc-admin: folder picker',
        );

        /* Conversations are real sessions inside the college folder, so the two
           workspace services are injected rather than read off the context. */

        let workspaces;
        ctx.effect(
          () =>
            ctx.inject(['workspaces'], (scoped) => {
              workspaces = scoped.workspaces;
              return () => {
                workspaces = undefined;
              };
            }),
          'mooc-admin: workspaces',
        );

        let uiWorkspace;
        ctx.effect(
          () =>
            ctx.inject(['uiWorkspace'], (scoped) => {
              uiWorkspace = scoped.uiWorkspace;
              return () => {
                uiWorkspace = undefined;
              };
            }),
          'mooc-admin: ui workspace',
        );

        const sessionBridge = {
          workspaceIdOf: (value) => {
            if (!value) return '';
            if (typeof value === 'string') return value;
            return value.id || value.workspaceId || value.key || (value.workspace && value.workspace.id) || '';
          },
          samePath: (left, right) =>
            String(left || '').replace(/[\\/]+$/, '').toLowerCase() ===
            String(right || '').replace(/[\\/]+$/, '').toLowerCase(),
          createWorkspace: (path) => {
            if (!workspaces || typeof workspaces.create !== 'function') {
              return Promise.reject(new Error('workspaces service unavailable'));
            }
            return workspaces.create({ path });
          },
          findWorkspace: async (path) => {
            if (!workspaces || typeof workspaces.list !== 'function') return '';
            const list = await workspaces.list();
            const bridge = sessionBridge;
            const found = bridge.workspaceArray(list).find((item) => bridge.samePath(item && item.path, path));
            return bridge.workspaceIdOf(found);
          },
          workspaceArray: (value) => {
            if (Array.isArray(value)) return value;
            if (value && Array.isArray(value.workspaces)) return value.workspaces;
            if (value && Array.isArray(value.items)) return value.items;
            return [];
          },
          listWorkspaces: async () => {
            if (!workspaces || typeof workspaces.list !== 'function') return [];
            try {
              const list = await workspaces.list();
              const bridge = sessionBridge;
              return bridge.workspaceArray(list).slice(0, 5).map((item) => ({
                id: bridge.workspaceIdOf(item),
                path: (item && item.path) || '',
                title: (item && item.title) || '',
              }));
            } catch (_error) {
              return [];
            }
          },
          connect: async (workspaceId) => {
            if (!uiWorkspace) return '';
            /* `openWorkspace` is the call the sidebar itself uses when you pick
               a workspace: it opens (or creates) that workspace's session. */
            if (typeof uiWorkspace.openWorkspace === 'function') {
              try {
                await uiWorkspace.openWorkspace(workspaceId);
                return '';
              } catch (error) {
                const message = String((error && error.message) || error);
                fetch(DEBUG_API, {
                  method: 'POST',
                  headers: { 'content-type': 'application/json' },
                  body: JSON.stringify({ label: 'openWorkspace-error', data: message }),
                }).catch(() => {});
              }
            }
            if (typeof uiWorkspace.connectWorkspace === 'function') {
              const sessionId = await uiWorkspace.connectWorkspace(workspaceId);
              return sessionId || '';
            }
            if (typeof uiWorkspace.startSession === 'function') {
              uiWorkspace.startSession(workspaceId);
            }
            return '';
          },
          open: (sessionId) => {
            if (!uiWorkspace || typeof uiWorkspace.openSession !== 'function') return false;
            try {
              uiWorkspace.openSession({ sessionId });
              return true;
            } catch (_error) {
              try {
                uiWorkspace.openSession(sessionId);
                return true;
              } catch (_second) {
                return false;
              }
            }
          },
        };

        function Page() {
          return h(Manager, {
            t,
            locale: ctx.locale,
            api: ctx,
            session: sessionBridge,
            openTab: () => (typeof openTabFor === 'function' ? openTabFor() : false),
            pickDirectory: () => (pickFolder ? pickFolder() : Promise.resolve(null)),
            openPath: async (path) => {
              try {
                const response = await fetch(OPEN_API, {
                  method: 'POST',
                  headers: { 'content-type': 'application/json' },
                  body: JSON.stringify({ path }),
                });
                if (!response.ok) return false;
                const body = await response.json();
                return Boolean(body && body.ok === true);
              } catch (_error) {
                return false;
              }
            },
          });
        }

        ctx.slots.inject('main', () =>
          ctx.slots.register({ name: 'main', key: PANEL_ID, locale: NS }, () => h(Page, null)),
        );

        let layoutService;
        ctx.effect(
          () =>
            ctx.inject(['layout'], (scoped) => {
              layoutService = scoped.layout;
              return () => {
                layoutService = undefined;
              };
            }),
          'mooc-admin: layout',
        );

        /* The right Sidebar tab: same registry the files/browser tabs use, with a
           row in the start list so it opens without visiting this page first. */
        ctx.effect(
          () =>
            ctx.inject(['sidebarRightTabs', 'sidebarRight'], (scoped) => {
              scoped.effect(
                () =>
                  scoped.sidebarRightTabs.register({
                    id: TAB_ID,
                    kind: TAB_KIND,
                    priority: 'builtin',
                    title: () => t('nav'),
                    guide: [
                      {
                        id: 'mooc',
                        commandId: 'mooc.manage',
                        order: 30,
                        title: () => t('nav'),
                        description: () => t('guideDesc'),
                      },
                    ],
                  }),
                'mooc-admin: right tab type',
              );
              scoped.effect(
                () =>
                  scoped.slots.inject('sidebar.right.pane.tab', () =>
                    scoped.slots.register(
                      { name: 'sidebar.right.pane.tab', key: TAB_ID, locale: NS },
                      () => h(Page, null),
                    ),
                  ),
                'mooc-admin: right tab body',
              );
              scoped.effect(
                () =>
                  scoped.slots.inject('sidebar.right.pane.tab.title', () =>
                    scoped.slots.register({ name: 'sidebar.right.pane.tab.title', key: TAB_ID }, () =>
                      h('span', { className: 'dsh-mooc-title' }, t('nav')),
                    ),
                  ),
                'mooc-admin: right tab title',
              );
              openTabFor = () => {
                const right = scoped.sidebarRight;
                let opened = false;
                if (right) {
                  try {
                    if (typeof right.openTab === 'function') {
                      right.openTab(TAB_KIND);
                      opened = true;
                    }
                  } catch (_error) {
                    /* fall through to the target-based entry point */
                  }
                  if (!opened) {
                    try {
                      const target =
                        typeof right.commandTarget === 'function'
                          ? right.commandTarget(document.body)
                          : undefined;
                      if (target && typeof right.openTabFromTarget === 'function') {
                        right.openTabFromTarget(TAB_KIND, target);
                        opened = true;
                      }
                    } catch (_error) {
                      /* no session to attach the tab to */
                    }
                  }
                }
                try {
                  if (layoutService && typeof layoutService.openRightbar === 'function') {
                    layoutService.openRightbar(true, false);
                  }
                } catch (_error) {
                  /* the column may already be open */
                }
                return opened;
              };
              /* The start-panel row runs this command id. */
              scoped.inject(['shortcuts'], (shortcutsCtx) => {
                shortcutsCtx.effect(
                  () =>
                    shortcutsCtx.shortcuts.register({
                      id: 'mooc.manage',
                      label: () => t('nav'),
                      aliases: ['mooc', '慕课管理'],
                      defaults: {},
                      regions: ['page'],
                      modals: [],
                      resolve: ({ target: element }) => {
                        const target = scoped.sidebarRight.commandTarget(element);
                        if (target === undefined) {
                          return { status: 'blocked', reason: t('guideNoSession') };
                        }
                        return {
                          status: 'handled',
                          run: () => {
                            scoped.sidebarRight.openTabFromTarget(TAB_KIND, target);
                          },
                        };
                      },
                    }),
                  'mooc-admin: guide command',
                );
              });
              return () => {
                openTabFor = undefined;
              };
            }),
          'mooc-admin: right sidebar tab',
        );

        ctx.slots.inject('sidebar.panellist', () =>
          ctx.slots.register(
            {
              name: 'sidebar.panellist',
              id: PANEL_ID,
              order: 90,
              label: () => t('nav'),
              locale: NS,
            },
            (owner) => h(CapMark, { size: (owner && owner.size) || 16 }),
          ),
        );
      },
    };
  },
});
