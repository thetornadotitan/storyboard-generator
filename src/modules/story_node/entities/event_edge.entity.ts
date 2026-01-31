// story-event-edge.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  Index,
  JoinColumn,
} from 'typeorm';
import { StoryEventEdgeDirection } from '../types/story.enums';
import { StoryEventEntity } from './event.entity';
import { SegmentEntity } from './segment.entity';

@Entity({ name: 'story_event_edges' })
@Index(['eventId', 'direction'])
@Index(['segmentId', 'direction'])
export class StoryEventEdgeEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  eventId!: string;

  @ManyToOne(() => StoryEventEntity, (e) => e.edges, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'eventId' })
  event!: StoryEventEntity;

  @Column({ type: 'uuid' })
  segmentId!: string;

  @ManyToOne(() => SegmentEntity, (s) => s.eventEdges, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'segmentId' })
  segment!: SegmentEntity;

  @Column({ type: 'text', enum: StoryEventEdgeDirection })
  direction!: StoryEventEdgeDirection;

  // Optional: stable ordering for rendering multiple branches
  @Column({ type: 'int', default: 0 })
  sortOrder!: number;

  @Column({ type: 'uuid' })
  storyboardId!: string;
}
