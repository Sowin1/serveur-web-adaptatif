import { Injectable, NotFoundException } from '@nestjs/common';
import * as os from 'node:os';
import { setTimeout as sleep } from 'node:timers/promises';
import { spawn } from 'node:child_process';
import { readFileSync } from 'fs';
import { ConsoleLogger } from '@nestjs/common';

export type ServerInfo = {
  label: string;
  value: number;
};

type CPUInfo = {
  idle: number;
  total: number;
};

export type ProcessInfo = {
  pid: number;
  name: string;
  cpu: number;
  ram: number;
};

type NginxReturn = {
  website: string;
  status: number;
  go_received: number;
  go_sent: number;
};

type NginxRawLogLine = {
  site: string;
  time: string;
  status: number;
  received: number;
  sent: number;
  duration: number;
};
@Injectable()
export class MonitoringServerService {
  private readonly logger = new ConsoleLogger(MonitoringServerService.name);
  /**
   * Retrieve CPU time information
   */
  private _getCPUInfo(): CPUInfo {
    this.logger.log("Get the CPU informations");
    const cpus = os.cpus();

    let idle = 0;
    let total = 0;

    for (const cpu of cpus) {
      const times = cpu.times;

      idle += times.idle;
      total += times.user + times.nice + times.sys + times.irq + times.idle;
    }

    return { idle, total };
  }
  /**
   * Retrieve server RAM information
   */
  usedServerRam(): ServerInfo[] {
    this.logger.log("Get the server RAM informations");
    const ramTotal = os.totalmem();
    const ramFree = os.freemem();

    return [
      { label: 'Server ram total', value: ramTotal / 1024 ** 3 },
      { label: 'Server ram free', value: ramFree / 1024 ** 3 },
      {
        label: 'Server ram used',
        value: (ramTotal - ramFree) / 1024 ** 3,
      },
    ];
  }

  /**
   * Retrieve global CPU usage percentage
   */
  async cpuUsage(): Promise<number> {
    this.logger.log("Get the CPU usage percentage");
    const start = this._getCPUInfo();

    await sleep(1000);

    const end = this._getCPUInfo();

    const idleDifference = end.idle - start.idle;
    const totalDifference = end.total - start.total;

    if (totalDifference === 0) {
      return 0;
    }

    return 100 * (1 - idleDifference / totalDifference);
  }

  // Processus and services

  getProcessus(): Promise<ProcessInfo[]> {
    this.logger.log("Get the processus");
    return new Promise((resolve, reject) => {
      const services = spawn('ps', [
        '-eo',
        'pid,comm,%cpu,rss',
        '--no-headers',
      ]);
      let result = '';
      let error = '';

      services.stdout.on('data', (data) => {
        result += data.toString();
      });

      services.stderr.on('data', (data) => {
        error += data.toString();
      });

      services.on('error', (error) => {
        reject(error);
      });

      services.on('close', (code) => {
        if (code !== 0) {
          reject(new Error(`Process failed ${code}: ${error}`));
          return;
        }
        const processes = result.split('\n').map((proc) => {
          this.logger.log(MonitoringServerService);
          const [pid, name, cpu, ram] = proc.trim().split(/\s+/);

          return {
            pid: Number(pid),
            name,
            cpu: Number(cpu),
            ram: Number(ram),
          };
        });
        resolve(processes);
      });
    });
  }

  private _getNginxLogs(): string {
    this.logger.log("Get the NGinx logs");
    const logFilePath = '/var/log/nginx/monitoring.log';

    try {
      const fileContent: string = readFileSync(logFilePath, 'utf-8');

      if (!fileContent.trim()) {
        throw new NotFoundException('The log file is empty');
      }

      return fileContent;
    } catch (e: any) {
      if (e instanceof NotFoundException) {
        throw e;
      }

      if (e.code === 'ENOENT') {
        throw new NotFoundException(`Cannot find log file : ${logFilePath}`);
      }
      throw e;
    }
  }

  nginxStats(): NginxReturn[] {
    this.logger.log("Get the NGinx statistics");
    const logs = this._getNginxLogs();
    const logsLines = logs.split('\n').filter((line) => line.trim() !== '');

    const statsMap = new Map<
      string,
      { status: number; received: number; sent: number }
    >();

    for (const line of logsLines) {
      const service = JSON.parse(line) as NginxRawLogLine;
      const { site, status, received, sent } = service;

      if (!statsMap.has(site)) {
        statsMap.set(site, { status, received: 0, sent: 0 });
      }

      const current = statsMap.get(site)!;
      current.received += received;
      current.sent += sent;
      current.status = status;
    }

    return Array.from(statsMap.entries()).map(([site, data]) => ({
      website: site,
      status: data.status,
      go_received: Number((data.received / (1024 * 1024 * 1024)).toFixed(6)),
      go_sent: Number((data.sent / (1024 * 1024 * 1024)).toFixed(6)),
    }));
  }
}
