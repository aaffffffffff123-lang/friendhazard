// 본편 ↔ 실내 이동. 주소를 복사해도 판 정보가 딸려가지 않게 같은 탭에서 한 번만 건넨다.
const FHStage = (() => {
  const key = 'fh_link';
  const prefix = 'friendhazard:transfer:';
  const room = document.currentScript.dataset.room;

  function send(data) {
    const state = { v: 1, at: Date.now(), ...data };
    try {
      sessionStorage.setItem(key, JSON.stringify(state));
    } catch {
      // 저장소가 차단된 경우에도 주소에 진행 정보를 넣지 않는다. 이동 직후 탭 이름을 복구한다.
      window.name = prefix + JSON.stringify({ name: window.name, state });
    }
  }

  function take() {
    if (window.name.startsWith(prefix)) {
      const raw = window.name.slice(prefix.length);
      window.name = '';
      try {
        const transfer = JSON.parse(raw);
        window.name = transfer.name;
        return transfer.state;
      } catch { return null; }
    }
    try {
      const raw = sessionStorage.getItem(key);
      if (raw) sessionStorage.removeItem(key);
      return JSON.parse(raw);
    } catch { return null; }
  }

  function valid(state, ageLimit) {
    if (state?.v !== 1 || !Number.isFinite(state.at)) return false;
    const age = Date.now() - state.at;
    if (age < 0 || age >= ageLimit || !Number.isFinite(state.main?.playT) || !Array.isArray(state.main.allies)) return false;
    const main = state.main;
    const offset = p => Number.isFinite(p?.x) && Number.isFinite(p?.z);
    const lab = main.allies.length === 4 && offset(main.houseOffset) && offset(main.saunaOffset);
    if (!room) return state.dir === 'out' && (state.from === 'gosiwon' || state.from === 'jjimjil' || (state.from === 'esteem' && lab));
    if (room === 'esteem' && !lab) return false;
    if (state.dir !== 'in' || state.to !== room) return false;
    // 찜질방은 고시원을 나온 뒤 네 친구가 모두 합류했을 때만 열린다.
    return room !== 'jjimjil' || (state.main.houseOffset && state.main.allies.length === 4);
  }

  const pending = take();
  let entry = valid(pending, 120000) ? pending : null;
  if (room) {
    // 현재 실내 페이지를 새로고침한 경우에만 같은 입장 상태를 다시 쓴다.
    const saved = history.state?.fhRoom;
    if (!entry && valid(saved, 6 * 3600e3)) entry = saved;
    if (!entry) {
      document.documentElement.hidden = true;
      location.replace('./' + location.search);
    } else if (entry !== saved) {
      try { history.replaceState({ ...history.state, fhRoom: entry }, ''); } catch { /* 새로고침 복원만 생략 */ }
    }
  } else if (entry) {
    document.documentElement.classList.add('linkout');
  }
  return { entry, send };
})();
