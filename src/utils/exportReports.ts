import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { AssessmentSession } from '../types';
import {
  computeOverallSummary,
  formatDistractorLabel,
} from './analytics';
import { CROWDING_LEVELS, FLANKER_TIERS } from '../data/stimuli';
import { VPS_DOMAIN_MAP } from '../data/vpsProtocol';

function csvCell(val: string | number | boolean | null | undefined): string {
  const s = val === null || val === undefined ? '' : String(val);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function downloadSessionCsv(session: AssessmentSession): void {
  const headers = [
    'PatientName',
    'Age',
    'RefractiveError',
    'TestDate',
    'TestModule',
    'ItemRef',
    'IsPractice',
    'Category_Level_Tier_Domain',
    'SubCategory',
    'ExpectedAnswer',
    'PatientAnswer',
    'Result',
    'ResponseTimeMs',
    'Details',
    'Timestamp',
  ];

  const rows: (string | number | boolean)[][] = [];
  const p = session.participant;

  session.crowdingResults.forEach((r) => {
    rows.push([
      p.patientName,
      p.age,
      p.refractiveError,
      p.testDate,
      'Visual Crowding',
      `VC-${r.trialNumber}`,
      r.isPractice ? 'Practice' : 'Scored',
      `Level ${r.level} (${CROWDING_LEVELS[r.level].label})`,
      `${r.totalLetters} letters / ${r.boldDecoys} bold decoys`,
      r.targetDirection,
      r.response,
      r.isCorrect ? 'RIGHT' : 'WRONG',
      r.responseTimeMs,
      `Flash ${r.flashMs}ms`,
      r.timestamp,
    ]);
  });

  session.flankerResults.forEach((r) => {
    rows.push([
      p.patientName,
      p.age,
      p.refractiveError,
      p.testDate,
      'Flanker Interference',
      `FL-${r.trialNumber}`,
      r.isPractice ? 'Practice' : 'Scored',
      `${FLANKER_TIERS[r.tier].label} (${FLANKER_TIERS[r.tier].gridLabel})`,
      r.congruency,
      r.targetDirection,
      r.response,
      r.isCorrect ? 'RIGHT' : 'WRONG',
      r.responseTimeMs,
      `Flankers: ${r.distractorSummary} / Flash ${r.flashMs}ms`,
      r.timestamp,
    ]);
  });

  session.vpsResults.forEach((r) => {
    rows.push([
      p.patientName,
      p.age,
      p.refractiveError,
      p.testDate,
      'Computerised VPS',
      r.itemId,
      r.isPractice ? 'Practice' : 'Scored',
      VPS_DOMAIN_MAP[r.domain].shortName,
      r.difficulty,
      `Opt ${r.correctOptionNumber} (${r.targetPattern})`,
      r.timedOut ? 'TIMEOUT' : `Opt ${r.selectedOptionNumber} (${r.selectedPattern})`,
      r.isCorrect ? 'RIGHT' : 'WRONG',
      r.responseTimeMs,
      r.isCorrect ? `Layout: ${r.targetLayout}` : formatDistractorLabel(r.distractorError),
      r.timestamp,
    ]);
  });

  const csvContent = [
    headers.map(csvCell).join(','),
    ...rows.map((row) => row.map(csvCell).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeName = (p.patientName || 'patient').replace(/[^a-zA-Z0-9_-]/g, '_');
  link.href = url;
  link.download = `OptoAssess_${safeName}_${p.testDate || 'session'}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

type DocWithAutoTable = jsPDF & { lastAutoTable?: { finalY: number } };

export function downloadClinicalPdf(
  session: AssessmentSession,
  scope: 'all' | 'crowding' | 'flanker' | 'vps' = 'all'
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' }) as DocWithAutoTable;
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const summary = computeOverallSummary(session);
  const p = session.participant;

  const titleSuffix =
    scope === 'all'
      ? 'Full Clinical Battery Report'
      : scope === 'crowding'
      ? 'Visual Crowding Test Report'
      : scope === 'flanker'
      ? 'Flanker Interference Test Report'
      : 'Computerised VPS Assessment Report';

  // Header Banner
  doc.setFillColor(15, 23, 42); // Slate 900
  doc.rect(0, 0, pageWidth, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('OptoAssess — Clinical Visual Assessment', margin, 11.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  doc.text(`${titleSuffix}  |  Target Population: Myopic Young Adults`, margin, 18.5);
  doc.text(`Generated: ${new Date().toLocaleString()}`, pageWidth - margin, 18.5, { align: 'right' });

  let cursorY = 33;

  // Participant Details Box
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, cursorY, pageWidth - margin * 2, 18, 2, 2, 'FD');

  doc.setTextColor(71, 85, 105);
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.text('PATIENT NAME', margin + 4, cursorY + 5.5);
  doc.text('AGE', margin + 52, cursorY + 5.5);
  doc.text('REFRACTIVE ERROR', margin + 78, cursorY + 5.5);
  doc.text('TEST DATE', margin + 138, cursorY + 5.5);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(p.patientName || 'Not Entered', margin + 4, cursorY + 12.5);
  doc.text(p.age ? `${p.age} yrs` : '—', margin + 52, cursorY + 12.5);
  doc.text(p.refractiveError || '—', margin + 78, cursorY + 12.5);
  doc.text(p.testDate || '—', margin + 138, cursorY + 12.5);

  cursorY += 24;

  // Combined Right vs Wrong Summary Strip
  const scopedItems =
    scope === 'all'
      ? summary.totalItems
      : scope === 'crowding'
      ? summary.vc.total
      : scope === 'flanker'
      ? summary.fl.total
      : summary.vps.total;
  const scopedRight =
    scope === 'all'
      ? summary.totalCorrect
      : scope === 'crowding'
      ? summary.vc.correct
      : scope === 'flanker'
      ? summary.fl.correct
      : summary.vps.correct;
  const scopedWrong = scopedItems - scopedRight;
  const scopedAcc =
    scopedItems > 0 ? `${((scopedRight / scopedItems) * 100).toFixed(1)}%` : '0.0%';
  const scopedRt =
    scope === 'all'
      ? summary.overallAvgRt
      : scope === 'crowding'
      ? summary.vc.avgRt
      : scope === 'flanker'
      ? summary.fl.avgRt
      : summary.vps.avgRt;

  const boxW = (pageWidth - margin * 2 - 12) / 5;
  const metrics = [
    { label: 'SCORED ITEMS', val: String(scopedItems), bg: [241, 245, 249], text: [15, 23, 42] },
    { label: 'RIGHT (CORRECT)', val: String(scopedRight), bg: [236, 253, 245], text: [4, 120, 87] },
    { label: 'WRONG (ERRORS)', val: String(scopedWrong), bg: [254, 242, 242], text: [185, 28, 28] },
    { label: 'ACCURACY', val: scopedAcc, bg: [239, 246, 255], text: [29, 78, 216] },
    { label: 'AVG RT', val: `${scopedRt} ms`, bg: [241, 245, 249], text: [15, 23, 42] },
  ];

  metrics.forEach((m, i) => {
    const x = margin + i * (boxW + 3);
    doc.setFillColor(m.bg[0], m.bg[1], m.bg[2]);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, cursorY, boxW, 17, 1.5, 1.5, 'FD');
    doc.setTextColor(71, 85, 105);
    doc.setFontSize(6.8);
    doc.setFont('helvetica', 'bold');
    doc.text(m.label, x + 3, cursorY + 5.5);
    doc.setTextColor(m.text[0], m.text[1], m.text[2]);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text(m.val, x + 3, cursorY + 13);
  });

  cursorY += 23;

  // Wrong Responses Quick-Reference Box
  const filteredWrong = summary.wrongItems.filter((w) => {
    if (scope === 'all') return true;
    if (scope === 'crowding') return w.test === 'Visual Crowding';
    if (scope === 'flanker') return w.test === 'Flanker Interference';
    return w.test === 'Computerised VPS';
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(153, 27, 27);
  doc.text(`Wrong Responses Quick-Reference (${filteredWrong.length} missed)`, margin, cursorY);
  cursorY += 3;

  if (filteredWrong.length === 0) {
    doc.setFillColor(236, 253, 245);
    doc.setDrawColor(167, 243, 208);
    doc.roundedRect(margin, cursorY, pageWidth - margin * 2, 10, 1.5, 1.5, 'FD');
    doc.setTextColor(4, 120, 87);
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'normal');
    doc.text(
      scopedItems === 0
        ? 'No scored trials recorded yet for this scope.'
        : 'Perfect accuracy — zero wrong responses recorded.',
      margin + 4,
      cursorY + 6.5
    );
    cursorY += 16;
  } else {
    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin },
      head: [['Test', 'Item', 'Level / Tier / Domain', 'Expected', 'Patient Answer', 'RT', 'Error Detail']],
      body: filteredWrong.map((w) => [
        w.test,
        w.itemRef,
        w.category,
        w.expected,
        w.patientAnswer,
        `${w.responseTimeMs} ms`,
        w.detail,
      ]),
      styles: { fontSize: 7.5, cellPadding: 2.2, textColor: [30, 41, 59] },
      headStyles: { fillColor: [185, 28, 28], textColor: [255, 255, 255], fontStyle: 'bold' },
      bodyStyles: { fillColor: [254, 242, 242] },
      alternateRowStyles: { fillColor: [255, 247, 247] },
      columnStyles: {
        4: { fontStyle: 'bold', textColor: [185, 28, 28] },
        5: { halign: 'right' },
      },
    });
    cursorY = (doc.lastAutoTable?.finalY ?? cursorY) + 8;
  }

  // Color-coded item-by-item styling helper
  const didParseRightWrongCell = (colIdx: number) => (data: any) => {
    if (data.section === 'body') {
      const status = String(data.row.raw[colIdx] ?? '');
      if (status === 'WRONG') {
        data.cell.styles.fillColor = [254, 242, 242];
        if (data.column.index === colIdx) {
          data.cell.styles.textColor = [185, 28, 28];
          data.cell.styles.fontStyle = 'bold';
        }
      } else if (status === 'RIGHT' && data.column.index === colIdx) {
        data.cell.styles.textColor = [4, 120, 87];
        data.cell.styles.fontStyle = 'bold';
      }
    }
  };

  // --- SECTION 1: VISUAL CROWDING ---
  if ((scope === 'all' || scope === 'crowding') && summary.vc.total > 0) {
    if (cursorY > 240) {
      doc.addPage();
      cursorY = 16;
    }
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.text('1. Visual Crowding Test (VC) — Level-Wise Summary', margin, cursorY);
    cursorY += 3;

    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin },
      head: [['Level', 'Difficulty', 'Letters', 'Flash (ms)', 'Trials', 'Right', 'Wrong', 'Accuracy', 'Avg RT']],
      body: summary.vc.levels.map((l) => [
        `L${l.level}`,
        l.label,
        String(l.totalLetters),
        String(l.flashMs),
        String(l.total),
        String(l.correct),
        String(l.incorrect),
        l.total > 0 ? `${l.accuracy.toFixed(1)}%` : '—',
        l.total > 0 ? `${l.avgRt} ms` : '—',
      ]),
      styles: { fontSize: 8, cellPadding: 2.3 },
      headStyles: { fillColor: [30, 58, 138], textColor: [255, 255, 255] },
    });
    cursorY = (doc.lastAutoTable?.finalY ?? cursorY) + 6;

    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'bold');
    doc.text('Visual Crowding — Item-by-Item Right / Wrong Log', margin, cursorY);
    cursorY += 2.5;

    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin },
      head: [['#', 'Level', 'Expected (E)', 'Patient Answer', 'Result', 'RT (ms)', 'Flash']],
      body: summary.vc.scored.map((r) => [
        `VC #${r.trialNumber}`,
        `L${r.level} (${CROWDING_LEVELS[r.level].label})`,
        r.targetDirection,
        r.response,
        r.isCorrect ? 'RIGHT' : 'WRONG',
        String(r.responseTimeMs),
        `${r.flashMs} ms`,
      ]),
      styles: { fontSize: 7.5, cellPadding: 2 },
      headStyles: { fillColor: [51, 65, 85], textColor: [255, 255, 255] },
      didParseCell: didParseRightWrongCell(4),
    });
    cursorY = (doc.lastAutoTable?.finalY ?? cursorY) + 9;
  }

  // --- SECTION 2: FLANKER INTERFERENCE ---
  if ((scope === 'all' || scope === 'flanker') && summary.fl.total > 0) {
    if (cursorY > 235) {
      doc.addPage();
      cursorY = 16;
    }
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.text('2. Flanker Interference Test — Tier & Congruency Summary', margin, cursorY);
    cursorY += 3;

    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin },
      head: [['Tier', 'Matrix', 'Flash (ms)', 'Trials', 'Right', 'Wrong', 'Accuracy', 'Avg RT']],
      body: summary.fl.tiers.map((t) => [
        t.label,
        t.gridLabel,
        String(t.flashMs),
        String(t.total),
        String(t.correct),
        String(t.incorrect),
        t.total > 0 ? `${t.accuracy.toFixed(1)}%` : '—',
        t.total > 0 ? `${t.avgRt} ms` : '—',
      ]),
      styles: { fontSize: 8, cellPadding: 2.3 },
      headStyles: { fillColor: [30, 58, 138], textColor: [255, 255, 255] },
    });
    cursorY = (doc.lastAutoTable?.finalY ?? cursorY) + 4;

    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    doc.text(
      `Congruent: ${summary.fl.congruent.accuracy.toFixed(1)}% (${summary.fl.congruent.avgRt} ms)  |  Incongruent: ${summary.fl.incongruent.accuracy.toFixed(1)}% (${summary.fl.incongruent.avgRt} ms)  |  Interference Effect: ${summary.fl.interferenceEffectMs >= 0 ? '+' : ''}${summary.fl.interferenceEffectMs} ms`,
      margin,
      cursorY + 3
    );
    cursorY += 7.5;

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'bold');
    doc.text('Flanker Interference — Item-by-Item Right / Wrong Log', margin, cursorY);
    cursorY += 2.5;

    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin },
      head: [['#', 'Tier', 'Type', 'Expected', 'Patient Answer', 'Result', 'RT (ms)']],
      body: summary.fl.scored.map((r) => [
        `FL #${r.trialNumber}`,
        FLANKER_TIERS[r.tier].label,
        r.congruency === 'congruent' ? 'Congruent' : 'Incongruent',
        r.targetDirection,
        r.response,
        r.isCorrect ? 'RIGHT' : 'WRONG',
        String(r.responseTimeMs),
      ]),
      styles: { fontSize: 7.5, cellPadding: 2 },
      headStyles: { fillColor: [51, 65, 85], textColor: [255, 255, 255] },
      didParseCell: didParseRightWrongCell(5),
    });
    cursorY = (doc.lastAutoTable?.finalY ?? cursorY) + 9;
  }

  // --- SECTION 3: COMPUTERISED VPS ---
  if ((scope === 'all' || scope === 'vps') && summary.vps.total > 0) {
    if (cursorY > 225) {
      doc.addPage();
      cursorY = 16;
    }
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.text('3. Computerised VPS Assessment (48-Item) — Domain Psychometrics', margin, cursorY);
    cursorY += 3;

    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin },
      head: [['Domain', 'Right / Total', 'Easy', 'Moderate', 'Hard', 'Accuracy', 'Mean RT', 'Median RT']],
      body: summary.vps.domains.map((d) => [
        d.shortName,
        `${d.correct} / ${d.total}`,
        d.byDifficulty.easy.total > 0 ? `${d.byDifficulty.easy.correct}/${d.byDifficulty.easy.total}` : '—',
        d.byDifficulty.moderate.total > 0 ? `${d.byDifficulty.moderate.correct}/${d.byDifficulty.moderate.total}` : '—',
        d.byDifficulty.hard.total > 0 ? `${d.byDifficulty.hard.correct}/${d.byDifficulty.hard.total}` : '—',
        d.total > 0 ? `${d.accuracy.toFixed(1)}%` : '—',
        d.total > 0 ? `${d.avgRt} ms` : '—',
        d.total > 0 ? `${d.medRt} ms` : '—',
      ]),
      styles: { fontSize: 7.8, cellPadding: 2.2 },
      headStyles: { fillColor: [30, 58, 138], textColor: [255, 255, 255] },
    });
    cursorY = (doc.lastAutoTable?.finalY ?? cursorY) + 6;

    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'bold');
    doc.text('Computerised VPS — Item-by-Item Right / Wrong Log', margin, cursorY);
    cursorY += 2.5;

    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin },
      head: [['Item', 'Domain', 'Tier', 'Expected', 'Patient Answer', 'Result', 'RT (ms)', 'Error Type']],
      body: summary.vps.scored.map((r) => [
        r.itemId,
        VPS_DOMAIN_MAP[r.domain].shortName,
        r.difficulty.toUpperCase(),
        `Opt ${r.correctOptionNumber} (${r.targetPattern})`,
        r.timedOut ? 'TIMEOUT' : `Opt ${r.selectedOptionNumber} (${r.selectedPattern})`,
        r.isCorrect ? 'RIGHT' : 'WRONG',
        String(r.responseTimeMs),
        r.isCorrect ? '—' : formatDistractorLabel(r.distractorError),
      ]),
      styles: { fontSize: 7.1, cellPadding: 1.8 },
      headStyles: { fillColor: [51, 65, 85], textColor: [255, 255, 255] },
      didParseCell: didParseRightWrongCell(5),
    });
  }

  // Page numbering footer
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `OptoAssess Clinical Visual Assessment Prototype  ·  Patient: ${p.patientName || 'Unassigned'}`,
      margin,
      doc.internal.pageSize.getHeight() - 7
    );
    doc.text(
      `Page ${i} of ${totalPages}`,
      pageWidth - margin,
      doc.internal.pageSize.getHeight() - 7,
      { align: 'right' }
    );
  }

  const safeName = (p.patientName || 'patient').replace(/[^a-zA-Z0-9_-]/g, '_');
  const scopeTag = scope === 'all' ? 'Full_Report' : `${scope}_Report`;
  doc.save(`OptoAssess_${safeName}_${scopeTag}_${p.testDate || 'report'}.pdf`);
}
