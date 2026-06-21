const { useState, useEffect, useRef, useCallback } = React;

// ── Design Tokens ─────────────────────────
const GOLD    = '#F5C842';
const BG      = '#111111';
const CARD_BG = '#1a1a1a';
const BORDER  = '#282828';

const GRADE_COLOR = { C5: '#3D7A9A', C6: '#7A5C9A', C7: '#9A5C3A' };
const GRADE_LABEL = { C5: 'PS 사무장', C6: 'SP 선임사무장', C7: 'CP 수석사무장' };

// ── Streak & Habit utilities ──────────────
function todayKey() { return new Date().toLocaleDateString('ko-KR'); }
function yesterdayKey() { return new Date(Date.now() - 86400000).toLocaleDateString('ko-KR'); }

function readStreak() {
  try {
    const d = JSON.parse(localStorage.getItem('lm_streak') || '{}');
    if (!d.lastDate) return 0;
    if (d.lastDate === todayKey()) return d.count || 1;
    if (d.lastDate === yesterdayKey()) return d.count || 1;
    return 0;
  } catch { return 0; }
}

function touchStreak() {
  try {
    const d     = JSON.parse(localStorage.getItem('lm_streak') || '{}');
    const today = todayKey();
    const yest  = yesterdayKey();
    let count   = 1;
    if      (d.lastDate === today) count = d.count || 1;
    else if (d.lastDate === yest)  count = (d.count || 0) + 1;
    localStorage.setItem('lm_streak', JSON.stringify({ lastDate: today, count }));
    return count;
  } catch { return 1; }
}

function getRoutineDoneToday(grade) {
  try {
    const d = JSON.parse(localStorage.getItem('lm_today_done') || '{}');
    return d[grade] === todayKey();
  } catch { return false; }
}

function markRoutineDoneToday(grade) {
  try {
    const d = JSON.parse(localStorage.getItem('lm_today_done') || '{}');
    d[grade] = todayKey();
    localStorage.setItem('lm_today_done', JSON.stringify(d));
  } catch {}
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 6)  return '이른 새벽에도 오셨군요';
  if (h < 10) return '좋은 아침입니다';
  if (h < 13) return '오전 비행은 어떠셨나요';
  if (h < 18) return '오후에도 반갑습니다';
  if (h < 22) return '오늘도 수고하셨습니다';
  return '밤에도 오셨군요';
}

// ── Haptic ────────────────────────────────
function haptic(ms = 8) {
  try { navigator.vibrate && navigator.vibrate(ms); } catch {}
}

// ── Swipe hook ────────────────────────────
function useSwipe(onLeft, onRight, threshold = 48) {
  const startX = useRef(null);
  return {
    onTouchStart: e => { startX.current = e.touches[0].clientX; },
    onTouchEnd: e => {
      if (startX.current === null) return;
      const delta = e.changedTouches[0].clientX - startX.current;
      if (Math.abs(delta) > threshold) {
        haptic(6);
        if (delta < 0) onLeft();
        else onRight();
      }
      startX.current = null;
    },
  };
}

// ── Static Data ───────────────────────────
const DAILY_Q = {
  C5: { q: '오늘 이 비행, 내가 이끌겠는가?',             timing: '브리핑 직전' },
  C6: { q: '오늘 나는 이 팀의 흐름을 읽겠는가?',         timing: '탑승 직전' },
  C7: { q: '오늘 내 행동이 이 조직의 기준이 되겠는가?',   timing: '유니폼 입을 때' },
};

const CHECK = {
  C5: [
    { cat: '비행 운영', items: [
      { text: '브리핑에서 크루 이름을 부르고 구역·역할을 명확하게 배분했다',
        tip:  '브리핑 전 1분, 크루 명단과 구역 배치를 미리 소리 내어 확인해보세요.' },
      { text: '예상치 못한 상황에서 내가 먼저 판단하고 방향을 제시했다',
        tip:  '"제가 먼저 확인하겠습니다" 한 마디가 팀의 방향을 잡아줍니다.' },
      { text: '기내 갈등·문제가 생겼을 때 내가 해결의 중심에 있으려 했다',
        tip:  '문제 상황에서 크루보다 한 발 앞서 위치를 잡는 연습을 해보세요.' },
    ]},
    { cat: '후배 성장', items: [
      { text: '비행 후 후배에게 구체적인 피드백을 전달했다',
        tip:  '비행 후 딱 하나, 잘한 것 하나만 이야기하는 것으로 시작해보세요.' },
      { text: '후배가 먼저 시도해볼 수 있도록 기회를 주고 지켜봤다',
        tip:  '작은 업무 하나를 맡기고 결과보다 과정을 지켜봐 주세요.' },
    ]},
  ],
  C6: [
    { cat: '', items: [
      { text: "이번 비행의 문제가 '이번만의 상황'인지 '반복되는 흐름'인지 생각해봤다",
        tip:  '비행 후 짧은 메모 습관을 만들어보세요. 패턴은 기록에서 보입니다.' },
      { text: "함께 비행한 후배의 '지금 모습'뿐 아니라 '앞으로의 성장'을 생각해봤다",
        tip:  '"이 후배가 6개월 후 어떤 모습이길 바라는가?"를 한 번 적어보세요.' },
      { text: '오늘 비행에서 보고 느낀 것을 다음 비행과 연결해서 생각해봤다',
        tip:  '"오늘의 발견 한 줄" 메모가 다음 비행의 통찰이 됩니다.' },
      { text: "회사 정책·지침을 전달할 때 '왜'를 함께 이야기하려 했다",
        tip:  '"규정이니까"보다 "이 규정이 생긴 이유는..."으로 시작해보세요.' },
    ]},
  ],
  C7: [
    { cat: '', items: [
      { text: "오늘 내 행동이 '제주항공 객실사무장답다'고 느껴지는 순간이 있었다",
        tip:  '"오늘 내가 가장 사무장다웠던 순간"을 하루 한 번 떠올려보세요.' },
      { text: "후배들에게 '이렇게 해라'가 아닌 '왜 이래야 하는가'를 나누려 했다",
        tip:  '다음 브리핑에서 지시 하나에 이유를 붙여보세요. 한 문장이면 충분합니다.' },
      { text: '편한 편조일수록, 같은 기준을 유지하려 의식했다',
        tip:  '편한 편조일 때 "지금 내가 기준을 낮추고 있지 않은가?"를 체크해보세요.' },
      { text: "오늘 비행에서 후배가 '이런 사무장이 되고 싶다'고 느낄 만한 순간을 만들려 했다",
        tip:  '후배가 나를 보며 배울 순간을 오늘 하루 한 번만 의도적으로 만들어보세요.' },
    ]},
  ],
};

