import { Test, TestingModule } from '@nestjs/testing';
import { StoryNodeService } from './story_node.service';

describe('StoryNodeService', () => {
  let service: StoryNodeService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [StoryNodeService],
    }).compile();

    service = module.get<StoryNodeService>(StoryNodeService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
