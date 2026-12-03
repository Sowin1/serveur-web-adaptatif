'use client';
import Link from 'next/link';
import { useState, useEffect } from 'react';

export default function PageDocumentation() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function checkAdmin() {
      try {
        const response = await fetch('/api/auth/admin', {
          credentials: 'include',
        });

        setIsAdmin(response.ok);
      } catch {
        setIsAdmin(false);
      } finally {
        setIsLoading(false);
      }
    }

    checkAdmin();
  }, []);

  return (
    <main className="min-h-screen bg-gray-50 p-8">
      {isLoading ? (
        <p className="text-sm text-gray-500">Chargement...</p>
      ) : isAdmin ? (
        <div className="flex flex-wrap gap-3">
          {[
            ['Authentification', 'http://localhost:3000/innovant/docs/auth'],
            ['Batterie', 'http://localhost:3000/innovant/docs/battery'],
            [
              'Sites et services',
              'http://localhost:3000/innovant/docs/sites-status',
            ],
            ['Santé du serveur', 'http://localhost:3000/innovant/docs/health'],
            ['Moteur énergétique', 'http://localhost:3000/innovant/docs/core'],
            [
              'Monitoring',
              'http://localhost:3000/innovant/docs/monitoring',
            ],
          ].map(([label, href]) => (
            <Link
              key={href}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg bg-white px-4 py-2 text-sm text-gray-600 shadow-sm transition hover:border-blue-300 hover:shadow font-bold"
            >
              <span className="text-green-500">{label}</span> Documentation
            </Link>
          ))}
        </div>
      ) : (
        <div className="mx-auto mt-20 max-w-md rounded-xl bg-white p-6 text-center shadow-sm">
          <p className="text-lg font-medium text-gray-800">
            Accès administrateur requis
          </p>

          <p className="mt-2 text-sm text-gray-500">
            Connectez-vous pour accéder à cette page
          </p>
        </div>
      )}
    </main>
  );
}
