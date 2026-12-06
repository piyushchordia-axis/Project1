import type { Href } from 'expo-router';
export const m7Href = (id: string, page: 'howto' | 'setup' | 'play') => `/m7/${id}?page=${page}` as unknown as Href;
