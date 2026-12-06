import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Player } from '@party-night/engine';
import { C, F } from '@/constants/theme';
import { makeId, useParty } from '@/lib/store';
import { fx } from '@/lib/feedback';
import { Avatar, Button, ConfirmDialog, Input, Txt } from '@/components/ui';

export const EMOJIS = ['😎', '🤩', '😈', '🦁', '🐯', '🦊', '🐼', '🐸', '🦄', '🐙', '👻', '🤖', '👽', '🎃', '🌶️', '🔥', '⚡', '🌟', '🍕', '🥭', '☕', '🎧', '🎸', '🏏', '👑', '💃', '🕺', '🧿', '🪩', '🫠'];

export function PlayerSheet({ visible, player, onClose }: { visible: boolean; player: Player | null; onClose: () => void }) {
  const { t, players, savePlayer, removePlayer } = useParty();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState(EMOJIS[0]!);
  const [color, setColor] = useState(C.playerColors[0]!);
  const [err, setErr] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setErr(null);
    if (player) { setName(player.name); setEmoji(player.emoji); setColor(player.color); }
    else {
      setName('');
      setEmoji(EMOJIS[players.length % EMOJIS.length]!);
      setColor(C.playerColors[players.length % C.playerColors.length]!);
    }
  }, [visible, player, players.length]);

  const save = async () => {
    const n = name.trim();
    if (!n) { setErr(t.player.nameRequired); fx.warn(); return; }
    if (players.some(p => p.id !== player?.id && p.name.toLocaleLowerCase() === n.toLocaleLowerCase())) { setErr(t.player.duplicate); fx.warn(); return; }
    if (!player && players.length >= 20) { setErr(t.player.full); fx.warn(); return; }
    const ok = await savePlayer({ id: player?.id ?? makeId('p'), name: n.slice(0, 24), emoji, color });
    if (ok) { fx.success(); onClose(); }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} />
      <Animated.View entering={SlideInDown.springify().damping(18)} style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Avatar player={{ emoji, color }} size={64} ring />
            <Txt v="title" style={{ flex: 1 }}>{player ? t.player.editTitle : t.player.newTitle}</Txt>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel={t.common.close}><Feather name="x" size={24} color={C.muted} /></Pressable>
          </View>
          <Txt v="label" color={C.muted}>{t.player.name}</Txt>
          <Input testID="player-name" value={name} onChangeText={v => { setName(v); setErr(null); }} placeholder={t.player.namePh} maxLength={24} autoFocus={!player} onSubmitEditing={save} returnKeyType="done" />
          {err ? <Txt v="small" color={C.red}>{err}</Txt> : null}
          <Txt v="label" color={C.muted}>{t.player.emoji}</Txt>
          <View style={styles.grid}>
            {EMOJIS.map(e => (
              <Pressable key={e} onPress={() => { fx.select(); setEmoji(e); }} style={[styles.emoji, e === emoji && { borderColor: color, backgroundColor: color + '33' }]}>
                <Text style={{ fontSize: 26 }}>{e}</Text>
              </Pressable>
            ))}
          </View>
          <Txt v="label" color={C.muted}>{t.player.color}</Txt>
          <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
            {C.playerColors.map(c => (
              <Pressable key={c} accessibilityLabel={c} onPress={() => { fx.select(); setColor(c); }} style={[styles.swatch, { backgroundColor: c }, c === color && styles.swatchOn]}>
                {c === color ? <Feather name="check" size={20} color={C.ink} /> : null}
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
            {player ? <Button size="md" variant="danger" icon="trash-2" label={t.common.remove} onPress={() => setConfirm(true)} /> : null}
            <Button style={{ flex: 1 }} size="md" icon="check" label={t.common.save} onPress={save} testID="player-save" />
          </View>
        </ScrollView>
      </Animated.View>
      <ConfirmDialog
        visible={confirm} danger title={t.common.remove} body={t.player.removeConfirm(player?.name ?? '')} confirmLabel={t.common.remove}
        onCancel={() => setConfirm(false)}
        onConfirm={async () => { setConfirm(false); if (player && (await removePlayer(player.id))) onClose(); }}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(5,5,12,0.75)' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '90%', backgroundColor: C.surface, borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 22, borderWidth: 1, borderColor: C.border },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  emoji: { width: 50, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: C.glass, borderWidth: 2, borderColor: 'transparent' },
  swatch: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', fontFamily: F.body },
  swatchOn: { borderWidth: 3, borderColor: C.text },
});
