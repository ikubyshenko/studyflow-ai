import type { Task } from "@/lib/types";

export function isFinished(status: string) {
  return ["done", "completed", "complete"].includes(status.toLowerCase());
}

export function nearestTaskDeadline(task: Pick<Task, "deadline" | "subtasks">) {
  const deadlines = [task.deadline, ...(task.subtasks ?? []).map((subtask) => subtask.deadline ?? null)];
  let nearest = Number.MAX_SAFE_INTEGER;
  for (const deadline of deadlines) {
    if (!deadline) continue;
    const timestamp = Date.parse(deadline);
    if (Number.isFinite(timestamp) && timestamp < nearest) nearest = timestamp;
  }
  return nearest;
}

export function formatDeadline(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function statusLabel(status: string) {
  const labels: Record<string, string> = {
    todo: "К выполнению",
    in_progress: "В работе",
    done: "Готово",
    completed: "Готово",
    active: "Активный",
    archived: "В архиве",
  };
  return labels[status.toLowerCase()] ?? status.replaceAll("_", " ");
}

export function priorityLabel(priority: string) {
  const labels: Record<string, string> = { low: "Низкий приоритет", medium: "Обычный приоритет", high: "Высокий приоритет" };
  return labels[priority.toLowerCase()] ?? priority;
}
