import "client-only";
import Dexie, { type Table } from "dexie";

export interface BriefProject {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
}

export interface BriefVersion {
  id: string;
  projectId: string;
  version: number;
  title: string;
  content: string;
  createdAt: number;
}

export interface AuditEvent {
  id: string;
  projectId: string;
  action: string;
  payload: unknown;
  createdAt: number;
}

export class BriefReadyDB extends Dexie {
  projects!: Table<BriefProject, string>;
  versions!: Table<BriefVersion, string>;
  audits!: Table<AuditEvent, string>;
  workspace!: Table<{ id: string } & Record<string, unknown>, string>;

  constructor() {
    super("BriefReadyDB");
    this.version(1).stores({
      projects: "id, name, updatedAt",
      versions: "id, projectId, version, createdAt",
      audits: "id, projectId, action, createdAt",
    });
    this.version(2).stores({ workspace: "id" });
  }
}

export const db = new BriefReadyDB();
