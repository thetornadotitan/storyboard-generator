import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

@ObjectType()
export class GenerateStoryboardResult {
  @Field(() => ID)
  storyboardId!: string;

  @Field(() => String)
  seed!: string;

  @Field(() => Int)
  horizonDays!: number;

  @Field(() => Int)
  questsCreated!: number;

  @Field(() => Int)
  eventsCreated!: number;

  @Field(() => Int)
  segmentsCreated!: number;
}
