import { ref, onMounted } from 'vue'; import { api } from '@/api';
export function useAdmin() { const me = ref(null); const lead = ref(false); onMounted(async () => { me.value = await api.me(); lead.value = !!me.value && me.value.role === 'LEAD'; }); return { me, lead }; }
export const inRange = (d, a, b) => { d = String(d || '').slice(0, 10); return (!a || d >= a) && (!b || d <= b); };
