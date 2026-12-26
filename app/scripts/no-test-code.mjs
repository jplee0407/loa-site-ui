// 운영 빌드에서 테스트 전용 코드를 빼는 Vite 부품 (할 일 나13). vite.config.js 가 운영 주소(VITE_SITE_URL)가 있을 때만 쓴다
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const src = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');
const inSrc = p => path.join(src, p).replaceAll('\\', '/');
const EMPTY = inSrc('prod/noTestCode.js');
// 이 파일을 불러오면 대신 빈 껍데기를 준다
const REPLACED = [
  'api/testService.js',
  'router/testPages.js',
  'components/TestNote.vue',
  'components/MockBar.vue',
  'views/Todo.vue'
].map(inSrc);
// 운영 화면에 한 개도 섞이면 안 되는 파일. 섞이면 빌드를 멈춘다
const BANNED = ['api/service/', 'api/store/', 'api/secure/', 'views/DataConnect.vue'].map(inSrc);

export const noTestCode = () => ({
  name: 'loa-no-test-code',
  apply: 'build',
  enforce: 'pre',
  async resolveId(source, importer, options) {
    if (!importer) return null;
    const found = await this.resolve(source, importer, { ...options, skipSelf: true });
    return found && REPLACED.includes(found.id.replaceAll('\\', '/')) ? EMPTY : null;
  },
  buildEnd(error) {
    if (error) return;
    const mixed = [...this.getModuleIds()].filter(id => BANNED.some(b => id.replaceAll('\\', '/').startsWith(b)));
    if (mixed.length) this.error('운영 빌드에 테스트 전용 파일이 섞였습니다:\n' + mixed.join('\n'));
  }
});

/** 화면 틀에서 <TestNote>…</TestNote> 를 통째로 지운다. 숨기기만 하면 안의 글자(테스트 계정 등)가 파일에 남는다 */
export function stripTestNotes(node) {
  if (node.type !== 0) return; // 0 = 화면 틀의 맨 위
  const strip = parent => {
    parent.children = parent.children.filter(c => c.tag !== 'TestNote');
    parent.children.filter(c => Array.isArray(c.children)).forEach(strip);
  };
  strip(node);
}
