'use client';

import { useEffect, useState } from 'react';

import { login, getBattery } from '@/lib/battery-api';
<<<<<<< HEAD
import {
  getEnergyLevel,
  getSitesStatus,
  getQuarantine,
  quarantineService,
} from '@/lib/site-api';
=======
import { getEnergyLevel, getSitesStatus, getQuarantine } from '@/lib/site-api';
>>>>>>> origin/adminPanel
import {
  getCpuUsage,
  getRamUsage,
  getProcesses,
  getNginxNetwork,
} from '@/lib/monitoring-server-api';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import {
  Battery,
  Zap,
  Activity,
  Cpu,
  MemoryStick,
  Server,
  Network,
} from 'lucide-react';

export default function Admin() {
  // For the battery
  const [percentage, setPercentage] = useState<number | null>(null);
  const [statut, setStatut] = useState<string | null>(null);
  const [energyLevel, setEnergyLevel] = useState<number | null>(null);

  // For the server
  const [cpu, setCpu] = useState<number | null>(null);
  const [usedRam, setUsedRam] = useState<number | null>(null);
  const [totalRam, setTotalRam] = useState<number | null>(null);
  const [processes, setProcesses] = useState<string[]>([]);
  const [network, setNetwork] = useState<unknown>(null);

  useEffect(() => {
    async function updateData() {
      try {
        const token = await login('TON_MOT_DE_PASSE');

        // Get all data
        const results = await Promise.allSettled([
          getBattery('ee9dfd86-efc2-4362-8948-6ab381366d54', token),
          getEnergyLevel(),
          getCpuUsage(token),
          getRamUsage(token),
          getProcesses(token),
          getNginxNetwork(token),
          getSitesStatus(),
          getQuarantine(),
          //quarantineService("portail","accueil",""),
          //arantineService("portail","energie",""),
          //arantineService("blog","articles",""),
        ]);

        // Battery
        if (results[0].status === 'fulfilled') {
<<<<<<< HEAD
          const data = results[0].value;
          setPercentage(data.chargeState.batteryLevel as number);
          setStatut(data.chargeState.status as string);
=======
          const data = results[0].value as {
            chargeState: { batteryLevel: number; status: string };
          };
          setPercentage(data.chargeState.batteryLevel);
          setStatut(data.chargeState.status);
>>>>>>> origin/adminPanel
        }

        // energy level
        if (results[1].status === 'fulfilled') {
<<<<<<< HEAD
          const data = results[1].value;
          setEnergyLevel(data.level as number);
=======
          const data = results[1].value as { level: number };
          setEnergyLevel(data.level);
>>>>>>> origin/adminPanel
        }

        // CPU
        if (results[2].status === 'fulfilled') {
          const data = results[2].value;
          setCpu(data as number);
        }

        // RAM
        if (results[3].status === 'fulfilled') {
<<<<<<< HEAD
          const data = results[3].value;
          setUsedRam(
            data.find((item) => item.label === 'Server ram used')?.value,
          );
          setTotalRam(
            data.find((item) => item.label === 'Server ram total')?.value,
=======
          const data = results[3].value as Array<{
            label: string;
            value: number;
          }>;
          setUsedRam(
            data.find((item) => item.label === 'Server ram used')?.value ??
              null,
          );
          setTotalRam(
            data.find((item) => item.label === 'Server ram total')?.value ??
              null,
>>>>>>> origin/adminPanel
          );
        }

        // Processes
        if (results[4].status === 'fulfilled') {
<<<<<<< HEAD
          const data = results[4].value;
          setProcesses(data.map((processes) => processes.name));
=======
          const data = results[4].value as Array<{ name: string }>;
          setProcesses(data.map((proc) => proc.name));
>>>>>>> origin/adminPanel
        }

        // Nginx network
        if (results[5].status === 'fulfilled') {
          setNetwork(results[5].value);
        }
      } catch (error) {
        console.error('Erreur de récupération des données :', error);
      }
    }

    updateData();

    const interval = setInterval(updateData, 5000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Tableau de bord</h2>

        <p className="text-muted-foreground">
          Vue globale de la supervision énergétique et du serveur.
        </p>
      </div>

      <div>
        <h3 className="text-xl font-semibold mb-4">Supervision énergétique</h3>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {/* Battery information*/}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Battery />
                Batterie
              </CardTitle>

              <CardDescription>Niveau actuel de la batterie</CardDescription>
            </CardHeader>

            <CardContent>
              <p className="text-3xl font-bold">
                {percentage !== null ? `${percentage}%` : '--'}
              </p>

              <Progress value={percentage ?? 0} className="mt-3" />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Zap />
                Statut de la batterie
              </CardTitle>

              <CardDescription>Charge ou décharge</CardDescription>
            </CardHeader>

            <CardContent>
              <p className="text-3xl font-bold">{statut ?? '--'}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity />
                Niveau énergétique
              </CardTitle>

              <CardDescription>
                État énergétique global du système
              </CardDescription>
            </CardHeader>

            <CardContent>
              <p className="text-3xl font-bold">
                {energyLevel !== null ? `${energyLevel}` : '--'}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Server */}
      <div>
        <h3 className="text-xl font-semibold mb-4">Supervision du serveur</h3>

        <div className="grid gap-4 md:grid-cols-2">
          {/* CPU */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Cpu />
                Processeur (CPU)
              </CardTitle>

              <CardDescription>Utilisation du processeur</CardDescription>
            </CardHeader>

            <CardContent>
              <p className="text-3xl font-bold">
                {cpu !== null ? `${Number(cpu.toFixed(2))}%` : '--'}
              </p>
            </CardContent>
          </Card>

          {/* RAM */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MemoryStick />
                Mémoire RAM
              </CardTitle>

              <CardDescription>Utilisation de la mémoire</CardDescription>
            </CardHeader>

            <CardContent>
              <p className="text-3xl font-bold">
                {usedRam !== null ? `${Number(usedRam.toFixed(2))}` : '--'} /{' '}
                {totalRam !== null ? `${Number(totalRam.toFixed(2))} Go` : '--'}
              </p>
            </CardContent>
          </Card>

          {/* Processes */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Server />
                Processus
              </CardTitle>

              <CardDescription>Processus actifs sur le serveur</CardDescription>
            </CardHeader>

            <CardContent>
              <div className="max-h-32 overflow-y-auto space-y-1">
                {processes.map((name, index) => (
                  <p key={index}>{name}</p>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Network */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Network />
                Réseau Nginx
              </CardTitle>

              <CardDescription>Statistiques réseau</CardDescription>
            </CardHeader>

            <CardContent>
              <pre className="max-h-64 overflow-auto rounded-md bg-muted p-3 text-xs">
                {network ? JSON.stringify(network, null, 2) : '--'}
              </pre>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
