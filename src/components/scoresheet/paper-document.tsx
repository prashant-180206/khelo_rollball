import { Text, View } from 'react-native';

import {
  getHalfGoals,
  getPlayerTotalGoals,
  getTeamTotals,
  awayScoresheetTeam,
  homeScoresheetTeam,
  scoresheetAnnexureSubtitle,
  scoresheetEvents,
  scoresheetFooterTitle,
  scoresheetMeta,
  scoresheetSignOffs,
  type ScoresheetPlayer,
  type ScoresheetTeam,
} from '@/lib/scoresheet-data';
import { SignatureScribble } from '@/components/scoresheet/signature-scribble';

export const SHEET_WIDTH = 794;
export const SHEET_HEIGHT = 1123;
const SHEET_PADDING_X = 34;

type CellProps = {
  width?: number;
  flex?: number;
  children: React.ReactNode;
  last?: boolean;
  align?: 'left' | 'center';
  className?: string;
  textClassName?: string;
};

function Cell({
  width,
  flex,
  children,
  last,
  align = 'center',
  className = '',
  textClassName = 'text-[8.5px] text-slate-900',
}: CellProps) {
  return (
    <View
      style={{ width, flex }}
      className={`justify-center px-1 ${align === 'left' ? 'items-start' : 'items-center'} ${
        last ? '' : 'border-r border-slate-400'
      } ${className}`}
    >
      <Text numberOfLines={1} className={textClassName}>
        {children}
      </Text>
    </View>
  );
}

const COL = {
  no: 24,
  period: 19,
  half: 30,
  r: 22,
  p: 21,
  total: 28,
} as const;

