import type { ChangeEvent, FormEvent } from 'react';
import { useState } from 'react';
import { toast } from 'sonner';
import { getErrorText, queryKeys } from '@/shared/api';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createAiKey } from '../api/ai-connections';
import type { UseKeyFormResult } from '../types/ai-connections';

/** Новый ключ: название и сам ключ после создания */
export function useKeyForm(): UseKeyFormResult {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const create = useMutation({
    mutationFn: () => createAiKey(name.trim()),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.aiConnections }),
    onError: (error) => toast.error(getErrorText(error, 'Ключ не создан')),
  });
  const isSubmitDisabled = name.trim() === '' || create.isPending;

  const onNameChange = (event: ChangeEvent<HTMLInputElement>): void => {
    setName(event.target.value);
  };

  const onFormSubmit = (event: FormEvent): void => {
    event.preventDefault();

    if (!isSubmitDisabled) {
      create.mutate();
    }
  };

  return {
    name,
    key: create.data ?? '',
    isSubmitDisabled,
    onNameChange,
    onFormSubmit,
  };
}
