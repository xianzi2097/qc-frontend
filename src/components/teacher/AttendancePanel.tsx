import { useState, useEffect, useCallback } from 'react';
import { Plus, Trash2, ChevronLeft, ChevronRight, Check, X, Users, Pencil, RotateCcw, CalendarDays } from 'lucide-react';
import { apiV2 } from '../../lib/api';
import { confirmDelete } from '../ui/confirmDelete';
import { useAuth } from '../../lib/useAuth';

// ── 类型 ──

interface Student {
  id: string;
  name: string;
  remark?: string;
}

interface ClassSchedule {
  days: string[];
  time?: string;
  location?: string;
}

interface ClassData {
  id: string;
  name: string;
  schedule?: ClassSchedule;
  students: Student[];
}

/** V2：列表行只有计数，学生在详情里（§3.3） */
interface ClassListItem { id: string; name: string }
interface ClassDetail extends ClassListItem {
  schedule?: ClassSchedule | Record<string, never> | null;
  students: { id: string; username: string; avatar_path?: string }[];
}

interface SessionStudent {
  id: string;
  name: string;
  remark: string;
  status: string;
  content: string;
  next_plan: string;
}

interface SessionRecord {
  date: string;
  students: SessionStudent[];
}

/** D27：V2 content = JSON.stringify(学生记录数组)，后端零改不透明存储；解析失败当空容错 */
function parseSessionStudents(content: string): SessionStudent[] {
  try {
    const v = JSON.parse(content);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

// ── 工具 ──

function fmt(name: string, remark?: string): string {
  return remark ? `${name} (${remark})` : name;
}

const CHINESE_WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function getTodayWeekday(): string {
  return CHINESE_WEEKDAYS[new Date().getDay()];
}

function getToday(): string {
  return new Date().toISOString().split('T')[0];
}

function getCurrentMonth(): string {
  return getToday().slice(0, 7);
}

function prevMonth(month: string): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function nextMonth(month: string): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

const MONTH_NAMES: Record<string, string> = {
  '01': '一月', '02': '二月', '03': '三月', '04': '四月',
  '05': '五月', '06': '六月', '07': '七月', '08': '八月',
  '09': '九月', '10': '十月', '11': '十一月', '12': '十二月',
};

// ── 从日期获取星期几 ──
function dateToWeekday(dateStr: string): string {
  const d = new Date(dateStr + 'T12:00:00');
  return CHINESE_WEEKDAYS[d.getDay()];
}

// ── 编辑弹窗 ──

function EditSessionModal({
  date, students, onSave, onClose, saving, classSchedule,
}: {
  date: string;
  students: SessionStudent[];
  onSave: (date: string, students: SessionStudent[]) => void;
  onClose: () => void;
  saving: boolean;
  classSchedule?: ClassSchedule;
}) {
  const [editDate, setEditDate] = useState(date);
  const [editStudents, setEditStudents] = useState<SessionStudent[]>(students);
  const [tempStudentName, setTempStudentName] = useState('');
  const [lessonContent, setLessonContent] = useState('');
  const [nextPlanContent, setNextPlanContent] = useState('');
  const [toast, setToast] = useState<{ msg: string; show: boolean }>({ msg: '', show: false });
  const [showNonClassDay, setShowNonClassDay] = useState(false);
  const [pendingDate, setPendingDate] = useState('');



  const showToast = (msg: string) => {
    setToast({ msg, show: true });
    setTimeout(() => setToast({ msg: '', show: false }), 3000);
  };

  const addTempStudent = () => {
    const name = tempStudentName.trim();
    if (!name) return;
    const tempId = 'temp_' + Date.now();
    setEditStudents(prev => [...prev, {
      id: tempId, name, remark: '临时',
      status: 'present', content: '', next_plan: '',
    }]);
    setTempStudentName('');
  };

  const removeTempStudent = (idx: number) => {
    setEditStudents(prev => prev.filter((_, i) => i !== idx));
  };

  // 三态循环：出勤 → 缺勤 → 休 → 出勤
  const toggleStatus = (idx: number) => {
    setEditStudents(prev => prev.map((s, i) => {
      if (i !== idx) return s;
      const next = s.status === 'present' ? 'absent' : s.status === 'absent' ? 'off' : 'present';
      return { ...s, status: next };
    }));
  };

  const updateField = (idx: number, field: 'content' | 'next_plan', val: string) => {
    setEditStudents(prev => prev.map((s, i) =>
      i === idx ? { ...s, [field]: val } : s
    ));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-white border border-slate-300 rounded-2xl w-[95vw] max-w-[1000px] min-w-0 max-h-[85vh] flex flex-col shadow-2xl relative"
        onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <span className="text-sm text-slate-900 font-bold">课堂记录</span>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-900 p-1"><X size={18} /></button>
        </div>

        <div className="flex-1 overflow-auto min-h-0 p-6 space-y-3">
          {/* 日期 + 本节课内容 + 下节课计划 */}
          <div className="flex items-center gap-2">
            <input type="date" value={editDate}
              onChange={e => {
                const newDate = e.target.value;
                const weekday = dateToWeekday(newDate);
                const isClassDay = !classSchedule?.days?.length || classSchedule.days.includes(weekday);
                if (!isClassDay) {
                  setPendingDate(newDate);
                  setShowNonClassDay(true);
                } else {
                  setEditDate(newDate);
                }
              }}
              className="bg-white border border-slate-300 rounded px-3 py-1.5 text-sm text-slate-900 outline-none" />
            <span className="text-xs text-slate-500 ml-2 shrink-0">本节课内容</span>
            <input type="text" value={lessonContent}
              onChange={e => setLessonContent(e.target.value)}
              placeholder="例如：循环结构"
              className="flex-1 bg-white border border-slate-300 rounded px-3 py-1.5 text-sm text-slate-900 outline-none placeholder-slate-400" />
            <span className="text-xs text-slate-500 ml-2 shrink-0">下节课计划</span>
            <input type="text" value={nextPlanContent}
              onChange={e => setNextPlanContent(e.target.value)}
              placeholder="例如：函数"
              className="flex-1 bg-white border border-slate-300 rounded px-3 py-1.5 text-sm text-slate-900 outline-none placeholder-slate-400" />
          </div>

          {/* 全部正常推进 + 保存 */}
          <div className="flex items-center gap-2">
            <div className="flex-1"></div>
            <button onClick={() => {
              setEditStudents(prev => prev.map(s =>
                ({ ...s, status: 'present', content: lessonContent || s.content, next_plan: nextPlanContent || s.next_plan })));
            }}
              className="text-xs text-slate-700 bg-white border border-slate-300 rounded-lg px-3 py-1.5 hover:bg-slate-100 flex items-center gap-1">
              <Check size={14} /> 全部正常推进
            </button>
            <button onClick={() => {
                const presentNoContent = editStudents.filter(
                  s => s.status === 'present' && !s.content.trim()
                );
                let filled = lessonContent
                  ? editStudents.map(s => ({ ...s, content: s.content || lessonContent }))
                  : editStudents;
                if (presentNoContent.length > 0) {
                  const names = presentNoContent.map(s => fmt(s.name, s.remark)).join('、');
                  showToast(`${names} 无自定义内容，已保存默认值`);
                  setTimeout(() => onSave(editDate, filled), 1500);
                } else {
                  onSave(editDate, filled);
                }
              }} disabled={saving}
              className="text-xs text-black bg-brand-orange border border-brand-orange rounded-lg px-4 py-1.5 font-bold hover:opacity-90 disabled:opacity-50">
              {saving ? '保存中…' : '保存'}
            </button>
          </div>
          {/* 学生表头 */}
          <div className="grid grid-cols-[auto_auto_1fr_1fr] gap-2 text-xs text-slate-500 px-1">
            <span className="w-28 xl:w-40">学生</span>
            <span className="w-10">出勤</span>
            <span>本节课内容</span>
            <span>下节课计划</span>
          </div>

          {/* 每学生一行 */}
          {editStudents.map((s, idx) => (
            <div key={s.id}
              className="grid grid-cols-[auto_auto_1fr_1fr] gap-2 items-start rounded px-2 py-1">
              {/* 名字 + 正常推进 */}
              <div className="flex items-center gap-1 w-28 xl:w-40">
                <span className="text-sm font-medium truncate text-slate-900">
                  {fmt(s.name, s.remark)}
                </span>
                <button onClick={() => {
                  setEditStudents(prev => prev.map((x, i) =>
                    i === idx ? { ...x, status: 'present', content: '正常推进', next_plan: '正常推进' } : x
                  ));
                }}
                  className="text-[10px] text-emerald-600/70 hover:text-emerald-600 ml-0.5 shrink-0" title="正常推进">
                  推
                </button>
              </div>
              {/* 三态切换（出勤/缺勤/休） */}
              <div className="w-10 flex items-center">
                <button onClick={() => toggleStatus(idx)}
                  title={s.status === 'present' ? '出勤' : s.status === 'absent' ? '缺勤' : '休'}
                  className={`w-7 h-7 rounded-full flex items-center justify-center transition-all text-xs font-bold ${
                    s.status === 'present'
                      ? 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100'
                      : s.status === 'absent'
                        ? 'bg-rose-50 text-rose-600 hover:bg-rose-100'
                        : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                  }`}>
                  {s.status === 'present' ? <Check size={14} /> : s.status === 'absent' ? <X size={14} /> : '休'}
                </button>
              </div>
              {/* 本节课内容 */}
              <textarea rows={1} value={s.content}
                onChange={e => updateField(idx, 'content', e.target.value)}
                onInput={e => { const el = e.currentTarget; el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; }}
                placeholder="学了什么…"
                className="bg-white border border-slate-300 rounded px-2 py-1.5 text-sm text-slate-900 outline-none resize-none placeholder-slate-400 overflow-hidden" />
              {/* 下节课计划 */}
              <textarea rows={1} value={s.next_plan}
                onChange={e => updateField(idx, 'next_plan', e.target.value)}
                onInput={e => { const el = e.currentTarget; el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; }}
                placeholder="下节课计划…"
                className="bg-white border border-slate-300 rounded px-2 py-1.5 text-sm text-slate-900 outline-none resize-none placeholder-slate-400 overflow-hidden" />
            </div>
          ))}

          {/* ── 临时学生 ── */}
          <div className="border-t border-slate-200 pt-3 mt-4">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xs text-slate-500">临时学生</span>
              <span className="text-[10px] text-slate-400">（不加入班级花名册，仅本次记录）</span>
            </div>
            <div className="flex items-center gap-2">
              <input value={tempStudentName}
                onChange={e => setTempStudentName(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') addTempStudent(); }}
                placeholder="输入临时学生姓名"
                className="flex-1 bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-900 outline-none placeholder-slate-400" />
              <button onClick={addTempStudent}
                className="text-xs text-black px-3 py-1.5 rounded-lg font-bold bg-brand-orange">
                <Plus size={14} />
              </button>
            </div>
            {editStudents.filter(s => s.remark === '临时').length > 0 && (
              <div className="mt-2 space-y-1">
                {editStudents.filter(s => s.remark === '临时').map((s, _i) => {
                  const origIdx = editStudents.findIndex(x => x.id === s.id);
                  return (
                    <div key={s.id} className="flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
                      <span className="text-xs text-amber-700 font-medium">{s.name}</span>
                      <span className="text-[10px] text-amber-600/70">临时</span>
                      <button onClick={() => removeTempStudent(origIdx)}
                        className="ml-auto text-rose-500 hover:text-rose-700 p-0.5">
                        <X size={12} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Toast 提示 */}
        {toast.show && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-50 bg-slate-800 border border-slate-600 rounded-lg px-4 py-2 text-xs text-white shadow-xl whitespace-nowrap animate-fadeIn">
            {toast.msg}
          </div>
        )}

        {/* 非上课日提醒 */}
        {showNonClassDay && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
            <div className="bg-white border border-slate-300 rounded-2xl w-[360px] p-6 shadow-2xl text-center">
              <p className="text-sm text-slate-900 mb-2">今天非设定上课日</p>
              <p className="text-xs text-slate-500 mb-1">
                {pendingDate} 是 <span className="text-brand-orange font-bold">{dateToWeekday(pendingDate)}</span>
              </p>
              <p className="text-xs text-slate-400 mb-4">请检查日期是否正确</p>
              <div className="flex gap-2">
                <button onClick={() => setShowNonClassDay(false)}
                  className="flex-1 text-xs text-slate-600 bg-slate-100 rounded-lg py-2 hover:bg-slate-200">取消</button>
                <button onClick={() => { setEditDate(pendingDate); setShowNonClassDay(false); }}
                  className="flex-1 text-xs text-black bg-brand-orange rounded-lg py-2 font-bold hover:opacity-90">正确，继续</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── 主组件 ──

export default function AttendancePanel() {
  const { role } = useAuth();   // 永久删除仅 admin（V2 回收站权限）
  // 班级
  const [classes, setClasses] = useState<ClassData[]>([]);
  const [selectedClass, setSelectedClass] = useState<ClassData | null>(null);
  const [showAddClass, setShowAddClass] = useState(false);
  const [newClassName, setNewClassName] = useState('');
  const [newClassDays, setNewClassDays] = useState<string[]>([]);
  const [newClassTime, setNewClassTime] = useState('');
  const [newClassLocation, setNewClassLocation] = useState('');

  // 编辑班级排课
  const [showEditClass, setShowEditClass] = useState(false);
  const [editClassId, setEditClassId] = useState('');
  const [editClassName, setEditClassName] = useState('');
  const [editClassDays, setEditClassDays] = useState<string[]>([]);
  const [editClassTime, setEditClassTime] = useState('');
  const [editClassLocation, setEditClassLocation] = useState('');



  // 课堂记录
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [currentMonth, setCurrentMonth] = useState(getCurrentMonth());
  const [loadingSessions, setLoadingSessions] = useState(false);

  // 编辑弹窗
  const [editModal, setEditModal] = useState<{
    date: string;
    students: SessionStudent[];
  } | null>(null);
  const [saving, setSaving] = useState(false);

  // 添加学生
  const [showAddStudent, setShowAddStudent] = useState(false);
  const [newStudentName, setNewStudentName] = useState('');
  const [dupCheck, setDupCheck] = useState<{
    matches: { class_name: string; student_id: string; name: string; remark: string }[];
    showDialog: boolean;
  }>({ matches: [], showDialog: false });

  // ── 学生列表管理 ──
  const [showStudentList, setShowStudentList] = useState(false);

  const handleRemoveStudent = async (studentId: string) => {
    if (!selectedClass || !confirm('确定从班级中移除此学生？')) return;
    try {
      // V2：移出只删关系不删账号（后端语义）
      await apiV2(`/api/classes/${selectedClass.id}/students/${studentId}`, { method: 'DELETE' });
    } catch (e) {
      console.error('移出学生失败', e);
      return;
    }
    // 立即乐观更新 selectedClass，避免删除第二个学生时使用过期数据
    setSelectedClass(prev => prev ? {
      ...prev,
      students: prev.students.filter(s => s.id !== studentId)
    } : null);
    await loadClasses();
  };

  // ── 垃圾桶（V2：/api/trash，M5b-8 收尾） ──
  const [trashItems, setTrashItems] = useState<{ id: string; type: string; name: string; deleted_at: string }[]>([]);
  const [showTrash, setShowTrash] = useState(false);

  const loadTrash = useCallback(async () => {
    try {
      const d = await apiV2<{ items: { id: string; type: string; name: string; deleted_at: string }[] }>('/api/trash');
      setTrashItems(d.items.filter(i => i.type === 'class'));
    } catch (e) {
      console.error('加载回收站失败', e);
    }
  }, []);

  const handleRestoreClass = async (trashId: string) => {
    try {
      await apiV2(`/api/trash/${encodeURIComponent(trashId)}/restore`, { method: 'POST' });
    } catch (e) {
      console.error('恢复失败', e);
      return;
    }
    loadTrash();
    loadClasses();
  };

  const handlePermanentDelete = async (t: { id: string; name: string }) => {
    const ok = await confirmDelete({ what: `班级「${t.name}」`, recoverable: false });
    if (!ok) return;
    try {
      await apiV2(`/api/trash/${encodeURIComponent(t.id)}`, { method: 'DELETE' });
    } catch (e) {
      console.error('彻底删除失败', e);
      return;
    }
    loadTrash();
  };

  // ── 加载班级 ──
  const loadClasses = useCallback(async () => {
    try {
      //列表只有 student_count → 逐班拉详情合并（§455 一次全量，点谁零请求）
      const list = await apiV2<{ items: ClassListItem[] }>('/api/classes');
      const details = await Promise.all(
        list.items.map(c => apiV2<ClassDetail>(`/api/classes/${c.id}`).catch(() => null)),
      );
      const transformed: ClassData[] = details
        .filter((d): d is ClassDetail => d !== null)
        .map(d => ({
          id: d.id,
          name: d.name,
          schedule: { days: [], time: '', location: '', ...(d.schedule || {}) },
          students: d.students.map(s => ({
            id: s.id,
            name: s.username || s.id,   // V2 公开字段无 name → 显示名=username
            remark: '',
          })),
        }));
      setClasses(transformed);
      // 选中班跟着刷新（增删学生后计数/名单不脏）；班没了则清选中
      setSelectedClass(prev => prev ? (transformed.find(c => c.id === prev.id) ?? null) : prev);
    } catch (e) {
      console.error('加载班级失败', e);
    }
  }, []);

  useEffect(() => { loadClasses(); }, [loadClasses]);

  // ── 加载课堂记录（V2 按月查，倒序；token 即身份，不再带 username） ──
  const loadSessions = useCallback(async () => {
    if (!selectedClass) return;
    setLoadingSessions(true);
    try {
      const data = await apiV2<{ items: { date: string; content: string }[] }>(
        `/api/class-records?class_id=${encodeURIComponent(selectedClass.id)}&month=${currentMonth}`);
      setSessions(data.items.map(it => ({ date: it.date, students: parseSessionStudents(it.content) })));
    } catch (e) {
      console.error('加载课堂记录失败', e);
    } finally {
      setLoadingSessions(false);
    }
  }, [selectedClass, currentMonth]);

  useEffect(() => { loadSessions(); }, [loadSessions]);

  // ── 创建班级 ──
  const ALL_DAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

  const handleCreateClass = async () => {
    if (!newClassName.trim()) return;
    const schedule = {
      days: newClassDays.length > 0 ? newClassDays : [],
      time: newClassTime,
      location: newClassLocation,
    };
    try {
      await apiV2('/api/classes', {
        method: 'POST',
        body: JSON.stringify({ name: newClassName.trim(), schedule }),
      });
    } catch (e) {
      console.error('创建班级失败', e);   // 重名 409（按老师隔离），失败不关表单
      return;
    }
    setNewClassName('');
    setNewClassDays([]);
    setNewClassTime('');
    setNewClassLocation('');
    setShowAddClass(false);
    loadClasses();
  };

  // ── 编辑班级排课 ──
  const handleUpdateClass = async () => {
    if (!editClassName.trim()) return;
    const schedule = {
      days: editClassDays.length > 0 ? editClassDays : [],
      time: editClassTime,
      location: editClassLocation,
    };
    try {
      await apiV2(`/api/classes/${editClassId}`, {
        method: 'PATCH',
        body: JSON.stringify({ name: editClassName, schedule }),
      });
    } catch (e) {
      console.error('保存排课失败', e);   // 重名 409，失败不关弹窗改动不丢
      return;
    }
    setShowEditClass(false);
    loadClasses();   // 内含选中班同步，标题栏排课即更新
  };

  // ── 打开班级排课编辑 ──
  const openEditClassSchedule = (c: ClassData) => {
    setEditClassId(c.id);
    setEditClassName(c.name);
    setEditClassDays(c.schedule?.days || []);
    setEditClassTime(c.schedule?.time || '');
    setEditClassLocation(c.schedule?.location || '');
    setShowEditClass(true);
  };

  // ── 删除班级 ──
  const handleDeleteClass = async (c: ClassData) => {
    if (!confirm(`确定删除班级「${c.name}」？`)) return;
    try {
      await apiV2(`/api/classes/${c.id}`, { method: 'DELETE' });   // V2：进回收站
    } catch (e) {
      console.error('删除班级失败', e);
      return;
    }
    if (selectedClass?.id === c.id) { setSelectedClass(null); setSessions([]); }
    loadClasses();
  };

  // ── 改名班级 ──


  // ── 添加学生（含重名检测） ──
  const [addError, setAddError] = useState('');
  const [renameValue, setRenameValue] = useState('');

  const startAddStudent = async () => {
    const name = newStudentName.trim();
    if (!name || !selectedClass) return;
    setAddError('');
    try {
      // V1 find-student 的 V2 版：按用户名搜，已在班的才弹「跨班共享」
      const found = await apiV2<{ items: { id: string; username: string; classes: { id: string; name: string }[] }[] }>(
        `/api/students?q=${encodeURIComponent(name)}`);
      const matches = found.items
        .filter(s => s.username === name && s.classes.length > 0)
        .map(s => ({
          student_id: s.id,
          name: s.username,
          class_name: s.classes.map(c => c.name).join('、'),
          remark: '',
        }));
      if (matches.length > 0) {
        setDupCheck({ matches, showDialog: true });
        setRenameValue(name + '(1)');
      } else {
        await addStudentDirect('');
      }
    } catch (e) {
      setAddError(e instanceof Error ? e.message : '查询失败');
    }
  };

  const addStudentDirect = async (existingId: string) => {
    if (!selectedClass) return;
    setAddError('');
    try {
      // P5：现场新建默认密码 111111（V1 行为）；已有号则后端按 username 自动挂接
      await apiV2(`/api/classes/${selectedClass.id}/students`, {
        method: 'POST',
        body: JSON.stringify(existingId
          ? { account_id: existingId }
          : { username: newStudentName.trim(), password: '111111' }),
      });
      setNewStudentName('');
      setShowAddStudent(false);
      setDupCheck({ matches: [], showDialog: false });
      await loadClasses();   // 内含选中班同步；V1 那次重复重拉已删
    } catch (e) {
      setDupCheck({ matches: [], showDialog: false });   // 409 已在班内 → 关弹窗报错
      setAddError(e instanceof Error ? e.message : '添加失败');
    }
  };

  const addStudentWithNew = async (newName: string) => {
    if (!selectedClass) return;
    setAddError('');
    try {
      await apiV2(`/api/classes/${selectedClass.id}/students`, {
        method: 'POST',
        body: JSON.stringify({ username: newName.trim(), password: '111111' }),   // P5
      });
      setNewStudentName('');
      setShowAddStudent(false);
      setDupCheck({ matches: [], showDialog: false });
      await loadClasses();
    } catch (e) {
      setDupCheck({ matches: [], showDialog: false });
      setAddError(e instanceof Error ? e.message : '添加失败');
    }
  };

  // ── 保存课堂记录（V2 PUT 同日覆盖幂等；D27 content=JSON） ──
  const handleSaveSession = async (date: string, students: SessionStudent[]) => {
    if (!selectedClass) return;
    // 确保每个学生都有 id（老数据可能缺失）
    const safe = students.map(s => ({ ...s, id: s.id || String(Date.now()) }));
    setSaving(true);
    try {
      await apiV2(`/api/class-records/${encodeURIComponent(selectedClass.id)}/${date}`, {
        method: 'PUT',
        body: JSON.stringify({ content: JSON.stringify(safe) }),
      });
      setEditModal(null);
      await loadSessions();   // 保存后重拉并入统一入口（V1 那次二次 GET 删除）
    } catch (e) {
      console.error('保存课堂记录失败', e);
    } finally {
      setSaving(false);
    }
  };

  // ── 删除课堂记录（V2 删单日，不可恢复） ──
  const handleDeleteSession = async (date: string) => {
    if (!selectedClass || !confirm(`确定删除 ${date} 的记录？`)) return;
    try {
      await apiV2(`/api/class-records/${encodeURIComponent(selectedClass.id)}/${date}`, { method: 'DELETE' });
    } catch (e) {
      console.error('删除课堂记录失败', e);
      return;
    }
    setSessions(prev => prev.filter(s => s.date !== date));
  };

  const openNewSession = () => {
    if (!selectedClass) return;
    const students: SessionStudent[] = selectedClass.students.map(s => ({
      id: s.id, name: s.name, remark: s.remark || '',
      status: 'present', content: '', next_plan: '',
    }));
    setEditModal({ date: getToday(), students });
  };

  // ── 打开编辑弹窗 ──
  const openEditSession = (session: SessionRecord) => {
    setEditModal({ date: session.date, students: [...session.students] });
  };

  // ── 获取出席摘要 ──
  const attendanceSummary = (students: SessionStudent[]) => {
    return students.map(s => {
      const label = fmt(s.name, s.remark);
      if (s.status === 'present')
        return <span key={s.id} className="text-emerald-600">{label}✅ </span>;
      if (s.status === 'off')
        return <span key={s.id} className="text-slate-400">{label}休 </span>;
      return <span key={s.id} className="text-rose-600">{label}❌ </span>;
    });
  };



  // ── 渲染 ──
  return (
    <div className="flex h-full animate-fadeIn border border-slate-300 rounded-xl overflow-hidden bg-white">
      {/* 左侧：班级列表 */}
      <div className="w-56 xl:w-80 bg-slate-50 border-r border-slate-200 flex flex-col flex-shrink-0">
        <div className="h-12 border-b border-slate-200 flex items-center justify-between px-3">
          <span className="text-sm text-slate-700 font-mono tracking-wider flex items-center gap-1.5">
            <Users size={16} className="text-brand-orange" /> 班级
          </span>
          <button onClick={() => { setShowAddClass(true); setNewClassName(''); }}
            className="text-slate-400 hover:text-brand-orange p-1 rounded hover:bg-slate-100" title="新建班级">
            <Plus size={16} />
          </button>
        </div>

        {showAddClass && (
          <div className="px-3 py-2 border-b border-slate-200 space-y-1.5">
            <input autoFocus value={newClassName} onChange={e => setNewClassName(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') handleCreateClass(); if (e.key === 'Escape') setShowAddClass(false); }}
              placeholder="班级名称"
              className="w-full bg-white text-sm text-slate-900 px-2 py-1.5 rounded outline-none border border-brand-orange" />
            {/* 上课日 */}
            <div>
              <span className="text-[10px] text-slate-500 block mb-1">上课日</span>
              <div className="flex flex-wrap gap-1">
                {ALL_DAYS.map(d => (
                  <button key={d} onClick={() => {
                    setNewClassDays(prev => prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d]);
                  }}
                    className={`text-xs px-2 py-1 rounded ${newClassDays.includes(d) ? 'bg-brand-orange text-black font-bold' : 'bg-slate-100 text-slate-600'}`}>
                    {d}
                  </button>
                ))}
              </div>
            </div>
            {/* 上课时间 + 地点 */}
            <div className="flex gap-2">
              <input value={newClassTime} onChange={e => setNewClassTime(e.target.value)}
                placeholder="时间（如 14:00-15:30）"
                className="flex-1 bg-white text-xs text-slate-900 px-2 py-1.5 rounded outline-none border border-slate-300 placeholder-slate-400" />
              <input value={newClassLocation} onChange={e => setNewClassLocation(e.target.value)}
                placeholder="地点（如 301教室）"
                className="flex-1 bg-white text-xs text-slate-900 px-2 py-1.5 rounded outline-none border border-slate-300 placeholder-slate-400" />
            </div>
            <button onClick={handleCreateClass}
              className="w-full text-xs text-black px-2 py-1.5 rounded font-bold bg-brand-orange">确定创建</button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto py-1">
          {classes.length === 0 ? (
            <div className="p-4 text-sm text-slate-500 text-center">
              还没有班级<br />
              <button onClick={() => { setShowAddClass(true); setNewClassName(''); }}
                className="text-brand-orange hover:underline mt-1">创建第一个</button>
            </div>
          ) : classes.map(c => (
            <div key={c.name}
              onClick={() => { setSelectedClass(c); setCurrentMonth(getCurrentMonth()); }}
              className={`group flex items-center justify-between px-3 py-2 cursor-pointer ${
                selectedClass?.name === c.name
                  ? 'bg-brand-orange/10 border-l-2 border-brand-orange text-slate-900'
                  : 'border-l-2 border-transparent text-slate-600 hover:bg-slate-100'
              }`}>
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-sm truncate">{c.name}</span>
                <span className="text-xs text-slate-500">{c.students.length}人</span>
                {c.schedule?.days && c.schedule.days.length > 0 && (
                  <span className="text-[10px] text-slate-400 hidden xl:inline">{c.schedule.days.join('/')}</span>
                )}
              </div>
              <div className="flex items-center gap-0.5">
                <button onClick={(e) => { e.stopPropagation(); openEditClassSchedule(c); }}
                  className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-brand-orange p-0.5" title="排课">
                  <CalendarDays size={14} />
                </button>
                <button onClick={(e) => { e.stopPropagation(); handleDeleteClass(c); }}
                  className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-rose-500 p-0.5" title="删除">
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* 垃圾桶入口 */}
        <div className="border-t border-slate-200 p-2 mt-auto">
          <button onClick={() => { loadTrash(); setShowTrash(true); }}
            className="flex items-center gap-2 w-full px-3 py-2 rounded-lg text-xs text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors">
            <Trash2 size={14} /> 垃圾桶
          </button>
        </div>
      </div>

      {/* 右侧：课堂记录 */}
      <div className="flex-1 flex flex-col bg-white overflow-hidden">
        {selectedClass ? (
          <>
            {/* 标题栏 */}
            <div className="h-12 border-b border-slate-200 flex items-center justify-between px-4 flex-shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-sm text-slate-800 font-mono">{selectedClass.name}</span>
                {selectedClass.schedule?.days && selectedClass.schedule.days.length > 0 && (
                  <span className="text-[10px] text-slate-500">
                    {selectedClass.schedule.days.join('/')}
                    {selectedClass.schedule.time ? ` ${selectedClass.schedule.time}` : ''}
                    {selectedClass.schedule.location ? ` · ${selectedClass.schedule.location}` : ''}
                  </span>
                )}
                <button onClick={() => setShowStudentList(!showStudentList)}
                  className="text-xs text-slate-500 hover:text-brand-orange">
                  {selectedClass.students.length}名学生 ▾
                </button>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-slate-500 bg-slate-100 rounded px-2 py-1">
                  今日 {getTodayWeekday()}
                </span>
                <button onClick={openNewSession}
                  className="text-xs text-black px-4 py-1.5 rounded-lg font-bold flex items-center gap-1 bg-brand-orange">
                  <Check size={14} /> 点名
                </button>
                <button onClick={() => { setShowAddStudent(true); setNewStudentName(''); }}
                  className="text-xs text-brand-orange hover:text-amber-600 flex items-center gap-1">
                  <Plus size={14} /> 添加学生
                </button>
              </div>
            </div>

            {/* 添加学生表单 */}
            {showAddStudent && (
              <div className="px-4 py-2 border-b border-slate-200 bg-slate-50">
                <div className="flex items-center gap-2">
                  <input autoFocus value={newStudentName} onChange={e => setNewStudentName(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') startAddStudent(); if (e.key === 'Escape') setShowAddStudent(false); }}
                    placeholder="学生姓名"
                    className="bg-white text-sm text-slate-900 px-3 py-1.5 rounded outline-none border border-slate-300 w-48" />
                  <button onClick={startAddStudent}
                    className="text-xs text-black px-3 py-1.5 rounded font-bold bg-brand-orange">添加</button>
                  <button onClick={() => { setShowAddStudent(false); setAddError(''); }}
                    className="text-xs text-slate-500 px-2 py-1.5 rounded hover:bg-slate-100">取消</button>
                </div>
                {addError && (
                  <div className="text-xs text-rose-600 mt-1">{addError}</div>
                )}
              </div>
            )}

            {/* 学生列表管理 */}
            {showStudentList && selectedClass && (
              <div className="px-4 py-2 border-b border-slate-200 bg-slate-50">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-slate-500">班级学生名单</span>
                  <button onClick={() => setShowStudentList(false)}
                    className="text-xs text-slate-500 hover:text-slate-900">关闭</button>
                </div>
                <div className="space-y-1 max-h-48 overflow-y-auto">
                  {selectedClass.students.map(s => (
                    <div key={s.id} className="flex items-center justify-between bg-white border border-slate-200 rounded-lg px-3 py-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs text-slate-700 truncate">{s.name}{s.remark ? ` (${s.remark})` : ''}</span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button onClick={() => handleRemoveStudent(s.id)}
                          className="text-rose-500 hover:text-rose-700 text-xs">移除</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 重名检测弹窗 */}
            {dupCheck.showDialog && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
                onClick={e => { if (e.target === e.currentTarget) setDupCheck({ matches: [], showDialog: false }); }}>
                <div className="bg-white border border-slate-300 rounded-2xl w-[460px] p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
                  <h3 className="text-sm text-slate-900 font-bold mb-4">发现同名「{newStudentName}」</h3>
                  {dupCheck.matches.map(m => (
                    <div key={m.student_id} className="text-xs text-slate-500 mb-3">
                      在「{m.class_name}」{m.remark ? `(${m.remark})` : ''}
                    </div>
                  ))}
                  <div className="space-y-3 mt-4">
                    <button onClick={() => addStudentDirect(dupCheck.matches[0].student_id)}
                      className="w-full text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-2.5 hover:bg-emerald-100 text-left">
                      是同一个学生，跨班共享
                    </button>
                    <div className="border-t border-slate-200 pt-3">
                      <p className="text-xs text-slate-500 mb-2">不是同一个人，输入区分名（如「小明(1)」）：</p>
                      <input value={renameValue} onChange={e => setRenameValue(e.target.value)}
                        placeholder={`如 ${newStudentName}(1)`}
                        className="w-full bg-white text-sm text-slate-900 px-3 py-2 rounded outline-none border border-slate-300" />
                      <button onClick={() => addStudentWithNew(renameValue)}
                        disabled={!renameValue.trim() || renameValue.trim() === newStudentName}
                        className="w-full text-xs text-black bg-brand-orange rounded-lg px-4 py-2.5 font-bold mt-3 hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed">
                        确定，新建学生
                      </button>
                    </div>
                  </div>
                  <button onClick={() => { setDupCheck({ matches: [], showDialog: false }); setRenameValue(''); }}
                    className="w-full text-xs text-slate-500 mt-2 py-2 hover:text-slate-900">取消</button>
                </div>
              </div>
            )}

            {/* 主内容区 */}
            <div className="flex-1 overflow-auto p-6">
              {/* 月份切换 */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <button onClick={() => setCurrentMonth(prevMonth(currentMonth))}
                    className="text-slate-400 hover:text-slate-900 p-1">
                    <ChevronLeft size={18} />
                  </button>
                  <span className="text-sm text-slate-900 font-mono">
                    {currentMonth} {MONTH_NAMES[currentMonth.slice(5, 7)]}
                  </span>
                  <button onClick={() => setCurrentMonth(nextMonth(currentMonth))}
                    className="text-slate-400 hover:text-slate-900 p-1">
                    <ChevronRight size={18} />
                  </button>
                </div>
              </div>

              {/* 本月统计 */}
              {sessions.length > 0 && (
                <div className="grid grid-cols-3 gap-3 mb-4">
                  <div className="bg-white border border-slate-200 rounded-xl p-4 text-center transition-all duration-300 hover:border-brand-orange/40 hover:translate-y-[-2px]">
                    <div className="text-2xl text-brand-orange font-bold font-mono">{sessions.length}</div>
                    <div className="text-xs text-slate-500 mt-1">本月课时</div>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-4 text-center transition-all duration-300 hover:border-emerald-400/40 hover:translate-y-[-2px]">
                    {(() => {
                      const present = sessions.reduce((sum, s) => sum + s.students.filter(x => x.status === 'present').length, 0);
                      const absent = sessions.reduce((sum, s) => sum + s.students.filter(x => x.status === 'absent').length, 0);
                      const effective = present + absent;
                      const rate = effective > 0 ? Math.round(present / effective * 100) : 0;
                      return (
                        <>
                          <div className="text-2xl text-emerald-600 font-bold font-mono">{rate}%</div>
                          <div className="text-xs text-slate-500 mt-1">出勤率</div>
                        </>
                      );
                    })()}
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-4 text-center transition-all duration-300 hover:border-rose-400/40 hover:translate-y-[-2px]">
                    {(() => {
                      const absent = sessions.reduce((sum, s) => sum + s.students.filter(x => x.status === 'absent').length, 0);
                      return (
                        <>
                          <div className="text-2xl text-rose-600 font-bold font-mono">{absent}</div>
                          <div className="text-xs text-slate-500 mt-1">缺勤人次</div>
                        </>
                      );
                    })()}
                  </div>
                </div>
              )}

              {/* 记录列表 */}
              {loadingSessions ? (
                <div className="text-center py-12 text-slate-500 text-sm">加载中…</div>
              ) : sessions.length === 0 ? (
                <div className="text-center py-12 text-slate-500">
                  <Users size={48} className="mx-auto mb-3 opacity-30" />
                  <p className="text-sm mb-2">本月还没有课堂记录</p>
                  <button onClick={openNewSession}
                    className="text-xs text-brand-orange hover:text-amber-600">+ 新建第一条记录</button>
                </div>
              ) : (
                <div className="space-y-2">
                  {sessions.map(s => (
                    <div key={s.date}
                      className="bg-white border border-slate-200 rounded-xl p-4 hover:border-brand-orange/40 transition-all duration-300 group cursor-pointer hover:translate-y-[-2px]"
                      onClick={() => openEditSession(s)}>
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-sm text-slate-900 font-mono">{s.date}</span>
                            <span className="text-xs text-brand-orange">
                              {s.students.filter(x => x.status === 'present').length}/{s.students.filter(x => x.status !== 'off').length} 出勤
                            </span>
                          </div>
                          <div className="text-xs text-slate-700 flex flex-wrap gap-x-3 gap-y-1">
                            {attendanceSummary(s.students)}
                          </div>
                          {s.students.filter(x => x.content).length > 0 && (
                            <div className="mt-2 text-xs text-slate-500 line-clamp-1">
                              {s.students.filter(x => x.content).map(x => `${fmt(x.name, x.remark)}: ${x.content}`).join('｜')}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-1 ml-3 shrink-0 opacity-0 group-hover:opacity-100">
                          <button onClick={(e) => { e.stopPropagation(); openEditSession(s); }}
                            className="text-slate-400 hover:text-brand-orange p-1"><Pencil size={14} /></button>
                          <button onClick={(e) => { e.stopPropagation(); handleDeleteSession(s.date); }}
                            className="text-slate-400 hover:text-rose-500 p-1"><Trash2 size={14} /></button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-slate-400">
            <div className="text-center">
              <Users size={64} className="mx-auto mb-4 opacity-30" />
              <p className="text-lg mb-2 text-slate-500">选择左侧班级查看课堂记录</p>
              <p className="text-sm text-slate-400">或者创建一个新班级</p>
            </div>
          </div>
        )}
      </div>

      {/* 编辑弹窗 */}
      {editModal && selectedClass && (
        <EditSessionModal
          date={editModal.date}
          students={editModal.students}
          onSave={handleSaveSession}
          onClose={() => setEditModal(null)}
          saving={saving}
          classSchedule={selectedClass.schedule}
        />
      )}

      {/* 垃圾桶弹窗 */}
      {showTrash && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
          onClick={e => { if (e.target === e.currentTarget) setShowTrash(false); }}>
          <div className="bg-white border border-slate-300 rounded-2xl w-[70vw] max-w-[600px] min-w-[400px] max-h-[70vh] flex flex-col shadow-2xl" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <span className="text-sm text-slate-900 font-bold flex items-center gap-2"><Trash2 size={16} /> 垃圾桶</span>
              <button onClick={() => setShowTrash(false)} className="text-slate-400 hover:text-slate-900 p-1"><X size={18} /></button>
            </div>
            <div className="flex-1 overflow-auto p-4 space-y-2">
              {trashItems.length === 0 ? (
                <div className="text-center py-8 text-slate-500 text-sm">回收站为空</div>
              ) : trashItems.map(t => (
                <div key={t.id} className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm">{t.type === 'class' ? '📋' : t.type === 'course' ? '📚' : '👤'}</span>
                        <span className="text-sm text-slate-900">{t.name}</span>
                        <span className="text-xs text-slate-500">{t.type === 'class' ? '班级' : t.type === 'course' ? '课程' : '用户'}</span>
                      </div>
                      <span className="text-xs text-slate-400 ml-6">删除于 {t.deleted_at?.slice(0, 10)}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button onClick={() => handleRestoreClass(t.id)}
                        className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5 hover:bg-emerald-100 flex items-center gap-1">
                        <RotateCcw size={12} /> 恢复
                      </button>
                      {role === 'admin' && (
                        <button onClick={() => handlePermanentDelete(t)}
                          className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-1.5 hover:bg-rose-100">
                          永久删除
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── 班级排课编辑弹窗 ── */}
      {showEditClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
          onClick={e => { if (e.target === e.currentTarget) setShowEditClass(false); }}>
          <div className="bg-white border border-slate-300 rounded-2xl w-[420px] p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
            <h3 className="text-sm text-slate-900 font-bold mb-4 flex items-center gap-2">
              <CalendarDays size={16} className="text-brand-orange" /> 排课 - {editClassName}
            </h3>
            <div className="space-y-3">
              <div>
                <span className="text-[10px] text-slate-500 block mb-1">上课日</span>
                <div className="flex flex-wrap gap-1">
                  {ALL_DAYS.map(d => (
                    <button key={d} onClick={() => {
                      setEditClassDays(prev => prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d]);
                    }}
                      className={`text-xs px-2.5 py-1 rounded ${editClassDays.includes(d) ? 'bg-brand-orange text-black font-bold' : 'bg-slate-100 text-slate-600'}`}>
                      {d}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex gap-2">
                <input value={editClassTime} onChange={e => setEditClassTime(e.target.value)}
                  placeholder="上课时间（如 14:00-15:30）"
                  className="flex-1 bg-white text-xs text-slate-900 px-3 py-2 rounded outline-none border border-slate-300 placeholder-slate-400" />
                <input value={editClassLocation} onChange={e => setEditClassLocation(e.target.value)}
                  placeholder="上课地点（如 301教室）"
                  className="flex-1 bg-white text-xs text-slate-900 px-3 py-2 rounded outline-none border border-slate-300 placeholder-slate-400" />
              </div>
              <div className="flex gap-2 pt-2">
                <button onClick={() => setShowEditClass(false)}
                  className="flex-1 text-xs text-slate-600 bg-slate-100 rounded-lg py-2 hover:bg-slate-200">取消</button>
                <button onClick={handleUpdateClass}
                  className="flex-1 text-xs text-black bg-brand-orange rounded-lg py-2 font-bold hover:opacity-90">保存</button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
