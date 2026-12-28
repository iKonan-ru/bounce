import type {
  SyntheticEvent,
  ClipboardEvent,
  FocusEvent,
  ChangeEvent,
  KeyboardEvent,
} from 'react';
import { useId, useRef, useState, useEffect } from 'react';
import { toast } from 'sonner';
import {
  queueNote,
  createNote,
  flushOutbox,
  DEFAULT_NOTE_SHARING,
  NoteVisibility,
  NOTE_VISIBILITY_LABEL,
  readVoiceDraft,
  writeVoiceDraft,
} from '@/entities/note';
import type { NoteSharing } from '@/entities/note';
import { useProjectPeople, PeopleKind, useAccess } from '@/entities/project';
import { useMarkupEditing } from '@/features/markup';
import { useMentions } from '@/features/mentions';
import { useTranscription } from '@/features/transcription';
import { pb, getSendVerdict, queryKeys, getErrorText } from '@/shared/api';
import {
  NOTE_DRAFT_PREFIX,
  MAX_IMAGE_FILES,
  MAX_IMAGE_BYTES,
  MAX_AUDIO_FILES,
  MAX_AUDIO_BYTES,
  MAX_NOTE_BYTES,
  GROUP,
  MAX_DOCUMENT_FILES,
  MAX_DOCUMENT_BYTES,
  NOTE_IMAGE_ACCEPT,
  NOTE_AUDIO_ACCEPT,
  DOCUMENT_ACCEPT,
} from '@/shared/constants';
import { useMe } from '@/shared/hooks';
import type { NoteScope } from '@/shared/types';
import { SendVerdict } from '@/shared/types';
import {
  getFileSizeLabel,
  shrinkImages,
  getNewRecordId,
  cn,
  checkIsFileAccepted,
} from '@/shared/utils';
import { useQueryClient, useMutation } from '@tanstack/react-query';
import {
  PERCENT_SCALE,
  NOT_SIGNED_IN_MESSAGE,
  IMAGE_MIME_PREFIX,
  TOOLBAR_HIDE_MS,
  SUBMIT_KEY,
  NOTE_TEXT_MAX_LENGTH,
} from '../constants/note-composer';
import type { UseNoteComposerResult } from '../types/note-composer';
import { NoteSendResult } from '../types/note-composer';
import { checkCanRecord, checkIsVoiceNote } from '../utils/voice';
import { useVoiceRecorder } from './use-voice-recorder';

/**
 * Файлы после выбора: к уже выбранным добавляются подходящие по размеру, всего не больше max
 *
 * Про слишком большие файлы и лишние сверх max - сообщение с подписью kindLabel
 */
function pickFiles(
  list: Iterable<File>,
  current: File[],
  max: number,
  maxBytes: number,
  kindLabel: string
): File[] {
  const picked = Array.from(list);
  const tooBig = picked.filter((file) => file.size > maxBytes);

  if (tooBig.length > 0) {
    toast.error(
      `${kindLabel}: больше ${getFileSizeLabel(maxBytes)} не загрузить`
    );
  }

  const nextFiles = [
    ...current,
    ...picked.filter((file) => file.size <= maxBytes),
  ];

  if (nextFiles.length > max) {
    toast.error(`${kindLabel}: не больше ${max} в одной заметке`);
  }

  return nextFiles.slice(0, max);
}

/** Ключ черновика заметки: свой у проекта, песни и этапа */
function getDraftKey(scope: NoteScope, authorId: string): string {
  return `${NOTE_DRAFT_PREFIX}${authorId}.${scope.project}.${scope.song ?? ''}.${scope.stage ?? ''}${scope.video ? `.video.${scope.video}.${scope.video_stage ?? ''}` : ''}${scope.other ? `.other.${scope.other_stage ?? ''}${scope.project_task && !scope.other_stage ? `.task.${scope.project_task}` : ''}` : ''}`;
}

