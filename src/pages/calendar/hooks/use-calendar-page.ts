import { useMemo, useState } from 'react';
import {
  addDays,
  eventsQuery,
  getEventReminders,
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
import { songsQuery } from '@/entities/song';
import { MOBILE_QUERY } from '@/shared/constants';
import { useIsOnline, useMe, useMediaQuery } from '@/shared/hooks';
import { checkIsAssignedTo, getDayKey } from '@/shared/utils';
import { usePlanEntries } from '@/widgets/plan';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams, useSearch } from '@tanstack/react-router';
import { FULL_FILTER, LIST_DAYS, LIST_RANGE } from '../constants/calendar';
import type {
  CalendarDialog,
  CalendarFilter,
  ItemsByDay,
  UseCalendarPageResult,
} from '../types/calendar';
import { CalendarView } from '../types/calendar';
import { getPlanDeadlines, getReleaseDeadlines } from '../utils/deadlines';
import { checkIsParticipant, getItemsByDay } from '../utils/items';
import { getMonthDays, getMonthStart, shiftMonth } from '../utils/month';

/**
 * Календарь проекта: месяц или список, что показано, выбранный день и открытое окно
 *
 * Место в календаре хранится в адресе: из открытого срока "Назад" возвращает на него же
 */
export function useCalendarPage(): UseCalendarPageResult {
  const { projectId } = useParams({ from: '/app/p/$projectId' });
  const search = useSearch({ from: '/app/p/$projectId/calendar' });
  const navigate = useNavigate({ from: '/p/$projectId/calendar' });
  const meId = useMe()?.id ?? '';
  const isOnline = useIsOnline();
  const isPhone = useMediaQuery(MOBILE_QUERY);
  const access = useAccess(projectId);
  const project = useQuery(projectQuery(projectId));
  const events = useQuery({
    ...eventsQuery(projectId),
    enabled: access.isCalendarEnabled,
  });
  const plan = usePlanEntries(projectId);
  const songs = useQuery({
    ...songsQuery(projectId),
    enabled: access.isReleaseEnabled,
  });
  const people = getPeopleById(useProjectPeople(projectId));
  const today = getDayKey(new Date());
  const [listDays, setListDays] = useState(LIST_DAYS);
  const [dialog, setDialog] = useState<CalendarDialog | null>(null);

  const view = search.view === 'month' ? CalendarView.Month : CalendarView.List;
  const selectedDay = search.day ?? today;
  const month = getMonthStart(search.month ?? selectedDay);
  const hasEvents = search.events ?? FULL_FILTER.hasEvents;
  const hasDeadlines = search.deadlines ?? FULL_FILTER.hasDeadlines;
  const isMine = search.mine ?? FULL_FILTER.isMine;
  const { isReleaseEnabled } = access;

  const isMonth = view === CalendarView.Month;
  // на телефоне и соседние месяцы: их видно, пока листают пальцем
  const sideMonths = isPhone ? 1 : 0;
  const from = isMonth
    ? (getMonthDays(shiftMonth(month, -sideMonths))[0] ?? month)
    : today;
  const to = isMonth
    ? (getMonthDays(shiftMonth(month, sideMonths)).at(-1) ?? month)
    : addDays(today, LIST_RANGE);
  const { byDay, selectedItems } = useMemo(() => {
    const shownEvents = (events.data ?? []).filter(
      (event) => hasEvents && (!isMine || checkIsParticipant(event, meId))
    );
    const releases = isReleaseEnabled
      ? getReleaseDeadlines(songs.data ?? [])
      : [];
    const deadlines = [
      ...getPlanDeadlines(plan.entries, today),
      ...releases,
    ].filter(
      (deadline) =>
        hasDeadlines && (!isMine || checkIsAssignedTo(deadline, meId))
    );

    const getItems = (first: string, last: string): ItemsByDay =>
      getItemsByDay(
        getOccurrencesByDay(shownEvents, first, last),
        deadlines,
        first,
        last
      );

    return {
      byDay: getItems(from, to),
      // выбранный день может быть не в открытом месяце
      selectedItems: getItems(selectedDay, selectedDay).get(selectedDay) ?? [],
    };
  }, [
    events.data,
    plan.entries,
    songs.data,
    isReleaseEnabled,
    hasEvents,
    hasDeadlines,
    isMine,
    meId,
    today,
    from,
    to,
    selectedDay,
  ]);
  const busyDays = isMonth ? [] : [...byDay.keys()].sort();
  const nextDays = busyDays.filter((day) => day !== today);

  // событие из уведомления: оно в адресе и может ещё не загрузиться
  const target =
    dialog ??
    (search.event
      ? { kind: 'event', eventId: search.event, seriesDay: selectedDay }
      : null);
  const openedTarget = target?.kind === 'event' ? target : undefined;
  const opened = events.data?.find(
    (event) => event.id === openedTarget?.eventId
  );

  const changeSearch = (patch: Partial<typeof search>): void => {
    void navigate({
      search: (previous) => ({ ...previous, ...patch }),
      replace: true,
      resetScroll: false,
    });
  };
  const goToDay = (day: string): void =>
    changeSearch({
      day: day === today ? undefined : day,
      month: undefined,
      event: undefined,
    });
  // листание не трогает выбранный день: он остаётся там, где был
  const onMonthShift = (count: number): void => {
    const nextMonth = shiftMonth(month, count);
    changeSearch({
      month: nextMonth === getMonthStart(selectedDay) ? undefined : nextMonth,
    });
  };
  const onViewChange = (nextView: CalendarView): void =>
    changeSearch({
      view: nextView === CalendarView.Month ? 'month' : undefined,
    });
  const onFilterChange = (filter: CalendarFilter): void =>
    changeSearch({
      events: filter.hasEvents ? undefined : false,
      deadlines: filter.hasDeadlines ? undefined : false,
      mine: filter.isMine ? true : undefined,
    });
  const onClose = (): void => {
    setDialog(null);

    if (search.event) {
      changeSearch({ event: undefined });
    }
  };

  return {
    projectId,
    isEnabled: project.isPending || access.isCalendarEnabled,
    isLoading:
      isOnline && ((!events.data && !events.isError) || plan.isLoading),
    isUnavailable: !events.data,
    isError: events.isError || plan.isError,
    isOnline,
    isPhone,
    canWork: access.canWork,
    hasReminders: (events.data ?? []).some(
      (event) =>
        getEventReminders(event).length > 0 && checkIsParticipant(event, meId)
    ),
    view,
    onViewChange,
    filter: { hasEvents, hasDeadlines, isMine },
    isFiltered: !hasEvents || !hasDeadlines || isMine,
    onFilterChange,
    month,
    selectedDay,
    today,
    canGoToday:
      month !== getMonthStart(today) || (isPhone && selectedDay !== today),
    onTodayClick: () => goToDay(today),
    onMonthShift,
    onDayClick: (day) => {
      if (isPhone) {
        goToDay(day);

        return;
      }

      setDialog({ kind: 'day', day });
    },
    byDay,
    selectedItems,
    upcomingDays: [today, ...nextDays.slice(0, listDays)],
    hasUpcoming: busyDays.length > 0,
    hasMoreDays: nextDays.length > listDays,
    onMoreClick: () => setListDays(listDays + LIST_DAYS),
    people,
    dialog,
    opened:
      opened && openedTarget
        ? getOccurrence(opened, openedTarget.seriesDay)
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
