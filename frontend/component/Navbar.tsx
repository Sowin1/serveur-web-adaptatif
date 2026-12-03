'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';

export default function Navbar() {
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
    <nav className="flex min-h-16 w-full items-center justify-between bg-purple-300 px-6 text-slate-900 ">
      <h1 className="text-xl font-bold">Serveur Web Adaptatif</h1>
      <ul className="flex items-center gap-6">
        {isLoading ? (
          <></>
        ) : isAdmin ? (
          <>
            <li>
              <Link href="/dashboard/documentation">Docu</Link>
            </li>
            <li>
              <Link href="/admin/configuration">Paramètres</Link>
            </li>
          </>
        ) : (
          <></>
        )}
        <li>
          <Link href="/cache">Cache</Link>
        </li>
        <li>
          <Link href="/dashboard/services">Services</Link>
        </li>
        <li>
          <Link href="/admin">Admin</Link>
        </li>
      </ul>
    </nav>
  );
}
