import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { QuestEntity } from './quest.entity';
import { SegmentEntity } from './segment.entity';
import { StoryEventEntity } from './event.entity';

@Entity({ name: 'storyboards' })
export class StoryboardEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ type: 'varchar', length: 200 })
  name!: string;

  // for reproducibility / regen
  @Column({ type: 'integer', nullable: true })
  seed!: number | null;

  @Column({ type: 'integer', default: 14 })
  horizonDays!: number;

  // any board-level metadata later
  @Column({ type: 'simple-json', nullable: true })
  meta!: Record<string, any> | null;

  @OneToMany(() => QuestEntity, (q) => q.storyboard)
  quests!: QuestEntity[];

  @OneToMany(() => SegmentEntity, (s) => s.storyboard)
  segments!: SegmentEntity[];

  @OneToMany(() => StoryEventEntity, (e) => e.storyboard)
  events!: StoryEventEntity[];

  @CreateDateColumn({ type: 'datetime' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'datetime' })
  updatedAt!: Date;
}