const OPENING_POOL = [
  { ctx: '비행 후',     text: '오늘 내가 더 잘 할 수 있었던 부분이 있으면 솔직하게 말해줘도 괜찮아요.' },
  { ctx: '비행 후',     text: '오늘 비행에서 나한테 하고 싶은 말이 있었으면 지금 해도 괜찮아요.' },
  { ctx: '비행 후',     text: '나 오늘 어땠어요? 솔직하게 얘기해줘요.' },
  { ctx: '비행 후',     text: '오늘 내가 놓친 게 있으면 알려줘요. 다음 비행에 반영할게요.' },
  { ctx: '비행 후',     text: '오늘 고마웠어요. 특히 어떤 순간이 좋았는지 나도 듣고 싶어서요.' },
  { ctx: '1:1 대화',   text: '내가 어떻게 하면 너한테 더 도움이 될 것 같아? 솔직하게 말해줘요.' },
  { ctx: '1:1 대화',   text: '요즘 비행하면서 불편한 점 있으면 편하게 말해줘요.' },
  { ctx: '1:1 대화',   text: '나한테 하고 싶은데 못 하고 있는 말이 있어요?' },
  { ctx: '1:1 대화',   text: '내가 바꿨으면 하는 게 있으면 말해줘요. 진지하게 듣겠어요.' },
  { ctx: '1:1 대화',   text: '나 요즘 어때요? 팀장으로서 말고, 그냥 사람으로서.' },
  { ctx: '브리핑',      text: '오늘 불명확한 게 있으면 지금 말해줘요. 제가 다시 설명할게요.' },
  { ctx: '브리핑',      text: '오늘 특별히 신경 쓰고 싶은 게 있으면 미리 말해줘요.' },
  { ctx: '브리핑',      text: '지금 질문 있는 분? 비행 중에 물어봐도 되지만 지금이 더 좋아요.' },
  { ctx: '브리핑',      text: '오늘 컨디션 어때요? 불편한 거 있으면 말해줘요.' },
  { ctx: '성장 지원',   text: '앞으로 어떤 사무장이 되고 싶어요? 같이 생각해보고 싶어서요.' },
  { ctx: '성장 지원',   text: '내가 도와줄 수 있는 게 있을까요? 구체적으로 말해줘요.' },
  { ctx: '성장 지원',   text: '지금 가장 어려운 게 뭐예요? 같이 풀어봐요.' },
  { ctx: '성장 지원',   text: '이번 비행에서 스스로 잘했다고 생각하는 거 있어요? 듣고 싶어요.' },
  { ctx: '피드백 요청', text: '내 피드백 방식이 도움이 됐나요? 솔직한 생각 듣고 싶어요.' },
  { ctx: '피드백 요청', text: '내가 칭찬보다 지적을 더 많이 하는 것 같아요? 느낀 점 말해줘요.' },
  { ctx: '피드백 요청', text: '나한테 피드백 받을 때 어떤 기분이 드는지 솔직하게 말해줘요.' },
  { ctx: '피드백 요청', text: '내가 바꿨으면 하는 말 습관이나 행동이 있으면 말해줘도 괜찮아요.' },
];

const CONTRAST = [
  ['브리핑을 충분히 한다',  '브리핑이 빠르다'],
  ['공정하게 피드백한다',   '칭찬은 없고 지적만'],
  ['크루가 편하게 여긴다',  '말하기 어렵다'],
  ['기준이 일관되다',       '어떨 땐 엄격하고\n어떨 땐 아니다'],
];

// ── SBI Evaluator (per-field) ─────────────
function evaluateSBI(s, b, i) {
  const fields = [];

  // ── S : 상황 ──────────────────────────────
  const sF = { label: 'S · 상황', val: s, issues: [], good: null };
  const vagueS = ['항상', '매번', '자주', '종종', '가끔', '맨날', '늘 '];
  const vagueFoundS = vagueS.filter(w => s.includes(w));
  const timeWords = ['중', '때', '후', '전', '비행', '브리핑', '탑승', '착륙', '이륙', '어제', '오늘', '지난', '에서', '동안'];

  if (s.trim().length < 3) {
    sF.issues.push({
      msg:     '상황이 비어 있어요. 언제, 어디서 있었던 일인지 한 줄이면 충분해요.',
      suggest: '"어제 김포 출발 브리핑에서"처럼 시간과 장소를 함께 써보세요.',
    });
  } else if (vagueFoundS.length > 0) {
    sF.issues.push({
      label:   `"${vagueFoundS[0]}"`,
      msg:     '특정 상황이 아니라 패턴이에요. 상황(S)은 하나의 구체적인 순간이어야 해요.',
      suggest: '"지난주 제주 비행 디센트 중"처럼 하나의 순간을 특정해보세요.',
    });
  } else {
    const hasTime = timeWords.some(w => s.includes(w));
    sF.good = hasTime
      ? '시간·장소가 명확해서 수신자가 어떤 상황인지 바로 떠올릴 수 있어요.'
      : '상황을 특정했군요. 시간이나 장소를 추가하면 더 명확해져요.';
  }
  fields.push(sF);

  // ── B : 행동 ──────────────────────────────
  const bF = { label: 'B · 행동', val: b, issues: [], good: null };
  const bLower = b.toLowerCase();
  const judgments = [
    ['나쁘',       '평가 표현이에요.',          '어떤 행동을 했는지 관찰 사실만 묘사해보세요.',                  '"카트 회수 신호 후에도 서비스를 계속했을 때"처럼 눈에 보이는 행동으로 써보세요.'],
    ['잘못',       '옳고 그름 판단이에요.',      '"잘못"보다 어떤 행동이 있었는지 사실만 써주세요.',              '"~을 하지 않았을 때" 형태로 바꿔보세요.'],
    ['틀렸',       '맞고 틀림 판단이에요.',      '판단 대신 관찰한 행동을 그대로 묘사해보세요.',                  '"이 상황에서 ~을 하지 않았을 때"처럼 구체적으로 써보세요.'],
    ['항상',       '과일반화예요.',              '"항상"은 수신자가 즉시 반박하고 싶게 만들어요.',                 '"이번에도" 또는 "이 상황에서"로 바꾸면 이번 순간에 집중할 수 있어요.'],
    ['맨날',       '과일반화예요.',              '"맨날"은 이번 비행의 이 순간에 집중하기 어렵게 해요.',           '"오늘 이 상황에서"로 바꿔보세요.'],
    ['절대로',     '극단적 표현이에요.',         '"절대로"는 상대를 방어적으로 만들어요.',                        '"이번에 ~하지 않았을 때"처럼 이번 순간에만 집중해보세요.'],
    ['불성실',     '성격 판단이에요.',           '"불성실"은 행동이 아니라 사람 자체를 공격하는 것처럼 들려요.',   '"체크리스트를 마치지 않은 상태로 비행을 시작했을 때"처럼 행동 사실만 써보세요.'],
    ['태도가',     '해석이에요.',               '"태도"는 관찰이 아니라 해석이에요.',                            '"~을 말했을 때" 또는 "~을 하지 않았을 때"로 구체화해보세요.'],
    ['성격이',     '성격 판단이에요.',           '"성격"은 피드백 대상이 아니에요.',                              '그 순간에 실제로 어떤 행동(또는 무행동)이 있었는지 써주세요.'],
    ['의도적',     '내면 추측이에요.',           '의도는 알 수 없어요. 보이는 행동만 담아주세요.',                 '"~을 했을 때"처럼 관찰한 것만 써보세요.'],
    ['무시',       '해석이에요.',               '"무시"는 관찰이 아니라 해석이에요.',                            '"호출에 응답하지 않았을 때"처럼 구체적인 행동으로 바꿔보세요.'],
    ['그러면 안',  '규칙 언급이에요.',           '규칙 언급보다 관찰한 행동 자체를 묘사해보세요.',                 '"~을 했을 때"처럼 보이는 행동만 써주세요.'],
  ];

  const foundJ = judgments.filter(([w]) => bLower.includes(w));

  if (b.trim().length < 5) {
    bF.issues.push({
      msg:     '행동 묘사가 너무 짧아요. 구체적으로 무엇을 했는지(또는 하지 않았는지) 써주세요.',
      suggest: '"카트 회수 신호 후에도 갤리에서 서비스를 계속했을 때"처럼 눈에 보이는 행동으로 써보세요.',
    });
  } else if (foundJ.length > 0) {
    foundJ.forEach(([w, type, msg, suggest]) => {
      bF.issues.push({ label: `"${w}" — ${type}`, msg, suggest });
    });
  } else {
    bF.good = '평가 없이 행동을 사실 그대로 묘사했어요. 수신자가 방어하지 않고 들을 수 있어요.';
  }
  fields.push(bF);

  // ── I : 영향 ──────────────────────────────
  const iF = { label: 'I · 영향', val: i, issues: [], good: null };
  const iLower = i.toLowerCase();
  const blames = [
    ['너 때문',      '비난 표현이에요.',     '"너 때문에"는 책임 귀속으로 들려요. 상대가 즉시 방어 모드가 돼요.',  '"그 상황에서 안전 확인이 어렵게 됐어요"처럼 결과 중심으로 바꿔보세요.'],
    ['탓에',         '책임 귀속이에요.',     '"탓에"는 원인 지목이에요. 어떤 상황이 생겼는지로 바꿔주세요.',       '"~한 상황이 됐어요"로 표현해보세요.'],
    ['실망이',       '감정 공격이에요.',     '"실망"은 수신자에게 감정 공격으로 받아들여질 수 있어요.',             '"~한 상황이 됐어요"처럼 실제 영향을 써보세요.'],
    ['화가 나',      '감정 표출이에요.',     '"화가 난다"는 피드백보다 감정 표출로 들려요.',                        '팀·업무·안전에 어떤 영향이 있었는지로 바꿔보세요.'],
    ['짜증',         '감정 표현이에요.',     '"짜증"은 감정 표현이에요. 어떤 결과가 생겼는지로 바꿔주세요.',        '"~이 어려워지는 상황이 됐어요"로 표현해보세요.'],
    ['무책임',       '성격 판단이에요.',     '"무책임"은 성격 판단이에요. 그 행동으로 생긴 실제 상황을 써주세요.',  '"~한 위험이 생길 수 있는 상황이었어요"로 바꿔보세요.'],
    ['때문에 힘들',  '개인 감정이에요.',     '개인 감정보다 팀·업무에 생긴 상황을 묘사해보세요.',                   '"~한 상황이 됐어요"로 바꿔보세요.'],
  ];

  const foundB = blames.filter(([w]) => iLower.includes(w));

  if (i.trim().length < 5) {
    iF.issues.push({
      msg:     '영향이 너무 짧아요. 그 행동으로 팀·업무·안전에 어떤 상황이 생겼는지 써주세요.',
      suggest: '"안전 점검이 미흡해지는 상황이 됐어요"처럼 구체적인 결과를 써보세요.',
    });
  } else if (foundB.length > 0) {
    foundB.forEach(([w, type, msg, suggest]) => {
      iF.issues.push({ label: `"${w}" — ${type}`, msg, suggest });
    });
  } else {
    const impactWords = ['됐어요', '됐습니다', '생겼', '어려움', '위험', '혼선', '지연', '안전', '크루', '승객'];
    const hasImpact = impactWords.some(w => iLower.includes(w));
    iF.good = hasImpact
      ? '비난 없이 실제 영향을 묘사했어요. 수신자가 스스로 돌아볼 수 있는 표현이에요.'
      : '감정 공격 없이 영향을 표현했네요. 팀·승객·안전에 어떤 상황이 생겼는지 구체화하면 더 설득력 있어요.';
  }
  fields.push(iF);

  // ── 수신자 반응 예상 ─────────────────────────
  const totalIssues = fields.reduce((sum, f) => sum + f.issues.length, 0);
  let emoji, reaction;
  if (totalIssues === 0) {
    emoji    = '✅';
    reaction = '"아, 그랬구나. 다음엔 신경 써야겠다." — 수용적 반응이 예상됩니다.';
  } else if (totalIssues <= 2) {
    emoji    = '⚠️';
    reaction = '"무슨 말인지는 알겠는데, 조금 억울한 느낌도 드네요." — 부분적 저항이 예상됩니다.';
  } else {
    emoji    = '🔴';
    reaction = '"왜 이런 말을 듣는 건지 모르겠어요. 일단 네, 하고 싶어집니다." — 방어적 반응이 예상됩니다.';
  }

  return { fields, totalIssues, emoji, reaction };
}

