"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import { ArrowRight, BookOpen, Check, ChevronDown, Circle, Ellipsis, FolderKanban, Pencil, Plus, Trash2 } from "lucide-react";
import { Button, Checkbox, Dialog, Menu, Modal } from "glisse";
import { TaskEditDialog } from "@/components/route-dialogs";
import { formatDeadline, isFinished, priorityLabel, statusLabel } from "@/lib/format";
import { apiRequest, TOKEN_KEY } from "@/lib/api";
import type { Project, Task } from "@/lib/types";

export function SummaryCards({
  projectCount,
  taskCount,
  unfinishedCount,
  projectSelected,
}: {
  projectCount: number;
  taskCount: number;
  unfinishedCount: number;
  projectSelected: boolean;
}) {
  return (
    <section className="summary-grid" aria-label="Сводка">
      <article className="summary-card">
        <div className="summary-icon summary-icon-blue"><FolderKanban size={18} /></div>
        <div className="summary-label">Проекты</div>
        <div className="summary-value">{projectCount}</div>
        <div className="summary-foot">в рабочем пространстве</div>
      </article>
      <article className="summary-card">
        <div className="summary-icon summary-icon-violet"><Circle size={18} /></div>
        <div className="summary-label">Задачи</div>
        <div className="summary-value">{taskCount}</div>
        <div className="summary-foot">{projectSelected ? "в выбранном проекте" : "во всех проектах"}</div>
      </article>
      <article className="summary-card summary-card-accent">
        <div className="summary-icon summary-icon-green"><Check size={18} /></div>
        <div className="summary-label">Впереди</div>
        <div className="summary-value">{unfinishedCount}</div>
        <div className="summary-foot">задач ещё предстоит</div>
      </article>
    </section>
  );
}

