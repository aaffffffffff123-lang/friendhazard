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
    // 건물은 골라서 들어갈 수 있다. 거리에 실제로 서 있던 건물로만 드나든다.
    const at = state.main.sites?.[room || state.from];
    if (!Number.isFinite(at?.x) || !Number.isFinite(at?.z)) return false;
    return room ? state.dir === 'in' && state.to === room : state.dir === 'out';
  }

  const pending = take();
  let entry = valid(pending, 30 * 60e3) ? pending : null;   // 느린 연결에서는 다음 화면이 몇 분 뒤에 열리기도 한다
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
