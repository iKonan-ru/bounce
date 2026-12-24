import type { ReactNode } from 'react';
import { KeyPicker } from '@/entities/song';
import { GROUP_ROWS } from '@/shared/constants';
import { Section, PropRow, AutosaveInput } from '@/shared/ui';
import { NON_DIGIT_RE, MIN_BPM, MAX_BPM } from '../constants/song-edit';
import { useSongForm } from '../hooks/use-song-form';
import type { SongFormProps } from '../types/song-edit';

/** Оставить в темпе только цифры */
function filterDigits(value: string): string {
  return value.replace(NON_DIGIT_RE, '');
}

/** Темп можно сохранить: пусто или число в разумных пределах */
function checkIsValidBpm(value: string): boolean {
  if (value === '') {
    return true;
  }

  const bpm = Number(value);

  return bpm >= MIN_BPM && bpm <= MAX_BPM;
}

/** Темп для поля: без темпа - пусто */
function getBpmValue(bpm: number | undefined): string {
  if (!bpm) {
    return '';
  }

  return String(bpm);
}

/** Поля песни сохраняются сами: при уходе из поля и выборе тональности */
export function SongForm({ song }: SongFormProps): ReactNode {
  const { onBpmSave, onKeyChange } = useSongForm(song);
  const bpmValue = getBpmValue(song.bpm);
  const keyValue = song.key ?? '';

  return (
    <Section title="Песня">
      <div className={GROUP_ROWS}>
        <PropRow label="Темп, BPM">
          <AutosaveInput
            id="song-bpm"
            inputMode="numeric"
            placeholder="-"
            maxLength={3}
            value={bpmValue}
            filter={filterDigits}
            validate={checkIsValidBpm}
            onSave={onBpmSave}
          />
        </PropRow>
        <PropRow label="Тональность">
          <KeyPicker value={keyValue} onChange={onKeyChange} />
        </PropRow>
      </div>
    </Section>
  );
}