export function ProjectsSection({
  projects,
  tasks,
  selectedProjectId,
  loading,
  onSelectProject,
  onShowAll,
  onCreateProject,
  projectActions,
}: {
  projects: Project[];
  tasks: Task[];
  selectedProjectId: number | null;
  loading: boolean;
  onSelectProject: (projectId: number) => void;
  onShowAll: () => void;
  onCreateProject?: () => void;
  projectActions?: (project: Project) => ReactNode;
}) {
  return (
    <section className="content-section projects-section" id="projects">
      <div className="section-heading">
        <div><h2>Проекты</h2><p>Твои учебные направления</p></div>
        <button className="text-action" type="button" onClick={onShowAll}>Все проекты<ArrowRight size={15} /></button>
      </div>
      {loading && projects.length === 0 ? (
        <div className="section-loading"><span className="loading-mark loading-mark-small" />Загружаем проекты…</div>
      ) : projects.length === 0 ? (
        <div className="empty-panel">
          <div className="empty-icon"><FolderKanban size={20} /></div>
          <strong>{selectedProjectId === null ? "Здесь появятся твои проекты" : "Проект не найден"}</strong>
          <span>{selectedProjectId === null ? "Созданные проекты появятся здесь вместе с задачами и материалами." : "Выбери другой проект в боковом меню."}</span>
          {selectedProjectId === null && onCreateProject && <Button className="empty-create-button" onClick={onCreateProject} variant="glass" size="sm">Создать проект</Button>}
        </div>
      ) : (
        <div className="project-grid">
          {projects.map((project, index) => {
            const projectTasks = tasks.filter((task) => task.project_id === project.id);
            const doneCount = projectTasks.filter((task) => isFinished(task.status)).length;
            const progress = projectTasks.length ? Math.round((doneCount / projectTasks.length) * 100) : 0;
            return (
              <article className="project-card" key={project.id}>
                {projectActions?.(project)}
                <button className="project-card-open" type="button" onClick={() => onSelectProject(project.id)}>
                  <span className="project-card-top">
                    <span className={`project-card-mark project-card-mark-${index % 5}`}><BookOpen size={19} /></span>
                    <span className="project-card-status">{statusLabel(project.status)}</span>
                  </span>
                  <strong className="project-card-title">{project.title}</strong>
                  <span className="project-card-description">{project.description || "Без описания"}</span>
                  <span className="project-progress-label"><span>{projectTasks.length} {projectTasks.length === 1 ? "задача" : "задач"}</span><span>{progress}%</span></span>
                  <span className="progress-track"><span style={{ width: `${progress}%` }} /></span>
                </button>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function TasksSection({
  title,
  filtered,
  tasks,
  projectCount,
  loading,
  projectNames,
  onAddTask,
  onTaskChecked,
  onSubtaskChecked,
  subtitle,
  allowBulkDelete = false,
  onTasksDeleted,
  onTaskUpdated,
}: {
  title: string;
  filtered: boolean;
  tasks: Task[];
  projectCount: number;
  loading: boolean;
  projectNames: Map<number, string>;
  onAddTask?: () => void;
  onTaskChecked: (task: Task, checked: boolean) => void;
  onSubtaskChecked?: (task: Task, subtaskId: number, checked: boolean) => void;
  subtitle?: string;
  allowBulkDelete?: boolean;
  onTasksDeleted?: () => void | Promise<void>;
  onTaskUpdated?: () => void | Promise<void>;
}) {
  const [expandedTaskIds, setExpandedTaskIds] = useState<Set<number>>(new Set());
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<number>>(new Set());
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [viewingTask, setViewingTask] = useState<Task | null>(null);
  const allVisibleSelected = tasks.length > 0 && tasks.every((task) => selectedTaskIds.has(task.id));
  async function deleteSelected() {
    const token = window.localStorage.getItem(TOKEN_KEY);
    if (!token) return;
    setDeleting(true);
    setDeleteError("");
    try {
      for (const task of tasks.filter((item) => selectedTaskIds.has(item.id))) {
        await apiRequest<void>(`/projects/${task.project_id}/tasks/${task.id}`, token, { method: "DELETE" });
      }
      setSelectedTaskIds(new Set());
      setSelectionMode(false);
      setDeleteDialogOpen(false);
      await onTasksDeleted?.();
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "Не удалось удалить выбранные задачи.");
      setDeleteDialogOpen(false);
      await onTasksDeleted?.();
    } finally {
      setDeleting(false);
    }
  }
  return (
    <section className="content-section tasks-section" id="tasks">
      <div className="section-heading">
        <div><h2>{title}</h2><p>{subtitle ?? (filtered ? "Задачи этого проекта" : "Ближайшие шаги по проектам")}</p></div>
        <div className="task-heading-actions">
          <span className="task-total">{tasks.length} всего</span>
          {onAddTask && <Button className="new-task-button" disabled={projectCount === 0} icon={<Plus />} onClick={onAddTask}>Добавить задачу</Button>}
          {allowBulkDelete && <Menu aria-label="Действия со списком задач" align="end" icon={<Ellipsis />} items={[{ label: "Выбрать и удалить", icon: <Trash2 />, onSelect: () => { setSelectedTaskIds(new Set()); setSelectionMode(true); } }]} />}
        </div>
      </div>
      {loading && tasks.length === 0 ? (
        <div className="section-loading"><span className="loading-mark loading-mark-small" />Загружаем задачи…</div>
      ) : tasks.length === 0 ? (
        <div className="empty-panel empty-panel-compact">
          <div className="empty-icon"><Check size={20} /></div>
          <strong>{projectCount ? "Пока нет задач" : "Начни с первого проекта"}</strong>
          <span>{projectCount ? "Когда задачи появятся в проектах, они будут собраны здесь." : "Созданный проект появится здесь, а задачи из него соберутся в этом списке."}</span>
        </div>
      ) : (
        <div className="task-list">
          {tasks.map((task) => (
            <article className="task-item" key={task.id}>
              <div className="task-row">
                <Checkbox
                  aria-label={(isFinished(task.status) ? "Вернуть в работу: " : "Завершить задачу: ") + task.title}
                  checked={isFinished(task.status)}
                  className="task-checkbox"
                  onCheckedChange={(checked) => onTaskChecked(task, checked)}
                />
                <button className="task-details-button" onClick={() => setViewingTask(task)} type="button">
                  <span className="task-copy">
                    <strong className={isFinished(task.status) ? "task-title-done" : ""}>{task.title}</strong>
                    <span>{projectNames.get(task.project_id) ?? "Проект"}{task.subtasks.length > 0 ? ` · ${task.subtasks.length} подзадач` : ""}</span>
                  </span>
                </button>
                {task.subtasks.length > 0 && <button aria-label={`${expandedTaskIds.has(task.id) ? "Свернуть" : "Развернуть"} подзадачи задачи «${task.title}»`} className="task-expand-toggle" type="button" aria-expanded={expandedTaskIds.has(task.id)} onClick={() => setExpandedTaskIds((current) => {
                  const next = new Set(current);
                  if (next.has(task.id)) next.delete(task.id);
                  else next.add(task.id);
                  return next;
                })}>
                  <ChevronDown className={`task-expand-icon ${expandedTaskIds.has(task.id) ? "task-expand-icon-open" : ""}`} />
                </button>}
                <span className={`priority-tag priority-${task.priority.toLowerCase()}`} title={priorityLabel(task.priority)}>
                  <span />{priorityLabel(task.priority)}
                </span>
                <span className="task-deadline">{formatDeadline(task.deadline) ?? statusLabel(task.status)}</span>
                {!selectionMode && onTaskUpdated && <Menu aria-label={`Действия задачи «${task.title}»`} align="end" icon={<Ellipsis />} items={[{ label: "Изменить задачу", icon: <Pencil />, onSelect: () => setEditingTask(task) }]} />}
                {selectionMode && <Checkbox aria-label={`Выбрать задачу: ${task.title}`} checked={selectedTaskIds.has(task.id)} onCheckedChange={(checked) => setSelectedTaskIds((current) => { const next = new Set(current); if (checked) next.add(task.id); else next.delete(task.id); return next; })} />}
              </div>
              {task.description && <p className="task-description">{task.description}</p>}
              {expandedTaskIds.has(task.id) && task.subtasks.length > 0 && (
                <div className="subtask-list" aria-label={`Подзадачи задачи «${task.title}»`}>
                  {task.subtasks.map((subtask) => (
                    <div className="subtask-row" key={subtask.id}>
                      <Checkbox
                        aria-label={(isFinished(subtask.status) ? "Вернуть подзадачу в работу: " : "Завершить подзадачу: ") + subtask.title}
                        checked={isFinished(subtask.status)}
                        onCheckedChange={(checked) => onSubtaskChecked?.(task, subtask.id, checked)}
                      />
                      <span className={isFinished(subtask.status) ? "subtask-title subtask-title-done" : "subtask-title"}>{subtask.title}</span>
                      {subtask.deadline && <time>{formatDeadline(subtask.deadline)}</time>}
                    </div>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
      {deleteError && <div className="data-error" role="alert">{deleteError}</div>}
      {selectionMode && <div className="bulk-action-bar"><span>Выбрано: <strong>{selectedTaskIds.size}</strong></span><Button aria-pressed={allVisibleSelected} className="bulk-select-all-button" onClick={() => setSelectedTaskIds(allVisibleSelected ? new Set() : new Set(tasks.map((task) => task.id)))}>{allVisibleSelected ? "Снять всё" : "Выбрать все"}</Button><Button destructive icon={<Trash2 />} disabled={!selectedTaskIds.size} onClick={() => setDeleteDialogOpen(true)}>Удалить</Button><Button className="bulk-cancel-button" onClick={() => { setSelectionMode(false); setSelectedTaskIds(new Set()); }}>Отмена</Button></div>}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen} title={selectedTaskIds.size === 1 ? "Удалить выбранную задачу?" : `Удалить выбранные задачи (${selectedTaskIds.size})?`} description="Удалённые задачи нельзя будет восстановить." actions={<><Button onClick={() => setDeleteDialogOpen(false)}>Отмена</Button><Button destructive loading={deleting} onClick={() => { void deleteSelected(); }}>Удалить</Button></>} />
      <TaskEditDialog task={editingTask} open={editingTask !== null} onOpenChange={(open) => { if (!open) setEditingTask(null); }} onUpdated={async () => { setEditingTask(null); await onTaskUpdated?.(); }} />
      <Modal open={viewingTask !== null} onOpenChange={(open) => { if (!open) setViewingTask(null); }} size="md">
        <Modal.Header><Modal.Title>{viewingTask?.title ?? "Задача"}</Modal.Title><Modal.Close /></Modal.Header>
        <Modal.Body>
          <div className="task-details-modal">
            <span>{projectNames.get(viewingTask?.project_id ?? -1) ?? "Проект"}{viewingTask?.deadline ? ` · ${formatDeadline(viewingTask.deadline)}` : ""}</span>
            <p>{viewingTask?.description || "Для этой задачи описание не добавлено."}</p>
            {viewingTask && viewingTask.subtasks.length > 0 && <section><h3>Подзадачи</h3>{viewingTask.subtasks.map((subtask) => <div key={subtask.id}><strong>{subtask.title}</strong>{subtask.deadline && <time>{formatDeadline(subtask.deadline)}</time>}</div>)}</section>}
          </div>
        </Modal.Body>
      </Modal>
    </section>
  );
}
