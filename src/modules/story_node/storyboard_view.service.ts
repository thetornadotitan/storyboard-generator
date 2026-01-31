import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { StoryboardEntity } from './entities/storyboard.entity';
import { QuestEntity } from './entities/quest.entity';
import { SegmentEntity } from './entities/segment.entity';
import { StoryEventEntity } from './entities/event.entity';
import { StoryEventEdgeEntity } from './entities/event_edge.entity';
import { StoryEventType } from './types/story.enums';

@Injectable()
export class StoryboardViewService {
  constructor(private readonly ds: DataSource) {}

  async listBoards() {
    return this.ds.getRepository(StoryboardEntity).find({
      order: { createdAt: 'DESC' },
      select: ['id', 'name', 'horizonDays', 'seed', 'createdAt', 'updatedAt'],
    });
  }

  async deleteBoard(id: string) {
    await this.ds.getRepository(StoryboardEntity).delete({ id });
  }

  async getBoardViewModel(storyboardId: string) {
    const board = await this.ds.getRepository(StoryboardEntity).findOne({
      where: { id: storyboardId },
    });
    if (!board) throw new NotFoundException('Storyboard not found');

    const quests = await this.ds.getRepository(QuestEntity).find({
      where: { storyboardId },
      order: { createdAt: 'ASC' },
    });

    const segments = await this.ds.getRepository(SegmentEntity).find({
      where: { storyboardId },
      order: { fromDay: 'ASC' },
    });

    const events = await this.ds.getRepository(StoryEventEntity).find({
      where: { storyboardId },
      order: { day: 'ASC' },
    });

    const edges = await this.ds.getRepository(StoryEventEdgeEntity).find({
      where: { storyboardId },
      order: { sortOrder: 'ASC' },
    });

    const horizonDays = board.horizonDays ?? 14;
    const days = Array.from({ length: horizonDays }, (_, i) => i);

    const questRowIndex = new Map<string, number>();
    quests.forEach((q, idx) => questRowIndex.set(q.id, idx));

    const cellSegments: Record<string, string[]> = {};

    for (const seg of segments) {
      for (let d = seg.fromDay; d <= seg.toDay; d++) {
        const key = `${seg.questId}:${d}`;
        cellSegments[key] = cellSegments[key] ?? [];
        cellSegments[key].push(seg.id);
      }
    }

    const eventBadgesByDay: Record<
      number,
      { label: string; type: string; id: string }[]
    > = {};

    for (const e of events) {
      const label =
        e.type === StoryEventType.MERGE_ABSORB
          ? 'MERGE'
          : e.type === StoryEventType.SPLIT
            ? 'SPLIT'
            : 'INT';

      eventBadgesByDay[e.day] = eventBadgesByDay[e.day] ?? [];
      eventBadgesByDay[e.day].push({ label, type: e.type, id: e.id });
    }

    // stable segment lookup used by the EJS renderer
    const segmentsById: Record<
      string,
      { id: string; questId: string; fromDay: number; toDay: number }
    > = {};
    for (const s of segments) {
      segmentsById[s.id] = {
        id: s.id,
        questId: s.questId,
        fromDay: s.fromDay,
        toDay: s.toDay,
      };
    }

    return {
      board,
      quests,
      segments,
      segmentsById,
      events,
      edges,
      days,
      questRowIndex: Object.fromEntries(questRowIndex),
      cellSegments,
      eventBadgesByDay,
    };
  }
}
