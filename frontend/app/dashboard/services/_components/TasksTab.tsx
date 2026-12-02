import type { TaskAction } from '../_lib/api';
import type { OperatingLevel, OptimizationTask } from '../_lib/types';
import { useState } from 'react';
import { Checkbox, formatDate, TextButton } from './ui';
import { useReorder } from './useReorder';

const WHEN: Record<OperatingLevel, string> = {
  0: 'à tout moment',
  1: 'dès le mode survie',
  2: 'dès le mode économie',
  3: 'dès le mode normal',
  4: 'en mode abondance',
};

function describeTask(task: OptimizationTask): { text: string; tone: string } {
  switch (task.status) {
    case 'running':
      return {
        text: `En cours · ${task.progress} %${task.forced ? ' · lancée manuellement' : ''}`,
        tone: 'text-neutral-800',
      };
    case 'pending':
      return {
        text: `En attente · démarre ${WHEN[task.minLevel]}`,
        tone: 'text-neutral-500',
      };
    case 'suspended':
      return {
        text: `Suspendue à ${task.progress} % · reprendra quand l’énergie le permettra`,
        tone: 'text-neutral-500',
      };
    case 'paused':
      return {
        text: `En pause à ${task.progress} %`,
        tone: 'text-neutral-500',
      };
    case 'done':
      return {
        text: `${task.finishedAt ? `Terminée le ${formatDate(task.finishedAt)}` : 'Terminée'}${nextRun(task)}`,
        tone: 'text-neutral-400',
      };
    case 'failed':
      return {
        text: `Échec${task.lastError ? ` : ${task.lastError}` : ''}${nextRun(task)}`,
        tone: 'text-red-700',
      };
  }
}

function nextRun(task: OptimizationTask): string {
  return task.nextRunAt
    ? ` · prochaine exécution le ${formatDate(task.nextRunAt)}`
    : '';
}

function ForceButton({
  task,
  level,
  disabled,
  onForce,
}: {
  task: OptimizationTask;
  level: OperatingLevel | null;
  disabled: boolean;
  onForce: () => void;
}) {
  const [confirming, setConfirming] = useState(false);

  if (level === 0) {
    return (
      <TextButton
        disabled
        onClick={() => undefined}
        label="Batterie presque vide : aucune tâche ne peut être lancée"
      >
        Lancer maintenant
      </TextButton>
    );
  }

  if (!confirming) {
    return (
      <TextButton
        disabled={disabled}
        onClick={() => {
          if (level !== null && level < task.minLevel) setConfirming(true);
          else onForce();
        }}
      >
        Lancer maintenant
      </TextButton>
    );
  }

  return (
    <div className="flex w-full flex-wrap items-center gap-2 border-l-2 border-amber-300 pl-3 text-sm">
      <span className="text-neutral-700">
        L’énergie n’est pas suffisante pour cette tâche en ce moment : elle
        puisera dans la batterie. La lancer quand même ?
      </span>
      <TextButton
        disabled={disabled}
        onClick={() => {
          setConfirming(false);
          onForce();
        }}
      >
        Lancer quand même
      </TextButton>
      <button
        type="button"
        onClick={() => setConfirming(false)}
        className="text-sm text-neutral-500 hover:text-neutral-900"
      >
        Annuler
      </button>
    </div>
  );
}