function TeamTable({ team }: { team: ScoresheetTeam }) {
  const totals = getTeamTotals(team);

  return (
    <View className="mt-2.5">
      <View className="flex-row items-center justify-between border border-b-0 border-slate-400 bg-slate-100 px-2 py-[3px]">
        <View className="flex-row items-center gap-1.5">
          <View className="h-2 w-2 rounded-full" style={{ backgroundColor: team.color }} />
          <Text className="text-[9.5px] font-bold text-slate-900">
            {team.label} · {team.name}
          </Text>
        </View>
        <Text className="text-[7.5px] font-semibold text-slate-600">
          Time-out {team.timeoutsUsed}/{team.timeoutsTotal} · Score {totals.goals}
        </Text>
      </View>

      <View className="border border-slate-400">
        <View className="flex-row items-stretch border-b border-slate-400 bg-slate-50">
          <Cell width={COL.no} className="py-[3px]" textClassName="text-[6.5px] font-bold text-slate-600">
            No.
          </Cell>
          <Cell
            flex={1}
            align="left"
            className="py-[3px]"
            textClassName="text-[6.5px] font-bold text-slate-600"
          >
            Player Name
          </Cell>
          {['1', '2', '3', '4'].map((label) => (
            <Cell
              key={label}
              width={COL.period}
              className="py-[3px]"
              textClassName="text-[6.5px] font-bold text-slate-600"
            >
              {label}
            </Cell>
          ))}
          <Cell
            width={COL.half}
            className="py-[3px]"
            textClassName="text-[6.5px] font-bold text-slate-600"
          >
            1st Half
          </Cell>
          <Cell
            width={COL.half}
            className="py-[3px]"
            textClassName="text-[6.5px] font-bold text-slate-600"
          >
            2nd Half
          </Cell>
          <Cell
            width={COL.r}
            className="py-[3px]"
            textClassName="text-[6.5px] font-bold text-slate-600"
          >
            R1
          </Cell>
          {['P1', 'P2', 'P3'].map((label) => (
            <Cell
              key={label}
              width={COL.p}
              className="py-[3px]"
              textClassName="text-[6.5px] font-bold text-slate-600"
            >
              {label}
            </Cell>
          ))}
          <Cell
            width={COL.total}
            last
            className="py-[3px]"
            textClassName="text-[6.5px] font-bold text-slate-600"
          >
            Total
          </Cell>
        </View>

        {team.players.map((player, index) => {
          const [firstHalf, secondHalf] = getHalfGoals(player);
          const [p1, p2, p3, p4] = player.goalsByPeriod;
          return (
            <View
              key={player.no}
              className={`flex-row items-stretch ${
                index < team.players.length - 1 ? 'border-b border-slate-300' : ''
              }`}
            >
              <Cell width={COL.no} className="h-[19px]">
                {player.no}
              </Cell>
              <Cell flex={1} align="left" className="h-[19px]">
                <Text numberOfLines={1} className="text-[8.5px] text-slate-900">
                  {player.name}
                  {player.tags.length > 0 ? (
                    <Text className="text-[6.5px] text-slate-500"> ({player.tags.join(', ')})</Text>
                  ) : null}
                </Text>
              </Cell>
              <Cell width={COL.period} className="h-[19px]">
                {p1 || ''}
              </Cell>
              <Cell width={COL.period} className="h-[19px]">
                {p2 || ''}
              </Cell>
              <Cell width={COL.period} className="h-[19px]">
                {p3 || ''}
              </Cell>
              <Cell width={COL.period} className="h-[19px]">
                {p4 || ''}
              </Cell>
              <Cell width={COL.half} className="h-[19px]">
                {firstHalf || ''}
              </Cell>
              <Cell width={COL.half} className="h-[19px]">
                {secondHalf || ''}
              </Cell>
              <Cell width={COL.r} className="h-[19px]">
                {player.redCards || ''}
              </Cell>
              <Cell width={COL.p} className="h-[19px]">
                {player.personalFouls || ''}
              </Cell>
              <Cell width={COL.p} className="h-[19px]">
                {player.otherFouls || ''}
              </Cell>
              <Cell width={COL.p} className="h-[19px]">
                {player.yellowCards || ''}
              </Cell>
              <Cell width={COL.total} last className="h-[19px]" textClassName="text-[8.5px] font-bold text-slate-900">
                {getPlayerTotalGoals(player) || ''}
              </Cell>
            </View>
          );
        })}

        <View className="flex-row items-stretch border-t border-slate-400 bg-slate-100">
          <Cell width={COL.no} className="h-[20px]" textClassName="text-[7.5px] font-bold text-slate-700">
            Σ
          </Cell>
          <Cell flex={1} align="left" className="h-[20px]" textClassName="text-[8px] font-bold text-slate-800">
            {team.label} total
          </Cell>
          {totals.periods.map((value, index) => (
            <Cell
              key={index}
              width={COL.period}
              className="h-[20px]"
              textClassName="text-[8px] font-bold text-slate-800"
            >
              {value || ''}
            </Cell>
          ))}
          <Cell width={COL.half} className="h-[20px]" textClassName="text-[8px] font-bold text-slate-800">
            {totals.firstHalf || ''}
          </Cell>
          <Cell width={COL.half} className="h-[20px]" textClassName="text-[8px] font-bold text-slate-800">
            {totals.secondHalf || ''}
          </Cell>
          <Cell width={COL.r} className="h-[20px]" textClassName="text-[8px] font-bold text-slate-800">
            {totals.redCards || ''}
          </Cell>
          <Cell width={COL.p} className="h-[20px]" textClassName="text-[8px] font-bold text-slate-800">
            {totals.personalFouls || ''}
          </Cell>
          <Cell width={COL.p} className="h-[20px]" textClassName="text-[8px] font-bold text-slate-800">
            {totals.otherFouls || ''}
          </Cell>
          <Cell width={COL.p} className="h-[20px]" textClassName="text-[8px] font-bold text-slate-800">
            {totals.yellowCards || ''}
          </Cell>
          <Cell width={COL.total} last className="h-[20px]" textClassName="text-[8px] font-bold text-slate-900">
            {totals.goals}
          </Cell>
        </View>
      </View>
    </View>
  );
}

