import { Args, ID, Int, Mutation, Query, Resolver } from '@nestjs/graphql';
import { StoryNodeService } from './story_node.service';
import { GenerateStoryboardResult } from './dto/storyboard.dto';

@Resolver()
export class StoryNodeResolver {
  constructor(private readonly storyNodeService: StoryNodeService) {}

  @Query(() => String)
  ping(): string {
    return 'pong';
  }

  @Mutation(() => GenerateStoryboardResult)
  async generateStoryBoard(
    @Args('name', { nullable: true }) name?: string,
    @Args('storyboardId', { type: () => ID, nullable: true })
    storyboardId?: string,
    @Args('seed', { type: () => Int, nullable: true }) seed?: number,
    @Args('horizonDays', { type: () => Int, nullable: true })
    horizonDays?: number,
    @Args('questCount', { type: () => Int, nullable: true })
    questCount?: number,
  ): Promise<GenerateStoryboardResult> {
    return await this.storyNodeService.generateStoryBoard({
      name,
      storyboardId,
      seed,
      horizonDays,
      questCount,
    });
  }
}
