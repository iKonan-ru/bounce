/** Пропсы переключателя загрузки файлов */
export interface UploadToggleProps {
  checked: boolean;
  disabled?: boolean;
  onCheckedChange: (checked: boolean) => void;
}
