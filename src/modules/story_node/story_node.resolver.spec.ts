import { Test, TestingModule } from '@nestjs/testing';
import { StoryNodeResolver } from './story_node.resolver';

describe('StoryNodeResolver', () => {
  let resolver: StoryNodeResolver;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [StoryNodeResolver],
    }).compile();

    resolver = module.get<StoryNodeResolver>(StoryNodeResolver);
  });

  it('should be defined', () => {
    expect(resolver).toBeDefined();
  });
});
