export async function readWorkspacePages<T>(
  firstPageSize: number,
  signal: AbortSignal,
  readPage: (offset: number, size: number) => Promise<T[]>,
  onPage: (rows: T[]) => void
) {
  let offset = 0;
  let size = firstPageSize;
  let largestPage = 0;
  while (!signal.aborted) {
    const rows = await readPage(offset, size);
    if (signal.aborted || rows.length === 0) return;
    onPage(rows);
    // A project can cap PostgREST responses below our requested limit. A short
    // first page alone cannot establish that the dataset is complete.
    if (rows.length < largestPage) return;
    largestPage = Math.max(largestPage, rows.length);
    offset += rows.length;
    size = 500;
  }
}
