/** One photo waiting to become an item in "Add many". */
export interface BulkRow {
  id: number;
  file: File;
  /** A local address for showing the photo before it is uploaded. */
  preview: string;
  name: string;
  code: string;
  /** Set once the photo is uploaded, so trying again does not upload it twice. */
  imageId: string | null;
  state: 'waiting' | 'working' | 'done' | 'failed';
  error: string;
}

/** The most photos taken in one go; more than this and the page gets slow. Add the rest in a second go. */
export const BULK_LIMIT = 300;
export const BULK_MAX_BYTES = 8 * 1024 * 1024;

/**
 * Reads a name and a book number out of a photo's file name: "VBC_4521 navy twill.JPG" starts as the
 * name "VBC 4521 navy twill" with the number "4521" (the first word that has a digit in it; none
 * when no word has). Both can be corrected in the list before saving.
 */
export function fromFileName(fileName: string, maxName = 120, maxCode = 60): { name: string; code: string } {
  const base = fileName.replace(/\.[A-Za-z0-9]{1,5}$/, '').replace(/[_\s]+/g, ' ').trim();
  const name = base.slice(0, maxName).trim();
  const word = base.split(' ').find((w) => /\d/.test(w)) ?? '';
  return { name, code: word.slice(0, maxCode) };
}

/** Why a file cannot be used, or '' when it can. */
export function fileProblem(file: { type: string; size: number }): string {
  if (!['image/jpeg', 'image/png'].includes(file.type)) {
    return 'not a JPEG or PNG picture';
  }
  return file.size > BULK_MAX_BYTES ? 'larger than 8 MB' : '';
}

/** Runs `work` over every item, a few at a time, and waits for all of them. */
export async function inBatches<T>(items: readonly T[], atOnce: number, work: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  const lane = async () => {
    while (next < items.length) {
      await work(items[next++]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(atOnce, items.length) }, lane));
}
