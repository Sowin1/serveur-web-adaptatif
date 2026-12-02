import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ConsoleLogger } from '@nestjs/common';

@Injectable()
export class AuthService {
  private readonly logger = new ConsoleLogger(AuthService.name);

  constructor(private configService: ConfigService) {
    this.logger.log(AuthService);
  }

  /**
   * Handle the login for admin
   * @param password 
   * @returns connected if login good
   */
  async login(password: string) {
    this.logger.log("The user login");
    const adminPassword = this.configService.get<string>('ADMIN_PASSWORD');

    if (password !== adminPassword) {
      throw new Error('Wrong password');
    }
    return true;
  }

  async writeInDocument() {}
}
