"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button, Dialog, Input, Modal, Select } from "glisse";
import { apiRequest, TOKEN_KEY } from "@/lib/api";
import type { Project, Task } from "@/lib/types";

export function ProjectCreateDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (project: Project) => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = window.localStorage.getItem(TOKEN_KEY);
    if (!token) return;
    setSaving(true);
    setError("");
    try {
      const project = await apiRequest<Project>("/projects/", token, {
        method: "POST",
        body: JSON.stringify({ title: title.trim(), description: description.trim() || null }),
      });
      setTitle("");
      setDescription("");
      onOpenChange(false);
      onCreated(project);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Не удалось создать проект.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onOpenChange={onOpenChange} size="sm">
      <Modal.Header><Modal.Title>Новый проект</Modal.Title><Modal.Close /></Modal.Header>
      <form id="route-project-create" onSubmit={submit}>
        <Modal.Body>
          <div className="modal-form">
            <label className="field-label">Название проекта<Input aria-label="Название проекта" autoFocus maxLength={200} minLength={2} placeholder="Например, подготовка к экзамену" required value={title} onValueChange={setTitle} /></label>
            <label className="field-label"><span>Короткое описание <span className="optional-label">необязательно</span></span><textarea className="plain-textarea" maxLength={2000} placeholder="О чём этот проект?" rows={3} value={description} onChange={(event) => setDescription(event.target.value)} /></label>
            {error && <p className="form-error" role="alert">{error}</p>}
          </div>
        </Modal.Body>
      </form>
      <Modal.Footer><Modal.Close>Отмена</Modal.Close><Button form="route-project-create" type="submit" variant="filled" loading={saving}>Создать проект</Button></Modal.Footer>
    </Modal>
  );
}

export function ProjectEditDialog({
  project,
  onOpenChange,
  onUpdated,
}: {
  project: Project | null;
  onOpenChange: (open: boolean) => void;
  onUpdated: (project: Project) => void;
}) {
  const [title, setTitle] = useState(project?.title ?? "");
  const [description, setDescription] = useState(project?.description ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (project) {
      setTitle(project.title);
      setDescription(project.description ?? "");
      setError("");
    }
  }, [project]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = window.localStorage.getItem(TOKEN_KEY);
    if (!token || !project) return;
    setSaving(true);
    setError("");
    try {
      const updated = await apiRequest<Project>(`/projects/${project.id}`, token, {
        method: "PATCH",
        body: JSON.stringify({ title: title.trim(), description: description.trim() || null }),
      });
      onOpenChange(false);
      onUpdated(updated);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Не удалось сохранить проект.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={project !== null} onOpenChange={onOpenChange} size="sm">
      <Modal.Header><Modal.Title>Изменить проект</Modal.Title><Modal.Close /></Modal.Header>
      <form id="route-project-edit" onSubmit={submit}>
        <Modal.Body>
          <div className="modal-form">
            <label className="field-label">Название проекта<Input aria-label="Название проекта" maxLength={200} minLength={2} required value={title} onValueChange={setTitle} /></label>
            <label className="field-label"><span>Короткое описание <span className="optional-label">необязательно</span></span><textarea className="plain-textarea" maxLength={2000} rows={3} value={description} onChange={(event) => setDescription(event.target.value)} /></label>
            {error && <p className="form-error" role="alert">{error}</p>}
          </div>
        </Modal.Body>
      </form>
      <Modal.Footer><Modal.Close>Отмена</Modal.Close><Button form="route-project-edit" type="submit" variant="filled" loading={saving}>Сохранить</Button></Modal.Footer>
    </Modal>
  );
}

export function ProjectDeleteDialog({
  project,
  onOpenChange,
  onDeleted,
}: {
  project: Project | null;
  onOpenChange: (open: boolean) => void;
  onDeleted: (project: Project) => void;
}) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    const token = window.localStorage.getItem(TOKEN_KEY);
    if (!token || !project) return;
    setDeleting(true);
    setError("");
    try {
      await apiRequest<void>(`/projects/${project.id}`, token, { method: "DELETE" });
      onOpenChange(false);
      onDeleted(project);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Не удалось удалить проект.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Dialog
      open={project !== null}
      onOpenChange={(open) => { if (!open && !deleting) { setError(""); onOpenChange(false); } }}
      title={`Удалить проект «${project?.title ?? ""}»?`}
      description="Проект, его задачи и документы будут удалены. Это действие нельзя отменить."
      actions={<><Button onClick={() => onOpenChange(false)}>Отмена</Button><Button destructive loading={deleting} onClick={() => { void remove(); }}>Удалить проект</Button></>}
    >
      {error && <p className="form-error" role="alert">{error}</p>}
    </Dialog>
  );
}