/** Черновик заметки с устройства; без хранилища - пусто */
function readDraft(key: string): string {
  try {
    return localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

/** Недописанный текст заметки переживает закрытие приложения */
function writeDraft(key: string, value: string): void {
  try {
    if (!value) {
      localStorage.removeItem(key);

      return;
    }

    localStorage.setItem(key, value);
  } catch (error) {
    // без хранилища черновик живёт до перезагрузки
    console.error(error);
  }
}

/** Доля в целых процентах */
function getPercent(fraction: number): number {
  return Math.round(fraction * PERCENT_SCALE);
}

/** Логика новой заметки: текст и черновик, файлы, отправка или очередь, панель оформления */
export function useNoteComposer(scope: NoteScope): UseNoteComposerResult {
  const me = useMe();
  const access = useAccess(scope.project);
  const canAttachFiles = !scope.project || access.canUploadFiles;
  const defaultSharing: NoteSharing = scope.project
    ? DEFAULT_NOTE_SHARING
    : { visibility: NoteVisibility.private, recipients: [] };
  const client = useQueryClient();
  const fieldId = useId();
  const textRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const authorId = me?.id ?? '';
  const draftKey = getDraftKey(scope, authorId);
  const sharingKey = `${draftKey}.sharing`;
  const [sharing, setSharing] = useState<NoteSharing>(() => {
    try {
      return readDraft(draftKey)
        ? JSON.parse(readDraft(sharingKey)) || defaultSharing
        : defaultSharing;
    } catch {
      return defaultSharing;
    }
  });
  const visibilityLabel =
    sharing.visibility === NoteVisibility.selected
      ? `Выбранным (${sharing.recipients.length})`
      : NOTE_VISIBILITY_LABEL[sharing.visibility];
  const onVisibilitySave = (value: NoteSharing): void => {
    setSharing(value);
    writeDraft(sharingKey, JSON.stringify(value));
  };
  const [text, setText] = useState(() => {
    const saved = readDraft(draftKey);
    const legacyKey = `${NOTE_DRAFT_PREFIX}${scope.project}.${scope.song ?? ''}.${scope.stage ?? ''}${scope.video ? `.video.${scope.video}.${scope.video_stage ?? ''}` : ''}${scope.other ? `.other.${scope.other_stage ?? ''}${scope.project_task && !scope.other_stage ? `.task.${scope.project_task}` : ''}` : ''}`;
    const legacy = readDraft(legacyKey);

    if (!saved && legacy) {
      writeDraft(draftKey, legacy);
      writeDraft(legacyKey, '');

      return legacy;
    }

    return saved;
  });
  const updateText = (value: string): void => {
    setText(value);
    writeDraft(draftKey, value);
  };
  const [audio, setAudio] = useState<File[]>([]);
  const [images, setImages] = useState<File[]>([]);
  const [documents, setDocuments] = useState<File[]>([]);
  // записанное голосом переписать нельзя - оно, как и текст, хранится на устройстве
  const updateAudio = (files: File[]): void => {
    setAudio(files);
    void writeVoiceDraft(draftKey, files.filter(checkIsVoiceNote)).catch(
      console.error
    );
  };
  const [progress, setProgress] = useState<number | null>(null);
  // id заметки живёт, пока её содержимое не поменяли: если сервер принял запись, а ответ
  // потерялся (502 на долгой загрузке), повторное нажатие или очередь не создадут вторую
  const noteIdRef = useRef<string | null>(null);

  useEffect(() => {
    noteIdRef.current = null;
  }, [text, audio, images, documents, sharing]);

  useEffect(() => {
    let isActive = true;
    void readVoiceDraft(draftKey)
      .then((files) => {
        if (isActive && files.length > 0) {
          setAudio((current) => [...files, ...current]);
        }
      })
      .catch(console.error);

    return () => {
      isActive = false;
    };
  }, [draftKey]);

  const voice = useVoiceRecorder((file) => {
    // вышли из приложения посреди записи - на устройстве она не остаётся
    if (pb.authStore.record?.id === authorId) {
      updateAudio([...audio, file]);
    }
  });
  // расшифровка встаёт после написанного: её можно поправить до отправки
  const transcription = useTranscription({
    sources: audio,
    onFinish: (transcript) => {
      const nextText = [text.trimEnd(), transcript].filter(Boolean).join('\n');

      if (nextText.length > NOTE_TEXT_MAX_LENGTH) {
        toast.error('Расшифровка не поместилась в заметку целиком');
      }

      updateText(nextText.slice(0, NOTE_TEXT_MAX_LENGTH));
    },
  });
  const isTranscribing = transcription.active !== null;
  const hasText = text.trim() !== '';
  const hasFiles = [audio, images, documents].some((files) => files.length > 0);
  const hasContent = hasText || hasFiles;

  const send = useMutation({
    // без сети заметка не ждёт, а сразу встаёт в очередь
    networkMode: 'always',
    mutationFn: async (): Promise<NoteSendResult> => {
      if (!me) {
        throw new Error(NOT_SIGNED_IN_MESSAGE);
      }

      if (scope.project && !access.canWriteNotes) {
        throw new Error(
          'Нет доступа к созданию заметок. Текст сохранен в черновике.'
        );
      }

      if (hasFiles && !canAttachFiles) {
        throw new Error(
          'С этим доступом можно добавлять только текст. Уберите выбранные файлы.'
        );
      }

      // фото с телефона уменьшаются до отправки: быстрее грузятся и меньше места в очереди
      const smallImages = await shrinkImages(images);
      const totalBytes = [...audio, ...smallImages, ...documents].reduce(
        (total, file) => total + file.size,
        0
      );

      if (totalBytes > MAX_NOTE_BYTES) {
        throw new RangeError(
          `Файлы заметки вместе больше ${getFileSizeLabel(MAX_NOTE_BYTES)}: уберите часть или добавьте ещё одну заметку`
        );
      }

      noteIdRef.current ??= getNewRecordId();
      const recordId = noteIdRef.current;
      const addToQueue = (): Promise<NoteSendResult> =>
        queueNote({
          id: recordId,
          ...sharing,
          scope,
          author: me.id,
          text: text.trim(),
          images: smallImages,
          audio,
          documents,
        }).then(() => NoteSendResult.Queued);

      if (!navigator.onLine) {
        return addToQueue();
      }

      const initialProgress = hasFiles ? 0 : null;
      const onUploadProgress = hasFiles ? setProgress : undefined;
      setProgress(initialProgress);
      try {
        await createNote(
          pb,
          scope,
          me.id,
          {
            id: recordId,
            text,
            audio,
            images: smallImages,
            documents,
            ...sharing,
          },
          onUploadProgress
        );

        return NoteSendResult.Sent;
      } catch (error) {
        // как в очереди: уже на сервере - готово; сеть или сервер недоступны - в очередь
        const verdict = getSendVerdict(error);

        if (verdict === SendVerdict.Sent) {
          return NoteSendResult.Sent;
        }

        if (verdict === SendVerdict.Retry) {
          return addToQueue();
        }

        throw error;
      }
    },
    onSettled: () => {
      setProgress(null);
    },
    onSuccess: async (result) => {
      updateText('');
      setSharing(defaultSharing);
      writeDraft(sharingKey, '');
      updateAudio([]);
      setImages([]);
      setDocuments([]);

      if (result === NoteSendResult.Queued) {
        toast(
          'Заметка сохранена на устройстве и отправится, когда будет связь с сервером'
        );

        return;
      }

      await client.invalidateQueries({ queryKey: queryKeys.notes.all });
      // связь есть: заодно уходят заметки, ждавшие в очереди
      void flushOutbox(client);
    },
    onError: (error) => {
      if (error instanceof RangeError) {
        toast.error(error.message);

        return;
      }

      toast.error(
        getErrorText(
          error,
          'Заметка не добавлена: сервер не принял её или файлы'
        )
      );
    },
  });
  const isBusy = send.isPending;

  const handleSubmit = (event: SyntheticEvent): void => {
    event.preventDefault();
    const canSend =
      hasContent && !isBusy && !voice.isRecording && !isTranscribing;

    if (canSend) {
      send.mutate();
    }
  };

  const markup = useMarkupEditing(textRef, text, updateText);
  const people = useProjectPeople(scope.project, PeopleKind.Active);
  const mentions = useMentions({
    ref: textRef,
    value: text,
    setValue: updateText,
    people,
  });
  // панель оформления видна, пока курсор в поле или в нём есть текст; скрывается с задержкой,
  // чтобы нажатие на её кнопку успело сработать (на телефоне фокус уходит раньше нажатия)
  const [isFocused, setIsFocused] = useState(false);
  const blurTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  // снимок экрана вставляется прямо из буфера обмена; адрес поверх выделения - ссылка
  const onTextPaste = (event: ClipboardEvent<HTMLTextAreaElement>): void => {
    const files = Array.from(event.clipboardData.files).filter((file) =>
      file.type.startsWith(IMAGE_MIME_PREFIX)
    );

    if (files.length === 0) {
      markup.onPaste(event);

      return;
    }

    event.preventDefault();

    if (!canAttachFiles) {
      toast.error('С этим доступом можно добавлять только текст.');

      return;
    }

    setImages(
      pickFiles(files, images, MAX_IMAGE_FILES, MAX_IMAGE_BYTES, 'Картинки')
    );
  };
  const onFormFocus = (event: FocusEvent<HTMLFormElement>): void => {
    clearTimeout(blurTimerRef.current);
    // панель появляется только от курсора в поле: нажатие на "Файл" не
    // должно сдвигать кнопки
    const isTextFocused =
      event.target instanceof HTMLTextAreaElement &&
      event.target === textRef.current;

    if (isTextFocused) {
      setIsFocused(true);
    }
  };
  const onFormBlur = (): void => {
    blurTimerRef.current = setTimeout(() => {
      setIsFocused(false);
    }, TOOLBAR_HIDE_MS);
  };
  const onTextChange = (event: ChangeEvent<HTMLTextAreaElement>): void => {
    updateText(event.target.value);
  };
  const onTextKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (mentions.onKeyDown(event)) {
      return;
    }

    if (markup.onKeyDown(event)) {
      return;
    }

    const hasModifier = event.metaKey || event.ctrlKey;
    const isSubmitShortcut = event.key === SUBMIT_KEY && hasModifier;

    if (isSubmitShortcut) {
      handleSubmit(event);
    }
  };
  const onFilesAdd = (files: File[]): void => {
    if (!canAttachFiles) {
      return;
    }

    const findAccepted = (accept: string): File[] =>
      files.filter((file) => checkIsFileAccepted(file, accept));
    const newImages = findAccepted(NOTE_IMAGE_ACCEPT);
    const newAudio = findAccepted(NOTE_AUDIO_ACCEPT);
    const newDocuments = findAccepted(DOCUMENT_ACCEPT);
    const known = new Set([...newImages, ...newAudio, ...newDocuments]);
    const unknown = files.filter((file) => !known.has(file));

    if (unknown.length > 0) {
      toast.error(
        `Такие файлы не поддерживаются: ${unknown.map((file) => file.name).join(', ')}`
      );
    }

    if (newImages.length > 0) {
      setImages(
        pickFiles(
          newImages,
          images,
          MAX_IMAGE_FILES,
          MAX_IMAGE_BYTES,
          'Картинки'
        )
      );
    }

    if (newAudio.length > 0) {
      updateAudio(
        pickFiles(newAudio, audio, MAX_AUDIO_FILES, MAX_AUDIO_BYTES, 'Аудио')
      );
    }

    if (newDocuments.length > 0) {
      setDocuments(
        pickFiles(
          newDocuments,
          documents,
          MAX_DOCUMENT_FILES,
          MAX_DOCUMENT_BYTES,
          'Документы'
        )
      );
    }
  };
  const onFileInputChange = (event: ChangeEvent<HTMLInputElement>): void => {
    onFilesAdd(Array.from(event.target.files ?? []));
    event.target.value = '';
  };
  const onVoiceClick = (): void => {
    if (audio.length >= MAX_AUDIO_FILES) {
      toast.error(`Аудио: не больше ${MAX_AUDIO_FILES} в одной заметке`);

      return;
    }

    voice.onStart();
  };
  const onFileClick = (): void => {
    fileInputRef.current?.click();
  };

  const isUploading = progress !== null;
  const progressPercent = getPercent(progress ?? 0);
  const showUploadPercent = isBusy && isUploading;
  const uploadPercentLabel = `${progressPercent}%`;
  const submitLabel = showUploadPercent ? uploadPercentLabel : 'Добавить';
  const showToolbar = isFocused || text !== '';
  const formClassName = cn(GROUP, 'focus-within:ring-ring/60');
  const textareaId = `${fieldId}-text`;

  return {
    authorId,
    sharing,
    visibilityLabel,
    onVisibilitySave,
    canAttachFiles,
    canRecord: canAttachFiles && checkCanRecord(),
    voice,
    transcription,
    textRef,
    fileInputRef,
    textareaId,
    text,
    images,
    audio,
    documents,
    setImages,
    setAudio: updateAudio,
    setDocuments,
    isBusy,
    hasContent,
    isUploading,
    progressPercent,
    showToolbar,
    submitLabel,
    formClassName,
    mentionsMenu: mentions.menu,
    onMarkupAction: markup.onAction,
    onTextSelect: mentions.sync,
    handleSubmit,
    onFormFocus,
    onFormBlur,
    onTextChange,
    onTextPaste,
    onTextKeyDown,
    onFilesAdd,
    onFileInputChange,
    onFileClick,
    onVoiceClick,
  };
}