// SBI quality score (0-100) for live indicator
function sbiQuality(s, b, i) {
  const result = evaluateSBI(s, b, i);
  let score = 0;
  if (s.trim().length >= 3) score += 34;
  else if (s.trim().length >= 1) score += 10;
  if (b.trim().length >= 5) score += 33;
  else if (b.trim().length >= 1) score += 10;
  if (i.trim().length >= 5) score += 33;
  else if (i.trim().length >= 1) score += 10;
  const penalty = result.totalIssues * 18;
  return Math.min(100, Math.max(0, score - penalty));
}

// ── SBI Field Feedback card ───────────────
function FieldFeedback({ field, gc }) {
  const hasIssues = field.issues.length > 0;
  const severity  = field.issues.length > 1 ? 'high' : hasIssues ? 'mid' : 'ok';
  const borderColor = severity === 'high' ? '#e57373' : severity === 'mid' ? GOLD : '#4CAF50';
  const bgColor     = severity === 'high' ? '#130808' : severity === 'mid' ? '#131000' : '#0a130a';
  const icon        = severity === 'high' ? '🔴' : severity === 'mid' ? '⚠️' : '✅';

  return (
    <div style={{
      borderRadius: 14, border: `1px solid ${borderColor}44`,
      background: bgColor, padding: '16px 16px',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <span style={{ fontSize: 11, color: gc, fontWeight: 700, letterSpacing: 1.2 }}>{field.label}</span>
        <span style={{ fontSize: 15 }}>{icon}</span>
      </div>

      {/* User's input echoed */}
      <p style={{
        fontSize: 13, color: '#666', lineHeight: 1.55,
        fontStyle: 'italic', marginBottom: 10,
        borderLeft: `2px solid #2a2a2a`, paddingLeft: 10,
      }}>
        "{field.val || '(비어 있음)'}"
      </p>

      {/* Issues */}
      {field.issues.map((issue, i) => (
        <div key={i} style={{ marginBottom: i < field.issues.length - 1 ? 14 : 0 }}>
          {issue.label && (
            <span style={{
              display: 'inline-block', fontSize: 11, fontWeight: 800,
              color: severity === 'high' ? '#e57373' : GOLD,
              marginBottom: 5,
            }}>{issue.label}</span>
          )}
          <p style={{ fontSize: 13, color: '#ccc', lineHeight: 1.7, marginBottom: issue.suggest ? 8 : 0 }}>
            {issue.msg}
          </p>
          {issue.suggest && (
            <div style={{
              background: '#0e0e0e', border: `1px solid #252525`,
              borderRadius: 8, padding: '9px 12px',
            }}>
              <p style={{ fontSize: 12, color: '#888', lineHeight: 1.75 }}>
                <span style={{ color: '#555', fontWeight: 700 }}>이렇게 바꿔보세요 → </span>
                {issue.suggest}
              </p>
            </div>
          )}
        </div>
      ))}

      {/* Praise */}
      {field.good && (
        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
          <span style={{ color: '#4CAF50', fontSize: 13, flexShrink: 0, marginTop: 1 }}>✓</span>
          <p style={{ fontSize: 13, color: '#888', lineHeight: 1.65 }}>{field.good}</p>
        </div>
      )}
    </div>
  );
}

// ── Style helpers ─────────────────────────
const btnBase = {
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  minHeight: 56, width: '100%', borderRadius: 14,
  fontSize: 16, fontWeight: 800, letterSpacing: 0.2,
};
const cardBase = { background: CARD_BG, borderRadius: 16, padding: '20px 18px' };

// ── Confetti ──────────────────────────────
function Confetti() {
  const pieces = useRef(
    Array.from({ length: 28 }, (_, i) => ({
      id: i,
      x: 5 + Math.random() * 90,
      color: [GOLD, '#4CAF50', '#3D7A9A', '#7A5C9A', '#fff', '#FF8A65'][Math.floor(Math.random() * 6)],
      delay: Math.random() * 0.9,
      dur:   1.4 + Math.random() * 1.2,
      size:  5 + Math.random() * 7,
      round: Math.random() > 0.5,
    }))
  ).current;

  return (
    <div style={{
      position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 999, overflow: 'hidden',
    }}>
      {pieces.map(p => (
        <div key={p.id} style={{
          position: 'absolute', left: `${p.x}%`, top: -12,
          width: p.size, height: p.size,
          background: p.color,
          borderRadius: p.round ? '50%' : 2,
          animation: `confettiFall ${p.dur}s ${p.delay}s ease-in forwards`,
        }} />
      ))}
    </div>
  );
}

// ── Toast ─────────────────────────────────
function Toast() {
  return (
    <div style={{
      position: 'fixed', bottom: 44, left: '50%',
      transform: 'translate(-50%,0)',
      background: '#2c2c2c', color: '#fff',
      padding: '11px 26px', borderRadius: 30,
      fontSize: 14, fontWeight: 700, zIndex: 1000,
      boxShadow: '0 6px 28px rgba(0,0,0,.65)',
      animation: 'toastPop .25s ease both', whiteSpace: 'nowrap',
    }}>
      복사됐습니다 ✓
    </div>
  );
}

// ── Header ────────────────────────────────
function Header({ title, onBack, right }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center',
      height: 56, padding: '0 8px',
      borderBottom: `1px solid ${BORDER}`,
      position: 'sticky', top: 0, background: BG, zIndex: 50,
    }}>
      <button onClick={onBack} style={{
        background: 'none', color: '#ccc', fontSize: 22,
        padding: '8px 12px', borderRadius: 8, lineHeight: 1, fontWeight: 700,
      }}>←</button>
      <span style={{ flex: 1, fontSize: 17, fontWeight: 800, color: '#fff' }}>{title}</span>
      {right}
    </div>
  );
}

