import { Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { PushOffer } from '@/features/push';
import { Button, EmptyState, Loading, PageActions } from '@/shared/ui';
import { useCalendarPage } from '../hooks/use-calendar-page';
import { CalendarView } from '../types/calendar';
import { CalendarToolbar } from './calendar-toolbar';
import { DayDialog } from './day-dialog';
import { DaySection } from './day-items';
import { EventDialog } from './event-dialog';
import { EventFormDialog } from './event-form-dialog';
import { MonthGrid } from './month-grid';
import { MonthList } from './month-list';

/** Календарь проекта: события и сроки месяцем или списком ближайших */
export function CalendarPage(): ReactNode {
  const state = useCalendarPage();
  const { projectId, view, byDay, people, dialog, opened, canWork } = state;

  if (!state.isEnabled) {
    return <p className="text-dim">Календарь выключен в настройках проекта.</p>;
  }

  if (state.isLoading) {
    return <Loading className="h-96 rounded-xl" />;
  }

  if (state.isUnavailable) {
    return (
      <p role="status" className="text-dim">
        События не загрузились. Проверьте соединение.
      </p>
    );
  }

  return (
    <>
      <PageActions>
        {canWork && (
          <Button className="max-sm:px-2.5" onClick={state.onCreateClick}>
            <Plus data-icon="inline-start" />
            Новое событие
          </Button>
        )}
      </PageActions>
      {!state.isOnline && (
        <p role="status" className="mb-4 text-sm text-dim">
          Сохраненные данные. Без сети календарь может быть неполным.
        </p>
      )}
      {state.isOnline && state.isError && (
        <p role="status" className="mb-4 text-sm text-led-red">
          Не удалось обновить календарь. Показаны сохраненные данные.
        </p>
      )}
      {state.hasReminders && <PushOffer />}
      <CalendarToolbar {...state} />
      {view === CalendarView.Month && (
        <div className="flex flex-col gap-6">
          <MonthGrid {...state} />
          {state.isPhone && (
            <MonthList
              month={state.month}
              selectedDay={state.selectedDay}
              byDay={byDay}
              jump={state.jump}
              projectId={projectId}
              people={people}
              onOpen={state.onOpen}
            />
          )}
        </div>
      )}
      {view === CalendarView.List && !state.hasUpcoming && (
        <EmptyState>Впереди ничего не записано</EmptyState>
      )}
      {view === CalendarView.List && state.hasUpcoming && (
        <div className="flex flex-col gap-6">
          {state.upcomingDays.map((day) => (
            <DaySection
              key={day}
              day={day}
              items={byDay.get(day) ?? []}
              projectId={projectId}
              people={people}
              onOpen={state.onOpen}
            />
          ))}
          {state.hasMoreDays && (
            <Button
              variant="secondary"
              className="self-center"
              onClick={state.onMoreClick}
            >
              Показать дальше
            </Button>
          )}
        </div>
      )}
      {dialog?.kind === 'day' && (
        <DayDialog
          day={dialog.day}
          items={byDay.get(dialog.day) ?? []}
          projectId={projectId}
          people={people}
          canWork={canWork}
          onOpen={state.onOpen}
          onCreate={state.onCreateOn}
          onClose={state.onClose}
        />
      )}
      {opened && (
        <EventDialog
          projectId={projectId}
          occurrence={opened}
          canWork={canWork}
          onEdit={state.onEdit}
          onClose={state.onClose}
        />
      )}
      {dialog?.kind === 'create' && (
        <EventFormDialog
          projectId={projectId}
          day={dialog.day}
          onClose={state.onClose}
          onSaved={state.onSaved}
        />
      )}
      {dialog?.kind === 'edit' && (
        <EventFormDialog
          projectId={projectId}
          day={dialog.occurrence.seriesDay}
          occurrence={dialog.occurrence}
          onClose={state.onClose}
          onSaved={state.onSaved}
        />
      )}
    </>
  );
}
