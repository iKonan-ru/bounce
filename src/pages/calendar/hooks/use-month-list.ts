import { useEffect, useRef } from 'react';
import { REDUCED_MOTION_QUERY, TAB_BAR_SPACE } from '../constants/month-list';
import type { MonthListProps } from '../types/month-list';
import { getListDays } from '../utils/items';

/** Дни месяца с записями; нажали на день в сетке - прокрутка к нему, если его не видно целиком */
export function useMonthList({
  month,
  selectedDay,
  byDay,
  jump,
}: Pick<MonthListProps, 'month' | 'selectedDay' | 'byDay' | 'jump'>) {
  const sections = useRef(new Map<string, HTMLElement>());
  const done = useRef(jump);
  const days = getListDays(byDay, month, selectedDay);

  useEffect(() => {
    // выбранный день приходит из адреса чуть позже нажатия
    const section =
      jump && jump !== done.current && jump.day === selectedDay
        ? sections.current.get(jump.day)
        : undefined;

    if (!section) {
      return;
    }

    done.current = jump;
    const { top, bottom } = section.getBoundingClientRect();

    if (top >= 0 && bottom <= window.innerHeight - TAB_BAR_SPACE) {
      return;
    }

    const isReduced = window.matchMedia(REDUCED_MOTION_QUERY).matches;
    section.scrollIntoView({
      block: 'start',
      behavior: isReduced ? 'auto' : 'smooth',
    });
  }, [jump, selectedDay, month, days.length]);

  return {
    days,
    setSection: (day: string, element: HTMLElement | null): void => {
      if (element) {
        sections.current.set(day, element);
      } else {
        sections.current.delete(day);
      }
    },
  };
}