function ScorePair({ label, value, blank }: { label: string; value?: number; blank?: boolean }) {
  return (
    <View className="flex-row items-center gap-1">
      <Text className="text-[7.5px] font-semibold text-slate-600">{label}</Text>
      <View className="h-[18px] min-w-[36px] items-center justify-center rounded-[2px] border border-slate-400 bg-white px-1.5">
        <Text className="text-[8.5px] font-bold text-slate-900">
          {blank ? ' ' : (value ?? 0)}
        </Text>
      </View>
    </View>
  );
}

function ScoreRow({
  label,
  home,
  away,
  blank,
}: {
  label: string;
  home?: number;
  away?: number;
  blank?: boolean;
}) {
  return (
    <View className="flex-row items-center justify-between py-[2px]">
      <Text className="text-[7.5px] font-semibold text-slate-600">{label}</Text>
      <View className="flex-row items-center gap-3.5">
        <ScorePair label="Team A" value={home} blank={blank} />
        <ScorePair label="Team B" value={away} blank={blank} />
      </View>
    </View>
  );
}

function SignSlot({
  label,
  name,
  signed,
  note,
}: {
  label: string;
  name: string;
  signed?: boolean;
  note?: string;
}) {
  return (
    <View className="min-w-0 flex-1">
      <Text className="text-[6px] font-bold uppercase tracking-wide text-slate-600" numberOfLines={1}>
        {label}
      </Text>
      <View className="h-[22px] items-center justify-end border-b border-slate-500 pb-[2px]">
        {signed ? <SignatureScribble width={52} /> : null}
      </View>
      <Text className="mt-[2px] text-[6.5px] font-semibold text-slate-600" numberOfLines={1}>
        {note ?? name}
      </Text>
    </View>
  );
}

function isSigned(signedIds: string[], id: string) {
  return signedIds.includes(id);
}

function findSignOff(id: string) {
  return scoresheetSignOffs.find((item) => item.id === id);
}