type TaskSubtaskDraft = {
  id?: number;
  title: string;
  deadline: string;
};

export function TaskEditDialog({
  task,
  open,
  onOpenChange,
  onUpdated,
}: {
  task: Task | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdated: () => void | Promise<void>;
}) {
  const [title, setTitle] = useState("");
  const [deadline, setDeadline] = useState("");
  const [subtasks, setSubtasks] = useState<TaskSubtaskDraft[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && task) {
      setTitle(task.title);
      setDeadline(toLocalDateTimeInput(task.deadline));
      setSubtasks(task.subtasks.map((subtask) => ({
        id: subtask.id,
        title: subtask.title,
        deadline: toLocalDateTimeInput(subtask.deadline ?? null),
      })));
      setError("");
    }
  }, [open, task]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = window.localStorage.getItem(TOKEN_KEY);
    if (!token || !task) return;
    setSaving(true);
    setError("");
    try {
      await apiRequest<Task>(`/projects/${task.project_id}/tasks/${task.id}`, token, {
        method: "PATCH",
        body: JSON.stringify({
          title: title.trim(),
          deadline: deadline ? new Date(deadline).toISOString() : null,
          subtasks: subtasks.map((subtask) => ({
            id: subtask.id ?? null,
            title: subtask.title.trim(),
            deadline: subtask.deadline ? new Date(subtask.deadline).toISOString() : null,
          })),
        }),
      });
      onOpenChange(false);
      await onUpdated();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Не удалось сохранить задачу.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onOpenChange={onOpenChange} size="sm">
      <Modal.Header><Modal.Title>Изменить задачу</Modal.Title><Modal.Close /></Modal.Header>
      <form id="route-task-edit" onSubmit={submit}>
        <Modal.Body>
          <div className="modal-form">
            <label className="field-label">Название задачи<Input aria-label="Название задачи" autoFocus maxLength={200} minLength={2} required value={title} onValueChange={setTitle} /></label>
            <label className="field-label"><span>Дата и время дедлайна <span className="optional-label">необязательно</span></span><Input aria-label="Дедлайн задачи" type="datetime-local" value={deadline} onValueChange={setDeadline} /></label>
            <div className="subtask-editor">
              <span className="field-label">Подзадачи</span>
              {subtasks.map((subtask, index) => (
                <div className="subtask-editor-item" key={subtask.id ?? `new-${index}`}>
                  <div className="subtask-editor-row">
                    <Input aria-label={`Название подзадачи ${index + 1}`} maxLength={200} minLength={1} placeholder={`Подзадача ${index + 1}`} required value={subtask.title} onValueChange={(value) => setSubtasks((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, title: value } : item))} />
                    <Button aria-label={`Удалить подзадачу ${index + 1}`} destructive icon={<Trash2 />} type="button" onClick={() => setSubtasks((current) => current.filter((_, itemIndex) => itemIndex !== index))} />
                  </div>
                  <label className="field-label subtask-deadline-field"><span>Дедлайн подзадачи {index + 1} <span className="optional-label">необязательно</span></span><Input aria-label={`Дедлайн подзадачи ${index + 1}`} type="datetime-local" value={subtask.deadline} onValueChange={(value) => setSubtasks((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, deadline: value } : item))} /></label>
                </div>
              ))}
              <Button className="subtask-add-button" icon={<Plus />} type="button" onClick={() => setSubtasks((current) => [...current, { title: "", deadline: "" }])}>Добавить подзадачу</Button>
            </div>
            {error && <p className="form-error" role="alert">{error}</p>}
          </div>
        </Modal.Body>
      </form>
      <Modal.Footer><Modal.Close>Отмена</Modal.Close><Button form="route-task-edit" type="submit" variant="filled" loading={saving}>Сохранить</Button></Modal.Footer>
    </Modal>
  );
}

