export type User = {
  id: number;
  email: string;
  full_name: string;
};

export type Project = {
  id: number;
  title: string;
  description: string | null;
  status: string;
};

export type Task = {
  id: number;
  project_id: number;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  deadline: string | null;
  subtasks: { id: number; title: string; status: string; deadline?: string | null }[];
};

export type DocumentRecord = {
  id: number;
  project_id: number;
  filename: string;
  file_type: string;
  file_size: number;
  processing_status: string;
  created_at: string;
  analysis_status: string;
};

export type ExtractedTask = {
  title: string;
  description: string | null;
  deadline: string | null;
  priority: string;
  subtasks: { title: string }[];
};

export type DocumentAnalysis = {
  document_id: number;
  summary: string;
  tasks: ExtractedTask[];
};

export type Credentials = {
  access_token: string;
  refresh_token: string;
  token_type: string;
};
