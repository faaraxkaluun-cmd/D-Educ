// Invalidate only queries that read the changed table, not every open page.
const READERS: Record<string, readonly string[]> = {
  resources: ["my-resources", "resource", "class", "student-dashboard", "my-sub"],
  submissions: ["my-copies", "class-copies", "my-sub"],
  payment_requests: ["admin", "my-sub"],
  subscriptions: ["admin", "my-sub", "library-access"],
  class_members: ["class", "student-dashboard", "my-classes", "my-sub"],
  classes: ["class", "my-classes", "student-dashboard"],
  progress: ["resource", "class", "student-dashboard"],
  exam_templates: ["exam-templates"],
};

export const SYNC_TABLES = Object.keys(READERS);
export function affectedQueries(tables: Iterable<string>): Set<string> {
  return new Set(Array.from(tables).flatMap((table) => READERS[table] ?? []));
}