export function ScoresheetPageOne({
  signedIds,
  locked,
}: {
  signedIds: string[];
  locked?: boolean;
}) {
  const homeTotals = getTeamTotals(homeScoresheetTeam);
  const awayTotals = getTeamTotals(awayScoresheetTeam);
  const signedCount = scoresheetSignOffs.filter((item) => signedIds.includes(item.id)).length;
  const statusText = locked
    ? 'Verified & locked'
    : `${signedCount} of ${scoresheetSignOffs.length} signatures · Awaiting sign-off`;

  const captainA = findSignOff('captainA');
  const captainB = findSignOff('captainB');
  const referee1 = findSignOff('referee1');
  const referee2 = findSignOff('referee2');
  const line1 = findSignOff('line1');
  const line2 = findSignOff('line2');
  const table1 = findSignOff('table1');
  const table2 = findSignOff('table2');
  const commissioner = findSignOff('commissioner');

  return (
    <View
      style={{ width: SHEET_WIDTH, height: SHEET_HEIGHT, paddingHorizontal: SHEET_PADDING_X }}
      className="justify-between overflow-hidden bg-white py-8"
    >
      <View>
        <View className="relative mb-2 items-center">
          <Text className="text-[22px] font-extrabold tracking-tight text-red-700">
            Roll Ball - Score Sheet
          </Text>
          <View className="absolute right-0 top-0 rounded-[2px] border border-orange-400 bg-orange-50 px-1.5 py-[1px]">
            <Text className="text-[6.5px] font-bold tracking-wider text-orange-700">ORGANIZER</Text>
          </View>
        </View>

        <View className="flex-row items-center gap-1">
          <Text className="text-[8px] text-slate-600">Name of the Championship:</Text>
          <Text className="text-[8px] font-bold text-slate-900">
            {scoresheetMeta.competitionLabel}
          </Text>
        </View>
        <View className="flex-row items-center gap-1">
          <Text className="text-[8px] text-slate-600">Venue:</Text>
          <Text className="text-[8px] font-bold text-slate-900">{scoresheetMeta.venue}</Text>
        </View>
        <View className="mt-1 flex-row flex-wrap items-center gap-x-5 gap-y-0.5 border-b border-slate-300 pb-1.5">
          <View className="flex-row items-center gap-1">
            <Text className="text-[7.5px] text-slate-600">Match No.:</Text>
            <Text className="text-[7.5px] font-bold text-slate-900">{scoresheetMeta.matchCode}</Text>
          </View>
          <View className="flex-row items-center gap-1">
            <Text className="text-[7.5px] text-slate-600">Date:</Text>
            <Text className="text-[7.5px] font-bold text-slate-900">{scoresheetMeta.dateLabel}</Text>
          </View>
          <View className="flex-row items-center gap-1">
            <Text className="text-[7.5px] text-slate-600">Time:</Text>
            <Text className="text-[7.5px] font-bold text-slate-900">{scoresheetMeta.startTime}</Text>
          </View>
          <View className="flex-row items-center gap-1">
            <Text className="text-[7.5px] text-slate-600">Age Group:</Text>
            <Text className="text-[7.5px] font-bold text-slate-900">{scoresheetMeta.ageGroup}</Text>
          </View>
          <View className="flex-row items-center gap-1">
            <Text className="text-[7.5px] text-slate-600">Toss won by:</Text>
            <Text className="text-[7.5px] font-bold text-slate-900">{scoresheetMeta.toss}</Text>
          </View>
        </View>

        <TeamTable team={homeScoresheetTeam} />
        <TeamTable team={awayScoresheetTeam} />

        <View className="mt-2.5 gap-[1px] border-t border-slate-300 pt-1">
          <ScoreRow
            label="HALF TIME SCORE:-"
            home={homeTotals.firstHalf}
            away={awayTotals.firstHalf}
          />
          <ScoreRow label="FULL TIME SCORE:-" home={homeTotals.goals} away={awayTotals.goals} />
          <ScoreRow label="EXTRA TIME (if tied):-" blank />
          <ScoreRow label="2ND EXTRA TIME:-" blank />
        </View>

        <View className="mt-2.5 border-b border-slate-300 pb-2">
          <View className="flex-row gap-4">
            {captainA ? (
              <SignSlot
                label="Captain signatures — Team A"
                name={captainA.name}
                signed={isSigned(signedIds, captainA.id)}
              />
            ) : null}
            {captainB ? (
              <SignSlot
                label="Captain signatures — Team B"
                name={captainB.name}
                signed={isSigned(signedIds, captainB.id)}
              />
            ) : null}
            <SignSlot label="Remarks (Name & Sign)" name="" note="No protests recorded" />
          </View>
        </View>

        <View className="mt-2 flex-row gap-4">
          {referee1 ? (
            <SignSlot
              label={`1. ${referee1.role}`}
              name={referee1.name}
              signed={isSigned(signedIds, referee1.id)}
            />
          ) : null}
          {line1 ? (
            <SignSlot
              label="Line referee (Name & Sign)"
              name={line1.name}
              signed={isSigned(signedIds, line1.id)}
            />
          ) : null}
          {referee2 ? (
            <SignSlot
              label={`2. ${referee2.role}`}
              name={referee2.name}
              signed={isSigned(signedIds, referee2.id)}
            />
          ) : null}
        </View>

        <View className="mt-2.5 flex-row items-stretch gap-3">
          {table1 && table2 && line2 ? (
            <>
              <SignSlot
                label={`3. ${table1.role}`}
                name={table1.name}
                signed={isSigned(signedIds, table1.id)}
              />
              <SignSlot
                label={`4. ${table2.role}`}
                name={table2.name}
                signed={isSigned(signedIds, table2.id)}
              />
              <SignSlot
                label={`5. ${line2.role}`}
                name={line2.name}
                signed={isSigned(signedIds, line2.id)}
              />
            </>
          ) : null}
          <View className="flex-[1.2] rounded-[2px] border border-slate-300 px-2 py-1">
            <Text className="text-[6.5px] font-bold uppercase tracking-wide text-slate-600">
              Match won by
            </Text>
            <Text className="mt-0.5 text-[9px] font-extrabold text-slate-900">
              {scoresheetMeta.winner}
            </Text>
          </View>
          <View className="flex-[0.8] flex-row items-center justify-end gap-2">
            <Text className="text-[6.5px] font-bold uppercase tracking-wide text-slate-600">
              Grand goal
            </Text>
            <View className="h-5 w-12 border border-slate-400" />
          </View>
        </View>

        {commissioner ? (
          <View className="mt-1.5 flex-row">
            <SignSlot
              label={commissioner.role}
              name={commissioner.name}
              signed={isSigned(signedIds, commissioner.id)}
            />
          </View>
        ) : null}
      </View>

      <View className="mt-3 flex-row items-center justify-between gap-3 border-t border-slate-300 pt-1.5">
        <Text className="flex-1 text-[6.5px] text-slate-500" numberOfLines={1}>
          {scoresheetFooterTitle}
        </Text>
        <Text className="text-[6.5px] font-semibold text-slate-600" numberOfLines={1}>
          {statusText}
        </Text>
        <Text className="text-[6.5px] text-slate-500">Page 1 of 2</Text>
      </View>
    </View>
  );
}

