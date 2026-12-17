import { toast } from 'sonner';

export async function copy(text: string, ok = 'Copiado') {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(ok);
  } catch {
    toast.error('No se pudo copiar');
  }
}

export async function share(text: string, url?: string) {
  if (navigator.share) {
    try {
      await navigator.share({ text, url });
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  await copy(url ? `${text} ${url}` : text, 'Copiado para compartir');
}

export const whatsapp = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;
