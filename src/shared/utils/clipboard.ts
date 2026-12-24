/** Скопировать текст: false - браузер не дал доступа к буферу обмена */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);

    return true;
  } catch (error) {
    console.error(error);

    return false;
  }
}
