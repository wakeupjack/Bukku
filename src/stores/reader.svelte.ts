import type { Book } from '$lib/sources/types';

class ReaderUiState {
  activeBook = $state<Book | null>(null);
  isOpen = $derived(this.activeBook !== null);

  open(book: Book): void {
    this.activeBook = book;
    if (typeof window !== 'undefined') {
      try {
        window.history.pushState({ bukkuReader: book.id }, '');
      } catch {
        // Ignore history restrictions
      }
    }
  }

  close(fromPopState = false): void {
    if (!this.activeBook) return;
    this.activeBook = null;
    if (!fromPopState && typeof window !== 'undefined' && window.history.state?.bukkuReader) {
      try {
        window.history.back();
      } catch {
        // Ignore
      }
    }
  }
}

export const readerStore = new ReaderUiState();
