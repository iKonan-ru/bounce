import { useMemo, useState } from 'react';
import {
  addDays,
  eventsQuery,
  getOccurrence,
  getOccurrencesByDay,
  type Occurrence,
} from '@/entities/event';
import {
  getPeopleById,
  projectQuery,
  useAccess,
  useProjectPeople,
} from '@/entities/project';
import { MOBILE_QUERY } from '@/shared/constants';
import { useIsOnline, useMediaQuery } from '@/shared/hooks';
import { getDayKey } from '@/shared/utils';
import { useQuery } from '@tanstack/react-query';
import { useParams } from '@tanstack/react-router';
import { LIST_DAYS, LIST_RANGE } from '../constants/calendar';
import type { CalendarDialog, UseCalendarPageResult } from '../types/calendar';
import { CalendarView } from '../types/calendar';
import { getMonthDays, getMonthStart, shiftMonth } from '../utils/month';

/** Календарь проекта: месяц или список, выбранный день и открытое окно */
export function useCalendarPage(): UseCalendarPageResult {
  const { projectId } = useParams({ from: '/app/p/$projectId' });
  const isOnline = useIsOnline();
  const isPhone = useMediaQuery(MOBILE_QUERY);
  const access = useAccess(projectId);
  const project = useQuery(projectQuery(projectId));
  const events = useQuery({
    ...eventsQuery(projectId),
    enabled: access.isCalendarEnabled,
  });
  const people = getPeopleById(useProjectPeople(projectId));
  const today = getDayKey(new Date());
  const [view, setView] = useState<CalendarView>(CalendarView.Month);
  const [selectedDay, setSelectedDay] = useState(today);
  const [month, setMonth] = useState(getMonthStart(today));
  const [listDays, setListDays] = useState(LIST_DAYS);
  const [dialog, setDialog] = useState<CalendarDialog | null>(null);

  const isMonth = view === CalendarView.Month;
  const monthDays = useMemo(() => getMonthDays(month), [month]);
  const from = isMonth ? (monthDays[0] ?? month) : today;
  const to = isMonth ? (monthDays.at(-1) ?? month) : addDays(today, LIST_RANGE);
  const byDay = useMemo(
    () => getOccurrencesByDay(events.data ?? [], from, to),
    [events.data, from, to]
  );
  const busyDays = isMonth ? [] : [...byDay.keys()].sort();
  const nextDays = busyDays.filter((day) => day !== today);

  const opened =
    dialog?.kind === 'event'
      ? events.data?.find((event) => event.id === dialog.eventId)
      : undefined;

  const goToDay = (day: string): void => {
    setSelectedDay(day);
    setMonth(getMonthStart(day));
  };
  const onClose = (): void => setDialog(null);

  return {
    projectId,
    isEnabled: project.isPending || access.isCalendarEnabled,
    isLoading: isOnline && !events.data && !events.isError,
    isUnavailable: !events.data,
    isError: events.isError,
    isOnline,
    isPhone,
    canWork: access.canWork,
    view,
    onViewChange: setView,
    month,
    selectedDay,
    today,
    canGoToday:
      month !== getMonthStart(today) || (isPhone && selectedDay !== today),
    onTodayClick: () => goToDay(today),
    onMonthShift: (count) => {
      const nextMonth = shiftMonth(month, count);
      goToDay(nextMonth === getMonthStart(today) ? today : nextMonth);
    },
    onDayClick: (day) => {
      if (isPhone) {
        goToDay(day);

        return;
      }

      setDialog({ kind: 'day', day });
    },
    monthDays,
    byDay,
    upcomingDays: [today, ...nextDays.slice(0, listDays)],
    hasUpcoming: busyDays.length > 0,
    hasMoreDays: nextDays.length > listDays,
    onMoreClick: () => setListDays(listDays + LIST_DAYS),
    people,
    dialog,
    opened:
      opened && dialog?.kind === 'event'
        ? getOccurrence(opened, dialog.seriesDay)
        : undefined,
    onOpen: ({ event, seriesDay }: Occurrence) =>
      setDialog({ kind: 'event', eventId: event.id, seriesDay }),
    onCreateClick: () => {
      // выбранный на телефоне день; прошедший - скорее просто листали
      const isChosen = isPhone && isMonth && selectedDay > today;
      setDialog({ kind: 'create', day: isChosen ? selectedDay : today });
    },
    onCreateOn: (day) => setDialog({ kind: 'create', day }),
    onEdit: (occurrence) => setDialog({ kind: 'edit', occurrence }),
    onClose,
    onSaved: (day) => {
      onClose();
      goToDay(day);
    },
  };
}
