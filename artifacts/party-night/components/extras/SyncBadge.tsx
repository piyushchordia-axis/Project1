import React from 'react';
import { ActivityIndicator, Pressable } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { C } from '@/constants/theme';
import { useLibrary } from '@/lib/library';
import { Txt } from '@/components/ui';
import { useX } from '@/components/extras/Scorers';

/** Honest sync state: local saves always succeed first; remote failures stay visible with retry. */
export function SyncBadge() {
  const x = useX(); const lib = useLibrary();
  if (lib.sync === 'syncing') return <ActivityIndicator color={C.muted} />;
  const failed = lib.sync === 'failed' || lib.pending > 0;
  return <Pressable testID="sync-retry" accessibilityRole="button" accessibilityLabel={failed ? x('localOnly') : x('synced')} onPress={() => lib.refresh()} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: 180 }}>
    <Feather name={failed ? 'cloud-off' : 'cloud'} size={16} color={failed ? C.amber : C.green} />
    <Txt v="small" color={failed ? C.amber : C.muted} numberOfLines={2}>{failed ? x('localOnly') : lib.mode ? x('syncMode', { m: lib.mode }) : x('synced')}</Txt>
  </Pressable>;
}
