import type {
  RefObject,
  ReactNode,
  ComponentProps,
  SyntheticEvent,
  FocusEvent,
  ChangeEvent,
  ClipboardEvent,
  KeyboardEvent,
} from 'react';
import type { NoteSharing } from '@/entities/note';
import type { MarkupToolbar } from '@/features/markup';
import type { UseTranscriptionResult } from '@/features/transcription';
import type { NoteScope } from '@/shared/types';
import type { UseVoiceRecorderResult } from './voice-recorder';

/** Итог отправки заметки */
export enum NoteSendResult {
  /** Заметка на сервере */
  Sent = 'sent',
  /** Заметка в очереди на устройстве */
  Queued = 'queued',
}

/** Пропсы формы новой заметки */
export interface NoteComposerProps {
  scope: NoteScope;
}

/** Состояние и обработчики формы новой заметки */
export interface UseNoteComposerResult {
  authorId: string;
  sharing: NoteSharing;
  visibilityLabel: string;
  onVisibilitySave: (value: NoteSharing) => void;
  textRef: RefObject<HTMLTextAreaElement | null>;
  fileInputRef: RefObject<HTMLInputElement | null>;
  textareaId: string;
  text: string;
  images: File[];
  audio: File[];
  documents: File[];
  setImages: (files: File[]) => void;
  setAudio: (files: File[]) => void;
  setDocuments: (files: File[]) => void;
  canAttachFiles: boolean;
  /** Можно записать голосовую заметку: есть право на файлы и браузер умеет */
  canRecord: boolean;
  voice: UseVoiceRecorderResult;
  transcription: UseTranscriptionResult;
  isBusy: boolean;
  hasContent: boolean;
  /** Идёт загрузка файлов: виден прогресс */
  isUploading: boolean;
  progressPercent: number;
  showToolbar: boolean;
  submitLabel: string;
  formClassName: string;
  /** Список упоминаний под полем */
  mentionsMenu: ReactNode;
  onMarkupAction: ComponentProps<typeof MarkupToolbar>['onAction'];
  onTextSelect: () => void;
  handleSubmit: (event: SyntheticEvent) => void;
  onFormFocus: (event: FocusEvent<HTMLFormElement>) => void;
  onFormBlur: () => void;
  onTextChange: (event: ChangeEvent<HTMLTextAreaElement>) => void;
  onTextPaste: (event: ClipboardEvent<HTMLTextAreaElement>) => void;
  onTextKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
  onFilesAdd: (files: File[]) => void;
  onFileInputChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onFileClick: () => void;
  onVoiceClick: () => void;
}
