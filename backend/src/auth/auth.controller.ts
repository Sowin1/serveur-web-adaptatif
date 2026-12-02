import { Body, Controller, Get, Post, Res, UseGuards } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { AuthService } from './auth.service.js';
import { AuthGuard } from './auth.guard.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /**
   * Api to login for the adminPanel
   * @param body the password
   * @param reply 
   * @returns 
   */
  @Post('login')
  async login(
    @Body() body: { password: string },
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    await this.authService.login(body.password);

    reply.setCookie('isAdmin', 'true', {
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      path: '/',
    });

    return { success: true };
  }

  /**
   * API that handle the logout
   * @param reply 
   * @returns 
   */
  @Post('logout')
  logout(@Res({ passthrough: true }) reply: FastifyReply) {
    reply.clearCookie('isAdmin', {
      path: '/',
    });

    return { success: true };
  }

  /**
   * Return if the admin is connected or not
   * @returns yes or no
   */
  @Get('admin')
  @UseGuards(AuthGuard)
  admin() {
    return { authenticated: true };
  }
}
