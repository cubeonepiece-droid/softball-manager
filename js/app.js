// app.js - Vue 3 アプリ本体
;(function () {
const { createApp, ref, computed, reactive, onMounted, watch, nextTick } = Vue;

// ── 定数 ──────────────────────────────────────────
const POSITIONS = [
  { code: 'P',  label: 'ピッチャー' },
  { code: 'C',  label: 'キャッチャー' },
  { code: '1B', label: 'ファースト' },
  { code: '2B', label: 'セカンド' },
  { code: '3B', label: 'サード' },
  { code: 'SS', label: 'ショート' },
  { code: 'LF', label: 'レフト' },
  { code: 'CF', label: 'センター' },
  { code: 'RF', label: 'ライト' },
];
const GRADES = [1, 2, 3, 4, 5, 6];
const MEMBER_TYPES = [
  { code: 'player', label: '選手',         color: 'indigo' },
  { code: 'parent', label: '保護者',       color: 'green'  },
  { code: 'coach',  label: '監督・コーチ', color: 'amber'  },
];
function memberTypeLabel(code) {
  return MEMBER_TYPES.find(t => t.code === code)?.label || '選手';
}
function positionLabel(code) {
  return POSITIONS.find(p => p.code === code)?.label || code || '';
}

const EVENT_TYPES = [
  { code: 'practice',   label: '練習',     color: 'green'  },
  { code: 'scrimmage',  label: '練習試合', color: 'blue'   },
  { code: 'joint',      label: '合同練習', color: 'teal'   },
  { code: 'game',       label: '大会',     color: 'indigo' },
  { code: 'social',     label: 'イベント', color: 'pink'   },
  { code: 'holiday',    label: '休み',     color: 'gray'   },
];
const GAME_TYPES     = ['game', 'tournament', 'scrimmage']; // tournament kept for legacy data
const PRACTICE_TYPES = ['practice', 'joint'];
const SOCIAL_TYPES   = ['social'];
const MAP_TYPES      = ['game', 'tournament', 'scrimmage', 'joint', 'social']; // types that show Google Maps
const TOD_TYPES      = ['game', 'tournament', 'scrimmage', 'joint', 'practice']; // types with time-of-day tag
function isGameType(type)   { return GAME_TYPES.includes(type); }
function isSocialType(type) { return SOCIAL_TYPES.includes(type); }
function hasMapLink(type)   { return MAP_TYPES.includes(type); }
function hasTimeOfDay(type) { return TOD_TYPES.includes(type); }
function timeOfDayOpts(type) {
  const p = type === 'practice';
  return [
    { value: 'allday',    label: p ? '一日練習' : '一日' },
    { value: 'morning',   label: p ? '午前練習' : '午前' },
    { value: 'afternoon', label: p ? '午後練習' : '午後' },
  ];
}
function timeOfDayLabel(type, val) {
  return (timeOfDayOpts(type).find(o => o.value === val) || {}).label || '';
}
function googleMapsUrl(location) {
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(location);
}
function eventTypeLabel(type) {
  if (type === 'tournament') return '大会'; // legacy
  return EVENT_TYPES.find(t => t.code === type)?.label || type;
}
function memberShortName(m) { return m ? (m.shortName || m.name || '') : ''; }
function memberFullName(m)  { return m ? (m.name || '') : ''; }

const FIELD_POSITIONS = [
  { code: 'CF', label: 'センター',     x: 160, y:  34 },
  { code: 'LF', label: 'レフト',       x:  68, y:  70 },
  { code: 'RF', label: 'ライト',       x: 252, y:  70 },
  { code: 'SS', label: 'ショート',     x: 120, y: 112 },
  { code: '2B', label: 'セカンド',     x: 200, y: 112 },
  { code: '3B', label: 'サード',       x:  86, y: 162 },
  { code: '1B', label: 'ファースト',   x: 234, y: 162 },
  { code: 'P',  label: 'ピッチャー',   x: 160, y: 152 },
  { code: 'C',  label: 'キャッチャー', x: 160, y: 220 },
];

const AT_BAT_RESULTS = [
  { code: 'H',   label: 'H',   sub: 'ヒット',   color: 'green'  },
  { code: '2B',  label: '2B',  sub: '二塁打',   color: 'green'  },
  { code: '3B',  label: '3B',  sub: '三塁打',   color: 'green'  },
  { code: 'HR',  label: 'HR',  sub: 'ホームラン', color: 'yellow' },
  { code: 'BB',  label: 'BB',  sub: '四球',     color: 'blue'   },
  { code: 'HBP', label: 'HBP', sub: '死球',     color: 'blue'   },
  { code: 'K',   label: 'K',   sub: '三振',     color: 'red'    },
  { code: 'KL',  label: 'KL',  sub: '見逃三振', color: 'red'    },
  { code: 'GO',  label: 'GO',  sub: 'ゴロ',     color: 'gray'   },
  { code: 'FO',  label: 'FO',  sub: 'フライ',   color: 'gray'   },
  { code: 'LO',  label: 'LO',  sub: 'ライナー', color: 'gray'   },
  { code: 'SAC', label: '犠',  sub: '犠打',     color: 'purple' },
  { code: 'SF',  label: '犠飛', sub: '犠牲フライ', color: 'purple' },
  { code: 'E',   label: 'E',   sub: 'エラー',   color: 'orange' },
  { code: 'FC',  label: 'FC',  sub: 'フィルダースチョイス', color: 'orange' },
  { code: 'DP',  label: 'DP',  sub: 'ダブルプレー', color: 'red' },
];

function abResultColor(code) {
  const r = AT_BAT_RESULTS.find(x => x.code === code);
  if (!r) return 'bg-gray-100 text-gray-600';
  const map = { green: 'bg-green-100 text-green-700', yellow: 'bg-yellow-100 text-yellow-700', blue: 'bg-blue-100 text-blue-700', red: 'bg-red-100 text-red-600', gray: 'bg-gray-100 text-gray-600', purple: 'bg-purple-100 text-purple-700', orange: 'bg-orange-100 text-orange-700' };
  return map[r.color] || 'bg-gray-100 text-gray-600';
}

function posLabel(code) {
  const p = POSITIONS.find(p => p.code === code);
  return p ? p.label : code;
}

function totalScore(arr) { return arr ? arr.reduce((a, b) => a + (Number(b) || 0), 0) : 0; }

function navigate(hash) { location.hash = hash; }

function sortedEvents(events) {
  return [...events].sort((a, b) => (a.date + a.time) < (b.date + b.time) ? -1 : 1);
}

// ── ダッシュボード ──────────────────────────────
const Dashboard = {
  setup() {
    const upcoming = computed(() =>
      sortedEvents(store.events)
        .filter(e => e.date >= new Date().toISOString().slice(0, 10))
        .slice(0, 5)
    );
    const recent = computed(() =>
      sortedEvents(store.gameEvents)
        .filter(e => e.result)
        .reverse()
        .slice(0, 5)
    );
    const rec = computed(() => {
      const today = new Date().toISOString().slice(0, 10);
      const [y, m] = today.split('-').map(Number);
      const currentFY = m >= 4 ? y : y - 1;
      const games = store.gameEvents.filter(e => {
        if (!e.date || !e.result) return false;
        const [ey, em] = e.date.split('-').map(Number);
        return (em >= 4 ? ey : ey - 1) === currentFY;
      });
      return {
        wins:   games.filter(e => e.result === 'win').length,
        losses: games.filter(e => e.result === 'lose').length,
        draws:  games.filter(e => e.result === 'draw').length,
        total:  games.length,
      };
    });
    return { upcoming, recent, rec, store, navigate, totalScore };
  },
  template: `
<div class="max-w-2xl mx-auto px-4 py-6 space-y-6">
  <div class="flex items-center justify-between">
    <h1 class="text-2xl font-bold text-indigo-700">⚾ {{ store.teamName }}</h1>
    <button @click="editTeamName" class="text-sm text-gray-500 underline">チーム名変更</button>
  </div>

  <!-- 戦績サマリー -->
  <div class="bg-white rounded-2xl shadow p-5">
    <h2 class="text-sm font-semibold text-gray-500 mb-3">今シーズン戦績</h2>
    <div class="flex gap-6 text-center">
      <div><p class="text-3xl font-bold text-green-600">{{ rec.wins }}</p><p class="text-xs text-gray-500">勝</p></div>
      <div><p class="text-3xl font-bold text-red-500">{{ rec.losses }}</p><p class="text-xs text-gray-500">敗</p></div>
      <div><p class="text-3xl font-bold text-gray-500">{{ rec.draws }}</p><p class="text-xs text-gray-500">分</p></div>
      <div><p class="text-3xl font-bold text-indigo-600">{{ rec.total }}</p><p class="text-xs text-gray-500">試合</p></div>
    </div>
  </div>

  <!-- 直近の試合結果 -->
  <div class="bg-white rounded-2xl shadow p-5">
    <h2 class="text-sm font-semibold text-gray-500 mb-3">直近の試合結果</h2>
    <div v-if="recent.length === 0" class="text-sm text-gray-400 text-center py-4">試合結果はまだありません</div>
    <div v-for="ev in recent" :key="ev.id" class="flex items-center justify-between py-2 border-b last:border-0">
      <div>
        <span :class="ev.result==='win'?'text-green-600':ev.result==='lose'?'text-red-500':'text-gray-500'" class="font-bold mr-2">
          {{ ev.result==='win'?'勝':ev.result==='lose'?'敗':'分' }}
        </span>
        <span class="text-sm">{{ ev.date }} vs {{ ev.opponent || '相手未定' }}</span>
      </div>
      <span class="text-sm font-mono">{{ totalScore(ev.score.us) }} - {{ totalScore(ev.score.them) }}</span>
    </div>
  </div>

  <!-- 今後の日程 -->
  <div class="bg-white rounded-2xl shadow p-5">
    <h2 class="text-sm font-semibold text-gray-500 mb-3">今後の予定</h2>
    <div v-if="upcoming.length === 0" class="text-sm text-gray-400 text-center py-4">予定はありません</div>
    <div v-for="ev in upcoming" :key="ev.id"
         @click="navigate('#/events/' + ev.id)"
         class="flex items-center gap-3 py-2 border-b last:border-0 cursor-pointer hover:bg-gray-50 rounded">
      <span class="text-xs px-2 py-1 rounded-full font-semibold"
            :class="['game','tournament','scrimmage'].includes(ev.type)?'bg-indigo-100 text-indigo-700':ev.type==='social'?'bg-pink-100 text-pink-700':ev.type==='holiday'?'bg-gray-200 text-gray-500':'bg-green-100 text-green-700'">
        {{ {'game':'大会','tournament':'大会','scrimmage':'練習試合','practice':'練習','joint':'合同練習','social':'イベント','holiday':'休み'}[ev.type]||'練習' }}
      </span>
      <div>
        <p class="text-sm font-medium">{{ ev.date }} {{ ev.time }}</p>
        <p class="text-xs text-gray-500">{{ ev.type==='game'? ((ev.tournamentName ? ev.tournamentName + ' ' : '') + (ev.opponent||'相手未定')) : (ev.location||'場所未定') }}</p>
      </div>
    </div>
  </div>

  <!-- クイックアクション -->
  <div class="grid grid-cols-2 gap-3">
    <button @click="navigate('#/schedule')"
            class="bg-indigo-600 text-white rounded-xl py-3 font-semibold hover:bg-indigo-700">
      📅 日程を追加
    </button>
    <button @click="navigate('#/members')"
            class="bg-white border border-indigo-300 text-indigo-700 rounded-xl py-3 font-semibold hover:bg-indigo-50">
      👥 メンバー管理
    </button>
  </div>
</div>
  `,
  methods: {
    editTeamName() {
      const name = prompt('チーム名を入力', store.teamName);
      if (name !== null && name.trim()) { store.teamName = name.trim(); store.save(); }
    }
  }
};

// ── メンバー管理 ────────────────────────────────
const Members = {
  setup() {
    const modal = ref(false);
    const editing = ref(null);
    const filterType = ref('all');
    const form = reactive({ type: 'player', shortName: '', name: '', grade: 1, number: '', positions: [], joinDate: '', photo: '', captain: false, viceCaptain: false, notes: '' });

    function openAdd() {
      editing.value = null;
      Object.assign(form, { type: 'player', shortName: '', name: '', grade: 1, number: '', positions: [], joinDate: '', photo: '', captain: false, viceCaptain: false, notes: '' });
      modal.value = true;
    }
    function openEdit(m) {
      editing.value = m.id;
      Object.assign(form, { type: m.type||'player', shortName: m.shortName||'', name: m.name||'', grade: m.grade||1, number: m.number||'', positions: [...(m.positions||[])], joinDate: m.joinDate||'', photo: m.photo||'', captain: m.captain||false, viceCaptain: m.viceCaptain||false, notes: m.notes||'' });
      modal.value = true;
    }
    function save() {
      if (!form.name.trim()) return alert('フルネームを入力してください');
      const data = { type: form.type, name: form.name.trim(), shortName: form.shortName.trim(), grade: form.type==='player'?Number(form.grade):null, number: form.type==='player'?form.number:'', positions: form.type==='player'?[...form.positions]:[], joinDate: form.joinDate, photo: form.photo, captain: form.type==='player'?form.captain:false, viceCaptain: form.type==='player'?form.viceCaptain:false, notes: form.notes };
      if (editing.value) store.updateMember(editing.value, data);
      else store.addMember(data);
      modal.value = false;
    }
    function del(m) {
      if (confirm(`「${m.name}」を削除しますか？`)) store.deleteMember(m.id);
    }
    function togglePos(code) {
      const i = form.positions.indexOf(code);
      if (i === -1) form.positions.push(code);
      else form.positions.splice(i, 1);
    }
    function onPhotoSelect(e) {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = ev => { form.photo = ev.target.result; };
      reader.readAsDataURL(file);
    }
    function removePhoto() { form.photo = ''; }

    const filtered = computed(() => {
      const ms = filterType.value === 'all' ? store.members : store.members.filter(m => (m.type||'player') === filterType.value);
      const typeOrder = { player: 0, coach: 1, parent: 2 };
      return [...ms].sort((a, b) => {
        // キャプテン・副キャプテンを最上位に
        const capA = a.captain ? 0 : a.viceCaptain ? 1 : 2;
        const capB = b.captain ? 0 : b.viceCaptain ? 1 : 2;
        if (capA !== capB) return capA - capB;
        const ta = typeOrder[a.type||'player'] ?? 9, tb = typeOrder[b.type||'player'] ?? 9;
        if (ta !== tb) return ta - tb;
        const gradeDiff = (b.grade||0) - (a.grade||0); // 6年→1年の降順
        if (gradeDiff !== 0) return gradeDiff;
        const ja = a.joinDate||'9999', jb = b.joinDate||'9999';
        if (ja !== jb) return ja < jb ? -1 : 1;
        return (Number(a.number)||999) - (Number(b.number)||999);
      });
    });

    const typeColors = { player: 'indigo', parent: 'green', coach: 'amber' };
    function typeBadgeClass(type) {
      const c = typeColors[type||'player'] || 'indigo';
      return `bg-${c}-100 text-${c}-700`;
    }

    return { modal, form, editing, filterType, filtered, openAdd, openEdit, save, del, togglePos, onPhotoSelect, removePhoto, POSITIONS, GRADES, MEMBER_TYPES, store, posLabel, memberTypeLabel, typeBadgeClass, memberShortName };
  },
  template: `
<div class="max-w-2xl mx-auto px-4 py-6">
  <div class="flex items-center justify-between mb-4">
    <h1 class="text-xl font-bold text-gray-800">👥 メンバー管理</h1>
    <button @click="openAdd" class="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-indigo-700">+ 追加</button>
  </div>

  <!-- 種別フィルター -->
  <div class="flex gap-2 mb-4 flex-wrap">
    <button @click="filterType='all'" :class="filterType==='all'?'bg-indigo-600 text-white':'bg-white text-gray-600 border'"
            class="px-3 py-1 rounded-full text-sm font-medium">全員</button>
    <button v-for="t in MEMBER_TYPES" :key="t.code"
            @click="filterType=t.code"
            :class="filterType===t.code?'bg-indigo-600 text-white':'bg-white text-gray-600 border'"
            class="px-3 py-1 rounded-full text-sm font-medium">{{ t.label }}</button>
  </div>

  <div v-if="filtered.length === 0" class="text-center py-12 text-gray-400">
    <p class="text-4xl mb-2">👤</p>
    <p>メンバーがいません</p>
  </div>

  <!-- メンバーカード -->
  <div class="grid gap-3">
    <div v-for="m in filtered" :key="m.id"
         class="bg-white rounded-xl shadow p-4 flex items-center gap-4">
      <!-- 写真 or プレースホルダー -->
      <div class="flex-shrink-0">
        <img v-if="m.photo" :src="m.photo" class="w-14 h-14 rounded-full object-cover border-2 border-indigo-200">
        <div v-else class="w-14 h-14 rounded-full bg-indigo-100 flex items-center justify-center font-bold text-indigo-700 text-lg">
          {{ m.number || memberShortName(m)[0] || '?' }}
        </div>
      </div>
      <div class="flex-1 min-w-0">
        <p class="font-semibold text-gray-900 flex items-center gap-2 flex-wrap">
          {{ memberShortName(m) }}
          <span v-if="m.captain" class="text-xs px-2 py-0.5 rounded-full font-bold bg-yellow-400 text-yellow-900">👑 キャプテン</span>
          <span v-if="m.viceCaptain" class="text-xs px-2 py-0.5 rounded-full font-bold bg-yellow-200 text-yellow-800">👑 副キャプテン</span>
          <span :class="typeBadgeClass(m.type)" class="text-xs px-2 py-0.5 rounded-full font-medium">{{ memberTypeLabel(m.type||'player') }}</span>
          <span v-if="m.type==='player'||!m.type" class="text-xs text-gray-500">{{ m.grade }}年生</span>
          <span v-if="m.number" class="text-xs text-gray-400">#{{ m.number }}</span>
        </p>
        <p v-if="m.shortName && m.shortName !== m.name" class="text-xs text-gray-400 mt-0.5">{{ m.name }}</p>
        <p v-if="m.type==='player'||!m.type" class="text-xs text-gray-500 mt-1">{{ (m.positions||[]).map(p=>posLabel(p)).join(' / ') || '守備位置未設定' }}</p>
        <p v-if="m.joinDate" class="text-xs text-gray-400 mt-0.5">入部: {{ m.joinDate }}</p>
        <p v-if="m.notes" class="text-xs text-gray-400 mt-0.5">{{ m.notes }}</p>
      </div>
      <div class="flex gap-2">
        <button @click="openEdit(m)" class="text-indigo-500 hover:text-indigo-700 text-sm">編集</button>
        <button @click="del(m)" class="text-red-400 hover:text-red-600 text-sm">削除</button>
      </div>
    </div>
  </div>

  <p class="text-center text-xs text-gray-400 mt-4">{{ store.members.length }}名登録</p>

  <!-- モーダル -->
  <div v-if="modal" class="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4">
    <div class="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 max-h-[90vh] overflow-y-auto">
      <h2 class="text-lg font-bold mb-4">{{ editing ? 'メンバー編集' : 'メンバー追加' }}</h2>
      <div class="space-y-4">
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-2">種別</label>
          <div class="flex gap-2 flex-wrap">
            <button v-for="t in MEMBER_TYPES" :key="t.code"
                    @click="form.type=t.code"
                    :class="form.type===t.code?'bg-indigo-600 text-white':'bg-gray-100 text-gray-700'"
                    class="px-4 py-1.5 rounded-lg text-sm font-medium">{{ t.label }}</button>
          </div>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">フルネーム <span class="text-red-500">*</span></label>
          <input v-model="form.name" class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400" placeholder="山田 太郎">
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">登録名称 <span class="text-xs text-gray-400">（打順表・フィールドに表示）</span></label>
          <input v-model="form.shortName" class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400" placeholder="太郎（省略時はフルネームを使用）">
        </div>
        <template v-if="form.type==='player'">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-2">役割</label>
            <div class="flex gap-3">
              <label class="flex items-center gap-2 cursor-pointer select-none">
                <input type="checkbox" v-model="form.captain" @change="form.captain && (form.viceCaptain=false)" class="accent-yellow-500 w-4 h-4">
                <span class="text-sm font-medium">👑 キャプテン</span>
              </label>
              <label class="flex items-center gap-2 cursor-pointer select-none">
                <input type="checkbox" v-model="form.viceCaptain" @change="form.viceCaptain && (form.captain=false)" class="accent-yellow-500 w-4 h-4">
                <span class="text-sm font-medium">👑 副キャプテン</span>
              </label>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">学年</label>
              <select v-model="form.grade" class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400">
                <option v-for="g in GRADES" :key="g" :value="g">{{ g }}年生</option>
              </select>
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">背番号</label>
              <input v-model="form.number" type="number" class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400" placeholder="7">
            </div>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-2">守備位置（複数可）</label>
            <div class="flex flex-wrap gap-2">
              <button v-for="p in POSITIONS" :key="p.code"
                      @click="togglePos(p.code)"
                      :class="form.positions.includes(p.code)?'bg-indigo-600 text-white':'bg-gray-100 text-gray-700'"
                      class="px-3 py-1 rounded-lg text-sm font-medium">{{ p.label }}</button>
            </div>
          </div>
        </template>
        <!-- 写真 -->
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-2">写真</label>
          <div class="flex items-center gap-4">
            <div class="flex-shrink-0">
              <img v-if="form.photo" :src="form.photo" class="w-16 h-16 rounded-full object-cover border-2 border-indigo-200">
              <div v-else class="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center text-gray-400 text-2xl border-2 border-dashed border-gray-300">👤</div>
            </div>
            <div class="flex flex-col gap-2">
              <label class="cursor-pointer bg-indigo-50 text-indigo-600 border border-indigo-300 px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-indigo-100">
                📷 写真を選択
                <input type="file" accept="image/*" class="hidden" @change="onPhotoSelect">
              </label>
              <button v-if="form.photo" @click="removePhoto" class="text-xs text-red-400 hover:text-red-600">削除</button>
            </div>
          </div>
        </div>
        <!-- 入部年月（選手のみ） -->
        <div v-if="form.type==='player'">
          <label class="block text-sm font-medium text-gray-700 mb-1">入部年月</label>
          <input v-model="form.joinDate" type="month" class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400">
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">メモ</label>
          <textarea v-model="form.notes" rows="2" class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400" placeholder="自由記入"></textarea>
        </div>
      </div>
      <div class="flex gap-3 mt-6">
        <button @click="modal=false" class="flex-1 border border-gray-300 text-gray-700 py-2 rounded-lg text-sm font-semibold hover:bg-gray-50">キャンセル</button>
        <button @click="save" class="flex-1 bg-indigo-600 text-white py-2 rounded-lg text-sm font-semibold hover:bg-indigo-700">保存</button>
      </div>
    </div>
  </div>
</div>
  `
};

// ── 日程管理 ────────────────────────────────────
const Schedule = {
  setup() {
    const today = new Date();
    const calYear  = ref(today.getFullYear());
    const calMonth = ref(today.getMonth()); // 0-indexed
    const modal = ref(false);
    const editing = ref(null);
    const form = reactive({
      type: 'practice', date: '', time: '08:00', opponent: '', tournamentName: '', location: '大東小学校', homeAway: 'home', innings: 3, timeOfDay: '', transport: '', rainCancelled: false, notes: ''
    });

    function prevMonth() {
      if (calMonth.value === 0) { calMonth.value = 11; calYear.value--; }
      else calMonth.value--;
    }
    function nextMonth() {
      if (calMonth.value === 11) { calMonth.value = 0; calYear.value++; }
      else calMonth.value++;
    }

    const calDays = computed(() => {
      const firstDay = new Date(calYear.value, calMonth.value, 1).getDay();
      const daysInMonth = new Date(calYear.value, calMonth.value + 1, 0).getDate();
      const days = [];
      for (let i = 0; i < firstDay; i++) days.push(null);
      for (let d = 1; d <= daysInMonth; d++) days.push(d);
      return days;
    });

    function dateStr(d) {
      return `${calYear.value}-${String(calMonth.value+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    }
    function eventsOnDay(d) {
      return store.events.filter(e => e.date === dateStr(d));
    }
    function isToday(d) { return dateStr(d) === today.toISOString().slice(0,10); }

    const monthEvents = computed(() =>
      sortedEvents(store.events.filter(e => {
        const [y, m] = (e.date||'').split('-').map(Number);
        return y === calYear.value && m === calMonth.value + 1;
      }))
    );

    function selectType(type) {
      form.type = type;
      if (PRACTICE_TYPES.includes(type) && !form.location) form.location = '大東小学校';
      if (GAME_TYPES.includes(type) && form.location === '大東小学校') form.location = '';
    }
    function openAdd(d) {
      editing.value = null;
      Object.assign(form, { type: 'practice', date: d ? dateStr(d) : '', time: '08:00', opponent: '', tournamentName: '', location: '大東小学校', homeAway: 'home', innings: 3, timeOfDay: '', transport: '', rainCancelled: false, notes: '' });
      modal.value = true;
    }
    function openEdit(ev) {
      editing.value = ev.id;
      // legacy tournament → game
      const type = ev.type === 'tournament' ? 'game' : (ev.type||'practice');
      Object.assign(form, { type, date: ev.date, time: ev.time||'', opponent: ev.opponent||'', tournamentName: ev.tournamentName||'', location: ev.location||'', homeAway: ev.homeAway||'home', innings: ev.innings||3, timeOfDay: ev.timeOfDay||'', transport: ev.transport||'', rainCancelled: ev.rainCancelled||false, notes: ev.notes||'' });
      modal.value = true;
    }
    function save() {
      if (!form.date) return alert('日付を選択してください');
      const data = { type: form.type, date: form.date, time: form.time, opponent: form.opponent, tournamentName: form.type === 'game' ? form.tournamentName : '', location: form.location, homeAway: form.homeAway, innings: Number(form.innings), timeOfDay: form.timeOfDay, transport: form.type !== 'practice' ? form.transport : '', rainCancelled: form.rainCancelled, notes: form.notes };
      if (editing.value) { store.updateEvent(editing.value, data); modal.value = false; }
      else {
        const id = store.addEvent(data);
        modal.value = false;
        if (isGameType(form.type)) navigate('#/events/' + id);
      }
    }
    function del(ev) {
      if (confirm(`「${ev.date} ${eventTypeLabel(ev.type)}」を削除しますか？`)) store.deleteEvent(ev.id);
    }
    function goEvent(ev) { navigate('#/events/' + ev.id); }
    function evTypeBadgeClass(type) {
      const code = type === 'tournament' ? 'game' : type; // legacy
      const t = EVENT_TYPES.find(x => x.code === code);
      if (!t) return 'bg-gray-100 text-gray-700';
      return `bg-${t.color}-100 text-${t.color}-700`;
    }

    return { calYear, calMonth, calDays, monthEvents, modal, form, editing, prevMonth, nextMonth, eventsOnDay, isToday, openAdd, openEdit, save, del, goEvent, navigate, EVENT_TYPES, isGameType, isSocialType, hasMapLink, hasTimeOfDay, timeOfDayOpts, timeOfDayLabel, googleMapsUrl, eventTypeLabel, selectType, evTypeBadgeClass };
  },
  template: `
<div class="max-w-2xl mx-auto px-4 py-6">
  <div class="flex items-center justify-between mb-4">
    <h1 class="text-xl font-bold text-gray-800">📅 日程管理</h1>
    <button @click="openAdd(null)" class="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-indigo-700">+ 追加</button>
  </div>

  <!-- カレンダー -->
  <div class="bg-white rounded-2xl shadow p-4 mb-4">
    <div class="flex items-center justify-between mb-3">
      <button @click="prevMonth" class="p-2 hover:bg-gray-100 rounded-lg">◀</button>
      <h2 class="font-bold text-gray-800">{{ calYear }}年 {{ calMonth+1 }}月</h2>
      <button @click="nextMonth" class="p-2 hover:bg-gray-100 rounded-lg">▶</button>
    </div>
    <div class="grid grid-cols-7 text-center text-xs text-gray-500 mb-1">
      <div class="text-red-400">日</div><div>月</div><div>火</div><div>水</div>
      <div>木</div><div>金</div><div class="text-blue-400">土</div>
    </div>
    <div class="grid grid-cols-7 gap-1">
      <div v-for="(d, i) in calDays" :key="i"
           :class="[d?'cursor-pointer hover:bg-indigo-50':'', isToday(d)?'bg-indigo-600 text-white rounded-full':'', i%7===0?'text-red-400':i%7===6?'text-blue-400':'']"
           @click="d && openAdd(d)"
           class="h-9 flex flex-col items-center justify-center rounded-lg relative text-sm">
        <span>{{ d }}</span>
        <div v-if="d && eventsOnDay(d).length" class="flex gap-0.5 mt-0.5">
          <span v-for="ev in eventsOnDay(d)" :key="ev.id"
                :class="['game','tournament','scrimmage'].includes(ev.type)?'bg-indigo-500':ev.type==='social'?'bg-pink-400':'bg-green-500'"
                class="w-1.5 h-1.5 rounded-full"></span>
        </div>
      </div>
    </div>
  </div>

  <!-- 月のイベント一覧 -->
  <div class="space-y-2">
    <div v-if="monthEvents.length===0" class="text-center py-8 text-gray-400">この月の予定はありません</div>
    <div v-for="ev in monthEvents" :key="ev.id"
         class="bg-white rounded-xl shadow p-4 flex items-center gap-3">
      <span :class="evTypeBadgeClass(ev.type)"
            class="text-xs px-2 py-1 rounded-full font-semibold flex-shrink-0">
        {{ eventTypeLabel(ev.type) }}
      </span>
      <div class="flex-1 min-w-0 cursor-pointer" @click="goEvent(ev)">
        <div class="flex items-center gap-1.5 flex-wrap">
          <p class="text-sm font-medium">{{ ev.date }} {{ ev.time }}</p>
          <span v-if="ev.timeOfDay" class="text-xs bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full font-medium">{{ timeOfDayLabel(ev.type, ev.timeOfDay) }}</span>
          <span v-if="ev.transport==='bicycle'" class="text-xs bg-sky-100 text-sky-700 px-1.5 py-0.5 rounded-full font-medium">🚲 自転車</span>
          <span v-if="ev.transport==='car'" class="text-xs bg-sky-100 text-sky-700 px-1.5 py-0.5 rounded-full font-medium">🚗 車</span>
          <span v-if="ev.transport==='train'" class="text-xs bg-sky-100 text-sky-700 px-1.5 py-0.5 rounded-full font-medium">🚃 電車</span>
          <span v-if="ev.rainCancelled" class="text-xs bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded-full font-medium">🌧 雨天中止</span>
        </div>
        <p class="text-xs text-gray-500 truncate">{{ isGameType(ev.type)?(ev.opponent||'相手未定')+(ev.location?' @ '+ev.location:'') : isSocialType(ev.type)?(ev.opponent||'イベント')+(ev.location?' @ '+ev.location:'') : (ev.location||'場所未定') }}</p>
        <a v-if="hasMapLink(ev.type) && ev.location" :href="googleMapsUrl(ev.location)" target="_blank" @click.stop
           class="text-xs text-blue-500 underline mt-0.5 inline-block">🗺 地図を開く</a>
        <p v-if="isGameType(ev.type) && ev.result" :class="ev.result==='win'?'text-green-600':ev.result==='lose'?'text-red-500':'text-gray-500'"
           class="text-xs font-semibold mt-0.5">
          {{ ev.result==='win'?'● 勝利':ev.result==='lose'?'● 敗戦':'● 引分' }}
        </p>
      </div>
      <div class="flex gap-2">
        <button @click="openEdit(ev)" class="text-indigo-500 hover:text-indigo-700 text-sm">編集</button>
        <button @click="del(ev)" class="text-red-400 hover:text-red-600 text-sm">削除</button>
      </div>
    </div>
  </div>

  <!-- モーダル -->
  <div v-if="modal" class="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4">
    <div class="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 max-h-[90vh] overflow-y-auto">
      <h2 class="text-lg font-bold mb-4">{{ editing ? '日程編集' : '日程追加' }}</h2>
      <div class="space-y-4">
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">種別</label>
          <div class="flex flex-wrap gap-2">
            <button v-for="et in EVENT_TYPES" :key="et.code"
                    @click="selectType(et.code)"
                    :class="form.type===et.code?'bg-indigo-600 text-white':'bg-gray-100 text-gray-700'"
                    class="px-3 py-1.5 rounded-lg text-sm font-medium">{{ et.label }}</button>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">日付 <span class="text-red-500">*</span></label>
            <input v-model="form.date" type="date" class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400">
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">時間</label>
            <input v-model="form.time" type="time" class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400">
          </div>
        </div>
        <div v-if="isSocialType(form.type)">
          <label class="block text-sm font-medium text-gray-700 mb-1">イベント名 <span class="text-red-500">*</span></label>
          <input v-model="form.opponent" class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400" placeholder="BBQ、卒団式、打ち上げ 等">
        </div>
        <div v-if="form.type==='game'">
          <label class="block text-sm font-medium text-gray-700 mb-1">大会名</label>
          <input v-model="form.tournamentName" class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400" placeholder="○○大会、○○カップ 等">
        </div>
        <div v-if="isGameType(form.type)">
          <label class="block text-sm font-medium text-gray-700 mb-1">相手チーム</label>
          <input v-model="form.opponent" class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400" placeholder="○○小学校">
        </div>
        <div v-if="isGameType(form.type)">
          <label class="block text-sm font-medium text-gray-700 mb-1">ホーム / アウェイ</label>
          <div class="flex gap-3">
            <label class="flex items-center gap-1.5 cursor-pointer"><input type="radio" v-model="form.homeAway" value="home" class="accent-indigo-600"> ホーム</label>
            <label class="flex items-center gap-1.5 cursor-pointer"><input type="radio" v-model="form.homeAway" value="away" class="accent-indigo-600"> アウェイ</label>
          </div>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">場所</label>
          <input v-model="form.location" class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400" placeholder="○○グラウンド">
        </div>
        <div v-if="isGameType(form.type)">
          <label class="block text-sm font-medium text-gray-700 mb-1">イニング数</label>
          <select v-model="form.innings" class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400">
            <option v-for="n in [1,2,3,4,5,6,7,8,9]" :key="n" :value="n">{{ n }}回</option>
          </select>
        </div>
        <!-- 交通手段（練習以外） -->
        <div v-if="form.type !== 'practice'">
          <label class="block text-sm font-medium text-gray-700 mb-2">交通手段</label>
          <div class="flex gap-2">
            <button v-for="t in [{value:'bicycle',label:'🚲 自転車'},{value:'car',label:'🚗 車'},{value:'train',label:'🚃 電車'}]" :key="t.value"
                    @click="form.transport = form.transport===t.value ? '' : t.value"
                    :class="form.transport===t.value?'bg-sky-500 text-white':'bg-gray-100 text-gray-700'"
                    class="px-4 py-1.5 rounded-lg text-sm font-medium">{{ t.label }}</button>
          </div>
        </div>
        <!-- 時間帯タグ -->
        <div v-if="hasTimeOfDay(form.type)">
          <label class="block text-sm font-medium text-gray-700 mb-2">時間帯</label>
          <div class="flex gap-2 flex-wrap">
            <button v-for="opt in timeOfDayOpts(form.type)" :key="opt.value"
                    @click="form.timeOfDay = form.timeOfDay===opt.value ? '' : opt.value"
                    :class="form.timeOfDay===opt.value?'bg-amber-500 text-white':'bg-gray-100 text-gray-700'"
                    class="px-4 py-1.5 rounded-lg text-sm font-medium">{{ opt.label }}</button>
          </div>
        </div>
        <!-- 雨天中止 -->
        <div>
          <label class="flex items-center gap-2 cursor-pointer select-none">
            <input type="checkbox" v-model="form.rainCancelled" class="accent-blue-500 w-4 h-4">
            <span class="text-sm font-medium text-gray-700">🌧 雨天中止</span>
          </label>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">メモ</label>
          <textarea v-model="form.notes" rows="2" class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"></textarea>
        </div>
      </div>
      <div class="flex gap-3 mt-6">
        <button @click="modal=false" class="flex-1 border border-gray-300 text-gray-700 py-2 rounded-lg text-sm font-semibold hover:bg-gray-50">キャンセル</button>
        <button @click="save" class="flex-1 bg-indigo-600 text-white py-2 rounded-lg text-sm font-semibold hover:bg-indigo-700">保存</button>
      </div>
    </div>
  </div>
</div>
  `
};

// ── 試合詳細（スコア＋オーダー） ───────────────
const EventDetail = {
  props: ['eventId'],
  setup(props) {
    const ev = computed(() => store.getEvent(props.eventId));
    const tab = ref('attendance'); // default attendance; game events switch to score

    // スコア編集用ローカルコピー
    const scoreUs   = ref([]);
    const scoreThem = ref([]);
    const innings   = ref(7);

    // オーダー (打順1〜9)
    const lineup = ref([]); // [{ order, memberId, position, isDP }]
    const fpMemberId = ref('');
    const fpPosition = ref('');
    const useDP = ref(false);

    // 複数オーダー
    const lineups = ref([]); // [{id, name, lineup, fpMemberId, fpPosition, useDP}]
    const activeLineupIdx = ref(0);
    const newLineupName = ref('');
    const renamingIdx = ref(-1);
    const renameText = ref('');

    // 助っ人
    const guests = ref([]); // [{id, name, fullName, grade, number}]
    const newGuestName = ref('');
    const newGuestFullName = ref('');
    const newGuestGrade = ref('');
    const newGuestNumber = ref('');
    const editingGuestId = ref(null);
    const editGuest = Vue.reactive({ name: '', fullName: '', grade: '', number: '' });

    function makeLineupSlot(name) {
      return { id: Date.now().toString(36) + Math.random().toString(36).slice(2), name, lineup: Array.from({ length: 9 }, (_, i) => ({ order: i+1, memberId: '', position: '', isDP: false, starterId: '', reEntryUsed: false })), fpMemberId: '', fpPosition: '', useDP: false };
    }
    function applyActiveLineup() {
      const slot = lineups.value[activeLineupIdx.value];
      if (!slot) return;
      const saved = slot.lineup?.length ? JSON.parse(JSON.stringify(slot.lineup)).slice(0, 9) : [];
      const base = saved.length ? saved : Array.from({ length: 9 }, (_, i) => ({ order: i+1, memberId: '', position: '', isDP: false, starterId: '', reEntryUsed: false }));
      lineup.value = base.map(e => ({ starterId: '', reEntryUsed: false, ...e }));
      fpMemberId.value = slot.fpMemberId || '';
      fpPosition.value = slot.fpPosition || '';
      useDP.value      = slot.useDP || false;
    }
    function syncToActive() {
      if (!lineups.value[activeLineupIdx.value]) return;
      lineups.value[activeLineupIdx.value].lineup     = JSON.parse(JSON.stringify(lineup.value));
      lineups.value[activeLineupIdx.value].fpMemberId = fpMemberId.value;
      lineups.value[activeLineupIdx.value].fpPosition = fpPosition.value;
      lineups.value[activeLineupIdx.value].useDP      = useDP.value;
    }
    function switchLineupSlot(idx) { syncToActive(); activeLineupIdx.value = idx; applyActiveLineup(); }
    function addLineupSlot() {
      syncToActive();
      const name = `オーダー${lineups.value.length + 1}`;
      lineups.value.push(makeLineupSlot(name));
      activeLineupIdx.value = lineups.value.length - 1;
      applyActiveLineup();
    }
    function deleteLineupSlot(idx) {
      if (lineups.value.length <= 1) return;
      if (!confirm(`「${lineups.value[idx].name}」を削除しますか？`)) return;
      lineups.value.splice(idx, 1);
      activeLineupIdx.value = Math.min(activeLineupIdx.value, lineups.value.length - 1);
      applyActiveLineup();
    }
    function startRename(idx) { renamingIdx.value = idx; renameText.value = lineups.value[idx].name; }
    function confirmRename() {
      if (renameText.value.trim()) lineups.value[renamingIdx.value].name = renameText.value.trim();
      renamingIdx.value = -1;
    }

    // 出欠
    const attendance = ref([]); // [{ memberId, status }]

    // 打席・投手記録
    const atBats     = ref([]); // [{ memberId, inning, result }]
    const pitcherLog = ref([]); // [{ memberId, fromInning, toInning }]
    const abModal    = ref(null); // { memberId, inning } — 打席入力中
    const pitcherModal = ref(false);
    const pitcherInningEdit = ref({ memberId: '', fromInning: 1, toInning: 1 });

    // 相手チームの打席記録
    const opponentAtBats = ref([]); // [{ id, inning, order, result }]
    const oppAbModal = ref(null);   // { inning, order } — 入力中
    const recordSubTab = ref('us'); // 'us' | 'opp'

    // 試合タイマー
    const gameStartTime = ref(''); // 'HH:MM'
    const timerRunning  = ref(false);
    const timerElapsed  = ref(0);  // 秒
    let   timerInterval = null;
    const TIMER_LIMIT   = 50 * 60; // 50分

    function initFromEvent() {
      if (!ev.value) return;
      const e = ev.value;
      innings.value   = e.innings || 7;
      const len = innings.value;
      scoreUs.value   = Array.from({ length: len }, (_, i) => { const v = e.score?.us?.[i];   return v === undefined ? 0 : v; });
      scoreThem.value = Array.from({ length: len }, (_, i) => { const v = e.score?.them?.[i]; return v === undefined ? 0 : v; });
      // lineups（複数オーダー）ロード
      if (e.lineups?.length) {
        lineups.value = JSON.parse(JSON.stringify(e.lineups));
      } else {
        const legacyLineup = e.lineup?.length ? JSON.parse(JSON.stringify(e.lineup)).slice(0, 9) : [];
        lineups.value = [{ id: 'default', name: 'オーダー1', lineup: legacyLineup, fpMemberId: e.fpMemberId || '', fpPosition: e.fpPosition || '', useDP: e.useDP || false }];
      }
      activeLineupIdx.value = 0;
      applyActiveLineup();
      // 助っ人ロード
      guests.value = JSON.parse(JSON.stringify(e.guests || []));
      attendance.value = JSON.parse(JSON.stringify(e.attendance || []));
      atBats.value          = JSON.parse(JSON.stringify(e.atBats          || []));
      pitcherLog.value      = JSON.parse(JSON.stringify(e.pitcherLog      || []));
      opponentAtBats.value  = JSON.parse(JSON.stringify(e.opponentAtBats  || []));
      gameStartTime.value   = e.gameStartTime || '';
      timerElapsed.value    = e.timerElapsed  || 0;
      tab.value = isGameType(e.type) ? 'score' : 'attendance';
    }

    // Firestoreからデータが届いたときも初期化できるようwatchを使用
    let _initialized = false;
    watch(ev, (newEv) => {
      if (newEv && !_initialized) { _initialized = true; initFromEvent(); }
    }, { immediate: true });
    watch(() => props.eventId, () => { _initialized = false; initFromEvent(); });

    const totalUs   = computed(() => totalScore(scoreUs.value));
    const totalThem = computed(() => totalScore(scoreThem.value));
    const autoResult = computed(() => {
      if (totalUs.value > totalThem.value) return 'win';
      if (totalUs.value < totalThem.value) return 'lose';
      return 'draw';
    });

    function saveScore() {
      const score = { us: scoreUs.value.map(v => v === null ? null : Number(v)), them: scoreThem.value.map(v => v === null ? null : Number(v)) };
      const result = (scoreUs.value.some(v=>v>0) || scoreThem.value.some(v=>v>0)) ? autoResult.value : null;
      store.updateEvent(props.eventId, { score, innings: innings.value, result });
      alert('スコアを保存しました');
    }
    function addInning() {
      scoreUs.value.push(0);
      scoreThem.value.push(0);
      innings.value++;
    }
    function removeInning() {
      if (innings.value <= 1) return;
      scoreUs.value.pop();
      scoreThem.value.pop();
      innings.value--;
    }

    function saveLineup() {
      lockStarters();
      syncToActive();
      store.updateEvent(props.eventId, {
        lineups: JSON.parse(JSON.stringify(lineups.value)),
        // 後方互換のため先頭スロットをlegacy fieldsにも保存
        lineup: lineups.value[0]?.lineup?.filter(l => l.memberId) || [],
        fpMemberId: lineups.value[0]?.fpMemberId || '',
        fpPosition: lineups.value[0]?.fpPosition || '',
        useDP: lineups.value[0]?.useDP || false,
      });
      alert('オーダーを保存しました');
    }

    function memberName(id) {
      if (!id) return '';
      if (id.startsWith('guest_')) return guests.value.find(g => g.id === id)?.name || '助っ人';
      const m = store.getMember(id);
      return memberShortName(m);
    }
    function printLineup() {
      const e = ev.value;
      if (!e) return;
      const slot = lineups.value[activeLineupIdx.value];
      const rows = (slot?.lineup || []).filter(r => r.memberId);
      const fp   = slot?.fpMemberId;
      const fpPos = slot?.fpPosition;

      const teamName  = store.teamName;
      const opponent  = e.opponent || '相手チーム';
      const dateStr   = e.date || '';
      const location  = e.location || '';
      const homeAway  = e.homeAway === 'home' ? '後攻' : '先攻';

      function mShort(id) {
        if (!id) return '―';
        if (id.startsWith('guest_')) {
          const g = (e.guests||[]).find(x=>x.id===id);
          return g ? g.name : id;
        }
        const m = store.getMember(id);
        return m ? (m.shortName || m.name || '') : id;
      }
      function mFull(id) {
        if (!id) return '';
        if (id.startsWith('guest_')) {
          const g = (e.guests||[]).find(x=>x.id===id);
          return g ? (g.fullName || g.name || '') : '';
        }
        const m = store.getMember(id);
        return m ? (m.name || '') : '';
      }
      function mLabel(id) {
        const s = mShort(id), f = mFull(id);
        if (s && f && s !== f) return `${s}（${f}）`;
        return f || s || '―';
      }
      function mInfo(id) {
        if (!id) return '';
        if (id.startsWith('guest_')) {
          const g = (e.guests||[]).find(x=>x.id===id);
          if (!g) return '';
          return [g.grade?g.grade+'年':'', g.number?'#'+g.number:''].filter(Boolean).join(' ');
        }
        const m = store.getMember(id);
        return m ? [(m.grade?m.grade+'年':''), (m.number?'#'+m.number:'')].filter(Boolean).join(' ') : '';
      }
      function posLabel2(code) {
        return POSITIONS.find(p=>p.code===code)?.label || code || '―';
      }

      // ベンチメンバー (打順未登録の参加メンバー)
      const starterIds = new Set(rows.map(r=>r.memberId).filter(Boolean));
      if (fp) starterIds.add(fp);

      // 欠席者IDセット
      const absentIds = new Set((e.attendance||[]).filter(a=>a.status==='absent').map(a=>a.memberId));
      // 全選手メンバー（欠席除く）+ ゲスト からスターターを除いたものをベンチとする
      const allPlayerIds = Array.from(store.members).filter(m=>(m.type||'player')==='player' && !absentIds.has(m.id)).map(m=>m.id);
      const benchIds = [
        ...allPlayerIds,
        ...(e.guests||[]).map(g=>g.id)
      ].filter(id => id && !starterIds.has(id));

      // 重複除去
      const bench = [...new Set(benchIds)].map(id => ({ id, label: mLabel(id), info: mInfo(id) }));

      const orderRows = rows.map(r => {
        const short = mShort(r.memberId), full = mFull(r.memberId);
        const nameHtml = (short && full && short !== full)
          ? `<span class="short">${short}</span><span class="full">${full}</span>`
          : `<span class="short">${full || short || '―'}</span>`;
        return `<tr>
          <td class="order">${r.order}</td>
          <td class="pos">${posLabel2(r.position)}</td>
          <td class="name">${nameHtml}</td>
          <td class="info">${mInfo(r.memberId)}</td>
          ${slot.useDP ? `<td class="dp">${r.isDP?'●':''}</td>` : ''}
        </tr>`;
      }).join('');

      const fpRow = slot.useDP && fp ? (() => {
        const short = mShort(fp), full = mFull(fp);
        const nameHtml = (short && full && short !== full)
          ? `<span class="short">${short}</span><span class="full">${full}</span>`
          : `<span class="short">${full || short || '―'}</span>`;
        return `<tr class="fp-row">
          <td colspan="2" style="text-align:center;font-weight:bold;color:#92400e">FP</td>
          <td>${nameHtml}</td>
          <td>${mInfo(fp)} ${posLabel2(fpPos)}</td>
          <td></td>
        </tr>`;
      })() : '';

      const benchHtml = bench.length ? `
        <div class="bench">
          <strong>ベンチ</strong>
          <span>${bench.map(b=>{
            const short = mShort(b.id), full = mFull(b.id);
            const nameStr = (short && full && short!==full) ? short+'（'+full+'）' : (full||short||'―');
            return nameStr + (b.info ? ' '+b.info : '');
          }).join('　　')}</span>
        </div>` : '';

      const dpHeader = slot.useDP ? '<th class="dp">DP</th>' : '';

      const html = `<!DOCTYPE html><html lang="ja"><head><meta charset="UTF-8">
<title>打順表 ${teamName} vs ${opponent}</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:'Hiragino Kaku Gothic ProN','Meiryo',sans-serif;font-size:12px;padding:16px;color:#111}
  h1{font-size:16px;font-weight:bold;text-align:center;margin-bottom:4px}
  .meta{text-align:center;font-size:11px;color:#555;margin-bottom:12px}
  table{width:100%;border-collapse:collapse;margin-bottom:12px}
  th{background:#1e3a5f;color:white;padding:6px 8px;text-align:left;font-size:11px}
  td{padding:5px 8px;border-bottom:1px solid #ddd;vertical-align:middle}
  tr:nth-child(even) td{background:#f8f9fa}
  .order{width:28px;text-align:center;font-weight:bold;color:#1e3a5f;font-size:14px}
  .pos{width:72px;color:#374151}
  .name{font-weight:bold}
  .short{display:block;font-size:13px;font-weight:bold}
  .full{display:block;font-size:10px;color:#6b7280;font-weight:normal}
  .info{font-size:10px;color:#6b7280}
  .dp{width:32px;text-align:center}
  .fp-row td{background:#fef3c7!important}
  .bench{border:1px solid #ddd;border-radius:6px;padding:8px 12px;font-size:11px;line-height:1.8}
  .bench strong{margin-right:8px;color:#374151}
  @media print{body{padding:8px}button{display:none}}
</style></head><body>
<h1>${teamName}　打順表</h1>
<div class="meta">vs ${opponent}　${homeAway}　${dateStr}${location?' ／ '+location:''}</div>
<table>
  <thead><tr><th class="order">#</th><th class="pos">ポジション</th><th class="name">氏名</th><th class="info">学年・背番号</th>${dpHeader}</tr></thead>
  <tbody>${orderRows}${fpRow}</tbody>
</table>
${benchHtml}
</body></html>`;

      const w = window.open('', '_blank', 'width=600,height=800');
      w.document.write(html);
      w.document.close();
      w.focus();
      setTimeout(() => { w.print(); }, 400);
    }

    function startEditGuest(g) {
      editingGuestId.value = g.id;
      editGuest.name = g.name;
      editGuest.fullName = g.fullName || '';
      editGuest.grade = g.grade || '';
      editGuest.number = g.number || '';
    }
    function saveEditGuest() {
      const name = editGuest.name.trim();
      if (!name) return;
      const idx = guests.value.findIndex(g => g.id === editingGuestId.value);
      if (idx === -1) return;
      guests.value[idx] = { ...guests.value[idx], name, fullName: editGuest.fullName.trim(), grade: editGuest.grade ? Number(editGuest.grade) : null, number: editGuest.number.trim() };
      editingGuestId.value = null;
      store.updateEvent(props.eventId, { guests: JSON.parse(JSON.stringify(guests.value)) });
    }
    function cancelEditGuest() { editingGuestId.value = null; }

    function addGuest() {
      const name = newGuestName.value.trim();
      if (!name) return;
      const fullName = newGuestFullName.value.trim() || '';
      const grade = newGuestGrade.value ? Number(newGuestGrade.value) : null;
      const number = newGuestNumber.value.trim() || '';
      guests.value.push({ id: 'guest_' + Date.now(), name, fullName, grade, number });
      newGuestName.value = '';
      newGuestFullName.value = '';
      newGuestGrade.value = '';
      newGuestNumber.value = '';
      store.updateEvent(props.eventId, { guests: JSON.parse(JSON.stringify(guests.value)) });
    }
    function removeGuest(id) {
      guests.value = guests.value.filter(g => g.id !== id);
      lineups.value.forEach(slot => { slot.lineup = slot.lineup.map(l => l.memberId === id ? { ...l, memberId: '', position: '' } : l); });
      lineup.value = lineup.value.map(l => l.memberId === id ? { ...l, memberId: '', position: '' } : l);
      store.updateEvent(props.eventId, { guests: JSON.parse(JSON.stringify(guests.value)) });
    }

    function inningLabel(i) {
      return `${i+1}回`;
    }

    // ── タイマー ──
    const timerDisplay = computed(() => {
      const t = timerElapsed.value;
      const m = Math.floor(t / 60).toString().padStart(2, '0');
      const s = (t % 60).toString().padStart(2, '0');
      return `${m}:${s}`;
    });
    const timerOver50 = computed(() => timerElapsed.value >= TIMER_LIMIT);
    const timerOver45 = computed(() => timerElapsed.value >= 45 * 60);

    function startTimer() {
      if (timerRunning.value) return;
      if (!gameStartTime.value) {
        const now = new Date();
        gameStartTime.value = now.getHours().toString().padStart(2,'0') + ':' + now.getMinutes().toString().padStart(2,'0');
      }
      timerRunning.value = true;
      timerInterval = setInterval(() => { timerElapsed.value++; }, 1000);
    }
    function pauseTimer() {
      timerRunning.value = false;
      clearInterval(timerInterval);
    }
    function resetTimer() {
      if (!confirm('タイマーをリセットしますか？')) return;
      pauseTimer();
      timerElapsed.value = 0;
      gameStartTime.value = '';
    }

    // ── 相手チーム打席 ──
    function oppAbKey(inning, order) { return `${inning}-${order}`; }
    function getOppAb(inning, order) {
      return opponentAtBats.value.find(a => a.inning === inning && a.order === order);
    }
    function openOppAbModal(inning, order) {
      oppAbModal.value = { inning, order };
    }
    function setOppAbResult(code) {
      if (!oppAbModal.value) return;
      const { inning, order } = oppAbModal.value;
      const idx = opponentAtBats.value.findIndex(a => a.inning === inning && a.order === order);
      if (code === null) {
        if (idx !== -1) opponentAtBats.value.splice(idx, 1);
      } else {
        const id = `opp_${inning}_${order}`;
        if (idx !== -1) opponentAtBats.value[idx].result = code;
        else opponentAtBats.value.push({ id, inning, order, result: code });
      }
      oppAbModal.value = null;
    }
    // 相手チームの1イニング中の打者リスト (1〜9でロールオーバー)
    function oppInningOrders(inning) {
      return Array.from({ length: 9 }, (_, i) => i + 1);
    }
    // 相手の各イニングごとのアウト数（G/K/FO/SAC/DPをアウトとしてカウント）
    const OUT_RESULTS = ['K', 'KL', 'GO', 'FO', 'LO', 'SAC', 'DP', 'SF'];
    function oppInningOuts(inning) {
      return opponentAtBats.value.filter(a => a.inning === inning && OUT_RESULTS.includes(a.result)).length;
    }

    function setDP(order) {
      lineup.value.forEach(l => l.isDP = l.order === order);
    }

    const dpOrder = computed(() => lineup.value.find(l => l.isDP)?.order);

    // リエントリー
    function lockStarters() {
      lineup.value.forEach(e => { if (e.memberId && !e.starterId) e.starterId = e.memberId; });
    }
    function doSubstitute(entry, newMemberId) {
      if (!entry.starterId && entry.memberId) entry.starterId = entry.memberId;
      entry.memberId = newMemberId;
    }
    function doReEntry(entry) {
      if (!entry.starterId || entry.reEntryUsed) return;
      if (!confirm(`「${memberName(entry.starterId)}」を再出場させますか？\n現在の選手「${memberName(entry.memberId)}」は退場します。`)) return;
      entry.memberId = entry.starterId;
      entry.reEntryUsed = true;
    }
    function clearReEntry(entry) {
      entry.starterId = '';
      entry.reEntryUsed = false;
    }
    // 先発から交代している（かつ先発が存在）か
    function isSubstituted(entry) {
      return !!(entry.starterId && entry.starterId !== entry.memberId);
    }
    // 再出場可能か
    function canReEnter(entry) {
      return isSubstituted(entry) && !entry.reEntryUsed;
    }

    const sortedMembers = computed(() => [...store.members].filter(m => !m.type || m.type === 'player').sort((a, b) => {
      const capA = a.captain ? 0 : a.viceCaptain ? 1 : 2;
      const capB = b.captain ? 0 : b.viceCaptain ? 1 : 2;
      if (capA !== capB) return capA - capB;
      const gradeDiff = (b.grade||0) - (a.grade||0);
      if (gradeDiff !== 0) return gradeDiff;
      const ja = a.joinDate||'9999', jb = b.joinDate||'9999';
      if (ja !== jb) return ja < jb ? -1 : 1;
      return (Number(a.number)||999) - (Number(b.number)||999);
    }));

    // 出欠管理
    function getAttStatus(memberId) {
      return attendance.value.find(a => a.memberId === memberId)?.status || 'unknown';
    }
    function setAttStatus(memberId, status) {
      const idx = attendance.value.findIndex(a => a.memberId === memberId);
      if (idx !== -1) attendance.value[idx].status = status;
      else attendance.value.push({ memberId, status });
    }
    function saveAttendance() {
      store.updateEvent(props.eventId, { attendance: [...attendance.value] });
      alert('出欠を保存しました');
    }

    const memberGroups = computed(() => {
      const isPractice = ev.value && ['practice', 'joint'].includes(ev.value.type);
      return [
        { label: '選手',         members: store.members.filter(m => !m.type || m.type === 'player') },
        { label: '監督・コーチ', members: store.members.filter(m => m.type === 'coach') },
        ...(!isPractice ? [{ label: '保護者', members: store.members.filter(m => m.type === 'parent') }] : []),
      ].filter(g => g.members.length > 0);
    });

    const attSummary = computed(() => {
      const isPractice = ev.value && ['practice', 'joint'].includes(ev.value.type);
      const summarizeGroup = (members) => {
        const total = members.length;
        const attending  = members.filter(m => getAttStatus(m.id) === 'attending').length;
        const absent     = members.filter(m => getAttStatus(m.id) === 'absent').length;
        const undecided  = members.filter(m => { const a = attendance.value.find(x=>x.memberId===m.id); return a && a.status==='unknown'; }).length;
        const notEntered = members.filter(m => !attendance.value.find(x=>x.memberId===m.id)).length;
        return { total, attending, absent, undecided, notEntered };
      };
      const players = store.members.filter(m => !m.type || m.type === 'player');
      const coaches  = store.members.filter(m => m.type === 'coach');
      const parents  = store.members.filter(m => m.type === 'parent');
      return {
        players:  summarizeGroup(players),
        coaches:  summarizeGroup(coaches),
        parents:  isPractice ? null : summarizeGroup(parents),
        total:    store.members.length,
      };
    });

    // ── 打席・投手記録 ──
    function getMemberAtBats(memberId) {
      return atBats.value.filter(a => a.memberId === memberId).sort((a, b) => a.inning - b.inning);
    }
    function openAbModal(memberId, inning) {
      abModal.value = { memberId, inning };
    }
    function setAbResult(code) {
      if (!abModal.value) return;
      const { memberId, inning } = abModal.value;
      const idx = atBats.value.findIndex(a => a.memberId === memberId && a.inning === inning);
      if (code === null) {
        if (idx !== -1) atBats.value.splice(idx, 1);
      } else {
        if (idx !== -1) atBats.value[idx].result = code;
        else atBats.value.push({ memberId, inning, result: code });
      }
      abModal.value = null;
    }
    function addAbInning(memberId) {
      // 次の打席のイニング（まだ記録のない最小イニング）
      const used = atBats.value.filter(a => a.memberId === memberId).map(a => a.inning);
      let next = 1;
      while (used.includes(next)) next++;
      openAbModal(memberId, Math.min(next, innings.value));
    }
    function saveRecord() {
      store.updateEvent(props.eventId, {
        atBats:         [...atBats.value],
        pitcherLog:     [...pitcherLog.value],
        opponentAtBats: JSON.parse(JSON.stringify(opponentAtBats.value)),
        gameStartTime:  gameStartTime.value,
        timerElapsed:   timerElapsed.value,
      });
      alert('記録を保存しました');
    }
    function addPitcher() {
      pitcherInningEdit.value = { memberId: '', fromInning: 1, toInning: innings.value };
      pitcherModal.value = true;
    }
    function savePitcher() {
      const p = pitcherInningEdit.value;
      if (!p.memberId) return;
      pitcherLog.value.push({ memberId: p.memberId, fromInning: Number(p.fromInning), toInning: Number(p.toInning) });
      pitcherModal.value = false;
    }
    function removePitcher(idx) { pitcherLog.value.splice(idx, 1); }

    const inningNums = computed(() => Array.from({ length: innings.value }, (_, i) => i + 1));
    const orderedLineup = computed(() => lineup.value.filter(l => l.memberId).sort((a, b) => a.order - b.order));

    // ── シミュレーション ──
    const selectedPos = ref(null);
    const FIELD_POS_LIST = FIELD_POSITIONS;
    function simPlayerName(posCode) {
      const entry = lineup.value.find(l => l.position === posCode);
      if (entry?.memberId) return memberName(entry.memberId);
      if (posCode === fpPosition.value && fpMemberId.value) return memberName(fpMemberId.value);
      return '';
    }
    function simAssign(posCode, memberId) {
      lineup.value.forEach(l => { if (l.position === posCode) l.position = ''; });
      if (memberId) {
        const existing = lineup.value.find(l => l.memberId === memberId);
        if (existing) { existing.position = posCode; }
        else {
          const empty = lineup.value.find(l => !l.memberId);
          if (empty) { empty.memberId = memberId; empty.position = posCode; }
          else if (lineup.value.length < 9) lineup.value.push({ order: lineup.value.length + 1, memberId, position: posCode, isDP: false });
        }
      }
      selectedPos.value = null;
    }
    const playerMembers = computed(() => store.members.filter(m => !m.type || m.type === 'player'));
    const guestMembers  = computed(() => guests.value.map(g => ({ id: g.id, name: g.name, shortName: g.name, grade: g.grade || null, number: g.number || '', isGuest: true })));
    const allPlayerMembers = computed(() => [...playerMembers.value, ...guestMembers.value]);

    // 出席中の選手のみ（大会・練習試合時はフィルタ）
    const attendingPlayerMembers = computed(() => {
      if (!ev.value || !isGameType(ev.value.type)) return allPlayerMembers.value;
      const attendingIds = new Set(attendance.value.filter(a => a.status === 'attending').map(a => a.memberId));
      const lineupIds = new Set(lineup.value.filter(l => l.memberId).map(l => l.memberId));
      // 助っ人は常に表示
      guests.value.forEach(g => attendingIds.add(g.id));
      // 参加者が誰も登録されていない場合は全選手を表示
      if (attendingIds.size === guests.value.length && lineupIds.size === 0) return allPlayerMembers.value;
      return allPlayerMembers.value.filter(m => attendingIds.has(m.id) || lineupIds.has(m.id));
    });
    const benchMembers = computed(() => {
      const assignedIds = new Set(lineup.value.filter(l => l.memberId).map(l => l.memberId));
      if (fpMemberId.value) assignedIds.add(fpMemberId.value);
      return attendingPlayerMembers.value.filter(m => !assignedIds.has(m.id));
    });
    function availableForEntry(entry) {
      const assignedIds = new Set(lineup.value.filter(l => l.memberId && l !== entry).map(l => l.memberId));
      return attendingPlayerMembers.value.filter(m => !assignedIds.has(m.id) || m.id === entry.memberId);
    }
    const dragFrom = ref(null);
    function onDragStart(idx) { dragFrom.value = idx; }
    function onDragOver(e) { e.preventDefault(); }
    function onDrop(idx) {
      if (dragFrom.value === null || dragFrom.value === idx) { dragFrom.value = null; return; }
      const arr = lineup.value;
      const [moved] = arr.splice(dragFrom.value, 1);
      arr.splice(idx, 0, moved);
      arr.forEach((l, i) => l.order = i + 1);
      dragFrom.value = null;
    }
    function swapScores() {
      const tmp = scoreUs.value.slice();
      scoreUs.value = scoreThem.value.slice();
      scoreThem.value = tmp;
    }
    function swapHomeAway() {
      swapScores();
      store.updateEvent(ev.value.id, { homeAway: ev.value.homeAway === 'home' ? 'away' : 'home' });
    }

    // ── 添付ファイル ──
    const attachments = computed(() => ev.value?.attachments || []);
    const uploadProgress = ref(null); // null | 0-100
    const uploadError    = ref('');

    async function handleFileSelect(e) {
      const file = e.target.files?.[0];
      if (!file) return;
      // 20MB上限
      if (file.size > 20 * 1024 * 1024) { uploadError.value = 'ファイルサイズは20MB以下にしてください'; e.target.value = ''; return; }
      uploadError.value = '';
      uploadProgress.value = 0;
      try {
        await store.uploadAttachment(props.eventId, file, p => { uploadProgress.value = p; });
        uploadProgress.value = null;
      } catch(err) {
        uploadError.value = 'アップロードに失敗しました: ' + (err.message || err);
        uploadProgress.value = null;
      }
      e.target.value = '';
    }
    async function deleteAttachment(att) {
      if (!confirm(`「${att.name}」を削除しますか？`)) return;
      await store.deleteAttachment(props.eventId, att);
    }
    function formatFileSize(bytes) {
      if (bytes < 1024) return bytes + 'B';
      if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(0) + 'KB';
      return (bytes / 1024 / 1024).toFixed(1) + 'MB';
    }
    function fileIcon(type) {
      if (type?.startsWith('image/')) return '🖼';
      if (type === 'application/pdf') return '📄';
      if (type?.includes('word')) return '📝';
      if (type?.includes('excel') || type?.includes('spreadsheet')) return '📊';
      return '📎';
    }

    return { ev, tab, scoreUs, scoreThem, innings, lineup, fpMemberId, fpPosition, useDP, totalUs, totalThem, autoResult, saveScore, addInning, removeInning, swapScores, swapHomeAway, saveLineup, memberName, inningLabel, setDP, dpOrder, sortedMembers, POSITIONS, navigate, posLabel, attendance, getAttStatus, setAttStatus, saveAttendance, memberGroups, attSummary, selectedPos, FIELD_POS_LIST, simPlayerName, simAssign, playerMembers, attendingPlayerMembers, benchMembers, availableForEntry, dragFrom, onDragStart, onDragOver, onDrop, isGameType, isSocialType, hasMapLink, timeOfDayLabel, googleMapsUrl, eventTypeLabel, memberShortName, atBats, pitcherLog, abModal, pitcherModal, pitcherInningEdit, getMemberAtBats, openAbModal, setAbResult, addAbInning, saveRecord, addPitcher, savePitcher, removePitcher, inningNums, orderedLineup, AT_BAT_RESULTS, abResultColor, store, lineups, activeLineupIdx, switchLineupSlot, addLineupSlot, deleteLineupSlot, renamingIdx, renameText, startRename, confirmRename, printLineup, guests, newGuestName, newGuestFullName, newGuestGrade, newGuestNumber, addGuest, removeGuest, editingGuestId, editGuest, startEditGuest, saveEditGuest, cancelEditGuest, guestMembers, isSubstituted, canReEnter, doReEntry, clearReEntry,
      opponentAtBats, oppAbModal, recordSubTab, openOppAbModal, setOppAbResult, getOppAb, oppInningOrders, oppInningOuts, OUT_RESULTS,
      gameStartTime, timerRunning, timerElapsed, timerDisplay, timerOver50, timerOver45, startTimer, pauseTimer, resetTimer,
      attachments, uploadProgress, uploadError, handleFileSelect, deleteAttachment, formatFileSize, fileIcon };
  },
  template: `
<div v-if="!ev" class="text-center py-20 text-gray-400">イベントが見つかりません</div>
<div v-else class="max-w-2xl mx-auto px-4 py-6">
  <!-- ヘッダー -->
  <div class="flex items-center gap-3 mb-4">
    <button @click="navigate('#/schedule')" class="text-indigo-600 hover:text-indigo-800 text-sm">◀ 日程</button>
    <h1 class="text-xl font-bold text-gray-800 flex-1">
      {{ isGameType(ev.type) ? '⚾ ' + (ev.type==='game' && ev.tournamentName ? ev.tournamentName : eventTypeLabel(ev.type)) : isSocialType(ev.type) ? '🎉 ' + (ev.opponent || eventTypeLabel(ev.type)) : '🏋️ ' + eventTypeLabel(ev.type) }}
    </h1>
  </div>

  <!-- 試合情報 -->
  <div class="bg-white rounded-2xl shadow p-4 mb-4">
    <div class="grid grid-cols-2 gap-2 text-sm">
      <div><span class="text-gray-500">日付：</span><span class="font-medium">{{ ev.date }}</span></div>
      <div><span class="text-gray-500">時間：</span><span class="font-medium">{{ ev.time }}</span></div>
      <div v-if="ev.type==='game' && ev.tournamentName"><span class="text-gray-500">大会名：</span><span class="font-medium">{{ ev.tournamentName }}</span></div>
      <div v-if="isGameType(ev.type)"><span class="text-gray-500">相手：</span><span class="font-medium">{{ ev.opponent||'未定' }}</span></div>
      <div v-if="isGameType(ev.type)" class="flex items-center gap-2">
        <span class="text-gray-500">先後：</span><span class="font-medium">{{ ev.homeAway==='home'?'先攻':'後攻' }}</span>
        <button @click="store.updateEvent(ev.id,{homeAway:ev.homeAway==='home'?'away':'home'})" class="text-xs border border-gray-300 rounded px-1.5 py-0.5 text-gray-500 hover:bg-gray-100">切替</button>
      </div>
      <div v-if="isSocialType(ev.type)"><span class="text-gray-500">イベント名：</span><span class="font-medium">{{ ev.opponent||'未定' }}</span></div>
      <div v-if="ev.timeOfDay" class="col-span-2">
        <span class="text-gray-500">時間帯：</span>
        <span class="inline-block bg-amber-100 text-amber-700 text-xs px-2 py-0.5 rounded-full font-medium ml-1">{{ timeOfDayLabel(ev.type, ev.timeOfDay) }}</span>
      </div>
      <div v-if="ev.transport" class="col-span-2">
        <span class="text-gray-500">交通手段：</span>
        <span class="inline-block bg-sky-100 text-sky-700 text-xs px-2 py-0.5 rounded-full font-medium ml-1">{{ ev.transport==='bicycle'?'🚲 自転車':ev.transport==='train'?'🚃 電車':'🚗 車' }}</span>
      </div>
      <div v-if="ev.rainCancelled" class="col-span-2">
        <span class="inline-block bg-blue-100 text-blue-700 text-xs px-2 py-0.5 rounded-full font-semibold">🌧 雨天中止</span>
      </div>
      <div class="col-span-2">
        <span class="text-gray-500">場所：</span><span class="font-medium">{{ ev.location||'未定' }}</span>
        <a v-if="hasMapLink(ev.type) && ev.location" :href="googleMapsUrl(ev.location)" target="_blank"
           class="ml-2 text-xs text-blue-500 underline">🗺 地図</a>
      </div>
    </div>
  </div>

  <!-- 添付ファイル -->
  <div class="bg-white rounded-2xl shadow p-4 mb-4">
    <div class="flex items-center justify-between mb-2">
      <h3 class="text-sm font-semibold text-gray-700">📎 添付ファイル</h3>
      <label class="cursor-pointer text-xs bg-indigo-600 text-white px-3 py-1.5 rounded-lg font-semibold hover:bg-indigo-700">
        ＋ 追加
        <input type="file" class="hidden" @change="handleFileSelect" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.gif,.txt,.csv">
      </label>
    </div>

    <!-- アップロード進捗 -->
    <div v-if="uploadProgress !== null" class="mb-2">
      <div class="flex items-center gap-2 text-xs text-indigo-600 mb-1">
        <span>アップロード中...</span><span>{{ uploadProgress }}%</span>
      </div>
      <div class="w-full bg-gray-200 rounded-full h-1.5">
        <div class="bg-indigo-600 h-1.5 rounded-full transition-all" :style="{ width: uploadProgress + '%' }"></div>
      </div>
    </div>
    <p v-if="uploadError" class="text-xs text-red-500 mb-2">{{ uploadError }}</p>

    <!-- ファイル一覧 -->
    <div v-if="attachments.length === 0 && uploadProgress === null" class="text-xs text-gray-400 py-1">添付ファイルなし</div>
    <div v-for="att in attachments" :key="att.path"
         class="flex items-center gap-2 py-2 border-b last:border-0">
      <span class="text-lg flex-shrink-0">{{ fileIcon(att.type) }}</span>
      <div class="flex-1 min-w-0">
        <a :href="att.url" target="_blank" rel="noopener"
           class="text-sm font-medium text-indigo-600 hover:underline truncate block">{{ att.name }}</a>
        <span class="text-xs text-gray-400">{{ formatFileSize(att.size) }}</span>
      </div>
      <button @click="deleteAttachment(att)" class="text-gray-300 hover:text-red-400 text-sm flex-shrink-0">🗑</button>
    </div>
  </div>

  <div>
    <!-- 休みの場合はタブ不要 -->
    <div v-if="ev.type==='holiday'" class="bg-gray-50 rounded-2xl p-6 text-center text-gray-400">
      <p class="text-3xl mb-2">🏖️</p>
      <p class="font-semibold text-gray-500">休みの日</p>
      <p v-if="ev.notes" class="text-sm mt-2 text-gray-400">{{ ev.notes }}</p>
    </div>

    <!-- タブ -->
    <div v-if="ev.type!=='holiday'" class="flex mb-4 bg-gray-100 rounded-xl p-1 gap-0.5">
      <button @click="tab='attendance'" :class="tab==='attendance'?'bg-white shadow text-indigo-700':'text-gray-500'"
              class="flex-1 py-2 rounded-lg text-xs font-semibold transition-all">出欠</button>
      <button v-if="isGameType(ev.type)" @click="tab='score'" :class="tab==='score'?'bg-white shadow text-indigo-700':'text-gray-500'"
              class="flex-1 py-2 rounded-lg text-xs font-semibold transition-all">スコア</button>
      <button v-if="isGameType(ev.type)" @click="tab='lineup'" :class="tab==='lineup'?'bg-white shadow text-indigo-700':'text-gray-500'"
              class="flex-1 py-2 rounded-lg text-xs font-semibold transition-all">オーダー</button>
      <button v-if="isGameType(ev.type)" @click="tab='record'" :class="tab==='record'?'bg-white shadow text-indigo-700':'text-gray-500'"
              class="flex-1 py-2 rounded-lg text-xs font-semibold transition-all">記録</button>
    </div>

    <template v-if="ev.type!=='holiday'">
    <!-- ===== スコアタブ ===== -->
    <div v-if="tab==='score'">
      <!-- 試合管理ボタン -->
      <div class="mb-3">
        <a :href="'#/live/'+eventId"
           class="flex items-center justify-center gap-2 w-full py-3 bg-gray-900 text-white rounded-xl font-bold text-sm hover:bg-gray-700 active:bg-gray-800">
          ⚡ 試合管理画面（スコア・BSO・タイマー）
        </a>
      </div>
      <!-- 結果バナー -->
      <div v-if="ev.result" class="rounded-xl p-3 mb-4 text-center font-bold text-lg"
           :class="ev.result==='win'?'bg-green-100 text-green-700':ev.result==='lose'?'bg-red-100 text-red-500':'bg-gray-100 text-gray-600'">
        {{ ev.result==='win'?'勝利 🎉':ev.result==='lose'?'敗戦':'引き分け' }}
        &nbsp;{{ totalUs }} - {{ totalThem }}
      </div>

      <!-- 試合タイマー -->
      <div class="bg-white rounded-xl shadow p-3 mb-3">
        <div class="flex items-center gap-3">
          <div class="flex-1">
            <div :class="[timerOver50 ? 'text-red-600 animate-pulse' : timerOver45 ? 'text-orange-500' : 'text-gray-800', 'text-2xl font-mono font-bold tabular-nums']">
              {{ timerDisplay }}
              <span class="text-xs font-normal ml-1 opacity-60">/ 50:00</span>
            </div>
            <div class="flex items-center gap-2 mt-1">
              <label class="text-xs text-gray-400">開始</label>
              <input v-model="gameStartTime" type="time"
                     class="text-xs border rounded px-2 py-0.5 focus:outline-none focus:ring-1 focus:ring-indigo-400 text-gray-700">
            </div>
          </div>
          <div class="flex gap-2">
            <button v-if="!timerRunning" @click="startTimer"
                    class="px-4 py-2 bg-green-500 text-white rounded-lg text-sm font-semibold hover:bg-green-600">▶ 開始</button>
            <button v-else @click="pauseTimer"
                    class="px-4 py-2 bg-yellow-500 text-white rounded-lg text-sm font-semibold hover:bg-yellow-600">⏸ 停止</button>
            <button @click="resetTimer"
                    class="px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-500 hover:bg-gray-50">↺</button>
          </div>
        </div>
        <div v-if="timerOver50" class="mt-2 text-xs text-red-600 font-semibold text-center">⚠️ 50分経過しました</div>
        <div v-else-if="timerOver45" class="mt-2 text-xs text-orange-500 font-semibold text-center">残り約5分</div>
      </div>

      <!-- 先攻/後攻 スワップ -->
      <div class="bg-white rounded-xl shadow p-3 mb-3 flex items-center justify-between">
        <div class="flex items-center gap-2 text-sm">
          <span class="text-gray-500">先後：</span>
          <span class="font-bold" :class="ev.homeAway==='home'?'text-indigo-600':'text-orange-500'">
            {{ ev.homeAway==='home'?'先攻':'後攻' }}
          </span>
        </div>
        <div class="flex gap-2">
          <button @click="swapHomeAway"
                  class="text-xs border border-indigo-300 rounded-lg px-3 py-1.5 text-indigo-600 font-semibold hover:bg-indigo-50">
            ⇄ 先後切替
          </button>
          <button @click="swapScores"
                  class="text-xs border border-gray-300 rounded-lg px-3 py-1.5 text-gray-500 font-semibold hover:bg-gray-50">
            ↕ 得点入替
          </button>
        </div>
      </div>

      <div class="flex items-center justify-between mb-2 px-1">
        <span class="text-sm font-medium text-gray-600">{{ innings }}回</span>
        <div class="flex gap-2">
          <button @click="removeInning" :disabled="innings<=1"
                  class="w-8 h-8 rounded-full bg-gray-200 text-gray-700 font-bold text-lg leading-none disabled:opacity-30">−</button>
          <button @click="addInning" :disabled="innings>=12"
                  class="w-8 h-8 rounded-full bg-indigo-500 text-white font-bold text-lg leading-none disabled:opacity-30">＋</button>
        </div>
      </div>
      <div class="bg-white rounded-2xl shadow overflow-x-auto mb-4">
        <table class="w-full text-sm">
          <thead>
            <tr class="bg-gray-50">
              <th class="py-2 px-3 text-left font-medium text-gray-500 w-16">チーム</th>
              <th v-for="i in innings" :key="i" class="py-2 px-2 text-center font-medium text-gray-500 w-10">{{ i }}</th>
              <th class="py-2 px-3 text-center font-bold text-gray-700 w-12">計</th>
            </tr>
          </thead>
          <tbody>
            <!-- 先攻（上段）: home=先攻なら自チーム、away=後攻なら相手 -->
            <tr class="border-t" v-if="ev.homeAway==='home'">
              <td class="py-2 px-3 font-semibold text-indigo-700">{{ store.teamName }}<span class="text-xs font-normal text-indigo-400 ml-1">先</span></td>
              <td v-for="(_, i) in scoreUs" :key="i" class="py-1 px-1">
                <input v-model="scoreUs[i]" type="number" min="0" max="99"
                       class="w-9 text-center border rounded-lg py-1 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400">
              </td>
              <td class="text-center font-bold text-indigo-700 text-base">{{ totalUs }}</td>
            </tr>
            <tr class="border-t bg-gray-50" v-if="ev.homeAway==='home'">
              <td class="py-2 px-3 font-semibold text-gray-600">{{ ev.opponent||'相手' }}<span class="text-xs font-normal text-gray-400 ml-1">後</span></td>
              <td v-for="(_, i) in scoreThem" :key="i" class="py-1 px-1">
                <div v-if="scoreThem[i] === null" @click="scoreThem[i] = 0"
                     class="w-9 h-8 flex items-center justify-center border rounded-lg bg-gray-200 text-gray-500 font-bold cursor-pointer text-sm select-none">×</div>
                <div v-else class="relative">
                  <input v-model="scoreThem[i]" type="number" min="0" max="99"
                         class="w-9 text-center border rounded-lg py-1 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 bg-gray-50">
                  <button @click="scoreThem[i] = null"
                          class="absolute -top-1.5 -right-1.5 w-4 h-4 bg-gray-400 hover:bg-gray-500 rounded-full text-white text-xs flex items-center justify-center leading-none">×</button>
                </div>
              </td>
              <td class="text-center font-bold text-gray-600 text-base">{{ totalThem }}</td>
            </tr>
            <!-- 後攻: 相手が先攻（上段）、自チームが後攻（下段） -->
            <tr class="border-t" v-if="ev.homeAway==='away'">
              <td class="py-2 px-3 font-semibold text-gray-600">{{ ev.opponent||'相手' }}<span class="text-xs font-normal text-gray-400 ml-1">先</span></td>
              <td v-for="(_, i) in scoreThem" :key="i" class="py-1 px-1">
                <input v-model="scoreThem[i]" type="number" min="0" max="99"
                       class="w-9 text-center border rounded-lg py-1 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400">
              </td>
              <td class="text-center font-bold text-gray-600 text-base">{{ totalThem }}</td>
            </tr>
            <tr class="border-t bg-gray-50" v-if="ev.homeAway==='away'">
              <td class="py-2 px-3 font-semibold text-indigo-700">{{ store.teamName }}<span class="text-xs font-normal text-indigo-400 ml-1">後</span></td>
              <td v-for="(_, i) in scoreUs" :key="i" class="py-1 px-1">
                <div v-if="scoreUs[i] === null" @click="scoreUs[i] = 0"
                     class="w-9 h-8 flex items-center justify-center border rounded-lg bg-gray-200 text-gray-500 font-bold cursor-pointer text-sm select-none">×</div>
                <div v-else class="relative">
                  <input v-model="scoreUs[i]" type="number" min="0" max="99"
                         class="w-9 text-center border rounded-lg py-1 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 bg-gray-50">
                  <button @click="scoreUs[i] = null"
                          class="absolute -top-1.5 -right-1.5 w-4 h-4 bg-gray-400 hover:bg-gray-500 rounded-full text-white text-xs flex items-center justify-center leading-none">×</button>
                </div>
              </td>
              <td class="text-center font-bold text-indigo-700 text-base">{{ totalUs }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="text-center text-xs text-gray-400 mb-3">
        ※ 入力後「保存」すると勝敗が自動判定されます
      </div>
      <button @click="saveScore" class="w-full bg-indigo-600 text-white py-3 rounded-xl font-semibold hover:bg-indigo-700">
        スコアを保存
      </button>
    </div>

    <!-- ===== オーダータブ ===== -->
    <div v-if="tab==='lineup'">
      <!-- オーダー切替 -->
      <div class="flex items-center gap-1 mb-3 overflow-x-auto pb-1">
        <template v-for="(slot, idx) in lineups" :key="slot.id">
          <div v-if="renamingIdx===idx" class="flex items-center gap-1">
            <input v-model="renameText" @keyup.enter="confirmRename" @blur="confirmRename"
                   class="border rounded-lg px-2 py-1 text-xs w-24 focus:outline-none focus:ring-2 focus:ring-indigo-400" autofocus>
          </div>
          <button v-else @click="activeLineupIdx===idx ? startRename(idx) : switchLineupSlot(idx)"
                  :class="activeLineupIdx===idx ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'"
                  class="px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap flex-shrink-0">
            {{ slot.name }}
            <span v-if="activeLineupIdx===idx" class="ml-1 opacity-70">✎</span>
          </button>
        </template>
        <button @click="addLineupSlot" class="px-3 py-1.5 rounded-lg text-xs font-medium bg-gray-50 border border-dashed border-gray-300 text-gray-400 hover:bg-gray-100 flex-shrink-0">＋追加</button>
        <button v-if="lineups.length > 1" @click="deleteLineupSlot(activeLineupIdx)" class="px-3 py-1.5 rounded-lg text-xs font-medium text-red-400 hover:bg-red-50 flex-shrink-0">削除</button>
      </div>

      <!-- 出席フィルター注記 -->
      <div v-if="isGameType(ev.type)" class="bg-blue-50 rounded-xl px-3 py-2 mb-3 text-xs text-blue-600 font-medium">
        ⚾ 出欠で「参加」のメンバーのみ表示されます
      </div>

      <!-- フィールド図 -->
      <div class="bg-white rounded-2xl shadow overflow-hidden mb-4">
        <svg viewBox="0 0 320 260" style="width:100%;display:block">
          <ellipse cx="160" cy="120" rx="152" ry="130" fill="#4ade80" opacity="0.35"/>
          <polygon points="160,230 252,145 160,58 68,145" fill="#fbbf24" opacity="0.4"/>
          <line x1="160" y1="230" x2="252" y2="145" stroke="white" stroke-width="1.5"/>
          <line x1="252" y1="145" x2="160" y2="58" stroke="white" stroke-width="1.5"/>
          <line x1="160" y1="58" x2="68" y2="145" stroke="white" stroke-width="1.5"/>
          <line x1="68" y1="145" x2="160" y2="230" stroke="white" stroke-width="1.5"/>
          <circle cx="160" cy="152" r="9" fill="#d97706" opacity="0.8"/>
          <rect x="153" y="222" width="14" height="14" fill="white" rx="2"/>
          <rect x="244" y="137" width="14" height="14" fill="white" rx="2"/>
          <rect x="153" y="50" width="14" height="14" fill="white" rx="2"/>
          <rect x="62" y="137" width="14" height="14" fill="white" rx="2"/>
          <g v-for="fp in FIELD_POS_LIST" :key="fp.code" @click="selectedPos=fp.code" style="cursor:pointer">
            <circle :cx="fp.x" :cy="fp.y" r="20"
                    :fill="simPlayerName(fp.code)?'#6366f1':'rgba(255,255,255,0.88)'"
                    :stroke="selectedPos===fp.code?'#f59e0b':'#6366f1'"
                    stroke-width="2"/>
            <text :x="fp.x" :y="fp.y-5" text-anchor="middle" dominant-baseline="middle"
                  font-size="7" :fill="simPlayerName(fp.code)?'#c7d2fe':'#9ca3af'">{{ fp.label }}</text>
            <text :x="fp.x" :y="fp.y+7" text-anchor="middle" dominant-baseline="middle"
                  font-size="9" font-weight="bold"
                  :fill="simPlayerName(fp.code)?'white':'#6366f1'">
              {{ simPlayerName(fp.code) || '+' }}
            </text>
          </g>
        </svg>
      </div>

      <!-- DP/FP -->
      <div class="bg-white rounded-2xl shadow p-3 mb-4 flex items-center gap-3">
        <label class="flex items-center gap-2 cursor-pointer select-none">
          <input type="checkbox" v-model="useDP" class="accent-indigo-600 w-4 h-4">
          <span class="text-sm font-medium text-gray-700">DP / FP ルールを使用する</span>
        </label>
      </div>

      <!-- 打順テーブル（ドラッグ対応） -->
      <div class="bg-white rounded-2xl shadow overflow-hidden mb-4">
        <div class="grid gap-0 bg-gray-50 px-3 py-2 text-xs font-semibold text-gray-500 border-b"
             :class="useDP ? 'grid-cols-12' : 'grid-cols-11'">
          <div class="col-span-1 text-center">≡</div>
          <div class="col-span-1">#</div>
          <div class="col-span-4">選手</div>
          <div class="col-span-4">守備位置</div>
          <div v-if="useDP" class="col-span-2 text-center">DP</div>
        </div>
        <div v-for="(entry, idx) in lineup" :key="entry.order"
             draggable="true"
             @dragstart="onDragStart(idx)"
             @dragover="onDragOver"
             @drop="onDrop(idx)"
             :class="[dragFrom===idx ? 'opacity-40' : '', isSubstituted(entry) ? 'bg-blue-50' : '']"
             class="border-b last:border-0 transition-opacity">
          <!-- 先発/交代ステータス行 -->
          <div v-if="entry.starterId" class="flex items-center gap-1 px-2 pt-1.5">
            <span class="text-xs text-gray-400">先発:</span>
            <span class="text-xs font-medium text-gray-600">{{ memberName(entry.starterId) }}</span>
            <span v-if="isSubstituted(entry) && !entry.reEntryUsed"
                  class="ml-auto flex items-center gap-1">
              <span class="text-xs bg-blue-100 text-blue-600 px-1.5 py-0.5 rounded font-semibold">交代中</span>
              <button @click="doReEntry(entry)"
                      class="text-xs bg-green-500 text-white px-2 py-0.5 rounded hover:bg-green-600 font-semibold">RE</button>
            </span>
            <span v-else-if="entry.reEntryUsed"
                  class="ml-auto text-xs bg-gray-200 text-gray-500 px-1.5 py-0.5 rounded font-semibold">RE済</span>
            <button v-if="entry.starterId" @click="clearReEntry(entry)"
                    class="ml-1 text-xs text-gray-300 hover:text-gray-500">✕</button>
          </div>
          <!-- 打順行 -->
          <div class="grid gap-1 items-center px-2 py-1.5"
               :style="useDP ? 'grid-template-columns:repeat(12,minmax(0,1fr))' : 'grid-template-columns:repeat(11,minmax(0,1fr))'">
            <div class="col-span-1 text-center text-gray-400 cursor-grab active:cursor-grabbing text-base select-none">⠿</div>
            <div class="col-span-1 text-sm font-bold text-indigo-600">{{ entry.order }}</div>
            <div class="col-span-4">
              <select v-model="entry.memberId"
                      class="w-full border rounded-lg px-1 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-400">
                <option value="">-</option>
                <option v-for="m in availableForEntry(entry)" :key="m.id" :value="m.id">{{ m.isGuest ? '🤝 ' + m.name + (m.grade || m.number ? '(' + (m.grade ? m.grade + '年' : '') + (m.number ? ' #' + m.number : '') + ')' : '') : memberShortName(m) + '(' + m.grade + '年' + (m.number ? ' #' + m.number : '') + ')' }}</option>
              </select>
            </div>
            <div class="col-span-4">
              <select v-model="entry.position"
                      class="w-full border rounded-lg px-1 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-400">
                <option value="">-</option>
                <option v-for="p in POSITIONS" :key="p.code" :value="p.code">{{ p.label }}</option>
              </select>
            </div>
            <div v-if="useDP" class="col-span-2 flex justify-center">
              <input type="radio" name="dp_ev" :checked="entry.isDP" @change="setDP(entry.order)" class="accent-indigo-600 w-4 h-4">
            </div>
          </div>
        </div>
        <!-- FP -->
        <div v-if="useDP" class="bg-amber-50 border-t border-amber-200 px-3 py-3">
          <p class="text-xs font-bold text-amber-700 mb-2">FP（フレックスプレイヤー）</p>
          <div class="grid grid-cols-2 gap-2">
            <select v-model="fpMemberId" class="border border-amber-300 rounded-lg px-2 py-1.5 text-xs bg-white">
              <option value="">選択</option>
              <option v-for="m in attendingPlayerMembers" :key="m.id" :value="m.id">{{ memberShortName(m) }}</option>
            </select>
            <select v-model="fpPosition" class="border border-amber-300 rounded-lg px-2 py-1.5 text-xs bg-white">
              <option value="">守備位置</option>
              <option v-for="p in POSITIONS" :key="p.code" :value="p.code">{{ p.label }}</option>
            </select>
          </div>
        </div>
      </div>

      <!-- ベンチ外 -->
      <div v-if="benchMembers.length" class="bg-white rounded-2xl shadow p-4 mb-4">
        <p class="text-xs font-semibold text-gray-500 mb-2">ベンチ外（{{ benchMembers.length }}名）</p>
        <div class="flex flex-wrap gap-2">
          <span v-for="m in benchMembers" :key="m.id"
                class="bg-gray-100 text-gray-600 text-xs px-2.5 py-1 rounded-full">
            {{ m.isGuest ? '🤝 ' + m.name + (m.grade || m.number ? '(' + (m.grade ? m.grade + '年' : '') + (m.number ? ' #' + m.number : '') + ')' : '') : memberShortName(m) + '(' + m.grade + '年' + (m.number ? ' #' + m.number : '') + ')' }}
          </span>
        </div>
      </div>

      <!-- オーダー保存 & PDF出力 -->
      <div class="flex gap-2">
        <button @click="saveLineup" class="flex-1 bg-indigo-600 text-white py-3 rounded-xl font-semibold hover:bg-indigo-700">
          オーダーを保存
        </button>
        <button @click="printLineup" class="px-4 py-3 bg-gray-700 text-white rounded-xl font-semibold hover:bg-gray-600 flex items-center gap-1.5">
          🖨️ PDF
        </button>
      </div>

      <!-- ポジション選択パネル -->
      <div v-if="selectedPos" class="fixed inset-x-4 bottom-20 bg-white rounded-2xl shadow-2xl border p-4 z-50">
        <p class="text-sm font-bold mb-3 text-gray-700">
          「{{ (FIELD_POS_LIST.find(p=>p.code===selectedPos)||{}).label }}」の選手を選択
        </p>
        <div class="grid grid-cols-3 gap-2 max-h-44 overflow-y-auto">
          <button v-for="m in attendingPlayerMembers" :key="m.id"
                  @click="simAssign(selectedPos, m.id)"
                  class="px-2 py-2 rounded-lg border text-sm hover:bg-indigo-50 text-left truncate"
                  :class="lineup.some(l=>l.memberId===m.id&&l.position===selectedPos)?'border-indigo-500 bg-indigo-50 font-semibold':''">
            {{ memberShortName(m) }}
          </button>
        </div>
        <div class="flex gap-2 mt-3">
          <button @click="simAssign(selectedPos,'')" class="flex-1 py-2 border rounded-lg text-sm text-red-400 hover:bg-red-50">削除</button>
          <button @click="selectedPos=null" class="flex-1 py-2 border rounded-lg text-sm text-gray-500 hover:bg-gray-50">キャンセル</button>
        </div>
      </div>
    </div>

    <!-- ===== 出欠タブ ===== -->
    <div v-if="tab==='attendance'">
      <!-- グループ別サマリー -->
      <div class="space-y-2 mb-4">
        <!-- 選手 -->
        <div class="bg-white rounded-xl shadow p-3">
          <p class="text-xs font-semibold text-gray-500 mb-2">⚾ 選手 ({{ attSummary.players.total }}名)</p>
          <div class="grid grid-cols-4 gap-1 text-center">
            <div class="bg-green-50 rounded-lg p-1"><p class="text-lg font-bold text-green-600">{{ attSummary.players.attending }}</p><p class="text-xs text-gray-400">参加</p></div>
            <div class="bg-red-50 rounded-lg p-1"><p class="text-lg font-bold text-red-500">{{ attSummary.players.absent }}</p><p class="text-xs text-gray-400">不参加</p></div>
            <div class="bg-amber-50 rounded-lg p-1"><p class="text-lg font-bold text-amber-500">{{ attSummary.players.undecided }}</p><p class="text-xs text-gray-400">未定</p></div>
            <div class="bg-slate-50 rounded-lg p-1"><p class="text-lg font-bold text-slate-400">{{ attSummary.players.notEntered }}</p><p class="text-xs text-gray-400">未入力</p></div>
          </div>
        </div>
        <!-- 監督・コーチ -->
        <div v-if="attSummary.coaches.total > 0" class="bg-white rounded-xl shadow p-3">
          <p class="text-xs font-semibold text-gray-500 mb-2">👨‍💼 監督・コーチ ({{ attSummary.coaches.total }}名)</p>
          <div class="grid grid-cols-4 gap-1 text-center">
            <div class="bg-green-50 rounded-lg p-1"><p class="text-lg font-bold text-green-600">{{ attSummary.coaches.attending }}</p><p class="text-xs text-gray-400">参加</p></div>
            <div class="bg-red-50 rounded-lg p-1"><p class="text-lg font-bold text-red-500">{{ attSummary.coaches.absent }}</p><p class="text-xs text-gray-400">不参加</p></div>
            <div class="bg-amber-50 rounded-lg p-1"><p class="text-lg font-bold text-amber-500">{{ attSummary.coaches.undecided }}</p><p class="text-xs text-gray-400">未定</p></div>
            <div class="bg-slate-50 rounded-lg p-1"><p class="text-lg font-bold text-slate-400">{{ attSummary.coaches.notEntered }}</p><p class="text-xs text-gray-400">未入力</p></div>
          </div>
        </div>
        <!-- 保護者（練習以外のみ） -->
        <div v-if="attSummary.parents && attSummary.parents.total > 0" class="bg-white rounded-xl shadow p-3">
          <p class="text-xs font-semibold text-gray-500 mb-2">👪 保護者 ({{ attSummary.parents.total }}名)</p>
          <div class="grid grid-cols-4 gap-1 text-center">
            <div class="bg-green-50 rounded-lg p-1"><p class="text-lg font-bold text-green-600">{{ attSummary.parents.attending }}</p><p class="text-xs text-gray-400">参加</p></div>
            <div class="bg-red-50 rounded-lg p-1"><p class="text-lg font-bold text-red-500">{{ attSummary.parents.absent }}</p><p class="text-xs text-gray-400">不参加</p></div>
            <div class="bg-amber-50 rounded-lg p-1"><p class="text-lg font-bold text-amber-500">{{ attSummary.parents.undecided }}</p><p class="text-xs text-gray-400">未定</p></div>
            <div class="bg-slate-50 rounded-lg p-1"><p class="text-lg font-bold text-slate-400">{{ attSummary.parents.notEntered }}</p><p class="text-xs text-gray-400">未入力</p></div>
          </div>
        </div>
      </div>

      <div v-if="attSummary.total === 0" class="text-center py-8 text-gray-400 text-sm">
        メンバーを先に登録してください
      </div>

      <!-- グループ別一覧 -->
      <div v-for="group in memberGroups" :key="group.label" class="bg-white rounded-2xl shadow mb-3 overflow-hidden">
        <div class="bg-gray-50 px-4 py-2 text-xs font-semibold text-gray-500">{{ group.label }} ({{ group.members.length }}名)</div>
        <div v-for="m in group.members" :key="m.id"
             class="flex items-center px-4 py-3 border-b last:border-0">
          <div class="flex-1">
            <p class="text-sm font-medium text-gray-800">{{ memberShortName(m) }}</p>
            <p v-if="m.grade" class="text-xs text-gray-400">{{ m.grade }}年生</p>
          </div>
          <div class="flex gap-1.5">
            <button @click="setAttStatus(m.id,'attending')"
                    :class="getAttStatus(m.id)==='attending'?'bg-green-500 text-white':'bg-gray-100 text-gray-500'"
                    class="w-9 h-9 rounded-lg text-sm font-bold">○</button>
            <button @click="setAttStatus(m.id,'absent')"
                    :class="getAttStatus(m.id)==='absent'?'bg-red-500 text-white':'bg-gray-100 text-gray-500'"
                    class="w-9 h-9 rounded-lg text-sm font-bold">×</button>
            <button @click="setAttStatus(m.id,'unknown')"
                    :class="getAttStatus(m.id)==='unknown'?'bg-amber-400 text-white':'bg-gray-100 text-gray-400'"
                    class="w-9 h-9 rounded-lg text-xs font-bold">未定</button>
            <span v-if="!attendance.find(a=>a.memberId===m.id)"
                  class="w-9 h-9 rounded-lg text-xs font-bold bg-slate-100 text-slate-300 flex items-center justify-center">未</span>
          </div>
        </div>
      </div>

      <button @click="saveAttendance" class="w-full bg-indigo-600 text-white py-3 rounded-xl font-semibold hover:bg-indigo-700 mt-2">
        出欠を保存
      </button>

      <!-- 助っ人 -->
      <div class="bg-white rounded-2xl shadow p-4 mt-4">
        <h3 class="text-sm font-semibold text-gray-700 mb-3">🤝 助っ人</h3>
        <div v-if="guests.length === 0" class="text-xs text-gray-400 mb-3">助っ人はいません</div>
        <div v-for="g in guests" :key="g.id" class="py-2 border-b last:border-0">
          <!-- 通常表示 -->
          <div v-if="editingGuestId !== g.id" class="flex items-center justify-between">
            <span class="text-sm font-medium flex items-center gap-2">
              <span class="text-xs bg-amber-100 text-amber-600 px-1.5 py-0.5 rounded font-semibold">助</span>
              {{ g.name }}<span v-if="g.fullName" class="text-gray-500 ml-1">（{{ g.fullName }}）</span>
              <span v-if="g.grade || g.number" class="text-xs text-gray-400">({{ g.grade ? g.grade + '年' : '' }}{{ g.number ? ' #' + g.number : '' }})</span>
            </span>
            <div class="flex gap-1">
              <button @click="startEditGuest(g)" class="text-xs text-indigo-400 hover:text-indigo-600 px-2 py-1">編集</button>
              <button @click="removeGuest(g.id)" class="text-xs text-red-400 hover:text-red-600 px-2 py-1">削除</button>
            </div>
          </div>
          <!-- 編集フォーム -->
          <div v-else class="space-y-2 mt-1">
            <input v-model="editGuest.name" placeholder="名前・ニックネーム（必須）"
                   class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400">
            <input v-model="editGuest.fullName" placeholder="フルネーム（任意）"
                   class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400">
            <div class="flex gap-2">
              <select v-model="editGuest.grade" class="flex-1 border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400">
                <option value="">学年（任意）</option>
                <option v-for="gr in [1,2,3,4,5,6]" :key="gr" :value="gr">{{ gr }}年生</option>
              </select>
              <input v-model="editGuest.number" placeholder="#番号" maxlength="3"
                     class="w-24 border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400">
            </div>
            <div class="flex gap-2">
              <button @click="saveEditGuest" class="flex-1 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700">保存</button>
              <button @click="cancelEditGuest" class="flex-1 py-2 border rounded-lg text-sm text-gray-600 hover:bg-gray-50">キャンセル</button>
            </div>
          </div>
        </div>
        <div class="mt-3 space-y-2">
          <input v-model="newGuestName" placeholder="名前・ニックネーム（必須）"
                 class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400">
          <input v-model="newGuestFullName" placeholder="フルネーム（任意）"
                 class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400">
          <div class="flex gap-2">
            <select v-model="newGuestGrade" class="flex-1 border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400">
              <option value="">学年（任意）</option>
              <option v-for="g in [1,2,3,4,5,6]" :key="g" :value="g">{{ g }}年生</option>
            </select>
            <input v-model="newGuestNumber" placeholder="#番号" maxlength="3"
                   class="w-24 border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400">
            <button @click="addGuest" class="px-4 py-2 bg-amber-500 text-white rounded-lg text-sm font-medium hover:bg-amber-600">追加</button>
          </div>
        </div>
      </div>
    </div>

    <!-- ===== 記録タブ ===== -->
    <div v-if="tab==='record'">
      <!-- サブタブ -->
      <div class="flex bg-gray-100 rounded-xl p-1 mb-4 gap-1">
        <button @click="recordSubTab='us'" :class="recordSubTab==='us'?'bg-white shadow text-indigo-700':'text-gray-500'"
                class="flex-1 py-2 rounded-lg text-xs font-semibold transition-all">自チーム</button>
        <button @click="recordSubTab='opp'" :class="recordSubTab==='opp'?'bg-white shadow text-indigo-700':'text-gray-500'"
                class="flex-1 py-2 rounded-lg text-xs font-semibold transition-all">相手チーム</button>
      </div>

      <!-- 相手チームの打席記録 -->
      <div v-if="recordSubTab==='opp'">
        <div class="bg-white rounded-2xl shadow mb-4 overflow-hidden">
          <div class="bg-gray-50 px-4 py-2 text-xs font-semibold text-gray-500 flex items-center justify-between">
            <span>相手チーム打席記録</span>
            <span class="text-xs text-gray-400">各マスをタップして記録</span>
          </div>
          <!-- イニング別グリッド -->
          <div class="overflow-x-auto">
            <table class="w-full text-xs">
              <thead>
                <tr class="bg-gray-50 border-b">
                  <th class="py-2 px-2 text-left text-gray-500 w-10">打順</th>
                  <th v-for="i in inningNums" :key="i" class="py-2 px-1 text-center text-gray-500 w-12">{{ i }}回</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="order in 9" :key="order" class="border-b last:border-0">
                  <td class="py-2 px-2 font-bold text-indigo-600 text-center">{{ order }}</td>
                  <td v-for="i in inningNums" :key="i" class="py-1 px-1 text-center">
                    <button @click="openOppAbModal(i, order)"
                            :class="getOppAb(i, order) ? abResultColor(getOppAb(i, order).result) : 'bg-gray-50 text-gray-300 hover:bg-gray-100'"
                            class="w-10 h-8 rounded-lg text-xs font-bold border border-gray-100">
                      {{ getOppAb(i, order) ? getOppAb(i, order).result : '+' }}
                    </button>
                  </td>
                </tr>
                <!-- アウト合計行 -->
                <tr class="bg-gray-50">
                  <td class="py-1.5 px-2 text-xs text-gray-400 font-semibold">OUT</td>
                  <td v-for="i in inningNums" :key="i" class="py-1.5 px-1 text-center">
                    <span :class="oppInningOuts(i)>=3 ? 'text-red-600 font-bold' : 'text-gray-500'" class="text-xs">{{ oppInningOuts(i) }}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <button @click="saveRecord" class="w-full bg-indigo-600 text-white py-3 rounded-xl font-semibold hover:bg-indigo-700 mb-4">
          記録を保存
        </button>

        <!-- 相手打席入力モーダル -->
        <div v-if="oppAbModal" class="fixed inset-x-4 bottom-20 bg-white rounded-2xl shadow-2xl border p-4 z-50">
          <p class="text-sm font-bold mb-3 text-gray-700">
            {{ oppAbModal.inning }}回 — {{ oppAbModal.order }}番打者
          </p>
          <div class="grid grid-cols-4 gap-2 mb-3">
            <button v-for="r in AT_BAT_RESULTS" :key="r.code"
                    @click="setOppAbResult(r.code)"
                    :class="abResultColor(r.code)"
                    class="py-2 rounded-lg text-xs font-bold flex flex-col items-center gap-0.5">
              <span class="font-bold">{{ r.label }}</span>
              <span class="text-xs opacity-70">{{ r.sub }}</span>
            </button>
          </div>
          <div class="flex gap-2">
            <button @click="setOppAbResult(null)" class="flex-1 py-2 border rounded-lg text-sm text-red-400 hover:bg-red-50">削除</button>
            <button @click="oppAbModal=null" class="flex-1 py-2 border rounded-lg text-sm text-gray-500 hover:bg-gray-50">キャンセル</button>
          </div>
        </div>
      </div>

      <!-- 自チーム記録 -->
      <div v-if="recordSubTab==='us'">
      <!-- 投手記録 -->
      <div class="bg-white rounded-2xl shadow mb-4 overflow-hidden">
        <div class="bg-gray-50 px-4 py-2 flex items-center justify-between">
          <span class="text-xs font-semibold text-gray-500">投手記録</span>
          <button @click="addPitcher" class="text-xs text-indigo-600 font-semibold">＋ 追加</button>
        </div>
        <div v-if="pitcherLog.length===0" class="px-4 py-4 text-xs text-gray-400">未入力</div>
        <div v-for="(p, i) in pitcherLog" :key="i" class="flex items-center px-4 py-2.5 border-b last:border-0 gap-3">
          <div class="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-bold text-xs flex-shrink-0">P</div>
          <div class="flex-1">
            <p class="text-sm font-medium">{{ memberShortName(store.getMember(p.memberId)) }}</p>
            <p class="text-xs text-gray-400">{{ p.fromInning }}回〜{{ p.toInning }}回</p>
          </div>
          <button @click="removePitcher(i)" class="text-red-400 text-xs">削除</button>
        </div>
      </div>

      <!-- 打席結果 -->
      <div class="bg-white rounded-2xl shadow mb-4 overflow-hidden">
        <div class="bg-gray-50 px-4 py-2 text-xs font-semibold text-gray-500">打席結果</div>
        <div v-if="orderedLineup.length===0" class="px-4 py-4 text-xs text-gray-400">オーダーを先に設定してください</div>
        <div v-for="entry in orderedLineup" :key="entry.memberId"
             class="flex items-start px-3 py-3 border-b last:border-0 gap-2">
          <div class="flex-shrink-0 w-6 text-center">
            <span class="text-xs font-bold text-indigo-600">{{ entry.order }}</span>
          </div>
          <div class="flex-1 min-w-0">
            <p class="text-sm font-medium mb-1.5">{{ memberShortName(store.getMember(entry.memberId)) }}</p>
            <div class="flex flex-wrap gap-1.5">
              <!-- 既存打席 -->
              <button v-for="ab in getMemberAtBats(entry.memberId)" :key="ab.inning"
                      @click="openAbModal(entry.memberId, ab.inning)"
                      :class="abResultColor(ab.result)"
                      class="px-2 py-1 rounded-lg text-xs font-bold">
                {{ ab.result }}<span class="text-xs opacity-60 ml-0.5">{{ ab.inning }}</span>
              </button>
              <!-- 追加ボタン -->
              <button @click="addAbInning(entry.memberId)"
                      class="px-2 py-1 rounded-lg text-xs bg-gray-100 text-gray-400 font-bold">＋</button>
            </div>
          </div>
        </div>
      </div>

      <button @click="saveRecord" class="w-full bg-indigo-600 text-white py-3 rounded-xl font-semibold hover:bg-indigo-700">
        記録を保存
      </button>

      <!-- 打席入力モーダル -->
      <div v-if="abModal" class="fixed inset-x-4 bottom-20 bg-white rounded-2xl shadow-2xl border p-4 z-50">
        <p class="text-sm font-bold mb-3 text-gray-700">
          {{ memberShortName(store.getMember(abModal.memberId)) }} — {{ abModal.inning }}回の結果
        </p>
        <div class="grid grid-cols-4 gap-2 mb-3">
          <button v-for="r in AT_BAT_RESULTS" :key="r.code"
                  @click="setAbResult(r.code)"
                  :class="abResultColor(r.code)"
                  class="py-2 rounded-lg text-xs font-bold flex flex-col items-center gap-0.5">
            <span class="font-bold">{{ r.label }}</span>
            <span class="text-xs opacity-70">{{ r.sub }}</span>
          </button>
        </div>
        <div class="flex gap-2">
          <button @click="setAbResult(null)" class="flex-1 py-2 border rounded-lg text-sm text-red-400 hover:bg-red-50">削除</button>
          <button @click="abModal=null" class="flex-1 py-2 border rounded-lg text-sm text-gray-500 hover:bg-gray-50">キャンセル</button>
        </div>
      </div>

      <!-- 投手追加モーダル -->
      <div v-if="pitcherModal" class="fixed inset-x-4 bottom-20 bg-white rounded-2xl shadow-2xl border p-4 z-50">
        <p class="text-sm font-bold mb-3">投手を登録</p>
        <div class="space-y-3">
          <div>
            <label class="block text-xs text-gray-500 mb-1">投手</label>
            <select v-model="pitcherInningEdit.memberId" class="w-full border rounded-lg px-3 py-2 text-sm">
              <option value="">選択</option>
              <option v-for="m in playerMembers" :key="m.id" :value="m.id">{{ memberShortName(m) }}</option>
            </select>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs text-gray-500 mb-1">開始回</label>
              <select v-model="pitcherInningEdit.fromInning" class="w-full border rounded-lg px-3 py-2 text-sm">
                <option v-for="n in inningNums" :key="n" :value="n">{{ n }}回</option>
              </select>
            </div>
            <div>
              <label class="block text-xs text-gray-500 mb-1">終了回</label>
              <select v-model="pitcherInningEdit.toInning" class="w-full border rounded-lg px-3 py-2 text-sm">
                <option v-for="n in inningNums" :key="n" :value="n">{{ n }}回</option>
              </select>
            </div>
          </div>
        </div>
        <div class="flex gap-2 mt-4">
          <button @click="pitcherModal=false" class="flex-1 py-2 border rounded-lg text-sm text-gray-500">キャンセル</button>
          <button @click="savePitcher" class="flex-1 py-2 bg-indigo-600 text-white rounded-lg text-sm font-semibold">登録</button>
        </div>
      </div>
      </div><!-- /recordSubTab us -->
    </div>

    </template><!-- /v-if holiday -->
  </div>
</div>
  `
};

// ── 成績統計 ────────────────────────────────────
const Stats = {
  setup() {
    const filterType  = ref('all'); // 'all' | 'game' | 'scrimmage'
    const selectedYear = ref('all');

    function calcRecord(evs) {
      const played = evs.filter(e => e.result);
      const wins   = played.filter(e => e.result === 'win').length;
      const losses = played.filter(e => e.result === 'lose').length;
      const draws  = played.filter(e => e.result === 'draw').length;
      const total  = played.length;
      const winPct = total ? (wins / total * 100).toFixed(1) + '%' : '-';
      const avgUs  = total ? (played.reduce((s,e)=>s+totalScore(e.score?.us),0)/total).toFixed(1) : '-';
      const avgThem= total ? (played.reduce((s,e)=>s+totalScore(e.score?.them),0)/total).toFixed(1) : '-';
      return { wins, losses, draws, total, winPct, avgUs, avgThem };
    }

    function fiscalYear(dateStr) {
      if (!dateStr) return null;
      const [y, m] = dateStr.split('-').map(Number);
      return m >= 4 ? y : y - 1;
    }

    const availableYears = computed(() => {
      const years = new Set(store.gameEvents.map(e => fiscalYear(e.date)).filter(v => v !== null));
      return [...years].sort().reverse();
    });

    function byYear(evs) {
      if (selectedYear.value === 'all') return evs;
      const fy = Number(selectedYear.value);
      return evs.filter(e => fiscalYear(e.date) === fy);
    }

    const tournamentEvents = computed(() => byYear(store.events.filter(e => e.type==='game'||e.type==='tournament')));
    const scrimmageEvents  = computed(() => byYear(store.events.filter(e => e.type==='scrimmage')));
    const allGameEvents    = computed(() => byYear(store.gameEvents));

    const tRec = computed(() => calcRecord(tournamentEvents.value));
    const sRec = computed(() => calcRecord(scrimmageEvents.value));
    const aRec = computed(() => calcRecord(allGameEvents.value));

    const filteredGames = computed(() => {
      let evs;
      if (filterType.value === 'game')      evs = tournamentEvents.value;
      else if (filterType.value === 'scrimmage') evs = scrimmageEvents.value;
      else evs = allGameEvents.value;
      return sortedEvents(evs).reverse();
    });

    // スコア入力モーダル
    const scoreModal = ref(null);
    const modalUs    = ref([]);
    const modalThem  = ref([]);

    function openScoreModal(ev) {
      scoreModal.value = ev;
      const len = ev.innings || 7;
      modalUs.value   = Array.from({ length: len }, (_, i) => ev.score?.us?.[i]   ?? 0);
      modalThem.value = Array.from({ length: len }, (_, i) => ev.score?.them?.[i] ?? 0);
    }
    function saveModalScore() {
      if (!scoreModal.value) return;
      const us    = modalUs.value.map(Number);
      const them  = modalThem.value.map(Number);
      const usT   = us.reduce((a,b)=>a+b,0);
      const themT = them.reduce((a,b)=>a+b,0);
      const result = (usT > 0 || themT > 0) ? (usT > themT ? 'win' : usT < themT ? 'lose' : 'draw') : null;
      store.updateEvent(scoreModal.value.id, { score: { us, them }, result });
      scoreModal.value = null;
    }
    function inningArr(ev) { return Array.from({ length: ev.innings || 7 }, (_, i) => i); }

    return { filterType, selectedYear, availableYears, tRec, sRec, aRec, filteredGames, store, totalScore, navigate, scoreModal, modalUs, modalThem, openScoreModal, saveModalScore, inningArr, eventTypeLabel };
  },
  template: `
<div class="max-w-2xl mx-auto px-4 py-6 space-y-5">
  <div class="flex items-center justify-between">
    <h1 class="text-xl font-bold text-gray-800">📊 成績統計</h1>
    <select v-model="selectedYear" class="border rounded-lg px-3 py-1.5 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-400">
      <option value="all">全期間</option>
      <option v-for="y in availableYears" :key="y" :value="y">{{ y }}年度</option>
    </select>
  </div>

  <!-- 大会戦績 -->
  <div class="bg-white rounded-2xl shadow p-4">
    <h2 class="text-sm font-semibold text-indigo-600 mb-3">🏆 大会</h2>
    <div class="flex gap-4 justify-around text-center mb-3">
      <div><p class="text-3xl font-bold text-green-600">{{ tRec.wins }}</p><p class="text-xs text-gray-500 mt-0.5">勝</p></div>
      <div><p class="text-3xl font-bold text-red-500">{{ tRec.losses }}</p><p class="text-xs text-gray-500 mt-0.5">敗</p></div>
      <div><p class="text-3xl font-bold text-gray-400">{{ tRec.draws }}</p><p class="text-xs text-gray-500 mt-0.5">分</p></div>
    </div>
    <div class="grid grid-cols-4 gap-2 text-center border-t pt-3">
      <div><p class="text-base font-bold text-indigo-600">{{ tRec.total }}</p><p class="text-xs text-gray-400">試合</p></div>
      <div><p class="text-base font-bold text-indigo-600">{{ tRec.winPct }}</p><p class="text-xs text-gray-400">勝率</p></div>
      <div><p class="text-base font-bold text-blue-600">{{ tRec.avgUs }}</p><p class="text-xs text-gray-400">平均得点</p></div>
      <div><p class="text-base font-bold text-red-400">{{ tRec.avgThem }}</p><p class="text-xs text-gray-400">平均失点</p></div>
    </div>
  </div>

  <!-- 練習試合戦績 -->
  <div class="bg-white rounded-2xl shadow p-4">
    <h2 class="text-sm font-semibold text-blue-600 mb-3">⚾ 練習試合</h2>
    <div class="flex gap-4 justify-around text-center mb-3">
      <div><p class="text-3xl font-bold text-green-600">{{ sRec.wins }}</p><p class="text-xs text-gray-500 mt-0.5">勝</p></div>
      <div><p class="text-3xl font-bold text-red-500">{{ sRec.losses }}</p><p class="text-xs text-gray-500 mt-0.5">敗</p></div>
      <div><p class="text-3xl font-bold text-gray-400">{{ sRec.draws }}</p><p class="text-xs text-gray-500 mt-0.5">分</p></div>
    </div>
    <div class="grid grid-cols-4 gap-2 text-center border-t pt-3">
      <div><p class="text-base font-bold text-indigo-600">{{ sRec.total }}</p><p class="text-xs text-gray-400">試合</p></div>
      <div><p class="text-base font-bold text-indigo-600">{{ sRec.winPct }}</p><p class="text-xs text-gray-400">勝率</p></div>
      <div><p class="text-base font-bold text-blue-600">{{ sRec.avgUs }}</p><p class="text-xs text-gray-400">平均得点</p></div>
      <div><p class="text-base font-bold text-red-400">{{ sRec.avgThem }}</p><p class="text-xs text-gray-400">平均失点</p></div>
    </div>
  </div>

  <!-- 累計 -->
  <div class="bg-indigo-50 rounded-2xl shadow p-4 border border-indigo-100">
    <h2 class="text-sm font-semibold text-indigo-700 mb-3">📈 累計（大会＋練習試合）</h2>
    <div class="flex gap-4 justify-around text-center mb-3">
      <div><p class="text-3xl font-bold text-green-600">{{ aRec.wins }}</p><p class="text-xs text-gray-500 mt-0.5">勝</p></div>
      <div><p class="text-3xl font-bold text-red-500">{{ aRec.losses }}</p><p class="text-xs text-gray-500 mt-0.5">敗</p></div>
      <div><p class="text-3xl font-bold text-gray-400">{{ aRec.draws }}</p><p class="text-xs text-gray-500 mt-0.5">分</p></div>
    </div>
    <div class="grid grid-cols-4 gap-2 text-center border-t border-indigo-200 pt-3">
      <div><p class="text-base font-bold text-indigo-700">{{ aRec.total }}</p><p class="text-xs text-gray-400">試合</p></div>
      <div><p class="text-base font-bold text-indigo-700">{{ aRec.winPct }}</p><p class="text-xs text-gray-400">勝率</p></div>
      <div><p class="text-base font-bold text-blue-600">{{ aRec.avgUs }}</p><p class="text-xs text-gray-400">平均得点</p></div>
      <div><p class="text-base font-bold text-red-400">{{ aRec.avgThem }}</p><p class="text-xs text-gray-400">平均失点</p></div>
    </div>
    <div class="mt-3 text-center">
      <p class="text-xs text-indigo-500">選手数：{{ store.members.filter(m=>!m.type||m.type==='player').length }}名</p>
    </div>
  </div>

  <!-- 試合一覧 -->
  <div class="bg-white rounded-2xl shadow p-4">
    <div class="flex items-center justify-between mb-3">
      <h2 class="text-sm font-semibold text-gray-500">試合一覧</h2>
      <div class="flex gap-1 bg-gray-100 rounded-lg p-0.5">
        <button @click="filterType='all'"
                :class="filterType==='all'?'bg-white shadow text-indigo-700':'text-gray-500'"
                class="px-2.5 py-1 rounded-md text-xs font-semibold">全て</button>
        <button @click="filterType='game'"
                :class="filterType==='game'?'bg-white shadow text-indigo-700':'text-gray-500'"
                class="px-2.5 py-1 rounded-md text-xs font-semibold">大会</button>
        <button @click="filterType='scrimmage'"
                :class="filterType==='scrimmage'?'bg-white shadow text-indigo-700':'text-gray-500'"
                class="px-2.5 py-1 rounded-md text-xs font-semibold">練習試合</button>
      </div>
    </div>
    <div v-if="!filteredGames.length" class="text-center py-6 text-gray-400 text-sm">試合がありません</div>
    <div v-for="ev in filteredGames" :key="ev.id" class="py-2.5 border-b last:border-0">
      <div class="flex items-center gap-2">
        <span :class="ev.result==='win'?'bg-green-100 text-green-700':ev.result==='lose'?'bg-red-100 text-red-600':ev.result==='draw'?'bg-gray-100 text-gray-600':'bg-blue-50 text-blue-400'"
              class="text-xs font-bold px-2 py-0.5 rounded-full flex-shrink-0 w-8 text-center">
          {{ ev.result==='win'?'勝':ev.result==='lose'?'敗':ev.result==='draw'?'分':'未' }}
        </span>
        <span :class="ev.type==='game'||ev.type==='tournament'?'bg-indigo-100 text-indigo-700':'bg-blue-100 text-blue-700'"
              class="text-xs px-1.5 py-0.5 rounded font-medium flex-shrink-0">
          {{ ev.type==='game'||ev.type==='tournament'?'大会':'練習試合' }}
        </span>
        <div class="flex-1 cursor-pointer min-w-0" @click="navigate('#/events/'+ev.id)">
          <p class="text-sm font-medium text-gray-800 truncate">
            {{ ev.tournamentName ? ev.tournamentName + ' ' : '' }}vs {{ ev.opponent||'未定' }}
          </p>
          <p class="text-xs text-gray-400">{{ ev.date }}</p>
        </div>
        <span v-if="ev.result" class="font-mono text-sm font-bold flex-shrink-0">{{ totalScore(ev.score?.us) }}-{{ totalScore(ev.score?.them) }}</span>
        <button @click="openScoreModal(ev)"
                class="text-xs border border-indigo-300 text-indigo-600 px-2 py-1 rounded-lg hover:bg-indigo-50 flex-shrink-0">
          スコア
        </button>
      </div>
    </div>
  </div>

  <!-- スコア入力モーダル -->
  <div v-if="scoreModal" class="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4">
    <div class="bg-white rounded-2xl shadow-xl w-full max-w-lg p-6">
      <h2 class="text-lg font-bold mb-1">スコア入力</h2>
      <p class="text-sm text-gray-500 mb-4">{{ scoreModal.date }} vs {{ scoreModal.opponent||'未定' }}</p>
      <div class="overflow-x-auto">
        <table class="w-full text-sm mb-4">
          <thead>
            <tr class="bg-gray-50">
              <th class="py-2 px-2 text-left text-gray-500 text-xs w-16">チーム</th>
              <th v-for="i in inningArr(scoreModal)" :key="i" class="py-2 px-1 text-center text-gray-500 text-xs w-10">{{ i+1 }}</th>
              <th class="py-2 px-2 text-center text-gray-700 text-xs w-10">計</th>
            </tr>
          </thead>
          <tbody>
            <tr class="border-t">
              <td class="py-2 px-2 font-semibold text-indigo-700 text-xs">自チーム</td>
              <td v-for="(_, i) in modalUs" :key="i" class="py-1 px-0.5">
                <input v-model="modalUs[i]" type="number" min="0" max="99"
                       class="w-9 text-center border rounded-lg py-1 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400">
              </td>
              <td class="text-center font-bold text-indigo-700">{{ modalUs.reduce((a,b)=>a+(+b),0) }}</td>
            </tr>
            <tr class="border-t bg-gray-50">
              <td class="py-2 px-2 font-semibold text-gray-600 text-xs">{{ scoreModal.opponent||'相手' }}</td>
              <td v-for="(_, i) in modalThem" :key="i" class="py-1 px-0.5">
                <input v-model="modalThem[i]" type="number" min="0" max="99"
                       class="w-9 text-center border rounded-lg py-1 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 bg-gray-50">
              </td>
              <td class="text-center font-bold text-gray-600">{{ modalThem.reduce((a,b)=>a+(+b),0) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="text-xs text-gray-400 text-center mb-4">保存すると勝敗が自動判定されます</p>
      <div class="flex gap-3">
        <button @click="scoreModal=null" class="flex-1 border border-gray-300 text-gray-700 py-2 rounded-xl text-sm font-semibold hover:bg-gray-50">キャンセル</button>
        <button @click="saveModalScore" class="flex-1 bg-indigo-600 text-white py-2 rounded-xl text-sm font-semibold hover:bg-indigo-700">保存</button>
      </div>
    </div>
  </div>

  <!-- データ管理 -->
  <div class="bg-white rounded-2xl shadow p-5">
    <h2 class="text-sm font-semibold text-gray-500 mb-3">データ管理</h2>
    <div class="flex gap-3 mb-3">
      <button @click="store.exportData()" class="flex-1 border border-indigo-300 text-indigo-700 py-2.5 rounded-xl text-sm font-semibold hover:bg-indigo-50">
        📤 エクスポート
      </button>
      <label class="flex-1 border border-gray-300 text-gray-700 py-2.5 rounded-xl text-sm font-semibold hover:bg-gray-50 text-center cursor-pointer">
        📥 インポート
        <input type="file" accept=".json" class="hidden" @change="importFile">
      </label>
    </div>
  </div>
</div>
  `,
  methods: {
    importFile(e) {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const ok = store.importData(ev.target.result);
        alert(ok ? 'インポートしました！' : 'ファイルの形式が正しくありません');
      };
      reader.readAsText(file);
    }
  }
};

// ── ライブゲーム管理 ────────────────────────────
const LiveGame = {
  props: ['eventId'],
  setup(props) {
    const ev = computed(() => store.getEvent(props.eventId));

    // スコア
    const innings    = ref(7);
    const scoreUs    = ref([]);
    const scoreThem  = ref([]);
    const curInning  = ref(1);   // 現在イニング (1〜)
    const isTop      = ref(true); // true=表(先攻), false=裏(後攻)

    // BSO
    const balls   = ref(0);
    const strikes = ref(0);
    const outs    = ref(0);

    // タイマー
    const gameStartTime = ref('');
    const timerRunning  = ref(false);
    const timerElapsed  = ref(0);
    let   timerInterval = null;
    const TIMER_LIMIT   = 50 * 60;

    const timerDisplay = computed(() => {
      const t = timerElapsed.value;
      return `${Math.floor(t/60).toString().padStart(2,'0')}:${(t%60).toString().padStart(2,'0')}`;
    });
    const timerRemain = computed(() => {
      const r = TIMER_LIMIT - timerElapsed.value;
      if (r <= 0) return '00:00';
      return `${Math.floor(r/60).toString().padStart(2,'0')}:${(r%60).toString().padStart(2,'0')}`;
    });
    const timerOver50 = computed(() => timerElapsed.value >= TIMER_LIMIT);
    const timerOver45 = computed(() => timerElapsed.value >= 45 * 60);
    const timerPct    = computed(() => Math.min(timerElapsed.value / TIMER_LIMIT * 100, 100));

    function startTimer() {
      if (timerRunning.value) return;
      if (!gameStartTime.value) {
        const n = new Date();
        gameStartTime.value = n.getHours().toString().padStart(2,'0') + ':' + n.getMinutes().toString().padStart(2,'0');
      }
      timerRunning.value = true;
      timerInterval = setInterval(() => { timerElapsed.value++; }, 1000);
    }
    function pauseTimer() { timerRunning.value = false; clearInterval(timerInterval); }
    function resetTimer() {
      if (!confirm('タイマーをリセットしますか？')) return;
      pauseTimer(); timerElapsed.value = 0; gameStartTime.value = '';
    }

    // イベントデータ読み込み
    Vue.watch(ev, (e) => {
      if (!e) return;
      innings.value   = e.innings || 7;
      const len = innings.value;
      scoreUs.value   = Array.from({length:len}, (_,i) => { const v=e.score?.us?.[i];   return v===undefined?0:v; });
      scoreThem.value = Array.from({length:len}, (_,i) => { const v=e.score?.them?.[i]; return v===undefined?0:v; });
      curInning.value    = e.liveInning    || 1;
      isTop.value        = e.liveIsTop     !== false;
      balls.value        = e.liveBalls     || 0;
      strikes.value      = e.liveStrikes   || 0;
      outs.value         = e.liveOuts      || 0;
      gameStartTime.value = e.gameStartTime || '';
      timerElapsed.value  = e.timerElapsed  || 0;
    }, { immediate: true });

    const totalUs   = computed(() => scoreUs.value.reduce((a,b)=>a+(Number(b)||0),0));
    const totalThem = computed(() => scoreThem.value.reduce((a,b)=>a+(Number(b)||0),0));

    function save() {
      store.updateEvent(props.eventId, {
        score:          { us: [...scoreUs.value], them: [...scoreThem.value] },
        innings:        innings.value,
        liveInning:     curInning.value,
        liveIsTop:      isTop.value,
        liveBalls:      balls.value,
        liveStrikes:    strikes.value,
        liveOuts:       outs.value,
        gameStartTime:  gameStartTime.value,
        timerElapsed:   timerElapsed.value,
      });
    }

    // イニング・表裏操作
    function nextHalf() {
      balls.value = 0; strikes.value = 0; outs.value = 0;
      if (!isTop.value) {
        // 裏→次の回の表
        if (curInning.value < innings.value) curInning.value++;
        isTop.value = true;
      } else {
        isTop.value = false;
      }
      save();
    }
    function prevHalf() {
      balls.value = 0; strikes.value = 0; outs.value = 0;
      if (isTop.value) {
        if (curInning.value > 1) { curInning.value--; isTop.value = false; }
      } else {
        isTop.value = true;
      }
      save();
    }

    // BSO 操作
    function tapBall() {
      if (balls.value >= 3) { balls.value = 0; } else { balls.value++; }
      save();
    }
    function tapStrike() {
      if (strikes.value >= 2) { strikes.value = 0; } else { strikes.value++; }
      save();
    }
    function tapOut() {
      if (outs.value >= 2) { outs.value = 0; } else { outs.value++; }
      save();
    }
    function resetBSO() { balls.value = 0; strikes.value = 0; outs.value = 0; save(); }

    // スコア変更
    function addScore(team, inning, delta) {
      const arr = team === 'us' ? scoreUs.value : scoreThem.value;
      const idx = inning - 1;
      const v = (Number(arr[idx]) || 0) + delta;
      arr[idx] = Math.max(0, v);
      save();
    }

    // 先攻後攻 (homeAway を一時的に上書きして入れ替え可能)
    // liveHomeAway: null=イベント設定に従う, 'home'/'away'=上書き
    const liveHomeAway = ref(null);
    const effectiveHomeAway = computed(() => liveHomeAway.value || ev.value?.homeAway || 'home');

    const homeTeam  = computed(() => effectiveHomeAway.value === 'home' ? store.teamName : (ev.value?.opponent || '相手'));
    const awayTeam  = computed(() => effectiveHomeAway.value === 'home' ? (ev.value?.opponent || '相手') : store.teamName);
    const battingTeam = computed(() => isTop.value ? awayTeam.value : homeTeam.value);

    function swapHomeAway() {
      liveHomeAway.value = effectiveHomeAway.value === 'home' ? 'away' : 'home';
    }

    // ラインナップ・ベンチ
    const activeSlot = computed(() => {
      const e = ev.value;
      if (!e) return null;
      const slots = e.lineups || [];
      if (slots.length === 0) return null;
      return slots[0]; // 最初のスロット使用
    });

    const lineupRows = computed(() => {
      if (!activeSlot.value) return [];
      return (activeSlot.value.lineup || []).filter(r => r.memberId);
    });

    function getMemberById(id) {
      if (!id) return null;
      if (id.startsWith('guest_')) {
        const guests = ev.value?.guests || [];
        return guests.find(g => g.id === id) || null;
      }
      return store.getMember(id);
    }

    function playerLabel(id) {
      const m = getMemberById(id);
      if (!m) return id;
      const name = m.shortName || m.name || '';
      const num  = m.number ? `#${m.number}` : '';
      return num ? `${num} ${name}` : name;
    }

    // ベンチメンバー = 登録済みメンバーのうちスタメンに入っていない人
    const benchMembers = computed(() => {
      const starters = new Set((lineupRows.value || []).map(r => r.memberId).filter(Boolean));
      // 控えとして明示的にFPに設定されているメンバーもスタメン扱い
      if (activeSlot.value?.fpMemberId) starters.add(activeSlot.value.fpMemberId);
      return store.members.filter(m => !starters.has(m.id) && (m.type || 'player') === 'player');
    });

    // 交代履歴: スタメンと現在のメンバーIDが違う打順
    const substitutions = computed(() => {
      return (lineupRows.value || [])
        .filter(r => r.starterId && r.starterId !== r.memberId)
        .map(r => ({
          order: r.order,
          from: playerLabel(r.starterId),
          to:   playerLabel(r.memberId),
          reEntryUsed: r.reEntryUsed,
        }));
    });

    // 表示タブ
    const liveTab = ref('score'); // 'score' | 'lineup' | 'bench'

    Vue.onUnmounted(() => { pauseTimer(); });

    return { ev, innings, scoreUs, scoreThem, curInning, isTop,
      balls, strikes, outs, totalUs, totalThem,
      timerDisplay, timerRemain, timerOver50, timerOver45, timerPct, timerRunning,
      gameStartTime, startTimer, pauseTimer, resetTimer,
      nextHalf, prevHalf, tapBall, tapStrike, tapOut, resetBSO, addScore,
      homeTeam, awayTeam, battingTeam, swapHomeAway, effectiveHomeAway,
      lineupRows, benchMembers, substitutions, playerLabel, getMemberById,
      liveTab, positionLabel, navigate, store };
  },
  template: `
<div v-if="!ev" class="text-center py-20 text-gray-400">イベントが見つかりません</div>
<div v-else class="min-h-screen bg-gray-900 text-white flex flex-col select-none">

  <!-- ヘッダーバー -->
  <div class="flex items-center justify-between px-4 pt-safe pt-3 pb-2 bg-gray-900">
    <button @click="navigate('#/events/'+eventId)"
            class="text-gray-400 hover:text-white text-sm px-2 py-1">◀ 戻る</button>
    <span class="text-xs text-gray-400 font-medium">{{ ev.date }} {{ ev.opponent||'' }}</span>
    <!-- 先攻/後攻入れ替え -->
    <button @click="swapHomeAway"
            class="text-xs border border-gray-600 rounded-lg px-2 py-1 text-gray-400 hover:text-white hover:border-gray-400">
      {{ effectiveHomeAway==='home' ? '後攻→先攻' : '先攻→後攻' }}
    </button>
  </div>

  <!-- タブ切替 -->
  <div class="flex px-4 pb-2 gap-2">
    <button @click="liveTab='score'"
            :class="liveTab==='score'?'bg-indigo-600 text-white':'bg-gray-800 text-gray-400 hover:text-white'"
            class="flex-1 py-2 rounded-xl text-xs font-bold transition-colors">スコア</button>
    <button @click="liveTab='lineup'"
            :class="liveTab==='lineup'?'bg-indigo-600 text-white':'bg-gray-800 text-gray-400 hover:text-white'"
            class="flex-1 py-2 rounded-xl text-xs font-bold transition-colors">
      スタメン<span v-if="substitutions.length" class="ml-1 bg-orange-500 text-white text-xs rounded-full px-1">{{ substitutions.length }}</span>
    </button>
    <button @click="liveTab='bench'"
            :class="liveTab==='bench'?'bg-indigo-600 text-white':'bg-gray-800 text-gray-400 hover:text-white'"
            class="flex-1 py-2 rounded-xl text-xs font-bold transition-colors">ベンチ</button>
  </div>

  <!-- ===== スコアタブ ===== -->
  <template v-if="liveTab==='score'">

  <!-- タイマーバー -->
  <div class="px-4 pb-3">
    <div class="relative bg-gray-800 rounded-2xl overflow-hidden">
      <!-- 進捗バー -->
      <div class="absolute inset-0 rounded-2xl transition-all duration-1000"
           :class="timerOver50?'bg-red-900/60':timerOver45?'bg-orange-900/40':'bg-green-900/30'"
           :style="{ width: timerPct + '%' }"></div>
      <div class="relative flex items-center justify-between px-4 py-2.5 gap-4">
        <div class="flex items-center gap-3">
          <span :class="timerOver50?'text-red-400 animate-pulse':timerOver45?'text-orange-400':'text-green-400'"
                class="text-2xl font-mono font-bold tabular-nums">{{ timerDisplay }}</span>
          <div class="text-right">
            <div :class="timerOver50?'text-red-300':timerOver45?'text-orange-300':'text-gray-300'"
                 class="text-xs font-semibold">残り {{ timerRemain }}</div>
            <div v-if="gameStartTime" class="text-xs text-gray-500">開始 {{ gameStartTime }}</div>
          </div>
        </div>
        <div class="flex gap-2">
          <button v-if="!timerRunning" @click="startTimer"
                  class="px-4 py-1.5 bg-green-600 text-white rounded-lg text-sm font-bold hover:bg-green-500">▶</button>
          <button v-else @click="pauseTimer"
                  class="px-4 py-1.5 bg-yellow-500 text-white rounded-lg text-sm font-bold hover:bg-yellow-400">⏸</button>
          <button @click="resetTimer"
                  class="px-3 py-1.5 border border-gray-600 rounded-lg text-sm text-gray-400 hover:text-white">↺</button>
        </div>
      </div>
    </div>
    <div v-if="timerOver50" class="text-center text-red-400 text-xs font-bold mt-1 animate-pulse">⚠ 50分経過</div>
  </div>

  <!-- イニング表示 & 切替 -->
  <div class="flex items-center justify-center gap-4 px-4 pb-3">
    <button @click="prevHalf" class="w-10 h-10 rounded-full bg-gray-700 flex items-center justify-center text-gray-300 text-lg hover:bg-gray-600">◀</button>
    <div class="text-center">
      <div class="text-3xl font-black text-white">{{ curInning }}<span class="text-lg font-bold text-gray-400">回</span></div>
      <div class="flex items-center justify-center gap-2 mt-0.5">
        <span :class="isTop?'bg-blue-500 text-white':'bg-gray-700 text-gray-400'" class="text-xs px-2.5 py-0.5 rounded-full font-bold">表</span>
        <span :class="!isTop?'bg-orange-500 text-white':'bg-gray-700 text-gray-400'" class="text-xs px-2.5 py-0.5 rounded-full font-bold">裏</span>
      </div>
      <div class="text-xs text-gray-400 mt-0.5">攻撃: {{ battingTeam }}</div>
    </div>
    <button @click="nextHalf" class="w-10 h-10 rounded-full bg-gray-700 flex items-center justify-center text-gray-300 text-lg hover:bg-gray-600">▶</button>
  </div>

  <!-- スコアボード -->
  <div class="mx-4 mb-3 bg-gray-800 rounded-2xl overflow-hidden">
    <div class="overflow-x-auto">
      <table class="w-full text-sm">
        <thead>
          <tr class="bg-gray-700/60">
            <th class="py-1.5 px-3 text-left text-xs font-semibold text-gray-400 w-16">チーム</th>
            <th v-for="i in innings" :key="i"
                :class="i===curInning?'bg-indigo-600/40 text-indigo-300':'text-gray-500'"
                class="py-1.5 px-1.5 text-center text-xs font-semibold w-9">{{ i }}</th>
            <th class="py-1.5 px-3 text-center text-xs font-bold text-gray-300 w-10">計</th>
          </tr>
        </thead>
        <tbody>
          <!-- 先攻（表が攻撃側） -->
          <tr class="border-t border-gray-700">
            <td class="py-2 px-3 text-xs font-semibold text-gray-300 truncate max-w-16">{{ awayTeam }}<span class="ml-1 text-blue-400 text-xs">先</span></td>
            <td v-for="(_, i) in scoreUs" :key="i"
                :class="(i+1)===curInning?'bg-indigo-600/20':''"
                class="py-1 px-1 text-center">
              <div v-if="effectiveHomeAway==='home'" class="flex flex-col items-center gap-0.5">
                <button @click="addScore('us',i+1,1)" class="w-8 text-xs text-indigo-400 hover:text-indigo-200">＋</button>
                <span class="text-base font-bold text-white tabular-nums">{{ scoreUs[i] }}</span>
                <button @click="addScore('us',i+1,-1)" class="w-8 text-xs text-gray-500 hover:text-gray-300">−</button>
              </div>
              <div v-else class="flex flex-col items-center gap-0.5">
                <button @click="addScore('them',i+1,1)" class="w-8 text-xs text-indigo-400 hover:text-indigo-200">＋</button>
                <span class="text-base font-bold text-white tabular-nums">{{ scoreThem[i] }}</span>
                <button @click="addScore('them',i+1,-1)" class="w-8 text-xs text-gray-500 hover:text-gray-300">−</button>
              </div>
            </td>
            <td class="py-2 px-3 text-center">
              <span class="text-xl font-black" :class="effectiveHomeAway==='home'?(totalUs>totalThem?'text-green-400':totalUs<totalThem?'text-red-400':'text-white'):(totalThem>totalUs?'text-green-400':totalThem<totalUs?'text-red-400':'text-white')">
                {{ effectiveHomeAway==='home' ? totalUs : totalThem }}
              </span>
            </td>
          </tr>
          <!-- 後攻（裏が攻撃側） -->
          <tr class="border-t border-gray-700 bg-gray-800/50">
            <td class="py-2 px-3 text-xs font-semibold text-indigo-300 truncate max-w-16">{{ homeTeam }}<span class="ml-1 text-orange-400 text-xs">後</span></td>
            <td v-for="(_, i) in scoreThem" :key="i"
                :class="(i+1)===curInning?'bg-indigo-600/20':''"
                class="py-1 px-1 text-center">
              <div v-if="effectiveHomeAway==='home'" class="flex flex-col items-center gap-0.5">
                <button @click="addScore('them',i+1,1)" class="w-8 text-xs text-indigo-400 hover:text-indigo-200">＋</button>
                <span class="text-base font-bold text-white tabular-nums">{{ scoreThem[i] }}</span>
                <button @click="addScore('them',i+1,-1)" class="w-8 text-xs text-gray-500 hover:text-gray-300">−</button>
              </div>
              <div v-else class="flex flex-col items-center gap-0.5">
                <button @click="addScore('us',i+1,1)" class="w-8 text-xs text-indigo-400 hover:text-indigo-200">＋</button>
                <span class="text-base font-bold text-white tabular-nums">{{ scoreUs[i] }}</span>
                <button @click="addScore('us',i+1,-1)" class="w-8 text-xs text-gray-500 hover:text-gray-300">−</button>
              </div>
            </td>
            <td class="py-2 px-3 text-center">
              <span class="text-xl font-black" :class="effectiveHomeAway==='home'?(totalThem>totalUs?'text-green-400':totalThem<totalUs?'text-red-400':'text-white'):(totalUs>totalThem?'text-green-400':totalUs<totalThem?'text-red-400':'text-white')">
                {{ effectiveHomeAway==='home' ? totalThem : totalUs }}
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>

  <!-- BSO カウンター -->
  <div class="mx-4 mb-4 bg-gray-800 rounded-2xl p-4">
    <div class="flex items-center justify-between mb-3">
      <span class="text-xs font-semibold text-gray-400 tracking-widest">B S O カウント</span>
      <button @click="resetBSO" class="text-xs text-gray-500 hover:text-gray-300 px-2 py-1 border border-gray-700 rounded-lg">リセット</button>
    </div>
    <div class="grid grid-cols-3 gap-3">
      <!-- Ball -->
      <div @click="tapBall" class="bg-gray-700 hover:bg-gray-600 active:bg-gray-500 rounded-xl p-3 cursor-pointer transition-colors text-center">
        <div class="text-xs font-bold text-green-400 mb-2 tracking-widest">BALL</div>
        <div class="flex justify-center gap-1.5 mb-2">
          <div v-for="i in 3" :key="i"
               :class="i<=balls?'bg-green-400':'bg-gray-600'"
               class="w-5 h-5 rounded-full transition-colors"></div>
        </div>
        <div class="text-3xl font-black" :class="balls>=3?'text-green-400':'text-white'">{{ balls }}</div>
      </div>
      <!-- Strike -->
      <div @click="tapStrike" class="bg-gray-700 hover:bg-gray-600 active:bg-gray-500 rounded-xl p-3 cursor-pointer transition-colors text-center">
        <div class="text-xs font-bold text-yellow-400 mb-2 tracking-widest">STRIKE</div>
        <div class="flex justify-center gap-1.5 mb-2">
          <div v-for="i in 2" :key="i"
               :class="i<=strikes?'bg-yellow-400':'bg-gray-600'"
               class="w-5 h-5 rounded-full transition-colors"></div>
        </div>
        <div class="text-3xl font-black" :class="strikes>=2?'text-yellow-400':'text-white'">{{ strikes }}</div>
      </div>
      <!-- Out -->
      <div @click="tapOut" class="bg-gray-700 hover:bg-gray-600 active:bg-gray-500 rounded-xl p-3 cursor-pointer transition-colors text-center">
        <div class="text-xs font-bold text-red-400 mb-2 tracking-widest">OUT</div>
        <div class="flex justify-center gap-1.5 mb-2">
          <div v-for="i in 2" :key="i"
               :class="i<=outs?'bg-red-400':'bg-gray-600'"
               class="w-5 h-5 rounded-full transition-colors"></div>
        </div>
        <div class="text-3xl font-black" :class="outs>=2?'text-red-400':'text-white'">{{ outs }}</div>
      </div>
    </div>
    <p class="text-xs text-gray-600 text-center mt-2">各マスをタップしてカウントアップ（最大でリセット）</p>
  </div>

  <!-- 合計スコア大表示 -->
  <div class="mx-4 mb-6 bg-gray-800 rounded-2xl p-4">
    <div class="flex items-center justify-center gap-6">
      <div class="text-center flex-1">
        <p class="text-xs text-gray-400 mb-1 truncate">{{ awayTeam }}<span class="ml-1 text-blue-400">先</span></p>
        <p class="text-5xl font-black tabular-nums" :class="(effectiveHomeAway==='home'?totalUs:totalThem) > (effectiveHomeAway==='home'?totalThem:totalUs) ? 'text-green-400' : 'text-white'">
          {{ effectiveHomeAway==='home' ? totalUs : totalThem }}
        </p>
      </div>
      <div class="text-2xl font-bold text-gray-600">−</div>
      <div class="text-center flex-1">
        <p class="text-xs text-indigo-400 mb-1 truncate">{{ homeTeam }}<span class="ml-1 text-orange-400">後</span></p>
        <p class="text-5xl font-black tabular-nums" :class="(effectiveHomeAway==='home'?totalThem:totalUs) > (effectiveHomeAway==='home'?totalUs:totalThem) ? 'text-green-400' : 'text-white'">
          {{ effectiveHomeAway==='home' ? totalThem : totalUs }}
        </p>
      </div>
    </div>
  </div>

  </template><!-- /スコアタブ -->

  <!-- ===== スタメンタブ ===== -->
  <template v-if="liveTab==='lineup'">
  <div class="px-4 pb-4 flex flex-col gap-3">

    <!-- スタメン一覧 -->
    <div class="bg-gray-800 rounded-2xl overflow-hidden">
      <div class="px-4 py-2.5 bg-gray-700/50 text-xs font-bold text-gray-300 tracking-wider">スタメン</div>
      <div v-if="lineupRows.length===0" class="px-4 py-6 text-center text-gray-500 text-sm">ラインナップ未登録</div>
      <div v-for="row in lineupRows" :key="row.order"
           class="flex items-center gap-3 px-4 py-2.5 border-t border-gray-700/50">
        <!-- 打順 -->
        <span class="w-6 text-center text-xs font-black text-gray-400">{{ row.order }}</span>
        <!-- ポジション -->
        <span class="text-center text-xs font-bold rounded px-1.5 py-0.5 whitespace-nowrap"
              :class="row.position?'bg-indigo-600/40 text-indigo-300':'bg-gray-700 text-gray-500'">
          {{ row.position ? positionLabel(row.position) : '−' }}
        </span>
        <!-- 選手名 (交代表示) -->
        <div class="flex-1 min-w-0">
          <div v-if="row.starterId && row.starterId !== row.memberId" class="flex items-center gap-1 flex-wrap">
            <span class="text-gray-500 text-xs line-through">{{ playerLabel(row.starterId) }}</span>
            <span class="text-orange-400 text-xs">→</span>
            <span class="text-white text-sm font-semibold">{{ playerLabel(row.memberId) }}</span>
            <span v-if="row.reEntryUsed" class="text-xs bg-yellow-700 text-yellow-200 px-1 rounded">再</span>
          </div>
          <span v-else class="text-white text-sm font-semibold">{{ playerLabel(row.memberId) }}</span>
        </div>
        <!-- DP表示 -->
        <span v-if="row.isDP" class="text-xs text-yellow-400 font-bold">DP</span>
      </div>
    </div>

    <!-- 交代履歴 -->
    <div v-if="substitutions.length" class="bg-gray-800 rounded-2xl overflow-hidden">
      <div class="px-4 py-2.5 bg-orange-900/40 text-xs font-bold text-orange-300 tracking-wider">交代履歴</div>
      <div v-for="(sub, i) in substitutions" :key="i"
           class="flex items-center gap-2 px-4 py-2.5 border-t border-gray-700/50">
        <span class="w-6 text-center text-xs font-black text-gray-400">{{ sub.order }}</span>
        <span class="text-gray-400 text-sm line-through">{{ sub.from }}</span>
        <span class="text-orange-400 text-sm">→</span>
        <span class="text-white text-sm font-semibold">{{ sub.to }}</span>
        <span v-if="sub.reEntryUsed" class="text-xs bg-yellow-700 text-yellow-200 px-1.5 py-0.5 rounded ml-auto">リエントリー</span>
      </div>
    </div>
    <p v-else class="text-center text-xs text-gray-600">交代なし</p>

  </div>
  </template><!-- /スタメンタブ -->

  <!-- ===== ベンチタブ ===== -->
  <template v-if="liveTab==='bench'">
  <div class="px-4 pb-4">
    <div class="bg-gray-800 rounded-2xl overflow-hidden">
      <div class="px-4 py-2.5 bg-gray-700/50 text-xs font-bold text-gray-300 tracking-wider">ベンチメンバー</div>
      <div v-if="benchMembers.length===0" class="px-4 py-6 text-center text-gray-500 text-sm">ベンチメンバーなし</div>
      <div v-for="m in benchMembers" :key="m.id"
           class="flex items-center gap-3 px-4 py-2.5 border-t border-gray-700/50">
        <span class="w-10 text-center text-xs font-bold text-indigo-400">{{ m.number ? '#'+m.number : '−' }}</span>
        <span class="flex-1 text-white text-sm font-semibold">{{ m.shortName || m.name }}</span>
        <span class="text-xs text-gray-500">{{ m.grade ? m.grade+'年' : '' }}</span>
        <div class="flex gap-1 flex-wrap justify-end max-w-28">
          <span v-for="pos in (m.positions||[])" :key="pos"
                class="text-xs bg-gray-700 text-gray-300 px-1.5 py-0.5 rounded">{{ positionLabel(pos) }}</span>
        </div>
      </div>
    </div>
  </div>
  </template><!-- /ベンチタブ -->

</div>
  `
};

// ── グラウンド予約管理 ──────────────────────────
const GROUND_USAGE = [
  { code: 'practice',  label: '練習',     color: 'green'  },
  { code: 'game',      label: '試合',     color: 'indigo' },
  { code: 'reserved',  label: '確保',     color: 'blue'   },
  { code: 'other',     label: 'その他',   color: 'gray'   },
];
const GROUND_STATUS = [
  { code: 'confirmed',   label: '確定',     color: 'green'  },
  { code: 'pending',     label: '申請中',   color: 'yellow' },
  { code: 'cancelled',   label: 'キャンセル', color: 'red'  },
  { code: 'unavailable', label: '使用不可', color: 'red'    },
];

const GroundSchedule = {
  setup() {
    const today = new Date();
    const calYear  = ref(today.getFullYear());
    const calMonth = ref(today.getMonth()); // 0-indexed
    const modal    = ref(false);
    const editing  = ref(null);
    const viewMode = ref('calendar'); // 'calendar' | 'list'

    const form = Vue.reactive({
      date: '', timeStart: '', timeEnd: '',
      groundName: '', usage: 'practice', status: 'confirmed', notes: '', unavailableReason: '',
    });

    function resetForm() {
      Object.assign(form, { date: '', timeStart: '', timeEnd: '', groundName: '', usage: 'practice', status: 'confirmed', notes: '', unavailableReason: '' });
    }

    function dateStr(d) {
      return `${calYear.value}-${String(calMonth.value + 1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    }

    const calDays = computed(() => {
      const first = new Date(calYear.value, calMonth.value, 1).getDay();
      const last  = new Date(calYear.value, calMonth.value + 1, 0).getDate();
      const days  = [];
      for (let i = 0; i < first; i++) days.push(null);
      for (let d = 1; d <= last; d++) days.push(d);
      return days;
    });

    function reservationsOnDay(d) {
      return store.groundReservations
        .filter(r => r.date === dateStr(d))
        .sort((a, b) => (a.timeStart || '') < (b.timeStart || '') ? -1 : 1);
    }

    const monthReservations = computed(() =>
      [...store.groundReservations]
        .filter(r => {
          const [y, m] = (r.date || '').split('-').map(Number);
          return y === calYear.value && m === calMonth.value + 1;
        })
        .sort((a, b) => (a.date + (a.timeStart || '')) < (b.date + (b.timeStart || '')) ? -1 : 1)
    );

    // 年/月をまたぐリスト表示用 (今後3ヶ月)
    const upcomingReservations = computed(() => {
      const todayStr = new Date().toISOString().slice(0, 10);
      return [...store.groundReservations]
        .filter(r => r.date >= todayStr)
        .sort((a, b) => (a.date + (a.timeStart || '')) < (b.date + (b.timeStart || '')) ? -1 : 1);
    });

    function prevMonth() {
      if (calMonth.value === 0) { calYear.value--; calMonth.value = 11; }
      else calMonth.value--;
    }
    function nextMonth() {
      if (calMonth.value === 11) { calYear.value++; calMonth.value = 0; }
      else calMonth.value++;
    }
    function isToday(d) { return dateStr(d) === today.toISOString().slice(0,10); }

    function openAdd(date = '') {
      editing.value = null;
      resetForm();
      form.date = date;
      modal.value = true;
    }
    function openEdit(r) {
      editing.value = r.id;
      Object.assign(form, { date: r.date, timeStart: r.timeStart || '', timeEnd: r.timeEnd || '', groundName: r.groundName || '', usage: r.usage || 'practice', status: r.status || 'confirmed', notes: r.notes || '', unavailableReason: r.unavailableReason || '' });
      modal.value = true;
    }
    function save() {
      if (!form.date) return alert('日付を選択してください');
      const data = { date: form.date, timeStart: form.timeStart, timeEnd: form.timeEnd, groundName: form.groundName.trim(), usage: form.usage, status: form.status, notes: form.notes.trim(), unavailableReason: form.status === 'unavailable' ? form.unavailableReason.trim() : '' };
      if (editing.value) { store.updateGround(editing.value, data); modal.value = false; }
      else { store.addGround(data); modal.value = false; }
    }
    function del(r) {
      if (confirm(`「${r.date} ${r.groundName || 'グラウンド'}」の予約を削除しますか？`)) store.deleteGround(r.id);
    }

    function usageLabel(code)  { return GROUND_USAGE.find(u => u.code === code)?.label  || code; }
    function statusLabel(code) { return GROUND_STATUS.find(s => s.code === code)?.label || code; }
    function usageColor(code)  {
      const u = GROUND_USAGE.find(u => u.code === code);
      return u ? `bg-${u.color}-100 text-${u.color}-700` : 'bg-gray-100 text-gray-600';
    }
    function statusColor(code) {
      if (code === 'unavailable') return 'bg-red-600 text-white';
      const s = GROUND_STATUS.find(s => s.code === code);
      return s ? `bg-${s.color}-100 text-${s.color}-700` : 'bg-gray-100 text-gray-600';
    }
    function isUnavailable(r) { return r.status === 'unavailable'; }

    return { calYear, calMonth, calDays, modal, form, editing, viewMode,
      monthReservations, upcomingReservations, reservationsOnDay,
      prevMonth, nextMonth, isToday, openAdd, openEdit, save, del,
      GROUND_USAGE, GROUND_STATUS, usageLabel, statusLabel, usageColor, statusColor, isUnavailable,
      navigate, store };
  },
  template: `
<div class="max-w-2xl mx-auto px-4 py-6">
  <div class="flex items-center justify-between mb-4">
    <h1 class="text-xl font-bold text-gray-800">⛳ グラウンド管理</h1>
    <div class="flex gap-2">
      <button @click="viewMode = viewMode==='calendar'?'list':'calendar'"
              class="text-xs border rounded-lg px-3 py-1.5 text-gray-600 hover:bg-gray-50">
        {{ viewMode==='calendar' ? '📋 リスト' : '📅 カレンダー' }}
      </button>
      <button @click="openAdd()"
              class="text-xs bg-green-600 text-white rounded-lg px-3 py-1.5 font-semibold hover:bg-green-700">＋ 追加</button>
    </div>
  </div>

  <!-- カレンダービュー -->
  <div v-if="viewMode==='calendar'">
    <div class="flex items-center justify-between mb-3">
      <button @click="prevMonth" class="w-8 h-8 rounded-full bg-white shadow text-gray-600 hover:bg-gray-100 flex items-center justify-center">◀</button>
      <span class="font-semibold text-gray-700">{{ calYear }}年 {{ calMonth + 1 }}月</span>
      <button @click="nextMonth" class="w-8 h-8 rounded-full bg-white shadow text-gray-600 hover:bg-gray-100 flex items-center justify-center">▶</button>
    </div>
    <div class="bg-white rounded-2xl shadow overflow-hidden mb-4">
      <div class="grid grid-cols-7 bg-gray-50 border-b">
        <div v-for="d in ['日','月','火','水','木','金','土']" :key="d"
             class="py-2 text-center text-xs font-semibold text-gray-400">{{ d }}</div>
      </div>
      <div class="grid grid-cols-7">
        <div v-for="(day, idx) in calDays" :key="idx"
             :class="[day ? 'cursor-pointer' : '',
                      day && reservationsOnDay(day).some(isUnavailable) ? 'bg-red-50 hover:bg-red-100' :
                      isToday(day) && day ? 'bg-indigo-50 hover:bg-indigo-100' : day ? 'hover:bg-gray-50' : '']"
             class="min-h-14 border-b border-r border-gray-100 p-1"
             @click="day && openAdd(\`\${calYear}-\${String(calMonth+1).padStart(2,'00')}-\${String(day).padStart(2,'0')}\`)">
          <div v-if="day" class="flex items-center justify-between">
            <span :class="isToday(day) ? 'bg-indigo-600 text-white rounded-full font-bold' : 'text-gray-700'"
                  class="text-xs w-6 h-6 flex items-center justify-center">{{ day }}</span>
            <span v-if="reservationsOnDay(day).some(isUnavailable)" class="text-red-500 text-xs font-bold leading-none">✕</span>
          </div>
          <div v-for="r in reservationsOnDay(day)" :key="r.id"
               @click.stop="openEdit(r)"
               :class="isUnavailable(r) ? 'bg-red-600 text-white' : usageColor(r.usage)"
               class="text-xs rounded px-1 py-0.5 mt-0.5 truncate leading-tight cursor-pointer">
            <template v-if="isUnavailable(r)">✕ 使用不可</template>
            <template v-else>{{ r.timeStart ? r.timeStart.slice(0,5) : '' }} {{ r.groundName || usageLabel(r.usage) }}</template>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- リストビュー -->
  <div v-if="viewMode==='list'">
    <div v-if="upcomingReservations.length===0" class="text-center text-gray-400 py-10">予約はありません</div>
    <div v-for="r in upcomingReservations" :key="r.id"
         :class="isUnavailable(r) ? 'bg-red-50 border border-red-200' : 'bg-white'"
         class="rounded-xl shadow mb-2 px-4 py-3 flex items-start gap-3 cursor-pointer hover:opacity-90"
         @click="openEdit(r)">
      <div class="flex-shrink-0 text-center min-w-12">
        <p :class="isUnavailable(r) ? 'text-red-600 font-bold' : 'text-gray-400'" class="text-xs">{{ r.date?.slice(5,7) }}/{{ r.date?.slice(8,10) }}</p>
        <p class="text-xs text-gray-500">{{ ['日','月','火','水','木','金','土'][new Date(r.date+'T00:00').getDay()] }}曜</p>
        <span v-if="isUnavailable(r)" class="text-red-500 text-lg font-bold leading-none">✕</span>
      </div>
      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-2 flex-wrap">
          <span :class="isUnavailable(r) ? 'text-red-700 font-bold' : 'text-gray-800'" class="font-semibold text-sm">
            {{ isUnavailable(r) ? '使用不可' : (r.groundName || '（グラウンド名未入力）') }}
          </span>
          <span v-if="!isUnavailable(r)" :class="usageColor(r.usage)" class="text-xs px-2 py-0.5 rounded-full font-semibold">{{ usageLabel(r.usage) }}</span>
          <span :class="statusColor(r.status)" class="text-xs px-2 py-0.5 rounded-full font-semibold">{{ statusLabel(r.status) }}</span>
        </div>
        <p v-if="isUnavailable(r) && r.unavailableReason" class="text-xs text-red-600 mt-0.5 font-medium">理由: {{ r.unavailableReason }}</p>
        <p v-if="isUnavailable(r) && r.groundName" class="text-xs text-gray-400 mt-0.5">{{ r.groundName }}</p>
        <p v-if="r.timeStart || r.timeEnd" class="text-xs text-gray-400 mt-0.5">
          {{ r.timeStart || '' }}{{ r.timeStart && r.timeEnd ? '〜' : '' }}{{ r.timeEnd || '' }}
        </p>
        <p v-if="r.notes" class="text-xs text-gray-400 truncate">{{ r.notes }}</p>
      </div>
      <button @click.stop="del(r)" class="text-gray-300 hover:text-red-400 text-sm flex-shrink-0">🗑</button>
    </div>
  </div>

  <!-- 月の一覧（カレンダー下） -->
  <div v-if="viewMode==='calendar' && monthReservations.length > 0" class="mt-2">
    <h3 class="text-xs font-semibold text-gray-500 mb-2">{{ calMonth + 1 }}月の予約一覧</h3>
    <div v-for="r in monthReservations" :key="r.id"
         :class="isUnavailable(r) ? 'bg-red-50 border border-red-200' : 'bg-white'"
         class="rounded-xl shadow mb-2 px-4 py-3 flex items-start gap-3 cursor-pointer hover:opacity-90"
         @click="openEdit(r)">
      <div class="flex-shrink-0 text-center min-w-10">
        <p :class="isUnavailable(r) ? 'text-red-600' : 'text-indigo-600'" class="text-sm font-bold">{{ r.date?.slice(8,10) }}日</p>
        <p class="text-xs text-gray-400">{{ ['日','月','火','水','木','金','土'][new Date(r.date+'T00:00').getDay()] }}</p>
        <span v-if="isUnavailable(r)" class="text-red-500 text-base font-bold">✕</span>
      </div>
      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-2 flex-wrap">
          <span :class="isUnavailable(r) ? 'text-red-700 font-bold' : 'text-gray-800'" class="font-semibold text-sm">
            {{ isUnavailable(r) ? '使用不可' : (r.groundName || '（名称未入力）') }}
          </span>
          <span v-if="!isUnavailable(r)" :class="usageColor(r.usage)" class="text-xs px-2 py-0.5 rounded-full font-semibold">{{ usageLabel(r.usage) }}</span>
          <span :class="statusColor(r.status)" class="text-xs px-2 py-0.5 rounded-full font-semibold">{{ statusLabel(r.status) }}</span>
        </div>
        <p v-if="isUnavailable(r) && r.unavailableReason" class="text-xs text-red-600 mt-0.5 font-medium">理由: {{ r.unavailableReason }}</p>
        <p v-if="isUnavailable(r) && r.groundName" class="text-xs text-gray-400 mt-0.5">{{ r.groundName }}</p>
        <p v-if="r.timeStart || r.timeEnd" class="text-xs text-gray-400 mt-0.5">
          {{ r.timeStart || '' }}{{ r.timeStart && r.timeEnd ? '〜' : '' }}{{ r.timeEnd || '' }}
        </p>
        <p v-if="r.notes" class="text-xs text-gray-400 truncate">{{ r.notes }}</p>
      </div>
      <button @click.stop="del(r)" class="text-gray-300 hover:text-red-400 text-sm flex-shrink-0">🗑</button>
    </div>
  </div>

  <!-- 入力モーダル -->
  <div v-if="modal" class="fixed inset-0 bg-black/40 z-50 flex items-end md:items-center justify-center p-4">
    <div class="bg-white rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto shadow-2xl">
      <div class="flex items-center justify-between px-5 py-4 border-b">
        <h3 class="font-bold text-gray-800">{{ editing ? '予約を編集' : 'グラウンド予約を追加' }}</h3>
        <button @click="modal=false" class="text-gray-400 hover:text-gray-600 text-xl leading-none">×</button>
      </div>
      <div class="px-5 py-4 space-y-4">
        <div>
          <label class="block text-xs font-medium text-gray-600 mb-1">日付 <span class="text-red-400">*</span></label>
          <input v-model="form.date" type="date" class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400">
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-medium text-gray-600 mb-1">開始時刻</label>
            <input v-model="form.timeStart" type="time" class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400">
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-600 mb-1">終了時刻</label>
            <input v-model="form.timeEnd" type="time" class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400">
          </div>
        </div>
        <div>
          <label class="block text-xs font-medium text-gray-600 mb-1">グラウンド名</label>
          <input v-model="form.groundName" type="text" placeholder="例: ○○公園グラウンド" class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400">
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-medium text-gray-600 mb-1">用途</label>
            <select v-model="form.usage" class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400">
              <option v-for="u in GROUND_USAGE" :key="u.code" :value="u.code">{{ u.label }}</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-600 mb-1">状況</label>
            <select v-model="form.status" class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400">
              <option v-for="s in GROUND_STATUS" :key="s.code" :value="s.code">{{ s.label }}</option>
            </select>
          </div>
        </div>
        <!-- 使用不可の理由 -->
        <div v-if="form.status==='unavailable'" class="bg-red-50 border border-red-200 rounded-xl p-3">
          <label class="block text-xs font-medium text-red-700 mb-1">使用不可の理由 <span class="text-red-400">*</span></label>
          <input v-model="form.unavailableReason" type="text" placeholder="例: 他団体予約、整備、悪天候など"
                 class="w-full border border-red-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-400 bg-white">
        </div>
        <div>
          <label class="block text-xs font-medium text-gray-600 mb-1">メモ</label>
          <textarea v-model="form.notes" rows="2" placeholder="連絡事項、注意点など" class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400 resize-none"></textarea>
        </div>
      </div>
      <div class="flex gap-3 px-5 pb-5">
        <button v-if="editing" @click="del({id:editing,date:form.date,groundName:form.groundName}); modal=false"
                class="px-4 py-2 border border-red-300 text-red-500 rounded-xl text-sm hover:bg-red-50">削除</button>
        <div class="flex-1"></div>
        <button @click="modal=false" class="px-4 py-2 border rounded-xl text-sm text-gray-500 hover:bg-gray-50">キャンセル</button>
        <button @click="save" class="px-6 py-2 bg-green-600 text-white rounded-xl text-sm font-semibold hover:bg-green-700">保存</button>
      </div>
    </div>
  </div>
</div>
  `
};

// ── ラインナップシミュレーター ──────────────────
const SIM_PATTERNS_KEY = 'softball_sim_patterns';
const SIM_DRAFT_KEY    = 'softball_sim_draft'; // legacy
const LineupSim = {
  setup() {
    const playerMembers = computed(() => [...store.members]
      .filter(m => !m.type || m.type === 'player')
      .sort((a, b) => {
        const capA = a.captain ? 0 : a.viceCaptain ? 1 : 2;
        const capB = b.captain ? 0 : b.viceCaptain ? 1 : 2;
        if (capA !== capB) return capA - capB;
        const gradeDiff = (b.grade||0) - (a.grade||0);
        if (gradeDiff !== 0) return gradeDiff;
        const ja = a.joinDate||'9999', jb = b.joinDate||'9999';
        if (ja !== jb) return ja < jb ? -1 : 1;
        return (Number(a.number)||999) - (Number(b.number)||999);
      })
    );

    // 状態
    const useDP      = ref(false);
    const lineup     = ref(Array.from({ length: 9 }, (_, i) => ({ order: i+1, memberId: '', position: '', isDP: false })));
    const fpMemberId = ref('');
    const fpPosition = ref('');
    const selectedPos = ref(null);

    // ── 複数パターン ──────────────────────────────
    const patterns       = ref([]);
    const activePatternIdx = ref(0);

    function emptyLineup() { return Array.from({ length: 9 }, (_, i) => ({ order: i+1, memberId: '', position: '', isDP: false })); }
    function makePattern(name) { return { id: Date.now().toString() + Math.random(), name, useDP: false, lineup: emptyLineup(), fpMemberId: '', fpPosition: '' }; }

    function applyPattern(p) {
      useDP.value      = p.useDP || false;
      lineup.value     = JSON.parse(JSON.stringify(p.lineup || emptyLineup()));
      fpMemberId.value = p.fpMemberId || '';
      fpPosition.value = p.fpPosition || '';
    }
    function syncActivePattern() {
      if (!patterns.value[activePatternIdx.value]) return;
      patterns.value[activePatternIdx.value] = {
        ...patterns.value[activePatternIdx.value],
        useDP: useDP.value, lineup: JSON.parse(JSON.stringify(lineup.value)),
        fpMemberId: fpMemberId.value, fpPosition: fpPosition.value,
      };
    }
    function switchPattern(idx) {
      syncActivePattern();
      activePatternIdx.value = idx;
      applyPattern(patterns.value[idx]);
    }
    function addPattern() {
      syncActivePattern();
      const names = 'ABCDEFGHIJ';
      const name = 'パターン' + (names[patterns.value.length] || (patterns.value.length + 1));
      patterns.value.push(makePattern(name));
      activePatternIdx.value = patterns.value.length - 1;
      applyPattern(patterns.value[activePatternIdx.value]);
    }
    function copyPattern() {
      syncActivePattern();
      const src = patterns.value[activePatternIdx.value];
      const copy = JSON.parse(JSON.stringify({ ...src, id: Date.now().toString(), name: src.name + 'コピー' }));
      patterns.value.push(copy);
      activePatternIdx.value = patterns.value.length - 1;
      applyPattern(patterns.value[activePatternIdx.value]);
    }
    function deletePattern() {
      if (patterns.value.length <= 1) return;
      if (!confirm(`「${patterns.value[activePatternIdx.value].name}」を削除しますか？`)) return;
      patterns.value.splice(activePatternIdx.value, 1);
      activePatternIdx.value = Math.min(activePatternIdx.value, patterns.value.length - 1);
      applyPattern(patterns.value[activePatternIdx.value]);
    }
    function renamePattern() {
      const p = patterns.value[activePatternIdx.value];
      const name = prompt('パターン名', p.name);
      if (name && name.trim()) p.name = name.trim();
    }

    function loadDraft() {
      store.loadLineupPatterns(saved => {
        if (saved && saved.length) {
          patterns.value = saved;
          activePatternIdx.value = 0;
          applyPattern(saved[0]);
        } else {
          // localStorage から読み込み、そのままFirestoreに移行
          let list = null;
          try {
            const raw = JSON.parse(localStorage.getItem(SIM_PATTERNS_KEY) || 'null') ||
                        JSON.parse(localStorage.getItem(SIM_DRAFT_KEY)    || 'null');
            if (raw) list = Array.isArray(raw) ? raw : [{ ...makePattern('パターンA'), ...raw }];
          } catch(e) {}
          if (!list) list = [makePattern('パターンA')];
          patterns.value = list;
          applyPattern(list[0]);
          // Firestoreへ自動移行（クラウド同期）
          store.saveLineupPatterns(JSON.parse(JSON.stringify(list)));
        }
      });
    }
    function saveDraft() {
      syncActivePattern();
      store.saveLineupPatterns(JSON.parse(JSON.stringify(patterns.value)));
      alert('オーダーを保存しました');
    }
    function clearDraft() {
      if (!confirm('このパターンをリセットしますか？')) return;
      lineup.value = emptyLineup();
      fpMemberId.value = ''; fpPosition.value = ''; useDP.value = false;
      syncActivePattern();
      store.saveLineupPatterns(JSON.parse(JSON.stringify(patterns.value)));
    }

    onMounted(loadDraft);

    // ドラッグ並び替え
    const dragFrom = ref(null);
    function onDragStart(idx) { dragFrom.value = idx; }
    function onDragOver(e) { e.preventDefault(); }
    function onDrop(idx) {
      if (dragFrom.value === null || dragFrom.value === idx) { dragFrom.value = null; return; }
      const arr = lineup.value;
      const [moved] = arr.splice(dragFrom.value, 1);
      arr.splice(idx, 0, moved);
      arr.forEach((l, i) => l.order = i + 1);
      dragFrom.value = null;
    }

    // フィールド図
    const FIELD_POS_LIST = FIELD_POSITIONS;
    function simPlayerName(posCode) {
      const entry = lineup.value.find(l => l.position === posCode);
      if (entry?.memberId) { const m = store.getMember(entry.memberId); return m ? memberShortName(m) : ''; }
      if (posCode === fpPosition.value && fpMemberId.value) { const m = store.getMember(fpMemberId.value); return m ? memberShortName(m) : ''; }
      return '';
    }
    function simAssign(posCode, memberId) {
      lineup.value.forEach(l => { if (l.position === posCode) l.position = ''; });
      if (memberId) {
        const existing = lineup.value.find(l => l.memberId === memberId);
        if (existing) existing.position = posCode;
        else {
          const empty = lineup.value.find(l => !l.memberId);
          if (empty) { empty.memberId = memberId; empty.position = posCode; }
          else if (lineup.value.length < 9) lineup.value.push({ order: lineup.value.length + 1, memberId, position: posCode, isDP: false });
        }
      }
      selectedPos.value = null;
    }

    function setDP(order) { lineup.value.forEach(l => l.isDP = l.order === order); }
    const dpOrder = computed(() => lineup.value.find(l => l.isDP)?.order);

    // 打順に選手を設定したとき、ポジションを自動入力
    function onMemberSelect(entry) {
      if (!entry.memberId) return;
      const m = store.getMember(entry.memberId);
      if (m?.positions?.length && !entry.position) entry.position = m.positions[0];
    }

    // テキスト出力（LINEやメモアプリへコピー）
    const showCopy = ref(false);
    const copyText = computed(() => {
      const lines = ['【打順・守備】'];
      lineup.value.filter(l => l.memberId).sort((a,b)=>a.order-b.order).forEach(l => {
        const m = store.getMember(l.memberId);
        const name = m ? memberShortName(m) : '?';
        const pos  = l.position ? posLabel(l.position) : '-';
        const dp   = l.isDP ? ' [DP]' : '';
        lines.push(`${l.order}. ${name}（${pos}）${dp}`);
      });
      if (useDP.value && fpMemberId.value) {
        const m = store.getMember(fpMemberId.value);
        const pos = fpPosition.value ? posLabel(fpPosition.value) : '-';
        lines.push(`FP. ${m ? memberShortName(m) : '?'}（${pos}）`);
      }
      return lines.join('\n');
    });
    function copyToClipboard() {
      navigator.clipboard?.writeText(copyText.value).then(() => alert('コピーしました！'));
    }

    // ベンチ外メンバー
    const benchMembers = computed(() => {
      const assignedIds = new Set(lineup.value.filter(l => l.memberId).map(l => l.memberId));
      if (useDP.value && fpMemberId.value) assignedIds.add(fpMemberId.value);
      return playerMembers.value.filter(m => !assignedIds.has(m.id));
    });
    // 各スロットで選択可能な選手（他スロット割り当て済みを除外）
    function availableForEntry(entry) {
      const assignedIds = new Set(lineup.value.filter(l => l.memberId && l !== entry).map(l => l.memberId));
      return playerMembers.value.filter(m => !assignedIds.has(m.id) || m.id === entry.memberId);
    }

    return { playerMembers, benchMembers, availableForEntry, useDP, lineup, fpMemberId, fpPosition, selectedPos, FIELD_POS_LIST, simPlayerName, simAssign, setDP, dpOrder, onMemberSelect, saveDraft, clearDraft, showCopy, copyText, copyToClipboard, POSITIONS, posLabel, memberShortName, navigate, store, onDragStart, onDragOver, onDrop, dragFrom, patterns, activePatternIdx, switchPattern, addPattern, copyPattern, deletePattern, renamePattern };
  },
  template: `
<div class="max-w-2xl mx-auto px-4 py-6 pb-24">
  <div class="flex items-center justify-between mb-3">
    <h1 class="text-xl font-bold text-gray-800">🎯 オーダー</h1>
    <div class="flex gap-2">
      <button @click="copyToClipboard" class="text-sm text-indigo-600 font-semibold border border-indigo-300 px-3 py-1.5 rounded-lg hover:bg-indigo-50">コピー</button>
      <button @click="clearDraft" class="text-sm text-gray-500 border border-gray-300 px-3 py-1.5 rounded-lg hover:bg-gray-50">リセット</button>
    </div>
  </div>

  <!-- パターンタブ -->
  <div class="flex gap-1.5 mb-4 overflow-x-auto pb-1">
    <button v-for="(p, i) in patterns" :key="p.id"
            @click="switchPattern(i)"
            @dblclick="renamePattern()"
            :class="activePatternIdx===i?'bg-indigo-600 text-white shadow':'bg-white border border-gray-300 text-gray-600'"
            class="px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap flex-shrink-0">
      {{ p.name }}
    </button>
    <button @click="addPattern" class="px-3 py-1.5 rounded-lg text-xs font-semibold bg-gray-100 text-gray-600 whitespace-nowrap flex-shrink-0" title="新規パターン">＋ 新規</button>
    <button @click="copyPattern" class="px-3 py-1.5 rounded-lg text-xs font-semibold bg-gray-100 text-gray-600 whitespace-nowrap flex-shrink-0" title="現在のパターンをコピー">📋 コピー</button>
    <button v-if="patterns.length>1" @click="deletePattern" class="px-2 py-1.5 rounded-lg text-xs font-semibold bg-red-50 text-red-400 whitespace-nowrap flex-shrink-0">🗑</button>
  </div>

  <!-- フィールド図 -->
  <div class="bg-white rounded-2xl shadow overflow-hidden mb-4">
    <svg viewBox="0 0 320 260" style="width:100%;display:block">
      <ellipse cx="160" cy="120" rx="152" ry="130" fill="#4ade80" opacity="0.35"/>
      <polygon points="160,230 252,145 160,58 68,145" fill="#fbbf24" opacity="0.4"/>
      <line x1="160" y1="230" x2="252" y2="145" stroke="white" stroke-width="1.5"/>
      <line x1="252" y1="145" x2="160" y2="58" stroke="white" stroke-width="1.5"/>
      <line x1="160" y1="58" x2="68" y2="145" stroke="white" stroke-width="1.5"/>
      <line x1="68" y1="145" x2="160" y2="230" stroke="white" stroke-width="1.5"/>
      <circle cx="160" cy="152" r="9" fill="#d97706" opacity="0.8"/>
      <rect x="153" y="222" width="14" height="14" fill="white" rx="2"/>
      <rect x="244" y="137" width="14" height="14" fill="white" rx="2"/>
      <rect x="153" y="50" width="14" height="14" fill="white" rx="2"/>
      <rect x="62" y="137" width="14" height="14" fill="white" rx="2"/>
      <g v-for="fp in FIELD_POS_LIST" :key="fp.code" @click="selectedPos=fp.code" style="cursor:pointer">
        <circle :cx="fp.x" :cy="fp.y" r="20"
                :fill="simPlayerName(fp.code)?'#6366f1':'rgba(255,255,255,0.88)'"
                :stroke="selectedPos===fp.code?'#f59e0b':'#6366f1'"
                stroke-width="2"/>
        <text :x="fp.x" :y="fp.y-5" text-anchor="middle" dominant-baseline="middle"
              font-size="7" :fill="simPlayerName(fp.code)?'#c7d2fe':'#9ca3af'">{{ fp.label }}</text>
        <text :x="fp.x" :y="fp.y+7" text-anchor="middle" dominant-baseline="middle"
              font-size="9" font-weight="bold"
              :fill="simPlayerName(fp.code)?'white':'#6366f1'">
          {{ simPlayerName(fp.code) || '+' }}
        </text>
      </g>
    </svg>
  </div>

  <!-- DP/FP -->
  <div class="bg-white rounded-2xl shadow p-3 mb-4 flex items-center gap-3">
    <label class="flex items-center gap-2 cursor-pointer select-none">
      <input type="checkbox" v-model="useDP" class="accent-indigo-600 w-4 h-4">
      <span class="text-sm font-medium text-gray-700">DP / FP ルールを使用する</span>
    </label>
  </div>

  <!-- 打順テーブル -->
  <div class="bg-white rounded-2xl shadow overflow-hidden mb-4">
    <div class="grid gap-0 bg-gray-50 px-3 py-2 text-xs font-semibold text-gray-500 border-b"
         :class="useDP ? 'grid-cols-12' : 'grid-cols-11'">
      <div class="col-span-1 text-center">≡</div>
      <div class="col-span-1">#</div>
      <div class="col-span-4">選手</div>
      <div class="col-span-4">守備位置</div>
      <div v-if="useDP" class="col-span-2 text-center">DP</div>
    </div>
    <div v-for="(entry, idx) in lineup" :key="entry.order"
         draggable="true"
         @dragstart="onDragStart(idx)"
         @dragover="onDragOver"
         @drop="onDrop(idx)"
         :class="dragFrom===idx ? 'opacity-40' : ''"
         class="grid gap-1 items-center px-2 py-2 border-b last:border-0 transition-opacity"
         :style="useDP ? 'grid-template-columns:repeat(12,minmax(0,1fr))' : 'grid-template-columns:repeat(11,minmax(0,1fr))'">
      <div class="col-span-1 text-center text-gray-400 cursor-grab active:cursor-grabbing text-base select-none">⠿</div>
      <div class="col-span-1 text-sm font-bold text-indigo-600">{{ entry.order }}</div>
      <div class="col-span-4">
        <select v-model="entry.memberId" @change="onMemberSelect(entry)"
                class="w-full border rounded-lg px-1 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-400">
          <option value="">-</option>
          <option v-for="m in availableForEntry(entry)" :key="m.id" :value="m.id">{{ m.isGuest ? '🤝 ' + m.name + (m.grade || m.number ? '(' + (m.grade ? m.grade + '年' : '') + (m.number ? ' #' + m.number : '') + ')' : '') : memberShortName(m) + '(' + m.grade + '年' + (m.number ? ' #' + m.number : '') + ')' }}</option>
        </select>
      </div>
      <div class="col-span-4">
        <select v-model="entry.position"
                class="w-full border rounded-lg px-1 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-400">
          <option value="">-</option>
          <option v-for="p in POSITIONS" :key="p.code" :value="p.code">{{ p.label }}</option>
        </select>
      </div>
      <div v-if="useDP" class="col-span-2 flex justify-center">
        <input type="radio" name="dp" :checked="entry.isDP" @change="setDP(entry.order)" class="accent-indigo-600 w-4 h-4">
      </div>
    </div>

    <!-- FP -->
    <div v-if="useDP" class="bg-amber-50 border-t border-amber-200 px-3 py-3">
      <p class="text-xs font-bold text-amber-700 mb-2">FP（フレックスプレイヤー）</p>
      <div class="grid grid-cols-2 gap-2">
        <select v-model="fpMemberId" class="border border-amber-300 rounded-lg px-2 py-1.5 text-xs bg-white">
          <option value="">選択</option>
          <option v-for="m in playerMembers" :key="m.id" :value="m.id">{{ memberShortName(m) }}</option>
        </select>
        <select v-model="fpPosition" class="border border-amber-300 rounded-lg px-2 py-1.5 text-xs bg-white">
          <option value="">守備位置</option>
          <option v-for="p in POSITIONS" :key="p.code" :value="p.code">{{ p.label }}</option>
        </select>
      </div>
    </div>
  </div>

  <!-- ベンチ外メンバー -->
  <div v-if="benchMembers.length" class="bg-white rounded-2xl shadow p-4 mb-4">
    <p class="text-xs font-semibold text-gray-500 mb-2">ベンチ外（{{ benchMembers.length }}名）</p>
    <div class="flex flex-wrap gap-2">
      <span v-for="m in benchMembers" :key="m.id"
            class="bg-gray-100 text-gray-600 text-xs px-2.5 py-1 rounded-full">
        {{ m.isGuest ? '🤝 ' + m.name + (m.grade || m.number ? '(' + (m.grade ? m.grade + '年' : '') + (m.number ? ' #' + m.number : '') + ')' : '') : memberShortName(m) + '(' + m.grade + '年' + (m.number ? ' #' + m.number : '') + ')' }}
      </span>
    </div>
  </div>

  <!-- 保存ボタン -->
  <button @click="saveDraft" class="w-full bg-indigo-600 text-white py-3 rounded-xl font-semibold hover:bg-indigo-700 mb-4">
    オーダーを保存
  </button>

  <!-- テキスト出力 -->
  <div class="bg-white rounded-2xl shadow p-4">
    <p class="text-xs font-semibold text-gray-500 mb-2">LINEやメモにコピー</p>
    <pre class="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{{ copyText }}</pre>
    <button @click="copyToClipboard" class="mt-3 w-full border border-indigo-300 text-indigo-600 py-2 rounded-xl text-sm font-semibold hover:bg-indigo-50">
      📋 クリップボードにコピー
    </button>
  </div>

  <!-- ポジション選択パネル -->
  <div v-if="selectedPos" class="fixed inset-x-4 bottom-20 bg-white rounded-2xl shadow-2xl border p-4 z-50">
    <p class="text-sm font-bold mb-3 text-gray-700">
      「{{ (FIELD_POS_LIST.find(p=>p.code===selectedPos)||{}).label }}」の選手を選択
    </p>
    <div class="grid grid-cols-3 gap-2 max-h-44 overflow-y-auto">
      <button v-for="m in playerMembers" :key="m.id"
              @click="simAssign(selectedPos, m.id)"
              class="px-2 py-2 rounded-lg border text-sm hover:bg-indigo-50 text-left truncate"
              :class="lineup.some(l=>l.memberId===m.id&&l.position===selectedPos)?'border-indigo-500 bg-indigo-50 font-semibold':''">
        {{ memberShortName(m) }}
      </button>
    </div>
    <div class="flex gap-2 mt-3">
      <button @click="simAssign(selectedPos,'')" class="flex-1 py-2 border rounded-lg text-sm text-red-400 hover:bg-red-50">削除</button>
      <button @click="selectedPos=null" class="flex-1 py-2 border rounded-lg text-sm text-gray-500 hover:bg-gray-50">キャンセル</button>
    </div>
  </div>
</div>
  `
};

// ── ルーター ────────────────────────────────────
const App = {
  components: { Dashboard, Members, Schedule, EventDetail, Stats, LineupSim, GroundSchedule, LiveGame },
  setup() {
    const hash = ref(location.hash.replace('#', '') || '/');
    window.addEventListener('hashchange', () => {
      hash.value = location.hash.replace('#', '') || '/';
    });

    const isLive = computed(() => hash.value.startsWith('/live/'));

    const pageComponent = computed(() => {
      const h = hash.value;
      if (h === '/' || h === '') return Dashboard;
      if (h.startsWith('/members'))  return Members;
      if (h.startsWith('/schedule')) return Schedule;
      if (h.startsWith('/events/'))  return EventDetail;
      if (h.startsWith('/live/'))    return LiveGame;
      if (h === '/stats')            return Stats;
      if (h === '/sim')              return LineupSim;
      if (h === '/ground')           return GroundSchedule;
      return Dashboard;
    });

    const eventId = computed(() => {
      const m = hash.value.match(/^\/(events|live)\/(.+)$/);
      return m ? m[2] : null;
    });

    const navLinks = [
      { href: '#/', label: 'ホーム', icon: '🏠' },
      { href: '#/schedule', label: '日程', icon: '📅' },
      { href: '#/ground', label: 'グラウンド', icon: '⛳' },
      { href: '#/sim', label: 'オーダー', icon: '🎯' },
      { href: '#/stats', label: '成績', icon: '📊' },
    ];

    function isActive(href) {
      const path = href.replace('#', '');
      if (path === '/') return hash.value === '/' || hash.value === '';
      return hash.value.startsWith(path);
    }

    return { pageComponent, eventId, navLinks, isActive, isLive };
  },
  template: `
<div class="min-h-screen bg-gray-50">
  <!-- PCトップナビ (ライブ画面では非表示) -->
  <nav v-if="!isLive" class="hidden md:flex fixed top-0 left-0 right-0 bg-white border-b border-gray-200 z-50 h-14 items-center">
    <div class="max-w-2xl mx-auto w-full px-4 flex items-center gap-6">
      <span class="font-bold text-indigo-700 mr-4">⚾ Softball Manager</span>
      <a v-for="l in navLinks" :key="l.href" :href="l.href"
         :class="isActive(l.href)?'text-indigo-600 font-semibold border-b-2 border-indigo-600':'text-gray-500 hover:text-gray-800'"
         class="text-sm pb-0.5">{{ l.icon }} {{ l.label }}</a>
    </div>
  </nav>

  <!-- メインコンテンツ -->
  <div :class="isLive ? '' : 'md:pt-14 pb-20 md:pb-0'">
    <component :is="pageComponent" :eventId="eventId" />
  </div>

  <!-- モバイルボトムナビ (ライブ画面では非表示) -->
  <nav v-if="!isLive" class="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-50 flex h-16">
    <a v-for="l in navLinks" :key="l.href" :href="l.href"
       :class="isActive(l.href)?'text-indigo-600':'text-gray-400'"
       class="flex-1 flex flex-col items-center justify-center gap-0.5 text-xs font-medium">
      <span class="text-xl">{{ l.icon }}</span>
      <span>{{ l.label }}</span>
    </a>
  </nav>
</div>
  `
};

// ── 起動 ────────────────────────────────────────
store.init();
createApp(App).mount('#app');
})();
