// 수기 발급 문서 내려받기 (FR-91): 한 부면 PDF, 여러 부면 ZIP 하나. 서버에서는 서버가 만든 PDF를 한 부씩 받아 묶는다
import { api } from '@/api';
import { downloadPdf } from '@/api/rest';
import { usesServer } from '@/config';
import { pdfBlob } from '@/domain/docs';
import { docCompany, docFileName, quoteFirst } from '@/domain/format';
import { quoteParts } from '@/domain/manualQuote';
import { docsFor } from './docs';
import { saveBlob } from './file';

async function drawQuote(part) {
  const D = await docsFor(part),
    box = document.createElement('div');
  box.innerHTML = D.quoteDoc(part.items, part.no, part.kind);
  const page = box.firstElementChild;
  page.__paginate = t => D.paginateQuote(t);
  const name = docFileName('견적서', { co: docCompany(part), cas: quoteFirst(part).cas }, part.no);
  const blob = await pdfBlob(page, name);
  await api.logManualDownload({ target: '수기 견적서 ' + part.no });
  return { name, blob };
}
async function drawApplication(id) {
  const { doc_no, snapshot } = await api.getManualApplicationDoc({ manual_app_id: id }),
    D = await docsFor(snapshot),
    m = snapshot.products[0];
  const box = document.createElement('div');
  box.className = 'pdf-stage';
  box.innerHTML = D.fullApp(m, snapshot.st, doc_no);
  document.body.appendChild(box);
  const name = docFileName('참조권 구매신청서', { co: docCompany(snapshot), cas: m.cas }, doc_no);
  try {
    const blob = await pdfBlob(box.firstElementChild, name, true);
    await api.logManualDownload({ target: '수기 신청서 ' + doc_no });
    return { name, blob };
  } finally {
    box.remove();
  }
}

/** 한 부씩 만들어 저장한다 @param {(() => Promise<{name: string, blob: Blob}>)[]} makers @param {(done: number, all: number) => void} [onStep] */
async function saveAll(makers, zipName, onStep) {
  const files = [];
  for (const make of makers) {
    if (onStep) onStep(files.length + 1, makers.length);
    files.push(await make());
  }
  if (files.length === 1) {
    saveBlob(files[0].blob, files[0].name);
    return;
  }
  const { zipSync } = await import('fflate');
  const entries = await Promise.all(files.map(async f => [f.name, new Uint8Array(await f.blob.arrayBuffer())]));
  saveBlob(new Blob([zipSync(Object.fromEntries(entries), { level: 0 })], { type: 'application/zip' }), zipName);
}

/** 견적서: 통합이면 1부, 물질별이면 물질마다 1부 */
export async function saveManualQuote(quoteNo, onStep) {
  const { snapshot } = await api.getManualQuote({ quote_no: quoteNo });
  const makers = quoteParts(snapshot).map((part, i) =>
    usesServer() ? () => downloadPdf('/admin/manual/quotes/' + quoteNo + '/pdf/' + (i + 1)) : () => drawQuote(part)
  );
  await saveAll(makers, '견적서_' + quoteNo + '.zip', onStep);
}

/** 신청서 @param {number[]} ids @param {string} quoteNo ZIP 이름에 쓴다 */
export async function saveManualApplications(ids, quoteNo, onStep) {
  const makers = ids.map(id =>
    usesServer() ? () => downloadPdf('/admin/manual/applications/' + id + '/pdf') : () => drawApplication(id)
  );
  await saveAll(makers, '참조권 구매신청서_' + quoteNo + '.zip', onStep);
}
