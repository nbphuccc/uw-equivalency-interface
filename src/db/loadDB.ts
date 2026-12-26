import initSqlJs from "sql.js";
import i18n from "../i18n";

type SQL = Awaited<ReturnType<typeof initSqlJs>>;
type Database = InstanceType<SQL["Database"]>;

let runtime: Promise<SQL> | undefined;
const databases = new Map<string, Promise<Database>>();

export function getDB(language = i18n.resolvedLanguage): Promise<Database> {
  const file = language === "vi" || language === "es" ? `/equivalencies_${language}.db` : "/equivalencies.db";
  return loadDatabase(file);
}

export function getUwCatalogDB() {
  return loadDatabase("/uw_course_catalog.db");
}

function loadDatabase(file: string): Promise<Database> {
  let pending = databases.get(file);
  if (!pending) {
    runtime ??= initSqlJs({ locateFile: () => "/sql-wasm.wasm" }).catch(error => {
      runtime = undefined;
      throw error;
    });
    pending = Promise.all([runtime, fetch(file).then(response => {
      if (!response.ok || response.headers.get("content-type")?.includes("text/html")) {
        throw new Error(`Failed to load ${file} (${response.status})`);
      }
      return response.arrayBuffer();
    })]).then(([SQL, buffer]) => new SQL.Database(new Uint8Array(buffer))).catch(error => {
      databases.delete(file);
      throw error;
    });
    databases.set(file, pending);
  }
  return pending;
}
