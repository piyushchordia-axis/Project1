import React from 'react';
import { EmptyState } from '@/components/ui';

/** Web build: the native handoff WebView is unavailable. */
export function PhoneHandoff({ title, body }: { url: string; origin: string; title: string; body: string; onLoadState(s: 'loading' | 'ready' | 'error'): void; onHandoff(data: string): void; onBlocked(): void }) {
  return <EmptyState icon="smartphone" title={title} body={body} />;
}
