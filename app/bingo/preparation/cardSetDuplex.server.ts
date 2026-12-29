import { Duplex, PDFDocument, PrintScaling, rgb, StandardFonts } from 'pdf-lib';
import { mmToPt as pt } from './cardSetGeometry';
import { BingoPreparationError } from './policy';
import { createModernCardsPdf } from './pdfModern.server';
import { geometry } from './printFormats';
import { createReferenceCardsPdf } from './pdfReference.server';
import { cardSetDuplexSections } from './cardSetPresentation';
import type { CardSetPrintSection } from './cardSetPdf.server';

const width = 210;
const height = 297;
const half = height / 2;
const faceHeight = 127;
const wideFace = 176;
const ink = rgb(.13, .13, .13);

export async function imposeThemedNumericDuplex(sections: CardSetPrintSection[], title: string) {
  const pair = cardSetDuplexSections(sections.map(({section}) => section));
  if (!pair) throw new BingoPreparationError('Für A4-Duplex zwei gleich große Bestände mit Themen- und Zahlenkarten auswählen.');

  const pdf = await PDFDocument.create();
  pdf.setTitle(`${title} · A4-Duplex`);
  pdf.setSubject('DIN A4 · zwei A5-Karten je Bogen · 100 % · lange Kante');
  const preferences = pdf.catalog.getOrCreateViewerPreferences();
  preferences.setDuplex(Duplex.DuplexFlipLongEdge);
  preferences.setPrintScaling(PrintScaling.None);
  const font = await pdf.embedFont(StandardFonts.HelveticaBold);

  // The download is bounded in batches so the card renderer keeps its existing limits.
  const sides = [sections[pair.front], sections[pair.back]];
  for (let offset = 0; offset < sides[0].cards.length; offset += 120) {
    const faces = await Promise.all(sides.map(async ({section, cards}) => {
      const snapshot = section.snapshot;
      const batch = cards.slice(offset, offset + 120);
      const layout = snapshot.version === 4 ? snapshot.settings.layout : undefined;
      const cardWidth = layout?.compactTerms ? geometry(layout.format, layout.cardProfile).side * wideFace / faceHeight : undefined;
      const bytes = snapshot.version === 4
        ? await createReferenceCardsPdf(snapshot, batch, 'front', true, cardWidth)
        : await createModernCardsPdf(snapshot, batch, 'front', true);
      const source = await PDFDocument.load(bytes);
      return pdf.embedPages(source.getPages());
    }));
    for (let index = 0; index < faces[0].length; index += 2) {
      for (const [side, cards] of faces.entries()) {
        const page = pdf.addPage([pt(width), pt(height)]);
        // Portrait long-edge duplex mirrors the horizontal position, so centered
        // faces stay in top/top and bottom/bottom registration.
        for (const slot of [0, 1]) {
          const code = sides[side].cards[offset + index + slot].shortCode!;
          const bottom = slot === 0 ? half : 0;
          const face = cards[index + slot];
          const faceWidth = faceHeight * face.width / face.height;
          page.drawPage(face, {
            x: pt((width - faceWidth) / 2),
            y: pt(bottom + 13),
            width: pt(faceWidth),
            height: pt(faceHeight),
          });
          const size = 14;
          page.drawText(code, {
            x: (pt(width) - font.widthOfTextAtSize(code, size)) / 2,
            y: pt(bottom + 7),
            size,
            font,
            color: ink,
          });
        }
        page.drawLine({
          start: { x: pt(5), y: pt(half) },
          end: { x: pt(width - 5), y: pt(half) },
          thickness: .7,
          color: ink,
          dashArray: [pt(3), pt(1.5)],
        });
      }
    }
  }
  const bytes = await pdf.save();
  if (bytes.length > 20 * 1024 * 1024) throw new BingoPreparationError('Das A4-Duplex-PDF überschreitet 20 MB.');
  return bytes;
}
