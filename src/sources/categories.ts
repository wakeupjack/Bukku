import type { CategoryDefinition } from './types';

export const BOOK_CATEGORIES: CategoryDefinition[] = [
  {
    slug: 'fiction',
    i18nKey: 'categories.fiction',
    topicQuery: 'fiction',
    icon: 'book_fill'
  },
  {
    slug: 'adventure',
    i18nKey: 'categories.adventure',
    topicQuery: 'adventure',
    icon: 'compass_fill'
  },
  {
    slug: 'mystery',
    i18nKey: 'categories.mystery',
    topicQuery: 'mystery',
    icon: 'search'
  },
  {
    slug: 'scifi',
    i18nKey: 'categories.scifi',
    topicQuery: 'science fiction',
    icon: 'sparkles'
  },
  {
    slug: 'fantasy',
    i18nKey: 'categories.fantasy',
    topicQuery: 'fantasy',
    icon: 'wand_stars'
  },
  {
    slug: 'philosophy',
    i18nKey: 'categories.philosophy',
    topicQuery: 'philosophy',
    icon: 'lightbulb_fill'
  },
  {
    slug: 'romance',
    i18nKey: 'categories.romance',
    topicQuery: 'love',
    icon: 'heart_fill'
  },
  {
    slug: 'history',
    i18nKey: 'categories.history',
    topicQuery: 'history',
    icon: 'clock_fill'
  },
  {
    slug: 'poetry',
    i18nKey: 'categories.poetry',
    topicQuery: 'poetry',
    icon: 'quote_bubble_fill'
  },
  {
    slug: 'horror',
    i18nKey: 'categories.horror',
    topicQuery: 'horror',
    icon: 'moon_stars_fill'
  }
];

export function getCategoryBySlug(slug: string): CategoryDefinition | undefined {
  return BOOK_CATEGORIES.find((c) => c.slug === slug);
}
