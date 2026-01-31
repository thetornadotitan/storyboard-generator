import { Controller, Get, Post, Param, Res, Body } from '@nestjs/common';
import type { Response } from 'express';
import { StoryNodeService } from './story_node.service';
import { StoryboardViewService } from './storyboard_view.service';

@Controller('storyboards')
export class StoryboardController {
  constructor(
    private readonly viewService: StoryboardViewService,
    private readonly storyNodeService: StoryNodeService,
  ) {}

  @Get()
  async index(@Res() res: Response) {
    const boards = await this.viewService.listBoards();
    if (boards.length === 0) {
      // auto-create first board for convenience
      const created = await this.storyNodeService.generateStoryBoard({
        horizonDays: 5,
      });
      return res.redirect(`/storyboards/${created.storyboardId}`);
    }
    return res.redirect(`/storyboards/${boards[0].id}`);
  }

  @Get(':id')
  async show(@Param('id') id: string, @Res() res: Response) {
    const boards = await this.viewService.listBoards();
    const vm = await this.viewService.getBoardViewModel(id);
    return res.render('storyboards/show', { boards, vm });
  }

  @Post('create')
  async create(@Body() body: Record<string, unknown>, @Res() res: Response) {
    const horizonRaw = body['horizonDays'];
    const nameRaw = body['name'];

    const horizonDays =
      typeof horizonRaw === 'number'
        ? horizonRaw
        : typeof horizonRaw === 'string'
          ? Number(horizonRaw)
          : 5;

    const name = typeof nameRaw === 'string' ? nameRaw.trim() : '';

    const created = await this.storyNodeService.generateStoryBoard({
      horizonDays: Number.isFinite(horizonDays) ? horizonDays : 14,
      name: name || undefined,
    });

    return res.redirect(`/storyboards/${created.storyboardId}`);
  }

  @Post(':id/regenerate')
  async regenerate(
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
    @Res() res: Response,
  ) {
    const horizonDays = body?.horizonDays
      ? Number(body.horizonDays)
      : undefined;
    const seed = body?.seed ? Number(body.seed) : undefined;

    await this.storyNodeService.generateStoryBoard({
      storyboardId: id, // refresh existing
      horizonDays,
      seed,
      questCount: 40,
    });

    return res.redirect(`/storyboards/${id}`);
  }

  @Post(':id/delete')
  async delete(@Param('id') id: string, @Res() res: Response) {
    await this.viewService.deleteBoard(id);
    return res.redirect('/storyboards');
  }
}
