'use client';

import { motion } from 'framer-motion';
import { CheckCircle2, ListTodo, Pencil, Plus, Target, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth';
import {
  addTask,
  deleteTask,
  listTasks,
  toggleTask,
  updateTaskTitle,
} from '@/lib/data';
import { useAppStore } from '@/lib/store';
import type { Task } from '@/lib/types';
import { cn, progressPercent, toFaDigits } from '@/lib/utils';
import { Button, Card, EmptyState, ErrorState, Input, LoadingState, SectionTitle } from './ui';

export default function TaskPanel() {
  const { user, profile, updateProfile } = useAuth();
  const { dailyGoalMinutes, setDailyGoalMinutes, pushToast } = useAppStore();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [goalInput, setGoalInput] = useState(dailyGoalMinutes);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      setTasks(await listTasks(user.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'بارگذاری وظایف ناموفق بود.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (profile) {
      setDailyGoalMinutes(profile.daily_goal_minutes);
      setGoalInput(profile.daily_goal_minutes);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.daily_goal_minutes]);

  if (!user) return null;

  const doneCount = tasks.filter((t) => t.done).length;
  const percent = progressPercent(doneCount, tasks.length);

  const handleAdd = async () => {
    const title = newTitle.trim();
    if (!title) return;
    setAdding(true);
    try {
      const task = await addTask(user.id, title);
      setTasks((t) => [task, ...t]);
      setNewTitle('');
    } catch {
      pushToast({ title: 'افزودن وظیفه ناموفق بود.', kind: 'error' });
    } finally {
      setAdding(false);
    }
  };

  const handleToggle = async (task: Task) => {
    const next = !task.done;
    setTasks((t) => t.map((x) => (x.id === task.id ? { ...x, done: next } : x)));
    try {
      await toggleTask(user.id, task.id, next);
    } catch {
      setTasks((t) => t.map((x) => (x.id === task.id ? { ...x, done: task.done } : x)));
      pushToast({ title: 'به‌روزرسانی وظیفه ناموفق بود.', kind: 'error' });
    }
  };

  const handleDelete = async (task: Task) => {
    setTasks((t) => t.filter((x) => x.id !== task.id));
    try {
      await deleteTask(user.id, task.id);
    } catch {
      setTasks((t) => [task, ...t]);
      pushToast({ title: 'حذف وظیفه ناموفق بود.', kind: 'error' });
    }
  };

  const handleSaveEdit = async (task: Task) => {
    const title = editTitle.trim();
    if (!title) return;
    setTasks((t) => t.map((x) => (x.id === task.id ? { ...x, title } : x)));
    setEditingId(null);
    try {
      await updateTaskTitle(user.id, task.id, title);
    } catch {
      pushToast({ title: 'ویرایش وظیفه ناموفق بود.', kind: 'error' });
      load();
    }
  };

  const handleSaveGoal = async () => {
    const minutes = Math.min(1440, Math.max(5, goalInput));
    setDailyGoalMinutes(minutes);
    try {
      await updateProfile({ daily_goal_minutes: minutes });
      pushToast({ title: 'هدف روزانه ذخیره شد.', kind: 'success' });
    } catch {
      pushToast({ title: 'ذخیره‌ی هدف ناموفق بود.', kind: 'error' });
    }
  };

  return (
    <Card>
      <SectionTitle
        icon={ListTodo}
        title="وظایف امروز"
        subtitle={
          tasks.length > 0
            ? `${toFaDigits(doneCount)} از ${toFaDigits(tasks.length)} انجام شده`
            : 'برنامه‌ی مطالعه‌ی امروز را بنویسید'
        }
      />

      {/* نوار پیشرفت */}
      {tasks.length > 0 && (
        <div className="mb-4 h-2 overflow-hidden rounded-full bg-white/8">
          <motion.div
            className="h-full rounded-full bg-gradient-to-l from-gold-300 to-gold-600"
            initial={{ width: 0 }}
            animate={{ width: `${percent}%` }}
            transition={{ duration: 0.5 }}
          />
        </div>
      )}

      {loading ? (
        <LoadingState label="بارگذاری وظایف…" />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="هنوز وظیفه‌ای ندارید"
          description="اولین وظیفه‌ی امروز را اضافه کنید تا پیشرفتتان را ببینید."
        />
      ) : (
        <ul className="max-h-64 space-y-2 overflow-y-auto pl-1">
          {tasks.map((task) => (
            <motion.li
              key={task.id}
              layout
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              className={cn(
                'group flex items-center gap-3 rounded-2xl border px-3 py-2.5 transition-all',
                task.done
                  ? 'border-emerald-500/25 bg-emerald-500/6'
                  : 'border-white/8 bg-white/3 hover:border-white/15',
              )}
            >
              <input
                type="checkbox"
                checked={task.done}
                onChange={() => handleToggle(task)}
                className="ravand-check"
                aria-label={task.title}
              />
              {editingId === task.id ? (
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <Input
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveEdit(task);
                      if (e.key === 'Escape') setEditingId(null);
                    }}
                    autoFocus
                    className="h-9 py-1 text-sm"
                  />
                  <Button size="sm" onClick={() => handleSaveEdit(task)}>
                    ذخیره
                  </Button>
                </div>
              ) : (
                <>
                  <span
                    className={cn(
                      'min-w-0 flex-1 truncate text-sm',
                      task.done ? 'text-ivory-500 line-through' : 'text-ivory-100',
                    )}
                  >
                    {task.title}
                  </span>
                  <span className="flex shrink-0 items-center gap-1 opacity-0 transition group-hover:opacity-100">
                    <button
                      onClick={() => {
                        setEditingId(task.id);
                        setEditTitle(task.title);
                      }}
                      aria-label="ویرایش"
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-ivory-400 transition hover:bg-white/10 hover:text-white"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(task)}
                      aria-label="حذف"
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-ivory-400 transition hover:bg-red-500/15 hover:text-red-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </span>
                </>
              )}
            </motion.li>
          ))}
        </ul>
      )}

      {/* افزودن وظیفه */}
      <div className="mt-4 flex gap-2">
        <Input
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
          placeholder="وظیفه‌ی جدید…"
          maxLength={200}
        />
        <Button onClick={handleAdd} loading={adding} className="shrink-0" aria-label="افزودن وظیفه">
          <Plus className="h-5 w-5" />
        </Button>
      </div>

      {/* هدف روزانه */}
      <div className="mt-5 border-t border-white/8 pt-4">
        <div className="flex items-center gap-2 text-sm font-bold text-ivory-100">
          <Target className="h-4 w-4 text-gold-400" />
          هدف مطالعه‌ی روزانه
        </div>
        <div className="mt-2.5 flex gap-2">
          <Input
            type="number"
            min={5}
            max={1440}
            value={goalInput}
            onChange={(e) => setGoalInput(Number(e.target.value))}
            aria-label="هدف روزانه به دقیقه"
          />
          <Button variant="outline" onClick={handleSaveGoal} className="shrink-0">
            ذخیره
          </Button>
        </div>
        <p className="mt-1.5 text-xs text-ivory-500">
          هدف فعلی: {toFaDigits(dailyGoalMinutes)} دقیقه در روز
        </p>
      </div>
    </Card>
  );
}
