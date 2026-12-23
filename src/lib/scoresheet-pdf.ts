import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import {
  buildScoresheetHtml,
  type ScoresheetPdfOptions,
} from '@/lib/scoresheet-html';

async function printHtmlOnWeb(html: string) {
  if (typeof document === 'undefined') return;

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const frameWindow = iframe.contentWindow;
  const frameDocument = frameWindow?.document;
  if (!frameWindow || !frameDocument) {
    iframe.remove();
    return;
  }

  frameDocument.open();
  frameDocument.write(html);
  frameDocument.close();

  await new Promise<void>((resolve) => {
    setTimeout(() => {
      frameWindow.focus();
      frameWindow.print();
      resolve();
    }, 200);
  });

  setTimeout(() => iframe.remove(), 1500);
}

export async function printScoresheet(options: ScoresheetPdfOptions = {}) {
  const html = buildScoresheetHtml(options);
  if (Platform.OS === 'web') {
    await printHtmlOnWeb(html);
    return;
  }
  await Print.printAsync({ html });
}

export async function downloadScoresheetPdf(options: ScoresheetPdfOptions = {}) {
  const html = buildScoresheetHtml(options);
  if (Platform.OS === 'web') {
    await printHtmlOnWeb(html);
    return null;
  }

  const { uri } = await Print.printToFileAsync({
    html,
    width: 595,
    height: 842,
  });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      UTI: 'com.adobe.pdf',
      mimeType: 'application/pdf',
      dialogTitle: 'Roll Ball scoresheet PDF',
    });
  }

  return uri;
}
