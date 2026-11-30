import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

export type SqlFile = {
  name: string;
  path: string;
  sql: string;
};

export async function readSqlFiles(directoryPath: string): Promise<SqlFile[]> {
  const fileNames = await readdir(directoryPath);
  const sqlFileNames = fileNames.filter((fileName) => fileName.endsWith(".sql")).sort((a, b) => a.localeCompare(b));

  return Promise.all(
    sqlFileNames.map(async (fileName) => {
      const filePath = path.join(directoryPath, fileName);

      return {
        name: fileName,
        path: filePath,
        sql: await readFile(filePath, "utf8")
      };
    })
  );
}
