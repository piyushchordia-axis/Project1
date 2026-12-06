import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { Header, Screen } from '@/components/ui';
import { GullyTool, JudgementTool, LuckyTool, RummyTool, SantaTool, SoundBoardTool, useX } from '@/components/extras/Scorers';
import type { XKey } from '@/lib/extrasCopy';
import {useGameExitConfirmation,SessionBoundary} from '@/lib/session';
import {useLibrary} from '@/lib/library';

const TITLES: Record<string, XKey> = { judgement: 'judgement', rummy: 'rummy', gully: 'gully', lucky: 'lucky', sounds: 'sounds', santa: 'santa' };
export default function ExtraToolRoute(){return <SessionBoundary><ExtraTool/></SessionBoundary>;}
function ExtraTool() {
  const { id = 'lucky' } = useLocalSearchParams<{ id: string }>();
  const x = useX();
  const lib=useLibrary();
  useGameExitConfirmation(id==='judgement'?!!lib.judgement&&!lib.judgement.finished:id==='rummy'?!!lib.rummy&&!lib.rummy.recorded:id==='gully'?!!lib.gully&&!lib.gully.recorded:id==='santa'?!!lib.santaPass:false);
  const body = id === 'judgement' ? <JudgementTool /> : id === 'rummy' ? <RummyTool /> : id === 'gully' ? <GullyTool /> : id === 'sounds' ? <SoundBoardTool /> : id === 'santa' ? <SantaTool /> : <LuckyTool />;
  return <Screen><Header kicker={x('scorers')} title={x(TITLES[id] ?? 'lucky')} />{body}</Screen>;
}
