// segment.entity.ts

import {
  Entity,
  Index,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { QuestEntity } from './quest.entity';
import { StoryEventEdgeEntity } from './event_edge.entity';
import { StoryboardEntity } from './storyboard.entity';

@Entity({ name: 'segments' })
@Index(['questId', 'fromDay', 'toDay'])
export class SegmentEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  questId!: string;

  @ManyToOne(() => QuestEntity, (q) => q.segments, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'questId' })
  quest!: QuestEntity;

  @Column({ type: 'int' })
  fromDay!: number;

  @Column({ type: 'int' })
  toDay!: number;

  // Optional: helps deterministic lane/layout (or ordering within a quest)
  @Column({ type: 'int', default: 0 })
  sortOrder!: number;

  @OneToMany(() => StoryEventEdgeEntity, (edge) => edge.segment)
  eventEdges!: StoryEventEdgeEntity[];

  @Column({ type: 'uuid' })
  storyboardId!: string;

  @ManyToOne(() => StoryboardEntity, (b) => b.segments, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'storyboardId' })
  storyboard!: StoryboardEntity;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
