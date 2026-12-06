/** Replace the implementation, not call sites, when a production provider is chosen. */
export type AnalyticsEvent = 'game_started' | 'game_finished' | 'room_created' | 'guest_joined' | 'paywall_viewed' | 'purchase_completed' | 'tv_opened' | 'recap_shared' | 'lineup_started' | 'mode_selected' | 'pack_created' | 'pack_shared' | 'pack_imported' | 'ai_pack_generated' | 'kit_started';
export interface Analytics {
  track(event: AnalyticsEvent, properties: Record<string, string | number | boolean>): void;
}
export const analytics: Analytics = {
  // No names, words, votes, player IDs or other private party data in events.
  track(event, properties) { console.info('[Party Night analytics]', event, properties); },
};
