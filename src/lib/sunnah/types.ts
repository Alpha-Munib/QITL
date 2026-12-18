/**
 * Types for the Sunnah.com API v1, transcribed from the OpenAPI specification in sunnah-com/api
 * (spec.v1.yml). The specification marks no property as required, so fields are optional here and
 * the UI renders an honest "not recorded" state rather than assuming a value. Nothing in this file
 * is hadith content: it is only the shape of the provider's responses.
 */

export interface Pagination {
  /** Maximum items per page. The API caps this at 100 and defaults to 50. */
  limit?: number;
  /** Page number, starting at 1. */
  page?: number;
}

export interface Paginated<T> {
  data: T[];
  total?: number;
  limit?: number;
  previous?: number | null;
  next?: number | null;
}

export interface CollectionLanguage {
  lang?: string;
  title?: string;
  shortIntro?: string;
}

export interface SunnahCollection {
  name?: string;
  hasBooks?: boolean;
  hasChapters?: boolean;
  collection?: CollectionLanguage[];
  totalHadith?: number;
  totalAvailableHadith?: number;
}

export interface BookLanguage {
  lang?: string;
  name?: string;
}

export interface SunnahBook {
  bookNumber?: string;
  book?: BookLanguage[];
  hadithStartNumber?: number;
  hadithEndNumber?: number;
  numberOfHadith?: number;
}

export interface ChapterLanguage {
  lang?: string;
  chapterNumber?: string;
  chapterTitle?: string;
  intro?: string | null;
  ending?: string | null;
}

export interface SunnahChapter {
  bookNumber?: string;
  chapterId?: string;
  chapter?: ChapterLanguage[];
}

export interface SunnahGrade {
  graded_by?: string;
  grade?: string;
}

export interface HadithLanguage {
  lang?: string;
  chapterNumber?: string;
  chapterTitle?: string;
  urn?: number;
  body?: string;
  grades?: SunnahGrade[];
}

export interface SunnahHadithRecord {
  collection?: string;
  bookNumber?: string;
  chapterId?: string;
  hadithNumber?: string;
  hadith?: HadithLanguage[];
}

export interface BulkHadiths<Missing> {
  count?: number;
  missing?: Missing[];
  data: SunnahHadithRecord[];
}

export interface HadithRef {
  collection: string;
  hadithNumber: string;
}

export interface ListHadithsParams extends Pagination {
  collection?: string;
  bookNumber?: string;
  chapterId?: string | number;
  hadithNumber?: string;
}
