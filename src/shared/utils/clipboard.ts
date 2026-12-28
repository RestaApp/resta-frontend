/**
 * Кладёт текст в буфер обмена. Вызывать из обработчика нажатия: без действия пользователя
 * браузер запись в буфер не разрешает.
 *
 * @returns false, если записать не удалось (запрет браузера, буфера обмена нет)
 */
export const copyToClipboard = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
