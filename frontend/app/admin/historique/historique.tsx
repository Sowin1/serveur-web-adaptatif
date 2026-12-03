'use client';

import { useEffect, useState } from 'react';

import { getHistory } from '@/lib/site-api';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { History, Clock, RefreshCw } from 'lucide-react';

type HistoryEntry = {
  date: string;
  message: string;
};

export default function Historique() {
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);

  async function updateHistory() {
    try {
      const data = (await getHistory()) as HistoryEntry[];
      setHistory([...data].reverse());
    } catch (error) {
      console.error("Erreur lors de la récupération de l'historique :", error);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const initialLoad = setTimeout(() => {
      void updateHistory();
    }, 0);

    const interval = setInterval(updateHistory, 5000);

    return () => {
      clearTimeout(initialLoad);
      clearInterval(interval);
    };
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Historique</h2>

        <p className="text-muted-foreground">
          Consulte toutes les modifications et actions effectuées sur le
          système.
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <History className="h-5 w-5" />
                Journal des événements
              </CardTitle>

              <CardDescription>
                {history.length} action(s) enregistrée(s)
              </CardDescription>
            </div>

            <button
              onClick={updateHistory}
              className="rounded-md border p-2 hover:bg-muted"
              title="Actualiser"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </CardHeader>

        <CardContent>
          {loading ? (
            <p className="text-muted-foreground">
              Chargement de l&apos;historique...
            </p>
          ) : history.length === 0 ? (
            <p className="py-10 text-center text-muted-foreground">
              Aucun événement enregistré.
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {history.map((entry, index) => (
                <Card key={`${entry.date}-${index}`} className="bg-muted/30">
                  <CardHeader className="pb-2">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Clock className="h-4 w-4 text-muted-foreground" />
                      Action #{history.length - index}
                    </CardTitle>

                    <CardDescription>
                      {new Date(entry.date).toLocaleString('fr-FR')}
                    </CardDescription>
                  </CardHeader>

                  <CardContent>
                    <p className="text-sm font-medium">{entry.message}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
