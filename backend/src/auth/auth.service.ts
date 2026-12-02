import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ConsoleLogger } from '@nestjs/common';


@Injectable()
export class AuthService {
  private readonly logger = new ConsoleLogger('AuthService');



  constructor(private configService: ConfigService) {
    this.logger.log(AuthService);
  }

  ;

  // Handle the login with only the password
  async login(password: string) {
    const adminPassword = this.configService.get<string>('ADMIN_PASSWORD');

    if (password !== adminPassword) {
      throw new Error('Wrong password');
    }
    this.logger.log(AuthService);

    return true;
  }
}
