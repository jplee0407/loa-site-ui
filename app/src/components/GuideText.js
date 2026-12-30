// 매뉴얼의 글 한 줄: **굵게** 표시만 바꿔 그린다. 글자는 Vue 가 안전하게 바꿔 넣는다
import { h } from 'vue';

const GuideText = ({ text }) => text.split('**').map((part, i) => (i % 2 ? h('b', part) : part));
GuideText.props = { text: { type: String, required: true } };
export default GuideText;