// ── CheckGrid (○△✕) with pulse ───────────
function CheckGrid({ sections, answers, onToggle, gc, heading, disabled }) {
  const [pulsing, setPulsing] = useState({});
  let num = 0;

  const handleToggle = (key, v) => {
    if (disabled) return;
    haptic(10);
    setPulsing(p => ({ ...p, [key]: v }));
    setTimeout(() => setPulsing(p => { const n = { ...p }; delete n[key]; return n; }), 320);
    onToggle(key, v);
  };

  return (
    <div>
      {heading && (
        <h3 style={{
          fontSize: 11, color: '#888', letterSpacing: 1.5,
          fontWeight: 700, marginBottom: 20, textTransform: 'uppercase',
        }}>{heading}</h3>
      )}
      {sections.map((sec, si) => {
        const lastSec = si === sections.length - 1;
        return (
          <div key={si}>
            {sec.cat ? (
              <div style={{
                fontSize: 10, color: gc, letterSpacing: 2,
                fontWeight: 700, marginBottom: 12, marginTop: si > 0 ? 22 : 0,
              }}>{sec.cat.toUpperCase()}</div>
            ) : null}
            {sec.items.map((item, ii) => {
              const key     = `${si}-${ii}`;
              const itemNum = ++num;
              const val     = answers[key];
              const isLast  = lastSec && ii === sec.items.length - 1;
              return (
                <div key={key} style={{
                  paddingBottom: isLast ? 0 : 16,
                  marginBottom:  isLast ? 0 : 16,
                  borderBottom:  isLast ? 'none' : `1px solid ${BORDER}`,
                }}>
                  <p style={{ fontSize: 14, color: '#ddd', lineHeight: 1.7, marginBottom: 10 }}>
                    <span style={{ color: gc, fontWeight: 800, marginRight: 6 }}>{itemNum}.</span>
                    {item.text}
                  </p>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {[
                      { v: 'good',    label: '○', on: '#4CAF50', tc: '#fff' },
                      { v: 'partial', label: '△', on: GOLD,      tc: '#111' },
                      { v: 'no',      label: '✕', on: '#666',    tc: '#fff' },
                    ].map(({ v, label, on, tc }) => {
                      const active  = val === v;
                      const isPulse = pulsing[key] === v;
                      return (
                        <button key={v}
                          onClick={() => handleToggle(key, v)}
                          className={isPulse ? 'anim-pulse' : ''}
                          style={{
                            flex: 1, minHeight: 48, borderRadius: 10,
                            fontSize: 19, fontWeight: 800,
                            background: active ? on  : '#222',
                            color:      active ? tc  : '#888',
                            border:     `1.5px solid ${active ? on : '#383838'}`,
                            transition: 'background .18s ease, border-color .18s ease, color .18s ease',
                            cursor: disabled ? 'default' : 'pointer',
                            opacity: disabled ? 0.55 : 1,
                          }}
                        >{label}</button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

// ── Animated score number ─────────────────
function AnimatedScore({ target, total, color }) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    let frame = 0;
    const steps = 18;
    const id = setInterval(() => {
      frame++;
      setDisplay(Math.round((target / steps) * Math.min(frame, steps)));
      if (frame >= steps) clearInterval(id);
    }, 38);
    return () => clearInterval(id);
  }, [target]);

  return (
    <div className="anim-scoreReveal" style={{ textAlign: 'center', padding: '24px 20px' }}>
      <p style={{ fontSize: 11, color: '#777', marginBottom: 10, letterSpacing: 1.5, fontWeight: 700 }}>실천 점수</p>
      <div style={{ fontSize: 52, fontWeight: 900, color, lineHeight: 1, marginBottom: 8 }}>
        {display}<span style={{ fontSize: 20, color: '#444' }}> / {total}</span>
      </div>
      <p style={{ fontSize: 13, color: '#666' }}>항목을 실제로 실천했습니다</p>
    </div>
  );
}

// ─────────────────────────────────────────
// Home Screen
// ─────────────────────────────────────────
function HomeScreen({ grade, setGrade, setScreen, streak }) {
  const greeting = getGreeting();

  const menuItems = [
    { id: 'routine',    icon: '🛫', title: '비행 전 루틴',  sub: '매 비행 전 30초 점검',     done: grade && getRoutineDoneToday(grade) },
    { id: 'feedback',   icon: '💬', title: '피드백 언어',   sub: 'SBI 피드백 문장 만들기',   done: false },
    { id: 'reflection', icon: '🪞', title: '리더십 성찰',   sub: '교육 내용 다시 경험하기',  done: false },
  ];

  return (
    <div className="anim-fadeInUp" style={{ padding: '0 16px 60px' }}>
      {/* Greeting */}
      <div style={{
        textAlign: 'center', padding: '36px 0 28px',
        animation: 'greetingIn 0.5s ease both',
      }}>
        <div style={{ fontSize: 10, letterSpacing: 4, color: GOLD, fontWeight: 700, marginBottom: 10 }}>
          JEJU AIR
        </div>
        <h1 style={{ fontSize: 29, fontWeight: 900, letterSpacing: -0.5, lineHeight: 1.2, marginBottom: 8 }}>
          The Leader's Mirror
        </h1>
        <p style={{ fontSize: 13, color: '#666', marginBottom: 14 }}>객실사무장 리더십</p>

        {/* Streak badge */}
        {streak > 0 && (
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            background: '#16120a', border: `1px solid ${GOLD}50`,
            borderRadius: 20, padding: '6px 16px',
            animation: 'streakFlare 2.4s ease infinite',
          }}>
            <span style={{ fontSize: 15 }}>🔥</span>
            <span style={{ fontSize: 13, color: GOLD, fontWeight: 800 }}>
              {streak}일 연속
            </span>
          </div>
        )}

        {/* Greeting */}
        <p style={{ fontSize: 12, color: '#555', marginTop: 12, fontWeight: 500 }}>
          {greeting}
        </p>
      </div>

      {/* Grade selector */}
      <div style={{ marginBottom: 26 }}>
        <p style={{ fontSize: 11, color: '#555', letterSpacing: 1.5, fontWeight: 700, textAlign: 'center', marginBottom: 12 }}>
          직급을 선택하세요
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
          {Object.entries(GRADE_LABEL).map(([g, label], idx) => {
            const active = grade === g;
            const gc     = GRADE_COLOR[g];
            return (
              <button key={g} onClick={() => { haptic(12); setGrade(g); }} style={{
                ...btnBase,
                background: active ? gc      : '#1a1a1a',
                color:      active ? '#fff'  : '#bbb',
                border:     `2px solid ${active ? gc : BORDER}`,
                gap: 10,
                transition: 'background .22s ease, border-color .22s ease, color .22s ease',
                animation: `fadeInUp 0.3s ${0.05 * idx}s ease both`,
              }}>
                <span style={{
                  width: 8, height: 8, borderRadius: '50%',
                  background: active ? '#fff' : gc, flexShrink: 0,
                  transition: 'background .22s',
                }} />
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Menu */}
      {grade ? (
        <div className="anim-fadeIn" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {menuItems.map(({ id, icon, title, sub, done }, idx) => (
            <button key={id} onClick={() => { haptic(8); setScreen(id); }} style={{
              ...cardBase,
              display: 'flex', alignItems: 'center', gap: 14,
              textAlign: 'left', width: '100%',
              border: `1px solid ${done ? '#4CAF5040' : BORDER}`,
              background: done ? '#0d140d' : CARD_BG,
              minHeight: 76,
              animation: `fadeInUp 0.32s ${0.06 * idx}s ease both`,
              transition: 'border-color .2s, background .2s',
            }}>
              <span style={{ fontSize: 26, flexShrink: 0 }}>{icon}</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 15, fontWeight: 800, color: '#fff', marginBottom: 3 }}>{title}</div>
                <div style={{ fontSize: 12, color: done ? '#4CAF50' : '#666' }}>
                  {done ? '✓ 오늘 완료' : sub}
                </div>
              </div>
              <span style={{ color: '#555', fontSize: 20 }}>›</span>
            </button>
          ))}
        </div>
      ) : (
        <p style={{ textAlign: 'center', color: '#2e2e2e', fontSize: 13, marginTop: 4 }}>
          직급을 선택하면 학습 메뉴가 나타납니다
        </p>
      )}
    </div>
  );
}

// ─────────────────────────────────────────
// Routine Screen  (4-phase flow)
// ─────────────────────────────────────────
function RoutineScreen({ grade, onBack }) {
  const gc       = GRADE_COLOR[grade];
  const dq       = DAILY_Q[grade];
  const sections = CHECK[grade];
  const LS_KEY   = `lm_routine_${grade}`;

  const readLS = (field, fb) => {
    try { const d = JSON.parse(localStorage.getItem(LS_KEY) || '{}'); return d[field] ?? fb; }
    catch { return fb; }
  };

  const [phase,       setPhase]       = useState(() => readLS('phase', 'pre'));
  const [preAnswers,  setPreAnswers]  = useState(() => readLS('preAnswers', {}));
  const [postAnswers, setPostAnswers] = useState(() => readLS('postAnswers', {}));
  const [showConfetti, setShowConfetti] = useState(false);

  useEffect(() => {
    try { localStorage.setItem(LS_KEY, JSON.stringify({ phase, preAnswers, postAnswers })); }
    catch {}
  }, [phase, preAnswers, postAnswers]);

  const reset = () => {
    try { localStorage.removeItem(LS_KEY); } catch {}
    setPhase('pre'); setPreAnswers({}); setPostAnswers({});
  };

  const togglePre  = (k, v) => setPreAnswers(p  => ({ ...p, [k]: p[k]  === v ? null : v }));
  const togglePost = (k, v) => setPostAnswers(p => ({ ...p, [k]: p[k]  === v ? null : v }));

  const flatItems = sections.flatMap((sec, si) =>
    sec.items.map((item, ii) => ({ key: `${si}-${ii}`, text: item.text, tip: item.tip }))
  );

  const goResult = () => {
    const practiceCount = flatItems.filter(({ key }) => postAnswers[key] === 'good').length;
    const total         = flatItems.length;
    setPhase('result');
    if (practiceCount >= total * 0.8) {
      haptic([20, 30, 20]);
      markRoutineDoneToday(grade);
      setShowConfetti(true);
      setTimeout(() => setShowConfetti(false), 2800);
    }
  };

  const stepIdx = { pre: 0, saved: 0, post: 1, result: 2 }[phase];
  const isSaved = phase === 'saved';

  const Stepper = () => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '10px 16px 14px' }}>
      {['비행 전', '비행 후', '결과'].map((label, i) => {
        const done    = i < stepIdx || (isSaved && i === 0);
        const current = i === stepIdx && !isSaved;
        return (
          <React.Fragment key={label}>
            {i > 0 && (
              <div style={{ flex: 1, height: 1.5, background: done ? '#4CAF50' : BORDER, transition: 'background .4s' }} />
            )}
            <div style={{
              padding: '4px 12px', borderRadius: 20, fontSize: 11, fontWeight: 800,
              whiteSpace: 'nowrap', transition: 'all .3s',
              background: current ? gc       : done ? '#0e1a0e' : '#1c1c1c',
              color:      current ? '#fff'   : done ? '#4CAF50' : '#555',
              border:     `1px solid ${current ? gc : done ? '#4CAF5066' : BORDER}`,
            }}>
              {done ? '✓ ' : ''}{label}
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );

  const DailyCard = () => (
    <div style={{
      ...cardBase, border: `2px solid ${GOLD}`,
      background: '#14130a', textAlign: 'center', padding: '28px 20px',
    }}>
      <div style={{ fontSize: 10, color: GOLD, letterSpacing: 3, fontWeight: 700, marginBottom: 16 }}>
        오늘의 질문
      </div>
      <p style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.65, marginBottom: 18 }}>
        "{dq.q}"
      </p>
      <span style={{
        display: 'inline-block', background: '#1b190a',
        border: `1px solid ${GOLD}35`, color: GOLD,
        fontSize: 11, fontWeight: 600, padding: '5px 16px', borderRadius: 20,
      }}>{dq.timing}</span>
    </div>
  );

  const ResetBtn = () => (
    <button onClick={reset} style={{
      background: 'none', color: '#444', fontSize: 12,
      fontWeight: 700, padding: '0 14px', borderRadius: 6,
    }}>↺ 초기화</button>
  );

  const wrap = (children, animClass = 'anim-fadeInUp') => (
    <div className={animClass}>
      {showConfetti && <Confetti />}
      <Header title="비행 전 루틴" onBack={onBack} right={<ResetBtn />} />
      <Stepper />
      <div style={{ padding: '4px 16px 60px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {children}
      </div>
    </div>
  );

  if (phase === 'pre') return wrap(
    <>
      <DailyCard />
      <div style={{ ...cardBase, border: `1px solid ${BORDER}` }}>
        <CheckGrid sections={sections} answers={preAnswers} onToggle={togglePre} gc={gc} heading="지금 나는, 하고 있습니까?" />
      </div>
      <button onClick={() => { haptic(15); setPhase('saved'); }} style={{ ...btnBase, background: gc, color: '#fff' }}>
        오늘 비행에 기록하기
      </button>
    </>
  );

  if (phase === 'saved') return wrap(
    <>
      <DailyCard />
      <div style={{ ...cardBase, border: `1px solid #4CAF5033`, background: '#0c150c' }}>
        <div style={{ fontSize: 11, color: '#4CAF50', fontWeight: 700, letterSpacing: 1.5, marginBottom: 14 }}>
          ✓ 비행 전 기록 완료
        </div>
        {flatItems.map(({ key, text }) => {
          const v     = preAnswers[key];
          const icon  = v === 'good' ? '○' : v === 'partial' ? '△' : v === 'no' ? '✕' : '—';
          const color = v === 'good' ? '#4CAF50' : v === 'partial' ? GOLD : v === 'no' ? '#666' : '#333';
          return (
            <div key={key} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', marginBottom: 8 }}>
              <span style={{ fontSize: 15, color, flexShrink: 0, lineHeight: 1.5 }}>{icon}</span>
              <p style={{ fontSize: 13, color: '#bbb', lineHeight: 1.55 }}>{text}</p>
            </div>
          );
        })}
      </div>
      <button onClick={() => { haptic(12); setPhase('post'); }} style={{ ...btnBase, background: GOLD, color: '#111' }}>
        비행 후 재점검하기 →
      </button>
    </>
  );

  if (phase === 'post') return wrap(
    <>
      <div style={{ ...cardBase, background: '#12120e', border: `1px solid ${GOLD}30`, textAlign: 'center', padding: '16px 20px' }}>
        <p style={{ fontSize: 14, color: '#ccc', lineHeight: 1.7 }}>
          비행 후 돌아오셨군요.<br />
          <span style={{ color: GOLD, fontWeight: 700 }}>실제로 어떠셨나요?</span>
        </p>
      </div>
      <div style={{ ...cardBase, border: `1px solid ${BORDER}` }}>
        <CheckGrid sections={sections} answers={postAnswers} onToggle={togglePost} gc={gc} heading="실제로 했습니까?" />
      </div>
      <button onClick={goResult} style={{ ...btnBase, background: gc, color: '#fff' }}>
        결과 확인하기
      </button>
    </>
  );

  // ── RESULT phase ──
  const practiceCount = flatItems.filter(({ key }) => postAnswers[key] === 'good').length;
  const total         = flatItems.length;
  const scoreColor    = practiceCount >= total * 0.8 ? '#4CAF50' : practiceCount >= total * 0.5 ? GOLD : '#e57373';

  const getResultInfo = (pre, post) => {
    if (!pre && !post) return null;
    const map = {
      'good-good':      { icon: '✅', color: '#4CAF50', label: '실천했습니다' },
      'good-partial':   { icon: '⚠️', color: GOLD,     label: '일부 실천했어요',      tip: true },
      'good-no':        { icon: '💡', color: '#e57373', label: '다음 기회에 도전해요',  tip: true },
      'partial-good':   { icon: '🎉', color: '#4CAF50', label: '예상보다 잘 됐습니다!' },
      'partial-partial':{ icon: '△',  color: GOLD,     label: '부분적으로 됐어요',     tip: true },
      'partial-no':     { icon: '💡', color: '#888',   label: '개선이 필요해요',       tip: true },
    };
    const k = `${pre || 'none'}-${post || 'none'}`;
    if (map[k]) return map[k];
    if (post === 'good')    return { icon: '🎉', color: '#4CAF50', label: '의외로 실천했습니다!' };
    if (post === 'partial') return { icon: '△',  color: GOLD,     label: '조금 됐어요' };
    return { icon: '—', color: '#444', label: '미점검' };
  };

  return wrap(
    <>
      <div style={{ ...cardBase, border: `1px solid ${scoreColor}44`, background: '#0f0f0f' }}>
        <AnimatedScore target={practiceCount} total={total} color={scoreColor} />
      </div>

      <div style={{ ...cardBase, border: `1px solid ${BORDER}` }}>
        <h3 style={{ fontSize: 11, color: '#888', letterSpacing: 1.5, fontWeight: 700, marginBottom: 18, textTransform: 'uppercase' }}>
          항목별 피드백
        </h3>
        {flatItems.map(({ key, text, tip }, idx) => {
          const info   = getResultInfo(preAnswers[key], postAnswers[key]);
          const isLast = idx === flatItems.length - 1;
          if (!info) return null;
          return (
            <div key={key} style={{
              paddingBottom: isLast ? 0 : 16, marginBottom: isLast ? 0 : 16,
              borderBottom: isLast ? 'none' : `1px solid ${BORDER}`,
            }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <span style={{ fontSize: 16, flexShrink: 0, marginTop: 1 }}>{info.icon}</span>
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: 13, color: '#ccc', lineHeight: 1.65, marginBottom: 3 }}>{text}</p>
                  <span style={{ fontSize: 12, color: info.color, fontWeight: 700 }}>{info.label}</span>
                </div>
              </div>
              {info.tip && tip && (
                <div style={{
                  background: '#111', border: `1px solid #2a2a2a`,
                  borderRadius: 8, padding: '10px 12px',
                  marginTop: 8, marginLeft: 26,
                }}>
                  <span style={{ fontSize: 12, color: '#888', lineHeight: 1.7 }}>💬 {tip}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <button
        onClick={() => { setPhase('pre'); setPreAnswers({}); setPostAnswers({}); }}
        style={{ ...btnBase, background: '#1e1e1e', color: '#ccc', border: `1px solid ${BORDER}`, fontSize: 14, minHeight: 50 }}
      >
        다시 시작하기
      </button>
    </>
  );
}

// ─────────────────────────────────────────
// Feedback Screen
// ─────────────────────────────────────────
function FeedbackScreen({ grade, onBack, onCopy }) {
  const gc = GRADE_COLOR[grade];
  const [tab,    setTab]    = useState('sbi');
  const [sbi,    setSbi]    = useState({ s: '', b: '', i: '' });
  const [result, setResult] = useState('');
  const [eval_,  setEval]   = useState(null);
  const [openIdx, setOpenIdx] = useState(() => Math.floor(Math.random() * OPENING_POOL.length));

  const quality = sbiQuality(sbi.s, sbi.b, sbi.i);
  const qualityColor = quality >= 80 ? '#4CAF50' : quality >= 45 ? GOLD : '#666';
  const qualityLabel = quality >= 80 ? '좋은 피드백' : quality >= 45 ? '작성 중' : '채워주세요';

  const nextOpening = () => {
    haptic(8);
    setOpenIdx(prev => {
      let next;
      do { next = Math.floor(Math.random() * OPENING_POOL.length); } while (next === prev);
      return next;
    });
  };

  const buildSBI = () => {
    const s = sbi.s.trim(), b = sbi.b.trim(), i = sbi.i.trim();
    if (!s || !b || !i) return;
    haptic(15);
    setResult(`${s} 상황에서, ${b}는 ${i}.`);
    setEval(evaluateSBI(s, b, i));
  };

  const SBI_FIELDS = [
    { key: 's', label: 'S · 상황', placeholder: '예: 어제 디센트 중' },
    { key: 'b', label: 'B · 행동', placeholder: '예: 카트 회수 신호 후에도 서비스를 계속했을 때' },
    { key: 'i', label: 'I · 영향', placeholder: '예: 안전 위험이 생길 수 있었어요' },
  ];

  const current = OPENING_POOL[openIdx];

  return (
    <div className="anim-fadeInUp">
      <Header title="피드백 언어" onBack={onBack} />

      <div style={{ display: 'flex', padding: '0 16px', borderBottom: `1px solid ${BORDER}` }}>
        {[{ id: 'sbi', label: 'SBI 만들기' }, { id: 'opening', label: '여는 말' }].map(({ id, label }) => (
          <button key={id} onClick={() => { haptic(8); setTab(id); }} style={{
            flex: 1, padding: '14px 0 13px', fontSize: 15, fontWeight: 800,
            background: 'none', color: tab === id ? GOLD : '#555',
            borderBottom: `2.5px solid ${tab === id ? GOLD : 'transparent'}`,
            marginBottom: -1, transition: 'all .2s',
          }}>{label}</button>
        ))}
      </div>

      <div style={{ padding: '22px 16px 60px' }}>

        {tab === 'sbi' && (
          <div className="anim-slideRight">
            <p style={{ fontSize: 14, color: '#888', lineHeight: 1.8, marginBottom: 20 }}>
              S(상황) + B(행동) + I(영향)으로<br />피드백 한 문장을 만들어보세요
            </p>

            {/* Live quality bar */}
            {(sbi.s || sbi.b || sbi.i) && (
              <div className="anim-fadeIn" style={{ marginBottom: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ fontSize: 11, color: '#555', fontWeight: 600 }}>피드백 품질</span>
                  <span style={{ fontSize: 11, color: qualityColor, fontWeight: 700 }}>{qualityLabel}</span>
                </div>
                <div style={{ height: 4, background: '#222', borderRadius: 2, overflow: 'hidden' }}>
                  <div style={{
                    height: '100%', width: `${quality}%`,
                    background: qualityColor,
                    borderRadius: 2,
                    transition: 'width .3s ease, background .3s ease',
                  }} />
                </div>
              </div>
            )}

            {SBI_FIELDS.map(({ key, label, placeholder }) => (
              <div key={key} style={{ marginBottom: 14 }}>
                <label style={{
                  display: 'block', fontSize: 11, color: gc,
                  fontWeight: 700, letterSpacing: 1, marginBottom: 7,
                }}>{label}</label>
                <textarea rows={2} placeholder={placeholder} value={sbi[key]}
                  onChange={e => {
                    setSbi(p => ({ ...p, [key]: e.target.value }));
                    setResult(''); setEval(null);
                  }}
                />
              </div>
            ))}

            <button onClick={buildSBI} style={{ ...btnBase, background: GOLD, color: '#111', marginTop: 6, marginBottom: 14 }}>
              문장 만들기
            </button>

            {result && eval_ && (
              <div className="anim-fadeIn" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>

                {/* 완성된 문장 */}
                <div style={{ ...cardBase, border: `1px solid ${GOLD}30`, background: '#131200' }}>
                  <div style={{ fontSize: 10, color: GOLD, fontWeight: 700, letterSpacing: 1.5, marginBottom: 10 }}>
                    완성된 피드백 문장
                  </div>
                  <p style={{ fontSize: 15, lineHeight: 1.85, color: '#eee', marginBottom: 14 }}>
                    "{result}"
                  </p>
                  <button onClick={() => onCopy(result)} style={{
                    ...btnBase, background: '#1c1a00', color: GOLD,
                    border: `1px solid ${GOLD}35`, minHeight: 44, fontSize: 14,
                  }}>복사하기</button>
                </div>

                {/* 필드별 진단 */}
                <div style={{ fontSize: 11, color: '#444', letterSpacing: 1.5, fontWeight: 700, paddingLeft: 2, marginTop: 4 }}>
                  항목별 진단
                </div>
                {eval_.fields.map((field, fi) => (
                  <FieldFeedback key={fi} field={field} gc={gc} />
                ))}

                {/* 수신자 반응 예상 */}
                <div style={{ ...cardBase, border: `1px solid ${BORDER}`, background: '#111', padding: '14px 16px' }}>
                  <div style={{ fontSize: 10, color: '#555', letterSpacing: 1.5, fontWeight: 700, marginBottom: 10 }}>
                    수신자 반응 예상
                  </div>
                  <div style={{
                    display: 'flex', gap: 10, alignItems: 'flex-start',
                    background: '#0e0e0e', borderRadius: 10, padding: '12px 14px',
                  }}>
                    <span style={{ fontSize: 18, flexShrink: 0 }}>{eval_.emoji}</span>
                    <p style={{ fontSize: 13, color: '#ccc', lineHeight: 1.75 }}>{eval_.reaction}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'opening' && (
          <div className="anim-slideRight">
            <p style={{ fontSize: 14, color: '#888', marginBottom: 20, lineHeight: 1.6 }}>
              피드백은 먼저 여는 사람이 받습니다
            </p>

            <div key={openIdx} className="anim-fadeIn" style={{
              ...cardBase,
              border: `1.5px solid ${gc}55`, background: `${gc}0d`,
              padding: '28px 22px', marginBottom: 14,
            }}>
              <div style={{
                fontSize: 10, color: gc, fontWeight: 700,
                letterSpacing: 2, marginBottom: 16,
              }}>{current.ctx.toUpperCase()}</div>
              <p style={{ fontSize: 18, lineHeight: 1.9, color: '#f0f0f0', fontWeight: 500 }}>
                "{current.text}"
              </p>
            </div>

            <div style={{ display: 'flex', gap: 10, marginBottom: 22 }}>
              <button onClick={nextOpening} style={{
                ...btnBase, flex: 1, background: gc, color: '#fff', fontSize: 15,
              }}>
                다른 말 보기 ↻
              </button>
              <button onClick={() => onCopy(current.text)} style={{
                ...btnBase, flex: 0, minWidth: 80, background: '#222',
                color: '#ccc', border: `1px solid ${BORDER}`, fontSize: 14,
              }}>
                복사
              </button>
            </div>

            <div style={{ ...cardBase, border: `1px solid ${BORDER}`, background: '#111' }}>
              <p style={{ fontSize: 12, color: '#555', lineHeight: 1.9 }}>
                💡 상황에 따라 말을 고르지 마세요.<br />
                어떤 말이든, <span style={{ color: '#888' }}>먼저 여는 것 자체</span>가 리더십입니다.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────
// Reflection Screen  (swipeable cards)
// ─────────────────────────────────────────
function ReflectionScreen({ grade, onBack, onHome }) {
  const [card, setCard]     = useState(0);
  const [dir,  setDir]      = useState('right'); // animation direction
  const TOTAL = 5;

  const goNext = useCallback(() => {
    if (card < TOTAL - 1) { haptic(8); setDir('right'); setCard(c => c + 1); }
  }, [card]);

  const goPrev = useCallback(() => {
    if (card > 0) { haptic(8); setDir('left'); setCard(c => c - 1); }
  }, [card]);

  const swipe = useSwipe(goNext, goPrev);

  const CARDS = [
    <div key={0} className="anim-fadeIn" style={{ textAlign: 'center', padding: '12px 4px' }}>
      <div style={{ fontSize: 14, color: GOLD, fontWeight: 800, marginBottom: 22 }}>Q.</div>
      <p style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.65, color: '#fff', marginBottom: 22 }}>
        지금까지 비행하면서<br />함께 비행하고 싶었던<br />사무장이 있었습니까?
      </p>
      <p style={{ fontSize: 14, color: '#999', marginBottom: 28, lineHeight: 1.6 }}>
        그 분의 어떤 점이 그랬습니까?
      </p>
      <p style={{ fontSize: 13, color: '#444', lineHeight: 2 }}>
        말씀 안 하셔도 됩니다.<br />
        마음속에 한 분의 얼굴이 떠오른다면,<br />
        그걸로 충분합니다.
      </p>
    </div>,

    <div key={1} className="anim-fadeIn" style={{ textAlign: 'center', padding: '12px 4px' }}>
      <p style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.65, color: '#fff', marginBottom: 28 }}>
        방금 떠오른 그 모습,<br />그게 바로 역할입니다.
      </p>
      <div style={{
        display: 'inline-block',
        background: `${GOLD}12`, border: `1.5px solid ${GOLD}45`,
        color: GOLD, fontSize: 15, fontWeight: 700,
        padding: '14px 28px', borderRadius: 14, lineHeight: 1.65,
      }}>
        그 모습이 오늘 내가 추구하는<br />리더십입니다.
      </div>
    </div>,

    <div key={2} className="anim-fadeIn" style={{ textAlign: 'center', padding: '12px 4px' }}>
      <div style={{ fontSize: 14, color: GOLD, fontWeight: 800, marginBottom: 22 }}>Q.</div>
      <p style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.65, color: '#fff', marginBottom: 28 }}>
        지금 내 옆의 크루는<br />나를 그렇게<br />기억하고 있을까요?
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {['나는 지금 어떤 리더십을 추구하고 있는가?', '그 리더십을 실제로 수행하고 있는가?', '수행하기 위해 구체적으로 무엇을 하고 있는가?'].map((q, i) => (
          <p key={i} style={{ fontSize: 13, color: '#555', lineHeight: 1.7 }}>{q}</p>
        ))}
      </div>
    </div>,

    <div key={3} className="anim-fadeIn" style={{ padding: '12px 0' }}>
      <div style={{ display: 'flex', gap: 16, marginBottom: 16 }}>
        {[{ label: '내가 생각하는 나', color: '#fff', border: '#ddd' }, { label: '크루가 보는 나', color: GOLD, border: GOLD }].map(({ label, color, border }) => (
          <div key={label} style={{ flex: 1, textAlign: 'center', fontSize: 13, fontWeight: 800, color, paddingBottom: 10, borderBottom: `2px solid ${border}` }}>{label}</div>
        ))}
      </div>
      {CONTRAST.map(([left, right], i) => {
        const last = i === CONTRAST.length - 1;
        return (
          <div key={i} style={{
            display: 'flex', gap: 10, alignItems: 'center',
            paddingBottom: last ? 0 : 13, marginBottom: last ? 0 : 13,
            borderBottom: last ? 'none' : `1px solid ${BORDER}`,
          }}>
            <div style={{ flex: 1, fontSize: 13, color: '#ddd', textAlign: 'center', lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>{left}</div>
            <div style={{ fontSize: 10, color: '#2e2e2e', flexShrink: 0, fontWeight: 700 }}>vs</div>
            <div style={{ flex: 1, fontSize: 13, color: '#666', textAlign: 'center', lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>{right}</div>
          </div>
        );
      })}
      <p style={{ fontSize: 13, color: '#555', textAlign: 'center', marginTop: 18, lineHeight: 1.8 }}>
        이 간격을 인식하는 것이<br />메타인지의 시작입니다.
      </p>
    </div>,

    <div key={4} className="anim-fadeIn" style={{ textAlign: 'center', padding: '12px 4px' }}>
      <p style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.7, color: '#fff', marginBottom: 22 }}>
        오늘 비행에서<br />후배가 나에게<br />어떤 말을 걸어오는지<br />지켜봐 주십시오.
      </p>
      <p style={{ fontSize: 16, color: GOLD, fontWeight: 700, lineHeight: 1.7, marginBottom: 28 }}>
        그것이 지금<br />내가 서 있는 자리입니다.
      </p>
      <div style={{ background: `${GOLD}12`, border: `1px solid ${GOLD}45`, borderRadius: 12, padding: '16px 20px' }}>
        <p style={{ fontSize: 14, color: GOLD, fontWeight: 800, lineHeight: 1.65 }}>
          "오늘 나는, 그런 리더였는가?"
        </p>
      </div>
    </div>,
  ];

  // Dot progress indicators
  const Dots = () => (
    <div style={{ display: 'flex', justifyContent: 'center', gap: 8, padding: '0 16px 4px' }}>
      {Array.from({ length: TOTAL }, (_, i) => (
        <div key={i} style={{
          width: i === card ? 22 : 7, height: 7,
          borderRadius: 4,
          background: i === card ? GOLD : i < card ? '#3a3320' : '#222',
          border: i === card ? 'none' : `1px solid ${i < card ? GOLD + '40' : '#333'}`,
          transition: 'width .3s ease, background .3s ease',
        }} />
      ))}
    </div>
  );

  return (
    <div className="anim-fadeInUp">
      <Header title="리더십 성찰" onBack={onBack} />

      {/* Gold progress bar */}
      <div style={{ height: 2, background: BORDER }}>
        <div style={{ height: '100%', width: `${((card + 1) / TOTAL) * 100}%`, background: GOLD, transition: 'width .35s ease' }} />
      </div>

      <div style={{ padding: '16px 16px 60px' }}>
        <Dots />

        {/* Swipeable card */}
        <div
          {...swipe}
          key={card}
          className={dir === 'right' ? 'anim-slideRight' : 'anim-slideLeft'}
          style={{
            ...cardBase, border: `1px solid ${BORDER}`,
            minHeight: 300, display: 'flex', flexDirection: 'column',
            justifyContent: 'center', margin: '14px 0 16px', padding: '28px 20px',
            userSelect: 'none', touchAction: 'pan-y',
          }}
        >
          {CARDS[card]}
        </div>

        {/* Swipe hint on first card */}
        {card === 0 && (
          <p style={{ textAlign: 'center', fontSize: 11, color: '#333', marginBottom: 12 }}>
            ← 스와이프하거나 버튼을 눌러 이동하세요 →
          </p>
        )}

        {card < TOTAL - 1 ? (
          <button onClick={goNext} style={{ ...btnBase, background: GOLD, color: '#111', marginBottom: 10 }}>다음</button>
        ) : (
          <button onClick={onHome} style={{ ...btnBase, background: GOLD, color: '#111', marginBottom: 10 }}>처음으로 돌아가기</button>
        )}

        {card > 0 && (
          <button onClick={goPrev} style={{ ...btnBase, background: 'none', color: '#555', minHeight: 46, fontSize: 14 }}>이전</button>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────
// App root
// ─────────────────────────────────────────
function App() {
  const [screen, setScreen] = useState('home');
  const [grade,  setGrade]  = useState(null);
  const [toast,  setToast]  = useState(false);
  const [streak, setStreak] = useState(0);

  useEffect(() => {
    setStreak(touchStreak());
  }, []);

  const handleGradeSelect = (g) => { setGrade(g); setScreen('home'); };

  const handleCopy = (text) => {
    const show = () => { setToast(true); setTimeout(() => setToast(false), 2200); };
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(show).catch(show);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      show();
    }
  };

  const goHome = () => setScreen('home');

  return (
    <div style={{ background: BG, minHeight: '100vh' }}>
      <div style={{ maxWidth: 480, margin: '0 auto', minHeight: '100vh', position: 'relative' }}>
        {screen === 'home'       && <HomeScreen       grade={grade} setGrade={handleGradeSelect} setScreen={setScreen} streak={streak} />}
        {screen === 'routine'    && grade && <RoutineScreen    grade={grade} onBack={goHome} />}
        {screen === 'feedback'   && grade && <FeedbackScreen   grade={grade} onBack={goHome} onCopy={handleCopy} />}
        {screen === 'reflection' && grade && <ReflectionScreen grade={grade} onBack={goHome} onHome={goHome} />}
      </div>
      {toast && <Toast />}
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
