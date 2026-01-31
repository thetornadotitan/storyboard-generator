import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';

import { StoryboardEntity } from './entities/storyboard.entity';
import { StoryEventEntity } from './entities/event.entity';
import { StoryEventEdgeEntity } from './entities/event_edge.entity';
import { QuestEntity } from './entities/quest.entity';
import { SegmentEntity } from './entities/segment.entity';
import { StoryEventType, StoryEventEdgeDirection } from './types/story.enums';

type RNG = () => number;

// Deterministic RNG
function mulberry32(seed: number): RNG {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng: RNG, min: number, max: number) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function pickOne<T>(rng: RNG, arr: T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

type QuestPlan = {
  tempId: string;
  name: string;
  startDay: number;
  endDay: number; // inclusive
  alive: boolean;
};

type EventPlan =
  | {
      type: 'INTERACT';
      day: number; // boundary day: D -> D+1
      a: string; // FROM side quest (active on D)
      b: string; // TO side quest (active on D+1)
      meta?: Record<string, any>;
    }
  | {
      type: 'MERGE_ABSORB';
      day: number; // merge takes effect on this day
      primary: string;
      absorbed: string;
      meta?: Record<string, any>;
    }
  | {
      type: 'SPLIT';
      day: number; // split event day; branches START day+1
      source: string;
      newQuest: string;
      meta?: Record<string, any>;
    };

@Injectable()
export class StoryboardGeneratorService {
  constructor(private readonly dataSource: DataSource) {}

  async generateStoryboard(params?: {
    storyboardId?: string; // optional existing storyboard to refresh
    name?: string;
    seed?: number;
    horizonDays?: number;
    questCount?: number;
  }) {
    // Keep seed in 32-bit range so GraphQL Int is safe if you expose it.
    const seed = params?.seed ?? Date.now() % 2147483647;
    const rng = mulberry32(seed);

    const horizonDays = params?.horizonDays ?? 10;
    const questCount = params?.questCount ?? randInt(rng, 4, 8);

    // ---------- Phase 1: quests ----------
    const quests: QuestPlan[] = [];
    for (let i = 0; i < questCount; i++) {
      const startDay = randInt(rng, 0, Math.max(0, horizonDays - 1));
      const duration = randInt(rng, 1, 7); // 1..7 inclusive
      const endDay = Math.min(horizonDays - 1, startDay + duration - 1);

      quests.push({
        tempId: `q${i + 1}`,
        name: `Quest ${i + 1}`,
        startDay,
        endDay,
        alive: true,
      });
    }

    // ---------- Phase 2: events ----------
    // New rule: roll PER QUEST PER DAY (if eligible).
    // If an event consumes 2 quests, mark both ineligible for the day.

    const events: EventPlan[] = [];

    const isActiveOnDay = (q: QuestPlan, day: number) =>
      q.alive && q.startDay <= day && day <= q.endDay;

    function shuffleInPlace<T>(rng: RNG, arr: T[]) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
    }

    // Helper: pick a partner that is active/eligible on a given day and not the same quest
    function pickPartner(
      rng: RNG,
      candidates: QuestPlan[],
      disallowTempId: string,
    ): QuestPlan | null {
      const pool = candidates.filter((q) => q.tempId !== disallowTempId);
      if (pool.length === 0) return null;
      return pickOne(rng, pool);
    }

    for (let day = 0; day < horizonDays; day++) {
      // quests already used by an event on this day
      const usedToday = new Set<string>();

      // snapshot of actives for today and tomorrow (used for partner selection)
      const activeToday = quests.filter((q) => isActiveOnDay(q, day));
      const activeTomorrow =
        day + 1 < horizonDays
          ? quests.filter((q) => isActiveOnDay(q, day + 1))
          : [];

      if (activeToday.length === 0) continue;

      // iterate quests in randomized order so earlier quests don't always "win"
      const order = [...activeToday];
      shuffleInPlace(rng, order);

      for (const q of order) {
        // q might have been made ineligible by a prior event today
        if (usedToday.has(q.tempId)) continue;
        // q might have been killed earlier today by a merge event
        if (!isActiveOnDay(q, day)) continue;

        const roll = rng();

        // ---- MERGE (10%): takes effect today, absorbed ends yesterday
        // Requires day>=1 and at least one other quest active yesterday that is not used today
        if (roll < 0.1 && day >= 1) {
          const activePrev = quests.filter((x) => isActiveOnDay(x, day - 1));
          const mergePool = activePrev.filter(
            (x) => x.tempId !== q.tempId && !usedToday.has(x.tempId),
          );

          if (mergePool.length >= 1) {
            const other = pickPartner(rng, mergePool, q.tempId);
            if (other) {
              // Choose primary vs absorbed
              const primary = rng() < 0.5 ? q : other;
              const absorbed = primary.tempId === q.tempId ? other : q;

              if (primary.tempId !== absorbed.tempId) {
                // absorbed ends yesterday and dies
                absorbed.alive = false;
                absorbed.endDay = Math.min(absorbed.endDay, day - 1);

                events.push({
                  type: 'MERGE_ABSORB',
                  day,
                  primary: primary.tempId,
                  absorbed: absorbed.tempId,
                  meta: { reason: 'per-quest-roll-merge' },
                });

                usedToday.add(primary.tempId);
                usedToday.add(absorbed.tempId);
                continue;
              }
            }
          }
        }

        // ---- SPLIT (10%): event at day, branch starts day+1
        // Only valid if day+1 exists and q continues into tomorrow (so branch has room)
        if (roll < 0.2 && day + 1 < horizonDays) {
          // q must still be alive tomorrow
          if (isActiveOnDay(q, day + 1)) {
            const newId = `q${quests.length + 1}`;
            const newQuest: QuestPlan = {
              tempId: newId,
              name: `${q.name} (Branch)`,
              startDay: day + 1, // MUST be next day
              endDay: q.endDay,
              alive: true,
            };

            if (newQuest.startDay <= newQuest.endDay) {
              quests.push(newQuest);

              events.push({
                type: 'SPLIT',
                day,
                source: q.tempId,
                newQuest: newQuest.tempId,
                meta: { reason: 'per-quest-roll-split' },
              });

              // only the source quest is "consumed" today
              usedToday.add(q.tempId);
              continue;
            }
          }
        }

        // ---- INTERACT (20%): boundary transition day D -> D+1
        // q must be active today, partner must be active tomorrow
        if (roll < 0.4 && day + 1 < horizonDays) {
          if (activeTomorrow.length > 0) {
            // partner cannot already be used today
            const partnerPool = activeTomorrow.filter(
              (x) => !usedToday.has(x.tempId),
            );

            const partner = pickPartner(rng, partnerPool, q.tempId);
            if (partner) {
              // IMPORTANT: prevent interact with same quest AND require true future boundary:
              // q is active on day, partner is active on day+1 (by construction)
              // also: if partner is q, reject
              if (partner.tempId !== q.tempId) {
                events.push({
                  type: 'INTERACT',
                  day, // boundary day
                  a: q.tempId, // FROM is q at day
                  b: partner.tempId, // TO is partner at day+1
                  meta: { kind: 'per-quest-roll-interact' },
                });

                // consumes both quests for this day
                usedToday.add(q.tempId);
                usedToday.add(partner.tempId);
                continue;
              }
            }
          }
        }

        // else: no event for this quest today
      }
    }

    // ---------- Phase 3: segments ----------
    // Structural cuts only.
    const structuralDaysByQuest = new Map<string, Set<number>>();
    const addCut = (qid: string, day: number) => {
      if (!structuralDaysByQuest.has(qid))
        structuralDaysByQuest.set(qid, new Set());
      structuralDaysByQuest.get(qid)!.add(day);
    };

    for (const e of events) {
      if (e.type === 'MERGE_ABSORB') {
        addCut(e.primary, e.day);
        addCut(e.absorbed, e.day);
      } else if (e.type === 'SPLIT') {
        addCut(e.source, e.day + 1);
        addCut(e.newQuest, e.day + 1);
      } else if (e.type === 'INTERACT') {
        // INTERACT is a boundary transition D -> D+1
        // Force segment boundaries so the line ALWAYS goes to the future.
        addCut(e.a, e.day + 1);
        addCut(e.b, e.day + 1);
      }
    }

    type SegmentPlan = {
      tempId: string;
      questTempId: string;
      fromDay: number;
      toDay: number;
    };
    const segments: SegmentPlan[] = [];

    for (const q of quests) {
      if (q.endDay < q.startDay) continue;

      const cuts = new Set<number>();
      cuts.add(q.startDay);
      cuts.add(q.endDay + 1); // exclusive

      for (const d of structuralDaysByQuest.get(q.tempId) ?? []) {
        if (q.startDay < d && d <= q.endDay) cuts.add(d);
      }

      const sorted = [...cuts].sort((a, b) => a - b);
      for (let i = 0; i < sorted.length - 1; i++) {
        const fromDay = sorted[i];
        const toDay = sorted[i + 1] - 1;
        if (fromDay <= toDay) {
          segments.push({
            tempId: `s_${q.tempId}_${fromDay}_${toDay}`,
            questTempId: q.tempId,
            fromDay,
            toDay,
          });
        }
      }
    }

    const findSegmentActiveOnDay = (questTempId: string, day: number) => {
      const matches = segments.filter(
        (s) =>
          s.questTempId === questTempId && s.fromDay <= day && day <= s.toDay,
      );
      return matches.length ? matches[0] : null;
    };

    const findSegmentStartingOnDay = (questTempId: string, day: number) => {
      const matches = segments.filter(
        (s) => s.questTempId === questTempId && s.fromDay === day,
      );
      return matches.length ? matches[0] : null;
    };

    // ---------- Persist everything in one transaction ----------
    return await this.dataSource.transaction(async (em) => {
      // 0) Create or refresh storyboard
      let storyboard: StoryboardEntity;

      if (params?.storyboardId) {
        const existing = await em.findOneBy(StoryboardEntity, {
          id: params.storyboardId,
        });
        if (!existing)
          throw new NotFoundException(
            `Storyboard not found: ${params.storyboardId}`,
          );

        existing.seed = seed;
        existing.horizonDays = horizonDays;
        if (params?.name) existing.name = params.name;

        storyboard = await em.save(existing);

        // delete children
        await em.delete(StoryEventEdgeEntity, {
          storyboardId: storyboard.id,
        } as any);
        await em.delete(StoryEventEntity, {
          storyboardId: storyboard.id,
        } as any);
        await em.delete(SegmentEntity, { storyboardId: storyboard.id } as any);
        await em.delete(QuestEntity, { storyboardId: storyboard.id } as any);
      } else {
        storyboard = await em.save(
          em.create(StoryboardEntity, {
            name: params?.name ?? `Storyboard ${new Date().toISOString()}`,
            seed,
            horizonDays,
            meta: null,
          }),
        );
      }

      const storyboardId = storyboard.id;

      // 1) Persist quests (map tempId -> db id)
      const questIdMap = new Map<string, string>();
      for (const q of quests) {
        if (q.endDay < q.startDay) continue;

        const created = em.create(QuestEntity, {
          storyboardId,
          name: q.name,
          startDay: q.startDay,
          days: q.endDay - q.startDay + 1,
        });
        const saved = await em.save(created);
        questIdMap.set(q.tempId, saved.id);
      }

      // 2) Persist segments (map temp segmentId -> db id)
      const segmentIdMap = new Map<string, string>();
      for (const s of segments) {
        const created = em.create(SegmentEntity, {
          storyboardId,
          questId: questIdMap.get(s.questTempId)!,
          fromDay: s.fromDay,
          toDay: s.toDay,
          sortOrder: 0,
        });
        const saved = await em.save(created);
        segmentIdMap.set(s.tempId, saved.id);
      }

      // 3) Persist ONLY VALID events (must wire cleanly)
      let eventsCreated = 0;
      let edgesCreated = 0;

      for (const e of events) {
        type TempEdge = {
          segmentTempId: string;
          direction: StoryEventEdgeDirection;
          sortOrder: number;
        };
        const tempEdges: TempEdge[] = [];

        if (e.type === 'MERGE_ABSORB') {
          const fromPrimary = findSegmentActiveOnDay(e.primary, e.day - 1);
          const fromAbsorbed = findSegmentActiveOnDay(e.absorbed, e.day - 1);
          const toPrimary = findSegmentStartingOnDay(e.primary, e.day);

          if (!fromPrimary || !fromAbsorbed || !toPrimary) continue;

          tempEdges.push(
            {
              segmentTempId: fromPrimary.tempId,
              direction: StoryEventEdgeDirection.FROM,
              sortOrder: 0,
            },
            {
              segmentTempId: fromAbsorbed.tempId,
              direction: StoryEventEdgeDirection.FROM,
              sortOrder: 1,
            },
            {
              segmentTempId: toPrimary.tempId,
              direction: StoryEventEdgeDirection.TO,
              sortOrder: 0,
            },
          );
        }

        if (e.type === 'SPLIT') {
          const fromSource = findSegmentActiveOnDay(e.source, e.day);
          const toSource = findSegmentStartingOnDay(e.source, e.day + 1);
          const toNew = findSegmentStartingOnDay(e.newQuest, e.day + 1);

          if (!fromSource || !toSource || !toNew) continue;

          tempEdges.push(
            {
              segmentTempId: fromSource.tempId,
              direction: StoryEventEdgeDirection.FROM,
              sortOrder: 0,
            },
            {
              segmentTempId: toSource.tempId,
              direction: StoryEventEdgeDirection.TO,
              sortOrder: 0,
            },
            {
              segmentTempId: toNew.tempId,
              direction: StoryEventEdgeDirection.TO,
              sortOrder: 1,
            },
          );
        }

        if (e.type === 'INTERACT') {
          // boundary interaction MUST be: end@D -> start@D+1
          if (e.day + 1 >= horizonDays) continue;

          const fromSeg = findSegmentActiveOnDay(e.a, e.day);
          const toSeg = findSegmentStartingOnDay(e.b, e.day + 1);

          // If we can't wire exactly to a segment that STARTS tomorrow, it’s invalid.
          if (!fromSeg || !toSeg) continue;

          // Ensure "from" really ends today, and "to" really starts tomorrow
          if (fromSeg.toDay !== e.day) continue;
          if (toSeg.fromDay !== e.day + 1) continue;

          // No self / no same-segment weirdness
          if (fromSeg.tempId === toSeg.tempId) continue;

          tempEdges.push(
            {
              segmentTempId: fromSeg.tempId,
              direction: StoryEventEdgeDirection.FROM,
              sortOrder: 0,
            },
            {
              segmentTempId: toSeg.tempId,
              direction: StoryEventEdgeDirection.TO,
              sortOrder: 0,
            },
          );
        }

        if (tempEdges.length === 0) continue;

        const segmentIds = tempEdges.map(
          (te) => segmentIdMap.get(te.segmentTempId) ?? null,
        );
        if (segmentIds.some((id) => !id)) continue;

        const event = em.create(StoryEventEntity, {
          storyboardId,
          day: e.day,
          type:
            e.type === 'INTERACT'
              ? StoryEventType.INTERACT
              : e.type === 'SPLIT'
                ? StoryEventType.SPLIT
                : StoryEventType.MERGE_ABSORB,
          primaryQuestId:
            e.type === 'MERGE_ABSORB' ? questIdMap.get(e.primary)! : null,
          meta: e.meta ?? null,
        });
        const savedEvent = await em.save(event);
        eventsCreated++;

        const edgeEntities = tempEdges.map((te) =>
          em.create(StoryEventEdgeEntity, {
            storyboardId,
            eventId: savedEvent.id,
            segmentId: segmentIdMap.get(te.segmentTempId)!,
            direction: te.direction,
            sortOrder: te.sortOrder,
          }),
        );

        await em.save(edgeEntities);
        edgesCreated += edgeEntities.length;
      }

      return {
        storyboardId,
        seed: String(seed),
        horizonDays,
        questsCreated: quests.length,
        eventsCreated,
        edgesCreated,
        segmentsCreated: segments.length,
      };
    });
  }
}
