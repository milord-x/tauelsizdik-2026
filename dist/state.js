export const STORAGE_KEY = 'tauelsizdik-2026-v1';
export const DEFAULT_TEAMS = ['Қыран', 'Тұлпар', 'Самғау'];
export const duration = index => index === 14 ? 45 : 30;
export function freshState(names = DEFAULT_TEAMS) {
  return { version: 1, screen: 'home', index: 0, teams: names.map((name, id) => ({ id, name: name.trim().slice(0, 24) })), answers: Array.from({ length: 15 }, () => ({ selected: null, revealed: false, winners: [] })), remaining: 30, paused: true };
}
export function scores(state) {
  return state.teams.map(team => ({ ...team, score: state.answers.filter(answer => answer.revealed && answer.winners.includes(team.id)).length }));
}
export function setAward(state, teamId) {
  const answer = state.answers[state.index];
  if (!answer.revealed || !state.teams.some(team => team.id === teamId)) return;
  answer.winners = answer.winners.includes(teamId) ? answer.winners.filter(id => id !== teamId) : [...answer.winners, teamId];
}
export function restoreState(raw) {
  try {
    const s = JSON.parse(raw);
    if (s?.version !== 1 || !['home', 'chapter', 'question', 'results'].includes(s.screen) || !Number.isInteger(s.index) || s.index < 0 || s.index > 14) return null;
    if (!Array.isArray(s.teams) || s.teams.length < 2 || s.teams.length > 4 || s.teams.some((t, i) => t.id !== i || typeof t.name !== 'string' || !t.name.trim() || t.name.length > 24)) return null;
    if (!Array.isArray(s.answers) || s.answers.length !== 15) return null;
    for (const [i, a] of s.answers.entries()) {
      if (!a || typeof a.revealed !== 'boolean' || !Array.isArray(a.winners) || a.winners.some(id => !s.teams.some(t => t.id === id)) || new Set(a.winners).size !== a.winners.length) return null;
      if (i === 14) {
        if (a.selected !== null && (!Array.isArray(a.selected) || a.selected.length !== 3 || [...a.selected].sort().join(',') !== '0,1,2')) return null;
      } else if (a.selected !== null && (!Number.isInteger(a.selected) || a.selected < 0 || a.selected > 3)) return null;
      if (!a.revealed && a.winners.length) return null;
    }
    if (!Number.isFinite(s.remaining) || s.remaining < 0 || s.remaining > duration(s.index)) return null;
    if (s.screen === 'results' && !s.answers.every(a => a.revealed)) return null;
    return { ...s, paused: true };
  } catch { return null; }
}
