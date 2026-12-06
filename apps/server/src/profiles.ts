import { neon } from '@neondatabase/serverless';
export interface PrivateProfile {
  name: string; emoji: string;
  rounds: { roundId: string; nightId?: string; gameId: string; points: number; win: boolean; personId: string }[];
}
export interface ConsentRecord { kind: 'adult' | 'privacy' | 'marketing'; value: boolean; noticeVersion: string; recordedAt: number }
export function profileView(profile?: PrivateProfile) {
  const rounds = profile?.rounds ?? [];
  return { name: profile?.name ?? '', emoji: profile?.emoji ?? '', games: rounds.length, wins: rounds.filter(r => r.win).length, points: rounds.reduce((sum, r) => sum + r.points, 0) };
}
export class NeonProfileRepository {
  private sql: ReturnType<typeof neon>;
  constructor(url: string) { this.sql = neon(url); }
  async read(uid: string) {
    const rows = await this.sql`SELECT data FROM guest_profiles WHERE user_id=${uid}`;
    return (rows as {data:PrivateProfile}[])[0]?.data;
  }
  async save(uid: string, profile: PrivateProfile, consents: ConsentRecord[] = []) {
    await this.sql.transaction([
      this.sql`INSERT INTO users(id) VALUES(${uid}) ON CONFLICT DO NOTHING`,
      this.sql`INSERT INTO guest_profiles(user_id,data) VALUES(${uid},${JSON.stringify(profile)}::jsonb) ON CONFLICT(user_id) DO UPDATE SET data=EXCLUDED.data`,
      ...consents.map(c=>this.sql`INSERT INTO consents(id,user_id,kind,value,notice_version,recorded_at) VALUES(${crypto.randomUUID()},${uid},${c.kind},${c.value},${c.noticeVersion},${new Date(c.recordedAt).toISOString()}::timestamptz)`),
      ...[...new Set(profile.rounds.map(r=>r.personId))].map(id=>this.sql`INSERT INTO participant_links(id,user_id,person_id) VALUES(${uid+':'+id},${uid},${id}) ON CONFLICT DO NOTHING`),
    ]);
  }
}
