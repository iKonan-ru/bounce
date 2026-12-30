import type PocketBase from 'pocketbase';
import { WHITESPACE_RE, WORDS_MAX } from '../constants/records';

/** Слова запроса */
export function getWords(query: string): string[] {
  const words = query.trim().split(WHITESPACE_RE).filter(Boolean);

  return words.slice(0, WORDS_MAX);
}

/** Написания слова: SQLite не различает регистр только у латиницы */
function getSpellings(word: string): string[] {
  const lower = word.toLowerCase();
  const title = lower.charAt(0).toUpperCase() + lower.slice(1);

  return [...new Set([word, lower, title, word.toUpperCase()])];
}

/** Каждое слово есть хотя бы в одном из полей */
export function getWordsFilter(
  client: PocketBase,
  fields: readonly string[],
  words: readonly string[]
): string {
  const conditions = words.map((word) => {
    const variants = fields.flatMap((field) =>
      getSpellings(word).map((spelling) =>
        client.filter(`${field} ~ {:spelling}`, { spelling })
      )
    );

    return `(${variants.join(' || ')})`;
  });

  return conditions.join(' && ') || 'id = ""';
}
