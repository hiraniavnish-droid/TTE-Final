const AGENT_COLORS = [
  'bg-indigo-500 text-white border-indigo-300',
  'bg-amber-500 text-white border-amber-300',
  'bg-emerald-500 text-white border-emerald-300',
  'bg-rose-500 text-white border-rose-300',
  'bg-sky-500 text-white border-sky-300',
  'bg-violet-500 text-white border-violet-300',
  'bg-orange-500 text-white border-orange-300',
  'bg-teal-500 text-white border-teal-300',
];
export const getAgentColor = (name: string | undefined | null): string => {
  if (!name) return AGENT_COLORS[0];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = ((hash << 5) - hash + name.charCodeAt(i)) >>> 0;
  }
  return AGENT_COLORS[hash % AGENT_COLORS.length];
};
