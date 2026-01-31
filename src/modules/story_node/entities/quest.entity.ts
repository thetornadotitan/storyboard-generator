import {
  Entity,
  PrimaryGeneratedColumn,
  Index,
  Column,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
  JoinColumn,
  ManyToOne,
} from 'typeorm';
import { SegmentEntity } from './segment.entity';
import { StoryboardEntity } from './storyboard.entity';

@Entity({ name: 'quests' })
export class QuestEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ type: 'varchar', length: 200 })
  name!: string;

  // Optional, if you want to store the "authored" plan on the quest
  @Column({ type: 'int', nullable: true })
  startDay!: number | null;

  @Column({ type: 'int', nullable: true })
  days!: number | null;

  @OneToMany(() => SegmentEntity, (s) => s.quest)
  segments!: SegmentEntity[];

  @Column({ type: 'uuid' })
  storyboardId!: string;

  @ManyToOne(() => StoryboardEntity, (b) => b.quests, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'storyboardId' })
  storyboard!: StoryboardEntity;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
