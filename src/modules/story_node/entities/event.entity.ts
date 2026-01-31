// story-event.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToMany,
  Index,
  CreateDateColumn,
  UpdateDateColumn,
  JoinColumn,
  ManyToOne,
} from 'typeorm';
import { StoryEventType } from '../types/story.enums';
import { StoryEventEdgeEntity } from './event_edge.entity';
import { StoryboardEntity } from './storyboard.entity';

@Entity({ name: 'story_events' })
@Index(['day', 'type'])
export class StoryEventEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'int' })
  day!: number;

  @Column({ type: 'text', enum: StoryEventType })
  type!: StoryEventType;

  // For MERGE_ABSORB (the "winner"/continuing quest)
  @Column({ type: 'uuid', nullable: true })
  primaryQuestId!: string | null;

  @Column({ type: 'simple-json', nullable: true })
  meta!: Record<string, any> | null;

  @OneToMany(() => StoryEventEdgeEntity, (edge) => edge.event, {
    cascade: true,
  })
  edges!: StoryEventEdgeEntity[];

  @Column({ type: 'uuid' })
  storyboardId!: string;

  @ManyToOne(() => StoryboardEntity, (b) => b.events, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'storyboardId' })
  storyboard!: StoryboardEntity;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
