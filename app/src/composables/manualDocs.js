// 수기 발급 문서 내려받기 (FR-91): 한 부씩 PDF로 저장한다. 서버에서는 서버가 만든 PDF를 받는다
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

/** 견적서: 통합이면 1부. 예전에 물질별로 발급한 견적서는 물질마다 한 부씩 저장한다 @param {string} quoteNo @param {(done: number, all: number) => void} [onStep] */
export async function saveManualQuote(quoteNo, onStep) {
  const { snapshot } = await api.getManualQuote({ quote_no: quoteNo }),
    parts = quoteParts(snapshot);
  for (const [i, part] of parts.entries()) {
    if (onStep) onStep(i + 1, parts.length);
    const { name, blob } = usesServer()
      ? await downloadPdf('/admin/manual/quotes/' + quoteNo + '/pdf/' + (i + 1))
      : await drawQuote(part);
    saveBlob(blob, name);
  }
}

/** 신청서 한 부 @param {number} id */
export async function saveManualApplication(id) {
  const { name, blob } = usesServer()
    ? await downloadPdf('/admin/manual/applications/' + id + '/pdf')
    : await drawApplication(id);
  saveBlob(blob, name);
}