const STAT_COLS = {
  no: 24,
  goals: 36,
  assists: 36,
  personal: 58,
  other: 48,
  yellow: 36,
  red: 30,
  status: 60,
} as const;

function StatsTable({ team }: { team: ScoresheetTeam }) {
  const totals = getTeamTotals(team);

  return (
    <View className="mt-3">
      <View className="mb-1 flex-row items-center gap-1.5">
        <View className="h-2 w-2 rounded-full" style={{ backgroundColor: team.color }} />
        <Text className="text-[10px] font-bold text-slate-900">
          {team.label} · {team.name}
        </Text>
      </View>
      <View className="border border-slate-400">
        <View className="flex-row items-stretch border-b border-slate-400 bg-slate-50">
          <Cell width={STAT_COLS.no} className="py-[3px]" textClassName="text-[6.5px] font-bold text-slate-600">
            No.
          </Cell>
          <Cell flex={1} align="left" className="py-[3px]" textClassName="text-[6.5px] font-bold text-slate-600">
            Player
          </Cell>
          <Cell width={STAT_COLS.goals} className="py-[3px]" textClassName="text-[6.5px] font-bold text-slate-600">
            Goals
          </Cell>
          <Cell width={STAT_COLS.assists} className="py-[3px]" textClassName="text-[6.5px] font-bold text-slate-600">
            Assists
          </Cell>
          <Cell
            width={STAT_COLS.personal}
            className="py-[3px]"
            textClassName="text-[6.5px] font-bold text-slate-600"
          >
            Personal fouls
          </Cell>
          <Cell
            width={STAT_COLS.other}
            className="py-[3px]"
            textClassName="text-[6.5px] font-bold text-slate-600"
          >
            Other fouls
          </Cell>
          <Cell width={STAT_COLS.yellow} className="py-[3px]" textClassName="text-[6.5px] font-bold text-slate-600">
            Yellow
          </Cell>
          <Cell width={STAT_COLS.red} className="py-[3px]" textClassName="text-[6.5px] font-bold text-slate-600">
            Red
          </Cell>
          <Cell width={STAT_COLS.status} last className="py-[3px]" textClassName="text-[6.5px] font-bold text-slate-600">
            Status
          </Cell>
        </View>

        {team.players.map((player: ScoresheetPlayer, index: number) => (
          <View
            key={player.no}
            className={`flex-row items-stretch ${
              index < team.players.length - 1 ? 'border-b border-slate-300' : ''
            }`}
          >
            <Cell width={STAT_COLS.no} className="h-[19px]">
              {player.no}
            </Cell>
            <Cell flex={1} align="left" className="h-[19px]">
              <Text numberOfLines={1} className="text-[8.5px] text-slate-900">
                {player.name}
                {player.tags.length > 0 ? (
                  <Text className="text-[6.5px] text-slate-500"> ({player.tags.join(', ')})</Text>
                ) : null}
              </Text>
            </Cell>
            <Cell width={STAT_COLS.goals} className="h-[19px]" textClassName="text-[8.5px] font-bold text-slate-900">
              {getPlayerTotalGoals(player) || ''}
            </Cell>
            <Cell width={STAT_COLS.assists} className="h-[19px]">
              {player.assists || ''}
            </Cell>
            <Cell width={STAT_COLS.personal} className="h-[19px]">
              {player.personalFouls || ''}
            </Cell>
            <Cell width={STAT_COLS.other} className="h-[19px]">
              {player.otherFouls || ''}
            </Cell>
            <Cell width={STAT_COLS.yellow} className="h-[19px]">
              {player.yellowCards || ''}
            </Cell>
            <Cell width={STAT_COLS.red} className="h-[19px]">
              {player.redCards || ''}
            </Cell>
            <Cell width={STAT_COLS.status} last className="h-[19px]" textClassName="text-[7.5px] text-slate-600">
              {player.status ?? '—'}
            </Cell>
          </View>
        ))}

        <View className="flex-row items-stretch border-t border-slate-400 bg-slate-100">
          <Cell width={STAT_COLS.no} className="h-[20px]" textClassName="text-[7.5px] font-bold text-slate-700">
            Σ
          </Cell>
          <Cell flex={1} align="left" className="h-[20px]" textClassName="text-[8px] font-bold text-slate-800">
            Team total
          </Cell>
          <Cell width={STAT_COLS.goals} className="h-[20px]" textClassName="text-[8px] font-bold text-slate-800">
            {totals.goals}
          </Cell>
          <Cell width={STAT_COLS.assists} className="h-[20px]" textClassName="text-[8px] font-bold text-slate-800">
            {totals.assists}
          </Cell>
          <Cell width={STAT_COLS.personal} className="h-[20px]" textClassName="text-[8px] font-bold text-slate-800">
            {totals.personalFouls}
          </Cell>
          <Cell width={STAT_COLS.other} className="h-[20px]" textClassName="text-[8px] font-bold text-slate-800">
            {totals.otherFouls}
          </Cell>
          <Cell width={STAT_COLS.yellow} className="h-[20px]" textClassName="text-[8px] font-bold text-slate-800">
            {totals.yellowCards}
          </Cell>
          <Cell width={STAT_COLS.red} className="h-[20px]" textClassName="text-[8px] font-bold text-slate-800">
            {totals.redCards}
          </Cell>
          <Cell width={STAT_COLS.status} last className="h-[20px]" textClassName="text-[7.5px] font-bold text-slate-600">
            —
          </Cell>
        </View>
      </View>
    </View>
  );
}

