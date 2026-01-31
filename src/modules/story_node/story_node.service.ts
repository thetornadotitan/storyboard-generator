import { Injectable, Logger } from '@nestjs/common';
import { StoryboardGeneratorService } from './storyboard_generator.service';

@Injectable()
export class StoryNodeService {
  private readonly logger = new Logger(StoryNodeService.name);

  constructor(
    private readonly storyboardGenerator: StoryboardGeneratorService,
  ) {}

  async generateStoryBoard(params?: {
    storyboardId?: string;
    name?: string;
    seed?: number;
    horizonDays?: number;
    questCount?: number;
  }) {
    this.logger.debug('Generating Story board~!!');

    const result = await this.storyboardGenerator.generateStoryboard({
      name: params?.name ?? 'My Generated Board',
      storyboardId: params?.storyboardId, // pass to refresh an existing board
      seed: params?.seed,
      horizonDays: params?.horizonDays ?? 14,
      questCount: params?.questCount,
    });

    this.logger.debug(`Generated storyboard ${result.storyboardId}`);
    return result;
  }
}
