export interface AddedLine {
  lineNumber: number;
  content: string;
}

/**
 * Reads added lines from a unified diff. Line numbers are new-file line numbers.
 * Removed lines and diff metadata are ignored.
 */
export function getAddedLines(patch: string): AddedLine[] {
  const result: AddedLine[] = [];
  let newLine = 0;

  for (const line of patch.split(/\r?\n/)) {
    if (line.startsWith("@@")) {
      const match = line.match(/\+(\d+)(?:,(\d+))?/);
      if (match) newLine = Number(match[1]);
      continue;
    }
    if (line.startsWith("+++")) continue;
    if (line.startsWith("+")) {
      result.push({ lineNumber: newLine, content: line.slice(1) });
      newLine += 1;
    } else if (line.startsWith("-")) {
      // A removed line does not advance the new-file line counter.
    } else if (!line.startsWith("\\") && line.length > 0) {
      newLine += 1;
    }
  }
  return result;
}