export function ScoresheetPageTwo() {
  const homeTotals = getTeamTotals(homeScoresheetTeam);
  const awayTotals = getTeamTotals(awayScoresheetTeam);

  return (
    <View
      style={{ width: SHEET_WIDTH, height: SHEET_HEIGHT, paddingHorizontal: SHEET_PADDING_X }}
      className="justify-between overflow-hidden bg-white py-8"
    >
      <View>
        <Text className="text-[18px] font-extrabold tracking-tight text-red-700">
          Annexure: player statistics and disciplinary record
        </Text>
        <Text className="mt-1 border-b border-slate-300 pb-2 text-[8.5px] text-slate-600">
          {scoresheetAnnexureSubtitle}
        </Text>

        <StatsTable team={homeScoresheetTeam} />
        <StatsTable team={awayScoresheetTeam} />

        <View className="mt-4">
          <Text className="mb-1.5 text-[15px] font-extrabold text-red-700">Event log</Text>
          <View className="border border-slate-400">
            <View className="flex-row items-stretch border-b border-slate-400 bg-slate-50">
              <Cell width={24} className="py-[3px]" textClassName="text-[6.5px] font-bold text-slate-600">
                #
              </Cell>
              <Cell width={46} className="py-[3px]" textClassName="text-[6.5px] font-bold text-slate-600">
                Period
              </Cell>
              <Cell width={44} className="py-[3px]" textClassName="text-[6.5px] font-bold text-slate-600">
                Time
              </Cell>
              <Cell width={42} className="py-[3px]" textClassName="text-[6.5px] font-bold text-slate-600">
                Team
              </Cell>
              <Cell flex={1} align="left" className="py-[3px]" textClassName="text-[6.5px] font-bold text-slate-600">
                Event
              </Cell>
              <Cell width={90} last className="py-[3px]" textClassName="text-[6.5px] font-bold text-slate-600">
                Result
              </Cell>
            </View>

            {scoresheetEvents.map((event, index) => (
              <View
                key={event.id}
                className={`flex-row items-stretch ${
                  index < scoresheetEvents.length - 1 ? 'border-b border-slate-300' : ''
                }`}
              >
                <Cell width={24} className="h-[19px]">
                  {index + 1}
                </Cell>
                <Cell width={46} className="h-[19px]">
                  {event.period}
                </Cell>
                <Cell width={44} className="h-[19px]">
                  {event.time}
                </Cell>
                <Cell width={42} className="h-[19px]">
                  {event.team}
                </Cell>
                <Cell
                  flex={1}
                  align="left"
                  className="h-[19px]"
                  textClassName="text-[8.5px] text-slate-900"
                >
                  {event.event}
                </Cell>
                <Cell width={90} last className="h-[19px]" textClassName="text-[8.5px] font-bold text-slate-900">
                  {event.result}
                </Cell>
              </View>
            ))}
          </View>
        </View>

        <View className="mt-4 flex-row flex-wrap gap-x-6 gap-y-1 rounded-[2px] border border-slate-300 bg-slate-50 px-3 py-2">
          <Text className="text-[7.5px] text-slate-600">
            Goals: <Text className="font-bold text-slate-900">{homeTotals.goals}</Text> —{' '}
            {awayTotals.goals}
          </Text>
          <Text className="text-[7.5px] text-slate-600">
            Assists: <Text className="font-bold text-slate-900">{homeTotals.assists}</Text> —{' '}
            {awayTotals.assists}
          </Text>
          <Text className="text-[7.5px] text-slate-600">
            Personal fouls:{' '}
            <Text className="font-bold text-slate-900">{homeTotals.personalFouls}</Text> —{' '}
            {awayTotals.personalFouls}
          </Text>
          <Text className="text-[7.5px] text-slate-600">
            Yellow cards:{' '}
            <Text className="font-bold text-slate-900">{homeTotals.yellowCards}</Text> —{' '}
            {awayTotals.yellowCards}
          </Text>
          <Text className="text-[7.5px] text-slate-600">
            Red cards: <Text className="font-bold text-slate-900">{homeTotals.redCards}</Text> —{' '}
            {awayTotals.redCards}
          </Text>
        </View>
      </View>

      <View className="mt-3 flex-row items-center justify-between gap-3 border-t border-slate-300 pt-1.5">
        <Text className="flex-1 text-[6.5px] text-slate-500" numberOfLines={1}>
          {scoresheetFooterTitle}
        </Text>
        <Text className="text-[6.5px] text-slate-500">Page 2 of 2</Text>
      </View>
    </View>
  );
}
