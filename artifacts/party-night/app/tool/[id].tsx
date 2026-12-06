import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { useParty } from '@/lib/store';
import { Header, Screen } from '@/components/ui';
import { BuzzerTool, CoinTool, DiceTool, FingerTool, ScoreTool, StopwatchTool, TeamsTool, TimersTool, TurnsTool, WheelTool } from '@/components/Tools';
import{useTools}from'@/lib/tools';
import{useGameExitConfirmation,SessionBoundary}from'@/lib/session';

export default function ToolRoute(){return <SessionBoundary><ToolScreen/></SessionBoundary>;}
function ToolScreen() {
  const { id, focus } = useLocalSearchParams<{ id: string; focus?: string }>();
  const { t } = useParty();
  const tools=useTools();
  useGameExitConfirmation(id==='timers'?tools.timers.some(t=>!!t.endAt):id==='stopwatch'?!!tools.stopwatch.startAt:id==='turns'?!!tools.turns.endAt:false);
  const [name] = t.toolkit.tools[id ?? ''] ?? [t.toolkit.title, ''];
  const body = (() => {
    switch (id) {
      case 'timers': return <TimersTool focus={focus} />;
      case 'stopwatch': return <StopwatchTool />;
      case 'turns': return <TurnsTool />;
      case 'finger': return <FingerTool />;
      case 'teams': return <TeamsTool />;
      case 'dice': return <DiceTool />;
      case 'coin': return <CoinTool />;
      case 'wheel': return <WheelTool />;
      case 'score': return <ScoreTool />;
      default: return <BuzzerTool />;
    }
  })();
  return (
    <Screen>
      <Header kicker={t.toolkit.title} title={name} />
      {body}
    </Screen>
  );
}