export function TasksTab({
  tasks,
  level,
  disabled,
  onMove,
  onEssential,
  onAction,
}: {
  tasks: OptimizationTask[];
  level: OperatingLevel | null;
  disabled: boolean;
  onMove: (taskId: string, priority: number) => void;
  onEssential: (taskId: string, essential: boolean) => void;
  onAction: (taskId: string, action: TaskAction) => void;
}) {
  const { rowProps, rowClass } = useReorder(tasks, disabled, onMove);
  const count = (status: OptimizationTask['status']) =>
    tasks.filter((t) => t.status === status).length;

  if (tasks.length === 0) {
    return (
      <p className="mt-8 text-neutral-500">
        Aucune tâche d’optimisation pour le moment.
      </p>
    );
  }

  return (
    <>
      <p className="mt-8 text-sm text-neutral-500">
        Les tâches lourdes s’exécutent quand le serveur a de l’énergie en
        surplus (mode abondance), les plus prioritaires d’abord. Si le niveau
        baisse, les tâches non indispensables sont suspendues puis reprennent là
        où elles s’étaient arrêtées. Glissez une tâche pour changer sa priorité.
        « Lancer maintenant » démarre une tâche tout de suite, même si l’énergie
        n’est pas abondante (sauf batterie presque vide).
      </p>
      <p className="mt-3 text-sm text-neutral-700">
        {count('running')} en cours · {count('pending') + count('suspended')} en
        attente · {count('done')} terminée{count('done') > 1 ? 's' : ''}
      </p>
      <ul className="mt-4 divide-y divide-neutral-200 border-y border-neutral-200">
        {tasks.map((task, index) => {
          const state = describeTask(task);
          return (
            <li
              key={task.id}
              data-testid={`task-${task.id}`}
              {...rowProps(task.id, index)}
              className={`flex flex-wrap items-start gap-x-6 gap-y-3 py-5 ${rowClass(task.id, index)}`}
            >
              <div className="flex w-10 flex-col items-center">
                <span
                  aria-hidden="true"
                  title="Glisser pour changer la priorité"
                  className="text-xs leading-none text-neutral-300"
                >
                  ⋮⋮
                </span>
                <span className="text-2xl font-light tabular-nums text-neutral-400">
                  {task.priority}
                </span>
                <div className="mt-1 flex gap-1">
                  <button
                    type="button"
                    disabled={disabled || index === 0}
                    onClick={() => onMove(task.id, task.priority - 1)}
                    aria-label={`Monter ${task.name}`}
                    className="px-1 text-sm text-neutral-500 hover:text-neutral-900 disabled:invisible"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    disabled={disabled || index === tasks.length - 1}
                    onClick={() => onMove(task.id, task.priority + 1)}
                    aria-label={`Descendre ${task.name}`}
                    className="px-1 text-sm text-neutral-500 hover:text-neutral-900 disabled:invisible"
                  >
                    ↓
                  </button>
                </div>
              </div>

              <div className="min-w-56 flex-1">
                <p className="text-neutral-900">
                  {task.name}
                  {task.heavy && (
                    <span className="ml-2 text-xs text-neutral-400">
                      tâche lourde
                    </span>
                  )}
                  {task.simulated && (
                    <span
                      title="Cette tâche n’est pas encore réelle : elle simule seulement sa progression."
                      className="ml-2 text-xs text-neutral-400"
                    >
                      simulée
                    </span>
                  )}
                </p>
                <p className="mt-0.5 text-sm text-neutral-500">
                  {task.description}
                </p>
                <p className={`mt-1 text-sm ${state.tone}`}>{state.text}</p>
                {task.lastResult && (
                  <p className="mt-1 text-sm text-neutral-600">
                    Dernier résultat : {task.lastResult}
                  </p>
                )}
                <div className="mt-3">
                  <Checkbox
                    checked={task.essential}
                    disabled={disabled}
                    onChange={(checked) => onEssential(task.id, checked)}
                  >
                    Indispensable (continue même si l’énergie baisse)
                  </Checkbox>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {(task.status === 'running' ||
                  task.status === 'pending' ||
                  task.status === 'suspended') && (
                  <TextButton
                    disabled={disabled}
                    onClick={() => onAction(task.id, 'pause')}
                  >
                    Mettre en pause
                  </TextButton>
                )}
                {task.status === 'paused' && (
                  <TextButton
                    disabled={disabled}
                    onClick={() => onAction(task.id, 'resume')}
                  >
                    Reprendre
                  </TextButton>
                )}
                {(task.status === 'done' || task.status === 'failed') && (
                  <TextButton
                    disabled={disabled}
                    onClick={() => onAction(task.id, 'requeue')}
                  >
                    Remettre en attente
                  </TextButton>
                )}
                {task.status !== 'running' && (
                  <ForceButton
                    task={task}
                    level={level}
                    disabled={disabled}
                    onForce={() => onAction(task.id, 'force')}
                  />
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
