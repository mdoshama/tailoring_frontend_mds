/** "Book 12" for a book staff entered as "12" or as "Book 12": the word is not said twice. */
export function bookName(book: string): string {
  const name = book.trim();
  return /^book\b/i.test(name) ? name : `Book ${name}`;
}
