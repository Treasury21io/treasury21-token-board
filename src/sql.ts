export type SqlValue = string | number | null;

export interface SqlStatement {
  bind(...values: SqlValue[]): SqlStatement;
  all<T extends Record<string, SqlValue>>(): Promise<{ results?: T[] }>;
  first<T extends Record<string, SqlValue>>(): Promise<T | null>;
  run(): Promise<{ meta?: { changes?: number } }>;
}

export interface SqlDatabase {
  prepare(query: string): SqlStatement;
}

export function splitSql(sql: string): string[] {
  const statements: string[] = [];
  let current = "";
  let inString = false;

  for (let index = 0; index < sql.length; index += 1) {
    const character = sql[index];
    if (character === undefined) break;

    if (inString) {
      current += character;
      if (character === "'") {
        if (sql[index + 1] === "'") {
          current += "'";
          index += 1;
        } else {
          inString = false;
        }
      }
      continue;
    }

    if (character === "'") {
      inString = true;
      current += character;
      continue;
    }

    if (character === "-" && sql[index + 1] === "-") {
      const end = sql.indexOf("\n", index);
      index = end === -1 ? sql.length : end;
      continue;
    }

    if (character === ";") {
      const statement = current.trim();
      if (statement) statements.push(statement);
      current = "";
      continue;
    }

    current += character;
  }

  const tail = current.trim();
  if (tail) statements.push(tail);
  return statements;
}