export function TaskCreateDialog({
  projects,
  initialProjectId,
  open,
  onOpenChange,
  onCreated,
}: {
  projects: Project[];
  initialProjectId?: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (task: Task) => void;
}) {
  const [projectId, setProjectId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("medium");
  const [deadline, setDeadline] = useState("");
  const [subtasks, setSubtasks] = useState<{ title: string; deadline: string }[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setProjectId(String(initialProjectId ?? projects[0]?.id ?? ""));
  }, [initialProjectId, open, projects]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = window.localStorage.getItem(TOKEN_KEY);
    const selectedProject = projectId || String(projects[0]?.id ?? "");
    if (!token || !selectedProject) return;
    setSaving(true);
    setError("");
    try {
      const task = await apiRequest<Task>(`/projects/${selectedProject}/tasks/`, token, {
        method: "POST",
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || null,
          priority,
          deadline: deadline ? new Date(deadline).toISOString() : null,
          subtasks: subtasks
            .filter((subtask) => subtask.title.trim())
            .map((subtask) => ({
              title: subtask.title.trim(),
              deadline: subtask.deadline ? new Date(subtask.deadline).toISOString() : null,
            })),
        }),
      });
      setTitle("");
      setDescription("");
      setPriority("medium");
      setDeadline("");
      setSubtasks([]);
      onOpenChange(false);
      onCreated(task);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Не удалось создать задачу.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onOpenChange={onOpenChange} size="sm">
      <Modal.Header><Modal.Title>Новая задача</Modal.Title><Modal.Close /></Modal.Header>
      <form id="route-task-create" onSubmit={submit}>
        <Modal.Body>
          <div className="modal-form">
            {projects.length > 1 && <label className="field-label">Проект<Select aria-label="Проект задачи" items={projects.map((project) => ({ value: String(project.id), label: project.title }))} value={projectId || String(projects[0].id)} onValueChange={setProjectId} /></label>}
            <label className="field-label">Название задачи<Input aria-label="Название задачи" autoFocus maxLength={200} minLength={2} placeholder="Что нужно сделать?" required value={title} onValueChange={setTitle} /></label>
            <label className="field-label"><span>Описание <span className="optional-label">необязательно</span></span><textarea className="plain-textarea" placeholder="Добавь детали" rows={3} value={description} onChange={(event) => setDescription(event.target.value)} /></label>
            <div className="subtask-editor">
              {subtasks.map((subtask, index) => (
                <div className="subtask-editor-item" key={index}>
                  <div className="subtask-editor-row">
                    <Input aria-label={`Подзадача ${index + 1}`} maxLength={200} minLength={1} placeholder={`Подзадача ${index + 1}`} value={subtask.title} onValueChange={(value) => setSubtasks((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, title: value } : item))} />
                    <Button aria-label={`Удалить подзадачу ${index + 1}`} destructive icon={<Trash2 />} type="button" onClick={() => setSubtasks((current) => current.filter((_, itemIndex) => itemIndex !== index))} />
                  </div>
                  <label className="field-label subtask-deadline-field"><span>Дедлайн подзадачи {index + 1} <span className="optional-label">необязательно</span></span><Input aria-label={`Дата и время дедлайна подзадачи ${index + 1}`} type="datetime-local" value={subtask.deadline} onValueChange={(value) => setSubtasks((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, deadline: value } : item))} /></label>
                </div>
              ))}
              <Button className="subtask-add-button" icon={<Plus />} type="button" onClick={() => setSubtasks((current) => [...current, { title: "", deadline: "" }])}>Добавить подзадачу</Button>
            </div>
            <div className="modal-form-row">
              <label className="field-label">Приоритет<Select aria-label="Приоритет задачи" items={[{ value: "low", label: "Низкий" }, { value: "medium", label: "Обычный" }, { value: "high", label: "Высокий" }]} value={priority} onValueChange={setPriority} /></label>
              <label className="field-label"><span>Дата и время дедлайна <span className="optional-label">необязательно</span></span><Input aria-label="Дата и время дедлайна задачи" type="datetime-local" value={deadline} onValueChange={setDeadline} /></label>
            </div>
            {error && <p className="form-error" role="alert">{error}</p>}
          </div>
        </Modal.Body>
      </form>
      <Modal.Footer><Modal.Close>Отмена</Modal.Close><Button form="route-task-create" type="submit" variant="filled" loading={saving}>Создать задачу</Button></Modal.Footer>
    </Modal>
  );
}

function toLocalDateTimeInput(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 16);
}
