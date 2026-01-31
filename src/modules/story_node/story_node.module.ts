import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { QuestEntity } from './entities/quest.entity';
import { SegmentEntity } from './entities/segment.entity';
import { StoryEventEntity } from './entities/event.entity';
import { StoryEventEdgeEntity } from './entities/event_edge.entity';
import { StoryNodeResolver } from './story_node.resolver';
import { StoryNodeService } from './story_node.service';
import { StoryboardEntity } from './entities/storyboard.entity';
import { StoryboardGeneratorService } from './storyboard_generator.service';
import { StoryboardController } from './storyboard.controller';
import { StoryboardViewService } from './storyboard_view.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      QuestEntity,
      SegmentEntity,
      StoryEventEntity,
      StoryEventEdgeEntity,
      StoryboardEntity,
    ]),
  ],
  providers: [
    StoryNodeResolver,
    StoryNodeService,
    StoryboardGeneratorService,
    StoryboardViewService,
  ],
  controllers: [StoryboardController],
  exports: [],
})
export class StoryNodeModule {}
