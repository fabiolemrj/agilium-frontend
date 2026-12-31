export interface HelpArticleSummary {
  id: number;
  title: string;
  keywords: string | null;
}

export interface HelpArticle {
  id: number;
  title: string;
  keywords: string | null;
  content: string;
}

export const HELP_VIEW_TAG = 'TAG:1011';
export const HELP_SEARCH_MAX_LENGTH = 100;

export function helpKeywords(keywords: string | null): string[] {
  if (!keywords) {
    return [];
  }

  return keywords
    .split(';')
    .map((keyword) => keyword.trim())
    .filter((keyword) => keyword.length > 0);
}
